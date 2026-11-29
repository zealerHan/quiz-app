// test/errors.test.js
//
// 错误响应脱敏测试（2026-11-29）
//
// 为什么测：
//   原来 34 处 res.status(500).json({ error: e.message }) 把数据库内部错误
//   直接吐给浏览器 —— 泄露 SQL 片段、表名列名、文件路径。
//   改完必须验证：内部细节真的不出来了，但用户能拿到一个可追查的 requestId。

import { test, describe } from "node:test";
import assert from "node:assert";

import { serverError, badRequest, newRequestId } from "../server/errors.js";

function mkRes() {
  return {
    statusCode: 200,
    body: null,
    headersSent: false,
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
}

// 屏蔽 console.error，避免测试输出被堆栈刷屏，同时捕获它以断言
function captureError(fn) {
  const orig = console.error;
  const logs = [];
  console.error = (...a) => logs.push(a.join(" "));
  try { return { ret: fn(), logs }; } finally { console.error = orig; }
}

describe("serverError — 内部错误不外泄", () => {
  test("数据库内部错误不返回给前端", () => {
    const res = mkRes();
    const err = new Error("no such column: note");
    captureError(() => serverError(res, err, "leave/apply"));

    assert.equal(res.statusCode, 500);
    assert.ok(!res.body.error.includes("no such column"), "前端不该看到 SQL 错误");
    assert.ok(!res.body.error.includes("note"), "前端不该看到列名");
    assert.equal(res.body.error, "服务暂时不可用，请稍后重试");
  });

  test("文件路径不外泄", () => {
    const res = mkRes();
    const err = new Error("ENOENT: no such file or directory, open '/app/data/quiz.db'");
    captureError(() => serverError(res, err, "backup"));
    assert.ok(!JSON.stringify(res.body).includes("/app/data"), "不该暴露文件路径");
  });

  test("SQLITE_BUSY 这类内部状态不外泄", () => {
    const res = mkRes();
    captureError(() => serverError(res, new Error("SQLITE_BUSY: database is locked"), "quiz/answer"));
    assert.ok(!res.body.error.includes("SQLITE"), "不该暴露 SQLite 内部状态");
  });

  test("返回 requestId 便于追查", () => {
    const res = mkRes();
    captureError(() => serverError(res, new Error("x"), "test"));
    assert.ok(res.body.requestId, "应该有 requestId");
    assert.equal(res.body.requestId.length, 8, "requestId 应为 8 位十六进制");
    assert.match(res.body.requestId, /^[0-9a-f]{8}$/);
  });

  test("完整错误确实写进了服务端日志", () => {
    const res = mkRes();
    const { logs } = captureError(() => serverError(res, new Error("no such column: note"), "leave/apply"));
    const all = logs.join("\n");
    assert.ok(all.includes("no such column: note"), "日志里必须有原始错误");
    assert.ok(all.includes("leave/apply"), "日志里必须有发生位置");
    assert.ok(all.includes(res.body.requestId), "日志里必须带上 requestId 才能对上");
  });

  test("每次错误 requestId 不同", () => {
    const r1 = mkRes(), r2 = mkRes();
    captureError(() => serverError(r1, new Error("a"), "t"));
    captureError(() => serverError(r2, new Error("b"), "t"));
    assert.notEqual(r1.body.requestId, r2.body.requestId);
  });

  test("已发送响应头时不再第二次写（避免 Express 报错）", () => {
    const res = mkRes();
    res.headersSent = true;
    const { ret } = captureError(() => serverError(res, new Error("late"), "t"));
    assert.equal(ret, undefined, "headersSent 后应直接返回，不调 res.json");
    assert.equal(res.statusCode, 200, "不该再改状态码");
  });

  test("可以自定义给用户看的话", () => {
    const res = mkRes();
    captureError(() => serverError(res, new Error("internal"), "t", "导出失败，请稍后重试"));
    assert.equal(res.body.error, "导出失败，请稍后重试");
    assert.ok(!res.body.error.includes("internal"));
  });

  test("传字符串而非 Error 也不崩", () => {
    const res = mkRes();
    captureError(() => serverError(res, "something bad", "t"));
    assert.equal(res.statusCode, 500);
    assert.ok(res.body.requestId);
  });
});

describe("badRequest — 业务提示原样返回", () => {
  test("开发者写的中文提示应该给用户看到", () => {
    const res = mkRes();
    badRequest(res, "题库中还有 5 道题目，请先删除后再删除题库");
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error, "题库中还有 5 道题目，请先删除后再删除题库");
    assert.equal(res.body.requestId, undefined, "业务错误不需要 requestId");
  });

  test("可指定状态码", () => {
    const res = mkRes();
    badRequest(res, "未登录", 401);
    assert.equal(res.statusCode, 401);
  });
});

describe("newRequestId", () => {
  test("格式稳定且不重复", () => {
    const ids = new Set();
    for (let i = 0; i < 200; i++) {
      const id = newRequestId();
      assert.match(id, /^[0-9a-f]{8}$/);
      ids.add(id);
    }
    assert.ok(ids.size > 190, `200 次应有足够随机性，实际 ${ids.size} 个不同`);
  });
});
