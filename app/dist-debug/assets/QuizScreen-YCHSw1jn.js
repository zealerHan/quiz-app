import { j as jsxRuntimeExports, B as Badge, r as reactExports, a as apiJson, b as api, g as getDeviceId, A as AppModal } from "./index-Bk7b390u.js";
const CIRCLE_NUMS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];
function splitToItems(text) {
  if (!(text == null ? void 0 : text.trim())) return [];
  if (/[；;]/.test(text)) {
    const segs = text.split(/[；;]/).map((s) => s.replace(/^\d{1,2}[.、。]\s*/, "").trim()).filter(Boolean);
    if (segs.length > 1) return segs.slice(0, 10);
  }
  const numParts = text.split(/(?=\d{1,2}[.、]|[①②③④⑤⑥⑦⑧⑨⑩])/u).map((s) => s.replace(/^\d{1,2}[.、]|^[①②③④⑤⑥⑦⑧⑨⑩]/, "").trim()).filter(Boolean);
  if (numParts.length > 1) return numParts.slice(0, 10);
  const sentenceParts = text.split(/[。！？\n]+/).map((s) => s.trim()).filter(Boolean);
  const result = [];
  for (const part of sentenceParts) {
    if (part.length <= 50) {
      result.push(part);
      continue;
    }
    const subs = part.split(/[，,]+/).map((s) => s.trim()).filter(Boolean);
    let buf = "";
    for (const sub of subs) {
      if (!buf) {
        buf = sub;
      } else if (buf.length + sub.length + 1 <= 50) {
        buf += "，" + sub;
      } else {
        result.push(buf);
        buf = sub;
      }
    }
    if (buf) result.push(buf);
  }
  return result.filter((s) => s.length > 0);
}
function hasOverlap(item, points) {
  if (!(points == null ? void 0 : points.length) || !item) return false;
  return points.some((p) => {
    const key = p.replace(/[，。！？、\s]/g, "").slice(0, 4);
    return key.length >= 2 && item.includes(key);
  });
}
function QuizFeedback({ aiRes, q, transcript, onNext, isLast }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "12px 20px 20px", animation: "slideUp 0.3s ease" }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-04-a90)", backdropFilter: "blur(16px)", border: "1px solid var(--p-white-100-a10)", borderRadius: 12, padding: "16px" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 36, fontWeight: 900, color: "var(--text-on-media)" }, children: [
        aiRes.score,
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: "var(--p-white-100-a40)", fontWeight: 400 }, children: " 分" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(Badge, { label: aiRes.level, color: aiRes.level === "优秀" ? "var(--green)" : aiRes.level === "合格" ? "var(--amber)" : "var(--red)" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { style: { fontSize: 13, color: "var(--p-white-100-a75)", marginBottom: 10, lineHeight: 1.7 }, children: aiRes.summary }),
    (() => {
      const refItems = splitToItems(q.reference || "");
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 10, padding: "10px 12px", background: "var(--p-green-45-a08)", border: "1px solid var(--p-green-45-a25)", borderRadius: 6 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--green)", letterSpacing: 1, marginBottom: 7, fontWeight: 600 }, children: "📋 标准答案" }),
        refItems.length > 0 ? refItems.map((item, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 8, padding: "4px 0", borderBottom: i < refItems.length - 1 ? "1px solid var(--p-green-45-a10)" : "none" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 14, fontWeight: 700, color: "var(--green)", flexShrink: 0, minWidth: 22, lineHeight: 1.6 }, children: [
            i + 1,
            "."
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 14, color: "var(--p-white-100-a88)", lineHeight: 1.6 }, children: item })
        ] }, i)) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14, color: "var(--p-white-100-a70)" }, children: q.reference })
      ] });
    })(),
    (() => {
      const uItems = splitToItems(aiRes.transcript || transcript || "");
      const cp = aiRes.correct_points || [], op = aiRes.order_errors || [], mp = aiRes.missing_points || [];
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 10, padding: "10px 12px", background: "var(--p-blue-60-a08)", border: "1px solid var(--p-blue-60-a25)", borderRadius: 6 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--blue)", letterSpacing: 1, marginBottom: 7, fontWeight: 600 }, children: "🎙 您的作答" }),
        uItems.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14, color: "var(--p-white-100-a35)" }, children: "（未识别到内容）" }),
        uItems.map((item, i) => {
          const isCorrect = hasOverlap(item, cp);
          const isOrder = !isCorrect && hasOverlap(item, op);
          const clr = isCorrect ? "var(--green)" : isOrder ? "var(--amber)" : "var(--p-white-100-a78)";
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 8, padding: "4px 0", borderBottom: i < uItems.length - 1 ? "1px solid var(--p-blue-60-a10)" : "none" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 14, fontWeight: 700, color: clr, flexShrink: 0, minWidth: 22, lineHeight: 1.6 }, children: CIRCLE_NUMS[i] || `${i + 1}.` }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { flex: 1, fontSize: 14, color: clr, lineHeight: 1.6 }, children: [
              item,
              isOrder && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--amber)", marginLeft: 6, opacity: 0.85 }, children: "→ 顺序有误" })
            ] })
          ] }, i);
        }),
        mp.map((p, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 8, padding: "5px 4px", marginTop: 3, background: "var(--p-red-60-a08)", borderRadius: 4 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 14, color: "var(--red)", flexShrink: 0, lineHeight: 1.6 }, children: "✗" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 14, color: "var(--p-red-60-a85)", lineHeight: 1.6 }, children: [
            "未提及：",
            p
          ] })
        ] }, `m${i}`))
      ] });
    })(),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--p-white-100-a50)", lineHeight: 1.6, marginBottom: 6 }, children: aiRes.suggestion }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--p-amber-69)", fontStyle: "italic", marginBottom: 14 }, children: [
      "「",
      aiRes.encouragement,
      "」"
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: 16 } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onNext, style: { width: "100%", padding: "15px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,var(--p-red-50),var(--p-red-39))", color: "white", fontFamily: "inherit", fontSize: 14, fontWeight: 700, letterSpacing: 2, cursor: "pointer", boxShadow: "0 4px 16px var(--p-red-50-a35)", marginBottom: 24 }, children: isLast ? "查看总结 →" : "下一题 →" })
  ] }) });
}
function parseSegments(text) {
  if (!text || !String(text).includes("完整情况") || !String(text).includes("包括：")) return null;
  const m = String(text).match(/包括：(.+?)。?\s*$/);
  if (!m) return null;
  const asks = m[1].split(/[；;]/).map((s) => s.replace(/^[\s①②③④⑤⑥]*/, "").trim()).filter(Boolean);
  return asks.length >= 2 ? asks : null;
}
function segmentStem(text) {
  const i = String(text || "").indexOf("，包括：");
  return i > 0 ? String(text).slice(0, i) + "。" : text || "";
}
function QuizScreen({ user, onDone, onBack, mode = "normal", practiceBankId = null }) {
  var _a;
  const [questions, setQuestions] = reactExports.useState([]);
  const [sessionId, setSessionId] = reactExports.useState(null);
  const [qi, setQi] = reactExports.useState(0);
  const [phase, setPhase] = reactExports.useState("loading");
  const [interruptMsg, setInterruptMsg] = reactExports.useState("答题已中断，请联系管理员重置后再作答");
  const [editMode, setEditMode] = reactExports.useState(false);
  const [transcript, setTranscript] = reactExports.useState("");
  const [transcriptItems, setTranscriptItems] = reactExports.useState([]);
  const [editingIdx, setEditingIdx] = reactExports.useState(-1);
  const [isRec, setIsRec] = reactExports.useState(false);
  const [aiRes, setAiRes] = reactExports.useState(null);
  const [isRecognizing, setIsRecognizing] = reactExports.useState(false);
  const [recogError, setRecogError] = reactExports.useState(null);
  const questionStartRef = reactExports.useRef(null);
  const [results, setResults] = reactExports.useState([]);
  const [displayText, setDisplayText] = reactExports.useState("");
  const [isSpeaking, setIsSpeaking] = reactExports.useState(false);
  const [muted, setMuted] = reactExports.useState(true);
  const [showSubmitConfirm, setShowSubmitConfirm] = reactExports.useState(false);
  const [showBackConfirm, setShowBackConfirm] = reactExports.useState(false);
  const [tabSwitchCount, setTabSwitchCount] = reactExports.useState(0);
  const [showTabWarn, setShowTabWarn] = reactExports.useState(false);
  const tabSwitchRef = reactExports.useRef(0);
  const isRecRef = reactExports.useRef(false);
  const hiddenWhileRecRef = reactExports.useRef(false);
  const noSleepAudioRef = reactExports.useRef(null);
  const wakeLockRef = reactExports.useRef(null);
  const recRef = reactExports.useRef(), typeRef = reactExports.useRef(), pendingSubmitRef = reactExports.useRef(false), submitRef = reactExports.useRef(null), scoreCacheRef = reactExports.useRef(null), audioStreamRef = reactExports.useRef(null), recognizeTimeoutRef = reactExports.useRef(null);
  const segAsksRef = reactExports.useRef(null), segIdxRef = reactExports.useRef(0);
  const pcmChunksRef = reactExports.useRef([]);
  const finishPromiseRef = reactExports.useRef(null), finishResultRef = reactExports.useRef(null);
  const answerStoreRef = reactExports.useRef({});
  const [finishWarn, setFinishWarn] = reactExports.useState(null);
  const [segIdx, setSegIdx] = reactExports.useState(0);
  const [segTexts, setSegTexts] = reactExports.useState([]);
  const postAnswer = async (payload, tries = 2) => {
    for (let i = 0; i < tries; i++) {
      try {
        const r = await api(`/api/session/${sessionId}/answer`, { method: "POST", keepalive: true, body: JSON.stringify(payload) });
        if (r == null ? void 0 : r.ok) return true;
      } catch {
      }
      if (i < tries - 1) await new Promise((s) => setTimeout(s, 500));
    }
    return false;
  };
  const doFinish = async (avg) => {
    const expectedQuestionIds = questions.map((x) => x.id);
    const body = { totalScore: avg, tabSwitchCount: tabSwitchRef.current, expectedQuestionIds };
    let d = null;
    try {
      d = await apiJson(`/api/session/${sessionId}/finish`, { method: "POST", keepalive: true, body: JSON.stringify(body) });
    } catch {
    }
    if ((d == null ? void 0 : d.needsRetry) && Array.isArray(d.missingIds) && d.missingIds.length) {
      for (const qid of d.missingIds) {
        const p = answerStoreRef.current[qid];
        if (p) await postAnswer(p, 3);
      }
      try {
        d = await apiJson(`/api/session/${sessionId}/finish`, { method: "POST", body: JSON.stringify(body) });
      } catch {
      }
    }
    return d;
  };
  const isPractice = mode !== "normal";
  reactExports.useEffect(() => {
    var _a2;
    const bankParam = practiceBankId ? `&bank_id=${practiceBankId}` : "";
    const qUrl = mode === "practice_random" ? `/api/practice/questions?mode=random&count=3${bankParam}` : mode === "practice_random_all" ? `/api/practice/questions?mode=random_all${bankParam}` : mode === "practice_sequential" ? `/api/practice/questions?mode=sequential${bankParam}` : "/api/questions";
    Promise.all([
      apiJson(qUrl),
      api("/api/session/start", { method: "POST", body: JSON.stringify({ staffId: user.staffId, staffName: user.name, isPractice, deviceId: getDeviceId() }) }).then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          const err = new Error(d.error || "启动失败");
          err.alreadyDone = d.alreadyDone;
          err.shiftDeadline = d.shiftDeadline;
          err.isInterrupted = d.isInterrupted;
          throw err;
        }
        return d;
      })
    ]).then(([qData, sData]) => {
      setQuestions(qData.questions || []);
      setSessionId(sData.sessionId);
      setPhase("intro");
      if (mode === "normal") {
        const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
        localStorage.setItem("quiz_inprogress", JSON.stringify({ staffId: user.staffId, date: today, answered: 0, total: (qData.questions || []).length }));
      }
    }).catch((err) => {
      if (err.alreadyDone) {
        localStorage.removeItem("quiz_inprogress");
        setPhase("already_done");
      } else if (err.shiftDeadline) {
        localStorage.removeItem("quiz_inprogress");
        setPhase("shift_deadline");
      } else if (err.isInterrupted) {
        localStorage.removeItem("quiz_inprogress");
        setInterruptMsg(err.message || "答题已中断，请联系管理员重置后再作答");
        setPhase("interrupted");
      } else setPhase("error");
    });
    (_a2 = navigator.mediaDevices) == null ? void 0 : _a2.getUserMedia({ audio: { sampleRate: 16e3, channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then((s) => {
      audioStreamRef.current = s;
    }).catch(() => {
    });
    return () => {
      var _a3;
      (_a3 = audioStreamRef.current) == null ? void 0 : _a3.getTracks().forEach((t) => t.stop());
    };
  }, []);
  reactExports.useEffect(() => {
    const handler = () => {
      var _a2, _b;
      if (document.hidden) {
        if (isRecRef.current) {
          hiddenWhileRecRef.current = true;
        } else {
          tabSwitchRef.current += 1;
          setTabSwitchCount(tabSwitchRef.current);
        }
      } else {
        if (hiddenWhileRecRef.current) {
          hiddenWhileRecRef.current = false;
          if (isRecRef.current) {
            try {
              (_b = (_a2 = recRef.current) == null ? void 0 : _a2.stop) == null ? void 0 : _b.call(_a2);
            } catch (_) {
            }
            setIsRec(false);
            setIsRecognizing(false);
            setRecogError("屏幕息屏导致录音中断。已识别到的内容保留在文本框里，可手动补充后提交；也可以重新录音。（已开启屏幕常亮，若仍息屏，请调高屏幕亮度或关闭省电模式）");
          }
        } else if (tabSwitchRef.current > 0) {
          setShowTabWarn(true);
        }
      }
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, []);
  reactExports.useEffect(() => {
    let wakeLock = null;
    let released = false;
    const request = async () => {
      if (!("wakeLock" in navigator)) return;
      try {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => {
          wakeLock = null;
        });
      } catch (_) {
      }
    };
    const onVisible = () => {
      if (!document.hidden && !released) request();
    };
    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      var _a2;
      released = true;
      document.removeEventListener("visibilitychange", onVisible);
      (_a2 = wakeLock == null ? void 0 : wakeLock.release) == null ? void 0 : _a2.call(wakeLock).catch(() => {
      });
    };
  }, []);
  const typeText = reactExports.useCallback((text, onDone2) => {
    clearInterval(typeRef.current);
    setDisplayText("");
    setIsSpeaking(true);
    let i = 0;
    typeRef.current = setInterval(() => {
      if (i < text.length) {
        setDisplayText(text.slice(0, i + 1));
        i++;
      } else {
        clearInterval(typeRef.current);
        setIsSpeaking(false);
        onDone2 == null ? void 0 : onDone2();
      }
    }, 40);
  }, []);
  const speak = reactExports.useCallback((text, onEnd) => {
    if (!text) {
      onEnd == null ? void 0 : onEnd();
      return;
    }
    if (muted) {
      onEnd == null ? void 0 : onEnd();
      return;
    }
    fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).then((r) => r.blob()).then((blob) => {
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => {
        URL.revokeObjectURL(url);
        onEnd == null ? void 0 : onEnd();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        onEnd == null ? void 0 : onEnd();
      };
      audio.play().catch(() => onEnd == null ? void 0 : onEnd());
    }).catch(() => onEnd == null ? void 0 : onEnd());
  }, [muted]);
  const q = questions[qi];
  const segAsks = parseSegments(q == null ? void 0 : q.text);
  segAsksRef.current = segAsks;
  const submitReady = !isRec && !isRecognizing && phase !== "processing" && phase !== "intro" && (segAsks ? true : transcriptItems.length > 0);
  segIdxRef.current = segIdx;
  reactExports.useEffect(() => {
    setSegIdx(0);
    setSegTexts([]);
    segIdxRef.current = 0;
  }, [qi]);
  reactExports.useEffect(() => {
    if (phase !== "intro" || !q) return;
    const segs0 = parseSegments(q.text);
    const spoken = segs0 ? `请依次回答 ${segs0.length} 个问题：${segs0.map((s, i) => `第${i + 1}问，${s}`).join("；")}` : q.text;
    const introText = `${user.name}，第${qi + 1}题，共${questions.length}题。${spoken}`;
    setTimeout(() => {
      typeText(segs0 ? segmentStem(q.text) : q.text, () => {
        setPhase("ready");
        questionStartRef.current = Date.now();
      });
      speak(introText, () => {
      });
    }, 400);
  }, [phase, qi, q]);
  const retryWithLocalAudio = async () => {
    const chunks = pcmChunksRef.current;
    if (!chunks || chunks.length < 3) return null;
    try {
      setRecogError("语音识别中断，正在用本地录音重新识别，请稍候…");
      const blob = new Blob(chunks, { type: "application/octet-stream" });
      const r = await fetch("/api/asr/replay", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: blob });
      const d = await r.json().catch(() => null);
      const text = String((d == null ? void 0 : d.text) || "").trim();
      if (text) {
        setTranscript(text);
        setTranscriptItems(splitToItems(text));
        window._streamingTranscript = text;
        setRecogError(null);
        return text;
      }
      setRecogError("二次识别也没能听清。请重新录音，或在下方文本框直接输入答案。");
      return null;
    } catch (e) {
      setRecogError("二次识别失败（网络异常）。请重新录音，或在下方文本框直接输入答案。");
      return null;
    }
  };
  const startRec = async () => {
    var _a2, _b, _c, _d, _e;
    (_a2 = navigator.vibrate) == null ? void 0 : _a2.call(navigator, 50);
    setRecogError(null);
    try {
      const stream = ((_b = audioStreamRef.current) == null ? void 0 : _b.active) ? audioStreamRef.current : await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16e3, channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (recRef.current === "aborted") {
        recRef.current = null;
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      setIsRec(true);
      isRecRef.current = true;
      pcmChunksRef.current = [];
      try {
        if (((_c = navigator.wakeLock) == null ? void 0 : _c.request) && !wakeLockRef.current) {
          wakeLockRef.current = await navigator.wakeLock.request("screen");
          (_e = (_d = wakeLockRef.current) == null ? void 0 : _d.addEventListener) == null ? void 0 : _e.call(_d, "release", () => {
            wakeLockRef.current = null;
          });
        }
      } catch (_) {
      }
      try {
        if (!noSleepAudioRef.current) {
          const au = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=");
          au.loop = true;
          au.volume = 1e-3;
          noSleepAudioRef.current = au;
        }
        noSleepAudioRef.current.play().catch(() => {
        });
      } catch (_) {
      }
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const wsUrl = `${proto}://${location.host}/ws/ali-asr`;
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16e3 });
      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      ws.onopen = () => {
        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const f32 = e.inputBuffer.getChannelData(0);
          const i16 = new Int16Array(f32.length);
          for (let i = 0; i < f32.length; i++) i16[i] = Math.max(-32768, Math.min(32767, Math.round(f32[i] * 32767)));
          try {
            if (pcmChunksRef.current.length < 2e3) pcmChunksRef.current.push(i16.buffer.slice(0));
          } catch (_) {
          }
          ws.send(i16.buffer);
        };
        source.connect(processor);
        processor.connect(audioCtx.destination);
      };
      const clearRecognizeTimeout = () => {
        if (recognizeTimeoutRef.current) {
          clearTimeout(recognizeTimeoutRef.current);
          recognizeTimeoutRef.current = null;
        }
      };
      ws.onmessage = (e) => {
        var _a3, _b2;
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "partial") {
            setTranscript(msg.text);
            window._streamingTranscript = msg.text;
          } else if (msg.type === "final") {
            clearRecognizeTimeout();
            setTranscript(msg.text);
            setTranscriptItems(splitToItems(msg.text));
            window._streamingTranscript = msg.text;
            setIsRecognizing(false);
            if (msg.text && ((_a3 = segAsksRef.current) == null ? void 0 : _a3.length) >= 2) {
              const cur = segIdxRef.current, total = segAsksRef.current.length;
              setSegTexts((prev) => {
                const a = [...prev];
                a[cur] = msg.text;
                return a;
              });
              if (cur < total - 1) {
                pendingSubmitRef.current = false;
                setTimeout(() => {
                  setSegIdx(cur + 1);
                  setTranscript("");
                  setTranscriptItems([]);
                  window._streamingTranscript = null;
                }, 250);
                return;
              }
            }
            const preText = msg.text;
            const preQid = (_b2 = questions[qi]) == null ? void 0 : _b2.id;
            if (preText && preQid) {
              const promise = apiJson("/api/score", { method: "POST", body: JSON.stringify({ questionId: preQid, answer: preText }) }).catch(() => null);
              scoreCacheRef.current = { promise, transcript: preText, result: null };
              promise.then((r) => {
                var _a4;
                if (((_a4 = scoreCacheRef.current) == null ? void 0 : _a4.transcript) === preText) scoreCacheRef.current.result = r;
              });
            }
            if (pendingSubmitRef.current) {
              pendingSubmitRef.current = false;
              setTimeout(() => {
                var _a4;
                return (_a4 = submitRef.current) == null ? void 0 : _a4.call(submitRef);
              }, 50);
            }
          } else if (msg.type === "error") {
            clearRecognizeTimeout();
            setIsRecognizing(false);
            pendingSubmitRef.current = false;
            retryWithLocalAudio();
          }
        } catch (err) {
        }
      };
      ws.onerror = () => {
        var _a3;
        clearRecognizeTimeout();
        setIsRec(false);
        isRecRef.current = false;
        try {
          (_a3 = noSleepAudioRef.current) == null ? void 0 : _a3.pause();
        } catch (_) {
        }
        setIsRecognizing(false);
        retryWithLocalAudio();
      };
      ws.onclose = () => {
        clearRecognizeTimeout();
        setIsRecognizing(false);
      };
      recRef.current = {
        stop: () => {
          var _a3;
          processor.disconnect();
          source.disconnect();
          if (stream !== audioStreamRef.current) stream.getTracks().forEach((t) => t.stop());
          audioCtx.close();
          setIsRec(false);
          isRecRef.current = false;
          try {
            (_a3 = noSleepAudioRef.current) == null ? void 0 : _a3.pause();
          } catch (_) {
          }
          setIsRecognizing(true);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "stop" }));
          }
          recognizeTimeoutRef.current = setTimeout(() => {
            recognizeTimeoutRef.current = null;
            setIsRecognizing(false);
            pendingSubmitRef.current = false;
            try {
              ws.close();
            } catch {
            }
            retryWithLocalAudio();
          }, 8e3);
        },
        ws
      };
    } catch (err) {
      recRef.current = null;
      setIsRec(false);
      setIsRecognizing(false);
      if (err.name !== "NotAllowedError") alert("无法访问麦克风: " + err.message);
    }
  };
  reactExports.useEffect(() => {
    var _a2, _b;
    if (!isRec && wakeLockRef.current) {
      try {
        (_b = (_a2 = wakeLockRef.current).release) == null ? void 0 : _b.call(_a2);
      } catch (_) {
      }
      wakeLockRef.current = null;
    }
  }, [isRec]);
  const stopRec = () => {
    var _a2;
    (_a2 = navigator.vibrate) == null ? void 0 : _a2.call(navigator, [30, 50, 30]);
    if (recRef.current && recRef.current !== "aborted") {
      recRef.current.stop();
      recRef.current = null;
    } else {
      recRef.current = "aborted";
    }
  };
  const submitWithConfirm = () => {
    setShowSubmitConfirm(true);
  };
  const submit = async () => {
    var _a2;
    if (isRecognizing) {
      pendingSubmitRef.current = true;
      setShowSubmitConfirm(false);
      return;
    }
    let finalTranscript;
    if (((_a2 = segAsksRef.current) == null ? void 0 : _a2.length) >= 2) {
      const asks = segAsksRef.current;
      const parts = [...segTexts || []];
      const curText = transcript || window._streamingTranscript || "";
      window._streamingTranscript = null;
      if (curText.trim()) parts[segIdxRef.current] = curText;
      const missing = asks.findIndex((_, i) => !parts[i] || !String(parts[i]).trim());
      if (missing >= 0) {
        setRecogError(`第 ${missing + 1} 问「${asks[missing]}」还没有作答内容，请先说完这一问。`);
        setSegIdx(missing);
        segIdxRef.current = missing;
        setShowSubmitConfirm(false);
        return;
      }
      finalTranscript = asks.map((_, i) => `${"①②③④⑤⑥"[i] || "(" + (i + 1) + ")"} ${String(parts[i]).trim()}`).join("\n");
    } else {
      finalTranscript = transcript || window._streamingTranscript;
      window._streamingTranscript = null;
      if (!finalTranscript.trim() || finalTranscript.includes("录音完成")) {
        setRecogError("没有识别到语音内容：请确认弹窗里已允许使用麦克风，环境别太吵，再重新录音；也可以在下方文本框直接输入答案。");
        return;
      }
    }
    setRecogError(null);
    const durationSeconds = questionStartRef.current ? Math.round((Date.now() - questionStartRef.current) / 1e3) : null;
    setPhase("processing");
    let result;
    const cache = scoreCacheRef.current;
    scoreCacheRef.current = null;
    if (cache && cache.transcript === finalTranscript) {
      try {
        result = cache.result ?? await cache.promise;
      } catch {
      }
    }
    if (!result) {
      try {
        result = await apiJson("/api/score", { method: "POST", body: JSON.stringify({ questionId: q.id, answer: finalTranscript }) });
      } catch {
      }
    }
    if (!result) result = { score: 0, level: "需加强", summary: "评分服务异常", correct_points: [], missing_points: [], suggestion: "请重试", encouragement: "继续加油！", score_method: "error" };
    result.transcript = finalTranscript || result.transcript || transcript;
    setAiRes(result);
    const answerPayload = { staffId: user.staffId, staffName: user.name, questionId: q.id, questionText: q.text, category: q.category, answerText: finalTranscript || transcript, score: result.score, level: result.level, summary: result.summary, correctPoints: result.correct_points, missingPoints: result.missing_points, suggestion: result.suggestion, scoreMethod: result.score_method, durationSeconds };
    answerStoreRef.current[q.id] = answerPayload;
    await postAnswer(answerPayload, 3);
    const nr = [...results, { ...result, questionText: q.text, category: q.category, qNum: qi + 1 }];
    setResults(nr);
    if (qi + 1 >= questions.length && sessionId) {
      localStorage.removeItem("quiz_inprogress");
      const avg = Math.round(nr.reduce((s, r) => s + r.score, 0) / nr.length);
      finishPromiseRef.current = doFinish(avg).then((d) => {
        finishResultRef.current = (d == null ? void 0 : d.points) ?? null;
        return d;
      }).catch(() => {
        finishResultRef.current = null;
        return null;
      });
    }
    speak(`${result.summary}本题${result.score}分。${result.encouragement}`, () => {
    });
    setPhase("feedback");
  };
  submitRef.current = submit;
  const finishAndGo = async () => {
    var _a2;
    let pts = finishResultRef.current;
    if (pts == null && finishPromiseRef.current) {
      try {
        const r = await finishPromiseRef.current;
        pts = (r == null ? void 0 : r.points) ?? null;
      } catch {
      }
    }
    if (pts == null) {
      const avg = Math.round(results.reduce((s, r) => s + r.score, 0) / (results.length || 1));
      const d = await doFinish(avg);
      pts = (d == null ? void 0 : d.points) ?? null;
      if (pts == null) {
        setFinishWarn((d == null ? void 0 : d.needsRetry) ? `有 ${((_a2 = d.missingIds) == null ? void 0 : _a2.length) || 1} 道题的答案没能上传成功（已自动重试）。
请检查网络后重试，或联系班组长。` : "交卷请求没有成功，请检查网络后重试。");
        return false;
      }
      finishResultRef.current = pts;
    }
    onDone(results, pts, mode);
    return true;
  };
  const next = async () => {
    if (qi + 1 >= questions.length) {
      localStorage.removeItem("quiz_inprogress");
      await finishAndGo();
    } else {
      setQi((i) => i + 1);
      setTranscript("");
      setTranscriptItems([]);
      setEditingIdx(-1);
      setAiRes(null);
      setPhase("intro");
      setDisplayText("");
      setEditMode(false);
      scoreCacheRef.current = null;
    }
  };
  const goBack = async () => {
    if (q && sessionId) {
      try {
        await api(`/api/session/${sessionId}/answer`, { method: "POST", body: JSON.stringify({ staffId: user.staffId, staffName: user.name, questionId: q.id, questionText: q.text, category: q.category, answerText: "", score: 0, level: "需加强", summary: "未作答", correctPoints: [], missingPoints: [], suggestion: "请认真参与", scoreMethod: "skip" }) });
        await api(`/api/session/${sessionId}/finish`, { method: "POST", body: JSON.stringify({ totalScore: 0, tabSwitchCount: tabSwitchRef.current }) });
      } catch {
      }
    }
    if (mode === "normal") {
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      localStorage.setItem("quiz_inprogress", JSON.stringify({ staffId: user.staffId, date: today, answered: qi, total: questions.length }));
    }
    onBack == null ? void 0 : onBack();
  };
  if (phase === "shift_deadline") return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", width: "100%", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, background: "var(--p-navy-04)" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, backgroundImage: "var(--img-quiz)", backgroundSize: "cover", backgroundPosition: "center", filter: "var(--img-quiz-dim-filter)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, background: "var(--img-quiz-tint)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", zIndex: 1, textAlign: "center", padding: "0 32px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 40, marginBottom: 12 }, children: "⏰" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--text-on-media)", fontSize: 18, fontWeight: 700, marginBottom: 8 }, children: "早班答题已截止" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { color: "var(--p-white-100-a45)", fontSize: 13, lineHeight: 1.7, marginBottom: 24 }, children: [
        "早班答题截止时间为 09:30",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "如需答题请联系班组长"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { padding: "10px 28px", borderRadius: 8, border: "1px solid var(--p-white-100-a20)", background: "none", color: "var(--text-on-media)", fontSize: 14, cursor: "pointer" }, children: "返回首页" })
    ] })
  ] });
  if (phase === "already_done") return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", width: "100%", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, background: "var(--p-navy-04)" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, backgroundImage: "var(--img-quiz)", backgroundSize: "cover", backgroundPosition: "center", filter: "var(--img-quiz-dim-filter)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, background: "var(--img-quiz-tint)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", zIndex: 1, textAlign: "center", padding: "0 32px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 40, marginBottom: 12 }, children: "✅" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--text-on-media)", fontSize: 18, fontWeight: 700, marginBottom: 8 }, children: "本轮已完成答题" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { color: "var(--p-white-100-a45)", fontSize: 13, lineHeight: 1.7, marginBottom: 24 }, children: [
        "每套班（白夜早）只需完成一次答题",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "下一轮开始后即可继续",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        "您可以在练习板块中继续沉淀"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { padding: "10px 28px", borderRadius: 8, border: "1px solid var(--p-white-100-a20)", background: "none", color: "var(--text-on-media)", fontSize: 14, cursor: "pointer" }, children: "返回首页" })
    ] })
  ] });
  if (phase === "interrupted") return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", width: "100%", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, background: "var(--p-navy-04)" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, backgroundImage: "var(--img-quiz)", backgroundSize: "cover", backgroundPosition: "center", filter: "var(--img-quiz-dim-filter)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, background: "var(--img-quiz-tint)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", zIndex: 1, textAlign: "center", padding: "0 32px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 40, marginBottom: 12 }, children: "⚠️" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--text-on-media)", fontSize: 18, fontWeight: 700, marginBottom: 8 }, children: "答题已中断" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--p-white-100-a45)", fontSize: 13, lineHeight: 1.7, marginBottom: 24 }, children: interruptMsg }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { padding: "10px 28px", borderRadius: 8, border: "1px solid var(--p-white-100-a20)", background: "none", color: "var(--text-on-media)", fontSize: 14, cursor: "pointer" }, children: "返回首页" })
    ] })
  ] });
  if (phase === "loading" || phase === "error") return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", width: "100%", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, background: "var(--p-navy-04)" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, backgroundImage: "var(--img-quiz)", backgroundSize: "cover", backgroundPosition: "center", filter: "var(--img-quiz-dim-filter)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, background: "var(--img-quiz-tint)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "relative", zIndex: 1, textAlign: "center" }, children: phase === "error" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 30 }, children: "⚠" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--red)", marginTop: 8 }, children: "加载失败，请检查服务器" })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--p-white-100-a50)", marginTop: 12, fontSize: 14 }, children: "加载题目中…" })
    ] }) })
  ] });
  if (!q) return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", width: "100%", height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12, background: "var(--p-navy-04)" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 30 }, children: "⚠" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--red)", marginTop: 8, fontSize: 14 }, children: "题库暂无题目，请联系管理员" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { marginTop: 16, padding: "10px 28px", borderRadius: 8, border: "1px solid var(--p-white-100-a20)", background: "none", color: "var(--text-on-media)", fontSize: 14, cursor: "pointer" }, children: "返回" })
  ] });
  const pct = qi / questions.length * 100;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onContextMenu: (e) => e.preventDefault(), className: "quiz-shell", style: { position: "relative", width: "100%", display: "flex", flexDirection: "column", overflow: "hidden", background: "var(--p-navy-04)" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, backgroundImage: "var(--img-quiz)", backgroundSize: "cover", backgroundPosition: "center", filter: "var(--img-quiz-filter)" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, background: "var(--img-quiz-tint)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", inset: 0, background: "linear-gradient(180deg,var(--p-black-00-a60) 0%,var(--p-black-00-a10) 40%,var(--p-black-00-a55) 75%,var(--p-black-00-a92) 100%)", pointerEvents: "none" } }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", zIndex: 10, flex: 1, display: "flex", flexDirection: "column", maxWidth: 440, margin: "0 auto", width: "100%", overflowY: "auto", overscrollBehavior: "contain" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 20px 6px" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowBackConfirm(true), title: "返回主页", style: { background: "none", border: "none", color: "var(--p-white-100-a45)", fontSize: 22, cursor: "pointer", padding: "0 4px 0 0", lineHeight: 1, fontWeight: 300 }, children: "‹" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 7, height: 7, borderRadius: "50%", background: "var(--p-red-50)", boxShadow: "0 0 8px var(--p-red-50-a70)", animation: "liveDot 2s ease-in-out infinite" } }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, fontWeight: 500, letterSpacing: 1.5, color: "var(--p-white-100-a80)" }, children: [
            "第 ",
            qi + 1,
            " 题 / 共 ",
            questions.length,
            " 题"
          ] }),
          isPractice && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 700, color: "var(--amber)", background: "var(--p-amber-50-a15)", border: "1px solid var(--p-amber-50-a35)", borderRadius: 8, padding: "1px 7px", letterSpacing: 1 }, children: "练习" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
          tabSwitchCount > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, fontWeight: 700, color: "var(--red)", background: "var(--p-red-60-a15)", border: "1px solid var(--p-red-60-a30)", borderRadius: 8, padding: "1px 6px", letterSpacing: 0.5 }, children: [
            "切屏×",
            tabSwitchCount
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              onClick: () => setMuted((m) => !m),
              title: muted ? "点击开启朗读" : "点击静音",
              style: { background: muted ? "var(--p-white-100-a08)" : "var(--p-red-50-a20)", border: `1px solid ${muted ? "var(--p-white-100-a15)" : "var(--p-red-50-a50)"}`, borderRadius: 20, padding: "4px 10px", cursor: "pointer", display: "flex", alignItems: "center", gap: 5, color: muted ? "var(--p-white-100-a45)" : "var(--p-red-50)", fontSize: 11, fontWeight: 600, transition: "all 0.2s" },
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 14 }, children: muted ? "🔇" : "🔊" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: muted ? "静音" : "朗读" })
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: 2, background: "var(--p-white-100-a08)", margin: "0 20px", borderRadius: 2, overflow: "hidden" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { height: "100%", width: `${pct}%`, background: "var(--p-red-50)", boxShadow: "0 0 8px var(--p-red-50-a50)", borderRadius: 2, transition: "width 0.6s ease" } }) }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", padding: "6px 20px 0" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { width: "100%", padding: "10px 0 4px", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 36, height: 36, borderRadius: 18, background: "linear-gradient(135deg,var(--p-red-50),var(--p-red-39))", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "white", fontSize: 15, flexShrink: 0, boxShadow: "0 4px 12px var(--p-red-50-a35)" }, children: ((_a = user.name) == null ? void 0 : _a[0]) || "?" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text-on-media)", letterSpacing: 1 }, children: user.name }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-white-100-a40)", letterSpacing: 2 }, children: "请回答：" })
          ] }),
          isSpeaking && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 2.5, alignItems: "flex-end", height: 18, marginLeft: 4 }, children: [5, 9, 13, 7, 11].map((h, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 3, height: h, background: "var(--p-red-50)", borderRadius: 2, animation: `barDance 0.5s ease-in-out ${i * 0.1}s infinite alternate` } }, i)) })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { width: "100%", background: "var(--p-navy-04-a85)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", border: "1px solid var(--p-white-100-a10)", borderTop: "none", borderRadius: "0 0 16px 16px", padding: "16px 18px 18px", position: "relative" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", top: -1, left: "50%", transform: "translateX(-50%)", width: 36, height: 1, background: "var(--p-red-50-a70)", boxShadow: "0 0 8px var(--p-red-50-a40)" } }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 18, lineHeight: 1.75, color: "var(--p-white-100-a85)", letterSpacing: 0.3, minHeight: 72 }, children: [
            displayText || (phase === "ready" ? segAsks ? segmentStem(q.text) : q.text : ""),
            isSpeaking && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { display: "inline-block", width: 2, height: 16, background: "var(--p-red-50)", marginLeft: 2, verticalAlign: "middle", animation: "blink 0.8s step-end infinite" } })
          ] }),
          segAsks && phase !== "intro" && phase !== "processing" && phase !== "feedback" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { width: "100%", display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }, children: [
            segAsks.map((ask, i) => {
              const done = (segTexts[i] || "").trim();
              const cur = i === segIdx;
              return /* @__PURE__ */ jsxRuntimeExports.jsxs(
                "div",
                {
                  onClick: () => {
                    if (!isRec && !isRecognizing && i !== segIdx) {
                      setSegIdx(i);
                      segIdxRef.current = i;
                      setTranscript(segTexts[i] || "");
                      setTranscriptItems(splitToItems(segTexts[i] || ""));
                      window._streamingTranscript = segTexts[i] || null;
                      setRecogError(null);
                    }
                  },
                  style: {
                    display: "flex",
                    gap: 8,
                    alignItems: "flex-start",
                    padding: "7px 10px",
                    borderRadius: 9,
                    background: cur ? "var(--p-red-50-a12)" : "var(--p-white-100-a03)",
                    border: `1px solid ${cur ? "var(--p-red-50-a45)" : "var(--p-white-100-a08)"}`,
                    cursor: !isRec && !isRecognizing && i !== segIdx ? "pointer" : "default",
                    transition: "all 0.2s"
                  },
                  children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, flexShrink: 0, lineHeight: "18px" }, children: done ? "✅" : cur ? "🎤" : "○" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12.5, fontWeight: cur ? 700 : 500, color: cur ? "var(--p-white-100)" : "var(--p-white-100-a62)", lineHeight: 1.45 }, children: [
                        "①②③④⑤⑥"[i],
                        " ",
                        ask
                      ] }),
                      (done || cur && transcript) && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-white-100-a45)", marginTop: 3, lineHeight: 1.5, whiteSpace: "pre-wrap" }, children: done || transcript })
                    ] }),
                    cur && !done && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-white-100-a40)", flexShrink: 0, lineHeight: "18px" }, children: isRec ? "录音中" : isRecognizing ? "识别中" : "" })
                  ]
                },
                i
              );
            }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-white-100-a35)", textAlign: "center", marginTop: 1, lineHeight: 1.5 }, children: "按 ①②③ 依次口述，说完一问自动进入下一问；点任意一问可回去重录" })
          ] })
        ] })
      ] }),
      phase !== "feedback" ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "10px 16px 16px", display: "flex", flexDirection: "column", gap: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { background: "var(--p-white-100-a04)", border: "1px solid var(--p-white-100-a08)", borderRadius: 10, padding: "10px 14px", minHeight: 90, display: "flex", flexDirection: "column", justifyContent: "center" }, children: recogError ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "8px 0" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 18 }, children: "⚠️" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--p-red-71)", fontWeight: 700, textAlign: "center", lineHeight: 1.5 }, children: recogError }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              placeholder: "语音识别失败，请在此手动输入答案…",
              rows: 4,
              style: { width: "100%", boxSizing: "border-box", background: "var(--p-white-100-a07)", border: "1px solid var(--p-white-100-a20)", borderRadius: 8, color: "var(--text-on-media)", fontSize: 14, padding: "8px 10px", resize: "none", fontFamily: "inherit", lineHeight: 1.6, outline: "none" },
              onChange: (e) => {
                const val = e.target.value;
                setTranscript(val);
                setTranscriptItems(val.trim() ? splitToItems(val) : []);
                if (val.trim()) setRecogError(null);
              }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-white-100-a35)" }, children: "输入后点击右侧提交按钮完成作答" })
        ] }) : isRec ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "10px 0" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 3, alignItems: "flex-end", height: 40 }, children: [10, 22, 34, 28, 40, 32, 18, 36, 26, 14].map((h, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 4, borderRadius: 3, background: "var(--green)", animation: `wave 0.5s ease-in-out ${i * 0.07}s infinite alternate`, height: h } }, i)) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--green)", letterSpacing: 1.5, fontWeight: 600 }, children: "录音中，请自然说话…" })
        ] }) : isRecognizing ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "10px 0" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner", style: { width: 22, height: 22 } }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--amber)", letterSpacing: 1.5, fontWeight: 600 }, children: "正在识别…" })
        ] }) : transcriptItems.length > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-white-100-a35)", letterSpacing: 2, marginBottom: 4 }, children: "语音识别结果（仅供参考）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-green-45-a70)", marginBottom: 7, lineHeight: 1.4 }, children: "✓ AI按语义理解评分，识别有误差属正常，不影响最终得分" }),
          transcriptItems.map((item, idx) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 7, padding: "5px 0", borderBottom: idx < transcriptItems.length - 1 ? "1px solid var(--p-white-100-a06)" : "none" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 15, color: "var(--p-amber-69)", flexShrink: 0, lineHeight: 1.55, userSelect: "none" }, children: CIRCLE_NUMS[idx] || `${idx + 1}.` }),
            editingIdx === idx ? /* @__PURE__ */ jsxRuntimeExports.jsx(
              "textarea",
              {
                autoFocus: true,
                defaultValue: item,
                onBlur: (e) => {
                  var _a2;
                  const val = e.target.value.trim();
                  const ni = [...transcriptItems];
                  ni[idx] = val || item;
                  const newT = ni.join("");
                  setTranscriptItems(ni);
                  setTranscript(newT);
                  setEditingIdx(-1);
                  if (newT !== ((_a2 = scoreCacheRef.current) == null ? void 0 : _a2.transcript) && (q == null ? void 0 : q.id)) {
                    const p2 = apiJson("/api/score", { method: "POST", body: JSON.stringify({ questionId: q.id, answer: newT }) }).catch(() => null);
                    scoreCacheRef.current = { promise: p2, transcript: newT, result: null };
                    p2.then((r) => {
                      var _a3;
                      if (((_a3 = scoreCacheRef.current) == null ? void 0 : _a3.transcript) === newT) scoreCacheRef.current.result = r;
                    });
                  }
                },
                onKeyDown: (e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.target.blur();
                  }
                },
                onCopy: (e) => e.preventDefault(),
                onPaste: (e) => e.preventDefault(),
                onCut: (e) => e.preventDefault(),
                style: { flex: 1, background: "var(--p-blue-60-a10)", border: "1px solid var(--p-blue-60-a40)", borderRadius: 4, color: "var(--p-white-100-a90)", fontSize: 14, lineHeight: 1.6, padding: "2px 6px", fontFamily: "inherit", resize: "none", outline: "none", minHeight: 36, WebkitAppearance: "none" }
              }
            ) : /* @__PURE__ */ jsxRuntimeExports.jsx(
              "span",
              {
                onClick: () => setEditingIdx(idx),
                style: { flex: 1, fontSize: 14, color: "var(--p-white-100-a82)", lineHeight: 1.6, cursor: "pointer", borderRadius: 4, padding: "1px 4px" },
                children: item
              }
            )
          ] }, idx))
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6, padding: "6px 0" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--p-white-100-a20)", fontSize: 14, textAlign: "center" }, children: phase === "intro" ? "题目朗读中，稍候…" : "点击下方录音按钮开始作答" }),
          phase !== "intro" && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 4, background: "var(--p-green-45-a05)", border: "1px solid var(--p-green-45-a15)", borderRadius: 8, padding: "8px 12px" }, children: [
            ["🎙️", "手机靠近嘴巴 20–30cm，声音清晰"],
            ["🔇", "尽量减少周围噪音，背对风口"],
            ["🗣️", "语速放慢，说完整句子再停顿"]
          ].map(([icon, tip]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 7, alignItems: "center" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, flexShrink: 0 }, children: icon }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-white-100-a40)", lineHeight: 1.4 }, children: tip })
          ] }, tip)) })
        ] }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "0 8px", gap: 12 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 5, flex: 1 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: () => {
                  var _a2;
                  if (isRec) stopRec();
                  setTranscript("");
                  setTranscriptItems([]);
                  setEditingIdx(-1);
                  window._streamingTranscript = null;
                  scoreCacheRef.current = null;
                  if (((_a2 = segAsksRef.current) == null ? void 0 : _a2.length) >= 2) {
                    setSegTexts((prev) => {
                      const a = [...prev];
                      a[segIdxRef.current] = "";
                      return a;
                    });
                  }
                },
                disabled: !transcript && transcriptItems.length === 0 || isRecognizing || phase === "intro" || phase === "processing",
                style: { width: 64, height: 64, borderRadius: "50%", background: "var(--p-white-100-a06)", border: "2px solid var(--p-white-100-a15)", cursor: (transcript || transcriptItems.length > 0) && !isRecognizing && phase !== "intro" && phase !== "processing" ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", opacity: (transcript || transcriptItems.length > 0) && !isRecognizing ? 1 : 0.3, transition: "all 0.2s" },
                children: /* @__PURE__ */ jsxRuntimeExports.jsxs("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", stroke: "var(--p-white-100-a60)", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("polyline", { points: "1 4 1 10 7 10" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("path", { d: "M3.51 15a9 9 0 1 0 .49-3.96" })
                ] })
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 600, color: "var(--p-white-100-a35)", letterSpacing: 1 }, children: "重录" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                onClick: (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (phase === "intro" || phase === "processing" || isRecognizing) return;
                  if (isRec) {
                    stopRec();
                  } else {
                    startRec();
                  }
                },
                disabled: phase === "intro" || phase === "processing",
                style: { width: 96, height: 96, borderRadius: "50%", background: isRec ? "linear-gradient(135deg,var(--p-red-50),var(--p-red-39))" : isRecognizing ? "var(--p-blue-27-h217)" : "linear-gradient(135deg,var(--p-green-24),var(--green))", border: isRec ? "3px solid var(--p-red-50-a50)" : isRecognizing ? "3px solid var(--p-white-100-a10)" : "3px solid var(--p-green-45-a40)", cursor: phase === "intro" || phase === "processing" ? "not-allowed" : "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, boxShadow: isRec ? "0 0 0 10px var(--p-red-50-a15),0 0 0 20px var(--p-red-50-a07),0 8px 24px var(--p-red-50-a40)" : "0 0 0 8px var(--p-green-45-a08),0 6px 20px var(--p-green-45-a25)", transition: "all 0.15s", userSelect: "none", WebkitUserSelect: "none", animation: isRec ? "micPulse 1.5s ease-out infinite" : "none", touchAction: "none", WebkitTouchCallout: "none" },
                children: [
                  isRecognizing ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 8, height: 8, borderRadius: "50%", background: "var(--amber)", animation: "blink 0.8s step-end infinite" } }) : isRec ? /* @__PURE__ */ jsxRuntimeExports.jsx("svg", { width: "26", height: "26", viewBox: "0 0 24 24", fill: "white", children: /* @__PURE__ */ jsxRuntimeExports.jsx("rect", { x: "7", y: "7", width: "10", height: "10", rx: "2" }) }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("svg", { width: "26", height: "26", viewBox: "0 0 24 24", fill: "white", children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("path", { d: "M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("path", { d: "M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" })
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, fontWeight: 700, color: "var(--p-white-100-a95)", letterSpacing: 1, lineHeight: 1, maxWidth: 68, textAlign: "center", display: "block" }, children: isRec ? "点击停止" : isRecognizing ? "识别中" : "点击录音" })
                ]
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 600, color: isRec ? "var(--p-red-50)" : isRecognizing ? "var(--amber)" : "var(--p-white-100-a35)", letterSpacing: 1.5 }, children: isRec ? "录音中…" : isRecognizing ? "识别中…" : "语音输入" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 5, flex: 1 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: submitWithConfirm,
                disabled: !submitReady,
                style: { width: 64, height: 64, borderRadius: "50%", background: submitReady ? "linear-gradient(135deg,var(--p-navy-25),var(--blue))" : "var(--p-white-100-a06)", border: `2px solid ${submitReady ? "var(--p-blue-60-a60)" : "var(--p-white-100-a10)"}`, cursor: submitReady ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", opacity: submitReady ? 1 : 0.3, transition: "all 0.2s", boxShadow: submitReady ? "0 4px 16px var(--p-blue-60-a30)" : "none" },
                children: phase === "processing" ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 8, height: 8, borderRadius: "50%", background: "var(--text-on-media)", animation: "blink 0.8s step-end infinite" } }) : /* @__PURE__ */ jsxRuntimeExports.jsx("svg", { width: "20", height: "20", viewBox: "0 0 24 24", fill: "none", stroke: "white", strokeWidth: "2.5", strokeLinecap: "round", strokeLinejoin: "round", children: /* @__PURE__ */ jsxRuntimeExports.jsx("polyline", { points: "20 6 9 17 4 12" }) })
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 600, color: submitReady ? "var(--p-white-100-a50)" : "var(--p-white-100-a20)", letterSpacing: 1 }, children: phase === "processing" ? "分析中" : "提交" })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", justifyContent: "space-around", background: "var(--p-white-100-a04)", border: "1px solid var(--p-white-100-a07)", borderRadius: 10, padding: "10px 0" }, children: [["本题分值", "+10"], ["今日积分", "--"], ["班组排名", "--"]].map(([lbl, val], i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "center", flex: 1, borderRight: i < 2 ? "1px solid var(--p-white-100-a08)" : "none" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 18, fontWeight: 700, color: "var(--p-amber-69)", lineHeight: 1, marginBottom: 3 }, children: val }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-white-100-a40)", letterSpacing: 1.5 }, children: lbl })
        ] }, i)) })
      ] }) : (
        // 反馈页
        aiRes && /* @__PURE__ */ jsxRuntimeExports.jsx(
          QuizFeedback,
          {
            aiRes,
            q,
            transcript,
            onNext: next,
            isLast: qi + 1 >= questions.length
          }
        )
      )
    ] }),
    phase === "processing" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 100 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--p-white-100-a50)", marginTop: 12, fontSize: 14 }, children: "AI 分析中…" })
    ] }),
    showSubmitConfirm && /* @__PURE__ */ jsxRuntimeExports.jsx(AppModal, { icon: "📝", title: "准备提交", body: "确认提交当前语音作答？\nAI将按语义理解评分，\n识别文字有偏差不影响得分。", buttons: [{ label: "再想想", onClick: () => setShowSubmitConfirm(false) }, { label: "提交", onClick: () => {
      setShowSubmitConfirm(false);
      submit();
    }, primary: true }] }),
    showBackConfirm && /* @__PURE__ */ jsxRuntimeExports.jsx(AppModal, { icon: "⚠️", title: "确认返回？", body: "本题尚未完成作答，\n返回将记零分并结束本次答题。", buttons: [{ label: "继续答题", onClick: () => setShowBackConfirm(false) }, { label: "记零分返回", onClick: () => {
      setShowBackConfirm(false);
      goBack();
    }, danger: true }] }),
    showTabWarn && /* @__PURE__ */ jsxRuntimeExports.jsx(AppModal, { icon: "👀", title: `检测到切屏 ${tabSwitchCount} 次`, body: "请专注答题，切屏次数已被记录。", buttons: [{ label: "我知道了", onClick: () => setShowTabWarn(false), primary: true }] }),
    finishWarn && /* @__PURE__ */ jsxRuntimeExports.jsx(AppModal, { icon: "⚠️", title: "交卷未完成", body: finishWarn, buttons: [{ label: "返回首页", onClick: () => {
      setFinishWarn(null);
      onBack == null ? void 0 : onBack();
    } }, { label: "重试", primary: true, onClick: async () => {
      setFinishWarn(null);
      await finishAndGo();
    } }] })
  ] });
}
export {
  QuizScreen as default
};
