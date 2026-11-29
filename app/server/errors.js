// server/errors.js
// 统一错误响应（2026-11-29）
//
// 为什么需要：
//   路由里大量写 res.status(500).json({ error: String(e.message) })，
//   把数据库内部错误原样吐给浏览器。泄露的内容包括：
//     · SQL 语句片段和表名/列名（"no such column: note"）
//     · 文件系统路径（"/app/data/quiz.db"）
//     · better-sqlite3 内部报错（"SQLITE_BUSY: database is locked"）
//     · 唯一约束冲突暴露出的键值
//   这些对内部系统威胁不大，但等于给攻击者递情报，而且组员看到
//   "no such column" 完全不知道该怎么办。
//
// 做法：
//   · 开发者已知的业务错误（缺参数、状态不对）继续原样返回 —— 那些是自己写的
//     中文提示，本来就该给用户看
//   · 未预期的异常（数据库/文件/网络）统一返回一句人话 + 一个请求 id，
//     完整信息只进服务端日志
//   · 响应里带 requestId，老韩报障时提供这个 id，就能在日志里精确对上
//
// 原则：问「谁需要知道这个信息」。运维需要堆栈 → 日志；用户需要下一步做什么。

const crypto = require('crypto');

/** 生成一个短请求 id，方便用户在报障时提供 */
function newRequestId() {
  return crypto.randomBytes(4).toString('hex');
}

/**
 * 统一的 500 响应。完整错误只写日志，不回给前端。
 *
 * @param {import('express').Response} res
 * @param {Error|string} e      原始错误
 * @param {string} where        发生位置，如 'leave/apply'（写日志用）
 * @param {string} [userMsg]    给用户看的话，默认「服务暂时不可用，请稍后重试」
 */
function serverError(res, e, where, userMsg) {
  const requestId = newRequestId();
  const msg = e && e.message ? e.message : String(e);
  const stack = e && e.stack ? e.stack : '';
  console.error(`[${requestId}] ${where}: ${msg}\n${stack}`);
  if (res.headersSent) return;   // 已经开始发响应了，不能再写
  return res.status(500).json({
    error: userMsg || '服务暂时不可用，请稍后重试',
    requestId,
  });
}

/**
 * 校验类错误：消息是开发者自己写的中文提示，可以直接给用户看。
 * 这里单独开一个函数是为了让「能暴露什么」在代码里一眼可辨 ——
 * 看到 serverError 就知道不能暴露细节，看到 badRequest 就知道是安全的。
 */
function badRequest(res, msg, code = 400) {
  return res.status(code).json({ error: msg });
}

module.exports = { serverError, badRequest, newRequestId };
