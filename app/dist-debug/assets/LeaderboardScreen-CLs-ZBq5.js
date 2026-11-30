import { r as reactExports, a as apiJson, j as jsxRuntimeExports } from "./index-Bk7b390u.js";
function LeaderboardScreen({ user, onBack }) {
  var _a, _b, _c, _d, _e;
  const [tab, setTab] = reactExports.useState("cycle");
  const [data, setData] = reactExports.useState([]);
  const [lbModal, setLbModal] = reactExports.useState(null);
  const [lbDetail, setLbDetail] = reactExports.useState(null);
  const [lbDetailLoading, setLbDetailLoading] = reactExports.useState(false);
  reactExports.useEffect(() => {
    const ep = tab === "cycle" ? "/api/leaderboard/cycle" : tab === "today" ? "/api/leaderboard/today" : "/api/leaderboard/monthly";
    apiJson(ep).then((d) => setData(Array.isArray(d) ? d : d.rows || [])).catch(() => {
    });
  }, [tab]);
  const openMember = async (staffId, staffName) => {
    const type = tab === "monthly" ? "monthly" : "cycle";
    setLbModal({ staffId, staffName, type });
    setLbDetail(null);
    setLbDetailLoading(true);
    const ep = type === "monthly" ? `/api/leaderboard/alltime/member/${staffId}` : `/api/leaderboard/cycle/member/${staffId}`;
    const d = await apiJson(ep).catch(() => null);
    setLbDetail(d);
    setLbDetailLoading(false);
  };
  const medal = ["🥇", "🥈", "🥉"];
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "screen", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "page-header", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "back-btn", onClick: onBack, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: "排行榜" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", {})
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "tab-row", children: [["cycle", "本轮班组"], ["today", "今日"], ["monthly", "本月总榜"]].map(([k, v]) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: `tab${tab === k ? " active" : ""}`, onClick: () => setTab(k), children: v }, k)) }),
    data.length >= 3 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 10, padding: "20px 16px 0" }, children: [data[1], data[0], data[2]].map((p, i) => p && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => openMember(p.staff_id, p.staff_name), style: { display: "flex", flexDirection: "column", alignItems: "center", width: 90, transform: i === 1 ? "translateY(-10px)" : "none", cursor: "pointer" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 18, height: 22 }, children: medal[[1, 0, 2][i]] || "" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 46, height: 46, borderRadius: 23, background: i === 1 ? "linear-gradient(135deg,var(--gold),var(--p-amber-66))" : i === 0 ? "var(--muted)" : "var(--p-amber-50)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: "var(--text)", marginBottom: 4 }, children: p.staff_name[0] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: p.staff_id === user.staffId ? "var(--gold)" : "var(--text)", fontWeight: p.staff_id === user.staffId ? 700 : 400, textAlign: "center" }, children: p.staff_name }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14, fontWeight: 900, color: "var(--text)" }, children: p.total_points }),
      p.attempts > 1 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--amber)", marginTop: 1 }, children: [
        "答了",
        p.attempts,
        "次"
      ] }),
      p.cycle_count > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", marginTop: 1 }, children: [
        p.cycle_count,
        "轮"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { width: 90, background: "var(--card)", border: "1px solid var(--border)", borderRadius: "4px 4px 0 0", textAlign: "center", color: "var(--muted)", fontSize: 12, padding: `${[32, 44, 24][i]}px 0 6px`, marginTop: 6 }, children: [
        "#",
        [2, 1, 3][i]
      ] })
    ] }, i)) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 14px 24px" }, children: [
      data.slice(3).map((r, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => openMember(r.staff_id, r.staff_name), style: { display: "flex", alignItems: "center", gap: 10, padding: "11px 13px", background: "var(--card)", border: `1px solid ${r.staff_id === user.staffId ? "var(--gold)" : "var(--border)"}`, borderRadius: 10, marginBottom: 7, cursor: "pointer" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { width: 22, color: "var(--muted)", fontWeight: 700, fontSize: 13, textAlign: "center" }, children: i + 4 }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 34, height: 34, borderRadius: 17, background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: "var(--text)", fontSize: 13 }, children: r.staff_name[0] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 13, fontWeight: 600, color: r.staff_id === user.staffId ? "var(--gold)" : "white", display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }, children: [
            r.staff_name,
            r.staff_id === user.staffId ? " (我)" : "",
            r.attempts > 1 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--amber)", background: "var(--p-amber-50-a12)", border: "1px solid var(--p-amber-50-a30)", borderRadius: 4, padding: "0 4px", fontWeight: 700 }, children: [
              "首次·答了",
              r.attempts,
              "次"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 1 }, children: r.cycle_count > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
            "参与",
            r.cycle_count,
            "轮"
          ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
            "得分",
            r.score ?? r.avg_score,
            " · ",
            r.q_count,
            "题"
          ] }) })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 18, fontWeight: 900, color: "var(--text)" }, children: r.total_points })
      ] }, i)),
      data.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: 40 }, children: "暂无数据" })
    ] }),
    lbModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: () => {
      setLbModal(null);
      setLbDetail(null);
    }, style: { position: "fixed", inset: 0, background: "var(--p-black-00-a70)", zIndex: 200, display: "flex", alignItems: "flex-end", justifyContent: "center" }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { width: "100%", maxWidth: 440, background: "var(--input-bg)", border: "1px solid var(--p-blue-60-a30)", borderRadius: "16px 16px 0 0", padding: "20px 16px 32px", maxHeight: "75vh", overflowY: "auto" }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 10, alignItems: "flex-start" }, children: [
          ((_b = (_a = lbDetail == null ? void 0 : lbDetail.sessions) == null ? void 0 : _a[0]) == null ? void 0 : _b.avatar) ? /* @__PURE__ */ jsxRuntimeExports.jsx("img", { src: lbDetail.sessions[0].avatar, style: { width: 44, height: 44, borderRadius: "50%", objectFit: "cover", flexShrink: 0, border: "2px solid var(--p-blue-60-a40)" } }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { width: 44, height: 44, borderRadius: "50%", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: "var(--text)", flexShrink: 0 }, children: (_c = lbModal.staffName) == null ? void 0 : _c[0] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)" }, children: lbModal.staffName }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: lbModal.type === "monthly" ? "本月答题记录" : "轮班答题记录" })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
          setLbModal(null);
          setLbDetail(null);
        }, style: { background: "none", border: "1px solid var(--border)", color: "var(--muted)", borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 12, flexShrink: 0 }, children: "关闭" })
      ] }),
      lbDetailLoading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", padding: "20px 0" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "spinner", style: { margin: "0 auto" } }) }),
      !lbDetailLoading && lbDetail && ((_d = lbDetail.sessions) == null ? void 0 : _d.length) === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }, children: "暂无答题记录" }),
      !lbDetailLoading && ((_e = lbDetail == null ? void 0 : lbDetail.sessions) == null ? void 0 : _e.map((s, si) => {
        var _a2, _b2, _c2;
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12, background: "var(--p-navy-16-a60)", border: "1px solid var(--border)", borderRadius: 10, padding: "12px 14px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                (_a2 = s.created_at) == null ? void 0 : _a2.slice(5, 10),
                ((_b2 = s.created_at) == null ? void 0 : _b2.length) >= 16 ? ` ${s.created_at.slice(11, 16)}` : "",
                s.cycle_label ? ` · ${s.cycle_label}` : ""
              ] }),
              s.tab_switch_count > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--red)", background: "var(--p-red-60-a12)", border: "1px solid var(--p-red-60-a30)", borderRadius: 4, padding: "0 5px", fontWeight: 700 }, children: [
                "切屏×",
                s.tab_switch_count
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8, alignItems: "center" }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, fontWeight: 700, color: "var(--text)" }, children: [
              Math.round(s.total_score),
              "分"
            ] }) })
          ] }),
          (_c2 = s.answers) == null ? void 0 : _c2.map((a, ai) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "6px 0", borderTop: "1px solid var(--p-navy-22-a50)", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--text)", flex: 1, lineHeight: 1.5 }, children: a.question_text }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 700, flexShrink: 0, color: a.score >= 99 ? "var(--green)" : a.score >= 67 ? "var(--amber)" : "var(--red)" }, children: Math.round(a.score / (s.answers.length || 3)) })
          ] }, ai))
        ] }, si);
      }))
    ] }) })
  ] });
}
export {
  LeaderboardScreen as default
};
