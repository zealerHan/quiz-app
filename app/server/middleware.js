// 2026-12-09：把 db 改成延迟获取。
// 原来在模块顶层 const { db } = require('./db') 并立刻 db.prepare(...)，
// 导致两个问题：
//   ① 无法单元测试 —— 测试一 import middleware 就要求 better-sqlite3 原生
//      模块已编译，且会真的打开生产库
//   ② 启动顺序脆弱 —— db 表还没建好时 require 就抛异常
// 现在改成 getDb()，第一次真正用到时才连库。
let _db = null;
function getDb() {
  if (!_db) _db = require('./db').db;
  return _db;
}

// ═══════════════════════════════════════════════════════════════════════════
// 管理员身份映射：密码 → 姓名
//
// 历史（2026-11-29）：去掉硬编码默认密码 'admin888'。原来 ADMIN_PASSWORD
//   缺省时兜底成 admin888，导致 .env 里改了管理员密码后 admin888 依然能登录
//   （admin530 这类短密码已在公网泄露半年）。
//
// 2026-12-09 改：不再写死三个人名。
//   老韩定的实际情况：班组长 2-3 人，1 号是大班组长，2/3 号顺延，可能更多。
//   原来写成
//     [ADMIN1_PASSWORD, '韩颖'], [ADMIN2_PASSWORD, '艾凌风'], [ADMIN3_PASSWORD, '胡鑫']
//   加第 4 个班组长必须改代码再重新构建镜像。现在改成按序号扫描环境变量，
//   加人只需在 .env 加两行：
//     ADMIN4_PASSWORD=xxxxxx
//     ADMIN4_NAME=某某
//   然后重启容器即可，不用碰代码。
//
// 向后兼容：ADMIN<n>_NAME 缺失时，回退去 staff 表按 rotation_order 找第 n 位
//   班组长（is_leader=1）。所以老 .env 只有 ADMIN1_PASSWORD/ADMIN2_PASSWORD/
//   ADMIN3_PASSWORD 也能正常用，姓名自动从数据库取。
// ═══════════════════════════════════════════════════════════════════════════

const MAX_ADMINS = 20;   // 扫描上限，防止有人写了超大序号拖慢启动

// 班组长轮转顺序：只从数据库读，不再硬编码人名。
// 排序依据依次为 rotation_order → roster_seq → id，保证结果稳定可复现。
// （原 LEADER_ROTATION 数组是 rotation_order 为 NULL 时的兜底，
//   线上三人的 rotation_order 都已设为 1/2/3，那条兜底路径从未执行过。）
function getLeaderNames() {
  try {
    return getDb().prepare(`
      SELECT COALESCE(real_name, name) AS nm
      FROM staff
      WHERE COALESCE(is_leader,0)=1
      ORDER BY CASE WHEN rotation_order IS NULL THEN 1 ELSE 0 END,
               rotation_order,
               COALESCE(roster_seq, 999),
               id
    `).all().map(r => r.nm).filter(Boolean);
  } catch (e) {
    // 首次启动表还没建好时不能崩，返回空数组即可
    console.error('[middleware] 读取班组长名单失败:', e.message);
    return [];
  }
}

/**
 * 构建 密码 → 姓名 映射。
 * 每次调用都重新读环境变量和数据库，所以改完 .env 重启即可生效。
 * 之所以做成函数而不是模块级常量：原来模块加载时就固化，改配置必须重启进程，
 * 现在 adminAuth 每次校验时取缓存版本，配合 invalidateAdminMap() 可热更新。
 */
function buildAdminMap() {
  const map = {};
  const leaders = getLeaderNames();

  for (let i = 1; i <= MAX_ADMINS; i++) {
    const pwd = process.env[`ADMIN${i}_PASSWORD`];
    if (!pwd) continue;                       // 空密码绝不入表（否则空密码可登录）

    // 姓名优先取显式配置，其次按序号回退到数据库里的第 i 位班组长
    const name = process.env[`ADMIN${i}_NAME`] || leaders[i - 1] || '';
    if (!name) {
      // 有密码但定位不到姓名：仍然收进映射，但标记出来便于排查。
      // 不直接丢弃，否则管理员会莫名其妙登不上却看不到原因。
      console.warn(`[middleware] ADMIN${i}_PASSWORD 已设置，但找不到对应姓名` +
        `（建议在 .env 补 ADMIN${i}_NAME），暂记为「管理员${i}」`);
      map[pwd] = `管理员${i}`;
      continue;
    }
    if (map[pwd]) {
      // 两个序号配了同一个密码：后者会覆盖前者，姓名归属会错乱
      console.warn(`[middleware] ADMIN${i}_PASSWORD 与前面的管理员密码重复，` +
        `姓名会记错，请在 .env 改成不同的密码`);
    }
    map[pwd] = name;
  }

  // 向后兼容：只剩 ADMIN_PASSWORD 一项的老配置，姓名取第一位班组长
  const legacy = process.env.ADMIN_PASSWORD;
  if (legacy && !map[legacy]) {
    map[legacy] = leaders[0] || '管理员';
  }

  return map;
}

// 缓存：避免每次请求都查库。invalidate 后下次访问重建。
let _cache = null;
function getAdminMap() {
  if (!_cache) _cache = buildAdminMap();
  return _cache;
}
function invalidateAdminMap() { _cache = null; }

function passwordToName(pwd) {
  if (!pwd) return null;
  return getAdminMap()[pwd] || null;
}

function adminAuth(req, res, next) {
  const pwd = req.headers['x-admin-password'] || req.query.password;
  const name = passwordToName(pwd);
  if (!name) return res.status(401).json({ error: '密码错误' });
  req.adminName = name;
  next();
}

// 培训计划编辑权限：管理员密码 或 教员身份
function workshopEditAuth(req, res, next) {
  const pwd = req.headers['x-admin-password'] || req.query.password;
  const name = passwordToName(pwd);
  if (name) { req.adminName = name; return next(); }
  const instructorId = req.headers['x-instructor-id'];
  if (instructorId) {
    const s = getDb().prepare('SELECT is_instructor, is_leader FROM staff WHERE id=?').get(instructorId);
    // 确认权限只给「教员」或「班组长」这个身份（老韩 2026-11-30 定）。
    // 普通乘务员不行——哪怕他在当日名单里。
    // 是否真的在**本次培训名单**内，由保存接口按 planId 逐场校验（这里拿不到 planId）。
    const inGroup = getDb().prepare('SELECT 1 FROM training_groups WHERE instructor_id=? LIMIT 1').get(instructorId);
    if (s?.is_instructor || s?.is_leader || inGroup) { req.instructorId = instructorId; return next(); }
  }
  return res.status(401).json({ error: '需要管理员密码或教员/班组长身份' });
}

// 延迟 prepare：模块加载时不碰数据库（同 getDb 的理由）。
// better-sqlite3 的 prepare 结果可以复用，所以缓存下来，不用每次重新编译 SQL。
let _logStmtCache = null;
function logAdmin(action, detail='', operator='admin') {
  try {
    if (!_logStmtCache) {
      _logStmtCache = getDb().prepare("INSERT INTO admin_logs (action, detail, operator) VALUES (?,?,?)");
    }
    _logStmtCache.run(action, String(detail), operator);
  } catch(e) {}
}

// 供测试和运维排查：列出当前识别到几个管理员（不暴露密码）
function _adminSummary() {
  const m = getAdminMap();
  return {
    count: Object.keys(m).length,
    names: Object.values(m),
    leaders: getLeaderNames(),
  };
}

module.exports = {
  adminAuth, workshopEditAuth, logAdmin,
  getAdminMap, passwordToName, invalidateAdminMap, getLeaderNames, _adminSummary,
  // 兼容旧导出：以前是常量，现在改成 getter，调用方写 _adminMap[pwd] 仍然可用
  get _adminMap() { return getAdminMap(); },
  // LEADER_ROTATION 已废弃，保留导出为空数组避免旧代码 require 报错
  LEADER_ROTATION: [],
};
