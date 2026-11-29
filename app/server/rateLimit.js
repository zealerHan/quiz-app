// server/rateLimit.js
// 登录接口限速（2026-11-29）
//
// 为什么需要：
//   /api/admin/login 完全没有次数限制，密码又是 admin530/admin888 这种
//   弱口令。挂在公网上，任何人写个循环几秒钟就能爆破出来。
//   而且接口返回只有「密码错误」，攻破后没有任何痕迹。
//
// 为什么不用第三方包：
//   express-rate-limit 要装新依赖，而这里只需要保护一个登录接口。
//   自己写 40 行够用，也不给生产镜像增体积。
//
// 策略（内存计数，重启清零——对登录爆破足够了）：
//   · 同一 IP：5 分钟内最多 10 次失败，超出直接 429
//   · 登录成功后清零该 IP 的失败计数
//   · 全局：5 分钟内最多 60 次失败，防止换 IP 分布式爆破
//
// 局限（写清楚，别当它是万能的）：
//   · 单进程内存计数。若以后起多副本，计数不共享，需要换 Redis
//   · 攻击者用大量代理 IP 仍可能绕过 IP 维度，靠全局计数兜底
//   · 重启即重置，刻意设计成如此（重启不应让正常用户被误锁）

const { clientIp } = require('./loginDevices');

const WINDOW_MS = 5 * 60 * 1000;   // 5 分钟窗口
const MAX_PER_IP = 10;             // 单 IP 失败上限
const MAX_GLOBAL = 60;             // 全局失败上限

/** ip -> { count, firstAt } */
const perIp = new Map();
/** 全局失败记录（滑动窗口内的失败时间戳） */
let globalFails = [];

function nowMs() { return Date.now(); }

function pruneGlobal() {
  const cutoff = nowMs() - WINDOW_MS;
  globalFails = globalFails.filter(t => t > cutoff);
}

function pruneIp(ip) {
  const rec = perIp.get(ip);
  if (!rec) return null;
  if (nowMs() - rec.firstAt > WINDOW_MS) {
    perIp.delete(ip);
    return null;
  }
  return rec;
}

/**
 * 登录前检查：超限就返回 429。
 * 用法：router.post('/api/admin/login', loginRateLimit, handler)
 */
function loginRateLimit(req, res, next) {
  const ip = clientIp(req) || 'unknown';

  pruneGlobal();
  if (globalFails.length >= MAX_GLOBAL) {
    console.warn('[rateLimit] 全局登录失败次数超限，暂时拒绝');
    return res.status(429).json({
      error: '尝试次数过多，请 5 分钟后再试',
      retryAfterSec: 300,
    });
  }

  const rec = pruneIp(ip);
  if (rec && rec.count >= MAX_PER_IP) {
    const waitSec = Math.max(1, Math.ceil((rec.firstAt + WINDOW_MS - nowMs()) / 1000));
    console.warn(`[rateLimit] IP ${ip} 登录失败 ${rec.count} 次，锁 ${waitSec}s`);
    return res.status(429).json({
      error: `密码错误次数过多，请 ${Math.ceil(waitSec / 60)} 分钟后再试`,
      retryAfterSec: waitSec,
    });
  }

  req._loginIp = ip;
  next();
}

/** 登录失败时调用，记账 */
function recordLoginFail(req) {
  const ip = req._loginIp || clientIp(req) || 'unknown';
  const rec = pruneIp(ip);
  if (rec) {
    rec.count += 1;
  } else {
    perIp.set(ip, { count: 1, firstAt: nowMs() });
  }
  pruneGlobal();
  globalFails.push(nowMs());
}

/** 登录成功时调用，清掉该 IP 的失败计数 */
function recordLoginSuccess(req) {
  const ip = req._loginIp || clientIp(req) || 'unknown';
  perIp.delete(ip);
}

/** 供测试/运维查询当前状态 */
function _stats() {
  pruneGlobal();
  return {
    ips: [...perIp.entries()].map(([ip, r]) => ({ ip, count: r.count, ageSec: Math.round((nowMs() - r.firstAt) / 1000) })),
    globalFails: globalFails.length,
    windowSec: WINDOW_MS / 1000,
    maxPerIp: MAX_PER_IP,
    maxGlobal: MAX_GLOBAL,
  };
}

module.exports = { loginRateLimit, recordLoginFail, recordLoginSuccess, _stats };
