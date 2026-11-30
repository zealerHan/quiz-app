// src/screens/workshop/useTrainPlan.js
//
// 培训计划的数据加载与写入（从 WorkshopScreen.jsx 抽离，2026-11-29 第二轮）
//
// ─── 抽离范围 ──────────────────────────────────────────────────
// state（4 个）：
//   month      当前查看月份 YYYY-MM
//   plan       当月培训计划（整棵树：plans / groups / fixedStaff / allStaff / leaderStaff）
//   myStatus   我的培训任务状态
//   loading    加载中
//
// 函数（6 个）：
//   load(m)        拉数据
//   patchRow       改单个计划的字段（培训方式、小组等）
//   saveSettings   保存月度设置（安全日、起始小组、起始班组长）
//   regenerate     重新生成整月计划
//   shiftMonth     上/下月
//   logNow         生成变更日志前缀
//
// ─── 为什么这些能一起抽 ──────────────────────────────────────────
// 核心是「plan 的读写 + 改完之后重新拉」。patchRow / saveSettings /
// regenerate 三者结尾都是 load(month)，它们和 load 是一体的。
// plan 在主文件里被引用 86 次，但几乎全是读取（渲染计划表），
// setPlan 只有一处 —— 这正是抽 hook 的最佳形状：数据流集中、消费分散。
//
// ─── 依赖 ──────────────────────────────────────────────────────
// 传入：user（要工号查我的状态）、adminPwd（写权限头）、
//       isInstructor（教员身份）、ensurePwd（写操作前的密码确认）
// 不依赖 UI 层的任何东西（弹窗、展开状态都留在主文件）

import { useState, useEffect, useCallback } from 'react';
import { api, apiJson } from '../../shared.jsx';

/** 当月第一天，YYYY-MM */
export function defaultMonth() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }).slice(0, 7);
}

export default function useTrainPlan({ user, adminPwd, isInstructor, ensurePwd }) {
  const [month, setMonth] = useState(defaultMonth);
  const [plan, setPlan] = useState(null);
  const [myStatus, setMyStatus] = useState([]);
  const [loading, setLoading] = useState(true);

  /** 写入请求头（管理员密码优先，其次教员 id） */
  const hdrs = useCallback(() => {
    const h = { 'Content-Type': 'application/json' };
    if (adminPwd) h['x-admin-password'] = adminPwd;
    if (isInstructor && !adminPwd) h['x-instructor-id'] = String(user?.staffId);
    return h;
  }, [adminPwd, isInstructor, user]);

  /** 拉取指定月份的培训计划 + 我的任务状态 */
  const load = useCallback(async (m) => {
    setLoading(true);
    const [d, st] = await Promise.all([
      apiJson(`/api/workshop/training-plan?month=${m}`).catch(() => null),
      user ? apiJson(`/api/workshop/my-status?month=${m}&staff_id=${user.staffId}`).catch(() => []) : Promise.resolve([]),
    ]);
    if (d) setPlan(d);
    setMyStatus(st || []);
    setLoading(false);
  }, [user]);

  // 月份变化就重新拉
  useEffect(() => { load(month); }, [month, load]);

  /** 生成变更日志前缀：日期 时间 操作人 */
  const logNow = () => {
    const tz = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }));
    const pad = n => String(n).padStart(2, '0');
    return `${tz.getFullYear()}/${pad(tz.getMonth() + 1)}/${pad(tz.getDate())} ${pad(tz.getHours())}:${pad(tz.getMinutes())} ${user?.name || 'admin'}`;
  };

  /**
   * 通用保存单字段变更
   * @param {string} logEntry 变更日志，会写进计划的历史记录
   */
  const patchRow = async (planId, changes, logEntry, { onAfter } = {}) => {
    if (!ensurePwd()) return;
    await api(`/api/admin/training-plan/${planId}`, {
      method: 'PUT',
      headers: hdrs(),
      body: JSON.stringify({ ...changes, log_entry: logEntry || undefined }),
    });
    if (onAfter) onAfter(planId);
    load(month);
  };

  /** 保存月度设置（安全日 / 起始小组 / 起始班组长） */
  const saveSettings = async ({ safety_date, start_group_id, start_leader_idx }) => {
    if (!ensurePwd()) return false;
    await api('/api/admin/training-plan/settings', {
      method: 'PUT',
      headers: hdrs(),
      body: JSON.stringify({ month, safety_date, start_group_id, start_leader_idx }),
    });
    load(month);
    return true;
  };

  /** 重新生成整月计划（已有修改会丢失，调用方负责先确认） */
  const regenerate = async () => {
    if (!ensurePwd()) return;
    await api('/api/admin/training-plan/regenerate', {
      method: 'POST',
      headers: hdrs(),
      body: JSON.stringify({ month }),
    });
    load(month);
  };

  /** 上/下月。delta = -1 上个月，+1 下个月 */
  const shiftMonth = (delta) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  return {
    month, setMonth, plan, setPlan, myStatus, setMyStatus, loading, setLoading,
    load, patchRow, saveSettings, regenerate, shiftMonth, logNow, hdrs,
  };
}
