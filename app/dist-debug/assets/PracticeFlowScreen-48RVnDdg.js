import { r as reactExports, a as apiJson, b as api, j as jsxRuntimeExports } from "./index-Bk7b390u.js";
const MANUAL_TYPES = /* @__PURE__ */ new Set(["choice_single", "choice_multi", "true_false", "fill_blank"]);
function PracticeFlowScreen({ user, mode, bankId, onBack, onHome }) {
  const [allQuestions, setAllQuestions] = reactExports.useState([]);
  const [questions, setQuestions] = reactExports.useState([]);
  const [skippedCount, setSkippedCount] = reactExports.useState(0);
  const [sessionId, setSessionId] = reactExports.useState(null);
  const [qi, setQi] = reactExports.useState(0);
  const [phase, setPhase] = reactExports.useState("loading");
  const [selected, setSelected] = reactExports.useState([]);
  const [textInput, setTextInput] = reactExports.useState("");
  const [results, setResults] = reactExports.useState([]);
  const [points, setPoints] = reactExports.useState(null);
  const [showBackConfirm, setShowBackConfirm] = reactExports.useState(false);
  reactExports.useEffect(() => {
    const bankParam = bankId ? `&bank_id=${bankId}` : "";
    const qUrl = mode === "practice_random" ? `/api/practice/questions?mode=random&count=3${bankParam}` : mode === "practice_random_all" ? `/api/practice/questions?mode=random_all${bankParam}` : `/api/practice/questions?mode=sequential${bankParam}`;
    Promise.all([
      apiJson(qUrl),
      api("/api/session/start", { method: "POST", body: JSON.stringify({ staffId: user.staffId, staffName: user.name, isPractice: true }) }).then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "启动失败");
        return d;
      })
    ]).then(([qd, sd]) => {
      const all = qd.questions || [];
      const decorated = all.map((q2) => ({ ...q2, type: q2.type || (q2.options ? "choice_single" : "short_answer") }));
      const manual = decorated.filter((q2) => MANUAL_TYPES.has(q2.type));
      const skipped = decorated.length - manual.length;
      setAllQuestions(decorated);
      setQuestions(manual);
      setSkippedCount(skipped);
      if (manual.length === 0) {
        setPhase("empty");
        return;
      }
      setSessionId(sd.sessionId);
      setPhase("answering");
    }).catch(() => setPhase("error"));
  }, []);
  const q = questions[qi];
  const opts = (() => {
    if (!(q == null ? void 0 : q.options)) return {};
    try {
      return typeof q.options === "string" ? JSON.parse(q.options) : q.options;
    } catch {
      return {};
    }
  })();
  const refRaw = String((q == null ? void 0 : q.reference) || "").trim();
  const correctLetters = refRaw.toUpperCase().replace(/[^A-F]/g, "");
  const isMulti = (q == null ? void 0 : q.type) === "choice_multi" || correctLetters.length > 1;
  const isChoiceLike = (q == null ? void 0 : q.type) === "choice_single" || (q == null ? void 0 : q.type) === "choice_multi" || (q == null ? void 0 : q.type) === "true_false";
  const isFillBlank = (q == null ? void 0 : q.type) === "fill_blank";
  const normalizeFill = (s) => String(s || "").trim().toLowerCase().replace(/[，。！？、；：""''（）()【】《》\s]+/g, "");
  const fillCorrectVariants = (() => {
    if (!isFillBlank) return [];
    return refRaw.split(/[;；、|]/).map(normalizeFill).filter(Boolean);
  })();
  const submitAnswer = async (payload) => {
    let userAns, isCorrect;
    if (isChoiceLike) {
      userAns = [...payload].sort().join("");
      isCorrect = userAns === correctLetters;
    } else if (isFillBlank) {
      userAns = String(payload || "").trim();
      const u = normalizeFill(userAns);
      isCorrect = fillCorrectVariants.some((v) => v === u);
    } else {
      userAns = String(payload || "");
      isCorrect = false;
    }
    try {
      await api(`/api/session/${sessionId}/answer`, {
        method: "POST",
        keepalive: true,
        body: JSON.stringify({
          staffId: user.staffId,
          staffName: user.name,
          questionId: q.id,
          questionText: q.text,
          category: q.category,
          answerText: userAns,
          score: isCorrect ? 100 : 0,
          level: isCorrect ? "优秀" : "需加强",
          summary: isCorrect ? "答对" : "答错",
          correctPoints: [isChoiceLike ? correctLetters : refRaw],
          missingPoints: isCorrect ? [] : [isChoiceLike ? correctLetters : refRaw],
          suggestion: "",
          scoreMethod: q.type
        })
      });
    } catch {
    }
    setResults((prev) => [...prev, { id: q.id, text: q.text, options: opts, userAnswer: userAns, correct: isChoiceLike ? correctLetters : refRaw, isCorrect, category: q.category, type: q.type }]);
    setPhase("showing");
  };
  const handleSelect = (letter) => {
    if (phase !== "answering") return;
    if (isMulti) {
      setSelected((prev) => prev.includes(letter) ? prev.filter((l) => l !== letter) : [...prev, letter]);
    } else {
      setSelected([letter]);
      submitAnswer([letter]);
    }
  };
  const handleNext = async () => {
    if (qi < questions.length - 1) {
      setQi(qi + 1);
      setSelected([]);
      setTextInput("");
      setPhase("answering");
    } else {
      const correctCount = results.filter((r) => r.isCorrect).length;
      const totalScore = Math.round(correctCount / results.length * 100);
      const expectedQuestionIds = questions.map((x) => x.id);
      const postItem = async (item) => {
        const payload = {
          staffId: user.staffId,
          staffName: user.name,
          questionId: item.id,
          questionText: item.text,
          category: item.category,
          answerText: item.userAnswer,
          score: item.isCorrect ? 100 : 0,
          level: item.isCorrect ? "优秀" : "需加强",
          summary: item.isCorrect ? "答对" : "答错",
          correctPoints: [],
          missingPoints: [],
          suggestion: "",
          scoreMethod: item.type
        };
        try {
          await api(`/api/session/${sessionId}/answer`, { method: "POST", keepalive: true, body: JSON.stringify(payload) });
        } catch {
        }
      };
      try {
        let d = await (await api(`/api/session/${sessionId}/finish`, { method: "POST", keepalive: true, body: JSON.stringify({ totalScore, tabSwitchCount: 0, expectedQuestionIds }) })).json();
        if ((d == null ? void 0 : d.needsRetry) && Array.isArray(d.missingIds)) {
          for (const qid of d.missingIds) {
            const item = results.find((x) => x.id === qid);
            if (item) await postItem(item);
          }
          d = await (await api(`/api/session/${sessionId}/finish`, { method: "POST", body: JSON.stringify({ totalScore, tabSwitchCount: 0, expectedQuestionIds }) })).json();
        }
        setPoints((d == null ? void 0 : d.points) ?? null);
      } catch {
      }
      setPhase("done");
    }
  };
  if (phase === "loading") {
    return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "screen", style: { padding: 20, display: "flex", alignItems: "center", justifyContent: "center" }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "center", color: "var(--muted)" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner", style: { margin: "0 auto 12px" } }),
      "加载中…"
    ] }) });
  }
  if (phase === "error" || phase === "empty") {
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { padding: 20 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { background: "none", border: "none", color: "var(--blue)", fontSize: 22, cursor: "pointer" }, children: "←" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 16, fontWeight: 700, color: "var(--text)" }, children: "练习" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--red)", marginTop: 40, textAlign: "center", lineHeight: 1.6 }, children: phase === "empty" ? skippedCount > 0 ? `该题库 ${skippedCount} 道题全部是简答题
请回到练习页通过"应急抽问"或语音模式练习` : "该题库暂无可手动答题的题目" : "加载失败，请稍后重试" })
    ] });
  }
  if (phase === "done") {
    const correctCount = results.filter((r) => r.isCorrect).length;
    const score = Math.round(correctCount / results.length * 100);
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { padding: "16px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onHome, style: { background: "none", border: "none", color: "var(--blue)", fontSize: 22, cursor: "pointer" }, children: "←" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 16, fontWeight: 700, color: "var(--text)" }, children: "练习完成" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "center", padding: "28px 16px", background: "linear-gradient(135deg,var(--task-start),var(--task-end))", borderRadius: 14, marginBottom: 16 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)", marginBottom: 6 }, children: "得分" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 48, fontWeight: 900, color: score >= 80 ? "var(--green)" : score >= 60 ? "var(--amber)" : "var(--red)", lineHeight: 1 }, children: score }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 13, color: "var(--muted)", marginTop: 10 }, children: [
          "共 ",
          results.length,
          " 题 · 答对 ",
          correctCount,
          " 题 · 答错 ",
          results.length - correctCount,
          " 题"
        ] }),
        skippedCount > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-amber-50-a80)", marginTop: 6 }, children: [
          "另有 ",
          skippedCount,
          " 道简答题已跳过（需语音模式）"
        ] }),
        (points == null ? void 0 : points.practiceBonus) > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--amber)", marginTop: 8 }, children: [
          "本次练习 +",
          points.practiceBonus,
          " 分（本月 ",
          points.practiceUsed,
          "/",
          points.practiceMax,
          "）"
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, marginBottom: 8, fontWeight: 600 }, children: "错题回顾" }),
      results.filter((r) => !r.isCorrect).length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--green)", padding: 20 }, children: "🎉 全部答对！" }),
      results.filter((r) => !r.isCorrect).map((r, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-red-60-a06)", border: "1px solid var(--p-red-60-a20)", borderRadius: 10, padding: "12px 14px", marginBottom: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--text)", marginBottom: 8, lineHeight: 1.5 }, children: r.text }),
        r.type === "fill_blank" ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--muted)", lineHeight: 1.7 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            "你的答案：",
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--red)" }, children: r.userAnswer || "(未填)" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            "正确答案：",
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--green)" }, children: r.correct })
          ] })
        ] }) : ["A", "B", "C", "D", "E", "F"].filter((l) => r.options[l]).map((l) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: r.correct.includes(l) ? "var(--green)" : r.userAnswer.includes(l) ? "var(--red)" : "var(--muted)", padding: "3px 0" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontWeight: 700, marginRight: 6 }, children: [
            l,
            "."
          ] }),
          r.options[l],
          r.correct.includes(l) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 6, fontSize: 11 }, children: "✓ 正确" }),
          r.userAnswer.includes(l) && !r.correct.includes(l) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 6, fontSize: 11 }, children: "✗ 你的选择" })
        ] }, l))
      ] }, i)),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { width: "100%", padding: "12px", marginTop: 16, borderRadius: 10, border: "1px solid var(--p-blue-60-a40)", background: "var(--p-blue-60-a10)", color: "var(--p-blue-68)", fontSize: 14, fontWeight: 700, cursor: "pointer" }, children: "再练一次" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onHome, style: { width: "100%", padding: "12px", marginTop: 8, borderRadius: 10, border: "none", background: "linear-gradient(135deg,var(--blue),var(--p-blue-40))", color: "var(--text)", fontSize: 14, fontWeight: 700, cursor: "pointer" }, children: "返回首页" })
    ] });
  }
  const last = results[results.length - 1];
  const TYPE_BADGE = { choice_single: { label: "单选", color: "var(--p-blue-68)" }, choice_multi: { label: "多选", color: "var(--amber)" }, true_false: { label: "判断", color: "var(--p-indigo-76)" }, fill_blank: { label: "填空", color: "var(--green)" } };
  const badge = TYPE_BADGE[q == null ? void 0 : q.type];
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { padding: "16px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowBackConfirm(true), style: { background: "none", border: "none", color: "var(--blue)", fontSize: 22, cursor: "pointer" }, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 16, fontWeight: 700, color: "var(--text)" }, children: "练习" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 13, color: "var(--muted)" }, children: [
        "第 ",
        qi + 1,
        " / ",
        questions.length,
        " 题",
        badge && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 8, color: badge.color, fontSize: 11, background: badge.color + "22", border: `1px solid ${badge.color}55`, borderRadius: 4, padding: "1px 6px" }, children: badge.label })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: q.category || "" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: 4, background: "var(--card-deep)", borderRadius: 2, marginBottom: 18, overflow: "hidden" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: "100%", width: `${(qi + (phase === "showing" ? 1 : 0)) / questions.length * 100}%`, background: "linear-gradient(90deg,var(--blue),var(--green))", transition: "width .3s" } }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 15, color: "var(--text)", lineHeight: 1.6, marginBottom: 18, padding: "14px 16px", background: "var(--card-deep)", border: "1px solid var(--border)", borderRadius: 12 }, children: q.text }),
    isChoiceLike && ["A", "B", "C", "D", "E", "F"].filter((l) => opts[l]).map((letter) => {
      const isSel = selected.includes(letter);
      const isCorrectOpt = correctLetters.includes(letter);
      const showFeedback = phase === "showing";
      let bg = "var(--card-deep)", border = "var(--border)", letterColor = "var(--muted)";
      if (showFeedback && isCorrectOpt) {
        bg = "var(--p-green-45-a12)";
        border = "var(--green)";
        letterColor = "var(--green)";
      } else if (showFeedback && isSel && !isCorrectOpt) {
        bg = "var(--p-red-60-a12)";
        border = "var(--red)";
        letterColor = "var(--red)";
      } else if (isSel) {
        bg = "var(--p-blue-60-a12)";
        border = "var(--blue)";
        letterColor = "var(--p-blue-68)";
      }
      return /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          onClick: () => handleSelect(letter),
          style: {
            padding: "12px 14px",
            background: bg,
            border: `1px solid ${border}`,
            borderRadius: 10,
            marginBottom: 8,
            cursor: phase === "answering" ? "pointer" : "default",
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            transition: "all .15s"
          },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 700, color: letterColor, minWidth: 20, fontSize: 15 }, children: letter }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1, fontSize: 14, color: "var(--text)", lineHeight: 1.5 }, children: opts[letter] }),
            showFeedback && isCorrectOpt && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--green)", fontSize: 16, fontWeight: 700 }, children: "✓" }),
            showFeedback && isSel && !isCorrectOpt && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--red)", fontSize: 16, fontWeight: 700 }, children: "✗" })
          ]
        },
        letter
      );
    }),
    phase === "answering" && isChoiceLike && isMulti && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: () => submitAnswer(selected),
        disabled: selected.length === 0,
        style: {
          width: "100%",
          padding: "12px",
          marginTop: 8,
          borderRadius: 10,
          border: "none",
          background: selected.length > 0 ? "linear-gradient(135deg,var(--blue),var(--p-blue-40))" : "var(--p-blue-60-a15)",
          color: selected.length > 0 ? "white" : "var(--muted)",
          fontSize: 14,
          fontWeight: 700,
          cursor: selected.length > 0 ? "pointer" : "not-allowed"
        },
        children: "提交"
      }
    ),
    isFillBlank && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "text",
          value: textInput,
          onChange: (e) => setTextInput(e.target.value),
          disabled: phase !== "answering",
          onKeyDown: (e) => {
            if (e.key === "Enter" && phase === "answering" && textInput.trim()) submitAnswer(textInput);
          },
          placeholder: "请输入答案，按 Enter 或点击提交",
          style: {
            width: "100%",
            padding: "14px 16px",
            borderRadius: 10,
            border: `1px solid ${phase === "showing" ? (last == null ? void 0 : last.isCorrect) ? "var(--green)" : "var(--red)" : "var(--p-green-45-a40)"}`,
            background: "var(--p-black-00-a25)",
            color: "var(--text)",
            fontSize: 15,
            marginBottom: 10,
            outline: "none"
          }
        }
      ),
      phase === "answering" && /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => submitAnswer(textInput),
          disabled: !textInput.trim(),
          style: {
            width: "100%",
            padding: "12px",
            borderRadius: 10,
            border: "none",
            background: textInput.trim() ? "linear-gradient(135deg,var(--green),var(--p-green-36))" : "var(--p-green-45-a15)",
            color: textInput.trim() ? "white" : "var(--muted)",
            fontSize: 14,
            fontWeight: 700,
            cursor: textInput.trim() ? "pointer" : "not-allowed"
          },
          children: "提交"
        }
      )
    ] }),
    phase === "showing" && last && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px 14px", background: last.isCorrect ? "var(--p-green-45-a10)" : "var(--p-red-60-a10)", border: `1px solid ${last.isCorrect ? "var(--p-green-45-a30)" : "var(--p-red-60-a30)"}`, borderRadius: 10, marginTop: 12, marginBottom: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14, fontWeight: 700, color: last.isCorrect ? "var(--green)" : "var(--red)", marginBottom: last.isCorrect ? 0 : 4 }, children: last.isCorrect ? "✓ 答对了" : "✗ 答错了" }),
        !last.isCorrect && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)" }, children: last.type === "fill_blank" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          "正确答案：",
          last.correct,
          " · 你的答案：",
          last.userAnswer || "(未填)"
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          "正确答案：",
          last.correct,
          " · 你的答案：",
          last.userAnswer || "(未选)"
        ] }) })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: handleNext,
          style: {
            width: "100%",
            padding: "12px",
            borderRadius: 10,
            border: "none",
            background: "linear-gradient(135deg,var(--blue),var(--p-blue-40))",
            color: "var(--text)",
            fontSize: 14,
            fontWeight: 700,
            cursor: "pointer"
          },
          children: qi < questions.length - 1 ? "下一题 →" : "完成练习"
        }
      )
    ] }),
    showBackConfirm && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: () => setShowBackConfirm(false), style: { position: "fixed", inset: 0, background: "var(--p-black-00-a70)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 14, padding: 20, maxWidth: 340, width: "100%" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)", marginBottom: 8 }, children: "退出练习？" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, color: "var(--muted)", marginBottom: 16 }, children: "本次进度将不保存" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowBackConfirm(false), style: { flex: 1, padding: "10px", borderRadius: 8, border: "1px solid var(--border)", background: "none", color: "var(--muted)", fontSize: 13, cursor: "pointer" }, children: "继续答题" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { flex: 1, padding: "10px", borderRadius: 8, border: "none", background: "var(--red)", color: "var(--text)", fontSize: 13, fontWeight: 700, cursor: "pointer" }, children: "确认退出" })
      ] })
    ] }) })
  ] });
}
export {
  PracticeFlowScreen as default
};
