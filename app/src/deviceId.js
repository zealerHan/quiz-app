/* ─── 设备指纹（2026-11-29 从 App.jsx 抽出）────────────────────────────
 *
 * 给「登录留痕 / 答题留痕」用。目的不是精确识别设备（伪造很容易），
 * 而是让同一台手机有个稳定标识 —— 班长能看出「同一个人今天用了
 * 两台不同手机答题」。
 *
 * 存 localStorage，换浏览器/清缓存会变，这是已知局限，不影响用途。
 *
 * 抽成共享模块的原因：App.jsx（登录）和 QuizScreen（开考）都要用。
 * 拆 QuizScreen 时它是 App.jsx 顶层函数，漏搬导致线上白屏一次。
 * ──────────────────────────────────────────────────────────────────── */

export function getDeviceId() {
  try {
    let v = localStorage.getItem('quiz_device_id');
    if (!v) {
      v = (crypto.randomUUID ? crypto.randomUUID() : 'dev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));
      localStorage.setItem('quiz_device_id', v);
    }
    return v;
  } catch (_) { return ''; }
}
