import { j as jsxRuntimeExports } from "./index-Bk7b390u.js";
const SHIFT_STYLE = {
  早班: { bg: "rgba(212,175,55,0.20)", border: "rgba(212,175,55,0.60)", text: "#e4bd48", label: "早" },
  白班: { bg: "rgba(66,133,244,0.20)", border: "rgba(66,133,244,0.60)", text: "#6ba5fb", label: "白" },
  夜班: { bg: "rgba(139,110,247,0.20)", border: "rgba(139,110,247,0.60)", text: "#a992f7", label: "夜" },
  休息: { bg: "rgba(76,175,110,0.20)", border: "rgba(76,175,110,0.60)", text: "#5cc27c", label: "休" }
};
const COL_GAP = 4;
const CELL_H = 38;
const WEEKDAY = ["一", "二", "三", "四", "五", "六", "日"];
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function buildWeeks(nWeeks = 2) {
  const now = /* @__PURE__ */ new Date();
  const day = now.getDay() || 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() - (day - 1));
  const out = [];
  for (let w = 0; w < nWeeks; w++) {
    const row = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + w * 7 + i);
      row.push(fmt(d));
    }
    out.push(row);
  }
  return out;
}
function ShiftGrid({
  days,
  showWeekday = false,
  onPick,
  start,
  end,
  disabledFn,
  highlightSel = false
}) {
  const today = fmt(/* @__PURE__ */ new Date());
  const inRange = (date) => {
    if (!start) return false;
    if (!end) return date === start;
    return date >= start && date <= end;
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    showWeekday ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: COL_GAP, marginBottom: 3 }, children: WEEKDAY.map((wd, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
      textAlign: "center",
      fontSize: 9.5,
      color: "var(--muted)",
      fontWeight: 500
    }, children: wd }, i)) }) : null,
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: COL_GAP }, children: days.map((d) => {
      const st = SHIFT_STYLE[d.shift] || SHIFT_STYLE["休息"];
      const isToday = d.date === today;
      const sel = highlightSel && inRange(d.date);
      const isEdge = highlightSel && end && (d.date === start || d.date === end);
      const past = disabledFn ? disabledFn(d.date) : false;
      const clickable = !!onPick && !past;
      let background = st.bg;
      let border = `1px solid ${st.border}`;
      let boxShadow = "none";
      let opacity = 1;
      let dateColor = "#ffffff";
      let shiftColor = st.text;
      let strike = "none";
      if (past) {
        background = "rgba(128,128,128,0.10)";
        border = "1px solid rgba(128,128,128,0.22)";
        opacity = 0.42;
        dateColor = "var(--muted)";
        shiftColor = "var(--muted)";
        strike = "line-through";
      } else if (sel) {
        background = "rgba(238,114,104,0.32)";
        border = "2px solid #ff7a52";
        boxShadow = "0 0 8px rgba(255,122,82,0.55)";
      } else if (isToday) {
        background = "rgba(255,255,255,0.10)";
        border = "1.5px solid #ffffff";
        boxShadow = "0 0 8px rgba(255,255,255,0.45)";
      }
      return /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          onClick: clickable ? () => onPick(d.date) : void 0,
          style: {
            height: CELL_H,
            borderRadius: 8,
            position: "relative",
            boxSizing: "border-box",
            cursor: onPick ? past ? "not-allowed" : "pointer" : "default",
            background,
            border,
            boxShadow,
            opacity,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 1,
            WebkitTapHighlightColor: "transparent"
          },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
              fontSize: 13.5,
              fontWeight: 800,
              color: dateColor,
              lineHeight: 1,
              textDecoration: strike
            }, children: Number(d.date.slice(8)) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
              fontSize: 9.5,
              fontWeight: 800,
              color: shiftColor,
              lineHeight: 1
            }, children: st.label }),
            isEdge ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
              position: "absolute",
              top: 2,
              right: 3,
              width: 5,
              height: 5,
              borderRadius: "50%",
              background: "#ff7a52"
            } }) : null
          ]
        },
        d.date
      );
    }) })
  ] });
}
export {
  COL_GAP as C,
  ShiftGrid as S,
  buildWeeks as b
};
