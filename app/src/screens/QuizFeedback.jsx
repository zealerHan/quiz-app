import { Badge } from "../shared.jsx";
import { splitToItems, hasOverlap, CIRCLE_NUMS } from "./quizText.js";

/* ─── 答题反馈面板（2026-11-29 从 QuizScreen 抽出）─────────────────────
 *
 * 纯展示组件，零 state 写入 —— 只接收 4 个入参：
 *   aiRes        AI 评分结果（score / level / comment / correct_points / order_errors / missing_points）
 *   q            当前题目（用 reference 标准答案做对比）
 *   transcript   语音识别原文（aiRes.transcript 缺失时兜底）
 *   onNext       点「下一题 / 查看总结」的回调
 *   isLast       是否是最后一题（决定按钮文案）
 *
 * 抽出的理由：QuizScreen 952 行里渲染占 85%，其中这块 56 行的对比列表
 * 与录音逻辑完全无关，留在主文件里只是稀释可读性。
 * 注意：这里的列表化对比逻辑（splitToItems / hasOverlap 染色）不能改，
 * 它决定「说对了哪些点、漏了哪些点、顺序对不对」，属于业务核心。
 * ──────────────────────────────────────────────────────────────────── */



export default function QuizFeedback({ aiRes, q, transcript, onNext, isLast }) {
  return (
          <div style={{padding:"12px 20px 20px",animation:"slideUp 0.3s ease"}}>
            <div style={{background:"var(--p-navy-04-a90)",backdropFilter:"blur(16px)",border:"1px solid var(--p-white-100-a10)",borderRadius:12,padding:"16px"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
                <div style={{fontSize:36,fontWeight:900,color:"var(--text-on-media)"}}>{aiRes.score}<span style={{fontSize:13,color:"var(--p-white-100-a40)",fontWeight:400}}> 分</span></div>
                <Badge label={aiRes.level} color={aiRes.level==="优秀"?"var(--green)":aiRes.level==="合格"?"var(--amber)":"var(--red)"}/>
              </div>
              <p style={{fontSize:13,color:"var(--p-white-100-a75)",marginBottom:10,lineHeight:1.7}}>{aiRes.summary}</p>
              {/* 标准答案 — 列表化 */}
              {(()=>{const refItems=splitToItems(q.reference||'');return(
              <div style={{marginBottom:10,padding:"10px 12px",background:"var(--p-green-45-a08)",border:"1px solid var(--p-green-45-a25)",borderRadius:6}}>
                <div style={{fontSize:11,color:"var(--green)",letterSpacing:1,marginBottom:7,fontWeight:600}}>📋 标准答案</div>
                {refItems.length>0?refItems.map((item,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"4px 0",borderBottom:i<refItems.length-1?"1px solid var(--p-green-45-a10)":"none"}}>
                    <span style={{fontSize:14,fontWeight:700,color:"var(--green)",flexShrink:0,minWidth:22,lineHeight:1.6}}>{i+1}.</span>
                    <span style={{fontSize:14,color:"var(--p-white-100-a88)",lineHeight:1.6}}>{item}</span>
                  </div>
                )):<div style={{fontSize:14,color:"var(--p-white-100-a70)"}}>{q.reference}</div>}
              </div>
              );})()}
              {/* 用户作答 — 列表化 + 染色 */}
              {(()=>{
                const uItems=splitToItems(aiRes.transcript||transcript||'');
                const cp=aiRes.correct_points||[], op=aiRes.order_errors||[], mp=aiRes.missing_points||[];
                return(
                <div style={{marginBottom:10,padding:"10px 12px",background:"var(--p-blue-60-a08)",border:"1px solid var(--p-blue-60-a25)",borderRadius:6}}>
                  <div style={{fontSize:11,color:"var(--blue)",letterSpacing:1,marginBottom:7,fontWeight:600}}>🎙 您的作答</div>
                  {uItems.length===0&&<div style={{fontSize:14,color:"var(--p-white-100-a35)"}}>（未识别到内容）</div>}
                  {uItems.map((item,i)=>{
                    const isCorrect=hasOverlap(item,cp);
                    const isOrder=!isCorrect&&hasOverlap(item,op);
                    const clr=isCorrect?"var(--green)":isOrder?"var(--amber)":"var(--p-white-100-a78)";
                    return(
                      <div key={i} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"4px 0",borderBottom:i<uItems.length-1?"1px solid var(--p-blue-60-a10)":"none"}}>
                        <span style={{fontSize:14,fontWeight:700,color:clr,flexShrink:0,minWidth:22,lineHeight:1.6}}>{CIRCLE_NUMS[i]||`${i+1}.`}</span>
                        <span style={{flex:1,fontSize:14,color:clr,lineHeight:1.6}}>
                          {item}
                          {isOrder&&<span style={{fontSize:11,color:"var(--amber)",marginLeft:6,opacity:0.85}}>→ 顺序有误</span>}
                        </span>
                      </div>
                    );
                  })}
                  {mp.map((p,i)=>(
                    <div key={`m${i}`} style={{display:"flex",alignItems:"flex-start",gap:8,padding:"5px 4px",marginTop:3,background:"var(--p-red-60-a08)",borderRadius:4}}>
                      <span style={{fontSize:14,color:"var(--red)",flexShrink:0,lineHeight:1.6}}>✗</span>
                      <span style={{fontSize:14,color:"var(--p-red-60-a85)",lineHeight:1.6}}>未提及：{p}</span>
                    </div>
                  ))}
                </div>
                );
              })()}
              <div style={{fontSize:12,color:"var(--p-white-100-a50)",lineHeight:1.6,marginBottom:6}}>{aiRes.suggestion}</div>
              <div style={{fontSize:12,color:"var(--p-amber-69)",fontStyle:"italic",marginBottom:14}}>「{aiRes.encouragement}」</div>
              <div style={{height:16}}></div>
              <button onClick={onNext} style={{width:"100%",padding:"15px",borderRadius:8,border:"none",background:"linear-gradient(135deg,var(--p-red-50),var(--p-red-39))",color:"white",fontFamily:"inherit",fontSize:14,fontWeight:700,letterSpacing:2,cursor:"pointer",boxShadow:"0 4px 16px var(--p-red-50-a35)",marginBottom:24}}>
                {isLast?"查看总结 →":"下一题 →"}
              </button>
            </div>
          </div>
  );
}
