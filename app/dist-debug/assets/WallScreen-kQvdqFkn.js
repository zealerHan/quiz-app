import { r as reactExports, j as jsxRuntimeExports, a as apiJson } from "./index-Bk7b390u.js";
function timeAgo(ts) {
  if (!ts) return "";
  const d = new Date(ts.replace(" ", "T"));
  const diff = (Date.now() - d.getTime()) / 1e3;
  if (diff < 60) return "刚刚";
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}天前`;
  return ts.slice(5, 10);
}
function WallCardBody({ refreshKey }) {
  const [posts, setPosts] = reactExports.useState(null);
  reactExports.useEffect(() => {
    apiJson("/api/wall/posts?limit=3").then((d) => setPosts((d == null ? void 0 : d.posts) || [])).catch(() => setPosts([]));
  }, [refreshKey]);
  if (posts === null) return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10, color: "var(--muted)" }, children: "加载中…" });
  if (posts.length === 0) return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10, color: "var(--muted)" }, children: "还没有人说话，来抢第一条" });
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 3, width: "100%" }, children: posts.map((p) => {
    const text = (p.content || "").trim();
    const label = !text && p.image ? "发了一张图片" : text;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      display: "flex",
      gap: 3,
      alignItems: "baseline",
      fontSize: 9.5,
      lineHeight: 1.3,
      minWidth: 0
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
        color: "#7ec8f0",
        fontWeight: 700,
        flexShrink: 0,
        maxWidth: 48,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap"
      }, children: p.nick }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: {
        color: "var(--muted)",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        flex: 1,
        minWidth: 0
      }, children: label })
    ] }, p.id);
  }) });
}
function WallScreen({ onBack, user }) {
  const [posts, setPosts] = reactExports.useState([]);
  const [loading, setLoading] = reactExports.useState(true);
  const [showAdd, setShowAdd] = reactExports.useState(false);
  const [nick, setNick] = reactExports.useState("");
  const [content, setContent] = reactExports.useState("");
  const [sending, setSending] = reactExports.useState(false);
  const [err, setErr] = reactExports.useState("");
  const [toast, setToast] = reactExports.useState("");
  const [file, setFile] = reactExports.useState(null);
  const [filePreview, setFilePreview] = reactExports.useState(null);
  const [preview, setPreview] = reactExports.useState(null);
  const load = () => {
    setLoading(true);
    apiJson("/api/wall/posts?limit=100").then((d) => setPosts((d == null ? void 0 : d.posts) || [])).catch(() => setPosts([])).finally(() => setLoading(false));
  };
  reactExports.useEffect(() => {
    load();
  }, []);
  const submit = async () => {
    setErr("");
    if (!nick.trim()) {
      setErr("名字要填一个，随便叫什么都行");
      return;
    }
    if (!content.trim() && !file) {
      setErr("写点内容或传张图");
      return;
    }
    setSending(true);
    try {
      const sid = (user == null ? void 0 : user.staffId) || (user == null ? void 0 : user.id);
      if (!sid) {
        setErr("登录状态失效，请回首页重新登录");
        setSending(false);
        return;
      }
      const fd = new FormData();
      fd.append("nick", nick.trim());
      fd.append("content", content.trim());
      if (file) fd.append("image", file);
      const r = await apiJson("/api/wall/posts", {
        method: "POST",
        headers: { "x-staff-id": String(sid) },
        // 不设 Content-Type，浏览器自带 boundary
        body: fd
      });
      if (r == null ? void 0 : r.error) {
        setErr(r.error);
      } else {
        setShowAdd(false);
        setContent("");
        setNick("");
        setFile(null);
        setFilePreview(null);
        setToast("发出去了");
        setTimeout(() => setToast(""), 1800);
        load();
      }
    } catch (e) {
      setErr(String(e));
    }
    setSending(false);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { minHeight: "100vh", background: "var(--bg)", paddingBottom: 80, position: "relative" }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "16px 16px 12px",
      position: "sticky",
      top: 0,
      background: "var(--bg)",
      zIndex: 10,
      borderBottom: "1px solid var(--border)"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onBack, style: {
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 9,
        padding: "5px 11px",
        fontSize: 12,
        color: "var(--text)",
        cursor: "pointer",
        fontFamily: "var(--font)"
      }, children: "‹ 返回" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 15, fontWeight: 700, color: "var(--text)" }, children: "留言墙" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { style: { fontSize: 10.5, color: "var(--muted)" }, children: [
        posts.length,
        " 条"
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { padding: "10px 12px" }, children: loading ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { textAlign: "center", padding: "40px 0", fontSize: 12, color: "var(--muted)" }, children: "加载中…" }) : posts.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "center", padding: "50px 20px", fontSize: 12.5, color: "var(--muted)" }, children: [
      "还没有人留言",
      /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 11, opacity: 0.7 }, children: "点右下角 ➕ 说第一句" })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: posts.map((p) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: {
      background: "var(--card)",
      border: "1px solid var(--border)",
      borderRadius: 13,
      padding: "11px 13px"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", alignItems: "center", marginBottom: 5 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { fontSize: 12.5, fontWeight: 700, color: "#7ec8f0" }, children: p.nick }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { marginLeft: "auto", fontSize: 9.5, color: "var(--muted)" }, children: timeAgo(p.created_at) })
      ] }),
      p.content ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 13, lineHeight: 1.55, color: "var(--text)", wordBreak: "break-word" }, children: p.content }) : null,
      p.image ? /* @__PURE__ */ jsxRuntimeExports.jsx(
        "img",
        {
          src: p.image,
          alt: "留言图片",
          onClick: () => setPreview(p.image),
          style: {
            display: "block",
            marginTop: p.content ? 8 : 0,
            width: "100%",
            maxHeight: 260,
            objectFit: "cover",
            borderRadius: 9,
            border: "1px solid var(--border)",
            cursor: "zoom-in"
          }
        }
      ) : null
    ] }, p.id)) }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setShowAdd(true), style: {
      position: "fixed",
      right: 18,
      bottom: 24,
      width: 52,
      height: 52,
      borderRadius: 26,
      background: "linear-gradient(145deg, #4caf6e, #2f8f52)",
      border: "1px solid rgba(120,230,160,0.5)",
      boxShadow: "0 6px 20px rgba(76,175,110,0.45)",
      color: "#fff",
      fontSize: 25,
      lineHeight: 1,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: "pointer",
      zIndex: 20,
      WebkitTapHighlightColor: "transparent"
    }, children: "＋" }),
    toast ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
      position: "fixed",
      left: "50%",
      bottom: 90,
      transform: "translateX(-50%)",
      background: "rgba(76,175,110,0.92)",
      color: "#fff",
      fontSize: 12,
      padding: "7px 16px",
      borderRadius: 20,
      zIndex: 30,
      whiteSpace: "nowrap"
    }, children: toast }) : null,
    preview ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { onClick: () => setPreview(null), style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.9)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 60,
      padding: 16,
      cursor: "zoom-out"
    }, children: /* @__PURE__ */ jsxRuntimeExports.jsx("img", { src: preview, alt: "预览", style: { maxWidth: "100%", maxHeight: "100%", borderRadius: 8 } }) }) : null,
    showAdd ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.65)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      zIndex: 40
    }, onClick: () => !sending && setShowAdd(false), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { onClick: (e) => e.stopPropagation(), style: {
      width: "100%",
      maxWidth: 360,
      background: "var(--card)",
      border: "1px solid var(--border)",
      borderRadius: 17,
      padding: "18px 16px"
    }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 14.5, fontWeight: 700, color: "var(--text)", marginBottom: 3 }, children: "说点什么" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 10.5, color: "var(--muted)", marginBottom: 13 }, children: "随便叫什么都行，不记名" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "名字" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          value: nick,
          onChange: (e) => setNick(e.target.value),
          placeholder: "比如：张飞",
          maxLength: 12,
          style: {
            width: "100%",
            boxSizing: "border-box",
            background: "var(--card-deep)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            padding: "9px 11px",
            fontSize: 13,
            color: "var(--text)",
            fontFamily: "var(--font)",
            marginBottom: 11,
            outline: "none"
          }
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--muted)", marginBottom: 4 }, children: "内容" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "textarea",
        {
          value: content,
          onChange: (e) => setContent(e.target.value),
          placeholder: "比如：今天想吃牛肉面",
          maxLength: 200,
          rows: 4,
          style: {
            width: "100%",
            boxSizing: "border-box",
            resize: "none",
            background: "var(--card-deep)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            padding: "9px 11px",
            fontSize: 13,
            lineHeight: 1.5,
            color: "var(--text)",
            fontFamily: "var(--font)",
            outline: "none"
          }
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { textAlign: "right", fontSize: 9.5, color: "var(--muted)", marginTop: 3 }, children: [
        content.length,
        "/200"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { marginTop: 10 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            id: "wall-img-input",
            type: "file",
            accept: "image/*",
            onChange: (e) => {
              const f = e.target.files && e.target.files[0];
              if (!f) return;
              if (f.size > 12 * 1024 * 1024) {
                setErr("图片太大，别超过 12MB");
                return;
              }
              setErr("");
              setFile(f);
              setFilePreview(URL.createObjectURL(f));
            },
            style: { display: "none" }
          }
        ),
        filePreview ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { position: "relative", display: "inline-block" }, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "img",
            {
              src: filePreview,
              alt: "预览",
              style: { maxWidth: "100%", maxHeight: 130, borderRadius: 9, border: "1px solid var(--border)", display: "block" }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => {
                setFile(null);
                setFilePreview(null);
              },
              style: {
                position: "absolute",
                top: -6,
                right: -6,
                width: 20,
                height: 20,
                borderRadius: 10,
                background: "rgba(220,60,60,0.95)",
                border: "none",
                color: "#fff",
                fontSize: 12,
                lineHeight: 1,
                cursor: "pointer"
              },
              children: "×"
            }
          )
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("label", { htmlFor: "wall-img-input", style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          padding: "10px 0",
          borderRadius: 10,
          cursor: "pointer",
          background: "var(--card-deep)",
          border: "1px dashed var(--border)",
          fontSize: 12,
          color: "var(--muted)"
        }, children: "🖼 加一张图片（可选）" })
      ] }),
      err ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { style: { fontSize: 11, color: "var(--p-red-60)", marginTop: 8 }, children: err }) : null,
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { style: { display: "flex", gap: 9, marginTop: 14 }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: () => {
              setShowAdd(false);
              setErr("");
            },
            disabled: sending,
            style: {
              flex: 1,
              padding: "10px 0",
              borderRadius: 11,
              fontSize: 13,
              background: "var(--card-deep)",
              border: "1px solid var(--border)",
              color: "var(--text)",
              cursor: "pointer",
              fontFamily: "var(--font)"
            },
            children: "取消"
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: submit,
            disabled: sending,
            style: {
              flex: 1.4,
              padding: "10px 0",
              borderRadius: 11,
              fontSize: 13,
              fontWeight: 700,
              background: sending ? "rgba(76,175,110,0.4)" : "linear-gradient(145deg, #4caf6e, #2f8f52)",
              border: "1px solid rgba(120,230,160,0.45)",
              color: "#fff",
              cursor: sending ? "default" : "pointer",
              fontFamily: "var(--font)"
            },
            children: sending ? "发送中…" : "发出去"
          }
        )
      ] })
    ] }) }) : null
  ] });
}
export {
  WallCardBody,
  WallScreen as default
};
