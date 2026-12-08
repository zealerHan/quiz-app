// server/leave/route-notify.js
// 通知推送：下周名单、周二确认、催报、窗口关闭提醒
//
// 2026-11-30 从 routes/leave.js 拆出。
// 两个群别搞混：
//   四组办事情群（crewOps）= 只发管理员/车场组协调相关，组员看不到
//   乘务四组大群（crewMain）= 全员通知

const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { serverError } = require('../errors');
const { adminAuth } = require('../middleware');
const { sendGroupPush, sendToChannel } = require('../push');
const {
  YEAR, cstToday, cstNow, isoWeekKey, addDaysStr, mondayOf, reqStaffId, buildQuota,
  APPLY_DEADLINE_HOUR, getApplyWindow, OPS_AT_MOBILES, AT_TEXT, AT_OPTS,
  DAILY_QUOTA, computeLeavePending,
} = require('./common');

// 休假日历图：钉钉 markdown 嵌图必须是公网匿名可访问的 URL，所以图落在 data/leave-charts 下，
// 由 server/index.js 静态托管 /leave-charts。
// ⚠️ 2026-12-01 这两个常量在从 routes/leave.js 拆分时漏搬，导致「窗口关闭提醒」必崩：
//    ReferenceError: PUBLIC_BASE is not defined（线上实测）。
//    凡是在这个文件里新增用到它们的函数，必须走这里，别再写临时 BASE。
const path = require('path');
const fs = require('fs');
const CHART_DIR = path.join(__dirname, '..', '..', 'data', 'leave-charts');
const PUBLIC_BASE = process.env.PUBLIC_URL || 'https://whrt.zealerhan.cn:15443';



// ══════════════════════════════════════════════════════════════
// 下周休假申报：汇总 + 狗蛋（钉钉群机器人）催报
//   老韩口述流程（2026-11-25）：
//     「周三确认下周休假情况 → 提醒其他人我已经在跟车场组沟通下周休假顶班人员了，
//       还有需要休假的请在这个窗口期跟我联系（用狗蛋在钉钉群发消息提醒并设定截止日期）
//       → 截止后联系车场组班组长告诉他下周的休假人员」
//   所以这里做两件事：
//     1. GET  /api/leave/next-week  —— 生成下周休假名单（发车场组用的底稿）
//     2. POST /api/leave/nudge      —— 让狗蛋在钉钉群发催报消息（带截止时间）
//   只发提醒，不做自动审批；名额/冲突由老韩人工判断。
// ══════════════════════════════════════════════════════════════

// 下周休假名单（管理员）
router.get('/api/leave/next-week', adminAuth, (req, res) => {
  try {
    const win = getApplyWindow();
    const wkStart = req.query.week || win.target_week_start;
    const wkEnd = addDaysStr(wkStart, 6);

    const list = db.prepare(`
      SELECT l.id, l.staff_id, s.real_name, l.leave_type, l.start_date, l.end_date,
             l.days, l.status
      FROM leave_records l LEFT JOIN staff s ON s.id = l.staff_id
      WHERE l.start_date <= ? AND l.end_date >= ?
        AND l.status NOT IN ('cancelled','rejected','draft')
      ORDER BY l.start_date, s.real_name
    `).all(wkEnd, wkStart);

    // 按天统计人数，标出超名额的日期
    const perDay = {};
    for (let i = 0; i < 7; i++) {
      const d = addDaysStr(wkStart, i);
      perDay[d] = list.filter(r => r.start_date <= d && r.end_date >= d);
    }
    const overDays = Object.entries(perDay)
      .filter(([, arr]) => arr.length > DAILY_QUOTA)
      .map(([d, arr]) => ({ date: d, count: arr.length }));

    res.json({
      week_start: wkStart, week_end: wkEnd,
      quota: DAILY_QUOTA,
      records: computeLeavePending(list),
      per_day: Object.entries(perDay).map(([date, arr]) => ({
        date, count: arr.length, names: arr.map(x => x.real_name),
        over: arr.length > DAILY_QUOTA,
        // 班次：管理页日历要显示「周几 + 日期 + 班次」，光看日期分不清白夜早
        shift: db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(date)?.shift || '',
      })),
      over_days: overDays,
      window: win,
    });
  } catch (e) { serverError(res, e, 'leave'); }
});


// ══════════════════════════════════════════════════════════════
// 周二提醒管理员与车场组确认顶班（老韩 2026-11-25 定）
//   发「四组办事情」群，不发大群。
//   内容：下周三截止后就要报车场组，现在得开始确认顶班人员了 + 当前已报名单。
// ══════════════════════════════════════════════════════════════
router.post('/api/leave/tuesday-confirm', adminAuth, async (req, res) => {
  try {
    const win = getApplyWindow();
    const wkStart = win.target_week_start;
    const wkEnd = addDaysStr(wkStart, 6);

    const list = db.prepare(`
      SELECT s.real_name, l.leave_type, l.start_date, l.end_date, l.status
      FROM leave_records l LEFT JOIN staff s ON s.id = l.staff_id
      WHERE l.start_date <= ? AND l.end_date >= ?
        AND l.status NOT IN ('cancelled','rejected','draft')
      ORDER BY l.start_date
    `).all(wkEnd, wkStart);

    const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
    const lines = [
      `【顶班确认提醒】${AT_TEXT ? `${AT_TEXT} ` : ''}`,
      `下周（${md(wkStart)}-${md(wkEnd)}）休假 ${list.length} 人：`,
    ];
    if (list.length === 0) {
      lines.push(`暂无申报`);
    } else {
      list.forEach(r => {
        const st = r.status === 'submitted' ? '待审' : (r.status === 'cancel_pending' ? '撤销待批' : '已批');
        lines.push(`· ${r.real_name} ${md(r.start_date)}-${md(r.end_date)} ${r.leave_type}（${st}）`);
      });
    }
    lines.push('');
    lines.push(`明天 17:00 申报截止，截止后需报车场组班组长协调顶班，请今天先与车场组确认。`);
    const text = lines.join('\n');

    if (req.body?.dry_run) return res.json({ ok: true, dry_run: true, text, count: list.length });

    const r = await sendToChannel('crewOps', text, { title: '顶班确认', at: AT_OPTS });
    res.json({ ok: r?.errcode === 0 || r?.skipped, text, count: list.length, result: r });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 让狗蛋在钉钉群发催报消息（带下周休假日历图）
router.post('/api/leave/nudge', adminAuth, async (req, res) => {
  try {
    const win = getApplyWindow();
    const wkStart = req.body?.week || win.target_week_start;
    const wkEnd = addDaysStr(wkStart, 6);
    const withImage = req.body?.with_image !== false;   // 默认带图

    // 下周班次（画日历用）
    const shiftRows = db.prepare(`
      SELECT date, shift FROM shift_calendar WHERE date >= ? AND date <= ? ORDER BY date
    `).all(wkStart, wkEnd);

    // 下周休假
    const rawLeaves = db.prepare(`
      SELECT l.staff_id, s.real_name, l.leave_type, l.start_date, l.end_date, l.status
      FROM leave_records l LEFT JOIN staff s ON s.id = l.staff_id
      WHERE l.start_date <= ? AND l.end_date >= ?
        AND l.status NOT IN ('cancelled','rejected','draft')
      ORDER BY l.start_date, s.real_name
    `).all(wkEnd, wkStart);
    const pendingById = new Map(computeLeavePending(rawLeaves).map((r, i) => [i, r.pending]));
    const leaves = rawLeaves.map((r, i) => ({
      name: r.real_name, type: r.leave_type,
      start_date: r.start_date, end_date: r.end_date,
      pending: pendingById.get(i) ?? false,
    }));

    // ── 消息文案（老韩 2026-11-25 定稿，照抄）──
    //   两次推送，文案不同：
    //   ① 周一预告（mode=preview）：不提小时，只报截止日期
    //      每周申报窗口「周一至周三下午17:00」
    //      下周休假申报截止在11月25日 17:00，请及时报轮值申报。
    //      已申报人员请核对休假日期。
    //   ② 周三提醒（mode=remind）：带实时剩余时长
    //      下周休假申报截止在11月25日 17:00，还剩5小时，请及时报轮值申报。
    //   两条都附乘务系统网址。
    const mode = req.body?.mode === 'preview' ? 'preview' : 'remind';
    const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;

    // 距离截止还剩多久（实时算）
    // 向上取整到小时：宁可多说不少说，避免「显示还剩1小时其实只剩20分钟」
    // 周三 12:00 发时，17:00 − 12:00 = 5小时00分 → 「还剩5小时」
    let remainText = '';
    const nowMs = Date.now();
    const deadlineStr = `${win.wednesday}T${String(APPLY_DEADLINE_HOUR).padStart(2, '0')}:00:00+08:00`;
    const remainMs = new Date(deadlineStr).getTime() - nowMs;
    if (remainMs > 0) {
      const totalMins = Math.ceil(remainMs / 60000);
      const hours = Math.ceil(totalMins / 60);
      if (totalMins <= 1) remainText = `还剩不到1分钟`;
      else if (totalMins < 60) remainText = `还剩${totalMins}分钟`;
      else remainText = `还剩${hours}小时`;
    } else {
      remainText = `已过截止时间`;
    }

    const BASE_URL = process.env.PUBLIC_URL || 'https://whrt.zealerhan.cn:15443';
    const deadlineText = `${md(win.wednesday)} ${APPLY_DEADLINE_HOUR}:00`;
    const lines = [
      `每周申报窗口「周一至周三下午17:00」`,
      mode === 'preview'
        // 周一预告：不提小时（此时距截止还有两天多，说「53小时」没意义）
        ? `下周休假申报截止在${deadlineText}，请及时报轮值申报。`
        : `下周休假申报截止在${deadlineText}，${remainText}，请及时报轮值申报。`,
      `已申报人员请核对休假日期。`,
      BASE_URL,
    ];
    const text = lines.join('\n');

    if (req.body?.dry_run) {
      return res.json({ ok: true, dry_run: true, text, leaves, days: shiftRows });
    }

    // 生成图（钉钉 Webhook 不支持 image 消息，只能 markdown 嵌图）
    let imageUrl = null;
    if (withImage) {
      try {
        const { renderLeaveCalendarChart, checkChartHasText } = require('../leaveChart');
        const png = await renderLeaveCalendarChart({
          week_start: wkStart, week_end: wkEnd,
          days: shiftRows, leaves, quota: DAILY_QUOTA,
        });
        // 自检：容器缺中文字体时会渲染成方格/空白，宁可退回纯文本也不发破图
        const chk = await checkChartHasText(png);
        if (!chk.ok) {
          console.error(`[leave] 申报图自检失败，退回纯文本：${chk.reason}`);
        } else {
          fs.mkdirSync(CHART_DIR, { recursive: true });
          const fname = `leave-${wkStart}.png`;
          fs.writeFileSync(path.join(CHART_DIR, fname), png);
          imageUrl = `${PUBLIC_BASE}/leave-charts/${fname}?v=${Date.now()}`;
        }
      } catch (e) {
        console.error('[leave] 生成申报图失败，退回纯文本:', e.message);
      }
    }

    // markdown 消息（支持嵌图）；无图则用 text
    // 发到「乘务四组」大群（老韩 2026-11-25：周一/周三申报提醒发全体组员群）
    if (imageUrl) {
      const mdLines = [`![下周休假申报](${imageUrl})`, '', text];
      await sendGroupPush(mdLines.join('\n'), { markdown: true, title: '下周休假申报', channel: 'crewMain' });
    } else {
      await sendGroupPush(text, { channel: 'crewMain' });
    }

    res.json({ ok: true, mode, text, image_url: imageUrl, week_start: wkStart, week_end: wkEnd });
  } catch (e) { serverError(res, e, 'leave'); }
});


// mode=preview（默认）→ 发「四组办事情群」
// mode=send          → 发「乘务四组大群」
router.post('/api/leave/window-closed', adminAuth, async (req, res) => {
  try {
    const dryRun = req.body?.dry_run === true || String(req.query.dry_run || '') === '1';
    const mode = req.body?.mode === 'send' ? 'send' : 'preview';

    const n = await buildWindowClosedNotice();

    if (!dryRun) {
      const channel = mode === 'send' ? 'crewMain' : 'crewOps';
      const title = mode === 'send' ? '下周休假安排' : '【待确认】下周休假安排';
      sendToChannel(channel, n.text, { markdown: !!n.chartUrl, title })
        .catch(e => console.error('[leave] 窗口关闭通知推送失败:', e.message));
      console.log(`[leave] window-closed ${mode} → ${channel}: ${n.weekStart} (图=${!!n.chartUrl})`);
    }

    res.json({
      ok: true,
      dry_run: dryRun,
      mode,
      week_start: n.weekStart,
      week_end: n.weekEnd,
      people_count: n.rows.length,
      peak: n.peak,
      chart_url: n.chartUrl,
      text: n.text,
    });
  } catch (e) {
    console.error('[leave] window-closed 失败:', e);
    serverError(res, e, 'leave');
  }
});


// ══════════════════════════════════════════════════════════════
// 周三 17:00 申报窗口关闭后的通知（老韩 2026-11-25）
//
// 发「乘务四组大群」（全体组员），三块内容：
//   ① 本周申报已结束
//   ② 本周休假名单 + 顶班已到位
//   ③ 之后想报的：非紧急别改；要报得先找班组长，
//      由班组长去问车场组还有没有多余的人 —— 因为周三车场组已把人员
//      排到每个班组、定表了，临时请假只能协调。
//
// 流程方向在周三 17:00 前后是反的（这点必须让组员知道）：
//   窗口内：提交 → 审批 → 要顶班
//   窗口后：【先问车场组有没有人】→ 有才批
//
// POST /api/leave/window-closed
//   body: { dry_run: true }  只返回文案不发送
// ══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
// 周三 17:00 申报窗口关闭后的通知（老韩 2026-11-25）
//
// 三段式流程：
//   16:50 cron 调 /api/leave/window-closed?mode=preview
//          → 只把「文案+日历图」发到「四组办事情群」（三管理员可见）
//   三人中任一位确认（后台点按钮 / 或群里说一声，管理员操作）
//          → POST /api/leave/window-closed?mode=send
//          → 发到「乘务四组大群」（全体组员）
//
// 为什么不让它在 17:00 自动发大群：老韩要「先能看到文案确认」。
// 定表后改口很麻烦，宁可多一次人工确认。
//
// 内容三块：
//   ① 下周申报已截止
//   ② 下周休假名单（日历图，每天格子里是休假人，底栏是顶班需求）
//   ③ 之后想报的：非紧急别改；要报先找班组长，
//      由班组长问车场组还有没有多余的人 —— 周三车场组已定表。
//
// 流程方向在周三 17:00 前后是反的（必须让组员知道）：
//   窗口内：提交 → 审批 → 要顶班
//   窗口后：【先问车场组有没有人】→ 有才批
// ══════════════════════════════════════════════════════════════
async function buildWindowClosedNotice() {
  const win = getApplyWindow();
  // 发的是「刚过去的这个窗口」所申报的那一周，也就是下周
  // getApplyWindow() 返回的字段叫 target_week_start（不是 nextWeekStart）
  const weekStart = win.target_week_start;
  const weekEnd = addDaysStr(weekStart, 6);

  // 这一周所有已批准的休假
  const rows = db.prepare(`
    SELECT l.id, l.staff_id, s.real_name, s.name, l.leave_type,
           l.start_date, l.end_date, l.days, l.status,
           l.relief_done_by, l.relief_done_at
    FROM leave_records l LEFT JOIN staff s ON s.id = l.staff_id
    WHERE l.start_date <= ? AND l.end_date >= ?
      AND l.status IN ('locked','reported','released','verified')
    ORDER BY l.start_date, s.real_name
  `).all(weekEnd, weekStart);

  // 逐日人数
  const perDayRaw = [];
  for (let i = 0; i < 7; i++) {
    const ds = addDaysStr(weekStart, i);
    const shift = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds)?.shift || '';
    // 正休不算顶班需求（老韩 2026-11-26）
    const who = shift === '休息' ? [] : rows.filter(r => r.start_date <= ds && r.end_date >= ds);
    perDayRaw.push({ date: ds, count: who.length, shift, is_rest: shift === '休息' });
  }
  const peak = Math.max(...perDayRaw.map(d => d.count), 0);

  const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
  const lines = [];

  lines.push(`【下周休假申报已截止】`);
  lines.push('');
  lines.push(`下周（${md(weekStart)}-${md(weekEnd)}）休假申报已于周三 17:00 截止。`);

  if (rows.length === 0) {
    lines.push('');
    lines.push('下周无人休假。');
  } else {
    lines.push('');
    lines.push(`下周休假 ${rows.length} 人，顶班已与车场组确认到位（见下方日历）。`);
  }

  lines.push('');
  lines.push('⚠️ 申报截止后的注意事项：');
  lines.push('1. 已申报的同志，非紧急、特殊情况请勿再改计划。');
  lines.push('2. 确实需要新申报的，请先与班组长联系。');
  lines.push('   车场组周三已把人员排到各班组并定表，');
  lines.push('   临时请假需先向车场组确认是否还有可调配人员，');
  lines.push('   有余量才能批准。');

  let text = lines.join('\n');

  // ── 生成周班版图片（版式照管理页「周报批清单」）──
  // 老韩 2026-11-25：不用日历了，改用「休假N人/日名额/每日人数条/名单」这个版式，
  // 跟管理页看到的一致，人多姓名也不会挤。
  let chartUrl = null;
  try {
    // 按人聚合（同一人可能有多条，跨周的裁到本周）
    const byStaff = new Map();
    for (const r of rows) {
      const key = String(r.staff_id);
      if (!byStaff.has(key)) {
        byStaff.set(key, { real_name: r.real_name || r.name || key, items: [], total_days: 0 });
      }
      const o = byStaff.get(key);
      const s = r.start_date > weekStart ? r.start_date : weekStart;
      const e = r.end_date < weekEnd ? r.end_date : weekEnd;
      o.items.push({ start: s, end: e, leave_type: r.leave_type });
      o.total_days = Math.round((o.total_days + (r.days || 0)) * 10) / 10;
    }
    const people = [...byStaff.values()].sort((a, b) => a.real_name.localeCompare(b.real_name, 'zh'));

    const dayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const perDay = perDayRaw.map((d, i) => ({ date: d.date, label: dayLabels[i], count: d.count }));

    const rangeText = `${md(weekStart)} - ${md(weekEnd)}`;
    const { renderWeekBatchChart, checkChartHasText } = require('../leaveChart');
    const png = await renderWeekBatchChart({
      per_day: perDay,
      people,
      quota: peak,
      quota_label: `最多 ${peak} 人顶班`,   // 大群用「顶班」，不用「日名额」
      quota_warn: false,                    // 大群通知不判「超名额」
      total_people: rows.length,
      title: '下周休假安排',
      range_text: rangeText,
    });
    const chk = await checkChartHasText(png);
    if (!chk.ok) {
      console.error('[leave] 窗口关闭通知配图自检失败:', chk.reason);
    } else {
      const fname = `leave-closed-${weekStart}.png`;
      require('fs').mkdirSync(CHART_DIR, { recursive: true });
      require('fs').writeFileSync(path.join(CHART_DIR, fname), png);
      chartUrl = `${PUBLIC_BASE}/leave-charts/${fname}?v=${Date.now()}`;
    }
  } catch (e) {
    console.error('[leave] 窗口关闭通知配图失败:', e.message);
  }

  if (chartUrl) text += `\n\n![](${chartUrl})`;
  text += `\n\n[乘务四组系统](${PUBLIC_BASE})`;

  return { weekStart, weekEnd, rows, peak, chartUrl, text };
}

module.exports = router;
