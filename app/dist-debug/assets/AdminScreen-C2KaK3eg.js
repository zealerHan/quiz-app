import { r as reactExports, j as jsxRuntimeExports, a as apiJson, B as Badge, b as api, A as AppModal, S as SHOW_WALL, c as SHOW_LEADERBOARD, d as ScoreRing, M as MiniBar, e as adminHeaders } from "./index-Bk7b390u.js";
const BANK_TYPES = [
  { key: "emergency", icon: "🚨", label: "应急", color: "var(--p-red-71)" },
  { key: "essential", icon: "📕", label: "应知必会", color: "var(--p-blue-68)" },
  { key: "event", icon: "📋", label: "安全事件", color: "var(--p-amber-61)" },
  { key: "abnormal", icon: "⚠️", label: "非正常情况行车", color: "var(--p-amber-56)" },
  { key: "compliance", icon: "⚖️", label: "违法乱纪", color: "var(--p-indigo-76)" }
];
const BANK_TYPE_MAP = Object.fromEntries(BANK_TYPES.map((t) => [t.key, t]));
const groupBanksByType = (banks) => {
  const groups = {};
  BANK_TYPES.forEach((t) => {
    groups[t.key] = [];
  });
  banks.forEach((b) => {
    const k = b.bank_type || "essential";
    if (k !== "manual" && groups[k]) groups[k].push(b);
  });
  return groups;
};
function BankTypeSelect({ banks, bankId, setBankId, newBankName, setNewBankName, newBankType, setNewBankType }) {
  var _a;
  const groups = groupBanksByType(banks);
  const initCat = () => {
    if (bankId) {
      const b = banks.find((x) => String(x.id) === String(bankId));
      return (b == null ? void 0 : b.bank_type) || null;
    }
    if (newBankName == null ? void 0 : newBankName.trim()) return newBankType || "essential";
    return null;
  };
  const [selCat, setSelCat] = reactExports.useState(initCat);
  const [showNew, setShowNew] = reactExports.useState(false);
  const banksInCat = selCat ? groups[selCat] || [] : [];
  const pickCat = (key) => {
    setSelCat(key);
    setShowNew(false);
    setBankId("");
    setNewBankName == null ? void 0 : setNewBankName("");
    setNewBankType == null ? void 0 : setNewBankType(key);
  };
  const chip = (active) => ({
    padding: "5px 10px",
    borderRadius: 6,
    fontFamily: "inherit",
    cursor: "pointer",
    fontSize: 11,
    border: `1px solid ${active ? "var(--blue)" : "var(--border)"}`,
    background: active ? "var(--p-blue-60-a15)" : "none",
    color: active ? "var(--p-blue-68)" : "var(--muted)"
  });
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 4, flexWrap: "wrap" }, children: BANK_TYPES.map((t) => {
      const active = selCat === t.key;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          onClick: () => pickCat(t.key),
          style: {
            flex: 1,
            minWidth: 54,
            padding: "7px 2px",
            borderRadius: 7,
            border: `2px solid ${active ? t.color : "var(--border)"}`,
            background: active ? `${t.color}22` : "var(--p-navy-07-a40)",
            color: active ? t.color : "var(--muted)",
            cursor: "pointer",
            textAlign: "center",
            lineHeight: 1.3,
            fontFamily: "inherit"
          },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14 }, children: t.icon }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, marginTop: 1 }, children: t.label })
          ]
        },
        t.key
      );
    }) }),
    selCat && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" }, children: [
      banksInCat.map((b) => /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => {
            setBankId(String(b.id));
            setNewBankName == null ? void 0 : setNewBankName("");
            setShowNew(false);
          },
          style: chip(String(bankId) === String(b.id)),
          children: b.name
        },
        b.id
      )),
      setNewBankName && /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => {
            setShowNew(true);
            setBankId("");
            setNewBankName == null ? void 0 : setNewBankName("");
          },
          style: chip(showNew || !!(newBankName == null ? void 0 : newBankName.trim())),
          children: "＋ 新建"
        }
      )
    ] }),
    showNew && setNewBankName && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "input",
      {
        autoFocus: true,
        value: newBankName,
        onChange: (e) => {
          setNewBankName(e.target.value);
          setBankId("");
          setNewBankType == null ? void 0 : setNewBankType(selCat);
        },
        placeholder: `新题库名称（将归入 ${(_a = BANK_TYPE_MAP[selCat]) == null ? void 0 : _a.label}）`,
        style: {
          width: "100%",
          padding: "7px 10px",
          borderRadius: 7,
          border: "1px solid var(--blue)",
          background: "var(--p-navy-07)",
          color: "var(--text)",
          fontSize: 12,
          boxSizing: "border-box",
          fontFamily: "inherit"
        }
      }
    )
  ] });
}
const STANDARD_CATS = ["安全事件", "应急处置", "故障处置", "业务知识", "设备操作", "规章制度", "隐患排查"];
function DocParseCard({ pwd, banks, onImported }) {
  const [step, setStep] = reactExports.useState("idle");
  const [msg, setMsg] = reactExports.useState("");
  const [questions, setQuestions] = reactExports.useState([]);
  const [checked, setChecked] = reactExports.useState([]);
  const [expandedIdx, setExpandedIdx] = reactExports.useState(null);
  const [extractedText, setExtractedText] = reactExports.useState("");
  const [showRawText, setShowRawText] = reactExports.useState(false);
  const [destCat, setDestCat] = reactExports.useState("");
  const [destBankId, setDestBankId] = reactExports.useState("");
  const [destNewName, setDestNewName] = reactExports.useState("");
  const [outline, setOutline] = reactExports.useState(null);
  const fileRef = reactExports.useRef();
  const hdrs = () => ({ "x-admin-password": pwd });
  groupBanksByType(banks);
  const doParse = async (e) => {
    var _a;
    const file = (_a = e.target.files) == null ? void 0 : _a[0];
    if (!file) return;
    e.target.value = "";
    parseFile(file);
  };
  const parseFile = async (file) => {
    setStep("parsing");
    setMsg("");
    setQuestions([]);
    setChecked([]);
    setExtractedText("");
    setShowRawText(false);
    setOutline(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("mode", "split");
    try {
      const r = await fetch("/api/admin/banks/parse-doc", { method: "POST", headers: hdrs(), body: fd });
      const d = await r.json();
      if (!d.ok) {
        setMsg("❌ " + (d.error || "解析失败"));
        setStep("idle");
        return;
      }
      const qs = d.questions || [];
      setQuestions(qs);
      setChecked(qs.map((_, i) => i));
      setOutline(d.outline || null);
      if (d.extractedText) setExtractedText(d.extractedText);
      setStep("preview");
    } catch {
      setMsg("❌ 网络错误");
      setStep("idle");
    }
  };
  const doSave = async () => {
    var _a, _b;
    const toSave = questions.filter((_, i) => checked.includes(i));
    if (toSave.length === 0) {
      setMsg("❌ 请至少勾选一道题");
      return;
    }
    setStep("saving");
    setMsg("");
    const groups = {};
    toSave.forEach((q) => {
      const key = q.group || "未归类题目";
      (groups[key] = groups[key] || []).push(q);
    });
    let total = 0;
    const okNames = [];
    const failNames = [];
    const merged = [];
    let skipped = 0;
    for (const [name, qs] of Object.entries(groups)) {
      const isEvent = ((_a = qs[0]) == null ? void 0 : _a.groupKind) === "event";
      const ALLOWED_CATS = ["emergency", "essential", "event", "abnormal", "compliance"];
      const gc = (_b = qs[0]) == null ? void 0 : _b.groupCat;
      const bankType = isEvent ? "event" : ALLOWED_CATS.includes(gc) ? gc : "essential";
      const payload = qs.map(({ group, groupKind, groupCat, ...rest }) => rest);
      try {
        const r = await fetch("/api/admin/questions/batch-save", {
          method: "POST",
          headers: { ...hdrs(), "Content-Type": "application/json" },
          body: JSON.stringify({ questions: payload, bank_name: name, bank_type: bankType })
        });
        const d = await r.json();
        if (d.ok) {
          total += d.count;
          if (d.reusedBank && d.reusedBank !== name) merged.push(`${name} → 并入已有《${d.reusedBank}》`);
          else okNames.push(name);
          skipped += (d.skippedEventNames || []).length;
        } else failNames.push(name);
      } catch {
        failNames.push(name);
      }
    }
    if (total > 0 || merged.length) {
      const parts = [`✅ 已录入 ${total} 题`];
      if (okNames.length) parts.push(`自动归入 ${okNames.length} 个题库`);
      if (merged.length) parts.push(`同事件并入已有题库：${merged.join("；")}`);
      if (skipped) parts.push(`跳过 ${skipped} 道重复事件题`);
      if (failNames.length) parts.push(`（${failNames.length} 个失败：${failNames.join("、")}）`);
      setMsg(parts.join("，"));
      setStep("idle");
      setQuestions([]);
      setChecked([]);
      onImported == null ? void 0 : onImported();
    } else {
      setMsg("❌ 录入失败，请重试");
      setStep("preview");
    }
  };
  const toggleCheck = (i) => setChecked((prev) => prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]);
  const updateQuestion = (i, field, val) => setQuestions((prev) => prev.map((q, j) => j === i ? { ...q, [field]: val } : q));
  if (step === "idle" || step === "parsing") return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { border: "1px solid var(--p-navy-25)", padding: 14, background: "var(--p-blue-60-a04)" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { style: { display: "block", textAlign: "center", padding: "18px 16px", border: `1px dashed ${step === "parsing" ? "var(--blue)" : "var(--p-navy-25)"}`, borderRadius: 8, cursor: step === "parsing" ? "default" : "pointer", background: "var(--p-navy-11-a40)" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("input", { ref: fileRef, type: "file", accept: ".docx,.pdf,.jpg,.jpeg,.png,.gif,.webp", style: { display: "none" }, onChange: doParse, disabled: step === "parsing" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 24, marginBottom: 5 }, children: step === "parsing" ? "🤖" : "📄" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--blue)", fontWeight: 600 }, children: step === "parsing" ? "AI 分析中，请稍候…" : "点击上传（Word / PDF / 图片）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 7, lineHeight: 1.55 }, children: [
        "系统会自动读完材料，识别出里面有几个独立事件/知识点，逐个出题，",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "并按事件自动归类到题库。你只需在结果里勾选要录入的题（默认全选）。"
      ] })
    ] }),
    msg && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, marginTop: 8, color: msg.startsWith("✅") ? "var(--green)" : "var(--red)" }, children: msg })
  ] });
  const canSave = step !== "saving" && checked.length > 0;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { border: "1px solid var(--p-navy-25)", padding: "16px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, fontWeight: 700, color: "var(--blue)" }, children: "🤖 AI识别结果" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
        setStep("idle");
        setMsg("");
      }, style: { background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 12 }, children: "重新上传" })
    ] }),
    extractedText && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 10, borderRadius: 7, border: "1px solid var(--p-blue-60-a20)", overflow: "hidden" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          onClick: () => setShowRawText((v) => !v),
          style: { width: "100%", padding: "7px 10px", background: "var(--p-blue-60-a06)", border: "none", color: "var(--muted)", fontSize: 11, cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between" },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "📄 识别原文（点击查看，可对照核查）" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: showRawText ? "▲" : "▼" })
          ]
        }
      ),
      showRawText && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "8px 10px", background: "var(--p-navy-07-a60)", maxHeight: 200, overflowY: "auto", fontSize: 11, color: "var(--muted)", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-all" }, children: extractedText })
    ] }),
    outline && outline.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", marginBottom: 10, lineHeight: 1.6, padding: "7px 10px", borderRadius: 6, background: "var(--p-blue-60-a08)" }, children: [
      "🧩 已识别 ",
      /* @__PURE__ */ jsxRuntimeExports.jsx("b", { children: outline.length }),
      " 个独立条目：",
      outline.map((o) => o.name).join("、")
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
        "共 ",
        questions.length,
        " 道，已选 ",
        checked.length,
        " 道"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setChecked(questions.map((_, i) => i)), style: { fontSize: 11, padding: "2px 8px", borderRadius: 4, border: "1px solid var(--border)", background: "var(--input-bg)", color: "var(--muted)", cursor: "pointer" }, children: "全选" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setChecked([]), style: { fontSize: 11, padding: "2px 8px", borderRadius: 4, border: "1px solid var(--border)", background: "var(--input-bg)", color: "var(--muted)", cursor: "pointer" }, children: "取消" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginBottom: 12, display: "flex", flexDirection: "column", gap: 8 }, children: questions.map((q, i) => {
      var _a;
      const normCat = STANDARD_CATS.includes(q.category) ? q.category : "业务知识";
      const sel = checked.includes(i);
      const showGroup = q.group && (i === 0 || questions[i - 1].group !== q.group);
      return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        showGroup && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", fontWeight: 700, marginTop: i === 0 ? 0 : 6, marginBottom: 1 }, children: [
          "📌 ",
          q.group,
          q.groupKind === "event" ? "" : " · 归入 " + (((_a = BANK_TYPE_MAP[q.groupCat]) == null ? void 0 : _a.label) || "应知必会")
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderRadius: 8, border: `1px solid ${sel ? "var(--p-blue-60-a40)" : "var(--border)"}`, background: sel ? "var(--p-blue-60-a06)" : "var(--p-navy-07-a40)", padding: "10px 12px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center", marginBottom: 6, cursor: "pointer" }, onClick: () => toggleCheck(i), children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: sel ? "var(--blue)" : "var(--muted)", fontSize: 14, flexShrink: 0 }, children: sel ? "☑" : "☐" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: sel ? "var(--p-blue-68)" : "var(--muted)", fontWeight: 700 }, children: [
              "第 ",
              i + 1,
              " 题"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: "auto", fontSize: 11, color: "var(--muted)", flexShrink: 0 }, children: "评分方式" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "select",
              {
                value: normCat,
                onChange: (e) => {
                  e.stopPropagation();
                  updateQuestion(i, "category", e.target.value);
                },
                onClick: (e) => e.stopPropagation(),
                style: { fontSize: 11, padding: "2px 6px", borderRadius: 4, border: "1px solid var(--border)", background: "var(--p-navy-07)", color: "var(--p-blue-68)", cursor: "pointer" },
                children: STANDARD_CATS.map((c) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: c, children: c }, c))
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              value: q.text,
              onChange: (e) => updateQuestion(i, "text", e.target.value),
              rows: 2,
              placeholder: "题目",
              style: { width: "100%", boxSizing: "border-box", background: "var(--p-navy-07)", border: "1px solid var(--border)", color: "var(--text)", borderRadius: 5, padding: "6px 8px", fontSize: 12, fontFamily: "inherit", resize: "vertical", marginBottom: 6 }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-blue-68-a70)", marginBottom: 3, fontWeight: 600 }, children: "参考答案" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              value: q.reference || "",
              onChange: (e) => updateQuestion(i, "reference", e.target.value),
              rows: 3,
              placeholder: "参考答案（各要点用分号分隔）",
              style: { width: "100%", boxSizing: "border-box", background: "var(--p-navy-07)", border: "1px solid var(--p-blue-60-a20)", color: "var(--muted)", borderRadius: 5, padding: "6px 8px", fontSize: 11, fontFamily: "inherit", resize: "vertical" }
            }
          )
        ] }, i)
      ] });
    }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-07-a60)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px", marginBottom: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, marginBottom: 6 }, children: "录入后自动归类（每个事件/条目一个题库，同名题库自动合并）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 6, lineHeight: 1.5 }, children: [
        "题库的分类标签（应急 / 应知必会 / 非正常情况行车 / 违法乱纪）由 AI 按内容自动判定，预览里每条会显示「· 归入 XXX」；题干右侧的「评分方式」只决定 AI 怎么判分（事件复述 / 按得分点 / 按操作步骤），",
        /* @__PURE__ */ jsxRuntimeExports.jsx("b", { style: { color: "var(--p-blue-68)" }, children: "与题库分类无关，一般不用动" }),
        "。"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-blue-68)", lineHeight: 1.7 }, children: (() => {
        const sel = questions.filter((_, i) => checked.includes(i));
        const m = {};
        sel.forEach((q) => {
          const k = q.group || "未归类题目";
          m[k] = (m[k] || 0) + 1;
        });
        const parts = Object.entries(m).map(([k, v]) => `📌 ${k}（${v}题）`);
        return parts.length ? parts.join("　") : "—";
      })() })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: doSave,
        disabled: !canSave,
        style: { width: "100%", padding: "10px", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", border: "none", borderRadius: 7, color: "var(--text)", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: canSave ? 1 : 0.4 },
        children: step === "saving" ? "录入中…" : `✅ 确认录入选中的 ${checked.length} 题`
      }
    ),
    msg && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, marginTop: 8, color: msg.startsWith("✅") ? "var(--green)" : "var(--red)" }, children: msg })
  ] });
}
function ManualEntryForm({ pwd, banks, hdrs, onDone }) {
  const [text, setText] = reactExports.useState("");
  const [reference, setReference] = reactExports.useState("");
  const [keywords, setKeywords] = reactExports.useState("");
  const [bankId, setBankId] = reactExports.useState("");
  const [newBankName, setNewBankName] = reactExports.useState("");
  const [newBankType, setNewBankType] = reactExports.useState("essential");
  const [saving, setSaving] = reactExports.useState(false);
  const [msg, setMsg] = reactExports.useState("");
  const doSave = async () => {
    if (!text.trim()) {
      setMsg("❌ 请输入题目");
      return;
    }
    if (!reference.trim()) {
      setMsg("❌ 请输入参考答案");
      return;
    }
    if (!bankId && !newBankName.trim()) {
      setMsg("❌ 请选择或新建题库");
      return;
    }
    setSaving(true);
    const r = await fetch("/api/admin/questions/batch-save", {
      method: "POST",
      headers: { ...hdrs(), "Content-Type": "application/json" },
      body: JSON.stringify({ questions: [{ text: text.trim(), reference: reference.trim(), keywords: keywords.trim(), category: "业务知识" }], bank_id: bankId ? parseInt(bankId) : void 0, bank_name: newBankName.trim() || void 0, bank_type: newBankName.trim() ? newBankType : void 0 })
    }).then((r2) => r2.json()).catch(() => null);
    setSaving(false);
    if (r == null ? void 0 : r.ok) {
      setText("");
      setReference("");
      setKeywords("");
      setBankId("");
      setNewBankName("");
      setMsg("✅ 已保存");
      onDone == null ? void 0 : onDone();
    } else setMsg("❌ " + ((r == null ? void 0 : r.error) || "保存失败"));
  };
  const fi = { width: "100%", padding: "7px 10px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--p-navy-07)", color: "var(--text)", fontSize: 12, boxSizing: "border-box", fontFamily: "inherit" };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "题目" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("textarea", { value: text, onChange: (e) => setText(e.target.value), rows: 3, style: { ...fi, resize: "vertical" }, placeholder: "输入题目…" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "参考答案（各要点用分号分隔）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("textarea", { value: reference, onChange: (e) => setReference(e.target.value), rows: 4, style: { ...fi, resize: "vertical" }, placeholder: "要点1；要点2；要点3" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "关键词（逗号分隔，可选）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("input", { value: keywords, onChange: (e) => setKeywords(e.target.value), style: fi, placeholder: "关键词1,关键词2" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "保存到题库" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(BankTypeSelect, { banks, bankId, setBankId, newBankName, setNewBankName, newBankType, setNewBankType })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: saving, onClick: doSave, style: { padding: "10px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "white", fontSize: 13, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", fontFamily: "inherit", opacity: saving ? 0.7 : 1 }, children: saving ? "保存中…" : "保存" }),
    msg && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: msg.startsWith("✅") ? "var(--green)" : "var(--red)", textAlign: "center" }, children: msg })
  ] });
}
function ExcelImportForm({ pwd, banks, onDone }) {
  const [bankId, setBankId] = reactExports.useState("");
  const [newBankName, setNewBankName] = reactExports.useState("");
  const [newBankType, setNewBankType] = reactExports.useState("essential");
  const [importing, setImporting] = reactExports.useState(false);
  const [msg, setMsg] = reactExports.useState("");
  const fileRef = reactExports.useRef();
  const doImport = async (e) => {
    var _a;
    const file = (_a = e.target.files) == null ? void 0 : _a[0];
    if (!file) return;
    if (!bankId && !newBankName.trim()) {
      setMsg("❌ 请先选择或新建题库");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setImporting(true);
    setMsg("");
    const fd = new FormData();
    fd.append("file", file);
    if (newBankName.trim()) {
      fd.append("bank_name", newBankName.trim());
      fd.append("bank_type", newBankType);
    } else fd.append("bank_id", bankId);
    const r = await fetch("/api/admin/banks/import", { method: "POST", headers: { "x-admin-password": pwd }, body: fd }).then((r2) => r2.json()).catch(() => null);
    setImporting(false);
    if (fileRef.current) fileRef.current.value = "";
    if (r == null ? void 0 : r.ok) {
      setMsg(`✅ 成功导入 ${r.count} 题`);
      onDone == null ? void 0 : onDone();
    } else setMsg("❌ " + ((r == null ? void 0 : r.error) || "导入失败"));
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "目标题库" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(BankTypeSelect, { banks, bankId, setBankId, newBankName, setNewBankName, newBankType, setNewBankType })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { style: { display: "flex", flexDirection: "column", alignItems: "center", padding: "20px 16px", border: "1px dashed var(--border)", borderRadius: 8, cursor: "pointer", background: "var(--p-navy-07-a40)" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("input", { ref: fileRef, type: "file", accept: ".xlsx,.xls,.csv", style: { display: "none" }, onChange: doImport }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 28, marginBottom: 6 }, children: importing ? "⏳" : "📊" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--muted)" }, children: importing ? "导入中…" : "点击上传 Excel / CSV" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-blue-35)", marginTop: 4 }, children: "每行：题目, 参考答案, 关键词, 分类" })
    ] }),
    msg && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: msg.startsWith("✅") ? "var(--green)" : "var(--red)", textAlign: "center" }, children: msg })
  ] });
}
const TRAIN_TYPES_YP = ["示范", "实操", "理论", "实践", "其他"];
const TYPE_COLOR_YP = { "示范": "var(--p-indigo-76)", "实操": "var(--p-green-52)", "理论": "var(--p-cyan-60)", "实践": "var(--p-amber-61)", "其他": "var(--muted)" };
function ImportPlanCard({ hdrs }) {
  const curYear = (/* @__PURE__ */ new Date()).getFullYear();
  const curMonth = (/* @__PURE__ */ new Date()).getMonth() + 1;
  const [uploading, setUploading] = reactExports.useState(false);
  const [fileList, setFileList] = reactExports.useState(null);
  const [yearPlan, setYearPlan] = reactExports.useState([]);
  const [expanded, setExpanded] = reactExports.useState({ [curMonth]: true });
  const [editBuf, setEditBuf] = reactExports.useState({});
  const [editingMonth, setEditingMonth] = reactExports.useState(null);
  const [saving, setSaving] = reactExports.useState(false);
  const [parsing, setParsing] = reactExports.useState({});
  const iconFor = (name) => {
    var _a;
    const ext = (_a = (name || "").split(".").pop()) == null ? void 0 : _a.toLowerCase();
    if (["jpg", "jpeg", "png", "gif", "webp", "heic", "bmp"].includes(ext)) return "🖼";
    if (["xlsx", "xls", "csv"].includes(ext)) return "📊";
    if (ext === "pdf") return "📄";
    if (["doc", "docx"].includes(ext)) return "📝";
    return "📎";
  };
  const loadFileList = () => fetch("/api/admin/training-imports", { headers: hdrs() }).then((r) => r.json()).then((d) => setFileList(Array.isArray(d) ? d : [])).catch(() => setFileList([]));
  const loadPlan = () => fetch(`/api/admin/training-year-plan?year=${curYear}`, { headers: hdrs() }).then((r) => r.json()).then((d) => setYearPlan(Array.isArray(d) ? d : [])).catch(() => {
  });
  reactExports.useEffect(() => {
    loadFileList();
    loadPlan();
  }, []);
  const upload = async (files) => {
    if (!(files == null ? void 0 : files.length)) return;
    setUploading(true);
    for (const f of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", f);
      const h = { ...hdrs() };
      delete h["Content-Type"];
      await fetch("/api/admin/training-imports", { method: "POST", headers: h, body: fd }).catch(() => {
      });
    }
    setUploading(false);
    loadFileList();
  };
  const delFile = async (id) => {
    if (!confirm("确认删除此文件？")) return;
    await fetch(`/api/admin/training-imports/${id}`, { method: "DELETE", headers: hdrs() });
    setFileList((l) => l.filter((x) => x.id !== id));
  };
  const parseFile = async (id) => {
    setParsing((p) => ({ ...p, [id]: true }));
    await fetch(`/api/admin/training-imports/${id}/parse`, { method: "POST", headers: hdrs() }).catch(() => {
    });
    setFileList((l) => l.map((x) => x.id === id ? { ...x, parse_status: "processing" } : x));
    const poll = setInterval(async () => {
      const r = await fetch("/api/admin/training-imports", { headers: hdrs() }).then((r2) => r2.json()).catch(() => []);
      const f = r.find((x) => x.id === id);
      if ((f == null ? void 0 : f.parse_status) !== "processing") {
        setFileList(r);
        setParsing((p) => ({ ...p, [id]: false }));
        clearInterval(poll);
        if ((f == null ? void 0 : f.parse_status) === "done") loadPlan();
      }
    }, 3e3);
    setTimeout(() => {
      clearInterval(poll);
      setParsing((p) => ({ ...p, [id]: false }));
    }, 9e4);
  };
  const getMonthRows = (m) => {
    var _a;
    return ((_a = yearPlan.find((r) => r.month === m)) == null ? void 0 : _a.sessions) || [];
  };
  const startEdit = (m) => {
    setEditBuf((b) => ({ ...b, [m]: getMonthRows(m).map((r) => ({ ...r })) }));
    setEditingMonth(m);
    setExpanded((e) => ({ ...e, [m]: true }));
  };
  const cancelEdit = (m) => {
    setEditingMonth(null);
  };
  const saveEdit = async (m) => {
    setSaving(true);
    const sessions = editBuf[m] || [];
    await fetch(`/api/admin/training-year-plan/${curYear}/${m}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ sessions }) }).catch(() => {
    });
    setYearPlan((p) => {
      const rest = p.filter((r) => r.month !== m);
      return [...rest, { year: curYear, month: m, sessions }].sort((a, b) => a.month - b.month);
    });
    setEditingMonth(null);
    setSaving(false);
  };
  const bufUpdate = (m, idx, field, val) => setEditBuf((b) => ({ ...b, [m]: b[m].map((r, i) => i === idx ? { ...r, [field]: val } : r) }));
  const bufAdd = (m) => setEditBuf((b) => ({ ...b, [m]: [...b[m] || getMonthRows(m), { item: "", trainType: "实操" }] }));
  const bufDel = (m, idx) => setEditBuf((b) => ({ ...b, [m]: (b[m] || getMonthRows(m)).filter((_, i) => i !== idx) }));
  const statusBadge = (s) => s === "done" ? { t: "已识别", c: "var(--green)" } : s === "processing" ? { t: "识别中…", c: "var(--amber)" } : s === "error" ? { t: "识别失败", c: "var(--red)" } : { t: "待识别", c: "var(--muted)" };
  const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { padding: 0, overflow: "hidden" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px 12px", borderBottom: "1px solid var(--border)" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 10, fontWeight: 600 }, children: "导入培训计划文件" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { style: { display: "block", border: "1px dashed var(--p-blue-60-a40)", borderRadius: 8, padding: "12px", textAlign: "center", cursor: "pointer", background: "var(--p-blue-60-a04)", marginBottom: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type: "file",
            multiple: true,
            accept: "image/*,.xlsx,.xls,.csv,.pdf,.doc,.docx",
            style: { display: "none" },
            onChange: (e) => {
              upload(e.target.files);
              e.target.value = "";
            },
            disabled: uploading
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 16, marginBottom: 2 }, children: uploading ? "⏳" : "＋" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: uploading ? "上传中…" : "点击上传排班图片 / Excel / PDF / Word" })
      ] }),
      fileList && fileList.map((f) => {
        const b = statusBadge(f.parse_status);
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderTop: "1px solid var(--p-navy-22-a35)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 14, flexShrink: 0 }, children: iconFor(f.original_name || f.filename) }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, overflow: "hidden" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: f.original_name || f.filename }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: (f.uploaded_at || "").slice(0, 16) })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: b.c, flexShrink: 0 }, children: b.t }),
          f.parse_status !== "processing" && /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              onClick: () => parseFile(f.id),
              disabled: !!parsing[f.id],
              style: { fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "1px solid var(--p-blue-60-a40)", background: "var(--p-blue-60-a10)", color: "var(--p-blue-68)", cursor: "pointer", flexShrink: 0, opacity: parsing[f.id] ? 0.5 : 1 },
              children: [
                "🤖 ",
                f.parse_status === "done" ? "重新识别" : "识别"
              ]
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("a", { href: `/training-imports/${f.filename}`, target: "_blank", style: { fontSize: 11, color: "var(--muted)", textDecoration: "none", flexShrink: 0 }, children: "查看" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => delFile(f.id), style: { background: "none", border: "none", color: "var(--p-blue-27)", fontSize: 16, cursor: "pointer", padding: 0, flexShrink: 0 }, children: "×" })
        ] }, f.id);
      })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "52px 1fr 64px 80px", background: "var(--p-navy-22-a60)", borderBottom: "1px solid var(--border)" }, children: ["月份", "培训项点", "培训方式", "操作"].map((h) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "7px 8px", fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: 1, textAlign: "center" }, children: h }, h)) }),
    MONTHS.map((m) => {
      const rows = getMonthRows(m);
      const isOpen = !!expanded[m];
      const isCur = m === curMonth;
      const isPast = m < curMonth;
      const isEditing = editingMonth === m;
      const buf = editBuf[m] || rows;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderBottom: "1px solid var(--p-navy-22-a40)" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            onClick: () => setExpanded((e) => ({ ...e, [m]: !isOpen })),
            style: {
              display: "flex",
              alignItems: "center",
              padding: "8px 12px",
              cursor: "pointer",
              background: isCur ? "var(--p-blue-60-a07)" : isPast ? "var(--p-black-00-a12)" : "transparent",
              borderLeft: `3px solid ${isCur ? "var(--blue)" : isPast ? "var(--p-navy-25)" : "transparent"}`
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, fontWeight: isCur ? 700 : 400, color: isCur ? "var(--p-blue-78)" : isPast ? "var(--muted)" : "var(--muted)", minWidth: 56 }, children: [
                m,
                "月 ",
                isCur && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, background: "var(--p-blue-60-a25)", color: "var(--p-blue-68)", borderRadius: 3, padding: "0 4px", marginLeft: 3 }, children: "本月" })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-blue-27)", flex: 1 }, children: rows.length > 0 ? `${rows.length}项` : "暂无" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-blue-27)" }, children: isOpen ? "▾" : "›" })
            ]
          }
        ),
        isOpen && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          (isEditing ? buf : rows).map((r, idx) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "grid", gridTemplateColumns: "52px 1fr 64px 80px", borderTop: "1px solid var(--p-navy-22-a25)", background: idx % 2 === 0 ? "transparent" : "var(--p-black-00-a08)" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "7px 8px", fontSize: 11, color: "var(--muted)", textAlign: "center", alignSelf: "center" }, children: [
              m,
              "/",
              idx + 1
            ] }),
            isEditing ? /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                value: r.item || "",
                onChange: (e) => bufUpdate(m, idx, "item", e.target.value),
                style: { margin: "4px 4px", padding: "4px 6px", background: "var(--input-bg)", border: "1px solid var(--p-blue-33)", borderRadius: 4, color: "var(--text)", fontSize: 11, fontFamily: "inherit", outline: "none" }
              }
            ) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "7px 8px", fontSize: 11, color: "var(--text)", lineHeight: 1.5, alignSelf: "center" }, children: r.item }),
            isEditing ? /* @__PURE__ */ jsxRuntimeExports.jsx(
              "select",
              {
                value: r.trainType || "实操",
                onChange: (e) => bufUpdate(m, idx, "trainType", e.target.value),
                style: { margin: "4px 2px", padding: "4px 4px", background: "var(--input-bg)", border: "1px solid var(--p-blue-33)", borderRadius: 4, color: TYPE_COLOR_YP[r.trainType] || "var(--muted)", fontSize: 11, fontFamily: "inherit", outline: "none" },
                children: TRAIN_TYPES_YP.map((t) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: t, children: t }, t))
              }
            ) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "7px 4px", textAlign: "center", alignSelf: "center" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, padding: "2px 6px", borderRadius: 4, border: `1px solid ${TYPE_COLOR_YP[r.trainType] || "var(--muted)"}44`, color: TYPE_COLOR_YP[r.trainType] || "var(--muted)", background: `${TYPE_COLOR_YP[r.trainType] || "var(--muted)"}11` }, children: r.trainType || "—" }) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "4px 6px", display: "flex", alignItems: "center", justifyContent: "center" }, children: isEditing && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => bufDel(m, idx), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 14, cursor: "pointer", padding: "0 4px" }, children: "×" }) })
          ] }, idx)),
          !isEditing && rows.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "10px 12px", fontSize: 11, color: "var(--p-blue-27)", textAlign: "center" }, children: "暂无培训项点" }),
          isEditing && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "6px 12px", borderTop: "1px solid var(--p-navy-22-a30)", display: "flex", gap: 8, alignItems: "center", background: "var(--p-black-00-a10)" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => bufAdd(m), style: { fontSize: 11, padding: "4px 10px", borderRadius: 5, border: "1px dashed var(--p-blue-60-a40)", background: "var(--p-blue-60-a06)", color: "var(--p-blue-68)", cursor: "pointer", fontFamily: "inherit" }, children: "＋ 添加" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1 } }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => cancelEdit(), style: { fontSize: 11, padding: "4px 10px", borderRadius: 5, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" }, children: "取消" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => saveEdit(m), disabled: saving, style: { fontSize: 11, padding: "4px 12px", borderRadius: 5, border: "none", background: "var(--blue)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }, children: saving ? "保存中…" : "保存" })
          ] }),
          !isEditing && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "5px 12px", borderTop: "1px solid var(--p-navy-22-a20)", background: "var(--p-black-00-a08)", display: "flex", justifyContent: "flex-end" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => startEdit(m), style: { fontSize: 11, padding: "3px 10px", borderRadius: 5, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" }, children: "✎ 修改" }) })
        ] })
      ] }, m);
    })
  ] });
}
function useOverviewUI() {
  const [lbCollapsed, setLbCollapsed] = reactExports.useState(true);
  const [staffListCollapsed, setStaffListCollapsed] = reactExports.useState(true);
  const [allCorrectExpanded, setAllCorrectExpanded] = reactExports.useState(false);
  const [lowErrorExpanded, setLowErrorExpanded] = reactExports.useState(false);
  const [highErrorCollapsed, setHighErrorCollapsed] = reactExports.useState(true);
  const [resetModal, setResetModal] = reactExports.useState(null);
  const [makeupModal, setMakeupModal] = reactExports.useState(null);
  const [remediationModal, setRemediationModal] = reactExports.useState(null);
  const [adminDrillModal, setAdminDrillModal] = reactExports.useState(null);
  const [memberEvalModal, setMemberEvalModal] = reactExports.useState(null);
  const [planDetailModal, setPlanDetailModal] = reactExports.useState(null);
  const [showExportMenu, setShowExportMenu] = reactExports.useState(null);
  const [exportWsModal, setExportWsModal] = reactExports.useState(null);
  const [quizExportSel, setQuizExportSel] = reactExports.useState(/* @__PURE__ */ new Set());
  const [wsMultiMonthSel, setWsMultiMonthSel] = reactExports.useState(null);
  return {
    // 折叠
    lbCollapsed,
    setLbCollapsed,
    staffListCollapsed,
    setStaffListCollapsed,
    allCorrectExpanded,
    setAllCorrectExpanded,
    lowErrorExpanded,
    setLowErrorExpanded,
    highErrorCollapsed,
    setHighErrorCollapsed,
    // 弹窗
    resetModal,
    setResetModal,
    makeupModal,
    setMakeupModal,
    remediationModal,
    setRemediationModal,
    adminDrillModal,
    setAdminDrillModal,
    memberEvalModal,
    setMemberEvalModal,
    planDetailModal,
    setPlanDetailModal,
    // 导出
    showExportMenu,
    setShowExportMenu,
    exportWsModal,
    setExportWsModal,
    quizExportSel,
    setQuizExportSel,
    wsMultiMonthSel,
    setWsMultiMonthSel
  };
}
const currentMonth = () => (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" }).slice(0, 7);
function useOverviewData({ authed, tab, hdrs }) {
  const [overview2, setOverview] = reactExports.useState(null);
  const [lbSessions, setLbSessions] = reactExports.useState([]);
  const [lbSessionsAlltime, setLbSessionsAlltime] = reactExports.useState([]);
  const [weakQuestions, setWeakQuestions] = reactExports.useState([]);
  const [monthMemberCompletion, setMonthMemberCompletion] = reactExports.useState(null);
  const [exportMonths, setExportMonths] = reactExports.useState([]);
  const [remRecords, setRemRecords] = reactExports.useState([]);
  const [remMonth, setRemMonth] = reactExports.useState(currentMonth);
  reactExports.useEffect(() => {
    if (!authed || tab !== "overview") return;
    apiJson("/api/admin/overview", { headers: hdrs() }).then(setOverview).catch(() => {
    });
    apiJson("/api/admin/leaderboard/cycle", { headers: hdrs() }).then((d) => setLbSessions(d.rows || [])).catch(() => {
    });
    apiJson("/api/admin/leaderboard/alltime", { headers: hdrs() }).then((d) => setLbSessionsAlltime(Array.isArray(d) ? d : d.rows || [])).catch(() => {
    });
    apiJson("/api/admin/weak-questions", { headers: hdrs() }).then(setWeakQuestions).catch(() => {
    });
    apiJson("/api/export/months", { headers: hdrs() }).then(setExportMonths).catch(() => {
    });
    apiJson("/api/admin/month-member-completion", { headers: hdrs() }).then(setMonthMemberCompletion).catch(() => {
    });
  }, [tab, authed]);
  reactExports.useEffect(() => {
    if (!authed || tab !== "overview") return;
    apiJson(`/api/admin/remediation/records?month=${remMonth}`, { headers: hdrs() }).then((d) => setRemRecords(Array.isArray(d) ? d : [])).catch(() => setRemRecords([]));
  }, [remMonth, authed, tab]);
  return {
    overview: overview2,
    setOverview,
    lbSessions,
    setLbSessions,
    lbSessionsAlltime,
    setLbSessionsAlltime,
    weakQuestions,
    setWeakQuestions,
    monthMemberCompletion,
    setMonthMemberCompletion,
    exportMonths,
    setExportMonths,
    remRecords,
    setRemRecords,
    remMonth,
    setRemMonth
  };
}
function useBankUI() {
  const [bankExpanded, setBankExpanded] = reactExports.useState({});
  const [manualPickExpanded, setManualPickExpanded] = reactExports.useState({});
  const [bankSectionOpen, setBankSectionOpen] = reactExports.useState({});
  const [bankSubTab, setBankSubTab] = reactExports.useState("quiz");
  const [pinSaveModal, setPinSaveModal] = reactExports.useState(false);
  const [editQModal, setEditQModal] = reactExports.useState(null);
  const [renamingBank, setRenamingBank] = reactExports.useState(null);
  const [pinFormOpen, setPinFormOpen] = reactExports.useState(false);
  const [pinCancelModal, setPinCancelModal] = reactExports.useState(false);
  const [addMode, setAddMode] = reactExports.useState(null);
  const [quizCat, setQuizCat] = reactExports.useState(null);
  const [quizBankId, setQuizBankId] = reactExports.useState(null);
  const [bankQsCache, setBankQsCache] = reactExports.useState({});
  return {
    bankExpanded,
    setBankExpanded,
    manualPickExpanded,
    setManualPickExpanded,
    bankSectionOpen,
    setBankSectionOpen,
    bankSubTab,
    setBankSubTab,
    pinSaveModal,
    setPinSaveModal,
    editQModal,
    setEditQModal,
    renamingBank,
    setRenamingBank,
    pinFormOpen,
    setPinFormOpen,
    pinCancelModal,
    setPinCancelModal,
    addMode,
    setAddMode,
    quizCat,
    setQuizCat,
    quizBankId,
    setQuizBankId,
    bankQsCache,
    setBankQsCache
  };
}
function useBankData({ authed, tab, hdrs }) {
  const [banks, setBanks] = reactExports.useState([]);
  const [addQ, setAddQ] = reactExports.useState({});
  const [aiBankId, setAiBankId] = reactExports.useState("");
  const [qPinned, setQPinned] = reactExports.useState({ ids: [], scope: "none", mode: "emergency", count: 3, bank_id: null });
  const [qSelected, setQSelected] = reactExports.useState([]);
  const [pinScope, setPinScope] = reactExports.useState("shift");
  const [pinFallback, setPinFallback] = reactExports.useState("");
  const [pinCount, setPinCount] = reactExports.useState(3);
  const [pinMode, setPinMode] = reactExports.useState("emergency");
  const [pinRandomBankId, setPinRandomBankId] = reactExports.useState(null);
  const [checkedBankIds, setCheckedBankIds] = reactExports.useState([]);
  const [multiBankIds, setMultiBankIds] = reactExports.useState([]);
  reactExports.useEffect(() => {
    if (!authed || tab !== "banks") return;
    apiJson("/api/banks", { headers: hdrs() }).then((d) => {
      setBanks(d);
      if (d.length > 0) {
        setAiBankId(String(d[0].id));
        setPinFallback(String(d[0].id));
      }
      const manualBank = d.find((b) => b.name === "人工提问");
      if (manualBank) setAddQ((q) => ({ ...q, bank_id: String(manualBank.id) }));
    }).catch(() => {
    });
    apiJson("/api/admin/pinned-questions", { headers: hdrs() }).then((d) => {
      var _a;
      setQPinned(d);
      setQSelected(d.ids || []);
      setPinScope(d.scope === "none" ? "shift" : d.scope);
      setPinFallback(d.bank_fallback_id ? String(d.bank_fallback_id) : "");
      setPinCount(d.count || 3);
      setPinMode(((_a = d.bank_ids) == null ? void 0 : _a.length) > 0 ? "manual" : d.mode || "emergency");
      setPinRandomBankId(d.bank_id || null);
      setCheckedBankIds(d.bank_ids || []);
      setMultiBankIds(d.bank_ids || []);
    }).catch(() => {
    });
  }, [tab, authed]);
  return {
    banks,
    setBanks,
    addQ,
    setAddQ,
    aiBankId,
    setAiBankId,
    qPinned,
    setQPinned,
    qSelected,
    setQSelected,
    pinScope,
    setPinScope,
    pinFallback,
    setPinFallback,
    pinCount,
    setPinCount,
    pinMode,
    setPinMode,
    pinRandomBankId,
    setPinRandomBankId,
    checkedBankIds,
    setCheckedBankIds,
    multiBankIds,
    setMultiBankIds
  };
}
function useLeaveTab({ hdrs }) {
  const [leavePending, setLeavePending] = reactExports.useState([]);
  const [leavePendLoading, setLeavePendLoading] = reactExports.useState(false);
  const [weekBatch, setWeekBatch] = reactExports.useState(null);
  const [weekLoading, setWeekLoading] = reactExports.useState(false);
  const [weekAnchor, setWeekAnchor] = reactExports.useState("");
  const [rejectModal, setRejectModal] = reactExports.useState(null);
  const [rejectReason, setRejectReason] = reactExports.useState("");
  const loadWeekBatch = (week) => {
    setWeekLoading(true);
    const q = week ? `?week=${week}` : "";
    apiJson("/api/leave/week-batch" + q, { headers: hdrs() }).then((d) => {
      if (d == null ? void 0 : d.error) alert("加载失败：" + d.error);
      else setWeekBatch(d);
    }).catch((e) => alert("加载失败：" + e)).finally(() => setWeekLoading(false));
  };
  const markReported = async () => {
    if (!weekBatch) return;
    if (!confirm(`确认「${weekBatch.week_start} ~ ${weekBatch.week_end}」已报车场组？
本周已批准的休假会推进到「已报车场组」。`)) return;
    try {
      const r = await apiJson("/api/leave/week-batch/report", {
        method: "POST",
        headers: hdrs(),
        body: JSON.stringify({ week_start: weekBatch.week_start })
      });
      if (r == null ? void 0 : r.error) alert("操作失败：" + r.error);
      else {
        alert(`已标记 ${r.reported_at}，推进 ${r.advanced} 条记录`);
        loadWeekBatch(weekAnchor || void 0);
        loadLeavePending();
      }
    } catch (e) {
      alert("操作失败：" + e);
    }
  };
  const copyBatchText = async () => {
    if (!(weekBatch == null ? void 0 : weekBatch.text)) return;
    try {
      await navigator.clipboard.writeText(weekBatch.text);
      alert("已复制，可直接粘贴到车场组群里");
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = weekBatch.text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        alert("已复制");
      } catch (_) {
        alert("复制失败，请手动长按选择");
      }
      document.body.removeChild(ta);
    }
  };
  const loadLeavePending = () => {
    setLeavePendLoading(true);
    apiJson("/api/leave/pending", { headers: hdrs() }).then((d) => setLeavePending((d == null ? void 0 : d.records) || [])).catch(() => setLeavePending([])).finally(() => setLeavePendLoading(false));
  };
  const reviewLeave = async (id, action, reason) => {
    try {
      const r = await apiJson(`/api/leave/${id}/review`, {
        method: "POST",
        headers: hdrs(),
        body: JSON.stringify({ action, reason })
      });
      if (r == null ? void 0 : r.error) alert("操作失败：" + r.error);
      else {
        setRejectModal(null);
        setRejectReason("");
        loadLeavePending();
      }
    } catch (e) {
      alert("操作失败：" + e);
    }
  };
  return {
    leavePending,
    setLeavePending,
    leavePendLoading,
    setLeavePendLoading,
    weekBatch,
    setWeekBatch,
    weekLoading,
    setWeekLoading,
    weekAnchor,
    setWeekAnchor,
    rejectModal,
    setRejectModal,
    rejectReason,
    setRejectReason,
    loadWeekBatch,
    markReported,
    copyBatchText,
    loadLeavePending,
    reviewLeave
  };
}
function useMiscTabs({ authed, tab, hdrs }) {
  const [members, setMembers] = reactExports.useState([]);
  const [selectedMember, setSelectedMember] = reactExports.useState(null);
  const [memberDetail, setMemberDetail] = reactExports.useState(null);
  const [settings, setSettings] = reactExports.useState({});
  const [qr, setQr] = reactExports.useState(null);
  const [logs, setLogs] = reactExports.useState([]);
  const [devices, setDevices] = reactExports.useState(null);
  const [wallPosts, setWallPosts] = reactExports.useState([]);
  const [wallLoaded, setWallLoaded] = reactExports.useState(false);
  reactExports.useEffect(() => {
    if (!authed) return;
    if (tab === "members") apiJson("/api/admin/members", { headers: hdrs() }).then(setMembers).catch(() => {
    });
    if (tab === "settings") apiJson("/api/settings", { headers: hdrs() }).then(setSettings).catch(() => {
    });
    if (tab === "qr") apiJson("/api/qrcode").then(setQr).catch(() => {
    });
    if (tab === "logs") apiJson("/api/admin/logs", { headers: hdrs() }).then(setLogs).catch(() => {
    });
    if (tab === "devices") apiJson("/api/admin/login-devices?days=7", { headers: hdrs() }).then(setDevices).catch(() => {
    });
  }, [tab, authed]);
  const loadMemberDetail = async (id) => {
    setSelectedMember(id);
    const d = await apiJson(`/api/admin/member/${id}`, { headers: hdrs() }).catch(() => null);
    setMemberDetail(d);
  };
  return {
    members,
    setMembers,
    selectedMember,
    setSelectedMember,
    memberDetail,
    setMemberDetail,
    settings,
    setSettings,
    qr,
    setQr,
    logs,
    setLogs,
    devices,
    setDevices,
    wallPosts,
    setWallPosts,
    wallLoaded,
    setWallLoaded,
    loadMemberDetail
  };
}
function TrainingGroupsSection({ pwd, staff }) {
  var _a;
  const [groups, setGroups] = reactExports.useState([]);
  const [fixedGlobal, setFixedGlobal] = reactExports.useState([]);
  const [showAddGroup, setShowAddGroup] = reactExports.useState(false);
  const [newGroupName, setNewGroupName] = reactExports.useState("");
  const [editingGroup, setEditingGroup] = reactExports.useState(null);
  const [editingMembers, setEditingMembers] = reactExports.useState(null);
  const [selectedMembers, setSelectedMembers] = reactExports.useState(/* @__PURE__ */ new Set());
  const [assigningStaff, setAssigningStaff] = reactExports.useState(null);
  const [showFixedEditor, setShowFixedEditor] = reactExports.useState(false);
  const [pendingFixed, setPendingFixed] = reactExports.useState(/* @__PURE__ */ new Set());
  const [fixedSaveMsg, setFixedSaveMsg] = reactExports.useState("");
  const hdrs = () => ({ "x-admin-password": pwd, "Content-Type": "application/json" });
  const load = async () => {
    const [g, f] = await Promise.all([
      apiJson("/api/admin/training-groups", { headers: hdrs() }).catch(() => []),
      apiJson("/api/admin/training-fixed-members", { headers: hdrs() }).catch(() => [])
    ]);
    if (Array.isArray(g)) setGroups(g);
    if (Array.isArray(f)) setFixedGlobal(f);
  };
  reactExports.useEffect(() => {
    if (pwd) load();
  }, [pwd]);
  const addGroup = async () => {
    if (!newGroupName.trim()) return;
    await api("/api/admin/training-groups", { method: "POST", headers: hdrs(), body: JSON.stringify({ name: newGroupName.trim() }) });
    setNewGroupName("");
    setShowAddGroup(false);
    load();
  };
  const deleteGroup = async (id) => {
    if (!window.confirm("确认删除该小组？")) return;
    await api(`/api/admin/training-groups/${id}`, { method: "DELETE", headers: hdrs() });
    load();
  };
  const saveGroupEdit = async () => {
    const { id, name, instructor_id } = editingGroup;
    if (!name.trim()) return;
    await api(`/api/admin/training-groups/${id}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ name: name.trim(), instructor_id: instructor_id || null }) });
    setEditingGroup(null);
    load();
  };
  const openMemberEdit = (g) => {
    setEditingMembers(g.id);
    setSelectedMembers(new Set(g.members.map((m) => m.id)));
  };
  const toggleMember = (staffId) => {
    setSelectedMembers((prev) => {
      const s = new Set(prev);
      s.has(staffId) ? s.delete(staffId) : s.add(staffId);
      return s;
    });
  };
  const saveMembers = async () => {
    const members = [...selectedMembers].map((sid) => ({ staff_id: sid, is_fixed: 0 }));
    await api(`/api/admin/training-groups/${editingMembers}/members`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ members }) });
    setEditingMembers(null);
    load();
  };
  const openFixedEditor = () => {
    setPendingFixed(new Set(fixedGlobal));
    setShowFixedEditor(true);
  };
  const saveFixed = async () => {
    setFixedSaveMsg("");
    try {
      const d = await api("/api/admin/training-fixed-members", { method: "PUT", headers: hdrs(), body: JSON.stringify({ staff_ids: [...pendingFixed] }) });
      if (d == null ? void 0 : d.ok) {
        setShowFixedEditor(false);
        setFixedSaveMsg("");
        load();
      } else setFixedSaveMsg("❌ 保存失败：" + ((d == null ? void 0 : d.error) || "未知错误"));
    } catch (e) {
      setFixedSaveMsg("❌ 网络错误");
    }
  };
  const addToGroup = async (groupId) => {
    const g = groups.find((x) => x.id === groupId);
    if (!g) return;
    const existing = g.members.map((m) => ({ staff_id: m.id, is_fixed: 0 }));
    if (existing.some((m) => m.staff_id === assigningStaff.id)) {
      setAssigningStaff(null);
      return;
    }
    await api(`/api/admin/training-groups/${groupId}/members`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ members: [...existing, { staff_id: assigningStaff.id, is_fixed: 0 }] }) });
    setAssigningStaff(null);
    load();
  };
  const allStaff = (staff || []).filter((s) => !s.is_cp);
  const fixedSet = new Set(fixedGlobal);
  const instructorIds = new Set(groups.map((g) => g.instructor_id).filter(Boolean));
  const allGroupMemberIds = new Set(groups.flatMap((g) => g.members.map((m) => m.id)));
  const unassigned = allStaff.filter((s) => !allGroupMemberIds.has(s.id) && !fixedSet.has(s.id) && !instructorIds.has(s.id));
  const staffName = (id) => {
    const s = (staff || []).find((x) => x.id === id);
    return s ? s.real_name || s.name : id;
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 28, borderTop: "1px solid var(--border)", paddingTop: 20 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, fontWeight: 600 }, children: "培训小组管理" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            onClick: openFixedEditor,
            style: { fontSize: 11, padding: "4px 10px", borderRadius: 6, border: "1px solid var(--p-amber-47-a50)", background: fixedGlobal.length ? "var(--p-amber-47-a10)" : "transparent", color: "var(--p-amber-56)", cursor: "pointer", fontFamily: "inherit" },
            children: [
              "固定人员",
              fixedGlobal.length > 0 ? `（${fixedGlobal.length}）` : ""
            ]
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowAddGroup(true), style: { fontSize: 11, padding: "4px 10px", borderRadius: 6, border: "1px solid var(--blue)", background: "transparent", color: "var(--blue)", cursor: "pointer", fontFamily: "inherit" }, children: "＋ 新建小组" })
      ] })
    ] }),
    showAddGroup && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { marginBottom: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 8, fontWeight: 600 }, children: "新建小组" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("input", { value: newGroupName, onChange: (e) => setNewGroupName(e.target.value), placeholder: "如：第一小组", style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 7, padding: "8px 12px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" } }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
          setShowAddGroup(false);
          setNewGroupName("");
        }, style: { flex: 1, padding: "8px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: addGroup, style: { flex: 2, padding: "8px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "确认" })
      ] })
    ] }),
    groups.map((g) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "card", style: { marginBottom: 10 }, children: (editingGroup == null ? void 0 : editingGroup.id) === g.id ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5 }, children: "小组名称" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("input", { value: editingGroup.name, onChange: (e) => setEditingGroup({ ...editingGroup, name: e.target.value }), style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 7, padding: "7px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", marginBottom: 8, boxSizing: "border-box" } }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5 }, children: "负责教员" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("select", { value: editingGroup.instructor_id || "", onChange: (e) => setEditingGroup({ ...editingGroup, instructor_id: e.target.value || null }), style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 7, padding: "7px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", marginBottom: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "", children: "— 暂无 —" }),
        (staff || []).map((s) => /* @__PURE__ */ jsxRuntimeExports.jsxs("option", { value: s.id, children: [
          s.real_name || s.name,
          "（",
          s.id,
          "）"
        ] }, s.id))
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEditingGroup(null), style: { flex: 1, padding: "7px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: saveGroupEdit, style: { flex: 2, padding: "7px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 12, fontWeight: 600, cursor: "pointer" }, children: "保存" })
      ] })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 3 }, children: g.name }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 6 }, children: [
          "教员：",
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)" }, children: g.instructor_id ? staffName(g.instructor_id) : "未指定" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 5 }, children: g.members.length === 0 && fixedGlobal.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: "暂无成员" }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          g.members.filter((m) => !fixedSet.has(m.id) && !m.is_cp).map((m) => /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, padding: "2px 7px", borderRadius: 5, background: "var(--p-blue-60-a12)", border: "1px solid var(--p-blue-60-a30)", color: "var(--p-blue-78)" }, children: m.real_name || m.name }, m.id)),
          fixedGlobal.map((sid) => /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, padding: "2px 7px", borderRadius: 5, background: "var(--p-amber-47-a12)", border: "1px solid var(--p-amber-47-a40)", color: "var(--p-amber-56)", display: "flex", alignItems: "center", gap: 3 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 700 }, children: "固" }),
            staffName(sid)
          ] }, "fx_" + sid)),
          g.members.filter((m) => m.is_cp).map((m) => /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, padding: "2px 7px", borderRadius: 5, background: "var(--p-blue-65-a08)", border: "1px dashed var(--muted)", color: "var(--muted)" }, children: [
            m.real_name || m.name,
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, marginLeft: 3 }, children: "车峰" })
          ] }, "cp_" + m.id))
        ] }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 5 }, children: (() => {
          const cpCnt = g.members.filter((m) => !!m.is_cp).length;
          const normalCnt = g.members.filter((m) => !fixedSet.has(m.id) && !m.is_cp).length;
          const running = normalCnt + (g.instructor_id ? 1 : 0);
          return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            "实际跑车 ",
            running,
            " 人",
            g.instructor_id && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)" }, children: "（含教员1人）" }),
            cpCnt > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)" }, children: [
              " · 车峰 ",
              cpCnt,
              " 人（在册，不参训）"
            ] }),
            cpCnt > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)" }, children: [
              " · 在册共 ",
              running + cpCnt,
              " 人"
            ] }),
            fixedGlobal.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-slate-45)" }, children: [
              " · 另加固定",
              fixedGlobal.length,
              "人"
            ] })
          ] });
        })() })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 5, marginLeft: 10, flexShrink: 0 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => openMemberEdit(g), style: { fontSize: 11, padding: "4px 8px", borderRadius: 6, border: "1px solid var(--p-blue-35)", background: "transparent", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" }, children: "编辑成员" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEditingGroup({ id: g.id, name: g.name, instructor_id: g.instructor_id }), style: { fontSize: 11, padding: "4px 8px", borderRadius: 6, border: "1px solid var(--p-blue-35)", background: "transparent", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" }, children: "编辑小组" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => deleteGroup(g.id), style: { fontSize: 11, padding: "4px 8px", borderRadius: 6, border: "1px solid var(--p-red-31)", background: "transparent", color: "var(--red)", cursor: "pointer", fontFamily: "inherit" }, children: "删除" })
      ] })
    ] }) }) }, g.id)),
    groups.length === 0 && !showAddGroup && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", fontSize: 13, padding: "20px 0" }, children: "暂无培训小组，点击右上角新建" }),
    groups.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 14 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, marginBottom: 7 }, children: [
        "未分配人员（",
        unassigned.length,
        "人）",
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 400, marginLeft: 6 }, children: "点击分配到小组" })
      ] }),
      unassigned.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--green)" }, children: "全员已分配" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 6 }, children: unassigned.map((s) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          onClick: () => setAssigningStaff({ id: s.id, name: s.real_name || s.name }),
          style: { fontSize: 12, padding: "5px 10px", borderRadius: 7, border: "1px dashed var(--p-blue-35)", color: "var(--muted)", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", fontSize: 13 }, children: "＋" }),
            s.real_name || s.name,
            !!s.is_exempt && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, padding: "0 3px", borderRadius: 3, background: "var(--p-blue-47-a20)", color: "var(--muted)" }, children: "免" })
          ]
        },
        s.id
      )) })
    ] }),
    editingMembers !== null && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 }, onClick: () => setEditingMembers(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 420, maxHeight: "82vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, flexShrink: 0 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 15 }, children: [
          "编辑成员 — ",
          (_a = groups.find((g) => g.id === editingMembers)) == null ? void 0 : _a.name
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEditingMembers(null), style: { fontSize: 20, lineHeight: 1, padding: "0 4px", border: "none", background: "transparent", color: "var(--muted)", cursor: "pointer" }, children: "×" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 10, flexShrink: 0 }, children: [
        "已选 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--blue)" }, children: selectedMembers.size }),
        " 人（固定人员自动显示，无需勾选）",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)" }, children: "「车峰」= 临时调整跑车方式，保留组籍但不参与培训名单；取消勾选即真正退出小组" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { overflow: "auto", flex: 1 }, children: [
        (() => {
          const cur = groups.find((g) => g.id === editingMembers);
          const cpExtra = ((cur == null ? void 0 : cur.members) || []).filter((m) => !!m.is_cp).filter((m) => !allStaff.some((s) => String(s.id) === String(m.id)));
          return [...allStaff.filter((s) => !fixedSet.has(s.id)), ...cpExtra];
        })().map((s) => {
          const checked = selectedMembers.has(s.id);
          const isCp = !!s.is_cp;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "div",
            {
              onClick: () => toggleMember(s.id),
              style: {
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 10px",
                borderRadius: 7,
                marginBottom: 4,
                cursor: "pointer",
                background: checked ? isCp ? "var(--p-blue-65-a10)" : "var(--p-navy-25)" : "transparent",
                border: "1px " + (isCp ? "dashed" : "solid") + " " + (checked ? isCp ? "var(--muted)" : "var(--blue)" : "var(--border)")
              },
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 16, height: 16, borderRadius: 3, border: "2px solid " + (checked ? isCp ? "var(--muted)" : "var(--blue)" : "var(--muted)"), background: checked ? isCp ? "var(--muted)" : "var(--blue)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "var(--text)", flexShrink: 0 }, children: checked ? "✓" : "" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: checked && !isCp ? "var(--text)" : "var(--muted)", flex: 1 }, children: s.real_name || s.name }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: s.id }),
                isCp && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, padding: "1px 4px", borderRadius: 3, background: "var(--p-blue-65-a15)", color: "var(--muted)" }, children: "车峰" }),
                !!s.is_exempt && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, padding: "1px 4px", borderRadius: 3, background: "var(--p-blue-47-a20)", color: "var(--muted)" }, children: "免答" })
              ]
            },
            s.id
          );
        }),
        fixedGlobal.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--p-amber-47-a20)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-slate-45)", marginBottom: 6 }, children: "固定人员（自动显示在所有小组末尾）" }),
          fixedGlobal.map((sid) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 7, marginBottom: 3, background: "var(--p-amber-47-a06)", border: "1px solid var(--p-amber-47-a20)" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-amber-56)", fontWeight: 700 }, children: "固" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: "var(--p-slate-45)", flex: 1 }, children: staffName(sid) })
          ] }, sid))
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 12, flexShrink: 0 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEditingMembers(null), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: saveMembers, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: [
          "保存（",
          selectedMembers.size,
          "人）"
        ] })
      ] })
    ] }) }),
    showFixedEditor && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 }, onClick: () => setShowFixedEditor(false), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 400, maxHeight: "80vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, flexShrink: 0 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 15 }, children: "固定培训人员" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowFixedEditor(false), style: { fontSize: 20, lineHeight: 1, padding: "0 4px", border: "none", background: "transparent", color: "var(--muted)", cursor: "pointer" }, children: "×" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 12, flexShrink: 0 }, children: "勾选后将自动显示在所有小组末尾，无需逐个小组添加" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { overflow: "auto", flex: 1 }, children: allStaff.map((s) => {
        const checked = pendingFixed.has(s.id);
        return /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            onClick: () => setPendingFixed((prev) => {
              const ns = new Set(prev);
              ns.has(s.id) ? ns.delete(s.id) : ns.add(s.id);
              return ns;
            }),
            style: {
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 10px",
              borderRadius: 7,
              marginBottom: 4,
              cursor: "pointer",
              background: checked ? "var(--p-amber-47-a10)" : "transparent",
              border: "1px solid " + (checked ? "var(--p-amber-47-a50)" : "var(--border)")
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 16, height: 16, borderRadius: 3, border: "2px solid " + (checked ? "var(--p-amber-56)" : "var(--muted)"), background: checked ? "var(--p-amber-56)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "var(--p-navy-16)", flexShrink: 0, fontWeight: 700 }, children: checked ? "✓" : "" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: checked ? "var(--p-amber-56)" : "var(--muted)", flex: 1 }, children: s.real_name || s.name }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: s.id })
            ]
          },
          s.id
        );
      }) }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 12, flexShrink: 0 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
          setShowFixedEditor(false);
          setFixedSaveMsg("");
        }, style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: saveFixed, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-amber-14),var(--p-amber-44))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: [
          "保存（",
          pendingFixed.size,
          "人）"
        ] })
      ] }),
      fixedSaveMsg && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, marginTop: 8, color: "var(--red)", textAlign: "center" }, children: fixedSaveMsg })
    ] }) }),
    assigningStaff && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 }, onClick: () => setAssigningStaff(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 360 }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 4 }, children: [
        "将 ",
        assigningStaff.name,
        " 加入小组"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 14 }, children: "选择要加入的小组" }),
      groups.map((g) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          onClick: () => addToGroup(g.id),
          style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 14px", borderRadius: 8, border: "1px solid var(--border)", marginBottom: 7, cursor: "pointer", background: "var(--p-navy-10)" },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: "var(--text)" }, children: g.name }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
              g.members.length,
              "人"
            ] })
          ]
        },
        g.id
      )),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setAssigningStaff(null), style: { width: "100%", padding: "9px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer", marginTop: 4 }, children: "取消" })
    ] }) })
  ] });
}
function MembersTab({ members, pwd, onRefresh, selectedMember, setSelectedMember, memberDetail, loadMemberDetail }) {
  const [showAdd, setShowAdd] = reactExports.useState(false);
  const [showBatch, setShowBatch] = reactExports.useState(false);
  const [addForm, setAddForm] = reactExports.useState({ id: "", real_name: "", phone_tail: "", is_exempt: false, is_tester: false, is_cp: false, is_leader: false, is_instructor: false });
  const [addErr, setAddErr] = reactExports.useState("");
  const [batchText, setBatchText] = reactExports.useState("");
  const [batchErr, setBatchErr] = reactExports.useState("");
  const [delConfirm, setDelConfirm] = reactExports.useState(null);
  const [editId, setEditId] = reactExports.useState(null);
  const [editForm, setEditForm] = reactExports.useState({ real_name: "", phone_tail: "", is_exempt: false, is_tester: false, is_cp: false, is_leader: false, is_instructor: false });
  const [editErr, setEditErr] = reactExports.useState("");
  const [batchSelected, setBatchSelected] = reactExports.useState(/* @__PURE__ */ new Set());
  const [batchMode, setBatchMode] = reactExports.useState(false);
  const [showRotation, setShowRotation] = reactExports.useState(false);
  const [rotList, setRotList] = reactExports.useState([]);
  const openRotation = () => {
    const ld = members.filter((m) => !!m.is_leader).sort((a, b) => (a.rotation_order ?? 999) - (b.rotation_order ?? 999) || String(a.id).localeCompare(String(b.id))).map((m) => ({ id: m.id, name: m.real_name || m.name, on_leave: !!m.on_leave }));
    setRotList(ld);
    setShowRotation(true);
  };
  const rotMove = (i, dir) => {
    setRotList((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const cp = [...prev];
      const t = cp[i];
      cp[i] = cp[j];
      cp[j] = t;
      return cp;
    });
  };
  const rotToggleLeave = (i) => setRotList((prev) => prev.map((x, k) => k === i ? { ...x, on_leave: !x.on_leave } : x));
  const saveRotation = async () => {
    const list = rotList.map((x, k) => ({ staff_id: x.id, rotation_order: k + 1, on_leave: x.on_leave ? 1 : 0 }));
    const r = await apiJson("/api/admin/rotation", { method: "PUT", headers: hdrs(), body: JSON.stringify({ list }) }).catch(() => null);
    if (r == null ? void 0 : r.ok) {
      setShowRotation(false);
      onRefresh();
      alert("轮训顺序已保存，下个早班起生效");
    } else alert((r == null ? void 0 : r.error) || "保存失败");
  };
  const hdrs = (extra = {}) => ({ "x-admin-password": pwd, "Content-Type": "application/json", ...extra });
  const toggleSelect = (id) => setBatchSelected((prev) => {
    const s = new Set(prev);
    s.has(id) ? s.delete(id) : s.add(id);
    return s;
  });
  const selectAll = () => setBatchSelected(new Set(members.map((m) => m.id)));
  const clearSelect = () => setBatchSelected(/* @__PURE__ */ new Set());
  const batchSetIdentity = async (is_tester, is_exempt, is_cp = false) => {
    if (batchSelected.size === 0) return;
    const label = is_cp ? "车峰" : is_tester ? "测试" : is_exempt ? "免答" : "正常";
    if (!window.confirm(`将选中的 ${batchSelected.size} 人设为「${label}」身份？`)) return;
    const r = await apiJson("/api/admin/staff/batch-identity", { method: "PUT", headers: hdrs(), body: JSON.stringify({ ids: [...batchSelected], is_tester, is_exempt, is_cp }) }).catch(() => null);
    if (r == null ? void 0 : r.ok) {
      setBatchSelected(/* @__PURE__ */ new Set());
      onRefresh();
    } else alert("操作失败");
  };
  const openEdit = (m) => {
    setEditId(m.id);
    setEditForm({ real_name: m.real_name || "", phone_tail: m.phone_tail || "", is_exempt: !!m.is_exempt, is_tester: !!m.is_tester, is_cp: !!m.is_cp, is_leader: !!m.is_leader, is_instructor: !!m.is_instructor });
    setEditErr("");
  };
  const saveEdit = async () => {
    setEditErr("");
    if (!editForm.real_name.trim()) {
      setEditErr("姓名不能为空");
      return;
    }
    if (editForm.phone_tail && !/^\d{4}$/.test(editForm.phone_tail)) {
      setEditErr("手机尾号须为4位数字");
      return;
    }
    const r = await fetch("/api/staff/" + editId, { method: "PUT", headers: hdrs(), body: JSON.stringify({ real_name: editForm.real_name.trim(), phone_tail: editForm.phone_tail.trim(), is_exempt: editForm.is_exempt, is_tester: !!editForm.is_tester, is_cp: !!editForm.is_cp, is_leader: !!editForm.is_leader, is_instructor: !!editForm.is_instructor }) });
    const d = await r.json();
    if (d.ok) {
      setEditId(null);
      onRefresh();
    } else setEditErr(d.error || "保存失败");
  };
  const addOne = async () => {
    setAddErr("");
    const id = addForm.id.trim().replace(/^Y/i, "");
    if (!id || !addForm.real_name.trim()) {
      setAddErr("工号和姓名不能为空");
      return;
    }
    if (addForm.phone_tail && !/^\d{4}$/.test(addForm.phone_tail)) {
      setAddErr("手机尾号须为4位数字");
      return;
    }
    const r = await fetch("/api/staff", { method: "POST", headers: hdrs(), body: JSON.stringify({ id, real_name: addForm.real_name.trim(), phone_tail: addForm.phone_tail.trim(), is_exempt: addForm.is_exempt, is_tester: !!addForm.is_tester, is_cp: !!addForm.is_cp, is_leader: !!addForm.is_leader, is_instructor: !!addForm.is_instructor }) });
    const d = await r.json();
    if (d.ok) {
      setShowAdd(false);
      setAddForm({ id: "", real_name: "", phone_tail: "", is_exempt: false, is_tester: false, is_cp: false, is_leader: false, is_instructor: false });
      onRefresh();
    } else setAddErr(d.error || "添加失败");
  };
  const batchImport = async () => {
    setBatchErr("");
    const lines = batchText.trim().split("\n").filter(Boolean);
    const list = [];
    for (const line of lines) {
      const parts = line.split(/[,，\t]+/).map((s) => s.trim());
      if (parts.length < 2) {
        setBatchErr(`格式错误：${line}（需要 姓名,工号 或 姓名,工号,手机尾号）`);
        return;
      }
      list.push({ real_name: parts[0], id: parts[1].replace(/^Y/i, ""), phone_tail: parts[2] || "" });
    }
    const r = await fetch("/api/staff/batch", { method: "POST", headers: hdrs(), body: JSON.stringify(list) });
    const d = await r.json();
    if (d.ok) {
      setShowBatch(false);
      setBatchText("");
      onRefresh();
    } else setBatchErr(d.error || "导入失败");
  };
  const delStaff = async (id) => {
    await fetch("/api/staff/" + id, { method: "DELETE", headers: hdrs() });
    setDelConfirm(null);
    setEditId(null);
    onRefresh();
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
    (() => {
      const leaders = members.filter((m) => !!m.is_leader).sort((a, b) => (a.rotation_order ?? 999) - (b.rotation_order ?? 999) || String(a.id).localeCompare(String(b.id)));
      if (!leaders.length) return null;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, padding: "8px 12px 6px", flexWrap: "wrap" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0, marginRight: 2 }, children: "班组长" }),
        leaders.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => openEdit(m), style: { display: "flex", flexDirection: "column", gap: 1, padding: "5px 12px", background: m.on_leave ? "var(--p-blue-65-a08)" : "var(--p-amber-50-a08)", border: `1px solid ${m.on_leave ? "var(--p-blue-65-a40)" : "var(--p-amber-50-a38)"}`, borderRadius: 6, cursor: "pointer", minWidth: 56, opacity: m.on_leave ? 0.75 : 1 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, fontWeight: 700, color: m.on_leave ? "var(--muted)" : "var(--p-amber-56)", whiteSpace: "nowrap" }, children: m.real_name || "（未设）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: m.on_leave ? "var(--muted)" : "var(--p-amber-43)" }, children: m.on_leave ? "休假中" : "班组长" })
        ] }, m.id)),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: openRotation, style: { fontSize: 11, padding: "4px 9px", borderRadius: 6, border: "1px solid var(--p-amber-50-a40)", background: "var(--p-amber-50-a08)", color: "var(--p-amber-56)", cursor: "pointer", flexShrink: 0 }, children: "⚙ 轮训" })
      ] });
    })(),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, padding: "4px 12px", marginBottom: 4, flexWrap: "wrap" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
        setBatchMode((m) => !m);
        clearSelect();
      }, style: { fontSize: 11, padding: "4px 10px", borderRadius: 6, border: `1px solid ${batchMode ? "var(--blue)" : "var(--border)"}`, background: batchMode ? "var(--p-blue-60-a15)" : "none", color: batchMode ? "var(--blue)" : "var(--muted)", cursor: "pointer" }, children: batchMode ? "退出批量" : "批量编辑" }),
      batchMode && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: selectAll, style: { fontSize: 11, padding: "4px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "none", color: "var(--muted)", cursor: "pointer" }, children: "全选" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: clearSelect, style: { fontSize: 11, padding: "4px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "none", color: "var(--muted)", cursor: "pointer" }, children: "清空" }),
        batchSelected.size > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--blue)", marginLeft: 2 }, children: [
          "已选",
          batchSelected.size,
          "人"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 5, marginLeft: "auto" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => batchSetIdentity(false, false), style: { fontSize: 11, padding: "4px 9px", borderRadius: 6, border: "1px solid var(--p-green-45-a40)", background: "var(--p-green-45-a10)", color: "var(--p-green-58)", cursor: "pointer", opacity: batchSelected.size ? 1 : 0.4 }, children: "正常" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => batchSetIdentity(true, false), style: { fontSize: 11, padding: "4px 9px", borderRadius: 6, border: "1px solid var(--p-purple-65-a40)", background: "var(--p-purple-65-a10)", color: "var(--p-purple-75)", cursor: "pointer", opacity: batchSelected.size ? 1 : 0.4 }, children: "测试" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => batchSetIdentity(false, true), style: { fontSize: 11, padding: "4px 9px", borderRadius: 6, border: "1px solid var(--p-blue-47-a40)", background: "var(--p-blue-47-a10)", color: "var(--muted)", cursor: "pointer", opacity: batchSelected.size ? 1 : 0.4 }, children: "免答" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => batchSetIdentity(false, false, true), style: { fontSize: 11, padding: "4px 9px", borderRadius: 6, border: "1px solid var(--p-amber-47-a40)", background: "var(--p-amber-47-a10)", color: "var(--p-amber-47)", cursor: "pointer", opacity: batchSelected.size ? 1 : 0.4 }, children: "车峰" })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "5px 6px", marginBottom: 10 }, children: [
      members.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { gridColumn: "1/-1", padding: "20px", textAlign: "center", color: "var(--muted)", fontSize: 13 }, children: "暂无人员，请添加" }),
      (() => {
        const sg = (arr) => [...arr].sort((a, b) => String(b.id).localeCompare(String(a.id)));
        const pure = sg(members.filter((m) => !m.is_leader && !m.is_instructor && !m.is_exempt && !m.is_cp && !m.is_tester));
        const instr = sg(members.filter((m) => !!m.is_instructor && !m.is_leader));
        const exempt = sg(members.filter((m) => !!m.is_exempt && !m.is_leader && !m.is_instructor));
        const others = sg(members.filter((m) => !m.is_leader && !m.is_instructor && !m.is_exempt && (!!m.is_cp || !!m.is_tester)));
        return [...pure, ...instr, ...exempt, ...others];
      })().map((m) => {
        const isDup = members.filter((x) => x.real_name === m.real_name).length > 1;
        let nameCol, bg, border;
        if (m.is_instructor) {
          nameCol = "var(--p-blue-68)";
          bg = "var(--p-blue-60-a07)";
          border = "var(--p-blue-60-a28)";
        } else if (m.is_exempt) {
          nameCol = "var(--muted)";
          bg = "var(--p-blue-47-a07)";
          border = "var(--p-blue-47-a28)";
        } else if (m.is_cp) {
          nameCol = "var(--p-amber-53)";
          bg = "var(--p-amber-53-a07)";
          border = "var(--p-amber-53-a28)";
        } else if (m.is_tester) {
          nameCol = "var(--p-purple-75)";
          bg = "var(--p-purple-65-a07)";
          border = "var(--p-purple-65-a25)";
        } else {
          nameCol = "var(--text)";
          bg = "var(--p-navy-10-a80)";
          border = "var(--p-navy-22-a80)";
        }
        if (isDup) nameCol = "var(--p-red-82)";
        if (batchSelected.has(m.id)) {
          bg = "var(--p-blue-60-a15)";
          border = "var(--p-blue-60-a55)";
        }
        return /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            onClick: () => batchMode ? toggleSelect(m.id) : openEdit(m),
            style: { display: "flex", flexDirection: "column", gap: 2, padding: "6px 8px", background: bg, border: `1px solid ${border}`, borderRadius: 6, minWidth: 0, cursor: "pointer", position: "relative" },
            children: [
              batchMode && /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "checkbox", checked: batchSelected.has(m.id), onChange: () => toggleSelect(m.id), onClick: (e) => e.stopPropagation(), style: { position: "absolute", top: 5, right: 5, width: 13, height: 13, accentColor: "var(--blue)" } }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, fontWeight: 700, color: nameCol, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", paddingRight: batchMode ? 16 : 0 }, children: m.real_name || "（未设）" }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", display: "flex", gap: 3, flexWrap: "wrap", alignItems: "center" }, children: [
                !!m.is_instructor && /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: "教员", color: "var(--blue)" }),
                !!m.is_leader && /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: "组长", color: "var(--amber)" }),
                !!m.is_exempt && !m.is_leader && /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: "免答", color: "var(--muted)" }),
                !!m.is_tester && /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: "测", color: "var(--p-purple-65)" }),
                !!m.is_cp && /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: m.group_name ? `峰·${(m.group_name.match(/[一二三四五六七八九十\d]+/) || [""])[0]}组` : "峰·未归组", color: m.group_name ? "var(--p-amber-47)" : "var(--red)" })
              ] })
            ]
          },
          m.id
        );
      })
    ] }),
    showRotation && (() => {
      if (rotList.length === 0) return null;
      return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 230, padding: 16 }, onClick: () => setShowRotation(false), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { background: "var(--p-navy-16)", borderRadius: 12, width: "100%", maxWidth: 340, maxHeight: "88vh", display: "flex", flexDirection: "column" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, fontSize: 14, color: "var(--text)" }, children: "班组长轮训" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: "调整先后/勾休假，下个早班起生效" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowRotation(false), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer", lineHeight: 1 }, children: "×" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, overflowY: "auto", padding: "12px 16px" }, children: [
          rotList.map((x, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 7, background: x.on_leave ? "var(--p-blue-65-a08)" : "var(--p-navy-07-a40)", border: `1px solid ${x.on_leave ? "var(--p-blue-65-a30)" : "var(--border)"}`, marginBottom: 6 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--muted)", width: 16, flexShrink: 0 }, children: ["①", "②", "③", "④"][i] || i + 1 }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1, fontSize: 13, color: x.on_leave ? "var(--muted)" : "var(--text)", fontWeight: x.on_leave ? 400 : 600 }, children: x.name }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { onClick: () => rotToggleLeave(i), style: { display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer", userSelect: "none" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: x.on_leave ? "var(--muted)" : "var(--muted)" }, children: "休假" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { width: 30, height: 16, borderRadius: 8, background: x.on_leave ? "var(--amber)" : "var(--p-blue-35-a50)", position: "relative", transition: "background .2s", flexShrink: 0 }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { position: "absolute", top: 2, width: 12, height: 12, borderRadius: 6, background: "var(--p-white-100)", transition: "left .2s", left: x.on_leave ? 16 : 2 } }) })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => rotMove(i, -1), disabled: i === 0, style: { fontSize: 12, color: i === 0 ? "var(--muted)" : "var(--p-blue-68)", background: "none", border: "none", cursor: i === 0 ? "default" : "pointer", padding: "0 3px" }, children: "↑" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => rotMove(i, 1), disabled: i === rotList.length - 1, style: { fontSize: 12, color: i === rotList.length - 1 ? "var(--muted)" : "var(--p-blue-68)", background: "none", border: "none", cursor: i === rotList.length - 1 ? "default" : "pointer", padding: "0 3px" }, children: "↓" })
          ] }, x.id)),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.6, marginTop: 8 }, children: "提示：班组长休假时勾「休假」，剩余班组长自动轮流；休假结束取消勾选即自动回岗。" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, padding: "12px 16px", borderTop: "1px solid var(--border)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowRotation(false), style: { flex: 1, padding: "9px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: saveRotation, style: { flex: 2, padding: "9px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--p-blue-53))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer" }, children: "保存" })
        ] })
      ] }) });
    })(),
    editId && (() => {
      const m = members.find((x) => x.id === editId);
      if (!m) return null;
      return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 }, onClick: () => {
        setEditId(null);
        setDelConfirm(null);
      }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 380 }, onClick: (e) => e.stopPropagation(), children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 15 }, children: "编辑人员" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
            delConfirm === m.id ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-red-82)" }, children: "确认删除？" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setDelConfirm(null), style: { fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" }, children: "取消" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => delStaff(m.id), style: { fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "none", background: "var(--red)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }, children: "删除" })
            ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setDelConfirm(m.id), style: { fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "1px solid var(--p-red-60-a40)", background: "transparent", color: "var(--red)", cursor: "pointer", fontFamily: "inherit" }, children: "删除此人" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
              setEditId(null);
              setDelConfirm(null);
            }, style: { fontSize: 20, lineHeight: 1, padding: "0 4px", border: "none", background: "transparent", color: "var(--muted)", cursor: "pointer" }, children: "×" })
          ] })
        ] }),
        [["姓名", "real_name", "请输入姓名"], ["手机后4位", "phone_tail", "如：1234"]].map(([lbl, key, ph]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { style: { display: "block", fontSize: 11, color: "var(--muted)", marginBottom: 3 }, children: lbl }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              value: editForm[key],
              onChange: (e) => setEditForm((f) => ({ ...f, [key]: e.target.value })),
              placeholder: ph,
              maxLength: key === "phone_tail" ? 4 : 20,
              style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }
            }
          )
        ] }, key)),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 7, marginBottom: 10 }, children: [
          ["ld_" + m.id, "is_leader", "班组长（最高权限，免答题，免月度任务）", "var(--amber)"],
          ["inst_" + m.id, "is_instructor", "教员（可编辑培训计划）", "var(--blue)"],
          ["ex_" + m.id, "is_exempt", "免答（仅免每套班答题）", "var(--muted)"],
          ["ts_" + m.id, "is_tester", "测试员（积分标注测试）", "var(--p-purple-75)"],
          ["cp_" + m.id, "is_cp", "车峰（不计入答题统计）", "var(--p-amber-47)"]
        ].map(([id, key, label, color]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "checkbox", id, checked: !!editForm[key], onChange: (e) => setEditForm((f) => ({ ...f, [key]: e.target.checked })), style: { width: 15, height: 15, accentColor: "var(--blue)" } }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { htmlFor: id, style: { fontSize: 12, color, cursor: "pointer" }, children: label })
        ] }, key)) }),
        editErr && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { color: "var(--red)", fontSize: 12, marginBottom: 6 }, children: [
          "⚠ ",
          editErr
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
            setEditId(null);
            setDelConfirm(null);
          }, style: { flex: 1, padding: "9px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: saveEdit, style: { flex: 2, padding: "9px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "保存" })
        ] })
      ] }) });
    })(),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginBottom: 12 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
        setShowAdd((v) => !v);
        setShowBatch(false);
      }, style: { flex: 1, padding: "11px", borderRadius: 9, border: "1px solid var(--blue)", background: showAdd ? "var(--p-blue-60-a12)" : "transparent", color: "var(--blue)", fontFamily: "inherit", fontSize: 13, cursor: "pointer", fontWeight: 600 }, children: "＋ 添加人员" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
        setShowBatch((v) => !v);
        setShowAdd(false);
      }, style: { flex: 1, padding: "11px", borderRadius: 9, border: "1px solid var(--green)", background: showBatch ? "var(--p-green-45-a10)" : "transparent", color: "var(--green)", fontFamily: "inherit", fontSize: 13, cursor: "pointer", fontWeight: 600 }, children: "📋 批量导入" })
    ] }),
    showAdd && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { marginBottom: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 12, fontWeight: 600 }, children: "添加人员" }),
      [
        ["姓名 *", "real_name", "请输入真实姓名", "text"],
        ["工号 * （输入数字，Y自动补全）", "id", "如：3743", "text"],
        ["手机后4位（用于登录验证）", "phone_tail", "如：1234", "text"]
      ].map(([lbl, key, ph, type]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { style: { display: "block", fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: lbl }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type,
            value: addForm[key],
            onChange: (e) => setAddForm((f) => ({ ...f, [key]: e.target.value })),
            placeholder: ph,
            maxLength: key === "phone_tail" ? 4 : 20,
            style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 7, padding: "9px 12px", color: "var(--text)", fontSize: 14, fontFamily: "inherit", outline: "none" }
          }
        )
      ] }, key)),
      [
        ["add_ld", "is_leader", "班组长（最高权限，免答题，免月度任务）", "var(--amber)"],
        ["add_inst", "is_instructor", "教员（可编辑培训计划）", "var(--blue)"],
        ["exempt", "is_exempt", "免答（仅免每套班答题）", "var(--muted)"],
        ["tester", "is_tester", "测试员（积分标注测试）", "var(--p-purple-75)"],
        ["add_cp", "is_cp", "车峰（不计入答题统计）", "var(--p-amber-47)"]
      ].map(([id, key, label, color]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "checkbox", id, checked: !!addForm[key], onChange: (e) => setAddForm((f) => ({ ...f, [key]: e.target.checked })), style: { width: 16, height: 16 } }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { htmlFor: id, style: { fontSize: 12, color, cursor: "pointer" }, children: label })
      ] }, key)),
      addErr && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { color: "var(--red)", fontSize: 12, marginBottom: 8 }, children: [
        "⚠ ",
        addErr
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowAdd(false), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: addOne, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "确认添加" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(TrainingGroupsSection, { pwd, staff: members }),
    showBatch && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { marginBottom: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 6, fontWeight: 600 }, children: "批量导入" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 10, lineHeight: 1.8 }, children: [
        "每行一人，格式：",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { style: { color: "var(--gold)" }, children: "姓名,工号,手机后4位" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "示例：",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { style: { color: "var(--muted)" }, children: "张三,3743,1234" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "手机尾号可留空，工号不用写Y前缀"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "textarea",
        {
          value: batchText,
          onChange: (e) => setBatchText(e.target.value),
          placeholder: "张三,3743,1234\n李四,3788,5678\n王五,3701",
          rows: 8,
          style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 7, padding: "10px 12px", color: "var(--text)", fontSize: 13, fontFamily: "monospace", outline: "none", resize: "vertical" }
        }
      ),
      batchErr && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { color: "var(--red)", fontSize: 12, marginTop: 6 }, children: [
        "⚠ ",
        batchErr
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
          setShowBatch(false);
          setBatchText("");
        }, style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: batchImport, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-green-45-a53),var(--green))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: [
          "导入 ",
          batchText.trim().split("\n").filter(Boolean).length,
          " 人"
        ] })
      ] })
    ] })
  ] });
}
function LeaveTab({
  weekBatch,
  weekLoading,
  weekAnchor,
  setWeekAnchor,
  leavePending,
  leavePendLoading,
  loadLeavePending,
  rejectModal,
  setRejectModal,
  rejectReason,
  setRejectReason,
  reviewLeave,
  loadWeekBatch,
  hdrs,
  copyBatchText,
  markReported
}) {
  var _a, _b;
  const [bdMode, setBdMode] = reactExports.useState("report");
  const [copiedWhich, setCopiedWhich] = reactExports.useState("");
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "0 2px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 11, padding: "11px 13px", marginBottom: 12 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 9 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12.5, fontWeight: 700, color: "var(--text)" }, children: "周报批清单" }),
        weekBatch && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10.5, color: "var(--muted)" }, children: [
          weekBatch.week_start,
          " ~ ",
          weekBatch.week_end
        ] }),
        (weekBatch == null ? void 0 : weekBatch.reported_at) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
          fontSize: 9.5,
          padding: "1px 6px",
          borderRadius: 5,
          background: "rgba(92,194,124,0.16)",
          border: "1px solid rgba(92,194,124,0.5)",
          color: "#5cc27c"
        }, children: "已报" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type: "date",
            value: weekAnchor,
            onChange: (e) => {
              setWeekAnchor(e.target.value);
              if (e.target.value) loadWeekBatch(e.target.value);
            },
            style: {
              flex: "1 1 120px",
              fontSize: 11.5,
              padding: "6px 8px",
              borderRadius: 7,
              background: "var(--card-deep)",
              border: "1px solid var(--border)",
              color: "var(--text)",
              fontFamily: "var(--font)"
            }
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: () => loadWeekBatch(void 0),
            style: {
              fontSize: 11.5,
              padding: "6px 12px",
              borderRadius: 7,
              background: "rgba(91,155,250,0.16)",
              border: "1px solid rgba(91,155,250,0.5)",
              color: "#7ec8f0",
              cursor: "pointer",
              fontWeight: 600
            },
            children: weekBatch ? "刷新" : "加载下周"
          }
        )
      ] }),
      weekLoading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11.5, color: "var(--muted)", padding: "14px 0", textAlign: "center" }, children: "加载中…" }),
      !weekLoading && weekBatch && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 9, fontSize: 11.5 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--text)" }, children: [
            "休假 ",
            /* @__PURE__ */ jsxRuntimeExports.jsx("b", { children: weekBatch.total_people }),
            " 人"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)" }, children: [
            "日名额 ",
            weekBatch.quota,
            " 人"
          ] }),
          weekBatch.over_quota_days.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "#e8723c", fontWeight: 700 }, children: [
            "⚠ ",
            weekBatch.over_quota_days.length,
            " 天超名额"
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 4, marginBottom: 11 }, children: weekBatch.per_day.map((d) => {
          const over = d.count > weekBatch.quota;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, textAlign: "center" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 9, color: "var(--muted)", marginBottom: 3 }, children: d.label }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
              height: 26,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              fontWeight: 800,
              background: d.count === 0 ? "var(--card-deep)" : over ? "rgba(232,114,60,0.22)" : "rgba(91,155,250,0.20)",
              border: `1px solid ${d.count === 0 ? "var(--border)" : over ? "rgba(232,114,60,0.6)" : "rgba(91,155,250,0.5)"}`,
              color: d.count === 0 ? "var(--muted)" : over ? "#e8723c" : "#7ec8f0"
            }, children: d.count }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 8.5, color: "var(--muted)", marginTop: 2 }, children: d.date.slice(8) })
          ] }, d.date);
        }) }),
        weekBatch.people.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11.5, color: "var(--muted)", padding: "12px 0", textAlign: "center" }, children: "本周无已批准的休假" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginBottom: 10 }, children: weekBatch.people.map((p, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "6px 0",
          borderBottom: i < weekBatch.people.length - 1 ? "1px solid var(--border)" : "none",
          fontSize: 11.5
        }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { width: 16, color: "var(--muted)", fontSize: 10 }, children: i + 1 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 700, color: "var(--text)", minWidth: 52 }, children: p.real_name }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1, color: "var(--muted)", fontSize: 10.5 }, children: p.items.map((it) => `${it.start.slice(5)}~${it.end.slice(5)}${it.leave_type ? "（" + it.leave_type + "）" : ""}`).join("、") }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontWeight: 700, color: "var(--text)" }, children: [
            p.total_days,
            "天"
          ] })
        ] }, p.staff_id)) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 6, marginBottom: 8 }, children: [["report", "发车场组"], ["attendance", "报考勤员"]].map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: () => setBdMode(k),
            style: {
              flex: 1,
              padding: "6px 0",
              borderRadius: 7,
              fontSize: 11.5,
              cursor: "pointer",
              fontWeight: bdMode === k ? 700 : 400,
              background: bdMode === k ? "rgba(91,155,250,0.18)" : "transparent",
              border: `1px solid ${bdMode === k ? "rgba(91,155,250,0.55)" : "var(--border)"}`,
              color: bdMode === k ? "#7ec8f0" : "var(--muted)"
            },
            children: label
          },
          k
        )) }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 9 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 10.5, color: "var(--muted)" }, children: bdMode === "report" ? "发给车场组班组长" : "报给考勤员（一人一行）" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: () => {
                  const t = bdMode === "report" ? weekBatch.text : weekBatch.attendance_text;
                  navigator.clipboard.writeText(t || "").then(() => {
                    setCopiedWhich(bdMode);
                    setTimeout(() => setCopiedWhich(""), 1800);
                  });
                },
                style: {
                  marginLeft: "auto",
                  padding: "3px 10px",
                  borderRadius: 6,
                  fontSize: 10.5,
                  cursor: "pointer",
                  background: "rgba(91,155,250,0.16)",
                  border: "1px solid rgba(91,155,250,0.45)",
                  color: "#7ec8f0"
                },
                children: copiedWhich === bdMode ? "✓ 已复制" : "复制"
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("pre", { style: {
            margin: 0,
            padding: "9px 10px",
            borderRadius: 8,
            fontSize: 10.5,
            lineHeight: 1.75,
            background: "var(--card-deep)",
            border: "1px solid var(--border)",
            color: "var(--text)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
            maxHeight: 200,
            overflowY: "auto",
            fontFamily: "inherit"
          }, children: bdMode === "report" ? weekBatch.text || "（空）" : weekBatch.attendance_text || "（空）" }),
          bdMode === "attendance" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 9.5, color: "var(--muted)", marginTop: 4, lineHeight: 1.6 }, children: [
            "共 ",
            ((_a = weekBatch.attendance_lines) == null ? void 0 : _a.length) || 0,
            " 行",
            ((_b = weekBatch.attendance_lines) == null ? void 0 : _b.some((l) => l.includes("年12月"))) ? "（含跨月拆段）" : ""
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 7 }, children: [
          !weekBatch.reported_at && /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: markReported,
              style: {
                flex: 1,
                padding: "8px 0",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                background: "rgba(92,194,124,0.18)",
                border: "1px solid rgba(92,194,124,0.5)",
                color: "#5cc27c"
              },
              children: "标记已报"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: async () => {
                try {
                  const base = typeof window !== "undefined" && window.__API_BASE__ || "";
                  const res = await fetch(`${base}/api/leave/export?year=${weekBatch.week_start.slice(0, 4)}`, { headers: hdrs() });
                  if (!res.ok) throw new Error("导出失败 " + res.status);
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `乘务四组休假记录_${weekBatch.week_start.slice(0, 4)}.xlsx`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                } catch (e) {
                  alert(String(e.message || e));
                }
              },
              style: {
                flex: 1,
                padding: "8px 0",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                background: "rgba(232,167,38,0.16)",
                border: "1px solid rgba(232,167,38,0.5)",
                color: "#e8a726"
              },
              children: "⬇ 导出Excel"
            }
          )
        ] }),
        weekBatch.reported_at && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 10.5, color: "#5cc27c", marginTop: 8, textAlign: "center" }, children: [
          "已于 ",
          weekBatch.reported_at,
          " 报车场组"
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(ReliefBlock, { hdrs, weekStart: weekBatch == null ? void 0 : weekBatch.week_start }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(WindowClosedBlock, { hdrs, weekStart: weekBatch == null ? void 0 : weekBatch.week_start }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12.5, fontWeight: 700, color: "var(--text)" }, children: "休假审批" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10.5, color: "var(--muted)" }, children: [
        "待审 ",
        leavePending.length,
        " 条"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: loadLeavePending,
          style: { marginLeft: "auto", fontSize: 11, padding: "4px 10px", borderRadius: 6, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer" },
          children: "刷新"
        }
      )
    ] }),
    leavePendLoading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11.5, color: "var(--muted)", padding: "20px 0", textAlign: "center" }, children: "加载中…" }),
    !leavePendLoading && leavePending.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11.5, color: "var(--muted)", padding: "24px 0", textAlign: "center" }, children: "没有待审的休假申请" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: leavePending.map((r) => {
      const isCancel = r.status === "cancel_pending";
      const bal = r.balance;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--card)", border: `1px solid ${isCancel ? "rgba(232,167,38,0.55)" : "var(--border)"}`, borderRadius: 11, padding: "11px 13px" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, fontWeight: 700, color: "var(--text)" }, children: r.real_name || r.name || r.staff_id }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 10, color: "var(--muted)" }, children: r.staff_id }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            fontSize: 10.5,
            padding: "1px 7px",
            borderRadius: 5,
            background: "rgba(91,155,250,0.16)",
            border: "1px solid rgba(91,155,250,0.4)",
            color: "#7ec8f0"
          }, children: r.leave_type }),
          isCancel && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            fontSize: 10,
            padding: "1px 7px",
            borderRadius: 5,
            background: "rgba(232,167,38,0.16)",
            border: "1px solid rgba(232,167,38,0.5)",
            color: "#e8a726"
          }, children: "撤销待批" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: "auto", fontSize: 10, color: "var(--muted)" }, children: r.created_at })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12.5, color: "var(--text)", marginBottom: 6 }, children: [
          r.start_date,
          " ~ ",
          r.end_date,
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { marginLeft: 8, fontSize: 11.5, fontWeight: 700, color: isCancel ? "var(--muted)" : "var(--p-amber-61,#e4bd48)" }, children: [
            "扣 ",
            r.days,
            " 天"
          ] })
        ] }),
        isCancel && r.cancel_reason && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          fontSize: 11,
          color: "#e8a726",
          background: "rgba(232,167,38,0.10)",
          border: "1px solid rgba(232,167,38,0.3)",
          borderRadius: 8,
          padding: "6px 9px",
          marginBottom: 8,
          lineHeight: 1.6
        }, children: [
          "撤销原因：",
          r.cancel_reason
        ] }),
        bal && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          fontSize: 10.5,
          lineHeight: 1.7,
          marginBottom: 8,
          padding: "6px 9px",
          borderRadius: 8,
          background: bal.enough ? "rgba(92,194,124,0.10)" : "rgba(232,114,60,0.12)",
          border: `1px solid ${bal.enough ? "rgba(92,194,124,0.32)" : "rgba(232,114,60,0.42)"}`,
          color: bal.enough ? "#5cc27c" : "#e8723c"
        }, children: [
          "年休余额 ",
          bal.left,
          " 天（应得 ",
          bal.total,
          " · 已休 ",
          bal.used,
          "） ，本次扣 ",
          bal.need,
          " 天 → 批后剩 ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("b", { children: bal.after }),
          " 天",
          !bal.enough && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
            "余额不够，请人工确认后再批"
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8 }, children: isCancel ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => reviewLeave(r.id, "approve-cancel"),
              style: {
                flex: 1,
                padding: "7px 0",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                background: "rgba(92,194,124,0.18)",
                border: "1px solid rgba(92,194,124,0.5)",
                color: "#5cc27c"
              },
              children: "同意撤销"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => reviewLeave(r.id, "reject-cancel", "撤销未被同意"),
              style: {
                flex: 1,
                padding: "7px 0",
                borderRadius: 8,
                fontSize: 12,
                cursor: "pointer",
                background: "transparent",
                border: "1px solid var(--p-red-60)",
                color: "var(--p-red-60)"
              },
              children: "不同意"
            }
          )
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => reviewLeave(r.id, "approve"),
              style: {
                flex: 1,
                padding: "7px 0",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                background: bal && !bal.enough ? "rgba(232,114,60,0.18)" : "rgba(92,194,124,0.18)",
                border: `1px solid ${bal && !bal.enough ? "rgba(232,114,60,0.55)" : "rgba(92,194,124,0.5)"}`,
                color: bal && !bal.enough ? "#e8723c" : "#5cc27c"
              },
              children: "批准"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => {
                setRejectModal(r);
                setRejectReason("");
              },
              style: {
                flex: 1,
                padding: "7px 0",
                borderRadius: 8,
                fontSize: 12,
                cursor: "pointer",
                background: "transparent",
                border: "1px solid var(--p-red-60)",
                color: "var(--p-red-60)"
              },
              children: "驳回"
            }
          )
        ] }) })
      ] }, r.id);
    }) }),
    rejectModal && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        style: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 50 },
        onClick: () => setRejectModal(null),
        children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { width: "100%", maxWidth: 340, background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: "18px 16px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 14, fontWeight: 700, color: "var(--text)", marginBottom: 10 }, children: [
            "驳回 ",
            rejectModal.real_name || rejectModal.staff_id,
            " 的申请"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              value: rejectReason,
              onChange: (e) => setRejectReason(e.target.value),
              placeholder: "驳回原因（会告知本人）",
              maxLength: 60,
              style: { width: "100%", boxSizing: "border-box", background: "var(--card-deep)", border: "1px solid var(--border)", borderRadius: 9, padding: "9px 11px", fontSize: 12.5, color: "var(--text)", outline: "none", marginBottom: 12 }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: () => setRejectModal(null),
                style: { flex: 1, padding: "9px 0", borderRadius: 9, fontSize: 12.5, background: "var(--card-deep)", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer" },
                children: "取消"
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: () => reviewLeave(rejectModal.id, "reject", rejectReason || "未说明"),
                style: { flex: 1, padding: "9px 0", borderRadius: 9, fontSize: 12.5, fontWeight: 700, background: "rgba(220,80,80,0.85)", border: "1px solid rgba(220,80,80,0.6)", color: "#fff", cursor: "pointer" },
                children: "确认驳回"
              }
            )
          ] })
        ] })
      }
    )
  ] });
}
function DevicesTab({ devices, setDevices, hdrs }) {
  const d = devices;
  const card = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: 12, marginBottom: 10 };
  const h = { fontSize: 11, color: "var(--muted)", fontWeight: 600, letterSpacing: 0.5, marginBottom: 8 };
  if (!d) return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "card", children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--muted)" }, children: "加载中…" }) });
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, fontWeight: 700, color: "var(--text)" }, children: "🔍 登录/答题设备留痕" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: () => apiJson("/api/admin/login-devices?days=7", { headers: hdrs() }).then(setDevices).catch(() => {
            }),
            style: { fontSize: 11, color: "var(--blue)", background: "none", border: "none", cursor: "pointer" },
            children: "刷新"
          }
        )
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.7, marginBottom: 10 }, children: [
        "只记录、不拦截。用途是发现「用别人工号答题」。",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "统计口径是",
        /* @__PURE__ */ jsxRuntimeExports.jsx("b", { children: "今天" }),
        "：一个人用了几台设备、一台设备被几个人用。"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: card, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: h, children: "⚠ 今天用了多台设备" }),
        d.multiDevice.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)" }, children: "无 —— 每人只用了一台" }) : d.multiDevice.map((x) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--p-navy-22-a30)", fontSize: 12 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--text)" }, children: [
            x.staffName,
            " ",
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)", fontSize: 11 }, children: [
              "Y",
              x.staffId
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--amber)", fontWeight: 600 }, children: [
            x.deviceCount,
            " 台设备 · ",
            x.records,
            " 次"
          ] })
        ] }, x.staffId))
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: card, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: h, children: "⚠ 今天一台设备被多人使用" }),
        d.sharedDevice.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)" }, children: "无" }) : d.sharedDevice.map((x) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "6px 0", borderBottom: "1px solid var(--p-navy-22-a30)", fontSize: 12 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--amber)", fontWeight: 600 }, children: [
            x.staffIds.length,
            " 人共用一台设备："
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--text)" }, children: x.staffIds.join("、") })
        ] }, x.deviceId))
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { padding: 0, overflow: "hidden" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px 14px 8px", fontSize: 11, color: "var(--muted)", fontWeight: 600, letterSpacing: 1, borderBottom: "1px solid var(--border)" }, children: [
        "最近 7 天记录（",
        d.rows.length,
        " 条）"
      ] }),
      d.rows.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "24px 0", fontSize: 13 }, children: "暂无记录" }),
      d.rows.map((r) => {
        var _a;
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 14px", borderBottom: "1px solid var(--p-navy-22-a60)", fontSize: 11 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", gap: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--text)", fontWeight: 600 }, children: [
              r.staff_name,
              " ",
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)", fontWeight: 400 }, children: [
                "Y",
                r.staff_id
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", flexShrink: 0 }, children: (_a = r.created_at) == null ? void 0 : _a.slice(5, 16) })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { color: "var(--muted)", marginTop: 2 }, children: [
            r.action === "answer_start" ? "📝 开始答题" : "🔑 登录",
            " · ",
            r.ua_short || "?",
            " ",
            r.ip ? "· " + r.ip : ""
          ] })
        ] }, r.id);
      })
    ] })
  ] });
}
function LogsTab({ logs, setLogs, hdrs }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { padding: 0, overflow: "hidden" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px 14px 8px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, fontWeight: 600 }, children: "后台操作日志" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => apiJson("/api/admin/logs", { headers: hdrs() }).then(setLogs).catch(() => {
      }), style: { fontSize: 11, color: "var(--blue)", background: "none", border: "none", cursor: "pointer" }, children: "刷新" })
    ] }),
    logs.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "24px 0", fontSize: 13 }, children: "暂无操作记录" }),
    logs.map((l, i) => {
      var _a;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 10, padding: "9px 14px", borderBottom: i < logs.length - 1 ? "1px solid var(--p-navy-22-a60)" : "none" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, fontWeight: 600, color: "var(--text)" }, children: l.action }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", background: "var(--border)", borderRadius: 3, padding: "1px 5px" }, children: l.operator })
          ] }),
          l.detail && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }, children: l.detail })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0, whiteSpace: "nowrap" }, children: (_a = l.created_at) == null ? void 0 : _a.slice(5, 16) })
      ] }, l.id);
    })
  ] });
}
function ReliefBlock({ hdrs, weekStart }) {
  var _a, _b;
  const [data, setData] = reactExports.useState(null);
  const [busy, setBusy] = reactExports.useState(false);
  const load = () => {
    if (!weekStart) return;
    apiJson(`/api/leave/week-relief?week=${weekStart}`, { headers: hdrs() }).then(setData).catch(() => setData(null));
  };
  reactExports.useEffect(() => {
    load();
  }, [weekStart]);
  const mark = async (rec) => {
    setBusy(true);
    try {
      await apiJson(`/api/leave/${rec.id}/relief-done`, {
        method: "POST",
        headers: hdrs(),
        body: JSON.stringify({ note: "" })
      });
      load();
    } catch (e) {
      alert(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };
  if (!data || !((_a = data.records) == null ? void 0 : _a.length)) return null;
  const SHIFT_COLOR = { "早班": "#e4bd48", "白班": "#6ba5fb", "夜班": "#a992f7", "休息": "#5cc27c" };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 11, padding: "11px 13px", marginBottom: 12 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 9 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12.5, fontWeight: 700, color: "var(--text)" }, children: "顶班对接" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10.5, color: "var(--muted)" }, children: [
        data.week_start,
        " ~ ",
        data.week_end,
        " · 峰值 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("b", { style: { color: data.peak >= 2 ? "#e8723c" : "var(--text)" }, children: data.peak }),
        " 人",
        ((_b = data.todo) == null ? void 0 : _b.length) > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "#e8a726", marginLeft: 6 }, children: [
          "· 待对接 ",
          data.todo.length
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: load, style: {
        marginLeft: "auto",
        fontSize: 11,
        padding: "3px 9px",
        borderRadius: 6,
        background: "transparent",
        border: "1px solid var(--border)",
        color: "var(--text)",
        cursor: "pointer"
      }, children: "刷新" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 4, marginBottom: 10 }, children: data.per_day.map((d) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "center" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 9, color: "var(--muted)", marginBottom: 2 }, children: d.label }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
        height: 24,
        borderRadius: 5,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 11,
        fontWeight: 800,
        background: d.is_rest ? "var(--card-deep)" : d.count >= 2 ? "rgba(232,114,60,0.22)" : d.count === 0 ? "var(--card-deep)" : "rgba(91,155,250,0.18)",
        border: `1px solid ${d.is_rest ? "var(--border)" : d.count >= 2 ? "rgba(232,114,60,0.6)" : d.count === 0 ? "var(--border)" : "rgba(91,155,250,0.45)"}`,
        color: d.is_rest ? "var(--muted)" : d.count >= 2 ? "#e8723c" : d.count === 0 ? "var(--muted)" : "#7ec8f0"
      }, children: d.is_rest ? "—" : d.count }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 8.5, marginTop: 2, color: SHIFT_COLOR[d.shift] || "var(--muted)" }, children: [
        d.date.slice(8),
        d.shift ? " " + d.shift.replace("班", "") : ""
      ] })
    ] }, d.date)) }),
    data.records.map((r) => {
      var _a2;
      const done = !!r.relief_done_by;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
        display: "flex",
        alignItems: "center",
        gap: 7,
        padding: "6px 0",
        borderTop: "1px solid var(--border)",
        fontSize: 11.5,
        flexWrap: "wrap"
      }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 700, color: "var(--text)", minWidth: 48 }, children: r.real_name }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
          fontSize: 10,
          padding: "1px 6px",
          borderRadius: 4,
          background: "rgba(91,155,250,0.14)",
          border: "1px solid rgba(91,155,250,0.35)",
          color: "#7ec8f0"
        }, children: r.leave_type }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)", fontSize: 10.5 }, children: [
          r.start,
          " ~ ",
          r.end
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: "auto" }, children: done ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10.5, color: "#5cc27c" }, children: [
          "✓ ",
          r.relief_done_by,
          " ",
          (_a2 = r.relief_done_at) == null ? void 0 : _a2.slice(11, 16)
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => mark(r), style: {
          padding: "4px 10px",
          borderRadius: 6,
          fontSize: 10.5,
          cursor: "pointer",
          fontWeight: 700,
          background: "rgba(92,194,124,0.16)",
          border: "1px solid rgba(92,194,124,0.5)",
          color: "#5cc27c"
        }, children: "✓ 已与车场组对接" }) })
      ] }, r.id);
    })
  ] });
}
function WindowClosedBlock({ hdrs, weekStart }) {
  const [busy, setBusy] = reactExports.useState(false);
  const [last, setLast] = reactExports.useState("");
  const send = async (mode) => {
    const label = mode === "preview" ? "预览（发到办事群）" : "正式（发到乘务四组大群）";
    if (!window.confirm(`确认发送「${label}」？`)) return;
    setBusy(true);
    try {
      const r = await apiJson("/api/leave/window-closed", {
        method: "POST",
        headers: hdrs(),
        body: JSON.stringify({ mode })
      });
      setLast(`${(/* @__PURE__ */ new Date()).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })} 已发送（${label}）`);
      if (r == null ? void 0 : r.error) alert(r.error);
    } catch (e) {
      alert(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 11, padding: "11px 13px", marginBottom: 12 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12.5, fontWeight: 700, color: "var(--text)" }, children: "申报截止通知" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 10.5, color: "var(--muted)" }, children: "周三 16:50 自动发预览到办事群" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 7 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => send("preview"), style: {
        flex: 1,
        padding: "8px 0",
        borderRadius: 8,
        fontSize: 12,
        cursor: "pointer",
        background: "transparent",
        border: "1px solid var(--border)",
        color: "var(--text)"
      }, children: "发预览到办事群" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => send("send"), style: {
        flex: 1,
        padding: "8px 0",
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 700,
        cursor: "pointer",
        background: "rgba(91,155,250,0.18)",
        border: "1px solid rgba(91,155,250,0.5)",
        color: "#7ec8f0"
      }, children: "✓ 确认发到大群" })
    ] }),
    last && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10.5, color: "#5cc27c", marginTop: 7, textAlign: "center" }, children: last })
  ] });
}
const fmt = (n) => {
  if (n === null || n === void 0) return "-";
  const v = Math.round(n * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
};
const barColor = (used, total) => {
  if (total <= 0) return "#e8723c";
  const r = used / total;
  if (r >= 1) return "#e8723c";
  if (r > 0.5) return "#e8a726";
  return "#6ba5fb";
};
const STATUS_LABEL = {
  verified: "已核对",
  locked: "已锁定",
  reported: "已报车场组",
  released: "已销假",
  submitted: "待审批",
  cancel_pending: "撤销待批",
  rejected: "已驳回",
  cancelled: "已撤销",
  draft: "草稿"
};
const SOURCE_LABEL = { workshop: "车间表", supplement: "补录", app: "本人申报", edge_test: "测试" };
function typeText(t) {
  if (t.total === 0 && t.used > 0) return `已休${fmt(t.used)} 已用完`;
  if (t.total > 0 && t.used > t.total) return `${fmt(t.used)}/${fmt(t.total)}（超${fmt(t.used - t.total)}）`;
  return `${fmt(t.used)}/${fmt(t.total)}`;
}
function StaffDetailModal({ person, year, hdrs, onClose, onChanged }) {
  const [data, setData] = reactExports.useState(null);
  const [loading, setLoading] = reactExports.useState(true);
  const [noteFor, setNoteFor] = reactExports.useState(null);
  const [noteText, setNoteText] = reactExports.useState("");
  const [adding, setAdding] = reactExports.useState(false);
  const [form, setForm] = reactExports.useState({ leave_type: "年休", start_date: "", end_date: "", days: "1", note: "" });
  const [busy, setBusy] = reactExports.useState(false);
  const [err, setErr] = reactExports.useState("");
  const [editFor, setEditFor] = reactExports.useState(null);
  const [editForm, setEditForm] = reactExports.useState(null);
  const [conflict, setConflict] = reactExports.useState(null);
  const load = () => {
    setLoading(true);
    apiJson(`/api/leave/staff/${person.staff_id}?year=${year}`, { headers: hdrs() }).then(setData).catch(() => setData({ records: [], lines: [] })).finally(() => setLoading(false));
  };
  reactExports.useEffect(load, [person.staff_id, year]);
  const records = (data == null ? void 0 : data.records) || [];
  const lines = (data == null ? void 0 : data.lines) || [];
  const saveNote = async (recId) => {
    setBusy(true);
    setErr("");
    try {
      await apiJson(`/api/leave/${recId}/note`, {
        method: "PATCH",
        headers: { ...hdrs(), "Content-Type": "application/json" },
        body: JSON.stringify({ note: noteText })
      });
      setNoteFor(null);
      setNoteText("");
      load();
      onChanged == null ? void 0 : onChanged();
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };
  const submitAdd = async () => {
    if (!form.start_date) {
      setErr("请填开始日期");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await apiJson("/api/leave/supplement", {
        method: "POST",
        headers: { ...hdrs(), "Content-Type": "application/json" },
        body: JSON.stringify({
          staff_id: person.staff_id,
          leave_type: form.leave_type,
          start_date: form.start_date,
          end_date: form.end_date || form.start_date,
          days: Number(form.days),
          note: form.note
        })
      });
      setAdding(false);
      setForm({ leave_type: "年休", start_date: "", end_date: "", days: "1", note: "" });
      load();
      onChanged == null ? void 0 : onChanged();
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };
  const saveEdit = async (force = false) => {
    if (!editForm) return;
    if (!editForm.start_date) {
      setErr("请填开始日期");
      return;
    }
    if (!(Number(editForm.days) > 0)) {
      setErr("天数必须大于 0");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await apiJson(`/api/leave/${editFor}`, {
        method: "PATCH",
        headers: { ...hdrs(), "Content-Type": "application/json" },
        body: JSON.stringify({
          leave_type: editForm.leave_type,
          start_date: editForm.start_date,
          end_date: editForm.end_date || editForm.start_date,
          days: Number(editForm.days),
          force
        })
      });
      setEditFor(null);
      setEditForm(null);
      setConflict(null);
      load();
      onChanged == null ? void 0 : onChanged();
    } catch (e) {
      const msg = String(e.message || e);
      const m = msg.match(/\{.*\}/s);
      if (m) {
        try {
          setConflict(JSON.parse(m[0]));
        } catch {
          setConflict({ error: msg });
        }
      }
      setErr(msg);
    } finally {
      setBusy(false);
    }
  };
  const delRecord = async (r) => {
    if (!window.confirm(`确定删除这条记录？

${r.leave_type}  ${r.start_date}~${r.end_date}  ${fmt(r.days)}天

删除后不可恢复。`)) return;
    setBusy(true);
    setErr("");
    try {
      await apiJson(`/api/leave/${r.id}`, { method: "DELETE", headers: hdrs() });
      load();
      onChanged == null ? void 0 : onChanged();
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };
  const inputStyle = {
    width: "100%",
    background: "var(--p-navy-16-a60)",
    border: "1px solid var(--border)",
    borderRadius: 7,
    padding: "7px 9px",
    color: "var(--text)",
    fontSize: 12,
    outline: "none",
    boxSizing: "border-box"
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: onClose, style: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.68)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 100
  }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: {
    width: "100%",
    maxWidth: 460,
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: "16px 16px 0 0",
    padding: "15px 15px 26px",
    maxHeight: "84vh",
    overflowY: "auto"
  }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-start", marginBottom: 11 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)" }, children: [
          String(person.name),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 8, color: "#f0f" }, children: [
            " [DBG name:",
            typeof person.name,
            " year:",
            typeof year,
            " is_cp:",
            typeof person.is_cp,
            " recs:",
            typeof records,
            "]"
          ] }),
          person.is_cp ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            marginLeft: 6,
            fontSize: 9.5,
            padding: "1px 5px",
            borderRadius: 3,
            background: "rgba(232,167,38,0.14)",
            border: "1px solid rgba(232,167,38,0.4)",
            color: "#e8a726",
            fontWeight: 400
          }, children: "车峰" }) : null
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 10.5, color: "var(--muted)", marginTop: 3 }, children: [
          year,
          " 年 · ",
          records.length,
          " 条记录"
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setAdding(true), style: {
        background: "rgba(91,155,250,0.14)",
        border: "1px solid rgba(91,155,250,0.45)",
        color: "var(--blue)",
        borderRadius: 6,
        padding: "4px 9px",
        cursor: "pointer",
        fontSize: 11.5,
        marginRight: 6
      }, children: "＋补录" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onClose, style: {
        background: "none",
        border: "1px solid var(--border)",
        color: "var(--muted)",
        borderRadius: 6,
        padding: "4px 10px",
        cursor: "pointer",
        fontSize: 12
      }, children: "✕" })
    ] }),
    loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", padding: "22px 0" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner", style: { margin: "0 auto" } }) }),
    !loading && lines.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 6,
      marginBottom: 12
    }, children: lines.map((l) => {
      const over = l.total > 0 && l.used > l.total;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: {
        fontSize: 11,
        padding: "3px 9px",
        borderRadius: 6,
        background: "var(--p-navy-16-a60)",
        border: `1px solid ${over ? "rgba(232,114,60,0.5)" : "var(--border)"}`,
        color: over ? "#e8723c" : "var(--text)"
      }, children: [
        l.name,
        " ",
        typeText(l)
      ] }, l.name);
    }) }),
    !loading && records.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", fontSize: 12.5, padding: "22px 0 18px" }, children: "无相关记录" }),
    !loading && records.map((r) => {
      const voided = r.status === "cancelled" || r.status === "rejected";
      const dateStr = r.start_date === r.end_date ? r.start_date : `${r.start_date} ~ ${r.end_date}`;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
        background: "var(--p-navy-16-a60)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        padding: "9px 11px",
        marginBottom: 7,
        opacity: voided ? 0.5 : 1
      }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            fontSize: 10,
            padding: "1px 6px",
            borderRadius: 4,
            background: "rgba(91,155,250,0.16)",
            border: "1px solid rgba(91,155,250,0.4)",
            color: "#7ec8f0"
          }, children: r.leave_type }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 10, color: "var(--muted)" }, children: STATUS_LABEL[r.status] || r.status }),
          r.source && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            fontSize: 9.5,
            padding: "0 4px",
            borderRadius: 3,
            background: r.source === "supplement" ? "rgba(232,167,38,0.14)" : "transparent",
            border: `1px solid ${r.source === "supplement" ? "rgba(232,167,38,0.4)" : "var(--border)"}`,
            color: r.source === "supplement" ? "#e8a726" : "var(--muted)"
          }, children: SOURCE_LABEL[r.source] || r.source }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: "auto", fontSize: 10.5, color: "var(--muted)" }, children: dateStr }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, fontWeight: 700, color: "var(--text)", minWidth: 34, textAlign: "right" }, children: [
            fmt(r.days),
            "天"
          ] })
        ] }),
        r.relief_note && noteFor !== r.id && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
          fontSize: 10.5,
          color: "var(--muted)",
          lineHeight: 1.6,
          marginTop: 4,
          paddingLeft: 8,
          borderLeft: "2px solid var(--border)"
        }, children: r.relief_note }),
        noteFor === r.id ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 6 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              value: noteText,
              onChange: (e) => setNoteText(e.target.value),
              rows: 2,
              placeholder: "写备注（车间表漏记 / 休超说明 等）",
              style: { ...inputStyle, resize: "vertical", fontFamily: "inherit" }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, marginTop: 5 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => {
              setNoteFor(null);
              setNoteText("");
            }, style: {
              flex: 1,
              padding: "5px 0",
              borderRadius: 6,
              fontSize: 11.5,
              cursor: "pointer",
              background: "transparent",
              border: "1px solid var(--border)",
              color: "var(--muted)"
            }, children: "取消" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => saveNote(r.id), style: {
              flex: 1,
              padding: "5px 0",
              borderRadius: 6,
              fontSize: 11.5,
              cursor: "pointer",
              background: "rgba(91,155,250,0.2)",
              border: "1px solid rgba(91,155,250,0.55)",
              color: "var(--blue)"
            }, children: busy ? "保存中" : "保存" })
          ] })
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 3 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
            setNoteFor(r.id);
            setNoteText(r.relief_note || "");
          }, style: {
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 10.5,
            color: "var(--blue)",
            padding: "2px 0"
          }, children: r.relief_note ? "改备注" : "＋备注" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
            setEditFor(r.id);
            setEditForm({
              leave_type: r.leave_type,
              start_date: r.start_date,
              end_date: r.end_date === r.start_date ? "" : r.end_date,
              days: String(r.days)
            });
            setConflict(null);
            setErr("");
          }, style: {
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 10.5,
            color: "#7ec8f0",
            padding: "2px 0"
          }, children: "编辑" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => delRecord(r), style: {
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 10.5,
            color: "#e8723c",
            padding: "2px 0"
          }, children: "删除" })
        ] }),
        editFor === r.id && editForm && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          marginTop: 7,
          padding: "9px 10px",
          borderRadius: 8,
          background: "rgba(91,155,250,0.06)",
          border: "1px solid rgba(91,155,250,0.35)"
        }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, fontWeight: 700, color: "var(--text)", marginBottom: 7 }, children: "编辑这条记录" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 6 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }, children: "假别" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "select",
              {
                value: editForm.leave_type,
                onChange: (e) => setEditForm({ ...editForm, leave_type: e.target.value }),
                style: inputStyle,
                children: ["年休", "婚假", "陪产假", "育儿假", "病假", "事假", "丧假"].map((v) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: v, children: v }, v))
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 6 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }, children: "开始日期" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "input",
                {
                  type: "date",
                  value: editForm.start_date,
                  onChange: (e) => setEditForm({ ...editForm, start_date: e.target.value }),
                  style: inputStyle
                }
              )
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }, children: "结束（空=同开始）" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "input",
                {
                  type: "date",
                  value: editForm.end_date,
                  onChange: (e) => setEditForm({ ...editForm, end_date: e.target.value }),
                  style: inputStyle
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 6 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }, children: "扣假天数" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                type: "number",
                step: "0.5",
                value: editForm.days,
                onChange: (e) => setEditForm({ ...editForm, days: e.target.value }),
                style: inputStyle
              }
            )
          ] }),
          conflict && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
            padding: "7px 9px",
            borderRadius: 6,
            marginBottom: 7,
            background: "rgba(232,114,60,0.1)",
            border: "1px solid rgba(232,114,60,0.4)",
            fontSize: 10.5,
            color: "#e8723c",
            lineHeight: 1.6
          }, children: [
            "时间冲突：",
            conflict.leave_type,
            " ",
            conflict.start,
            "~",
            conflict.end,
            "（",
            conflict.days,
            "天）",
            /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => saveEdit(true), disabled: busy, style: {
              marginTop: 5,
              padding: "4px 10px",
              borderRadius: 5,
              fontSize: 10.5,
              cursor: "pointer",
              background: "rgba(232,114,60,0.2)",
              border: "1px solid rgba(232,114,60,0.5)",
              color: "#e8723c"
            }, children: "强制保存" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => {
              setEditFor(null);
              setEditForm(null);
              setConflict(null);
            }, style: {
              flex: 1,
              padding: "6px 0",
              borderRadius: 6,
              fontSize: 11.5,
              cursor: "pointer",
              background: "transparent",
              border: "1px solid var(--border)",
              color: "var(--muted)"
            }, children: "取消" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => saveEdit(false), style: {
              flex: 1,
              padding: "6px 0",
              borderRadius: 6,
              fontSize: 11.5,
              cursor: "pointer",
              background: "rgba(91,155,250,0.2)",
              border: "1px solid rgba(91,155,250,0.55)",
              color: "var(--blue)"
            }, children: busy ? "保存中" : "保存修改" })
          ] })
        ] })
      ] }, r.id);
    }),
    err && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "#e8723c", marginTop: 6 }, children: err }),
    adding ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      marginTop: 10,
      padding: "11px",
      borderRadius: 10,
      background: "var(--p-navy-16-a60)",
      border: "1px solid var(--border)"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, fontWeight: 700, color: "var(--text)", marginBottom: 8 }, children: "补录一条休假记录" }),
      [
        ["假别", "leave_type", "select"],
        ["开始日期", "start_date", "date"],
        ["结束日期（留空=同开始）", "end_date", "date"],
        ["扣假天数", "days", "number"],
        ["备注", "note", "text"]
      ].map(([label, key, type]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 7 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10, color: "var(--muted)", marginBottom: 3 }, children: label }),
        type === "select" ? /* @__PURE__ */ jsxRuntimeExports.jsx(
          "select",
          {
            value: form[key],
            onChange: (e) => setForm({ ...form, [key]: e.target.value }),
            style: inputStyle,
            children: ["年休", "婚假", "陪产假", "育儿假", "病假", "事假", "丧假"].map((v) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: v, children: v }, v))
          }
        ) : /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type,
            step: type === "number" ? "0.5" : void 0,
            value: form[key],
            onChange: (e) => setForm({ ...form, [key]: e.target.value }),
            style: inputStyle
          }
        )
      ] }, key)),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, marginTop: 9 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: () => setAdding(false), style: {
          flex: 1,
          padding: "7px 0",
          borderRadius: 7,
          fontSize: 12,
          cursor: "pointer",
          background: "transparent",
          border: "1px solid var(--border)",
          color: "var(--muted)"
        }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: busy, onClick: submitAdd, style: {
          flex: 1,
          padding: "7px 0",
          borderRadius: 7,
          fontSize: 12,
          cursor: "pointer",
          background: "rgba(91,155,250,0.2)",
          border: "1px solid rgba(91,155,250,0.55)",
          color: "var(--blue)"
        }, children: busy ? "提交中" : "确认补录" })
      ] })
    ] }) : {
      /* 老韩 2026-11-27：顶部右上角已有「＋补录」，底部这个重复了，去掉 */
    }
  ] }) });
}
function PersonRow({ p, idx, onOpen }) {
  var _a;
  const pct = p.total > 0 ? Math.min(100, p.used / p.total * 100) : 100;
  const color = barColor(p.used, p.total);
  const over = p.used > p.total;
  const usedUp = p.total > 0 && p.left === 0;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: onOpen, style: {
    display: "flex",
    gap: 8,
    alignItems: "flex-start",
    padding: "9px 2px",
    borderBottom: "1px solid var(--p-navy-22-a30)",
    cursor: "pointer"
  }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
      minWidth: 22,
      height: 22,
      borderRadius: 5,
      flexShrink: 0,
      marginTop: 1,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "var(--p-navy-22-a60)",
      border: "1px solid var(--border)",
      fontSize: 10.5,
      color: "var(--muted)",
      fontWeight: 600
    }, children: idx + 1 }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 5, marginBottom: 5, flexWrap: "wrap" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12.5, color: "var(--text)", fontWeight: 600 }, children: p.name }),
        p.is_leader && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
          fontSize: 9,
          padding: "0 4px",
          borderRadius: 3,
          background: "rgba(169,146,247,0.16)",
          border: "1px solid rgba(169,146,247,0.4)",
          color: "#a992f7"
        }, children: "组长" }),
        p.is_instructor && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
          fontSize: 9,
          padding: "0 4px",
          borderRadius: 3,
          background: "rgba(92,194,124,0.14)",
          border: "1px solid rgba(92,194,124,0.4)",
          color: "#5cc27c"
        }, children: "教员" }),
        p.pending > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 9.5, color: "#e8a726" }, children: [
          "待批",
          fmt(p.pending),
          "天"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { marginLeft: "auto", fontSize: 11.5, color: "var(--text)", whiteSpace: "nowrap" }, children: [
          fmt(p.used),
          " / ",
          fmt(p.total),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color, fontWeight: 700, marginLeft: 6 }, children: over ? `超${fmt(p.used - p.total)}` : usedUp ? "已用完" : `剩 ${fmt(p.left)}` })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: 4, background: "var(--p-navy-22-a60)", borderRadius: 2, overflow: "hidden", marginBottom: 5 }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: `${pct}%`, height: "100%", background: color, borderRadius: 2 } }) }),
      ((_a = p.by_type) == null ? void 0 : _a.length) > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10, color: "var(--muted)", lineHeight: 1.7 }, children: p.by_type.map((t, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: t.over ? "#e8723c" : "var(--muted)" }, children: [
        i > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { margin: "0 6px", opacity: 0.4 }, children: "·" }),
        t.name,
        " ",
        typeText(t)
      ] }, t.name)) })
    ] })
  ] });
}
function CpRow({ p, idx }) {
  const over = p.used > p.total;
  const usedUp = p.total > 0 && p.left === 0;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
    display: "flex",
    alignItems: "center",
    gap: 7,
    padding: "4px 2px",
    fontSize: 10.5,
    color: "var(--muted)",
    lineHeight: 1.6
  }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { minWidth: 16, opacity: 0.65 }, children: idx + 1 }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: p.name }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { marginLeft: "auto", color: over ? "#e8723c" : "var(--muted)" }, children: [
      p.total === 0 && p.used > 0 ? `已休${fmt(p.used)}` : `${fmt(p.used)}/${fmt(p.total)}`,
      over ? `（超${fmt(p.used - p.total)}）` : usedUp ? " 已用完" : ""
    ] })
  ] });
}
function LeaveOverview({ hdrs }) {
  const [open, setOpen] = reactExports.useState(false);
  const [year, setYear] = reactExports.useState(2026);
  const [data, setData] = reactExports.useState(null);
  const [loading, setLoading] = reactExports.useState(false);
  const [detail, setDetail] = reactExports.useState(null);
  const [sortBy, setSortBy] = reactExports.useState("left");
  const load = () => {
    setLoading(true);
    apiJson(`/api/leave/overview?year=${year}`, { headers: hdrs() }).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  };
  reactExports.useEffect(() => {
    if (open) load();
  }, [open, year]);
  const people = (data == null ? void 0 : data.people) || [];
  const cpPeople = (data == null ? void 0 : data.cp_people) || [];
  const sum = (data == null ? void 0 : data.summary) || { total: 0, used: 0, left: 0 };
  const sorted = sortBy === "left" ? [...people].sort((a, b) => b.left - a.left) : [...people].sort((a, b) => a.used - b.used);
  const sortedCp = [...cpPeople].sort((a, b) => (a.seq ?? 999) - (b.seq ?? 999));
  const years = (data == null ? void 0 : data.available_years) || [2026, 2027];
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 11,
    marginBottom: 12,
    overflow: "hidden"
  }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => setOpen(!open), style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      padding: "11px 13px",
      cursor: "pointer"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12.5, fontWeight: 700, color: "var(--text)" }, children: "全组休假总览" }),
      !open && data && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10.5, color: "var(--muted)" }, children: [
        data.headcount,
        "人 · 剩 ",
        fmt(sum.left),
        " / ",
        fmt(sum.total),
        "天"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
        marginLeft: "auto",
        fontSize: 11,
        color: "var(--muted)",
        transform: open ? "rotate(180deg)" : "none",
        transition: "transform .2s"
      }, children: "▼" })
    ] }),
    open && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "0 13px 13px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 6, marginBottom: 10 }, children: years.map((y) => /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => setYear(y), style: {
        flex: 1,
        padding: "6px 0",
        borderRadius: 8,
        fontSize: 12,
        cursor: "pointer",
        fontWeight: year === y ? 700 : 400,
        background: year === y ? "rgba(91,155,250,0.18)" : "transparent",
        border: `1px solid ${year === y ? "rgba(91,155,250,0.55)" : "var(--border)"}`,
        color: year === y ? "var(--blue)" : "var(--muted)"
      }, children: [
        y,
        " 年"
      ] }, y)) }),
      loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", padding: "20px 0" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner", style: { margin: "0 auto" } }) }),
      !loading && data && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          background: "var(--p-navy-16-a60)",
          border: "1px solid var(--border)",
          borderRadius: 9,
          padding: "10px 11px",
          marginBottom: 10
        }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
            display: "flex",
            justifyContent: "space-between",
            fontSize: 10.5,
            color: "var(--muted)",
            marginBottom: 8
          }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              "在编 ",
              data.headcount,
              " 人合计"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              "全组 ",
              data.headcount + data.cp_excluded,
              " 人（在编 ",
              data.headcount,
              " + 车峰 ",
              data.cp_excluded,
              "）"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8 }, children: [
            ["假期总额", sum.total, "var(--text)"],
            ["已休", sum.used, "var(--text)"],
            ["剩余", sum.left, sum.left < 0 ? "#e8723c" : "var(--blue)"]
          ].map(([k, v, c]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, textAlign: "center" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 17, fontWeight: 700, color: c }, children: fmt(v) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10, color: "var(--muted)", marginTop: 2 }, children: k })
          ] }, k)) }),
          sum.pending > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 10, color: "#e8a726", textAlign: "center", marginTop: 6 }, children: [
            "另有 ",
            fmt(sum.pending),
            " 天待批"
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 6, marginBottom: 8 }, children: [["left", "剩余从多到少"], ["used", "已休从少到多"]].map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setSortBy(k), style: {
          flex: 1,
          padding: "4px 0",
          borderRadius: 6,
          fontSize: 10.5,
          cursor: "pointer",
          background: sortBy === k ? "rgba(91,155,250,0.14)" : "transparent",
          border: `1px solid ${sortBy === k ? "rgba(91,155,250,0.45)" : "var(--border)"}`,
          color: sortBy === k ? "var(--blue)" : "var(--muted)"
        }, children: label }, k)) }),
        sorted.map((p, idx) => /* @__PURE__ */ jsxRuntimeExports.jsx(PersonRow, { p, idx, onOpen: () => setDetail(p) }, p.staff_id)),
        sortedCp.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 10 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
            fontSize: 10,
            color: "#e8a726",
            opacity: 0.9,
            lineHeight: 1.7,
            padding: "7px 0 4px",
            borderTop: "1px dashed var(--border)"
          }, children: [
            "以下 ",
            sortedCp.length,
            " 人为车峰（临时调整跑车方式，保留组籍）",
            /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
            "不计入上方在编 ",
            data.headcount,
            " 人合计，仅作差异标注"
          ] }),
          sortedCp.map((p, idx) => /* @__PURE__ */ jsxRuntimeExports.jsx(
            "div",
            {
              onClick: () => setDetail({ ...p, is_cp: true }),
              style: { cursor: "pointer" },
              children: /* @__PURE__ */ jsxRuntimeExports.jsx(CpRow, { p, idx })
            },
            p.staff_id
          ))
        ] })
      ] })
    ] }),
    detail && /* @__PURE__ */ jsxRuntimeExports.jsx(
      StaffDetailModal,
      {
        person: detail,
        year,
        hdrs,
        onClose: () => setDetail(null),
        onChanged: load
      }
    )
  ] });
}
function MemberEvalModal({ modal, onClose }) {
  if (!modal) return null;
  const items = modal.itemStatuses || [];
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    "div",
    {
      onClick: onClose,
      style: {
        position: "fixed",
        inset: 0,
        background: "var(--p-black-00-a70)",
        zIndex: 200,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center"
      },
      children: /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          onClick: (e) => e.stopPropagation(),
          style: {
            width: "100%",
            maxWidth: 440,
            background: "var(--input-bg)",
            border: "1px solid var(--p-blue-60-a30)",
            borderRadius: "16px 16px 0 0",
            padding: "20px 16px 32px",
            maxHeight: "70vh",
            overflowY: "auto"
          },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, fontSize: 15, color: "var(--text)" }, children: modal.name }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)", marginTop: 2 }, children: "本月培训项点完成情况" })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  onClick: onClose,
                  style: { background: "none", border: "none", color: "var(--muted)", fontSize: 22, cursor: "pointer", lineHeight: 1 },
                  children: "×"
                }
              )
            ] }),
            items.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }, children: "本月暂无培训项点" }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: [
                items.filter((it) => it.done).length,
                "/",
                items.length,
                " 项已完成"
              ] }),
              items.map((it, i) => {
                const mmdd = it.done && it.shift_date ? (() => {
                  const [, mm, dd] = it.shift_date.split("-");
                  return `${parseInt(mm)}/${parseInt(dd)}`;
                })() : null;
                return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
                  padding: "10px 12px",
                  background: it.done ? "var(--p-green-45-a06)" : "var(--p-red-60-a04)",
                  border: `1px solid ${it.done ? "var(--p-green-45-a20)" : "var(--p-red-60-a15)"}`,
                  borderRadius: 8
                }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, flexShrink: 0 }, children: it.done ? "✅" : "❌" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
                      flex: 1,
                      fontSize: 12,
                      color: it.done ? "var(--text)" : "var(--red)",
                      fontWeight: it.done ? 500 : 600
                    }, children: it.item }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0 }, children: it.trainType }),
                    mmdd && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0 }, children: [
                      "（",
                      mmdd,
                      "）"
                    ] })
                  ] }),
                  it.done && it.comment && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
                    marginTop: 5,
                    fontSize: 11,
                    color: "var(--muted)",
                    lineHeight: 1.6,
                    borderLeft: "2px solid var(--p-green-45-a35)",
                    paddingLeft: 8
                  }, children: [
                    "评价：",
                    it.comment
                  ] }),
                  it.done && !it.comment && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 3, fontSize: 11, color: "var(--muted)", paddingLeft: 10 }, children: "（无评语）" })
                ] }, i);
              })
            ] })
          ]
        }
      )
    }
  );
}
function ResetAnswerModal({ modal, hdrs, onClose, onDone }) {
  var _a;
  if (!modal) return null;
  const isAnswering = !!modal.isAnswering;
  const doReset = async () => {
    const r = await apiJson(
      `/api/admin/sessions/reset-cycle/${modal.staff_id}`,
      { method: "DELETE", headers: hdrs() }
    ).catch(() => null);
    onClose();
    if (r == null ? void 0 : r.ok) onDone == null ? void 0 : onDone();
    else alert("重置失败");
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    AppModal,
    {
      icon: isAnswering ? "⚠️" : "🔄",
      title: isAnswering ? `正在答题：${modal.name}` : `重置：${modal.name}`,
      body: isAnswering ? `⚠ 该人员正在答题（最后操作 ${((_a = modal.last_active_at) == null ? void 0 : _a.slice(11, 16)) || ""}），重置会清空其本轮所有答题记录。
确认要中断并重置吗？` : "确认重置本套班答题记录？\n重置后该人员可在本套班内重新答题。",
      buttons: [
        { label: "取消", onClick: onClose },
        { label: isAnswering ? "仍然重置" : "确认重置", danger: true, onClick: doReset }
      ]
    }
  );
}
function MakeupGrantModal({ modal, hdrs, onClose }) {
  if (!modal) return null;
  const doGrant = async () => {
    const r = await apiJson("/api/admin/makeup/grant", {
      method: "POST",
      headers: hdrs(),
      body: JSON.stringify({ staffId: modal.staff_id })
    }).catch(() => null);
    onClose();
    if (r == null ? void 0 : r.ok) alert(`已授权 ${modal.name} 补答，有效至 ${r.expiresAt.slice(0, 16)}`);
    else alert("授权失败，请重试");
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    AppModal,
    {
      icon: "⏰",
      title: `补答授权：${modal.name}`,
      body: "授权后该人员可在 30 分钟内完成本套班补答。\n逾期未答将不再计入本轮成绩。",
      buttons: [
        { label: "取消", onClick: onClose },
        { label: "授权补答", primary: true, onClick: doGrant }
      ]
    }
  );
}
function RemediationGrantModal({ modal, hdrs, onClose, onDone }) {
  if (!modal) return null;
  const doGrant = async () => {
    const r = await apiJson("/api/admin/remediation/grant", {
      method: "POST",
      headers: hdrs(),
      body: JSON.stringify({ staffId: modal.staff_id })
    }).catch(() => null);
    onClose();
    if (r == null ? void 0 : r.ok) {
      alert(`已授权 ${modal.name} 复查，有效至 ${r.expiresAt.slice(0, 16)}`);
      onDone == null ? void 0 : onDone();
    } else alert("授权失败，请重试");
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    AppModal,
    {
      icon: "⚠️",
      title: `授权复查：${modal.name}`,
      body: `本轮得分：${modal.score ?? "—"}分（不合格）

授权后该人员可在 12 小时内完成本套班复查。
复查结果将记入复查台账，作为考核依据。`,
      buttons: [
        { label: "取消", onClick: onClose },
        { label: "确认授权复查", danger: true, onClick: doGrant }
      ]
    }
  );
}
function PlanDetailModal({ modal, onClose }) {
  if (!modal) return null;
  const members = modal.members || [];
  const dateLabel = (() => {
    const parts = (modal.shift_date || "").split("-");
    if (parts.length < 3) return modal.shift_date || "";
    return `${parseInt(parts[1])}月${parseInt(parts[2])}日`;
  })();
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    "div",
    {
      onClick: onClose,
      style: {
        position: "fixed",
        inset: 0,
        background: "var(--p-black-00-a70)",
        zIndex: 200,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center"
      },
      children: /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          onClick: (e) => e.stopPropagation(),
          style: {
            width: "100%",
            maxWidth: 440,
            background: "var(--input-bg)",
            border: "1px solid var(--p-blue-60-a30)",
            borderRadius: "16px 16px 0 0",
            padding: "20px 16px 32px",
            maxHeight: "70vh",
            overflowY: "auto"
          },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, fontSize: 15, color: "var(--text)" }, children: dateLabel }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--muted)", marginTop: 2 }, children: [
                  modal.group_name,
                  " · ",
                  modal.plan_type === "培训" ? "实操培训" : modal.plan_type
                ] })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  onClick: onClose,
                  style: { background: "none", border: "none", color: "var(--muted)", fontSize: 22, cursor: "pointer", lineHeight: 1 },
                  children: "×"
                }
              )
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: members.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }, children: "暂无成员数据" }) : members.map((m, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
              padding: "8px 12px",
              background: m.evaluated ? "var(--p-green-45-a06)" : "var(--p-red-60-a05)",
              border: `1px solid ${m.evaluated ? "var(--p-green-45-a18)" : "var(--p-red-60-a12)"}`,
              borderRadius: 8
            }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: m.evaluated ? "var(--green)" : "var(--red)",
                  flexShrink: 0
                } }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, fontSize: 13, color: "var(--text)", fontWeight: 600 }, children: m.name }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: m.evaluated ? "var(--green)" : "var(--red)" }, children: m.evaluated ? "已评价" : "未评价" })
              ] }),
              m.evaluated && m.comment && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                marginTop: 5,
                marginLeft: 18,
                fontSize: 11,
                color: "var(--muted)",
                lineHeight: 1.5,
                borderLeft: "2px solid var(--p-green-45-a30)",
                paddingLeft: 8
              }, children: m.comment })
            ] }, i)) })
          ]
        }
      )
    }
  );
}
function AdminDrillModal({ modal, hdrs, cycleId, onClose, onToggleCycle, onDeleted }) {
  var _a, _b, _c, _d, _e;
  if (!modal) return null;
  const cyExpanded = (id) => modal.expandedCycleId === id;
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: () => onClose(), style: { position: "fixed", inset: 0, background: "var(--p-black-00-a70)", zIndex: 200, display: "flex", alignItems: "flex-end", justifyContent: "center" }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { width: "100%", maxWidth: 440, background: "var(--input-bg)", border: "1px solid var(--p-blue-60-a30)", borderRadius: "16px 16px 0 0", padding: "20px 16px 32px", maxHeight: "75vh", overflowY: "auto" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 10, alignItems: "flex-start" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 44, height: 44, borderRadius: "50%", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: "var(--text)", flexShrink: 0 }, children: (_a = modal.staffName) == null ? void 0 : _a[0] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)" }, children: modal.staffName }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: modal.mode === "cycle" ? "本轮答题记录" : "本月套班汇总" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => onClose(), style: { background: "none", border: "1px solid var(--border)", color: "var(--muted)", borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 12, flexShrink: 0 }, children: "关闭" })
    ] }),
    modal.loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", padding: "20px 0" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner", style: { margin: "0 auto" } }) }),
    !modal.loading && modal.mode === "cycle" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      ((_b = modal.sessions) == null ? void 0 : _b.length) === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }, children: "暂无答题记录" }),
      (_c = modal.sessions) == null ? void 0 : _c.map((s, si) => {
        var _a2, _b2, _c2;
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12, background: "var(--p-navy-16-a60)", border: "1px solid var(--border)", borderRadius: 10, padding: "12px 14px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                (_a2 = s.created_at) == null ? void 0 : _a2.slice(5, 10),
                ((_b2 = s.created_at) == null ? void 0 : _b2.length) >= 16 ? ` ${s.created_at.slice(11, 16)}` : "",
                s.cycle_label ? ` · ${s.cycle_label}` : ""
              ] }),
              s.tab_switch_count > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--red)", background: "var(--p-red-60-a12)", border: "1px solid var(--p-red-60-a30)", borderRadius: 4, padding: "0 5px", fontWeight: 700 }, children: [
                "切屏×",
                s.tab_switch_count
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, fontWeight: 700, color: "var(--text)" }, children: [
                Math.round(s.total_score),
                "分"
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
                var _a3;
                if (!window.confirm(`确认删除这条成绩？`)) return;
                const r = await apiJson(`/api/admin/sessions/staff/${modal.staffId}?cycle_id=${(_a3 = overview.cycle) == null ? void 0 : _a3.id}`, { method: "DELETE", headers: hdrs() }).catch(() => null);
                if (r == null ? void 0 : r.ok) {
                  onDeleted == null ? void 0 : onDeleted();
                  onClose();
                }
              }, style: { fontSize: 11, padding: "2px 6px", borderRadius: 4, border: "1px solid var(--p-red-60-a30)", background: "none", color: "var(--red)", cursor: "pointer" }, children: "删除" })
            ] })
          ] }),
          (_c2 = s.answers) == null ? void 0 : _c2.map((a, ai) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "6px 0", borderTop: "1px solid var(--p-navy-22-a50)", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--text)", flex: 1, lineHeight: 1.5 }, children: a.question_text }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 700, flexShrink: 0, color: a.score >= 99 ? "var(--green)" : a.score >= 67 ? "var(--amber)" : "var(--red)" }, children: Math.round(a.score / (s.answers.length || 3)) })
          ] }, ai))
        ] }, si);
      })
    ] }),
    !modal.loading && modal.mode === "alltime" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      ((_d = modal.cycles) == null ? void 0 : _d.length) === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }, children: "暂无记录" }),
      (_e = modal.cycles) == null ? void 0 : _e.map((cy, ci) => {
        var _a2;
        const cyExp = cyExpanded(cy.cycle_id);
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 10, background: "var(--p-navy-16-a60)", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => onToggleCycle(cyExp ? null : cy.cycle_id), style: { display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", cursor: "pointer" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, fontWeight: 600, color: "var(--text)" }, children: cy.cycle_label || cy.cycle_id || "—" }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: [
                cy.sessions_count,
                "次答题"
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 13, fontWeight: 700, color: "var(--gold)" }, children: [
              cy.total_points,
              "分"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 15, color: "var(--p-blue-68)", display: "inline-block", transform: cyExp ? "rotate(180deg)" : "none", transition: "transform 0.2s" }, children: "⌄" })
          ] }),
          cyExp && ((_a2 = cy.sessions) == null ? void 0 : _a2.map((s, si) => {
            var _a3, _b2, _c2;
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderTop: "1px solid var(--p-navy-22-a40)", padding: "10px 14px", background: "var(--p-navy-09-a40)" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                    (_a3 = s.created_at) == null ? void 0 : _a3.slice(5, 10),
                    ((_b2 = s.created_at) == null ? void 0 : _b2.length) >= 16 ? ` ${s.created_at.slice(11, 16)}` : ""
                  ] }),
                  s.tab_switch_count > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--red)", background: "var(--p-red-60-a12)", border: "1px solid var(--p-red-60-a30)", borderRadius: 4, padding: "0 5px", fontWeight: 700 }, children: [
                    "切屏×",
                    s.tab_switch_count
                  ] })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, fontWeight: 700, color: "var(--text)" }, children: [
                  Math.round(s.total_score),
                  "分"
                ] }) })
              ] }),
              (_c2 = s.answers) == null ? void 0 : _c2.map((a, ai) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "5px 0", borderTop: "1px solid var(--p-navy-22-a40)", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flex: 1, lineHeight: 1.5 }, children: a.question_text }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 700, flexShrink: 0, color: a.score >= 99 ? "var(--green)" : a.score >= 67 ? "var(--amber)" : "var(--red)" }, children: Math.round(a.score / (s.answers.length || 3)) })
              ] }, ai))
            ] }, si);
          }))
        ] }, ci);
      })
    ] })
  ] }) });
}
function ExportMainPanel({
  pwd,
  exportMonths,
  quizExportSel,
  setQuizExportSel,
  onOpenPlans,
  onOpenWsMulti
}) {
  const months = exportMonths || [];
  const sel = quizExportSel || /* @__PURE__ */ new Set();
  const allSel = months.length > 0 && sel.size === months.length;
  const toggleAll = () => {
    setQuizExportSel(allSel ? /* @__PURE__ */ new Set() : new Set(months));
  };
  const toggleOne = (m) => {
    const next = new Set(sel);
    next.has(m) ? next.delete(m) : next.add(m);
    setQuizExportSel(next);
  };
  const doMultiExport = () => {
    if (!sel.size) return;
    const ms = [...sel].sort().join(",");
    window.open(`/api/export/multi?password=${encodeURIComponent(pwd)}&months=${ms}`, "_blank");
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, letterSpacing: 1 }, children: "📋 抽问记录" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: toggleAll,
              style: {
                padding: "3px 8px",
                borderRadius: 4,
                border: "1px solid var(--border)",
                background: "transparent",
                color: "var(--muted)",
                cursor: "pointer",
                fontSize: 11,
                fontFamily: "inherit"
              },
              children: allSel ? "取消全选" : "全选"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              onClick: doMultiExport,
              disabled: !sel.size,
              style: {
                padding: "3px 10px",
                borderRadius: 4,
                border: "none",
                background: sel.size ? "var(--blue)" : "var(--border)",
                color: sel.size ? "white" : "var(--muted)",
                cursor: sel.size ? "pointer" : "default",
                fontSize: 11,
                fontWeight: 600,
                fontFamily: "inherit"
              },
              children: [
                "↓ 合并导出",
                sel.size ? ` (${sel.size}月)` : ""
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--input-bg)", border: "1px solid var(--p-blue-60-a25)", borderRadius: 8, overflow: "hidden" }, children: [
        months.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "12px 14px", fontSize: 12, color: "var(--muted)" }, children: "暂无数据" }),
        months.map((m) => {
          const isSel = sel.has(m);
          return /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "div",
            {
              onClick: () => toggleOne(m),
              style: {
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 14px",
                borderTop: "1px solid var(--p-navy-22-a50)",
                cursor: "pointer",
                background: isSel ? "var(--p-blue-60-a08)" : "transparent"
              },
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                  width: 15,
                  height: 15,
                  borderRadius: 3,
                  border: `2px solid ${isSel ? "var(--blue)" : "var(--p-blue-27)"}`,
                  background: isSel ? "var(--blue)" : "transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0
                }, children: isSel && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--text)", fontSize: 11, fontWeight: 700, lineHeight: 1 }, children: "✓" }) }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: "var(--text)", flex: 1 }, children: m }),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "a",
                  {
                    href: `/api/export?password=${encodeURIComponent(pwd)}&month=${m}`,
                    target: "_blank",
                    rel: "noreferrer",
                    onClick: (e) => e.stopPropagation(),
                    style: {
                      fontSize: 11,
                      color: "var(--muted)",
                      textDecoration: "none",
                      padding: "2px 6px",
                      borderRadius: 3,
                      border: "1px solid var(--border)"
                    },
                    children: "单月↓"
                  }
                )
              ]
            },
            m
          );
        })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, letterSpacing: 1, marginBottom: 6 }, children: "🏭 月度任务" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: onOpenPlans,
            style: {
              flex: 1,
              padding: "11px",
              borderRadius: 8,
              border: "1px solid var(--p-green-45-a30)",
              background: "var(--p-green-45-a06)",
              color: "var(--p-green-58)",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "inherit"
            },
            children: "按场次导出 →"
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: onOpenWsMulti,
            style: {
              flex: 1,
              padding: "11px",
              borderRadius: 8,
              border: "1px solid var(--p-amber-56-a30)",
              background: "var(--p-amber-56-a06)",
              color: "var(--p-amber-56)",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "inherit"
            },
            children: "跨月合并 →"
          }
        )
      ] })
    ] })
  ] });
}
function WorkshopMultiMonthPanel({ pwd, state, setState, onBack }) {
  const months = (state == null ? void 0 : state.months) || [];
  const sel = (state == null ? void 0 : state.selected) || /* @__PURE__ */ new Set();
  const allSel = months.length > 0 && months.every((m) => sel.has(m));
  const toggleM = (m) => {
    const next = new Set(sel);
    next.has(m) ? next.delete(m) : next.add(m);
    setState((prev) => ({ ...prev, selected: next }));
  };
  const doExport = () => {
    if (!sel.size) return;
    const ms = [...sel].sort().join(",");
    window.open(`/api/export/workshop?password=${encodeURIComponent(pwd)}&months=${ms}`, "_blank");
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      padding: "8px 14px",
      borderBottom: "1px solid var(--border)",
      display: "flex",
      alignItems: "center",
      gap: 6,
      flexShrink: 0
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: onBack,
          style: { background: "none", border: "none", color: "var(--p-blue-68)", fontSize: 13, cursor: "pointer", padding: 0, marginRight: 4 },
          children: "← 返回"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: "var(--text)", flex: 1, fontWeight: 600 }, children: "培训记录跨月合并" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => setState((prev) => ({ ...prev, selected: allSel ? /* @__PURE__ */ new Set() : new Set(months) })),
          style: {
            padding: "5px 8px",
            borderRadius: 5,
            border: "1px solid var(--border)",
            background: "transparent",
            color: "var(--muted)",
            cursor: "pointer",
            fontSize: 11,
            fontFamily: "inherit"
          },
          children: allSel ? "取消全选" : "全选"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          onClick: doExport,
          disabled: !sel.size,
          style: {
            padding: "5px 12px",
            borderRadius: 5,
            border: "none",
            background: sel.size ? "var(--p-amber-56)" : "var(--border)",
            color: sel.size ? "var(--p-amber-05)" : "var(--muted)",
            cursor: sel.size ? "pointer" : "default",
            fontSize: 11,
            fontWeight: 600,
            fontFamily: "inherit"
          },
          children: [
            "↓ 导出",
            sel.size ? ` (${sel.size}月)` : ""
          ]
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, overflowY: "auto" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "8px 14px", fontSize: 11, color: "var(--muted)" }, children: "每个月生成一个 Sheet，含培训日程和出勤人数" }),
      months.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "28px 0", fontSize: 13 }, children: "暂无数据" }),
      months.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          onClick: () => toggleM(m),
          style: {
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "11px 14px",
            borderBottom: "1px solid var(--p-navy-22-a35)",
            cursor: "pointer",
            background: sel.has(m) ? "var(--p-amber-56-a06)" : "transparent"
          },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
              width: 16,
              height: 16,
              borderRadius: 3,
              border: `2px solid ${sel.has(m) ? "var(--p-amber-56)" : "var(--p-blue-27)"}`,
              background: sel.has(m) ? "var(--p-amber-56)" : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0
            }, children: sel.has(m) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-amber-05)", fontSize: 11, fontWeight: 700, lineHeight: 1 }, children: "✓" }) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: "var(--text)" }, children: m })
          ]
        },
        m
      ))
    ] })
  ] });
}
function WorkshopPlansPanel({ pwd, state, setState, onBack }) {
  const {
    plans = [],
    months = [],
    activeMonth = "",
    selected: sel = /* @__PURE__ */ new Set(),
    showMonthPicker = false,
    loading = false
  } = state || {};
  const monthPlans = reactExports.useMemo(
    () => plans.filter((p) => p.year_month === activeMonth),
    [plans, activeMonth]
  );
  const allSel = monthPlans.length > 0 && monthPlans.every((p) => sel.has(p.id));
  const switchMonth = (m) => {
    const mp = plans.filter((p) => p.year_month === m);
    setState((prev) => ({ ...prev, activeMonth: m, selected: new Set(mp.map((p) => p.id)), showMonthPicker: false }));
  };
  const toggleAll = () => {
    const next = new Set(sel);
    if (allSel) monthPlans.forEach((p) => next.delete(p.id));
    else monthPlans.forEach((p) => next.add(p.id));
    setState((prev) => ({ ...prev, selected: next }));
  };
  const toggleOne = (id) => {
    const next = new Set(sel);
    next.has(id) ? next.delete(id) : next.add(id);
    setState((prev) => ({ ...prev, selected: next }));
  };
  const doExport = () => {
    if (!sel.size) return;
    const ids = [...sel].join(",");
    window.open(`/api/export/workshop?password=${encodeURIComponent(pwd)}&ids=${ids}`, "_blank");
  };
  const typeColor = (t) => t === "中旬会" ? "var(--amber)" : t === "理论" ? "var(--p-cyan-60)" : "var(--p-green-52)";
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      padding: "8px 14px",
      borderBottom: "1px solid var(--border)",
      display: "flex",
      alignItems: "center",
      gap: 6,
      flexShrink: 0
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: onBack,
          style: { background: "none", border: "none", color: "var(--p-blue-68)", fontSize: 13, cursor: "pointer", padding: 0, marginRight: 4 },
          children: "← 返回"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", flex: 1 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            onClick: () => setState((prev) => ({ ...prev, showMonthPicker: !prev.showMonthPicker })),
            style: {
              padding: "5px 10px",
              borderRadius: 5,
              border: `1px solid ${showMonthPicker ? "var(--blue)" : "var(--border)"}`,
              background: "transparent",
              color: "var(--text)",
              cursor: "pointer",
              fontSize: 12,
              fontFamily: "inherit"
            },
            children: [
              activeMonth || "…",
              " ▾"
            ]
          }
        ),
        showMonthPicker && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
          position: "absolute",
          top: "calc(100% + 4px)",
          left: 0,
          background: "var(--p-navy-10)",
          border: "1px solid var(--p-blue-60-a40)",
          borderRadius: 7,
          overflow: "hidden",
          zIndex: 20,
          boxShadow: "0 4px 20px var(--p-black-00-a60)",
          minWidth: 110
        }, children: months.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsx(
          "div",
          {
            onClick: () => switchMonth(m),
            style: {
              padding: "8px 12px",
              fontSize: 12,
              color: m === activeMonth ? "var(--p-blue-68)" : "var(--text)",
              background: m === activeMonth ? "var(--p-blue-60-a10)" : "transparent",
              cursor: "pointer",
              borderTop: "1px solid var(--p-navy-22-a40)"
            },
            children: m
          },
          m
        )) })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: toggleAll,
          style: {
            padding: "5px 8px",
            borderRadius: 5,
            border: "1px solid var(--border)",
            background: "transparent",
            color: "var(--muted)",
            cursor: "pointer",
            fontSize: 11,
            fontFamily: "inherit"
          },
          children: allSel ? "取消全选" : "全选"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          onClick: doExport,
          disabled: !sel.size,
          style: {
            padding: "5px 12px",
            borderRadius: 5,
            border: "none",
            background: sel.size ? "var(--green)" : "var(--border)",
            color: sel.size ? "var(--p-green-09)" : "var(--muted)",
            cursor: sel.size ? "pointer" : "default",
            fontSize: 11,
            fontWeight: 600,
            fontFamily: "inherit"
          },
          children: [
            "↓ 导出",
            sel.size ? ` (${sel.size})` : ""
          ]
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, overflowY: "auto" }, children: [
      loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "28px 0", fontSize: 13 }, children: "加载中…" }),
      !loading && monthPlans.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "28px 0", fontSize: 13 }, children: "该月暂无培训计划" }),
      monthPlans.map((p) => {
        var _a;
        return /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            onClick: () => toggleOne(p.id),
            style: {
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 14px",
              borderBottom: "1px solid var(--p-navy-22-a35)",
              cursor: "pointer",
              background: sel.has(p.id) ? "var(--p-green-45-a05)" : "transparent"
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                width: 16,
                height: 16,
                borderRadius: 3,
                border: `2px solid ${sel.has(p.id) ? "var(--green)" : "var(--p-blue-27)"}`,
                background: sel.has(p.id) ? "var(--green)" : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }, children: sel.has(p.id) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-green-09)", fontSize: 11, fontWeight: 700, lineHeight: 1 }, children: "✓" }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--muted)", width: 36, flexShrink: 0 }, children: (_a = p.shift_date) == null ? void 0 : _a.slice(5) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
                fontSize: 11,
                padding: "1px 5px",
                borderRadius: 3,
                border: `1px solid ${typeColor(p.plan_type)}55`,
                color: typeColor(p.plan_type),
                flexShrink: 0
              }, children: p.plan_type }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, color: "var(--muted)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
                p.group_name || "",
                p.instructor_name ? ` · ${p.instructor_name}` : ""
              ] })
            ]
          },
          p.id
        );
      })
    ] })
  ] });
}
const TABS = [
  ["overview", "概览"],
  ["members", "人员"],
  ["leave", "休假"],
  ["banks", "题库"],
  ...[],
  ["settings", "设置"],
  ["logs", "日志"],
  ["devices", "设备"],
  ["qr", "扫码"]
];
function AdminScreen({ onBack }) {
  var _a, _b, _c, _d;
  const {
    staffListCollapsed,
    setStaffListCollapsed,
    allCorrectExpanded,
    setAllCorrectExpanded,
    lowErrorExpanded,
    setLowErrorExpanded,
    highErrorCollapsed,
    setHighErrorCollapsed,
    resetModal,
    setResetModal,
    makeupModal,
    setMakeupModal,
    remediationModal,
    setRemediationModal,
    adminDrillModal,
    setAdminDrillModal,
    memberEvalModal,
    setMemberEvalModal,
    planDetailModal,
    setPlanDetailModal,
    showExportMenu,
    setShowExportMenu,
    exportWsModal,
    setExportWsModal,
    quizExportSel,
    setQuizExportSel,
    wsMultiMonthSel,
    setWsMultiMonthSel
  } = useOverviewUI();
  const [authed, setAuthed] = reactExports.useState(() => !!localStorage.getItem("admin_pwd"));
  const [pwd, setPwd] = reactExports.useState(() => localStorage.getItem("admin_pwd") || "");
  const [pwdErr, setPwdErr] = reactExports.useState("");
  const [tab, setTab] = reactExports.useState("overview");
  const [dingtalkLoading, setDingtalkLoading] = reactExports.useState(false);
  const hdrs = (extra = {}) => ({ ...adminHeaders(pwd), "Content-Type": "application/json", ...extra });
  const {
    overview: overview2,
    setOverview,
    setLbSessions,
    weakQuestions,
    setWeakQuestions,
    monthMemberCompletion,
    exportMonths,
    setExportMonths,
    remRecords,
    setRemRecords,
    remMonth,
    setRemMonth
  } = useOverviewData({ authed, tab, hdrs });
  const {
    bankExpanded,
    setBankExpanded,
    manualPickExpanded,
    setManualPickExpanded,
    bankSectionOpen,
    setBankSectionOpen,
    bankSubTab,
    setBankSubTab,
    pinSaveModal,
    setPinSaveModal,
    editQModal,
    setEditQModal,
    renamingBank,
    setRenamingBank,
    pinFormOpen,
    setPinFormOpen,
    pinCancelModal,
    setPinCancelModal,
    addMode,
    setAddMode,
    quizCat,
    setQuizCat,
    quizBankId,
    setQuizBankId,
    bankQsCache,
    setBankQsCache
  } = useBankUI();
  const {
    banks,
    setBanks,
    qPinned,
    setQPinned,
    qSelected,
    setQSelected,
    pinScope,
    setPinScope,
    pinCount,
    setPinCount,
    pinMode,
    setPinMode,
    multiBankIds,
    setMultiBankIds
  } = useBankData({ authed, tab, hdrs });
  const {
    leavePending,
    leavePendLoading,
    weekBatch,
    weekLoading,
    weekAnchor,
    setWeekAnchor,
    rejectModal,
    setRejectModal,
    rejectReason,
    setRejectReason,
    loadWeekBatch,
    markReported,
    copyBatchText,
    loadLeavePending,
    reviewLeave
  } = useLeaveTab({ hdrs });
  const {
    members,
    setMembers,
    selectedMember,
    setSelectedMember,
    memberDetail,
    settings,
    setSettings,
    qr,
    logs,
    setLogs,
    devices,
    setDevices,
    loadMemberDetail
  } = useMiscTabs({ authed, tab, hdrs });
  const login = async () => {
    try {
      const r = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: pwd }) });
      if (r.ok) {
        localStorage.setItem("admin_pwd", pwd);
        setAuthed(true);
      } else setPwdErr("密码错误");
    } catch {
      setPwdErr("连接服务器失败");
    }
  };
  const logout = () => {
    localStorage.removeItem("admin_pwd");
    setPwd("");
    setAuthed(false);
  };
  reactExports.useEffect(() => {
    if (!authed) return;
    if (tab === "leave") {
      loadLeavePending();
      loadWeekBatch(weekAnchor || void 0);
    }
  }, [tab, authed]);
  reactExports.useEffect(() => {
    if (!authed) return;
    let alive = true;
    api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: pwd }) }).then((r) => {
      if (!alive) return;
      if (r.status === 401) {
        localStorage.removeItem("admin_pwd");
        setPwd("");
        setAuthed(false);
        setPwdErr("管理员密码已变更，请重新输入");
      }
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, []);
  const pushDingtalk = async () => {
    setDingtalkLoading(true);
    try {
      const r = await apiJson("/api/admin/dingtalk/push", { method: "POST", headers: hdrs() });
      if (r.ok) alert(`✅ 已推送到钉钉群（${r.count}/${r.total}人完成）`);
      else alert(`推送失败：${r.error}`);
    } catch (e) {
      alert("推送失败：" + e.message);
    } finally {
      setDingtalkLoading(false);
    }
  };
  if (!authed) return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen login-screen", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "login-grid-bg" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "login-glow" }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "login-card", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "brand", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "brand-icon", children: "🛠" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 16, fontWeight: 700, color: "var(--text)" }, children: "管理员后台" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "武汉地铁5号线" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "gold-rule" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "field", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "管理员密码" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "password", value: pwd, onChange: (e) => setPwd(e.target.value), onKeyDown: (e) => e.key === "Enter" && login(), placeholder: "请输入管理员密码" })
      ] }),
      pwdErr && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "err-msg", children: [
        "⚠ ",
        pwdErr
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "btn-primary", onClick: login, children: "进入后台" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-btn", onClick: onBack, children: "← 返回首页" })
    ] })
  ] });
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen admin-screen", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "page-header", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "back-btn", onClick: onBack, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: "管理员后台" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: logout, style: { fontSize: 11, color: "var(--muted)", background: "none", border: "1px solid var(--border)", borderRadius: 5, padding: "3px 9px", cursor: "pointer" }, children: "退出登录" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "tab-row", style: { flexWrap: "wrap", gap: 5 }, children: TABS.map(([k, v]) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: `tab${tab === k ? " active" : ""}`, style: { flex: "none", padding: "7px 12px" }, onClick: () => setTab(k), children: v }, k)) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px 14px 28px", display: "flex", flexDirection: "column", gap: 12, overflowY: "auto" }, children: [
      tab === "overview" && overview2 && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { padding: 0, overflow: "hidden" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px 12px" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 2, fontWeight: 600, marginBottom: 10, textTransform: "uppercase" }, children: "本套班完成情况" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 30, fontWeight: 900, color: "var(--text)", lineHeight: 1 }, children: [
                  overview2.todayComplete,
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, color: "var(--muted)", fontWeight: 400, marginLeft: 5 }, children: [
                    "/ ",
                    overview2.totalStaff,
                    " 人"
                  ] })
                ] }),
                ((_a = overview2.incompleteList) == null ? void 0 : _a.length) > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--amber)", marginTop: 4 }, children: [
                  "还差 ",
                  overview2.incompleteList.length,
                  " 人未完成"
                ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--green)", marginTop: 4 }, children: "全部完成 ✓" })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(ScoreRing, { score: Math.round(overview2.todayComplete / Math.max(overview2.totalStaff, 1) * 100), size: 62 }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: pushDingtalk, disabled: dingtalkLoading, style: { flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "8px 10px", background: dingtalkLoading ? "var(--p-blue-60-a10)" : "var(--p-blue-60-a15)", border: "1px solid var(--p-blue-60-a35)", borderRadius: 10, color: dingtalkLoading ? "var(--muted)" : "var(--p-blue-68)", fontSize: 11, cursor: dingtalkLoading ? "not-allowed" : "pointer", lineHeight: 1.3, minWidth: 48 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 18 }, children: dingtalkLoading ? "⏳" : "📤" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "推送" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "钉钉" })
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: 5, background: "var(--p-navy-17)", borderRadius: 3, overflow: "hidden" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: "100%", width: `${overview2.todayComplete / Math.max(overview2.totalStaff, 1) * 100}%`, background: "linear-gradient(90deg,var(--blue),var(--green))", borderRadius: 3, transition: "width 0.8s ease" } }) })
          ] }),
          ((_b = overview2.allStaff) == null ? void 0 : _b.length) > 0 && (() => {
            const noneGroup = [...overview2.allStaff.filter((p) => p.status === "none")].sort((a, b) => b.staff_id.localeCompare(a.staff_id));
            const midGroup = [...overview2.allStaff.filter((p) => p.status === "interrupted" || p.status === "browsed" || p.status === "answering")].sort((a, b) => b.staff_id.localeCompare(a.staff_id));
            const doneGroup = [...overview2.allStaff.filter((p) => p.status === "done")].sort((a, b) => (b.completed_at || "").localeCompare(a.completed_at || ""));
            const sorted = [...noneGroup, ...midGroup, ...doneGroup];
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderTop: "1px solid var(--border)", padding: "10px 12px 10px" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "5px 6px" }, children: (staffListCollapsed ? sorted.slice(0, 12) : sorted).map((p, ni) => {
                const isDone = p.status === "done";
                const isAnswering = p.status === "answering";
                const isInt = p.status === "interrupted";
                const isBrowse = p.status === "browsed";
                const isOverdue = p.overdue && p.status === "none";
                const needsRemediation = isDone && (p.score ?? 100) < 60 && p.remediation_result !== "pass";
                const hasRemediationPending = p.remediation_result === "pending" && p.has_remediation;
                const hasRemediationFail = isDone && p.remediation_result === "fail";
                const hasRemediationPass = isDone && p.remediation_result === "pass";
                const nameCol = needsRemediation && !hasRemediationPending ? "var(--p-red-51)" : hasRemediationPending ? "var(--p-purple-65)" : hasRemediationFail ? "var(--p-red-51)" : hasRemediationPass ? "var(--green)" : isDone ? "var(--green)" : isAnswering ? "var(--blue)" : isInt || isBrowse ? "var(--amber)" : isOverdue ? "var(--p-amber-53)" : "var(--red)";
                const bg = needsRemediation && !hasRemediationPending ? "var(--p-red-51-a08)" : hasRemediationPending ? "var(--p-purple-65-a08)" : hasRemediationFail ? "var(--p-red-51-a08)" : isDone ? "var(--p-green-45-a06)" : isAnswering ? "var(--p-blue-60-a08)" : isInt || isBrowse ? "var(--p-amber-50-a06)" : isOverdue ? "var(--p-amber-53-a07)" : "var(--p-red-60-a05)";
                const border = needsRemediation && !hasRemediationPending ? "var(--p-red-51-a30)" : hasRemediationPending ? "var(--p-purple-65-a35)" : hasRemediationFail ? "var(--p-red-51-a30)" : isDone ? "var(--p-green-45-a18)" : isAnswering ? "var(--p-blue-60-a35)" : isInt || isBrowse ? "var(--p-amber-50-a20)" : isOverdue ? "var(--p-amber-53-a25)" : "var(--p-red-60-a12)";
                const clickable = isDone || hasRemediationPending || isAnswering || isInt || isBrowse || isOverdue;
                const subLabel = needsRemediation && !hasRemediationPending ? `${p.score ?? "—"}分 需复查 ›` : hasRemediationPending ? `${p.original_score ?? "—"}分 复查中 ›` : hasRemediationFail ? `复查${Math.round(p.score ?? 0)}分❌ ›` : hasRemediationPass ? `复查${Math.round(p.score ?? 0)}分✅ ›` : isDone ? `${p.score ?? "—"}分 ›` : isAnswering ? "答题中 ›" : isInt ? "中断 ›" : isBrowse ? "浏览 ›" : isOverdue ? "逾期 ›" : "未答";
                return /* @__PURE__ */ jsxRuntimeExports.jsxs(
                  "div",
                  {
                    onClick: () => {
                      if (hasRemediationPending) setRemediationModal({ staff_id: p.staff_id, name: p.name, score: p.original_score ?? p.score, original_score: p.original_score, remediation_result: p.remediation_result });
                      else if (isDone && needsRemediation && !hasRemediationPending) setRemediationModal({ staff_id: p.staff_id, name: p.name, score: p.score, original_score: p.original_score, remediation_result: p.remediation_result });
                      else if (isDone) setResetModal({ staff_id: p.staff_id, name: p.name, score: p.score, completed_at: p.completed_at, isDone: true });
                      else if (isAnswering) setResetModal({ staff_id: p.staff_id, name: p.name, isAnswering: true, last_active_at: p.last_active_at });
                      else if (isInt || isBrowse) setResetModal({ staff_id: p.staff_id, name: p.name });
                      else if (isOverdue) setMakeupModal({ staff_id: p.staff_id, name: p.name });
                    },
                    style: { display: "flex", flexDirection: "column", gap: 1, padding: "5px 7px", background: bg, border: `1px solid ${border}`, borderRadius: 6, minWidth: 0, cursor: clickable ? "pointer" : "default" },
                    children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: nameCol, fontWeight: 700, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: p.name }),
                      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.2 }, children: subLabel })
                    ]
                  },
                  ni
                );
              }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 10, marginTop: 8, fontSize: 11, color: "var(--muted)", flexWrap: "wrap" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--green)" }, children: "● 已完成" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--blue)" }, children: "● 答题中（10分钟内有动作）" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--amber)" }, children: "● 中断/浏览（可点击重置）" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--red)" }, children: "● 未答题" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-amber-53)" }, children: "● 逾期（可点击补答）" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-red-51)" }, children: "● 不合格（可点击授权复查）" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-purple-65)" }, children: "● 复查进行中" })
              ] }),
              sorted.length > 12 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => setStaffListCollapsed((c) => !c), style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 8, padding: "7px 0", cursor: "pointer", borderTop: "1px solid var(--p-navy-22-a40)", color: "var(--p-blue-68)", fontSize: 12, fontWeight: 600 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { display: "inline-block", transform: staffListCollapsed ? "none" : "rotate(180deg)", transition: "transform 0.2s", fontSize: 14 }, children: "⌄" }),
                staffListCollapsed ? `展开全部 (共 ${sorted.length} 人)` : "收起"
              ] })
            ] });
          })()
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          ResetAnswerModal,
          {
            modal: resetModal,
            hdrs,
            onClose: () => setResetModal(null),
            onDone: () => {
              apiJson("/api/admin/overview", { headers: hdrs() }).then(setOverview).catch(() => {
              });
              const ep = "/api/admin/leaderboard/cycle";
              apiJson(ep, { headers: hdrs() }).then((d) => setLbSessions(d.rows || d || [])).catch(() => {
              });
            }
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(MakeupGrantModal, { modal: makeupModal, hdrs, onClose: () => setMakeupModal(null) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          RemediationGrantModal,
          {
            modal: remediationModal,
            hdrs,
            onClose: () => setRemediationModal(null),
            onDone: () => {
              apiJson("/api/admin/overview", { headers: hdrs() }).then(setOverview).catch(() => {
              });
              apiJson("/api/admin/remediation/records", { headers: hdrs() }).then(setRemRecords).catch(() => {
              });
            }
          }
        ),
        (() => {
          const doExport = () => {
            const url = `/api/admin/remediation/export?months=${remMonth}&password=${encodeURIComponent(pwd)}`;
            const a = document.createElement("a");
            a.href = url;
            a.download = "";
            a.click();
          };
          const doPushRemediation = async () => {
            const hasCompleted = remRecords.some((r2) => r2.result !== "pending");
            if (!hasCompleted) {
              alert("本轮暂无已完成的复查记录，无需推送");
              return;
            }
            if (!window.confirm("推送本轮复查结果到钉钉群？")) return;
            const r = await apiJson("/api/admin/dingtalk/notify-remediation", { method: "POST", headers: hdrs() }).catch(() => null);
            if (r == null ? void 0 : r.ok) alert(`已推送复查结果（${r.passCount}人合格 / ${r.failCount}人不合格）`);
            else alert("推送失败：" + ((r == null ? void 0 : r.error) || "网络错误"));
          };
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--card)", borderRadius: 10, padding: "12px 14px", marginBottom: 14, border: "1px solid var(--p-purple-65-a20)" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 700, color: "var(--p-purple-65)" }, children: "⚠️ 复查台账" }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "input",
                  {
                    type: "month",
                    value: remMonth,
                    onChange: (e) => setRemMonth(e.target.value),
                    style: { background: "var(--card-deep)", border: "1px solid var(--border)", borderRadius: 5, color: "var(--text)", fontSize: 11, padding: "2px 6px", fontFamily: "inherit" }
                  }
                ),
                remRecords.some((r) => r.result !== "pending") && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: doPushRemediation, style: { padding: "3px 10px", borderRadius: 5, border: "1px solid var(--p-green-45-a40)", background: "var(--p-green-45-a08)", color: "var(--green)", cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit" }, children: "📣 推送结果" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: doExport, style: { padding: "3px 10px", borderRadius: 5, border: "1px solid var(--p-purple-65-a40)", background: "var(--p-purple-65-a10)", color: "var(--p-purple-65)", cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit" }, children: "↓ 导出" })
              ] })
            ] }),
            remRecords.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", textAlign: "center", padding: "8px 0" }, children: [
              remMonth,
              " 暂无复查记录"
            ] }) : remRecords.map((r, i) => {
              var _a2;
              return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 0", borderTop: i > 0 ? "1px solid var(--border)" : void 0 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 700, color: "var(--text)" }, children: r.name }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: (_a2 = r.authorized_at) == null ? void 0 : _a2.slice(5, 16) })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 3, lineHeight: 1.6 }, children: [
                  "初试 ",
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-red-71)", fontWeight: 600 }, children: [
                    Math.round(r.original_score),
                    "分"
                  ] }),
                  " → ",
                  r.result === "pending" ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-purple-65)" }, children: "待复查" }) : r.result === "pass" ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--green)", fontWeight: 600 }, children: [
                    "复查",
                    Math.round(r.remediation_score),
                    "分 ✅合格"
                  ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-red-71)", fontWeight: 600 }, children: [
                    "复查",
                    Math.round(r.remediation_score),
                    "分 ❌不合格"
                  ] }),
                  " · 授权：",
                  r.authorized_by || "—"
                ] })
              ] }, i);
            })
          ] });
        })(),
        weakQuestions.length > 0 && (() => {
          const highError = weakQuestions.filter((q) => q.error_rate >= 40);
          const lowError = weakQuestions.filter((q) => q.error_rate > 0 && q.error_rate < 40);
          const allCorrect = weakQuestions.filter((q) => q.error_rate === 0);
          const renderQ = (q, qi, arr, dimmed = false) => {
            var _a2;
            const col = q.error_rate >= 70 ? "var(--red)" : q.error_rate >= 40 ? "var(--amber)" : "var(--green)";
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: qi < arr.length - 1 ? 14 : 0 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 5 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: dimmed ? "var(--border)" : "var(--border)", flex: 1, lineHeight: 1.6 }, children: q.question_text.length > 42 ? q.question_text.slice(0, 42) + "…" : q.question_text }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 14, fontWeight: 800, color: col, flexShrink: 0 }, children: [
                  q.error_rate,
                  "%"
                ] })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: 5, background: "var(--p-navy-17)", borderRadius: 3, overflow: "hidden", marginBottom: 4 }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: "100%", width: `${q.error_rate}%`, background: `linear-gradient(90deg,${col}55,${col})`, borderRadius: 3, transition: "width 0.8s ease" } }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                q.total,
                " 次作答 · 均分 ",
                q.avg_score,
                " 分 · ",
                q.wrong,
                " 人错误",
                ((_a2 = q.wrong_names) == null ? void 0 : _a2.length) > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)" }, children: [
                  " （",
                  q.wrong_names.join("、"),
                  "）"
                ] })
              ] })
            ] }, qi);
          };
          const shownHighError = highErrorCollapsed ? highError.slice(0, 3) : highError;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { borderColor: "var(--p-red-60-a30)" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => setHighErrorCollapsed((c) => !c), style: { display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", marginBottom: highErrorCollapsed ? 8 : 14 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--red)", letterSpacing: 2, fontWeight: 600, textTransform: "uppercase" }, children: [
                "本期高错误率题目",
                highError.length > 0 ? ` (${highError.length})` : ""
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 15, color: "var(--red)", display: "inline-block", transform: highErrorCollapsed ? "none" : "rotate(180deg)", transition: "transform 0.2s" }, children: "⌄" })
            ] }),
            highErrorCollapsed && highError.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 5 }, children: [
              highError.slice(0, 3).map((q, qi) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, fontSize: 11, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: q.question_text.length > 28 ? q.question_text.slice(0, 28) + "…" : q.question_text }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, fontWeight: 700, color: q.error_rate >= 70 ? "var(--red)" : "var(--amber)", flexShrink: 0 }, children: [
                  q.error_rate,
                  "%"
                ] })
              ] }, qi)),
              highError.length > 3 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: [
                "还有 ",
                highError.length - 3,
                " 道 · 点击展开"
              ] })
            ] }),
            highErrorCollapsed && highError.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--green)" }, children: "✓ 暂无高错误率题目" }),
            !highErrorCollapsed && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
              highError.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--green)", marginBottom: 8 }, children: "✓ 暂无错误率 ≥40% 的题目" }),
              shownHighError.map((q, qi) => renderQ(q, qi, shownHighError)),
              highError.length > 3 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: (e) => {
                e.stopPropagation();
                setHighErrorCollapsed(false);
              }, style: { textAlign: "center", color: "var(--p-blue-68)", fontSize: 11, marginTop: 8, cursor: "pointer" }, children: highErrorCollapsed ? `展开全部 ${highError.length} 道` : "收起" }),
              lowError.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderTop: highError.length > 0 ? "1px solid var(--p-navy-22-a50)" : "none", paddingTop: highError.length > 0 ? 12 : 0, marginTop: highError.length > 0 ? 2 : 0 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => setLowErrorExpanded((e) => !e), style: { display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", marginBottom: lowErrorExpanded ? 10 : 0 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 13, color: "var(--amber)", letterSpacing: 0.5, fontWeight: 700 }, children: [
                    "⚠ 低错误率题目（",
                    lowError.length,
                    " 道，1%–39%）"
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 16, color: "var(--amber)", display: "inline-block", transform: lowErrorExpanded ? "rotate(180deg)" : "none", transition: "transform 0.2s" }, children: "⌄" })
                ] }),
                lowErrorExpanded && lowError.map((q, qi) => renderQ(q, qi, lowError, true))
              ] }),
              allCorrect.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderTop: highError.length > 0 || lowError.length > 0 ? "1px solid var(--p-navy-22-a50)" : "none", paddingTop: highError.length > 0 || lowError.length > 0 ? 12 : 0, marginTop: 2 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => setAllCorrectExpanded((e) => !e), style: { display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", marginBottom: allCorrectExpanded ? 10 : 0 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 13, color: "var(--green)", letterSpacing: 0.5, fontWeight: 700 }, children: [
                    "✓ 全部答对的题目（",
                    allCorrect.length,
                    " 道）"
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 16, color: "var(--green)", display: "inline-block", transform: allCorrectExpanded ? "rotate(180deg)" : "none", transition: "transform 0.2s" }, children: "⌄" })
                ] }),
                allCorrectExpanded && allCorrect.map((q, qi) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, padding: "6px 0", borderTop: "1px solid var(--p-navy-22-a30)" }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flex: 1, lineHeight: 1.5 }, children: q.question_text.length > 42 ? q.question_text.slice(0, 42) + "…" : q.question_text }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 700, color: "var(--green)", flexShrink: 0 }, children: "100%" })
                ] }, qi))
              ] })
            ] })
          ] });
        })(),
        monthMemberCompletion && (() => {
          const allGroups = monthMemberCompletion.groups || [];
          const fixedMembers = monthMemberCompletion.fixed || [];
          const ungrouped = monthMemberCompletion.ungrouped || [];
          const allMembers = [...allGroups.flatMap((g) => g.members), ...fixedMembers, ...ungrouped];
          const totalPeople = allMembers.length;
          const donePeople = allMembers.filter((m) => m.total > 0 && m.done >= m.total).length;
          const pct = Math.round(donePeople / Math.max(totalPeople, 1) * 100);
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { padding: 0, overflow: "hidden" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px 10px" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 2, fontWeight: 600, marginBottom: 10, textTransform: "uppercase" }, children: "本月培训完成情况" }),
              (() => {
                const notStarted = allMembers.filter((m) => m.total > 0 && m.done === 0);
                const ringCol = totalPeople === 0 ? "var(--muted)" : donePeople >= totalPeople ? "var(--green)" : donePeople === 0 ? "var(--red)" : "var(--amber)";
                const ringSize = 72;
                const r = ringSize * 0.38, circ = 2 * Math.PI * r;
                const dash = donePeople / Math.max(totalPeople, 1) * circ;
                return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, marginBottom: 6 }, children: "本月任务未完成人员" }),
                    notStarted.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--green)" }, children: "✓ 无" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 4 }, children: notStarted.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--red)", padding: "1px 6px", borderRadius: 4, background: "var(--p-red-60-a08)", border: "1px solid var(--p-red-60-a30)", whiteSpace: "nowrap" }, children: m.name }, m.id)) })
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("svg", { width: ringSize, height: ringSize, viewBox: `0 0 ${ringSize} ${ringSize}`, style: { flexShrink: 0 }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("circle", { cx: ringSize / 2, cy: ringSize / 2, r, fill: "none", stroke: "var(--p-navy-17)", strokeWidth: ringSize * 0.1 }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx(
                      "circle",
                      {
                        cx: ringSize / 2,
                        cy: ringSize / 2,
                        r,
                        fill: "none",
                        stroke: ringCol,
                        strokeWidth: ringSize * 0.1,
                        strokeDasharray: `${dash} ${circ}`,
                        strokeLinecap: "round",
                        transform: `rotate(-90 ${ringSize / 2} ${ringSize / 2})`,
                        style: { transition: "stroke-dasharray 0.8s" }
                      }
                    ),
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("text", { x: ringSize / 2, y: ringSize / 2 + ringSize * 0.07, textAnchor: "middle", fill: "white", fontSize: ringSize * 0.26, fontWeight: "700", children: [
                      donePeople,
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("tspan", { fill: "var(--muted)", fontSize: ringSize * 0.16, children: [
                        "/",
                        totalPeople
                      ] })
                    ] })
                  ] })
                ] });
              })(),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: 5, background: "var(--p-navy-17)", borderRadius: 3, overflow: "hidden" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: "100%", width: `${pct}%`, background: "linear-gradient(90deg,var(--blue),var(--green))", borderRadius: 3, transition: "width 0.8s ease" } }) })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderTop: "1px solid var(--border)", padding: "10px 12px 12px" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8 }, children: allGroups.map((g) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-14-a60)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", fontWeight: 700, marginBottom: 6, letterSpacing: 0.5 }, children: [
                  g.name,
                  g.instructor_name ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)", fontWeight: 400, marginLeft: 4 }, children: [
                    "· ",
                    g.instructor_name
                  ] }) : null
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: g.members.map((m) => {
                  const isDone = m.total > 0 && m.done >= m.total;
                  const isNone = m.total === 0;
                  const isZero = m.total > 0 && m.done === 0;
                  const scoreCol = isDone ? "var(--green)" : isNone ? "var(--muted)" : isZero ? "var(--red)" : "var(--amber)";
                  const openMemberModal = () => {
                    const monthItems = (monthMemberCompletion == null ? void 0 : monthMemberCompletion.monthItems) || [];
                    const doneMap = new Map((m.doneItems || []).map((d) => [d.item, d]));
                    const itemStatuses = monthItems.map((it) => {
                      const found = doneMap.get(it.item);
                      if (found) return { item: it.item, trainType: it.trainType, done: true, shift_date: found.shift_date, comment: found.comment || "" };
                      return { item: it.item, trainType: it.trainType, done: false };
                    });
                    setMemberEvalModal({ id: m.id, name: m.name, itemStatuses });
                  };
                  const dates = [...new Set((m.doneItems || []).map((d) => d.shift_date).filter(Boolean))].sort();
                  const dateLabel = dates.length > 0 ? dates.map((d) => {
                    const p = d.split("-");
                    return `${parseInt(p[1])}/${parseInt(p[2])}`;
                  }).join("·") : "";
                  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: openMemberModal, style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4, cursor: "pointer", borderRadius: 4, padding: "1px 2px", margin: "-1px -2px" }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: isDone ? "var(--muted)" : "var(--muted)", fontWeight: isDone ? 400 : 500, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
                      m.name,
                      dateLabel && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", marginLeft: 3 }, children: dateLabel })
                    ] }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: scoreCol, fontWeight: 700, flexShrink: 0 }, children: isNone ? "—" : `${m.done}/${m.total}` })
                  ] }, m.id);
                }) })
              ] }, g.id)) }),
              ungrouped.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 8, background: "var(--p-navy-14-a60)", border: "1px solid var(--p-indigo-85-a20)", borderRadius: 8, padding: "8px 10px" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-indigo-85)", fontWeight: 700, marginBottom: 6, letterSpacing: 0.5 }, children: [
                  "专职教员",
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", fontWeight: 400, marginLeft: 4, fontSize: 10 }, children: "（不编组，授课即认定完成）" })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 12, flexWrap: "wrap" }, children: ungrouped.map((m) => {
                  const isDone = m.total > 0 && m.done >= m.total;
                  const isNone = m.total === 0;
                  const isZero = m.total > 0 && m.done === 0;
                  const scoreCol = isDone ? "var(--green)" : isNone ? "var(--muted)" : isZero ? "var(--red)" : "var(--amber)";
                  const openMemberModal = () => {
                    const monthItems = (monthMemberCompletion == null ? void 0 : monthMemberCompletion.monthItems) || [];
                    const doneMap = new Map((m.doneItems || []).map((d) => [d.item, d]));
                    const itemStatuses = monthItems.map((it) => {
                      const found = doneMap.get(it.item);
                      if (found) return { item: it.item, trainType: it.trainType, done: true, shift_date: found.shift_date, comment: found.comment || "" };
                      return { item: it.item, trainType: it.trainType, done: false };
                    });
                    setMemberEvalModal({ id: m.id, name: m.name, itemStatuses });
                  };
                  const dates = [...new Set((m.doneItems || []).map((d) => d.shift_date).filter(Boolean))].sort();
                  const dateLabel = dates.length > 0 ? dates.map((d) => {
                    const p = d.split("-");
                    return `${parseInt(p[1])}/${parseInt(p[2])}`;
                  }).join("·") : "";
                  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: openMemberModal, style: { display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                      m.name,
                      dateLabel && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", marginLeft: 3 }, children: dateLabel })
                    ] }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: scoreCol, fontWeight: 700 }, children: isNone ? "—" : `${m.done}/${m.total}` })
                  ] }, m.id);
                }) })
              ] }),
              fixedMembers.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 8, background: "var(--p-navy-14-a60)", border: "1px solid var(--p-indigo-85-a20)", borderRadius: 8, padding: "8px 10px" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-indigo-85)", fontWeight: 700, marginBottom: 6, letterSpacing: 0.5 }, children: "固定成员" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 12, flexWrap: "wrap" }, children: fixedMembers.map((m) => {
                  const isDone = m.total > 0 && m.done >= m.total;
                  const isNone = m.total === 0;
                  const isZero = m.total > 0 && m.done === 0;
                  const scoreCol = isDone ? "var(--green)" : isNone ? "var(--muted)" : isZero ? "var(--red)" : "var(--amber)";
                  const openMemberModal = () => {
                    const monthItems = (monthMemberCompletion == null ? void 0 : monthMemberCompletion.monthItems) || [];
                    const doneMap = new Map((m.doneItems || []).map((d) => [d.item, d]));
                    const itemStatuses = monthItems.map((it) => {
                      const found = doneMap.get(it.item);
                      if (found) return { item: it.item, trainType: it.trainType, done: true, shift_date: found.shift_date, comment: found.comment || "" };
                      return { item: it.item, trainType: it.trainType, done: false };
                    });
                    setMemberEvalModal({ id: m.id, name: m.name, itemStatuses });
                  };
                  const dates = [...new Set((m.doneItems || []).map((d) => d.shift_date).filter(Boolean))].sort();
                  const dateLabel = dates.length > 0 ? dates.map((d) => {
                    const p = d.split("-");
                    return `${parseInt(p[1])}/${parseInt(p[2])}`;
                  }).join("·") : "";
                  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: openMemberModal, style: { display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                      m.name,
                      dateLabel && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", marginLeft: 3 }, children: dateLabel })
                    ] }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: scoreCol, fontWeight: 700 }, children: isNone ? "—" : `${m.done}/${m.total}` })
                  ] }, m.id);
                }) })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 10, marginTop: 8, fontSize: 11, color: "var(--muted)", flexWrap: "wrap" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--green)" }, children: "● 全部完成" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--amber)" }, children: "● 部分完成" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--red)" }, children: "● 未开始" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)" }, children: "● 本月无安排" })
              ] })
            ] })
          ] });
        })(),
        /* @__PURE__ */ jsxRuntimeExports.jsx(MemberEvalModal, { modal: memberEvalModal, onClose: () => setMemberEvalModal(null) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(PlanDetailModal, { modal: planDetailModal, onClose: () => setPlanDetailModal(null) }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 2, fontWeight: 600, marginBottom: 10, textTransform: "uppercase" }, children: "班组各类题均分" }),
          (_c = overview2.catAvg) == null ? void 0 : _c.map((c, i) => /* @__PURE__ */ jsxRuntimeExports.jsx(MiniBar, { label: c.category, value: c.avg }, i))
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          AdminDrillModal,
          {
            modal: adminDrillModal,
            hdrs,
            cycleId: (_d = overview2.cycle) == null ? void 0 : _d.id,
            onClose: () => setAdminDrillModal(null),
            onToggleCycle: (cid) => setAdminDrillModal((m) => ({ ...m, expandedCycleId: cid })),
            onDeleted: () => {
              apiJson("/api/admin/leaderboard/cycle", { headers: hdrs() }).then((d) => setLbSessions(d.rows || [])).catch(() => {
              });
              setAdminDrillModal(null);
            }
          }
        ),
        SHOW_LEADERBOARD,
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
          setShowExportMenu("open");
          if (!exportMonths.length) apiJson("/api/export/months", { headers: hdrs() }).then(setExportMonths).catch(() => {
          });
        }, className: "btn-primary", style: { width: "100%", textAlign: "center", padding: "13px", border: "none", cursor: "pointer" }, children: "📊 导出记录" }),
        showExportMenu === "open" && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", zIndex: 200, display: "flex", alignItems: "flex-end", justifyContent: "center" }, onClick: () => {
          setShowExportMenu(null);
          setExportWsModal(null);
          setWsMultiMonthSel(null);
        }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-10)", borderRadius: "14px 14px 0 0", width: "100%", maxWidth: 480, maxHeight: "80vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation(), children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px 10px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 700, color: "var(--text)", fontSize: 15 }, children: "📊 导出记录" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
              setShowExportMenu(null);
              setExportWsModal(null);
              setWsMultiMonthSel(null);
            }, style: { background: "none", border: "none", color: "var(--muted)", fontSize: 22, cursor: "pointer", padding: 0, lineHeight: 1 }, children: "×" })
          ] }),
          !exportWsModal && !wsMultiMonthSel && /* @__PURE__ */ jsxRuntimeExports.jsx(
            ExportMainPanel,
            {
              pwd,
              exportMonths,
              quizExportSel,
              setQuizExportSel,
              onOpenPlans: async () => {
                setExportWsModal({ plans: [], months: [], activeMonth: "", selected: /* @__PURE__ */ new Set(), showMonthPicker: false, loading: true });
                const plans = await apiJson("/api/export/workshop/plans", { headers: hdrs() }).catch(() => []);
                const allPlans = Array.isArray(plans) ? plans : [];
                const months = [...new Set(allPlans.map((p) => p.year_month))].sort((a, b) => b.localeCompare(a));
                const curMonth = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" }).slice(0, 7);
                const active = months.includes(curMonth) ? curMonth : months[0] || curMonth;
                const mp = allPlans.filter((p) => p.year_month === active);
                setExportWsModal({ plans: allPlans, months, activeMonth: active, selected: new Set(mp.map((p) => p.id)), showMonthPicker: false, loading: false });
              },
              onOpenWsMulti: async () => {
                const wsMths = await apiJson("/api/export/workshop/months", { headers: hdrs() }).catch(() => []);
                const ms = Array.isArray(wsMths) ? wsMths : [];
                setWsMultiMonthSel({ months: ms, selected: /* @__PURE__ */ new Set() });
              }
            }
          ),
          !exportWsModal && wsMultiMonthSel && /* @__PURE__ */ jsxRuntimeExports.jsx(
            WorkshopMultiMonthPanel,
            {
              pwd,
              state: wsMultiMonthSel,
              setState: setWsMultiMonthSel,
              onBack: () => setWsMultiMonthSel(null)
            }
          ),
          exportWsModal && /* @__PURE__ */ jsxRuntimeExports.jsx(
            WorkshopPlansPanel,
            {
              pwd,
              state: exportWsModal,
              setState: setExportWsModal,
              onBack: () => setExportWsModal(null)
            }
          )
        ] }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
          if (!window.confirm("确认清除今日所有答题记录？\n（记录会保留在数据库中，不影响 Excel 导出）")) return;
          const r = await apiJson("/api/admin/sessions/today", { method: "DELETE", headers: hdrs() }).catch(() => null);
          if (r == null ? void 0 : r.ok) {
            alert(`已清除今日 ${r.deleted} 条记录`);
            apiJson("/api/admin/overview", { headers: hdrs() }).then(setOverview).catch(() => {
            });
            apiJson("/api/admin/weak-questions", { headers: hdrs() }).then(setWeakQuestions).catch(() => {
            });
            const ep = "/api/admin/leaderboard/cycle";
            apiJson(ep, { headers: hdrs() }).then((d) => setLbSessions(d.rows || d || [])).catch(() => {
            });
          } else alert("清除失败");
        }, style: { width: "100%", marginTop: 8, padding: "13px", background: "var(--p-red-60-a10)", border: "1px solid var(--p-red-60-a30)", borderRadius: 8, color: "var(--red)", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "🗑 清除今日答题数据" })
      ] }),
      tab === "members" && /* @__PURE__ */ jsxRuntimeExports.jsx(MembersTab, { members, pwd, onRefresh: () => apiJson("/api/admin/members", { headers: hdrs() }).then(setMembers).catch(() => {
      }), selectedMember, setSelectedMember, memberDetail, loadMemberDetail }),
      SHOW_WALL,
      tab === "leave" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(LeaveOverview, { hdrs, members }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          LeaveTab,
          {
            weekBatch,
            weekLoading,
            weekAnchor,
            setWeekAnchor,
            leavePending,
            leavePendLoading,
            loadLeavePending,
            rejectModal,
            setRejectModal,
            rejectReason,
            setRejectReason,
            reviewLeave,
            loadWeekBatch,
            hdrs,
            copyBatchText,
            markReported
          }
        )
      ] }),
      tab === "banks" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 3, marginBottom: 12, background: "var(--p-navy-07-a60)", borderRadius: 9, padding: 3, border: "1px solid var(--border)" }, children: [["quiz", "📋 本套班选题"], ["manage", "📚 题库管理"]].map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setBankSubTab(k), style: { flex: 1, padding: "8px 4px", borderRadius: 7, border: "none", background: bankSubTab === k ? "var(--card)" : "transparent", color: bankSubTab === k ? "var(--text)" : "var(--muted)", fontSize: 12, fontWeight: bankSubTab === k ? 700 : 400, cursor: "pointer", fontFamily: "inherit", boxShadow: bankSubTab === k ? "0 1px 4px var(--p-black-00-a40)" : "none" }, children: label }, k)) }),
        bankSubTab === "quiz" && (() => {
          var _a2, _b2, _c2, _d2, _e, _f, _g, _h;
          const isActive = qPinned.scope !== "none";
          const todayStr = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
          const cycleStart = (_a2 = qPinned.cycle) == null ? void 0 : _a2.start_date;
          const cycleRestDate = cycleStart ? new Date((/* @__PURE__ */ new Date(cycleStart + "T00:00:00+08:00")).getTime() + 3 * 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" }) : null;
          const isCycleOver = cycleRestDate ? todayStr >= cycleRestDate : false;
          const bankGroups2 = groupBanksByType(banks);
          const quizBanksInCat = quizCat ? bankGroups2[quizCat] || [] : [];
          const canSave = pinMode === "manual" ? qSelected.length > 0 : multiBankIds.length > 0 ? true : !!quizCat && (quizCat === "emergency" || quizBanksInCat.length > 0);
          const doSave = async () => {
            let mode, bank_id = null, bank_ids = [], ids = [], count = pinCount;
            if (pinMode === "manual") {
              mode = "manual";
              ids = qSelected;
              count = Math.min(pinCount, qSelected.length);
            } else if (multiBankIds.length > 0) {
              mode = "random";
              bank_ids = multiBankIds;
            } else if (quizCat === "emergency") {
              mode = "emergency";
            } else if (quizBankId) {
              mode = "random";
              bank_id = parseInt(quizBankId);
            } else {
              mode = "random";
              bank_ids = quizBanksInCat.map((b) => b.id);
            }
            const body = { mode, count, scope: pinScope, ids, bank_id, bank_ids, bank_fallback_id: null };
            const r = await apiJson("/api/admin/pinned-questions", { method: "PUT", headers: hdrs(), body: JSON.stringify(body) }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              apiJson("/api/admin/pinned-questions", { headers: hdrs() }).then((d) => {
                var _a3;
                setQPinned(d);
                setPinCount(d.count || 3);
                if (d.mode === "manual") {
                  setPinMode("manual");
                  setQSelected(d.ids || []);
                } else if (d.mode === "emergency") {
                  setPinMode("emergency");
                  setQuizCat("emergency");
                } else if (d.bank_id) {
                  setPinMode("random");
                  const b = banks.find((x) => x.id === d.bank_id);
                  if (b) {
                    setQuizCat(b.bank_type || "essential");
                    setQuizBankId(String(b.id));
                  }
                } else if (((_a3 = d.bank_ids) == null ? void 0 : _a3.length) > 0) {
                  setPinMode("random");
                  const b = banks.find((x) => x.id === d.bank_ids[0]);
                  if (b) {
                    setQuizCat(b.bank_type || "essential");
                    setQuizBankId(null);
                  }
                  setMultiBankIds(d.bank_ids);
                }
              });
              setPinSaveModal(false);
              setPinFormOpen(false);
              apiJson("/api/admin/dingtalk/notify-start", { method: "POST", headers: hdrs(), body: JSON.stringify({ ids, mode, count, bank_id, bank_ids, scope: pinScope }) }).catch(() => null);
            } else {
              alert("设置失败");
            }
          };
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, fontWeight: 600, marginBottom: 6, display: "flex", justifyContent: "space-between", alignItems: "center" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "📌 本套班抽问题目" }),
              ((_b2 = qPinned.cycle) == null ? void 0 : _b2.label) && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--p-blue-68-a70)", fontWeight: 400 }, children: [
                "本套班：",
                qPinned.cycle.label
              ] })
            ] }),
            !isActive && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12, padding: "8px 12px", background: "var(--p-blue-65-a06)", border: "1px solid var(--p-blue-65-a18)", borderRadius: 8, fontSize: 11, color: "var(--muted)" }, children: [
              "⏳ 本套班尚未发布抽问题目",
              qPinned.stale && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)", marginLeft: 6 }, children: [
                "（上套班 ",
                qPinned.stale.created_date,
                " 设置已失效）"
              ] })
            ] }),
            isActive && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12, padding: "8px 12px", background: isCycleOver ? "var(--p-blue-47-a07)" : "var(--p-green-45-a07)", border: `1px solid ${isCycleOver ? "var(--p-blue-47-a25)" : "var(--p-green-45-a20)"}`, borderRadius: 8, fontSize: 11, color: isCycleOver ? "var(--muted)" : "var(--p-green-73)" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
                  isCycleOver ? "🔒 本套班已结束：" : "✅ 当前已设置：",
                  qPinned.mode === "emergency" ? "应急随机" : qPinned.mode === "random" ? "多题随机" : "手动选题",
                  " · ",
                  qPinned.count || 3,
                  "题 · ",
                  qPinned.scope === "today" ? "今天生效" : "本套班生效"
                ] }),
                !isCycleOver && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { display: "flex", gap: 10, flexShrink: 0 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setPinFormOpen((o) => !o), style: { background: "none", border: "none", color: "var(--p-blue-68)", cursor: "pointer", fontSize: 11, padding: 0 }, children: pinFormOpen ? "▲ 收起" : "修改设置" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setPinCancelModal(true), style: { background: "none", border: "none", color: "var(--red)", cursor: "pointer", fontSize: 11, padding: 0 }, children: "取消发布" })
                ] })
              ] }),
              (qPinned.created_at || qPinned.created_date) && (() => {
                const stamp = qPinned.created_at || qPinned.created_date;
                const isToday = stamp.startsWith(todayStr);
                return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 4, fontSize: 11, color: isCycleOver ? "var(--muted)" : isToday ? "var(--p-green-73-a70)" : "var(--amber)" }, children: [
                  "📅 发布于 ",
                  stamp,
                  !isCycleOver && !isToday && " （非今日设置，注意核对）"
                ] });
              })()
            ] }),
            isActive && !pinFormOpen && (() => {
              const qs = qPinned.questions || [];
              if (qs.length === 0) return null;
              return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginBottom: 4 }, children: qs.map((q, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginBottom: 10, padding: "10px 12px", background: "var(--p-navy-07-a50)", border: "1px solid var(--p-blue-60-a15)", borderRadius: 8 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, alignItems: "flex-start" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { width: 20, height: 20, borderRadius: "50%", background: "var(--p-blue-60-a20)", border: "1px solid var(--p-blue-60-a40)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 11, color: "var(--p-blue-68)", fontWeight: 700, marginTop: 1 }, children: i + 1 }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--text)", lineHeight: 1.5, marginBottom: 6 }, children: q.text }),
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.5, borderTop: "1px solid var(--p-blue-60-a10)", paddingTop: 6 }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-blue-68-a60)", fontWeight: 600, marginRight: 4 }, children: "参考：" }),
                    q.reference
                  ] })
                ] })
              ] }) }, q.id || i)) });
            })(),
            (!isActive || pinFormOpen) && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginBottom: 12, display: "flex", gap: 4 }, children: [["random", "🎲 随机出题"], ["manual", "🎯 手动选题"]].map(([m, label]) => {
                const active = m === "manual" ? pinMode === "manual" : pinMode !== "manual";
                return /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
                  if (m === "manual") {
                    setPinMode("manual");
                    setQuizCat(null);
                  } else {
                    setPinMode(quizCat === "emergency" ? "emergency" : "random");
                    setQSelected([]);
                  }
                }, style: { flex: 1, padding: "9px", borderRadius: 7, border: `2px solid ${active ? "var(--blue)" : "var(--border)"}`, background: active ? "var(--p-blue-60-a15)" : "var(--p-navy-07-a40)", color: active ? "var(--p-blue-68)" : "var(--muted)", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }, children: label }, m);
              }) }),
              pinMode !== "manual" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, marginBottom: 6 }, children: "① 题库来源" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 4, flexWrap: "wrap" }, children: BANK_TYPES.map((t) => {
                    const active = quizCat === t.key;
                    const totalQ = (bankGroups2[t.key] || []).reduce((s, b) => s + (b.q_count || 0), 0);
                    return /* @__PURE__ */ jsxRuntimeExports.jsxs(
                      "button",
                      {
                        onClick: () => {
                          setQuizCat(t.key);
                          setQuizBankId(null);
                        },
                        style: { flex: 1, minWidth: 58, padding: "8px 2px", borderRadius: 8, border: `2px solid ${active ? t.color : "var(--border)"}`, background: active ? `${t.color}22` : "var(--p-navy-07-a40)", color: active ? t.color : "var(--muted)", cursor: "pointer", fontWeight: active ? 700 : 400, textAlign: "center", lineHeight: 1.3 },
                        children: [
                          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 16 }, children: t.icon }),
                          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, marginTop: 2 }, children: t.label }),
                          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, opacity: 0.6, marginTop: 1 }, children: [
                            totalQ,
                            "题"
                          ] })
                        ]
                      },
                      t.key
                    );
                  }) }),
                  quizCat && quizCat !== "emergency" && quizBanksInCat.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 8, padding: "8px 10px", background: "var(--p-navy-07-a50)", border: "1px solid var(--border)", borderRadius: 8 }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2, marginBottom: 6 }, children: "可只选一个，也可多选混合（多选时按题库均衡抽取，保证每个题库都能抽到）" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 5, flexWrap: "wrap" }, children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx(
                        "button",
                        {
                          onClick: () => {
                            setQuizBankId(null);
                            setMultiBankIds([]);
                          },
                          style: { padding: "5px 10px", borderRadius: 6, border: `1px solid ${!quizBankId && multiBankIds.length === 0 ? "var(--blue)" : "var(--border)"}`, background: !quizBankId && multiBankIds.length === 0 ? "var(--p-blue-60-a15)" : "none", color: !quizBankId && multiBankIds.length === 0 ? "var(--p-blue-68)" : "var(--muted)", fontSize: 11, cursor: "pointer", fontWeight: !quizBankId && multiBankIds.length === 0 ? 700 : 400 },
                          children: "🎲 全类随机"
                        }
                      ),
                      quizBanksInCat.map((b) => {
                        const multiSel = multiBankIds.includes(b.id);
                        const singleSel = quizBankId === String(b.id);
                        const sel = multiSel || singleSel;
                        return /* @__PURE__ */ jsxRuntimeExports.jsxs(
                          "button",
                          {
                            onClick: () => {
                              if (singleSel) {
                                setQuizBankId(null);
                                setMultiBankIds([]);
                                return;
                              }
                              if (quizBankId && !multiSel) {
                                setMultiBankIds([parseInt(quizBankId), b.id]);
                                setQuizBankId(null);
                                return;
                              }
                              if (multiSel) {
                                const nx = multiBankIds.filter((x) => x !== b.id);
                                setMultiBankIds(nx);
                                if (nx.length === 1) setQuizBankId(String(nx[0]));
                                if (nx.length === 0) setQuizBankId(null);
                                return;
                              }
                              if (multiBankIds.length > 0) {
                                setMultiBankIds([...multiBankIds, b.id]);
                                return;
                              }
                              setQuizBankId(String(b.id));
                            },
                            style: { padding: "5px 10px", borderRadius: 6, border: `1px solid ${sel ? "var(--blue)" : "var(--border)"}`, background: sel ? "var(--p-blue-60-a15)" : "none", color: sel ? "var(--p-blue-68)" : "var(--muted)", fontSize: 11, cursor: "pointer", maxWidth: "100%", textAlign: "left", fontWeight: sel ? 700 : 400 },
                            children: [
                              sel ? "✓ " : "",
                              b.name,
                              " ",
                              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { opacity: 0.6, fontSize: 11 }, children: [
                                "(",
                                b.q_count || 0,
                                "题)"
                              ] })
                            ]
                          },
                          b.id
                        );
                      })
                    ] }),
                    quizBankId && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 6, fontSize: 11, color: "var(--muted)" }, children: [
                      "已选：",
                      (_c2 = banks.find((b) => String(b.id) === quizBankId)) == null ? void 0 : _c2.name
                    ] }),
                    multiBankIds.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 6, fontSize: 11, color: "var(--p-blue-68)" }, children: [
                      "已选 ",
                      multiBankIds.length,
                      " 个题库混合随机（均衡抽取，每个题库至少 1 题）"
                    ] }),
                    !quizBankId && multiBankIds.length === 0 && quizBanksInCat.length > 1 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 6, fontSize: 11, color: "var(--muted)" }, children: [
                      "将从该分类 ",
                      quizBanksInCat.length,
                      " 个题库混合随机出题"
                    ] }),
                    !quizBankId && multiBankIds.length === 0 && quizBanksInCat.length === 1 && (() => {
                      setQuizBankId(String(quizBanksInCat[0].id));
                      return null;
                    })()
                  ] }),
                  quizCat === "emergency" && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 8, fontSize: 11, color: "var(--p-red-82)", padding: "7px 10px", background: "var(--p-red-60-a06)", borderRadius: 7, border: "1px solid var(--p-red-60-a15)" }, children: "🚨 从应急故障处置 + 风险数据库随机抽取" })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, marginBottom: 6 }, children: "② 出几题" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 6 }, children: [1, 2, 3, 4, 5].map((n) => /* @__PURE__ */ jsxRuntimeExports.jsx(
                    "button",
                    {
                      onClick: () => setPinCount(n),
                      style: { flex: 1, padding: "10px 0", borderRadius: 7, border: `2px solid ${pinCount === n ? "var(--blue)" : "var(--border)"}`, background: pinCount === n ? "var(--p-blue-60-a18)" : "var(--p-navy-07-a40)", color: pinCount === n ? "var(--p-blue-68)" : "var(--muted)", cursor: "pointer", fontSize: 16, fontWeight: 700 },
                      children: n
                    },
                    n
                  )) })
                ] })
              ] }),
              pinMode === "manual" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                qSelected.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 10, padding: "8px 10px", background: "var(--p-blue-60-a06)", border: "1px solid var(--p-blue-60-a25)", borderRadius: 8 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", fontWeight: 600, marginBottom: 6 }, children: [
                    "已选 ",
                    qSelected.length,
                    " 题"
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 4 }, children: qSelected.map((id) => {
                    const q = Object.values(bankQsCache).flat().find((x) => x.id === id);
                    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 3, background: "var(--p-blue-60-a12)", border: "1px solid var(--p-blue-60-a30)", borderRadius: 4, padding: "3px 7px", maxWidth: "100%" }, children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 170 }, children: (q == null ? void 0 : q.text) || `题目#${id}` }),
                      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setQSelected((s) => s.filter((x) => x !== id)), style: { background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 12, padding: "0 2px", lineHeight: 1, flexShrink: 0 }, children: "×" })
                    ] }, id);
                  }) })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, marginBottom: 8 }, children: "① 从各题库中选题（可多选）" }),
                  BANK_TYPES.map((t) => {
                    const bks = bankGroups2[t.key] || [];
                    if (bks.length === 0) return null;
                    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 6 }, children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: t.color, fontWeight: 600, padding: "4px 0 4px 2px", letterSpacing: 0.5 }, children: [
                        t.icon,
                        " ",
                        t.label
                      ] }),
                      bks.map((b) => {
                        const exp = !!manualPickExpanded[b.id];
                        const qs = bankQsCache[b.id] || null;
                        const selInBank = qSelected.filter((id) => (qs || []).some((q) => q.id === id)).length;
                        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 3, border: `1px solid ${exp ? "var(--p-blue-60-a30)" : "var(--border)"}`, borderRadius: 7, overflow: "hidden" }, children: [
                          /* @__PURE__ */ jsxRuntimeExports.jsxs(
                            "div",
                            {
                              style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", cursor: "pointer", background: exp ? "var(--p-blue-60-a08)" : "var(--p-navy-07-a50)" },
                              onClick: async () => {
                                if (!exp && qs === null) {
                                  const d = await apiJson(`/api/admin/questions/all?bank_id=${b.id}`, { headers: hdrs() }).catch(() => null);
                                  setBankQsCache((prev) => ({ ...prev, [b.id]: Array.isArray(d) ? d : [] }));
                                }
                                setManualPickExpanded((prev) => ({ ...prev, [b.id]: !exp }));
                              },
                              children: [
                                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--text)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: b.name }),
                                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0, marginLeft: 8 }, children: [
                                  selInBank > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-blue-68)", fontWeight: 700, marginRight: 4 }, children: [
                                    "已选",
                                    selInBank
                                  ] }),
                                  b.q_count || 0,
                                  "题 ",
                                  exp ? "▲" : "▼"
                                ] })
                              ]
                            }
                          ),
                          exp && qs !== null && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { maxHeight: 240, overflowY: "auto", background: "var(--p-navy-04-a60)" }, children: qs.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", padding: "8px 12px" }, children: "暂无题目" }) : qs.map((q) => {
                            const sel = qSelected.includes(q.id);
                            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => {
                              if (sel) {
                                setQSelected((s) => s.filter((x) => x !== q.id));
                              } else {
                                setQSelected((s) => [...s, q.id]);
                              }
                            }, style: { display: "flex", alignItems: "flex-start", gap: 8, padding: "7px 10px", borderBottom: "1px solid var(--p-navy-22-a30)", cursor: "pointer", background: sel ? "var(--p-blue-60-a07)" : "none" }, children: [
                              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 16, height: 16, borderRadius: 3, border: `2px solid ${sel ? "var(--blue)" : "var(--p-blue-27)"}`, background: sel ? "var(--blue)" : "none", flexShrink: 0, marginTop: 2, display: "flex", alignItems: "center", justifyContent: "center" }, children: sel && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "white", fontSize: 11, lineHeight: 1 }, children: "✓" }) }),
                              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, fontSize: 11, color: sel ? "var(--text)" : "var(--muted)", lineHeight: 1.5 }, children: q.text })
                            ] }, q.id);
                          }) })
                        ] }, b.id);
                      })
                    ] }, t.key);
                  })
                ] }),
                qSelected.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", fontWeight: 600, marginBottom: 6 }, children: [
                    "② 每人随机答几题",
                    qSelected.length > 1 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontWeight: 400, color: "var(--p-blue-65-a60)", marginLeft: 4 }, children: [
                      "（从已选 ",
                      qSelected.length,
                      " 题中随机）"
                    ] })
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 6 }, children: Array.from({ length: Math.min(qSelected.length, 5) }, (_, i) => i + 1).map((n) => /* @__PURE__ */ jsxRuntimeExports.jsx(
                    "button",
                    {
                      onClick: () => setPinCount(n),
                      style: { flex: 1, padding: "10px 0", borderRadius: 7, border: `2px solid ${pinCount === n ? "var(--blue)" : "var(--border)"}`, background: pinCount === n ? "var(--p-blue-60-a18)" : "var(--p-navy-07-a40)", color: pinCount === n ? "var(--p-blue-68)" : "var(--muted)", cursor: "pointer", fontSize: 16, fontWeight: 700 },
                      children: n
                    },
                    n
                  )) }),
                  qSelected.length > pinCount && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 5, fontSize: 11, color: "var(--amber)" }, children: [
                    "每人从 ",
                    qSelected.length,
                    " 题中随机抽 ",
                    pinCount,
                    " 题，不同人顺序不同"
                  ] }),
                  qSelected.length === pinCount && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 5, fontSize: 11, color: "var(--muted)" }, children: [
                    "所有人答相同的 ",
                    pinCount,
                    " 题"
                  ] })
                ] })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12, display: "flex", alignItems: "center", gap: 8, fontSize: 11 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", flexShrink: 0 }, children: pinMode === "manual" ? "② 生效范围：" : "生效范围：" }),
                [["shift", "本套班"], ["today", "今天"]].map(([s, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    onClick: () => setPinScope(s),
                    style: { padding: "5px 12px", borderRadius: 6, border: `1px solid ${pinScope === s ? "var(--blue)" : "var(--border)"}`, background: pinScope === s ? "var(--p-blue-60-a15)" : "none", color: pinScope === s ? "var(--p-blue-68)" : "var(--muted)", fontSize: 11, cursor: "pointer" },
                    children: label
                  },
                  s
                ))
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  disabled: !canSave,
                  onClick: () => setPinSaveModal(true),
                  style: { width: "100%", padding: "12px", borderRadius: 8, border: "none", background: canSave ? "linear-gradient(135deg,var(--p-navy-25),var(--blue))" : "var(--border)", color: canSave ? "white" : "var(--muted)", fontSize: 13, fontWeight: 600, cursor: canSave ? "pointer" : "not-allowed", fontFamily: "inherit" },
                  children: canSave ? pinMode === "manual" ? `发布 · 选${qSelected.length}题答${Math.min(pinCount, qSelected.length)}题 · 手动选题` : `发布 · ${pinCount}题 · ${(_d2 = BANK_TYPE_MAP[quizCat]) == null ? void 0 : _d2.icon} ${quizBankId ? (_e = banks.find((b) => String(b.id) === quizBankId)) == null ? void 0 : _e.name : quizCat === "emergency" ? "应急/风险" : "全类随机"}` : pinMode === "manual" ? "请先从题库中选择题目" : "请先选择题库来源"
                }
              ),
              pinSaveModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: () => setPinSaveModal(false), style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 320, border: "1px solid var(--p-blue-60-a30)" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, color: "var(--text)", fontSize: 15, marginBottom: 8 }, children: "📣 发布抽问" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--muted)", marginBottom: 6, lineHeight: 1.6 }, children: pinMode === "manual" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                  "将发布手动选题：从 ",
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-blue-68)", fontWeight: 600 }, children: [
                    qSelected.length,
                    " 道题"
                  ] }),
                  "中随机抽 ",
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-blue-68)", fontWeight: 600 }, children: [
                    Math.min(pinCount, qSelected.length),
                    " 题"
                  ] }),
                  "，",
                  pinScope === "today" ? "今天" : "本套班",
                  "生效"
                ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                  "将设置 ",
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-blue-68)", fontWeight: 600 }, children: [
                    pinCount,
                    "题 · ",
                    (_f = BANK_TYPE_MAP[quizCat]) == null ? void 0 : _f.icon,
                    " ",
                    quizBankId ? (_g = banks.find((b) => String(b.id) === quizBankId)) == null ? void 0 : _g.name : quizCat === "emergency" ? "应急/风险" : ((_h = BANK_TYPE_MAP[quizCat]) == null ? void 0 : _h.label) + "全类",
                    " · ",
                    pinScope === "today" ? "今天生效" : "本套班生效"
                  ] })
                ] }) }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--amber)", marginBottom: 16 }, children: "⚠️ 同时将在钉钉群内发出答题提醒通知" }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setPinSaveModal(false), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: doSave, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "确认发布" })
                ] })
              ] }) })
            ] }),
            pinCancelModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: () => setPinCancelModal(false), style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 300, border: "1px solid var(--p-red-60-a30)" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, color: "var(--text)", fontSize: 15, marginBottom: 8 }, children: "⚠️ 取消本套班抽问？" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--muted)", marginBottom: 16, lineHeight: 1.6 }, children: "取消后本套班答题按钮将变灰，已完成的成绩记录不受影响。" }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setPinCancelModal(false), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "返回" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
                  await apiJson("/api/admin/pinned-questions", { method: "PUT", headers: hdrs(), body: JSON.stringify({ ids: [], scope: "none", mode: "emergency", count: 3, bank_id: null, bank_ids: [] }) }).catch(() => null);
                  setQPinned({ ids: [], scope: "none", mode: "emergency", count: 3, bank_id: null, bank_ids: [], questions: [] });
                  setQuizCat(null);
                  setQuizBankId(null);
                  setPinCount(3);
                  setPinFormOpen(false);
                  setPinCancelModal(false);
                }, style: { flex: 1, padding: "10px", borderRadius: 7, border: "none", background: "var(--p-red-51)", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "确认取消" })
              ] })
            ] }) })
          ] });
        })(),
        bankSubTab === "manage" && (() => {
          const bankGroups = groupBanksByType(banks);
          const renderBankRow = (b) => {
            const expanded = !!bankExpanded[b.id];
            const qs = bankQsCache[b.id] || null;
            const toggleExpand = async () => {
              if (!expanded && qs === null) {
                const d = await apiJson(`/api/admin/questions/all?bank_id=${b.id}`, { headers: hdrs() }).catch(() => null);
                setBankQsCache((prev) => ({ ...prev, [b.id]: Array.isArray(d) ? d : [] }));
              }
              setBankExpanded((prev) => ({ ...prev, [b.id]: !expanded }));
            };
            const deleteQ = async (qid) => {
              if (!confirm("确认删除该题目？")) return;
              await apiJson(`/api/questions/${qid}`, { method: "DELETE", headers: hdrs() }).catch(() => null);
              setBankQsCache((prev) => ({ ...prev, [b.id]: (prev[b.id] || []).filter((q) => q.id !== qid) }));
              apiJson("/api/banks", { headers: hdrs() }).then(setBanks).catch(() => {
              });
            };
            const canCheck = false;
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderBottom: "1px solid var(--p-navy-22-a40)" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "9px 12px", cursor: "pointer" }, onClick: toggleExpand, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--text)", fontWeight: 600, marginBottom: 2, lineHeight: 1.4, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }, children: [
                  (renamingBank == null ? void 0 : renamingBank.id) === b.id ? /* @__PURE__ */ jsxRuntimeExports.jsxs("form", { style: { display: "flex", gap: 4, alignItems: "center", flex: 1 }, onSubmit: async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const nm = renamingBank.name.trim();
                    if (!nm) return;
                    await apiJson(`/api/banks/${b.id}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ name: nm }) }).catch(() => null);
                    setBanks((prev) => prev.map((x) => x.id === b.id ? { ...x, name: nm } : x));
                    setRenamingBank(null);
                  }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("input", { autoFocus: true, value: renamingBank.name, onChange: (e) => setRenamingBank((prev) => ({ ...prev, name: e.target.value })), onClick: (e) => e.stopPropagation(), style: { flex: 1, fontSize: 12, padding: "3px 6px", borderRadius: 4, border: "1px solid var(--blue)", background: "var(--p-navy-07)", color: "var(--text)" } }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "submit", onClick: (e) => e.stopPropagation(), style: { fontSize: 11, padding: "3px 8px", borderRadius: 4, border: "none", background: "var(--blue)", color: "var(--text)", cursor: "pointer" }, children: "保存" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: (e) => {
                      e.stopPropagation();
                      setRenamingBank(null);
                    }, style: { fontSize: 11, padding: "3px 8px", borderRadius: 4, border: "1px solid var(--p-blue-27)", background: "none", color: "var(--muted)", cursor: "pointer" }, children: "取消" })
                  ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: b.name }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: (e) => {
                      e.stopPropagation();
                      setRenamingBank({ id: b.id, name: b.name });
                    }, style: { flexShrink: 0, background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 12, padding: "0 2px", lineHeight: 1 }, title: "改名", children: "✏️" }),
                    (b.q_count || 0) === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async (e) => {
                      e.stopPropagation();
                      if (!confirm(`确认删除题库「${b.name}」？此操作不可恢复。`)) return;
                      const r = await apiJson(`/api/banks/${b.id}`, { method: "DELETE", headers: hdrs() }).catch(() => null);
                      if (r == null ? void 0 : r.ok) {
                        setBanks((prev) => prev.filter((x) => x.id !== b.id));
                      } else {
                        alert("删除失败");
                      }
                    }, style: { flexShrink: 0, background: "none", border: "none", color: "var(--red)", cursor: "pointer", fontSize: 12, padding: "0 2px", lineHeight: 1, opacity: 0.7 }, title: "删除空题库", children: "🗑️" })
                  ] }),
                  b.bank_type_summary && b.bank_type_summary !== "empty" && (() => {
                    const map = { choice: { label: "选择", color: "var(--p-blue-68)" }, fill: { label: "填空", color: "var(--amber)" }, short: { label: "简答", color: "var(--green)" }, mixed: { label: "混合", color: "var(--p-indigo-76)" } };
                    const m = map[b.bank_type_summary];
                    return m && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: m.color, background: m.color + "22", border: `1px solid ${m.color}44`, borderRadius: 4, padding: "1px 5px", fontWeight: 600 }, children: m.label });
                  })()
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                  b.q_count || 0,
                  " 题",
                  (() => {
                    const TLAB = { choice_single: "单选", choice_multi: "多选", true_false: "判断", fill_blank: "填空", short_answer: "简答" };
                    const ORDER = ["choice_single", "choice_multi", "true_false", "fill_blank", "short_answer"];
                    const d = b.type_dist || {};
                    const parts = ORDER.filter((t) => d[t]).map((t) => `${TLAB[t]}${d[t]}`);
                    return parts.length > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { marginLeft: 6, color: "var(--muted)" }, children: [
                      "· ",
                      parts.join("/")
                    ] }) : null;
                  })(),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-blue-27)", marginLeft: 4 }, children: expanded ? "▲" : "▼" })
                ] })
              ] }) }),
              expanded && qs !== null && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "0 12px 10px", background: "var(--p-navy-07-a50)", maxHeight: 320, overflowY: "auto" }, children: qs.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", textAlign: "center", padding: "8px 0" }, children: "暂无题目" }) : qs.map((q) => {
                const sel = qSelected.includes(q.id);
                !sel && (pinMode === "manual" ? qSelected.length >= pinCount : false);
                return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 8, padding: "7px 0", borderBottom: "1px solid var(--p-navy-22-a30)" }, children: [
                  canCheck,
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, fontSize: 11, color: "var(--muted)", lineHeight: 1.5 }, children: q.text }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: (e) => {
                    e.stopPropagation();
                    setEditQModal({ id: q.id, bankId: b.id, text: q.text, reference: q.reference || "", keywords: q.keywords || "", category: q.category || "" });
                  }, style: { flexShrink: 0, background: "none", border: "1px solid var(--p-blue-60-a30)", color: "var(--p-blue-68)", borderRadius: 4, padding: "2px 8px", fontSize: 11, cursor: "pointer", marginRight: 4 }, children: "编辑" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: (e) => {
                    e.stopPropagation();
                    deleteQ(q.id);
                  }, style: { flexShrink: 0, background: "none", border: "1px solid var(--p-red-60-a30)", color: "var(--red)", borderRadius: 4, padding: "2px 8px", fontSize: 11, cursor: "pointer" }, children: "删除" })
                ] }, q.id);
              }) })
            ] }, b.id);
          };
          const BankSection = ({ sectionKey, label, icon, typeColor, items, defaultOpen = true }) => {
            const open = sectionKey in bankSectionOpen ? bankSectionOpen[sectionKey] : defaultOpen;
            const toggleOpen = () => setBankSectionOpen((prev) => ({ ...prev, [sectionKey]: !open }));
            if (!items || items.length === 0) return null;
            const totalQ = items.reduce((s, b) => s + (b.q_count || 0), 0);
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 10, border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: toggleOpen, style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px", background: "var(--input-bg)", cursor: "pointer", borderLeft: `3px solid ${typeColor || "var(--border)"}` }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, fontWeight: 700, color: "var(--text)" }, children: [
                  icon,
                  " ",
                  label,
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)", fontWeight: 400, fontSize: 11, marginLeft: 6 }, children: [
                    items.length,
                    "个题库 · ",
                    totalQ,
                    "题"
                  ] })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", fontSize: 11 }, children: open ? "▲" : "▼" })
              ] }),
              open && items.map((b) => renderBankRow(b))
            ] });
          };
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, fontWeight: 600, marginBottom: 10 }, children: "📚 题库管理" }),
            BANK_TYPES.map((t) => /* @__PURE__ */ jsxRuntimeExports.jsx(BankSection, { sectionKey: t.key, label: t.label, icon: t.icon, typeColor: t.color, items: bankGroups[t.key] || [], defaultOpen: t.key === "emergency" }, t.key)),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 8 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setAddMode((m) => m ? null : "media"), style: { width: "100%", padding: "10px", borderRadius: 8, border: `1px solid ${addMode ? "var(--p-blue-60-a50)" : "var(--border)"}`, background: addMode ? "var(--p-blue-60-a08)" : "var(--input-bg)", color: addMode ? "var(--p-blue-68)" : "var(--muted)", fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }, children: addMode ? "▲ 收起录题" : "＋ 录题" }),
              addMode && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 10, padding: "12px", background: "var(--p-navy-07-a50)", border: "1px solid var(--border)", borderRadius: 8 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginBottom: 12 }, children: [["media", "📸", "AI 解析", "图片或文档"], ["manual", "✏️", "手动录入", "逐题输入"], ["excel", "📊", "Excel", "批量导入"]].map(([m, icon, label, sub]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => setAddMode(m), style: { padding: "10px 4px", borderRadius: 8, border: `2px solid ${addMode === m ? "var(--p-blue-60-a60)" : "var(--border)"}`, background: addMode === m ? "var(--p-blue-60-a12)" : "var(--p-navy-07-a40)", color: "var(--text)", cursor: "pointer", textAlign: "center", fontFamily: "inherit", transition: "border-color .15s" }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 18, marginBottom: 2 }, children: icon }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, fontWeight: 700, color: addMode === m ? "var(--p-blue-78)" : "var(--muted)" }, children: label }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-blue-35)", marginTop: 1 }, children: sub })
                ] }, m)) }),
                addMode === "media" && /* @__PURE__ */ jsxRuntimeExports.jsx(DocParseCard, { pwd, banks, onImported: () => apiJson("/api/banks", { headers: hdrs() }).then(setBanks).catch(() => {
                }) }),
                addMode === "manual" && /* @__PURE__ */ jsxRuntimeExports.jsx(ManualEntryForm, { pwd, banks, hdrs, onDone: () => apiJson("/api/banks", { headers: hdrs() }).then(setBanks).catch(() => {
                }) }),
                addMode === "excel" && /* @__PURE__ */ jsxRuntimeExports.jsx(ExcelImportForm, { pwd, banks, onDone: () => apiJson("/api/banks", { headers: hdrs() }).then(setBanks).catch(() => {
                }) })
              ] })
            ] })
          ] });
        })()
      ] }),
      editQModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: () => setEditQModal(null), style: { position: "fixed", inset: 0, background: "var(--p-black-00-a80)", zIndex: 400, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 400, border: "1px solid var(--p-blue-60-a30)", display: "flex", flexDirection: "column", gap: 12 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, color: "var(--text)", fontSize: 15 }, children: "编辑题目" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "题目" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              value: editQModal.text,
              onChange: (e) => setEditQModal((m) => ({ ...m, text: e.target.value })),
              rows: 3,
              style: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--p-navy-07)", color: "var(--text)", fontSize: 12, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box" }
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "参考答案（各要点用分号分隔）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              value: editQModal.reference,
              onChange: (e) => setEditQModal((m) => ({ ...m, reference: e.target.value })),
              rows: 4,
              style: { width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--p-navy-07)", color: "var(--text)", fontSize: 12, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box" }
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "关键词（逗号分隔，用于关键词评分）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              value: editQModal.keywords,
              onChange: (e) => setEditQModal((m) => ({ ...m, keywords: e.target.value })),
              style: { width: "100%", padding: "7px 10px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--p-navy-07)", color: "var(--text)", fontSize: 12, boxSizing: "border-box" }
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 4 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEditQModal(null), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
            const r = await apiJson(`/api/questions/${editQModal.id}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ text: editQModal.text, reference: editQModal.reference, keywords: editQModal.keywords, category: editQModal.category }) }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              setBankQsCache((prev) => ({ ...prev, [editQModal.bankId]: (prev[editQModal.bankId] || []).map((q) => q.id === editQModal.id ? { ...q, text: editQModal.text, reference: editQModal.reference, keywords: editQModal.keywords } : q) }));
              setEditQModal(null);
            } else {
              alert("保存失败");
            }
          }, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "保存" })
        ] })
      ] }) }),
      tab === "settings" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(ImportPlanCard, { hdrs }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 12, fontWeight: 600 }, children: "题库与答题设置" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)" }, children: "考试模式" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 38, height: 22, borderRadius: 11, background: settings.exam_mode === "1" ? "var(--green)" : "var(--p-navy-17)", position: "relative", cursor: "pointer" }, onClick: () => {
              const nv = settings.exam_mode === "1" ? "0" : "1";
              api("/api/settings", { method: "PUT", headers: hdrs(), body: JSON.stringify({ exam_mode: nv }) }).then(() => setSettings((s) => ({ ...s, exam_mode: nv })));
            }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 18, height: 18, borderRadius: 9, background: "white", position: "absolute", top: 2, transition: "transform .2s", transform: settings.exam_mode === "1" ? "translateX(18px)" : "translateX(2px)" } }) })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", fontSize: 13 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)" }, children: "开新一轮班组" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { style: { background: "none", border: "1px solid var(--border)", color: "var(--blue)", padding: "5px 12px", borderRadius: 7, cursor: "pointer", fontSize: 12 }, onClick: () => {
              const label = prompt("输入本轮班组名称（如：3月第4轮）");
              if (label) api("/api/admin/cycle/new", { method: "POST", headers: hdrs(), body: JSON.stringify({ label }) }).then(() => alert("新周期已开始，排行榜已重置"));
            }, children: "开启新轮次 →" })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 12, fontWeight: 600 }, children: "积分规则说明" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 13, color: "var(--muted)", lineHeight: 2 }, children: [
            "每题均分，满分 ",
            /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--gold)" }, children: "100分" }),
            "（题数不同每题分值自动调整）",
            /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
            "60分及格，按答题得分比例折算",
            /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
            "本月练习过：额外 ",
            /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--green)" }, children: "+1分" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
            "本轮排行榜范围：",
            /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--text)" }, children: "白班→夜班→早班（27人）" })
          ] })
        ] })
      ] }),
      tab === "qr" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card", style: { textAlign: "center" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--muted)", marginBottom: 16 }, children: "班组成员扫码即可进入答题页" }),
        qr ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("img", { src: qr.qr, alt: "QR", style: { width: 240, height: 240, borderRadius: 10, border: "4px solid var(--border)" } }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 12, fontSize: 13, color: "var(--gold)" }, children: qr.url })
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner" })
      ] }),
      tab === "devices" && /* @__PURE__ */ jsxRuntimeExports.jsx(DevicesTab, { devices, setDevices, hdrs }),
      tab === "logs" && /* @__PURE__ */ jsxRuntimeExports.jsx(LogsTab, { logs, setLogs, hdrs })
    ] })
  ] });
}
export {
  AdminScreen as default
};
