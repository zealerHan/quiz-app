import { useState, useEffect } from "react";
import { api, apiJson, MiniBar, Badge } from "../shared.jsx";

// PROFILE
function ProfileScreen({ user, onBack }) {
  const [d,setD]=useState(null);
  const [aiAnalysis,setAiAnalysis]=useState('');
  const [aiLoading,setAiLoading]=useState(false);

  useEffect(()=>{ apiJson(`/api/me/${user.staffId}`).then(setD).catch(()=>setD({})); },[]);

  const loadAiAnalysis = async (data) => {
    if(aiLoading||aiAnalysis) return;
    setAiLoading(true);
    try {
      const catText = (data.catScores||[]).map(c=>`${c.category}：${c.avg}分`).join('、');
      const weakText = (data.weakCats||[]).map(c=>c.category).join('、');
      const trendText = (data.trend||[]).map(t=>t.score).join(',');
      const prompt = `你是一位地铁乘务培训教练。以下是学员${user.name}的答题数据：
答题天数：${data.stats?.total_days||0}天，平均分：${data.stats?.avg_score||0}分，连续答题：${data.streak||0}天
各类题得分：${catText||'暂无'}
薄弱科目：${weakText||'暂无'}
近期得分趋势（从早到晚）：${trendText||'暂无'}
请用100字以内给出个性化训练建议，语气专业但亲切，重点指出最需要加强的方向，结尾给一句鼓励。不要用markdown格式。`;
      const resp = await fetch('https://api.anthropic.com/v1/messages',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:300,messages:[{role:'user',content:prompt}]})
      });
      const json = await resp.json();
      setAiAnalysis(json.content?.[0]?.text||'暂时无法生成分析');
    } catch(e) {
      setAiAnalysis('AI分析暂时不可用');
    } finally {
      setAiLoading(false);
    }
  };

  if(!d)return(
    <div style={{display:'flex',flex:1,alignItems:'center',justifyContent:'center',minHeight:'100vh',background:'var(--bg)',flexDirection:'column',gap:16}}>
      <div className="spinner"/>
      <button onClick={onBack} style={{background:'none',border:'none',color:'var(--blue)',fontSize:14,cursor:'pointer',fontFamily:'var(--font)'}}>← 返回</button>
    </div>
  );

  const avg = d.stats?.avg_score||0;
  const cats = d.catScores||[];
  const maxCat = cats.length ? cats.reduce((a,b)=>a.avg>b.avg?a:b) : null;
  const minCat = cats.length ? cats.reduce((a,b)=>a.avg<b.avg?a:b) : null;
  const trendData = (d.trend||[]).map(t=>t.score);
  const trendUp = trendData.length>=2 && trendData[trendData.length-1] > trendData[0];

  // 雷达图SVG
  const RadarChart = ({cats}) => {
    if(!cats||cats.length<3) return null;
    const cx=110,cy=110,r=80,n=cats.length;
    const angle = i => (i/n)*2*Math.PI - Math.PI/2;
    const pt = (i,val) => {
      const ratio=Math.min(val,100)/100;
      return [cx+r*ratio*Math.cos(angle(i)), cy+r*ratio*Math.sin(angle(i))];
    };
    const gridPts = (ratio) => cats.map((_,i)=>{
      const [x,y]=[ cx+r*ratio*Math.cos(angle(i)), cy+r*ratio*Math.sin(angle(i)) ];
      return `${x},${y}`;
    }).join(' ');
    const dataPts = cats.map((_,i)=>pt(i,cats[i].avg)).map(([x,y])=>`${x},${y}`).join(' ');
    return (
      <svg width={220} height={220} style={{display:'block',margin:'0 auto'}}>
        {[0.25,0.5,0.75,1].map(ratio=>(
          <polygon key={ratio} points={gridPts(ratio)} fill="none" stroke="var(--p-blue-60-a15)" strokeWidth="1"/>
        ))}
        {cats.map((_,i)=>{
          const [x,y]=[cx+r*Math.cos(angle(i)),cy+r*Math.sin(angle(i))];
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--p-blue-60-a15)" strokeWidth="1"/>;
        })}
        <polygon points={dataPts} fill="var(--p-blue-60-a25)" stroke="var(--blue)" strokeWidth="2"/>
        {cats.map((c,i)=>{
          const [x,y]=pt(i,c.avg);
          return <circle key={i} cx={x} cy={y} r={4} fill="var(--blue)"/>;
        })}
        {cats.map((c,i)=>{
          const labelR=r+18;
          const lx=cx+labelR*Math.cos(angle(i));
          const ly=cy+labelR*Math.sin(angle(i));
          const anchor=lx<cx-5?'end':lx>cx+5?'start':'middle';
          return (
            <g key={i}>
              <text x={lx} y={ly-4} textAnchor={anchor} fill="var(--muted)" fontSize={9}>{c.category}</text>
              <text x={lx} y={ly+8} textAnchor={anchor} fill={c.avg>=85?'var(--green)':c.avg>=60?'var(--amber)':'var(--red)'} fontSize={10} fontWeight="700">{c.avg}</text>
            </g>
          );
        })}
      </svg>
    );
  };

  // 趋势折线图
  const TrendChart = ({data}) => {
    if(!data||data.length<2) return <div style={{color:'var(--muted)',fontSize:12,textAlign:'center',padding:'20px 0'}}>答题场次不足，趋势待生成</div>;
    const w=280,h=70,max=Math.max(...data,60),min=Math.max(0,Math.min(...data)-10);
    const px=i=>i*(w/(data.length-1));
    const py=v=>h-((v-min)/(max-min||1))*h;
    const pts=data.map((v,i)=>`${px(i)},${py(v)}`).join(' ');
    const fillPts=`${px(0)},${h} ${pts} ${px(data.length-1)},${h}`;
    const last=data[data.length-1];
    const col=last>=85?'var(--green)':last>=60?'var(--amber)':'var(--red)';
    return (
      <svg width={w} height={h+20} style={{display:'block',margin:'0 auto',overflow:'visible'}}>
        <defs>
          <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={col} stopOpacity="0.3"/>
            <stop offset="100%" stopColor={col} stopOpacity="0"/>
          </linearGradient>
        </defs>
        <polygon points={fillPts} fill="url(#tg)"/>
        <polyline points={pts} fill="none" stroke={col} strokeWidth="2" strokeLinejoin="round"/>
        {data.map((v,i)=>(
          <g key={i}>
            <circle cx={px(i)} cy={py(v)} r={i===data.length-1?5:3} fill={i===data.length-1?col:'var(--p-navy-25)'} stroke={col} strokeWidth="1.5"/>
            {i===data.length-1&&<text x={px(i)} y={py(v)-9} textAnchor="middle" fill={col} fontSize={11} fontWeight="700">{v}</text>}
          </g>
        ))}
      </svg>
    );
  };

  return(
    <div className="screen">
      <div className="page-header">
        <button className="back-btn" onClick={onBack}>←</button>
        <h2>个人分析</h2>
        <div/>
      </div>
      <div style={{padding:'14px 14px 32px',display:'flex',flexDirection:'column',gap:12}}>

        {/* Hero卡片 */}
        <div className="card" style={{background:'linear-gradient(135deg,var(--task-start),var(--task-end))',border:'1px solid var(--p-blue-60-a30)'}}>
          <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:14}}>
            <div style={{width:52,height:52,borderRadius:26,background:'linear-gradient(135deg,var(--blue),var(--p-cyan-48))',display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,fontWeight:700,color:'var(--text)',flexShrink:0,boxShadow:'0 4px 14px var(--p-blue-60-a40)'}}>{user.name[0]}</div>
            <div style={{flex:1}}>
              <div style={{fontSize:17,fontWeight:700,color:'var(--text)'}}>{user.name}</div>
              <div style={{fontSize:11,color:'var(--muted)',marginTop:2}}>Y{user.staffId} · 武汉地铁5号线</div>
            </div>
            <div style={{textAlign:'right'}}>
              <div style={{fontSize:24,fontWeight:900,color:'var(--text)',lineHeight:1}}>{d.streak||0}<span style={{fontSize:12,color:'var(--muted)',fontWeight:400}}>天</span></div>
              <div style={{fontSize:11,color:'var(--muted)',marginTop:2}}>连续答题🔥</div>
            </div>
          </div>
          <div style={{display:'flex',gap:8}}>
            {[
              {label:'答题天数',val:d.stats?.total_days||0,unit:'天',col:'var(--blue)'},
              {label:'累计积分',val:d.stats?.total_points||0,unit:'分',col:'var(--gold)'},
              {label:'综合均分',val:avg,unit:'',col:avg>=85?'var(--green)':avg>=60?'var(--amber)':'var(--red)'},
              ...(d.cycleRank?[{label:'本轮排名',val:`#${d.cycleRank}`,unit:'',col:'var(--p-purple-65)'}]:[]),
            ].map((item,i)=>(
              <div key={i} style={{flex:1,textAlign:'center',background:'var(--p-black-00-a25)',borderRadius:8,padding:'8px 4px'}}>
                <div style={{fontSize:18,fontWeight:900,color:item.col,lineHeight:1}}>{item.val}<span style={{fontSize:11,color:'var(--muted)',fontWeight:400}}>{item.unit}</span></div>
                <div style={{fontSize:11,color:'var(--muted)',marginTop:3}}>{item.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 优势/弱势快速标签 */}
        {cats.length>0&&(
          <div style={{display:'flex',gap:8}}>
            {maxCat&&<div style={{flex:1,padding:'10px 12px',background:'var(--p-green-45-a08)',border:'1px solid var(--p-green-45-a25)',borderRadius:10}}>
              <div style={{fontSize:11,color:'var(--green)',letterSpacing:1,marginBottom:4}}>💪 最强科目</div>
              <div style={{fontSize:13,fontWeight:700,color:'var(--text)'}}>{maxCat.category}</div>
              <div style={{fontSize:18,fontWeight:900,color:'var(--green)'}}>{maxCat.avg}<span style={{fontSize:11,fontWeight:400,color:'var(--muted)'}}>分</span></div>
            </div>}
            {minCat&&minCat.category!==maxCat?.category&&<div style={{flex:1,padding:'10px 12px',background:'var(--p-red-60-a08)',border:'1px solid var(--p-red-60-a25)',borderRadius:10}}>
              <div style={{fontSize:11,color:'var(--red)',letterSpacing:1,marginBottom:4}}>⚠ 需要加强</div>
              <div style={{fontSize:13,fontWeight:700,color:'var(--text)'}}>{minCat.category}</div>
              <div style={{fontSize:18,fontWeight:900,color:'var(--red)'}}>{minCat.avg}<span style={{fontSize:11,fontWeight:400,color:'var(--muted)'}}>分</span></div>
            </div>}
          </div>
        )}

        {/* 雷达图 */}
        {cats.length>=3&&(
          <div className="card">
            <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,marginBottom:12,fontWeight:600}}>各科目掌握度雷达图</div>
            <RadarChart cats={cats}/>
          </div>
        )}

        {/* 条形图备用（科目少于3时显示） */}
        {cats.length>0&&cats.length<3&&(
          <div className="card">
            <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,marginBottom:10,fontWeight:600}}>各科目掌握度</div>
            {cats.map((c,i)=><MiniBar key={i} label={c.category} value={c.avg}/>)}
          </div>
        )}

        {/* 得分趋势 */}
        <div className="card">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
            <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,fontWeight:600}}>近期得分趋势</div>
            {trendData.length>=2&&<span style={{fontSize:11,color:trendUp?'var(--green)':'var(--red)',fontWeight:600}}>{trendUp?'↑ 上升':'↓ 下降'}</span>}
          </div>
          <TrendChart data={trendData}/>
        </div>

        {/* AI教练分析 */}
        <div className="card" style={{border:'1px solid var(--p-purple-65-a30)',background:'var(--p-purple-32-a08)'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
            <div style={{fontSize:11,color:'var(--p-purple-65)',letterSpacing:1,fontWeight:600}}>🤖 AI教练分析</div>
            {!aiAnalysis&&!aiLoading&&(
              <button onClick={()=>loadAiAnalysis(d)} style={{background:'linear-gradient(135deg,var(--p-purple-50),var(--p-purple-65))',border:'none',borderRadius:6,padding:'5px 12px',color:'var(--text)',fontSize:11,fontWeight:600,cursor:'pointer',fontFamily:'inherit'}}>生成分析</button>
            )}
          </div>
          {aiLoading&&(
            <div style={{display:'flex',alignItems:'center',gap:8,padding:'12px 0'}}>
              <div className="spinner" style={{width:20,height:20,borderWidth:2}}/>
              <span style={{fontSize:12,color:'var(--muted)'}}>AI教练分析中…</span>
            </div>
          )}
          {aiAnalysis&&<div style={{fontSize:13,color:'var(--text)',lineHeight:1.8,fontStyle:'italic'}}>「{aiAnalysis}」</div>}
          {!aiAnalysis&&!aiLoading&&<div style={{fontSize:12,color:'var(--muted)'}}>点击生成按钮，获取专属训练建议</div>}
        </div>

        {/* 薄弱知识点 */}
        {d.weakCats?.length>0&&(
          <div className="card" style={{border:'1px solid var(--p-red-60-a20)'}}>
            <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,marginBottom:10,fontWeight:600}}>⚠ 重点强化科目</div>
            {d.weakCats.map((c,i)=>(
              <div key={i} style={{display:'flex',alignItems:'center',gap:10,marginBottom:i<d.weakCats.length-1?8:0,padding:'10px 12px',background:'var(--p-red-60-a06)',borderRadius:8,border:'1px solid var(--p-red-60-a15)'}}>
                <div style={{width:24,height:24,borderRadius:12,background:'var(--p-red-60-a20)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,color:'var(--red)',flexShrink:0}}>{i+1}</div>
                <span style={{flex:1,fontSize:13,color:'var(--text)'}}>{c.category}</span>
                <div style={{textAlign:'right'}}>
                  <div style={{fontSize:15,fontWeight:700,color:'var(--red)'}}>{c.avg}分</div>
                  <div style={{fontSize:11,color:'var(--muted)'}}>需达到80+</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 近期记录 */}
        <div className="card">
          <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,marginBottom:10,fontWeight:600}}>近期答题记录</div>
          {d.recent?.length>0?d.recent.map((s,i)=>(
            <div key={i} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 0',borderBottom:i<d.recent.length-1?'1px solid var(--p-navy-22-a70)':'none'}}>
              <div style={{width:36,fontSize:11,color:'var(--muted)',flexShrink:0,textAlign:'center'}}>
                <div>{s.created_at?.slice(5,7)}月</div>
                <div style={{fontSize:13,fontWeight:700,color:'var(--muted)'}}>{s.created_at?.slice(8,10)}日</div>
              </div>
              <div style={{flex:1}}>
                <div style={{fontSize:12,color:'var(--text)'}}>{s.q_count}题</div>
              </div>
              <Badge label={s.total_score>=85?'优秀':s.total_score>=60?'合格':'需加强'} color={s.total_score>=85?'var(--green)':s.total_score>=60?'var(--amber)':'var(--red)'}/>
              <div style={{textAlign:'right',minWidth:50}}>
                <div style={{fontWeight:700,color:'var(--text)',fontSize:14}}>{Math.round(s.total_score)}分</div>
              </div>
            </div>
          )):<div style={{color:'var(--muted)',fontSize:13,textAlign:'center',padding:'20px 0'}}>暂无记录，完成答题后显示</div>}
        </div>

      </div>
    </div>
  );
}

export default ProfileScreen;
