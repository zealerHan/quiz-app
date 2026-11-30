import { r as reactExports, a as apiJson, j as jsxRuntimeExports } from "./index-Bk7b390u.js";
const PRACTICE_MODES = [
  { key: "practice_random", label: "随机三题", desc: "快速抽 3 题热身" },
  { key: "practice_random_all", label: "随机全部", desc: "整库打乱顺序全过" },
  { key: "practice_sequential", label: "顺序练习", desc: "按题库顺序逐题" }
];
function PracticeScreen({ user, onBack, onStart }) {
  var _a;
  const [status, setStatus] = reactExports.useState(null);
  const [mode, setMode] = reactExports.useState("practice_random");
  const [banks, setBanks] = reactExports.useState([]);
  const [bankPickerOpen, setBankPickerOpen] = reactExports.useState(false);
  const [selectedBankId, setSelectedBankId] = reactExports.useState("");
  reactExports.useEffect(() => {
    apiJson(`/api/practice/monthly-status/${user.staffId}`).then(setStatus).catch(() => {
    });
    apiJson("/api/banks").then((bs) => setBanks((bs || []).filter((b) => b.q_count > 0))).catch(() => {
    });
  }, []);
  const isIncidentBank = (b) => b.id !== 1 && b.name !== "风险数据库" && b.name !== "人工提问" && (b.name.includes("事件") || b.name.includes("事故") || b.name.includes("分析") || b.name.includes("报告"));
  const grouped = {
    risk: banks.filter((b) => b.name === "风险数据库"),
    incident: banks.filter(isIncidentBank),
    theory: banks.filter((b) => b.id !== 1 && b.name !== "风险数据库" && b.name !== "人工提问" && !isIncidentBank(b))
  };
  const startEmergency = () => onStart(mode, 1, "short");
  const startWithBank = () => {
    if (!selectedBankId) return;
    const bank = banks.find((b) => String(b.id) === String(selectedBankId));
    onStart(mode, parseInt(selectedBankId), (bank == null ? void 0 : bank.bank_type_summary) || "short");
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { padding: "16px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { background: "none", border: "none", color: "var(--blue)", fontSize: 22, cursor: "pointer", padding: "0 4px" }, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 16, fontWeight: 700, color: "var(--text)" }, children: "练习强化" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-amber-50-a08)", border: "1px solid var(--p-amber-50-a20)", borderRadius: 14, padding: "14px 16px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)", marginBottom: 4 }, children: "本月练习加分" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "每完成一次练习 +1 分，每月最多 +3 分" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", minWidth: 52 }, children: status ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 26, fontWeight: 900, color: "var(--amber)", lineHeight: 1 }, children: status.used }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: "/ 3 分" })
      ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 28, height: 28, border: "2px solid var(--p-amber-50-a30)", borderTop: "2px solid var(--amber)", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto" } }) })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 16 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 8, fontWeight: 600 }, children: "① 选择练习模式" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8 }, children: PRACTICE_MODES.map((m) => {
        const active = mode === m.key;
        return /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            onClick: () => setMode(m.key),
            style: {
              flex: 1,
              padding: "10px 8px",
              borderRadius: 10,
              cursor: "pointer",
              textAlign: "center",
              background: active ? "var(--p-blue-60-a15)" : "var(--card-deep)",
              border: `1px solid ${active ? "var(--blue)" : "var(--border)"}`,
              transition: "all .15s"
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, fontWeight: 700, color: active ? "var(--p-blue-68)" : "var(--text)", marginBottom: 2 }, children: m.label }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.3 }, children: m.desc })
            ]
          },
          m.key
        );
      }) })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 8, fontWeight: 600 }, children: "② 选择题库" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        onClick: startEmergency,
        style: { background: "linear-gradient(135deg,var(--task-start),var(--task-end))", border: "1px solid var(--p-blue-60-a40)", borderRadius: 14, padding: "18px", marginBottom: 12, cursor: "pointer", transition: "transform .15s" },
        onMouseEnter: (e) => e.currentTarget.style.transform = "translateY(-2px)",
        onMouseLeave: (e) => e.currentTarget.style.transform = "none",
        children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 12 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 44, height: 44, borderRadius: 12, background: "var(--p-blue-60-a20)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }, children: "🎯" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)", marginBottom: 4 }, children: "应急抽问" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--muted)", lineHeight: 1.5 }, children: [
              "从应急题库练习 · ",
              (_a = PRACTICE_MODES.find((m) => m.key === mode)) == null ? void 0 : _a.label
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 20, color: "var(--muted)" }, children: "›" })
        ] })
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "linear-gradient(135deg,var(--p-green-11),var(--p-green-20-h140))", border: "1px solid var(--p-green-45-a30)", borderRadius: 14, padding: "18px", marginBottom: 12, transition: "transform .15s" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => setBankPickerOpen((o) => !o), style: { display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 44, height: 44, borderRadius: 12, background: "var(--p-green-45-a15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, flexShrink: 0 }, children: "📚" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)", marginBottom: 4 }, children: "选择题库" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)", lineHeight: 1.5 }, children: "从管理员上传的题库中挑选强化方向" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 20, color: "var(--muted)", transition: "transform .2s", transform: bankPickerOpen ? "rotate(90deg)" : "none" }, children: "›" })
      ] }),
      bankPickerOpen && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--p-green-45-a18)" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "select",
          {
            value: selectedBankId,
            onChange: (e) => setSelectedBankId(e.target.value),
            style: { width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid var(--p-green-45-a30)", background: "var(--card-deep)", color: "var(--text)", fontSize: 13, marginBottom: 10 },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "", children: "── 请选择题库 ──" }),
              (() => {
                const tagOf = (b) => ({ choice: "选择", fill: "填空", short: "简答", mixed: "混合", empty: "" })[b.bank_type_summary] || "";
                const renderOpt = (b) => /* @__PURE__ */ jsxRuntimeExports.jsxs("option", { value: b.id, children: [
                  b.name,
                  "（",
                  b.q_count,
                  "题",
                  tagOf(b) ? " · " + tagOf(b) : "",
                  "）"
                ] }, b.id);
                return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                  grouped.theory.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("optgroup", { label: "📖 理论考试题库", children: grouped.theory.map(renderOpt) }),
                  grouped.incident.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("optgroup", { label: "📋 事件分析报告", children: grouped.incident.map(renderOpt) }),
                  grouped.risk.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("optgroup", { label: "⚠️ 风险数据库", children: grouped.risk.map(renderOpt) })
                ] });
              })()
            ]
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: startWithBank,
            disabled: !selectedBankId,
            style: {
              width: "100%",
              padding: "10px",
              borderRadius: 8,
              border: "none",
              cursor: selectedBankId ? "pointer" : "not-allowed",
              background: selectedBankId ? "linear-gradient(135deg,var(--green),var(--p-green-36))" : "var(--p-green-45-a15)",
              color: selectedBankId ? "white" : "var(--muted)",
              fontSize: 13,
              fontWeight: 700
            },
            children: "开始练习"
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 8, padding: "12px 14px", background: "var(--card-deep)", borderRadius: 10, border: "1px solid var(--border)" }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.7 }, children: [
      "· 练习分数不计入积分榜排名",
      /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
      "· 每完成一次练习，总榜积分 +1（每月上限 3 次）",
      /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
      "· 加分与正式答题积分合并计入排行榜"
    ] }) })
  ] });
}
export {
  PracticeScreen as default
};
