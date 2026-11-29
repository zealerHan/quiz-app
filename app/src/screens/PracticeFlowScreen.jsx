import { useState, useEffect } from "react";
import { api, apiJson } from "../shared.jsx";

// ─── 练习流（dispatcher：按题型分发到 选择 / 判断 / 填空）─────────────────
// 简答题不在这里处理，由外层路由到 QuizScreen 语音模式
const MANUAL_TYPES = new Set(['choice_single','choice_multi','true_false','fill_blank']);
function PracticeFlowScreen({ user, mode, bankId, onBack, onHome }) {
  const [allQuestions, setAllQuestions] = useState([]); // 服务端返回的全部
  const [questions, setQuestions] = useState([]); // 仅手动答题类型
  const [skippedCount, setSkippedCount] = useState(0); // 简答题被跳过的数量
  const [sessionId, setSessionId] = useState(null);
  const [qi, setQi] = useState(0);
  const [phase, setPhase] = useState('loading'); // loading | answering | showing | done | error | empty
  const [selected, setSelected] = useState([]); // 选择题：[letter,...]
  const [textInput, setTextInput] = useState(''); // 填空题：用户输入
  const [results, setResults] = useState([]);
  const [points, setPoints] = useState(null);
  const [showBackConfirm, setShowBackConfirm] = useState(false);

  useEffect(() => {
    const bankParam = bankId ? `&bank_id=${bankId}` : '';
    const qUrl = mode === 'practice_random' ? `/api/practice/questions?mode=random&count=3${bankParam}`
               : mode === 'practice_random_all' ? `/api/practice/questions?mode=random_all${bankParam}`
               : `/api/practice/questions?mode=sequential${bankParam}`;
    Promise.all([
      apiJson(qUrl),
      api('/api/session/start', {method:'POST', body: JSON.stringify({staffId: user.staffId, staffName: user.name, isPractice: true})}).then(async r => { const d=await r.json(); if(!r.ok) throw new Error(d.error||'启动失败'); return d; }),
    ]).then(([qd, sd]) => {
      const all = qd.questions || [];
      // 把没标 type 的当 choice_single（前提：有 options）；其他无 options 当 short_answer
      const decorated = all.map(q => ({ ...q, type: q.type || (q.options ? 'choice_single' : 'short_answer') }));
      const manual = decorated.filter(q => MANUAL_TYPES.has(q.type));
      const skipped = decorated.length - manual.length;
      setAllQuestions(decorated);
      setQuestions(manual);
      setSkippedCount(skipped);
      if (manual.length === 0) { setPhase('empty'); return; }
      setSessionId(sd.sessionId);
      setPhase('answering');
    }).catch(() => setPhase('error'));
  }, []);

  const q = questions[qi];
  const opts = (() => {
    if (!q?.options) return {};
    try { return typeof q.options === 'string' ? JSON.parse(q.options) : q.options; } catch { return {}; }
  })();
  const refRaw = String(q?.reference || '').trim();
  const correctLetters = refRaw.toUpperCase().replace(/[^A-F]/g,'');
  const isMulti = q?.type === 'choice_multi' || correctLetters.length > 1;
  const isChoiceLike = q?.type === 'choice_single' || q?.type === 'choice_multi' || q?.type === 'true_false';
  const isFillBlank = q?.type === 'fill_blank';

  // 填空答案归一化：去空格、统一中英标点、转小写
  const normalizeFill = (s) => String(s||'').trim().toLowerCase()
    .replace(/[，。！？、；：""''（）()【】《》\s]+/g,'');
  const fillCorrectVariants = (() => {
    if (!isFillBlank) return [];
    // 参考答案中含 ;/；/、/| 视为多种可接受写法
    return refRaw.split(/[;；、|]/).map(normalizeFill).filter(Boolean);
  })();

  const submitAnswer = async (payload) => {
    // payload: 选择题 = letters array; 填空 = string
    let userAns, isCorrect;
    if (isChoiceLike) {
      userAns = [...payload].sort().join('');
      isCorrect = userAns === correctLetters;
    } else if (isFillBlank) {
      userAns = String(payload || '').trim();
      const u = normalizeFill(userAns);
      isCorrect = fillCorrectVariants.some(v => v === u);
    } else {
      userAns = String(payload || ''); isCorrect = false;
    }
    try {
      await api(`/api/session/${sessionId}/answer`, {
        method: 'POST', keepalive: true,
        body: JSON.stringify({
          staffId: user.staffId, staffName: user.name,
          questionId: q.id, questionText: q.text, category: q.category,
          answerText: userAns, score: isCorrect?100:0, level: isCorrect?'优秀':'需加强',
          summary: isCorrect?'答对':'答错',
          correctPoints: [isChoiceLike ? correctLetters : refRaw],
          missingPoints: isCorrect?[]:[isChoiceLike ? correctLetters : refRaw],
          suggestion: '', scoreMethod: q.type,
        }),
      });
    } catch {}
    setResults(prev => [...prev, { id: q.id, text: q.text, options: opts, userAnswer: userAns, correct: isChoiceLike ? correctLetters : refRaw, isCorrect, category: q.category, type: q.type }]);
    setPhase('showing');
  };

  const handleSelect = (letter) => {
    if (phase !== 'answering') return;
    if (isMulti) {
      setSelected(prev => prev.includes(letter) ? prev.filter(l => l !== letter) : [...prev, letter]);
    } else {
      setSelected([letter]);
      submitAnswer([letter]);
    }
  };

  const handleNext = async () => {
    if (qi < questions.length - 1) {
      setQi(qi + 1);
      setSelected([]);
      setTextInput('');
      setPhase('answering');
    } else {
      const correctCount = results.filter(r => r.isCorrect).length;
      const totalScore = Math.round(correctCount / results.length * 100);
      const expectedQuestionIds = questions.map(x=>x.id);
      const postItem = async (item) => {
        const payload = {staffId:user.staffId,staffName:user.name,questionId:item.id,questionText:item.text,category:item.category,
          answerText:item.userAnswer,score:item.isCorrect?100:0,level:item.isCorrect?'优秀':'需加强',summary:item.isCorrect?'答对':'答错',
          correctPoints:[],missingPoints:[],suggestion:'',scoreMethod:item.type};
        try { await api(`/api/session/${sessionId}/answer`,{method:'POST',keepalive:true,body:JSON.stringify(payload)}); } catch {}
      };
      try {
        let d = await (await api(`/api/session/${sessionId}/finish`, {method:'POST', keepalive:true, body: JSON.stringify({totalScore, tabSwitchCount: 0, expectedQuestionIds})})).json();
        // 服务端校验缺题 → 补传后再交一次（防半截记录）
        if (d?.needsRetry && Array.isArray(d.missingIds)) {
          for (const qid of d.missingIds) { const item = results.find(x=>x.id===qid); if (item) await postItem(item); }
          d = await (await api(`/api/session/${sessionId}/finish`, {method:'POST', body: JSON.stringify({totalScore, tabSwitchCount: 0, expectedQuestionIds})})).json();
        }
        setPoints(d?.points ?? null);
      } catch {}
      setPhase('done');
    }
  };

  // 加载中
  if (phase === 'loading') {
    return (
      <div className="screen" style={{padding:20,display:'flex',alignItems:'center',justifyContent:'center'}}>
        <div style={{textAlign:'center',color:'var(--muted)'}}>
          <div className="spinner" style={{margin:'0 auto 12px'}}/>
          加载中…
        </div>
      </div>
    );
  }
  if (phase === 'error' || phase === 'empty') {
    return (
      <div className="screen" style={{padding:20}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}>
          <button onClick={onBack} style={{background:'none',border:'none',color:'var(--blue)',fontSize:22,cursor:'pointer'}}>←</button>
          <span style={{fontSize:16,fontWeight:700,color:'var(--text)'}}>练习</span>
        </div>
        <div style={{color:'var(--red)',marginTop:40,textAlign:'center',lineHeight:1.6}}>
          {phase==='empty'
            ? (skippedCount > 0
                ? `该题库 ${skippedCount} 道题全部是简答题\n请回到练习页通过"应急抽问"或语音模式练习`
                : '该题库暂无可手动答题的题目')
            : '加载失败，请稍后重试'}
        </div>
      </div>
    );
  }

  // 完成总结页
  if (phase === 'done') {
    const correctCount = results.filter(r => r.isCorrect).length;
    const score = Math.round(correctCount / results.length * 100);
    return (
      <div className="screen" style={{padding:'16px'}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}>
          <button onClick={onHome} style={{background:'none',border:'none',color:'var(--blue)',fontSize:22,cursor:'pointer'}}>←</button>
          <span style={{fontSize:16,fontWeight:700,color:'var(--text)'}}>练习完成</span>
        </div>
        <div style={{textAlign:'center',padding:'28px 16px',background:'linear-gradient(135deg,var(--task-start),var(--task-end))',borderRadius:14,marginBottom:16}}>
          <div style={{fontSize:12,color:'var(--muted)',marginBottom:6}}>得分</div>
          <div style={{fontSize:48,fontWeight:900,color:score>=80?'var(--green)':score>=60?'var(--amber)':'var(--red)',lineHeight:1}}>{score}</div>
          <div style={{fontSize:13,color:'var(--muted)',marginTop:10}}>共 {results.length} 题 · 答对 {correctCount} 题 · 答错 {results.length-correctCount} 题</div>
          {skippedCount > 0 && <div style={{fontSize:11,color:'var(--p-amber-50-a80)',marginTop:6}}>另有 {skippedCount} 道简答题已跳过（需语音模式）</div>}
          {points?.practiceBonus > 0 && <div style={{fontSize:12,color:'var(--amber)',marginTop:8}}>本次练习 +{points.practiceBonus} 分（本月 {points.practiceUsed}/{points.practiceMax}）</div>}
        </div>

        <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,marginBottom:8,fontWeight:600}}>错题回顾</div>
        {results.filter(r => !r.isCorrect).length === 0 && (
          <div style={{textAlign:'center',color:'var(--green)',padding:20}}>🎉 全部答对！</div>
        )}
        {results.filter(r => !r.isCorrect).map((r, i) => (
          <div key={i} style={{background:'var(--p-red-60-a06)',border:'1px solid var(--p-red-60-a20)',borderRadius:10,padding:'12px 14px',marginBottom:10}}>
            <div style={{fontSize:13,color:'var(--text)',marginBottom:8,lineHeight:1.5}}>{r.text}</div>
            {r.type === 'fill_blank' ? (
              <div style={{fontSize:12,color:'var(--muted)',lineHeight:1.7}}>
                <div>你的答案：<span style={{color:'var(--red)'}}>{r.userAnswer || '(未填)'}</span></div>
                <div>正确答案：<span style={{color:'var(--green)'}}>{r.correct}</span></div>
              </div>
            ) : (
              ['A','B','C','D','E','F'].filter(l => r.options[l]).map(l => (
                <div key={l} style={{fontSize:12,color:r.correct.includes(l)?'var(--green)':(r.userAnswer.includes(l)?'var(--red)':'var(--muted)'),padding:'3px 0'}}>
                  <span style={{fontWeight:700,marginRight:6}}>{l}.</span>{r.options[l]}
                  {r.correct.includes(l) && <span style={{marginLeft:6,fontSize:11}}>✓ 正确</span>}
                  {r.userAnswer.includes(l) && !r.correct.includes(l) && <span style={{marginLeft:6,fontSize:11}}>✗ 你的选择</span>}
                </div>
              ))
            )}
          </div>
        ))}

        <button onClick={onBack} style={{width:'100%',padding:'12px',marginTop:16,borderRadius:10,border:'1px solid var(--p-blue-60-a40)',background:'var(--p-blue-60-a10)',color:'var(--p-blue-68)',fontSize:14,fontWeight:700,cursor:'pointer'}}>再练一次</button>
        <button onClick={onHome} style={{width:'100%',padding:'12px',marginTop:8,borderRadius:10,border:'none',background:'linear-gradient(135deg,var(--blue),var(--p-blue-40))',color:'var(--text)',fontSize:14,fontWeight:700,cursor:'pointer'}}>返回首页</button>
      </div>
    );
  }

  // 答题中
  const last = results[results.length-1];
  const TYPE_BADGE = { choice_single:{label:'单选',color:'var(--p-blue-68)'}, choice_multi:{label:'多选',color:'var(--amber)'}, true_false:{label:'判断',color:'var(--p-indigo-76)'}, fill_blank:{label:'填空',color:'var(--green)'} };
  const badge = TYPE_BADGE[q?.type];
  return (
    <div className="screen" style={{padding:'16px'}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:14}}>
        <button onClick={() => setShowBackConfirm(true)} style={{background:'none',border:'none',color:'var(--blue)',fontSize:22,cursor:'pointer'}}>←</button>
        <span style={{fontSize:16,fontWeight:700,color:'var(--text)'}}>练习</span>
      </div>

      {/* 进度 */}
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
        <span style={{fontSize:13,color:'var(--muted)'}}>第 {qi+1} / {questions.length} 题
          {badge && <span style={{marginLeft:8,color:badge.color,fontSize:11,background:badge.color+'22',border:`1px solid ${badge.color}55`,borderRadius:4,padding:'1px 6px'}}>{badge.label}</span>}
        </span>
        <span style={{fontSize:11,color:'var(--muted)'}}>{q.category || ''}</span>
      </div>
      <div style={{height:4,background:'var(--card-deep)',borderRadius:2,marginBottom:18,overflow:'hidden'}}>
        <div style={{height:'100%',width:`${(qi+(phase==='showing'?1:0))/questions.length*100}%`,background:'linear-gradient(90deg,var(--blue),var(--green))',transition:'width .3s'}}/>
      </div>

      {/* 题干 */}
      <div style={{fontSize:15,color:'var(--text)',lineHeight:1.6,marginBottom:18,padding:'14px 16px',background:'var(--card-deep)',border:'1px solid var(--border)',borderRadius:12}}>{q.text}</div>

      {/* 选择题/判断题：选项卡片 */}
      {isChoiceLike && ['A','B','C','D','E','F'].filter(l => opts[l]).map(letter => {
        const isSel = selected.includes(letter);
        const isCorrectOpt = correctLetters.includes(letter);
        const showFeedback = phase === 'showing';
        let bg='var(--card-deep)', border='var(--border)', letterColor='var(--muted)';
        if (showFeedback && isCorrectOpt) { bg='var(--p-green-45-a12)'; border='var(--green)'; letterColor='var(--green)'; }
        else if (showFeedback && isSel && !isCorrectOpt) { bg='var(--p-red-60-a12)'; border='var(--red)'; letterColor='var(--red)'; }
        else if (isSel) { bg='var(--p-blue-60-a12)'; border='var(--blue)'; letterColor='var(--p-blue-68)'; }
        return (
          <div key={letter} onClick={() => handleSelect(letter)}
            style={{
              padding:'12px 14px',background:bg,border:`1px solid ${border}`,borderRadius:10,marginBottom:8,
              cursor: phase==='answering' ? 'pointer' : 'default',
              display:'flex',gap:10,alignItems:'flex-start',transition:'all .15s',
            }}>
            <span style={{fontWeight:700,color:letterColor,minWidth:20,fontSize:15}}>{letter}</span>
            <span style={{flex:1,fontSize:14,color:'var(--text)',lineHeight:1.5}}>{opts[letter]}</span>
            {showFeedback && isCorrectOpt && <span style={{color:'var(--green)',fontSize:16,fontWeight:700}}>✓</span>}
            {showFeedback && isSel && !isCorrectOpt && <span style={{color:'var(--red)',fontSize:16,fontWeight:700}}>✗</span>}
          </div>
        );
      })}

      {/* 多选提交按钮 */}
      {phase==='answering' && isChoiceLike && isMulti && (
        <button onClick={() => submitAnswer(selected)} disabled={selected.length===0}
          style={{
            width:'100%',padding:'12px',marginTop:8,borderRadius:10,border:'none',
            background:selected.length>0?'linear-gradient(135deg,var(--blue),var(--p-blue-40))':'var(--p-blue-60-a15)',
            color:selected.length>0?'white':'var(--muted)',
            fontSize:14,fontWeight:700,cursor:selected.length>0?'pointer':'not-allowed',
          }}>提交</button>
      )}

      {/* 填空题：文本输入 */}
      {isFillBlank && (
        <div>
          <input type="text" value={textInput} onChange={e=>setTextInput(e.target.value)}
            disabled={phase!=='answering'}
            onKeyDown={e=>{if(e.key==='Enter' && phase==='answering' && textInput.trim()) submitAnswer(textInput);}}
            placeholder="请输入答案，按 Enter 或点击提交"
            style={{
              width:'100%',padding:'14px 16px',borderRadius:10,
              border:`1px solid ${phase==='showing' ? (last?.isCorrect?'var(--green)':'var(--red)') : 'var(--p-green-45-a40)'}`,
              background:'var(--p-black-00-a25)',color:'var(--text)',fontSize:15,marginBottom:10,
              outline:'none',
            }}/>
          {phase==='answering' && (
            <button onClick={()=>submitAnswer(textInput)} disabled={!textInput.trim()}
              style={{
                width:'100%',padding:'12px',borderRadius:10,border:'none',
                background:textInput.trim()?'linear-gradient(135deg,var(--green),var(--p-green-36))':'var(--p-green-45-a15)',
                color:textInput.trim()?'white':'var(--muted)',
                fontSize:14,fontWeight:700,cursor:textInput.trim()?'pointer':'not-allowed',
              }}>提交</button>
          )}
        </div>
      )}

      {/* 反馈 + 下一题 */}
      {phase==='showing' && last && (
        <>
          <div style={{padding:'12px 14px',background:last.isCorrect?'var(--p-green-45-a10)':'var(--p-red-60-a10)',border:`1px solid ${last.isCorrect?'var(--p-green-45-a30)':'var(--p-red-60-a30)'}`,borderRadius:10,marginTop:12,marginBottom:10}}>
            <div style={{fontSize:14,fontWeight:700,color:last.isCorrect?'var(--green)':'var(--red)',marginBottom:last.isCorrect?0:4}}>
              {last.isCorrect ? '✓ 答对了' : '✗ 答错了'}
            </div>
            {!last.isCorrect && (
              <div style={{fontSize:12,color:'var(--muted)'}}>
                {last.type === 'fill_blank'
                  ? <>正确答案：{last.correct} · 你的答案：{last.userAnswer || '(未填)'}</>
                  : <>正确答案：{last.correct} · 你的答案：{last.userAnswer || '(未选)'}</>}
              </div>
            )}
          </div>
          <button onClick={handleNext}
            style={{
              width:'100%',padding:'12px',borderRadius:10,border:'none',
              background:'linear-gradient(135deg,var(--blue),var(--p-blue-40))',color:'var(--text)',
              fontSize:14,fontWeight:700,cursor:'pointer',
            }}>{qi < questions.length-1 ? '下一题 →' : '完成练习'}</button>
        </>
      )}

      {/* 返回确认 */}
      {showBackConfirm && (
        <div onClick={() => setShowBackConfirm(false)} style={{position:'fixed',inset:0,background:'var(--p-black-00-a70)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:20}}>
          <div onClick={e => e.stopPropagation()} style={{background:'var(--input-bg)',border:'1px solid var(--border)',borderRadius:14,padding:20,maxWidth:340,width:'100%'}}>
            <div style={{fontSize:15,fontWeight:700,color:'var(--text)',marginBottom:8}}>退出练习？</div>
            <div style={{fontSize:13,color:'var(--muted)',marginBottom:16}}>本次进度将不保存</div>
            <div style={{display:'flex',gap:10}}>
              <button onClick={() => setShowBackConfirm(false)} style={{flex:1,padding:'10px',borderRadius:8,border:'1px solid var(--border)',background:'none',color:'var(--muted)',fontSize:13,cursor:'pointer'}}>继续答题</button>
              <button onClick={onBack} style={{flex:1,padding:'10px',borderRadius:8,border:'none',background:'var(--red)',color:'var(--text)',fontSize:13,fontWeight:700,cursor:'pointer'}}>确认退出</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PracticeFlowScreen;
