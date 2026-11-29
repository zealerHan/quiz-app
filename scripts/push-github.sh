#!/bin/bash
# 推送 peixun 到 GitHub
#
# 背景：git push 走 HTTPS 代理时 TLS 握手后传数据被掐断（偶发），
# 走 SSH 需要加公钥（用户明确不要）。实测带 token 的 URL 推送 3 秒成功。
# TLS 中断是偶发，失败重试 2-3 次即可。
#
# token 从 ~/.hermes/.env 的 GITHUB_TOKEN 读取，不落盘、不打印。

set -uo pipefail

cd "$HOME/peixun"

TOKEN=$(grep -E '^GITHUB_TOKEN=' "$HOME/.hermes/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"' \r\n')
if [ -z "$TOKEN" ]; then
  echo "❌ 读不到 GITHUB_TOKEN（~/.hermes/.env）"
  exit 1
fi

REPO="github.com/zealerHan/quiz-app.git"
URL="https://${TOKEN}@${REPO}"
LOCAL=$(git rev-parse HEAD)

for i in 1 2 3; do
  echo "→ 第 $i 次推送..."
  # 走系统代理（7890）。实测：清空代理直连会卡在低速超时，走代理反而正常。
  GIT_TERMINAL_PROMPT=0 \
      timeout 60 git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=25 \
      push "$URL" main 2>&1 | grep -vE '^remote: *$' | head -6

  # push 静默失败时退出码不可信，用 ls-remote 判定真实结果
  REMOTE=$(timeout 30 git ls-remote "$URL" refs/heads/main 2>/dev/null | cut -f1)
  if [ "$REMOTE" = "$LOCAL" ]; then
    echo "✅ 推送成功: $(git rev-parse --short HEAD)"
    exit 0
  fi
  [ "$i" -lt 3 ] && { echo "  ❌ 未成功（远端 ${REMOTE:0:7}），3 秒后重试"; sleep 3; }
done

echo "❌ 重试 3 次仍失败。远端: ${REMOTE:0:7}  本地: ${LOCAL:0:7}"
echo "   备用通道: ./scripts/sync-to-fnas.sh（仅同步飞牛，不推 GitHub）"
exit 1
