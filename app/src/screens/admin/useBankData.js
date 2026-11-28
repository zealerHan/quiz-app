// ─── 题库 tab 的数据状态与加载（2026-11-28 从 AdminScreen 抽出）────────────
//
// 分工：
//   useBankUI   → 纯 UI（折叠 / 弹窗 / 选项卡），不碰 fetch
//   useBankData（本文件）→ 数据状态 + 数据加载
//
// ## 抽出来的原因
//
// 原来 AdminScreen 第 188 行是一行 779 字符的 `if(tab==='banks'){...}`，
// 里面挤了 3 个请求 + 9 个 setter 串联，谁也看不清 bow 什么。
//
// ## 顺带修掉的问题：/api/settings 的请求位置错了
//
// 原来 /api/settings 挂在 `if(tab==='banks')` 里，
// 但 settings 只被 **设置 tab**（第 1374 行的考试模式开关）读取。
//
// 后果：进设置 tab 时 settings 是初始值 {}，
// `settings.exam_mode==='1'` 恒为 false → 开关永远显示「关」。
// 用户此时点开关，onClick 里基于空的 settings 算新值再 PUT，写回是错的。
// （2026-11-28 实测：后端真值 exam_mode="0"，页面显示灰 —— 看着对，是巧合。）
//
// 修法：把 /api/settings 挪到 tab==='settings' 自己加载。

import { useState, useEffect } from 'react';
import { apiJson } from '../../shared.jsx';

export function useBankData({ authed, tab, hdrs }) {
  const [banks, setBanks] = useState([]);            // 题库列表
  const [addQ, setAddQ] = useState({});              // 手动加题的草稿
  const [aiBankId, setAiBankId] = useState('');      // AI 出题选中的题库

  // 抽问题目（一整套班的配置）
  const [qPinned, setQPinned] = useState({ ids: [], scope: 'none', mode: 'emergency', count: 3, bank_id: null });
  const [qSelected, setQSelected] = useState([]);    // 手动选题选中的题
  const [pinScope, setPinScope] = useState('shift'); // 抽题范围
  const [pinFallback, setPinFallback] = useState(''); // 兜底题库
  const [pinCount, setPinCount] = useState(3);       // 抽几题
  const [pinMode, setPinMode] = useState('emergency'); // 抽题方式
  const [pinRandomBankId, setPinRandomBankId] = useState(null);
  const [checkedBankIds, setCheckedBankIds] = useState([]);
  const [multiBankIds, setMultiBankIds] = useState([]);

  useEffect(() => {
    if (!authed || tab !== 'banks') return;
    apiJson('/api/banks', { headers: hdrs() })
      .then(d => {
        setBanks(d);
        if (d.length > 0) {
          setAiBankId(String(d[0].id));
          setPinFallback(String(d[0].id));
        }
        const manualBank = d.find(b => b.name === '人工提问');
        if (manualBank) setAddQ(q => ({ ...q, bank_id: String(manualBank.id) }));
      })
      .catch(() => {});

    apiJson('/api/admin/pinned-questions', { headers: hdrs() })
      .then(d => {
        setQPinned(d);
        setQSelected(d.ids || []);
        setPinScope(d.scope === 'none' ? 'shift' : d.scope);
        setPinFallback(d.bank_fallback_id ? String(d.bank_fallback_id) : '');
        setPinCount(d.count || 3);
        setPinMode(d.bank_ids?.length > 0 ? 'manual' : (d.mode || 'emergency'));
        setPinRandomBankId(d.bank_id || null);
        setCheckedBankIds(d.bank_ids || []);
        setMultiBankIds(d.bank_ids || []);
      })
      .catch(() => {});
  }, [tab, authed]);

  return {
    banks, setBanks,
    addQ, setAddQ,
    aiBankId, setAiBankId,
    qPinned, setQPinned,
    qSelected, setQSelected,
    pinScope, setPinScope,
    pinFallback, setPinFallback,
    pinCount, setPinCount,
    pinMode, setPinMode,
    pinRandomBankId, setPinRandomBankId,
    checkedBankIds, setCheckedBankIds,
    multiBankIds, setMultiBankIds,
  };
}
