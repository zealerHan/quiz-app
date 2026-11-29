import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { api, apiJson, AppModal, Badge, ScoreRing, MiniBar, SHOW_LEADERBOARD, SHOW_WALL } from "./shared.jsx";
import { SquareModuleCard } from "./ModuleCard.jsx";
// 代码分割（2026-11-27）：管理后台 266KB + 车间培训 168KB 拆成独立包。
// 组员只答个题，不该被迫下载管理后台那 3500 行代码。实测原来首字节 1.3~3.3 秒。
// 这两个页面组员基本不碰，等真进到那页再下载。
import "./styles.css";
import { lazy, Suspense } from "react";
import { getDeviceId } from "./deviceId.js";
const WorkshopScreen = lazy(() => import("./screens/WorkshopScreen.jsx"));
const AdminScreen = lazy(() => import("./screens/AdminScreen.jsx"));
// 组员端页面分包（2026-11-29）：原来 9 个页面全静态打包进主包，
// 组员打开登录页就要下载 284KB。改 lazy 后按需加载。
const QuizScreen          = lazy(() => import("./screens/QuizScreen.jsx"));
const HomeScreen          = lazy(() => import("./screens/HomeScreen.jsx"));
const HistoryScreen       = lazy(() => import("./screens/HistoryScreen.jsx"));
const BanksPreviewScreen  = lazy(() => import("./screens/BanksPreviewScreen.jsx"));
const ResultScreen        = lazy(() => import("./screens/ResultScreen.jsx"));
const PracticeScreen      = lazy(() => import("./screens/PracticeScreen.jsx"));
const PracticeFlowScreen  = lazy(() => import("./screens/PracticeFlowScreen.jsx"));
const LeaderboardScreen   = lazy(() => import("./screens/LeaderboardScreen.jsx"));
const ProfileScreen       = lazy(() => import("./screens/ProfileScreen.jsx"));
const LeaveScreen         = lazy(() => import("./screens/LeaveScreen.jsx"));
// 2026-11-29：WallScreen 补分包。SHOW_WALL=false 时它永远不渲染，
// 但静态 import 会把 310 行打进主包，组员每次登录都要白下载。
const WallScreen          = lazy(() => import("./screens/WallScreen.jsx"));
import ShiftCalendar from "./ShiftCalendar.jsx";


// 设备指纹（2026-11-26）：给「登录/答题留痕」用。
// 目的不是精确识别设备（伪造很容易），而是让同一台手机有个稳定的标识 ——
// 班长就能看出「同一个人今天用了两台不同手机答题」。
// 存 localStorage，换浏览器/清缓存会变，这是已知局限，不影响用途。

// 按需加载时的过渡画面（2026-11-27）。
// 只在第一次进管理后台/车间培训时出现，通常一闪而过；网络慢时给个明确提示，
// 而不是白屏让人以为点坏了。
function LazyLoading() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 14,
      background: '#0d1b2a', color: '#8fb8dd',
    }}>
      <div style={{
        width: 28, height: 28, borderRadius: '50%',
        border: '3px solid rgba(143,184,221,.25)', borderTopColor: '#6ba5fb',
        animation: 'lazySpin .8s linear infinite',
      }}/>
      <div style={{ fontSize: 13 }}>正在加载…</div>
      <style>{`@keyframes lazySpin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}





// ─── Assets ────────────────────────────────────────────────────────────────
// 背景图与滤镜已令牌化：见 CSS 的「④ 图片与背景配套」层（随主题变化）
// 注：img-mascot.jpeg 从未被引用（死资源），如需使用请先把路径加进令牌层


// ─── NEW: Login Screen ─────────────────────────────────────────────────────
const LOGIN_STORAGE_KEY = 'quiz_last_login';
function LoginScreen({ onLogin, onAdmin }) {
  const getSaved = () => { try { return JSON.parse(localStorage.getItem(LOGIN_STORAGE_KEY)||'null'); } catch { return null; } };
  const [saved,setSaved]=useState(getSaved);
  const [id,setId]=useState(()=>getSaved()?.staffId||"");
  const [phone,setPhone]=useState(()=>getSaved()?.phoneTail||"");
  const [err,setErr]=useState(""), [loading,setLoading]=useState(false);

  const clearSaved=()=>{ localStorage.removeItem(LOGIN_STORAGE_KEY); setSaved(null); setId(""); setPhone(""); };

  const submit=async e=>{
    e.preventDefault();
    if(!/^\d{3,8}$/.test(id)){setErr("工号格式不正确");return;}
    if(!/^\d{4}$/.test(phone)){setErr("请输入手机号后4位");return;}
    setLoading(true);
    try{
      const r = await api("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({staffId:id.trim(),phoneTail:phone.trim(),deviceId:getDeviceId()})});
      const d = await r.json();
      if(!r.ok){ setErr(d.error||"登录失败"); return; }
      localStorage.setItem(LOGIN_STORAGE_KEY, JSON.stringify({staffId:id.trim(),phoneTail:phone.trim()}));
      onLogin({staffId:d.staffId, name:d.realName||d.staffId, isExempt:!!d.isExempt, isTester:!!d.isTester, isInstructor:!!d.isInstructor});
    }catch(e){ setErr("连接服务器失败"); }
    finally{setLoading(false);}
  };
  return (
    <div style={{position:"relative",width:"100%",height:"100vh",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",background:"var(--p-navy-04)"}}>
      {/* 背景：高架封闭段 */}
      <div style={{position:"absolute",inset:0,backgroundImage:"var(--img-hero)",backgroundSize:"cover",backgroundPosition:"center",filter:"var(--img-hero-filter)",animation:"bgZoom 18s ease-in-out infinite alternate"}}/>
      <div style={{position:"absolute",inset:0,background:"var(--hero-overlay)"}}/>
      {/* 轨道光线 */}
      <div style={{position:"absolute",bottom:0,left:"50%",transform:"translateX(-50%)",width:3,height:"55%",background:"var(--hero-glow)",filter:"blur(7px)",animation:"glowPulse 3s ease-in-out infinite"}}/>

      {/* 登录卡片 */}
      <div style={{position:"relative",zIndex:10,width:"100%",maxWidth:340,margin:"0 20px",padding:"36px 30px 28px",background:"var(--p-navy-04-a80)",backdropFilter:"blur(24px)",WebkitBackdropFilter:"blur(24px)",border:"1px solid var(--p-white-100-a10)",borderTop:"2px solid var(--color-accent)",borderRadius:6,boxShadow:"var(--shadow-card)",animation:"cardIn 0.7s cubic-bezier(0.16,1,0.3,1) both"}}>
        {/* Logo */}
        <div style={{textAlign:"center",marginBottom:28}}>
          <div style={{display:"inline-flex",alignItems:"center",gap:8,marginBottom:14}}>
            <div style={{width:8,height:8,borderRadius:"50%",background:"var(--color-accent)",boxShadow:"0 0 12px var(--p-amber-54-a60)",animation:"liveDotGold 2s ease-in-out infinite"}}/>
            <span style={{fontSize:11,fontWeight:600,letterSpacing:3,color:"var(--color-accent)"}}>乘务四组</span>
            <div style={{width:8,height:8,borderRadius:"50%",background:"var(--color-accent)",boxShadow:"0 0 12px var(--p-amber-54-a60)",animation:"liveDotGold 2s ease-in-out infinite"}}/>
          </div>
          <div style={{fontSize:20,fontWeight:700,letterSpacing:5,color:"var(--text-on-media)",marginBottom:5}}>乘务系统</div>
          <div style={{fontSize:11,fontWeight:300,color:"var(--p-white-100-a50)",letterSpacing:2}}>CREW OPERATIONS SYSTEM</div>
        </div>

        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:22}}>
          <div style={{flex:1,height:1,background:"linear-gradient(90deg,transparent,var(--p-amber-54-a45))"}}/>
          <div style={{width:5,height:5,background:"var(--color-accent)",transform:"rotate(45deg)"}}/>
          <div style={{flex:1,height:1,background:"linear-gradient(270deg,transparent,var(--p-amber-54-a45))"}}/>
        </div>

        {saved&&(
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,padding:"7px 10px",background:"var(--p-green-45-a07)",border:"1px solid var(--p-green-45-a22)",borderRadius:4}}>
            <span style={{fontSize:11,color:"var(--p-green-45-a90)",letterSpacing:0.5}}>✓ 已记住账号 Y{saved.staffId}</span>
            <button type="button" onClick={clearSaved} style={{background:"none",border:"none",color:"var(--p-white-100-a30)",cursor:"pointer",fontSize:14,lineHeight:1,padding:"0 2px"}}>×</button>
          </div>
        )}
        <form onSubmit={submit}>
          <div style={{marginBottom:14}}>
            <label style={{display:"block",fontSize:11,fontWeight:600,letterSpacing:2.5,color:"var(--p-white-100-a50)",marginBottom:7}}>工　　号</label>
            <div style={{display:"flex",alignItems:"center",background:"var(--p-white-100-a06)",border:"1px solid var(--p-white-100-a10)",borderRadius:4,height:44,paddingLeft:14,gap:2}}
              onFocus={e=>{e.currentTarget.style.borderColor="var(--color-primary)";e.currentTarget.style.background="var(--p-blue-60-a07)";e.currentTarget.style.boxShadow="0 0 0 3px var(--p-blue-60-a10)"}}
              onBlur={e=>{e.currentTarget.style.borderColor="var(--p-white-100-a10)";e.currentTarget.style.background="var(--p-white-100-a06)";e.currentTarget.style.boxShadow="none"}}>
                <span style={{color:"var(--text-on-media)",fontSize:14,fontWeight:700,userSelect:"none",letterSpacing:0.5,opacity:0.9}}>Y</span>
                <input value={id} onChange={e=>setId(e.target.value.replace(/[^0-9]/g,""))} placeholder="输入工号数字" maxLength={8} inputMode="numeric"
              style={{flex:1,height:"100%",background:"transparent",border:"none",padding:"0 4px",fontFamily:"inherit",fontSize:14,color:"var(--text-on-media)",outline:"none",letterSpacing:0.5}}/>
              </div>
          </div>
          <div style={{marginBottom:14}}>
            <label style={{display:"block",fontSize:11,fontWeight:600,letterSpacing:2.5,color:"var(--p-white-100-a50)",marginBottom:7}}>手机尾号</label>
            <input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="请输入手机后4位" maxLength={4} inputMode="numeric"
              style={{width:"100%",height:44,background:"var(--p-white-100-a06)",border:"1px solid var(--p-white-100-a10)",borderRadius:4,padding:"0 14px",fontFamily:"inherit",fontSize:14,color:"var(--text-on-media)",outline:"none",letterSpacing:0.5}}
              onFocus={e=>{e.target.style.borderColor="var(--color-primary)";e.target.style.background="var(--p-blue-60-a07)";e.target.style.boxShadow="0 0 0 3px var(--p-blue-60-a10)";}}
              onBlur={e=>{e.target.style.borderColor="var(--p-white-100-a10)";e.target.style.background="var(--p-white-100-a06)";e.target.style.boxShadow="none";}}/>
          </div>
          {err&&<div style={{color:"var(--red)",fontSize:12,marginBottom:8}}>⚠ {err}</div>}
          <button type="submit" disabled={loading}
            style={{width:"100%",height:46,marginTop:6,background:loading?"var(--p-slate-33)":"linear-gradient(135deg,var(--p-navy-25),var(--blue))",border:"none",borderRadius:4,fontFamily:"inherit",fontSize:13,fontWeight:600,letterSpacing:5,color:"white",cursor:loading?"not-allowed":"pointer",transition:"all 0.2s"}}>
            {loading?"登录中…":"欢迎登录"}
          </button>
        </form>
        <button onClick={onAdmin} style={{width:"100%",marginTop:12,background:"none",border:"none",color:"var(--p-white-100-a20)",fontSize:11,cursor:"pointer",fontFamily:"inherit",letterSpacing:1}}>管理员入口</button>
        <div style={{marginTop:16,textAlign:"center",fontSize:11,color:"var(--p-white-100-a15)",letterSpacing:1}}>武汉地铁5号线 · 乘务四组</div>
      </div>
    </div>
  );
}

// ─── 三问合一题的分段作答 ───────────────────────────────────────────────────
// 题干形如：请口述【XXXX事件】的完整情况，包括：① 事件简要经过；② 乘务员存在哪些问题；③ 整改措施及反思。





// ─── 练习强化 ────────────────────────────────────────────────────────────────




// ADMIN




// ─── App Root ─────────────────────────────────────────────────────────────
export default function App() {
  const [screen,setScreen]=useState("login");
  const [user,setUser]=useState(null);
  const [quizResults,setQuizResults]=useState([]);
  const [quizPoints,setQuizPoints]=useState(null);
  const [quizMode,setQuizMode]=useState('normal');
  const [practiceMode,setPracticeMode]=useState('practice_random');
  const [practiceBankId,setPracticeBankId]=useState(null);
  const nav=s=>setScreen(s);

  // 班次主题色：基准 2026-03-22=白班，4天一循环（白/夜/早/休）
  useEffect(()=>{
    const SHIFT_NAMES=['白班','夜班','早班','休息'];
    const base=new Date('2026-03-22T00:00:00+08:00');
    const now=new Date();
    const diff=Math.floor((now-base)/86400000);
    const phase=((diff%4)+4)%4;
    document.documentElement.setAttribute('data-shift',SHIFT_NAMES[phase]);
  },[]);

  // Magic link 自动登录 + 深链导航
  useEffect(()=>{
    // 1. 从 /go 落地页写入的 sessionStorage 自动登录
    try {
      const mu = sessionStorage.getItem('magic_user');
      const mn = sessionStorage.getItem('magic_nav');
      if (mu) {
        sessionStorage.removeItem('magic_user');
        sessionStorage.removeItem('magic_nav');
        const u = JSON.parse(mu);
        setUser(u);
        setScreen(mn || 'home');
        return;
      }
    } catch {}
    // 2. 普通深链：URL 带 ?_nav=workshop 等，登录后跳转
    const urlNav = new URLSearchParams(location.search).get('_nav');
    if (urlNav) { sessionStorage.setItem('pending_nav', urlNav); history.replaceState({},'','/'); }
  }, []);

  const handleLogin = u => {
    setUser(u);
    const dest = sessionStorage.getItem('pending_nav');
    if (dest) { sessionStorage.removeItem('pending_nav'); nav(dest); }
    else nav('home');
  };

  return(
    <>
      {/* 全局样式已抽到 src/styles.css，由 import 引入（2026-11-28） */}
      <div className="app-frame">
        {screen==="login"&&<LoginScreen onLogin={handleLogin} onAdmin={()=>nav("admin")}/>}
        {screen==="home"&&<Suspense fallback={<LazyLoading/>}><HomeScreen user={user} nav={nav}/></Suspense>}
        {screen==="quiz"&&<Suspense fallback={<LazyLoading/>}><QuizScreen user={user} mode="normal" onDone={(r,p,m)=>{setQuizResults(r);setQuizPoints(p);setQuizMode(m);nav("result");}} onBack={()=>nav("home")}/></Suspense>}
        {screen==="practice_quiz"&&<Suspense fallback={<LazyLoading/>}><QuizScreen user={user} mode={practiceMode} practiceBankId={practiceBankId} onDone={(r,p,m)=>{setQuizResults(r);setQuizPoints(p);setQuizMode(m);nav("practice_result");}} onBack={()=>nav("practice")}/></Suspense>}
        {screen==="practice_mcq"&&<Suspense fallback={<LazyLoading/>}><PracticeFlowScreen user={user} mode={practiceMode} bankId={practiceBankId} onBack={()=>nav("practice")} onHome={()=>nav("home")}/></Suspense>}
        {screen==="result"&&<Suspense fallback={<LazyLoading/>}><ResultScreen user={user} results={quizResults} points={quizPoints} mode={quizMode} onHome={()=>nav("home")}/></Suspense>}
        {screen==="practice_result"&&<Suspense fallback={<LazyLoading/>}><ResultScreen user={user} results={quizResults} points={quizPoints} mode={quizMode} onHome={()=>nav("home")} onContinuePractice={()=>{nav("practice_quiz");}}/></Suspense>}
        {screen==="practice"&&<Suspense fallback={<LazyLoading/>}><PracticeScreen user={user} onBack={()=>nav("home")} onStart={(m,bankId,summary)=>{setPracticeMode(m);setPracticeBankId(bankId||null);
          // summary: 'choice'|'fill'|'short'|'mixed'|'empty' — 含手动题（choice/fill/mixed）→ 走 PracticeFlow（混合自动跳过简答）；纯简答 → 语音
          const useVoice = summary === 'short' || summary === 'empty';
          nav(useVoice ? "practice_quiz" : "practice_mcq");
        }}/></Suspense>}
        {screen==="history"&&<Suspense fallback={<LazyLoading/>}><HistoryScreen user={user} onBack={()=>nav("home")}/></Suspense>}
        {screen==="banks"&&<Suspense fallback={<LazyLoading/>}><BanksPreviewScreen onBack={()=>nav("home")}/></Suspense>}
        {screen==="leaderboard"&&<Suspense fallback={<LazyLoading/>}><LeaderboardScreen user={user} onBack={()=>nav("home")}/></Suspense>}
        {screen==="profile"&&<Suspense fallback={<LazyLoading/>}><ProfileScreen user={user} onBack={()=>nav("home")}/></Suspense>}
        {screen==="admin"&&(
          <Suspense fallback={<LazyLoading/>}>
            <AdminScreen onBack={()=>nav(user?"home":"login")}/>
          </Suspense>
        )}
        {screen==="workshop"&&(
          <Suspense fallback={<LazyLoading/>}>
            <WorkshopScreen user={user} onBack={()=>nav("home")}/>
          </Suspense>
        )}
        {screen==="leave"&&(
          <Suspense fallback={<LazyLoading/>}>
            <LeaveScreen user={user} onBack={()=>nav("home")}/>
          </Suspense>
        )}
        {SHOW_WALL&&screen==="wall"&&(
          <Suspense fallback={<LazyLoading/>}>
            <WallScreen user={user} onBack={()=>nav("home")}/>
          </Suspense>
        )}
      </div>
    </>
  );
}

// ─── CSS ──────────────────────────────────────────────────────────────────
