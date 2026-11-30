// screens/admin/LeaveOverview.jsx
//
// 全组休假总览
//
// ══════════════════════════════════════════════════════════════════
// 这块界面 2026-11-26 做过，但代码没进 git，11-27 规范化部署时被覆盖丢失。
// 本文件严格照《leave-overview-SPEC.md》复原，那份文档是从
// 11-26~11-27 聊天记录原文 + server/routes/leave.js 注释里逐条抠出来的。
//
// 接口：GET /api/leave/overview?year=2026   ← 必须用这个
//   不是 /api/leave/all。overview 的剩余是「各假别正剩余相加」
//   （leave.js 2308-2311 行注释：超支不连累其他假别），all 是错的口径。
//
// 老韩原话对照：
//   11-26 15:53  可视化全组休假预览，在编30人总额 + 每个人休假情况
//   11-26 16:05  默认折叠，平时不看，处理审批为主
//   11-26 16:22  车峰加到总览下方做差异标注
//   11-26 16:42  休超了也正常显示，需要数据真实记录
//   11-26 17:10  加切换年份按钮 / 总人数还是41 / 名字前面加序号
//   11-26 17:29  就车峰就行不用编外 / 序号顶头不动
//   11-26 17:34  序号我要的是 1,2,3,4 一直固定   ← 行号，不是身份编号
//   11-27 09:26  顶部只要 假期总额/已休/剩余；个人类目详细一点；
//                艾凌风还有育儿假不能算已休完；列表按每个人假期总额来
//   11-27 09:37  序号 1,2,3,4 固定，不因假期多少变化
//   11-26 17:47  点某人弹窗显示休假记录，时间线倒序，无记录的显示
//                「无相关记录」+ 补录按钮，休超的加备注按钮
// ══════════════════════════════════════════════════════════════════

import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { apiJson } from "../../shared.jsx";
import { ErrorBoundary } from "../../ErrorBoundary.jsx";

const fmt = (n) => {
  if (n === null || n === undefined) return "-";
  // 兜底：后端某天若把数字字段返回成对象，Math.round(obj) = NaN，NaN.toFixed 不抛错但会显示 "NaN"。
  // 这里显式拦一道，避免脏数据把界面搞成一片 NaN。
  if (typeof n === "object") {
    if (typeof console !== "undefined") console.warn("[fmt] 期望数字，实际收到对象:", n);
    return "-";
  }
  const num = Number(n);
  if (!Number.isFinite(num)) return "-";
  const v = Math.round(num * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
};

// 进度条配色：蓝=休得少 / 橙=休过半 / 红=用完或超出
const barColor = (used, total) => {
  if (total <= 0) return "#e8723c";
  const r = used / total;
  if (r >= 1) return "#e8723c";
  if (r > 0.5) return "#e8a726";
  return "#6ba5fb";
};

const STATUS_LABEL = {
  verified: "已核对", locked: "已锁定", reported: "已报车场组",
  released: "已销假", submitted: "待审批", cancel_pending: "撤销待批",
  rejected: "已驳回", cancelled: "已撤销", draft: "草稿",
};

const SOURCE_LABEL = { workshop: "车间表", supplement: "补录", app: "本人申报", edge_test: "测试" };

// ─── 安全渲染（2026-11-30 加）─────────────────────────────────────
// 为什么要有：React 只接受字符串/数字/null/元素作为子节点，收到对象就抛
// "Minified React error #31 — Objects are not valid as a React child"，整个页面被
// ErrorBoundary 接管成白屏。这里统一兜一层：非标量一律转成可读文本，并把原始值
// 打到 console.warn 留证据，绝不因为一个字段类型不对把整屏带走。
// 注意：不要用 String(value) 直接兜——对象会变成 "[object Object]"，看着像数据错乱，
// 分不清是真值还是兜底。这里显式标出来，便于回头修数据源头。
function safe(v) {
  if (v === null || v === undefined || v === "") return "";
  const t = typeof v;
  if (t === "string" || t === "number" || t === "boolean") return v;
  if (t === "object") {
    // 数组给它拼起来，对象转 JSON 摘要——都只用于兜底显示，不参与业务判断
    if (Array.isArray(v)) {
      if (typeof console !== "undefined") console.warn("[safe] 数组被直接渲染，已兜底:", v);
      return v.map(x => (x && typeof x === "object" ? JSON.stringify(x) : String(x))).join("、");
    }
    if (typeof console !== "undefined") console.warn("[safe] 对象被直接渲染，已兜底:", v);
    try { return JSON.stringify(v); } catch { return "[对象]"; }
  }
  return String(v);
}

/** 单假别显示文字（超支带括号、额度0显示已用完，全按 SPEC 口径） */
function typeText(t) {
  if (t.total === 0 && t.used > 0) return `已休${fmt(t.used)} 已用完`;
  if (t.total > 0 && t.used > t.total) return `${fmt(t.used)}/${fmt(t.total)}（超${fmt(t.used - t.total)}）`;
  return `${fmt(t.used)}/${fmt(t.total)}`;
}

// 假别简称（2026-11-30 老韩要求：假期多的像韩思成，一行显示「陪15/15 育5/10 年5/5」）
const TYPE_SHORT = { 年休: '年', 育儿假: '育', 陪产假: '陪', 婚假: '婚', 丧假: '丧', 产假: '产', 病假: '病', 事假: '事' };
const shortOf = (name) => TYPE_SHORT[name] || (name || '').replace(/假$/, '').slice(0, 1);

// 名字后面的假别明细：简称 + 已休/额度，超额的标红
// 空额度（total=0）不显示简称，直接显示「已休N」；且已休为 0 的假别整条省略，避免一片 0/0
function TypeInline({ list, short }) {
  const shown = (list || []).filter(t => t.total > 0 || t.used > 0);
  if (!shown.length) return null;
  return (
    <>
      {shown.map(t => (
        <span key={t.name} title={`${t.name} ${typeText(t)}`} style={{
          fontSize: 10.5, padding: '0 3px', borderRadius: 3, whiteSpace: 'nowrap',
          color: t.over ? '#e8723c' : 'var(--muted)',
          background: t.over ? 'rgba(232,114,60,0.10)' : 'var(--p-navy-22-a45)',
          border: `1px solid ${t.over ? 'rgba(232,114,60,0.35)' : 'var(--p-navy-22-a70)'}`,
        }}>
          {short ? shortOf(t.name) : t.name}{fmt(t.used)}/{fmt(t.total)}{t.over ? '↑' : ''}
        </span>
      ))}
    </>
  );
}

// 自适应：空间够显示全称（「年休10/10 育儿假4/10」），
// 只有跟尾部「合计 剩余」挤在一起、放不下时才退回简称（「年10/10 育4/10」）。
// 实现：用一个绝对定位的隐形量尺量出全称需要的宽度，
// 与容器实际可用宽度比较；ResizeObserver 监听父容器，随屏幕宽度自动切换。
function FitTypes({ list }) {
  const shown = (list || []).filter(t => t.total > 0 || t.used > 0);
  if (!shown.length) return null;

  const wrapRef = useRef(null);
  // 拿不到可用宽度前先不决定，避免先闪一下全称
  const [short, setShort] = useState(null);

  // 量一次就能定下来，之后只在窗口宽度变化时重算。
  //
  // 关键：测量必须在「全称」状态下进行，否则量到的是简称宽度，会来回抖。
  // 所以这里临时把 DOM 内容改成全称、读宽度、再恢复，全程同步完成（不触发重绘）。
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const row = el.parentElement;
    if (!row) return;

    const compute = () => {
      // ① 先把隐藏的全称量尺拿出来量（量尺是 FitTypes 内部固定的 probe，始终全称）
      const probe = el.querySelector('[data-probe]');
      const need = probe ? (probe.scrollWidth || probe.getBoundingClientRect().width) : 0;
      // ② 这一行除假别之外占了多少（不含绝对定位的进度条）
      let used = 0;
      for (const c of row.children) {
        if (c === el) continue;
        if (getComputedStyle(c).position === 'absolute') continue;
        used += c.getBoundingClientRect().width;
      }
      const avail = (row.clientWidth || 0) - used - 18;   // 行内 gap 6×3
      if (need > 0 && avail > 0) {
        setShort(need > avail);
      }
    };

    compute();
    const t1 = setTimeout(compute, 120);    // 字体加载完复测
    const t2 = setTimeout(compute, 600);
    const onResize = () => compute();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      clearTimeout(t1); clearTimeout(t2);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [list]);   // 只依赖 list：不依赖 short，避免自激振荡

  return (
    <span ref={wrapRef} style={{
      display: 'flex', gap: 3, overflow: 'hidden', minWidth: 0, flexShrink: 1,
      position: 'relative',
    }}>
      <TypeInline list={list} short={short === true} />
      {/* 全称量尺：绝对定位、不可见、不占布局，宽度恒定，专门用来量「全称要多宽」 */}
      <span data-probe aria-hidden="true" style={{
        position: 'absolute', left: 0, top: 0, visibility: 'hidden',
        display: 'flex', gap: 3, whiteSpace: 'nowrap', pointerEvents: 'none',
      }}>
        <TypeInline list={list} short={false} />
      </span>
    </span>
  );
}

// ══════════════════════════════════════════════════════════════════
// 单人弹窗：各假别额度 + 休假记录时间线 + 备注/补录
// ══════════════════════════════════════════════════════════════════
function StaffDetailModal({ person, year, hdrs, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [noteFor, setNoteFor] = useState(null);   // 正在编辑备注的记录 id
  const [noteText, setNoteText] = useState("");
  const [adding, setAdding] = useState(false);    // 补录表单
  const [form, setForm] = useState({ leave_type: "年休", start_date: "", end_date: "", days: "1", note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // 编辑一条记录（假别/起止/天数/备注）—— 老韩 11-26 17:47「加个补的按钮可以编辑」
  const [editFor, setEditFor] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [conflict, setConflict] = useState(null);   // 409 冲突时存下来，供「强制保存」

  const load = () => {
    setLoading(true);
    apiJson(`/api/leave/staff/${person.staff_id}?year=${year}`, { headers: hdrs() })
      .then(setData)
      .catch(() => setData({ records: [], lines: [] }))
      .finally(() => setLoading(false));
  };
  useEffect(load, [person.staff_id, year]);

  // 强制归一为数组：后端若把 records 返回成对象（如 {items:[...]}），
  // records.map 会直接抛 "records.map is not a function"，甚至把对象渲染成子节点。
  const asArr = (v) => (Array.isArray(v) ? v : []);
  const records = asArr(data?.records);
  const lines = asArr(data?.lines);

  const saveNote = async (recId) => {
    setBusy(true); setErr("");
    try {
      await apiJson(`/api/leave/${recId}/note`, {
        method: "PATCH",
        headers: { ...hdrs(), "Content-Type": "application/json" },
        body: JSON.stringify({ note: noteText }),
      });
      setNoteFor(null); setNoteText(""); load(); onChanged?.();
    } catch (e) { setErr(String(e.message || e)); }
    finally { setBusy(false); }
  };

  const submitAdd = async () => {
    if (!form.start_date) { setErr("请填开始日期"); return; }
    setBusy(true); setErr("");
    try {
      await apiJson("/api/leave/supplement", {
        method: "POST",
        headers: { ...hdrs(), "Content-Type": "application/json" },
        body: JSON.stringify({
          staff_id: person.staff_id,
          leave_type: form.leave_type,
          start_date: form.start_date,
          end_date: form.end_date || form.start_date,
          days: Number(form.days),
          note: form.note,
        }),
      });
      setAdding(false);
      setForm({ leave_type: "年休", start_date: "", end_date: "", days: "1", note: "" });
      load(); onChanged?.();
    } catch (e) { setErr(String(e.message || e)); }
    finally { setBusy(false); }
  };

  // 保存编辑（PATCH /api/leave/:id）
  const saveEdit = async (force = false) => {
    if (!editForm) return;
    if (!editForm.start_date) { setErr("请填开始日期"); return; }
    if (!(Number(editForm.days) > 0)) { setErr("天数必须大于 0"); return; }
    setBusy(true); setErr("");
    try {
      await apiJson(`/api/leave/${editFor}`, {
        method: "PATCH",
        headers: { ...hdrs(), "Content-Type": "application/json" },
        body: JSON.stringify({
          leave_type: editForm.leave_type,
          start_date: editForm.start_date,
          end_date: editForm.end_date || editForm.start_date,
          days: Number(editForm.days),
          force,
        }),
      });
      setEditFor(null); setEditForm(null); setConflict(null);
      load(); onChanged?.();
    } catch (e) {
      // 409 = 时间冲突，后端会带上冲突详情，让用户决定是否强制保存
      const msg = String(e.message || e);
      const m = msg.match(/\{.*\}/s);
      if (m) { try { setConflict(JSON.parse(m[0])); } catch { setConflict({ error: msg }); } }
      setErr(msg);
    } finally { setBusy(false); }
  };

  // 删除一条记录（DELETE /api/leave/:id）
  const delRecord = async (r) => {
    if (!window.confirm(`确定删除这条记录？\n\n${r.leave_type}  ${r.start_date}~${r.end_date}  ${fmt(r.days)}天\n\n删除后不可恢复。`)) return;
    setBusy(true); setErr("");
    try {
      await apiJson(`/api/leave/${r.id}`, { method: "DELETE", headers: hdrs() });
      load(); onChanged?.();
    } catch (e) { setErr(String(e.message || e)); }
    finally { setBusy(false); }
  };

  const inputStyle = {
    width: "100%", background: "var(--p-navy-16-a60)", border: "1px solid var(--border)",
    borderRadius: 7, padding: "7px 9px", color: "var(--text)", fontSize: 12,
    outline: "none", boxSizing: "border-box",
  };

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.68)",
      display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 100,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: "100%", maxWidth: 460, background: "var(--card)",
        border: "1px solid var(--border)", borderRadius: "16px 16px 0 0",
        padding: "15px 15px 26px", maxHeight: "84vh", overflowY: "auto",
      }}>
        {/* 头部 */}
        <div style={{ display: "flex", alignItems: "flex-start", marginBottom: 11 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text)" }}>
              {safe(person.name)}
              {/* is_cp 可能是对象（车峰区 setDetail 时手动塞 true，总览行则根本没这字段），
                  用 === 收紧，避免真值对象参与渲染判断 */}
              {(person.is_cp === true || person.is_cp === 1) ? <span style={{
                marginLeft: 6, fontSize: 9.5, padding: "1px 5px", borderRadius: 3,
                background: "rgba(232,167,38,0.14)", border: "1px solid rgba(232,167,38,0.4)",
                color: "#e8a726", fontWeight: 400,
              }}>车峰</span> : null}
            </div>
            <div style={{ fontSize: 10.5, color: "var(--muted)", marginTop: 3 }}>
              {safe(year)} 年 · {safe(records.length)} 条记录
            </div>
          </div>
          <button onClick={() => setAdding(true)} style={{
            background: "rgba(91,155,250,0.14)", border: "1px solid rgba(91,155,250,0.45)",
            color: "var(--blue)", borderRadius: 6, padding: "4px 9px", cursor: "pointer",
            fontSize: 11.5, marginRight: 6,
          }}>＋补录</button>
          <button onClick={onClose} style={{
            background: "none", border: "1px solid var(--border)", color: "var(--muted)",
            borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 12,
          }}>✕</button>
        </div>

        {loading && <div style={{ textAlign: "center", padding: "22px 0" }}>
          <div className="spinner" style={{ margin: "0 auto" }} />
        </div>}

        {/* 各假别额度 */}
        {!loading && lines.length > 0 && (
          <div style={{
            display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12,
          }}>
            {lines.map((l) => {
              const over = l.total > 0 && l.used > l.total;
              return (
                <span key={l.name} style={{
                  fontSize: 11, padding: "3px 9px", borderRadius: 6,
                  background: "var(--p-navy-16-a60)",
                  border: `1px solid ${over ? "rgba(232,114,60,0.5)" : "var(--border)"}`,
                  color: over ? "#e8723c" : "var(--text)",
                }}>{safe(l.name)} {safe(typeText(l))}</span>
              );
            })}
          </div>
        )}

        {/* 无记录 */}
        {!loading && records.length === 0 && (
          <div style={{ textAlign: "center", color: "var(--muted)", fontSize: 12.5, padding: "22px 0 18px" }}>
            无相关记录
          </div>
        )}

        {/* 记录时间线（后端已按 start_date 倒序） */}
        {!loading && records.map((r) => {
          const voided = r.status === "cancelled" || r.status === "rejected";
          const dateStr = r.start_date === r.end_date ? r.start_date : `${r.start_date} ~ ${r.end_date}`;
          return (
            <div key={r.id} style={{
              background: "var(--p-navy-16-a60)", border: "1px solid var(--border)",
              borderRadius: 10, padding: "9px 11px", marginBottom: 7,
              opacity: voided ? 0.5 : 1,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                <span style={{
                  fontSize: 10, padding: "1px 6px", borderRadius: 4,
                  background: "rgba(91,155,250,0.16)", border: "1px solid rgba(91,155,250,0.4)",
                  color: "#7ec8f0",
                }}>{safe(r.leave_type)}</span>
                <span style={{ fontSize: 10, color: "var(--muted)" }}>
                  {safe(STATUS_LABEL[r.status] || r.status)}
                </span>
                {r.source && (
                  <span style={{
                    fontSize: 9.5, padding: "0 4px", borderRadius: 3,
                    background: r.source === "supplement" ? "rgba(232,167,38,0.14)" : "transparent",
                    border: `1px solid ${r.source === "supplement" ? "rgba(232,167,38,0.4)" : "var(--border)"}`,
                    color: r.source === "supplement" ? "#e8a726" : "var(--muted)",
                  }}>{safe(SOURCE_LABEL[r.source] || r.source)}</span>
                )}
                <span style={{ marginLeft: "auto", fontSize: 10.5, color: "var(--muted)" }}>{safe(dateStr)}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text)", minWidth: 34, textAlign: "right" }}>
                  {safe(fmt(r.days))}天
                </span>
              </div>

              {/* 备注 */}
              {r.relief_note && noteFor !== r.id && (
                <div style={{
                  fontSize: 10.5, color: "var(--muted)", lineHeight: 1.6, marginTop: 4,
                  paddingLeft: 8, borderLeft: "2px solid var(--border)",
                }}>{safe(r.relief_note)}</div>
              )}

              {/* 备注编辑 */}
              {noteFor === r.id ? (
                <div style={{ marginTop: 6 }}>
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    rows={2}
                    placeholder="写备注（车间表漏记 / 休超说明 等）"
                    style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
                  />
                  <div style={{ display: "flex", gap: 6, marginTop: 5 }}>
                    <button disabled={busy} onClick={() => { setNoteFor(null); setNoteText(""); }} style={{
                      flex: 1, padding: "5px 0", borderRadius: 6, fontSize: 11.5, cursor: "pointer",
                      background: "transparent", border: "1px solid var(--border)", color: "var(--muted)",
                    }}>取消</button>
                    <button disabled={busy} onClick={() => saveNote(r.id)} style={{
                      flex: 1, padding: "5px 0", borderRadius: 6, fontSize: 11.5, cursor: "pointer",
                      background: "rgba(91,155,250,0.2)", border: "1px solid rgba(91,155,250,0.55)",
                      color: "var(--blue)",
                    }}>{busy ? "保存中" : "保存"}</button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 3 }}>
                  <button onClick={() => { setNoteFor(r.id); setNoteText(r.relief_note || ""); }} style={{
                    background: "none", border: "none", cursor: "pointer",
                    fontSize: 10.5, color: "var(--blue)", padding: "2px 0",
                  }}>{r.relief_note ? "改备注" : "＋备注"}</button>
                  <button onClick={() => {
                    setEditFor(r.id);
                    setEditForm({
                      leave_type: r.leave_type,
                      start_date: r.start_date,
                      end_date: r.end_date === r.start_date ? "" : r.end_date,
                      days: String(r.days),
                    });
                    setConflict(null); setErr("");
                  }} style={{
                    background: "none", border: "none", cursor: "pointer",
                    fontSize: 10.5, color: "#7ec8f0", padding: "2px 0",
                  }}>编辑</button>
                  <button onClick={() => delRecord(r)} style={{
                    background: "none", border: "none", cursor: "pointer",
                    fontSize: 10.5, color: "#e8723c", padding: "2px 0",
                  }}>删除</button>
                </div>
              )}

              {/* ── 编辑这条记录 ── */}
              {editFor === r.id && editForm && (
                <div style={{
                  marginTop: 7, padding: "9px 10px", borderRadius: 8,
                  background: "rgba(91,155,250,0.06)", border: "1px solid rgba(91,155,250,0.35)",
                }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text)", marginBottom: 7 }}>
                    编辑这条记录
                  </div>
                  <div style={{ marginBottom: 6 }}>
                    <div style={{ fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }}>假别</div>
                    <select value={editForm.leave_type}
                      onChange={(e) => setEditForm({ ...editForm, leave_type: e.target.value })}
                      style={inputStyle}>
                      {["年休", "婚假", "陪产假", "育儿假", "病假", "事假", "丧假"].map((v) => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }}>开始日期</div>
                      <input type="date" value={editForm.start_date}
                        onChange={(e) => setEditForm({ ...editForm, start_date: e.target.value })}
                        style={inputStyle} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }}>结束（空=同开始）</div>
                      <input type="date" value={editForm.end_date}
                        onChange={(e) => setEditForm({ ...editForm, end_date: e.target.value })}
                        style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ marginBottom: 6 }}>
                    <div style={{ fontSize: 9.5, color: "var(--muted)", marginBottom: 2 }}>扣假天数</div>
                    <input type="number" step="0.5" value={editForm.days}
                      onChange={(e) => setEditForm({ ...editForm, days: e.target.value })}
                      style={inputStyle} />
                  </div>

                  {/* 409 冲突提示 + 强制保存 */}
                  {conflict && (
                    <div style={{
                      padding: "7px 9px", borderRadius: 6, marginBottom: 7,
                      background: "rgba(232,114,60,0.1)", border: "1px solid rgba(232,114,60,0.4)",
                      fontSize: 10.5, color: "#e8723c", lineHeight: 1.6,
                    }}>
                      时间冲突：{safe(conflict.leave_type)} {safe(conflict.start)}~{safe(conflict.end)}（{safe(conflict.days)}天）<br />
                      <button onClick={() => saveEdit(true)} disabled={busy} style={{
                        marginTop: 5, padding: "4px 10px", borderRadius: 5, fontSize: 10.5,
                        cursor: "pointer", background: "rgba(232,114,60,0.2)",
                        border: "1px solid rgba(232,114,60,0.5)", color: "#e8723c",
                      }}>强制保存</button>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 6 }}>
                    <button disabled={busy} onClick={() => { setEditFor(null); setEditForm(null); setConflict(null); }} style={{
                      flex: 1, padding: "6px 0", borderRadius: 6, fontSize: 11.5, cursor: "pointer",
                      background: "transparent", border: "1px solid var(--border)", color: "var(--muted)",
                    }}>取消</button>
                    <button disabled={busy} onClick={() => saveEdit(false)} style={{
                      flex: 1, padding: "6px 0", borderRadius: 6, fontSize: 11.5, cursor: "pointer",
                      background: "rgba(91,155,250,0.2)", border: "1px solid rgba(91,155,250,0.55)",
                      color: "var(--blue)",
                    }}>{busy ? "保存中" : "保存修改"}</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {err && <div style={{ fontSize: 11, color: "#e8723c", marginTop: 6 }}>{safe(err)}</div>}

        {/* 补录表单 */}
        {adding ? (
          <div style={{
            marginTop: 10, padding: "11px", borderRadius: 10,
            background: "var(--p-navy-16-a60)", border: "1px solid var(--border)",
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text)", marginBottom: 8 }}>
              补录一条休假记录
            </div>
            {[
              ["假别", "leave_type", "select"],
              ["开始日期", "start_date", "date"],
              ["结束日期（留空=同开始）", "end_date", "date"],
              ["扣假天数", "days", "number"],
              ["备注", "note", "text"],
            ].map(([label, key, type]) => (
              <div key={key} style={{ marginBottom: 7 }}>
                <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 3 }}>{label}</div>
                {type === "select" ? (
                  <select
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    style={inputStyle}
                  >
                    {/* 补录要能选全部假别：不能用后端返回的 leave_options
                        （那个是按这个人已有记录动态生成的，曹枝满只有年休
                          就会只列出年休+病假/事假/丧假，选不到婚假/陪产假/育儿假） */}
                    {["年休", "婚假", "陪产假", "育儿假", "病假", "事假", "丧假"].map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={type}
                    step={type === "number" ? "0.5" : undefined}
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    style={inputStyle}
                  />
                )}
              </div>
            ))}
            <div style={{ display: "flex", gap: 6, marginTop: 9 }}>
              <button disabled={busy} onClick={() => setAdding(false)} style={{
                flex: 1, padding: "7px 0", borderRadius: 7, fontSize: 12, cursor: "pointer",
                background: "transparent", border: "1px solid var(--border)", color: "var(--muted)",
              }}>取消</button>
              <button disabled={busy} onClick={submitAdd} style={{
                flex: 1, padding: "7px 0", borderRadius: 7, fontSize: 12, cursor: "pointer",
                background: "rgba(91,155,250,0.2)", border: "1px solid rgba(91,155,250,0.55)",
                color: "var(--blue)",
              }}>{busy ? "提交中" : "确认补录"}</button>
            </div>
          </div>
        ) : null}
        {/* 老韩 2026-11-27：顶部右上角已有「＋补录」，底部这个重复了，去掉 */}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// 在编人员一行：序号 姓名 假别简称 合计 —— 单行紧凑排列（2026-11-30 老韩要求减高度）
// 原来是一个人 3 行（名字行 / 进度条 / 假别明细），30 个人要滑很久。
// 现在压成 1 行，进度条做成姓名下方的 3px 细条，不加高行高。
// 身份标签（组长/教员）已去掉 —— 在编和车峰本来就是两个区域，分区已表达身份。
// ══════════════════════════════════════════════════════════════════
function PersonRow({ p, idx, onOpen }) {
  const pct = p.total > 0 ? Math.min(100, (p.used / p.total) * 100) : 100;
  const color = barColor(p.used, p.total);
  const over = p.used > p.total;
  const usedUp = p.total > 0 && p.left === 0;

  return (
    <div onClick={onOpen} style={{
      position: "relative", display: "flex", alignItems: "center", gap: 6,
      padding: "7px 2px", borderBottom: "1px solid var(--p-navy-22-a30)", cursor: "pointer",
    }}>
      {/* 序号 = 行号，第一行永远 1 */}
      <div style={{
        minWidth: 20, height: 20, borderRadius: 5, flexShrink: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "var(--p-navy-22-a60)", border: "1px solid var(--border)",
        fontSize: 10, color: "var(--muted)", fontWeight: 600,
      }}>{idx + 1}</div>

      <span style={{
        fontSize: 12.5, color: "var(--text)", fontWeight: 600, flexShrink: 0,
      }}>{p.name}</span>

      {/* 假别明细紧跟名字：空间够显全称，挤了自动切简称（见 FitTypes） */}
      <FitTypes list={p.by_type} />

      {p.pending > 0 && (
        <span style={{ fontSize: 9.5, color: "#e8a726", flexShrink: 0 }}>待批{fmt(p.pending)}</span>
      )}

      <span style={{
        marginLeft: "auto", fontSize: 11.5, color: "var(--text)",
        whiteSpace: "nowrap", flexShrink: 0,
      }}>
        {fmt(p.used)}/{fmt(p.total)}
        <span style={{ color, fontWeight: 700, marginLeft: 5 }}>
          {over ? `超${fmt(p.used - p.total)}` : usedUp ? "已用完" : `剩${fmt(p.left)}`}
        </span>
      </span>

      {/* 进度条：贴在本行底部，不额外占高度 */}
      <div style={{
        position: "absolute", left: 2, right: 2, bottom: 0, height: 2.5,
        background: "var(--p-navy-22-a45)", borderRadius: 2, overflow: "hidden",
      }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 2 }} />
      </div>
    </div>
  );
}

/** 车峰一行：灰色小字单行，不展开明细 */
function CpRow({ p, idx }) {
  const over = p.used > p.total;
  const usedUp = p.total > 0 && p.left === 0;
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 7,
      padding: "4px 2px", fontSize: 10.5, color: "var(--muted)", lineHeight: 1.6,
    }}>
      <span style={{ minWidth: 16, opacity: 0.65 }}>{idx + 1}</span>
      <span>{p.name}</span>
      {/* 与在编行统一：空间够显全称，挤了自动切简称 */}
      <FitTypes list={p.by_type} />
      <span style={{ marginLeft: "auto", color: over ? "#e8723c" : "var(--muted)", whiteSpace: "nowrap" }}>
        {p.total === 0 && p.used > 0
          ? `已休${fmt(p.used)}`
          : `${fmt(p.used)}/${fmt(p.total)}`}
        {over ? `（超${fmt(p.used - p.total)}）` : usedUp ? " 已用完" : ""}
      </span>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// 主组件
// ══════════════════════════════════════════════════════════════════
export default function LeaveOverview({ hdrs }) {
  const [open, setOpen] = useState(false);       // 11-26 16:05 默认折叠
  const [year, setYear] = useState(2026);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [sortBy, setSortBy] = useState("left");  // left=剩余从多到少 / used=已休从少到多

  // 可查年份范围：服务器给的最早年份（没有就 2026）到明年。
  // 不做边界的话能一直按到 2035 年，查出来全是空数据，容易误以为数据丢了。
  const minYear = Math.min(...(data?.available_years?.length ? data.available_years : [2026]));
  const maxYear = new Date().getFullYear() + 1;
  const canPrev = year > minYear;
  const canNext = year < maxYear;

  const load = () => {
    setLoading(true);
    apiJson(`/api/leave/overview?year=${year}`, { headers: hdrs() })
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (open) load(); }, [open, year]);

  const people = data?.people || [];
  const cpPeople = data?.cp_people || [];
  const sum = data?.summary || { total: 0, used: 0, left: 0 };

  // 排序（11-27：剩余从多到少 / 已休从少到多）
  const sorted = sortBy === "left"
    ? [...people].sort((a, b) => b.left - a.left)
    : [...people].sort((a, b) => a.used - b.used);
  const sortedCp = [...cpPeople].sort((a, b) => (a.seq ?? 999) - (b.seq ?? 999));


  return (
    <div style={{
      background: "var(--card)", border: "1px solid var(--border)",
      borderRadius: 11, marginBottom: 12, overflow: "hidden",
    }}>
      {/* 标题栏 */}
      <div onClick={() => setOpen(!open)} style={{
        display: "flex", alignItems: "center", gap: 8, padding: "11px 13px", cursor: "pointer",
      }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text)" }}>全组休假总览</span>
        {/* 折叠指示挪到标题右边，和最右侧的年份切换分开，避免两个箭头挨着看不懂 */}
        <span style={{
          fontSize: 10, color: "var(--muted)", opacity: 0.75,
          transform: open ? "rotate(180deg)" : "none", transition: "transform .2s",
        }}>▼</span>
        {!open && data && (
          <span style={{ fontSize: 10.5, color: "var(--muted)" }}>
            {data.headcount}人 · 剩 {fmt(sum.left)} / {fmt(sum.total)}天
          </span>
        )}
        {/* 年份切换（2026-11-30 老韩要求）：放到标签行最右侧，
            样式与「月度任务」等板块的月份切换一致（‹ 2026 ›）。
            点空白处是折叠/展开，所以这里要 stopPropagation 防止误触。 */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ marginLeft: "auto", display: "flex", gap: 5, alignItems: "center" }}
        >
          <button onClick={() => canPrev && setYear(y => y - 1)} disabled={!canPrev} title="上一年" style={{
            background: "none", border: "1px solid var(--border)",
            color: canPrev ? "var(--muted)" : "var(--p-navy-22-a70)",
            borderRadius: 5, padding: "1px 7px", fontSize: 12,
            cursor: canPrev ? "pointer" : "default", lineHeight: 1.5,
          }}>‹</button>
          <span style={{
            fontSize: 12, color: "var(--text)", minWidth: 38, textAlign: "center",
            fontVariantNumeric: "tabular-nums",
          }}>{year}</span>
          <button onClick={() => canNext && setYear(y => y + 1)} disabled={!canNext} title="下一年" style={{
            background: "none", border: "1px solid var(--border)",
            color: canNext ? "var(--muted)" : "var(--p-navy-22-a70)",
            borderRadius: 5, padding: "1px 7px", fontSize: 12,
            cursor: canNext ? "pointer" : "default", lineHeight: 1.5,
          }}>›</button>
        </div>
      </div>

      {open && (
        <div style={{ padding: "0 13px 13px" }}>
          {loading && <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div className="spinner" style={{ margin: "0 auto" }} />
          </div>}

          {!loading && data && (
            <>
              {/* 顶部汇总 —— 只三列 */}
              <div style={{
                background: "var(--p-navy-16-a60)", border: "1px solid var(--border)",
                borderRadius: 9, padding: "10px 11px", marginBottom: 10,
              }}>
                <div style={{
                  display: "flex", justifyContent: "space-between",
                  fontSize: 10.5, color: "var(--muted)", marginBottom: 8,
                }}>
                  <span>在编 {data.headcount} 人合计</span>
                  <span>全组 {data.headcount + data.cp_excluded} 人（在编 {data.headcount} + 车峰 {data.cp_excluded}）</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {[
                    ["假期总额", sum.total, "var(--text)"],
                    ["已休", sum.used, "var(--text)"],
                    ["剩余", sum.left, sum.left < 0 ? "#e8723c" : "var(--blue)"],
                  ].map(([k, v, c]) => (
                    <div key={k} style={{ flex: 1, textAlign: "center" }}>
                      <div style={{ fontSize: 17, fontWeight: 700, color: c }}>{fmt(v)}</div>
                      <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 2 }}>{k}</div>
                    </div>
                  ))}
                </div>
                {sum.pending > 0 && (
                  <div style={{ fontSize: 10, color: "#e8a726", textAlign: "center", marginTop: 6 }}>
                    另有 {fmt(sum.pending)} 天待批
                  </div>
                )}
              </div>

              {/* 排序切换 */}
              <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                {[["left", "剩余从多到少"], ["used", "已休从少到多"]].map(([k, label]) => (
                  <button key={k} onClick={() => setSortBy(k)} style={{
                    flex: 1, padding: "4px 0", borderRadius: 6, fontSize: 10.5, cursor: "pointer",
                    background: sortBy === k ? "rgba(91,155,250,0.14)" : "transparent",
                    border: `1px solid ${sortBy === k ? "rgba(91,155,250,0.45)" : "var(--border)"}`,
                    color: sortBy === k ? "var(--blue)" : "var(--muted)",
                  }}>{label}</button>
                ))}
              </div>

              {/* 在编人员 */}
              {sorted.map((p, idx) => (
                <PersonRow key={p.staff_id} p={p} idx={idx} onOpen={() => setDetail(p)} />
              ))}

              {/* 车峰区 */}
              {sortedCp.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div style={{
                    fontSize: 10, color: "#e8a726", opacity: 0.9, lineHeight: 1.7,
                    padding: "7px 0 4px", borderTop: "1px dashed var(--border)",
                  }}>
                    以下 {sortedCp.length} 人为车峰（临时调整跑车方式，保留组籍）<br />
                    不计入上方在编 {data.headcount} 人合计，仅作差异标注
                  </div>
                  {sortedCp.map((p, idx) => (
                    <div key={p.staff_id} onClick={() => setDetail({ ...p, is_cp: true })}
                         style={{ cursor: "pointer" }}>
                      <CpRow p={p} idx={idx} />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {detail && (
        // 弹窗自己再包一层边界：即使单人详情渲染出错，也只是弹窗位置提示一下，
        // 整张「休假」页照常可用（2026-11-30 加，起因是 React #31 把整屏打白）
        <ErrorBoundary compact title="休假记录弹窗出错了">
          <StaffDetailModal
            person={detail}
            year={year}
            hdrs={hdrs}
            onClose={() => setDetail(null)}
            onChanged={load}
          />
        </ErrorBoundary>
      )}
    </div>
  );
}
