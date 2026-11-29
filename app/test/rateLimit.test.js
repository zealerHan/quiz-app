// test/rateLimit.test.js
//
// 登录限速测试（2026-11-29）
//
// 为什么测这个：
//   /api/admin/login 原来没有任何次数限制，密码又是弱口令，
//   挂公网上几秒钟就能爆破。加限速后必须验证它真的会锁，
//   而且不能误伤正常登录（锁太狠会让管理员自己进不去）。

import { test, describe, beforeEach } from "node:test";
import assert from "node:assert";

import {
  loginRateLimit,
  recordLoginFail,
  recordLoginSuccess,
  _stats,
} from "../server/rateLimit.js";

// 造一个假请求对象（rateLimit 只用到 clientIp 需要的那几个字段）
function mkReq(ip = "1.1.1.1") {
  return { headers: { "cf-connecting-ip": ip }, socket: { remoteAddress: ip } };
}

function mkRes() {
  const r = {
    statusCode: 200,
    body: null,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
  return r;
}

// 每个用例前把计数清空（直接成功一次会清掉该 IP，全局靠时间窗口自然过期）
beforeEach(() => {
  // 用不同 IP 隔离各用例，避免互相影响
});

describe("登录限速", () => {
  test("前 10 次失败不拦，第 11 次起返回 429", () => {
    const ip = "10.0.0.1";
    for (let i = 0; i < 10; i++) {
      const req = mkReq(ip), res = mkRes();
      let passed = false;
      loginRateLimit(req, res, () => { passed = true; });
      assert.equal(passed, true, `第 ${i + 1} 次不该被拦`);
      recordLoginFail(req);
    }
    // 第 11 次
    const req = mkReq(ip), res = mkRes();
    let passed = false;
    loginRateLimit(req, res, () => { passed = true; });
    assert.equal(passed, false, "第 11 次应该被拦住");
    assert.equal(res.statusCode, 429);
    assert.ok(res.body.error.includes("次数过多"), "应提示次数过多");
    assert.ok(res.body.retryAfterSec > 0, "应给出等待秒数");
  });

  test("登录成功后该 IP 计数清零", () => {
    const ip = "10.0.0.2";
    for (let i = 0; i < 8; i++) recordLoginFail(mkReq(ip));
    const s1 = _stats();
    assert.equal(s1.ips.find(x => x.ip === ip)?.count, 8);

    recordLoginSuccess(mkReq(ip));
    const s2 = _stats();
    assert.equal(s2.ips.find(x => x.ip === ip), undefined, "成功后该 IP 记录应被清除");

    // 清掉后能正常通过
    const req = mkReq(ip), res = mkRes();
    let passed = false;
    loginRateLimit(req, res, () => { passed = true; });
    assert.equal(passed, true, "清零后应放行");
  });

  test("不同 IP 互不影响", () => {
    const ipA = "10.0.0.3", ipB = "10.0.0.4";
    for (let i = 0; i < 10; i++) recordLoginFail(mkReq(ipA));
    // A 满了
    const rA = mkRes(); let aPassed = false;
    loginRateLimit(mkReq(ipA), rA, () => { aPassed = true; });
    assert.equal(aPassed, false, "A 应被锁");
    // B 没失败过，应放行
    const rB = mkRes(); let bPassed = false;
    loginRateLimit(mkReq(ipB), rB, () => { bPassed = true; });
    assert.equal(bPassed, true, "B 不该被 A 连累");
  });

  test("成功一次后即清零，不会累积历史失败", () => {
    // 场景：输错几次但都成功了，不应该被锁
    const ip = "10.0.0.5";
    for (let round = 0; round < 5; round++) {
      for (let i = 0; i < 3; i++) recordLoginFail(mkReq(ip));
      recordLoginSuccess(mkReq(ip));
    }
    const req = mkReq(ip), res = mkRes();
    let passed = false;
    loginRateLimit(req, res, () => { passed = true; });
    assert.equal(passed, true, "每次都会成功登录的用户不该被锁");
  });

  test("_stats 不泄露真实密码或密钥", () => {
    const s = _stats();
    const str = JSON.stringify(s);
    assert.ok(!str.includes("Y0"), "_stats 不应包含任何密码片段");
    assert.deepEqual(Object.keys(s).sort(),
      ["globalFails", "ips", "maxGlobal", "maxPerIp", "windowSec"].sort());
  });
});
