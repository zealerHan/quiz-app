// server/leave/route-relief.js
// 顶班与报表：标记已对接、整周顶班全景、周批清单、考勤导出、总览
//
// 2026-11-30 从 routes/leave.js 拆出。
// 这块业务最绕：三位管理员各自对接不同的人，信息不对称会导致
// 车场组少安排人。所以每条记录单独标记「谁对接的」，
// 且整周需求全景要主动推到办事情群（详见 relief-done 的注释）。

const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { serverError } = require('../errors');
const { adminAuth } = require('../middleware');
const { sendGroupPush, sendToChannel } = require('../push');
const { calcDeductFromShifts } = require('../leaveDays');
const {
  YEAR, cstToday, cstNow, isoWeekKey, addDaysStr, mondayOf, reqStaffId, buildQuota, writeAdminLog,
  DEFAULT_QUOTA, buildAttendanceLine, QUOTA_ALERT,
} = require('./common');  // QUOTA_ALERT_SRC_OK


// ══════════════════════════════════════════════════════════════
// 导出休假记录 Excel（管理端）
//   GET /api/leave/export?year=2026&type=年休&status=verified
//   参数都可选，不传就是全部（老韩 2026-11-25：要全部记录，含历史台账+系统申报）
//   表头照车间台账：序号/工号/申请人/班组/假别/起止/天数/状态/来源/审批人/备注
//   另附「按人汇总」第二个 sheet
// ══════════════════════════════════════════════════════════════
router.get('/api/leave/export', adminAuth, async (req, res) => {
  try {
    const { year, type, status } = req.query;

    let sql = `
      SELECT l.*, s.real_name, s.name,
             COALESCE(l.created_by, '') AS created_by2
      FROM leave_records l
      LEFT JOIN staff s ON s.id = l.staff_id
      WHERE 1=1
    `;
    const params = [];
    if (year)   { sql += ` AND l.quota_year = ?`;  params.push(Number(year)); }
    if (type)   { sql += ` AND l.leave_type = ?`;  params.push(String(type)); }
    if (status) { sql += ` AND l.status = ?`;      params.push(String(status)); }
    sql += ` ORDER BY l.start_date, s.real_name`;

    const rows = db.prepare(sql).all(...params);

    // 审批人：库里没有专门字段，workshop 来源记「车间月报表」，
    // 系统申报看 created_by（组员自己提交，暂无审批人概念）。
    rows.forEach(r => {
      r.approver = r.source === 'workshop' ? '车间' : (r.status === 'verified' ? '班组长' : '');
    });

    const { buildLeaveWorkbook } = require('../leaveExport');
    const buf = await buildLeaveWorkbook(rows);

    const stamp = new Date().toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }).replace(/\//g, '');
    const fname = `乘务四组休假记录_全部_${stamp}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    // 中文文件名要用 RFC 5987 的 filename*，否则浏览器可能乱码
    res.setHeader('Content-Disposition',
      `attachment; filename="leave-records.xlsx"; filename*=UTF-8''${encodeURIComponent(fname)}`);
    res.send(Buffer.from(buf));
  } catch (e) {
    console.error('[leave] 导出失败:', e);
    serverError(res, e, 'leave');
  }
});


// ══════════════════════════════════════════════════════════════
// 标记「已与车场组对接顶班」（老韩 2026-11-25）
//
// 为什么需要这个：申报窗口期内（周一~周三），三个管理员（韩颖/艾凌风/胡鑫）
// 各自可能对接不同的人。信息不对称时会出人命：
//   周一 艾凌风 审了谢安达（11-30~12-03）→ 找车场组要 1 个顶班
//   周二 韩颖   审了韩思成（12-03~12-06）→ 又找车场组要 1 个
//   但 12-03 两人重叠，实际需要 2 个人顶班。如果两边都以为「1 个就够了」，
//   或者车场组只记了一次，12-03 就少一个人。
//
// 所以：每条记录单独标记「谁对接的、什么时候」，点完立刻把整周顶班需求全景
// 推到「四组办事情群」，让另外两个管理员看见已经对接过谁、还差几天几个人。
//
// POST /api/leave/:id/relief-done
//   body: { by: '韩颖'|'艾凌风'|'胡鑫'|..., note: '车场组安排某某顶班', undo: false }
//   undo=true 取消标记
// ══════════════════════════════════════════════════════════════
router.post('/api/leave/:id/relief-done', adminAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    // 对接人 = 登录人，由密码映射出姓名（middleware.adminAuth 已解析）
    // 不信任前端传的 by —— 三个人各有独立管理员密码，谁登录就是谁，
    // 不需要弹窗问「你是谁」，也不会被冒填。
    const who = String(req.adminName || '管理员').trim().slice(0, 20);
    const note = String(req.body?.note || '').trim().slice(0, 200);
    const undo = req.body?.undo === true;
    // 按周记账（老韩 2026-12-01）：前端传 week_start 指明「对的是哪一周」。
    // 跨周记录本周、下周各自独立，不会一处打勾两处都绿。
    // 不传则退回老行为（整条记录一个开关），保证旧调用方不会坏。
    const weekStartParam = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.week_start || ''))
      ? mondayOf(req.body?.week_start) : null;

    const rec = db.prepare(`
      SELECT l.*, s.real_name, s.name FROM leave_records l
      LEFT JOIN staff s ON s.id = l.staff_id WHERE l.id=?
    `).get(id);
    if (!rec) return res.status(404).json({ error: '记录不存在' });
    if (!['locked', 'reported', 'released'].includes(rec.status)) {
      return res.status(400).json({ error: `当前状态「${rec.status}」不能标记对接，需先批准` });
    }

    const now = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' }).replace('T', ' ').slice(0, 19);

    if (undo) {
      if (weekStartParam) {
        // 只撤销这一周，不影响另一周
        db.prepare(`DELETE FROM leave_relief_weeks WHERE record_id=? AND week_start=?`)
          .run(id, weekStartParam);
      } else {
        db.prepare(`UPDATE leave_records SET relief_done_by=NULL, relief_done_at=NULL, relief_note=NULL, updated_at=? WHERE id=?`)
          .run(now, id);
        db.prepare(`DELETE FROM leave_relief_weeks WHERE record_id=?`).run(id);
      }
      return res.json({ ok: true, undone: true, week_start: weekStartParam });
    }

    if (weekStartParam) {
      // 按周写：这一周记一条，另一周不受影响
      db.prepare(`
        INSERT INTO leave_relief_weeks (record_id, week_start, done_by, done_at, note)
        VALUES (?,?,?,?,?)
        ON CONFLICT(record_id, week_start) DO UPDATE SET
          done_by=excluded.done_by, done_at=excluded.done_at, note=excluded.note
      `).run(id, weekStartParam, who, now, note || null);
      // 老字段只在第一次对接时补写，作为「这条记录被处理过」的历史痕迹
      db.prepare(`UPDATE leave_records SET relief_done_by=COALESCE(relief_done_by,?), relief_done_at=COALESCE(relief_done_at,?), relief_note=COALESCE(relief_note,?), updated_at=? WHERE id=?`)
        .run(who, now, note || null, now, id);
    } else {
      db.prepare(`UPDATE leave_records SET relief_done_by=?, relief_done_at=?, relief_note=?, updated_at=? WHERE id=?`)
        .run(who, now, note || null, now, id);
    }

    // ── 算整周顶班需求全景，推给办事情群 ──
    // 用哪一周：不能简单用 mondayOf(start_date)。
    // 例：谢安达 11-29(周日)~12-01，mondayOf('11-29') = 11-23，会算到上一周去，
    // 但实际他 11-30/12-01 两天在下一周，顶班也是在下一周一起安排的。
    // 规则：取「这条休假天数最多的那一周」；并列时取靠后的一周。
    // 推送哪一周：前端指定了 week_start 就用它（两周各对一次的场景必须这样），
    // 否则沿用老规则 pickMainWeek（按天数最多的那周）。
    const weekStart = weekStartParam || pickMainWeek(rec.start_date, rec.end_date);
    const weekEnd = addDaysStr(weekStart, 6);

    const weekRows = db.prepare(`
      SELECT l.id, l.staff_id, s.real_name, s.name, l.leave_type,
             l.start_date, l.end_date, l.relief_done_by, l.relief_done_at,
             w.done_by AS w_done_by, w.done_at AS w_done_at
      FROM leave_records l
      LEFT JOIN staff s ON s.id = l.staff_id
      LEFT JOIN leave_relief_weeks w ON w.record_id = l.id AND w.week_start = ?
      WHERE l.start_date <= ? AND l.end_date >= ?
        AND l.status IN ('locked','reported','released','verified')
      ORDER BY l.start_date
    `).all(weekStart, weekEnd, weekStart);

    // 逐日：谁休、几人
    const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
    const perDay = [];
    for (let i = 0; i < 7; i++) {
      const ds = addDaysStr(weekStart, i);
      const shift = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds)?.shift || '';
      // 正休那天不用顶班，报批清单人数按 0 算（老韩 2026-11-26）
      const whoToday = shift === '休息' ? []
        : weekRows.filter(r => r.start_date <= ds && r.end_date >= ds)
            .map(r => r.real_name || r.name || r.staff_id);
      perDay.push({
        date: ds, label: `周${dayNames[i]}`, count: whoToday.length, names: whoToday,
        shift, is_rest: shift === '休息',
      });
    }
    const peak = Math.max(...perDay.map(d => d.count), 0);
    const peakDays = perDay.filter(d => d.count === peak && peak > 0);

    // 已对接 / 未对接（按周：这一周的账优先，没有则回落老字段）
    // 老字段同样按时间戳归周，避免跨周记录串账
    const legacyWeekOf = (r) => r.relief_done_at ? mondayOf(String(r.relief_done_at).slice(0, 10)) : null;
    const isDone = (r) => !!(r.w_done_by || (r.relief_done_by && legacyWeekOf(r) === weekStart));
    const done = weekRows.filter(isDone);
    const todo = weekRows.filter(r => !isDone(r));
    // 让下面的推送文案取到当前周的对接人和时间
    for (const r of weekRows) {
      if (r.w_done_by) { r.relief_done_by = r.w_done_by; r.relief_done_at = r.w_done_at; }
    }

    const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
    const lines = [];
    lines.push(`【顶班已对接】${who}`);
    lines.push('');
    lines.push(`${md(weekStart)}-${md(weekEnd)} 顶班需求：`);
    // 只列有人的日子
    for (const d of perDay) {
      if (d.count === 0) continue;
      const isPeak = d.count === peak && peak >= 2;
      lines.push(`· ${d.date.slice(5)} ${d.label}  ${d.count}人（${d.names.join('、')}）${isPeak ? '  ⚠️峰值' : ''}`);
    }
    lines.push('');
    lines.push(`本周最多需要 ${peak} 人顶班${peakDays.length ? `（${peakDays.map(d => md(d.date)).join('、')}）` : ''}`);

    if (done.length) {
      lines.push('');
      lines.push('已对接：');
      for (const r of done) {
        const t = (r.relief_done_at || '').slice(11, 16);
        lines.push(`· ${r.real_name || r.name} ${r.start_date.slice(5)}~${r.end_date.slice(5)} —— ${r.relief_done_by} ${t}`);
      }
    }
    if (todo.length) {
      lines.push('');
      lines.push(`⚠️ 还没对接：${todo.map(r => r.real_name || r.name).join('、')}`);
    }

    const text = lines.join('\n');

    // 推送到「四组办事情群」
    // dry_run=1 时只返回文案不真发 —— 测试用，避免污染群消息
    const dryRun = req.body?.dry_run === true || String(req.query.dry_run || '') === '1';
    if (!dryRun) {
      sendToChannel('crewOps', text, { title: '顶班对接', at: AT_OPTS }).catch(e =>
        console.error('[leave] 顶班对接推送失败:', e.message));
      console.log(`[leave] 顶班对接标记: ${rec.real_name} ${rec.start_date}~${rec.end_date} by ${who}`);
    }

    res.json({
      ok: true,
      relief_done_by: who,
      relief_done_at: now,
      week_start: weekStart,
      week_end: weekEnd,
      peak,
      peak_days: peakDays.map(d => d.date),
      done_count: done.length,
      todo: todo.map(r => r.real_name || r.name),
      text,
    });
  } catch (e) {
    console.error('[leave] relief-done 失败:', e);
    serverError(res, e, 'leave');
  }
});


// GET /api/leave/week-relief?week=2026-11-30
//   整周顶班需求全景（管理员页展示，不推送）
router.get('/api/leave/week-relief', adminAuth, (req, res) => {
  try {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
    const weekStart = req.query.week ? mondayOf(req.query.week) : addDaysStr(mondayOf(today), 7);
    const weekEnd = addDaysStr(weekStart, 6);

    // 对接状态按「这一周」取，不是整条记录（老韩 2026-12-01）：
    // 跨周记录（如 12-03~12-10）本周对完了，下周还要单独再对一次。
    // 老字段 relief_done_by 仍作为兜底——历史数据只有那一个开关。
    const rows = db.prepare(`
      SELECT l.id, l.staff_id, s.real_name, s.name, l.leave_type,
             l.start_date, l.end_date, l.days, l.status,
             l.relief_done_by, l.relief_done_at, l.relief_note,
             w.done_by AS w_done_by, w.done_at AS w_done_at, w.note AS w_note
      FROM leave_records l
      LEFT JOIN staff s ON s.id = l.staff_id
      LEFT JOIN leave_relief_weeks w ON w.record_id = l.id AND w.week_start = ?
      WHERE l.start_date <= ? AND l.end_date >= ?
        AND l.status NOT IN ('cancelled','rejected','draft')
      ORDER BY l.start_date, s.real_name
    `).all(weekStart, weekEnd, weekStart);

    const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
    const perDay = [];
    for (let i = 0; i < 7; i++) {
      const ds = addDaysStr(weekStart, i);
      const shift = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds)?.shift || '';
      // 正休（班次=休息）那天不需要顶班，需求一律显示 0（老韩 2026-11-26）
      // 原来只按休假记录算，休息日也会算出「1人」，跟周三的「—」不一致。
      const isRest = shift === '休息';
      const whoToday = isRest ? [] : rows.filter(r => r.start_date <= ds && r.end_date >= ds);
      // 需求要跟着申报走，不是跟着批准走（老韩 2026-12-08）：
      // 乘务员一申报，班组长就要能看出这天要几个人顶班，好去找车场组要人。
      const pendingToday = whoToday.filter(r => r.status === 'submitted');
      perDay.push({
        date: ds, label: `周${dayNames[i]}`, count: whoToday.length,
        names: whoToday.map(r => (r.status === 'submitted' ? `${r.real_name || r.name}(待批)` : (r.real_name || r.name))),
        shift,
        is_rest: isRest,
        pending_count: pendingToday.length,
        pending_names: pendingToday.map(r => r.real_name || r.name),
        over_alert: whoToday.length >= QUOTA_ALERT,
      });  // RELIEF_INCLUDE_SUBMITTED
    }
    const peak = Math.max(...perDay.map(d => d.count), 0);

    res.json({
      week_start: weekStart,
      week_end: weekEnd,
      peak,
      per_day: perDay,
      records: rows.map(r => {
        // 按周记录优先。老字段只在「当时对的就是这一周」时才算数——
        // 否则跨周的记录会出现「下周撤销了，却因为上周的历史标记又显示已对接」。
        // 老字段没有周信息，所以用它的时间戳反推：落在哪一周就是哪一周的账。
        const legacyWeek = r.relief_done_at
          ? mondayOf(String(r.relief_done_at).slice(0, 10))
          : null;
        // 老字段兜底：必须同时满足「勾选日落在这一周」+「这条休假在这周里确实有天数」
        // 否则跨周记录会把上一周的勾带过来，看着像已经对接过（2026-12-08 修的 bug）
        const legacyValid = !!r.relief_done_by
          && legacyWeek === weekStart
          && r.start_date <= weekEnd && r.end_date >= weekStart;  // LEGACY_WEEK_FIX_V1
        const by = r.w_done_by || (legacyValid ? r.relief_done_by : null);
        const at = r.w_done_at || (legacyValid ? r.relief_done_at : null);
        const crossWeek = r.start_date < weekStart;
        return {
          id: r.id,
          staff_id: r.staff_id,
          real_name: r.real_name || r.name || r.staff_id,
          leave_type: r.leave_type,
          start: r.start_date,
          end: r.end_date,
          days: r.days,
          status: r.status,
          relief_done_by: by,
          relief_done_at: at,
          relief_note: r.w_note || r.relief_note || null,
          week_scoped: !!r.w_done_by,   // true=按周记的账
          legacy: legacyValid,          // true=靠老字段推出来的
          cross_week: crossWeek,        // 从上周延续过来的
        };
      }),
      todo: rows.filter(r => {
        const lw = r.relief_done_at ? mondayOf(String(r.relief_done_at).slice(0, 10)) : null;
        return !(r.w_done_by || (r.relief_done_by && lw === weekStart));
      }).map(r => r.real_name || r.name),
    });
  } catch (e) { serverError(res, e, 'leave'); }
});


router.get('/api/leave/overview', adminAuth, (req, res) => {
  try {
    res.json(calcOverview(Number(req.query.year) || YEAR));
  } catch (e) {
    console.error('[leave] overview 失败:', e);
    serverError(res, e, 'leave');
  }
});


// GET /api/leave/week-batch?week=2026-12-07&format=attendance|report
//   format=report（默认）= 发车场组的汇总清单
//   format=attendance  = 报给考勤员的逐条格式
router.get('/api/leave/week-batch', adminAuth, (req, res) => {
  try {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
    let weekStart;
    if (req.query.week) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(req.query.week)) return res.status(400).json({ error: 'week 格式应为 YYYY-MM-DD' });
      weekStart = mondayOf(req.query.week);
    } else {
      weekStart = addDaysStr(mondayOf(today), 7);   // 默认下周
    }
    const weekEnd = addDaysStr(weekStart, 6);
    const weekKey = isoWeekKey(new Date(weekStart + 'T00:00:00'));

    // 顶班需求口径（老韩 2026-12-08）：**待审批的也算**
    // 乘务员一申报，班组长就要拿着人数去找车场组要人，不能等批完才显示。
    // 与 week-relief 保持同一口径，别再写死 locked。
    const rows = db.prepare(`
      SELECT l.id, l.staff_id, s.real_name, s.name, l.leave_type,
             l.start_date, l.end_date, l.days, l.status
      FROM leave_records l LEFT JOIN staff s ON s.id = l.staff_id
      WHERE l.start_date <= ? AND l.end_date >= ?
        AND l.status NOT IN ('cancelled','rejected','draft')
      ORDER BY l.start_date, s.real_name
    `).all(weekEnd, weekStart);  // WEEKBATCH_INCLUDE_SUBMITTED

    // 按人汇总（同一人可能有多条）
    const byStaff = new Map();
    for (const r of rows) {
      const key = String(r.staff_id);
      if (!byStaff.has(key)) {
        byStaff.set(key, {
          staff_id: key,
          real_name: r.real_name || r.name || key,
          items: [],
          total_days: 0,
        });
      }
      const o = byStaff.get(key);
      // 裁到本周范围内（跨周的只算本周那几天）
      const s = r.start_date > weekStart ? r.start_date : weekStart;
      const e = r.end_date < weekEnd ? r.end_date : weekEnd;
      // 天数必须按**裁后**的 s~e 重算（老韩 2026-12-08 发现）：
      // 原来照抄 r.days 是整条记录的天数，跨周时同一段会被本周、下周各算一次。
      const segRows = db.prepare(
        'SELECT date, shift FROM shift_calendar WHERE date >= ? AND date <= ? ORDER BY date'
      ).all(s, e);
      const segDays = segRows.length ? calcDeductFromShifts(segRows).days : (r.days || 0);
      // status 一起带上（老韩 2026-12-09）：名单只显示「起止+天数」，看不出这条批没批，
      // 批完还以为是「待批」。前端点人展开用它标「待审批 / 已批准 / 已报车场组」。
      o.items.push({ id: r.id, leave_type: r.leave_type, start: s, end: e, days: segDays,
        status: r.status,                                      // ITEM_STATUS_V1
        full_start: r.start_date, full_end: r.end_date, full_days: r.days });
      o.total_days = Math.round((o.total_days + segDays) * 10) / 10;  // TRIM_DAYS_V1
    }

    // 按天统计每天休几人 + 那天是周几
    const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
    const perDay = [];
    for (let i = 0; i < 7; i++) {
      const ds = addDaysStr(weekStart, i);
      const shift = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds);
      const shiftName = shift ? shift.shift : '';
      const who = [];
      // 正休那天不用顶班，按 0 人算（老韩 2026-11-26）
      if (shiftName !== '休息') {
        for (const o of byStaff.values()) {
          for (const it of o.items) {
            if (it.start <= ds && it.end >= ds) { who.push(o.real_name); break; }
          }
        }
      }
      perDay.push({ date: ds, label: `周${dayNames[i]}`, count: who.length, names: who,
        shift: shiftName, is_rest: shiftName === '休息' });
    }

    // 名额：取 leave_batches 里配置的，没有就用默认
    const batch = db.prepare('SELECT quota_base, quota_actual, reported_at, released_json FROM leave_batches WHERE week_key=?').get(weekKey);
    const quota = (batch && (batch.quota_actual ?? batch.quota_base)) ?? DEFAULT_QUOTA;

    // 生成纯文本（一键复制发车场组）
    const people = [...byStaff.values()].sort((a, b) => a.real_name.localeCompare(b.real_name, 'zh'));
    // 发车场组的文案 = 顶班需求模板（老韩 2026-12-08 合并，两个按钮不再重复）
    // 规矩：只写人数、不写姓名；正休照常列出写「休息」；不写待批备注。
    const mdDay = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
    const lines = [];
    lines.push(`乘务四组 ${mdDay(weekStart)}-${mdDay(weekEnd)} 顶班需求`);
    if (people.length === 0) {
      // 没人休假也要给完整一周，车场组才知道不是漏发
      perDay.forEach(d => {
        if (d.shift === '休息') lines.push(`${d.label} ${d.date.slice(5).replace('-', '/')}  休息`);
        else lines.push(`${d.label} ${d.date.slice(5).replace('-', '/')}  ${(d.shift || '').replace('班', '')}  0人`);
      });
    } else {
      perDay.forEach(d => {
        const shift = (d.shift || '').replace('班', '');
        if (d.shift === '休息') {
          lines.push(`${d.label} ${d.date.slice(5).replace('-', '/')}  休息`);
        } else {
          lines.push(`${d.label} ${d.date.slice(5).replace('-', '/')}  ${shift}  ${d.count}人`);
        }
      });
      const workDays = perDay.filter(d => d.shift !== '休息');
      const totalPeople = workDays.reduce((a, d) => a + d.count, 0);
      lines.push('');
      lines.push(`合计 ${workDays.length} 天，${totalPeople} 人次`);
    }
    lines.push('麻烦安排顶班人员，确认后回复我。');
    const text = lines.join('\n');  // UNIFIED_REPORT_TEXT_V1

    // ── 考勤员格式（逐条，一人一行）──
    // 用 leave_records 原始起止（不裁到本周），因为考勤要完整休假区间。
    // 跨自然月时 buildAttendanceLine 会返回两行（"11-29~11-30" + "12-1"），
    // 所以要先按 \n 拆开再拍平，否则数组里会混进带换行的元素，
    // 导出/复制时行数对不上（老韩 2026-11-26）。
    const attendanceLines = rows
      .flatMap(r => buildAttendanceLine(r.staff_id, r.real_name || r.name || r.staff_id,
                                        r.leave_type, r.start_date, r.end_date, r.days)
        .split('\n').filter(Boolean));
    const attendanceText = attendanceLines.length
      ? attendanceLines.join('\n')
      : '本组本周无休假安排。';

    // ── 按条的文本（老韩 2026-12-09）────────────────────────────────
    // 为什么：下午临时补的一天病假进的是「本周」框，而复制入口原来只有下周那一份，
    // 这条假就发不出去。现在每条记录各自带两份文本，前端按条勾选、勾谁复制谁。
    //   attendance：这条记录的考勤行（原样，可能跨月拆成两行）
    //   relief    ：车场组视角的这条记录 —— 只写「哪天·几班·几人」，按规矩不写姓名
    const perRecordText = (r) => {
      const name = r.real_name || r.name || r.staff_id;
      const att = buildAttendanceLine(r.staff_id, name, r.leave_type, r.start_date, r.end_date, r.days);

      // 车场组那条：只数这条记录落在工作日上的天数（正休不用顶班）
      // 多天就逐日列，单天只列一行
      const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
      const dayLines = [];
      let cursor = r.start_date;
      let guard = 0;
      while (cursor <= r.end_date && guard++ < 60) {
        const cal = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(cursor);
        const shift = cal ? cal.shift : '';
        const d = new Date(cursor + 'T00:00:00');
        const mmdd = `${parseInt(cursor.slice(5, 7))}/${parseInt(cursor.slice(8))}`;
        if (shift === '休息') {
          dayLines.push(`${WD[d.getDay()]} ${mmdd}  休息`);
        } else {
          dayLines.push(`${WD[d.getDay()]} ${mmdd}  ${(shift || '').replace('班', '')}  1人`);
        }
        cursor = addDaysStr(cursor, 1);
      }
      return {
        id: r.id,
        real_name: name,                          // PER_RECORD_NAME_V1：勾选列表要显示姓名
        week_start: mondayOf(r.start_date),       // RECORD_WEEK_V1：前端按周分段
        week_end: addDaysStr(mondayOf(r.start_date), 6),
        attendance: att,
        relief: dayLines.join('\n'),
        leave_type: r.leave_type,
        start: r.start_date,
        end: r.end_date,
        status: r.status,
      };
    };

    res.json({
      week_key: weekKey,
      week_start: weekStart,
      week_end: weekEnd,
      quota,
      people,
      per_day: perDay,
      total_people: people.length,
      over_quota_days: perDay.filter(d => d.count > quota).map(d => d.date),
      text,
      attendance_text: attendanceText,     // 报给考勤员用
      attendance_lines: attendanceLines,
      record_texts: rows.map(perRecordText),   // PER_RECORD_TEXT_V1：按条勾选复制用
      reported_at: batch ? batch.reported_at : null,
    });
  } catch (e) { serverError(res, e, 'leave'); }
});


// POST /api/leave/week-batch/report   标记已报车场组
router.post('/api/leave/week-batch/report', adminAuth, (req, res) => {
  try {
    const { week_start } = req.body || {};
    if (!week_start || !/^\d{4}-\d{2}-\d{2}$/.test(week_start)) return res.status(400).json({ error: '缺 week_start' });
    const weekStart = mondayOf(week_start);
    const weekEnd = addDaysStr(weekStart, 6);
    const weekKey = isoWeekKey(new Date(weekStart + 'T00:00:00'));
    const now = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' });

    // 2026-11-29 加事务：这两步必须同生共死。
    // 原来分开写，若第①步成功后第②步失败（进程被杀、磁盘满、SQLITE_BUSY），
    // 结果就是 leave_batches 显示「已报车场组」但 leave_records 仍停在 locked，
    // 教员看到已报不会重报，这一周的休假记录永远卡在 locked 状态，
    // 而且没有任何报错提示，只能人工翻库才发现。
    let advanced = 0;
    db.transaction(() => {
      const exists = db.prepare('SELECT id FROM leave_batches WHERE week_key=?').get(weekKey);
      if (exists) {
        db.prepare('UPDATE leave_batches SET reported_at=? WHERE week_key=?').run(now, weekKey);
      } else {
        db.prepare(`INSERT INTO leave_batches (week_key, week_start, week_end, quota_base, reported_at, created_by)
                    VALUES (?,?,?,?,?,?)`).run(weekKey, weekStart, weekEnd, DEFAULT_QUOTA, now, 'admin');
      }

      // 本周已批准的记录推进到 reported
      const upd = db.prepare(`
        UPDATE leave_records SET status='reported', updated_at=datetime('now','localtime')
        WHERE start_date <= ? AND end_date >= ? AND status='locked'
      `).run(weekEnd, weekStart);
      advanced = upd.changes;
    })();

    res.json({ ok: true, week_key: weekKey, reported_at: now, advanced });
  } catch (e) { serverError(res, e, 'leave'); }
});

// 一条休假跨周时，归属哪一周：取「天数落在该周最多」的那一周，并列取靠后的。
// 为什么不用 start_date 所在周：谢安达 11-29(周日)~12-01，start 属于 11-23 那周，
// 但 11-30/12-01 两天在 11-30 那周，班组长实际是在 11-30 那周安排顶班的。
// 例：11-29~12-01 → 11-23 那周占 1 天、11-30 那周占 2 天 → 归 11-30 那周。
function pickMainWeek(startDate, endDate) {
  const w1 = mondayOf(startDate);
  const w1End = addDaysStr(w1, 6);
  if (endDate <= w1End) return w1;        // 不跨周
  const w2 = addDaysStr(w1, 7);
  const w2End = addDaysStr(w2, 6);
  // 数各占几天
  const countIn = (ws, we) => {
    let n = 0;
    for (let d = startDate; d <= endDate; d = addDaysStr(d, 1)) {
      if (d >= ws && d <= we) n++;
      if (n > 60) break;                   // 防御：别真跑几千次
    }
    return n;
  };
  const n1 = countIn(w1, w1End);
  const n2 = countIn(w2, w2End);
  return n2 >= n1 ? w2 : w1;               // 并列取靠后
}


// ══════════════════════════════════════════════════════════════
// 全组休假全景预览（老韩 2026-11-25）
//
// 目的：管理员要知道「整体年度休假还剩多少」，而不只是某一周。
// 口径（老韩定）：
//   · 在编 30 人 = staff 全表 − 车峰(is_cp=1)
//     车峰 = 临时调整跑车方式，保留组籍但不在班组，不进在编统计
//   · 每人三列：额度 / 已休 / 剩余
//   · 已休只算生效状态（verified/locked/reported/released），
//     cancelled/rejected 不算 —— 撤销的假不能虚高已休
//
// GET /api/leave/overview?year=2026
function calcOverview(year) {
  const Y = year || YEAR;

  // 在编名单：排除车峰
  const people = db.prepare(`
    SELECT id, COALESCE(real_name,name) nm, is_cp, is_exempt, is_leader, is_instructor, roster_seq
    FROM staff WHERE COALESCE(is_cp,0)=0
    ORDER BY COALESCE(real_name,name)
  `).all();

  // 额度
  const quotaMap = new Map();
  for (const q of db.prepare('SELECT * FROM leave_quota WHERE year=?').all(Y)) {
    quotaMap.set(String(q.staff_id), q);
  }

  // 已休（按假别聚合，只算生效状态）
  const usedMap = new Map();
  const usedRows = db.prepare(`
    SELECT staff_id, leave_type, SUM(days) d
    FROM leave_records
    WHERE status IN ('verified','locked','reported','released') AND quota_year=?
    GROUP BY staff_id, leave_type
  `).all(Y);
  for (const r of usedRows) {
    const k = String(r.staff_id);
    if (!usedMap.has(k)) usedMap.set(k, {});
    usedMap.get(k)[r.leave_type] = r.d;
  }

  // 待审批（submitted / cancel_pending）—— 按月报批时要留意
  const pendMap = new Map();
  for (const r of db.prepare(`
    SELECT staff_id, SUM(days) d FROM leave_records
    WHERE status IN ('submitted','cancel_pending') AND quota_year=?
    GROUP BY staff_id
  `).all(Y)) {
    pendMap.set(String(r.staff_id), r.d);
  }

  const LT = [
    { key: 'annual',    name: '年休',   col: 'annual_total' },
    { key: 'parental',  name: '育儿假', col: 'parental_total' },
    { key: 'paternity', name: '陪产假', col: 'paternity_total' },
    { key: 'marriage',  name: '婚假',   col: 'marriage_total' },
  ];

  const list = people.map(p => {
    const q = quotaMap.get(String(p.id)) || {};
    const u = usedMap.get(String(p.id)) || {};
    const byType = LT.map(t => {
      const total = Number(q[t.col] || 0);
      const used = Number(u[t.name] || 0);
      return {
        name: t.name, total, used,
        left: Math.max(0, Math.round((total - used) * 10) / 10),  // 不显示负数，同 /summary 口径
        // 额度=0 且已休>0 属于「已明确休完」（管理员置 0 拦截再申请），不算超支、不标告警
        over: total > 0 && used > total,
      };
    });
    const total = byType.reduce((s, x) => s + x.total, 0);
    const used = byType.reduce((s, x) => s + x.used, 0);
    // 剩余合计（老韩 2026-11-26 修）：
    // 只能用「各假别正剩余」相加，不能让一个假别超支吃掉别的假别。
    // 反例：韩思成年休 0/已休5.5、育儿假剩5 → 25-25.5=-0.5 → 前端钳0 → 显示"已用完"，
    // 但他实际还有 5 天育儿假可以休。超支是年休的事，不该连累育儿假。
    const leftSum = byType.reduce((s, x) => s + Math.max(0, x.total - x.used), 0);
    return {
      staff_id: String(p.id),
      name: p.nm,
      seq: p.roster_seq ?? null,     // 班组编制序号（2027统筹表序号，长期固定）
      is_leader: !!p.is_leader,
      is_instructor: !!p.is_instructor,
      total: Math.round(total * 10) / 10,
      used: Math.round(used * 10) / 10,
      left: Math.round(leftSum * 10) / 10,
      pending: Math.round((pendMap.get(String(p.id)) || 0) * 10) / 10,
      by_type: byType.filter(x => x.total > 0 || x.used > 0),   // 只显示有数据的假别
    };
  });

  // ── 非在编（车峰）名单：同样算账，但单独列出、不进合计 ──
  // 老韩 2026-11-26：车峰是「临时调整跑车方式」，人还在组里、还有假要算，
  // 只是不计入在编 30 人的额度合计。放总览下方做差异标注。
  const cpPeople = db.prepare(`
    SELECT id, COALESCE(real_name,name) nm, is_cp, roster_seq
    FROM staff WHERE COALESCE(is_cp,0)=1
    ORDER BY COALESCE(roster_seq, 999)
  `).all().map(p => {
    const q = quotaMap.get(String(p.id)) || {};
    const u = usedMap.get(String(p.id)) || {};
    const byType = LT.map(t => {
      const total = Number(q[t.col] || 0);
      const used = Number(u[t.name] || 0);
      return {
        name: t.name, total, used,
        left: Math.max(0, Math.round((total - used) * 10) / 10),
        // 额度=0 且已休>0 属于「已明确休完」，不算超支、不标告警
        over: total > 0 && used > total,
      };
    });
    const total = byType.reduce((s, x) => s + x.total, 0);
    const used = byType.reduce((s, x) => s + x.used, 0);
    // 同在编：剩余只累加各假别正剩余，超支不连累其他假别
    const leftSum = byType.reduce((s, x) => s + Math.max(0, x.total - x.used), 0);
    return {
      staff_id: String(p.id),
      name: p.nm,
      seq: p.roster_seq ?? null,
      total: Math.round(total * 10) / 10,
      used: Math.round(used * 10) / 10,
      left: Math.round(leftSum * 10) / 10,
      pending: Math.round((pendMap.get(String(p.id)) || 0) * 10) / 10,
      by_type: byType.filter(x => x.total > 0 || x.used > 0),
    };
  });

  // 合计
  const sum = list.reduce((a, x) => ({
    total: a.total + x.total, used: a.used + x.used, left: a.left + x.left, pending: a.pending + x.pending,
  }), { total: 0, used: 0, left: 0, pending: 0 });

  return {
    year: Y,
    // 库里已入库的年份（供前端年份切换按钮用）
    // 2026=过渡年（乘务系统统计），2027=正式年（车间统筹表为底座）
    available_years: db.prepare('SELECT DISTINCT year FROM leave_quota ORDER BY year').all().map(r => r.year),
    headcount: list.length,
    cp_excluded: cpPeople.length,
    summary: {
      total: Math.round(sum.total * 10) / 10,
      used: Math.round(sum.used * 10) / 10,
      left: Math.round(sum.left * 10) / 10,
      pending: Math.round(sum.pending * 10) / 10,
    },
    people: list,
    // 非在编（车峰）：单独列出供核对，不进 summary 合计
    cp_people: cpPeople,
  };
}

module.exports = router;
