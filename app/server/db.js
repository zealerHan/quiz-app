const path = require('path');
const fs = require("fs");
const Database = require('better-sqlite3');

// ─── Database ──────────────────────────────────────────────────────────────
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'quiz.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
// 2026-11-29：开启外键约束。SQLite 默认关闭，导致建表时写的
// FOREIGN KEY 声明（questions.bank_id、answers.session_id）从来没生效，
// 删父行会留下孤儿数据（库里那 56 条孤儿 session 就是这么来的）。
// 注意：foreign_keys 是「每个连接」的设置，不是写进库文件就永久生效，
// 必须在这里显式打开。开启前已用 PRAGMA foreign_key_check 验过：
// 两张表违规数均为 0，不会因为历史脏数据在启动时报错。
db.pragma('foreign_keys = ON');

db.exec(`
  -- 人员表（工号+姓名，班组长标记免答）
  CREATE TABLE IF NOT EXISTS staff (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    is_exempt INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- 题库表
  CREATE TABLE IF NOT EXISTS question_banks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    is_default INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 0,
    q_type TEXT DEFAULT '简答',
    default_count INTEGER DEFAULT 3,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- 题目表
  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bank_id INTEGER DEFAULT 1,
    text TEXT NOT NULL,
    reference TEXT NOT NULL,
    keywords TEXT DEFAULT '',
    category TEXT DEFAULT '业务知识',
    difficulty TEXT DEFAULT '中等',
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(bank_id) REFERENCES question_banks(id)
  );

  -- 答题会话
  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id TEXT NOT NULL,
    staff_name TEXT NOT NULL,
    cycle_id TEXT NOT NULL,
    total_score REAL,
    base_points INTEGER DEFAULT 0,
    bonus_points INTEGER DEFAULT 0,
    total_points INTEGER DEFAULT 0,
    q_count INTEGER DEFAULT 0,
    completed INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- 答题记录
  CREATE TABLE IF NOT EXISTS answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER,
    staff_id TEXT NOT NULL,
    staff_name TEXT NOT NULL,
    question_id INTEGER,
    question_text TEXT,
    category TEXT,
    answer_text TEXT,
    score INTEGER DEFAULT 0,
    level TEXT DEFAULT '需加强',
    summary TEXT,
    correct_points TEXT DEFAULT '[]',
    missing_points TEXT DEFAULT '[]',
    suggestion TEXT,
    score_method TEXT DEFAULT 'keyword',
    created_at TEXT DEFAULT (datetime('now','localtime')),
    FOREIGN KEY(session_id) REFERENCES sessions(id)
  );

  -- 班组周期表（一套班 = 白夜早，对应同一cycle_id）
  CREATE TABLE IF NOT EXISTS cycles (
    id TEXT PRIMARY KEY,
    label TEXT,
    start_date TEXT,
    end_date TEXT,
    is_current INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  -- 班次设置
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

// ─── Migrations ────────────────────────────────────────────────────────────
try { db.exec('ALTER TABLE sessions ADD COLUMN is_practice INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE sessions ADD COLUMN practice_bonus INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE sessions ADD COLUMN hidden INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE sessions ADD COLUMN tab_switch_count INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE staff ADD COLUMN real_name TEXT'); } catch(e) {}
try { db.exec('ALTER TABLE staff ADD COLUMN phone_tail TEXT'); } catch(e) {}
try { db.exec('ALTER TABLE staff ADD COLUMN is_tester INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE staff ADD COLUMN is_cp INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE staff ADD COLUMN rotation_order INTEGER'); } catch(e) {}   // 班组长轮训先后(仅 is_leader=1 有意义)
try { db.exec('ALTER TABLE staff ADD COLUMN on_leave INTEGER DEFAULT 0'); } catch(e) {} // 班组长休假中(1=休假跳过轮训)
try { db.exec('ALTER TABLE staff ADD COLUMN avatar TEXT'); } catch(e) {}
try { db.exec('ALTER TABLE sessions ADD COLUMN is_deleted INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE answers ADD COLUMN needs_review INTEGER DEFAULT 0'); } catch(e) {} // AI评分失败时标记待补评(1=keyword兜底分不可信,待AI重评)
try { db.exec('ALTER TABLE questions ADD COLUMN options TEXT'); } catch(e) {} // 选择题选项 JSON: {A:"...",B:"...",C:"...",D:"..."}
try { db.exec('ALTER TABLE questions ADD COLUMN type TEXT'); } catch(e) {} // 题型: choice_single|choice_multi|true_false|fill_blank|short_answer
db.exec(`CREATE TABLE IF NOT EXISTS admin_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  detail TEXT DEFAULT '',
  operator TEXT DEFAULT 'admin',
  created_at TEXT DEFAULT (datetime('now','localtime'))
)`);
// 兼容旧 cycle_id NOT NULL 约束（某些记录可能缺失）
try { db.exec("UPDATE sessions SET cycle_id='' WHERE cycle_id IS NULL"); } catch(e) {}

// ─── bank_type 分类（5分类体系 v2 · 2026-09 用户定版）──────────────────────
// 值: emergency(应急) | essential(应知必会) | event(安全事件) | abnormal(非正常情况行车) | compliance(违法乱纪)
// 口径: emergency = 车上设备故障（司机照处置方案自办）；abnormal = 车外环境/设施因素（需多专业联动）
try { db.exec("ALTER TABLE question_banks ADD COLUMN bank_type TEXT DEFAULT 'essential'"); } catch(e) {}
try {
  const done = db.prepare("SELECT value FROM settings WHERE key='bank_type_v2_done'").get();
  if (!done) {
    db.exec(`
      UPDATE question_banks SET bank_type='emergency'  WHERE name='5号线应急故障处置方案';
      UPDATE question_banks SET bank_type='essential'  WHERE name IN ('风险数据库','信号机显示意义','五问两测题库','紧急制动拉手操作说明','区段闭塞法');
      UPDATE question_banks SET bank_type='abnormal'   WHERE name IN ('隧道积水处理','遇恶劣天气时的规定','接触轨（ 网） 失电时的处理','地震灾害的处置原则','道岔故障的处理');
      UPDATE question_banks SET bank_type='compliance' WHERE name LIKE '%违章%' OR name LIKE '%违纪%' OR name LIKE '%法律%' OR name LIKE '%法规%' OR name LIKE '%处罚%';
      UPDATE question_banks SET bank_type='event'      WHERE name LIKE '%事件%';
      UPDATE question_banks SET bank_type='essential'  WHERE bank_type IN ('knowledge','theory') OR bank_type IS NULL;
    `);
    db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('bank_type_v2_done','1')").run();
    console.log('[Migration] bank_type 已切换到 5 分类体系 v2');
  }
} catch(e) { console.error('[Migration] bank_type 迁移失败', e.message); }

// ─── Makeup Grant Table（早班逾期补答授权）──────────────────────────────────
db.exec(`CREATE TABLE IF NOT EXISTS makeup_grants (
  staff_id TEXT NOT NULL,
  cycle_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  granted_at TEXT DEFAULT (datetime('now','localtime')),
  PRIMARY KEY (staff_id, cycle_id)
)`);

// ─── Remediation Tables（复查机制）──────────────────────────────────────────
try { db.exec('ALTER TABLE sessions ADD COLUMN is_remediation INTEGER DEFAULT 0'); } catch(e) {}

db.exec(`CREATE TABLE IF NOT EXISTS remediation_grants (
  staff_id TEXT NOT NULL,
  cycle_id TEXT NOT NULL,
  granted_by TEXT,
  granted_at TEXT DEFAULT (datetime('now','localtime')),
  expires_at TEXT NOT NULL,
  PRIMARY KEY (staff_id, cycle_id)
)`);

db.exec(`CREATE TABLE IF NOT EXISTS remediation_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id TEXT NOT NULL,
  cycle_id TEXT NOT NULL,
  original_session_id INTEGER,
  original_score REAL,
  authorized_by TEXT,
  authorized_at TEXT DEFAULT (datetime('now','localtime')),
  remediation_session_id INTEGER,
  remediation_score REAL,
  result TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT (datetime('now','localtime'))
)`);

// ─── Training Tables（车间任务模块）──────────────────────────────────────────
try { db.exec('ALTER TABLE staff ADD COLUMN is_instructor INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE staff ADD COLUMN is_leader INTEGER DEFAULT 0'); } catch(e) {}

db.exec(`CREATE TABLE IF NOT EXISTS training_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  instructor_id TEXT,
  sort_order INTEGER DEFAULT 0
)`);

db.exec(`CREATE TABLE IF NOT EXISTS training_group_members (
  group_id INTEGER NOT NULL,
  staff_id TEXT NOT NULL,
  is_fixed INTEGER DEFAULT 0,
  PRIMARY KEY (group_id, staff_id)
)`);
try { db.exec('ALTER TABLE training_group_members ADD COLUMN is_fixed INTEGER DEFAULT 0'); } catch(e) {}

// 全局固定培训人员（出现在所有小组末尾）
db.exec(`CREATE TABLE IF NOT EXISTS training_fixed_members (
  staff_id TEXT PRIMARY KEY
)`);

// 月度培训计划
db.exec(`CREATE TABLE IF NOT EXISTS monthly_training_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year_month TEXT NOT NULL,
  shift_date TEXT NOT NULL,
  location TEXT,
  plan_type TEXT DEFAULT '培训',
  group_id INTEGER,
  leader_name TEXT,
  is_type_custom INTEGER DEFAULT 0,
  safety_date_custom TEXT,
  notes TEXT,
  UNIQUE(year_month, shift_date)
)`);
try { db.exec('ALTER TABLE monthly_training_plans ADD COLUMN leader_name TEXT'); } catch(e) {}
// 安全分析会日期可自定义（每月一条）
db.exec(`CREATE TABLE IF NOT EXISTS training_plan_settings (
  year_month TEXT PRIMARY KEY,
  safety_date TEXT,
  start_group_id INTEGER,
  start_leader_idx INTEGER DEFAULT 0
)`);
try { db.exec('ALTER TABLE training_plan_settings ADD COLUMN start_group_id INTEGER'); } catch(e) {}
try { db.exec('ALTER TABLE training_plan_settings ADD COLUMN start_leader_idx INTEGER DEFAULT 0'); } catch(e) {}
try { db.exec("ALTER TABLE monthly_training_plans ADD COLUMN completed_items TEXT DEFAULT '[]'"); } catch(e) {}
// change_log：计划卡片的「变更记录」（改小组/班组长/地点等都会追加）。生产库是早期手工加的，
// 代码里一直没有兜底 → 在全新库（或灾备重建）上会因缺列直接 500，这里补上幂等迁移。
try { db.exec("ALTER TABLE monthly_training_plans ADD COLUMN change_log TEXT"); } catch(e) {}
try { db.exec("ALTER TABLE monthly_training_plans ADD COLUMN instructor_id_override TEXT"); } catch(e) {}

// 培训效果确认来源（2026-11-30）：manual=教员手点/班组长补录，auto_instructor=系统按
// 「教员当场给他人点过确认 → 教员本人默认完成」自动认定。区分开才不会污染人工点评数据。
try { db.exec("ALTER TABLE training_evaluations ADD COLUMN source TEXT DEFAULT 'manual'"); } catch(e) {}

// 工作日日历：法定节假日 + 调休上班日（每年按国务院办公厅通知录一次）
// 用途：培训计划生成判断"这天是不是工作日"——周末一般轮空，但调休上班的周末要照常排培训；
//       法定节假日一律轮空。老韩 2026-09-27 反馈：原来只按周六日硬判断，国庆调休（9/20 上班）
//       这种日子会排错。
db.exec(`CREATE TABLE IF NOT EXISTS workday_calendar (
  date TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  name TEXT,
  source TEXT
)`);
try {
  const _wcCount = db.prepare('SELECT COUNT(*) c FROM workday_calendar').get().c;
  if (_wcCount === 0) {
    const yr = 2026;
    const range = (a, b) => { const out = []; const d = new Date(a + 'T00:00:00');
      const end = new Date(b + 'T00:00:00');
      while (d <= end) { out.push(d.toLocaleDateString('sv-SE')); d.setDate(d.getDate() + 1); } return out; };
    const ins = db.prepare('INSERT OR IGNORE INTO workday_calendar (date,kind,name,source) VALUES (?,?,?,?)');
    const SRC = `国办发明电〔2025〕7号（${yr}年放假安排）`;
    const holidays = [
      [range('2026-01-01', '2026-01-03'), '元旦'],
      [range('2026-02-15', '2026-02-23'), '春节'],
      [range('2026-04-04', '2026-04-06'), '清明节'],
      [range('2026-05-01', '2026-05-05'), '劳动节'],
      [range('2026-06-19', '2026-06-21'), '端午节'],
      [range('2026-09-25', '2026-09-27'), '中秋节'],
      [range('2026-10-01', '2026-10-07'), '国庆节'],
    ];
    const workdays = [
      ['2026-01-04', '元旦调休'], ['2026-02-14', '春节调休'], ['2026-02-28', '春节调休'],
      ['2026-05-09', '劳动节调休'], ['2026-09-20', '国庆调休'], ['2026-10-10', '国庆调休'],
    ];
    db.transaction(() => {
      for (const [dates, name] of holidays) for (const d of dates) ins.run(d, 'holiday', name, SRC);
      for (const [d, name] of workdays) ins.run(d, 'workday', name, SRC);
    })();
    console.log(`[workday_calendar] 已导入 ${yr} 年节假日/调休 ${holidays.reduce((n, h) => n + h[0].length, 0) + workdays.length} 条`);
  }
} catch (e) { console.error('[workday_calendar] 导入失败:', e.message); }

// 数据修复：2026-04-13 第三小组已有评价但 completed_items 未设置
try {
  const p0413 = db.prepare("SELECT id, completed_items FROM monthly_training_plans WHERE shift_date='2026-04-13' AND year_month='2026-04'").get();
  if (p0413) {
    const ci = JSON.parse(p0413.completed_items || '[]');
    if (ci.length === 0) {
      const evalCount = db.prepare('SELECT COUNT(*) as c FROM training_evaluations WHERE plan_id=?').get(p0413.id);
      if (evalCount.c > 0) {
        db.prepare("UPDATE monthly_training_plans SET completed_items=? WHERE id=?")
          .run('["人工介入","线路异物侵限处置办法"]', p0413.id);
        console.log('[Migration] 已修复 2026-04-13 培训计划 completed_items');
      }
    }
  }
} catch(e) {}

// 打卡 & 教员确认
db.exec(`CREATE TABLE IF NOT EXISTS training_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL,
  staff_id TEXT NOT NULL,
  checked_in INTEGER DEFAULT 0,
  checkin_time TEXT,
  checkin_lat REAL,
  checkin_lng REAL,
  instructor_confirmed INTEGER DEFAULT 0,
  confirm_time TEXT,
  confirmed_by TEXT,
  UNIQUE(plan_id, staff_id)
)`);

// 现场照片
db.exec(`CREATE TABLE IF NOT EXISTS training_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL,
  filename TEXT NOT NULL,
  uploaded_at TEXT DEFAULT (datetime('now','localtime')),
  uploaded_by TEXT
)`);

// 培训点评
db.exec(`CREATE TABLE IF NOT EXISTS training_evaluations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL,
  staff_id TEXT NOT NULL,
  staff_name TEXT,
  comment TEXT,
  evaluated_by TEXT,
  evaluated_at TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(plan_id, staff_id)
)`);

// 确保照片目录存在
const PHOTO_DIR = path.join(__dirname, '..', 'data', 'training-photos');
if (!fs.existsSync(PHOTO_DIR)) fs.mkdirSync(PHOTO_DIR, { recursive: true });

// ─── 一次性初始化：班组长标记（is_leader）───────────────────────────────────
{
  const cnt = db.prepare('SELECT COUNT(*) as c FROM staff WHERE is_leader=1').get().c;
  if (cnt === 0) {
    // 艾凌风 07512、韩颖 3743、胡鑫 17341 — 按实际工号设置
    db.prepare("UPDATE staff SET is_leader=1 WHERE id IN ('07512','3743','17341')").run();
  }
}
// ─── 一次性初始化：班组长轮训顺序（韩→艾→胡），仅当全部未设时写入 ──────────
{
  const set = db.prepare('SELECT COUNT(*) as c FROM staff WHERE rotation_order IS NOT NULL').get().c;
  if (set === 0) {
    // 韩颖=1、艾凌风=2、胡鑫=3（与历史默认轮序一致）；on_leave 默认 0
    db.prepare("UPDATE staff SET rotation_order=1 WHERE id='3743'").run();
    db.prepare("UPDATE staff SET rotation_order=2 WHERE id='07512'").run();
    db.prepare("UPDATE staff SET rotation_order=3 WHERE id='17341'").run();
    console.log('[Migration] 已初始化班组长轮训顺序: 韩颖=1 艾凌风=2 胡鑫=3');
  }
}

// ─── 一次性初始化：2026-04 培训计划设置（中旬会 → Apr 17，起始教员 idx=1）──────
{
  const s = db.prepare('SELECT safety_date FROM training_plan_settings WHERE year_month=?').get('2026-04');
  if (!s || s.safety_date !== '2026-04-17') {
    db.prepare('INSERT OR REPLACE INTO training_plan_settings (year_month,safety_date,start_group_id,start_leader_idx) VALUES (?,?,?,?)').run('2026-04','2026-04-17',2,2);
    db.prepare('DELETE FROM monthly_training_plans WHERE year_month=?').run('2026-04');
  }
}

// ─── Shift Calendar Table ──────────────────────────────────────────────────
db.exec(`CREATE TABLE IF NOT EXISTS shift_calendar (
  date TEXT PRIMARY KEY,
  shift TEXT NOT NULL
)`);

// 导入 shift_calendar_2026.json（仅首次，已有数据则跳过）
{
  const existing = db.prepare('SELECT COUNT(*) as c FROM shift_calendar').get().c;
  if (existing === 0) {
    const calPath = path.join(__dirname, '..', 'data', 'shift_calendar_2026.json');
    if (fs.existsSync(calPath)) {
      const cal = JSON.parse(fs.readFileSync(calPath, 'utf-8'));
      const ins = db.prepare('INSERT OR IGNORE INTO shift_calendar (date, shift) VALUES (?, ?)');
      const insertMany = db.transaction(entries => { for (const [d, s] of entries) ins.run(d, s); });
      insertMany(Object.entries(cal));
      console.log(`[shift_calendar] 已导入 ${Object.keys(cal).length} 条排班数据`);
    }
  }
}

// ─── 培训成员调整覆盖表（保证 UNIQUE(plan_id,staff_id) 存在，幂等自愈）───────
// 历史原因：该表早期手工建、缺 UNIQUE 约束，导致 workshop.js 中
// `ON CONFLICT(plan_id,staff_id) DO UPDATE` 报 "does not match any PRIMARY KEY
// or UNIQUE constraint"，调组员/全员延后 100% 失败。此处启动时检测修复：
// 表不存在 → 建带 UNIQUE；表存在但缺该约束 → 重建（先备份数据到临时表再换名）。
{
  const hasUpsertTarget = (() => {
    try {
      db.prepare(`INSERT INTO training_plan_member_overrides (plan_id,staff_id,action,note,created_at)
        VALUES (?,?,?,?,?) ON CONFLICT(plan_id,staff_id) DO UPDATE SET action=excluded.action`)
        .run(-1, '__probe__', 'remove', '__probe__', new Date().toISOString());
      db.prepare('DELETE FROM training_plan_member_overrides WHERE staff_id=?').run('__probe__');
      return true;
    } catch (e) { return false; }
  })();
  if (!hasUpsertTarget) {
    try {
      db.exec('CREATE TABLE IF NOT EXISTS training_plan_member_overrides_new_tmp AS SELECT * FROM training_plan_member_overrides');
    } catch (e) { /* 同构临时备份表已存在则跳过 */ }
    try { db.exec('DROP TABLE IF EXISTS training_plan_member_overrides'); } catch (e) {}
    db.exec(`CREATE TABLE IF NOT EXISTS training_plan_member_overrides (
      id INTEGER PRIMARY KEY,
      plan_id INTEGER NOT NULL,
      staff_id TEXT NOT NULL,
      action TEXT NOT NULL,
      note TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime')),
      UNIQUE(plan_id, staff_id)
    )`);
    // 从临时表回拷（去除可能因并发产生的重复，取各自最小 id）
    try {
      db.exec(`INSERT OR IGNORE INTO training_plan_member_overrides (id,plan_id,staff_id,action,note,created_at)
        SELECT id,plan_id,staff_id,action,note,created_at FROM training_plan_member_overrides_new_tmp
        ORDER BY id`);
    } catch (e) {
      // 若临时表结构异常（旧版列少），用最小集重试
      try {
        db.exec(`INSERT OR IGNORE INTO training_plan_member_overrides (plan_id,staff_id,action,note,created_at)
          SELECT plan_id,staff_id,action,note,created_at FROM training_plan_member_overrides_new_tmp`);
      } catch (e2) {}
    }
    db.exec('DROP TABLE IF EXISTS training_plan_member_overrides_new_tmp');
    console.log('[Migration] training_plan_member_overrides 已重建并补齐 UNIQUE(plan_id,staff_id)');
  }
}

// 获取今日班次
function getTodayShift() {
  const today = new Date().toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\//g, '-');
  const row = db.prepare('SELECT shift FROM shift_calendar WHERE date=?').get(today);
  return row ? row.shift : null;
}

// ─── Seed initial data ─────────────────────────────────────────────────────
const bankCount = db.prepare('SELECT COUNT(*) as c FROM question_banks').get();
if (bankCount.c === 0) {
  db.prepare(`INSERT INTO question_banks (name,is_default,is_active,q_type,default_count,sort_order) VALUES (?,?,?,?,?,?)`)
    .run('救命稻草·15种异常处置', 1, 1, '简答', 3, 0);
  db.prepare(`INSERT INTO question_banks (name,is_default,is_active,q_type,default_count,sort_order) VALUES (?,?,?,?,?,?)`)
    .run('理论考试题库', 0, 0, '选择/判断', 10, 1);

  const ins = db.prepare(`INSERT INTO questions (bank_id,text,reference,keywords,category,difficulty) VALUES (?,?,?,?,?,?)`);
  [
    [1,'列车运行中旅客突发心脏病失去意识，乘务员应如何处置？',
     '立即通知列车长；广播寻找医务人员；使用车载AED或急救箱；联系前方站接应；告知旅客家属；保持气道畅通',
     'AED,急救,通知车长,广播,前方站,气道','应急处置','中等'],
    [1,'旅客遗失车票要求补票但坚称已购票，如何处理？',
     '耐心听取说明；核实身份；系统查验购票记录；能核实则协助；无法核实按规定补票出具凭证；全程礼貌耐心',
     '核实,查验,补票,凭证,耐心','票务处理','简单'],
    [1,'列车紧急制动停车后乘务员处置流程？',
     '广播稳定旅客情绪；通知列车长了解原因；逐节检查车厢安全；禁止旅客下车；保持联系按指令行动；持续安抚',
     '广播,稳定情绪,通知车长,检查,禁止下车,安抚','应急处置','中等'],
    [1,'发现车厢内可疑遗留物品如何处理？',
     '不得触碰；通知列车长和安保；疏散周边旅客；禁止任何人靠近；等待专业人员；做好记录',
     '不触碰,通知,安保,疏散,禁止靠近,记录','安全规程','困难'],
    [1,'旅客要求在非停靠站下车如何应对？',
     '告知不能中途停车；说明规定；紧急情况通知列车长；协助在下一站处理；做好安抚解释',
     '不能停车,规定,列车长,下一站,安抚','旅客服务','简单'],
  ].forEach(args => ins.run(...args));
}

// 默认设置
[
  ['exam_mode', '0'],
  ['exam_bank_id', '1'],
  ['exam_q_count', '10'],
  ['shift_label', '白班'],
].forEach(([k,v]) => db.prepare("INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)").run(k,v));

// ─── 查询索引（2026-11-27 建，写进代码保证可重现）──────────────────────────
// 为什么放这里：这些索引原本只在数据库文件里手工建过，一旦从备份恢复、
// 或换机器重新部署，索引就全没了 —— 而「没有索引」不会报错，只会悄悄变慢。
// 用 IF NOT EXISTS + 包在 try 里：老库已有索引不会重复建，新库自动建。
//
// 实测收益（5 万条数据规模）：
//   按 session 查答案  1.811ms → 0.029ms （62 倍，答题时每题都要查）
//   按人查答案         4.478ms → 2.841ms
[
  ['idx_answers_session',    'CREATE INDEX IF NOT EXISTS idx_answers_session ON answers(session_id)'],
  ['idx_answers_staff',      'CREATE INDEX IF NOT EXISTS idx_answers_staff ON answers(staff_id)'],
  ['idx_answers_question',   'CREATE INDEX IF NOT EXISTS idx_answers_question ON answers(question_id)'],
  ['idx_sessions_staff',     'CREATE INDEX IF NOT EXISTS idx_sessions_staff ON sessions(staff_id)'],
  ['idx_sessions_cycle',     'CREATE INDEX IF NOT EXISTS idx_sessions_cycle ON sessions(cycle_id)'],
  ['idx_questions_bank',     'CREATE INDEX IF NOT EXISTS idx_questions_bank ON questions(bank_id)'],
  ['idx_adminlogs_created',  'CREATE INDEX IF NOT EXISTS idx_adminlogs_created ON admin_logs(created_at)'],
  ['idx_trainingphotos_plan','CREATE INDEX IF NOT EXISTS idx_trainingphotos_plan ON training_photos(plan_id)'],
].forEach(([name, sql]) => {
  try { db.exec(sql); } catch (e) { console.error(`[db] 建索引 ${name} 失败: ${e.message}`); }
});

module.exports = { db, PHOTO_DIR, getTodayShift };
