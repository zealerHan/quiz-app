// 每日销假提醒 v2
// 规则（老韩 2026-12-05 定）：
//   「销假日」= 假期结束日 + 紧接其后的连续休息日（与班表 ☎️ 标记一致）
//   该日为【早班】→ 当天 09:50 提醒（正休，上午 10:00 前销假）
//   该日为【夜班】→ 次日 09:50 提醒（白班假期结束时，销假落在次日正休的上午）
// 消息只 @ 本人一句话，不替他说已销假。
require('/app/node_modules/dotenv').config({ path: '/app/.env' });
const db   = require('/app/node_modules/better-sqlite3')('/app/data/quiz.db');
const push = require('/app/server/push.js');

const TODAY = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
const CH = process.env.LEAVE_REMINDER_CHANNEL || 'crewMain';
const DRY = process.argv.includes('--dry');
// 允许用 --date=YYYY-MM-DD 模拟
const argDate = (process.argv.find(a => a.startsWith('--date=')) || '').split('=')[1];
const TARGET = argDate || TODAY;

const addDays = (ds, n) => {
  const [y, m, d] = ds.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
const shiftOf = (ds) => {
  const row = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds);
  return row ? row.shift : '';
};
const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;

// 批假那位班组长（老韩 2026-12-05 定）：销假要 @ 他，因为他要确认销假
// 有 approved_by 就用它；历史记录没记审批人的，按轮值表推算兜底
const LEADER_ROTATION = ['韩颖', '艾凌风', '胡鑫'];
const phoneOf = (name) => {
  if (!name) return '';
  const r = db.prepare('SELECT phone FROM staff WHERE real_name=? OR name=? LIMIT 1').get(name, name);
  return r?.phone || '';
};
const fallbackApprover = (dateStr) => {
  // 按周轮转：没记审批人的老记录用休假开始那周的轮值班组长
  const d = new Date(dateStr + 'T00:00:00');
  const week = Math.floor(d.getTime() / (7 * 86400000));
  return LEADER_ROTATION[week % LEADER_ROTATION.length];
};  // APPROVER_AT_OK

// 到期记录（状态已批准链条）
const records = db.prepare(`
  SELECT l.id, l.leave_type, l.start_date, l.end_date, l.days, l.status, l.staff_id,
         l.approved_by, s.name, s.phone
  FROM leave_records l JOIN staff s ON s.id = l.staff_id
  WHERE l.end_date >= date(?, '-10 day') AND l.end_date <= date(?, '+3 day')
    AND l.status IN ('approved','locked','reported','released','verified')
  ORDER BY s.roster_seq`).all(TARGET, TARGET);

// 计算每条记录的「销假日」
//   1) 假期结束日之后若紧跟正休（与班表 ☎️ 一致），销假顺延到最近的正休
//   2) 销假日是夜班（白班结束后接夜班，上午要睡觉）→ 顺延到下一个正休
const lastRest = (from, max = 4) => {
  let d = from;
  for (let i = 0; i < max; i++) {
    if (shiftOf(addDays(d, 1)) === '休息') d = addDays(d, 1);
    else break;
  }
  return d;
};
const due = [];
for (const r of records) {
  // 结束日若本身落在正休上（历史记录口径），先退到最后一个上班日
  let baseEnd = r.end_date;
  for (let g = 0; g < 5 && shiftOf(baseEnd) === '休息' && baseEnd > r.start_date; g++) {
    baseEnd = addDays(baseEnd, -1);
  }
  let retDay = lastRest(baseEnd);          // 再吃结束日之后的正休
  if (shiftOf(retDay) === '夜班') {        // 若这天的班次是夜班，继续顺延到正休
    let guard = 0;
    while (shiftOf(retDay) !== '休息' && guard < 5) { retDay = addDays(retDay, 1); guard++; }
  }
  const retShift = shiftOf(retDay);
  if (retDay === TARGET) {
    due.push({ ...r, retDay, retShift, remindDay: retDay });
  }
}

console.log(`[${TARGET}] 命中销假提醒 ${due.length} 人`);
due.forEach(d => console.log(`  ${d.name} ${d.leave_type} ${d.start_date}~${d.end_date} → 销假日 ${d.retDay}(${d.retShift}) → 提醒日 ${d.remindDay} 电话=${d.phone || '无'}`));

if (!due.length) { console.log('今天没有需要提醒的'); process.exit(0); }

// 幂等
const sent = new Set(db.prepare("SELECT dedupe_key FROM leave_notices WHERE kind='expire_reminder'")
  .all().map(r => r.dedupe_key));
const todo = due.filter(d => !sent.has(`expire:${d.id}:${d.remindDay}`));
console.log('待发:', todo.length, '（已发过', due.length - todo.length, '条）');
if (!todo.length) process.exit(0);

// 每条记录算出「批假那位班组长」
for (const d of todo) {
  const approver = d.approved_by || fallbackApprover(d.start_date);
  d.approverName = approver;
  d.approverPhone = phoneOf(approver);
}

const withPhone = todo.filter(d => d.phone && /^1\d{10}$/.test(d.phone));
const noPhone = todo.filter(d => !d.phone || !/^1\d{10}$/.test(d.phone));

// @ 两组人：本人（要销假）+ 批假班组长（要确认）
const personMobiles = withPhone.map(d => d.phone);
const approverMobiles = [...new Set(todo.map(d => d.approverPhone).filter(p => p && /^1\d{10}$/.test(p)))];
const allMobiles = [...new Set([...personMobiles, ...approverMobiles])];

const atLine = [...personMobiles, ...approverMobiles].map(p => '@' + p).join(' ');
const lines = [];
lines.push(`【今日销假】${atLine}`);
lines.push('');
for (const d of todo) {
  lines.push(`${d.name}（${d.leave_type} ${md(d.start_date)}-${md(d.end_date)}）`);
}
lines.push('');
lines.push('今天是假期最后一天。请上午 10:00 前打电话 63850437 / 63840436 销假，');
lines.push('完成后对这条信息：回收到并@审批班组长。');
// 批假人单独一行，让他确认销假
const approverList = [...new Set(todo.map(d => d.approverName).filter(Boolean))];
if (approverList.length) {
  const atPart = todo.map(d => d.approverPhone).filter((p, i, a) => p && a.indexOf(p) === i).map(p => '@' + p).join(' ');
  lines.push('');
  lines.push(`${atPart} 请确认收到销假回复`);
}
if (noPhone.length) {
  lines.push('');
  lines.push(`※ ${noPhone.map(d => d.name).join('、')} 钉钉号码未核对，请班组长手动 @`);
}

const body = lines.join('\n');
console.log('\n--- 消息正文 ---\n' + body + '\n---');

if (DRY) { console.log('[dry-run] 未发送'); process.exit(0); }

(async () => {
  const res = await push.sendToChannel(CH, body, {
    at: allMobiles.length ? { atMobiles: allMobiles } : undefined,  // APPROVER_BODY_OK
  });
  console.log('钉钉返回:', JSON.stringify(res));
  if (res && res.errcode === 0) {
    const ins = db.prepare(`INSERT OR IGNORE INTO leave_notices
      (staff_id, kind, payload, dedupe_key, status, sent_at, created_at)
      VALUES (?, 'expire_reminder', ?, ?, 'sent', datetime('now','localtime'), datetime('now','localtime'))`);
    const tx = db.transaction((list) => {
      for (const d of list) ins.run(d.staff_id, JSON.stringify({ record_id: d.id, ret_day: d.retDay }), `expire:${d.id}:${d.remindDay}`);
    });
    tx(todo);
    db.pragma('wal_checkpoint(TRUNCATE)');
    console.log('已记录', todo.length, '条');
  }
})();
