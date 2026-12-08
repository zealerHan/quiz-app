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
const { calcDeductFromShifts } = require('../leaveDays');
const { sendToChannel } = require('../push');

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


// ══════════════════════════════════════════════════════════════
// 2026-11-30 从 routes/leave.js 移入的跨文件共用逻辑
// 拆分 leave.js（2517 行）时发现这批函数被多个业务块共用：
//   时间工具 → 申报窗口/周报/导出都用
//   reqStaffId → 8 个接口
//   buildQuota → 主页/我的假期/全员总览
//   申报窗口 getApplyWindow → 窗口状态/下周名单/周二确认/催报
//   通知 notifyLeaveOps → 申报/撤销
//   实线虚线判定 computeLeavePending → 首页日历/申报页日历
//   报表文本 buildAttendanceLine → 周批清单/考勤导出
// 如果留在某个具体业务文件里，其他文件 require 它会形成奇怪的依赖链，
// 所以统一放公共层。
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// 北京时间工具（2026-11-25 统一）
//
// 为什么需要：容器跑在 UTC，直接 new Date().getHours()/getDay() 取到的是 UTC 值，
// 比北京时间慢 8 小时。后果：
//   · 北京时间 00:00-08:00 期间，UTC 还是前一天 → 「本周」算成上一周，日历整周错位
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

// ── ISO 周 key（须在使用前定义，函数声明会提升，这里放前面便于阅读）──
function isoWeekKey(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((t - yearStart) / 86400000) + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

// ── 内部：算某人某年的额度与已用 ─────────────────────────────
function buildQuota(staffId, year = YEAR) {
  const q = db.prepare('SELECT * FROM leave_quota WHERE staff_id=? AND year=?').get(staffId, year);
  if (!q) return null;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });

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
  const ACTIVE = ['verified','locked','reported','released'];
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
      年休:   pack('年休', 'annual_total'),
      婚假:   pack('婚假', 'marriage_total'),
      陪产假: pack('陪产假', 'paternity_total'),
      育儿假: pack('育儿假', 'parental_total'),
    },
  };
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

// leave.js 里没有统一的 logAdmin，现有接口都是直接 INSERT admin_logs，这里保持一致
function writeAdminLog(action, detail, operator) {
  try {
    db.prepare('INSERT INTO admin_logs (action, detail, operator) VALUES (?,?,?)')
      .run(action, detail, operator || '');
  } catch (e) { console.warn('[leave] 写日志失败:', e.message); }
}

// ══════════════════════════════════════════════════════════════
// 申报窗口（老韩 2026-11-25 定）
//   「下周的申报日期按周一至周三来算，截止时间是周三的17:00截止」
//   即：本周一 00:00 ~ 本周三 17:00 是申报下周休假的时间窗。
//   过点后老韩要联系车场组班组长报下周休假人员名单。
// ══════════════════════════════════════════════════════════════
const APPLY_DEADLINE_HOUR = 17;

function getApplyWindow(todayStr) {
  const today = todayStr || cstToday();
  const monday = mondayOf(today);
  const wednesday = addDaysStr(monday, 2);
  const deadline = `${wednesday} ${String(APPLY_DEADLINE_HOUR).padStart(2, '0')}:00`;
  const nextMon = addDaysStr(monday, 7);
  const nextSun = addDaysStr(nextMon, 6);

  // 当前上海时间：用 formatToParts 直接取，别 new Date(toLocaleString(...))（见文件顶部说明）
  const nowStr = cstNow().dt;

  const open = today <= wednesday && nowStr <= deadline;
  const expired = nowStr > deadline;

  return {
    monday, wednesday, deadline,
    now: nowStr,
    open,               // 窗口是否还开着
    expired,            // 是否已过截止
    target_week_start: nextMon,   // 申报的下周
    target_week_end: nextSun,
    weekday: (new Date(today + 'T00:00:00').getDay() + 6) % 7,  // 0=周一
  };
}

// ══════════════════════════════════════════════════════════════
// 「四组办事情」群通知（老韩 2026-11-25 定）
//   这个群只发【管理员/车场组协调】相关的事，不发全体组员的通知：
//     · 有人提交申报 → 提醒管理员有新的待审
//     · 有人申请撤销 → 提醒管理员要处理
//     · 周二 → 提醒管理员与车场组确认顶班人员
//   周一/周三的申报预告和提醒发「乘务四组」大群（crewMain），不在这里。
// 所有通知都走 sendToChannel('crewOps', ...)，配置缺失时只记日志不报错。
// ══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
// 钉钉群 @ 人（官方文档确认 Webhook 方式支持）
//   来源：help.dingtalk.io「消息类型和数据格式」
//   Text 类型：{ "at": { "atMobiles": ["180xxxxxx"], "isAtAll": false }, "text": {...} }
//   ⚠️ 关键：正文里必须也写出 @手机号，只给 at 字段不生效（文档原文：
//      「消息内容 content 中要带上"@手机号"，跟 atMobiles 参数结合使用，才有@效果」）
//   注意：Webhook 不能发图片（图片 Image 类型 Webhook 方式 ❌），
//        但 @ 是 Text/Markdown 消息内部的字段，跟图片限制无关 —— 两件事别混。
//
// 「四组办事情」群是骨干+管理群，通知要 @ 到三位管理人员（老韩 2026-11-25 定）：
//   韩颖、艾凌风、胡鑫。手机号全号，英文逗号分隔填 LEAVE_OPS_AT_MOBILES。
//
// ── 为什么只能靠手机号（2026-11-25 实测封档，别再重试别的路子）──
// 钉钉官方口径：Webhook 方式 @ 人只有两个入口 —— atMobiles（手机号）和 atUserIds（userId）。
// 三条路都试过，只有手机号行：
//   ① atUserIds = 工号（3743）         → 三条测试全部 @ 不到
//   ② atUserIds = 加密串（bo1feun）     → 三条测试全部 @ 不到
//   ③ atMobiles = 手机号               → ✓ 生效（韩颖/艾凌风/胡鑫均已验证）
// 所有失败情况钉钉都返回 errcode:0，静默失败，看不出区别 —— 只能靠群成员肉眼确认。
//
// 背景：公司出于防诈隐藏了组织内手机号，老韩看不到尾号，无法核对。
// 实测艾凌风 `17386147513` @ 不到、`15172380822` 才行，
// 说明「本人告诉你的号码」≠「钉钉绑定的号码」，每次换人必须让本人确认真的被 @ 到。
//
// 结论：手机号配在 LEAVE_OPS_AT_MOBILES，留空则全部不 @（代码自动退化）。
const OPS_AT_MOBILES = String(process.env.LEAVE_OPS_AT_MOBILES || '')
  .split(/[,\s]+/).map(s => s.trim()).filter(Boolean);

const AT_TEXT = OPS_AT_MOBILES.map(m => `@${m}`).join(' ');

const AT_OPTS = OPS_AT_MOBILES.length ? { atMobiles: OPS_AT_MOBILES } : null;

async function notifyLeaveOps(kind, info = {}) {
  const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
  // 时间要按北京时间取，不能用 toLocaleString().slice(-5)：
  //   toLocaleString('zh-CN') → "2026/11/25 15:37:10"，取后 5 位是 "37:10"（秒:秒），
  //   曾因此把 15:37 显示成 37:10。必须显式取 hour/minute。
  const nowParts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const get = (t) => (nowParts.find(p => p.type === t) || {}).value || '00';
  const hhmm = `${get('hour')}:${get('minute')}`;

  let text = '';
  // @ 到管理者：正文必须带 "@手机号" 字形，配合 at.atMobiles 才生效
  const atText = AT_TEXT ? `${AT_TEXT} ` : '';
  if (kind === 'submit') {
    text = [
      `【新申报待审】${atText}`,
      `${info.who || '有人'} 提交了休假申报`,
      `${md(info.start)}-${md(info.end)}　${info.leaveType || '年休'}`,
      `共${info.calendarDays}天，实际扣${info.actualDays}天`,
      `提交时间 ${hhmm}`,
    ].join('\n');
  } else if (kind === 'cancel') {
    text = [
      `【撤销待批】${atText}`,
      `${info.who || '有人'} 申请撤销休假`,
      `${md(info.start)}-${md(info.end)}　${info.leaveType || '年休'}`,
      info.reason ? `原因：${info.reason}` : '',
      `申请时间 ${hhmm}`,
    ].filter(Boolean).join('\n');
  } else if (kind === 'cancel_direct') {
    // 未批准的直接撤销，不需要管理员处理，但留个记录
    text = [
      `【已撤销】`,
      `${info.who || '有人'} 撤销了未批准的申报`,
      `${md(info.start)}-${md(info.end)}　${info.leaveType || '年休'}`,
    ].join('\n');
  } else {
    return;
  }

  await sendToChannel('crewMain', text, { title: '休假申报', at: AT_OPTS });
  // 记一条成功日志：之前只有失败才打日志，导致「提交了但群里没收到」
  // 这种静默失败无从排查（推送结果被 catch 吞掉看不到）。
  console.log(`[leave] 已推送「四组大群」${kind}: ${info.who || ''} ${info.start || ''}`);
}

// ══════════════════════════════════════════════════════════════
// 休假「实线 / 虚线」判定的唯一来源
//   首页 /api/shift/two-weeks 与 申报页 /api/shift/range 都调它。
//   老韩 2026-11-25：「首页和申报假期的日历处理成一个」——两处各写一份
//   已经导致过两次「改一处漏一处」（班次描述、实线虚线），此函数即收敛点。
//
//   规则（老韩口述的班组休假管理流程）：
//     1. 已批准（locked/reported/released/verified）→ 实线
//     2. 待审批 且 属于本周或下周 且 当日名额没超 → 实线（名额内，正常走审批）
//     3. 待审批 且 更远的周 → 虚线（还没到跟车场组确认顶班人员的时候）
//     4. 待审批 且 当日名额超了 → 虚线
//   DAILY_QUOTA 与周报批默认名额一致（1 人）。
// ══════════════════════════════════════════════════════════════
// 老韩 2026-12-08：休假宽裕，名额 1 → 3；达到 4 人就要提醒找车场组要人。
// DAILY_QUOTA = 正常可休上限（超过会标「待批」）；QUOTA_ALERT = 该报警的线。
const DAILY_QUOTA = 3;
const QUOTA_ALERT = 4;   // QUOTA_V2

function computeLeavePending(records, todayStr) {
  const today = todayStr || new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
  const nearWeekEnd = addDaysStr(addDaysStr(mondayOf(today), 7), 6);   // 下周日

  const loadOn = db.prepare(`
    SELECT COUNT(*) AS n FROM leave_records
    WHERE start_date <= ? AND end_date >= ?
      AND status NOT IN ('cancelled','rejected','draft')
  `);

  return (records || []).map(r => {
    const isPendingStatus = r.status === 'submitted' || r.status === 'cancel_pending';
    if (!isPendingStatus) return { ...r, pending: false };

    // 整段都在「本周或下周」之外 → 要等下周再跟车场组确认
    if (r.end_date > nearWeekEnd) return { ...r, pending: true };

    // 不拦截（老韩 2026-12-08）：名额超了也照样能申报，批不批由班组长定。
    // pending 现在只表示「整段还远，要等下周再跟车场组确认」，不再代表超额。
    // 超额只做提示：超过 QUOTA_ALERT 人时，管理员页标红提醒去找车场组要人。
    return { ...r, pending: false };  // NO_GATE_V1
  });
}

// ══════════════════════════════════════════════════════════════
// 周报批清单（管理员用）：汇总下周已批准的休假，一键复制发车场组
// ══════════════════════════════════════════════════════════════

// 计算某天所在周的周一（周一为一周之始）
function mondayOf(ds) {
  const d = new Date(ds + 'T00:00:00');
  const day = d.getDay() || 7;         // 周日=7
  d.setDate(d.getDate() - (day - 1));
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function addDaysStr(ds, n) {
  const d = new Date(ds + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// 人数上限（保底名额）默认值，可在 leave_batches.quota_base 覆盖
const DEFAULT_QUOTA = 1;

// 生成「报给考勤员」的单条文本（老韩给的格式）：
//   胡鑫Y17341（乘务四组），2026年11月26-27日年休，班次为夜早班，共2天，实际1.5天。
// 要点：
//   · 工号带 Y 前缀
//   · 班次合成连班名（夜早班/白夜班/夜班/白班/早班/休息）
//   · 「共N天」= 日历天数（自然日）
//   · 「实际M天」= 扣假天数：
//       - 年休 → 按班次折算（夜早 1.5、白夜 2、正休 0…）
//       - 其它假别 → 取库里登记的 days（陪产假 23 天只扣 15 天等）

// 按起止日期 + 班次表，算这段休假实际扣几天
// ⚠️ 必须定义在 common.js 里：buildAttendanceLine 要用它，而 route-apply.js 也 require 本文件，
// 若反过来从 route-apply 取会形成循环依赖（2026-11-30 实际踩过：周报批接口报
// "calcLeaveDays is not defined" → 500 → 前端把错误对象当数据渲染 → React error #31）。
// ── 「休假结束日」规范化（老韩 2026-12-05 定）─────────────────────
// 正休不算假期：报请假的时候，结束日应该是最后一个上班日，正休是回来销假的日子。
//   例：韩思成 12-03(白) 12-04(夜) 12-05(早) … 12-09(早) 12-10(休息)
//       正确记法 → 12-03~12-09，白夜早… 共 7 天，实际 5 天；12-10 是正休、销假日
// 申报时如果组员把正休也选进去了（选到 12-10），系统自动退回 12-09。
// 只影响新申报/预览，历史记录不动（历史按当时口径已报给考勤员，不能改）。
function normalizeLeaveEnd(startDate, endDate) {
  const shiftOf = (ds) => {
    const r = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds);
    return r ? r.shift : '';
  };
  let e = endDate, guard = 0, stripped = 0;
  // 结束日落在正休上 → 逐日往前退，直到退到上班日（最多 5 天，防跑飞）
  while (shiftOf(e) === '休息' && e > startDate && guard++ < 5) {
    e = addDaysStr(e, -1);
    stripped++;
  }
  return { end: e, stripped };
}

function calcLeaveDays(startDate, endDate, leaveType) {
  const rows = db.prepare(`
    SELECT date, shift FROM shift_calendar
    WHERE date >= ? AND date <= ? ORDER BY date
  `).all(startDate, endDate);
  return calcDeductFromShifts(rows);
}

function buildAttendanceLine(staffId, realName, leaveType, startDate, endDate, recordedDays) {
  // 工号带 Y 前缀（库里存的是纯数字）
  const sid = String(staffId).trim();
  const sidWithY = /^Y/i.test(sid) ? sid.toUpperCase() : 'Y' + sid;
  const dec = (n) => (n % 1 === 0 ? String(n) : n.toFixed(1));

  // 日期格式（老韩 2026-11-25 定）：
  //   同月 → 2026年11月22日-11月28日（月份只在前面写一次，后面仍带「月」）
  //   单日 → 2026年11月26日
  //   跨月 → 2026年11月29日-12月1日；跨年 → 各写各的年份
  const fmtDate = (ds) => {
    const [y, m, d] = ds.split('-').map(Number);
    return { y, m, d };
  };
  // 日期写法（老韩 2026-11-26 最终定）：
  //   单日（不论是不是跨月拆出来的）→ 「2026年12月1日」
  //     之前试过拆出来的单日写成「12月1日-12月1日」，老韩否掉：
  //     「如果单一个白班，日期简化一下，12月1日年休，班次白，共1天，实际1天」
  //   同月多日 → 「2026年11月29日-11月30日」
  //   跨月/跨年 多日 → 各写各的月份（同一自然年）或年份（跨年）
  const dateTextOf = (s, e) => {
    const a = fmtDate(s), b = fmtDate(e);
    if (s === e) return `${a.y}年${a.m}月${a.d}日`;
    if (a.y === b.y) return `${a.y}年${a.m}月${a.d}日-${b.m}月${b.d}日`;
    return `${a.y}年${a.m}月${a.d}日-${b.y}年${b.m}月${b.d}日`;
  };

  // 生成一段的考勤文本（一段 = 不跨自然月的一个区间）
  // 班次描述：逐字连写（老韩 2026-11-25 定，照乘务三组范例）
  //   白夜早休白夜早  ← 7 天假，直接按顺序把班次首字连起来
  //   白夜早          ← 3 天假
  // 扣假天数：所有假别统一按班次折算（calcLeaveDays 已含此口径）。
  // 库里 recordedDays 只作旁证——历史台账可能是旧口径（自然日）录入的，
  // 直接用会让考勤文本与日历预览对不上，所以以实时折算结果为准。
  const buildSegment = (s, e) => {
    const seg = calcLeaveDays(s, e, leaveType);
    const d1 = new Date(s + 'T00:00:00');
    const d2 = new Date(e + 'T00:00:00');
    const calendarDays = Math.round((d2 - d1) / 86400000) + 1;
    const ONE = { 白班: '白', 夜班: '夜', 早班: '早', 休息: '休' };
    const shiftText = (seg.detail || []).map(d => ONE[d.shift] || '').join('') || '休';
    const a = fmtDate(s);
    return `${realName} （乘务四组）${sidWithY} ${dateTextOf(s, e)} ${a.y}年${leaveType || '年休'}` +
           `（${shiftText}）共${calendarDays}天，实际${dec(seg.days)}天。`;
  };

  // ── 跨自然月要拆成两段（老韩 2026-11-26 定）──
  // 为什么：考勤员是拿这个文本去核对纸质休假单的，而休假单按自然月开。
  // 一条 11-29~12-1 的假，如果他手上只有 11 月的单，看到「11月29日-12月1日」整段
  // 就对不上账，得自己拿笔拆。所以系统先拆好：11-29~11-30 一段、12-1 一段。
  // 注意：只按自然月拆，不按周拆（跨周不用拆，考勤按月不按周）。
  const startYm = startDate.slice(0, 7);
  const endYm = endDate.slice(0, 7);
  if (startYm !== endYm) {
    const lines = [];
    let cursor = startDate;
    let guard = 0;
    while (cursor <= endDate && guard++ < 60) {
      const ym = cursor.slice(0, 7);
      const [yy, mm] = ym.split('-').map(Number);
      const lastDayOfMonth = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
      const monthEnd = `${ym}-${String(lastDayOfMonth).padStart(2, '0')}`;
      const segEnd = monthEnd < endDate ? monthEnd : endDate;
      lines.push(buildSegment(cursor, segEnd));
      // 下一段从次月 1 号开始
      const next = new Date(Date.UTC(yy, mm, 1));   // mm 是 1-based，传给 Date.UTC 当 0-based 下月
      cursor = next.toISOString().slice(0, 10);
    }
    return lines.join('\n');
  }

  return buildSegment(startDate, endDate);
}

module.exports = {
  YEAR,
  cstNow, cstParts, cstToday, isoWeekKey, addDaysStr, mondayOf,
  reqStaffId, buildQuota, writeAdminLog,
  APPLY_DEADLINE_HOUR, getApplyWindow,
  OPS_AT_MOBILES, AT_TEXT, AT_OPTS, notifyLeaveOps,
  DAILY_QUOTA, QUOTA_ALERT, computeLeavePending,
  DEFAULT_QUOTA, buildAttendanceLine, calcLeaveDays, normalizeLeaveEnd,
};
