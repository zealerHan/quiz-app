// test/memberRateLimit.test.js
//
// 组员登录限速测试（2026-12-09）
//
// 为什么测这个：
//   /api/login 此前完全没有限流，工号格式固定 + 手机尾号只有 4 位，
//   挂公网上几分钟就能撞出尾号。加限流后必须验证三件事：
//     1) 真的会锁（不然等于没加）
//     2) 不会误伤同一个 WiFi 下的其他组员（班组办公网共用一个出口 IP）
//     3) 登录成功后计数清零，不会越攒越多把正常用户锁死

import { test, describe, beforeEach } from "node:test";
import assert from "node:assert";

import {
  memberLoginRateLimit,
  recordMemberLoginFail,
  recordMemberLoginSuccess,
  _memberStats,
  _resetMemberStats,
} from "../server/rateLimit.js";

function mkReq(staffId, ip = "1.1.1.1") {
  return {
    body: { staffId, phoneTail: "1234" },
    headers: { "cf-connecting-ip": ip },
    socket: { remoteAddress: ip },
  };
}

function mkRes() {
  return {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
}

// 走一遍「检查 → 放行/拦截」，返回是否放行
function attempt(staffId, ip) {
  const req = mkReq(staffId, ip), res = mkRes();
  let passed = false;
  memberLoginRateLimit(req, res, () => { passed = true; });
  return { passed, res, req };
}

// 模拟一次失败：先检查（此时应放行），再记账
function failOnce(staffId, ip) {
  const r = attempt(staffId, ip);
  if (r.passed) recordMemberLoginFail(r.req);
  return r;
}

beforeEach(() => {
  _resetMemberStats();
});

describe("组员登录限速", () => {
  test("同一工号前 5 次失败放行，第 6 次起返回 429", () => {
    const ip = "10.1.0.1", id = "37001";
    for (let i = 1; i <= 5; i++) {
      const r = failOnce(id, ip);
      assert.equal(r.passed, true, `第 ${i} 次不该被拦`);
    }
    const r6 = attempt(id, ip);
    assert.equal(r6.passed, false, "第 6 次应该被拦住");
    assert.equal(r6.res.statusCode, 429);
    assert.ok(r6.res.body.error.includes("次数过多"), "应提示次数过多");
    assert.ok(r6.res.body.retryAfterSec > 0, "应给出等待秒数");
  });

  test("一个工号被锁，不影响同 IP 下其他工号（班组共用 WiFi 的关键）", () => {
    const ip = "10.1.0.2";      // 同一个出口 IP —— 班组办公网
    // 把 A 工号打满锁掉
    for (let i = 0; i < 5; i++) failOnce("37001", ip);
    assert.equal(attempt("37001", ip).passed, false, "A 应被锁");

    // 同 IP 的 B 工号必须还能登
    const b = attempt("37002", ip);
    assert.equal(b.passed, true, "同 IP 的 B 工号不该被 A 连累");

    // 同 IP 的 C 工号也要能登
    assert.equal(attempt("37003", ip).passed, true, "C 工号不该被连累");
  });

  test("不同工号之间的失败计数互不干扰", () => {
    const ip = "10.1.0.3";
    for (let i = 0; i < 4; i++) failOnce("37001", ip);
    // 37001 只剩 1 次机会，但 37002 应该是全新的
    const stats = _memberStats();
    const a = stats.staffs.find(s => s.staff === "37001");
    assert.equal(a.count, 4, "37001 应记 4 次");
    assert.equal(stats.staffs.find(s => s.staff === "37002"), undefined, "37002 不该有记录");
  });

  test("登录成功清掉该工号的失败计数", () => {
    const ip = "10.1.0.4", id = "37001";
    for (let i = 0; i < 4; i++) failOnce(id, ip);
    assert.equal(_memberStats().staffs.find(s => s.staff === id).count, 4);

    // 第 5 次成功
    const ok = attempt(id, ip);
    assert.equal(ok.passed, true);
    recordMemberLoginSuccess(ok.req);

    // 计数归零，可以重新错 5 次
    assert.equal(_memberStats().staffs.find(s => s.staff === id), undefined, "成功后应清零");
    for (let i = 0; i < 5; i++) {
      assert.equal(failOnce(id, ip).passed, true, `清零后第 ${i + 1} 次应放行`);
    }
  });

  test("登录成功只清工号计数，不清 IP 计数（防一个人洗掉全组的账）", () => {
    const ip = "10.1.0.5";
    for (let i = 0; i < 3; i++) failOnce("37001", ip);
    for (let i = 0; i < 3; i++) failOnce("37002", ip);
    // 此时 IP 共 6 次失败
    assert.equal(_memberStats().ips.find(x => x.ip === ip).count, 6);

    // 37001 登成功
    const ok = attempt("37001", ip);
    recordMemberLoginSuccess(ok.req);

    // IP 计数不能被清掉，否则兜底维度形同虚设
    assert.equal(_memberStats().ips.find(x => x.ip === ip).count, 6, "IP 计数不该被成功登录清掉");
  });

  test("IP 兜底：换工号扫尾号，累计 20 次后锁 IP", () => {
    const ip = "10.1.0.6";
    // 每次换一个工号，逐个工号都不会触发 5 次上限
    for (let i = 0; i < 20; i++) {
      const r = failOnce(String(37100 + i), ip);
      assert.equal(r.passed, true, `第 ${i + 1} 个工号应放行（工号维度未超）`);
    }
    // 第 21 次，即使换新工号也要被 IP 维度拦住
    const r21 = attempt("37999", ip);
    assert.equal(r21.passed, false, "第 21 次应被 IP 维度拦住");
    assert.equal(r21.res.statusCode, 429);
    assert.ok(r21.res.body.error.includes("失败次数过多"));
  });

  test("换 IP 可以绕开工号锁——已知局限，不等于漏洞", () => {
    // 工号维度和 IP 无关，所以换 IP 也锁得住同一个工号
    for (let i = 0; i < 5; i++) failOnce("37001", "10.1.0.7");
    assert.equal(attempt("37001", "10.1.0.8").passed, false,
      "换 IP 后同一工号仍应被锁（工号维度与 IP 无关）");
  });

  test("工号格式容错：Y 前缀、前导零、空格归一到同一个计数桶", () => {
    const ip = "10.1.0.9";
    // 同一个工号的不同写法，都必须算同一个桶
    failOnce("3743", ip);
    failOnce("Y3743", ip);
    failOnce("03743", ip);
    failOnce("y03743", ip);
    failOnce("Y 03743", ip);

    const stats = _memberStats();
    const buckets = stats.staffs.filter(s => s.staff === "3743");
    assert.equal(buckets.length, 1, "五种写法应归一到一个桶");
    assert.equal(buckets[0].count, 5, "应累计 5 次");

    // 第 6 次必须锁住
    assert.equal(attempt("3743", ip).passed, false, "归一化失败会导致绕过限流");
  });

  test("尾号错 5 次后，即使输入正确尾号也要先等（防在线爆破）", () => {
    const ip = "10.1.0.10", id = "37001";
    for (let i = 0; i < 5; i++) failOnce(id, ip);
    // 此时锁已生效，正确尾号也进不来 —— 这是刻意的：否则爆破者
    // 只要在窗口内持续试探，服务端没法区分「他猜对了」和「他还在猜」
    const r = attempt(id, ip);
    assert.equal(r.passed, false);
    assert.equal(r.res.statusCode, 429);
  });

  test("没有工号时只按 IP 维度计数，不报错", () => {
    const ip = "10.1.0.11";
    const req = { body: {}, headers: { "cf-connecting-ip": ip }, socket: {} };
    const res = mkRes();
    let passed = false;
    assert.doesNotThrow(() => {
      memberLoginRateLimit(req, res, () => { passed = true; });
    }, "缺工号不该抛异常（参数校验交给后面的 handler）");
    assert.equal(passed, true, "缺工号时仍应放行到 handler 去报 400");
  });
});
