import { j as jsxRuntimeExports, d as ScoreRing, B as Badge } from "./index-Bk7b390u.js";
function ResultScreen({ user, results, points, onHome, mode = "normal", onContinuePractice }) {
  const avg = results.length ? Math.min(100, Math.round(results.reduce((s, r) => s + r.score, 0) / results.length)) : 0;
  const isPractice = mode !== "normal";
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { padding: "32px 16px", alignItems: "center" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 36, marginBottom: 8 }, children: isPractice ? "📝" : "🎯" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 20, fontWeight: 700, color: "var(--text)", marginBottom: 4 }, children: isPractice ? "练习完成！" : "答题完成！" }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--muted)", marginBottom: 24 }, children: [
      user.name,
      " · ",
      results.length,
      "题 · ",
      (/* @__PURE__ */ new Date()).toLocaleDateString("zh-CN")
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(ScoreRing, { score: avg, size: 110 }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 4, letterSpacing: 1 }, children: [
      results.length,
      "题综合均分"
    ] }),
    isPractice && points && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { margin: "20px 0", padding: "12px 20px", background: "var(--p-amber-50-a08)", border: "1px solid var(--p-amber-50-a25)", borderRadius: 12, textAlign: "center" }, children: points.practiceBonus > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14, fontWeight: 700, color: "var(--amber)" }, children: "+1 练习加分已获得" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 4 }, children: [
        "本月已用 ",
        points.practiceUsed,
        " / ",
        points.practiceMax,
        " 次加分机会"
      ] })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14, fontWeight: 600, color: "var(--muted)" }, children: "本月练习加分已用完" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 4 }, children: "下月继续加油（每月最多 +3 分）" })
    ] }) }),
    !isPractice && points && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", justifyContent: "center", margin: "20px 0", padding: "14px 20px", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 12 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "center" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 32, fontWeight: 900, color: "var(--green)" }, children: points.total }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "本次得分（满分100）" })
    ] }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: "100%", maxWidth: 380, marginBottom: 24 }, children: results.map((r, i) => {
      var _a;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "12px 14px", marginBottom: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", marginBottom: 5 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
            "第",
            r.qNum,
            "题 · ",
            r.category
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: r.level, color: r.level === "优秀" ? "var(--green)" : r.level === "合格" ? "var(--amber)" : "var(--red)" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontWeight: 700, color: r.score >= 99 ? "var(--green)" : r.score >= 67 ? "var(--amber)" : "var(--red)" }, children: [
              Math.round(r.score / results.length),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 400 }, children: [
                "/",
                Math.round(100 / results.length),
                "分"
              ] })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)" }, children: r.questionText }),
        ((_a = r.missing_points) == null ? void 0 : _a.length) > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--red)", marginTop: 5 }, children: [
          "遗漏：",
          r.missing_points.join("、")
        ] })
      ] }, i);
    }) }),
    isPractice ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { width: "100%", maxWidth: 380, display: "flex", flexDirection: "column", gap: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "btn-primary", onClick: onContinuePractice, style: { background: "linear-gradient(135deg,var(--p-amber-31),var(--amber))" }, children: "继续练习" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onHome, style: { padding: "13px", borderRadius: 10, border: "1px solid var(--border)", background: "none", color: "var(--muted)", fontSize: 14, cursor: "pointer", fontFamily: "var(--font)" }, children: "返回首页" })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "btn-primary", style: { maxWidth: 380 }, onClick: onHome, children: "返回首页" })
  ] });
}
export {
  ResultScreen as default
};
