// ─── 休假模块 API（2026-11-30 拆分后的转发层）────────────────────────
//
// 原来这里是 2517 行的单文件。现在按业务拆到 server/leave/ 下：
//   common.js          公共工具
//   route-quota.js     额度与权益
//   route-apply.js     申报流程
//   route-shift.js     班表查询
//   route-notify.js    通知推送
//   route-relief.js    顶班与报表
//
// 保留这个文件是为了让 server/index.js 的挂载点（require('./routes/leave')）
// 不用改。真正的路由定义都在 server/leave/ 下。
//
// 鉴权约定（2026-11-23 加固，未变）：
//   · 前端登录后把 staffId 存 localStorage，请求时放 x-staff-id 头
//   · /api/leave/my、/api/leave/summary 只认该头，**忽略 query 传参**，
//     防止改 URL 参数查别人
//   · /api/leave/all 是全员数据，必须管理员密码

module.exports = require('../leave');
