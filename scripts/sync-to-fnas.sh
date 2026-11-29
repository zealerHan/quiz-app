#!/bin/bash
# 武汉地铁5号线培训系统 · Mac → 飞牛 代码同步
#
# 背景：GitHub push 在国内被阻断（代理能建隧道，传数据时被掐断；
# 直连时 ls-remote 能通、push 卡死）。所以走 git bundle + scp 这条路，
# 顺带把 git 历史也同步过去，不只是传文件。
#
# 用法：
#   ./sync-to-fnas.sh              同步到飞牛
#   ./sync-to-fnas.sh --status     只看差异，不动手
#
# 安全：
#   - 只推已 commit 的内容，工作区有未提交改动会先提醒
#   - 飞牛工作区改动先 stash（不丢），合并后再提示
#   - 部署需另外执行 scripts/deploy.sh，本脚本不动生产

set -euo pipefail

FNAS="HanYing@192.168.100.20"
REMOTE_DIR="/vol2/docker/peixun"
LOCAL_DIR="$HOME/peixun"
BUNDLE="/tmp/peixun-sync-$$.bundle"

cd "$LOCAL_DIR"

# ── 状态模式 ──────────────────────────────────────────────
if [ "${1:-}" = "--status" ]; then
  echo "本地 HEAD:  $(git rev-parse --short HEAD)  $(git log -1 --format=%s)"
  echo -n "飞牛 HEAD:  "
  ssh "$FNAS" "cd $REMOTE_DIR && git rev-parse --short HEAD && git log -1 --format=%s" 2>/dev/null || echo "（连不上）"
  echo
  DIRTY=$(git status --porcelain -- app/server app/src server src 2>/dev/null | wc -l | tr -d ' ')
  if [ "$DIRTY" != "0" ]; then
    echo "⚠️  本地有 $DIRTY 个未提交的源码改动："
    git status --short -- app/server app/src server src 2>/dev/null | head -10
  else
    echo "✅ 本地源码工作区干净"
    DIST_DIRTY=$(git status --porcelain -- app/dist 2>/dev/null | wc -l | tr -d ' ')
    [ "$DIST_DIRTY" != "0" ] && echo "   （dist 有 $DIST_DIRTY 个构建产物变动，属正常）"
  fi
  exit 0
fi

# ── 1. 检查本地工作区 ─────────────────────────────────────
if [ -n "$(git status --porcelain server src 2>/dev/null)" ] || \
   [ -n "$(git status --porcelain app/server app/src 2>/dev/null)" ]; then
  echo "⚠️  有未提交的源码改动，请先 commit（同步只推已提交内容）："
  git status --short app/server app/src 2>/dev/null | head -10
  exit 1
fi

LOCAL_HEAD=$(git rev-parse --short HEAD)
REMOTE_HEAD=$(ssh "$FNAS" "cd $REMOTE_DIR && git rev-parse --short HEAD" 2>/dev/null || echo "unknown")

echo "本地: $LOCAL_HEAD"
echo "飞牛: $REMOTE_HEAD"

if [ "$LOCAL_HEAD" = "$REMOTE_HEAD" ]; then
  echo "✅ 已是最新，无需同步"
  exit 0
fi

# ── 2. 找共同祖先，打 bundle ──────────────────────────────
echo
echo "→ 打 bundle..."
if ! git cat-file -e "$REMOTE_HEAD^{commit}" 2>/dev/null; then
  echo "❌ 本地没有飞牛的 commit $REMOTE_HEAD，两边历史已分叉"
  echo "   先人工确认，不要盲目覆盖"
  exit 1
fi

git bundle create "$BUNDLE" "$REMOTE_HEAD..HEAD" >/dev/null
echo "  bundle: $(du -h "$BUNDLE" | cut -f1)"

# ── 3. 传过去 ────────────────────────────────────────────
echo "→ 传到飞牛..."
scp -q "$BUNDLE" "$FNAS:/tmp/"

# ── 4. 飞牛侧合并 ────────────────────────────────────────
echo "→ 飞牛合并..."
ssh "$FNAS" bash -s <<EOF
set -e
cd $REMOTE_DIR
git fetch /tmp/$(basename "$BUNDLE") HEAD:refs/heads/incoming --force >/dev/null 2>&1

if [ -z "\$(git log --oneline HEAD..incoming)" ]; then
  echo "  无新 commit"
else
  echo "  合入:"
  git log --oneline HEAD..incoming | sed 's/^/    /'
fi

# 工作区有改动先 stash，不丢
if [ -n "\$(git status --porcelain)" ]; then
  git stash push -m "sync-to-fnas-\$(date +%Y%m%d-%H%M%S)" >/dev/null 2>&1 && \
    echo "  已暂存飞牛工作区改动（git stash list 可找回）"
fi

git merge incoming --ff-only >/dev/null 2>&1 && echo "  ✅ 合并完成: \$(git rev-parse --short HEAD)"
rm -f /tmp/$(basename "$BUNDLE")
EOF

# ── 5. 提醒重建 ──────────────────────────────────────────
echo
echo "⚠️  源码已同步，但容器还在跑旧代码。"
echo "   部署（需先确认无人答题）："
echo "     ssh $FNAS 'cd $REMOTE_DIR && docker compose build peixun && docker compose up -d peixun'"
echo
echo "   注意：dist 在 git 里，合并可能覆盖成旧构建，"
echo "   部署前建议先重新 npm run build 并核对 chunk 名。"

rm -f "$BUNDLE"
