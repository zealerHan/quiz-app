// test/leaveTransaction.test.js
//
// 验证 leave.js 里加的事务真的生效（2026-11-30）
//
// ─── 为什么写这个 ──────────────────────────────────────────────
// 「加了 db.transaction(() => {...})()」写起来只要几秒，但很容易犯
// 三个隐错，编译器一个都抓不到：
//   ① 事务里 res.json() / return res.status()：响应已经发出去了，
//      事务却还没提交完 —— 客户端看到成功，库里可能回滚了
//   ② 事务里 await：better-sqlite3 的 transaction 是同步的，
//      遇到 await 会在事务未结束时把控制权交出去，SQLite 的连接状态就乱了
//   ③ 事务里 return 一个值想「跳过后续」，但忘了那只是跳出回调
//      （这个本身合法，但要确认外层确实检查了这个标记）
//
// 这个测试用正则做静态扫描，不跑真实数据库。目的是把这三类问题
// 挡在提交之前 —— 比上线后被组员发现「报错了但显示成功」强。

import { test, describe } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
// 2026-11-30 拆分后，代码从 routes/leave.js（9 行转发层）搬到了 server/leave/ 下，
// 所以这里读「所有相关文件拼起来」而不是只读一个。
// 拼起来的顺序固定（按文件名排序），保证测试结果可复现。
const LEAVE_DIR = join(__dirname, "..", "server", "leave");
const SRC_FILES = [
  join(LEAVE_DIR, "common.js"),
  join(LEAVE_DIR, "route-quota.js"),
  join(LEAVE_DIR, "route-apply.js"),
  join(LEAVE_DIR, "route-shift.js"),
  join(LEAVE_DIR, "route-notify.js"),
  join(LEAVE_DIR, "route-relief.js"),
];
/** 读全部拆分后的源文件并拼接（测试做静态扫描，不关心文件边界） */
function readAllSource() {
  return SRC_FILES.map(f => readFileSync(f, "utf-8")).join("\n\n/* ==== 文件分隔 ==== */\n\n");
}

/** 把每个 db.transaction(() => { ... })() 的回调体抽出来 */
function extractTransactionBodies(source) {
  const bodies = [];
  const marker = "db.transaction(";
  let idx = 0;
  while ((idx = source.indexOf(marker, idx)) !== -1) {
    // 从 marker 后开始找 `() => {` 或 `() =>`
    let i = idx + marker.length;
    // 跳过空白
    while (i < source.length && /\s/.test(source[i])) i++;
    // 期望形式：() => { ... }
    if (!/^\(\s*\)\s*=>\s*\{/.test(source.slice(i, i + 20))) {
      idx = i;
      continue;
    }
    const braceStart = source.indexOf("{", i);
    // 花括号配平（不处理字符串里的花括号 —— 本项目事务体里没有模板字符串含裸 {）
    let depth = 0;
    let end = braceStart;
    for (let j = braceStart; j < source.length; j++) {
      if (source[j] === "{") depth++;
      else if (source[j] === "}") {
        depth--;
        if (depth === 0) { end = j; break; }
      }
    }
    const body = source.slice(braceStart + 1, end);
    // 行号
    const line = source.slice(0, idx).split("\n").length;
    bodies.push({ line, body });
    idx = end;
  }
  return bodies;
}

describe("leave.js — 事务正确性", () => {
  const source = readAllSource();
  const txs = extractTransactionBodies(source);

  test("至少存在事务（防止被误删）", () => {
    assert.ok(txs.length >= 5, `只找到 ${txs.length} 个事务，预期 >= 5`);
  });

  test("事务里不能有 res.json / res.status（响应发出去了事务还没提交）", () => {
    const bad = [];
    for (const { line, body } of txs) {
      if (/\bres\.(json|status|send)\s*\(/.test(body)) {
        bad.push(`第 ${line} 行的事务`);
      }
    }
    assert.deepEqual(bad, [],
      `事务回调里出现了响应调用，客户端可能在事务提交前就收到结果：${bad.join("、")}`);
  });

  test("事务里不能有 await（better-sqlite3 的 transaction 是同步的）", () => {
    const bad = [];
    for (const { line, body } of txs) {
      if (/\bawait\b/.test(body)) bad.push(`第 ${line} 行的事务`);
    }
    assert.deepEqual(bad, [],
      `事务回调里有 await，会把控制权交出去导致连接状态错乱：${bad.join("、")}`);
  });

  test("事务回调必须是同步函数（不能是 async）", () => {
    const bad = [];
    const re = /db\.transaction\(\s*async\b/g;
    let m;
    while ((m = re.exec(source)) !== null) {
      bad.push(`第 ${source.slice(0, m.index).split("\n").length} 行`);
    }
    assert.deepEqual(bad, [], `transaction 传了 async 函数：${bad.join("、")}`);
  });

  test("每个事务都必须被立即调用 ()", () => {
    // db.transaction(fn)() —— 少了结尾的 () 事务根本不会执行
    const notCalled = [];
    // 用简单方式：找 ")();" 紧跟的情况，或者 db.transaction(...) 后面
    for (const { line, body } of txs) {
      // 事务体结束的 } 之后应该是 )();
      const after = source.slice(
        source.indexOf(body) + body.length + 1,
        source.indexOf(body) + body.length + 12
      );
      if (!/^\s*\)\s*\(\s*\)/.test(after)) {
        notCalled.push(`第 ${line} 行`);
      }
    }
    assert.deepEqual(notCalled, [],
      `事务定义后没有立即调用 ()()，不会执行：${notCalled.join("、")}`);
  });
});

describe("leave.js — 申报接口的检查/写入原子性", () => {
  const source = readAllSource();

  test("/api/leave/apply 的查重和余额校验必须在事务内", () => {
    // 定位 apply 路由
    const start = source.indexOf("router.post('/api/leave/apply'");
    assert.ok(start > -1, "找不到 /api/leave/apply 路由");
    const end = source.indexOf("router.", start + 10);
    const body = source.slice(start, end > -1 ? end : source.length);

    // 事务必须存在
    assert.ok(body.includes("db.transaction("), "apply 里没有事务");
    // 查重 SQL 必须在事务之后（在事务体内）
    const txPos = body.indexOf("db.transaction(");
    const dupPos = body.indexOf("status NOT IN ('cancelled','rejected','draft')");
    assert.ok(dupPos > txPos,
      "查重 SQL 在事务外面 —— 仍然会有 TOCTOU 竞态");
    // 余额校验的 SUM 也必须在事务内
    const sumPos = body.indexOf("COALESCE(SUM(days),0)");
    assert.ok(sumPos > txPos, "余额校验在事务外面");
    // INSERT 必须在事务内
    const insertPos = body.indexOf("INSERT INTO leave_records");
    assert.ok(insertPos > txPos, "INSERT 在事务外面");
  });

  test("apply 的失败分支在事务外处理（不在事务里 return res）", () => {
    const start = source.indexOf("router.post('/api/leave/apply'");
    const end = source.indexOf("router.", start + 10);
    const body = source.slice(start, end > -1 ? end : source.length);
    const txStart = body.indexOf("db.transaction(");
    // 事务回调结束：找 ")();" 的位置
    const txEnd = body.indexOf("})();", txStart);
    assert.ok(txEnd > txStart, "找不到事务结束标记");
    const txBody = body.slice(txStart, txEnd);
    assert.ok(!/res\.(json|status)/.test(txBody),
      "事务体内有 res.json/res.status");
    // 但事务外要有 res.json（正常返回）
    assert.ok(/res\.json\(\{\s*ok:\s*true/.test(body.slice(txEnd)),
      "事务外没有正常返回");
  });
});

describe("leave.js — 审计日志与业务写入同事务", () => {
  const source = readAllSource();

  /**
   * 从 router.post('/path' 这种真实定义处截取到下一个路由定义。
   * 第一版用 source.indexOf('/api/leave/supplement') 定位，结果命中的
   * 是上方注释里的路径 —— 截出来只有 211 个字符的注释块，
   * 测试报「没有事务」但其实代码是对的。字符串搜索太脆弱，
   * 这里改成匹配 `router.xxx('path'` 这种真实调用。
   */
  function sliceRoute(pathPattern, method = null) {
    const verbs = method ? method : "get|post|put|patch|delete";
    const re = new RegExp(`router\\.(${verbs})\\(\\s*'[^']*${pathPattern}[^']*'`);
    const m = source.match(re);
    if (!m) return null;
    const start = m.index;
    // 下一个路由定义（或文件末尾）
    const rest = source.slice(start + m[0].length);
    const nextMatch = rest.match(/\nrouter\.(get|post|put|patch|delete)\(/);
    const end = nextMatch ? start + m[0].length + nextMatch.index : source.length;
    return source.slice(start, end);
  }

  // 这些接口都是「改业务表 + 写 admin_logs」，必须同生共死
  // [路径特征, 方法, 中文标签, 用来确认找对了路段的特征串]
  // 注意 POST /rights 前面还有 GET /rights，不指定方法会截到 GET（无日志）
  const cases = [
    ["supplement", "post", "补录", "INSERT INTO admin_logs"],
    ["/:id/note", "patch", "备注", "'休假备注'"],
    ["/api/leave/rights", "post", "新增权益", "writeAdminLog"],
  ];

  for (const [pathPattern, method, label, marker] of cases) {
    test(`${label} 的业务写入和日志在同一事务`, () => {
      const body = sliceRoute(pathPattern, method);
      assert.ok(body, `找不到路由 ${method.toUpperCase()} ${pathPattern}`);
      assert.ok(body.includes(marker),
        `截取的路段里没有 "${marker}"，可能定位错了路由 —— 测试本身有问题`);
      assert.ok(body.includes("db.transaction("), `${label} 没有事务`);
      const txPos = body.indexOf("db.transaction(");
      const logPos = body.indexOf(marker);
      assert.ok(logPos > txPos, `${label} 的日志写入在事务外`);
    });
  }

  test("删除记录的业务写入和日志在同一事务", () => {
    // DELETE /api/leave/:id 用的是 router.delete('...')
    const m = source.match(/router\.delete\(\s*'\/api\/leave\/:id'/);
    assert.ok(m, "找不到 DELETE /api/leave/:id");
    const start = m.index;
    const rest = source.slice(start + m[0].length);
    const nextMatch = rest.match(/\nrouter\.(get|post|put|patch|delete)\(/);
    const body = source.slice(start, nextMatch ? start + m[0].length + nextMatch.index : source.length);
    assert.ok(body.includes("db.transaction("), "删除记录没有事务");
    assert.ok(body.indexOf("DELETE FROM leave_records") > body.indexOf("db.transaction("),
      "DELETE 在事务外");
    assert.ok(body.includes("'休假删除'"), "缺少删除日志");
  });
});
