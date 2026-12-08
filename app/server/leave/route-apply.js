// server/leave/route-apply.js
// 申报流程：预览扣假天数、提交申请、我的申请、撤销、审批、补录、改删记录
//
// 2026-11-30 从 routes/leave.js 拆出。
// 这是休假模块的核心：所有会改 leave_records 的操作都在这里，
// 因此也是加事务的重点（申报的查重+余额+插入、编辑的冲突检测+更新）。

const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { serverError } = require('../errors');
const { adminAuth, logAdmin } = require('../middleware');  // APPROVE_AUDIT_OK
const { sendGroupPush, sendToChannel } = require('../push');
const {
  YEAR, cstToday, cstNow, addDaysStr, mondayOf, isoWeekKey, reqStaffId, buildQuota, writeAdminLog,
  APPLY_DEADLINE_HOUR, getApplyWindow, notifyLeaveOps, AT_TEXT, AT_OPTS, calcLeaveDays, normalizeLeaveEnd,
} = require('./common');


// 给某条记录加/改备注（补录说明、休超原因等）
// PATCH /api/leave/:id/note  { note }
router.patch('/api/leave/:id/note', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const note = String(req.body?.note ?? '').slice(0, 500);
    let changes = 0;
    // 2026-11-30 加事务：更新备注 + 写日志同生共死
    db.transaction(() => {
      const r = db.prepare(`UPDATE leave_records SET relief_note=?, updated_at=datetime('now','+8 hours')
        WHERE id=?`).run(note, id);
      changes = r.changes;
      if (!changes) return;
      db.prepare(`INSERT INTO admin_logs (action, detail, operator) VALUES
        ('休假备注', ?, ?)`).run(`记录id${id} 备注：${note||'(清空)'}`, req.adminName || '管理员');
    })();
    if (!changes) return res.status(404).json({ error: '记录不存在' });
    res.json({ ok: true, id, note });
  } catch (e) {
    console.error('[leave] 备注失败:', e);
    serverError(res, e, 'leave');
  }
});


// 补录一条休假记录（车间表漏记、历史遗留等人工补登）
// POST /api/leave/supplement  { staff_id, leave_type, start_date, end_date, days, note }
//
// 为什么单独一个接口不走申报流程：补录的是已发生的历史休假，
// 不走审批五步（没必要让别人再批一遍），直接 verified 生效。
// source='supplement' 便于和车间表导入(workshop)、组员申报(app)区分。
router.post('/api/leave/supplement', adminAuth, (req, res) => {
  try {
    const { staff_id, leave_type, start_date, end_date, days, note } = req.body || {};
    if (!staff_id || !leave_type || !start_date || !days) {
      return res.status(400).json({ error: '缺必填项：人员/假别/开始日期/天数' });
    }
    const d = Number(days);
    if (!(d > 0)) return res.status(400).json({ error: '天数必须大于 0' });

    const s = db.prepare('SELECT id, COALESCE(real_name,name) nm FROM staff WHERE id=?').get(String(staff_id));
    if (!s) return res.status(404).json({ error: '人员不存在' });

    const endD = end_date || start_date;
    if (endD < start_date) return res.status(400).json({ error: '结束日期不能早于开始日期' });

    const Y = Number(String(start_date).slice(0, 4)) || YEAR;

    // 同假别同开始日期的重复补录拦一下（防止连点两次）
    const dup = db.prepare(`SELECT id FROM leave_records
      WHERE staff_id=? AND leave_type=? AND start_date=? AND days=? AND status!='cancelled'`).get(String(staff_id), leave_type, start_date, d);
    if (dup) return res.status(409).json({ error: `已有相同记录（id=${dup.id}），未重复补录` });

    // 时间冲突检测（老韩 2026-11-26）：同一人一天只能有一种休假状态，
    // 年休和婚假不能重叠。以前这里不校验，导致王利平出现
    // 「年休 10-28~10-30」和「婚假 10-28~11-04」并存。
    const conflict = findLeaveConflict(staff_id, start_date, endD);
    if (conflict && !req.body?.force) {
      return res.status(409).json({
        error: descConflict(conflict) + '如确实需要并存（特殊情形），请勾选强制补录。',
        conflict: {
          id: conflict.id, leave_type: conflict.leave_type,
          start: conflict.start_date, end: conflict.end_date,
          days: conflict.days, status: conflict.status,
        },
      });
    }

    // 2026-11-30 加事务：业务记录和审计日志必须同生共死。
    // 原来分开写，若 INSERT 成功但 admin_logs 失败，会出现「假补录无日志」，
    // 后台查账时对不上。反向失败（日志写了但记录没进）更糟，会留下幽灵日志。
    let info = null;
    db.transaction(() => {
      info = db.prepare(`INSERT INTO leave_records
        (staff_id, leave_type, start_date, end_date, days, status, source, created_by, quota_year, relief_note)
        VALUES (?,?,?,?,?, 'verified', 'supplement', ?, ?, ?)`)
        .run(String(staff_id), leave_type, start_date, endD, d, req.adminName || '管理员', Y,
             String(note || '').slice(0, 500) || null);

      db.prepare(`INSERT INTO admin_logs (action, detail, operator) VALUES ('休假补录', ?, ?)`)
        .run(`${s.nm} ${leave_type} ${start_date}~${endD} ${d}天${note ? '（' + note + '）' : ''}`, req.adminName || '管理员');
    })();

    res.json({ ok: true, id: info.lastInsertRowid, year: Y });
  } catch (e) {
    console.error('[leave] 补录失败:', e);
    serverError(res, e, 'leave');
  }
});


// 删除一条休假记录（补错了、录重了的清理入口）
// DELETE /api/leave/:id
router.delete('/api/leave/:id', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const rec = db.prepare(`SELECT r.id, r.leave_type, r.start_date, r.end_date, r.days, r.staff_id,
        COALESCE(s.real_name,s.name) nm
      FROM leave_records r LEFT JOIN staff s ON CAST(s.id AS TEXT)=r.staff_id WHERE r.id=?`).get(id);
    if (!rec) return res.status(404).json({ error: '记录不存在' });

    // 2026-11-30 加事务：删记录 + 写日志同生共死。
    // 分开写的风险：记录删了但日志没写，事后追查「这条记录谁删的」查不到。
    db.transaction(() => {
      db.prepare('DELETE FROM leave_records WHERE id=?').run(id);
      db.prepare(`INSERT INTO admin_logs (action, detail, operator) VALUES ('休假删除', ?, ?)`)
        .run(`${rec.nm} ${rec.leave_type} ${rec.start_date}~${rec.end_date} ${rec.days}天（id${id}）`, req.adminName || '管理员');
    })();
    res.json({ ok: true, id });
  } catch (e) {
    console.error('[leave] 删除失败:', e);
    serverError(res, e, 'leave');
  }
});


// 编辑一条已有记录（改假别/日期/天数/备注）
// PATCH /api/leave/:id
//   与 /note 分开：/note 只动备注，这个动业务字段，必须重做冲突检测。
router.patch('/api/leave/:id', adminAuth, (req, res) => {
  try {
    const id = Number(req.params.id);
    const rec = db.prepare('SELECT * FROM leave_records WHERE id=?').get(id);
    if (!rec) return res.status(404).json({ error: '记录不存在' });

    const leave_type = req.body?.leave_type ?? rec.leave_type;
    const start_date = req.body?.start_date ?? rec.start_date;
    const end_date = req.body?.end_date ?? rec.end_date;
    const days = req.body?.days != null ? Number(req.body.days) : rec.days;

    if (!(days > 0)) return res.status(400).json({ error: '天数必须大于 0' });
    if (end_date < start_date) return res.status(400).json({ error: '结束日期不能早于开始日期' });

    // 改日期/假别就要重新检冲突（排除自己）
    // 2026-11-30 事务化：冲突检测和 UPDATE 原来分开两次数据库往返，
    // 和 apply 一样有 TOCTOU 竞态 —— 两个管理员同时改两条记录，
    // 各自都查到「无冲突」，改完就重叠了。管理员操作虽然低频，
    // 但后台确实可能两个人同时在调（老韩 + 教员）。
    //
    // 逻辑：事务内先查冲突，有冲突且没勾 force 就整体放弃；
    // 没冲突 或 勾了 force 就写。日志区分「修改」和「修改（强制）」，
    // 后者会注明和哪条并存，便于事后追查。
    const force = !!req.body?.force;
    let conflict = null;
    let wrote = false;

    db.transaction(() => {
      conflict = findLeaveConflict(rec.staff_id, start_date, end_date, id);
      if (conflict && !force) return;   // 有冲突且没强制 → 不写

      db.prepare(`UPDATE leave_records SET leave_type=?, start_date=?, end_date=?, days=?,
          updated_at=datetime('now','+8 hours') WHERE id=?`)
        .run(leave_type, start_date, end_date, days, id);

      const act = conflict ? '休假修改（强制）' : '休假修改';
      const tail = conflict ? `（与 id${conflict.id} 并存）` : '';
      db.prepare(`INSERT INTO admin_logs (action, detail, operator) VALUES (?, ?, ?)`)
        .run(act,
           `记录id${id}：${rec.leave_type} ${rec.start_date}~${rec.end_date} ${rec.days}天`
           + ` → ${leave_type} ${start_date}~${end_date} ${days}天${tail}`,
           req.adminName || '管理员');
      wrote = true;
    })();

    if (!wrote && conflict) {
      return res.status(409).json({
        error: descConflict(conflict) + '如确实需要并存（特殊情形），请勾选强制保存。',
        conflict: {
          id: conflict.id, leave_type: conflict.leave_type,
          start: conflict.start_date, end: conflict.end_date,
          days: conflict.days, status: conflict.status,
        },
      });
    }

    res.json({ ok: true, id });
  } catch (e) {
    console.error('[leave] 修改失败:', e);
    serverError(res, e, 'leave');
  }
});


// 预览：选完日期先看扣几天（不落库）
router.get('/api/leave/preview', (req, res) => {
  try {
    const sid = reqStaffId(req);
    if (!sid) return res.status(401).json({ error: '请先登录' });
    const { start, end, type } = req.query;
    if (!start || !end) return res.status(400).json({ error: '缺起止日期' });
    if (start > end) return res.status(400).json({ error: '结束日期不能早于开始' });

    // 「正休不算假期」（老韩 2026-12-05 定）：结束日若落在正休上，退回最后一个上班日
    const norm = normalizeLeaveEnd(start, end);
    const effEnd = norm.end;
    const calc = calcLeaveDays(start, effEnd, type || '年休');

    // 顺带告诉前端：本人当前余额够不够
    const q = db.prepare('SELECT annual_total FROM leave_quota WHERE staff_id=? AND year=?')
      .get(String(sid), new Date().getFullYear());
    const used = db.prepare(`
      SELECT COALESCE(SUM(days),0) AS s FROM leave_records
      WHERE staff_id=? AND leave_type='年休' AND quota_year=?
        AND status NOT IN ('cancelled','rejected','draft')
    `).get(String(sid), new Date().getFullYear());

    const total = q ? q.annual_total : 0;
    const left = Math.round((total - used.s) * 10) / 10;

    res.json({
      days: calc.days,
      detail: calc.detail,
      warning: calc.warning || null,
      end: effEnd,
      endAdjusted: norm.stripped > 0,
      originalEnd: end,
      annual_total: total,
      annual_used: used.s,
      annual_left: left,
      enough: calc.days <= left,
    });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 提交申请
router.post('/api/leave/apply', (req, res) => {
  try {
    const sid = reqStaffId(req);
    if (!sid) return res.status(401).json({ error: '请先登录' });
    const { start, end, type, note } = req.body || {};
    if (!start || !end) return res.status(400).json({ error: '缺起止日期' });
    if (start > end) return res.status(400).json({ error: '结束日期不能早于开始' });

    // 过去的时间不能申报（前端已拦，这里防绕过）
    const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
    if (start < todayStr) {
      return res.status(400).json({ error: `不能申报过去的日期（今天 ${todayStr}）` });
    }

    const lt = type || '年休';
    // 「正休不算假期」（老韩 2026-12-05 定）：结束日落在正休上 → 退回最后一个上班日再入库，
    // 保证库里的 end_date、考勤文本、销假提醒三处口径一致。
    const norm = normalizeLeaveEnd(start, end);
    const endEff = norm.end;
    const calc = calcLeaveDays(start, endEff, lt);
    if (calc.days === 0 && lt === '年休') {
      return res.status(400).json({ error: '这段日期全是正休，不用扣年休；换一段吧' });
    }
    if (!calc.days || calc.days <= 0) return res.status(400).json({ error: '这段日期算不出扣假天数' });

    // 年份取开始日期那年
    const year = Number(start.slice(0, 4));

    // 查重：同一人时间重叠的未取消记录
    // 注意：这条规则会挡住「已经报过、又重新报一遍」的情况 —— 这是对的（防重复扣假），
    // 但报错必须说清楚「你已有一条 XX~XX 的记录」，否则组员看不懂，
    // 会以为系统坏了反复重试（2026-11-25 韩思成实例：库里已有拆分的
    // 12-03~12-06 + 12-07~12-10，他重报整段被拒，看不到任何提示）。
    //
    // ⚠ 2026-11-30 事务化：查重(874) → 查余额(894) → 插入(913) 三步原来各自独立，
    // 中间能插进别人的请求。集中申报时（每周一开窗，二十几人同时报）真实风险：
    //   A 和 B 同时申报，都查到「无重复」，都 INSERT → 同一人两条重叠记录
    //   余额检查同理，两个人同时报最后 1 天 → 扣成 -1 天
    // 所以这三步必须包在同一个事务里，靠 SQLite 的写锁串行化。
    // 注意 better-sqlite3 的 transaction 是同步的，里面不能有 await。
    const me = db.prepare('SELECT real_name, name FROM staff WHERE id=?').get(String(sid));
    const who = me ? (me.real_name || me.name) : null;

    let dupInfo = null;
    let quotaErr = null;
    let info = null;

    db.transaction(() => {
      // ① 查重（事务内重新查，不信事务外的结果）
      const dup = db.prepare(`
        SELECT id, start_date, end_date, status, days FROM leave_records
        WHERE staff_id=? AND status NOT IN ('cancelled','rejected','draft')
          AND start_date <= ? AND end_date >= ? LIMIT 1
      `).get(String(sid), end, start);
      if (dup) { dupInfo = dup; return; }

      // ② 余额校验（仅年休）—— 必须在插入之前、同一事务内
      if (lt === '年休') {
        const q = db.prepare('SELECT annual_total FROM leave_quota WHERE staff_id=? AND year=?').get(String(sid), year);
        const used = db.prepare(`
          SELECT COALESCE(SUM(days),0) AS s FROM leave_records
          WHERE staff_id=? AND leave_type='年休' AND quota_year=?
            AND status NOT IN ('cancelled','rejected','draft')
        `).get(String(sid), year);
        const total = q ? q.annual_total : 0;
        const left = total - used.s;
        if (calc.days > left) {
          quotaErr = { left, days: calc.days };
          return;
        }
      }

      // ③ 插入
      info = db.prepare(`
        INSERT INTO leave_records
          (staff_id, leave_type, start_date, end_date, days, status, quota_year, source, created_by, updated_at)
        VALUES (?,?,?,?,?,'submitted',?,'app',?,datetime('now','localtime'))
      `).run(String(sid), lt, start, end, calc.days, year, who);
    })();

    // 事务外统一处理失败分支（不能在事务里 return res，那样事务不会回滚）
    if (dupInfo) {
      const STATUS_TXT = {
        submitted: '待审批', locked: '已批准', reported: '已报车场组',
        released: '已放行', verified: '已销假', cancel_pending: '撤销待批',
      };
      const st = STATUS_TXT[dupInfo.status] || dupInfo.status;
      const md2 = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
      return res.status(400).json({
        error: `你已有一条休假记录（${md2(dupInfo.start_date)}-${md2(dupInfo.end_date)}，${st}，${dupInfo.days}天），`
             + `与本次申报重叠。如需修改请先撤销那条，或直接找班组长调整。`,
        duplicate: { id: dupInfo.id, start: dupInfo.start_date, end: dupInfo.end_date, status: dupInfo.status },
      });
    }
    if (quotaErr) {
      return res.status(400).json({
        error: `余额不够：这次要扣 ${quotaErr.days} 天，只剩 ${Math.round(quotaErr.left * 10) / 10} 天`,
      });
    }

    // 兜底：正常情况下走到这说明插入成功了（重复/余额不足已在上方 return）。
    // 但万一 leave_records 有触发器或约束让插入静默失败，这里要明确报错，
    // 而不是让 info.lastInsertRowid 抛 TypeError。
    if (!info || !info.changes) {
      return res.status(500).json({ error: '申报未保存成功，请重试；多次失败请联系班组长' });
    }

    // ── 通知「四组办事情」群（老韩 2026-11-25：有人提交申报就在这群提醒）──
    // 不 await，推送失败不能影响提交本身
    notifyLeaveOps('submit', {
      who, leaveType: lt, start, end,
      calendarDays: calc.detail.length, actualDays: calc.days,
    }).catch(e => console.error('[leave] 提交通知失败:', e.message));

    res.json({ ok: true, id: info.lastInsertRowid, days: calc.days, detail: calc.detail });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 我的申请列表（带完整状态进度）
router.get('/api/leave/mine', (req, res) => {
  try {
    const sid = reqStaffId(req);
    if (!sid) return res.status(401).json({ error: '请先登录' });
    // 作废/驳回的记录默认不显示（老韩 2026-11-25：组员端不显示作废记录，管理员能看到）。
    // 原因：班组长手工录入又被作废的记录会和新提交的同日期记录并列，
    // 组员看到「已撤销」容易误以为是自己的申请被撤了。
    // ?include_void=1 时仍返回（前端「查看已撤销」用）。
    const includeVoid = String(req.query.include_void || '') === '1';
    const voidFilter = includeVoid ? '' : ` AND status NOT IN ('cancelled','rejected')`;
    const rows = db.prepare(`
      SELECT id, leave_type, start_date, end_date, days, status, source,
             reject_reason, cancel_reason, oa_checked_by, oa_checked_at, oa_mismatch,
             created_at, updated_at
      FROM leave_records WHERE staff_id=?${voidFilter}
      ORDER BY start_date DESC LIMIT 50
    `).all(String(sid));

    // 状态进度定义：每一步 [{key, label, done, current}]
    const STEPS = [
      ['submitted', '已提交'],
      ['locked', '已批准'],
      ['reported', '已报车场组'],
      ['released', '已放行'],
      ['verified', '已销假'],
    ];
    const ORDER = STEPS.map(s => s[0]);

    // 历史数据（车间月报表导入）状态是 verified，但它们不是走过流程的申请，
    // 不该显示进度条和撤销按钮 —— 用 source 区分
    const isAppFlow = (src) => src === 'app' || src === 'manual';

    const records = rows.map(r => {
      const st = r.status;
      let steps = STEPS.map(([key, label]) => ({ key, label, done: false, current: false }));
      let terminal = null;  // rejected / cancelled / cancel_pending

      if (st === 'rejected') {
        terminal = { type: 'rejected', label: '已驳回', reason: r.reject_reason };
      } else if (st === 'cancelled') {
        terminal = { type: 'cancelled', label: '已撤销', reason: r.cancel_reason };
      } else if (st === 'cancel_pending') {
        terminal = { type: 'cancel_pending', label: '撤销待批', reason: r.cancel_reason };
        // 撤销待批时，进度停在已批准那一步
        const idx = ORDER.indexOf('locked');
        steps.forEach((s, i) => { s.done = i <= idx; });
        steps[idx].current = true;
      } else {
        const idx = ORDER.indexOf(st);
        if (idx >= 0) {
          // 走完全流程（verified/released/reported）= 全部点亮，最后一步为当前
          steps.forEach((s, i) => { s.done = i <= idx; });
          steps[idx].current = true;
        }
      }

      return {
        id: r.id,
        leave_type: r.leave_type,
        start_date: r.start_date,
        end_date: r.end_date,
        days: r.days,
        status: st,
        source: r.source,
        is_app_flow: isAppFlow(r.source),      // false = 历史台账，不显示进度/撤销
        steps,
        terminal,
        // 只有走申请流程、且还能撤的状态才给撤销
        can_cancel: isAppFlow(r.source) &&
          ['submitted', 'locked', 'reported', 'released'].includes(st),
        oa_checked: !!r.oa_checked_at,
        oa_mismatch: r.oa_mismatch,
        created_at: r.created_at,
      };
    });

    res.json({ records });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 组员：申请撤销已批准的休假（需管理员再批一次）
router.post('/api/leave/:id/cancel-request', (req, res) => {
  try {
    const sid = reqStaffId(req);
    if (!sid) return res.status(401).json({ error: '请先登录' });
    const id = Number(req.params.id);
    const reason = String((req.body || {}).reason || '').trim();
    if (!reason) return res.status(400).json({ error: '请填写撤销原因' });

    const rec = db.prepare('SELECT * FROM leave_records WHERE id=?').get(id);
    if (!rec) return res.status(404).json({ error: '记录不存在' });
    if (String(rec.staff_id) !== String(sid)) return res.status(403).json({ error: '只能撤销自己的申请' });

    // 已提交未批的直接撤掉
    if (rec.status === 'submitted') {
      db.prepare(`UPDATE leave_records SET status='cancelled', cancel_reason=?, updated_at=datetime('now','localtime') WHERE id=?`)
        .run(reason, id);
      // 通知「四组办事情」群（留痕，管理员不用处理）
      const me0 = db.prepare('SELECT real_name, name FROM staff WHERE id=?').get(String(sid));
      notifyLeaveOps('cancel_direct', {
        who: me0 ? (me0.real_name || me0.name) : null,
        leaveType: rec.leave_type, start: rec.start_date, end: rec.end_date,
      }).catch(e => console.error('[leave] 撤销通知失败:', e.message));
      return res.json({ ok: true, status: 'cancelled', need_approval: false });
    }
    // 已批的走撤销申请
    if (['locked', 'reported', 'released'].includes(rec.status)) {
      db.prepare(`UPDATE leave_records SET status='cancel_pending', cancel_reason=?, updated_at=datetime('now','localtime') WHERE id=?`)
        .run(reason, id);
      // 通知「四组办事情」群（管理员要处理）
      const me = db.prepare('SELECT real_name, name FROM staff WHERE id=?').get(String(sid));
      notifyLeaveOps('cancel', {
        who: me ? (me.real_name || me.name) : null,
        leaveType: rec.leave_type, start: rec.start_date, end: rec.end_date,
        reason,
      }).catch(e => console.error('[leave] 撤销通知失败:', e.message));
      return res.json({ ok: true, status: 'cancel_pending', need_approval: true });
    }
    res.status(400).json({ error: `当前状态（${rec.status}）不能撤销` });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 管理员：待审列表（含余额提示）
router.get('/api/leave/pending', adminAuth, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT l.id, l.staff_id, s.real_name, s.name, l.leave_type,
             l.start_date, l.end_date, l.days, l.status, l.created_at,
             l.cancel_reason, l.quota_year
      FROM leave_records l LEFT JOIN staff s ON s.id = l.staff_id
      WHERE l.status IN ('submitted','cancel_pending')
      ORDER BY CASE l.status WHEN 'submitted' THEN 0 ELSE 1 END, l.created_at
    `).all();

    // 为每条附上该人当年年休余额（管理员审批参考，不拦截）
    const records = rows.map(r => {
      const year = r.quota_year || Number(String(r.start_date).slice(0, 4));
      let balance = null;
      if (r.leave_type === '年休') {
        const q = db.prepare('SELECT annual_total FROM leave_quota WHERE staff_id=? AND year=?')
          .get(String(r.staff_id), year);
        const usedRow = db.prepare(`
          SELECT COALESCE(SUM(days),0) AS s FROM leave_records
          WHERE staff_id=? AND leave_type='年休' AND quota_year=?
            AND status NOT IN ('cancelled','rejected','draft') AND id != ?
        `).get(String(r.staff_id), year, r.id);
        const total = q ? q.annual_total : 0;
        const used = usedRow.s;
        const left = Math.round((total - used) * 10) / 10;
        balance = {
          total,
          used,
          left,
          need: r.days,
          after: Math.round((left - r.days) * 10) / 10,
          enough: left >= r.days,
        };
      }
      return { ...r, balance };
    });

    res.json({ records });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 管理员：批准 / 驳回 / 撤销批准
router.post('/api/leave/:id/review', adminAuth, (req, res) => {
  try {
    const { action, reason } = req.body || {};
    const id = Number(req.params.id);
    const rec = db.prepare('SELECT * FROM leave_records WHERE id=?').get(id);
    if (!rec) return res.status(404).json({ error: '记录不存在' });

    if (action === 'approve') {
      if (rec.status !== 'submitted') return res.status(400).json({ error: '该记录不是待审状态' });
      // 记下审批人（老韩 2026-12-05 定）：销假提醒要 @ 批假的那位，出纠纷也要能追
      db.prepare(`UPDATE leave_records
        SET status='locked', approved_by=?, approved_at=datetime('now','localtime'),
            updated_at=datetime('now','localtime')
        WHERE id=?`).run(req.adminName || '管理员', id);
      {
        const st = db.prepare('SELECT s.name, l.leave_type, l.start_date, l.end_date, l.days FROM leave_records l JOIN staff s ON s.id=l.staff_id WHERE l.id=?').get(id);
        logAdmin('批准休假', st
          ? `${st.name} ${st.leave_type} ${st.start_date}~${st.end_date} ${st.days}天（id${id}）`
          : `记录id${id}`, req.adminName || '管理员');
      }

      // 批完提醒审批人：核对车场组顶班 + OA 假单（老韩 2026-12-05 定）
      // 为什么反过来提醒审批人：批准动作是管理员点的，但后续「车场组谁顶这个班」「OA 假单
      // 有没有提交」是他自己要去落实的，系统不提醒就会漏。发办事群（crewOps）不发大群。
      notifyApproverCheck(id, rec, req.adminName).catch(e =>
        console.error('[leave] 审批核对提醒失败:', e.message));

      return res.json({ ok: true, status: 'locked' });
    }

    if (action === 'reject') {
      if (rec.status !== 'submitted') return res.status(400).json({ error: '该记录不是待审状态' });
      db.prepare(`UPDATE leave_records SET status='rejected', reject_reason=?, updated_at=datetime('now','localtime') WHERE id=?`)
        .run(String(reason || '未说明'), id);
      {
        const st = db.prepare('SELECT s.name, l.leave_type, l.start_date, l.end_date FROM leave_records l JOIN staff s ON s.id=l.staff_id WHERE l.id=?').get(id);
        logAdmin('驳回休假', st
          ? `${st.name} ${st.leave_type} ${st.start_date}~${st.end_date}（id${id}）原因：${reason || '未说明'}`
          : `记录id${id} 原因：${reason || '未说明'}`, req.adminName || '管理员');
      }
      return res.json({ ok: true, status: 'rejected' });
    }

    // 同意撤销：恢复到休假前（cancelled）
    if (action === 'approve-cancel') {
      if (rec.status !== 'cancel_pending') return res.status(400).json({ error: '该记录没有待批的撤销请求' });
      db.prepare(`UPDATE leave_records SET status='cancelled', updated_at=datetime('now','localtime') WHERE id=?`).run(id);
      return res.json({ ok: true, status: 'cancelled' });
    }

    // 拒绝撤销：恢复到 locked
    if (action === 'reject-cancel') {
      if (rec.status !== 'cancel_pending') return res.status(400).json({ error: '该记录没有待批的撤销请求' });
      db.prepare(`UPDATE leave_records SET status='locked', cancel_reason=NULL, reject_reason=?, updated_at=datetime('now','localtime') WHERE id=?`)
        .run(String(reason || '撤销未被同意'), id);
      return res.json({ ok: true, status: 'locked' });
    }

    res.status(400).json({ error: 'action 只能是 approve / reject / approve-cancel / reject-cancel' });
  } catch (e) { serverError(res, e, 'leave'); }
});


// 申报窗口状态（申报页顶部展示）
router.get('/api/leave/apply-window', (req, res) => {
  try {
    res.json(getApplyWindow());
  } catch (e) { serverError(res, e, 'leave'); }
});


// ══════════════════════════════════════════════════════════════
// 休假记录时间冲突检测（老韩 2026-11-26）
//
// 起因：王利平同时存在「年休 10-28~10-30」和「婚假 10-28~11-04」，
// 同一人同一时段两种假别，逻辑上不成立，是管理员手工录入时没有校验造成的。
// 组员申报那条路（POST /api/leave/apply）本来就有重叠检测，
// 但管理员的补录/编辑没有 —— 这里补上，两边共用一套判断。
//
// 规则：同一人的有效记录（非作废/驳回/草稿），日期区间有任何重叠即冲突。
//   · 不区分假别：年休和婚假不能同时休，一天只能有一种状态
//   · excludeId：编辑时排除自己
//
// 返回 null = 无冲突；否则返回冲突记录对象。
// ══════════════════════════════════════════════════════════════
function findLeaveConflict(staffId, start, end, excludeId = null) {
  const sql = `
    SELECT id, leave_type, start_date, end_date, days, status FROM leave_records
    WHERE staff_id=? AND status NOT IN ('cancelled','rejected','draft')
      AND start_date <= ? AND end_date >= ?
      ${excludeId ? 'AND id != ?' : ''}
    ORDER BY start_date LIMIT 1
  `;
  const args = excludeId
    ? [String(staffId), end, start, excludeId]
    : [String(staffId), end, start];
  return db.prepare(sql).get(...args) || null;
}


// 把冲突记录翻译成人能读的一句话
function descConflict(c) {
  const STATUS_TXT = {
    submitted: '待审批', locked: '已批准', reported: '已报车场组',
    released: '已放行', verified: '已销假', cancel_pending: '撤销待批',
  };
  const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
  const st = STATUS_TXT[c.status] || c.status;
  const range = c.start_date === c.end_date ? md(c.start_date) : `${md(c.start_date)}-${md(c.end_date)}`;
  return `该员工已有「${c.leave_type} ${range}（${st}，${c.days}天）」，与本次日期重叠。`;
}


// 留言墙已于 2026-11-28 拆到 routes/wall.js（跟休假无关，原先是塞在这里的）

// ═══════════════ 休假申请（组员填报）═══════════════
// 老韩 2026-11-23 定：
//   · 组员自己填 → 管理员审
//   · 界面填日历（选起止日期），系统按班次自动算扣几天
// 扣减口径（老韩原话）：白=1、夜=1、夜早连上=1.5、白夜=2、正休=0

// calcLeaveDays 已统一在 common.js 实现（buildAttendanceLine 也要用它）。
// 以前这里单独一份、且 common.js 拿不到 → 周报批接口 ReferenceError。
// 折算算法本体在 server/leaveDays.js（纯函数，有单测 npm test）。


// ── 批准后提醒（老韩 2026-12-05 定稿格式，别再改冗长版）────────────
// 【休假已批准】                ← 标题行不 @ 人（@ 放正文两行，避免重复）
// 盛成：12月7日-12月9日病假，共 2.5 天
//
// @艾凌风  请核对车场组顶班人员是否已落实
// @盛成    请把 OA 假单批准人核对。
async function notifyApproverCheck(recordId, rec, approverName) {
  const { sendToChannel } = require('../push');
  const { db } = require('../db');
  const me = db.prepare('SELECT name, real_name, phone FROM staff WHERE real_name=? OR name=? LIMIT 1')
    .get(approverName, approverName);
  const who = approverName || '审批人';
  const whoPhone = me?.phone || '';

  const staff = db.prepare('SELECT name, real_name, phone FROM staff WHERE id=?').get(String(rec.staff_id));
  const person = staff?.real_name || staff?.name || '组员';
  const personPhone = staff?.phone || '';
  const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;

  const atPhones = [whoPhone, personPhone].filter(p => p && /^1\d{10}$/.test(p));

  const lines = [];
  lines.push('【休假已批准】');
  lines.push(`${person}：${md(rec.start_date)}-${md(rec.end_date)}${rec.leave_type}，共 ${rec.days} 天`);
  lines.push('');
  lines.push(`@${whoPhone}  请核对车场组顶班人员是否已落实`);
  lines.push(`@${personPhone}  请把 OA 假单批准人核对。`);
  if (!whoPhone || !personPhone) lines.push('（有一方钉钉号码未登记，请班组长手动 @）');

  await sendToChannel('crewMain', lines.join('\n'), {
    title: '休假审批核对',
    at: atPhones.length ? { atMobiles: atPhones } : undefined,
  });  // APPROVE_MSG_V2
  console.log('[leave] 已提醒审批人与当事人:', who, '/', person);
}

module.exports = router;
