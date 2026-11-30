// server/leave/common.js
//
// 休假模块的公共工具（2026-11-30 从 routes/leave.js 拆出）
//
// ─── 为什么单独一个文件 ──────────────────────────────────────
// 拆 leave.js（2517 行）时发现这批工具被多个业务块共用：
//   · 时间工具被「申报窗口」「周报」「导出」用
//   · reqStaffId 被 9 个接口用
//   · buildQuota 被主页、我的假期、全员总览用
// 如果它们留在某个具体业务文件里，其他文件 require 它会形成
// 奇怪的依赖链（算日期的文件去 require 申报路由）。所以单独抽出。
//
// ─── 内容 ──────────────────────────────────────────────────
// 时间：cstNow / cstParts / cstToday / isoWeekKey / mondayOf / addDaysStr
// 人员：reqStaffId（工号归一）
// 额度：buildQuota（某人某年的额度与已用）
// 日志：writeAdminLog

const { db } = require('../db');

const YEAR = new Date().getFullYear();

// ══════════════════════════════════════════════════════════════
// 北京时间工具（2026-11-25 统一）
//
// 为什么需要：容器跑在 UTC，直接 new Date().getHours()/getDay() 取到的是
// UTC 值，比北京时间慢 8 小时。后果：
//   · 北京时间 00:00-08:00 期间，UTC 还是前一天 →「本周」算成上一周，日历整周错位
//   · 17:00 截止判断在 09:00-17:00 全程失效（以为窗口还开着）
//
// 踩过的坑：new Date(now.toLocaleString('en-US',{timeZone:'Asia/Shanghai'}))
//   toLocaleString 产出字符串，再喂给 Date 构造器会按「容器本地时区」重新解析，
//   等于把上海时间当成 UTC，仍然差 8 小时 —— 看起来"转过了"其实没转。
//   正解：用 Intl.DateTimeFormat.formatToParts 直接取各字段，拼字符串。
// ══════════════════════════════════════════════════════════════

/** 北京时间的 'YYYY-MM-DD HH:mm' */
function cstNow() {
  return cstParts(new Date());
}

/** 任意 Date → 北京时间各字段 */
function cstParts(d) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t) => (p.find(x => x.type === t) || {}).value || '00';
  return {
    date: `${g('year')}-${g('month')}-${g('day')}`,
    time: `${g('hour')}:${g('minute')}:${g('second')}`,
    dt: `${g('year')}-${g('month')}-${g('day')} ${g('hour')}:${g('minute')}`,
  };
}

/** 北京时间今天 'YYYY-MM-DD' */
function cstToday() {
  return cstParts(new Date()).date;
}

/** ISO 周 key，2026-W50 这种 */
function isoWeekKey(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((t - yearStart) / 86400000) + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD' 加减天数，返回 'YYYY-MM-DD' */
function addDaysStr(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  // 用本地年月日拼，不用 toISOString（UTC 会跨日）
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 某天所在周的周一，'YYYY-MM-DD' */
function mondayOf(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDay() || 7;         // 周日=7
  d.setDate(d.getDate() - (day - 1));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ── 取请求者工号：只认请求头，不认 query ───────────────────────
// 工号容错（老韩 2026-11-26）：库存的是补零 5 位（03743），但老前端缓存的
// localStorage 里可能是旧写法（3743），直接把 3743 丢给 SQL 会查不到人。
// 所以这里统一按「数字部分 + 补零到5位」归一，匹配不到再退回原值。
function reqStaffId(req) {
  const raw = String(req.headers['x-staff-id'] || '').trim();
  if (!raw) return '';
  // 已经能在 staff 表里精确查到，直接用
  if (db.prepare('SELECT 1 FROM staff WHERE id=?').get(raw)) return raw;
  // 否则尝试归一：去 Y / 去空格 / 只留数字
  const digits = raw.replace(/^[Yy]/, '').replace(/\s/g, '').replace(/[^0-9]/g, '');
  if (!digits) return raw;
  const padded = digits.padStart(5, '0');
  if (db.prepare('SELECT 1 FROM staff WHERE id=?').get(padded)) return padded;
  // 工号位数不足 5 位也可能本来就存在（历史数据），退回原值交给下游报错
  return raw;
}

// ── 内部：算某人某年的额度与已用 ─────────────────────────────
function buildQuota(staffId, year = YEAR) {
  const q = db.prepare('SELECT * FROM leave_quota WHERE staff_id=? AND year=?').get(staffId, year);
  if (!q) return null;
  const today = cstToday();

  // 已休口径（老韩 2026-11-26 统一）：
  // 批准了就算扣，不管有没有休到 —— 因为批了就是定下来的事，余额不该还留着。
  //   ① 已发生且已验证/锁版 → 计入 used
  //   ② 已批准但还没到日期     → 也计入 used，另外单独标在 upcoming（即将休）
  //   ③ 还在审批中(submitted)  → 不计入 used，标在 pending（待审批）
  //   ④ 作废/驳回              → 一律不算
  // 旧口径是「end_date <= 今天才算已休」，导致谢安达
  // 11-29~12-01 批了、余额却还显示 2.5，跟管理页总览对不上。
  const rows = db.prepare(
    `SELECT leave_type, days, status, start_date, end_date
     FROM leave_records
     WHERE staff_id=? AND quota_year=? AND status NOT IN ('cancelled','rejected','draft')
     ORDER BY start_date`
  ).all(staffId, year);

  const used = {};        // 已批准（含已休完 + 还没休到的）
  const upcoming = {};    // 其中「还没开始休」的部分
  const pending = {};     // 待审批
  const ACTIVE = ['verified', 'locked', 'reported', 'released'];
  for (const r of rows) {
    const t = r.leave_type;
    if (ACTIVE.includes(r.status)) {
      used[t] = Math.round(((used[t] || 0) + r.days) * 10) / 10;
      if (r.end_date > today) {   // 还没休完 → 记进即将休
        upcoming[t] = Math.round(((upcoming[t] || 0) + r.days) * 10) / 10;
      }
    } else if (r.status === 'submitted' || r.status === 'cancel_pending') {
      pending[t] = Math.round(((pending[t] || 0) + r.days) * 10) / 10;
    }
  }

  const pack = (type, totalKey) => {
    const total = q[totalKey] || 0;
    const u = used[type] || 0;
    return {
      total,
      used: u,
      left: Math.round((total - u) * 10) / 10,
      upcoming: upcoming[type] || 0,   // 其中已批未休
      pending: pending[type] || 0,     // 待审批（不扣）
    };
  };

  return {
    year,
    annual_total: q.annual_total || 0,
    annual_used: used['年休'] || 0,
    marriage_total: q.marriage_total || 0,
    marriage_used: used['婚假'] || 0,
    paternity_total: q.paternity_total || 0,
    paternity_used: used['陪产假'] || 0,
    parental_total: q.parental_total || 0,
    parental_used: used['育儿假'] || 0,
    work_years_note: q.work_years_note || '',
    // 结构化明细：前端按假别渲染「已休X/剩Y」时直接取这里
    detail: {
      年休: pack('年休', 'annual_total'),
      婚假: pack('婚假', 'marriage_total'),
      陪产假: pack('陪产假', 'paternity_total'),
      育儿假: pack('育儿假', 'parental_total'),
    },
  };
}

/**
 * 写审计日志。
 *
 * ⚠ 2026-11-30 重要改动：去掉了 try-catch。
 *
 * 原来这里 catch 住异常只 console.warn，本意是「日志写失败不该影响主流程」。
 * 但 2026-11-30 给 8 个接口加事务之后，这个吞错变成了 bug：
 *   事务里 admin_logs 写失败 → 被 catch 吞掉 → 事务认为回调正常结束
 *   → 业务数据提交了，日志没了 → 加的事务等于白加
 *
 * 现在改成让异常正常抛出：
 *   · 在事务里 → 事务回滚，业务和日志同生共死（这才是我们要的）
 *   · 在事务外 → 冒泡到 serverError，接口报错，调用方知道没成功
 *
 * 为什么可以接受「日志失败导致操作失败」：admin_logs 是审计底线，
 * 少了日志的记录在事故追查时等于不存在。宁可让操作失败重试，
 * 也不要留下无法追溯的数据。
 */
function writeAdminLog(action, detail, adminName) {
  db.prepare('INSERT INTO admin_logs (action, detail, operator) VALUES (?,?,?)')
    .run(action, detail, adminName || '');
}

module.exports = {
  YEAR,
  cstNow, cstParts, cstToday, isoWeekKey, addDaysStr, mondayOf,
  reqStaffId, buildQuota, writeAdminLog,
};
