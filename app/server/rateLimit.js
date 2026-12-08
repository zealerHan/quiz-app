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

// ─── 组员登录（工号 + 手机尾号）专用参数（2026-12-09）──────────────────────
// 为什么不复用上面那套：组员登录的失败口径不同。
//   · 管理员：密码是长串，正常用户几乎不会输错，5分钟10次足够。
//   · 组员：尾号只有4位，输错很正常；而且一个班组的办公网是同一个出口 IP
//     （实测 219.139.231.226 下有 3 个工号、100 次登录），
//     只按 IP 限流会把整个班组一起锁掉。
// 策略：按「工号」为主维度（挡住爆破某个工号），「IP」为兜底维度（挡住
//       换工号扫尾号的脚本），两个维度分别给宽松配额。
//   单个工号：5 分钟内错 5 次就锁 —— 4位尾号剩 9994 种可能，爆破要 830 年
//   单个 IP ：5 分钟内错 20 次就锁 —— 够 20 个人各错一次，不影响正常使用
const MEMBER_WINDOW_MS = 5 * 60 * 1000;
const MEMBER_MAX_PER_STAFF = 5;    // 单工号失败上限
const MEMBER_MAX_PER_IP = 20;      // 单 IP 失败上限（含所有工号）

/** 工号 -> { count, firstAt } */
const memberPerStaff = new Map();
/** ip -> { count, firstAt } */
const memberPerIp = new Map();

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

// ═══════════════════════════════════════════════════════════════════════════
// 组员登录限速（工号 + 手机尾号）—— 2026-12-09
//
// 为什么需要：/api/login 此前完全没有限流。工号格式固定、尾号只有 4 位，
//   挂在公网上一段脚本几分钟就能把某个工号的尾号撞出来。
//   （管理员那边 2026-11-29 已加，组员这边漏了。）
//
// 为什么按「工号 + IP」双维度而不是只按 IP：
//   班组办公网是同一个出口 IP（实测一个 IP 下有 3 个工号），
//   只按 IP 计会把整个班组一起锁。所以主维度是工号，IP 只作兜底。
// ═══════════════════════════════════════════════════════════════════════════

function pruneRecord(map, key, windowMs) {
  const rec = map.get(key);
  if (!rec) return null;
  if (nowMs() - rec.firstAt > windowMs) {
    map.delete(key);
    return null;
  }
  return rec;
}

/**
 * 组员登录前检查：超限就返回 429。
 * 用法：router.post('/api/login', memberLoginRateLimit, handler)
 *
 * 工号从 req.body.staffId 取，做的是「宽松归一化」——只去非数字字符，
 * 不复用 routes/admin.js 的 normalizeStaffId（那需要 parseInt，
 * 而 'abc' 会变 NaN，无法作为 key）。这里只求「同一个工号归一到同一个 key」，
 * 所以去前导零即可，出错也没关系：错了就多开一个计数桶，不会放过爆破。
 */
function memberLoginRateLimit(req, res, next) {
  const ip = clientIp(req) || 'unknown';

  // 取工号做 key：去 Y/y 前缀、去非数字、去前导零
  const rawId = req.body && req.body.staffId != null ? String(req.body.staffId) : '';
  let staffKey = rawId.replace(/^[Yy]/, '').replace(/[^0-9]/g, '');
  if (staffKey) staffKey = staffKey.replace(/^0+/, '') || '0';
  req._memberStaffKey = staffKey;
  req._memberIp = ip;

  // ① 工号维度（主）：挡住盯着一个工号爆破尾号
  if (staffKey) {
    const rec = pruneRecord(memberPerStaff, staffKey, MEMBER_WINDOW_MS);
    if (rec && rec.count >= MEMBER_MAX_PER_STAFF) {
      const waitSec = Math.max(1, Math.ceil((rec.firstAt + MEMBER_WINDOW_MS - nowMs()) / 1000));
      console.warn(`[rateLimit] 工号 ${staffKey} 尾号错误 ${rec.count} 次，锁 ${waitSec}s`);
      return res.status(429).json({
        error: `手机尾号错误次数过多，请 ${Math.ceil(waitSec / 60)} 分钟后再试，或联系班组长`,
        retryAfterSec: waitSec,
      });
    }
  }

  // ② IP 维度（兜底）：挡住换工号扫尾号的脚本
  const ipRec = pruneRecord(memberPerIp, ip, MEMBER_WINDOW_MS);
  if (ipRec && ipRec.count >= MEMBER_MAX_PER_IP) {
    const waitSec = Math.max(1, Math.ceil((ipRec.firstAt + MEMBER_WINDOW_MS - nowMs()) / 1000));
    console.warn(`[rateLimit] IP ${ip} 登录失败 ${ipRec.count} 次，锁 ${waitSec}s`);
    return res.status(429).json({
      error: `登录失败次数过多，请 ${Math.ceil(waitSec / 60)} 分钟后再试`,
      retryAfterSec: waitSec,
    });
  }

  next();
}

/** 组员登录失败时调用，工号和 IP 两个桶都记一笔 */
function recordMemberLoginFail(req) {
  const ip = req._memberIp || clientIp(req) || 'unknown';
  const staffKey = req._memberStaffKey;

  if (staffKey) {
    const rec = pruneRecord(memberPerStaff, staffKey, MEMBER_WINDOW_MS);
    if (rec) rec.count += 1;
    else memberPerStaff.set(staffKey, { count: 1, firstAt: nowMs() });
  }

  const ipRec = pruneRecord(memberPerIp, ip, MEMBER_WINDOW_MS);
  if (ipRec) ipRec.count += 1;
  else memberPerIp.set(ip, { count: 1, firstAt: nowMs() });
}

/**
 * 组员登录成功时调用。
 * 只清「这个工号」的失败计数，不清 IP —— 否则一个人登录成功
 * 就把同 IP 下其他人的失败记录洗掉了，兜底维度失效。
 */
function recordMemberLoginSuccess(req) {
  const staffKey = req._memberStaffKey;
  if (staffKey) memberPerStaff.delete(staffKey);
}

/** 供测试/运维查询组员限速状态 */
function _memberStats() {
  const dump = (map, field) => [...map.entries()].map(([k, r]) => ({
    [field]: k, count: r.count, ageSec: Math.round((nowMs() - r.firstAt) / 1000),
  }));
  return {
    staffs: dump(memberPerStaff, 'staff'),
    ips: dump(memberPerIp, 'ip'),
    windowSec: MEMBER_WINDOW_MS / 1000,
    maxPerStaff: MEMBER_MAX_PER_STAFF,
    maxPerIp: MEMBER_MAX_PER_IP,
  };
}

/** 供测试使用：清空组员限速计数 */
function _resetMemberStats() {
  memberPerStaff.clear();
  memberPerIp.clear();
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

module.exports = {
  loginRateLimit, recordLoginFail, recordLoginSuccess, _stats,
  memberLoginRateLimit, recordMemberLoginFail, recordMemberLoginSuccess,
  _memberStats, _resetMemberStats,
};
