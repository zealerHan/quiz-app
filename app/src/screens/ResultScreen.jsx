import { ScoreRing, Badge } from "../shared.jsx";

function ResultScreen({ user, results, points, onHome, mode='normal', onContinuePractice }) {
  const avg=results.length?Math.min(100,Math.round(results.reduce((s,r)=>s+r.score,0)/results.length)):0;
  const col=avg>=85?'var(--green)':avg>=60?'var(--amber)':'var(--red)';
  const isPractice = mode !== 'normal';
  return(
    <div className="screen" style={{padding:'32px 16px',alignItems:'center'}}>
      <div style={{fontSize:36,marginBottom:8}}>{isPractice?'📝':'🎯'}</div>
      <div style={{fontSize:20,fontWeight:700,color:'var(--text)',marginBottom:4}}>{isPractice?'练习完成！':'答题完成！'}</div>
      <div style={{fontSize:12,color:'var(--muted)',marginBottom:24}}>{user.name} · {results.length}题 · {new Date().toLocaleDateString('zh-CN')}</div>
      <ScoreRing score={avg} size={110}/>
      <div style={{fontSize:11,color:'var(--muted)',marginTop:4,letterSpacing:1}}>{results.length}题综合均分</div>
      {isPractice&&points&&(
        <div style={{margin:'20px 0',padding:'12px 20px',background:'var(--p-amber-50-a08)',border:'1px solid var(--p-amber-50-a25)',borderRadius:12,textAlign:'center'}}>
          {points.practiceBonus>0
            ? <><div style={{fontSize:14,fontWeight:700,color:'var(--amber)'}}>+1 练习加分已获得</div>
                <div style={{fontSize:11,color:'var(--muted)',marginTop:4}}>本月已用 {points.practiceUsed} / {points.practiceMax} 次加分机会</div></>
            : <><div style={{fontSize:14,fontWeight:600,color:'var(--muted)'}}>本月练习加分已用完</div>
                <div style={{fontSize:11,color:'var(--muted)',marginTop:4}}>下月继续加油（每月最多 +3 分）</div></>
          }
        </div>
      )}
      {!isPractice&&points&&(
        <div style={{display:'flex',justifyContent:'center',margin:'20px 0',padding:'14px 20px',background:'var(--input-bg)',border:'1px solid var(--border)',borderRadius:12}}>
          <div style={{textAlign:'center'}}><div style={{fontSize:32,fontWeight:900,color:'var(--green)'}}>{points.total}</div><div style={{fontSize:11,color:'var(--muted)'}}>本次得分（满分100）</div></div>
        </div>
      )}
      <div style={{width:'100%',maxWidth:380,marginBottom:24}}>
        {results.map((r,i)=>(
          <div key={i} style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:10,padding:'12px 14px',marginBottom:8}}>
            <div style={{display:'flex',justifyContent:'space-between',marginBottom:5}}>
              <span style={{fontSize:11,color:'var(--muted)'}}>第{r.qNum}题 · {r.category}</span>
              <div style={{display:'flex',gap:6,alignItems:'center'}}><Badge label={r.level} color={r.level==='优秀'?'var(--green)':r.level==='合格'?'var(--amber)':'var(--red)'}/><span style={{fontWeight:700,color:r.score>=99?'var(--green)':r.score>=67?'var(--amber)':'var(--red)'}}>{Math.round(r.score/results.length)}<span style={{fontSize:11,color:'var(--muted)',fontWeight:400}}>/{Math.round(100/results.length)}分</span></span></div>
            </div>
            <div style={{fontSize:12,color:'var(--muted)'}}>{r.questionText}</div>
            {r.missing_points?.length>0&&<div style={{fontSize:11,color:'var(--red)',marginTop:5}}>遗漏：{r.missing_points.join('、')}</div>}
          </div>
        ))}
      </div>
      {isPractice?(
        <div style={{width:'100%',maxWidth:380,display:'flex',flexDirection:'column',gap:10}}>
          <button className="btn-primary" onClick={onContinuePractice} style={{background:'linear-gradient(135deg,var(--p-amber-31),var(--amber))'}}>继续练习</button>
          <button onClick={onHome} style={{padding:'13px',borderRadius:10,border:'1px solid var(--border)',background:'none',color:'var(--muted)',fontSize:14,cursor:'pointer',fontFamily:'var(--font)'}}>返回首页</button>
        </div>
      ):(
        <button className="btn-primary" style={{maxWidth:380}} onClick={onHome}>返回首页</button>
      )}
    </div>
  );
}

export default ResultScreen;
