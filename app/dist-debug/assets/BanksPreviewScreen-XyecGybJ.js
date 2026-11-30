import { r as reactExports, a as apiJson, j as jsxRuntimeExports } from "./index-Bk7b390u.js";
function BanksPreviewScreen({ onBack }) {
  const [banks, setBanks] = reactExports.useState([]);
  const [questions, setQuestions] = reactExports.useState([]);
  const [selBank, setSelBank] = reactExports.useState(null);
  const [loading, setLoading] = reactExports.useState(false);
  reactExports.useEffect(() => {
    apiJson("/api/banks").then((b) => {
      setBanks(b);
      const active = b.find((x) => x.is_active);
      if (active) {
        setSelBank(active.id);
        fetchQ(active.id);
      }
    }).catch(() => {
    });
  }, []);
  const fetchQ = (bankId) => {
    setLoading(true);
    apiJson(`/api/questions?bank_id=${bankId}&limit=100`).then((d) => {
      setQuestions(d || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { padding: "16px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { background: "none", border: "none", color: "var(--blue)", fontSize: 22, cursor: "pointer", padding: "0 4px" }, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)" }, children: "题库预览" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }, children: banks.map((b) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        onClick: () => {
          setSelBank(b.id);
          fetchQ(b.id);
        },
        style: { padding: "6px 14px", borderRadius: 20, border: "none", background: selBank === b.id ? "var(--blue)" : "var(--border)", color: "var(--text)", fontSize: 12, cursor: "pointer", fontWeight: selBank === b.id ? 700 : 400 },
        children: [
          b.name,
          b.is_active ? " ✓" : ""
        ]
      },
      b.id
    )) }),
    loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", textAlign: "center", marginTop: 40 }, children: "加载中…" }),
    !loading && questions.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", textAlign: "center", marginTop: 40, fontSize: 13 }, children: "该题库暂无题目" }),
    questions.map((q, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { marginBottom: 10, padding: "12px 14px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginBottom: 6 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", background: "var(--border)", padding: "2px 8px", borderRadius: 10 }, children: q.category || "--" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
          "难度 ",
          q.difficulty || "--"
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--muted)", lineHeight: 1.6, marginBottom: 6 }, children: q.text || q.question_text }),
      q.reference && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }, children: [
        "参考：",
        q.reference
      ] })
    ] }, i))
  ] });
}
export {
  BanksPreviewScreen as default
};
