// server/leave/route-quota.js
// 额度与权益：主页摘要、我的额度、假期权益增删改查、全员总览、单人明细
//
// 2026-11-30 从 routes/leave.js（2517 行）拆出。
// 拆分原则按业务归属，不按代码长度：这里都是「查额度 / 维护权益」，
// 申报流程、通知推送、顶班安排各在自己的文件里。

const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { serverError } = require('../errors');
const { adminAuth } = require('../middleware');
const { calcDeductFromShifts } = require('../leaveDays');
const { YEAR, cstToday, isoWeekKey, addDaysStr, reqStaffId, buildQuota, writeAdminLog } = require('./common');


// ── 主页卡片用的摘要（必须轻量，主页每次加载都会调）────────────
router.get('/api/leave/summary', (req, res) => {
  const staffId = reqStaffId(req);
  // 年份：?year=2027 可查指定年度，默认当年
  const qYear = Number(req.query.year) || YEAR;
  if (!staffId) {
    return res.json({
      annual_left: '—', marriage_left: '—', paternity_left: '—', parental_left: '—',
      total_left: '—', breakdown: '—',
      next_week_reported: true, month_reported: true, need_login: true,
    });
  }
  try {
    const q = buildQuota(staffId, qYear);
    const d = new Date();
    const nextMon = new Date(d);
    nextMon.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    const wk = isoWeekKey(nextMon);
    const b = db.prepare('SELECT reported_at FROM leave_batches WHERE week_key=?').get(wk);
    const f = n => (n == null ? '—' : (n % 1 === 0 ? n : n.toFixed(1)));
    // 各假别剩余
    // ⚠️ 负数不能直接显示（老韩 2026-11-25：年休用完了就显示「额度已用完」，
    //    不要显示 -0.5 这种虚数）。额度被置 0 但历史有休假记录时，
    //    直接相减会得到 -6 / -5.5 这种负数，这里钳到 0。
    //    但超支事实仍记在 leave_quota.work_years_note 里，管理端能看到。
    const clamp = (n) => (n > 0 ? n : 0);
    const annualLeft  = q ? clamp(q.annual_total - q.annual_used) : 0;
    const marriageLeft= q ? clamp(q.marriage_total - q.marriage_used) : 0;
    const paternityLeft=q ? clamp(q.paternity_total - q.paternity_used) : 0;
    const parentalLeft= q ? clamp(q.parental_total - q.parental_used) : 0;

    // 是否「额度用完但休过」：用来显示「额度已用完」而不是什么都不显示
    const annualUsedUp = q && q.annual_used > 0 && annualLeft <= 0;

    // 总额 = 所有假别剩余相加（老韩：除了年休还有育儿假等，一共能休的天数）
    const totalLeft = Math.round((annualLeft + marriageLeft + paternityLeft + parentalLeft) * 10) / 10;

    // 小字只列 >0 的假别；额度为 0 但实际休过 → 显示「已用完」
    const parts = [];
    if (annualLeft > 0) parts.push(`年休${f(annualLeft)}天`);
    else if (annualUsedUp) parts.push('年休已用完');
    if (paternityLeft > 0) parts.push(`陪产假${f(paternityLeft)}天`);
    if (marriageLeft > 0) parts.push(`婚假${f(marriageLeft)}天`);
    if (parentalLeft > 0) parts.push(`育儿假${f(parentalLeft)}天`);
    const hasParentalRecord = !!db.prepare(`
      SELECT 1 FROM leave_records WHERE staff_id=? AND leave_type='育儿假'
        AND status NOT IN ('cancelled','rejected','draft') LIMIT 1
    `).get(staffId);
    if (parentalLeft <= 0 && hasParentalRecord) parts.push('育儿假额度待核');

    res.json({
      annual_left: q ? f(annualLeft) : '—',
      marriage_left: q ? f(marriageLeft) : '—',
      paternity_left: q ? f(paternityLeft) : '—',
      parental_left: q ? f(parentalLeft) : '—',
      total_left: q ? f(totalLeft) : '—',
      breakdown: q ? parts.join('｜') : '—',
      next_week_reported: !!(b && b.reported_at),
      // 本月是否已报：看本月内有没有任何一周报过（reported_at 落在本月）
      month_reported: !!db.prepare(`
        SELECT 1 FROM leave_batches
        WHERE reported_at IS NOT NULL
          AND substr(reported_at, 1, 7) = ?
        LIMIT 1
      `).get(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }).slice(0, 7)),
      week_key: wk,
    });
  } catch (e) {
    // 这是「我的额度」的降级响应：出错时返回占位符让页面还能显示，
    // e.message 保留在 error 字段里方便老韩排查（该字段前端不展示）。
    res.json({ annual_left: '—', marriage_left: '—', paternity_left: '—', parental_left: '—', total_left: '—', breakdown: '—', next_week_reported: true, month_reported: true, error: String(e.message) });
  }
});


// ── 我的额度 + 记录（休假页用）────────────────────────────────
router.get('/api/leave/my', (req, res) => {
  const staffId = reqStaffId(req);
  const qYear = Number(req.query.year) || YEAR;
  if (!staffId) return res.status(401).json({ error: '未登录，请重新登录' });
  const staff = db.prepare('SELECT id, real_name, name FROM staff WHERE id=?').get(staffId);
  if (!staff) return res.status(404).json({ error: '工号不存在' });
  res.json({
    staff: { id: staff.id, name: staff.real_name || staff.name },
    year: qYear,
    quota: buildQuota(staffId, qYear),
    records: db.prepare(
      `SELECT id, leave_type, start_date, end_date, days, status, source
       FROM leave_records WHERE staff_id=? AND quota_year=? ORDER BY start_date DESC`
    ).all(staffId, qYear),
  });
});


// GET /api/leave/rights?staffId=  —— 单人权益明细（管理员）
router.get('/api/leave/rights', adminAuth, (req, res) => {
  const staffId = reqStaffId(req) || String(req.query.staffId || '').trim();
  if (!staffId) return res.status(400).json({ error: '缺少 staffId' });
  const s = db.prepare('SELECT COALESCE(real_name,name) nm FROM staff WHERE id=?').get(staffId);
  if (!s) return res.status(404).json({ error: '员工不存在' });
  const today = cstToday();
  res.json({ staff_id: staffId, name: s.nm, today, rights: buildRightsView(staffId, today) });
});


// GET /api/leave/rights/all?year=  —— 全组权益总览（管理员）
// 只列「有权益记录」的人，没录入的不会凭空造数据
router.get('/api/leave/rights/all', adminAuth, (req, res) => {
  const today = cstToday();
  const ids = db.prepare('SELECT DISTINCT staff_id FROM leave_rights').all().map(r => r.staff_id);
  const people = ids.map(id => {
    const s = db.prepare('SELECT COALESCE(real_name,name) nm, COALESCE(is_cp,0) is_cp FROM staff WHERE id=?').get(id);
    if (!s) return null;
    return { staff_id: id, name: s.nm, is_cp: !!s.is_cp, rights: buildRightsView(id, today) };
  }).filter(Boolean).filter(p => p.rights.length > 0);
  // 在编在前、车峰在后
  people.sort((a, b) => (a.is_cp - b.is_cp) || a.name.localeCompare(b.name, 'zh'));
  res.json({ today, people });
});


// POST /api/leave/rights  —— 新增一条权益
// body: { staff_id, kind, event_date, total_days?, note? }
router.post('/api/leave/rights', adminAuth, (req, res) => {
  const { staff_id, kind, event_date, total_days, note } = req.body || {};
  const def = KIND_DEFAULT[kind];
  if (!def) return res.status(400).json({ error: '假别不正确（marriage/paternity/parental）' });
  if (!staff_id) return res.status(400).json({ error: '缺少员工工号' });
  if (!event_date || !/^\d{4}-\d{2}-\d{2}$/.test(event_date))
    return res.status(400).json({ error: '日期格式应为 YYYY-MM-DD' });
  const s = db.prepare('SELECT COALESCE(real_name,name) nm FROM staff WHERE id=?').get(staff_id);
  if (!s) return res.status(404).json({ error: '员工不存在' });
  const days = Number(total_days) > 0 ? Number(total_days) : def.total_days;

  // 同类同一天重复录入直接拦掉，避免额度算两遍
  // 2026-11-30 事务化：查重(332) → INSERT(337) → 更新 expires_on(345) → 写日志(348)
  // 原来四个写操作各自独立。风险：
  //   · 查重和 INSERT 之间能插进同一条，录出两条一样的权益 → 额度算两遍
  //   · INSERT 成功但 UPDATE expires_on 失败 → 失效日空着，权益永不过期
  //   · 记录进了但日志没写 → 事后查不到谁录的
  let dup = null;
  let info = null;
  let calc = null;

  db.transaction(() => {
    dup = db.prepare(
      'SELECT id FROM leave_rights WHERE staff_id=? AND kind=? AND event_date=?'
    ).get(staff_id, kind, event_date);
    if (dup) return;

    info = db.prepare(
      `INSERT INTO leave_rights (staff_id, kind, event_date, total_days, cycle_kind, note, created_by)
       VALUES (?,?,?,?,?,?,?)`
    ).run(staff_id, kind, event_date, days, def.cycle_kind, note || '', req.adminName || '');

    // 顺手把最终失效日缓存进表，方便直接查
    calc = RIGHTS.computeRight({ kind, event_date, total_days: days }, cstToday());
    if (calc.cycleEnd) {
      db.prepare('UPDATE leave_rights SET expires_on=? WHERE id=?').run(calc.cycleEnd, info.lastInsertRowid);
    }

    writeAdminLog('假期权益', `${s.nm} ${def.label} 事件日${event_date} 共${days}天`, req.adminName);
  })();

  if (dup) {
    return res.status(409).json({ error: `${s.nm} 已有一条 ${def.label}（事件日 ${event_date}），不要重复录入` });
  }
  res.json({ ok: true, id: info.lastInsertRowid, computed: calc });
});


// PATCH /api/leave/rights/:id  —— 改事件日期 / 天数 / 备注
router.patch('/api/leave/rights/:id', adminAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM leave_rights WHERE id=?').get(id);
  if (!row) return res.status(404).json({ error: '权益记录不存在' });
  const { event_date, total_days, note } = req.body || {};
  const ev = event_date || row.event_date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ev)) return res.status(400).json({ error: '日期格式应为 YYYY-MM-DD' });
  const days = Number(total_days) > 0 ? Number(total_days) : row.total_days;
  const calc = RIGHTS.computeRight({ kind: row.kind, event_date: ev, total_days: days }, cstToday());
  // 2026-11-30 加事务：更新权益 + 写日志同生共死（同职责，不该半成功）
  db.transaction(() => {
    db.prepare(
      `UPDATE leave_rights SET event_date=?, total_days=?, note=?, expires_on=?,
         updated_at=datetime('now','localtime') WHERE id=?`
    ).run(ev, days, note !== undefined ? note : row.note, calc.cycleEnd, id);
    writeAdminLog('修改假期权益', `#${id} 事件日${ev} 共${days}天`, req.adminName);
  })();
  res.json({ ok: true, computed: calc });
});


// DELETE /api/leave/rights/:id  —— 删除（录错了）
router.delete('/api/leave/rights/:id', adminAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM leave_rights WHERE id=?').get(id);
  if (!row) return res.status(404).json({ error: '权益记录不存在' });
  // 2026-11-30 加事务：删除 + 日志同生共死
  db.transaction(() => {
    db.prepare('DELETE FROM leave_rights WHERE id=?').run(id);
    writeAdminLog('删除假期权益', `#${id} ${KIND_LABEL[row.kind] || row.kind} 事件日${row.event_date}`, req.adminName);
  })();
  res.json({ ok: true });
});


// ── 全员额度表（班组长用，须管理员密码）────────────────────────
//
// 序号说明（老韩 2026-11-27）：序号是班组固定行号 1、2、3、4……，
// 跟人走、不跟排序走。所以先把全部人员按固定顺序编好号再返回，
// 前端不管怎么排序，序号都不变。
router.get('/api/leave/all', adminAuth, (req, res) => {
  const year = Number(req.query.year) || YEAR;
  const rows = db.prepare('SELECT staff_id FROM leave_quota WHERE year=?').all(year);
  const out = rows.map(r => {
    const q = buildQuota(r.staff_id, year);
    if (!q) return null;
    const s = db.prepare('SELECT real_name, name, roster_seq, is_cp FROM staff WHERE id=?').get(r.staff_id);
    return {
      staff_id: r.staff_id,
      name: s ? (s.real_name || s.name) : r.staff_id,
      // 班组序号（staff.roster_seq 优先，缺失时下面按固定顺序补）
      seq: s?.roster_seq != null ? Number(s.roster_seq) : null,
      is_cp: s?.is_cp ? 1 : 0,
      ...q,
      annual_left: q.annual_total - q.annual_used,
    };
  }).filter(Boolean);

  // 固定顺序：先按 roster_seq，缺的直接排到最后；返回时一律按序号升序
  // （前端要按假期剩余排序自己排，但 seq 字段不变）
  out.sort((a, b) => (a.seq ?? 999) - (b.seq ?? 999));
  res.json({ year, rows: out });
});


// ══════════════════════════════════════════════════════════════
// 单人休假明细（总览点击某人弹窗用，老韩 2026-11-26）
//
// 需求：总览里点某个人 → 弹窗按时间线列出他的全部休假记录，方便核对与补备注。
//   · 记录按日期倒序（最近的在上面）
//   · 无记录的人前端显示「无相关记录」+ 补录按钮
//   · 休超的部分要能加备注（走 PATCH /api/leave/:id/note）
//
// GET /api/leave/staff/:staffId?year=2026
router.get('/api/leave/staff/:staffId', adminAuth, (req, res) => {
  try {
    const sid = String(req.params.staffId);
    const Y = Number(req.query.year) || YEAR;

    const s = db.prepare('SELECT id, COALESCE(real_name,name) nm, is_cp, roster_seq FROM staff WHERE id=?').get(sid);
    if (!s) return res.status(404).json({ error: '人员不存在' });

    const q = db.prepare('SELECT * FROM leave_quota WHERE staff_id=? AND year=?').get(sid, Y) || {};

    // 全部记录（含作废，管理员要看全貌；前端区分显示）
    const records = db.prepare(`
      SELECT id, leave_type, start_date, end_date, days, status, source,
             relief_note, cancel_reason, reject_reason, created_by, created_at
      FROM leave_records
      WHERE staff_id=? AND quota_year=?
      ORDER BY start_date DESC, id DESC
    `).all(sid, Y);

    const ACTIVE = ['verified','locked','reported','released'];
    const byType = {};
    for (const r of records) {
      if (!ACTIVE.includes(r.status)) continue;
      byType[r.leave_type] = (byType[r.leave_type] || 0) + r.days;
    }

    const LT = [
      { name: '年休',   col: 'annual_total' },
      { name: '育儿假', col: 'parental_total' },
      { name: '陪产假', col: 'paternity_total' },
      { name: '婚假',   col: 'marriage_total' },
    ];
    const lines = LT.map(t => {
      const total = Number(q[t.col] || 0);
      const used = Math.round((byType[t.name] || 0) * 10) / 10;
      return { name: t.name, total, used,
               left: Math.round((total - used) * 10) / 10,   // 负数保留（休超要看真实数）
               // left_show：页面展示用，额度为 0 时不能显示 -5.5（老韩：额度用完就写"已用完"）
               left_show: total > 0 ? Math.max(0, total - used) : 0,
               used_up: total > 0 && used >= total,
               no_quota: total <= 0,
               over: total > 0 && used > total };
    }).filter(x => x.total > 0 || x.used > 0);

    // 缺口提示（老韩 2026-11-26）：
    // 车间总表有额度、但明细记录不够时，前端显示「缺N天记录」并给编辑按钮，
    // 让管理员把漏记的天数补上，而不是让数字凭空对不上。
    // 只对年休做缺口提示——其他假别不一定全部休完，缺是正常的。
    // 2026-11-26 晚补充：非年休假别也要能从这里补（刘雪龙婚假剩2天要补）。
    //   所以 gaps 里除了年休，还带上「有额度但已休未满」的其他假别，
    //   只是标记 kind:'annual' / 'other' 供前端区分措辞。
    const gaps = [];
    for (const l of lines) {
      const lack = Math.round((l.total - l.used) * 10) / 10;
      if (lack > 0) {
        gaps.push({
          leave_type: l.name,
          lack, total: l.total, used: l.used,
          kind: l.name === '年休' ? 'annual' : 'other',
        });
      }
    }

    // 可编辑的假别清单（老韩 2026-11-26）：
    // 编辑面板的假别下拉不能写死，要按这个人实际有的额度动态给。
    // leave_options = 有额度的假别（total>0 或已休>0），前端只列这些。
    // 补录时如果选了一个没额度的假别（比如临时病假），后端也允许——病假事假本来就没额度。
    const leave_options = lines.map(l => ({
      name: l.name, total: l.total, used: l.used, left: l.left, over: l.over,
    }));
    // 无额度的假别也要能补（病假/事假/丧假天数不进额度账，但记录要留）
    for (const t of ['病假','事假','丧假']) {
      if (!leave_options.find(x => x.name === t)) {
        const used = Math.round((byType[t] || 0) * 10) / 10;
        leave_options.push({ name: t, total: 0, used, left: 0, over: false, no_quota: true });
      }
    }

    res.json({
      year: Y,
      staff_id: sid,
      name: s.nm,
      is_cp: !!s.is_cp,
      seq: s.roster_seq,
      lines,
      gaps,
      leave_options,
      records,
    });
  } catch (e) {
    console.error('[leave] staff 明细失败:', e);
    serverError(res, e, 'leave');
  }
});


// ─── 假期权益维护（老韩 2026-11-26）──────────────────────────────
// 婚假/陪产假/育儿假的额度不再手填死数字，而是录入「事件日期」由规则算。
// 规则与出处见 server/leaveRights.js 顶部注释（育儿假按武汉官方自然年度切）。
const RIGHTS = require('../leaveRights');
const KIND_LABEL = { marriage: '婚假', paternity: '陪产假', parental: '育儿假' };

// 每类权益的默认天数与周期规则，新增时前端不用手工选
const KIND_DEFAULT = {
  marriage:  { total_days: 15, cycle_kind: 'year365',       label: '婚假' },
  paternity: { total_days: 15, cycle_kind: 'month3',        label: '陪产假' },
  parental:  { total_days: 10, cycle_kind: 'calendar_year', label: '育儿假' },
};


// 列出某人的全部权益（带实时计算结果）
function buildRightsView(staffId, today) {
  const rows = db.prepare(
    'SELECT * FROM leave_rights WHERE staff_id=? ORDER BY kind, event_date'
  ).all(staffId);
  const out = [];
  for (const kind of ['marriage', 'paternity', 'parental']) {
    const mine = rows.filter(r => r.kind === kind);
    if (!mine.length) continue;
    // 已休：只算生效状态，作废/驳回不算
    const typeName = KIND_LABEL[kind];
    const used = db.prepare(
      `SELECT COALESCE(SUM(days),0) d FROM leave_records
       WHERE staff_id=? AND leave_type=? AND status IN ('verified','locked','reported','released')`
    ).get(staffId, typeName).d;
    out.push({ ...RIGHTS.summarizeRights(mine, used, today), kind_label: typeName });
  }
  return out;
}

module.exports = router;
