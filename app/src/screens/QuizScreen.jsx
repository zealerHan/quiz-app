import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { api, apiJson, AppModal, Badge, ScoreRing, MiniBar } from "../shared.jsx";
import QuizFeedback from "./QuizFeedback.jsx";
import { splitToItems, hasOverlap, CIRCLE_NUMS } from "./quizText.js";
import { getDeviceId } from "../deviceId.js";

// 返回各小问文案；非三问合一的题返回 null（走原有单段录音流程）
function parseSegments(text){
  if(!text || !String(text).includes('完整情况') || !String(text).includes('包括：')) return null;
  const m = String(text).match(/包括：(.+?)。?\s*$/);
  if(!m) return null;
  const asks = m[1].split(/[；;]/).map(s=>s.replace(/^[\s①②③④⑤⑥]*/,'').trim()).filter(Boolean);
  return asks.length >= 2 ? asks : null;
}
// 分段作答时题干只显示主标题，三个小问单独列出来
function segmentStem(text){
  const i = String(text||'').indexOf('，包括：');
  return i > 0 ? String(text).slice(0, i) + '。' : (text||'');
}

// CIRCLE_NUMS 已移到 quizText.js（QuizFeedback 也要用），此处改为 import

// ─── NEW: Quiz Screen ──────────────────────────────────────────────────────
function QuizScreen({ user, onDone, onBack, mode='normal', practiceBankId=null }) {
  const [questions,setQuestions]=useState([]);
  const [sessionId,setSessionId]=useState(null);
  const [qi,setQi]=useState(0);
  const [phase,setPhase]=useState("loading");
  const [interruptMsg,setInterruptMsg]=useState('答题已中断，请联系管理员重置后再作答');
  const [editMode,setEditMode]=useState(false);
  const [transcript,setTranscript]=useState("");
  const [transcriptItems,setTranscriptItems]=useState([]);
  const [editingIdx,setEditingIdx]=useState(-1);
  const [isRec,setIsRec]=useState(false);
  const [aiRes,setAiRes]=useState(null);
  const [isRecognizing,setIsRecognizing]=useState(false);
  const [recogError,setRecogError]=useState(null); // 识别失败/超时提示
  const questionStartRef=useRef(null); // 当前题目开始作答时间戳（ms），用于记录答题时长
  const [results,setResults]=useState([]);
  const [displayText,setDisplayText]=useState("");
  const [isSpeaking,setIsSpeaking]=useState(false);
  const [muted,setMuted]=useState(true); // 默认静音
  const [showSubmitConfirm,setShowSubmitConfirm]=useState(false);
  const [showBackConfirm,setShowBackConfirm]=useState(false);
  const [tabSwitchCount,setTabSwitchCount]=useState(0);
  const [showTabWarn,setShowTabWarn]=useState(false);
  const tabSwitchRef=useRef(0);
  const isRecRef=useRef(false);       // 录音状态 ref，供 visibilitychange 跨闭包访问
  const hiddenWhileRecRef=useRef(false); // 录音期间是否发生过息屏
  const noSleepAudioRef=useRef(null); // iOS 息屏兜底静音音频
  const wakeLockRef=useRef(null); // 屏幕常亮：录音期间防止息屏中断（安卓/钉钉webview 靠这个）
  const recRef=useRef(),typeRef=useRef(),pendingSubmitRef=useRef(false),submitRef=useRef(null),scoreCacheRef=useRef(null),audioStreamRef=useRef(null),recognizeTimeoutRef=useRef(null);
  const segAsksRef=useRef(null),segIdxRef=useRef(0); // 分段作答：ws 回调闭包需要读最新值
  const pcmChunksRef=useRef([]);  // 录音期间本地留存的 PCM 帧（流式识别失败时重传做二次识别）
  const finishPromiseRef=useRef(null),finishResultRef=useRef(null);
  const answerStoreRef=useRef({}); // 本题已提交的答案载荷（finish 校验缺题时用于补传）
  const [finishWarn,setFinishWarn]=useState(null); // 交卷未完成提示
  // ── 三问合一题的分段作答：①②③ 分别录音，提交时拼成整段 ──
  const [segIdx,setSegIdx]=useState(0);
  const [segTexts,setSegTexts]=useState([]);
  const segTextsRef=useRef([]);   // 同步副本：切问/二次识别回调里要读到最新值，不能依赖 state 的异步更新
  segTextsRef.current = segTexts;
  const segEditIdxRef=useRef(-1); // 正在手工编辑（识别失败手动输入）的那一问；有值时二次识别不得覆盖它
  const replayInFlightRef=useRef(false); // 二次识别是否有一路在途（防同一次录音并发重发）
  const replayDoneRef=useRef(null);      // 已成功识别过的那段音频签名（防重复重发）
  // 🔴 分段答案落盘（2026-12-09）：张勋事件暴露的真实风险是「说完了但没存下来就得重说」。
  // 每一问的识别/手输结果立刻写 localStorage，刷新、息屏自动刷新、微信杀掉页面都不丢。
  // 只在正式答题模式（mode==='normal'）写，练习不留痕。
  const segDraftKey = (qid) => (mode==='normal' && qid) ? `quiz_draft_${user.staffId}_${qid}` : null;
  const saveSegDraft = (qid, texts) => {
    const k = segDraftKey(qid); if(!k) return;
    try { localStorage.setItem(k, JSON.stringify({ texts, at: Date.now() })); } catch(_){}
  };
  const loadSegDraft = (qid) => {
    const k = segDraftKey(qid); if(!k) return null;
    try {
      const raw = localStorage.getItem(k); if(!raw) return null;
      const d = JSON.parse(raw);
      // 超过 24 小时的草稿不要（可能是上一套班、甚至上周的残留）
      if(!d || Date.now() - (d.at||0) > 24*3600*1000){ localStorage.removeItem(k); return null; }
      return Array.isArray(d.texts) ? d.texts : null;
    } catch(_){ return null; }
  };
  const clearSegDraft = (qid) => {
    const k = segDraftKey(qid); if(!k) return;
    try { localStorage.removeItem(k); } catch(_){}
  };

  // 传答案：keepalive + 失败重试（防"最后一题答案半路丢失"→ 半截记录）
  const postAnswer = async (payload, tries=2) => {
    for (let i=0;i<tries;i++){
      try {
        const r = await api(`/api/session/${sessionId}/answer`,{method:"POST",keepalive:true,body:JSON.stringify(payload)});
        if (r?.ok) return true;
        // 服务端拦下「空答案」（2026-12-09）：这不是网络问题，重试无意义，直接把话挑明
        if (r?.status === 400) {
          const d = await r.json().catch(()=>null);
          if (d?.emptyAnswer) { setRecogError(d.error || '这一题没有识别到作答内容，请重新录一遍或手动输入'); return false; }
        }
      } catch {}
      if (i<tries-1) await new Promise(s=>setTimeout(s,500));
    }
    return false;
  };
  // 交卷：带上本轮应答题清单 → 服务端校验题数，缺题则补传后重交（绝不产生"已完成但少一题"）
  const doFinish = async (avg) => {
    const expectedQuestionIds = questions.map(x=>x.id);
    const body = {totalScore:avg,tabSwitchCount:tabSwitchRef.current,expectedQuestionIds};
    let d = null;
    try { d = await apiJson(`/api/session/${sessionId}/finish`,{method:"POST",keepalive:true,body:JSON.stringify(body)}); } catch {}
    if (d?.needsRetry && Array.isArray(d.missingIds) && d.missingIds.length) {
      for (const qid of d.missingIds) {
        const p = answerStoreRef.current[qid];
        if (p) await postAnswer(p, 3);
      }
      try { d = await apiJson(`/api/session/${sessionId}/finish`,{method:"POST",body:JSON.stringify(body)}); } catch {}
    }
    return d;
  };

  const isPractice = mode !== 'normal';

  useEffect(()=>{
    const bankParam = practiceBankId ? `&bank_id=${practiceBankId}` : '';
    const qUrl = mode==='practice_random' ? `/api/practice/questions?mode=random&count=3${bankParam}`
               : mode==='practice_random_all' ? `/api/practice/questions?mode=random_all${bankParam}`
               : mode==='practice_sequential' ? `/api/practice/questions?mode=sequential${bankParam}`
               : '/api/questions';
    Promise.all([
      apiJson(qUrl),
      api("/api/session/start",{method:"POST",body:JSON.stringify({staffId:user.staffId,staffName:user.name,isPractice,deviceId:getDeviceId()})})
        .then(async r=>{ const d=await r.json(); if(!r.ok){ const err=new Error(d.error||'启动失败'); err.alreadyDone=d.alreadyDone; err.shiftDeadline=d.shiftDeadline; err.isInterrupted=d.isInterrupted; throw err; } return d; })
    ]).then(([qData,sData])=>{
      setQuestions(qData.questions||[]);
      setSessionId(sData.sessionId);
      setPhase("intro");
      if (mode==='normal') {
        const today=new Date().toISOString().slice(0,10);
        localStorage.setItem('quiz_inprogress',JSON.stringify({staffId:user.staffId,date:today,answered:0,total:(qData.questions||[]).length}));
      }
    }).catch(err=>{ if(err.alreadyDone){ localStorage.removeItem('quiz_inprogress'); setPhase("already_done"); } else if(err.shiftDeadline){ localStorage.removeItem('quiz_inprogress'); setPhase("shift_deadline"); } else if(err.isInterrupted){ localStorage.removeItem('quiz_inprogress'); setInterruptMsg(err.message||'答题已中断，请联系管理员重置后再作答'); setPhase("interrupted"); } else setPhase("error"); });
    navigator.mediaDevices?.getUserMedia({audio:{sampleRate:16000,channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
      .then(s=>{audioStreamRef.current=s;})
      .catch(()=>{});
    return()=>{
      audioStreamRef.current?.getTracks().forEach(t=>t.stop());
    };
  },[]);

  useEffect(()=>{
    const handler=()=>{
      if(document.hidden){
        if(isRecRef.current){
          // 录音中息屏：不计切屏，标记需要恢复提示
          hiddenWhileRecRef.current=true;
        } else {
          tabSwitchRef.current+=1;
          setTabSwitchCount(tabSwitchRef.current);
        }
      } else {
        if(hiddenWhileRecRef.current){
          // 录音被息屏打断，恢复屏幕后停止录音并提示重录
          hiddenWhileRecRef.current=false;
          if(isRecRef.current){
            try{ recRef.current?.stop?.(); }catch(_){}
            setIsRec(false);
            setIsRecognizing(false);
            setRecogError('屏幕息屏导致录音中断。已识别到的内容保留在文本框里，可手动补充后提交；也可以重新录音。（已开启屏幕常亮，若仍息屏，请调高屏幕亮度或关闭省电模式）');
          }
        } else if(tabSwitchRef.current>0){
          setShowTabWarn(true);
        }
      }
    };
    document.addEventListener('visibilitychange',handler);
    return()=>document.removeEventListener('visibilitychange',handler);
  },[]);

  // 答题期间保持屏幕常亮，避免手机自动锁屏被判定为切屏中断
  useEffect(()=>{
    let wakeLock=null;
    let released=false;
    const request=async()=>{
      if(!('wakeLock' in navigator)) return;
      try{
        wakeLock=await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release',()=>{ wakeLock=null; });
      }catch(_){}
    };
    const onVisible=()=>{ if(!document.hidden && !released) request(); };
    request();
    document.addEventListener('visibilitychange',onVisible);
    return()=>{
      released=true;
      document.removeEventListener('visibilitychange',onVisible);
      wakeLock?.release?.().catch(()=>{});
    };
  },[]);

  const typeText = useCallback((text, onDone) => {
    clearInterval(typeRef.current);
    setDisplayText("");
    setIsSpeaking(true);
    let i = 0;
    typeRef.current = setInterval(() => {
      if (i < text.length) {
        setDisplayText(text.slice(0, i+1));
        i++;
      } else {
        clearInterval(typeRef.current);
        setIsSpeaking(false);
        onDone?.();
      }
    }, 40);
  }, []);

  const speak = useCallback((text, onEnd) => {
    if (!text) { onEnd?.(); return; }
    if (muted) { onEnd?.(); return; } // 静音模式直接跳过
    fetch('/api/tts', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text})})
      .then(r => r.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => { URL.revokeObjectURL(url); onEnd?.(); };
        audio.onerror = () => { URL.revokeObjectURL(url); onEnd?.(); };
        audio.play().catch(() => onEnd?.());
      })
      .catch(() => onEnd?.());
  }, [muted]);

  const q = questions[qi];
  // 三问合一题（①②③）→ 分段作答；其余题走原有单段录音流程
  const segAsks = parseSegments(q?.text);
  segAsksRef.current = segAsks;   // 渲染期同步给 ws 回调闭包
  // 提交按钮可用性：分段作答时不前置要求"已有转写"（缺哪一问会给出明确提示）
  const submitReady = !isRec && !isRecognizing && phase!=="processing" && phase!=="intro" && (segAsks ? true : transcriptItems.length>0);
  segIdxRef.current = segIdx;
  useEffect(()=>{
    setSegIdx(0); setSegTexts([]); segIdxRef.current=0; segTextsRef.current=[]; segEditIdxRef.current=-1;
    // 换题时若上一题有草稿（刷新/中断后回来），先取出来，避免白说一遍
    const draft = q?.id ? loadSegDraft(q.id) : null;
    if(draft && draft.some(x=>String(x||'').trim())){
      const arr = draft.map(x=>String(x||''));
      setSegTexts(arr); segTextsRef.current = arr;
    }
  }, [qi]); // 换题重置分段进度

  useEffect(() => {
    if (phase !== "intro" || !q) return;
    const segs0 = parseSegments(q.text);
    const spoken = segs0
      ? `请依次回答 ${segs0.length} 个问题：${segs0.map((s,i)=>`第${i+1}问，${s}`).join('；')}`
      : q.text;
    const introText = `${user.name}，第${qi+1}题，共${questions.length}题。${spoken}`;
    setTimeout(() => {
      typeText(segs0 ? segmentStem(q.text) : q.text, () => {
        setPhase("ready");
        questionStartRef.current = Date.now();
      });
      speak(introText, () => {});
    }, 400);
  }, [phase, qi, q]);

  // 流式识别失败/超时 → 用本地留存的 PCM 重传做二次识别（服务端按"录音文件识别"重放）
  const retryWithLocalAudio = async () => {
    const chunks = pcmChunksRef.current;
    if(!chunks || chunks.length < 3) return null;
    // 🔴 防雪崩（2026-12-09：早上一共 20+ 次二次识别，半数以上 BadRequestError: request aborted）：
    // ws.onerror、ws.onmessage(error)、8 秒超时三条路径都会调到这里，
    // 而 ws.error 之后往往紧跟 close、再跟超时 —— 同一次录音被重发 3 次。
    // 同一个音频只发一次，且同一时刻只允许一路在途。
    const sig = `${chunks.length}:${(chunks[0]&&chunks[0].byteLength)||0}`;
    if (replayInFlightRef.current || replayDoneRef.current === sig) return null;
    replayInFlightRef.current = true;
    // 🔴 记住这次二次识别是「哪一问」发起的：重放要等 2~6 秒，期间用户很可能已经点去别的问了。
    // 结果回来时若直接 setTranscript，就会覆盖当前问的内容（2026-12-09 张勋的 bug）。
    const originIdx = segAsksRef.current?.length >= 2 ? segIdxRef.current : -1;
    try{
      setRecogError('语音识别中断，正在用本地录音重新识别，请稍候…');
      const blob = new Blob(chunks, {type:'application/octet-stream'});
      const r = await fetch('/api/asr/replay', {method:'POST', headers:{'Content-Type':'application/octet-stream'}, body:blob});
      const d = await r.json().catch(()=>null);
      const text = String(d?.text || '').trim();
      if(text){
        replayDoneRef.current = sig;
        const stillHere = originIdx < 0 || originIdx === segIdxRef.current;
        // 用户已经在手工输入这一问 → 以他的输入为准，不要把识别结果盖上去
        if(originIdx >= 0 && segEditIdxRef.current === originIdx){
          return text;
        }
        if(originIdx >= 0 && !stillHere){
          // 迟到：写回发起识别的那一问，不碰当前问
          const next = [...segTextsRef.current]; next[originIdx] = text;
          setSegTexts(next); segTextsRef.current = next;
          saveSegDraft(q?.id, next);
          setRecogError(`第 ${originIdx+1} 问的二次识别已完成，已自动填入。`);
          return text;
        }
        setTranscript(text);
        setTranscriptItems(splitToItems(text));
        window._streamingTranscript = text;
        setRecogError(null);
        if(originIdx >= 0){ const next = [...segTextsRef.current]; next[originIdx] = text; setSegTexts(next); segTextsRef.current = next; saveSegDraft(q?.id, next); }
        return text;
      }
      if(originIdx >= 0 && originIdx !== segIdxRef.current){
        setRecogError(`第 ${originIdx+1} 问的二次识别也没能听清，可以回去重录或手动输入。`);
        return null;
      }
      setRecogError('二次识别也没能听清。请重新录音，或在下方文本框直接输入答案。');
      return null;
    }catch(e){
      if(originIdx >= 0 && originIdx !== segIdxRef.current){
        setRecogError(`第 ${originIdx+1} 问的二次识别失败（网络异常），可以回去重录或手动输入。`);
        return null;
      }
      setRecogError('二次识别失败（网络异常）。请重新录音，或在下方文本框直接输入答案。');
      return null;
    } finally {
      replayInFlightRef.current = false;
    }
  };

  const startRec = async () => {
    navigator.vibrate?.(50);
    setRecogError(null);
    try {
      const stream = (audioStreamRef.current?.active)
        ? audioStreamRef.current
        : await navigator.mediaDevices.getUserMedia({audio:{sampleRate:16000,channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      if(recRef.current === "aborted"){
        recRef.current = null;
        stream.getTracks().forEach(t=>t.stop());
        return;
      }

      // 拿到麦克风权限后立即变红，不等 WebSocket 握手
      setIsRec(true);
      isRecRef.current=true;
      pcmChunksRef.current = [];   // 本次录音的本地 PCM 缓存，从零开始
      replayDoneRef.current = null; // 新的一段录音 = 新的待识别内容，清掉「已识别过」标记
      // 防息屏①：Wake Lock 屏幕常亮（安卓 Chrome / 钉钉 webview 靠这个）
      try{
        if(navigator.wakeLock?.request && !wakeLockRef.current){
          wakeLockRef.current = await navigator.wakeLock.request('screen');
          wakeLockRef.current?.addEventListener?.('release',()=>{ wakeLockRef.current=null; });
        }
      }catch(_){}
      // 防息屏②：播放静音音频循环兜底（不支持 Wake Lock 的浏览器，如 iOS Safari）
      try{
        if(!noSleepAudioRef.current){
          // 最短合法 WAV：44字节，0.001秒静音
          const au=new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=');
          au.loop=true; au.volume=0.001;
          noSleepAudioRef.current=au;
        }
        noSleepAudioRef.current.play().catch(()=>{});
      }catch(_){}

      // 建立WebSocket连接到后端代理
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const wsUrl = `${proto}://${location.host}/ws/ali-asr`;
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';

      const audioCtx = new (window.AudioContext||window.webkitAudioContext)({sampleRate:16000});
      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096,1,1);

      ws.onopen = () => {
        processor.onaudioprocess = (e) => {
          if(ws.readyState !== WebSocket.OPEN) return;
          const f32 = e.inputBuffer.getChannelData(0);
          const i16 = new Int16Array(f32.length);
          for(let i=0;i<f32.length;i++) i16[i]=Math.max(-32768,Math.min(32767,Math.round(f32[i]*32767)));
          // 本地留一份 PCM 副本：流式识别失败/超时时可重传，做"录音文件识别"二次兜底（约 31KB/秒，上限 8 分钟）
          try{
            if(pcmChunksRef.current.length < 2000) pcmChunksRef.current.push(i16.buffer.slice(0));
          }catch(_){}
          ws.send(i16.buffer);
        };
        source.connect(processor);
        processor.connect(audioCtx.destination);
      };

      const clearRecognizeTimeout = () => {
        if (recognizeTimeoutRef.current) { clearTimeout(recognizeTimeoutRef.current); recognizeTimeoutRef.current = null; }
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if(msg.type === 'partial') {
            setTranscript(msg.text);
            window._streamingTranscript = msg.text;
          } else if(msg.type === 'final') {
            clearRecognizeTimeout();
            setTranscript(msg.text);
            setTranscriptItems(splitToItems(msg.text));
            window._streamingTranscript = msg.text;
            setIsRecognizing(false);
            // 分段作答：三问是分别录的 —— 本段说完先存下、自动切到下一问，全部说完再由乘务员核对提交
            if(msg.text && segAsksRef.current?.length >= 2){
              const cur = segIdxRef.current, total = segAsksRef.current.length;
              setSegTexts(prev=>{ const a=[...prev]; a[cur]=msg.text; segTextsRef.current=a; saveSegDraft(questions[qi]?.id, a); return a; });
              segEditIdxRef.current = -1;
              if(cur < total-1){
                pendingSubmitRef.current = false;
                setTimeout(()=>{ setSegIdx(cur+1); setTranscript(''); setTranscriptItems([]); window._streamingTranscript=null; }, 250);
                return; // 本段完成：不预热评分、不提交
              }
            }
            // 预热评分：识别完成后立即后台请求，结果缓存供提交时直接使用
            const preText = msg.text;
            const preQid = questions[qi]?.id;
            if (preText && preQid) {
              const promise = apiJson("/api/score",{method:"POST",body:JSON.stringify({questionId:preQid,answer:preText})}).catch(()=>null);
              scoreCacheRef.current = { promise, transcript: preText, result: null };
              promise.then(r=>{ if(scoreCacheRef.current?.transcript===preText) scoreCacheRef.current.result=r; });
            }
            if(pendingSubmitRef.current){
              pendingSubmitRef.current = false;
              setTimeout(()=>submitRef.current?.(), 50);
            }
          } else if(msg.type === 'error') {
            clearRecognizeTimeout();
            setIsRecognizing(false);
            pendingSubmitRef.current = false;
            // 服务端流式识别报错 → 本地录音兜底（不再把错误文案当成转写内容）
            retryWithLocalAudio();
          }
        } catch(err){}
      };

      ws.onerror = () => {
        clearRecognizeTimeout();
        setIsRec(false);
        isRecRef.current=false;
        try{ noSleepAudioRef.current?.pause(); }catch(_){}
        setIsRecognizing(false);
        // 流式连接断了，但本地有完整录音 → 自动二次识别，乘务员不用重说
        retryWithLocalAudio();
      };

      ws.onclose = () => {
        clearRecognizeTimeout();
        setIsRecognizing(false);
      };

      recRef.current = {
        stop: () => {
          processor.disconnect(); source.disconnect();
          if (stream !== audioStreamRef.current) stream.getTracks().forEach(t=>t.stop());
          audioCtx.close();
          setIsRec(false);
          isRecRef.current=false;
          // 停止 iOS 息屏兜底音频
          try{ noSleepAudioRef.current?.pause(); }catch(_){}
          setIsRecognizing(true);
          if(ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({type:'stop'}));
          }
          // 超时保护：8秒内未收到 final/error，强制解除并提示
          recognizeTimeoutRef.current = setTimeout(() => {
            recognizeTimeoutRef.current = null;
            setIsRecognizing(false);
            pendingSubmitRef.current = false;
            try { ws.close(); } catch {}
            // 超时也别让人白说：用本地录音做二次识别
            retryWithLocalAudio();
          }, 8000);
        },
        ws
      };

    } catch(err){
      recRef.current = null;
      setIsRec(false);
      setIsRecognizing(false);
      if(err.name !== "NotAllowedError") alert("无法访问麦克风: "+err.message);
    }
  };

  // 录音一结束就释放屏幕常亮（手动停止/报错/超时各路径全覆盖）
  useEffect(()=>{
    if(!isRec && wakeLockRef.current){
      try{ wakeLockRef.current.release?.(); }catch(_){}
      wakeLockRef.current=null;
    }
  },[isRec]);

  const stopRec = () => {
    navigator.vibrate?.([30, 50, 30]);
    if(recRef.current && recRef.current !== 'aborted') {
      recRef.current.stop();
      recRef.current = null;
    } else {
      recRef.current = 'aborted';
    }
  };

  const submitWithConfirm = () => {
    setShowSubmitConfirm(true);
  };
  const submit = async () => {
    // 识别还在进行中：挂起提交，等 final 结果回来后自动触发
    if (isRecognizing) {
      pendingSubmitRef.current = true;
      setShowSubmitConfirm(false);
      return;
    }
    // ── 分段作答：把各问的转写拼成 ①②③ 整段（评分用的答案就是这个结构，评分侧无需改动）──
    let finalTranscript;
    if(segAsksRef.current?.length >= 2){
      const asks = segAsksRef.current;
      const parts = [...(segTexts || [])];
      const curText = transcript || window._streamingTranscript || '';
      window._streamingTranscript = null;
      if(curText.trim()) parts[segIdxRef.current] = curText;
      const missing = asks.findIndex((_,i)=>!parts[i] || !String(parts[i]).trim());
      if(missing >= 0){
        setRecogError(`第 ${missing+1} 问「${asks[missing]}」还没有作答内容，请先说完这一问。`);
        setSegIdx(missing); segIdxRef.current = missing;
        setShowSubmitConfirm(false);
        return;
      }
      finalTranscript = asks.map((_,i)=>`${'①②③④⑤⑥'[i]||('('+(i+1)+')')} ${String(parts[i]).trim()}`).join('\n');
    } else {
      finalTranscript = transcript || window._streamingTranscript;
      window._streamingTranscript = null;
      if (!finalTranscript.trim() || finalTranscript.includes('录音完成')) {
        // 以前这里是静默 return：乘务员点提交后页面毫无反应，被当成"系统卡死"（反馈最多的问题之一）
        setRecogError('没有识别到语音内容：请确认弹窗里已允许使用麦克风，环境别太吵，再重新录音；也可以在下方文本框直接输入答案。');
        return;
      }
    }
    setRecogError(null);
    const durationSeconds = questionStartRef.current ? Math.round((Date.now() - questionStartRef.current) / 1000) : null;
    setPhase("processing");
    let result;
    const cache = scoreCacheRef.current;
    scoreCacheRef.current = null;
    if (cache && cache.transcript === finalTranscript) {
      // 取预热缓存，若还未返回则等待 promise
      try { result = cache.result ?? await cache.promise; } catch {}
    }
    if (!result) {
      try { result = await apiJson("/api/score",{method:"POST",body:JSON.stringify({questionId:q.id,answer:finalTranscript})}); }
      catch {}
    }
    if (!result) result={score:0,level:"需加强",summary:"评分服务异常",correct_points:[],missing_points:[],suggestion:"请重试",encouragement:"继续加油！",score_method:"error"};
    result.transcript = finalTranscript || result.transcript || transcript;
    setAiRes(result);
    const answerPayload={staffId:user.staffId,staffName:user.name,questionId:q.id,questionText:q.text,category:q.category,answerText:finalTranscript||transcript,score:result.score,level:result.level,summary:result.summary,correctPoints:result.correct_points,missingPoints:result.missing_points,suggestion:result.suggestion,scoreMethod:result.score_method,durationSeconds};
    answerStoreRef.current[q.id]=answerPayload; // 暂存，交卷校验缺题时补传
    await postAnswer(answerPayload, 3);
    clearSegDraft(q.id);   // 本题已提交成功，草稿使命结束（失败时不删，宁可留一份多余的）
    const nr = [...results,{...result,questionText:q.text,category:q.category,qNum:qi+1}];
    setResults(nr);
    // 最后一题答完后立即在后台 finish，keepalive 确保关闭 APP 后请求仍能发出
    if (qi+1 >= questions.length && sessionId) {
      localStorage.removeItem('quiz_inprogress');
      const avg = Math.round(nr.reduce((s,r)=>s+r.score,0)/nr.length);
      finishPromiseRef.current = doFinish(avg)
        .then(d=>{ finishResultRef.current = d?.points ?? null; return d; })
        .catch(()=>{ finishResultRef.current = null; return null; });
    }
    speak(`${result.summary}本题${result.score}分。${result.encouragement}`,()=>{});
    setPhase("feedback");
  };
  submitRef.current = submit;


  // 交卷并进入总结页；若答案仍缺题（网络原因）→ 不交卷，弹窗提示重试
  const finishAndGo = async () => {
    let pts = finishResultRef.current;
    if (pts == null && finishPromiseRef.current) {
      try { const r = await finishPromiseRef.current; pts = r?.points ?? null; } catch {}
    }
    if (pts == null) {
      // 兜底：submit 阶段 finish 没成功，这里再补一次
      const avg = Math.round(results.reduce((s,r)=>s+r.score,0)/(results.length||1));
      const d = await doFinish(avg);
      pts = d?.points ?? null;
      if (pts == null) {
        setFinishWarn(d?.needsRetry
          ? `有 ${d.missingIds?.length || 1} 道题的答案没能上传成功（已自动重试）。\n请检查网络后重试，或联系班组长。`
          : '交卷请求没有成功，请检查网络后重试。');
        return false;
      }
      finishResultRef.current = pts;
    }
    onDone(results, pts, mode);
    return true;
  };

  const next = async () => {
    if (qi+1 >= questions.length) {
      localStorage.removeItem('quiz_inprogress');
      await finishAndGo();
    } else { setQi(i=>i+1); setTranscript(""); setTranscriptItems([]); setEditingIdx(-1); setAiRes(null); setPhase("intro"); setDisplayText(""); setEditMode(false); scoreCacheRef.current=null; }
  };

  const goBack = async () => {
    if (q && sessionId) {
      try {
        await api(`/api/session/${sessionId}/answer`,{method:"POST",body:JSON.stringify({staffId:user.staffId,staffName:user.name,questionId:q.id,questionText:q.text,category:q.category,answerText:'',score:0,level:'需加强',summary:'未作答',correctPoints:[],missingPoints:[],suggestion:'请认真参与',scoreMethod:'skip'})});
        await api(`/api/session/${sessionId}/finish`,{method:"POST",body:JSON.stringify({totalScore:0,tabSwitchCount:tabSwitchRef.current})});
      } catch {}
    }
    // 保留进度标记（带已答题数），主页据此显示「继续作答」而非「已完成」
    if (mode === 'normal') {
      const today = new Date().toISOString().slice(0, 10);
      localStorage.setItem('quiz_inprogress', JSON.stringify({staffId:user.staffId, date:today, answered:qi, total:questions.length}));
    }
    onBack?.();
  };

  if (phase==="shift_deadline") return (
    <div style={{position:"relative",width:"100%",height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:12,background:"var(--p-navy-04)"}}>
      <div style={{position:"absolute",inset:0,backgroundImage:"var(--img-quiz)",backgroundSize:"cover",backgroundPosition:"center",filter:"var(--img-quiz-dim-filter)",pointerEvents:"none"}}/>
      <div style={{position:"absolute",inset:0,background:"var(--img-quiz-tint)",pointerEvents:"none"}}/>
      <div style={{position:"relative",zIndex:1,textAlign:"center",padding:"0 32px"}}>
        <div style={{fontSize:40,marginBottom:12}}>⏰</div>
        <div style={{color:"var(--text-on-media)",fontSize:18,fontWeight:700,marginBottom:8}}>早班答题已截止</div>
        <div style={{color:"var(--p-white-100-a45)",fontSize:13,lineHeight:1.7,marginBottom:24}}>早班答题截止时间为 09:30<br/>如需答题请联系班组长</div>
        <button onClick={onBack} style={{padding:"10px 28px",borderRadius:8,border:"1px solid var(--p-white-100-a20)",background:"none",color:"var(--text-on-media)",fontSize:14,cursor:"pointer"}}>返回首页</button>
      </div>
    </div>
  );
  if (phase==="already_done") return (
    <div style={{position:"relative",width:"100%",height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:12,background:"var(--p-navy-04)"}}>
      <div style={{position:"absolute",inset:0,backgroundImage:"var(--img-quiz)",backgroundSize:"cover",backgroundPosition:"center",filter:"var(--img-quiz-dim-filter)",pointerEvents:"none"}}/>
      <div style={{position:"absolute",inset:0,background:"var(--img-quiz-tint)",pointerEvents:"none"}}/>
      <div style={{position:"relative",zIndex:1,textAlign:"center",padding:"0 32px"}}>
        <div style={{fontSize:40,marginBottom:12}}>✅</div>
        <div style={{color:"var(--text-on-media)",fontSize:18,fontWeight:700,marginBottom:8}}>本轮已完成答题</div>
        <div style={{color:"var(--p-white-100-a45)",fontSize:13,lineHeight:1.7,marginBottom:24}}>每套班（白夜早）只需完成一次答题<br/>下一轮开始后即可继续<br/>您可以在练习板块中继续沉淀</div>
        <button onClick={onBack} style={{padding:"10px 28px",borderRadius:8,border:"1px solid var(--p-white-100-a20)",background:"none",color:"var(--text-on-media)",fontSize:14,cursor:"pointer"}}>返回首页</button>
      </div>
    </div>
  );
  if (phase==="interrupted") return (
    <div style={{position:"relative",width:"100%",height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:12,background:"var(--p-navy-04)"}}>
      <div style={{position:"absolute",inset:0,backgroundImage:"var(--img-quiz)",backgroundSize:"cover",backgroundPosition:"center",filter:"var(--img-quiz-dim-filter)",pointerEvents:"none"}}/>
      <div style={{position:"absolute",inset:0,background:"var(--img-quiz-tint)",pointerEvents:"none"}}/>
      <div style={{position:"relative",zIndex:1,textAlign:"center",padding:"0 32px"}}>
        <div style={{fontSize:40,marginBottom:12}}>⚠️</div>
        <div style={{color:"var(--text-on-media)",fontSize:18,fontWeight:700,marginBottom:8}}>答题已中断</div>
        <div style={{color:"var(--p-white-100-a45)",fontSize:13,lineHeight:1.7,marginBottom:24}}>{interruptMsg}</div>
        <button onClick={onBack} style={{padding:"10px 28px",borderRadius:8,border:"1px solid var(--p-white-100-a20)",background:"none",color:"var(--text-on-media)",fontSize:14,cursor:"pointer"}}>返回首页</button>
      </div>
    </div>
  );
  if (phase==="loading"||phase==="error") return (
    <div style={{position:"relative",width:"100%",height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:12,background:"var(--p-navy-04)"}}>
      <div style={{position:"absolute",inset:0,backgroundImage:"var(--img-quiz)",backgroundSize:"cover",backgroundPosition:"center",filter:"var(--img-quiz-dim-filter)",pointerEvents:"none"}}/>
      <div style={{position:"absolute",inset:0,background:"var(--img-quiz-tint)",pointerEvents:"none"}}/>
      <div style={{position:"relative",zIndex:1,textAlign:"center"}}>
        {phase==="error"?<><div style={{fontSize:30}}>⚠</div><div style={{color:"var(--red)",marginTop:8}}>加载失败，请检查服务器</div></>:<><div className="spinner"/><div style={{color:"var(--p-white-100-a50)",marginTop:12,fontSize:14}}>加载题目中…</div></>}
      </div>
    </div>
  );
  if (!q) return (
    <div style={{position:"relative",width:"100%",height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:12,background:"var(--p-navy-04)"}}>
      <div style={{fontSize:30}}>⚠</div>
      <div style={{color:"var(--red)",marginTop:8,fontSize:14}}>题库暂无题目，请联系管理员</div>
      <button onClick={onBack} style={{marginTop:16,padding:"10px 28px",borderRadius:8,border:"1px solid var(--p-white-100-a20)",background:"none",color:"var(--text-on-media)",fontSize:14,cursor:"pointer"}}>返回</button>
    </div>
  );

  const pct = (qi / questions.length) * 100;

  return (
    <div onContextMenu={e=>e.preventDefault()} className="quiz-shell" style={{position:"relative",width:"100%",display:"flex",flexDirection:"column",overflow:"hidden",background:"var(--p-navy-04)"}}>
      {/* 背景：地下隧道 */}
      <div style={{position:"absolute",inset:0,backgroundImage:"var(--img-quiz)",backgroundSize:"cover",backgroundPosition:"center",filter:"var(--img-quiz-filter)"}}/>
      <div style={{position:"absolute",inset:0,background:"var(--img-quiz-tint)",pointerEvents:"none"}}/>
      <div style={{position:"absolute",inset:0,background:"linear-gradient(180deg,var(--p-black-00-a60) 0%,var(--p-black-00-a10) 40%,var(--p-black-00-a55) 75%,var(--p-black-00-a92) 100%)",pointerEvents:"none"}}/>

      {/* 内容 */}
      <div style={{position:"relative",zIndex:10,flex:1,display:"flex",flexDirection:"column",maxWidth:440,margin:"0 auto",width:"100%",overflowY:"auto",overscrollBehavior:"contain"}}>

        {/* 顶部状态栏 */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 20px 6px"}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <button onClick={()=>setShowBackConfirm(true)} title="返回主页" style={{background:"none",border:"none",color:"var(--p-white-100-a45)",fontSize:22,cursor:"pointer",padding:"0 4px 0 0",lineHeight:1,fontWeight:300}}>‹</button>
            <div style={{width:7,height:7,borderRadius:"50%",background:"var(--p-red-50)",boxShadow:"0 0 8px var(--p-red-50-a70)",animation:"liveDot 2s ease-in-out infinite"}}/>
            <span style={{fontSize:12,fontWeight:500,letterSpacing:1.5,color:"var(--p-white-100-a80)"}}>第 {qi+1} 题 / 共 {questions.length} 题</span>
            {isPractice&&<span style={{fontSize:11,fontWeight:700,color:"var(--amber)",background:"var(--p-amber-50-a15)",border:"1px solid var(--p-amber-50-a35)",borderRadius:8,padding:"1px 7px",letterSpacing:1}}>练习</span>}
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            {tabSwitchCount>0&&<span style={{fontSize:11,fontWeight:700,color:"var(--red)",background:"var(--p-red-60-a15)",border:"1px solid var(--p-red-60-a30)",borderRadius:8,padding:"1px 6px",letterSpacing:0.5}}>切屏×{tabSwitchCount}</span>}
            <button onClick={()=>setMuted(m=>!m)} title={muted?"点击开启朗读":"点击静音"}
              style={{background:muted?"var(--p-white-100-a08)":"var(--p-red-50-a20)",border:`1px solid ${muted?"var(--p-white-100-a15)":"var(--p-red-50-a50)"}`,borderRadius:20,padding:"4px 10px",cursor:"pointer",display:"flex",alignItems:"center",gap:5,color:muted?"var(--p-white-100-a45)":"var(--p-red-50)",fontSize:11,fontWeight:600,transition:"all 0.2s"}}>
              <span style={{fontSize:14}}>{muted?"🔇":"🔊"}</span>
              <span>{muted?"静音":"朗读"}</span>
            </button>
          </div>
        </div>

        {/* 进度条 */}
        <div style={{height:2,background:"var(--p-white-100-a08)",margin:"0 20px",borderRadius:2,overflow:"hidden"}}>
          <div style={{height:"100%",width:`${pct}%`,background:"var(--p-red-50)",boxShadow:"0 0 8px var(--p-red-50-a50)",borderRadius:2,transition:"width 0.6s ease"}}/>
        </div>

        {/* 鱼快快 + 题目区 */}
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",padding:"6px 20px 0"}}>

          {/* 姓名提示 */}
          <div style={{width:"100%",padding:"10px 0 4px",display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <div style={{width:36,height:36,borderRadius:18,background:"linear-gradient(135deg,var(--p-red-50),var(--p-red-39))",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,color:"white",fontSize:15,flexShrink:0,boxShadow:"0 4px 12px var(--p-red-50-a35)"}}>{user.name?.[0]||"?"}</div>
            <div>
              <div style={{fontSize:15,fontWeight:700,color:"var(--text-on-media)",letterSpacing:1}}>{user.name}</div>
              <div style={{fontSize:11,color:"var(--p-white-100-a40)",letterSpacing:2}}>请回答：</div>
            </div>
            {isSpeaking && (
              <div style={{display:"flex",gap:2.5,alignItems:"flex-end",height:18,marginLeft:4}}>
                {[5,9,13,7,11].map((h,i)=><div key={i} style={{width:3,height:h,background:"var(--p-red-50)",borderRadius:2,animation:`barDance 0.5s ease-in-out ${i*0.1}s infinite alternate`}}/>)}
              </div>
            )}
          </div>

          {/* 题目气泡 */}
          <div style={{width:"100%",background:"var(--p-navy-04-a85)",backdropFilter:"blur(20px)",WebkitBackdropFilter:"blur(20px)",border:"1px solid var(--p-white-100-a10)",borderTop:"none",borderRadius:"0 0 16px 16px",padding:"16px 18px 18px",position:"relative"}}>
            <div style={{position:"absolute",top:-1,left:"50%",transform:"translateX(-50%)",width:36,height:1,background:"var(--p-red-50-a70)",boxShadow:"0 0 8px var(--p-red-50-a40)"}}/>



            {/* 题目文字 */}
            <div style={{fontSize:18,lineHeight:1.75,color:"var(--p-white-100-a85)",letterSpacing:0.3,minHeight:72}}>
              {displayText || (phase==="ready" ? (segAsks ? segmentStem(q.text) : q.text) : "")}
              {isSpeaking && <span style={{display:"inline-block",width:2,height:16,background:"var(--p-red-50)",marginLeft:2,verticalAlign:"middle",animation:"blink 0.8s step-end infinite"}}/>}
            </div>
            {/* 三问合一题：三问分开列、逐问录音（说完一问自动跳下一问），避免一口气说 500 字卡壳 */}
            {segAsks && phase!=="intro" && phase!=="processing" && phase!=="feedback" && (
              <div style={{width:"100%",display:"flex",flexDirection:"column",gap:6,marginTop:12}}>
                {segAsks.map((ask,i)=>{
                  const done=(segTexts[i]||"").trim();
                  const cur=i===segIdx;
                  return (
                    <div key={i}
                      onClick={()=>{
                        if(isRec || isRecognizing || i===segIdx) return;
                        // 🔴 切问前必须先把「当前这一问正在编辑的文本」存回它自己的格子。
                        // 2026-12-09 张勋实测 bug：①识别失败→手动输入→点①去重录→②的结果被冲空。
                        // 原因是切问只把 transcript 换成目标问的内容，当前问的输入从未落格。
                        const from = segIdxRef.current;
                        const cur = transcript || window._streamingTranscript || '';
                        const nextTexts = [...segTextsRef.current];
                        if(cur.trim()) nextTexts[from] = cur;
                        else nextTexts[from] = '';
                        // 正在手工输入时切走，要把手输内容一并落盘（否则刷新就替他清空了）
                        if(segEditIdxRef.current === from) segEditIdxRef.current = -1;
                        setSegTexts(nextTexts);
                        segTextsRef.current = nextTexts;
                        saveSegDraft(q?.id, nextTexts);
                        segEditIdxRef.current = -1;
                        setSegIdx(i); segIdxRef.current=i;
                        setTranscript(nextTexts[i]||"");
                        setTranscriptItems(splitToItems(nextTexts[i]||""));
                        window._streamingTranscript=nextTexts[i]||null;
                        setRecogError(null);
                      }}
                      style={{display:"flex",gap:8,alignItems:"flex-start",padding:"7px 10px",borderRadius:9,
                        background:cur?"var(--p-red-50-a12)":"var(--p-white-100-a03)",
                        border:`1px solid ${cur?"var(--p-red-50-a45)":"var(--p-white-100-a08)"}`,
                        cursor:(!isRec&&!isRecognizing&&i!==segIdx)?"pointer":"default",transition:"all 0.2s"}}>
                      <span style={{fontSize:13,flexShrink:0,lineHeight:"18px"}}>{done?"✅":(cur?"🎤":"○")}</span>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontSize:12.5,fontWeight:cur?700:500,color:cur?"var(--p-white-100)":"var(--p-white-100-a62)",lineHeight:1.45}}>
                          {'①②③④⑤⑥'[i]} {ask}
                        </div>
                        {(done||(cur&&transcript)) && (
                          <div style={{fontSize:11,color:"var(--p-white-100-a45)",marginTop:3,lineHeight:1.5,whiteSpace:"pre-wrap"}}>
                            {done || transcript}
                          </div>
                        )}
                      </div>
                      {cur && !done && <span style={{fontSize:11,color:"var(--p-white-100-a40)",flexShrink:0,lineHeight:"18px"}}>{isRec?"录音中":isRecognizing?"识别中":""}</span>}
                    </div>
                  );
                })}
                <div style={{fontSize:11,color:"var(--p-white-100-a35)",textAlign:"center",marginTop:1,lineHeight:1.5}}>
                  按 ①②③ 依次口述，说完一问自动进入下一问；点任意一问可回去重录
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── 底部操作区 ── */}
        {phase !== "feedback" ? (
          <div style={{padding:"10px 16px 16px",display:"flex",flexDirection:"column",gap:10}}>
            {/* 录音/识别/结果区 */}
            <div style={{background:"var(--p-white-100-a04)",border:"1px solid var(--p-white-100-a08)",borderRadius:10,padding:"10px 14px",minHeight:90,display:"flex",flexDirection:"column",justifyContent:"center"}}>
              {recogError ? (
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,padding:"8px 0"}}>
                  <span style={{fontSize:18}}>⚠️</span>
                  <span style={{fontSize:12,color:"var(--p-red-71)",fontWeight:700,textAlign:"center",lineHeight:1.5}}>{recogError}</span>
                  <textarea
                    placeholder="语音识别失败，请在此手动输入答案…"
                    rows={4}
                    style={{width:"100%",boxSizing:"border-box",background:"var(--p-white-100-a07)",border:"1px solid var(--p-white-100-a20)",borderRadius:8,color:"var(--text-on-media)",fontSize:14,padding:"8px 10px",resize:"none",fontFamily:"inherit",lineHeight:1.6,outline:"none"}}
                    onChange={e=>{
                      const val=e.target.value;
                      setTranscript(val);
                      setTranscriptItems(val.trim()?splitToItems(val):[]);
                      // 分段作答：手动输入立刻落进当前问的格子，并标记「用户正在手输」——
                      // 之后若有一路二次识别迟到返回，不许覆盖他的输入（2026-12-09 张勋）
                      if(segAsksRef.current?.length >= 2){
                        const k = segIdxRef.current;
                        const a = [...segTextsRef.current]; a[k] = val;
                        setSegTexts(a); segTextsRef.current = a;
                        saveSegDraft(q?.id, a);
                        segEditIdxRef.current = k;
                      }
                      if(val.trim()) setRecogError(null);
                    }}
                  />
                  <span style={{fontSize:11,color:"var(--p-white-100-a35)"}}>输入后点击右侧提交按钮完成作答</span>
                </div>
              ) : isRec ? (
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,padding:"10px 0"}}>
                  <div style={{display:"flex",gap:3,alignItems:"flex-end",height:40}}>
                    {[10,22,34,28,40,32,18,36,26,14].map((h,i)=>(
                      <div key={i} style={{width:4,borderRadius:3,background:"var(--green)",animation:`wave 0.5s ease-in-out ${i*0.07}s infinite alternate`,height:h}}/>
                    ))}
                  </div>
                  <span style={{fontSize:11,color:"var(--green)",letterSpacing:1.5,fontWeight:600}}>录音中，请自然说话…</span>
                </div>
              ) : isRecognizing ? (
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,padding:"10px 0"}}>
                  <div className="spinner" style={{width:22,height:22}}/>
                  <span style={{fontSize:11,color:"var(--amber)",letterSpacing:1.5,fontWeight:600}}>正在识别…</span>
                </div>
              ) : transcriptItems.length > 0 ? (
                <div>
                  <div style={{fontSize:11,color:"var(--p-white-100-a35)",letterSpacing:2,marginBottom:4}}>语音识别结果（仅供参考）</div>
                  <div style={{fontSize:11,color:"var(--p-green-45-a70)",marginBottom:7,lineHeight:1.4}}>✓ AI按语义理解评分，识别有误差属正常，不影响最终得分</div>
                  {transcriptItems.map((item,idx)=>(
                    <div key={idx} style={{display:"flex",alignItems:"flex-start",gap:7,padding:"5px 0",borderBottom:idx<transcriptItems.length-1?"1px solid var(--p-white-100-a06)":"none"}}>
                      <span style={{fontSize:15,color:"var(--p-amber-69)",flexShrink:0,lineHeight:1.55,userSelect:"none"}}>{CIRCLE_NUMS[idx]||`${idx+1}.`}</span>
                      {editingIdx===idx ? (
                        <textarea
                          autoFocus
                          defaultValue={item}
                          onBlur={e=>{
                            const val=e.target.value.trim();
                            const ni=[...transcriptItems]; ni[idx]=val||item;
                            const newT=ni.join('');
                            setTranscriptItems(ni); setTranscript(newT); setEditingIdx(-1);
                            // 文本变了则重新预热
                            if(newT!==scoreCacheRef.current?.transcript && q?.id) {
                              const p2=apiJson("/api/score",{method:"POST",body:JSON.stringify({questionId:q.id,answer:newT})}).catch(()=>null);
                              scoreCacheRef.current={promise:p2,transcript:newT,result:null};
                              p2.then(r=>{if(scoreCacheRef.current?.transcript===newT)scoreCacheRef.current.result=r;});
                            }
                          }}
                          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.target.blur();}}}
                          onCopy={e=>e.preventDefault()}
                          onPaste={e=>e.preventDefault()}
                          onCut={e=>e.preventDefault()}
                          style={{flex:1,background:"var(--p-blue-60-a10)",border:"1px solid var(--p-blue-60-a40)",borderRadius:4,color:"var(--p-white-100-a90)",fontSize:14,lineHeight:1.6,padding:"2px 6px",fontFamily:"inherit",resize:"none",outline:"none",minHeight:36,WebkitAppearance:"none"}}
                        />
                      ) : (
                        <span
                          onClick={()=>setEditingIdx(idx)}
                          style={{flex:1,fontSize:14,color:"var(--p-white-100-a82)",lineHeight:1.6,cursor:"pointer",borderRadius:4,padding:"1px 4px"}}
                        >{item}</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{display:"flex",flexDirection:"column",gap:6,padding:"6px 0"}}>
                  <div style={{color:"var(--p-white-100-a20)",fontSize:14,textAlign:"center"}}>
                    {phase==="intro"?"题目朗读中，稍候…":"点击下方录音按钮开始作答"}
                  </div>
                  {phase!=="intro"&&<div style={{display:"flex",flexDirection:"column",gap:4,background:"var(--p-green-45-a05)",border:"1px solid var(--p-green-45-a15)",borderRadius:8,padding:"8px 12px"}}>
                    {[
                      ["🎙️","手机靠近嘴巴 20–30cm，声音清晰"],
                      ["🔇","尽量减少周围噪音，背对风口"],
                      ["🗣️","语速放慢，说完整句子再停顿"],
                    ].map(([icon,tip])=>(
                      <div key={tip} style={{display:"flex",gap:7,alignItems:"center"}}>
                        <span style={{fontSize:13,flexShrink:0}}>{icon}</span>
                        <span style={{fontSize:11,color:"var(--p-white-100-a40)",lineHeight:1.4}}>{tip}</span>
                      </div>
                    ))}
                  </div>}
                </div>
              )}
            </div>

            {/* ★ 三角按钮区：纠正 / PTT / 提交 */}
            <div style={{display:"flex",alignItems:"flex-end",justifyContent:"space-between",padding:"0 8px",gap:12}}>
              {/* 左：重录 */}
              <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:5,flex:1}}>
                <button
                  onClick={()=>{
                    if(isRec) stopRec();
                    setTranscript(""); setTranscriptItems([]); setEditingIdx(-1);
                    window._streamingTranscript=null; scoreCacheRef.current=null;
                    segEditIdxRef.current = -1;
                    // 分段作答：重录只清当前这一问，已说完的其他问保留
                    if(segAsksRef.current?.length>=2){
                      setSegTexts(prev=>{ const a=[...prev]; a[segIdxRef.current]=''; segTextsRef.current=a; return a; });
                    }
                  }}
                  disabled={(!transcript&&transcriptItems.length===0)||isRecognizing||phase==="intro"||phase==="processing"}
                  style={{width:64,height:64,borderRadius:"50%",background:"var(--p-white-100-a06)",border:"2px solid var(--p-white-100-a15)",cursor:(transcript||transcriptItems.length>0)&&!isRecognizing&&phase!=="intro"&&phase!=="processing"?"pointer":"not-allowed",display:"flex",alignItems:"center",justifyContent:"center",opacity:(transcript||transcriptItems.length>0)&&!isRecognizing?1:0.3,transition:"all 0.2s"}}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--p-white-100-a60)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.96"/></svg>
                </button>
                <span style={{fontSize:12,fontWeight:600,color:"var(--p-white-100-a35)",letterSpacing:1}}>重录</span>
              </div>

              {/* 中：PTT 主按钮 */}
              <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:5}}>
                <button
                  onClick={e=>{
                    e.preventDefault();
                    e.stopPropagation();
                    if(phase==="intro"||phase==="processing"||isRecognizing) return;
                    if(isRec){ stopRec(); } else { startRec(); }
                  }}
                  disabled={phase==="intro"||phase==="processing"}
                  style={{width:96,height:96,borderRadius:"50%",background:isRec?"linear-gradient(135deg,var(--p-red-50),var(--p-red-39))":isRecognizing?"var(--p-blue-27-h217)":"linear-gradient(135deg,var(--p-green-24),var(--green))",border:isRec?"3px solid var(--p-red-50-a50)":isRecognizing?"3px solid var(--p-white-100-a10)":"3px solid var(--p-green-45-a40)",cursor:(phase==="intro"||phase==="processing")?"not-allowed":"pointer",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:3,boxShadow:isRec?"0 0 0 10px var(--p-red-50-a15),0 0 0 20px var(--p-red-50-a07),0 8px 24px var(--p-red-50-a40)":"0 0 0 8px var(--p-green-45-a08),0 6px 20px var(--p-green-45-a25)",transition:"all 0.15s",userSelect:"none",WebkitUserSelect:"none",animation:isRec?"micPulse 1.5s ease-out infinite":"none",touchAction:"none",WebkitTouchCallout:"none"}}>
                  {isRecognizing
                    ? <div style={{width:8,height:8,borderRadius:"50%",background:"var(--amber)",animation:"blink 0.8s step-end infinite"}}/>
                    : isRec
                    ? <svg width="26" height="26" viewBox="0 0 24 24" fill="white"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>
                    : <svg width="26" height="26" viewBox="0 0 24 24" fill="white"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>
                  }
                  <span style={{fontSize:13,fontWeight:700,color:"var(--p-white-100-a95)",letterSpacing:1,lineHeight:1,maxWidth:68,textAlign:"center",display:"block"}}>{isRec?"点击停止":isRecognizing?"识别中":"点击录音"}</span>
                </button>
                <span style={{fontSize:12,fontWeight:600,color:isRec?"var(--p-red-50)":isRecognizing?"var(--amber)":"var(--p-white-100-a35)",letterSpacing:1.5}}>{isRec?"录音中…":isRecognizing?"识别中…":"语音输入"}</span>
              </div>

              {/* 右：提交 */}
              <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:5,flex:1}}>
                <button
                  onClick={submitWithConfirm}
                  disabled={!submitReady}
                  style={{width:64,height:64,borderRadius:"50%",background:submitReady?"linear-gradient(135deg,var(--p-navy-25),var(--blue))":"var(--p-white-100-a06)",border:`2px solid ${submitReady?"var(--p-blue-60-a60)":"var(--p-white-100-a10)"}`,cursor:submitReady?"pointer":"not-allowed",display:"flex",alignItems:"center",justifyContent:"center",opacity:submitReady?1:0.3,transition:"all 0.2s",boxShadow:submitReady?"0 4px 16px var(--p-blue-60-a30)":"none"}}>
                  {phase==="processing"
                    ? <div style={{width:8,height:8,borderRadius:"50%",background:"var(--text-on-media)",animation:"blink 0.8s step-end infinite"}}/>
                    : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  }
                </button>
                <span style={{fontSize:12,fontWeight:600,color:submitReady?"var(--p-white-100-a50)":"var(--p-white-100-a20)",letterSpacing:1}}>{phase==="processing"?"分析中":"提交"}</span>
              </div>
            </div>

                        {/* 积分条 */}
            <div style={{display:"flex",justifyContent:"space-around",background:"var(--p-white-100-a04)",border:"1px solid var(--p-white-100-a07)",borderRadius:10,padding:"10px 0"}}>
              {[["本题分值","+10"],["今日积分","--"],["班组排名","--"]].map(([lbl,val],i)=>(
                <div key={i} style={{textAlign:"center",flex:1,borderRight:i<2?"1px solid var(--p-white-100-a08)":"none"}}>
                  <div style={{fontSize:18,fontWeight:700,color:"var(--p-amber-69)",lineHeight:1,marginBottom:3}}>{val}</div>
                  <div style={{fontSize:11,color:"var(--p-white-100-a40)",letterSpacing:1.5}}>{lbl}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          // 反馈页
          aiRes && (<QuizFeedback
            aiRes={aiRes}
            q={q}
            transcript={transcript}
            onNext={next}
            isLast={qi+1>=questions.length}
          />)
        )}
      </div>

      {phase==="processing"&&<div style={{position:"fixed",inset:0,background:"var(--p-black-00-a75)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",zIndex:100}}><div className="spinner"/><div style={{color:"var(--p-white-100-a50)",marginTop:12,fontSize:14}}>AI 分析中…</div></div>}

      {showSubmitConfirm&&<AppModal icon="📝" title="准备提交" body={"确认提交当前语音作答？\nAI将按语义理解评分，\n识别文字有偏差不影响得分。"} buttons={[{label:"再想想",onClick:()=>setShowSubmitConfirm(false)},{label:"提交",onClick:()=>{setShowSubmitConfirm(false);submit();},primary:true}]}/>}
      {showBackConfirm&&<AppModal icon="⚠️" title="确认返回？" body={"本题尚未完成作答，\n返回将记零分并结束本次答题。"} buttons={[{label:"继续答题",onClick:()=>setShowBackConfirm(false)},{label:"记零分返回",onClick:()=>{setShowBackConfirm(false);goBack();},danger:true}]}/>}
      {showTabWarn&&<AppModal icon="👀" title={`检测到切屏 ${tabSwitchCount} 次`} body="请专注答题，切屏次数已被记录。" buttons={[{label:"我知道了",onClick:()=>setShowTabWarn(false),primary:true}]}/>}
      {finishWarn&&<AppModal icon="⚠️" title="交卷未完成" body={finishWarn} buttons={[{label:"返回首页",onClick:()=>{setFinishWarn(null);onBack?.();}},{label:"重试",primary:true,onClick:async()=>{setFinishWarn(null);await finishAndGo();}}]}/>}
    </div>
  );
}

export default QuizScreen;
