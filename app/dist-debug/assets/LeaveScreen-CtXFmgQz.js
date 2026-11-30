import { r as reactExports, a as apiJson, j as jsxRuntimeExports, A as AppModal } from "./index-Bk7b390u.js";
import { b as buildWeeks, S as ShiftGrid } from "./ShiftGrid-_EABCBUV.js";
const ONE = { 白班: "白", 夜班: "夜", 早班: "早", 休息: "休" };
function buildShiftText(detail) {
  const s = (detail || []).map((d) => ONE[d.shift] || "").join("");
  return s || "休";
}
const fmtNum = (n) => n % 1 === 0 ? String(n) : n.toFixed(1);
function splitByMonth(start, end) {
  if (!start || !end || start > end) return [];
  const [sy, sm] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  const out = [];
  let y = sy, m = sm;
  while (y < ey || y === ey && m <= em) {
    const mm = String(m).padStart(2, "0");
    const mStart = `${y}-${mm}-01`;
    const daysInMonth = new Date(y, m, 0).getDate();
    const mEnd = `${y}-${mm}-${String(daysInMonth).padStart(2, "0")}`;
    const s = start > mStart ? start : mStart;
    const e = end < mEnd ? end : mEnd;
    if (s <= e) {
      const n = Math.round((/* @__PURE__ */ new Date(e + "T00:00:00") - /* @__PURE__ */ new Date(s + "T00:00:00")) / 864e5) + 1;
      out.push({ label: `${y}年${m}月`, start: s, end: e, days: n });
    }
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    if (out.length > 24) break;
  }
  return out;
}
function dateTextOf(s, e) {
  const a = s.split("-").map(Number), b = e.split("-").map(Number);
  if (s === e) return `${a[0]}年${a[1]}月${a[2]}日`;
  if (a[0] === b[0]) return `${a[0]}年${a[1]}月${a[2]}日-${b[1]}月${b[2]}日`;
  return `${a[0]}年${a[1]}月${a[2]}日-${b[0]}年${b[1]}月${b[2]}日`;
}
function buildAttendanceText({ start, end, staffName, staffId, leaveType, preview }) {
  if (!start || !end || !preview) return "";
  const name = staffName || "";
  const raw = String(staffId || "").trim();
  const sidY = /^Y/i.test(raw) ? raw.toUpperCase() : "Y" + raw;
  const detail = preview.detail || [];
  const segment = (s, e) => {
    const segDetail = detail.filter((d) => d.date >= s && d.date <= e);
    const calDays = Math.round(
      (/* @__PURE__ */ new Date(e + "T00:00:00") - /* @__PURE__ */ new Date(s + "T00:00:00")) / 864e5
    ) + 1;
    const shiftText = buildShiftText(segDetail);
    const actual = segDetail.reduce((sum, d) => sum + (d.deduct ?? 0), 0);
    return `${name} （乘务四组）${sidY} ${dateTextOf(s, e)} ${s.slice(0, 4)}年${leaveType}（${shiftText}）共${calDays}天，实际${fmtNum(actual)}天。`;
  };
  const segments = splitByMonth(start, end);
  if (segments.length > 1) {
    return segments.map((m) => segment(m.start, m.end)).join("\n");
  }
  return segment(start, end);
}
const LEAVE_TYPES = ["年休", "婚假", "陪产假", "育儿假", "病假", "事假"];
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const TYPE_COLOR = {
  年休: "var(--p-purple-58)",
  婚假: "var(--p-amber-53)",
  陪产假: "var(--p-blue-74)",
  育儿假: "var(--p-green-45)",
  病假: "var(--p-red-60)",
  事假: "var(--muted)"
};
const STATUS_TEXT = {
  draft: "草稿",
  submitted: "待审批",
  locked: "已批准",
  reported: "已报车场组",
  released: "已放行",
  oa_done: "已走OA",
  verified: "已销假",
  rejected: "已驳回",
  cancelled: "已取消",
  cancel_pending: "撤销待批"
};
function LeaveScreen({ user, onBack, refreshKey }) {
  const thisYear = (/* @__PURE__ */ new Date()).getFullYear();
  const [year, setYear] = reactExports.useState(thisYear);
  const [data, setData] = reactExports.useState(null);
  const [err, setErr] = reactExports.useState(null);
  const [loading, setLoading] = reactExports.useState(true);
  const [mine, setMine] = reactExports.useState([]);
  const [cancelFor, setCancelFor] = reactExports.useState(null);
  const [cancelReason, setCancelReason] = reactExports.useState("");
  const [busy, setBusy] = reactExports.useState(false);
  const [toast, setToast] = reactExports.useState(null);
  const [type, setType] = reactExports.useState("年休");
  const [start, setStart] = reactExports.useState(null);
  const [end, setEnd] = reactExports.useState(null);
  const [shifts, setShifts] = reactExports.useState({});
  const [groupLeaves, setGroupLeaves] = reactExports.useState([]);
  const [win, setWin] = reactExports.useState(null);
  const [preview, setPreview] = reactExports.useState(null);
  const [msg, setMsg] = reactExports.useState("");
  const [confirmCross, setConfirmCross] = reactExports.useState(false);
  const [copied, setCopied] = reactExports.useState(false);
  const [recordsOpen, setRecordsOpen] = reactExports.useState(false);
  const sid = (user == null ? void 0 : user.staffId) || (user == null ? void 0 : user.id);
  const today = fmt(/* @__PURE__ */ new Date());
  const weeks = buildWeeks(4);
  const loadMine = () => {
    if (!sid) return;
    apiJson("/api/leave/mine", { headers: { "x-staff-id": String(sid) } }).then((d) => {
      if (Array.isArray(d == null ? void 0 : d.records)) setMine(d.records);
    }).catch(() => {
    });
  };
  reactExports.useEffect(() => {
    if (!sid) {
      setErr("未获取到工号，请重新登录");
      setLoading(false);
      return;
    }
    setLoading(true);
    apiJson(`/api/leave/my?year=${year}`, { headers: { "x-staff-id": String(sid) } }).then((d) => {
      if (d == null ? void 0 : d.error) setErr(d.error);
      else {
        setData(d);
        setErr(null);
      }
    }).catch((e) => setErr(String(e))).finally(() => setLoading(false));
    loadMine();
  }, [user, year, refreshKey]);
  reactExports.useEffect(() => {
    if (!sid) return;
    const from = weeks[0][0], to = weeks[3][6];
    apiJson(`/api/shift/range?from=${from}&to=${to}`, { headers: { "x-staff-id": String(sid) } }).then((d) => {
      const m = {};
      ((d == null ? void 0 : d.days) || []).forEach((x) => {
        m[x.date] = x.shift;
      });
      setShifts(m);
      setGroupLeaves((d == null ? void 0 : d.leaves) || []);
    }).catch(() => {
    });
    apiJson("/api/leave/apply-window").then(setWin).catch(() => {
    });
  }, [sid, refreshKey]);
  reactExports.useEffect(() => {
    if (!start || !end) {
      setPreview(null);
      return;
    }
    const q = `start=${start}&end=${end}&type=${encodeURIComponent(type)}`;
    apiJson(`/api/leave/preview?${q}`, { headers: { "x-staff-id": String(sid) } }).then((d) => {
      if (d == null ? void 0 : d.error) {
        setMsg(d.error);
        setPreview(null);
      } else {
        setPreview(d);
        setMsg("");
      }
    }).catch((e) => setMsg(String(e)));
  }, [start, end, type, sid]);
  const doCancel = async () => {
    if (!cancelReason.trim()) {
      setToast("请填写撤销原因");
      return;
    }
    setBusy(true);
    try {
      const r = await apiJson(`/api/leave/${cancelFor}/cancel-request`, {
        method: "POST",
        headers: { "x-staff-id": String(sid) },
        body: JSON.stringify({ reason: cancelReason.trim() })
      });
      if (r == null ? void 0 : r.error) setToast(r.error);
      else {
        setToast(r.need_approval ? "撤销申请已提交，等管理员批准" : "已撤销");
        setCancelFor(null);
        setCancelReason("");
        loadMine();
      }
    } catch (e) {
      setToast(String(e));
    }
    setBusy(false);
    setTimeout(() => setToast(null), 2600);
  };
  const quota = data == null ? void 0 : data.quota;
  const records = (data == null ? void 0 : data.records) || [];
  const disabled = (date) => date < today;
  const onPick = (date) => {
    if (disabled(date)) {
      setMsg("过去的时间不能申报");
      return;
    }
    setMsg("");
    if (!start || start && end) {
      setStart(date);
      setEnd(null);
      return;
    }
    if (date < start) {
      setStart(date);
      setEnd(null);
      return;
    }
    setEnd(date);
  };
  const allRecords = (() => {
    const mineById = new Map(mine.map((r) => [r.id, r]));
    const fromLedger = records.filter((r) => !mineById.has(r.id)).map((r) => ({
      id: r.id,
      leave_type: r.leave_type,
      start_date: r.start_date,
      end_date: r.end_date,
      days: r.days,
      status: r.status,
      is_app_flow: false,
      steps: [],
      terminal: null,
      can_cancel: false
    }));
    return [...mine, ...fromLedger].sort(
      (a, b) => (b.start_date || "").localeCompare(a.start_date || "")
    );
  })();
  const pendingCount = allRecords.filter(
    (r) => r.status === "submitted" || r.status === "cancel_pending"
  ).length;
  const recent = allRecords.find((r) => r.status === "submitted" || r.status === "cancel_pending") || allRecords[0];
  const crossMonths = splitByMonth(start, end);
  const needTwoForms = crossMonths.length > 1;
  const LEAVE_ABBR = { 年休: "年", 育儿假: "育", 婚假: "婚", 陪产假: "产", 病假: "病", 事假: "事" };
  const LEAVE_COLOR = {
    年休: { bg: "rgba(91,155,250,0.20)", border: "rgba(91,155,250,0.60)", text: "#8ab8fc" },
    陪产假: { bg: "rgba(232,120,180,0.20)", border: "rgba(232,120,180,0.60)", text: "#f094c4" },
    婚假: { bg: "rgba(238,114,104,0.20)", border: "rgba(238,114,104,0.60)", text: "#f08d84" },
    育儿假: { bg: "rgba(255,167,38,0.20)", border: "rgba(255,167,38,0.60)", text: "#ffb657" },
    病假: { bg: "rgba(160,160,160,0.20)", border: "rgba(160,160,160,0.55)", text: "#b8b8b8" },
    事假: { bg: "rgba(160,160,160,0.20)", border: "rgba(160,160,160,0.55)", text: "#b8b8b8" }
  };
  const shortenName = (name, span) => span > 1 ? name : (name || "").length >= 3 ? (name || "").charAt(0) : name || "";
  const buildBars = (rowDates) => {
    const first = rowDates[0], last = rowDates[6];
    const bars = [];
    (groupLeaves || []).forEach((lv) => {
      const s = lv.start_date > first ? lv.start_date : first;
      const e = lv.end_date < last ? lv.end_date : last;
      if (s > e) return;
      const si = rowDates.indexOf(s), ei = rowDates.indexOf(e);
      if (si < 0 || ei < 0) return;
      bars.push({
        name: lv.real_name || "",
        type: lv.leave_type || "年休",
        abbr: LEAVE_ABBR[lv.leave_type] || (lv.leave_type || "年").charAt(0),
        startIdx: si,
        span: ei - si + 1,
        clippedStart: lv.start_date < first,
        clippedEnd: lv.end_date > last,
        pending: !!lv.pending,
        // ← 后端算好的，前端不重算
        isSelf: String(lv.staff_id) === String(sid)
      });
    });
    bars.sort((a, b) => a.startIdx - b.startIdx || b.span - a.span);
    const tracks = [];
    bars.forEach((b) => {
      const bs = b.startIdx, be = b.startIdx + b.span - 1;
      let placed = false;
      for (let t = 0; t < tracks.length; t++) {
        if (!tracks[t].some((r) => !(be < r.s || bs > r.e))) {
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
  const COL_GAP = 4;
  const attendanceText = buildAttendanceText({
    start,
    end,
    staffName: user == null ? void 0 : user.name,
    staffId: sid,
    leaveType: type,
    preview
  });
  const copyAttendance = async () => {
    if (!attendanceText) return;
    try {
      await navigator.clipboard.writeText(attendanceText);
      setCopied(true);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = attendanceText;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
      } catch {
      }
      document.body.removeChild(ta);
    }
    setTimeout(() => setCopied(false), 1800);
  };
  const doSubmit = async () => {
    if (!start || !end) {
      setMsg("先选起止日期");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const r = await apiJson("/api/leave/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-staff-id": String(sid) },
        body: JSON.stringify({ start, end, type })
      });
      if (r == null ? void 0 : r.error) setMsg(r.error);
      else {
        setMsg("已提交，等班组长审批");
        setStart(null);
        setEnd(null);
        setPreview(null);
        loadMine();
      }
    } catch (e) {
      setMsg(String(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    if (!start || !end) {
      setMsg("先选起止日期");
      return;
    }
    if (needTwoForms) {
      setConfirmCross(true);
      return;
    }
    doSubmit();
  };
  const num = (n) => (n ?? 0) % 1 === 0 ? n ?? 0 : (n ?? 0).toFixed(1);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", style: { background: "var(--bg)", paddingBottom: 28 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, padding: "16px 16px 10px" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: {
        background: "var(--card-deep)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        width: 32,
        height: 32,
        cursor: "pointer",
        color: "var(--text)",
        fontSize: 15,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0
      }, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 16, fontWeight: 700, color: "var(--text)" }, children: "我的假期" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 2 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setYear((y) => y - 1), style: {
          background: "none",
          border: "none",
          color: "var(--muted)",
          fontSize: 14,
          cursor: "pointer",
          padding: "0 5px",
          fontFamily: "var(--font)"
        }, children: "‹" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11.5, color: "var(--text)", fontWeight: 700, minWidth: 50, textAlign: "center" }, children: [
          year,
          "年度"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setYear((y) => y + 1), style: {
          background: "none",
          border: "none",
          color: "var(--muted)",
          fontSize: 14,
          cursor: "pointer",
          padding: "0 5px",
          fontFamily: "var(--font)"
        }, children: "›" })
      ] })
    ] }),
    loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", padding: "40px 0", color: "var(--muted)", fontSize: 12 }, children: "加载中…" }),
    err && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { margin: "0 12px", padding: "12px 14px", borderRadius: 12, background: "var(--p-red-60-a08)", border: "1px solid var(--p-red-60-a30)", color: "var(--p-red-60)", fontSize: 12 }, children: err }),
    !loading && !err && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      (() => {
        var _a, _b, _c, _d;
        const D = (quota == null ? void 0 : quota.detail) || {};
        const rows = quota ? [
          {
            label: "年休",
            total: quota.annual_total,
            used: quota.annual_used,
            up: ((_a = D["年休"]) == null ? void 0 : _a.upcoming) || 0,
            color: "var(--p-purple-58)"
          },
          {
            label: "婚假",
            total: quota.marriage_total,
            used: quota.marriage_used,
            up: ((_b = D["婚假"]) == null ? void 0 : _b.upcoming) || 0,
            color: "var(--p-amber-53)"
          },
          {
            label: "陪产假",
            total: quota.paternity_total,
            used: quota.paternity_used,
            up: ((_c = D["陪产假"]) == null ? void 0 : _c.upcoming) || 0,
            color: "var(--p-blue-74)"
          },
          {
            label: "育儿假",
            total: quota.parental_total,
            used: quota.parental_used,
            up: ((_d = D["育儿假"]) == null ? void 0 : _d.upcoming) || 0,
            color: "var(--p-green-45)"
          }
        ].filter((r) => r.total > 0 || r.used > 0) : [];
        if (rows.length === 0) return null;
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
          margin: "0 12px 10px",
          padding: "10px 13px",
          borderRadius: 12,
          background: "var(--card)",
          border: "1px solid var(--border)"
        }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
            fontSize: 11,
            color: "var(--muted)",
            letterSpacing: "2.5px",
            fontWeight: 600,
            marginBottom: 7
          }, children: "假期余额" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: "3px 16px", alignItems: "baseline" }, children: rows.map((r) => {
            const left = (r.total ?? 0) - (r.used ?? 0);
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: r.color, fontWeight: 700 }, children: r.label }),
              " ",
              "剩 ",
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--text)", fontWeight: 800, fontSize: 13.5 }, children: num(left > 0 ? left : 0) }),
              " 天",
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10 }, children: [
                "（已休 ",
                num(r.used),
                "·应得 ",
                num(r.total),
                "）"
              ] }),
              r.up > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10, color: "#e8a726", marginLeft: 4 }, children: [
                "含已批未休",
                num(r.up),
                "天"
              ] })
            ] }, r.label);
          }) })
        ] });
      })(),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
        margin: "0 12px 12px",
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 16,
        padding: "12px 10px 11px"
      }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
          fontSize: 11,
          color: "var(--muted)",
          letterSpacing: "2.5px",
          fontWeight: 600,
          marginBottom: 10,
          padding: "0 2px"
        }, children: "申报假期" }),
        win ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
          margin: "0 2px 9px",
          padding: "7px 10px",
          borderRadius: 9,
          background: win.expired ? "rgba(232,167,38,0.10)" : "rgba(92,194,124,0.10)",
          border: `1px solid ${win.expired ? "rgba(232,167,38,0.42)" : "rgba(92,194,124,0.42)"}`,
          fontSize: 10.5,
          lineHeight: 1.6,
          color: win.expired ? "#e8a726" : "#5cc27c"
        }, children: win.expired ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          "⏰ 本轮申报已截止（",
          win.deadline.slice(5, 16),
          "）· 现在可提前申报更远的周"
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          "✅ 申报下周（",
          win.target_week_start.slice(5),
          "~",
          win.target_week_end.slice(5),
          "） · 截止 ",
          win.deadline.slice(5, 16)
        ] }) }) : null,
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 10, padding: "0 2px" }, children: LEAVE_TYPES.map((t) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setType(t), style: {
          padding: "4px 11px",
          borderRadius: 8,
          fontSize: 11,
          cursor: "pointer",
          fontFamily: "var(--font)",
          background: type === t ? "rgba(91,155,250,0.18)" : "var(--card-deep)",
          border: `1px solid ${type === t ? "rgba(91,155,250,0.55)" : "var(--border)"}`,
          color: type === t ? "#7ec8f0" : "var(--muted)",
          fontWeight: type === t ? 700 : 400
        }, children: t }, t)) }),
        weeks.map((row, ri) => {
          const { bars, trackCount } = buildBars(row);
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 3 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              ShiftGrid,
              {
                days: row.map((date) => ({ date, shift: shifts[date] })),
                showWeekday: ri === 0,
                onPick,
                start,
                end,
                disabledFn: disabled,
                highlightSel: true
              }
            ),
            bars.length > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 3, position: "relative", height: trackCount * 19 - 2 }, children: bars.map((b, bi) => {
              const lc = LEAVE_COLOR[b.type] || LEAVE_COLOR["年休"];
              const gap = COL_GAP;
              const left = `calc(${b.startIdx} * ((100% - ${6 * gap}px) / 7 + ${gap}px))`;
              const width = `calc(${b.span} * ((100% - ${6 * gap}px) / 7) + ${(b.span - 1) * gap}px)`;
              return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                position: "absolute",
                left,
                width,
                top: b.track * 19,
                height: 17,
                background: b.pending ? "transparent" : lc.bg,
                border: b.pending ? `1.5px dashed ${lc.border}` : `1px solid ${lc.border}`,
                opacity: b.pending ? 0.72 : 1,
                borderRadius: b.clippedStart ? "2px 5px 5px 2px" : b.clippedEnd ? "5px 2px 2px 5px" : 5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 9,
                fontWeight: 700,
                color: lc.text,
                whiteSpace: "nowrap",
                overflow: "hidden",
                // 本人那条加粗边框，一眼找到自己
                boxShadow: b.isSelf ? `inset 0 0 0 1px ${lc.text}` : "none"
              }, title: `${b.name}·${b.type}${b.pending ? "（待审批）" : ""}`, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { overflow: "hidden", textOverflow: "ellipsis", padding: "0 1px" }, children: [
                b.clippedStart ? "‹" : "",
                shortenName(b.name, b.span),
                "（",
                b.abbr,
                b.pending ? "?" : "",
                "）",
                b.clippedEnd ? "›" : ""
              ] }) }, bi);
            }) }) : null,
            (() => {
              const perDay = row.map((d) => {
                const n = (groupLeaves || []).filter(
                  (lv) => lv.start_date <= d && lv.end_date >= d
                ).length;
                return n;
              });
              if (perDay.every((n) => n === 0)) return null;
              return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: COL_GAP, marginTop: 2 }, children: perDay.map((n, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                textAlign: "center",
                fontSize: 8.5,
                lineHeight: 1.3,
                color: n === 0 ? "transparent" : n > 1 ? "#e8a726" : "var(--muted)",
                fontWeight: n > 1 ? 800 : 500
              }, children: n === 0 ? "·" : `${n}人` }, i)) });
            })()
          ] }, ri);
        }),
        start && end ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }, children: [
          preview ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "baseline", gap: 6, marginBottom: 7, flexWrap: "wrap" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: "这段要扣" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 20, fontWeight: 800, color: preview.enough ? "var(--text)" : "#e8a726" }, children: preview.days }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: "天" }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10.5, color: preview.enough ? "var(--muted)" : "#e8a726", marginLeft: "auto" }, children: [
                "余额 ",
                preview.annual_left,
                " 天",
                preview.enough ? "" : "（不够）"
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: "2px 10px", marginBottom: 8 }, children: (preview.detail || []).map((d, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10, color: "var(--muted)" }, children: [
              Number(d.date.slice(8)),
              "号",
              d.shift,
              " · ",
              d.deduct ? d.deduct : "不扣"
            ] }, i)) })
          ] }) : null,
          needTwoForms ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
            marginBottom: 8,
            padding: "8px 10px",
            borderRadius: 9,
            background: "rgba(232,167,38,0.10)",
            border: "1px solid rgba(232,167,38,0.45)"
          }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 10.5, fontWeight: 700, color: "#e8a726", marginBottom: 3 }, children: [
              "⚠ 跨月休假，需提交 ",
              crossMonths.length,
              " 张假单"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10, color: "var(--muted)", lineHeight: 1.7 }, children: "公司规定：假单按自然月分开提交，每张对应一个月的休假日期。" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 3 }, children: crossMonths.map((m, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 10, color: "var(--muted)", lineHeight: 1.8 }, children: [
              i + 1,
              ". ",
              m.label,
              "　",
              m.start.slice(5),
              " ~ ",
              m.end.slice(5),
              "　共 ",
              m.days,
              " 天"
            ] }, i)) })
          ] }) : null,
          attendanceText ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", marginBottom: 4 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 10, color: "var(--muted)", letterSpacing: "1px" }, children: "休假信息" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: copyAttendance, style: {
                marginLeft: "auto",
                fontSize: 10.5,
                fontWeight: 700,
                padding: "3px 10px",
                borderRadius: 7,
                cursor: "pointer",
                fontFamily: "var(--font)",
                background: copied ? "rgba(92,194,124,0.18)" : "rgba(91,155,250,0.16)",
                border: `1px solid ${copied ? "rgba(92,194,124,0.55)" : "rgba(91,155,250,0.5)"}`,
                color: copied ? "#5cc27c" : "#7ec8f0"
              }, children: copied ? "已复制" : "复制" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
              fontSize: 10.5,
              lineHeight: 1.75,
              color: "var(--text)",
              background: "var(--card-deep)",
              border: "1px solid var(--border)",
              borderRadius: 9,
              padding: "8px 10px",
              wordBreak: "break-all",
              // 跨月会拆成两行，必须 pre-wrap 才真的换行
              // （默认 normal 会把 \n 当空格，两行连成一行）
              whiteSpace: "pre-wrap"
            }, children: attendanceText })
          ] }) : null,
          msg ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10.5, color: "#e8a726", marginBottom: 7 }, children: msg }) : null,
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: submit, disabled: busy, style: {
            width: "100%",
            padding: "10px 0",
            borderRadius: 10,
            border: "none",
            fontSize: 13,
            fontWeight: 700,
            color: "#fff",
            fontFamily: "var(--font)",
            background: busy ? "var(--card-deep)" : "linear-gradient(145deg,#5b9bfa,#3d7ae0)",
            cursor: busy ? "default" : "pointer"
          }, children: busy ? "提交中…" : "提交申请" })
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 8, fontSize: 10.5, color: msg ? "#e8a726" : "var(--muted)", textAlign: "center" }, children: msg || "点日历选开始和结束日期" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { margin: "0 12px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, overflow: "hidden" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            onClick: () => setRecordsOpen((o) => !o),
            style: { padding: "12px 14px 10px", display: "flex", alignItems: "center", gap: 8, cursor: "pointer", WebkitTapHighlightColor: "transparent" },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: "2.5px", fontWeight: 600 }, children: [
                "我的休假（",
                allRecords.length,
                "）"
              ] }),
              pendingCount > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: {
                fontSize: 9.5,
                padding: "1px 7px",
                borderRadius: 5,
                background: "rgba(232,167,38,0.16)",
                border: "1px solid rgba(232,167,38,0.5)",
                color: "#e8a726"
              }, children: [
                pendingCount,
                " 条待审"
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: "auto", fontSize: 12, color: "var(--muted)" }, children: recordsOpen ? "⌃" : "⌄" })
            ]
          }
        ),
        !recordsOpen && recent && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "0 14px 12px", display: "flex", alignItems: "center", gap: 7 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            fontSize: 10,
            fontWeight: 700,
            padding: "2px 7px",
            borderRadius: 6,
            flexShrink: 0,
            color: TYPE_COLOR[recent.leave_type] || "var(--muted)",
            background: "var(--card-deep)",
            border: "1px solid var(--border)"
          }, children: recent.leave_type }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11.5, color: "var(--text)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
            recent.start_date,
            " → ",
            recent.end_date
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11.5, fontWeight: 800, color: "var(--text)", flexShrink: 0 }, children: [
            recent.days,
            "天"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
            fontSize: 9.5,
            flexShrink: 0,
            color: recent.status === "submitted" || recent.status === "cancel_pending" ? "#e8a726" : "var(--muted)"
          }, children: STATUS_TEXT[recent.status] || recent.status })
        ] }),
        recordsOpen && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { borderTop: "1px solid var(--border)", padding: "4px 14px 10px" }, children: allRecords.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "18px 0", textAlign: "center", fontSize: 12, color: "var(--muted)" }, children: "本年度暂无休假记录" }) : allRecords.map((r, i) => {
          const t = r.terminal;
          const showFlow = r.is_app_flow !== false;
          const isPending = r.status === "submitted" || r.status === "cancel_pending";
          const termColor = (t == null ? void 0 : t.type) === "rejected" ? "var(--p-red-60)" : (t == null ? void 0 : t.type) === "cancel_pending" ? "var(--p-amber-53)" : "var(--muted)";
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "11px 0", borderBottom: i < allRecords.length - 1 ? "1px solid var(--border)" : "none" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 7, marginBottom: showFlow ? 8 : 0 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
                fontSize: 10,
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: 6,
                flexShrink: 0,
                color: TYPE_COLOR[r.leave_type] || "var(--muted)",
                background: "var(--card-deep)",
                border: "1px solid var(--border)"
              }, children: r.leave_type }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11.5, color: "var(--text)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
                r.start_date,
                " → ",
                r.end_date
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11.5, fontWeight: 800, color: "var(--text)", flexShrink: 0 }, children: [
                r.days,
                "天"
              ] }),
              !showFlow && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 9.5, color: "var(--muted)", flexShrink: 0, minWidth: 42, textAlign: "right" }, children: STATUS_TEXT[r.status] || r.status }),
              isPending && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
                fontSize: 9.5,
                fontWeight: 700,
                flexShrink: 0,
                padding: "1px 6px",
                borderRadius: 5,
                background: "rgba(232,167,38,0.16)",
                border: "1px solid rgba(232,167,38,0.5)",
                color: "#e8a726"
              }, children: r.status === "cancel_pending" ? "撤销待批" : "待审" })
            ] }),
            showFlow && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", alignItems: "flex-start", gap: 0, marginBottom: 6 }, children: (r.steps || []).map((s, si) => {
              var _a;
              const last = si === r.steps.length - 1;
              return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }, children: [
                !last && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                  position: "absolute",
                  top: 5,
                  left: "50%",
                  width: "100%",
                  height: 1.5,
                  background: ((_a = r.steps[si + 1]) == null ? void 0 : _a.done) ? "var(--p-green-45)" : "var(--border)"
                } }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
                  width: 11,
                  height: 11,
                  borderRadius: "50%",
                  zIndex: 1,
                  background: s.done ? "var(--p-green-45)" : "var(--card-deep)",
                  border: s.current ? "2px solid var(--p-green-45)" : "1.5px solid var(--border)",
                  boxShadow: s.current ? "0 0 0 3px rgba(76,175,110,.18)" : "none"
                } }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
                  marginTop: 4,
                  fontSize: 9,
                  lineHeight: 1.25,
                  textAlign: "center",
                  color: s.done ? "var(--text)" : "var(--muted)",
                  fontWeight: s.current ? 800 : 500
                }, children: s.label })
              ] }, s.key);
            }) }),
            t && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
              marginTop: 4,
              padding: "6px 9px",
              borderRadius: 8,
              background: "var(--card-deep)",
              border: `1px solid ${termColor}`,
              fontSize: 10.5,
              color: termColor,
              lineHeight: 1.6
            }, children: [
              t.label,
              t.reason ? `：${t.reason}` : ""
            ] }),
            r.can_cancel && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
              setCancelFor(r.id);
              setCancelReason("");
            }, style: {
              marginTop: 8,
              background: "none",
              border: "1px solid var(--border)",
              borderRadius: 8,
              padding: "4px 11px",
              fontSize: 10.5,
              color: "var(--muted)",
              cursor: "pointer",
              fontFamily: "var(--font)"
            }, children: r.status === "submitted" ? "撤回申请" : "申请撤销" })
          ] }, r.id);
        }) })
      ] })
    ] }),
    cancelFor && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,.55)",
      zIndex: 100,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 24
    }, onClick: () => !busy && setCancelFor(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: {
      width: "100%",
      maxWidth: 320,
      background: "var(--card)",
      borderRadius: 16,
      border: "1px solid var(--border)",
      padding: "18px 16px 14px"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14, fontWeight: 700, color: "var(--text)", marginBottom: 6 }, children: "申请撤销休假" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.7, marginBottom: 12 }, children: "已批准的休假撤销需管理员同意。请说明原因：" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "textarea",
        {
          value: cancelReason,
          onChange: (e) => setCancelReason(e.target.value),
          placeholder: "例如：计划有变，当天正常上班",
          rows: 3,
          style: {
            width: "100%",
            boxSizing: "border-box",
            resize: "none",
            background: "var(--card-deep)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            padding: "9px 11px",
            fontSize: 12,
            color: "var(--text)",
            fontFamily: "var(--font)",
            outline: "none"
          }
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 12 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setCancelFor(null), disabled: busy, style: {
          flex: 1,
          padding: "9px 0",
          borderRadius: 10,
          cursor: "pointer",
          background: "var(--card-deep)",
          border: "1px solid var(--border)",
          color: "var(--text)",
          fontSize: 12.5,
          fontFamily: "var(--font)"
        }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: doCancel, disabled: busy, style: {
          flex: 1,
          padding: "9px 0",
          borderRadius: 10,
          cursor: busy ? "default" : "pointer",
          background: "linear-gradient(145deg,#e8723c,#d45a25)",
          border: "1px solid rgba(255,150,100,.45)",
          color: "#fff",
          fontSize: 12.5,
          fontWeight: 700,
          fontFamily: "var(--font)",
          opacity: busy ? 0.6 : 1
        }, children: busy ? "提交中…" : "提交撤销" })
      ] })
    ] }) }),
    toast && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
      position: "fixed",
      left: "50%",
      bottom: 60,
      transform: "translateX(-50%)",
      background: "rgba(0,0,0,.82)",
      color: "#fff",
      fontSize: 12,
      fontWeight: 600,
      padding: "9px 16px",
      borderRadius: 10,
      zIndex: 200,
      maxWidth: "82vw",
      textAlign: "center"
    }, children: toast }),
    confirmCross && needTwoForms && /* @__PURE__ */ jsxRuntimeExports.jsx(
      AppModal,
      {
        icon: "📋",
        title: "跨月休假，注意分两张假单",
        body: `公司规定：跨月的休假要按自然月分开填两张请假单。

` + crossMonths.map(
          (m, i) => `${i + 1}. ${m.label}　${m.start.slice(5)} ~ ${m.end.slice(5)}　共 ${m.days} 天`
        ).join("\n") + `

系统里仍按一条完整记录保存，考勤那边会自动拆成两段。`,
        buttons: [
          { label: "返回修改", onClick: () => setConfirmCross(false) },
          { label: "仍然提交", onClick: () => {
            setConfirmCross(false);
            doSubmit();
          }, primary: true }
        ]
      }
    )
  ] });
}
export {
  LeaveScreen as default
};
