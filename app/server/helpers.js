const { db } = require('./db');

// ─── 轮班自动推算 ────────────────────────────────────────────────────────────
// 基准：2026-03-22 = 白班（四班倒：白→夜→早→休，4天一循环）
// 轮班榜周期 = 白班当天开始，连续3天（白+夜+早），休息日不计
const SHIFT_BASE = new Date('2026-03-22T00:00:00+08:00');
const SHIFT_NAMES = ['白班','夜班','早班','休息'];

function getShiftInfo(date) {
  const d = new Date(date);
  // 转北京时间取日期
  const bjOffset = 8 * 60;
  const local = new Date(d.getTime() + (bjOffset - (-d.getTimezoneOffset())) * 60000);
  const dayDiff = Math.floor((local - new Date('2026-03-22T00:00:00')) / 86400000);
  const phase = ((dayDiff % 4) + 4) % 4; // 0=白 1=夜 2=早 3=休
  // 本轮白班开始日
  const cycleStart = new Date(local);
  cycleStart.setDate(cycleStart.getDate() - phase);
  // 使用本地时间格式化日期，避免 UTC 偏移导致 cycle_id 差一天（北京时间00:00-08:00时段）
  const fmtLocal = dt => `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
  const endDate = new Date(cycleStart); endDate.setDate(endDate.getDate()+2);
  const startStr = fmtLocal(cycleStart);
  const endStr = fmtLocal(endDate);
  const m1 = cycleStart.getMonth()+1, d1 = cycleStart.getDate();
  const m2 = endDate.getMonth()+1, d2 = endDate.getDate();
  const label = `${m1}月${d1}日—${m2}月${d2}日`;
  const cycleId = `cycle_${startStr}`;
  return { cycleId, startStr, endStr, label, phase };
}

function ensureCurrentCycle() {
  const info = getShiftInfo(new Date());
  // 检查是否已有此cycle
  const existing = db.prepare("SELECT * FROM cycles WHERE id=?").get(info.cycleId);
  if (!existing) {
    // 关闭旧的current
    db.prepare("UPDATE cycles SET is_current=0 WHERE is_current=1").run();
    db.prepare("INSERT OR IGNORE INTO cycles (id,label,start_date,is_current) VALUES (?,?,?,1)")
      .run(info.cycleId, info.label, info.startStr);
  } else if (!existing.is_current) {
    db.prepare("UPDATE cycles SET is_current=0 WHERE is_current=1").run();
    db.prepare("UPDATE cycles SET is_current=1 WHERE id=?").run(info.cycleId);
  }
  return db.prepare("SELECT * FROM cycles WHERE id=?").get(info.cycleId);
}

// ─── Helpers ───────────────────────────────────────────────────────────────
function getSetting(key) {
  return db.prepare("SELECT value FROM settings WHERE key=?").get(key)?.value;
}
// 班组长轮训名单：从 staff 读 is_leader=1，按 rotation_order 排序。
// 2026-12-09：不再用硬编码的 LEADER_ROTATION 数组兜底（那三个人名写死在代码里）。
// rotation_order 为空的，退回 roster_seq（名册顺序，同样是人工维护且稳定），
// 再空就按 id —— 三级排序保证结果可复现，不依赖字母序或插入顺序。
// onlyActive=true 时过滤 on_leave=1（休假中不参与轮训分派）。
function getLeaderRotation(onlyActive = false) {
  const rows = db.prepare(`
    SELECT id, real_name, name, rotation_order, COALESCE(roster_seq,999) AS roster_seq,
           COALESCE(on_leave,0) AS on_leave
    FROM staff WHERE is_leader=1
  `).all();
  const key = (r) => (r.rotation_order == null ? 1e9 : r.rotation_order);
  const sorted = [...rows].sort((a, b) => {
    const ka = key(a), kb = key(b);
    if (ka !== kb) return ka - kb;
    if (a.roster_seq !== b.roster_seq) return a.roster_seq - b.roster_seq;
    return String(a.id).localeCompare(String(b.id));
  });
  return onlyActive ? sorted.filter(l => !l.on_leave) : sorted;
}
function getCurrentCycle() {
  return ensureCurrentCycle();
}
function calcPoints(avgScore, qCount) {
  // 总分100分，3题各33.33分，总分=平均分四舍五入
  const base = Math.round(avgScore);
  return { base, bonus: 0, total: base };
}

// 根据题目内容判定题型
// 返回 'choice_single'|'choice_multi'|'true_false'|'fill_blank'|'short_answer'
function detectQuestionType(q) {
  let options = null;
  if (q.options) {
    try { options = typeof q.options === 'string' ? JSON.parse(q.options) : q.options; } catch {}
  }
  const ref = String(q.reference || '').trim();
  const text = String(q.text || '');

  if (options && Object.keys(options).length >= 2) {
    const optVals = Object.values(options).map(v => String(v).trim());
    const optCount = Object.keys(options).length;
    // 判断题：2 个选项 + 选项内容是 对/错 / 正确/错误 / 是/否 / T/F / Yes/No
    const tfWords = ['对','错','正确','错误','是','否','true','false','t','f','yes','no'];
    const allTF = optCount === 2 && optVals.every(v => tfWords.includes(v.toLowerCase()));
    if (allTF) return 'true_false';
    // 答案多个字母 → 多选；单个字母 → 单选
    const letters = ref.toUpperCase().replace(/[^A-F]/g,'');
    if (letters.length >= 2) return 'choice_multi';
    return 'choice_single';
  }
  // 无选项：填空 vs 简答
  // 填空特征：题目里有 ____ 或 （）/(  )/【】 占位 且 参考答案较短（≤30字）
  const hasBlank = /_{2,}|（\s*）|\(\s*\)|【\s*】/.test(text);
  if (hasBlank && ref.length > 0 && ref.length <= 30 && !ref.includes('；') && !ref.includes(';')) {
    return 'fill_blank';
  }
  return 'short_answer';
}
const TYPE_LABEL = {
  choice_single: '单选',
  choice_multi:  '多选',
  true_false:    '判断',
  fill_blank:    '填空',
  short_answer:  '简答',
};

// 回填 NULL 题型（启动时跑一次；新增/修改题目后随时调用）
function backfillQuestionTypes() {
  try {
    const rows = db.prepare("SELECT id, text, reference, options FROM questions WHERE type IS NULL OR type=''").all();
    if (rows.length === 0) return 0;
    const upd = db.prepare('UPDATE questions SET type=? WHERE id=?');
    let n = 0;
    db.transaction(() => {
      for (const r of rows) { upd.run(detectQuestionType(r), r.id); n++; }
    })();
    return n;
  } catch(e) { console.error('[type-backfill] 失败:', e.message); return 0; }
}
const _bf = backfillQuestionTypes();
if (_bf > 0) console.log(`[type-backfill] 启动回填 ${_bf} 道题`);


// 辅助：查某人「在某一天」是否车峰。
// 为什么需要：staff.is_cp 只有当前值，没有历史。若直接拿它过滤历史培训名单，
// 回溯查 10 月日程时用的是「今天的」车峰状态 —— 11-30 老韩发现 10 月名单里
// 冒出郭文亮、陈实（11-25 才回班组），又漏了刘毅、程彬（11-25 才转车峰）。
// 有 staff_cp_history 记录时按日期查当时状态；无记录（大多数人）回落 is_cp 现值。
function getCpStatusOn(staffId, dateStr) {
  const h = db.prepare(`
    SELECT is_cp FROM staff_cp_history
    WHERE staff_id=? AND from_date<=? AND (to_date IS NULL OR to_date>=?)
    ORDER BY from_date DESC LIMIT 1
  `).get(String(staffId), dateStr, dateStr);
  if (h) return h.is_cp ? 1 : 0;
  const s = db.prepare('SELECT is_cp FROM staff WHERE id=?').get(String(staffId));
  return s && s.is_cp ? 1 : 0;
}

// 辅助：查某日期的早班培训计划详情（含换人覆盖）
function getTrainingPlanForDate(dateStr) {
  const plan = db.prepare("SELECT * FROM monthly_training_plans WHERE shift_date=? AND plan_type NOT IN ('轮空')").get(dateStr);
  if (!plan) return null;

  if (plan.group_id) {
    const group = db.prepare('SELECT * FROM training_groups WHERE id=?').get(plan.group_id);
    if (group) {
      // 应用 plan.instructor_id_override：有效教员 = override 优先，否则小组默认
      const groupDefaultInstructorId = group.instructor_id;
      const effectiveInstructorId = plan.instructor_id_override || groupDefaultInstructorId;
      if (effectiveInstructorId) {
        const ins = db.prepare('SELECT real_name, name FROM staff WHERE id=?').get(effectiveInstructorId);
        group.instructor_id = effectiveInstructorId; // 让下游一并用 override
        group.instructor_name = ins?.real_name || ins?.name || null;
      }

      // 基础组员（同时排除"原默认教员"和"override 后的有效教员"，
      // 避免互换后的另一位教员或被换走的教员仍出现在成员名单中）
      // 并排除「车峰」人员：他们不属于本班组序列，答题统计/月末检查/小组显示
      // 全部按班组口径，培训提醒名单必须一致，否则会出现"通知里有他、界面里没他"。
      //
      // ⚠️ 车峰过滤必须按「培训当天」的状态（getCpStatusOn），不能用 s.is_cp 现值：
      //    is_cp 只有当前值，回溯历史月份会拿今天的车峰名单去算过去的人，
      //    导致 11-25 才回班组的郭文亮/陈实出现在 10 月名单里（2026-11-30 老韩报的 bug）。
      //    SQL 里不再写 is_cp 条件，改为查出来后在 JS 里按 plan.shift_date 过滤。
      const excludeIds = [groupDefaultInstructorId, effectiveInstructorId]
        .filter(Boolean).map(String);
      const placeholders = excludeIds.length ? excludeIds.map(()=>'?').join(',') : null;
      const rawMembers = placeholders
        ? db.prepare(`
            SELECT s.id, s.real_name, s.name
            FROM training_group_members tgm JOIN staff s ON tgm.staff_id = s.id
            WHERE tgm.group_id = ? AND tgm.staff_id NOT IN (${placeholders})
          `).all(group.id, ...excludeIds)
        : db.prepare(`
            SELECT s.id, s.real_name, s.name
            FROM training_group_members tgm JOIN staff s ON tgm.staff_id = s.id
            WHERE tgm.group_id = ?
          `).all(group.id);
      const baseMembers = rawMembers.filter(m => getCpStatusOn(m.id, plan.shift_date) === 0);

      // 应用换人覆盖
      const overrides = db.prepare(
        'SELECT staff_id, action FROM training_plan_member_overrides WHERE plan_id=?'
      ).all(plan.id);
      const removedIds = new Set(overrides.filter(o=>o.action==='remove').map(o=>String(o.staff_id)));
      const addedIds   = overrides.filter(o=>o.action==='add').map(o=>String(o.staff_id));

      let members = baseMembers.filter(m => !removedIds.has(String(m.id)));
      const addedStaff = [];
      if (addedIds.length > 0) {
        const added = db.prepare(
          `SELECT id, real_name, name FROM staff WHERE id IN (${addedIds.map(()=>'?').join(',')})`
        ).all(...addedIds);
        members = [...members, ...added];
        addedStaff.push(...added);
      }
      group.members = members;

      // 构建人员调整备注：add→调整至本计划日期，remove→查找其被add进的计划日期
      const adjustNotes = [];
      for (const s of addedStaff) {
        adjustNotes.push({ name: s.real_name || s.name, date: dateStr });
      }
      for (const rid of removedIds) {
        const rs = db.prepare('SELECT real_name, name FROM staff WHERE id=?').get(rid);
        if (!rs) continue;
        // 用 created_at 精确匹配：remove 和 add 在同一事务里用同一时间戳写入
        const removeSrc = db.prepare(
          'SELECT created_at FROM training_plan_member_overrides WHERE plan_id=? AND staff_id=? AND action=\'remove\''
        ).get(plan.id, rid);
        const dest = removeSrc ? db.prepare(`
          SELECT mtp.shift_date FROM training_plan_member_overrides o
          JOIN monthly_training_plans mtp ON mtp.id = o.plan_id
          WHERE o.staff_id=? AND o.action='add' AND mtp.id != ? AND o.created_at=?
          LIMIT 1
        `).get(rid, plan.id, removeSrc.created_at) : null;
        adjustNotes.push({ name: rs.real_name || rs.name, date: dest?.shift_date || null });
      }
      plan.adjustNotes = adjustNotes;
    }
    plan.group = group || null;
  }

  // 专项培训：不挂小组，参训人员 = 计划级勾选（training_plan_member_overrides 的 action='add'）
  // 场景：法定工作日/调休日的临时专项培训，只抽几个人、不成组 → 让"调组员"面板直接
  // 从全体班组人员里勾选即可，不必先挂小组。给一个虚拟 group 让下游（名单/提醒/统计/月结）
  // 全部照常工作；未勾人时也给空 group，编辑面板才打得开。
  if (!plan.group_id && plan.plan_type !== '中旬会') {
    const ovr = db.prepare('SELECT staff_id, action FROM training_plan_member_overrides WHERE plan_id=?').all(plan.id);
    const pickedIds = ovr.filter(o => o.action === 'add').map(o => String(o.staff_id));
    const picked = pickedIds.length
      ? db.prepare(`SELECT id, real_name, name FROM staff WHERE id IN (${pickedIds.map(()=>'?').join(',')}) AND COALESCE(is_cp,0)=0`).all(...pickedIds)
      : [];
    const ins = plan.instructor_id_override
      ? db.prepare('SELECT real_name, name FROM staff WHERE id=?').get(plan.instructor_id_override) : null;
    plan.group = {
      id: null, name: '专项培训', is_special: 1,
      instructor_id: plan.instructor_id_override || null,
      instructor_name: ins?.real_name || ins?.name || null,
      members: picked,
    };
    plan.isSpecial = true;
    plan.adjustNotes = picked.map(s => ({ name: s.real_name || s.name, date: dateStr }));
  }

  // 固定成员
  plan.fixedStaff = db.prepare(`
    SELECT f.staff_id, s.real_name, s.name
    FROM training_fixed_members f JOIN staff s ON f.staff_id = s.id
  `).all();

  // 中旬会：全员参与（所有非CP非测试人员）+ 请假名单
  if (plan.plan_type === '中旬会') {
    const allStaff = db.prepare(`
      SELECT id, real_name, name, is_leader, is_instructor
      FROM staff
      WHERE COALESCE(is_cp,0)=0 AND (COALESCE(is_tester,0)=0 OR COALESCE(is_leader,0)=1)
      ORDER BY id
    `).all();
    // 中旬会班组长候选：按 rotation_order 排（含休假，供选/展示）
    plan.zhxhLeaders = getLeaderRotation(false);
    plan.zhxhMembers  = allStaff.filter(s => !s.is_leader);
    plan.zhxhTotal    = allStaff.length;
    // 请假名单（notes JSON）
    let leavers = [];
    try { leavers = JSON.parse(plan.notes || '[]').filter(e => e.type === '请假'); } catch(e) {}
    plan.zhxhLeavers = leavers; // [{staffId, staffName}]
  }

  return plan;
}

// ─── 培训效果确认口径（2026-11-30 老韩定）────────────────────────────
// 两套状态必须分清，别再混：
//   · 现场签到确认 = training_attendance.checked_in / instructor_confirmed（到没到现场）
//   · 培训效果确认 = training_evaluations（这场的项点学没学会）→ 只认这张表算完成度
//
// 完成度只认「记录」，不靠统计端折算（老韩 2026-11-30 收紧口径）：
//   某人在某场算完成 ⇔ 该场 training_evaluations 里有他本人的一条效果确认记录。
//   没有记录就是没完成——哪怕他是本场教员。
//
// 谁能做出这条记录：必须是**当日培训名单内的人**（普通乘务员或教员都行）。
//   所以「教员默认完成」的前提是：他给当场名单内至少 1 个人点了确认（= 他到岗并主持了），
//   由系统据此给他落一条 source='auto_instructor' 记录；记录一旦落下，就算完成。
//   统计端不再额外折算——否则会出现「名单里没人点评他、他却显示已完成」的口径矛盾。

// 本场有效教员 id（override 优先，否则小组默认教员）
function getPlanInstructorId(plan, fullPlan) {
  const id = fullPlan?.group?.instructor_id || plan?.instructor_id_override;
  return id ? String(id) : null;
}

// 按记录口径统计某场次：返回 Map<staffId, 说明>，只含「有本人记录」的人
function getPlanEvaluatedStaff(plan, fullPlan, evalRows) {
  const out = new Map();
  for (const e of (evalRows || [])) {
    out.set(String(e.staff_id), e.source === 'auto_instructor' ? '教员本人（系统认定）' : '效果确认');
  }
  return out;
}

// 遗留：保留函数签名供旧调用方使用，语义改为「只认记录」
function getPlanInstructorCompleted(plan, fullPlan, evalRows) {
  const iid = getPlanInstructorId(plan, fullPlan);
  if (!iid) return new Map();
  const self = (evalRows || []).find(e => String(e.staff_id) === iid);
  return self ? new Map([[iid, '教员本人（系统认定）']]) : new Map();
}

// 某场次的应到人员（培训名单）：已应用换人/延后 override、排除车峰。
// ⚠️ 不把教员并入：「当日培训人员名单」指来上课的组员；教员靠自己那条记录体现完成。
// 以前把教员并进来，会让每场应到 +1、永远差 1 人未确认。单场统计按「有记录的人」算，不需要他来凑数。
function getPlanParticipants(plan, fullPlan) {
  const fixedIds = new Set((fullPlan?.fixedStaff || []).map(f => String(f.staff_id)));
  let list;
  if (plan.plan_type === '中旬会') {
    const all = db.prepare('SELECT tgm.staff_id FROM training_group_members tgm WHERE tgm.is_fixed=0').all();
    list = [...all.map(m => String(m.staff_id)).filter(id => !fixedIds.has(id)), ...fixedIds];
  } else {
    const members = (fullPlan?.group?.members || []).filter(m => !fixedIds.has(String(m.id)));
    list = [...members.map(m => String(m.id)), ...fixedIds];
  }
  return [...new Set(list)];
}

// 当月应培训人头（分母口径，老韩 2026-11-30 定）：
//   班组在册（排除车峰 is_cp=1）− 班组长（is_leader=1，只授课不参训）= 27 人
// 注意这跟「某一场次应到人员」(getPlanParticipants) 不是一回事：后者是单场名单。
// 以前分母只取 training_group_members + training_fixed_members，导致没登记进组的
// 教员（张勋/谢安达/韩思成/余建东）被漏算，人数显示 23 而不是 27。
// ⚠ is_exempt 是「日常抽问免答」，跟月度培训无关，绝不能拿来排除培训人员
//   （董治民 is_exempt=1 但每月都参加培训，误用会把 27 算成 26 —— 2026-11-30 修）。
function getMonthRequiredStaff(yearMonth) {
  return db.prepare(`
    SELECT s.id, COALESCE(s.real_name, s.name) AS name
    FROM staff s
    WHERE COALESCE(s.is_cp,0)=0
      AND COALESCE(s.is_leader,0)=0
      AND (s.is_tester IS NULL OR s.is_tester=0)
    ORDER BY s.id
  `).all().map(r => ({ staff_id: String(r.id), name: r.name }));
}

// 工作日判断：调休感知（法定节假日一律非工作日；调休上班的周末算工作日）
function isWorkday(dateStr) {
  const row = db.prepare('SELECT kind FROM workday_calendar WHERE date=?').get(dateStr);
  if (row) return row.kind === 'workday';
  const wd = new Date(dateStr + 'T00:00:00').getDay();
  return wd !== 0 && wd !== 6;
}

// 取某年的节假日/调休清单（供后台查看维护）
function getWorkdayCalendar(year) {
  const rows = db.prepare("SELECT date, kind, name, source FROM workday_calendar WHERE date LIKE ? ORDER BY date").all(year + '-%');
  return rows.map(r => ({ ...r, weekday: new Date(r.date + 'T00:00:00').getDay() }));
}

module.exports = { getShiftInfo, ensureCurrentCycle, getSetting, getCurrentCycle, calcPoints, detectQuestionType, TYPE_LABEL, backfillQuestionTypes, getTrainingPlanForDate, getCpStatusOn, getLeaderRotation, isWorkday, getWorkdayCalendar, getPlanInstructorId, getPlanEvaluatedStaff, getPlanInstructorCompleted, getPlanParticipants, getMonthRequiredStaff };
