// ─── 休假 tab 的状态与操作（2026-11-28 从 AdminScreen 抽出）────────────────
//
// 这批和前面几个 hook 不同：它不只是 state，还带业务函数。
// 因为 loadLeavePending / loadWeekBatch / reviewLeave 直接读写这几个 state，
// 硬把 state 抽走、函数留原地，就得把一堆 setter 当参数传回来 —— 更乱。
//
// 一起搬的：
//   state    leavePending / leavePendLoading / weekBatch / weekLoading / weekAnchor
//            rejectModal / rejectReason
//   函数     loadWeekBatch / markReported / copyBatchText / loadLeavePending / reviewLeave
//
// 函数体逐字照搬原来的实现，只把 hdrs 从闭包改成入参。

import { useState } from 'react';
import { apiJson } from '../../shared.jsx';

export function useLeaveTab({ hdrs }) {
  const [leavePending, setLeavePending] = useState([]);
  const [leavePendLoading, setLeavePendLoading] = useState(false);

  // 周报批清单
  const [weekBatch, setWeekBatch] = useState(null);
  const [weekLoading, setWeekLoading] = useState(false);
  const [weekAnchor, setWeekAnchor] = useState('');   // 空=默认下周
  // 本周 / 下周 切换（老韩 2026-12-01：本周的紧急申请要能立刻看到，
  // 否则周四、周五排顶班得回首页日历翻）。'this' | 'next'
  const [weekView, setWeekView] = useState('this');

  // 驳回弹窗
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadWeekBatch = (week) => {
    setWeekLoading(true);
    const q = week ? `?week=${week}` : '';
    apiJson('/api/leave/week-batch' + q, { headers: hdrs() })
      .then(d => { if (d?.error) alert('加载失败：' + d.error); else setWeekBatch(d); })
      .catch(e => alert('加载失败：' + e))
      .finally(() => setWeekLoading(false));
  };

  // 本周一的日期字符串（本地时区，不用 toISOString，避免差一天）
  const mondayOfThisWeek = () => {
    const d = new Date();
    const day = (d.getDay() + 6) % 7;              // 周一=0
    d.setDate(d.getDate() - day);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };

  // 切换本周/下周。不传日期就按视图算：本周=本周一，下周=接口默认（不传 week）
  const switchWeekView = (view) => {
    setWeekView(view);
    setWeekAnchor('');
    loadWeekBatch(view === 'this' ? mondayOfThisWeek() : undefined);
  };

  const markReported = async () => {
    if (!weekBatch) return;
    if (!confirm(`确认「${weekBatch.week_start} ~ ${weekBatch.week_end}」已报车场组？\n本周已批准的休假会推进到「已报车场组」。`)) return;
    try {
      const r = await apiJson('/api/leave/week-batch/report', {
        method: 'POST', headers: hdrs(),
        body: JSON.stringify({ week_start: weekBatch.week_start }),
      });
      if (r?.error) alert('操作失败：' + r.error);
      else { alert(`已标记 ${r.reported_at}，推进 ${r.advanced} 条记录`); loadWeekBatch(weekAnchor || undefined); loadLeavePending(); }
    } catch (e) { alert('操作失败：' + e); }
  };

  const copyBatchText = async () => {
    if (!weekBatch?.text) return;
    try {
      await navigator.clipboard.writeText(weekBatch.text);
      alert('已复制，可直接粘贴到车场组群里');
    } catch (e) {
      // 兜底：选中文本让用户手动复制
      const ta = document.createElement('textarea');
      ta.value = weekBatch.text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); alert('已复制'); } catch (_) { alert('复制失败，请手动长按选择'); }
      document.body.removeChild(ta);
    }
  };

  const loadLeavePending = () => {
    setLeavePendLoading(true);
    apiJson('/api/leave/pending', { headers: hdrs() })
      .then(d => setLeavePending(d?.records || []))
      .catch(() => setLeavePending([]))
      .finally(() => setLeavePendLoading(false));
  };

  const reviewLeave = async (id, action, reason) => {
    try {
      const r = await apiJson(`/api/leave/${id}/review`, {
        method: 'POST', headers: hdrs(),
        body: JSON.stringify({ action, reason }),
      });
      if (r?.error) alert('操作失败：' + r.error);
      else { setRejectModal(null); setRejectReason(''); loadLeavePending(); }
    } catch (e) { alert('操作失败：' + e); }
  };

  return {
    leavePending, setLeavePending,
    leavePendLoading, setLeavePendLoading,
    weekBatch, setWeekBatch,
    weekLoading, setWeekLoading,
    weekAnchor, setWeekAnchor,
    weekView, switchWeekView,
    rejectModal, setRejectModal,
    rejectReason, setRejectReason,
    loadWeekBatch,
    markReported,
    copyBatchText,
    loadLeavePending,
    reviewLeave,
  };
}
