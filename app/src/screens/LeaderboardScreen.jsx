import { useState, useEffect } from "react";
import { api, apiJson } from "../shared.jsx";

// LEADERBOARD
function LeaderboardScreen({ user, onBack }) {
  const [tab,setTab]=useState('cycle');
  const [data,setData]=useState([]);
  const [lbModal,setLbModal]=useState(null);
  const [lbDetail,setLbDetail]=useState(null);
  const [lbDetailLoading,setLbDetailLoading]=useState(false);
  useEffect(()=>{
    const ep=tab==='cycle'?'/api/leaderboard/cycle':tab==='today'?'/api/leaderboard/today':'/api/leaderboard/monthly';
    apiJson(ep).then(d=>setData(Array.isArray(d)?d:d.rows||[])).catch(()=>{});
  },[tab]);
  const openMember=async(staffId,staffName)=>{
    const type=tab==='monthly'?'monthly':'cycle';
    setLbModal({staffId,staffName,type});
    setLbDetail(null); setLbDetailLoading(true);
    const ep=type==='monthly'?`/api/leaderboard/alltime/member/${staffId}`:`/api/leaderboard/cycle/member/${staffId}`;
    const d=await apiJson(ep).catch(()=>null);
    setLbDetail(d); setLbDetailLoading(false);
  };
  const medal=['🥇','🥈','🥉'];
  return(
    <div className="screen">
      <div className="page-header"><button className="back-btn" onClick={onBack}>←</button><h2>排行榜</h2><div/></div>
      <div className="tab-row">
        {[['cycle','本轮班组'],['today','今日'],['monthly','本月总榜']].map(([k,v])=>(
          <button key={k} className={`tab${tab===k?' active':''}`} onClick={()=>setTab(k)}>{v}</button>
        ))}
      </div>
      {/* Podium */}
      {data.length>=3&&(
        <div style={{display:'flex',alignItems:'flex-end',justifyContent:'center',gap:10,padding:'20px 16px 0'}}>
          {[data[1],data[0],data[2]].map((p,i)=>p&&(
            <div key={i} onClick={()=>openMember(p.staff_id,p.staff_name)} style={{display:'flex',flexDirection:'column',alignItems:'center',width:90,transform:i===1?'translateY(-10px)':'none',cursor:'pointer'}}>
              <div style={{fontSize:18,height:22}}>{medal[[1,0,2][i]]||''}</div>
              <div style={{width:46,height:46,borderRadius:23,background:i===1?'linear-gradient(135deg,var(--gold),var(--p-amber-66))':i===0?'var(--muted)':'var(--p-amber-50)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,fontWeight:700,color:'var(--text)',marginBottom:4}}>{p.staff_name[0]}</div>
              <div style={{fontSize:11,color:p.staff_id===user.staffId?'var(--gold)':'var(--text)',fontWeight:p.staff_id===user.staffId?700:400,textAlign:'center'}}>{p.staff_name}</div>
              <div style={{fontSize:14,fontWeight:900,color:'var(--text)'}}>{p.total_points}</div>
              {p.attempts>1&&<div style={{fontSize:11,color:'var(--amber)',marginTop:1}}>答了{p.attempts}次</div>}
              {p.cycle_count>0&&<div style={{fontSize:11,color:'var(--p-blue-68)',marginTop:1}}>{p.cycle_count}轮</div>}
              <div style={{width:90,background:'var(--card)',border:'1px solid var(--border)',borderRadius:'4px 4px 0 0',textAlign:'center',color:'var(--muted)',fontSize:12,padding:`${[32,44,24][i]}px 0 6px`,marginTop:6}}>#{[2,1,3][i]}</div>
            </div>
          ))}
        </div>
      )}
      <div style={{padding:'8px 14px 24px'}}>
        {data.slice(3).map((r,i)=>(
          <div key={i} onClick={()=>openMember(r.staff_id,r.staff_name)} style={{display:'flex',alignItems:'center',gap:10,padding:'11px 13px',background:'var(--card)',border:`1px solid ${r.staff_id===user.staffId?'var(--gold)':'var(--border)'}`,borderRadius:10,marginBottom:7,cursor:'pointer'}}>
            <span style={{width:22,color:'var(--muted)',fontWeight:700,fontSize:13,textAlign:'center'}}>{i+4}</span>
            <div style={{width:34,height:34,borderRadius:17,background:'linear-gradient(135deg,var(--p-navy-25),var(--blue))',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,color:'var(--text)',fontSize:13}}>{r.staff_name[0]}</div>
            <div style={{flex:1}}>
              <div style={{fontSize:13,fontWeight:600,color:r.staff_id===user.staffId?'var(--gold)':'white',display:'flex',alignItems:'center',gap:5,flexWrap:'wrap'}}>
                {r.staff_name}{r.staff_id===user.staffId?' (我)':''}
                {r.attempts>1&&<span style={{fontSize:11,color:'var(--amber)',background:'var(--p-amber-50-a12)',border:'1px solid var(--p-amber-50-a30)',borderRadius:4,padding:'0 4px',fontWeight:700}}>首次·答了{r.attempts}次</span>}
              </div>
              <div style={{fontSize:11,color:'var(--muted)',marginTop:1}}>
                {r.cycle_count>0?<span>参与{r.cycle_count}轮</span>:<span>得分{r.score??r.avg_score} · {r.q_count}题</span>}
              </div>
            </div>
            <div style={{fontSize:18,fontWeight:900,color:'var(--text)'}}>{r.total_points}</div>
          </div>
        ))}
        {data.length===0&&<div style={{textAlign:'center',color:'var(--muted)',padding:40}}>暂无数据</div>}
      </div>
      {lbModal&&(
        <div onClick={()=>{setLbModal(null);setLbDetail(null);}} style={{position:'fixed',inset:0,background:'var(--p-black-00-a70)',zIndex:200,display:'flex',alignItems:'flex-end',justifyContent:'center'}}>
          <div onClick={e=>e.stopPropagation()} style={{width:'100%',maxWidth:440,background:'var(--input-bg)',border:'1px solid var(--p-blue-60-a30)',borderRadius:'16px 16px 0 0',padding:'20px 16px 32px',maxHeight:'75vh',overflowY:'auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
              <div style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                {lbDetail?.sessions?.[0]?.avatar
                  ?<img src={lbDetail.sessions[0].avatar} style={{width:44,height:44,borderRadius:'50%',objectFit:'cover',flexShrink:0,border:'2px solid var(--p-blue-60-a40)'}}/>
                  :<div style={{width:44,height:44,borderRadius:'50%',background:'linear-gradient(135deg,var(--p-navy-25),var(--blue))',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,fontWeight:700,color:'var(--text)',flexShrink:0}}>{lbModal.staffName?.[0]}</div>
                }
                <div>
                  <div style={{fontSize:15,fontWeight:700,color:'var(--text)'}}>{lbModal.staffName}</div>
                  <div style={{fontSize:11,color:'var(--muted)',marginTop:2}}>{lbModal.type==='monthly'?'本月答题记录':'轮班答题记录'}</div>
                </div>
              </div>
              <button onClick={()=>{setLbModal(null);setLbDetail(null);}} style={{background:'none',border:'1px solid var(--border)',color:'var(--muted)',borderRadius:6,padding:'4px 10px',cursor:'pointer',fontSize:12,flexShrink:0}}>关闭</button>
            </div>
            {lbDetailLoading&&<div style={{textAlign:'center',padding:'20px 0'}}><div className="spinner" style={{margin:'0 auto'}}/></div>}
            {!lbDetailLoading&&lbDetail&&lbDetail.sessions?.length===0&&<div style={{color:'var(--muted)',fontSize:13,textAlign:'center',padding:'20px 0'}}>暂无答题记录</div>}
            {!lbDetailLoading&&lbDetail?.sessions?.map((s,si)=>(
              <div key={si} style={{marginBottom:12,background:'var(--p-navy-16-a60)',border:'1px solid var(--border)',borderRadius:10,padding:'12px 14px'}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                  <div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}>
                    <span style={{fontSize:11,color:'var(--muted)'}}>{s.created_at?.slice(5,10)}{s.created_at?.length>=16?` ${s.created_at.slice(11,16)}`:''}{s.cycle_label?` · ${s.cycle_label}`:''}</span>
                    {s.tab_switch_count>0&&<span style={{fontSize:11,color:'var(--red)',background:'var(--p-red-60-a12)',border:'1px solid var(--p-red-60-a30)',borderRadius:4,padding:'0 5px',fontWeight:700}}>切屏×{s.tab_switch_count}</span>}
                  </div>
                  <div style={{display:'flex',gap:8,alignItems:'center'}}>
                    <span style={{fontSize:12,fontWeight:700,color:'var(--text)'}}>{Math.round(s.total_score)}分</span>
                  </div>
                </div>
                {s.answers?.map((a,ai)=>(
                  <div key={ai} style={{padding:'6px 0',borderTop:'1px solid var(--p-navy-22-a50)',display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:8}}>
                    <span style={{fontSize:11,color:'var(--text)',flex:1,lineHeight:1.5}}>{a.question_text}</span>
                    <span style={{fontSize:12,fontWeight:700,flexShrink:0,color:a.score>=99?'var(--green)':a.score>=67?'var(--amber)':'var(--red)'}}>{Math.round(a.score/(s.answers.length||3))}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default LeaderboardScreen;
