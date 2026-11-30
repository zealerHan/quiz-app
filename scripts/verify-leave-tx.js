// scripts/verify-leave-tx.js
//
// 用真实数据库副本验证事务行为（2026-11-30）
//
// 静态测试只能证明「代码里写了 db.transaction」，不能证明
// SQLite 真的按预期回滚。这个脚本在影子库上跑真实的失败场景，
// 断言变化确实被撤销了。
//
// 用法：node scripts/verify-leave-tx.js <db-path>
// 只读原库，操作的是复制出来的临时文件，不会影响生产数据。

const fs = require('fs');
const os = require('os');
const path = require('path');

const src = process.argv[2];
if (!src || !fs.existsSync(src)) {
  console.error('用法: node scripts/verify-leave-tx.js <quiz.db 路径>');
  process.exit(1);
}

// 复制到临时目录再操作
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'leave-tx-'));
const tmpDb = path.join(tmpDir, 'quiz.db');
fs.copyFileSync(src, tmpDb);
// WAL 模式的库要带上 wal/shm，否则可能读到不一致状态
for (const ext of ['-wal', '-shm']) {
  if (fs.existsSync(src + ext)) fs.copyFileSync(src + ext, tmpDb + ext);
}

// better-sqlite3 在某处 node_modules 里 —— 脚本可能从 app/ 或 scripts/ 调用，
// 两个位置都试一下，别写死路径
function loadSqlite() {
  const candidates = [
    path.join(__dirname, '..', 'node_modules', 'better-sqlite3'),
    path.join(__dirname, '..', 'app', 'node_modules', 'better-sqlite3'),
    'better-sqlite3',
  ];
  for (const c of candidates) {
    try { return require(c); } catch (e) { /* 试下一个 */ }
  }
  throw new Error('找不到 better-sqlite3，请在 app/ 目录下运行，或先 npm install');
}
const Database = loadSqlite();
const db = new Database(tmpDb);
db.pragma('foreign_keys = ON');

let pass = 0, fail = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    pass++;
  } catch (e) {
    console.log(`  ❌ ${name}\n     ${e.message}`);
    fail++;
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

console.log(`\n影子库: ${tmpDb}\n`);

// ─── 准备：拿一个人和一条记录做实验 ───
const someone = db.prepare("SELECT id FROM leave_records WHERE status IN ('submitted','locked') LIMIT 1").get();
if (!someone) {
  console.log('库里没有可测试的记录，跳过');
  process.exit(0);
}
const REC_ID = someone.id;
const origRec = db.prepare('SELECT * FROM leave_records WHERE id=?').get(REC_ID);

// ─── 用例 1：事务内抛错 → 之前的 UPDATE 应回滚 ───
console.log('【用例 1】事务内抛错，前面的写入必须回滚');
check('UPDATE 后抛错，状态不应改变', () => {
  const before = db.prepare('SELECT status FROM leave_records WHERE id=?').get(REC_ID).status;
  try {
    db.transaction(() => {
      db.prepare("UPDATE leave_records SET status='__TEST__' WHERE id=?").run(REC_ID);
      // 模拟后续步骤失败
      throw new Error('模拟中途失败');
    })();
  } catch (e) {
    // 预期内
  }
  const after = db.prepare('SELECT status FROM leave_records WHERE id=?').get(REC_ID).status;
  assert(after === before, `状态被改成了 ${after}，本应回滚回 ${before}`);
});

// ─── 用例 2：事务内 业务记录 + 日志，日志失败 → 记录也应回滚 ───
console.log('\n【用例 2】业务写入 + 审计日志同生共死');
check('日志插入失败时，业务写入必须一起回滚', () => {
  const cntBefore = db.prepare('SELECT COUNT(*) c FROM leave_records WHERE id=?').get(REC_ID).c;
  try {
    db.transaction(() => {
      db.prepare('DELETE FROM leave_records WHERE id=?').run(REC_ID);
      // 故意用非法表名让日志写入失败
      db.prepare('INSERT INTO admin_logs_nonexistent (a) VALUES (?)').run('x');
    })();
  } catch (e) {
    // 预期内
  }
  const cntAfter = db.prepare('SELECT COUNT(*) c FROM leave_records WHERE id=?').get(REC_ID).c;
  assert(cntAfter === cntBefore, `记录被删掉了（${cntBefore} → ${cntAfter}），本应回滚`);
});

// ─── 用例 3：正常事务应该真的提交 ───
console.log('\n【用例 3】正常事务必须真正提交（别矫枉过正全回滚）');
check('事务正常结束，改动应持久化', () => {
  const origNote = db.prepare('SELECT relief_note FROM leave_records WHERE id=?').get(REC_ID).relief_note;
  const testNote = `__tx_test_${Date.now()}`;
  db.transaction(() => {
    db.prepare('UPDATE leave_records SET relief_note=? WHERE id=?').run(testNote, REC_ID);
    db.prepare("INSERT INTO admin_logs (action, detail, operator) VALUES ('__TEST__', ?, 'verify')")
      .run('事务验证');
  })();
  const got = db.prepare('SELECT relief_note FROM leave_records WHERE id=?').get(REC_ID).relief_note;
  assert(got === testNote, `备注没写进去：期望 ${testNote}，实际 ${got}`);
  // 还原
  db.prepare('UPDATE leave_records SET relief_note=? WHERE id=?').run(origNote, REC_ID);
  db.prepare("DELETE FROM admin_logs WHERE action='__TEST__' AND operator='verify'").run();
});

// ─── 用例 4：申报查重 + 插入的原子性 ───
console.log('\n【用例 4】申报查重和插入在同一事务（重复申报必须被拦）');
check('事务内先查重再插入，能挡住重复', () => {
  const staffId = '99999';
  const day = '2026-12-15';
  // 清场
  db.prepare("DELETE FROM leave_records WHERE staff_id=? AND start_date=?").run(staffId, day);

  const tryApply = () => {
    let blocked = false;
    db.transaction(() => {
      const dup = db.prepare(`
        SELECT id FROM leave_records
        WHERE staff_id=? AND status NOT IN ('cancelled','rejected','draft')
          AND start_date <= ? AND end_date >= ? LIMIT 1
      `).get(staffId, day, day);
      if (dup) { blocked = true; return; }
      db.prepare(`INSERT INTO leave_records
        (staff_id, leave_type, start_date, end_date, days, status, quota_year, source, updated_at)
        VALUES (?,?,?,?,?,'submitted',2026,'app',datetime('now','localtime'))`)
        .run(staffId, '年休', day, day, 1);
    })();
    return blocked;
  };

  const first = tryApply();
  assert(first === false, '第一次申报不该被拦');
  const second = tryApply();
  assert(second === true, '第二次重复申报必须被拦');

  const cnt = db.prepare('SELECT COUNT(*) c FROM leave_records WHERE staff_id=? AND start_date=?')
    .get(staffId, day).c;
  assert(cnt === 1, `应该有 1 条记录，实际 ${cnt} 条`);

  // 清场
  db.prepare("DELETE FROM leave_records WHERE staff_id=? AND start_date=?").run(staffId, day);
});

// ─── 用例 5：外键约束在事务里也生效 ───
console.log('\n【用例 5】事务内的外键约束仍然生效');
check('事务里插孤儿记录应被拒', () => {
  let threw = false;
  try {
    db.transaction(() => {
      db.prepare(`INSERT INTO answers (session_id, question_id, answer_text)
        VALUES (999999999, 1, 'x')`).run();
    })();
  } catch (e) {
    threw = true;
  }
  assert(threw, '孤儿 answer 应该被外键约束拒绝');
});

console.log(`\n${'='.repeat(50)}`);
console.log(`通过 ${pass}，失败 ${fail}`);
console.log('='.repeat(50));

db.close();
fs.rmSync(tmpDir, { recursive: true, force: true });
process.exit(fail > 0 ? 1 : 0);
