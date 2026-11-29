import { useState, useEffect } from "react";
import { api, apiJson } from "../shared.jsx";

// ─── 答题历史 ────────────────────────────────────────────────────────────────
function HistoryScreen({ user, onBack }) {
  const [sessions,setSessions]=useState([]);
  const [loading,setLoading]=useState(true);
  const [expanded,setExpanded]=useState({});
  useEffect(()=>{
    apiJson(`/api/me/${user.staffId}/sessions`).then(d=>{
      setSessions(d||[]);
      setLoading(false);
    }).catch(()=>setLoading(false));
  },[]);
  const toggle=(id)=>setExpanded(e=>({...e,[id]:!e[id]}));
  return (
    <div className="screen" style={{padding:'16px'}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16}}>
        <button onClick={onBack} style={{background:'none',border:'none',color:'var(--blue)',fontSize:22,cursor:'pointer',padding:'0 4px'}}>←</button>
        <span style={{fontSize:15,fontWeight:700,color:'var(--text)'}}>我的答题历史</span>
      </div>
      {loading&&<div style={{color:'var(--muted)',textAlign:'center',marginTop:40}}>加载中…</div>}
      {!loading&&sessions.length===0&&<div style={{color:'var(--muted)',textAlign:'center',marginTop:40,fontSize:13}}>暂无答题记录</div>}
      {sessions.map((s)=>{
        const avg=Math.round(s.total_score||0);
        const scoreCol=avg>=85?'var(--green)':avg>=60?'var(--amber)':'var(--red)';
        const perQ=Math.round(100/(s.q_count||3));
        const isOpen=!!expanded[s.id];
        return(
          <div key={s.id} className="card" style={{marginBottom:8,padding:0,overflow:'hidden'}}>
            <div onClick={()=>toggle(s.id)} style={{display:'flex',alignItems:'center',gap:10,padding:'12px 14px',cursor:'pointer'}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:12,color:'var(--muted)'}}>
                  {s.created_at?s.created_at.slice(5,10)+' '+s.created_at.slice(11,16):'--'}
                  {s.cycle_label&&<span style={{marginLeft:6,color:'var(--muted)'}}>{s.cycle_label}</span>}
                  {s.is_practice?<span style={{marginLeft:6,fontSize:11,color:'var(--amber)'}}>练习</span>:null}
                </div>
                <div style={{fontSize:11,color:'var(--muted)',marginTop:2}}>{s.q_count||0}题</div>
              </div>
              <span style={{fontSize:20,fontWeight:800,color:scoreCol,flexShrink:0}}>{avg}<span style={{fontSize:11,fontWeight:400,color:'var(--muted)'}}>分</span></span>
              <span style={{fontSize:14,color:'var(--muted)',flexShrink:0,transform:isOpen?'rotate(180deg)':'none',transition:'transform 0.2s'}}>⌄</span>
            </div>
            {isOpen&&(
              <div style={{borderTop:'1px solid var(--p-navy-22-a60)',padding:'8px 14px 12px'}}>
                {s.answers?.map((a,ai)=>{
                  const pts=Math.round(a.score/(s.q_count||3));
                  const ac=a.score>=99?'var(--green)':a.score>=67?'var(--amber)':'var(--red)';
                  return(
                    <div key={ai} style={{paddingTop:ai>0?10:4,borderTop:ai>0?'1px solid var(--p-navy-22-a40)':'none'}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}}>
                        <span style={{fontSize:11,color:'var(--muted)',flex:1,lineHeight:1.4}}>{ai+1}. {a.question_text}</span>
                        <span style={{fontSize:13,fontWeight:700,color:ac,flexShrink:0,marginLeft:8}}>{pts}<span style={{fontSize:11,color:'var(--muted)',fontWeight:400}}>/{perQ}</span></span>
                      </div>
                      <div style={{fontSize:11,color:'var(--muted)',lineHeight:1.5,paddingLeft:10}}>↳ {a.answer_text||'（无作答）'}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default HistoryScreen;
