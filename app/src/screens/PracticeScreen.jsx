import { useState, useEffect } from "react";
import { api, apiJson } from "../shared.jsx";

const PRACTICE_MODES = [
  { key:'practice_random',     label:'随机三题', desc:'快速抽 3 题热身' },
  { key:'practice_random_all', label:'随机全部', desc:'整库打乱顺序全过' },
  { key:'practice_sequential', label:'顺序练习', desc:'按题库顺序逐题' },
];

function PracticeScreen({ user, onBack, onStart }) {
  const [status, setStatus] = useState(null);
  const [mode, setMode] = useState('practice_random');
  const [banks, setBanks] = useState([]);
  const [bankPickerOpen, setBankPickerOpen] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState('');

  useEffect(() => {
    apiJson(`/api/practice/monthly-status/${user.staffId}`).then(setStatus).catch(()=>{});
    apiJson('/api/banks').then(bs=>setBanks((bs||[]).filter(b=>b.q_count>0))).catch(()=>{});
  }, []);

  // 题库分组（与管理后台保持一致：bank_id=1 为应急，其余按名称归类）
  const isIncidentBank = b => b.id !== 1 && b.name !== '风险数据库' && b.name !== '人工提问' &&
    (b.name.includes('事件') || b.name.includes('事故') || b.name.includes('分析') || b.name.includes('报告'));
  const grouped = {
    risk:     banks.filter(b => b.name === '风险数据库'),
    incident: banks.filter(isIncidentBank),
    theory:   banks.filter(b => b.id !== 1 && b.name !== '风险数据库' && b.name !== '人工提问' && !isIncidentBank(b)),
  };

  const startEmergency = () => onStart(mode, 1, 'short'); // 应急题库永远走语音
  const startWithBank = () => {
    if (!selectedBankId) return;
    const bank = banks.find(b => String(b.id) === String(selectedBankId));
    // bank_type_summary: 'choice' | 'fill' | 'short' | 'mixed' | 'empty'
    // 任何含手动答题题目的（choice/fill/mixed）都走 PracticeFlowScreen；纯简答走语音
    onStart(mode, parseInt(selectedBankId), bank?.bank_type_summary || 'short');
  };

  return (
    <div className="screen" style={{padding:'16px'}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}>
        <button onClick={onBack} style={{background:'none',border:'none',color:'var(--blue)',fontSize:22,cursor:'pointer',padding:'0 4px'}}>←</button>
        <span style={{fontSize:16,fontWeight:700,color:'var(--text)'}}>练习强化</span>
      </div>

      {/* 月度加分状态 */}
      <div style={{background:'var(--p-amber-50-a08)',border:'1px solid var(--p-amber-50-a20)',borderRadius:14,padding:'14px 16px',marginBottom:16,display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontSize:12,color:'var(--muted)',marginBottom:4}}>本月练习加分</div>
          <div style={{fontSize:11,color:'var(--muted)'}}>每完成一次练习 +1 分，每月最多 +3 分</div>
        </div>
        <div style={{textAlign:'center',minWidth:52}}>
          {status
            ? <><div style={{fontSize:26,fontWeight:900,color:'var(--amber)',lineHeight:1}}>{status.used}</div>
                <div style={{fontSize:11,color:'var(--muted)',marginTop:2}}>/ 3 分</div></>
            : <div style={{width:28,height:28,border:'2px solid var(--p-amber-50-a30)',borderTop:'2px solid var(--amber)',borderRadius:'50%',animation:'spin 0.8s linear infinite',margin:'0 auto'}}/>
          }
        </div>
      </div>

      {/* 模式选择 */}
      <div style={{marginBottom:16}}>
        <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,marginBottom:8,fontWeight:600}}>① 选择练习模式</div>
        <div style={{display:'flex',gap:8}}>
          {PRACTICE_MODES.map(m=>{
            const active = mode===m.key;
            return (
              <div key={m.key} onClick={()=>setMode(m.key)}
                style={{
                  flex:1,padding:'10px 8px',borderRadius:10,cursor:'pointer',textAlign:'center',
                  background: active?'var(--p-blue-60-a15)':'var(--card-deep)',
                  border:`1px solid ${active?'var(--blue)':'var(--border)'}`,
                  transition:'all .15s',
                }}>
                <div style={{fontSize:13,fontWeight:700,color:active?'var(--p-blue-68)':'var(--text)',marginBottom:2}}>{m.label}</div>
                <div style={{fontSize:11,color:'var(--muted)',lineHeight:1.3}}>{m.desc}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,marginBottom:8,fontWeight:600}}>② 选择题库</div>

      {/* 应急抽问 */}
      <div onClick={startEmergency} style={{background:'linear-gradient(135deg,var(--task-start),var(--task-end))',border:'1px solid var(--p-blue-60-a40)',borderRadius:14,padding:'18px',marginBottom:12,cursor:'pointer',transition:'transform .15s'}}
        onMouseEnter={e=>e.currentTarget.style.transform='translateY(-2px)'}
        onMouseLeave={e=>e.currentTarget.style.transform='none'}>
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <div style={{width:44,height:44,borderRadius:12,background:'var(--p-blue-60-a20)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,flexShrink:0}}>🎯</div>
          <div style={{flex:1}}>
            <div style={{fontSize:15,fontWeight:700,color:'var(--text)',marginBottom:4}}>应急抽问</div>
            <div style={{fontSize:12,color:'var(--muted)',lineHeight:1.5}}>从应急题库练习 · {PRACTICE_MODES.find(m=>m.key===mode)?.label}</div>
          </div>
          <span style={{fontSize:20,color:'var(--muted)'}}>›</span>
        </div>
      </div>

      {/* 选择题库 */}
      <div style={{background:'linear-gradient(135deg,var(--p-green-11),var(--p-green-20-h140))',border:'1px solid var(--p-green-45-a30)',borderRadius:14,padding:'18px',marginBottom:12,transition:'transform .15s'}}>
        <div onClick={()=>setBankPickerOpen(o=>!o)} style={{display:'flex',alignItems:'center',gap:12,cursor:'pointer'}}>
          <div style={{width:44,height:44,borderRadius:12,background:'var(--p-green-45-a15)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,flexShrink:0}}>📚</div>
          <div style={{flex:1}}>
            <div style={{fontSize:15,fontWeight:700,color:'var(--text)',marginBottom:4}}>选择题库</div>
            <div style={{fontSize:12,color:'var(--muted)',lineHeight:1.5}}>从管理员上传的题库中挑选强化方向</div>
          </div>
          <span style={{fontSize:20,color:'var(--muted)',transition:'transform .2s',transform:bankPickerOpen?'rotate(90deg)':'none'}}>›</span>
        </div>
        {bankPickerOpen && (
          <div style={{marginTop:14,paddingTop:14,borderTop:'1px solid var(--p-green-45-a18)'}}>
            <select value={selectedBankId} onChange={e=>setSelectedBankId(e.target.value)}
              style={{width:'100%',padding:'10px 12px',borderRadius:8,border:'1px solid var(--p-green-45-a30)',background:'var(--card-deep)',color:'var(--text)',fontSize:13,marginBottom:10}}>
              <option value=''>── 请选择题库 ──</option>
              {(() => {
                const tagOf = b => ({ choice:'选择', fill:'填空', short:'简答', mixed:'混合', empty:'' }[b.bank_type_summary] || '');
                const renderOpt = b => <option key={b.id} value={b.id}>{b.name}（{b.q_count}题{tagOf(b)?' · '+tagOf(b):''}）</option>;
                return <>
                  {grouped.theory.length>0 && <optgroup label="📖 理论考试题库">{grouped.theory.map(renderOpt)}</optgroup>}
                  {grouped.incident.length>0 && <optgroup label="📋 事件分析报告">{grouped.incident.map(renderOpt)}</optgroup>}
                  {grouped.risk.length>0 && <optgroup label="⚠️ 风险数据库">{grouped.risk.map(renderOpt)}</optgroup>}
                </>;
              })()}
            </select>
            <button onClick={startWithBank} disabled={!selectedBankId}
              style={{
                width:'100%',padding:'10px',borderRadius:8,border:'none',cursor:selectedBankId?'pointer':'not-allowed',
                background:selectedBankId?'linear-gradient(135deg,var(--green),var(--p-green-36))':'var(--p-green-45-a15)',
                color:selectedBankId?'white':'var(--muted)',
                fontSize:13,fontWeight:700,
              }}>开始练习</button>
          </div>
        )}
      </div>

      <div style={{marginTop:8,padding:'12px 14px',background:'var(--card-deep)',borderRadius:10,border:'1px solid var(--border)'}}>
        <div style={{fontSize:11,color:'var(--muted)',lineHeight:1.7}}>
          · 练习分数不计入积分榜排名<br/>
          · 每完成一次练习，总榜积分 +1（每月上限 3 次）<br/>
          · 加分与正式答题积分合并计入排行榜
        </div>
      </div>
    </div>
  );
}

export default PracticeScreen;
