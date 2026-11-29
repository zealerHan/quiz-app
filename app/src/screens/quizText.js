/* ─── 答题文本比对工具（2026-11-29）────────────────────────────────────
 *
 * 从 QuizScreen 抽出，供 QuizScreen（录音/编辑）与 QuizFeedback（结果展示）
 * 共用。原本两边各拷一份，逐字相同 —— 但改一处忘另一处就会让
 * 「答题时看到的」和「评分时算的」不一致，所以收成单一来源。
 *
 * 这两个函数是业务核心：
 *   splitToItems  把一段话拆成可逐条对比的要点
 *   hasOverlap    判断学生说的某条是否覆盖了标准答案里的某个关键词
 * 逻辑一行都不能改。
 * ──────────────────────────────────────────────────────────────────── */

// 圈号常量（①-⑩）：QuizScreen 的作答列表和 QuizFeedback 的对比列表都要用。
// 2026-11-29 修：抽出 QuizFeedback 时它仍引用这个常量，但既没 import 也没定义，
// 导致「答完第1题进反馈页」必崩 —— 线上表现为「页面出了点问题」。
export const CIRCLE_NUMS = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩'];

export function splitToItems(text) {
  if (!text?.trim()) return [];
  // ① 分号分隔的编号步骤："1.xxx；2.xxx"
  if (/[；;]/.test(text)) {
    const segs = text.split(/[；;]/).map(s=>s.replace(/^\d{1,2}[.、。]\s*/,'').trim()).filter(Boolean);
    if (segs.length > 1) return segs.slice(0,10);
  }
  // ② 内联编号分割："1.xxx2.xxx" 或 "①xxx②xxx"
  const numParts = text.split(/(?=\d{1,2}[.、]|[①②③④⑤⑥⑦⑧⑨⑩])/u)
    .map(s=>s.replace(/^\d{1,2}[.、]|^[①②③④⑤⑥⑦⑧⑨⑩]/,'').trim()).filter(Boolean);
  if (numParts.length > 1) return numParts.slice(0,10);
  // ③ 按句末标点拆，再按逗号拆超长段
  const sentenceParts = text.split(/[。！？\n]+/).map(s=>s.trim()).filter(Boolean);
  const result = [];
  for (const part of sentenceParts) {
    if (part.length <= 50) { result.push(part); continue; }
    const subs = part.split(/[，,]+/).map(s=>s.trim()).filter(Boolean);
    let buf = '';
    for (const sub of subs) {
      if (!buf) { buf = sub; }
      else if (buf.length + sub.length + 1 <= 50) { buf += '，' + sub; }
      else { result.push(buf); buf = sub; }
    }
    if (buf) result.push(buf);
  }
  return result.filter(s=>s.length>0);
}

export function hasOverlap(item, points) {
  if (!points?.length || !item) return false;
  return points.some(p => {
    const key = p.replace(/[，。！？、\s]/g,'').slice(0,4);
    return key.length >= 2 && item.includes(key);
  });
}
