// server/leave/route-shift.js
// 班表查询：两周班表（主页日历）、日期范围班次+休假
//
// 2026-11-30 从 routes/leave.js 拆出。纯只读，不写数据。

const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { serverError } = require('../errors');
const { calcDeductFromShifts } = require('../leaveDays');
const {
  YEAR, cstToday, isoWeekKey, addDaysStr, mondayOf, reqStaffId, buildQuota,
  DAILY_QUOTA, computeLeavePending,
} = require('./common');


// ── 两周班表 + 休假人员（主页日历用）──────────────────────────
router.get('/api/shift/two-weeks', (req, res) => {
  try {
    // ⚠️ 不能用 new Date().getDay()：容器是 UTC，北京时间 00:00-08:00 期间 UTC 还是前一天，
    //    「本周一」会算成上一周，整个日历错位一周（2026-11-25 修）
    const todayStr = cstToday();
    const monStr = mondayOf(todayStr);
    const mon = new Date(monStr + 'T00:00:00');
    const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

    const weeks = [];
    for (let w = 0; w < 2; w++) {
      const weekMon = new Date(mon); weekMon.setDate(mon.getDate() + w * 7);
      const weekSun = new Date(weekMon); weekSun.setDate(weekMon.getDate() + 6);
      const days = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(weekMon); d.setDate(weekMon.getDate() + i);
        const ds = fmt(d);
        const s = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds);
        days.push({ date: ds, shift: s ? s.shift : '' });
      }
      // 与本周有交集的所有休假记录（完整字段，前端画休假条）
      const rawLeaves = db.prepare(`
        SELECT l.id, s.real_name, l.leave_type, l.start_date, l.end_date, l.days, l.status
        FROM leave_records l JOIN staff s ON s.id = l.staff_id
        WHERE l.start_date <= ? AND l.end_date >= ?
          AND l.status NOT IN ('cancelled','rejected','draft')
        ORDER BY s.real_name, l.start_date
      `).all(fmt(weekSun), fmt(weekMon));

      // 实线/虚线统一由 computeLeavePending() 判定，与申报页 /api/shift/range 同一函数
      // （老韩 2026-11-25：「首页和申报假期的日历处理成一个」）
      const pendingById = new Map(
        computeLeavePending(rawLeaves).map(r => [r.id, r.pending])
      );
      rawLeaves.forEach(r => { r.pending = pendingById.get(r.id) ?? false; });

      // ── 合并相邻记录：同一人 + 同假别 + 状态相同 + 日期首尾相接/重叠 → 并成一条 ──
      const addDays = (ds, n) => {
        const [y,m,d] = ds.split('-').map(Number);
        const t = new Date(y, m-1, d + n);
        return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
      };
      const wStart = fmt(weekMon), wEnd = fmt(weekSun);
      const leaves = [];
      rawLeaves.forEach(r => {
        const prev = leaves[leaves.length - 1];
        if (prev && prev.real_name === r.real_name && prev.leave_type === r.leave_type
            && prev.pending === r.pending
            && r.start_date <= addDays(prev.end_date, 1)) {
          // 紧挨着（或重叠）→ 延长前一条
          if (r.end_date > prev.end_date) prev.end_date = r.end_date;
          prev.days = (prev.days || 0) + (r.days || 0);
        } else {
          leaves.push({ ...r });
        }
      });
      // ── 裁到本周窗口内：只显示本周和下周，跨周部分切掉 ──
      // ── 尾部延伸：休假结束日之后紧跟的正休，也算休假（正休也是休假）──
      const shiftOf = (ds) => {
        const row = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(ds);
        return row ? row.shift : '';
      };
      leaves.forEach(lv => {
        lv.full_start = lv.start_date;
        lv.full_end   = lv.end_date;
        // 向后吃掉连续的正休（最多吃 3 天，防跑飞）
        let ext = lv.end_date, n = 0;
        while (n < 3) {
          const nx = addDays(ext, 1);
          if (shiftOf(nx) === '休息') { ext = nx; n++; } else break;
        }
        if (ext !== lv.end_date) {
          lv.end_date = ext;
          lv.restExtended = true;
        }
        const rawEnd = lv.end_date;   // 含正休延伸后的真实结束日
        if (lv.start_date < wStart) { lv.start_date = wStart; lv.clippedStart = true; }
        if (lv.end_date   > wEnd)   { lv.end_date   = wEnd;   lv.clippedEnd   = true; }
        lv.visibleEnd = lv.end_date;  // 窗口内可见的结束日
        lv.trueEnd = rawEnd;          // 真实结束日（可能超出窗口）
      });

      weeks.push({ week_start: wStart, week_end: wEnd, days, leaves });
    }
    res.json({ weeks });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 班次 + 全组休假查询（申报页用）
router.get('/api/shift/range', (req, res) => {
  try {
    const sid = reqStaffId(req);
    if (!sid) return res.status(401).json({ error: '请先登录' });
    const from = req.query.from, to = req.query.to;
    if (!from || !to) return res.status(400).json({ error: '缺 from/to' });
    const span = (new Date(to) - new Date(from)) / 86400000;
    if (span < 0 || span > 120) return res.status(400).json({ error: '范围最多 120 天' });

    const rows = db.prepare(`
      SELECT date, shift FROM shift_calendar
      WHERE date >= ? AND date <= ? ORDER BY date
    `).all(from, to);

  // 全组休假（老韩 2026-11-25 定）：申报页要看到别人休了几天，信息透明，
  // 才能自己判断是不是超名额。
  // 实线/虚线统一由 computeLeavePending() 判定（与首页同一函数，单一来源）
  const rawLeaves = db.prepare(`
    SELECT l.id, l.staff_id, s.real_name, l.leave_type, l.start_date, l.end_date,
           l.days, l.status
    FROM leave_records l LEFT JOIN staff s ON s.id = l.staff_id
    WHERE l.start_date <= ? AND l.end_date >= ?
      AND l.status NOT IN ('cancelled','rejected','draft')
    ORDER BY l.start_date, s.real_name
  `).all(to, from);

  const leaves = computeLeavePending(rawLeaves);

  res.json({ days: rows, leaves });
  } catch (e) { serverError(res, e, 'leave'); }
});

module.exports = router;
