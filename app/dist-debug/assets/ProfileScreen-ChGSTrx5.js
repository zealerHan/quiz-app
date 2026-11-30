import { r as reactExports, a as apiJson, j as jsxRuntimeExports, M as MiniBar, B as Badge } from "./index-Bk7b390u.js";
function ProfileScreen({ user, onBack }) {
  var _a, _b, _c, _d, _e;
  const [d, setD] = reactExports.useState(null);
  const [aiAnalysis, setAiAnalysis] = reactExports.useState("");
  const [aiLoading, setAiLoading] = reactExports.useState(false);
  reactExports.useEffect(() => {
    apiJson(`/api/me/${user.staffId}`).then(setD).catch(() => setD({}));
  }, []);
  const loadAiAnalysis = async (data) => {
    var _a2, _b2, _c2, _d2;
    if (aiLoading || aiAnalysis) return;
    setAiLoading(true);
    try {
      const catText = (data.catScores || []).map((c) => `${c.category}：${c.avg}分`).join("、");
      const weakText = (data.weakCats || []).map((c) => c.category).join("、");
      const trendText = (data.trend || []).map((t) => t.score).join(",");
      const prompt = `你是一位地铁乘务培训教练。以下是学员${user.name}的答题数据：
答题天数：${((_a2 = data.stats) == null ? void 0 : _a2.total_days) || 0}天，平均分：${((_b2 = data.stats) == null ? void 0 : _b2.avg_score) || 0}分，连续答题：${data.streak || 0}天
各类题得分：${catText || "暂无"}
薄弱科目：${weakText || "暂无"}
近期得分趋势（从早到晚）：${trendText || "暂无"}
请用100字以内给出个性化训练建议，语气专业但亲切，重点指出最需要加强的方向，结尾给一句鼓励。不要用markdown格式。`;
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 300, messages: [{ role: "user", content: prompt }] })
      });
      const json = await resp.json();
      setAiAnalysis(((_d2 = (_c2 = json.content) == null ? void 0 : _c2[0]) == null ? void 0 : _d2.text) || "暂时无法生成分析");
    } catch (e) {
      setAiAnalysis("AI分析暂时不可用");
    } finally {
      setAiLoading(false);
    }
  };
  if (!d) return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "var(--bg)", flexDirection: "column", gap: 16 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { background: "none", border: "none", color: "var(--blue)", fontSize: 14, cursor: "pointer", fontFamily: "var(--font)" }, children: "← 返回" })
  ] });
  const avg = ((_a = d.stats) == null ? void 0 : _a.avg_score) || 0;
  const cats = d.catScores || [];
  const maxCat = cats.length ? cats.reduce((a, b) => a.avg > b.avg ? a : b) : null;
  const minCat = cats.length ? cats.reduce((a, b) => a.avg < b.avg ? a : b) : null;
  const trendData = (d.trend || []).map((t) => t.score);
  const trendUp = trendData.length >= 2 && trendData[trendData.length - 1] > trendData[0];
  const RadarChart = ({ cats: cats2 }) => {
    if (!cats2 || cats2.length < 3) return null;
    const cx = 110, cy = 110, r = 80, n = cats2.length;
    const angle = (i) => i / n * 2 * Math.PI - Math.PI / 2;
    const pt = (i, val) => {
      const ratio = Math.min(val, 100) / 100;
      return [cx + r * ratio * Math.cos(angle(i)), cy + r * ratio * Math.sin(angle(i))];
    };
    const gridPts = (ratio) => cats2.map((_, i) => {
      const [x, y] = [cx + r * ratio * Math.cos(angle(i)), cy + r * ratio * Math.sin(angle(i))];
      return `${x},${y}`;
    }).join(" ");
    const dataPts = cats2.map((_, i) => pt(i, cats2[i].avg)).map(([x, y]) => `${x},${y}`).join(" ");
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("svg", { width: 220, height: 220, style: { display: "block", margin: "0 auto" }, children: [
      [0.25, 0.5, 0.75, 1].map((ratio) => /* @__PURE__ */ jsxRuntimeExports.jsx("polygon", { points: gridPts(ratio), fill: "none", stroke: "var(--p-blue-60-a15)", strokeWidth: "1" }, ratio)),
      cats2.map((_, i) => {
        const [x, y] = [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))];
        return /* @__PURE__ */ jsxRuntimeExports.jsx("line", { x1: cx, y1: cy, x2: x, y2: y, stroke: "var(--p-blue-60-a15)", strokeWidth: "1" }, i);
      }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("polygon", { points: dataPts, fill: "var(--p-blue-60-a25)", stroke: "var(--blue)", strokeWidth: "2" }),
      cats2.map((c, i) => {
        const [x, y] = pt(i, c.avg);
        return /* @__PURE__ */ jsxRuntimeExports.jsx("circle", { cx: x, cy: y, r: 4, fill: "var(--blue)" }, i);
      }),
      cats2.map((c, i) => {
        const labelR = r + 18;
        const lx = cx + labelR * Math.cos(angle(i));
        const ly = cy + labelR * Math.sin(angle(i));
        const anchor = lx < cx - 5 ? "end" : lx > cx + 5 ? "start" : "middle";
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("g", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("text", { x: lx, y: ly - 4, textAnchor: anchor, fill: "var(--muted)", fontSize: 9, children: c.category }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("text", { x: lx, y: ly + 8, textAnchor: anchor, fill: c.avg >= 85 ? "var(--green)" : c.avg >= 60 ? "var(--amber)" : "var(--red)", fontSize: 10, fontWeight: "700", children: c.avg })
        ] }, i);
      })
    ] });
  };
  const TrendChart = ({ data }) => {
    if (!data || data.length < 2) return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 12, textAlign: "center", padding: "20px 0" }, children: "答题场次不足，趋势待生成" });
    const w = 280, h = 70, max = Math.max(...data, 60), min = Math.max(0, Math.min(...data) - 10);
    const px = (i) => i * (w / (data.length - 1));
    const py = (v) => h - (v - min) / (max - min || 1) * h;
    const pts = data.map((v, i) => `${px(i)},${py(v)}`).join(" ");
    const fillPts = `${px(0)},${h} ${pts} ${px(data.length - 1)},${h}`;
    const last = data[data.length - 1];
    const col = last >= 85 ? "var(--green)" : last >= 60 ? "var(--amber)" : "var(--red)";
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("svg", { width: w, height: h + 20, style: { display: "block", margin: "0 auto", overflow: "visible" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("defs", { children: /* @__PURE__ */ jsxRuntimeExports.jsxs("linearGradient", { id: "tg", x1: "0", y1: "0", x2: "0", y2: "1", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("stop", { offset: "0%", stopColor: col, stopOpacity: "0.3" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("stop", { offset: "100%", stopColor: col, stopOpacity: "0" })
      ] }) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("polygon", { points: fillPts, fill: "url(#tg)" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("polyline", { points: pts, fill: "none", stroke: col, strokeWidth: "2", strokeLinejoin: "round" }),
      data.map((v, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("g", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("circle", { cx: px(i), cy: py(v), r: i === data.length - 1 ? 5 : 3, fill: i === data.length - 1 ? col : "var(--p-navy-25)", stroke: col, strokeWidth: "1.5" }),
        i === data.length - 1 && /* @__PURE__ */ jsxRuntimeExports.jsx("text", { x: px(i), y: py(v) - 9, textAnchor: "middle", fill: col, fontSize: 11, fontWeight: "700", children: v })
      ] }, i))
    ] });
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "page-header", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "back-btn", onClick: onBack, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: "个人分析" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", {})
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 14px 32px", display: "flex", flexDirection: "column", gap: 12 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { background: "linear-gradient(135deg,var(--task-start),var(--task-end))", border: "1px solid var(--p-blue-60-a30)" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 52, height: 52, borderRadius: 26, background: "linear-gradient(135deg,var(--blue),var(--p-cyan-48))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700, color: "var(--text)", flexShrink: 0, boxShadow: "0 4px 14px var(--p-blue-60-a40)" }, children: user.name[0] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 17, fontWeight: 700, color: "var(--text)" }, children: user.name }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: [
              "Y",
              user.staffId,
              " · 武汉地铁5号线"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "right" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 24, fontWeight: 900, color: "var(--text)", lineHeight: 1 }, children: [
              d.streak || 0,
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--muted)", fontWeight: 400 }, children: "天" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: "连续答题🔥" })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8 }, children: [
          { label: "答题天数", val: ((_b = d.stats) == null ? void 0 : _b.total_days) || 0, unit: "天", col: "var(--blue)" },
          { label: "累计积分", val: ((_c = d.stats) == null ? void 0 : _c.total_points) || 0, unit: "分", col: "var(--gold)" },
          { label: "综合均分", val: avg, unit: "", col: avg >= 85 ? "var(--green)" : avg >= 60 ? "var(--amber)" : "var(--red)" },
          ...d.cycleRank ? [{ label: "本轮排名", val: `#${d.cycleRank}`, unit: "", col: "var(--p-purple-65)" }] : []
        ].map((item, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, textAlign: "center", background: "var(--p-black-00-a25)", borderRadius: 8, padding: "8px 4px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 18, fontWeight: 900, color: item.col, lineHeight: 1 }, children: [
            item.val,
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 400 }, children: item.unit })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 3 }, children: item.label })
        ] }, i)) })
      ] }),
      cats.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        maxCat && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, padding: "10px 12px", background: "var(--p-green-45-a08)", border: "1px solid var(--p-green-45-a25)", borderRadius: 10 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--green)", letterSpacing: 1, marginBottom: 4 }, children: "💪 最强科目" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, fontWeight: 700, color: "var(--text)" }, children: maxCat.category }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 18, fontWeight: 900, color: "var(--green)" }, children: [
            maxCat.avg,
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 400, color: "var(--muted)" }, children: "分" })
          ] })
        ] }),
        minCat && minCat.category !== (maxCat == null ? void 0 : maxCat.category) && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, padding: "10px 12px", background: "var(--p-red-60-a08)", border: "1px solid var(--p-red-60-a25)", borderRadius: 10 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--red)", letterSpacing: 1, marginBottom: 4 }, children: "⚠ 需要加强" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, fontWeight: 700, color: "var(--text)" }, children: minCat.category }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 18, fontWeight: 900, color: "var(--red)" }, children: [
            minCat.avg,
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 400, color: "var(--muted)" }, children: "分" })
          ] })
        ] })
      ] }),
      cats.length >= 3 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 12, fontWeight: 600 }, children: "各科目掌握度雷达图" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(RadarChart, { cats })
      ] }),
      cats.length > 0 && cats.length < 3 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 10, fontWeight: 600 }, children: "各科目掌握度" }),
        cats.map((c, i) => /* @__PURE__ */ jsxRuntimeExports.jsx(MiniBar, { label: c.category, value: c.avg }, i))
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, fontWeight: 600 }, children: "近期得分趋势" }),
          trendData.length >= 2 && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: trendUp ? "var(--green)" : "var(--red)", fontWeight: 600 }, children: trendUp ? "↑ 上升" : "↓ 下降" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(TrendChart, { data: trendData })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { border: "1px solid var(--p-purple-65-a30)", background: "var(--p-purple-32-a08)" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-purple-65)", letterSpacing: 1, fontWeight: 600 }, children: "🤖 AI教练分析" }),
          !aiAnalysis && !aiLoading && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => loadAiAnalysis(d), style: { background: "linear-gradient(135deg,var(--p-purple-50),var(--p-purple-65))", border: "none", borderRadius: 6, padding: "5px 12px", color: "var(--text)", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }, children: "生成分析" })
        ] }),
        aiLoading && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, padding: "12px 0" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner", style: { width: 20, height: 20, borderWidth: 2 } }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "AI教练分析中…" })
        ] }),
        aiAnalysis && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 13, color: "var(--text)", lineHeight: 1.8, fontStyle: "italic" }, children: [
          "「",
          aiAnalysis,
          "」"
        ] }),
        !aiAnalysis && !aiLoading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)" }, children: "点击生成按钮，获取专属训练建议" })
      ] }),
      ((_d = d.weakCats) == null ? void 0 : _d.length) > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { border: "1px solid var(--p-red-60-a20)" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 10, fontWeight: 600 }, children: "⚠ 重点强化科目" }),
        d.weakCats.map((c, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: i < d.weakCats.length - 1 ? 8 : 0, padding: "10px 12px", background: "var(--p-red-60-a06)", borderRadius: 8, border: "1px solid var(--p-red-60-a15)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 24, height: 24, borderRadius: 12, background: "var(--p-red-60-a20)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "var(--red)", flexShrink: 0 }, children: i + 1 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1, fontSize: 13, color: "var(--text)" }, children: c.category }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "right" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--red)" }, children: [
              c.avg,
              "分"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "需达到80+" })
          ] })
        ] }, i))
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 10, fontWeight: 600 }, children: "近期答题记录" }),
        ((_e = d.recent) == null ? void 0 : _e.length) > 0 ? d.recent.map((s, i) => {
          var _a2, _b2;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: i < d.recent.length - 1 ? "1px solid var(--p-navy-22-a70)" : "none" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { width: 36, fontSize: 11, color: "var(--muted)", flexShrink: 0, textAlign: "center" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
                (_a2 = s.created_at) == null ? void 0 : _a2.slice(5, 7),
                "月"
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 13, fontWeight: 700, color: "var(--muted)" }, children: [
                (_b2 = s.created_at) == null ? void 0 : _b2.slice(8, 10),
                "日"
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--text)" }, children: [
              s.q_count,
              "题"
            ] }) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: s.total_score >= 85 ? "优秀" : s.total_score >= 60 ? "合格" : "需加强", color: s.total_score >= 85 ? "var(--green)" : s.total_score >= 60 ? "var(--amber)" : "var(--red)" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "right", minWidth: 50 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 700, color: "var(--text)", fontSize: 14 }, children: [
              Math.round(s.total_score),
              "分"
            ] }) })
          ] }, i);
        }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }, children: "暂无记录，完成答题后显示" })
      ] })
    ] })
  ] });
}
export {
  ProfileScreen as default
};
