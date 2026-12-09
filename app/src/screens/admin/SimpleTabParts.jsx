// screens/admin/SimpleTabParts.jsx
//
// 三个「简单 tab」的渲染内容（从 AdminScreen.jsx 抽出，2026-11-27）
//
// 为什么放一起而不是各一个文件：
//   logs 28 行、devices 66 行、leave 208 行，都只显示一块内容，
//   各建一个文件反而更零碎。同一主题（都是「只读查看类」）放一起。
//
// 三个组件都不含 state —— 数据由 AdminScreen 传进来，
// 这样搬动时不改变任何数据流向，风险最低。
//
// 注意 LeaveTab 的 reviewLeave 是 props 传进来的：
//   批准/驳回后要刷新列表，刷新逻辑仍在 AdminScreen 里，
//   组件只负责「点了按钮调用一下」。

import { useState, useEffect } from "react";
import { apiJson } from "../../shared.jsx";


// ─── 周报批用的小组件（老韩 2026-12-01：本周+下周同屏，换色区分）──────────
// 为什么不做成切换：来回切换容易看错周（他说「不会因为切换问题看错周」）。
// 两个框并排，标题带「本周/下周」，框色不同，一眼能分清。

/** 一周的外框：左色条 + 淡色底 + 标签。tone = {b:边框色, bg:底色, fg:文字色} */
function WeekPanel({ batch, tone, tag, tagNote, children }) {
  return (
    <div style={{
      border:`1.5px solid ${tone.b}`, borderLeft:`4px solid ${tone.strong}`,
      background:tone.bg, borderRadius:9, padding:'9px 11px',
      boxShadow:`inset 0 0 0 1px ${tone.glow}`,
    }}>
      <div style={{display:'flex',alignItems:'center',gap:7,marginBottom:batch?8:3,flexWrap:'wrap'}}>
        <span style={{fontSize:11,fontWeight:800,color:'#0d1b2a',
          background:tone.strong,padding:'2px 8px',borderRadius:5,letterSpacing:0.5}}>{tag}</span>
        {batch && (
          <span style={{fontSize:10.5,color:'var(--muted)'}}>
            {batch.week_start.slice(5)} ~ {batch.week_end.slice(5)}
          </span>
        )}
        {tagNote && <span style={{fontSize:9.5,color:'var(--muted)',opacity:0.75}}>{tagNote}</span>}
        {batch?.reported_at && (
          <span style={{marginLeft:'auto',fontSize:9.5,padding:'1px 6px',borderRadius:5,
            background:'rgba(92,194,124,0.16)',border:'1px solid rgba(92,194,124,0.5)',color:'#5cc27c'}}>已报</span>
        )}
      </div>
      {children}
    </div>
  );
}

/** 一周的详细内容：汇总 + 每日人数条 + 名单 */
function LeaveWeekDetail({ batch, emptyText, refreshKey = 0, picked, togglePick }) {
  // DETAIL_TOGGLE_V1：名单只显示「12-16~12-17（年休）1.5天」，看不到这条批没批；
  // 老韩 2026-12-09 看到蔡一凡已批准仍以为「还在待批」。默认收起，点人展开状态与对接情况。
  const [openId, setOpenId] = useState(null);
  if (!batch) return <div style={{fontSize:11,color:'var(--muted)'}}>加载中…</div>;
  const STATUS_TEXT = {
    submitted: '待审批', locked: '已批准', reported: '已报车场组',
    released: '休假中', verified: '已销假', cancel_pending: '申请撤销',
  };
  const STATUS_COLOR = {
    submitted: '#e8a726', locked: '#5cc27c', reported: '#5cc27c',
    released: '#6ba5fb', verified: 'var(--muted)', cancel_pending: '#e8723c',
  };
  return (
    <>
      {/* 汇总行 */}
      <div style={{display:'flex',alignItems:'center',gap:9,marginBottom:7,fontSize:11,flexWrap:'wrap'}}>
        <span style={{color:'var(--text)'}}>休假 <b>{batch.total_people}</b> 人</span>
        <span style={{color:'var(--muted)'}}>日名额 {batch.quota} 人</span>
        {batch.over_quota_days?.length > 0 && (
          <span style={{color:'#e8723c',fontWeight:700}}>⚠ {batch.over_quota_days.length} 天超名额</span>
        )}
      </div>

      {/* 每日人数条形 */}
      <div style={{display:'flex',gap:4,marginBottom:9}}>
        {batch.per_day.map(d=>{
          const over = d.count > batch.quota;
          return (
            <div key={d.date} style={{flex:1,textAlign:'center'}}>
              <div style={{fontSize:9,color:'var(--muted)',marginBottom:3}}>{d.label}</div>
              <div style={{
                height:24,borderRadius:6,display:'flex',alignItems:'center',justifyContent:'center',
                fontSize:11,fontWeight:800,
                background: d.count===0 ? 'var(--card-deep)' : over ? 'rgba(232,114,60,0.22)' : 'rgba(91,155,250,0.20)',
                border: `1px solid ${d.count===0 ? 'var(--border)' : over ? 'rgba(232,114,60,0.6)' : 'rgba(91,155,250,0.5)'}`,
                color: d.count===0 ? 'var(--muted)' : over ? '#e8723c' : '#7ec8f0',
              }}>{d.count}</div>
              <div style={{fontSize:8.5,color:'var(--muted)',marginTop:2}}>{d.date.slice(8)}</div>
            </div>
          );
        })}
      </div>

      {/* 名单 */}
      {batch.people.length === 0 ? (
        <div style={{fontSize:11,color:'var(--muted)',padding:'8px 0',textAlign:'center'}}>{emptyText}</div>
      ) : (
        <div>
          {batch.people.map((p,i)=>{
            const open = openId === p.staff_id;
            // 这一周里有没有还没批的（红色要能一眼看出来）
            return (
            <div key={p.staff_id+'-'+refreshKey}>
              <div style={{display:'flex',alignItems:'center',gap:8,padding:'5px 0',
                  borderBottom:(!open&&i<batch.people.length-1)?'1px solid var(--border)':'none',fontSize:11}}>
                <span style={{width:14,color:'var(--muted)',fontSize:9.5}}>{i+1}</span>
                <span style={{fontWeight:700,color:'var(--text)',minWidth:50}}>{p.real_name}</span>
                <span style={{flex:1,color:'var(--muted)',fontSize:10}}>
                  {p.items.map(it=>`${it.start.slice(5)}~${it.end.slice(5)}${it.leave_type?'（'+it.leave_type+'）':''}`).join('、')}
                </span>
                {p.items.some(it=>it.status==='submitted') && (
                  <span style={{fontSize:9,color:'#e8a726',fontWeight:700}}>待批</span>
                )}
                <span style={{fontWeight:700,color:'var(--text)'}}>{p.total_days}天</span>
                {/* DETAIL_BTN_V1：整行 onClick 在浏览器里点不动（实测），改用独立按钮 */}
                <button onClick={()=>setOpenId(open?null:p.staff_id)}
                  title={open?'收起':'看这条批没批'}
                  style={{fontSize:9,lineHeight:1,padding:'2px 4px',borderRadius:4,cursor:'pointer',
                    background:'transparent',border:'1px solid var(--border)',color:'var(--muted)'}}>
                  {open?'▴':'▾'}
                </button>
              </div>
              {open && (
                <div style={{padding:'3px 0 6px 22px',fontSize:10,color:'var(--muted)',lineHeight:1.9}}>
                  {p.items.map((it,k)=>(
                    <div key={k} style={{display:'flex',alignItems:'center',gap:5}}>
                      {picked && (
                        <input type="checkbox" checked={!!picked['r'+it.id]}
                          onChange={()=>togglePick('r'+it.id)} style={{margin:0,cursor:'pointer'}}/>
                      )}
                      <span>
                      {it.start.slice(5)}~{it.end.slice(5)}　{it.leave_type||'—'}　{it.days}天
                      {it.status && (
                        <span style={{marginLeft:6,fontWeight:700,color:STATUS_COLOR[it.status]||'var(--text)'}}>
                          {STATUS_TEXT[it.status]||it.status}
                        </span>
                      )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );})}
        </div>
      )}
    </>
  );
}

/** 休假审批：周报批清单 + 待批列表 + 驳回弹窗 */
export function LeaveTab({
  refreshKey = 0,
  weekBatch, weekLoading, weekAnchor, setWeekAnchor,
  thisWeekBatch, loadBothWeeks,
  leavePending, leavePendLoading, loadLeavePending,
  rejectModal, setRejectModal, rejectReason, setRejectReason,
  reviewLeave, loadWeekBatch, hdrs,
  copyBatchText, markReported,
}) {
  // 周报批两种格式（老韩 2026-11-25 10:00 定的）：
  //   report     = 发车场组的汇总清单（带每日人数）
  //   attendance = 报给考勤员的逐条格式（一人一行，含班次连写、共N天实际M天）
  // 两个都要有独立的复制按钮和预览区。
  // PICK_COPY_PANEL_V1（老韩 2026-12-09）：改成 todo 式勾选再复制。
  // 旧版只有一个「复制」按钮、内容写死是下周那一份 → 本周临时补报的假（盛成 12/11 续休）
  // 根本发不出去。现在每条假各自一个勾选框，勾谁复制谁。
  //   mode: 'report' 发车场组 / 'attendance' 报考勤员
  const [pickMode, setPickMode] = useState('attendance');
  const [picked, setPicked] = useState({});
  const [copiedWhich, setCopiedWhich] = useState('');   // 复制反馈

  const togglePick = (key) => setPicked(p => ({ ...p, [key]: !p[key] }));

  // ── 发车场组模板：按周分段 + 按天合并 + 整周补齐 7 天（RELIEF_MERGE_WEEK_V1）──
  // 老韩 2026-12-09：原来每条记录各出一段，同一天会出现好几行「1人」，车场组没法用。
  // 现在的口径：
  //   · 勾中的记录按「周」分组成段（本周 / 下周各一段，只出现勾到的那几周）
  //   · 同一天多人合并成一行、人数相加
  //   · 整周 7 天全列：正休写「休息」，工作日没人写「0人」（车场组要知道这不是漏发）
  //   · 每段带小计，末尾给合计 + 那句固定收尾
  const pad2 = (n) => String(n).padStart(2, '0');
  const addDays2 = (ds, n) => {
    const [y, m, d] = ds.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + n));
    return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
  };
  const mondayOfStr = (ds) => {
    const [y, m, d] = ds.split('-').map(Number);
    const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;   // 周一=0
    return addDays2(ds, -dow);
  };
  const md2 = (ds) => `${parseInt(ds.slice(5, 7))}/${parseInt(ds.slice(8))}`;
  const WD2 = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  const buildReliefText = (rows) => {
    if (!rows.length) return '';
    // weekStart → (date → {shift, count})
    const buckets = new Map();
    for (const r of rows) {
      let c = r.start, guard = 0;
      while (c <= r.end && guard++ < 60) {
        const ws = mondayOfStr(c);
        if (!buckets.has(ws)) buckets.set(ws, new Map());
        const dm = buckets.get(ws);
        if (!dm.has(c)) dm.set(c, { shift: '', count: 0 });
        dm.get(c).count += 1;
        c = addDays2(c, 1);
      }
    }
    // 班次查表（从两个 weekBatch 的 per_day 里取，避免再发请求）
    const shiftOf = {};
    for (const b of [thisWeekBatch, weekBatch]) {
      for (const d of (b?.per_day || [])) shiftOf[d.date] = d.shift || '';
    }

    const weeks = [...buckets.keys()].sort();
    const out = [];
    out.push(`乘务四组顶班需求（${md2(weeks[0])}-${md2(addDays2(weeks[weeks.length - 1], 6))}）`);

    let totalWork = 0, totalMan = 0;
    for (const ws of weeks) {
      const we = addDays2(ws, 6);
      const dm = buckets.get(ws);
      // 本周/下周 用接口给的周判断，别用设备本地时间算（手机时区/跨零点会错）
      const isThis = thisWeekBatch && thisWeekBatch.week_start === ws;
      out.push('');
      out.push(`【${isThis ? '本周' : '下周'}】${md2(ws)}-${md2(we)}`);

      let work = 0, man = 0;
      for (let i = 0; i < 7; i++) {                 // 整周补齐 7 天
        const ds = addDays2(ws, i);
        const [y, m, d] = ds.split('-').map(Number);
        const wd = WD2[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
        const shift = shiftOf[ds] || '';
        if (shift === '休息') {
          out.push(`${wd} ${md2(ds)}  休息`);
        } else {
          const n = dm.has(ds) ? dm.get(ds).count : 0;
          if (n > 0) { work++; man += n; }
          out.push(`${wd} ${md2(ds)}  ${shift ? shift.replace('班', '') : ''}  ${n}人`);
        }
      }
      out.push(`小计 ${work} 天，${man} 人次`);
      totalWork += work; totalMan += man;
    }
    out.push('');
    out.push(`合计 ${totalWork} 天，${totalMan} 人次`);
    out.push('麻烦安排顶班人员，确认后回复我。');
    return out.join('\n');
  };

  // 本周/下周 两条 weekBatch 记录拼成一张「按条可选」的清单
  const pickRows = [
    thisWeekBatch && { week: thisWeekBatch, tag: '本周', color: '#5b9bfa' },
    weekBatch && { week: weekBatch, tag: '下周', color: '#5cc27c' },
  ].filter(Boolean).flatMap(({ week, tag, color }) =>
    (week.record_texts || []).map(rt => ({ ...rt, tag, color, key: 'r' + rt.id }))
  );

  // CROSS_WEEK_SPLIT_V1（老韩 2026-12-09 定）：跨周的假按「周」拆成两条，各带跨周标识。
  // 为什么不能去重成一条：吴卓群 12-11~12-17 横跨两周，只勾本周那段时，
  // 下周 12-14~12-17 的顶班需求就没人报了 —— 车场组那周少一个人。
  // 拆条之后：本周段（12-11~12-13）、下周段（12-14~12-17）各自独立可勾，
  // 各自标「跨周」，勾一段不影响另一段，也不会漏。
  const _splitRaw = [];
  for (const r of pickRows) {
    const ws = mondayOfStr(r.start), we = mondayOfStr(r.end);
    if (ws === we) {
      _splitRaw.push({ ...r, crossWeek: false });
      continue;
    }
    // 跨周：按周切片，每片一条
    let c = r.start, guard = 0;
    while (c <= r.end && guard++ < 60) {
      const wStart = mondayOfStr(c);
      let wEnd = addDays2(wStart, 6);
      if (wEnd > r.end) wEnd = r.end;
      // SPLIT_TAG_V1：tag 要按切片所属周算，不能沿用源记录那条的 tag
      // （吴卓群下一周那段原来误标成「本周」，因为源记录来自本周 weekBatch）
      const isThis = thisWeekBatch && thisWeekBatch.week_start === wStart;
      _splitRaw.push({
        ...r,
        start: c,
        end: wEnd,
        key: 'r' + r.id + '_' + wStart,
        crossWeek: true,
        tag: isThis ? '本周' : '下周',
      });
      c = addDays2(wEnd, 1);
    }
  }
  // SPLIT_DEDUPE_KEY_V1：同一条「记录×周」会在本周、下周两个 weekBatch 里各出现一次，
  // 拆条后按 key（记录id + 周一日期）去重，保证每个「记录×周」只勾一次。
  const seenKeys = new Set();
  const dedupRows = _splitRaw.filter(x => {
    if (seenKeys.has(x.key)) return false;
    seenKeys.add(x.key);
    return true;
  });

  const pickedRows = dedupRows.filter(r => picked[r.key]);
  // 发车场组走合并分段模板；报考勤员仍是一人一行（考勤员要逐条对纸质单）
  const pickedText = pickMode === 'report'
    ? buildReliefText(pickedRows)
    : pickedRows.map(r => r.attendance).join('\n');
  const pickAll = () => {
    const next = {};
    for (const r of dedupRows) next[r.key] = true;
    setPicked(next);
  };
  return (
      <div style={{padding:'0 2px'}}>
        {/* ══ 周报批清单（老韩 2026-12-01：本周+下周同屏，不切换，换色区分）══ */}
        <div style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:11,padding:'11px 13px',marginBottom:12}}>
          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10,flexWrap:'wrap'}}>
            <span style={{fontSize:12.5,fontWeight:700,color:'var(--text)'}}>周报批清单</span>
            <button onClick={loadBothWeeks}
              style={{marginLeft:'auto',fontSize:11,padding:'4px 11px',borderRadius:6,cursor:'pointer',
                background:'var(--card-deep)',border:'1px solid var(--border)',color:'var(--text)'}}>刷新</button>
          </div>

          {weekLoading && !thisWeekBatch && !weekBatch && (
            <div style={{fontSize:11.5,color:'var(--muted)',padding:'14px 0',textAlign:'center'}}>加载中…</div>
          )}

          {/* 本周（蓝）— 排顶班用，紧急申请要能立刻看到 */}
          <WeekPanel
            batch={thisWeekBatch}
            tone={{b:'rgba(91,155,250,0.85)', strong:'#5b9bfa', bg:'rgba(91,155,250,0.13)', fg:'#7ec8f0', glow:'rgba(91,155,250,0.10)'}}
            tag="本周" tagNote="排顶班看这里"
            emptyText="本周无已批准的休假"
          >
            <LeaveWeekDetail batch={thisWeekBatch} emptyText="本周无已批准的休假" refreshKey={refreshKey}
              picked={picked} togglePick={togglePick} />
          </WeekPanel>

          {/* 下周（绿）— 报车场组用 */}
          <div style={{marginTop:10}}>
            <WeekPanel
              batch={weekBatch}
              tone={{b:'rgba(92,194,124,0.85)', strong:'#5cc27c', bg:'rgba(92,194,124,0.13)', fg:'#5cc27c', glow:'rgba(92,194,124,0.10)'}}
              tag="下周" tagNote="报车场组用"
              emptyText="下周无已批准的休假"
            >
              {weekBatch && (
                <>
                  <LeaveWeekDetail batch={weekBatch} emptyText="下周无已批准的休假" refreshKey={refreshKey}
                  picked={picked} togglePick={togglePick} />

                  {/* PICK_COPY_V1：按条勾选复制已接管这里（老韩 2026-12-09）——
                      原来这块只有一个「复制」按钮、内容固定是下周那一份，
                      本周临时补报的假（如盛成 12/11 续休的病假）根本发不出去。 */}

                  {/* ── 顶班需求：直接嵌在这里，不再单开一块（老韩 2026-12-08）──
                      本周面板不放这个：本周安排上周已定，只有临时紧急才变。
                      下周才是要拿去跟车场组要人的那一周。 */}
                  <ReliefInline hdrs={hdrs} weekStart={weekBatch.week_start} refreshKey={refreshKey} />

                  {weekBatch.reported_at && (
                    <div style={{fontSize:10.5,color:'#5cc27c',marginTop:8,textAlign:'center'}}>
                      已于 {weekBatch.reported_at} 报车场组
                    </div>
                  )}  {/* MERGE_RELIEF_V2 */}

                </>
              )}
            </WeekPanel>
          </div>
        </div>


        {/* ══ 顶班对接（老韩 2026-11-25）══
            按条标记「这个人这周的顶班我跟车场组对好了」，
            并推送整周逐日顶班需求到四组办事情群。
            三人各自对接的人不会重复要、也不会漏。 */}
        {/* 顶班对接已并入「下周」面板（老韩 2026-12-08）：一块里看完，不用两处各对一遍 */}

        {/* ══ 按条勾选复制（PICK_COPY_PANEL_V1 老韩 2026-12-09）══
            全板块唯一的复制入口。勾哪几条就复制哪几条，本周临时补报的假也能单独发。 */}
        <div style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:11,
          padding:'11px 13px',marginTop:12,marginBottom:12}}>
          <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:9,flexWrap:'wrap'}}>
            <span style={{fontSize:12.5,fontWeight:700,color:'var(--text)'}}>勾选复制</span>
            <span style={{fontSize:10,color:'var(--muted)'}}>勾中几条就复制几条</span>
            <span style={{marginLeft:'auto',fontSize:10,color:'var(--muted)'}}>已选 {pickedRows.length} 条</span>
          </div>

          {/* 两种用途 */}
          <div style={{display:'flex',gap:6,marginBottom:9}}>
            {[['attendance','报考勤员'],['report','发车场组']].map(([k,label])=>(
              <button key={k} onClick={()=>setPickMode(k)}
                style={{flex:1,padding:'6px 0',borderRadius:7,fontSize:11.5,cursor:'pointer',
                  fontWeight: pickMode===k ? 700 : 400,
                  background: pickMode===k ? 'rgba(91,155,250,0.18)' : 'transparent',
                  border:`1px solid ${pickMode===k?'rgba(91,155,250,0.55)':'var(--border)'}`,
                  color: pickMode===k ? '#7ec8f0' : 'var(--muted)'}}>
                {label}
              </button>
            ))}
          </div>

          {/* 逐条勾选 */}
          {dedupRows.length === 0 ? (
            <div style={{fontSize:11,color:'var(--muted)',padding:'10px 0',textAlign:'center'}}>本周、下周都没有休假记录</div>
          ) : (
            <>
              <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:6}}>
                <button onClick={pickAll}
                  style={{fontSize:10,padding:'2px 8px',borderRadius:5,cursor:'pointer',
                    background:'transparent',border:'1px solid var(--border)',color:'var(--muted)'}}>全选</button>
                <button onClick={()=>setPicked({})}
                  style={{fontSize:10,padding:'2px 8px',borderRadius:5,cursor:'pointer',
                    background:'transparent',border:'1px solid var(--border)',color:'var(--muted)'}}>清空</button>
              </div>
              <div style={{display:'flex',flexDirection:'column',gap:2,marginBottom:9}}>
                {dedupRows.map(r=>(
                  <label key={r.key} style={{display:'flex',alignItems:'center',gap:7,padding:'5px 0',
                    borderBottom:'1px solid var(--border)',fontSize:10.5,cursor:'pointer'}}>
                    <input type="checkbox" checked={!!picked[r.key]} onChange={()=>togglePick(r.key)}
                      style={{margin:0,cursor:'pointer',flexShrink:0}}/>
                    <span style={{fontSize:9,padding:'0 4px',borderRadius:4,fontWeight:700,
                      background:r.tag==='本周'?'rgba(91,155,250,0.18)':'rgba(92,194,124,0.18)',
                      color:r.tag==='本周'?'#7ec8f0':'#5cc27c',flexShrink:0}}>{r.tag}</span>
                    <span style={{color:'var(--text)',minWidth:40}}>{r.real_name||''}</span>
                    <span style={{color:'var(--muted)',flexShrink:0}}>{r.start.slice(5)}~{r.end.slice(5)}</span>
                    <span style={{color:'var(--muted)'}}>{r.leave_type}</span>
                    {r.crossWeek && <span style={{fontSize:9,color:'#7ec8f0',fontWeight:700}}>跨周</span>}
                    {r.status==='submitted' && <span style={{fontSize:9,color:'#e8a726',fontWeight:700}}>待批</span>}
                  </label>
                ))}
              </div>

              {/* 预览 */}
              <pre style={{
                margin:0,padding:'9px 10px',borderRadius:8,fontSize:10.5,lineHeight:1.7,
                background:'var(--card-deep)',border:'1px solid var(--border)',
                color:'var(--text)',whiteSpace:'pre-wrap',wordBreak:'break-all',
                maxHeight:180,overflowY:'auto',fontFamily:'inherit',
              }}>{pickedText || '（还没勾选任何一条）'}</pre>

              <div style={{display:'flex',gap:7,marginTop:9}}>
                <button disabled={!pickedRows.length}
                  onClick={()=>{
                    navigator.clipboard.writeText(pickedText).then(()=>{
                      setCopiedWhich('pick'); setTimeout(()=>setCopiedWhich(''), 1800);
                    });
                  }}
                  style={{flex:1,padding:'8px 0',borderRadius:8,fontSize:12,fontWeight:700,
                    cursor: pickedRows.length ? 'pointer' : 'not-allowed',
                    opacity: pickedRows.length ? 1 : 0.45,
                    background:'rgba(91,155,250,0.18)',border:'1px solid rgba(91,155,250,0.5)',color:'#7ec8f0'}}>
                  {copiedWhich==='pick' ? '✓ 已复制' : `复制已选 ${pickedRows.length} 条`}
                </button>
                {weekBatch && !weekBatch.reported_at && (
                  <button onClick={markReported}
                    style={{flex:1,padding:'8px 0',borderRadius:8,fontSize:12,fontWeight:700,cursor:'pointer',
                      background:'rgba(92,194,124,0.18)',border:'1px solid rgba(92,194,124,0.5)',color:'#5cc27c'}}>
                    标记已报
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* ══ 申报截止通知（老韩 2026-11-25）══
            周三 16:50 cron 自动发预览到办事群，
            三人任一确认后点「确认发到大群」发到乘务四组大群。 */}
        <WindowClosedBlock hdrs={hdrs} weekStart={weekBatch?.week_start} />

        <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}>
          <span style={{fontSize:12.5,fontWeight:700,color:'var(--text)'}}>休假审批</span>
          <span style={{fontSize:10.5,color:'var(--muted)'}}>待审 {leavePending.length} 条</span>
          <button onClick={loadLeavePending}
            style={{marginLeft:'auto',fontSize:11,padding:'4px 10px',borderRadius:6,background:'var(--card)',border:'1px solid var(--border)',color:'var(--text)',cursor:'pointer'}}>刷新</button>
        </div>

        {leavePendLoading && <div style={{fontSize:11.5,color:'var(--muted)',padding:'20px 0',textAlign:'center'}}>加载中…</div>}
        {!leavePendLoading && leavePending.length===0 && (
          <div style={{fontSize:11.5,color:'var(--muted)',padding:'24px 0',textAlign:'center'}}>没有待审的休假申请</div>
        )}

        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          {leavePending.map(r=>{
            const isCancel = r.status==='cancel_pending';
            const bal = r.balance;
            return (
            <div key={r.id} style={{background:'var(--card)',border:`1px solid ${isCancel?'rgba(232,167,38,0.55)':'var(--border)'}`,borderRadius:11,padding:'11px 13px'}}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
                <span style={{fontSize:13,fontWeight:700,color:'var(--text)'}}>{r.real_name||r.name||r.staff_id}</span>
                <span style={{fontSize:10,color:'var(--muted)'}}>{r.staff_id}</span>
                <span style={{fontSize:10.5,padding:'1px 7px',borderRadius:5,
                  background:'rgba(91,155,250,0.16)',border:'1px solid rgba(91,155,250,0.4)',color:'#7ec8f0'}}>{r.leave_type}</span>
                {isCancel && (
                  <span style={{fontSize:10,padding:'1px 7px',borderRadius:5,
                    background:'rgba(232,167,38,0.16)',border:'1px solid rgba(232,167,38,0.5)',color:'#e8a726'}}>撤销待批</span>
                )}
                <span style={{marginLeft:'auto',fontSize:10,color:'var(--muted)'}}>{r.created_at}</span>
              </div>
              <div style={{fontSize:12.5,color:'var(--text)',marginBottom:6}}>
                {r.start_date} ~ {r.end_date}
                <span style={{marginLeft:8,fontSize:11.5,fontWeight:700,color:isCancel?'var(--muted)':'var(--p-amber-61,#e4bd48)'}}>扣 {r.days} 天</span>
              </div>

              {/* 撤销原因 */}
              {isCancel && r.cancel_reason && (
                <div style={{fontSize:11,color:'#e8a726',background:'rgba(232,167,38,0.10)',
                  border:'1px solid rgba(232,167,38,0.3)',borderRadius:8,padding:'6px 9px',marginBottom:8,lineHeight:1.6}}>
                  撤销原因：{r.cancel_reason}
                </div>
              )}

              {/* 余额提示（仅年休） */}
              {bal && (
                <div style={{
                  fontSize:10.5,lineHeight:1.7,marginBottom:8,padding:'6px 9px',borderRadius:8,
                  background: bal.enough ? 'rgba(92,194,124,0.10)' : 'rgba(232,114,60,0.12)',
                  border: `1px solid ${bal.enough ? 'rgba(92,194,124,0.32)' : 'rgba(232,114,60,0.42)'}`,
                  color: bal.enough ? '#5cc27c' : '#e8723c',
                }}>
                  年休余额 {bal.left} 天（应得 {bal.total} · 已休 {bal.used}）
                  ，本次扣 {bal.need} 天 → 批后剩 <b>{bal.after}</b> 天
                  {!bal.enough && <><br/>余额不够，请人工确认后再批</>}
                </div>
              )}

              <div style={{display:'flex',gap:8}}>
                {isCancel ? (
                  <>
                    <button onClick={()=>reviewLeave(r.id,'approve-cancel')}
                      style={{flex:1,padding:'7px 0',borderRadius:8,fontSize:12,fontWeight:700,cursor:'pointer',
                        background:'rgba(92,194,124,0.18)',border:'1px solid rgba(92,194,124,0.5)',color:'#5cc27c'}}>同意撤销</button>
                    <button onClick={()=>reviewLeave(r.id,'reject-cancel','撤销未被同意')}
                      style={{flex:1,padding:'7px 0',borderRadius:8,fontSize:12,cursor:'pointer',
                        background:'transparent',border:'1px solid var(--p-red-60)',color:'var(--p-red-60)'}}>不同意</button>
                  </>
                ) : (
                  <>
                    <button onClick={()=>reviewLeave(r.id,'approve')}
                      style={{flex:1,padding:'7px 0',borderRadius:8,fontSize:12,fontWeight:700,cursor:'pointer',
                        background:bal&&!bal.enough?'rgba(232,114,60,0.18)':'rgba(92,194,124,0.18)',
                        border:`1px solid ${bal&&!bal.enough?'rgba(232,114,60,0.55)':'rgba(92,194,124,0.5)'}`,
                        color:bal&&!bal.enough?'#e8723c':'#5cc27c'}}>批准</button>
                    <button onClick={()=>{setRejectModal(r);setRejectReason('');}}
                      style={{flex:1,padding:'7px 0',borderRadius:8,fontSize:12,cursor:'pointer',
                        background:'transparent',border:'1px solid var(--p-red-60)',color:'var(--p-red-60)'}}>驳回</button>
                  </>
                )}
              </div>
            </div>
            );
          })}
        </div>

        {/* 导出Excel 放在整个休假板块最下方（老韩 2026-12-08）：在休假审批列表之后 */}
        <div style={{marginTop:14,paddingTop:12,borderTop:'1px dashed var(--border)'}}>
          <button onClick={async () => {
              try {
                const base = (typeof window !== 'undefined' && window.__API_BASE__) || '';
                const yr = (weekBatch?.week_start || new Date().toISOString()).slice(0,4);
                const res = await fetch(`${base}/api/leave/export?year=${yr}`, { headers: hdrs() });
                if (!res.ok) throw new Error('导出失败 ' + res.status);
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `乘务四组休假记录_${yr}.xlsx`;
                document.body.appendChild(a); a.click();
                document.body.removeChild(a); URL.revokeObjectURL(url);
              } catch (e) { alert(String(e.message || e)); }
            }}
            style={{width:'100%',padding:'10px 0',borderRadius:9,fontSize:12.5,fontWeight:700,cursor:'pointer',
              background:'rgba(232,167,38,0.16)',border:'1px solid rgba(232,167,38,0.5)',color:'#e8a726'}}>
            ⬇ 导出Excel（全年休假记录）
          </button>
        </div>  {/* EXPORT_BOTTOM_V2 */}

        {rejectModal && (
          <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.65)',display:'flex',alignItems:'center',justifyContent:'center',padding:20,zIndex:50}}
            onClick={()=>setRejectModal(null)}>
            <div onClick={e=>e.stopPropagation()} style={{width:'100%',maxWidth:340,background:'var(--card)',border:'1px solid var(--border)',borderRadius:16,padding:'18px 16px'}}>
              <div style={{fontSize:14,fontWeight:700,color:'var(--text)',marginBottom:10}}>驳回 {rejectModal.real_name||rejectModal.staff_id} 的申请</div>
              <input value={rejectReason} onChange={e=>setRejectReason(e.target.value)}
                placeholder="驳回原因（会告知本人）" maxLength={60}
                style={{width:'100%',boxSizing:'border-box',background:'var(--card-deep)',border:'1px solid var(--border)',borderRadius:9,padding:'9px 11px',fontSize:12.5,color:'var(--text)',outline:'none',marginBottom:12}} />
              <div style={{display:'flex',gap:8}}>
                <button onClick={()=>setRejectModal(null)}
                  style={{flex:1,padding:'9px 0',borderRadius:9,fontSize:12.5,background:'var(--card-deep)',border:'1px solid var(--border)',color:'var(--text)',cursor:'pointer'}}>取消</button>
                <button onClick={()=>reviewLeave(rejectModal.id,'reject',rejectReason||'未说明')}
                  style={{flex:1,padding:'9px 0',borderRadius:9,fontSize:12.5,fontWeight:700,background:'rgba(220,80,80,0.85)',border:'1px solid rgba(220,80,80,0.6)',color:'#fff',cursor:'pointer'}}>确认驳回</button>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}

/** 登录/答题设备留痕（只记录不拦截，用途是发现替人答题） */
export function DevicesTab({ devices, setDevices, hdrs }) {
  const d = devices;
  const card = {background:'var(--card)',border:'1px solid var(--border)',borderRadius:10,padding:12,marginBottom:10};
  const h = {fontSize:11,color:'var(--muted)',fontWeight:600,letterSpacing:0.5,marginBottom:8};
  if(!d) return <div className="card"><div style={{fontSize:13,color:'var(--muted)'}}>加载中…</div></div>;
  return (
      <div>
        <div className="card">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
            <div style={{fontSize:13,fontWeight:700,color:'var(--text)'}}>🔍 登录/答题设备留痕</div>
            <button onClick={()=>apiJson('/api/admin/login-devices?days=7',{headers:hdrs()}).then(setDevices).catch(()=>{})}
              style={{fontSize:11,color:'var(--blue)',background:'none',border:'none',cursor:'pointer'}}>刷新</button>
          </div>
          <div style={{fontSize:11,color:'var(--muted)',lineHeight:1.7,marginBottom:10}}>
            只记录、不拦截。用途是发现「用别人工号答题」。<br/>
            统计口径是<b>今天</b>：一个人用了几台设备、一台设备被几个人用。
          </div>

          <div style={card}>
            <div style={h}>⚠ 今天用了多台设备</div>
            {d.multiDevice.length===0
              ? <div style={{fontSize:12,color:'var(--muted)'}}>无 —— 每人只用了一台</div>
              : d.multiDevice.map(x=>(
                  <div key={x.staffId} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'1px solid var(--p-navy-22-a30)',fontSize:12}}>
                    <span style={{color:'var(--text)'}}>{x.staffName} <span style={{color:'var(--muted)',fontSize:11}}>Y{x.staffId}</span></span>
                    <span style={{color:'var(--amber)',fontWeight:600}}>{x.deviceCount} 台设备 · {x.records} 次</span>
                  </div>
                ))}
          </div>

          <div style={card}>
            <div style={h}>⚠ 今天一台设备被多人使用</div>
            {d.sharedDevice.length===0
              ? <div style={{fontSize:12,color:'var(--muted)'}}>无</div>
              : d.sharedDevice.map(x=>(
                  <div key={x.deviceId} style={{padding:'6px 0',borderBottom:'1px solid var(--p-navy-22-a30)',fontSize:12}}>
                    <span style={{color:'var(--amber)',fontWeight:600}}>{x.staffIds.length} 人共用一台设备：</span>
                    <span style={{color:'var(--text)'}}>{x.staffIds.join('、')}</span>
                  </div>
                ))}
          </div>
        </div>

        <div className="card" style={{padding:0,overflow:'hidden'}}>
          <div style={{padding:'12px 14px 8px',fontSize:11,color:'var(--muted)',fontWeight:600,letterSpacing:1,borderBottom:'1px solid var(--border)'}}>
            最近 7 天记录（{d.rows.length} 条）
          </div>
          {d.rows.length===0&&<div style={{textAlign:'center',color:'var(--muted)',padding:'24px 0',fontSize:13}}>暂无记录</div>}
          {d.rows.map(r=>(
            <div key={r.id} style={{padding:'8px 14px',borderBottom:'1px solid var(--p-navy-22-a60)',fontSize:11}}>
              <div style={{display:'flex',justifyContent:'space-between',gap:8}}>
                <span style={{color:'var(--text)',fontWeight:600}}>{r.staff_name} <span style={{color:'var(--muted)',fontWeight:400}}>Y{r.staff_id}</span></span>
                <span style={{color:'var(--muted)',flexShrink:0}}>{r.created_at?.slice(5,16)}</span>
              </div>
              <div style={{color:'var(--muted)',marginTop:2}}>
                {r.action==='answer_start'?'📝 开始答题':'🔑 登录'} · {r.ua_short||'?'} {r.ip?('· '+r.ip):''}
              </div>
            </div>
          ))}
        </div>
        </div>
  );
}

/** 后台操作日志 */
export function LogsTab({ logs, setLogs, hdrs }) {
  return (
      <div className="card" style={{padding:0,overflow:'hidden'}}>
        <div style={{padding:'12px 14px 8px',display:'flex',justifyContent:'space-between',alignItems:'center',borderBottom:'1px solid var(--border)'}}>
          <div style={{fontSize:11,color:'var(--muted)',letterSpacing:1,fontWeight:600}}>后台操作日志</div>
          <button onClick={()=>apiJson('/api/admin/logs',{headers:hdrs()}).then(setLogs).catch(()=>{})} style={{fontSize:11,color:'var(--blue)',background:'none',border:'none',cursor:'pointer'}}>刷新</button>
        </div>
        {logs.length===0&&<div style={{textAlign:'center',color:'var(--muted)',padding:'24px 0',fontSize:13}}>暂无操作记录</div>}
        {logs.map((l,i)=>(
          <div key={l.id} style={{display:'flex',alignItems:'flex-start',gap:10,padding:'9px 14px',borderBottom:i<logs.length-1?'1px solid var(--p-navy-22-a60)':'none'}}>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:2}}>
                <span style={{fontSize:13,fontWeight:600,color:'var(--text)'}}>{l.action}</span>
                <span style={{fontSize:11,color:'var(--muted)',background:'var(--border)',borderRadius:3,padding:'1px 5px'}}>{l.operator}</span>
              </div>
              {l.detail&&<div style={{fontSize:11,color:'var(--muted)',lineHeight:1.5}}>{l.detail}</div>}
            </div>
            <div style={{fontSize:11,color:'var(--muted)',flexShrink:0,whiteSpace:'nowrap'}}>{l.created_at?.slice(5,16)}</div>
          </div>
        ))}
      </div>
  );
}


// ══════════════════════════════════════════════════════════════
// 顶班对接（老韩 2026-11-25 18:46 上线，2026-11-27 重建）
//
// 解决的问题：三个管理员分头跟车场组要顶班，信息不对称会漏人。
//   周一 艾凌风审了谢安达 → 要 1 个顶班
//   周二 韩颖审了韩思成   → 又单独要，不知道艾凌风要过
//   12-03 两人重叠 → 实际需要 2 个，可能只安排了 1 个
//
// 做法：每条记录一个「已与车场组对接」按钮，点一下
//   ① 标记 relief_done_by / relief_done_at
//   ② 推送整周逐日顶班需求 + 已对接/待对接清单到四组办事情群
//   ③ 谁点的由登录密码自动识别，前端不传身份参数
// ══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
// 顶班对接（老韩 2026-11-25 上线；2026-12-01 扩成两周）
//
// 为什么是两周：车场组班组长会提前来问下周人员（12-01 当天就来问了），
// 而老韩要等周三 17:00 申报截止后统一处理——所以这个板块必须同时给出
// 本周和下周，一屏看完，不要切换（切换会看错周）。
//
// 每条的「已对接」状态存在 leave_records.relief_done_by（按记录，天然按周隔离），
// 所以两周互不影响：本周对完了不代表下周也对完。
// ══════════════════════════════════════════════════════════════
export function ReliefBlock({ hdrs, thisWeekStart, nextWeekStart }) {
  const [thisData, setThisData] = useState(null);
  const [nextData, setNextData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (thisWeekStart) apiJson(`/api/leave/week-relief?week=${thisWeekStart}`, { headers: hdrs() })
      .then(setThisData).catch(() => setThisData(null));
    if (nextWeekStart) apiJson(`/api/leave/week-relief?week=${nextWeekStart}`, { headers: hdrs() })
      .then(setNextData).catch(() => setNextData(null));
  };
  useEffect(() => { load(); }, [thisWeekStart, nextWeekStart]);

  // 按周记账（老韩 2026-12-01）：跨周的休假本周、下周要各自对一次，
  // 所以必须把「对的是哪一周」传上去，否则一处打勾两处都变绿。
  const mark = async (rec, weekStart) => {
    setBusy(true);
    try {
      await apiJson(`/api/leave/${rec.id}/relief-done`, {
        method: 'POST', headers: hdrs(),
        body: JSON.stringify({ note: '', week_start: weekStart }),
      });
      load();
    } catch (e) { alert(String(e.message || e)); }
    finally { setBusy(false); }
  };

  if (!thisData && !nextData) return null;

  const SHIFT_COLOR = { '早班': '#e4bd48', '白班': '#6ba5fb', '夜班': '#a992f7', '休息': '#5cc27c' };

  return (
    <div style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:11,padding:'11px 13px',marginBottom:12}}>
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10,flexWrap:'wrap'}}>
        <span style={{fontSize:12.5,fontWeight:700,color:'var(--text)'}}>顶班对接</span>
        <span style={{fontSize:9.5,color:'var(--muted)',opacity:0.8}}>对完一圈点「已与车场组对接」</span>
        <button onClick={load} style={{marginLeft:'auto',fontSize:11,padding:'4px 11px',borderRadius:6,
          background:'var(--card-deep)',border:'1px solid var(--border)',color:'var(--text)',cursor:'pointer'}}>刷新</button>
      </div>

      <ReliefWeek
        data={thisData} tag="本周"
        tone={{b:'rgba(91,155,250,0.85)', strong:'#5b9bfa', bg:'rgba(91,155,250,0.13)', fg:'#7ec8f0', glow:'rgba(91,155,250,0.10)'}}
        tagNote="已发生的，别漏对"
        busy={busy} mark={mark} shiftColor={SHIFT_COLOR}
      />
      <div style={{marginTop:10}}>
        <ReliefWeek
          data={nextData} tag="下周"
          tone={{b:'rgba(92,194,124,0.85)', strong:'#5cc27c', bg:'rgba(92,194,124,0.13)', fg:'#5cc27c', glow:'rgba(92,194,124,0.10)'}}
          tagNote="车场组会提前问的就是这周"
          busy={busy} mark={mark} shiftColor={SHIFT_COLOR}
        />
      </div>
    </div>
  );
}

// 复制给车场组的文案：**只写人数，不写乘务员姓名**（老韩 2026-12-08 定）
// 理由：车场组只需要知道哪天要补几个人，人是谁跟他们无关，报姓名反而多余。
function copyReliefText(data, tag) {
  // 正休的日子也列出来（老韩 2026-12-08）：车场组要看到完整一周，
  // 知道哪天本来就没人上班，而不是以为漏了一行。需求格留空就行。
  // 遍历全部 7 天（老韩 2026-12-08）：正休也要列，只写「休息」不写人数
  const days = data.per_day || [];
  const need = days.filter(d => !d.is_rest && d.count > 0);
  if (!need.length) { alert('这周没有顶班需求'); return; }

  const md = (ds) => `${parseInt(ds.slice(5, 7))}月${parseInt(ds.slice(8))}日`;
  const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  const lines = [];
  lines.push(`乘务四组 ${md(data.week_start)}-${md(data.week_end)} 顶班需求`);
  for (const d of days) {
    const day = wd[new Date(d.date + 'T00:00:00').getDay()];
    const shift = d.shift ? d.shift.replace('班', '') : '';
    // 正休写「休息」不写 0 人；不写待批备注（老韩 2026-12-08）
    if (d.is_rest) {
      lines.push(`${day} ${d.date.slice(5).replace('-', '/')}  休息`);
    } else {
      lines.push(`${day} ${d.date.slice(5).replace('-', '/')}  ${shift}  ${d.count}人`);
    }
  }  // NO_PEND_NOTE_V1
  const workDays = days.filter(d => !d.is_rest);
  const total = workDays.reduce((a, d) => a + d.count, 0);
  lines.push('');
  lines.push(`合计 ${workDays.length} 天，${total} 人次`);  // REST_SHOW_V1
  lines.push('麻烦安排顶班人员，确认后回复我。');

  const text = lines.join('\n');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(
      () => alert('已复制，可直接粘贴给车场组班组长\n\n' + text),
      () => prompt('复制失败，请手动复制：', text)
    );
  } else {
    prompt('请手动复制：', text);
  }
}

/** 内嵌版顶班需求：只负责下周面板里那一块（复制文案 + 逐条打勾） */
function ReliefInline({ hdrs, weekStart, refreshKey = 0 }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (!weekStart) return;
    apiJson(`/api/leave/week-relief?week=${weekStart}`, { headers: hdrs() })
      .then(setData).catch(() => setData(null));
  };
  // REFRESH_RELIEF_V1：原来只依赖 weekStart，主面板的「刷新」按钮压根刷不到这块，
  // 于是批完假、新申报进来后这里一直显示旧名单（老韩 2026-12-09 报「刷新是假的」）。
  useEffect(() => { load(); }, [weekStart, refreshKey]);

  const mark = async (rec) => {
    setBusy(true);
    try {
      await apiJson(`/api/leave/${rec.id}/relief-done`, {
        method: 'POST', headers: hdrs(),
        body: JSON.stringify({ note: '', week_start: weekStart }),
      });
      load();
    } catch (e) { alert(String(e.message || e)); }
    finally { setBusy(false); }
  };

  if (!data || !data.records?.length) return null;

  const todo = data.records.filter(r => !r.relief_done_by).length;
  return (
    <div style={{marginTop:9,paddingTop:9,borderTop:'1px dashed var(--border)'}}>
      <div style={{display:'flex',alignItems:'center',gap:7,marginBottom:7,flexWrap:'wrap'}}>
        <span style={{fontSize:11,fontWeight:700,color:'var(--text)'}}>顶班需求</span>
        {todo > 0
          ? <span style={{fontSize:9.5,color:'#e8a726',fontWeight:700}}>待对接 {todo}</span>
          : <span style={{fontSize:9.5,color:'#5cc27c',fontWeight:700}}>✓ 全部对完</span>}
        {/* 复制按钮已删（老韩 2026-12-08）：上方「发车场组」内容一样，重复 */}
      </div>

      {/* 逐条打勾：每条休假记录一个「已对接」 */}
      {data.records.map(r => {
        const done = !!r.relief_done_by;
        return (
          <div key={r.id} style={{display:'flex',alignItems:'center',gap:7,padding:'4px 0',fontSize:10.5,flexWrap:'wrap'}}>
            <span style={{fontWeight:700,color:'var(--text)',minWidth:46}}>{r.real_name}</span>
            <span style={{color:'var(--muted)',fontSize:10}}>{r.start.slice(5)} ~ {r.end.slice(5)}</span>
            {r.status === 'submitted' && <span style={{fontSize:9,color:'#e8a726',fontWeight:700}}>待审批</span>}
            {['locked','reported'].includes(r.status) && <span style={{fontSize:9,color:'#5cc27c'}}>已批</span>}
            <span style={{marginLeft:'auto'}}>
              {done ? (
                <span style={{fontSize:10,color:'#5cc27c'}}>✓ {r.relief_done_by} {r.relief_done_at?.slice(11,16)}</span>
              ) : (
                <button disabled={busy} onClick={() => mark(r)} style={{
                  padding:'3px 9px',borderRadius:6,fontSize:10,cursor:'pointer',fontWeight:700,
                  background:'rgba(92,194,124,0.16)',border:'1px solid rgba(92,194,124,0.5)',color:'#5cc27c'}}>
                  {/* PENDING_LABEL_V1：原来写「✓ 已对接」，没点过也带勾，老韩误当成状态已对接（2026-12-09） */}
                  标记已对接
                </button>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** 一周的顶班对接内容：逐日需求 + 逐条记录 + 对接按钮 */
function ReliefWeek({ data, tag, tone, tagNote, busy, mark, shiftColor }) {
  const pending = data?.records?.filter(r => !r.relief_done_by).length || 0;
  return (
    <div style={{border:`1.5px solid ${tone.b}`, borderLeft:`4px solid ${tone.strong}`,
      background:tone.bg, borderRadius:9, padding:'9px 11px',
      boxShadow:`inset 0 0 0 1px ${tone.glow}`}}>
      <div style={{display:'flex',alignItems:'center',gap:7,marginBottom:data?8:3,flexWrap:'wrap'}}>
        <span style={{fontSize:11,fontWeight:800,color:'#0d1b2a',
          background:tone.strong,padding:'2px 8px',borderRadius:5,letterSpacing:0.5}}>{tag}</span>
        {data ? (
          <>
            <span style={{fontSize:10.5,color:'var(--muted)'}}>
              {data.week_start.slice(5)} ~ {data.week_end.slice(5)} · 峰值
              <b style={{color:data.peak>=2?'#e8723c':'var(--text)',marginLeft:3}}>{data.peak}</b> 人
            </span>
            {pending > 0
              ? <span style={{fontSize:9.5,color:'#e8a726',fontWeight:700}}>· 待对接 {pending}</span>
              : data.records?.length
                ? <span style={{fontSize:9.5,color:'#5cc27c',fontWeight:700}}>· ✓ 全部对完</span>
                : null}
          </>
        ) : <span style={{fontSize:10.5,color:'var(--muted)'}}>加载中…</span>}
        {tagNote && <span style={{fontSize:9.5,color:'var(--muted)',opacity:0.75,marginLeft:'auto'}}>{tagNote}</span>}
        {data?.per_day?.some(d => !d.is_rest && d.count > 0) && (
          <button onClick={() => copyReliefText(data, tag)} title="复制给车场组班组长"
            style={{fontSize:10,padding:'3px 9px',borderRadius:5,cursor:'pointer',fontWeight:700,
              background:'rgba(91,155,250,0.16)',border:'1px solid rgba(91,155,250,0.5)',color:'#7ec8f0'}}>
            📋 复制给车场组
          </button>
        )}  {/* COPY_RELIEF_V1 */}
      </div>

      {data && !data.records?.length && (
        <div style={{fontSize:11,color:'var(--muted)',padding:'8px 0',textAlign:'center'}}>
          这周没有需要顶班的休假
        </div>
      )}

      {data && data.records?.length > 0 && (
        <>
          {/* 逐日顶班需求（带班次） */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:4,marginBottom:9}}>
            {data.per_day.map(d => (
              <div key={d.date} style={{textAlign:'center'}}>
                <div style={{fontSize:9,color:'var(--muted)',marginBottom:2}}>{d.label}</div>
                <div style={{
                  height:24,borderRadius:5,display:'flex',alignItems:'center',justifyContent:'center',
                  fontSize:11,fontWeight:800,
                  background: d.is_rest ? 'var(--card-deep)' : d.count>=2 ? 'rgba(232,114,60,0.22)' : d.count===0 ? 'var(--card-deep)' : 'rgba(91,155,250,0.18)',
                  border: `1px solid ${d.is_rest ? 'var(--border)' : d.count>=2 ? 'rgba(232,114,60,0.6)' : d.count===0 ? 'var(--border)' : 'rgba(91,155,250,0.45)'}`,
                  color: d.is_rest ? 'var(--muted)' : d.count>=2 ? '#e8723c' : d.count===0 ? 'var(--muted)' : '#7ec8f0',
                }}>{d.is_rest ? '' : d.count}</div>
                <div style={{fontSize:8.5,marginTop:2,color: shiftColor[d.shift] || 'var(--muted)'}}>
                  {d.date.slice(8)}{d.shift ? ' ' + d.shift.replace('班','') : ''}
                </div>
              </div>
            ))}
          </div>

          {/* 逐条记录 + 对接按钮 */}
          {data.records.map(r => {
            const done = !!r.relief_done_by;
            return (
              <div key={r.id} style={{display:'flex',alignItems:'center',gap:7,padding:'6px 0',
                borderTop:'1px solid var(--border)',fontSize:11,flexWrap:'wrap'}}>
                <span style={{fontWeight:700,color:'var(--text)',minWidth:46}}>{r.real_name}</span>
                <span style={{fontSize:9.5,padding:'1px 6px',borderRadius:4,
                  background:'rgba(91,155,250,0.14)',border:'1px solid rgba(91,155,250,0.35)',color:'#7ec8f0'}}>
                  {r.leave_type}
                </span>
                <span style={{color:'var(--muted)',fontSize:10}}>{r.start.slice(5)} ~ {r.end.slice(5)}</span>
                {r.cross_week && !done && (
                  <span style={{fontSize:9,color:'#e8a726'}}>跨周续休</span>
                )}
                <span style={{marginLeft:'auto'}}>
                  {done ? (
                    <span style={{fontSize:10,color:'#5cc27c'}}>✓ {r.relief_done_by} {r.relief_done_at?.slice(11,16)}</span>
                  ) : (
                    <button disabled={busy} onClick={() => mark(r, data.week_start)} style={{
                      padding:'4px 10px',borderRadius:6,fontSize:10,cursor:'pointer',fontWeight:700,
                      background:'rgba(92,194,124,0.16)',border:'1px solid rgba(92,194,124,0.5)',color:'#5cc27c'}}>
                      ✓ 已与车场组对接
                    </button>
                  )}
                </span>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// 申报截止通知（老韩 2026-11-25 19:38 上线，2026-11-27 重建）
//
// 三段式：
//   周三 16:50  cron 自动 → 预览发到「四组办事情群」（cron 脚本负责）
//   三人任一确认 → 点「确认发到大群」
//   → 发到「乘务四组大群」（全体组员）
// ══════════════════════════════════════════════════════════════
export function WindowClosedBlock({ hdrs, weekStart }) {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState('');

  const send = async (mode) => {
    const label = mode === 'preview' ? '预览（发到办事群）' : '正式（发到乘务四组大群）';
    if (!window.confirm(`确认发送「${label}」？`)) return;
    setBusy(true);
    try {
      const r = await apiJson('/api/leave/window-closed', {
        method: 'POST', headers: hdrs(),
        body: JSON.stringify({ mode }),
      });
      setLast(`${new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})} 已发送（${label}）`);
      if (r?.error) alert(r.error);
    } catch (e) { alert(String(e.message || e)); }
    finally { setBusy(false); }
  };

  return (
    <div style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:11,padding:'11px 13px',marginBottom:12}}>
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
        <span style={{fontSize:12.5,fontWeight:700,color:'var(--text)'}}>申报截止通知</span>
        <span style={{fontSize:10.5,color:'var(--muted)'}}>周三 16:50 自动发预览到办事群</span>
      </div>
      <div style={{display:'flex',gap:7}}>
        <button disabled={busy} onClick={() => send('preview')} style={{
          flex:1,padding:'8px 0',borderRadius:8,fontSize:12,cursor:'pointer',
          background:'transparent',border:'1px solid var(--border)',color:'var(--text)'}}>
          发预览到办事群
        </button>
        <button disabled={busy} onClick={() => send('send')} style={{
          flex:1,padding:'8px 0',borderRadius:8,fontSize:12,fontWeight:700,cursor:'pointer',
          background:'rgba(91,155,250,0.18)',border:'1px solid rgba(91,155,250,0.5)',color:'#7ec8f0'}}>
          ✓ 确认发到大群
        </button>
      </div>
      {last && <div style={{fontSize:10.5,color:'#5cc27c',marginTop:7,textAlign:'center'}}>{last}</div>}
    </div>
  );
}
