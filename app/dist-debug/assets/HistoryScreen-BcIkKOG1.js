import { r as reactExports, a as apiJson, j as jsxRuntimeExports } from "./index-Bk7b390u.js";
function HistoryScreen({ user, onBack }) {
  const [sessions, setSessions] = reactExports.useState([]);
  const [loading, setLoading] = reactExports.useState(true);
  const [expanded, setExpanded] = reactExports.useState({});
  reactExports.useEffect(() => {
    apiJson(`/api/me/${user.staffId}/sessions`).then((d) => {
      setSessions(d || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);
  const toggle = (id) => setExpanded((e) => ({ ...e, [id]: !e[id] }));
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { padding: "16px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { background: "none", border: "none", color: "var(--blue)", fontSize: 22, cursor: "pointer", padding: "0 4px" }, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)" }, children: "我的答题历史" })
    ] }),
    loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", textAlign: "center", marginTop: 40 }, children: "加载中…" }),
    !loading && sessions.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", textAlign: "center", marginTop: 40, fontSize: 13 }, children: "暂无答题记录" }),
    sessions.map((s) => {
      var _a;
      const avg = Math.round(s.total_score || 0);
      const scoreCol = avg >= 85 ? "var(--green)" : avg >= 60 ? "var(--amber)" : "var(--red)";
      const perQ = Math.round(100 / (s.q_count || 3));
      const isOpen = !!expanded[s.id];
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { marginBottom: 8, padding: 0, overflow: "hidden" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => toggle(s.id), style: { display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", cursor: "pointer" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--muted)" }, children: [
              s.created_at ? s.created_at.slice(5, 10) + " " + s.created_at.slice(11, 16) : "--",
              s.cycle_label && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 6, color: "var(--muted)" }, children: s.cycle_label }),
              s.is_practice ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 6, fontSize: 11, color: "var(--amber)" }, children: "练习" }) : null
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: [
              s.q_count || 0,
              "题"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 20, fontWeight: 800, color: scoreCol, flexShrink: 0 }, children: [
            avg,
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 400, color: "var(--muted)" }, children: "分" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 14, color: "var(--muted)", flexShrink: 0, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }, children: "⌄" })
        ] }),
        isOpen && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { borderTop: "1px solid var(--p-navy-22-a60)", padding: "8px 14px 12px" }, children: (_a = s.answers) == null ? void 0 : _a.map((a, ai) => {
          const pts = Math.round(a.score / (s.q_count || 3));
          const ac = a.score >= 99 ? "var(--green)" : a.score >= 67 ? "var(--amber)" : "var(--red)";
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { paddingTop: ai > 0 ? 10 : 4, borderTop: ai > 0 ? "1px solid var(--p-navy-22-a40)" : "none" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", flex: 1, lineHeight: 1.4 }, children: [
                ai + 1,
                ". ",
                a.question_text
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 13, fontWeight: 700, color: ac, flexShrink: 0, marginLeft: 8 }, children: [
                pts,
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 400 }, children: [
                  "/",
                  perQ
                ] })
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.5, paddingLeft: 10 }, children: [
              "↳ ",
              a.answer_text || "（无作答）"
            ] })
          ] }, ai);
        }) })
      ] }, s.id);
    })
  ] });
}
export {
  HistoryScreen as default
};
