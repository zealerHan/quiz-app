// src/screens/workshop/usePhotoAlbum.js
//
// 培训照片相关状态与操作（从 WorkshopScreen.jsx 抽离，2026-11-29）
//
// ─── 依赖梳理（抽之前逐个确认过）─────────────────────────────────
// 本 hook 管理的 state（原 WorkshopScreen 中的 9 个）：
//   photoAlbum      相册弹窗  {photos:[], loading}
//   lightbox        全屏看图  {photos:[], index}
//   photoModal      单个计划的照片弹窗
//   uploadQueue     后台上传进度队列
//   albumWatermark  是否加水印
//   albumLocation   水印地点文字
//   albumLocLoading 定位中
//   albumDate       水印日期（默认今天）
//   albumFileRef / albumCameraRef  两个隐藏 file input 的 ref
//
// 需要外部传入（3 个）：
//   plan       当月培训计划（上传时要按日期找对应 planId）
//   adminPwd   管理员密码（权限头）
//   user       当前用户（教员身份走 x-instructor-id）
//
// 搬进来的纯函数：compressImage / addWatermark
//   —— 它们没用到任何组件 state，本来就是纯工具，放在这里更合适
//
// ─── 为什么这么抽 ──────────────────────────────────────────────
// 原来这 9 个 state 和 25 个培训计划 state 混在一个函数里，
// 改「照片水印」要在 2200 行里翻。抽出来后照片相关的都在这个文件，
// 主文件只剩一行 const photo = usePhotoAlbum({plan, adminPwd, user})。

import { useState, useRef } from 'react';
import { apiJson } from '../../shared.jsx';

// ─── 纯工具函数 ────────────────────────────────────────────────

/** 压缩图片，返回 Blob。失败时回退原文件，不阻断上传 */
export function compressImage(file, maxW = 800, quality = 0.62) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => resolve(blob || file), 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

/** 给图片打水印（Canvas），返回 Blob。toBlob 失败时回退原图 */
export function addWatermark(file, locationText, customDate) {
  return new Promise(resolve => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      // 水印文字：用选定日期 + 当前时间
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const datePart = customDate
        ? customDate.replace(/-/g, '.') // "2026-04-15" → "2026.04.15"
        : `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}`;
      const dateStr = `${datePart}，${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const locStr = `地点：${locationText || '未知地点'}`;
      const lines = [dateStr, locStr];
      const fontSize = Math.max(16, Math.round(canvas.width * 0.026));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textBaseline = 'bottom';
      const padding = Math.round(fontSize * 0.5);
      const lineH = Math.round(fontSize * 1.4);
      const maxW = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
      const boxW = maxW + padding * 2;
      const boxH = lines.length * lineH + padding;
      // 左下角
      const x = padding;
      const y = canvas.height - boxH - padding;
      // 半透明背景（更透明）
      ctx.fillStyle = 'rgba(0,0,0,0.32)';   // Canvas 不支持 CSS 变量，必须用标准颜色值
      ctx.beginPath();
      // roundRect 需 Chrome 99+，钉钉内置 webview 版本不可控，缺少时退化为直角矩形
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x - 2, y - 2, boxW + 4, boxH + 4, 6);
      } else {
        ctx.rect(x - 2, y - 2, boxW + 4, boxH + 4);
      }
      ctx.fill();
      // 白色文字
      lines.forEach((line, i) => {
        ctx.fillStyle = '#ffffff';             // 同上，原意白字
        ctx.fillText(line, x + padding, y + padding + (i + 1) * lineH);
      });
      // toBlob 可能返回 null（内存不足等），此时回退原图，避免上传空文件
      try {
        canvas.toBlob(blob => resolve(blob || file), 'image/jpeg', 0.88);
      } catch (e) {
        resolve(file);
      }
    };
    img.onerror = () => resolve(file);
    img.src = url;
  });
}

// ─── hook ─────────────────────────────────────────────────────

/**
 * @param {object} args
 * @param {object|null} args.plan      当月培训计划（含 .plans 数组）
 * @param {string} args.adminPwd       管理员密码
 * @param {object} args.user           当前用户
 */
export default function usePhotoAlbum({ plan, adminPwd, user }) {
  const [photoAlbum, setPhotoAlbum] = useState(null);   // null | {photos:[],loading:false}
  const [lightbox, setLightbox] = useState(null);       // null | {photos:[],index:number}
  const [photoModal, setPhotoModal] = useState(null);
  const [uploadQueue, setUploadQueue] = useState([]);   // [{id, planId, filename, status}]
  const [albumWatermark, setAlbumWatermark] = useState(true);
  const [albumLocation, setAlbumLocation] = useState('');
  const [albumLocLoading, setAlbumLocLoading] = useState(false);
  const [albumDate, setAlbumDate] = useState(
    () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
  );
  const albumFileRef = useRef(null);
  const albumCameraRef = useRef(null);

  const isInstructor = !!(user?.isInstructor);

  /** 上传权限头（管理员密码优先，其次教员 id） */
  const authHeaders = () => {
    const headers = {};
    if (adminPwd) headers['x-admin-password'] = adminPwd;
    if (isInstructor && !adminPwd) headers['x-instructor-id'] = String(user.staffId);
    return headers;
  };

  /** 重新拉取全部照片并刷新相册（若相册开着） */
  const refreshAlbum = async () => {
    const photos = await apiJson('/api/workshop/photos').catch(() => []);
    setPhotoAlbum(prev => prev ? { ...prev, photos: Array.isArray(photos) ? photos : [] } : prev);
  };

  /**
   * 上传一个文件到指定 planId（不压缩，调用方已处理好 blob）
   * 后台异步执行，UI 立即返回 —— uploadQueue 里能看到进度
   */
  const uploadBlob = (blob, planId, name) => {
    const qid = Date.now();
    setUploadQueue(q => [...q, { id: qid, planId, filename: name, status: 'uploading' }]);
    (async () => {
      try {
        const fd = new FormData();
        fd.append('photo', blob, name);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        let r = null;
        try {
          const resp = await fetch(`/api/workshop/training-plan/${planId}/photos`, {
            method: 'POST',
            headers: authHeaders(),
            body: fd,
            signal: controller.signal,
          });
          r = await resp.json();
        } finally { clearTimeout(timer); }

        if (r?.ok) {
          setUploadQueue(q => q.map(x => x.id === qid
            ? { ...x, status: 'done', serverFilename: r.filename } : x));
          // 相册开着就刷新
          setPhotoAlbum(prev => {
            if (prev) {
              apiJson('/api/workshop/photos').then(photos => {
                setPhotoAlbum(p2 => p2 ? { ...p2, photos: Array.isArray(photos) ? photos : [] } : p2);
              });
            }
            return prev;
          });
          // 3 秒后从队列里移除，让「✓新」标记短暂可见
          setTimeout(() => setUploadQueue(q => q.filter(x => x.id !== qid)), 3000);
        } else {
          setUploadQueue(q => q.map(x => x.id === qid ? { ...x, status: 'error' } : x));
        }
      } catch (e) {
        setUploadQueue(q => q.map(x => x.id === qid ? { ...x, status: 'error' } : x));
      }
    })();
  };

  /**
   * 相册里的「拍照 / 导入图片」—— 会压缩 + 打水印再上传
   * 目标计划：优先用选定日期那天的，没有就找最接近的一天（允许后补照片）
   */
  const albumUploadFile = async (file) => {
    const targetDate = albumDate;
    let planId = null;
    if (plan?.plans) {
      const exact = plan.plans.find(p => p.shift_date === targetDate && p.plan_type !== '轮空');
      if (exact) planId = exact.id;
      if (!planId) {
        // 找日期最接近的计划
        const valid = plan.plans
          .filter(p => p.plan_type !== '轮空')
          .sort((a, b) => Math.abs(new Date(a.shift_date) - new Date(targetDate))
            - Math.abs(new Date(b.shift_date) - new Date(targetDate)));
        if (valid.length) planId = valid[0].id;
      }
    }
    if (!planId) { alert('未找到可关联的培训计划'); return; }

    if (albumWatermark) {
      // 直接读 albumLocation。原来这里有个 locationRef 兜底，但它是用
      // useEffect 同步的，同一个渲染周期内值和 albumLocation 完全一致，
      // 属于冗余。真要在异步里避免闭包读到旧值，得用 ref 且同步写入，
      // 而原代码并没有做到（定位时只 setState 不写 ref），所以简化掉。
      const locText = albumLocation || '未知地点';
      // 先压缩再打水印，避免在原始大图上操作
      const compressed = await compressImage(file);
      const watermarked = await addWatermark(compressed, locText, targetDate);
      const out = new File([watermarked], file.name || 'photo.jpg', { type: 'image/jpeg' });
      // 已经压缩过，直接上传（跳过二次压缩）
      uploadBlob(out, planId, out.name);
      return;
    }
    // 不加水印：压缩后上传
    const blob = await compressImage(file);
    uploadBlob(blob, planId, (file.name || 'photo.jpg').replace(/\.[^.]+$/, '.jpg'));
  };

  /** 按经纬度粗略判断在哪个场地（工人村 / 青菱） */
  const albumGeolocate = () => {
    if (!navigator.geolocation) return;
    setAlbumLocLoading(true);
    navigator.geolocation.getCurrentPosition(pos => {
      setAlbumLocLoading(false);
      // 简单按经纬度判断两个地点
      // 工人村车辆段：约 114.30, 30.52；青菱车场：约 114.20, 30.46（示意值，实际靠用户手动修正）
      const { latitude: lat, longitude: lng } = pos.coords;
      const dist = (a, b, c, d) => Math.sqrt((a - c) ** 2 + (b - d) ** 2);
      const dGongren = dist(lat, lng, 30.52, 114.30);
      const dQingling = dist(lat, lng, 30.46, 114.20);
      setAlbumLocation(dGongren < dQingling ? '工人村车辆段' : '青菱车场');
    }, () => setAlbumLocLoading(false), { timeout: 8000 });
  };

  return {
    // state
    photoAlbum, lightbox, photoModal, uploadQueue,
    albumWatermark, albumLocation, albumLocLoading, albumDate,
    // setters
    setPhotoAlbum, setLightbox, setPhotoModal, setUploadQueue,
    setAlbumWatermark, setAlbumLocation, setAlbumLocLoading, setAlbumDate,
    // refs
    albumFileRef, albumCameraRef,
    // actions
    albumUploadFile, albumGeolocate, refreshAlbum,
  };
}
