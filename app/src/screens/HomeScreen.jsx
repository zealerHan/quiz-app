import { useState, useEffect } from "react";
import { SHOW_LEADERBOARD, api, apiJson, AppModal } from "../shared.jsx";
import { SquareModuleCard } from "../ModuleCard.jsx";
import ShiftCalendar from "../ShiftCalendar.jsx";

// HOME
function HomeScreen({ user, nav }) {
  const [me, setMe] = useState(null);
  const [lbCycle, setLbCycle] = useState([]);
  const [lbTotal, setLbTotal] = useState([]);
  const [lbCycleFull, setLbCycleFull] = useState([]);
  const [lbTotalFull, setLbTotalFull] = useState([]);
  const [cycleInfo, setCycleInfo] = useState(null);
  const [lbModal, setLbModal] = useState(null);
  const [lbDetail, setLbDetail] = useState(null);
  const [lbDetailLoading, setLbDetailLoading] = useState(false);
  const [showAllCycle, setShowAllCycle] = useState(false);
  const [showAllTotal, setShowAllTotal] = useState(false);
  const [periodDone, setPeriodDone] = useState(0);
  const [periodTotal, setPeriodTotal] = useState(0);
  const [activeBank, setActiveBank] = useState(null);
  const [pinnedInfo, setPinnedInfo] = useState(null);
  const [taskDone, setTaskDone] = useState(false);
  const [todayScore, setTodayScore] = useState(null); // 本轮班答题总分
  const [wallRefresh, setWallRefresh] = useState(0);
  const [leaveSummary, setLeaveSummary] = useState({ annual_left:'—', marriage_left:'—', paternity_left:'—', next_week_reported:true }); // 休假卡摘要
  const [isExempt, setIsExempt] = useState(false);
  const [quizInProgress, setQuizInProgress] = useState(null); // null or {answered, total}
  const [isInterrupted, setIsInterrupted] = useState(false);
  const [makeupGrant, setMakeupGrant] = useState(null); // null or {expiresAt}
  const [makeupPrompted, setMakeupPrompted] = useState(false);
  const [remRecord, setRemRecord] = useState(null); // null or {result, original_score, remediation_score}
  const [remediationGrant, setRemediationGrant] = useState(null); // null or {expiresAt}
  const [remediationPrompted, setRemediationPrompted] = useState(false);
  const [workshopStatus, setWorkshopStatus] = useState(null); // [{plan_id, shift_date, plan_type, relevant, checked_in, instructor_confirmed}]
  const [yearPlanItems, setYearPlanItems] = useState(null); // [{item, trainType}] 本月年度计划项点

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    try {
      const ip = JSON.parse(localStorage.getItem('quiz_inprogress') || 'null');
      if (ip && ip.staffId === user.staffId && ip.date === today) {
        setQuizInProgress({ answered: ip.answered ?? 0, total: ip.total ?? 3 });
      }
    } catch {}

    apiJson(`/api/me/${user.staffId}`).then(d => {
      setMe(d);
      const exempt = !!(d.staff && d.staff.is_exempt);
      const isTester = !!(d.staff && d.staff.is_tester);
      setIsExempt(exempt);
      if (d.isInterrupted) {
        // 有数据库中断记录，清除 localStorage 残留，改由管理员重置
        localStorage.removeItem('quiz_inprogress');
        setQuizInProgress(null);
        setIsInterrupted(true);
      }
      setRemRecord(d.remRecord || null);
      if (!exempt && !isTester) {
        const today2 = new Date().toISOString().slice(0, 10);
        // 用 cycleCompletedSession 判断是否完成，避免被 is_deleted 的 session 干扰
        const cycSess = d.cycleCompletedSession;
        const doneToday = !!cycSess || (d.recent || []).some(r => r.created_at && r.created_at.slice(0, 10) === today2);
        // 如果有待完成的复查授权，不标记为 done（用户需要去做复查）
        setTaskDone(doneToday && !(d.remRecord?.result === 'pending'));
        // 本轮班答题总分（用于主页方形卡片显示）
        const sc = cycSess?.total_score
          ?? (d.recent || []).find(r => r.created_at && r.created_at.slice(0, 10) === today2)?.score;
        if (sc != null) setTodayScore(Math.round(Number(sc)));
      }
    }).catch(() => {});

    // 休假卡摘要（失败不阻塞主页）
    const sid0 = user?.staffId || user?.id;
    if (sid0) {
      apiJson('/api/leave/summary', { headers: { 'x-staff-id': String(sid0) } }).then(d => {
        if (d && !d.error) setLeaveSummary(d);
      }).catch(() => {});
    }

    apiJson('/api/leaderboard/cycle').then(d => {
      const rows = d.rows || [];
      setLbCycle(rows.slice(0, 3));
      setLbCycleFull(rows);
      setCycleInfo(d.cycle || null);
    }).catch(() => {});
    apiJson('/api/leaderboard/alltime').then(d => {
      const rows = Array.isArray(d) ? d : (d.rows || []);
      setLbTotal(rows.slice(0, 3));
      setLbTotalFull(rows);
    }).catch(() => {});

    fetch('/api/admin/members', { headers: { 'x-admin-password': 'admin530' } })
      .then(r => r.json()).then(members => {
        const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
        const regular = members.filter(m => !m.is_exempt && !m.is_cp && !m.is_leader);
        setPeriodTotal(regular.length);
        // last_at is UTC ISO string; convert to CST date for comparison
        setPeriodDone(regular.filter(m => {
          if (!m.last_at) return false;
          const d = new Date(m.last_at);
          return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }) === todayStr;
        }).length);
      }).catch(() => {});

    apiJson('/api/banks').then(banks => {
      setActiveBank(banks.find(b => b.is_default) || banks.find(b => b.is_active) || banks[0]);
    }).catch(() => {});

    fetch('/api/admin/pinned-questions', { headers: { 'x-admin-password': 'admin530' } })
      .then(r => r.json()).then(p => {
        const todayStr = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
        const hasContent = (p.ids?.length > 0) || (p.mode === 'random' && (p.bank_id || p.bank_ids?.length > 0)) || p.mode === 'emergency';
        const active = hasContent && (
          (p.scope === 'today' && p.created_date === todayStr) || p.scope === 'shift'
        );
        setPinnedInfo(active ? p : null);
      }).catch(() => {});

    // 车间任务状态
    const curMonth = new Date().toISOString().slice(0, 7);
    apiJson(`/api/workshop/my-status?month=${curMonth}&staff_id=${user.staffId}`).then(st => {
      setWorkshopStatus(st || []);
    }).catch(() => {});
    // 年度培训计划本月项点
    const curYr = new Date().getFullYear();
    const curMo = new Date().getMonth() + 1;
    apiJson(`/api/admin/training-year-plan?year=${curYr}`).then(d => {
      const mo = Array.isArray(d) ? d.find(r => r.month === curMo) : null;
      setYearPlanItems(mo?.sessions || []);
    }).catch(() => setYearPlanItems([]));

    // 补答授权查询（每30秒轮询一次）
    const checkMakeup = () => {
      apiJson(`/api/makeup/status/${user.staffId}`).then(d => {
        setMakeupGrant(d.granted ? d : null);
      }).catch(() => {});
    };
    checkMakeup();
    const makeupTimer = setInterval(checkMakeup, 30000);

    // 复查授权查询（每30秒轮询一次）
    const checkRemediation = () => {
      apiJson(`/api/remediation/status/${user.staffId}`).then(d => {
        setRemediationGrant(d.granted ? d : null);
      }).catch(() => {});
    };
    checkRemediation();
    const remTimer = setInterval(checkRemediation, 30000);

    return () => { clearInterval(makeupTimer); clearInterval(remTimer); };
  }, [user.staffId]);

  const getShiftDeadline = () => {
    const now = new Date();
    const base = new Date('2026-03-22');
    const diff = Math.floor((now - base) / 86400000);
    const phaseDay = ((diff % 4) + 4) % 4;
    const startD = new Date(now); startD.setDate(startD.getDate() - phaseDay);
    const endD = new Date(startD); endD.setDate(endD.getDate() + 2);
    const fmt = d => `${d.getMonth()+1}月${d.getDate()}日`;
    return `${fmt(startD)} — ${fmt(endD)}`;
  };

  const getMonthRange = () => {
    const now = new Date();
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return `${now.getMonth()+1}月1日—${now.getMonth()+1}月${last.getDate()}日`;
  };

  const rankIcon = i => ['🥇','🥈','🥉'][i] || (i+1);
  const rankCls  = i => ['r1','r2','r3'][i] || 'rn';

  const myPoints = me?.stats?.total_points ?? 0;
  const myAvg    = Math.round(me?.stats?.avg_score ?? 0);
  const quizPts  = Math.max(0, myPoints - (myPoints > 0 ? 10 : 0));
  const bonusPts = myPoints > 0 ? 10 : 0;

  const SectionCard = ({ children, style }) => (
    <div style={{
      margin: '0 12px 14px',
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: 16,
      overflow: 'hidden',
      ...style
    }}>{children}</div>
  );

  const SecHeader = ({ title }) => (
    <div style={{
      padding: '10px 14px 8px',
      borderBottom: '1px solid var(--border)',
      fontSize: 11,
      color: 'var(--muted)',
      letterSpacing: '2.5px',
      textTransform: 'uppercase',
      fontWeight: 600,
    }}>{title}</div>
  );

  const HalfDivider = () => (
    <div style={{ width: 1, background: 'var(--border)', borderLeft: '1px dashed var(--p-blue-27-h216)', alignSelf: 'stretch' }} />
  );

  const lbEmpty = <div style={{ fontSize:11, color:'var(--muted)', textAlign:'center', padding:'14px 0' }}>暂无数据</div>;

  return (
    <div className="screen" style={{ background:'var(--bg)', paddingBottom:28 }}>

      {/* ── 顶部欢迎（右上角：个人中心按钮）── */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'18px 16px 6px' }}>
        <div style={{ fontSize:16, fontWeight:700, color:'var(--text)' }}>
          你好，<span style={{ color:'var(--gold)' }}>{user.name || user.staffId}</span>
          {isExempt && <span style={{ marginLeft:6, fontSize:11, color:'var(--muted)', fontWeight:400, verticalAlign:'middle' }}>班组长</span>}
        </div>
        <button onClick={()=>nav('profile')} style={{
          display:'flex', alignItems:'center', gap:4,
          background:'var(--card-deep)', border:'1px solid var(--border)', borderRadius:10,
          padding:'6px 12px', cursor:'pointer', fontFamily:'var(--font)',
          fontSize:11.5, fontWeight:600, color:'var(--text)', whiteSpace:'nowrap',
          WebkitTapHighlightColor:'transparent',
        }}>
          个人中心 <span style={{ fontSize:12, color:'var(--muted)' }}>›</span>
        </button>
      </div>

      {/* ══ 模块卡区（无外框，直接排列）══ */}
      <div style={{ padding:'14px 12px 0', display:'flex', flexDirection:'column', gap:12 }}>

          {/* 第一排：日常答题 | 月度任务 */}
          <div style={{ display:'flex', gap:12, alignItems:'stretch' }}>

            {/* 左卡：日常答题 */}
            <SquareModuleCard
              theme="quiz"
              main={
                isExempt ? '班组长免答'
                : remRecord?.result === 'pending' ? '待复查'
                : remRecord?.result === 'fail' ? '复查不合格'
                : remRecord?.result === 'pass' ? `复查合格 ${Math.round(remRecord.remediation_score)}分`
                : isInterrupted ? '答题已中断'
                : taskDone ? `本轮班答题总分：${todayScore}`
                : '未完成本轮班答题'
              }
              sub={
                isExempt ? '今日无需答题'
                : pinnedInfo
                  ? `${pinnedInfo.count || 3}题 · 每题${Math.round(100/(pinnedInfo.count||3))}分`
                  : '管理员尚未发布抽问'
              }
              badge={taskDone ? null : (pinnedInfo ? '待答' : null)}
              warn={isInterrupted || remRecord?.result === 'fail'}
              disabled={!pinnedInfo && !taskDone && !remRecord}
              onClick={pinnedInfo || taskDone || remRecord ? ()=>nav('quiz') : undefined}
            />

            {/* 右卡：月度任务 */}
            {(() => {
              const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
              const itemDone = (itemName) => (workshopStatus || []).some(s =>
                s.relevant &&
                (s.completed_items || []).includes(itemName) &&
                (s.plan_type === '中旬会' ? s.checked_in : s.instructor_confirmed)
              );
              const myRelevant = (workshopStatus || []).filter(s => s.relevant && s.plan_type !== '轮空');
              // 下次待完成的实操（回段/场/中旬会）
              const upcoming = myRelevant
                .filter(s => s.shift_date >= today && !(s.plan_type === '中旬会' ? s.checked_in : s.instructor_confirmed))
                .sort((a,b) => a.shift_date < b.shift_date ? -1 : 1);
              const nextOp = upcoming[0] || null;
              const allItemsDone = yearPlanItems && yearPlanItems.length > 0 && yearPlanItems.every(it => itemDone(it.item));
              const dShort = d => { const x=new Date(d+'T00:00:00'); return `${x.getMonth()+1}月${x.getDate()}日`; };
              // 方案A：主文字 = 下次培训；副文字 = 本月项点进度
              let mainText;
              if (nextOp) {
                const isToday = nextOp.shift_date === today;
                if (nextOp.plan_type === '中旬会') {
                  mainText = `${isToday ? '今日' : '下次'}中旬会回段${isToday ? '' : ' ' + dShort(nextOp.shift_date)}`;
                } else {
                  mainText = `${isToday ? '今日' : '下次'} ${isToday ? '' : dShort(nextOp.shift_date) + ' '}${nextOp.location || '回段'}培训`;
                }
              } else if (yearPlanItems === null) {
                mainText = '加载中…';
              } else if (allItemsDone) {
                mainText = '本月培训已全部完成';
              } else if (myRelevant.length > 0) {
                mainText = '暂无待办实操';
              } else {
                mainText = '本月暂无培训安排';
              }
              return (
                <SquareModuleCard
                  theme="workshop"
                  main={mainText}
                  sub={
                    yearPlanItems && yearPlanItems.length > 0
                      ? `本月 ${yearPlanItems.filter(it=>itemDone(it.item)).length}/${yearPlanItems.length} 项已完成`
                      : '本月暂无培训项点'
                  }
                  badge={allItemsDone ? null : '待完成'}
                  onClick={()=>nav('workshop')}
                />
              );
            })()}
          </div>

          {/* 第二排：休假统筹 | 留言墙 */}
          <div style={{ display:'flex', gap:12, alignItems:'stretch' }}>
            <div style={{ flex:1, minWidth:0, display:'flex' }}>
              <SquareModuleCard
                theme="leave"
                main={`${leaveSummary.total_left}天`}
                mainLabel="总额"
                sub={leaveSummary.breakdown}
                badge={leaveSummary.month_reported ? null : '本月未报'}
                warn={!leaveSummary.month_reported}
                onClick={()=>nav('leave')}
              />
            </div>
            <div style={{ flex:1, minWidth:0, display:'flex' }}>
              <SquareModuleCard
                theme="placeholder"
                customBody={
                  <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:'100%',gap:6}}>
                    <div style={{fontSize:22,opacity:.38}}>＋</div>
                    <div style={{fontSize:11.5,color:'var(--muted)',letterSpacing:.5}}>待开发</div>
                  </div>
                }
              />
            </div>
          </div>

      </div>

      {/* ══ 班表 · 休假（两周）══ */}
      <ShiftCalendar />

      {/* 补答/复查弹窗（保留原逻辑） */}
      <div style={{ display:'none' }}>
        {makeupGrant&&!makeupPrompted&&(()=>{ setTimeout(()=>setMakeupPrompted(true),0); return null; })()}
        {remediationGrant&&!remediationPrompted&&(()=>{ setTimeout(()=>setRemediationPrompted(true),0); return null; })()}
      </div>
      {makeupGrant&&makeupPrompted&&<AppModal
        icon="⏰"
        title="补答提醒"
        body={`管理员已授权补答\n请在 ${makeupGrant.expiresAt?.slice(0,16)} 前完成本套班答题`}
        buttons={[
          {label:'稍后再答',onClick:()=>setMakeupPrompted(false)},
          {label:'立即补答',primary:true,onClick:()=>{ setMakeupPrompted(false); nav('quiz'); }}
        ]}
      />}
      {remediationGrant&&remediationPrompted&&<AppModal
        icon="⚠️"
        title="复查通知"
        body={`班组长已授权本次复查\n请在 ${remediationGrant.expiresAt?.slice(0,16)} 前完成\n本次复查结果将记录在案`}
        buttons={[
          {label:'稍后再答',onClick:()=>setRemediationPrompted(false)},
          {label:'开始复查',primary:true,onClick:()=>{ setRemediationPrompted(false); nav('quiz'); }}
        ]}
      />}

      {/* ══ 板块三：积分榜（SHOW_LEADERBOARD=false 时隐藏，代码保留）══ */}
      {SHOW_LEADERBOARD && (<>
      {lbModal && (
        <div onClick={()=>{setLbModal(null);setLbDetail(null);}} style={{position:'fixed',inset:0,background:'var(--p-black-00-a70)',zIndex:200,display:'flex',alignItems:'flex-end',justifyContent:'center'}}>
          <div onClick={e=>e.stopPropagation()} style={{width:'100%',maxWidth:440,background:'var(--input-bg)',border:'1px solid var(--p-blue-60-a30)',borderRadius:'16px 16px 0 0',padding:'20px 16px 32px',maxHeight:'75vh',overflowY:'auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
              <div style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                {lbDetail?.sessions?.[0]?.avatar
                  ? <img src={lbDetail.sessions[0].avatar} style={{width:44,height:44,borderRadius:'50%',objectFit:'cover',flexShrink:0,border:'2px solid var(--p-blue-60-a40)'}}/>
                  : <div style={{width:44,height:44,borderRadius:'50%',background:'linear-gradient(135deg,var(--p-navy-25),var(--blue))',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,fontWeight:700,color:'var(--text)',flexShrink:0}}>{lbModal.staffName?.[0]}</div>
                }
                <div>
                  <div style={{fontSize:15,fontWeight:700,color:'var(--text)'}}>{lbModal.staffName}</div>
                  <div style={{fontSize:11,color:'var(--muted)',marginTop:2}}>{lbModal.type==='cycle'?'轮班答题记录':'本月答题记录'}</div>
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
      <SectionCard>
        <SecHeader title="积分榜" />
        <div style={{ display:'flex' }}>
          <div style={{ flex:1, padding:'12px 14px' }}>
            <div style={{ fontSize:11, fontWeight:700, color:'var(--text)', marginBottom:2 }}>轮班榜</div>
            <div style={{ fontSize:11, color:'var(--muted)', marginBottom:8 }}>
              {cycleInfo?.label || ''}
            </div>
            {lbCycleFull.length === 0 ? lbEmpty : (showAllCycle ? lbCycleFull : lbCycleFull.slice(0,3)).map((r, i) => (
              <div key={r.staff_id} onClick={async()=>{
                setLbModal({type:'cycle',staffId:r.staff_id,staffName:r.staff_name});
                setLbDetail(null); setLbDetailLoading(true);
                const d = await apiJson(`/api/leaderboard/cycle/member/${r.staff_id}`).catch(()=>null);
                setLbDetail(d); setLbDetailLoading(false);
              }} style={{ display:'flex', alignItems:'center', gap:7, padding:'6px 0', borderBottom: i < lbCycleFull.length-1 ? '1px solid var(--p-navy-22-a70)' : 'none', cursor:'pointer' }}>
                <span style={{ width:18, fontSize: i < 3 ? 13 : 11, textAlign:'center', flexShrink:0,
                  color: ['var(--p-amber-50-h051)','var(--p-blue-74)','var(--p-amber-50)'][i] || 'var(--muted)' }}>{rankIcon(i)}</span>
                <span style={{ flex:1, fontSize:11, color:'var(--text)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.staff_name}</span>
                {r.is_instructor?<span style={{fontSize:11,padding:'1px 5px',borderRadius:8,background:'var(--p-indigo-67-a15)',border:'1px solid var(--p-indigo-67-a40)',color:'var(--p-blue-82)',flexShrink:0,marginRight:2}}>教员</span>:null}
                <span style={{ fontSize:11, fontWeight:700, color:'var(--gold)', flexShrink:0 }}>{r.total_points}</span>
              </div>
            ))}
            {lbCycleFull.length > 3 && (
              <div onClick={()=>setShowAllCycle(v=>!v)} style={{textAlign:'center',marginTop:8,fontSize:13,color:'var(--p-blue-68)',cursor:'pointer',fontWeight:600,letterSpacing:0.5}}>
                {showAllCycle ? '收起 ▲' : `查看全部 ${lbCycleFull.length} 人 ▼`}
              </div>
            )}
          </div>
          <HalfDivider />
          <div style={{ flex:1, padding:'12px 14px' }}>
            <div style={{ fontSize:11, fontWeight:700, color:'var(--text)', marginBottom:10 }}>总积分榜</div>
            {lbTotalFull.length === 0 ? lbEmpty : (showAllTotal ? lbTotalFull : lbTotalFull.slice(0,3)).map((r, i) => (
              <div key={r.staff_id} onClick={async()=>{
                setLbModal({type:'total',staffId:r.staff_id,staffName:r.staff_name});
                setLbDetail(null); setLbDetailLoading(true);
                const d = await apiJson(`/api/leaderboard/alltime/member/${r.staff_id}`).catch(()=>null);
                setLbDetail(d); setLbDetailLoading(false);
              }} style={{ display:'flex', alignItems:'center', gap:7, padding:'6px 0', borderBottom: i < lbTotalFull.length-1 ? '1px solid var(--p-navy-22-a70)' : 'none', cursor:'pointer' }}>
                <span style={{ width:18, fontSize: i < 3 ? 13 : 11, textAlign:'center', flexShrink:0,
                  color: ['var(--p-amber-50-h051)','var(--p-blue-74)','var(--p-amber-50)'][i] || 'var(--muted)' }}>{rankIcon(i)}</span>
                <span style={{ flex:1, fontSize:11, color:'var(--text)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.staff_name}</span>
                {r.is_instructor?<span style={{fontSize:11,padding:'1px 5px',borderRadius:8,background:'var(--p-indigo-67-a15)',border:'1px solid var(--p-indigo-67-a40)',color:'var(--p-blue-82)',flexShrink:0,marginRight:2}}>教员</span>:null}
                <span style={{ fontSize:11, fontWeight:700, color:'var(--gold)', flexShrink:0 }}>{r.total_points}</span>
              </div>
            ))}
            {lbTotalFull.length > 3 && (
              <div onClick={()=>setShowAllTotal(v=>!v)} style={{textAlign:'center',marginTop:8,fontSize:13,color:'var(--p-blue-68)',cursor:'pointer',fontWeight:600,letterSpacing:0.5}}>
                {showAllTotal ? '收起 ▲' : `查看全部 ${lbTotalFull.length} 人 ▼`}
              </div>
            )}
          </div>
        </div>
      </SectionCard>

      </>)}

      <div style={{ textAlign:'center' }}>
        <button onClick={() => nav('admin')} style={{ background:'none', border:'none', color:'var(--muted)', fontSize:11, cursor:'pointer', textDecoration:'underline', fontFamily:'var(--font)' }}>管理员后台</button>
      </div>

    </div>
  );
}

export default HomeScreen;
