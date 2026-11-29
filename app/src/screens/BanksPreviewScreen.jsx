import { useState, useEffect } from "react";
import { api, apiJson } from "../shared.jsx";

// ─── 题库预览 ────────────────────────────────────────────────────────────────
function BanksPreviewScreen({ onBack }) {
  const [banks,setBanks]=useState([]);
  const [questions,setQuestions]=useState([]);
  const [selBank,setSelBank]=useState(null);
  const [loading,setLoading]=useState(false);
  useEffect(()=>{
    apiJson('/api/banks').then(b=>{
      setBanks(b);
      const active=b.find(x=>x.is_active);
      if(active){setSelBank(active.id);fetchQ(active.id);}
    }).catch(()=>{});
  },[]);
  const fetchQ=(bankId)=>{
    setLoading(true);
    apiJson(`/api/questions?bank_id=${bankId}&limit=100`).then(d=>{
      setQuestions(d||[]);
      setLoading(false);
    }).catch(()=>setLoading(false));
  };
  return (
    <div className="screen" style={{padding:'16px'}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:16}}>
        <button onClick={onBack} style={{background:'none',border:'none',color:'var(--blue)',fontSize:22,cursor:'pointer',padding:'0 4px'}}>←</button>
        <span style={{fontSize:15,fontWeight:700,color:'var(--text)'}}>题库预览</span>
      </div>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:14}}>
        {banks.map(b=>(
          <button key={b.id} onClick={()=>{setSelBank(b.id);fetchQ(b.id);}}
            style={{padding:'6px 14px',borderRadius:20,border:'none',background:selBank===b.id?'var(--blue)':'var(--border)',color:'var(--text)',fontSize:12,cursor:'pointer',fontWeight:selBank===b.id?700:400}}>
            {b.name}{b.is_active?' ✓':''}
          </button>
        ))}
      </div>
      {loading&&<div style={{color:'var(--muted)',textAlign:'center',marginTop:40}}>加载中…</div>}
      {!loading&&questions.length===0&&<div style={{color:'var(--muted)',textAlign:'center',marginTop:40,fontSize:13}}>该题库暂无题目</div>}
      {questions.map((q,i)=>(
        <div key={i} className="card" style={{marginBottom:10,padding:'12px 14px'}}>
          <div style={{display:'flex',gap:8,marginBottom:6}}>
            <span style={{fontSize:11,color:'var(--muted)',background:'var(--border)',padding:'2px 8px',borderRadius:10}}>{q.category||'--'}</span>
            <span style={{fontSize:11,color:'var(--muted)'}}>难度 {q.difficulty||'--'}</span>
          </div>
          <div style={{fontSize:13,color:'var(--muted)',lineHeight:1.6,marginBottom:6}}>{q.text||q.question_text}</div>
          {q.reference&&<div style={{fontSize:11,color:'var(--muted)',lineHeight:1.5}}>参考：{q.reference}</div>}
        </div>
      ))}
    </div>
  );
}

export default BanksPreviewScreen;
