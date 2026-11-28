// ─── 其余几个小 tab 的数据状态（2026-11-28 从 AdminScreen 抽出）────────────
//
// 这几个 tab 各自只有 1-3 个状态，单独建 hook 反而更碎，合在一起：
//
//   members        人员 tab    列表
//   selectedMember 人员 tab    点开的是谁（id）
//   memberDetail   人员 tab    详情接口返回
//   settings       设置 tab    考试模式开关等
//   qr             扫码 tab    二维码地址
//   logs           日志 tab    操作日志
//   devices        设备 tab    登录/答题设备留痕
//   wallPosts      留言 tab    （SHOW_WALL=false 时不会请求）
//   wallLoaded     留言 tab    加载完成标记
//
// 加载方式不变，只是按 tab 分开：
//   members / qr / logs / devices / settings / wall 各在自己的 tab 激活时请求一次
//   memberDetail 由 loadMemberDetail(id) 主动触发（点人员卡片时）

import { useState, useEffect } from 'react';
import { apiJson } from '../../shared.jsx';
import { SHOW_WALL } from '../../shared.jsx';

export function useMiscTabs({ authed, tab, hdrs }) {
  const [members, setMembers] = useState([]);
  const [selectedMember, setSelectedMember] = useState(null);
  const [memberDetail, setMemberDetail] = useState(null);
  const [settings, setSettings] = useState({});
  const [qr, setQr] = useState(null);
  const [logs, setLogs] = useState([]);
  const [devices, setDevices] = useState(null);   // 登录/答题设备留痕
  const [wallPosts, setWallPosts] = useState([]);
  const [wallLoaded, setWallLoaded] = useState(false);

  useEffect(() => {
    if (!authed) return;
    if (tab === 'members') apiJson('/api/admin/members', { headers: hdrs() }).then(setMembers).catch(() => {});
    // settings 只有设置 tab 用（考试模式开关），2026-11-28 从 banks 分支挪到这里
    if (tab === 'settings') apiJson('/api/settings', { headers: hdrs() }).then(setSettings).catch(() => {});
    if (tab === 'qr') apiJson('/api/qrcode').then(setQr).catch(() => {});
    if (tab === 'logs') apiJson('/api/admin/logs', { headers: hdrs() }).then(setLogs).catch(() => {});
    if (tab === 'devices') apiJson('/api/admin/login-devices?days=7', { headers: hdrs() }).then(setDevices).catch(() => {});
    if (SHOW_WALL && tab === 'wall') {
      apiJson('/api/wall/admin/posts', { headers: hdrs() })
        .then(d => { setWallPosts(d?.posts || []); setWallLoaded(true); })
        .catch(() => { setWallPosts([]); setWallLoaded(true); });
    }
  }, [tab, authed]);

  const loadMemberDetail = async (id) => {
    setSelectedMember(id);
    const d = await apiJson(`/api/admin/member/${id}`, { headers: hdrs() }).catch(() => null);
    setMemberDetail(d);
  };

  return {
    members, setMembers,
    selectedMember, setSelectedMember,
    memberDetail, setMemberDetail,
    settings, setSettings,
    qr, setQr,
    logs, setLogs,
    devices, setDevices,
    wallPosts, setWallPosts,
    wallLoaded, setWallLoaded,
    loadMemberDetail,
  };
}
