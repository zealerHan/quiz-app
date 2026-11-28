// ─── 题库 tab 的纯 UI 状态（2026-11-28 从 AdminScreen 抽出）────────────────
//
// 13 个「只碰渲染、不参与任何 fetch / useEffect」的状态：折叠开关、弹窗开关、
// 选项切换。和 useBankData 分开，是因为两者的失效方式不一样 ——
// UI 状态错了只是界面不对，数据状态错了会写到后端。
//
// ⚠ 刻意没抽的（它们碰数据，见 useBankData.js）：
//   banks / addQ / aiBankId / qPinned / qSelected / pinScope / pinFallback /
//   pinCount / pinMode / pinRandomBankId / checkedBankIds / multiBankIds

import { useState } from 'react';

export function useBankUI() {
  // ── 折叠 / 展开（4 个）──
  const [bankExpanded, setBankExpanded] = useState({});            // 题库展开状态 {id: bool}
  const [manualPickExpanded, setManualPickExpanded] = useState({}); // 手动选题：题库展开状态 {id: bool}
  const [bankSectionOpen, setBankSectionOpen] = useState({});      // 题库区块展开状态 {id: bool}
  const [bankSubTab, setBankSubTab] = useState('quiz');            // 'quiz' | 'manage'

  // ── 弹窗（5 个）──
  const [pinSaveModal, setPinSaveModal] = useState(false);
  const [editQModal, setEditQModal] = useState(null);              // null | question
  const [renamingBank, setRenamingBank] = useState(null);          // null | {id, name}
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinCancelModal, setPinCancelModal] = useState(false);

  // ── 选项切换（4 个）──
  const [addMode, setAddMode] = useState(null);                    // null | 'media' | 'manual' | 'excel'
  const [quizCat, setQuizCat] = useState(null);                    // 新版选题来源分类
  const [quizBankId, setQuizBankId] = useState(null);              // null=整类随机, '<id>'=指定题库
  const [bankQsCache, setBankQsCache] = useState({});              // 题库题目缓存 {id: [q...]}

  return {
    bankExpanded, setBankExpanded,
    manualPickExpanded, setManualPickExpanded,
    bankSectionOpen, setBankSectionOpen,
    bankSubTab, setBankSubTab,
    pinSaveModal, setPinSaveModal,
    editQModal, setEditQModal,
    renamingBank, setRenamingBank,
    pinFormOpen, setPinFormOpen,
    pinCancelModal, setPinCancelModal,
    addMode, setAddMode,
    quizCat, setQuizCat,
    quizBankId, setQuizBankId,
    bankQsCache, setBankQsCache,
  };
}
