#!/usr/bin/env bash
# 重建前检查：dist 是否完整
#
# 为什么需要（2026-12-09）：
#   app/dist/ 被 .gitignore 挡住，Dockerfile 靠 COPY app/ 从工作区拿 dist，
#   镜像内不跑 vite build（改造前）。一旦工作区 dist 残缺，重建后线上就是
#   Cannot GET / —— 容器 healthy、端口通、首页 404，健康检查发现不了。
#
#   2026-12-09 实际踩过：index.html 丢失，只剩 assets/，重建后首页 404。
#
# 用法：
#   bash scripts/check-dist.sh                 # 检查飞牛线上目录
#   bash scripts/check-dist.sh /path/to/app    # 检查指定 app 目录
#   bash scripts/check-dist.sh --local         # 检查本机 ~/peixun/app
#
# 退出码：0 = 可以重建；1 = 不能重建（会有 404 风险）

set -uo pipefail

REMOTE="HanYing@192.168.100.20"
REMOTE_APP="/vol2/docker/peixun/app"
LOCAL_APP="$HOME/peixun/app"
FNOS_APP="/vol2/docker/peixun/app"

MODE="remote"
APP_DIR="$REMOTE_APP"
case "${1:-}" in
  --local) MODE="local";  APP_DIR="$LOCAL_APP" ;;
  # 在飞牛本机跑时用 --here：飞牛的代码不在 $HOME 下，而在 /vol2
  --here)  MODE="local";  APP_DIR="$FNOS_APP" ;;
  "")      ;;
  *)       MODE="local";  APP_DIR="$1" ;;
esac

fail=0
say()  { printf '%s\n' "$*"; }
ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
bad()  { printf '  \033[31m✗\033[0m %s\n' "$*"; fail=1; }

# 在目标上执行一段 shell，输出结果
run_remote() {
  if [ "$MODE" = "local" ]; then
    bash -c "$1"
  else
    ssh -o ConnectTimeout=10 -o BatchMode=yes "$REMOTE" "$1"
  fi
}

say "检查目标：${APP_DIR}（${MODE}）"
say ""

# ── 1. 目录存在 ────────────────────────────────────────────────────────────
if run_remote "test -d '$APP_DIR/dist'" 2>/dev/null; then
  ok "dist 目录存在"
else
  bad "dist 目录不存在 —— 重建后必然 404"
  say ""
  say "结论：不要重建。先构建前端或从备份恢复。"
  exit 1
fi

# ── 2. index.html 存在且非空 ───────────────────────────────────────────────
# 跨平台取文件大小：Linux 用 stat -c%s，macOS 用 stat -f%z
SIZE=$(run_remote "stat -c%s '$APP_DIR/dist/index.html' 2>/dev/null || stat -f%z '$APP_DIR/dist/index.html' 2>/dev/null || echo 0")
SIZE=$(printf '%s' "${SIZE:-0}" | tr -dc '0-9')
SIZE=${SIZE:-0}
if [ "$SIZE" -eq 0 ]; then
  bad "index.html 不存在或为空（0 bytes）—— 重建后首页会 Cannot GET /"
elif [ "$SIZE" -lt 500 ]; then
  bad "index.html 只有 ${SIZE} bytes，不像正常构建产物（vite 产物通常 3-6KB）"
else
  ok "index.html 存在（${SIZE} bytes）"
fi

# ── 3. index.html 引用的 JS/CSS 是否真在 dist 里 ──────────────────────────
# 这是关键一步：index.html 在、但它引用的 chunk 不在，同样是白屏。
REFS=$(run_remote "grep -oE '/assets/[A-Za-z0-9._-]+\.(js|css)' '$APP_DIR/dist/index.html' 2>/dev/null | sort -u")
if [ -z "$REFS" ]; then
  bad "index.html 里没找到 /assets/ 引用（文件可能不是构建产物）"
else
  missing=0
  while IFS= read -r ref; do
    [ -z "$ref" ] && continue
    # ref 形如 /assets/index-xxx.js → 去掉开头的 /
    rel="${ref#/}"
    if run_remote "test -f '$APP_DIR/dist/$rel'" 2>/dev/null; then
      ok "引用存在：$ref"
    else
      bad "引用丢失：${ref}（打开页面会白屏）"
      missing=1
    fi
  done <<< "$REFS"
  [ "$missing" -eq 0 ] && ok "index.html 引用的资源全部存在"
fi

# ── 4. assets 目录非空 ─────────────────────────────────────────────────────
N=$(run_remote "ls -1 '$APP_DIR/dist/assets' 2>/dev/null | wc -l | tr -d ' '")
N=${N:-0}
if [ "$N" -gt 0 ]; then
  ok "assets/ 有 $N 个文件"
else
  bad "assets/ 是空的"
fi

# ── 5. public 静态资源是否进了 dist ────────────────────────────────────────
# vite 构建时会把 public/ 下的文件原样拷进 dist/，登录页背景图靠它。
IMG=$(run_remote "test -f '$APP_DIR/dist/img-elevated.webp' && echo yes || echo no")
if [ "$IMG" = "yes" ]; then
  ok "登录页背景图在 dist 里"
else
  say "  ! 未找到 img-elevated.webp（登录页背景会缺图，但不致命）"
fi

say ""
if [ "$fail" -eq 0 ]; then
  say "结论：dist 完整，可以重建。"
  exit 0
else
  say "结论：dist 不完整，先不要重建。"
  say ""
  say "补救："
  say "  1) 找现成备份：ls -d /vol2/docker/peixun/*.tar.gz /vol2/docker/peixun/app/dist-*"
  say "  2) 或重新构建：cd app && npm ci && npm run build"
  exit 1
fi
