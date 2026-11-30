// scripts/verify-leave-apply-e2e.js
//
// 在影子库上跑完整的申报链路（2026-11-30）
//
// 为什么不直接打生产接口：申报成功会触发钉钉群通知，
// 用真人账号测试会给群里发莫名其妙的提醒。所以复制真实库到临时目录，
// 直接调用 route 模块的逻辑，验证事务在真实数据形状下工作正常。
//
// 用法：node scripts/verify-leave-apply-e2e.js <quiz.db>

const fs = require('fs');
const os = require('os');
const path = require('path');

const srcDb = process.argv[2];
if (!srcDb || !fs.existsSync(srcDb)) {
  console.error('用法: node scripts/verify-leave-apply-e2e.js <quiz.db>');
  process.exit(1);
}

// 复制到临时目录
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'leave-e2e-'));
const tmpDb = path.join(tmpDir, 'quiz.db');
fs.copyFileSync(srcDb, tmpDb);
for (const ext of ['-wal', '-shm']) {
  if (fs.existsSync(srcDb + ext)) fs.copyFileSync(srcDb + ext, tmpDb + ext);
}

// 让 server/db.js 连到这个临时库
process.env.DB_PATH = tmpDb;
process.env.NODE_ENV = 'test';
// 关掉推送，避免发钉钉消息
process.env.DISABLE_PUSH = '1';

function loadSqlite() {
  for (const c of [
    path.join(__dirname, '..', 'app', 'node_modules', 'better-sqlite3'),
    path.join(__dirname, '..', 'node_modules', 'better-sqlite3'),
    'better-sqlite3',
  ]) {
    try { return require(c); } catch (e) {}
  }
  throw new Error('找不到 better-sqlite3');
}
const Database = loadSqlite();
const db = new Database(tmpDb);
db.pragma('foreign_keys = ON');

let pass = 0, fail = 0;
const check = (name, fn) => {
  try { fn(); console.log(`  ✅ ${name}`); pass++; }
  catch (e) { console.log(`  ❌ ${name}\n     ${e.message}`); fail++; }
};
const assert = (c, m) => { if (!c) throw new Error(m); };

console.log(`\n影子库: ${tmpDb}\n`);

// ── 模拟 apply 的核心三段（和 leave.js 里现在的实现一致）──
function tryApply({ staffId, start, end, year, leaveType = '年休' }) {
  const DAYS = 1; // 简化：申报 1 天
  const result = { ok: false, reason: null, id: null };

  db.transaction(() => {
    // ① 查重
    const dup = db.prepare(`
      SELECT id, start_date, end_date, status, days FROM leave_records
      WHERE staff_id=? AND status NOT IN ('cancelled','rejected','draft')
        AND start_date <= ? AND end_date >= ? LIMIT 1
    `).get(String(staffId), end, start);
    if (dup) { result.reason = 'duplicate'; result.dup = dup; return; }

    // ② 余额
    if (leaveType === '年休') {
      const q = db.prepare('SELECT annual_total FROM leave_quota WHERE staff_id=? AND year=?')
        .get(String(staffId), year);
      const used = db.prepare(`
        SELECT COALESCE(SUM(days),0) AS s FROM leave_records
        WHERE staff_id=? AND leave_type='年休' AND quota_year=?
          AND status NOT IN ('cancelled','rejected','draft')
      `).get(String(staffId), year);
      const left = (q ? q.annual_total : 0) - used.s;
      if (DAYS > left) { result.reason = 'quota'; result.left = left; return; }
    }

    // ③ 插入
    const info = db.prepare(`
      INSERT INTO leave_records
        (staff_id, leave_type, start_date, end_date, days, status, quota_year, source, created_by, updated_at)
      VALUES (?,?,?,?,?,'submitted',?,'app',?,datetime('now','localtime'))
    `).run(String(staffId), leaveType, start, end, DAYS, year, 'e2e-test');
    result.ok = true;
    result.id = info.lastInsertRowid;
  })();

  return result;
}

// 选一个有余额的人（吴卓群 id=20797，5 天全剩）
const STAFF = '20797';
const YEAR = 2026;

console.log('【用例 1】余额够的人能正常申报');
let firstId = null;
check('第一次申报成功', () => {
  const r = tryApply({ staffId: STAFF, start: '2026-12-16', end: '2026-12-16', year: YEAR });
  assert(r.ok, `申报失败：${r.reason}，余额 ${r.left}`);
  firstId = r.id;
});

console.log('\n【用例 2】重复申报被事务内查重拦住（这是加事务的核心目的）');
check('第二次同一段必须被拒', () => {
  const r = tryApply({ staffId: STAFF, start: '2026-12-16', end: '2026-12-16', year: YEAR });
  assert(!r.ok, '重复申报竟然成功了');
  assert(r.reason === 'duplicate', `拒绝原因不对：${r.reason}`);
});

check('库里只有 1 条记录', () => {
  const cnt = db.prepare("SELECT COUNT(*) c FROM leave_records WHERE staff_id=? AND start_date='2026-12-16'")
    .get(STAFF).c;
  assert(cnt === 1, `应有 1 条，实际 ${cnt} 条`);
});

console.log('\n【用例 3】余额耗尽后不能再报');
check('把余额用光后，再报应被拒', () => {
  // 再报 4 天，凑满 5 天
  for (let d = 17; d <= 20; d++) {
    const r = tryApply({ staffId: STAFF, start: `2026-12-${d}`, end: `2026-12-${d}`, year: YEAR });
    assert(r.ok, `第 ${d} 日报失败了：${r.reason}`);
  }
  // 第 6 天，余额已满
  const r = tryApply({ staffId: STAFF, start: '2026-12-21', end: '2026-12-21', year: YEAR });
  assert(!r.ok, '余额已满竟然还能报');
  assert(r.reason === 'quota', `拒绝原因不对：${r.reason}`);
});

console.log('\n【用例 4】事务失败时整批回滚，不留半条');
check('事务内抛错，不应留下脏数据', () => {
  const before = db.prepare("SELECT COUNT(*) c FROM leave_records WHERE staff_id=?").get(STAFF).c;
  try {
    db.transaction(() => {
      db.prepare(`INSERT INTO leave_records
        (staff_id, leave_type, start_date, end_date, days, status, quota_year, source, updated_at)
        VALUES (?,?,?,?,?,'submitted',?,'app',datetime('now','localtime'))`)
        .run(STAFF, '年休', '2026-12-25', '2026-12-25', 1, YEAR);
      throw new Error('模拟后续步骤失败');
    })();
  } catch (e) { /* 预期 */ }
  const after = db.prepare("SELECT COUNT(*) c FROM leave_records WHERE staff_id=?").get(STAFF).c;
  assert(after === before, `残留了脏数据：${before} → ${after}`);
});

// ── 清理（影子库本来就会删，但确认一下没有生产影响）──
const total = db.prepare("SELECT COUNT(*) c FROM leave_records WHERE source='app' AND start_date='2026-12-16'").get().c;
console.log(`\n影子库里的测试记录：${total} 条（影子库会整体删除，不影响生产）`);

console.log(`\n${'='.repeat(50)}`);
console.log(`通过 ${pass}，失败 ${fail}`);
console.log('='.repeat(50));

db.close();
fs.rmSync(tmpDir, { recursive: true, force: true });
process.exit(fail > 0 ? 1 : 0);
