// src/screens/workshop/PhotoLightbox.jsx
//
// 培训照片大图查看器（从 WorkshopScreen.jsx 第 2164-2216 行拆出，2026-11-29）
//
// 依赖分析（拆之前逐个确认过）：
//   state:   lightbox（{photos:[], index:number}）、setLightbox
//   外部:    无 —— 不调 API、不用 user、不用 plan
//   受控:    完全受控组件，自己只管翻页，数据由父组件给
//
// 为什么先拆它：53 行、零外部依赖、逻辑自包含，是弹窗区里最安全的一个。
// 拆它的意义是验证「从 2246 行单文件往外切组件」这条路走得通，
// 再按同样方法处理剩下 10 个弹窗。

export default function PhotoLightbox({ lightbox, setLightbox }) {
  if (!lightbox) return null;

  const ph = lightbox.photos[lightbox.index];
  const total = lightbox.photos.length;

  const goPrev = e => {
    e.stopPropagation();
    setLightbox(l => ({ ...l, index: (l.index - 1 + total) % total }));
  };
  const goNext = e => {
    e.stopPropagation();
    setLightbox(l => ({ ...l, index: (l.index + 1) % total }));
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--p-black-00-a97)', zIndex: 300, display: 'flex', flexDirection: 'column' }} onClick={() => setLightbox(null)}>
      {/* 顶栏 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
        <div style={{ color: 'var(--muted)', fontSize: 12 }}>{lightbox.index + 1} / {total}</div>
        <a href={ph.url} download={ph.filename}
          style={{ fontSize: 11, padding: '5px 12px', borderRadius: 6, border: '1px solid var(--p-blue-60-a50)', background: 'var(--p-blue-60-a12)', color: 'var(--p-blue-68)', textDecoration: 'none', fontWeight: 600 }}
          onClick={e => e.stopPropagation()}>
          ⬇ 下载
        </a>
        <button onClick={() => setLightbox(null)} style={{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: 22, cursor: 'pointer', padding: 0 }}>×</button>
      </div>
      {/* 图片区 */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
        {total > 1 && <button onClick={goPrev} style={{ position: 'absolute', left: 8, zIndex: 1, background: 'var(--p-black-00-a50)', border: '1px solid var(--border)', borderRadius: '50%', width: 36, height: 36, color: 'var(--text)', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>}
        <img src={ph.url} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 4 }} />
        {total > 1 && <button onClick={goNext} style={{ position: 'absolute', right: 8, zIndex: 1, background: 'var(--p-black-00-a50)', border: '1px solid var(--border)', borderRadius: '50%', width: 36, height: 36, color: 'var(--text)', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>}
      </div>
      {/* 底部信息 */}
      <div style={{ padding: '8px 14px', color: 'var(--muted)', fontSize: 11, textAlign: 'center', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
        {ph.plan_date} {ph.plan_type && `· ${ph.plan_type}`} {ph.group_name && `· ${ph.group_name}`}
      </div>
    </div>
  );
}
