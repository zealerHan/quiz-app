import { j as jsxRuntimeExports, r as reactExports, a as apiJson, c as SHOW_LEADERBOARD, A as AppModal } from "./index-Bk7b390u.js";
import { S as ShiftGrid, C as COL_GAP } from "./ShiftGrid-_EABCBUV.js";
const CARD_THEMES = {
  quiz: {
    label: "日常答题",
    icon: "📝",
    accent: "var(--p-purple-58)",
    accent2: "var(--p-purple-65)",
    glow: "rgba(139,110,247,0.16)",
    border: "rgba(139,110,247,0.32)"
  },
  workshop: {
    label: "月度任务",
    icon: "📋",
    accent: "var(--p-amber-24)",
    accent2: "var(--p-amber-53)",
    glow: "rgba(212,175,55,0.16)",
    border: "rgba(212,175,55,0.32)"
  },
  leave: {
    label: "我的假期",
    icon: "🗓",
    accent: "var(--p-green-45)",
    accent2: "var(--p-green-73)",
    glow: "rgba(76,175,110,0.16)",
    border: "rgba(76,175,110,0.32)"
  },
  wall: {
    label: "留言墙",
    icon: "💬",
    accent: "var(--p-cyan-55, #4dc8d4)",
    accent2: "#5fd3de",
    glow: "rgba(77,200,212,0.15)",
    border: "rgba(77,200,212,0.32)"
  },
  placeholder: {
    label: "",
    icon: "",
    accent: "var(--border)",
    accent2: "var(--border)",
    glow: "transparent",
    border: "var(--border)"
  }
};
function SquareModuleCard({ theme = "placeholder", main, mainLabel, sub, badge, warn, disabled, onClick, customBody }) {
  const t = CARD_THEMES[theme] || CARD_THEMES.placeholder;
  const clickable = !!onClick && !disabled;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "div",
    {
      onClick: clickable ? onClick : void 0,
      style: {
        flex: 1,
        minWidth: 0,
        height: 146,
        borderRadius: 18,
        position: "relative",
        overflow: "hidden",
        cursor: clickable ? "pointer" : "default",
        background: `linear-gradient(150deg, ${t.glow} 0%, var(--card) 62%)`,
        border: `1px solid ${t.border}`,
        padding: "11px 12px 10px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxShadow: clickable ? `0 4px 16px ${t.glow}` : "none",
        opacity: disabled ? 0.55 : 1,
        transition: "transform .12s ease",
        WebkitTapHighlightColor: "transparent"
      },
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 7 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 17, lineHeight: 1 }, children: t.icon }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: "0.8px",
            color: t.accent2,
            whiteSpace: "nowrap"
          }, children: t.label }),
          badge ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            marginLeft: "auto",
            fontSize: 10,
            fontWeight: 800,
            letterSpacing: "0.4px",
            padding: "2px 7px",
            borderRadius: 8,
            background: "var(--p-red-60-a18)",
            border: "1px solid var(--p-red-60-a40)",
            color: "var(--p-red-60)",
            whiteSpace: "nowrap"
          }, children: badge }) : null
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          maxHeight: 56,
          overflow: "hidden"
        }, children: [
          mainLabel ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "1.5px",
            lineHeight: 1.2,
            marginBottom: 2,
            color: "var(--muted)"
          }, children: mainLabel }) : null,
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
            width: "100%",
            fontSize: 16,
            fontWeight: 800,
            lineHeight: 1.3,
            letterSpacing: "0.3px",
            color: warn ? "var(--p-red-60)" : "var(--text)",
            wordBreak: "break-word",
            overflow: "hidden",
            display: "-webkit-box",
            WebkitLineClamp: mainLabel ? 1 : 2,
            WebkitBoxOrient: "vertical"
          }, children: customBody || main })
        ] }),
        customBody ? null : sub ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
          fontSize: 11.5,
          lineHeight: 1.5,
          color: "var(--muted)",
          overflow: "hidden",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical"
        }, children: sub }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11.5, color: "transparent" }, children: "·" })
      ]
    }
  );
}
const LEAVE_ABBR = {
  "年休": "年",
  "育儿假": "育",
  "婚假": "婚",
  "陪产假": "产",
  "病假": "病",
  "事假": "事"
};
const abbrOf = (t) => LEAVE_ABBR[t] || (t ? t.charAt(0) : "年");
const shortenName = (name, span) => {
  if (span > 1) return name;
  return (name || "").length >= 3 ? (name || "").charAt(0) : name || "";
};
const LEAVE_COLOR = {
  年休: { bg: "rgba(91,155,250,0.22)", border: "rgba(91,155,250,0.55)", text: "#8ab8fc" },
  陪产假: { bg: "rgba(232,120,180,0.22)", border: "rgba(232,120,180,0.55)", text: "#f094c4" },
  婚假: { bg: "rgba(238,114,104,0.22)", border: "rgba(238,114,104,0.55)", text: "#f08d84" },
  育儿假: { bg: "rgba(255,167,38,0.22)", border: "rgba(255,167,38,0.55)", text: "#ffb657" },
  病假: { bg: "rgba(160,160,160,0.22)", border: "rgba(160,160,160,0.55)", text: "#b8b8b8" },
  事假: { bg: "rgba(160,160,160,0.22)", border: "rgba(160,160,160,0.55)", text: "#b8b8b8" }
};
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function ShiftCalendar({ refreshKey }) {
  const [data, setData] = reactExports.useState(null);
  const [loading, setLoading] = reactExports.useState(true);
  const [err, setErr] = reactExports.useState(null);
  reactExports.useEffect(() => {
    const sid = (() => {
      try {
        return JSON.parse(localStorage.getItem("quiz_login") || "{}").staffId;
      } catch {
        return null;
      }
    })();
    apiJson("/api/shift/two-weeks", { headers: sid ? { "x-staff-id": String(sid) } : {} }).then((d) => {
      if (d == null ? void 0 : d.error) setErr(d.error);
      else setData(d);
    }).catch((e) => setErr(String(e))).finally(() => setLoading(false));
  }, [refreshKey]);
  fmt(/* @__PURE__ */ new Date());
  if (loading) {
    return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { margin: "6px 12px 14px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: "28px 0", textAlign: "center", fontSize: 12, color: "var(--muted)" }, children: "加载班表…" });
  }
  const weeks = (data == null ? void 0 : data.weeks) || [];
  if (err || weeks.length === 0) {
    return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { margin: "6px 12px 14px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: "20px 14px", fontSize: 12, color: "var(--muted)", textAlign: "center" }, children: err || "暂无班表数据" });
  }
  const buildBars = (w) => {
    const dates = w.days.map((d) => d.date);
    const first = dates[0], last = dates[6];
    const raw = w.leaves || [];
    const bars = [];
    raw.forEach((lv) => {
      const s = lv.start_date > first ? lv.start_date : first;
      const e = lv.end_date < last ? lv.end_date : last;
      if (s > e) return;
      const si = dates.indexOf(s);
      const ei = dates.indexOf(e);
      if (si < 0 || ei < 0) return;
      bars.push({
        name: lv.real_name,
        leave_type: lv.leave_type || "年休",
        abbr: abbrOf(lv.leave_type || "年休"),
        startIdx: si,
        span: ei - si + 1,
        realEnd: lv.trueEnd || lv.end_date,
        // 真实结束日（可能跨出本周）
        clippedStart: lv.start_date < first,
        clippedEnd: lv.end_date > last,
        pending: !!lv.pending
        // 待审 → 虚线+半透明，表示「未定」
      });
    });
    bars.sort((a, b) => a.startIdx - b.startIdx || b.span - a.span);
    const tracks = [];
    bars.forEach((b) => {
      const bs = b.startIdx, be = b.startIdx + b.span - 1;
      let placed = false;
      for (let t = 0; t < tracks.length; t++) {
        const conflict = tracks[t].some((r) => !(be < r.s || bs > r.e));
        if (!conflict) {
          tracks[t].push({ s: bs, e: be });
          b.track = t;
          placed = true;
          break;
        }
      }
      if (!placed) {
        tracks.push([{ s: bs, e: be }]);
        b.track = tracks.length - 1;
      }
    });
    return { bars, trackCount: tracks.length };
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { margin: "12px 12px 14px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, overflow: "hidden" }, children: weeks.map((w, wi) => {
    const { bars, trackCount } = buildBars(w);
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      padding: "9px 5px 7px",
      borderBottom: wi < weeks.length - 1 ? "1px solid var(--border)" : "none"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(ShiftGrid, { days: w.days, showWeekday: wi === 0 }),
      bars.length > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
        marginTop: 5,
        position: "relative",
        height: trackCount * 24 - 3
        // 每条 21px + 3px 间距
      }, children: bars.map((b, bi) => {
        const lc = LEAVE_COLOR[b.leave_type] || LEAVE_COLOR["年休"];
        const gap = COL_GAP;
        const left = `calc(${b.startIdx} * ((100% - ${6 * gap}px) / 7 + ${gap}px))`;
        const width = `calc(${b.span} * ((100% - ${6 * gap}px) / 7) + ${(b.span - 1) * gap}px)`;
        const wkDates = w.days.map((d) => d.date);
        const showReturnMark = b.realEnd && wkDates.includes(b.realEnd);
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          position: "absolute",
          left,
          width,
          top: b.track * 24,
          height: 21,
          // 待审：半透明 + 虚线边框 + 标题加「?」，表示「未定」
          background: b.pending ? "transparent" : lc.bg,
          border: b.pending ? `1.5px dashed ${lc.border}` : `1px solid ${lc.border}`,
          opacity: b.pending ? 0.72 : 1,
          borderRadius: b.clippedStart ? "2px 6px 6px 2px" : b.clippedEnd ? "6px 2px 2px 6px" : 6,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 9.5,
          fontWeight: 700,
          color: lc.text,
          whiteSpace: "nowrap",
          overflow: "visible"
        }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: {
            overflow: "hidden",
            textOverflow: "ellipsis",
            paddingLeft: 1,
            paddingRight: showReturnMark ? 13 : 1
          }, children: [
            b.clippedStart ? "‹" : "",
            shortenName(b.name, b.span),
            "（",
            b.abbr,
            b.pending ? "?" : "",
            "）",
            b.clippedEnd ? "›" : ""
          ] }),
          showReturnMark && !b.pending ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            position: "absolute",
            right: 2,
            top: 1,
            fontSize: 8.5,
            lineHeight: 1,
            filter: "drop-shadow(0 0 2px rgba(255,60,60,0.95))"
          }, title: "休假最后一天，打电话销假", children: "☎️" }) : null
        ] }, bi);
      }) }) : null
    ] }, w.week_start);
  }) });
}
function HomeScreen({ user, nav }) {
  var _a, _b, _c, _d;
  const [me, setMe] = reactExports.useState(null);
  const [lbCycle, setLbCycle] = reactExports.useState([]);
  const [lbTotal, setLbTotal] = reactExports.useState([]);
  const [lbCycleFull, setLbCycleFull] = reactExports.useState([]);
  const [lbTotalFull, setLbTotalFull] = reactExports.useState([]);
  const [cycleInfo, setCycleInfo] = reactExports.useState(null);
  const [lbModal, setLbModal] = reactExports.useState(null);
  const [lbDetail, setLbDetail] = reactExports.useState(null);
  const [lbDetailLoading, setLbDetailLoading] = reactExports.useState(false);
  const [showAllCycle, setShowAllCycle] = reactExports.useState(false);
  const [showAllTotal, setShowAllTotal] = reactExports.useState(false);
  const [periodDone, setPeriodDone] = reactExports.useState(0);
  const [periodTotal, setPeriodTotal] = reactExports.useState(0);
  const [activeBank, setActiveBank] = reactExports.useState(null);
  const [pinnedInfo, setPinnedInfo] = reactExports.useState(null);
  const [taskDone, setTaskDone] = reactExports.useState(false);
  const [todayScore, setTodayScore] = reactExports.useState(null);
  const [wallRefresh, setWallRefresh] = reactExports.useState(0);
  const [leaveSummary, setLeaveSummary] = reactExports.useState({ annual_left: "—", marriage_left: "—", paternity_left: "—", next_week_reported: true });
  const [isExempt, setIsExempt] = reactExports.useState(false);
  const [quizInProgress, setQuizInProgress] = reactExports.useState(null);
  const [isInterrupted, setIsInterrupted] = reactExports.useState(false);
  const [makeupGrant, setMakeupGrant] = reactExports.useState(null);
  const [makeupPrompted, setMakeupPrompted] = reactExports.useState(false);
  const [remRecord, setRemRecord] = reactExports.useState(null);
  const [remediationGrant, setRemediationGrant] = reactExports.useState(null);
  const [remediationPrompted, setRemediationPrompted] = reactExports.useState(false);
  const [workshopStatus, setWorkshopStatus] = reactExports.useState(null);
  const [yearPlanItems, setYearPlanItems] = reactExports.useState(null);
  reactExports.useEffect(() => {
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    try {
      const ip = JSON.parse(localStorage.getItem("quiz_inprogress") || "null");
      if (ip && ip.staffId === user.staffId && ip.date === today) {
        setQuizInProgress({ answered: ip.answered ?? 0, total: ip.total ?? 3 });
      }
    } catch {
    }
    apiJson(`/api/me/${user.staffId}`).then((d) => {
      var _a2, _b2;
      setMe(d);
      const exempt = !!(d.staff && d.staff.is_exempt);
      const isTester = !!(d.staff && d.staff.is_tester);
      setIsExempt(exempt);
      if (d.isInterrupted) {
        localStorage.removeItem("quiz_inprogress");
        setQuizInProgress(null);
        setIsInterrupted(true);
      }
      setRemRecord(d.remRecord || null);
      if (!exempt && !isTester) {
        const today2 = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
        const cycSess = d.cycleCompletedSession;
        const doneToday = !!cycSess || (d.recent || []).some((r) => r.created_at && r.created_at.slice(0, 10) === today2);
        setTaskDone(doneToday && !(((_a2 = d.remRecord) == null ? void 0 : _a2.result) === "pending"));
        const sc = (cycSess == null ? void 0 : cycSess.total_score) ?? ((_b2 = (d.recent || []).find((r) => r.created_at && r.created_at.slice(0, 10) === today2)) == null ? void 0 : _b2.score);
        if (sc != null) setTodayScore(Math.round(Number(sc)));
      }
    }).catch(() => {
    });
    const sid0 = (user == null ? void 0 : user.staffId) || (user == null ? void 0 : user.id);
    if (sid0) {
      apiJson("/api/leave/summary", { headers: { "x-staff-id": String(sid0) } }).then((d) => {
        if (d && !d.error) setLeaveSummary(d);
      }).catch(() => {
      });
    }
    apiJson("/api/leaderboard/cycle").then((d) => {
      const rows = d.rows || [];
      setLbCycle(rows.slice(0, 3));
      setLbCycleFull(rows);
      setCycleInfo(d.cycle || null);
    }).catch(() => {
    });
    apiJson("/api/leaderboard/alltime").then((d) => {
      const rows = Array.isArray(d) ? d : d.rows || [];
      setLbTotal(rows.slice(0, 3));
      setLbTotalFull(rows);
    }).catch(() => {
    });
    apiJson("/api/home/shift-stats").then((st) => {
      setPeriodTotal(st.total || 0);
      setPeriodDone(st.done || 0);
    }).catch(() => {
    });
    apiJson("/api/banks").then((banks) => {
      setActiveBank(banks.find((b) => b.is_default) || banks.find((b) => b.is_active) || banks[0]);
    }).catch(() => {
    });
    apiJson("/api/home/pinned-info").then((p) => {
      if (!p || !p.active) return setPinnedInfo(null);
      const todayStr = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
      const active = p.scope === "today" && p.created_date === todayStr || p.scope === "shift";
      setPinnedInfo(active ? { count: p.count, mode: p.mode, scope: p.scope } : null);
    }).catch(() => {
    });
    const curMonth = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
    apiJson(`/api/workshop/my-status?month=${curMonth}&staff_id=${user.staffId}`).then((st) => {
      setWorkshopStatus(st || []);
    }).catch(() => {
    });
    const curYr = (/* @__PURE__ */ new Date()).getFullYear();
    const curMo = (/* @__PURE__ */ new Date()).getMonth() + 1;
    apiJson(`/api/admin/training-year-plan?year=${curYr}`).then((d) => {
      const mo = Array.isArray(d) ? d.find((r) => r.month === curMo) : null;
      setYearPlanItems((mo == null ? void 0 : mo.sessions) || []);
    }).catch(() => setYearPlanItems([]));
    const checkMakeup = () => {
      apiJson(`/api/makeup/status/${user.staffId}`).then((d) => {
        setMakeupGrant(d.granted ? d : null);
      }).catch(() => {
      });
    };
    checkMakeup();
    const makeupTimer = setInterval(checkMakeup, 3e4);
    const checkRemediation = () => {
      apiJson(`/api/remediation/status/${user.staffId}`).then((d) => {
        setRemediationGrant(d.granted ? d : null);
      }).catch(() => {
      });
    };
    checkRemediation();
    const remTimer = setInterval(checkRemediation, 3e4);
    return () => {
      clearInterval(makeupTimer);
      clearInterval(remTimer);
    };
  }, [user.staffId]);
  ((_a = me == null ? void 0 : me.stats) == null ? void 0 : _a.total_points) ?? 0;
  Math.round(((_b = me == null ? void 0 : me.stats) == null ? void 0 : _b.avg_score) ?? 0);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { background: "var(--bg)", paddingBottom: 28 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 16px 6px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 16, fontWeight: 700, color: "var(--text)" }, children: [
        "你好，",
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--gold)" }, children: user.name || user.staffId }),
        isExempt && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 6, fontSize: 11, color: "var(--muted)", fontWeight: 400, verticalAlign: "middle" }, children: "班组长" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => nav("profile"), style: {
        display: "flex",
        alignItems: "center",
        gap: 4,
        background: "var(--card-deep)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        padding: "6px 12px",
        cursor: "pointer",
        fontFamily: "var(--font)",
        fontSize: 11.5,
        fontWeight: 600,
        color: "var(--text)",
        whiteSpace: "nowrap",
        WebkitTapHighlightColor: "transparent"
      }, children: [
        "个人中心 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "›" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 12px 0", display: "flex", flexDirection: "column", gap: 12 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 12, alignItems: "stretch" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          SquareModuleCard,
          {
            theme: "quiz",
            main: isExempt ? "班组长免答" : (remRecord == null ? void 0 : remRecord.result) === "pending" ? "待复查" : (remRecord == null ? void 0 : remRecord.result) === "fail" ? "复查不合格" : (remRecord == null ? void 0 : remRecord.result) === "pass" ? `复查合格 ${Math.round(remRecord.remediation_score)}分` : isInterrupted ? "答题已中断" : taskDone ? `本轮班答题总分：${todayScore}` : "未完成本轮班答题",
            sub: isExempt ? "今日无需答题" : pinnedInfo ? `${pinnedInfo.count || 3}题 · 每题${Math.round(100 / (pinnedInfo.count || 3))}分` : "管理员尚未发布抽问",
            badge: taskDone ? null : pinnedInfo ? "待答" : null,
            warn: isInterrupted || (remRecord == null ? void 0 : remRecord.result) === "fail",
            disabled: !pinnedInfo && !taskDone && !remRecord,
            onClick: pinnedInfo || taskDone || remRecord ? () => nav("quiz") : void 0
          }
        ),
        (() => {
          const today = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
          const itemDone = (itemName) => (workshopStatus || []).some(
            (s) => s.relevant && (s.completed_items || []).includes(itemName) && (s.plan_type === "中旬会" ? s.checked_in : s.evaluated ?? s.instructor_confirmed)
          );
          const myRelevant = (workshopStatus || []).filter((s) => s.relevant && s.plan_type !== "轮空");
          const upcoming = myRelevant.filter((s) => s.shift_date >= today && !(s.plan_type === "中旬会" ? s.checked_in : s.evaluated ?? s.instructor_confirmed)).sort((a, b) => a.shift_date < b.shift_date ? -1 : 1);
          const nextOp = upcoming[0] || null;
          const allItemsDone = yearPlanItems && yearPlanItems.length > 0 && yearPlanItems.every((it) => itemDone(it.item));
          const dShort = (d) => {
            const x = /* @__PURE__ */ new Date(d + "T00:00:00");
            return `${x.getMonth() + 1}月${x.getDate()}日`;
          };
          let mainText;
          if (nextOp) {
            const isToday = nextOp.shift_date === today;
            if (nextOp.plan_type === "中旬会") {
              mainText = `${isToday ? "今日" : "下次"}中旬会回段${isToday ? "" : " " + dShort(nextOp.shift_date)}`;
            } else {
              mainText = `${isToday ? "今日" : "下次"} ${isToday ? "" : dShort(nextOp.shift_date) + " "}${nextOp.location || "回段"}培训`;
            }
          } else if (yearPlanItems === null) {
            mainText = "加载中…";
          } else if (allItemsDone) {
            mainText = "本月培训已全部完成";
          } else if (myRelevant.length > 0) {
            mainText = "暂无待办实操";
          } else {
            mainText = "本月暂无培训安排";
          }
          return /* @__PURE__ */ jsxRuntimeExports.jsx(
            SquareModuleCard,
            {
              theme: "workshop",
              main: mainText,
              sub: yearPlanItems && yearPlanItems.length > 0 ? `本月 ${yearPlanItems.filter((it) => itemDone(it.item)).length}/${yearPlanItems.length} 项已完成` : "本月暂无培训项点",
              badge: allItemsDone ? null : "待完成",
              onClick: () => nav("workshop")
            }
          );
        })()
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 12, alignItems: "stretch" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, minWidth: 0, display: "flex" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx(
          SquareModuleCard,
          {
            theme: "leave",
            main: `${leaveSummary.total_left}天`,
            mainLabel: "总额",
            sub: leaveSummary.breakdown,
            badge: leaveSummary.month_reported ? null : "本月未报",
            warn: !leaveSummary.month_reported,
            onClick: () => nav("leave")
          }
        ) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, minWidth: 0, display: "flex" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx(
          SquareModuleCard,
          {
            theme: "placeholder",
            customBody: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 6 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 22, opacity: 0.38 }, children: "＋" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11.5, color: "var(--muted)", letterSpacing: 0.5 }, children: "待开发" })
            ] })
          }
        ) })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(ShiftCalendar, {}),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "none" }, children: [
      makeupGrant && !makeupPrompted && (() => {
        setTimeout(() => setMakeupPrompted(true), 0);
        return null;
      })(),
      remediationGrant && !remediationPrompted && (() => {
        setTimeout(() => setRemediationPrompted(true), 0);
        return null;
      })()
    ] }),
    makeupGrant && makeupPrompted && /* @__PURE__ */ jsxRuntimeExports.jsx(
      AppModal,
      {
        icon: "⏰",
        title: "补答提醒",
        body: `管理员已授权补答
请在 ${(_c = makeupGrant.expiresAt) == null ? void 0 : _c.slice(0, 16)} 前完成本套班答题`,
        buttons: [
          { label: "稍后再答", onClick: () => setMakeupPrompted(false) },
          { label: "立即补答", primary: true, onClick: () => {
            setMakeupPrompted(false);
            nav("quiz");
          } }
        ]
      }
    ),
    remediationGrant && remediationPrompted && /* @__PURE__ */ jsxRuntimeExports.jsx(
      AppModal,
      {
        icon: "⚠️",
        title: "复查通知",
        body: `班组长已授权本次复查
请在 ${(_d = remediationGrant.expiresAt) == null ? void 0 : _d.slice(0, 16)} 前完成
本次复查结果将记录在案`,
        buttons: [
          { label: "稍后再答", onClick: () => setRemediationPrompted(false) },
          { label: "开始复查", primary: true, onClick: () => {
            setRemediationPrompted(false);
            nav("quiz");
          } }
        ]
      }
    ),
    SHOW_LEADERBOARD,
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => nav("admin"), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 11, cursor: "pointer", textDecoration: "underline", fontFamily: "var(--font)" }, children: "管理员后台" }) })
  ] });
}
export {
  HomeScreen as default
};
