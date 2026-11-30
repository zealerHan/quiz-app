// server/leave/index.js
//
// 休假模块路由汇总（2026-11-30 拆分后）
//
// ─── 为什么保留这个 index ────────────────────────────────────
// server/index.js 里挂载的是 require('./routes/leave')，
// 保留 routes/leave.js 作转发层，挂载点不用改，改动面最小。
//
// ─── 文件分工 ──────────────────────────────────────────────
//   common.js          公共工具（时间/工号/额度/申报窗口/通知/报表文本）
//   route-quota.js     额度与权益：摘要、我的额度、权益增删改查、全员总览
//   route-apply.js     申报流程：预览、申请、审批、撤销、补录、改删记录
//   route-shift.js     班表查询：两周班表、日期范围班次
//   route-notify.js    通知推送：下周名单、周二确认、催报、窗口关闭
//   route-relief.js    顶班与报表：标记对接、整周全景、周批清单、导出
//
// 拆之前是单个 2517 行的文件。拆分过程中用 scripts/verify-split.js
// 做过一致性比对（路由清单、函数行为、接口响应三者都要一致）。

const express = require('express');
const router = express.Router();

// 顺序不影响结果（Express 按路径匹配，各文件路径互不冲突），
// 但按业务先后排：先查额度 → 再申报 → 再看班表 → 再通知 → 最后顶班报表
router.use(require('./route-quota'));
router.use(require('./route-apply'));
router.use(require('./route-shift'));
router.use(require('./route-notify'));
router.use(require('./route-relief'));

module.exports = router;
