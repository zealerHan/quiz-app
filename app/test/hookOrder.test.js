// test/hookOrder.test.js
//
// 检查 WorkshopScreen 里 hook 调用与依赖的定义顺序（2026-11-29）
//
// ─── 为什么写这个 ──────────────────────────────────────────────
// 拆 hook 时踩了两次同一类坑：
//   1. useTrainPlan 调用写在第 79 行，但 ensurePwd 在第 185 行定义
//      → 运行时 ReferenceError（TDZ），页面直接白屏
//   2. 移动代码块时按行数插入，丢了收尾的 }; → 构建失败
// 两次都是「构建通过 / 构建失败」才发现，太晚。
//
// check_deps.py 抓不到这类问题：它只看「函数名有没有定义」，
// 不看「定义在第几行」。ESLint 的 no-use-before-define 能抓，
// 但这个项目没配 lint 规则（配置成本 > 收益，见 check_deps.py 的设计取舍）。
//
// 所以写一个针对性的静态检查：解析 WorkshopScreen 里所有
// `const xxx = ...` 的定义行号，然后看 hook 调用的参数
// 是否都在这之前出现。

import { test, describe } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = join(__dirname, "..", "src", "screens", "WorkshopScreen.jsx");

/**
 * 从源码里提取「名字 → 首次定义行号」
 * 覆盖：const [a, setA] = useState(...)、const fn = ...、let/var/function
 */
function collectDefinitions(lines) {
  const defs = new Map();
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    // const [a, b] = ...
    let m = l.match(/^\s*(?:const|let|var)\s*\[\s*([A-Za-z_$][\w$]*)/);
    if (m && !defs.has(m[1])) { defs.set(m[1], i + 1); continue; }
    // const name = ...
    m = l.match(/^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);
    if (m && !defs.has(m[1])) { defs.set(m[1], i + 1); continue; }
    // function name(
    m = l.match(/^\s*function\s+([A-Za-z_$][\w$]*)\s*\(/);
    if (m && !defs.has(m[1])) { defs.set(m[1], i + 1); }
  }
  return defs;
}

/** 找某个 hook 调用的行号和传给它的参数名 */
function findHookCall(lines, hookName) {
  for (let i = 0; i < lines.length; i++) {
    const idx = lines[i].indexOf(`${hookName}(`);
    if (idx === -1) continue;
    // 收集可能跨行的参数（简单起见只看同一行 + 后续 5 行）
    const chunk = lines.slice(i, i + 6).join(" ");
    const start = chunk.indexOf(`${hookName}(`) + hookName.length + 1;
    const end = chunk.indexOf(")", start);
    const argStr = end > start ? chunk.slice(start, end) : "";
    // 对象解构里的 key（忽略冒号后的别名、注释）
    const keys = [];
    for (const part of argStr.split(",")) {
      const cleaned = part.replace(/\/\/.*$/, "").trim();
      if (!cleaned) continue;
      const km = cleaned.match(/^([A-Za-z_$][\w$]*)\s*:/);
      if (km) { keys.push(km[1]); continue; }
      const sm = cleaned.match(/^([A-Za-z_$][\w$]*)/);
      if (sm && sm[1] !== "undefined") keys.push(sm[1]);
    }
    return { line: i + 1, args: keys };
  }
  return null;
}

describe("WorkshopScreen — hook 依赖顺序", () => {
  const source = readFileSync(SRC, "utf-8");
  const lines = source.split("\n");
  const defs = collectDefinitions(lines);

  for (const hookName of ["useTrainPlan", "usePhotoAlbum"]) {
    const call = findHookCall(lines, hookName);

    test(`${hookName} 被调用`, () => {
      assert.ok(call, `应该在 WorkshopScreen 里找到 ${hookName}(...)`);
    });

    test(`${hookName} 的参数都在调用之前定义`, () => {
      assert.ok(call, `${hookName} 没找到`);
      const after = [];
      const unknown = [];
      for (const arg of call.args) {
        // user 是组件 props（函数参数解构），不在 defs 里
        if (arg === "user") continue;
        const defLine = defs.get(arg);
        if (defLine === undefined) {
          // 找不到定义 —— 这才是最危险的情况：拼写错了或根本没定义。
          // 第一版这里直接 continue 跳过，导致「故意改错变量名」的
          // 回归测试仍然全绿，测试等于安慰剂。必须报出来。
          unknown.push(arg);
          continue;
        }
        if (defLine >= call.line) after.push(`${arg}(第${defLine}行)`);
      }
      assert.deepEqual(
        unknown, [],
        `${hookName} 的参数里有未定义的变量（拼写错误或漏了定义）：${unknown.join(", ")}`
      );
      assert.deepEqual(
        after, [],
        `${hookName} 第 ${call.line} 行用了后面才定义的变量，运行时会是 TDZ 错误：${after.join(", ")}`
      );
    });
  }

  test("useTrainPlan 必须在 usePhotoAlbum 之前（photo 要用 plan）", () => {
    const planCall = findHookCall(lines, "useTrainPlan");
    const photoCall = findHookCall(lines, "usePhotoAlbum");
    assert.ok(planCall && photoCall);
    assert.ok(planCall.line < photoCall.line,
      `useTrainPlan 在第 ${planCall.line} 行，usePhotoAlbum 在第 ${photoCall.line} 行 —— 顺序反了`);
  });

  test("从 hook 解构出来的名字，主文件里不该再重新定义", () => {
    for (const hookVar of ["planApi", "photo"]) {
      const re = new RegExp(`const \\{[^}]*\\} = ${hookVar};`, "s");
      const m = source.match(re);
      if (!m) continue;
      const names = new Set();
      for (const part of m[0].replace(/const \{|\} = \w+;?/g, "").split(",")) {
        const cleaned = part.trim();
        if (!cleaned) continue;
        const nm = cleaned.split(":")[0].trim();
        if (nm) names.add(nm);
      }
      for (const n of names) {
        // 允许 xxx: yyy 形式 —— 别名才是本地名
        const aliasMatch = m[0].match(new RegExp(`\\b${n}\\s*:\\s*([A-Za-z_$][\\w$]*)`));
        const localName = aliasMatch ? aliasMatch[1] : n;
        // 本地名除了解构处之外，不该有第二个 `const localName =` 定义
        const occurrences = (source.match(new RegExp(`const\\s+(?:\\[[^\\]]*\\b)?${localName}\\b`, "g")) || []).length;
        assert.ok(occurrences <= 1,
          `${localName} 既从 ${hookVar} 解构，又在主文件里重新定义了（${occurrences} 处）`);
      }
    }
  });

  test("class 里不该有重复的顶层函数定义", () => {
    const seen = new Map();
    const dups = [];
    lines.forEach((l, i) => {
      const m = l.match(/^  const ([A-Za-z_$][\w$]*) = (?:async )?\(?/);
      if (!m) return;
      if (seen.has(m[1])) dups.push(`${m[1]}（第${seen.get(m[1])}行 vs 第${i + 1}行）`);
      else seen.set(m[1], i + 1);
    });
    assert.deepEqual(dups, [], `重复定义：${dups.join(", ")}`);
  });
});
