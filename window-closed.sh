#!/bin/sh
# 周三休假申报的两个自动通知（乘务四组）
#
# 老韩 2026-12-02 定：
#   16:50  本脚本 remind  → 发「即将截止」到四组办事情群（给管理员提前量）
#   17:01  本脚本 preview → 发「已截止」预览到四组办事情群
#              三人中任一位确认 → 后台点「确认发到大群」才发乘务四组大群
#
# 🔴 2026-12-02 修的一个必失败的设计错误：
#   原来 cron 定在 16:50，但脚本要求接口返回 expired=true（过 17:00）才发。
#   16:50 < 17:00，所以每次都在「还没截止」处跳过，这条通知从上线起就没成功过一次。
#   11-25 那次是手动在 19:38 跑的，才发出去。
#
# 现在按时间段分流：
#   remind  → 要求窗口仍开着（open=true），否则说明已过期，交给你 preview
#   preview → 要求已过截止（expired=true），否则不发「已截止」（说早了是错的）

BASE=http://192.168.100.20:13000
MODE="${1:-preview}"

# 管理员密码从容器 .env 实时读，不写死。
# 2026-11-29 密码从 admin530/admin888 换成工号（ADMIN1/2/3_PASSWORD），
# 写死的老密码会让接口回 {"error":"密码错误"}。
PWD_HDR=$(docker exec peixun sh -c 'grep "^ADMIN1_PASSWORD=" /app/.env | cut -d= -f2' 2>/dev/null || true)
if [ -z "$PWD_HDR" ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] [$MODE] 跳过：读不到管理员密码（docker exec 失败？）"
  exit 1
fi
LOG=/vol2/docker/peixun/logs/window-closed.log
mkdir -p "$(dirname "$LOG")"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] [$MODE] $*" >> "$LOG"; }

# ── 1. 查窗口状态 ──
WIN=$(curl -s --max-time 20 "$BASE/api/leave/apply-window")
if [ -z "$WIN" ]; then
  log "跳过：窗口接口无响应"
  exit 1
fi

OPEN=$(echo "$WIN" | sed -n 's/.*"open":\(true\|false\).*/\1/p')
EXPIRED=$(echo "$WIN" | sed -n 's/.*"expired":\(true\|false\).*/\1/p')
DEADLINE=$(echo "$WIN" | sed -n 's/.*"deadline":"\([^"]*\)".*/\1/p')

if [ "$MODE" = "remind" ]; then
  # 截止前：窗口必须还开着
  if [ "$OPEN" != "true" ]; then
    log "跳过：窗口已关闭（open=$OPEN），交给 preview 发截止预览"
    exit 0
  fi
  API_MODE="remind"
else
  # 截止后：必须真的过了 deadline，否则说「已截止」是错的
  if [ "$EXPIRED" != "true" ]; then
    log "跳过：申报窗口还没截止（expired=$EXPIRED，deadline=$DEADLINE）"
    exit 0
  fi
  API_MODE="preview"
fi

# ── 2. 发到「四组办事情群」 ──
RESP=$(curl -s --max-time 90 -X POST \
  -H "x-admin-password: $PWD_HDR" \
  -H 'Content-Type: application/json' \
  -d "{\"mode\":\"$API_MODE\"}" \
  "$BASE/api/leave/window-closed")

# 判据必须看返回体。只看 curl 退出码会把密码错误当成发送成功
# （2026-11-30、12-01 的 nudge 就是这么静默失败两天的）。
if ! printf '%s' "$RESP" | grep -q '"ok":true'; then
  log "❌ 发送失败：$RESP"
  exit 1
fi

PEAK=$(echo "$RESP" | sed -n 's/.*"peak":\([0-9]*\).*/\1/p')
CNT=$(echo "$RESP" | sed -n 's/.*"people_count":\([0-9]*\).*/\1/p')

if [ "$MODE" = "remind" ]; then
  log "已发「即将截止」到办事情群：下周休假 ${CNT} 人，峰值 ${PEAK} 人顶班"
  TITLE="休假申报即将截止"
  BODY="${DEADLINE} 截止。下周休假 ${CNT} 人，峰值 ${PEAK} 人顶班。"
else
  log "已发「已截止」预览到办事情群：下周休假 ${CNT} 人，峰值 ${PEAK} 人顶班"
  TITLE="休假申报已截止"
  BODY="下周休假 ${CNT} 人，峰值 ${PEAK} 人顶班。预览已发到办事群，请确认发大群。"
fi

# ── 3. Bark 提醒老韩 ──
# 老韩手机静音，普通推送不响；这里只发普通级 —— 不是告警，不用 critical。
BARK=/home/HanYing/.hermes/scripts/bark.sh
if [ -x "$BARK" ]; then
  "$BARK" "$TITLE" "$BODY" timeSensitive "乘务系统" 2>/dev/null \
    || log "Bark 提醒失败（不影响预览已发出）"
else
  log "找不到 bark.sh（$BARK），跳过提醒"
fi
