const { db } = require('./db');

// 2026-11-29：去掉硬编码默认密码 'admin888'。
// 原来 ADMIN_PASSWORD 缺省时兜底成 admin888，导致 .env 里改了三个管理员密码后，
// admin888 依然能登录（admin530 这种短密码已在公网泄露半年）。
// 现在默认值为空串，空的密码不会进入 _adminMap（见下方 if (pwd) 判断），
// 即 .env 没配就没有兜底入口。
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
// 班组长固定轮转顺序（韩颖→艾凌风→胡鑫），与数据库字节序无关
const LEADER_ROTATION = ['韩颖', '艾凌风', '胡鑫'];
// 管理员身份映射：密码 → 姓名
const _adminMap = (() => {
  const map = {};
  const named = [
    [process.env.ADMIN1_PASSWORD, '韩颖'],
    [process.env.ADMIN2_PASSWORD, '艾凌风'],
    [process.env.ADMIN3_PASSWORD, '胡鑫'],
  ];
  for (const [pwd, name] of named) { if (pwd) map[pwd] = name; }
  // 只有 ADMIN_PASSWORD 真的有值时才兜底，空串会变成「空密码可登录」的漏洞
  if (ADMIN_PASSWORD && !map[ADMIN_PASSWORD]) map[ADMIN_PASSWORD] = '韩颖';
  return map;
})();

function adminAuth(req, res, next) {
  const pwd = req.headers['x-admin-password'] || req.query.password;
  const name = _adminMap[pwd];
  if (!name) return res.status(401).json({ error: '密码错误' });
  req.adminName = name;
  next();
}
// 培训计划编辑权限：管理员密码 或 教员身份
function workshopEditAuth(req, res, next) {
  const pwd = req.headers['x-admin-password'] || req.query.password;
  const name = _adminMap[pwd];
  if (name) { req.adminName = name; return next(); }
  const instructorId = req.headers['x-instructor-id'];
  if (instructorId) {
    const s = db.prepare('SELECT is_instructor FROM staff WHERE id=?').get(instructorId);
    if (s?.is_instructor) { req.instructorId = instructorId; return next(); }
    // 也检查是否在小组中担任教员
    const inGroup = db.prepare('SELECT 1 FROM training_groups WHERE instructor_id=? LIMIT 1').get(instructorId);
    if (inGroup) { req.instructorId = instructorId; return next(); }
    // 普通乘务员也能做「培训效果确认」（老韩 2026-11-30 定）：
    // 当日名单内的人，不管是不是教员，都可以给同场的人点确认。
    // 是否真的在当日名单里，由具体的保存接口逐场校验 —— 这里只验「是班组在册人员」。
    const isMember = db.prepare('SELECT 1 FROM staff WHERE id=? AND COALESCE(is_cp,0)=0').get(instructorId);
    if (isMember) { req.instructorId = instructorId; return next(); }
  }
  return res.status(401).json({ error: '需要管理员密码或班组人员身份' });
}
const _logStmt = db.prepare("INSERT INTO admin_logs (action, detail, operator) VALUES (?,?,?)");
function logAdmin(action, detail='', operator='admin') {
  try { _logStmt.run(action, String(detail), operator); } catch(e) {}
}

module.exports = { adminAuth, workshopEditAuth, logAdmin, _adminMap, LEADER_ROTATION };
