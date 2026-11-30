import { r as reactExports, a as apiJson, j as jsxRuntimeExports, b as api } from "./index-Bk7b390u.js";
function compressImage(file, maxW = 800, quality = 0.62) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}
function addWatermark(file, locationText, customDate) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const now = /* @__PURE__ */ new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const datePart = customDate ? customDate.replace(/-/g, ".") : `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}`;
      const dateStr = `${datePart}，${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const locStr = `地点：${locationText}`;
      const lines = [dateStr, locStr];
      const fontSize = Math.max(16, Math.round(canvas.width * 0.026));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textBaseline = "bottom";
      const padding = Math.round(fontSize * 0.5);
      const lineH = Math.round(fontSize * 1.4);
      const maxW = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
      const boxW = maxW + padding * 2;
      const boxH = lines.length * lineH + padding;
      const x = padding;
      const y = canvas.height - boxH - padding;
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x - 2, y - 2, boxW + 4, boxH + 4, 6);
      } else {
        ctx.rect(x - 2, y - 2, boxW + 4, boxH + 4);
      }
      ctx.fill();
      lines.forEach((line, i) => {
        ctx.fillStyle = "#ffffff";
        ctx.fillText(line, x + padding, y + padding + (i + 1) * lineH);
      });
      try {
        canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.88);
      } catch (e) {
        resolve(file);
      }
    };
    img.onerror = () => resolve(file);
    img.src = url;
  });
}
function usePhotoAlbum({ plan, adminPwd, user }) {
  const [photoAlbum, setPhotoAlbum] = reactExports.useState(null);
  const [lightbox, setLightbox] = reactExports.useState(null);
  const [photoModal, setPhotoModal] = reactExports.useState(null);
  const [uploadQueue, setUploadQueue] = reactExports.useState([]);
  const [albumWatermark, setAlbumWatermark] = reactExports.useState(true);
  const [albumLocation, setAlbumLocation] = reactExports.useState("");
  const [albumLocLoading, setAlbumLocLoading] = reactExports.useState(false);
  const [albumDate, setAlbumDate] = reactExports.useState(
    () => (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" })
  );
  const albumFileRef = reactExports.useRef(null);
  const albumCameraRef = reactExports.useRef(null);
  const isInstructor = !!(user == null ? void 0 : user.isInstructor);
  const authHeaders = () => {
    const headers = {};
    if (adminPwd) headers["x-admin-password"] = adminPwd;
    if (isInstructor && !adminPwd) headers["x-instructor-id"] = String(user.staffId);
    return headers;
  };
  const refreshAlbum = async () => {
    const photos = await apiJson("/api/workshop/photos").catch(() => []);
    setPhotoAlbum((prev) => prev ? { ...prev, photos: Array.isArray(photos) ? photos : [] } : prev);
  };
  const uploadBlob = (blob, planId, name) => {
    const qid = Date.now();
    setUploadQueue((q) => [...q, { id: qid, planId, filename: name, status: "uploading" }]);
    (async () => {
      try {
        const fd = new FormData();
        fd.append("photo", blob, name);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3e4);
        let r = null;
        try {
          const resp = await fetch(`/api/workshop/training-plan/${planId}/photos`, {
            method: "POST",
            headers: authHeaders(),
            body: fd,
            signal: controller.signal
          });
          r = await resp.json();
        } finally {
          clearTimeout(timer);
        }
        if (r == null ? void 0 : r.ok) {
          setUploadQueue((q) => q.map((x) => x.id === qid ? { ...x, status: "done", serverFilename: r.filename } : x));
          setPhotoAlbum((prev) => {
            if (prev) {
              apiJson("/api/workshop/photos").then((photos) => {
                setPhotoAlbum((p2) => p2 ? { ...p2, photos: Array.isArray(photos) ? photos : [] } : p2);
              });
            }
            return prev;
          });
          setTimeout(() => setUploadQueue((q) => q.filter((x) => x.id !== qid)), 3e3);
        } else {
          setUploadQueue((q) => q.map((x) => x.id === qid ? { ...x, status: "error" } : x));
        }
      } catch (e) {
        setUploadQueue((q) => q.map((x) => x.id === qid ? { ...x, status: "error" } : x));
      }
    })();
  };
  const albumUploadFile = async (file) => {
    const targetDate = albumDate;
    let planId = null;
    if (plan == null ? void 0 : plan.plans) {
      const exact = plan.plans.find((p) => p.shift_date === targetDate && p.plan_type !== "轮空");
      if (exact) planId = exact.id;
      if (!planId) {
        const valid = plan.plans.filter((p) => p.plan_type !== "轮空").sort((a, b) => Math.abs(new Date(a.shift_date) - new Date(targetDate)) - Math.abs(new Date(b.shift_date) - new Date(targetDate)));
        if (valid.length) planId = valid[0].id;
      }
    }
    if (!planId) {
      alert("未找到可关联的培训计划");
      return;
    }
    if (albumWatermark) {
      const locText = albumLocation || "未知地点";
      const compressed = await compressImage(file);
      const watermarked = await addWatermark(compressed, locText, targetDate);
      const out = new File([watermarked], file.name || "photo.jpg", { type: "image/jpeg" });
      uploadBlob(out, planId, out.name);
      return;
    }
    const blob = await compressImage(file);
    uploadBlob(blob, planId, (file.name || "photo.jpg").replace(/\.[^.]+$/, ".jpg"));
  };
  const albumGeolocate = () => {
    if (!navigator.geolocation) return;
    setAlbumLocLoading(true);
    navigator.geolocation.getCurrentPosition((pos) => {
      setAlbumLocLoading(false);
      const { latitude: lat, longitude: lng } = pos.coords;
      const dist = (a, b, c, d) => Math.sqrt((a - c) ** 2 + (b - d) ** 2);
      const dGongren = dist(lat, lng, 30.52, 114.3);
      const dQingling = dist(lat, lng, 30.46, 114.2);
      setAlbumLocation(dGongren < dQingling ? "工人村车辆段" : "青菱车场");
    }, () => setAlbumLocLoading(false), { timeout: 8e3 });
  };
  return {
    // state
    photoAlbum,
    lightbox,
    photoModal,
    uploadQueue,
    albumWatermark,
    albumLocation,
    albumLocLoading,
    albumDate,
    // setters
    setPhotoAlbum,
    setLightbox,
    setPhotoModal,
    setUploadQueue,
    setAlbumWatermark,
    setAlbumLocation,
    setAlbumLocLoading,
    setAlbumDate,
    // refs
    albumFileRef,
    albumCameraRef,
    // actions
    albumUploadFile,
    albumGeolocate,
    refreshAlbum
  };
}
function PhotoLightbox({ lightbox, setLightbox }) {
  if (!lightbox) return null;
  const ph = lightbox.photos[lightbox.index];
  const total = lightbox.photos.length;
  const goPrev = (e) => {
    e.stopPropagation();
    setLightbox((l) => ({ ...l, index: (l.index - 1 + total) % total }));
  };
  const goNext = (e) => {
    e.stopPropagation();
    setLightbox((l) => ({ ...l, index: (l.index + 1) % total }));
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a97)", zIndex: 300, display: "flex", flexDirection: "column" }, onClick: () => setLightbox(null), children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", flexShrink: 0 }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { color: "var(--muted)", fontSize: 12 }, children: [
        lightbox.index + 1,
        " / ",
        total
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "a",
        {
          href: ph.url,
          download: ph.filename,
          style: { fontSize: 11, padding: "5px 12px", borderRadius: 6, border: "1px solid var(--p-blue-60-a50)", background: "var(--p-blue-60-a12)", color: "var(--p-blue-68)", textDecoration: "none", fontWeight: 600 },
          onClick: (e) => e.stopPropagation(),
          children: "⬇ 下载"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setLightbox(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 22, cursor: "pointer", padding: 0 }, children: "×" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }, onClick: (e) => e.stopPropagation(), children: [
      total > 1 && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: goPrev, style: { position: "absolute", left: 8, zIndex: 1, background: "var(--p-black-00-a50)", border: "1px solid var(--border)", borderRadius: "50%", width: 36, height: 36, color: "var(--text)", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }, children: "‹" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("img", { src: ph.url, alt: "", style: { maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 4 } }),
      total > 1 && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: goNext, style: { position: "absolute", right: 8, zIndex: 1, background: "var(--p-black-00-a50)", border: "1px solid var(--border)", borderRadius: "50%", width: 36, height: 36, color: "var(--text)", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }, children: "›" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 14px", color: "var(--muted)", fontSize: 11, textAlign: "center", flexShrink: 0 }, onClick: (e) => e.stopPropagation(), children: [
      ph.plan_date,
      " ",
      ph.plan_type && `· ${ph.plan_type}`,
      " ",
      ph.group_name && `· ${ph.group_name}`
    ] })
  ] });
}
function defaultMonth() {
  return (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" }).slice(0, 7);
}
function useTrainPlan({ user, adminPwd, isInstructor, ensurePwd }) {
  const [month, setMonth] = reactExports.useState(defaultMonth);
  const [plan, setPlan] = reactExports.useState(null);
  const [myStatus, setMyStatus] = reactExports.useState([]);
  const [loading, setLoading] = reactExports.useState(true);
  const hdrs = reactExports.useCallback(() => {
    const h = { "Content-Type": "application/json" };
    if (adminPwd) h["x-admin-password"] = adminPwd;
    if (isInstructor && !adminPwd) h["x-instructor-id"] = String(user == null ? void 0 : user.staffId);
    return h;
  }, [adminPwd, isInstructor, user]);
  const load = reactExports.useCallback(async (m) => {
    setLoading(true);
    const [d, st] = await Promise.all([
      apiJson(`/api/workshop/training-plan?month=${m}`).catch(() => null),
      user ? apiJson(`/api/workshop/my-status?month=${m}&staff_id=${user.staffId}`).catch(() => []) : Promise.resolve([])
    ]);
    if (d) setPlan(d);
    setMyStatus(st || []);
    setLoading(false);
  }, [user]);
  reactExports.useEffect(() => {
    load(month);
  }, [month, load]);
  const logNow = () => {
    const tz = new Date((/* @__PURE__ */ new Date()).toLocaleString("en-US", { timeZone: "Asia/Shanghai" }));
    const pad = (n) => String(n).padStart(2, "0");
    return `${tz.getFullYear()}/${pad(tz.getMonth() + 1)}/${pad(tz.getDate())} ${pad(tz.getHours())}:${pad(tz.getMinutes())} ${(user == null ? void 0 : user.name) || "admin"}`;
  };
  const patchRow = async (planId, changes, logEntry, { onAfter } = {}) => {
    if (!ensurePwd()) return;
    await api(`/api/admin/training-plan/${planId}`, {
      method: "PUT",
      headers: hdrs(),
      body: JSON.stringify({ ...changes, log_entry: logEntry || void 0 })
    });
    if (onAfter) onAfter(planId);
    load(month);
  };
  const saveSettings = async ({ safety_date, start_group_id, start_leader_idx }) => {
    if (!ensurePwd()) return false;
    await api("/api/admin/training-plan/settings", {
      method: "PUT",
      headers: hdrs(),
      body: JSON.stringify({ month, safety_date, start_group_id, start_leader_idx })
    });
    load(month);
    return true;
  };
  const regenerate = async () => {
    if (!ensurePwd()) return;
    await api("/api/admin/training-plan/regenerate", {
      method: "POST",
      headers: hdrs(),
      body: JSON.stringify({ month })
    });
    load(month);
  };
  const shiftMonth = (delta) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  return {
    month,
    setMonth,
    plan,
    setPlan,
    myStatus,
    setMyStatus,
    loading,
    setLoading,
    load,
    patchRow,
    saveSettings,
    regenerate,
    shiftMonth,
    logNow,
    hdrs
  };
}
function WorkshopScreen({ user, onBack }) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n;
  const todayStr = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
  const [adminPwd, setAdminPwd] = reactExports.useState("");
  const [showAdminInput, setShowAdminInput] = reactExports.useState(false);
  const [pwdInput, setPwdInput] = reactExports.useState("");
  const [wsEditMode, setWsEditMode] = reactExports.useState(false);
  const [expandedCards, setExpandedCards] = reactExports.useState(/* @__PURE__ */ new Set());
  const [activeField, setActiveField] = reactExports.useState(null);
  const [lunKongConfirm, setLunKongConfirm] = reactExports.useState(null);
  const [memberModal, setMemberModal] = reactExports.useState(null);
  const [swapPlanModal, setSwapPlanModal] = reactExports.useState(null);
  const [memberEditModal, setMemberEditModal] = reactExports.useState(null);
  const [bulkPostponeModal, setBulkPostponeModal] = reactExports.useState(null);
  const [flashCardId, setFlashCardId] = reactExports.useState(null);
  const flashCard = (planId) => {
    setFlashCardId(planId);
    setTimeout(() => setFlashCardId(null), 700);
  };
  const [instructorSwapModal, setInstructorSwapModal] = reactExports.useState(null);
  const [showWsExport, setShowWsExport] = reactExports.useState(false);
  const [wsExportMonths, setWsExportMonths] = reactExports.useState([]);
  const [evalModal, setEvalModal] = reactExports.useState(null);
  const [calModal, setCalModal] = reactExports.useState(null);
  const [showSettings, setShowSettings] = reactExports.useState(false);
  const [safetyInput, setSafetyInput] = reactExports.useState("");
  const [startGroupInput, setStartGroupInput] = reactExports.useState("");
  const [startLeaderInput, setStartLeaderInput] = reactExports.useState("");
  const [confirmingId, setConfirmingId] = reactExports.useState(null);
  const [zhxhExpanded, setZhxhExpanded] = reactExports.useState(/* @__PURE__ */ new Set());
  const [memberCheckModal, setMemberCheckModal] = reactExports.useState(null);
  const [memberCheckLoading, setMemberCheckLoading] = reactExports.useState(false);
  const [retroMode, setRetroMode] = reactExports.useState(false);
  const isInstructor = !!(user == null ? void 0 : user.isInstructor);
  const ensurePwd = () => {
    if (adminPwd || isInstructor) return true;
    setShowAdminInput(true);
    return false;
  };
  const planApi = useTrainPlan({ user, adminPwd, isInstructor, ensurePwd });
  const {
    month,
    plan,
    myStatus,
    loading,
    load,
    shiftMonth: shiftMonthRaw,
    logNow,
    hdrs,
    saveSettings: saveSettingsRaw,
    regenerate: regenerateRaw,
    patchRow: patchRowRaw
  } = planApi;
  const patchRow = (planId, changes, logEntry) => {
    setActiveField(null);
    return patchRowRaw(planId, changes, logEntry, { onAfter: flashCard });
  };
  const saveSettings = async () => {
    const ok = await saveSettingsRaw({
      safety_date: safetyInput || null,
      start_group_id: startGroupInput ? parseInt(startGroupInput) : null,
      start_leader_idx: startLeaderInput !== "" ? parseInt(startLeaderInput) : void 0
    });
    if (ok) setShowSettings(false);
  };
  const regenerate = async () => {
    if (!window.confirm(`重新生成 ${monthLabel(month)} 培训计划？已有修改会丢失。`)) return;
    await regenerateRaw();
  };
  const photo = usePhotoAlbum({ plan, adminPwd, user });
  const {
    photoAlbum,
    lightbox,
    photoModal,
    uploadQueue,
    albumWatermark,
    albumLocation,
    albumLocLoading,
    albumDate,
    setPhotoAlbum,
    setLightbox,
    setPhotoModal,
    setUploadQueue,
    setAlbumWatermark,
    setAlbumLocation,
    setAlbumDate,
    albumFileRef,
    albumCameraRef,
    albumUploadFile,
    albumGeolocate
  } = photo;
  const hasEditPerm = !!(adminPwd || isInstructor);
  const canEdit = hasEditPerm && wsEditMode;
  const handleMemberClick = async (m, p, evMap, monthPlanItems, currentItems, allM) => {
    var _a2;
    if (navigator.vibrate) navigator.vibrate(30);
    const today = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
    const isFuture = p.shift_date > today;
    const staffId = m.id || m.staff_id;
    const staffName = m.real_name || m.name;
    const curMonth = p.shift_date.slice(0, 7);
    const readOnly = isFuture || !hasEditPerm || !retroMode && !isMyRow(p);
    const hasEvaluated = !!evMap[staffId];
    setMemberCheckLoading(true);
    setMemberCheckModal({ planId: p.id, staffId, staffName, shiftDate: p.shift_date, isFuture, readOnly, hasEvaluated, monthItems: [], monthDone: 0, monthTotal: 0, planItems: currentItems, selectedItems: [...currentItems], comment: ((_a2 = evMap[staffId]) == null ? void 0 : _a2.comment) || "", step: "check", saving: false, tippedItem: null });
    const data = await apiJson(`/api/workshop/member-month-items?staff_id=${staffId}&month=${curMonth}`).catch(() => null);
    setMemberCheckLoading(false);
    setMemberCheckModal((prev) => prev ? { ...prev, monthItems: (data == null ? void 0 : data.items) || [], monthDone: (data == null ? void 0 : data.done) || 0, monthTotal: (data == null ? void 0 : data.total) || 0 } : null);
  };
  const myGroupId = plan ? (() => {
    for (const g of plan.groups || []) {
      if (String(g.instructor_id) === String(user == null ? void 0 : user.staffId)) return g.id;
      if ((g.members || []).some((m) => String(m.id) === String(user == null ? void 0 : user.staffId))) return g.id;
    }
    return null;
  })() : null;
  const isFixedMember = plan ? (plan.fixedStaff || []).some((f) => f.staff_id === (user == null ? void 0 : user.staffId)) : false;
  const isMyRow = (p) => {
    if (!user) return false;
    if (p.plan_type === "中旬会") return true;
    if (isFixedMember && p.plan_type !== "轮空") return true;
    const g = p.group;
    if (g && g.instructor_id && String(g.instructor_id) === String(user.staffId)) return true;
    if (p.group_id && p.group_id === myGroupId) return true;
    if (p.leader_name && p.leader_name === (user.name || "")) return true;
    const overrides = p.memberOverrides || {};
    if ((overrides.added || []).some((a) => String(a.id || a.staff_id) === String(user.staffId))) return true;
    return false;
  };
  const doConfirm = async (planId, staffId) => {
    setConfirmingId(planId + "-" + staffId);
    await api("/api/workshop/instructor-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_id: planId, staff_id: staffId, confirmed_by: user == null ? void 0 : user.staffId })
    }).catch(() => {
    });
    load(month);
    setConfirmingId(null);
  };
  const shiftMonth = (delta) => {
    setActiveField(null);
    shiftMonthRaw(delta);
  };
  const confirmAdminPwd = () => {
    setAdminPwd(pwdInput);
    setPwdInput("");
    setShowAdminInput(false);
  };
  const uploadPhoto = async (file, planId) => {
    const qid = Date.now();
    const name = file.name || "photo.jpg";
    setUploadQueue((q) => [...q, { id: qid, planId, filename: name, status: "uploading" }]);
    (async () => {
      try {
        const blob = await compressImage(file);
        const fd = new FormData();
        fd.append("photo", blob, name.replace(/\.[^.]+$/, ".jpg"));
        const headers = {};
        if (adminPwd) headers["x-admin-password"] = adminPwd;
        if (isInstructor && !adminPwd) headers["x-instructor-id"] = String(user.staffId);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3e4);
        let r = null;
        try {
          const resp = await fetch(`/api/workshop/training-plan/${planId}/photos`, { method: "POST", headers, body: fd, signal: controller.signal });
          r = await resp.json();
        } finally {
          clearTimeout(timer);
        }
        if (r == null ? void 0 : r.ok) {
          setUploadQueue((q) => q.map((x) => x.id === qid ? { ...x, status: "done" } : x));
          setPhotoModal((prev) => {
            if ((prev == null ? void 0 : prev.planId) === planId) {
              apiJson(`/api/workshop/training-plan/${planId}/photos`).then((photos) => {
                setPhotoModal((p2) => (p2 == null ? void 0 : p2.planId) === planId ? { ...p2, photos: Array.isArray(photos) ? photos : [] } : p2);
              });
            }
            return prev;
          });
          setTimeout(() => setUploadQueue((q) => q.filter((x) => x.id !== qid)), 3e3);
        } else {
          setUploadQueue((q) => q.map((x) => x.id === qid ? { ...x, status: "error" } : x));
        }
      } catch (e) {
        setUploadQueue((q) => q.map((x) => x.id === qid ? { ...x, status: "error" } : x));
      }
    })();
  };
  const handleTypeChange = (p, newType) => {
    if (newType === p.plan_type) {
      setActiveField(null);
      return;
    }
    if (newType === "轮空") {
      setLunKongConfirm({ planId: p.id, prevType: p.plan_type, noteInput: "" });
      setActiveField(null);
    } else {
      const now2 = logNow();
      patchRow(p.id, { plan_type: newType }, `${now2} 培训方式改为"${newType}"`);
    }
  };
  const confirmLunKong = async () => {
    if (!lunKongConfirm) return;
    const { planId, noteInput } = lunKongConfirm;
    const now2 = logNow();
    await patchRow(
      planId,
      { plan_type: "轮空", group_id: null, leader_name: null, notes: noteInput || null },
      `${now2} 设为轮空${noteInput ? `（${noteInput}）` : ""}`
    );
    setLunKongConfirm(null);
  };
  const monthLabel = (m) => `${parseInt(m.split("-")[1])}月`;
  const dateLabel = (dateStr) => {
    const d = /* @__PURE__ */ new Date(dateStr + "T00:00:00");
    const mo = d.getMonth() + 1, day = d.getDate();
    const wd = ["日", "一", "二", "三", "四", "五", "六"][d.getDay()];
    return `${mo}月${day}日（周${wd}）`;
  };
  const typeStyle = (t) => {
    if (t === "轮空") return { text: "var(--muted)", bg: "var(--p-blue-35-a10)", border: "var(--p-blue-35-a30)" };
    if (t === "中旬会") return { text: "var(--amber)", bg: "var(--p-amber-50-a10)", border: "var(--p-amber-50-a35)" };
    return { text: "var(--blue)", bg: "var(--p-blue-60-a10)", border: "var(--p-blue-60-a28)" };
  };
  const myRelevant = myStatus.filter((s) => s.relevant && s.plan_type !== "轮空");
  const nextSession = myRelevant.find((s) => {
    if (s.shift_date < todayStr) return false;
    if (s.plan_type === "中旬会") return !s.checked_in;
    return !s.instructor_confirmed;
  }) || null;
  myRelevant.filter((s) => s.location === "青菱车场" && s.plan_type !== "中旬会");
  myRelevant.filter((s) => s.location === "工人村" && s.plan_type !== "中旬会");
  myRelevant.filter((s) => s.plan_type === "中旬会");
  const dateShort = (d) => {
    const x = /* @__PURE__ */ new Date(d + "T00:00:00");
    return `${x.getMonth() + 1}月${x.getDate()}日`;
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ws-screen", style: { background: "var(--bg)", fontFamily: "var(--font, system-ui)", color: "var(--text)", paddingBottom: 50 }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", borderBottom: "1px solid var(--border)", position: "sticky", top: 0, background: "var(--bg)", zIndex: 10 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: { background: "none", border: "none", color: "var(--muted)", fontSize: 22, cursor: "pointer", lineHeight: 1, padding: "0 4px" }, children: "←" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, fontWeight: 700, fontSize: 15 }, children: "月度任务" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 5, alignItems: "center" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => shiftMonth(-1), style: { background: "none", border: "1px solid var(--border)", color: "var(--muted)", borderRadius: 5, padding: "3px 8px", fontSize: 13, cursor: "pointer" }, children: "‹" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13, color: "var(--muted)", minWidth: 32, textAlign: "center" }, children: monthLabel(month) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => shiftMonth(1), style: { background: "none", border: "1px solid var(--border)", color: "var(--muted)", borderRadius: 5, padding: "3px 8px", fontSize: 13, cursor: "pointer" }, children: "›" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 14px", display: "flex", flexDirection: "column", gap: 16 }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-10)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px 12px", borderBottom: "1px solid var(--border)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)", marginBottom: 10 }, children: [
            user == null ? void 0 : user.name,
            "，你好："
          ] }),
          loading ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "加载中…" }) : myRelevant.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "本月暂无分配培训任务" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 7 }, children: myRelevant.map((s) => {
            const isPast = s.shift_date < todayStr;
            const isZhongxun = s.plan_type === "中旬会";
            const signed = isZhongxun ? s.checked_in : s.instructor_confirmed;
            const complete = signed;
            const typeLabel = isZhongxun ? "中旬会" : `${s.location} 实操培训`;
            let statusNode;
            if (complete) {
              statusNode = /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--green)", fontWeight: 600, fontSize: 11 }, children: "效果确认完成 ✅" });
            } else if (isPast) {
              statusNode = /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", fontSize: 11 }, children: "效果确认未完成" });
            } else {
              statusNode = /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-amber-53)", fontSize: 11 }, children: "待效果确认" });
            }
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, color: isPast && complete ? "var(--green)" : isPast ? "var(--muted)" : "var(--text)", fontWeight: isPast && complete ? 600 : 400 }, children: [
                dateShort(s.shift_date),
                "，",
                typeLabel
              ] }),
              statusNode
            ] }, s.plan_id);
          }) }),
          !loading && (() => {
            const nextTraining = myRelevant.find((s) => s.shift_date >= todayStr && s.plan_type !== "中旬会");
            if (!nextTraining) return null;
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 10, fontSize: 11, color: "var(--muted)", borderTop: "1px solid var(--border)", paddingTop: 8 }, children: [
              "下次实操培训时间：",
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-blue-78)", fontWeight: 600 }, children: dateShort(nextTraining.shift_date) }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)" }, children: [
                " · ",
                nextTraining.location
              ] })
            ] });
          })()
        ] }),
        !loading && nextSession && nextSession.plan_type !== "中旬会" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px 16px", borderBottom: "1px solid var(--border)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 8 }, children: [
            "下次实操培训：",
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--text)", fontWeight: 600 }, children: dateShort(nextSession.shift_date) }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)" }, children: [
              " · ",
              nextSession.location
            ] })
          ] }),
          nextSession.instructor_confirmed ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "10px", borderRadius: 8, border: "1px solid var(--p-green-45-a35)", background: "var(--p-green-45-a07)", color: "var(--green)", fontSize: 12, fontWeight: 600, textAlign: "center" }, children: "☑ 现场签到已确认（签到≠培训效果确认，效果确认由教员点评）" }) : isInstructor ? /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => doConfirm(nextSession.plan_id, user.staffId),
              disabled: confirmingId != null,
              style: { width: "100%", padding: "10px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,var(--p-purple-28),var(--p-purple-58))", color: "var(--text)", fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", opacity: confirmingId ? 0.6 : 1 },
              children: "本人已到现场（签到）"
            }
          ) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "10px", borderRadius: 8, border: "1px solid var(--border)", color: "var(--muted)", fontSize: 12, textAlign: "center" }, children: "等待现场签到确认" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, fontWeight: 600, marginBottom: 8 }, children: "实操前巩固" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-10)", border: "1px solid var(--border)", borderRadius: 10, padding: "14px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)", marginBottom: 10, lineHeight: 1.7 }, children: "培训前先用语音答题巩固业务知识，提高实操质量。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => onBack(), style: {
            width: "100%",
            padding: "11px",
            borderRadius: 9,
            border: "1px dashed var(--p-blue-47-a50)",
            background: "transparent",
            color: "var(--muted)",
            fontSize: 12,
            fontFamily: "inherit",
            cursor: "pointer",
            fontWeight: 600
          }, children: "去答题预习 →" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", letterSpacing: 1, fontWeight: 600 }, children: [
            monthLabel(month),
            " 早班培训计划"
          ] }),
          isInstructor && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, padding: "1px 6px", borderRadius: 4, background: "var(--p-blue-60-a15)", border: "1px solid var(--p-blue-60-a30)", color: "var(--p-blue-78)" }, children: "教员" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
            setPhotoAlbum({ photos: [], loading: true });
            const photos = await apiJson("/api/workshop/photos").catch(() => []);
            setPhotoAlbum({ photos: Array.isArray(photos) ? photos : [], loading: false });
          }, style: { fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "1px solid var(--p-blue-65-a30)", background: "var(--p-blue-65-a06)", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" }, children: "🖼 相册" }),
          hasEditPerm && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
            const y = (month || "").slice(0, 4) || String((/* @__PURE__ */ new Date()).getFullYear());
            setCalModal({ year: y, items: [], loading: true, dateInput: "", kindInput: "holiday", nameInput: "" });
            const rows = await apiJson(`/api/workshop/workday-calendar?year=${y}`).catch(() => []);
            setCalModal((prev) => prev ? { ...prev, items: Array.isArray(rows) ? rows : [], loading: false } : prev);
          }, style: { fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "1px solid var(--p-blue-68-a35)", background: "var(--p-blue-60-a07)", color: "var(--p-blue-68)", cursor: "pointer", fontFamily: "inherit" }, children: "📅 节假日" }),
          hasEditPerm && !wsEditMode && /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => setRetroMode((v) => !v),
              style: {
                fontSize: 11,
                padding: "3px 8px",
                borderRadius: 5,
                border: `1px solid ${retroMode ? "var(--p-amber-56-a60)" : "var(--p-amber-56-a35)"}`,
                background: retroMode ? "var(--p-amber-56-a18)" : "var(--p-amber-56-a07)",
                color: "var(--p-amber-56)",
                cursor: "pointer",
                fontFamily: "inherit",
                fontWeight: retroMode ? 700 : 400
              },
              children: retroMode ? "📝 补录中" : "📝 确认/评论"
            }
          ),
          hasEditPerm ? wsEditMode ? /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => {
                setWsEditMode(false);
                setExpandedCards(/* @__PURE__ */ new Set());
                setActiveField(null);
              },
              style: { fontSize: 11, padding: "3px 10px", borderRadius: 5, border: "none", background: "var(--green)", color: "var(--bg)", cursor: "pointer", fontFamily: "inherit", fontWeight: 700 },
              children: "保存"
            }
          ) : /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => {
                setWsEditMode(true);
                setRetroMode(false);
              },
              style: { fontSize: 11, padding: "3px 10px", borderRadius: 5, border: "1px solid var(--p-green-45-a40)", background: "var(--p-green-45-a08)", color: "var(--green)", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 },
              children: "✎ 组员管理"
            }
          ) : /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => setShowAdminInput((v) => !v),
              style: { fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" },
              children: "解锁"
            }
          )
        ] }),
        wsEditMode && canEdit && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--muted)", marginBottom: 8, padding: "5px 10px", background: "var(--p-navy-22-a20)", borderRadius: 6, border: "1px solid var(--p-navy-22-a40)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1 }, children: "点击字段（▾）可直接修改" }),
          !isInstructor && adminPwd && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: () => {
                  setSafetyInput((plan == null ? void 0 : plan.safetyDate) || "");
                  setStartGroupInput((plan == null ? void 0 : plan.startGroupId) ? String(plan.startGroupId) : "");
                  setStartLeaderInput((plan == null ? void 0 : plan.startLeaderIdx) != null ? String(plan.startLeaderIdx) : "");
                  setShowSettings(true);
                },
                style: { fontSize: 11, padding: "2px 7px", borderRadius: 4, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer", fontFamily: "inherit" },
                children: "设置"
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: regenerate,
                style: { fontSize: 11, padding: "2px 7px", borderRadius: 4, border: "1px solid var(--p-red-60-a30)", background: "transparent", color: "var(--red)", cursor: "pointer", fontFamily: "inherit" },
                children: "重排"
              }
            )
          ] })
        ] }),
        showAdminInput && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 7, marginBottom: 10 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "password",
              value: pwdInput,
              onChange: (e) => setPwdInput(e.target.value),
              onKeyDown: (e) => e.key === "Enter" && confirmAdminPwd(),
              placeholder: "管理员密码",
              autoFocus: true,
              style: { flex: 1, background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 10px", color: "var(--text)", fontSize: 12, fontFamily: "inherit", outline: "none" }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: confirmAdminPwd, style: { padding: "7px 14px", borderRadius: 6, border: "none", background: "var(--p-navy-25)", color: "var(--text)", fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }, children: "确认" })
        ] }),
        loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", fontSize: 13, padding: "30px 0" }, children: "加载中…" }),
        !loading && plan && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 7 }, children: plan.plans.map((p) => {
          var _a2;
          const tc = typeStyle(p.plan_type);
          const g = p.group;
          const mine = isMyRow(p);
          const rowOpacity = mine ? 1 : 0.55;
          const today2 = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
          const isPast = p.shift_date < today2;
          const isIndividuallyExpanded = expandedCards.has(p.id) || retroMode && isPast;
          if (!wsEditMode && !mine && !isIndividuallyExpanded) {
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 12px",
              borderRadius: 9,
              background: "var(--p-navy-10-a60)",
              border: "1px solid var(--border)",
              cursor: "pointer",
              opacity: 0.72
            }, onClick: () => setExpandedCards((s) => {
              const n = new Set(s);
              n.add(p.id);
              return n;
            }), children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, fontWeight: 600, color: "var(--muted)", flexShrink: 0 }, children: dateLabel(p.shift_date) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, padding: "1px 6px", borderRadius: 4, border: `1px solid ${tc.border}`, color: tc.text, flexShrink: 0, background: tc.bg }, children: p.plan_type === "培训" ? "实操" : p.plan_type }),
              g && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
                g.name,
                g.instructor_name ? ` · ${g.instructor_name}` : ""
              ] }),
              !g && p.plan_type === "中旬会" && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flex: 1 }, children: "全员回段" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 16, color: "var(--p-blue-27)", flexShrink: 0 }, children: "›" })
            ] }, p.id);
          }
          const collapsible = !wsEditMode && !mine && isIndividuallyExpanded;
          const planRemovedIds = new Set((((_a2 = p.memberOverrides) == null ? void 0 : _a2.removed) || []).map((r) => String(r.id || r.staff_id)));
          const activeFixedStaff = (plan.fixedStaff || []).filter((f) => !planRemovedIds.has(String(f.staff_id)));
          const cancelledFixedStaff = (plan.fixedStaff || []).filter((f) => planRemovedIds.has(String(f.staff_id)));
          activeFixedStaff.map((f) => f.real_name || f.name);
          const allLeaders = (plan.leaderStaff || []).map((l) => l.real_name || l.name);
          const normalMembers = g ? (g.members || []).filter((m) => m.id !== g.instructor_id && !(plan.fixedStaff || []).some((f) => f.staff_id === m.id) && !m.is_cp) : [];
          const cpMembers = g ? (g.members || []).filter((m) => !!m.is_cp) : [];
          const isOpen = (field) => (activeField == null ? void 0 : activeField.planId) === p.id && (activeField == null ? void 0 : activeField.field) === field;
          const toggleField = (field) => {
            if (!canEdit) return;
            setActiveField((prev) => (prev == null ? void 0 : prev.planId) === p.id && (prev == null ? void 0 : prev.field) === field ? null : { planId: p.id, field });
          };
          const now2 = logNow();
          const LOCATIONS = ["工人村", "青菱车场", "复兴路"];
          const TYPE_LABELS = { "培训": "实操", "理论": "理论", "轮空": "轮空", "中旬会": "中旬会" };
          const Chip2 = ({ field, label, color = "var(--muted)", borderColor = "var(--border)", options, onSelect, popover = false }) => /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { display: "inline-flex", alignItems: "center", gap: 0, flexShrink: 0, position: popover ? "relative" : "static" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => toggleField(field), style: {
              padding: "1px 6px",
              borderRadius: 5,
              fontSize: 11,
              fontWeight: 600,
              fontFamily: "inherit",
              cursor: "pointer",
              color,
              border: `1px solid ${isOpen(field) ? color : borderColor}`,
              background: isOpen(field) ? "var(--p-blue-60-a10)" : "none"
            }, children: [
              label,
              " ",
              canEdit ? "▾" : ""
            ] }),
            canEdit && isOpen(field) && !popover && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { display: "inline-flex", flexWrap: "wrap", gap: 4, marginLeft: 4 }, children: options.map((opt) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => onSelect(opt.value), style: {
              padding: "1px 8px",
              borderRadius: 5,
              fontSize: 11,
              fontFamily: "inherit",
              cursor: "pointer",
              border: `1px solid ${opt.value === opt.current ? color : "var(--border)"}`,
              background: opt.value === opt.current ? `var(--p-blue-60-a15)` : "none",
              color: opt.value === opt.current ? color : "var(--muted)",
              fontWeight: opt.value === opt.current ? 600 : 400
            }, children: opt.label }, opt.value)) }),
            canEdit && isOpen(field) && popover && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { onClick: () => toggleField(field), style: { position: "fixed", inset: 0, zIndex: 40 } }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: {
                position: "absolute",
                top: "calc(100% + 4px)",
                left: 0,
                zIndex: 50,
                background: "var(--input-bg)",
                border: `1px solid ${color}`,
                borderRadius: 6,
                padding: 5,
                boxShadow: "0 4px 14px var(--p-black-00-a50)",
                display: "grid",
                gridTemplateColumns: "repeat(2,minmax(60px,auto))",
                gap: 3,
                minWidth: 140
              }, children: [
                options.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", padding: "4px 8px", gridColumn: "span 2" }, children: "无可选项" }),
                options.map((opt) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => onSelect(opt.value), style: {
                  padding: "3px 6px",
                  borderRadius: 4,
                  fontSize: 11,
                  fontFamily: "inherit",
                  cursor: "pointer",
                  border: `1px solid ${opt.value === opt.current ? color : "var(--border)"}`,
                  background: opt.value === opt.current ? `var(--p-blue-60-a15)` : "var(--p-navy-07-a40)",
                  color: opt.value === opt.current ? color : "var(--muted)",
                  fontWeight: opt.value === opt.current ? 600 : 400,
                  whiteSpace: "nowrap",
                  textAlign: "center"
                }, children: opt.label }, opt.value))
              ] })
            ] })
          ] });
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
            background: "var(--p-navy-10)",
            border: `1px solid ${flashCardId === p.id ? "var(--p-green-45-a80)" : tc.border}`,
            borderRadius: 10,
            overflow: "hidden",
            transition: flashCardId === p.id ? "border-color 0s" : "border-color 0.6s, opacity 0.15s",
            opacity: rowOpacity,
            boxShadow: flashCardId === p.id ? "0 0 0 2px var(--p-green-45-a25)" : mine ? "0 0 0 1.5px var(--p-blue-60-a35)" : "none"
          }, children: [
            collapsible && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", justifyContent: "flex-end", padding: "4px 10px", borderBottom: `1px solid ${tc.border}`, background: "var(--p-black-00-a20)" }, children: /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                onClick: () => setExpandedCards((s) => {
                  const n = new Set(s);
                  n.delete(p.id);
                  return n;
                }),
                style: { background: "none", border: "none", color: "var(--muted)", fontSize: 11, cursor: "pointer", padding: "0 2px", fontFamily: "inherit" },
                children: "收起 ∧"
              }
            ) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "8px 12px", background: tc.bg, borderBottom: `1px solid ${tc.border}` }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }, children: [
              mine && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--blue)" }, children: "◆" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 700, fontSize: 12, color: "var(--text)", marginRight: 2 }, children: dateLabel(p.shift_date) }),
              p.plan_type !== "中旬会" && p.plan_type !== "轮空" && /* @__PURE__ */ jsxRuntimeExports.jsx(
                Chip2,
                {
                  field: "group",
                  label: g ? g.name : "未指定小组",
                  color: g ? "var(--text)" : "var(--p-red-82)",
                  borderColor: g ? "var(--p-navy-25)" : "var(--p-red-71-a45)",
                  options: [{ value: null, label: "专项培训（不挂小组·单独勾人）", current: p.group_id }, ...(plan.groups || []).map((gr) => ({ value: gr.id, label: gr.name, current: p.group_id }))],
                  onSelect: (v) => {
                    var _a3;
                    return patchRow(p.id, { group_id: v }, `${now2} 小组改为"${v ? (_a3 = (plan.groups || []).find((gr) => gr.id === v)) == null ? void 0 : _a3.name : "专项培训（不挂小组）"}"`);
                  }
                }
              ),
              p.plan_type === "中旬会" && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, fontWeight: 600, color: "var(--p-amber-56)", padding: "1px 6px", border: "1px solid var(--p-amber-56-a30)", borderRadius: 5 }, children: "全员回段" }),
              canEdit && p.plan_type !== "轮空" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    onClick: () => setSwapPlanModal({ planId: p.id, shiftDate: p.shift_date, step: "pick", target: null }),
                    title: "与另一期整体对调",
                    style: { padding: "1px 5px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: "pointer", border: "1px solid var(--p-blue-68-a40)", background: "var(--p-blue-60-a08)", color: "var(--p-blue-68)", lineHeight: 1.4 },
                    children: "⇄"
                  }
                ),
                p.plan_type !== "中旬会" && p.group_id && /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    onClick: () => setBulkPostponeModal({ planId: p.id, shiftDate: p.shift_date, step: "pick", target: null, setLunKong: false }),
                    title: "全员延后到另一期",
                    style: { padding: "1px 5px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: "pointer", border: "1px solid var(--p-amber-56-a40)", background: "var(--p-amber-56-a07)", color: "var(--p-amber-56)", lineHeight: 1.4 },
                    children: "→↑"
                  }
                )
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1 } }),
              p.plan_type !== "中旬会" && /* @__PURE__ */ jsxRuntimeExports.jsx(
                Chip2,
                {
                  field: "type",
                  label: TYPE_LABELS[p.plan_type] || p.plan_type,
                  color: tc.text,
                  borderColor: tc.border,
                  options: ["培训", "理论", "轮空"].map((t) => ({ value: t, label: t === "培训" ? "实操" : t, current: p.plan_type })),
                  onSelect: (v) => handleTypeChange(p, v)
                }
              ),
              p.plan_type === "中旬会" && /* @__PURE__ */ jsxRuntimeExports.jsx(
                Chip2,
                {
                  field: "type",
                  label: "理论",
                  color: tc.text,
                  borderColor: tc.border,
                  options: ["理论", "培训"].map((t) => ({ value: t, label: t, current: "理论" })),
                  onSelect: () => {
                  }
                }
              ),
              p.plan_type !== "轮空" && /* @__PURE__ */ jsxRuntimeExports.jsx(
                Chip2,
                {
                  field: "location",
                  label: p.location || "—",
                  color: "var(--muted)",
                  borderColor: "var(--border)",
                  options: LOCATIONS.map((l) => ({ value: l, label: l, current: p.location })),
                  onSelect: (v) => patchRow(p.id, { location: v }, `${now2} 地点改为"${v}"`)
                }
              )
            ] }) }),
            p.plan_type === "轮空" ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 12px", fontSize: 11, color: "var(--p-slate-46)", fontStyle: "italic" }, children: [
              "本次早班轮空，暂不安排车场培训",
              p.notes && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { marginLeft: 6, color: "var(--p-slate-65)" }, children: [
                "（",
                p.notes,
                "）"
              ] })
            ] }) : p.plan_type === "中旬会" ? (() => {
              let specialEntries = [];
              try {
                specialEntries = JSON.parse(p.notes || "[]");
                if (!Array.isArray(specialEntries)) specialEntries = [];
              } catch (e) {
                specialEntries = [];
              }
              const ZHXH_SLOTS = 8;
              const now22 = logNow();
              const isZhxhExpanded = zhxhExpanded.has(p.id);
              return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 12px", display: "flex", flexDirection: "column", gap: 6 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }, children: Array.from({ length: ZHXH_SLOTS }).map((_, i) => {
                  const entry = specialEntries[i];
                  return entry ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
                    if (!canEdit) return;
                    if (!confirm(`移除 ${entry.staffName}？`)) return;
                    const newEntries = specialEntries.filter((_2, idx) => idx !== i);
                    const newNotes = JSON.stringify(newEntries);
                    patchRow(p.id, { notes: newNotes }, `${now22} 移除记录：${entry.staffName}`);
                  }, style: {
                    padding: "2px 6px",
                    borderRadius: 4,
                    fontSize: 11,
                    fontFamily: "inherit",
                    cursor: canEdit ? "pointer" : "default",
                    border: `1px solid ${entry.type === "请假" ? "var(--red)" : "var(--blue)"}`,
                    background: entry.type === "请假" ? "var(--p-red-60-a12)" : "var(--p-blue-60-a12)",
                    color: entry.type === "请假" ? "var(--p-red-82)" : "var(--p-blue-78)",
                    fontWeight: 600
                  }, children: entry.staffName }, i) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
                    if (!canEdit) return;
                    setMemberModal({ planId: p.id, step: "zhxh_pick", specialEntries, staffId: null, staffName: null, isAdded: false, candidates: [], target: null });
                  }, style: {
                    display: "inline-block",
                    width: 28,
                    height: 20,
                    border: "1px dashed var(--p-blue-55-a50)",
                    borderRadius: 4,
                    background: "var(--p-navy-22-a25)",
                    cursor: canEdit ? "pointer" : "default",
                    padding: 0
                  } }, i);
                }) }),
                specialEntries.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", lineHeight: 1.7 }, children: [
                  "备注：",
                  specialEntries.map((e) => `${e.staffName} ${e.type}`).join("；")
                ] }),
                specialEntries.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-slate-46)", fontStyle: "italic" }, children: "备注：点击方框登记请假或临时参会人员" }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { borderTop: "1px solid var(--p-navy-22-a80)", paddingTop: 6 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => setZhxhExpanded((s) => {
                    const n = new Set(s);
                    isZhxhExpanded ? n.delete(p.id) : n.add(p.id);
                    return n;
                  }), style: {
                    background: "none",
                    border: "none",
                    color: "var(--p-blue-68)",
                    fontSize: 11,
                    cursor: "pointer",
                    padding: 0,
                    fontFamily: "inherit",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    width: "100%",
                    justifyContent: "space-between"
                  }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 600 }, children: "全员名单" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", fontSize: 11 }, children: isZhxhExpanded ? "收起 ∧" : "展开 ∨" })
                  ] }),
                  isZhxhExpanded && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }, children: [
                    (plan.groups || []).map((grp) => {
                      const fixedIdsSet = new Set((plan.fixedStaff || []).map((f) => f.staff_id));
                      const grpMembers = (grp.members || []).filter((m) => !fixedIdsSet.has(m.id));
                      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-12-a50)", borderRadius: 6, padding: "6px 8px" }, children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", fontWeight: 700, marginBottom: 4 }, children: [
                          grp.name,
                          grp.instructor_name ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--muted)", fontWeight: 400, marginLeft: 4 }, children: [
                            "· ",
                            grp.instructor_name,
                            "（教员）"
                          ] }) : null
                        ] }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 3, flexWrap: "wrap" }, children: grpMembers.map((m, mi) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
                          var _a3;
                          const shiftYear = parseInt(p.shift_date.slice(0, 4));
                          const shiftMonth2 = parseInt(p.shift_date.slice(5, 7));
                          const yearPlanData = await apiJson(`/api/admin/training-year-plan?year=${shiftYear}`).catch(() => []);
                          const monthPlanItems = ((_a3 = (Array.isArray(yearPlanData) ? yearPlanData : []).find((r) => r.month === shiftMonth2)) == null ? void 0 : _a3.sessions) || [];
                          const currentItems = (() => {
                            try {
                              return JSON.parse(p.completed_items || "[]");
                            } catch (e) {
                              return [];
                            }
                          })();
                          const evals = await apiJson(`/api/workshop/training-plan/${p.id}/evaluations`).catch(() => []);
                          const evMap = {};
                          (Array.isArray(evals) ? evals : []).forEach((e) => {
                            evMap[e.staff_id] = e;
                          });
                          const allZhxhMembers = (plan.groups || []).flatMap((gr) => {
                            const fids = new Set((plan.fixedStaff || []).map((f) => f.staff_id));
                            return (gr.members || []).filter((x) => !fids.has(x.id)).map((x) => ({ id: x.id, real_name: x.real_name || x.name }));
                          });
                          const fixedM = (plan.fixedStaff || []).map((f) => ({ id: f.staff_id, real_name: f.real_name || f.name }));
                          [...allZhxhMembers, ...fixedM].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
                          await handleMemberClick(m, p, evMap, monthPlanItems, currentItems);
                        }, style: (() => {
                          const confirmed = (p.confirmedIds || []).includes(String(m.id));
                          return { padding: "2px 6px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: "pointer", border: `1px solid ${confirmed ? "var(--p-green-45-a35)" : "var(--p-red-71-a35)"}`, background: confirmed ? "var(--p-green-45-a07)" : "var(--p-red-71-a07)", color: confirmed ? "var(--green)" : "var(--p-red-71)", fontWeight: 400 };
                        })(), children: m.real_name || m.name }, mi)) })
                      ] }, grp.id);
                    }),
                    (plan.fixedStaff || []).length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-12-a50)", borderRadius: 6, padding: "6px 8px" }, children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-indigo-85)", fontWeight: 700, marginBottom: 4 }, children: "固定成员" }),
                      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 3, flexWrap: "wrap" }, children: (plan.fixedStaff || []).map((f, fi) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
                        var _a3;
                        if (!hasEditPerm) return;
                        const shiftYear = parseInt(p.shift_date.slice(0, 4));
                        const shiftMonth2 = parseInt(p.shift_date.slice(5, 7));
                        const yearPlanData = await apiJson(`/api/admin/training-year-plan?year=${shiftYear}`).catch(() => []);
                        const monthPlanItems = ((_a3 = (Array.isArray(yearPlanData) ? yearPlanData : []).find((r) => r.month === shiftMonth2)) == null ? void 0 : _a3.sessions) || [];
                        const currentItems = (() => {
                          try {
                            return JSON.parse(p.completed_items || "[]");
                          } catch (e) {
                            return [];
                          }
                        })();
                        const evals = await apiJson(`/api/workshop/training-plan/${p.id}/evaluations`).catch(() => []);
                        const evMap = {};
                        (Array.isArray(evals) ? evals : []).forEach((e) => {
                          evMap[e.staff_id] = e;
                        });
                        const allZhxhMembers = (plan.groups || []).flatMap((gr) => {
                          const fids = new Set((plan.fixedStaff || []).map((x) => x.staff_id));
                          return (gr.members || []).filter((x) => !fids.has(x.id)).map((x) => ({ id: x.id, real_name: x.real_name || x.name }));
                        });
                        const fixedM2 = (plan.fixedStaff || []).map((x) => ({ id: x.staff_id, real_name: x.real_name || x.name }));
                        [...allZhxhMembers, ...fixedM2].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
                        await handleMemberClick({ id: f.staff_id, real_name: f.real_name || f.name }, p, evMap, monthPlanItems, currentItems);
                      }, style: (() => {
                        const confirmed = (p.confirmedIds || []).includes(String(f.staff_id));
                        return { padding: "2px 6px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: hasEditPerm ? "pointer" : "default", border: `1px solid ${confirmed ? "var(--p-green-45-a35)" : "var(--p-red-71-a35)"}`, background: confirmed ? "var(--p-green-45-a07)" : "var(--p-red-71-a07)", color: confirmed ? "var(--green)" : "var(--p-red-71)", fontWeight: 400 };
                      })(), children: f.real_name || f.name }, fi)) })
                    ] })
                  ] })
                ] })
              ] });
            })() : g ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 12px", display: "flex", flexDirection: "column", gap: 5 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }, children: [
                (g.instructor_name || canEdit) && (() => {
                  const groupDefault = (plan.groups || []).find((gr) => gr.id === p.group_id);
                  const defaultInstId = (groupDefault == null ? void 0 : groupDefault.instructor_id) || null;
                  const allStaff = (plan.allStaff || []).filter((s) => s.id);
                  const insStaff = allStaff.filter((s) => s.is_instructor && !s.is_leader && String(s.id) !== String(g.instructor_id));
                  const opts = insStaff.map((s) => ({ value: s.id, label: s.real_name || s.name, current: null }));
                  if (p.instructor_overridden && defaultInstId) {
                    const def = allStaff.find((s) => String(s.id) === String(defaultInstId));
                    opts.unshift({ value: "__reset__", label: `↺ 恢复默认（${(def == null ? void 0 : def.real_name) || (def == null ? void 0 : def.name) || "—"}）`, current: null });
                  }
                  return /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--p-blue-57)", display: "inline-flex", alignItems: "center", gap: 4 }, children: [
                    "教员",
                    /* @__PURE__ */ jsxRuntimeExports.jsx(
                      Chip2,
                      {
                        field: "instructor",
                        label: (g.instructor_name || "—") + (p.instructor_overridden ? " *" : ""),
                        color: "var(--p-blue-78)",
                        borderColor: "var(--border)",
                        popover: true,
                        options: opts,
                        onSelect: (v) => {
                          if (v === "__reset__") {
                            const cur = g.instructor_name || "";
                            const def = allStaff.find((s) => String(s.id) === String(defaultInstId));
                            const defName = (def == null ? void 0 : def.real_name) || (def == null ? void 0 : def.name) || "";
                            patchRow(p.id, { instructor_id_override: null }, `${now2} 教员恢复默认（${cur}→${defName}）`);
                          } else {
                            const nm = allStaff.find((s) => String(s.id) === String(v));
                            const newName = (nm == null ? void 0 : nm.real_name) || (nm == null ? void 0 : nm.name) || "";
                            const cur = g.instructor_name || "";
                            const ov = String(v) === String(defaultInstId) ? null : v;
                            patchRow(p.id, { instructor_id_override: ov }, `${now2} 教员改为"${newName}"（原${cur}）`);
                          }
                        }
                      }
                    ),
                    canEdit && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { title: "与另一计划的教员互换", onClick: async () => {
                      const today22 = (/* @__PURE__ */ new Date()).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
                      const candidates = (plan.plans || []).filter((x) => x.id !== p.id && x.plan_type !== "轮空" && x.plan_type !== "中旬会" && x.shift_date >= today22 && x.group).map((x) => {
                        var _a3, _b2, _c2;
                        return {
                          planId: x.id,
                          shiftDate: x.shift_date,
                          instructorId: (_a3 = x.group) == null ? void 0 : _a3.instructor_id,
                          instructorName: ((_b2 = x.group) == null ? void 0 : _b2.instructor_name) || "—",
                          groupName: ((_c2 = x.group) == null ? void 0 : _c2.name) || ""
                        };
                      }).filter((x) => x.instructorId && String(x.instructorId) !== String(g.instructor_id));
                      setInstructorSwapModal({
                        planId: p.id,
                        planDate: p.shift_date,
                        instructorName: g.instructor_name || "—",
                        candidates,
                        target: null
                      });
                    }, style: {
                      padding: "1px 5px",
                      borderRadius: 5,
                      fontSize: 11,
                      fontFamily: "inherit",
                      cursor: "pointer",
                      border: "1px solid var(--border)",
                      background: "var(--p-blue-60-a08)",
                      color: "var(--p-blue-78)"
                    }, children: "⇄" })
                  ] });
                })(),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--p-blue-57)", display: "inline-flex", alignItems: "center", gap: 4 }, children: [
                  "班组长",
                  /* @__PURE__ */ jsxRuntimeExports.jsx(
                    Chip2,
                    {
                      field: "leader",
                      label: p.leader_name || "—",
                      color: "var(--p-amber-56)",
                      borderColor: "var(--border)",
                      options: allLeaders.map((l) => ({ value: l, label: l, current: p.leader_name })),
                      onSelect: (v) => patchRow(p.id, { leader_name: v }, `${now2} 班组长改为"${v}"`)
                    }
                  )
                ] })
              ] }),
              (() => {
                const overrides = p.memberOverrides || { added: [], removed: [] };
                const removedIds = new Set((overrides.removed || []).map((r) => String(r.id || r.staff_id)));
                const baseMembers = normalMembers.filter((m) => !removedIds.has(String(m.id)));
                const addedMembers = (overrides.added || []).map((a) => ({ id: a.id || a.staff_id, real_name: a.real_name || a.staff_name || a.name, isAdded: true }));
                const effectiveMembers = [...baseMembers, ...addedMembers].filter((m, i, arr) => arr.findIndex((x) => String(x.id) === String(m.id)) === i);
                const SLOTS = 8;
                return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-blue-57)", flexShrink: 0 }, children: "组员" }),
                    canEdit && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
                      var _a3;
                      return setMemberEditModal({ planId: p.id, shiftDate: p.shift_date, groupName: ((_a3 = p.group) == null ? void 0 : _a3.name) || p.plan_type || "" });
                    }, style: { fontSize: 11, padding: "1px 6px", borderRadius: 4, border: "1px solid var(--p-blue-68-a45)", background: "var(--p-blue-60-a10)", color: "var(--p-blue-68)", cursor: "pointer", fontFamily: "inherit" }, children: "✎ 调组员" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 3, flexWrap: "wrap" }, children: Array.from({ length: SLOTS }).map((_, i) => {
                      const m = effectiveMembers[i];
                      const isSwapped = m == null ? void 0 : m.isAdded;
                      const confirmed = !!m && (p.confirmedIds || []).includes(String(m.id));
                      const canRetro = retroMode && hasEditPerm && p.shift_date <= today2;
                      return m ? /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: async () => {
                        var _a3;
                        if (canRetro) {
                          const ov2 = p.memberOverrides || { added: [], removed: [] };
                          const rids2 = new Set((ov2.removed || []).map((r) => String(r.id || r.staff_id)));
                          const baseM2 = normalMembers.filter((x) => !rids2.has(String(x.id)));
                          const addedM2 = (ov2.added || []).map((a) => ({ id: a.id || a.staff_id, real_name: a.real_name || a.staff_name || a.name }));
                          const fixedM2 = (plan.fixedStaff || []).filter((f) => !rids2.has(String(f.staff_id))).map((f) => ({ id: f.staff_id, real_name: f.real_name || f.name }));
                          [...baseM2, ...addedM2, ...fixedM2].filter((x, j, a) => a.findIndex((y) => y.id === x.id) === j);
                          const evals2 = await apiJson(`/api/workshop/training-plan/${p.id}/evaluations`).catch(() => []);
                          const evMap2 = {};
                          (Array.isArray(evals2) ? evals2 : []).forEach((e) => {
                            evMap2[e.staff_id] = e;
                          });
                          const sy2 = parseInt(p.shift_date.slice(0, 4)), sm2 = parseInt(p.shift_date.slice(5, 7));
                          const ypd2 = await apiJson(`/api/admin/training-year-plan?year=${sy2}`).catch(() => []);
                          const mpi2 = ((_a3 = (Array.isArray(ypd2) ? ypd2 : []).find((r) => r.month === sm2)) == null ? void 0 : _a3.sessions) || [];
                          const ci2 = (() => {
                            try {
                              return JSON.parse(p.completed_items || "[]");
                            } catch (e) {
                              return [];
                            }
                          })();
                          await handleMemberClick(m, p, evMap2, mpi2, ci2);
                          return;
                        }
                        if (!canEdit) return;
                        const otherDates = (plan.plans || []).filter((x) => x.id !== p.id && x.plan_type !== "轮空" && x.plan_type !== "中旬会" && x.group_id);
                        setMemberModal({ planId: p.id, staffId: m.id, staffName: m.real_name || m.name, isAdded: isSwapped, step: "pick-date", dates: otherDates, target: null, swapCandidates: [] });
                      }, style: (() => {
                        if (canRetro) return { padding: "2px 6px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: "pointer", border: "1px solid var(--p-amber-56-a50)", background: "var(--p-amber-56-a08)", color: "var(--p-amber-56)", fontWeight: 600 };
                        if (isSwapped) return { padding: "2px 6px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: canEdit ? "pointer" : "default", border: "1px solid var(--blue)", background: "var(--p-blue-60-a15)", color: "var(--p-blue-68)", fontWeight: 600 };
                        if (confirmed) return { padding: "2px 6px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: canEdit ? "pointer" : "default", border: "1px solid var(--p-green-45-a50)", background: "var(--p-green-45-a14)", color: "var(--p-green-58)", fontWeight: 600 };
                        return { padding: "2px 6px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: canEdit ? "pointer" : "default", border: "1px solid var(--p-red-71-a45)", background: "var(--p-red-71-a10)", color: "var(--p-red-82)", fontWeight: 400 };
                      })(), children: [
                        confirmed ? "✓ " : "○ ",
                        m.real_name || m.name,
                        canEdit && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { onClick: async (e) => {
                          e.stopPropagation();
                          if (!confirm(`将 ${m.real_name || m.name} 本期移出？`)) return;
                          const now22 = logNow();
                          await api("/api/admin/training-plan/member-remove", { method: "POST", headers: hdrs(), body: JSON.stringify({ plan_id: p.id, staff_id: m.id, action: "remove" }) });
                          patchRow(p.id, {}, `${now22} ${m.real_name || m.name} 本期移出`);
                        }, style: { marginLeft: 3, color: "var(--p-red-71-a60)", fontWeight: 700, fontSize: 11, verticalAlign: "middle", cursor: "pointer" }, children: "×" })
                      ] }, i) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { display: "inline-block", width: 28, height: 20, border: "1px dashed var(--p-blue-55-a45)", borderRadius: 4, background: "var(--p-navy-22-a20)" } }, i);
                    }) })
                  ] }),
                  (activeFixedStaff.length > 0 || cancelledFixedStaff.length > 0) && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-57)", display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "固定" }),
                    activeFixedStaff.map((f, fi) => wsEditMode && canEdit ? /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: async () => {
                      const now22 = logNow();
                      await api("/api/admin/training-plan/member-remove", { method: "POST", headers: hdrs(), body: JSON.stringify({ plan_id: p.id, staff_id: f.staff_id, action: "remove" }) });
                      patchRow(p.id, {}, `${now22} ${f.real_name || f.name} 取消本次回段`);
                    }, style: { padding: "1px 5px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: "pointer", border: "1px solid var(--p-indigo-85-a40)", background: "var(--p-indigo-85-a08)", color: "var(--p-indigo-85)" }, children: [
                      f.real_name || f.name,
                      " ×"
                    ] }, fi) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-indigo-85)" }, children: f.real_name || f.name }, fi)),
                    cancelledFixedStaff.map((f, fi) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
                      if (!wsEditMode || !canEdit) return;
                      const now22 = logNow();
                      await api("/api/admin/training-plan/member-remove", { method: "POST", headers: hdrs(), body: JSON.stringify({ plan_id: p.id, staff_id: f.staff_id, action: "restore" }) });
                      patchRow(p.id, {}, `${now22} ${f.real_name || f.name} 恢复本次回段`);
                    }, style: { padding: "1px 5px", borderRadius: 4, fontSize: 11, fontFamily: "inherit", cursor: wsEditMode && canEdit ? "pointer" : "default", border: "1px solid var(--p-slate-39-a30)", background: "var(--p-slate-12-a20)", color: "var(--p-slate-46)", textDecoration: "line-through" }, children: f.real_name || f.name }, "c" + fi))
                  ] }),
                  (effectiveMembers.some((m) => m) || activeFixedStaff.length > 0) && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", display: "flex", gap: 9, flexWrap: "wrap", marginTop: 3 }, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-green-58)" }, children: "✓ 已确认" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-red-82)" }, children: "○ 未确认" }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-blue-68)" }, children: "◆ 补入" }),
                    activeFixedStaff.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-indigo-85)" }, children: "◆ 固定" })
                  ] }),
                  cpMembers.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)" }, children: [
                    "车峰（在册，不参训）：",
                    cpMembers.map((m) => m.real_name || m.name).join("、")
                  ] }),
                  !p.group_id && p.plan_type !== "轮空" && p.plan_type !== "中旬会" && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-blue-68)" }, children: "专项培训：不挂小组，点「✎ 调组员」可直接从全体班组人员里单独勾选参训人员（用于调休日/临时专项）" })
                ] });
              })(),
              p.notes && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-57)", fontStyle: "italic" }, children: [
                "备注：",
                p.notes
              ] })
            ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "8px 12px", fontSize: 11, color: "var(--p-blue-57)" }, children: [
              "未分配小组",
              p.notes && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { marginLeft: 6 }, children: [
                "（",
                p.notes,
                "）"
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { marginTop: 4, color: "var(--muted)" }, children: "先在上面选一个小组（临时培训也这样），选定后才会出现 教员 / 班组长 / 参训人员，再用「✎ 调组员」加减人和「✅ 确认点评」补录出席。" })
            ] }),
            p.change_log && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "5px 12px 7px", borderTop: "1px solid var(--p-navy-22-a40)", background: "var(--p-black-00-a12)" }, children: p.change_log.split("\n").filter((ln, i, arr) => i === 0 || arr[i - 1] !== ln).map((ln, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-slate-46)", lineHeight: 1.7 }, children: [
              "• ",
              ln
            ] }, i)) }),
            p.plan_type !== "轮空" && canEdit && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, padding: "7px 10px", borderTop: "1px solid var(--p-navy-22-a35)", background: "var(--p-black-00-a10)" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
                const photos = await apiJson(`/api/workshop/training-plan/${p.id}/photos`).catch(() => []);
                setPhotoModal({ planId: p.id, photos: Array.isArray(photos) ? photos : [] });
              }, style: { flex: 1, padding: "6px", borderRadius: 6, border: "1px solid var(--p-blue-60-a30)", background: "var(--p-blue-60-a07)", color: "var(--p-blue-68)", fontSize: 11, fontFamily: "inherit", cursor: "pointer", fontWeight: 600 }, children: "📷 现场记录" }),
              p.plan_type !== "中旬会" && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
                var _a3;
                const overrides = p.memberOverrides || { added: [], removed: [] };
                const removedIds = new Set((overrides.removed || []).map((r) => String(r.id || r.staff_id)));
                const baseM = ((g == null ? void 0 : g.members) || []).filter((m) => !removedIds.has(String(m.id)) && !m.is_cp);
                const addedM = (overrides.added || []).map((a) => ({ id: a.id || a.staff_id, real_name: a.real_name || a.staff_name || a.name }));
                const fixedM = (plan.fixedStaff || []).filter((f) => !removedIds.has(String(f.staff_id))).map((f) => ({ id: f.staff_id, real_name: f.real_name || f.name }));
                const allM = [...baseM, ...addedM, ...fixedM].filter((m, i, a) => a.findIndex((x) => x.id === m.id) === i);
                const evals = await apiJson(`/api/workshop/training-plan/${p.id}/evaluations`).catch(() => []);
                const evMap = {};
                (Array.isArray(evals) ? evals : []).forEach((e) => {
                  evMap[e.staff_id] = e;
                });
                const shiftYear = parseInt(p.shift_date.slice(0, 4));
                const shiftMonth2 = parseInt(p.shift_date.slice(5, 7));
                const yearPlanData = await apiJson(`/api/admin/training-year-plan?year=${shiftYear}`).catch(() => []);
                const monthPlanItems = ((_a3 = (Array.isArray(yearPlanData) ? yearPlanData : []).find((r) => r.month === shiftMonth2)) == null ? void 0 : _a3.sessions) || [];
                const currentItems = (() => {
                  try {
                    return JSON.parse(p.completed_items || "[]");
                  } catch (e) {
                    return [];
                  }
                })();
                setEvalModal({ planId: p.id, shiftDate: p.shift_date, members: allM, step: "items", target: null, comment: "", saving: false, evaluations: evMap, yearPlanItems: monthPlanItems, selectedItems: currentItems.length > 0 ? currentItems : monthPlanItems.map((i) => i.item) });
              }, style: { flex: 1, padding: "6px", borderRadius: 6, border: "1px solid var(--p-amber-56-a30)", background: "var(--p-amber-56-a07)", color: "var(--p-amber-56)", fontSize: 11, fontFamily: "inherit", cursor: "pointer", fontWeight: 600 }, children: "✅ 确认点评" })
            ] })
          ] }, p.id);
        }) })
      ] })
    ] }),
    lunKongConfirm && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 }, onClick: () => setLunKongConfirm(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 340 }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--p-amber-56)", fontSize: 14, marginBottom: 8 }, children: "⚠️ 设为轮空" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: "var(--muted)", marginBottom: 4, lineHeight: 1.6 }, children: [
        "此次早班将设为",
        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--red)" }, children: "轮空" }),
        "，不安排培训。",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        '后续日程不会自动级联变化，如需调整小组顺序请使用"重生"功能。'
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5, marginTop: 10 }, children: "轮空原因（必填）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          value: lunKongConfirm.noteInput,
          onChange: (e) => setLunKongConfirm((prev) => ({ ...prev, noteInput: e.target.value })),
          placeholder: "如：恶劣天气、临时调整…",
          autoFocus: true,
          style: { width: "100%", boxSizing: "border-box", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "8px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", marginBottom: 14 }
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setLunKongConfirm(null), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: !lunKongConfirm.noteInput.trim(), onClick: confirmLunKong, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-red-30),var(--p-red-51))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: !lunKongConfirm.noteInput.trim() ? 0.4 : 1 }, children: "确认设为轮空" })
      ] })
    ] }) }),
    memberModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a80)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 210, padding: 16 }, onClick: () => setMemberModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 340 }, onClick: (e) => e.stopPropagation(), children: [
      memberModal.step === "pick-date" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 2 }, children: [
          memberModal.staffName,
          memberModal.isAdded && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-blue-68)", marginLeft: 6, fontWeight: 400 }, children: "（换入）" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 10 }, children: "调到哪一期？" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }, children: [
          memberModal.dates.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)", textAlign: "center", padding: "16px 0" }, children: "本月无其他培训日期" }),
          memberModal.dates.map((d, i) => {
            var _a2, _b2, _c2;
            const sel = ((_a2 = memberModal.target) == null ? void 0 : _a2.id) === d.id;
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => {
              const ov2 = d.memberOverrides || { added: [], removed: [] };
              const removed2 = new Set((ov2.removed || []).map((r) => String(r.id || r.staff_id)));
              const g2 = d.group;
              const base2 = g2 ? (g2.members || []).filter((m) => m.id !== g2.instructor_id && !removed2.has(String(m.id)) && !(plan.fixedStaff || []).some((f) => f.staff_id === m.id)) : [];
              const added2 = (ov2.added || []).map((a) => ({ id: a.id || a.staff_id, real_name: a.real_name || a.staff_name || a.name }));
              const swapCandidates = [...base2, ...added2].filter((m) => String(m.id) !== String(memberModal.staffId)).map((m) => ({ ...m, planId: d.id, shiftDate: d.shift_date }));
              setMemberModal((prev) => {
                var _a3;
                return { ...prev, target: { id: d.id, shift_date: d.shift_date, group_name: ((_a3 = d.group) == null ? void 0 : _a3.name) || "—" }, swapCandidates, step: "pick-action" };
              });
            }, style: { padding: "8px 12px", borderRadius: 7, border: `1px solid ${sel ? "var(--p-blue-68)" : "var(--border)"}`, background: sel ? "var(--p-blue-60-a15)" : "var(--p-navy-07-a40)", color: "var(--text)", fontFamily: "inherit", fontSize: 12, cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center" }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 600 }, children: (_b2 = d.shift_date) == null ? void 0 : _b2.slice(5) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: ((_c2 = d.group) == null ? void 0 : _c2.name) || "—" })
            ] }, i);
          })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberModal(null), style: { width: "100%", marginTop: 10, padding: "8px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "取消" })
      ] }),
      memberModal.step === "pick-action" && memberModal.target && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 13, marginBottom: 2 }, children: [
          memberModal.staffName,
          " → ",
          (_a = memberModal.target.shift_date) == null ? void 0 : _a.slice(5)
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 12 }, children: "选择调整方式" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: async () => {
            var _a2;
            const { planId, staffId, target } = memberModal;
            const now2 = logNow();
            const r = await apiJson("/api/admin/training-plan/member-postpone", { method: "POST", headers: hdrs(), body: JSON.stringify({ from_plan_id: planId, to_plan_id: target.id, staff_id: staffId, note: `${now2} ${memberModal.staffName}延后至${(_a2 = target.shift_date) == null ? void 0 : _a2.slice(5)}` }) }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              setMemberModal(null);
              flashCard(planId);
              load(month);
            } else alert((r == null ? void 0 : r.error) || "操作失败");
          }, style: { padding: "11px 14px", borderRadius: 8, border: "1px solid var(--p-amber-56-a40)", background: "var(--p-amber-56-a08)", color: "var(--p-amber-56)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" }, children: [
            "单独移过去（延后）",
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-amber-56-a50)", fontWeight: 400, marginTop: 2 }, children: [
              (_b = memberModal.target.shift_date) == null ? void 0 : _b.slice(5),
              " · ",
              memberModal.target.group_name,
              " 无需给出替代"
            ] })
          ] }),
          memberModal.swapCandidates.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              onClick: () => setMemberModal((prev) => ({ ...prev, step: "pick-member", swapTarget: null })),
              style: { padding: "11px 14px", borderRadius: 8, border: "1px solid var(--p-blue-68-a40)", background: "var(--p-blue-60-a08)", color: "var(--p-blue-68)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left" },
              children: [
                "与对方互换",
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68-a50)", fontWeight: 400, marginTop: 2 }, children: [
                  "从 ",
                  (_c = memberModal.target.shift_date) == null ? void 0 : _c.slice(5),
                  " 选一人调回来"
                ] })
              ]
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberModal((prev) => ({ ...prev, step: "pick-date", target: null })), style: { width: "100%", marginTop: 10, padding: "8px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "返回" })
      ] }),
      memberModal.step === "pick-member" && memberModal.target && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 13, marginBottom: 2 }, children: [
          memberModal.staffName,
          " ↔ ?（",
          (_d = memberModal.target.shift_date) == null ? void 0 : _d.slice(5),
          "）"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 10 }, children: "选择要换回来的人" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { maxHeight: 240, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }, children: memberModal.swapCandidates.map((c, i) => {
          var _a2;
          const sel = ((_a2 = memberModal.swapTarget) == null ? void 0 : _a2.id) === c.id;
          return /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberModal((prev) => ({ ...prev, swapTarget: c })), style: { padding: "8px 12px", borderRadius: 7, border: `1px solid ${sel ? "var(--p-blue-68)" : "var(--border)"}`, background: sel ? "var(--p-blue-60-a15)" : "var(--p-navy-07-a40)", color: "var(--text)", fontFamily: "inherit", fontSize: 12, cursor: "pointer", textAlign: "left" }, children: c.real_name || c.name }, i);
        }) }),
        memberModal.swapTarget && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 8, padding: "7px 10px", background: "var(--p-blue-60-a07)", borderRadius: 6, border: "1px solid var(--p-blue-60-a20)", fontSize: 11, color: "var(--muted)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--p-blue-68)" }, children: memberModal.staffName }),
          " ↔ ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--p-blue-68)" }, children: memberModal.swapTarget.real_name || memberModal.swapTarget.name })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 10 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberModal((prev) => ({ ...prev, step: "pick-action", swapTarget: null })), style: { flex: 1, padding: "9px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "返回" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: !memberModal.swapTarget, onClick: async () => {
            const { planId, staffId, target, swapTarget } = memberModal;
            const now2 = logNow();
            const r = await apiJson("/api/admin/training-plan/member-swap", { method: "POST", headers: hdrs(), body: JSON.stringify({ plan_id_a: planId, staff_id_a: staffId, plan_id_b: target.id, staff_id_b: swapTarget.id, note: `${now2} ${memberModal.staffName}↔${swapTarget.real_name || swapTarget.name}` }) }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              setMemberModal(null);
              flashCard(planId);
              load(month);
            } else alert((r == null ? void 0 : r.error) || "操作失败");
          }, style: { flex: 2, padding: "9px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--p-blue-53))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: memberModal.swapTarget ? 1 : 0.4 }, children: "确认互换" })
        ] })
      ] }),
      memberModal.step === "zhxh_pick" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 13, marginBottom: 4 }, children: "登记人员" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { maxHeight: 240, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3, marginBottom: 10 }, children: (plan.allStaff || []).filter((s) => {
          var _a2;
          return !((_a2 = memberModal.specialEntries) == null ? void 0 : _a2.some((e) => e.staffId === s.id));
        }).map((s, i) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberModal((prev) => ({ ...prev, target: { staffId: null, staffName: s.real_name || s.name }, step: "zhxh_confirm" })), style: {
          padding: "7px 12px",
          borderRadius: 7,
          border: "1px solid var(--border)",
          background: "var(--p-navy-07-a40)",
          color: "var(--text)",
          fontFamily: "inherit",
          fontSize: 12,
          cursor: "pointer",
          textAlign: "left"
        }, children: s.real_name || s.name }, i)) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5 }, children: "或手动输入姓名" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              value: memberModal.manualName || "",
              onChange: (e) => setMemberModal((prev) => ({ ...prev, manualName: e.target.value })),
              placeholder: "输入姓名…",
              style: { width: "100%", boxSizing: "border-box", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none" }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: !(memberModal.manualName || "").trim(), onClick: () => {
            const name = (memberModal.manualName || "").trim();
            if (!name) return;
            setMemberModal((prev) => ({ ...prev, target: { staffId: null, staffName: name }, step: "zhxh_confirm" }));
          }, style: { width: "100%", padding: "8px", borderRadius: 6, border: "none", background: "var(--p-blue-60-a20)", color: "var(--p-blue-68)", fontFamily: "inherit", fontSize: 12, fontWeight: 600, cursor: "pointer", opacity: (memberModal.manualName || "").trim() ? 1 : 0.4 }, children: "下一步" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberModal(null), style: { width: "100%", marginTop: 8, padding: "7px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "取消" })
      ] }),
      memberModal.step === "zhxh_confirm" && memberModal.target && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 4 }, children: memberModal.target.staffName }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 14 }, children: "选择状态" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8 }, children: ["请假", "临时参会"].map((type) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
          const newEntry = { staffId: memberModal.target.staffId, staffName: memberModal.target.staffName, type };
          const newEntries = [...memberModal.specialEntries || [], newEntry];
          const now2 = logNow();
          const r = await apiJson(`/api/admin/training-plan/${memberModal.planId}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({
            notes: JSON.stringify(newEntries),
            log_entry: `${now2} 登记：${memberModal.target.staffName} ${type}`
          }) }).catch(() => null);
          if (r == null ? void 0 : r.ok) {
            setMemberModal(null);
            load(month);
          } else alert("操作失败");
        }, style: {
          flex: 1,
          padding: "12px 8px",
          borderRadius: 8,
          border: `1px solid ${type === "请假" ? "var(--p-red-60-a40)" : "var(--p-blue-60-a40)"}`,
          background: type === "请假" ? "var(--p-red-60-a10)" : "var(--p-blue-60-a10)",
          color: type === "请假" ? "var(--p-red-82)" : "var(--p-blue-78)",
          fontFamily: "inherit",
          fontSize: 13,
          fontWeight: 600,
          cursor: "pointer"
        }, children: type }, type)) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberModal((prev) => ({ ...prev, step: "zhxh_pick", target: null })), style: { width: "100%", marginTop: 10, padding: "8px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "返回" })
      ] })
    ] }) }),
    memberEditModal && (() => {
      const p = (plan.plans || []).find((x) => String(x.id) === String(memberEditModal.planId));
      if (!p) return null;
      const ov = p.memberOverrides || { added: [], removed: [] };
      const removedIds = new Set((ov.removed || []).map((r) => String(r.id || r.staff_id)));
      const g = p.group;
      const baseM = g ? (g.members || []).filter((m) => String(m.id) !== String(g.instructor_id) && !m.is_cp) : [];
      const baseList = baseM.filter((m) => !removedIds.has(String(m.id)));
      const addedList = (ov.added || []).map((a) => ({ id: String(a.id || a.staff_id), real_name: a.real_name || a.staff_name || a.name, isAdded: true }));
      const fixedAll = plan.fixedStaff || [];
      const fixedActive = fixedAll.filter((f) => !removedIds.has(String(f.staff_id)));
      const current = [
        ...baseList.map((m) => ({ id: String(m.id), real_name: m.real_name || m.name })),
        ...addedList,
        ...fixedActive.map((f) => ({ id: String(f.staff_id), real_name: f.real_name || f.name, isFixed: true }))
      ].filter((m, i, arr) => arr.findIndex((x) => String(x.id) === String(m.id)) === i);
      const currentIds = new Set(current.map((c) => c.id));
      const removedList = (ov.removed || []).map((r) => ({ id: String(r.id || r.staff_id), real_name: r.real_name || r.staff_name || r.name }));
      const pool = (plan.allStaff || []).filter((s) => !currentIds.has(String(s.id)) && !removedIds.has(String(s.id)) && !s.is_cp);
      const doOp = async (staff_id, action) => {
        const now2 = logNow();
        const r = await apiJson("/api/admin/training-plan/member-remove", { method: "POST", headers: hdrs(), body: JSON.stringify({ plan_id: p.id, staff_id, action, note: `${now2} 调组员` }) }).catch(() => null);
        if (r == null ? void 0 : r.ok) {
          flashCard(p.id);
          load(month);
        } else alert((r == null ? void 0 : r.error) || "操作失败");
      };
      const finishAndClose = async () => {
        await apiJson("/api/admin/training-plan/member-notify", { method: "POST", headers: hdrs(), body: JSON.stringify({ plan_id: p.id }) }).catch(() => null);
        setMemberEditModal(null);
      };
      return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 220, padding: 16 }, onClick: finishAndClose, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: { background: "var(--p-navy-16)", borderRadius: 12, width: "100%", maxWidth: 360, maxHeight: "88vh", display: "flex", flexDirection: "column" }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, fontSize: 14, color: "var(--text)" }, children: "调整组员" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: [
              memberEditModal.shiftDate,
              " · ",
              memberEditModal.groupName
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: finishAndClose, style: { background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer", lineHeight: 1 }, children: "×" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", padding: "8px 16px 0" }, children: "改完关掉这个面板，会把这几次调整合并成一条通知发到群里（不是每点一次发一条）" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, overflowY: "auto", padding: "12px 16px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", fontWeight: 700, marginBottom: 6 }, children: [
            "本期人员（",
            current.length,
            "）"
          ] }),
          current.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 8 }, children: "暂无人员" }),
          current.map((c) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", borderRadius: 7, background: "var(--p-navy-07-a40)", border: "1px solid var(--border)", marginBottom: 4 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 12, color: "var(--text)" }, children: [
              c.real_name,
              c.isAdded ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-blue-68)", marginLeft: 4, fontSize: 11 }, children: "换入" }) : c.isFixed ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--p-indigo-85)", marginLeft: 4, fontSize: 11 }, children: "固定" }) : null
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => doOp(c.id, "remove"), style: { fontSize: 11, color: "var(--p-red-71)", background: "none", border: "1px solid var(--p-red-71-a40)", borderRadius: 5, padding: "2px 8px", cursor: "pointer", fontFamily: "inherit" }, children: "移除" })
          ] }, "c" + c.id)),
          removedList.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-amber-56)", fontWeight: 700, margin: "12px 0 6px" }, children: [
              "已移除（",
              removedList.length,
              "）"
            ] }),
            removedList.map((c) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", borderRadius: 7, background: "var(--p-slate-08-a30)", border: "1px solid var(--p-slate-39-a30)", marginBottom: 4 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--p-slate-46)", textDecoration: "line-through" }, children: c.real_name }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => doOp(c.id, "restore"), style: { fontSize: 11, color: "var(--green)", background: "none", border: "1px solid var(--p-green-45-a40)", borderRadius: 5, padding: "2px 8px", cursor: "pointer", fontFamily: "inherit" }, children: "恢复" })
            ] }, "r" + c.id))
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--green)", fontWeight: 700, margin: "12px 0 6px" }, children: "可加入（全员）" }),
          pool.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "全体人员均已在本期" }),
          pool.map((s) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", borderRadius: 7, background: "var(--p-navy-07-a40)", border: "1px solid var(--border)", marginBottom: 4 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--text)" }, children: s.real_name || s.name }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => doOp(s.id, "add"), style: { fontSize: 11, color: "var(--green)", background: "none", border: "1px solid var(--p-green-45-a40)", borderRadius: 5, padding: "2px 8px", cursor: "pointer", fontFamily: "inherit" }, children: "＋ 加入" })
          ] }, "p" + s.id))
        ] })
      ] }) });
    })(),
    swapPlanModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 215, padding: 16 }, onClick: () => setSwapPlanModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 340 }, onClick: (e) => e.stopPropagation(), children: [
      swapPlanModal.step === "pick" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--p-blue-68)", fontSize: 13, marginBottom: 2 }, children: "⇄ 整体对调" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 10 }, children: [
          "将 ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--text)" }, children: (_e = swapPlanModal.shiftDate) == null ? void 0 : _e.slice(5) }),
          " 与哪一期对调？"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }, children: (plan.plans || []).filter((x) => x.id !== swapPlanModal.planId && x.plan_type !== "轮空").map((d, i) => {
          var _a2, _b2, _c2;
          const sel = ((_a2 = swapPlanModal.target) == null ? void 0 : _a2.id) === d.id;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              onClick: () => setSwapPlanModal((prev) => {
                var _a3;
                return { ...prev, target: { id: d.id, shift_date: d.shift_date, group_name: ((_a3 = d.group) == null ? void 0 : _a3.name) || d.plan_type }, step: "confirm" };
              }),
              style: { padding: "9px 12px", borderRadius: 7, border: `1px solid ${sel ? "var(--p-blue-68)" : "var(--border)"}`, background: sel ? "var(--p-blue-60-a15)" : "var(--p-navy-07-a40)", color: "var(--text)", fontFamily: "inherit", fontSize: 12, cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center" },
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 600 }, children: (_b2 = d.shift_date) == null ? void 0 : _b2.slice(5) }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: ((_c2 = d.group) == null ? void 0 : _c2.name) || d.plan_type })
              ]
            },
            i
          );
        }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setSwapPlanModal(null), style: { width: "100%", marginTop: 10, padding: "8px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "取消" })
      ] }),
      swapPlanModal.step === "confirm" && swapPlanModal.target && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--p-blue-68)", fontSize: 13, marginBottom: 8 }, children: "⇄ 确认对调" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px", background: "var(--p-blue-60-a07)", borderRadius: 8, border: "1px solid var(--p-blue-60-a20)", fontSize: 13, color: "var(--text)", marginBottom: 14, lineHeight: 1.8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: (_f = swapPlanModal.shiftDate) == null ? void 0 : _f.slice(5) }),
          " 的内容（小组·人员·教员·地点）",
          /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
          "↕",
          /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: (_g = swapPlanModal.target.shift_date) == null ? void 0 : _g.slice(5) }),
          " 的内容（",
          swapPlanModal.target.group_name,
          "）"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 14 }, children: "包括所有人员调整记录，两期完全互换，操作不可撤销。" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setSwapPlanModal((prev) => ({ ...prev, step: "pick", target: null })), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "返回" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
            const r = await apiJson("/api/admin/training-plan/swap", { method: "PUT", headers: hdrs(), body: JSON.stringify({ id1: swapPlanModal.planId, id2: swapPlanModal.target.id }) }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              setSwapPlanModal(null);
              flashCard(swapPlanModal.planId);
              load(month);
            } else alert((r == null ? void 0 : r.error) || "操作失败");
          }, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--p-blue-53))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer" }, children: "确认对调" })
        ] })
      ] })
    ] }) }),
    bulkPostponeModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 215, padding: 16 }, onClick: () => setBulkPostponeModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 340 }, onClick: (e) => e.stopPropagation(), children: [
      bulkPostponeModal.step === "pick" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--p-amber-56)", fontSize: 13, marginBottom: 2 }, children: "→↑ 全员延后" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 10 }, children: [
          "将 ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--text)" }, children: (_h = bulkPostponeModal.shiftDate) == null ? void 0 : _h.slice(5) }),
          " 全体组员延后到哪一期？"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 3 }, children: (plan.plans || []).filter((x) => x.id !== bulkPostponeModal.planId && x.plan_type !== "轮空" && x.plan_type !== "中旬会" && x.group_id).map((d, i) => {
          var _a2, _b2, _c2;
          const sel = ((_a2 = bulkPostponeModal.target) == null ? void 0 : _a2.id) === d.id;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              onClick: () => setBulkPostponeModal((prev) => {
                var _a3;
                return { ...prev, target: { id: d.id, shift_date: d.shift_date, group_name: ((_a3 = d.group) == null ? void 0 : _a3.name) || "—" }, step: "confirm", setLunKong: false };
              }),
              style: { padding: "9px 12px", borderRadius: 7, border: `1px solid ${sel ? "var(--p-amber-56)" : "var(--border)"}`, background: sel ? "var(--p-amber-56-a12)" : "var(--p-navy-07-a40)", color: "var(--text)", fontFamily: "inherit", fontSize: 12, cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center" },
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 600 }, children: (_b2 = d.shift_date) == null ? void 0 : _b2.slice(5) }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: ((_c2 = d.group) == null ? void 0 : _c2.name) || "—" })
              ]
            },
            i
          );
        }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setBulkPostponeModal(null), style: { width: "100%", marginTop: 10, padding: "8px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "取消" })
      ] }),
      bulkPostponeModal.step === "confirm" && bulkPostponeModal.target && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 600, color: "var(--p-amber-56)", fontSize: 13, marginBottom: 8 }, children: "→↑ 确认全员延后" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px", background: "var(--p-amber-56-a06)", borderRadius: 8, border: "1px solid var(--p-amber-56-a20)", fontSize: 13, color: "var(--text)", marginBottom: 10, lineHeight: 1.8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: (_i = bulkPostponeModal.shiftDate) == null ? void 0 : _i.slice(5) }),
          " 全体组员",
          /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
          "→ 加入 ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: (_j = bulkPostponeModal.target.shift_date) == null ? void 0 : _j.slice(5) }),
          "（",
          bulkPostponeModal.target.group_name,
          "）"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 14, cursor: "pointer", fontSize: 12, color: "var(--muted)" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "checkbox", checked: bulkPostponeModal.setLunKong, onChange: (e) => setBulkPostponeModal((prev) => ({ ...prev, setLunKong: e.target.checked })), style: { accentColor: "var(--p-amber-56)", width: 14, height: 14 } }),
          "同时将本期改为轮空"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setBulkPostponeModal((prev) => ({ ...prev, step: "pick", target: null })), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "返回" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
            const { planId, target, setLunKong } = bulkPostponeModal;
            const r = await apiJson("/api/admin/training-plan/bulk-postpone", { method: "POST", headers: hdrs(), body: JSON.stringify({ from_plan_id: planId, to_plan_id: target.id }) }).catch(() => null);
            if (!(r == null ? void 0 : r.ok)) {
              alert((r == null ? void 0 : r.error) || "操作失败");
              return;
            }
            if (setLunKong) {
              await apiJson(`/api/admin/training-plan/${planId}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ plan_type: "轮空", group_id: null, leader_name: null, log_entry: `${logNow()} 全员延后后改为轮空` }) }).catch(() => null);
            }
            setBulkPostponeModal(null);
            flashCard(planId);
            load(month);
          }, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-amber-24-h045),var(--p-amber-44))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer" }, children: "确认延后" })
        ] })
      ] })
    ] }) }),
    instructorSwapModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a80)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 215, padding: 16 }, onClick: () => setInstructorSwapModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 360 }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 13, marginBottom: 4 }, children: [
        "互换教员 · ",
        (_k = instructorSwapModal.planDate) == null ? void 0 : _k.slice(5)
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 10 }, children: [
        "当前教员 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--p-blue-78)" }, children: instructorSwapModal.instructorName }),
        "，选择要与之互换培训的另一位教员"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }, children: [
        instructorSwapModal.candidates.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 12, color: "var(--muted)", textAlign: "center", padding: "16px 0" }, children: "无可互换计划" }),
        instructorSwapModal.candidates.map((c, i) => {
          var _a2, _b2, _c2;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => setInstructorSwapModal((prev) => ({ ...prev, target: c })), style: {
            padding: "8px 12px",
            borderRadius: 7,
            border: `1px solid ${((_a2 = instructorSwapModal.target) == null ? void 0 : _a2.planId) === c.planId ? "var(--blue)" : "var(--border)"}`,
            background: ((_b2 = instructorSwapModal.target) == null ? void 0 : _b2.planId) === c.planId ? "var(--p-blue-60-a15)" : "var(--p-navy-07-a40)",
            color: "var(--text)",
            fontFamily: "inherit",
            fontSize: 12,
            cursor: "pointer",
            textAlign: "left",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", marginRight: 8 }, children: (_c2 = c.shiftDate) == null ? void 0 : _c2.slice(5) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--p-blue-78)" }, children: c.instructorName })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: c.groupName })
          ] }, i);
        })
      ] }),
      instructorSwapModal.target && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 10, padding: "8px 10px", background: "var(--p-blue-60-a08)", borderRadius: 6, border: "1px solid var(--p-blue-60-a20)", fontSize: 11, color: "var(--muted)" }, children: [
        "互换后：",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        (_l = instructorSwapModal.planDate) == null ? void 0 : _l.slice(5),
        " 由 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--p-blue-68)" }, children: instructorSwapModal.target.instructorName }),
        " 上课",
        /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
        (_m = instructorSwapModal.target.shiftDate) == null ? void 0 : _m.slice(5),
        " 由 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { style: { color: "var(--p-blue-68)" }, children: instructorSwapModal.instructorName }),
        " 上课"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8, marginTop: 12 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setInstructorSwapModal(null), style: { flex: 1, padding: "9px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 12, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: !instructorSwapModal.target, onClick: async () => {
          const r = await apiJson("/api/admin/training-plan/instructor-swap", { method: "POST", headers: hdrs(), body: JSON.stringify({
            plan_id_a: instructorSwapModal.planId,
            plan_id_b: instructorSwapModal.target.planId
          }) }).catch(() => null);
          if (r == null ? void 0 : r.ok) {
            setInstructorSwapModal(null);
            load(month);
          } else alert((r == null ? void 0 : r.error) || "操作失败");
        }, style: { flex: 2, padding: "9px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--p-blue-53))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: instructorSwapModal.target ? 1 : 0.4 }, children: "确认互换" })
      ] })
    ] }) }),
    calModal && (() => {
      const WD = ["日", "一", "二", "三", "四", "五", "六"];
      const reload = async (y) => {
        const rows = await apiJson(`/api/workshop/workday-calendar?year=${y}`).catch(() => []);
        setCalModal((prev) => prev ? { ...prev, items: Array.isArray(rows) ? rows : [], loading: false } : prev);
      };
      return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 210, padding: 16 }, onClick: () => setCalModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, width: "100%", maxWidth: 420, maxHeight: "86vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation(), children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "14px 16px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 700, fontSize: 14, color: "var(--text)" }, children: [
              "📅 ",
              calModal.year,
              " 年 节假日 / 调休"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 3, lineHeight: 1.6 }, children: "放假 → 早班日排「轮空」；调休上班 → 早班日照常排培训（占小组轮换）。改动对之后生成/重排的计划生效。" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setCalModal(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer", lineHeight: 1 }, children: "×" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, padding: "10px 16px", borderBottom: "1px solid var(--p-navy-22-a50)", alignItems: "center", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "date",
              value: calModal.dateInput,
              onChange: (e) => setCalModal((prev) => ({ ...prev, dateInput: e.target.value })),
              style: { flex: "1 1 120px", padding: "7px 9px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--p-navy-07-a50)", color: "var(--text)", fontFamily: "inherit", fontSize: 12 }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "select",
            {
              value: calModal.kindInput,
              onChange: (e) => setCalModal((prev) => ({ ...prev, kindInput: e.target.value })),
              style: { flex: "0 0 92px", padding: "7px 9px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--p-navy-07-a50)", color: "var(--text)", fontFamily: "inherit", fontSize: 12 },
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "holiday", children: "放假" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "workday", children: "调休上班" })
              ]
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              value: calModal.nameInput,
              onChange: (e) => setCalModal((prev) => ({ ...prev, nameInput: e.target.value })),
              placeholder: "名称（如 国庆调休）",
              style: { flex: "1 1 110px", padding: "7px 9px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--p-navy-07-a50)", color: "var(--text)", fontFamily: "inherit", fontSize: 12 }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
            if (!calModal.dateInput) return alert("先选日期");
            const r = await apiJson("/api/admin/workday-calendar", { method: "POST", headers: hdrs(), body: JSON.stringify({ date: calModal.dateInput, kind: calModal.kindInput, name: calModal.nameInput || null }) }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              setCalModal((prev) => ({ ...prev, dateInput: "", nameInput: "" }));
              await reload(calModal.year);
            } else alert((r == null ? void 0 : r.error) || "保存失败");
          }, style: { flex: "0 0 auto", padding: "7px 12px", borderRadius: 7, border: "1px solid var(--p-green-45-a40)", background: "var(--p-green-45-a10)", color: "var(--green)", fontFamily: "inherit", fontSize: 12, fontWeight: 600, cursor: "pointer" }, children: "＋ 添加" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, overflowY: "auto", padding: "10px 16px" }, children: calModal.loading ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", fontSize: 12, padding: "20px 0" }, children: "加载中…" }) : (calModal.items || []).length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", fontSize: 12, padding: "20px 0" }, children: "这一年还没录入节假日/调休" }) : (calModal.items || []).map((it) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 7, background: it.kind === "holiday" ? "var(--p-red-60-a06)" : "var(--p-green-45-a06)", border: `1px solid ${it.kind === "holiday" ? "var(--p-red-60-a25)" : "var(--p-green-45-a25)"}`, marginBottom: 4 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12, color: "var(--text)", fontWeight: 600, flexShrink: 0 }, children: it.date.slice(5) }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0 }, children: [
            "周",
            WD[it.weekday]
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: it.kind === "holiday" ? "var(--p-red-82)" : "var(--p-green-73)", flexShrink: 0 }, children: it.kind === "holiday" ? "放假" : "调休上班" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: it.name || "" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
            if (!window.confirm(`删除 ${it.date} 的标记？`)) return;
            await apiJson(`/api/admin/workday-calendar/${it.date}`, { method: "DELETE", headers: hdrs() }).catch(() => null);
            await reload(calModal.year);
          }, style: { background: "none", border: "none", color: "var(--muted)", fontSize: 14, cursor: "pointer", padding: 0, lineHeight: 1, flexShrink: 0 }, children: "×" })
        ] }, it.date)) })
      ] }) });
    })(),
    photoModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 210, padding: 0 }, onClick: () => setPhotoModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: "14px 14px 0 0", padding: 20, width: "100%", maxWidth: 480, maxHeight: "80vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }, children: [
        "📷 现场记录",
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setPhotoModal(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 18, cursor: "pointer", padding: 0 }, children: "×" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, overflowY: "auto", marginBottom: 12 }, children: [
        photoModal.photos.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--p-blue-27)", fontSize: 12, padding: "24px 0" }, children: "暂无照片，点击下方按钮拍照" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }, children: photoModal.photos.map((ph) => {
          var _a2;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", aspectRatio: "1", borderRadius: 6, overflow: "hidden", border: "1px solid var(--border)" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("img", { src: ph.url, alt: "", style: { width: "100%", height: "100%", objectFit: "cover" } }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async () => {
              if (!confirm("删除这张照片？")) return;
              await apiJson(`/api/workshop/training-plan/photos/${ph.id}`, { method: "DELETE", headers: hdrs() }).catch(() => null);
              setPhotoModal((prev) => ({ ...prev, photos: prev.photos.filter((x) => x.id !== ph.id) }));
            }, style: { position: "absolute", top: 3, right: 3, width: 20, height: 20, borderRadius: "50%", background: "var(--p-black-00-a60)", border: "none", color: "var(--text)", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }, children: "×" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", bottom: 0, left: 0, right: 0, background: "var(--p-black-00-a50)", fontSize: 11, color: "var(--muted)", padding: "2px 4px", textAlign: "center" }, children: (_a2 = ph.uploaded_at) == null ? void 0 : _a2.slice(5, 16) })
          ] }, ph.id);
        }) })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { style: { flex: 1, padding: "11px", borderRadius: 8, border: "1px solid var(--p-blue-60-a40)", background: "var(--p-blue-60-a10)", color: "var(--p-blue-68)", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "center" }, children: [
          "📷 拍照",
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "file", accept: "image/*", capture: "environment", style: { display: "none" }, onChange: (e) => {
            var _a2;
            const file = (_a2 = e.target.files) == null ? void 0 : _a2[0];
            if (file) uploadPhoto(file, photoModal.planId);
            e.target.value = "";
          } })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { style: { flex: 1, padding: "11px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--p-navy-22-a20)", color: "var(--muted)", fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "center" }, children: [
          "🖼 相册",
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "file", accept: "image/*", style: { display: "none" }, onChange: (e) => {
            var _a2;
            const file = (_a2 = e.target.files) == null ? void 0 : _a2[0];
            if (file) uploadPhoto(file, photoModal.planId);
            e.target.value = "";
          } })
        ] })
      ] })
    ] }) }),
    memberCheckModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 205 }, onClick: () => setMemberCheckModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: "14px 14px 0 0", padding: 20, width: "100%", maxWidth: 480, maxHeight: "82vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "baseline", gap: 6 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 700, color: "var(--text)", fontSize: 15 }, children: memberCheckModal.staffName }),
            !memberCheckLoading && memberCheckModal.monthTotal > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-blue-68)", fontSize: 13, fontWeight: 700 }, children: [
              "(",
              memberCheckModal.monthDone,
              "/",
              memberCheckModal.monthTotal,
              ")"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: memberCheckModal.isFuture ? `${memberCheckModal.shiftDate} 尚未开始` : `${memberCheckModal.shiftDate} 本月完成情况` })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberCheckModal(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 20, cursor: "pointer", padding: 0, lineHeight: 1 }, children: "×" })
      ] }),
      memberCheckLoading ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "30px 0", fontSize: 13 }, children: "加载中…" }) : (memberCheckModal.monthItems || []).length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "30px 0", fontSize: 13 }, children: "本月暂无培训项点" }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 5, marginBottom: 12 }, children: (memberCheckModal.monthItems || []).map((it, i) => {
          const alreadyDone = it.confirmed;
          const inPlan = (memberCheckModal.planItems || []).includes(it.item);
          const isSelected = (memberCheckModal.selectedItems || []).includes(it.item);
          const tipped = memberCheckModal.tippedItem === it.item;
          const fmtDate = it.session_date ? `${parseInt(it.session_date.slice(5, 7))}月${parseInt(it.session_date.slice(8, 10))}日` : "";
          const isInteractive = !memberCheckModal.readOnly && !alreadyDone;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: () => {
            if (memberCheckModal.readOnly) {
              if (!alreadyDone) {
                setMemberCheckModal((prev) => ({ ...prev, tippedItem: it.item }));
                setTimeout(() => setMemberCheckModal((prev) => prev ? { ...prev, tippedItem: null } : prev), 1500);
              }
              return;
            }
            if (alreadyDone) return;
            setMemberCheckModal((prev) => {
              const cur = prev.selectedItems || [];
              const next = cur.includes(it.item) ? cur.filter((x) => x !== it.item) : [...cur, it.item];
              return { ...prev, selectedItems: next };
            });
          }, style: {
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            padding: "9px 12px",
            borderRadius: 8,
            cursor: isInteractive ? "pointer" : alreadyDone ? "default" : "pointer",
            border: `1px solid ${alreadyDone ? "var(--p-green-45-a35)" : isSelected ? "var(--p-blue-68-a40)" : tipped ? "var(--p-amber-56-a40)" : "var(--p-navy-22-a70)"}`,
            background: alreadyDone ? "var(--p-green-45-a06)" : isSelected ? "var(--p-blue-68-a06)" : tipped ? "var(--p-amber-56-a04)" : "var(--p-navy-07-a30)",
            transition: "border-color 0.15s,background 0.15s"
          }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
              flexShrink: 0,
              marginTop: 1,
              width: 18,
              height: 18,
              borderRadius: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: alreadyDone ? "none" : "1px solid " + (isSelected ? "var(--p-blue-68)" : "var(--p-blue-27)"),
              background: alreadyDone ? "transparent" : isSelected ? "var(--p-blue-68-a15)" : "transparent",
              fontSize: 12
            }, children: alreadyDone ? "✅" : isSelected ? "✓" : "" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 12, color: alreadyDone ? "var(--p-green-73)" : isSelected ? "var(--p-blue-78)" : "var(--muted)", fontWeight: alreadyDone || isSelected ? 600 : 400, lineHeight: 1.4 }, children: [
                it.item,
                it.is_extra && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 5, fontSize: 11, color: "var(--p-amber-56)", border: "1px solid var(--p-amber-56-a40)", borderRadius: 3, padding: "0 3px", fontWeight: 400 }, children: "专项" }),
                inPlan && !alreadyDone && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 5, fontSize: 11, color: "var(--muted)", fontWeight: 400 }, children: "本次项点" })
              ] }),
              alreadyDone && fmtDate && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginTop: 2 }, children: [
                fmtDate,
                it.confirmed_by ? ` · ${it.confirmed_by}` : ""
              ] }),
              tipped && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-amber-56)", marginTop: 2 }, children: "⏰ 未到培训时间" }),
              alreadyDone && it.has_comment && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--green)", marginTop: 2 }, children: "已填写评价" })
            ] })
          ] }, i);
        }) }),
        memberCheckModal.step === "comment" && !memberCheckModal.readOnly && /* @__PURE__ */ jsxRuntimeExports.jsx(
          "textarea",
          {
            value: memberCheckModal.comment,
            onChange: (e) => setMemberCheckModal((prev) => ({ ...prev, comment: e.target.value })),
            placeholder: "填写本次培训情况、表现要点或改进建议…",
            rows: 3,
            autoFocus: true,
            style: { width: "100%", boxSizing: "border-box", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", resize: "none", marginBottom: 10 }
          }
        ),
        !memberCheckModal.readOnly && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", gap: 8, flexShrink: 0 }, children: memberCheckModal.step === "check" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          memberCheckModal.hasEvaluated && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: memberCheckModal.saving, onClick: async () => {
            if (!window.confirm(`撤销 ${memberCheckModal.staffName} 的本场培训确认？`)) return;
            setMemberCheckModal((prev) => ({ ...prev, saving: true }));
            const { planId, staffId } = memberCheckModal;
            const r = await apiJson(`/api/workshop/training-plan/${planId}/evaluations/${staffId}`, { method: "DELETE", headers: hdrs() }).catch(() => null);
            setMemberCheckModal(null);
            if (r == null ? void 0 : r.ok) load(month);
            else alert("撤销失败");
          }, style: { flex: 1, padding: "11px", borderRadius: 8, border: "1px solid var(--p-red-60-a40)", background: "transparent", color: "var(--p-red-82)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: memberCheckModal.saving ? 0.6 : 1 }, children: "撤销确认" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberCheckModal((prev) => ({ ...prev, step: "comment" })), style: { flex: 1, padding: "11px", borderRadius: 8, border: "1px solid var(--p-blue-65-a25)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "💬 评价" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: memberCheckModal.saving, onClick: async () => {
            setMemberCheckModal((prev) => ({ ...prev, saving: true }));
            const { planId, staffId, staffName, selectedItems, comment } = memberCheckModal;
            if ((selectedItems || []).length > 0) await apiJson(`/api/workshop/training-plan/${planId}/completed-items`, { method: "PATCH", headers: hdrs(), body: JSON.stringify({ items: selectedItems }) }).catch(() => {
            });
            const r = await apiJson(`/api/workshop/training-plan/${planId}/evaluations/${staffId}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ staff_name: staffName, comment: comment || "" }) }).catch(() => null);
            setMemberCheckModal(null);
            if (r == null ? void 0 : r.ok) load(month);
          }, style: { flex: 2, padding: "11px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,var(--p-green-20),var(--p-green-36))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: memberCheckModal.saving ? 0.6 : 1 }, children: memberCheckModal.saving ? "保存中…" : `✅ 培训（${(memberCheckModal.selectedItems || []).length}项）` })
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setMemberCheckModal((prev) => ({ ...prev, step: "check" })), style: { flex: 1, padding: "11px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "返回" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: memberCheckModal.saving, onClick: async () => {
            setMemberCheckModal((prev) => ({ ...prev, saving: true }));
            const { planId, staffId, staffName, selectedItems, comment } = memberCheckModal;
            if ((selectedItems || []).length > 0) await apiJson(`/api/workshop/training-plan/${planId}/completed-items`, { method: "PATCH", headers: hdrs(), body: JSON.stringify({ items: selectedItems }) }).catch(() => {
            });
            const r = await apiJson(`/api/workshop/training-plan/${planId}/evaluations/${staffId}`, { method: "PUT", headers: hdrs(), body: JSON.stringify({ staff_name: staffName, comment: comment || "" }) }).catch(() => null);
            setMemberCheckModal(null);
            if (r == null ? void 0 : r.ok) load(month);
          }, style: { flex: 2, padding: "11px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,var(--p-green-20),var(--p-green-36))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: memberCheckModal.saving ? 0.6 : 1 }, children: memberCheckModal.saving ? "保存中…" : "✅ 确认培训" })
        ] }) })
      ] })
    ] }) }),
    evalModal && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a85)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 210 }, onClick: () => setEvalModal(null), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: "14px 14px 0 0", padding: 20, width: "100%", maxWidth: 480, maxHeight: "80vh", display: "flex", flexDirection: "column" }, onClick: (e) => e.stopPropagation(), children: [
      evalModal.step === "items" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 4, display: "flex", justifyContent: "space-between", alignItems: "center" }, children: [
          "本次完成项点",
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEvalModal(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 18, cursor: "pointer", padding: 0 }, children: "×" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 12 }, children: "勾选本次早班实际完成的培训项点" }),
        evalModal.yearPlanItems.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "20px 0" }, children: "本月无年度计划项点" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6, marginBottom: 14 }, children: evalModal.yearPlanItems.map((it, i) => {
          const sel = (evalModal.selectedItems || []).includes(it.item);
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: () => setEvalModal((prev) => {
            const cur = prev.selectedItems || [];
            const next = sel ? cur.filter((x) => x !== it.item) : [...cur, it.item];
            return { ...prev, selectedItems: next };
          }), style: {
            padding: "10px 14px",
            borderRadius: 8,
            border: `1px solid ${sel ? "var(--p-green-45-a50)" : "var(--border)"}`,
            background: sel ? "var(--p-green-45-a09)" : "var(--p-navy-07-a40)",
            color: "var(--text)",
            fontFamily: "inherit",
            fontSize: 12,
            cursor: "pointer",
            textAlign: "left",
            display: "flex",
            alignItems: "center",
            gap: 10
          }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { width: 16, height: 16, borderRadius: 4, border: `2px solid ${sel ? "var(--green)" : "var(--p-blue-27)"}`, background: sel ? "var(--green)" : "transparent", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "var(--text)" }, children: sel ? "✓" : "" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1, fontWeight: sel ? 600 : 400 }, children: it.item }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0 }, children: it.trainType })
          ] }, i);
        }) }),
        (() => {
          const extra = (evalModal.selectedItems || []).filter((x) => !evalModal.yearPlanItems.some((it) => it.item === x));
          if (!extra.length) return null;
          return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }, children: extra.map((x, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "10px 14px", borderRadius: 8, border: "1px solid var(--p-green-45-a50)", background: "var(--p-green-45-a09)", color: "var(--text)", fontSize: 12, display: "flex", alignItems: "center", gap: 10 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { width: 16, height: 16, borderRadius: 4, background: "var(--green)", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "var(--text)" }, children: "✓" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1, fontWeight: 600 }, children: x }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-amber-56)", border: "1px solid var(--p-amber-56-a40)", borderRadius: 3, padding: "0 3px", flexShrink: 0 }, children: "专项" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEvalModal((prev) => ({ ...prev, selectedItems: (prev.selectedItems || []).filter((y) => y !== x) })), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 14, cursor: "pointer", padding: 0, lineHeight: 1 }, children: "×" })
          ] }, "x" + i)) });
        })(),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 12 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              value: evalModal.customInput || "",
              onChange: (e) => setEvalModal((prev) => ({ ...prev, customInput: e.target.value })),
              onKeyDown: (e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setEvalModal((prev) => {
                    const v = (prev.customInput || "").trim();
                    if (!v) return prev;
                    return { ...prev, selectedItems: [...(prev.selectedItems || []).filter((x) => x !== v), v], customInput: "" };
                  });
                }
              },
              placeholder: "添加专项项点（如：手摇道岔实操）",
              style: { flex: 1, padding: "9px 11px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--p-navy-07-a50)", color: "var(--text)", fontFamily: "inherit", fontSize: 12 }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => setEvalModal((prev) => {
                const v = (prev.customInput || "").trim();
                if (!v) return prev;
                return { ...prev, selectedItems: [...(prev.selectedItems || []).filter((x) => x !== v), v], customInput: "" };
              }),
              style: { padding: "9px 12px", borderRadius: 8, border: "1px solid var(--p-blue-68-a45)", background: "var(--p-blue-60-a12)", color: "var(--p-blue-68)", fontFamily: "inherit", fontSize: 12, fontWeight: 600, cursor: "pointer", flexShrink: 0 },
              children: "＋ 添加"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: evalModal.saving, onClick: async () => {
          setEvalModal((prev) => ({ ...prev, saving: true }));
          await apiJson(`/api/workshop/training-plan/${evalModal.planId}/completed-items`, { method: "PATCH", headers: hdrs(), body: JSON.stringify({ items: evalModal.selectedItems || [] }) }).catch(() => {
          });
          setEvalModal((prev) => ({ ...prev, saving: false, step: "pick" }));
        }, style: { padding: "11px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: evalModal.saving ? 0.6 : 1 }, children: evalModal.saving ? "保存中…" : `确认（已选 ${(evalModal.selectedItems || []).length} 个项点）→` })
      ] }),
      evalModal.step === "pick" && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 4, display: "flex", justifyContent: "space-between", alignItems: "center" }, children: [
          "✅ 确认点评",
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEvalModal(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 18, cursor: "pointer", padding: 0 }, children: "×" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 8 }, children: "选择人员进行培训确认和点评" }),
        (evalModal.selectedItems || []).length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--p-blue-68)", marginBottom: 10, padding: "5px 8px", background: "var(--p-blue-60-a08)", borderRadius: 5, border: "1px solid var(--p-blue-60-a20)" }, children: [
          "本次项点：",
          (evalModal.selectedItems || []).join("、"),
          " ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEvalModal((prev) => ({ ...prev, step: "items" })), style: { marginLeft: 6, background: "none", border: "none", color: "var(--muted)", fontSize: 11, cursor: "pointer", padding: 0 }, children: "修改" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }, children: evalModal.members.map((m, i) => {
          const ev = evalModal.evaluations[m.id];
          return /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: async () => {
            const staffId = m.id;
            const staffName = m.real_name || m.name;
            const curMonth = evalModal.shiftDate.slice(0, 7);
            const data = await apiJson(`/api/workshop/member-month-items?staff_id=${staffId}&month=${curMonth}`).catch(() => null);
            setEvalModal((prev) => ({ ...prev, step: "eval", target: { staffId, staffName }, comment: (ev == null ? void 0 : ev.comment) || "", memberItems: (data == null ? void 0 : data.items) || [], memberTotal: (data == null ? void 0 : data.total) || 0, memberDone: (data == null ? void 0 : data.done) || 0 }));
          }, style: {
            padding: "10px 14px",
            borderRadius: 8,
            border: `1px solid ${ev ? "var(--p-green-45-a40)" : "var(--border)"}`,
            background: ev ? "var(--p-green-45-a07)" : "var(--p-navy-07-a40)",
            color: "var(--text)",
            fontFamily: "inherit",
            fontSize: 13,
            cursor: "pointer",
            textAlign: "left",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontWeight: 600, color: ev ? "var(--green)" : "var(--p-red-71)" }, children: m.real_name || m.name }),
            ev ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--green)" }, children: [
              "✓ 已点评",
              ev.comment ? "" : " (无评价)"
            ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-red-71)" }, children: "待确认" })
          ] }, i);
        }) })
      ] }),
      evalModal.step === "eval" && evalModal.target && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 14, marginBottom: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }, children: [
          evalModal.target.staffName,
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEvalModal(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 18, cursor: "pointer", padding: 0 }, children: "×" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 14 }, children: "本次培训确认与评价" }),
        (evalModal.memberItems || []).length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12, borderRadius: 7, border: "1px solid var(--p-navy-22-a70)", background: "var(--p-black-00-a20)", padding: "8px 10px" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "baseline", gap: 6, marginBottom: 6 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--p-blue-68)", fontWeight: 600 }, children: "本月完成情况" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--p-blue-68)", fontWeight: 700 }, children: [
              "(",
              evalModal.memberDone || 0,
              "/",
              evalModal.memberTotal || 0,
              ")"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 3, maxHeight: 110, overflowY: "auto" }, children: (evalModal.memberItems || []).map((it, i) => {
            const fmtDate = it.session_date ? `${parseInt(it.session_date.slice(5, 7))}月${parseInt(it.session_date.slice(8, 10))}日` : "";
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 11, color: "var(--muted)", flex: 1 }, children: [
                it.item,
                it.is_extra && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: 4, fontSize: 11, color: "var(--p-amber-56)", border: "1px solid var(--p-amber-56-a40)", borderRadius: 3, padding: "0 3px" }, children: "专项" })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12 }, children: it.confirmed ? "✅" : "❌" }),
              it.confirmed ? it.has_comment ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12 }, children: "✅" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: "未评价" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12 }, children: "❌" }),
              fmtDate && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: fmtDate })
            ] }, i);
          }) })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 6 }, children: "培训评价（可不填）" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "textarea",
          {
            value: evalModal.comment,
            onChange: (e) => setEvalModal((prev) => ({ ...prev, comment: e.target.value })),
            placeholder: "填写本次培训情况、表现要点或改进建议…",
            rows: 4,
            style: { width: "100%", boxSizing: "border-box", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", resize: "none", marginBottom: 14 }
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setEvalModal((prev) => ({ ...prev, step: "pick", target: null })), style: { flex: 1, padding: "10px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "返回" }),
          evalModal.evaluations[evalModal.target.staffId] && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: evalModal.saving, onClick: async () => {
            if (!window.confirm(`撤销 ${evalModal.target.staffName} 的本场培训确认？`)) return;
            setEvalModal((prev) => ({ ...prev, saving: true }));
            const { planId, target } = evalModal;
            const r = await apiJson(`/api/workshop/training-plan/${planId}/evaluations/${target.staffId}`, {
              method: "DELETE",
              headers: hdrs()
            }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              const evals = await apiJson(`/api/workshop/training-plan/${planId}/evaluations`).catch(() => []);
              const evMap = {};
              (Array.isArray(evals) ? evals : []).forEach((e) => {
                evMap[e.staff_id] = e;
              });
              setEvalModal((prev) => ({ ...prev, saving: false, step: "pick", target: null, evaluations: evMap }));
            } else {
              setEvalModal((prev) => ({ ...prev, saving: false }));
              alert("撤销失败");
            }
          }, style: { flex: 1, padding: "10px", borderRadius: 8, border: "1px solid var(--p-red-60-a40)", background: "transparent", color: "var(--p-red-82)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: evalModal.saving ? 0.6 : 1 }, children: "撤销确认" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: evalModal.saving, onClick: async () => {
            setEvalModal((prev) => ({ ...prev, saving: true }));
            const { planId, target, comment } = evalModal;
            const r = await apiJson(`/api/workshop/training-plan/${planId}/evaluations/${target.staffId}`, {
              method: "PUT",
              headers: hdrs(),
              body: JSON.stringify({ staff_name: target.staffName, comment })
            }).catch(() => null);
            if (r == null ? void 0 : r.ok) {
              const evals = await apiJson(`/api/workshop/training-plan/${planId}/evaluations`).catch(() => []);
              const evMap = {};
              (Array.isArray(evals) ? evals : []).forEach((e) => {
                evMap[e.staff_id] = e;
              });
              setEvalModal((prev) => ({ ...prev, saving: false, step: "pick", target: null, evaluations: evMap }));
            } else {
              setEvalModal((prev) => ({ ...prev, saving: false }));
              alert("保存失败");
            }
          }, style: { flex: 2, padding: "10px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,var(--p-green-20),var(--p-green-36))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", opacity: evalModal.saving ? 0.6 : 1 }, children: evalModal.saving ? "保存中…" : "✅ 确认培训" })
        ] })
      ] })
    ] }) }),
    photoAlbum && (() => {
      const sorted = [...photoAlbum.photos].sort((a, b) => (b.uploaded_at || "").localeCompare(a.uploaded_at || ""));
      const dateMap = {};
      sorted.forEach((ph) => {
        var _a2;
        const dateKey = ph.plan_date || ((_a2 = ph.uploaded_at) == null ? void 0 : _a2.slice(0, 10)) || "未知日期";
        if (!dateMap[dateKey]) dateMap[dateKey] = [];
        dateMap[dateKey].push(ph);
      });
      const dateKeys = Object.keys(dateMap).sort((a, b) => b.localeCompare(a));
      const allPhotos = sorted;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a92)", zIndex: 250, display: "flex", flexDirection: "column" }, onClick: () => setPhotoAlbum(null), children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-10)", borderBottom: "1px solid var(--border)", flexShrink: 0 }, onClick: (e) => e.stopPropagation(), children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "12px 16px 8px", display: "flex", alignItems: "center", justifyContent: "space-between" }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontWeight: 700, color: "var(--text)", fontSize: 15 }, children: "📷 现场记录相册" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setPhotoAlbum(null), style: { background: "none", border: "none", color: "var(--muted)", fontSize: 22, cursor: "pointer", padding: 0, lineHeight: 1 }, children: "×" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { padding: "0 12px 10px", display: "flex", flexDirection: "column", gap: 8 }, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
                var _a2;
                return (_a2 = albumCameraRef.current) == null ? void 0 : _a2.click();
              }, style: { flex: 1, padding: "9px", borderRadius: 8, border: "1px solid var(--p-blue-60-a40)", background: "var(--p-blue-60-a08)", color: "var(--p-blue-68)", cursor: "pointer", fontSize: 12, fontWeight: 600 }, children: "📷 拍照" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => {
                var _a2;
                return (_a2 = albumFileRef.current) == null ? void 0 : _a2.click();
              }, style: { flex: 1, padding: "9px", borderRadius: 8, border: "1px solid var(--p-blue-47-a40)", background: "var(--p-blue-47-a06)", color: "var(--muted)", cursor: "pointer", fontSize: 12, fontWeight: 600 }, children: "🖼 导入图片" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("input", { ref: albumCameraRef, type: "file", accept: "image/*", capture: "environment", multiple: true, style: { display: "none" }, onChange: (e) => {
                Array.from(e.target.files || []).forEach((f) => albumUploadFile(f));
                e.target.value = "";
              } }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("input", { ref: albumFileRef, type: "file", accept: "image/*", multiple: true, style: { display: "none" }, onChange: (e) => {
                Array.from(e.target.files || []).forEach((f) => albumUploadFile(f));
                e.target.value = "";
              } })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { style: { display: "flex", alignItems: "center", gap: 5, cursor: "pointer", userSelect: "none" }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "checkbox", checked: albumWatermark, onChange: (e) => setAlbumWatermark(e.target.checked), style: { accentColor: "var(--blue)", width: 14, height: 14 } }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)" }, children: "加水印" })
              ] }),
              albumWatermark && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0 }, children: "日期" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx(
                    "input",
                    {
                      type: "date",
                      value: albumDate,
                      onChange: (e) => setAlbumDate(e.target.value),
                      style: { flex: 1, background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 5, padding: "4px 8px", color: "var(--text)", fontSize: 11, fontFamily: "inherit", outline: "none" }
                    }
                  )
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, color: "var(--muted)", flexShrink: 0 }, children: "地点" }),
                  [["工人村", "武汉地铁工人村车辆段"], ["青菱", "武汉地铁青菱车场"], ["复兴路", "复兴路地铁站"]].map(([short, full]) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setAlbumLocation(albumLocation === full ? "" : full), style: { padding: "3px 8px", borderRadius: 5, border: `1px solid ${albumLocation === full ? "var(--blue)" : "var(--border)"}`, background: albumLocation === full ? "var(--p-blue-60-a15)" : "transparent", color: albumLocation === full ? "var(--p-blue-68)" : "var(--muted)", cursor: "pointer", fontSize: 11, fontFamily: "inherit" }, children: short }, short)),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: albumGeolocate, disabled: albumLocLoading, style: { padding: "3px 8px", borderRadius: 5, border: "1px solid var(--p-green-45-a25)", background: "transparent", color: albumLocLoading ? "var(--muted)" : "var(--p-green-58)", cursor: "pointer", fontSize: 11, fontFamily: "inherit" }, children: albumLocLoading ? "…" : "📍" })
                ] })
              ] })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { flex: 1, overflowY: "auto", padding: "10px 12px 24px" }, onClick: (e) => e.stopPropagation(), children: [
          photoAlbum.loading && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--muted)", padding: "40px 0", fontSize: 13 }, children: "加载中…" }),
          !photoAlbum.loading && dateKeys.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", color: "var(--p-blue-27)", padding: "40px 0", fontSize: 13 }, children: "暂无现场照片" }),
          dateKeys.map((dateKey) => {
            var _a2, _b2;
            const photos = dateMap[dateKey];
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginBottom: 12 }, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5, display: "flex", alignItems: "center", gap: 6 }, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--muted)", fontWeight: 600 }, children: dateKey }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { color: "var(--p-blue-27)" }, children: [
                  "· ",
                  ((_a2 = photos[0]) == null ? void 0 : _a2.plan_type) || "",
                  " ",
                  ((_b2 = photos[0]) == null ? void 0 : _b2.group_name) || ""
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { marginLeft: "auto", color: "var(--p-blue-27)" }, children: [
                  photos.length,
                  " 张"
                ] })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 5 }, children: photos.map((ph) => {
                var _a3;
                const globalIdx = allPhotos.indexOf(ph);
                const justUploaded = uploadQueue.some((u) => u.status === "done" && u.serverFilename === ph.filename);
                return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", aspectRatio: "1", borderRadius: 7, overflow: "hidden", border: `1px solid ${justUploaded ? "var(--green)" : "var(--border)"}`, background: "var(--input-bg)" }, children: [
                  justUploaded && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", top: 2, left: 2, background: "var(--green)", color: "var(--p-green-10)", fontSize: 11, fontWeight: 700, borderRadius: 4, padding: "1px 4px", zIndex: 2 }, children: "✓新" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("img", { src: ph.url, alt: "", loading: "lazy", onClick: () => setLightbox({ photos: allPhotos, index: globalIdx }), style: { width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" } }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "absolute", bottom: 0, left: 0, right: 0, fontSize: 11, color: "var(--muted)", background: "var(--p-black-00-a30)", padding: "2px 4px", textAlign: "right", lineHeight: 1.4 }, children: (_a3 = ph.uploaded_at) == null ? void 0 : _a3.slice(11, 16) }),
                  hasEditPerm && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: async (e) => {
                    e.stopPropagation();
                    if (!window.confirm("确认删除此照片？")) return;
                    await apiJson(`/api/workshop/training-plan/photos/${ph.photo_id}`, { method: "DELETE", headers: hdrs() }).catch(() => null);
                    const photos2 = await apiJson("/api/workshop/photos").catch(() => []);
                    setPhotoAlbum((prev) => prev ? { ...prev, photos: Array.isArray(photos2) ? photos2 : [] } : prev);
                  }, style: { position: "absolute", top: 4, right: 4, width: 20, height: 20, borderRadius: "50%", border: "none", background: "var(--p-red-60-a80)", color: "var(--text)", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }, children: "×" })
                ] }, ph.photo_id);
              }) })
            ] }, dateKey);
          })
        ] })
      ] });
    })(),
    /* @__PURE__ */ jsxRuntimeExports.jsx(PhotoLightbox, { lightbox, setLightbox }),
    uploadQueue.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", bottom: 90, left: "50%", transform: "translateX(-50%)", zIndex: 300, display: "flex", flexDirection: "column", gap: 4, minWidth: 200, maxWidth: 320, pointerEvents: "none" }, children: uploadQueue.map((item) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      background: item.status === "done" ? "var(--p-green-36-a90)" : item.status === "error" ? "var(--p-red-51-a90)" : "var(--p-navy-16-a95)",
      border: `1px solid ${item.status === "done" ? "var(--p-green-45-a50)" : item.status === "error" ? "var(--p-red-60-a50)" : "var(--p-blue-60-a40)"}`,
      borderRadius: 10,
      padding: "8px 14px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      boxShadow: "0 4px 16px var(--p-black-00-a40)"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 13 }, children: item.status === "uploading" ? "⏫" : item.status === "done" ? "✅" : "❌" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { color: "var(--text)", fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: item.status === "uploading" ? `上传中… ${item.filename}` : item.status === "done" ? `上传成功` : `上传失败` })
    ] }, item.id)) }),
    showSettings && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { position: "fixed", inset: 0, background: "var(--p-black-00-a80)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 16 }, onClick: () => setShowSettings(false), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { background: "var(--p-navy-16)", borderRadius: 12, padding: 20, width: "100%", maxWidth: 360 }, onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { fontWeight: 600, color: "var(--text)", fontSize: 15, marginBottom: 14 }, children: [
        "月度设置 — ",
        monthLabel(month)
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5 }, children: "中旬会日期（留空=自动取11~20首个工作日早班）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "date",
          value: safetyInput,
          onChange: (e) => setSafetyInput(e.target.value),
          style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box", marginBottom: 12 }
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5 }, children: "本月起始小组" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "select",
        {
          value: startGroupInput,
          onChange: (e) => setStartGroupInput(e.target.value),
          style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", marginBottom: 10 },
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "", children: "— 自动（第一小组）—" }),
            ((plan == null ? void 0 : plan.groups) || []).map((g) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: g.id, children: g.name }, g.id))
          ]
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 5 }, children: "班组长起始序号（0~N）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "number",
          value: startLeaderInput,
          onChange: (e) => setStartLeaderInput(e.target.value),
          min: 0,
          style: { width: "100%", background: "var(--input-bg)", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 10px", color: "var(--text)", fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box", marginBottom: 16 },
          placeholder: `0 ~ ${(((_n = plan == null ? void 0 : plan.leaderStaff) == null ? void 0 : _n.length) || 1) - 1}`
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowSettings(false), style: { flex: 1, padding: "10px", borderRadius: 7, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontFamily: "inherit", fontSize: 13, cursor: "pointer" }, children: "取消" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: saveSettings, style: { flex: 2, padding: "10px", borderRadius: 7, border: "none", background: "linear-gradient(135deg,var(--p-navy-25),var(--blue))", color: "var(--text)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer" }, children: "保存并重新生成" })
      ] })
    ] }) })
  ] });
}
export {
  WorkshopScreen as default
};
