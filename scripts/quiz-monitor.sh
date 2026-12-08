#!/bin/bash
# 答题完成情况巡检 — 跑在飞牛 Docker 内
# 4天轮班循环：白班→夜班→早班→正休，以 2026-03-30 为基准
# 查本机 peixun 接口（容器内 localhost:3000），未达标推 Bark
#
# 用法: quiz-monitor.sh <早班|白班|夜班>   (触发班次与今日班次不符则静默退出)

set -u

QUIZ_URL="http://peixun:3000/api/monitor/today?token=monitor_quiz_5line"
TRIGGER_SHIFT="${1:-}"

# ── Bark 配置 ──────────────────────────────────────────────
# 环境变量里的 BARK_SERVER 可能不带协议头（如 api.day.app），统一补齐
BARK_SERVER="${BARK_SERVER:-https://api.day.app}"
case "$BARK_SERVER" in
  http://*|https://*) ;;
  *) BARK_SERVER="https://${BARK_SERVER}" ;;
esac
BARK_KEY="${BARK_KEY:-}"
BARK_GROUP="培训提醒"
BARK_URL="https://peixun.zealerhan.cn"

# ── 计算今日班次 ──────────────────────────────────────────────
BASE_DATE="2026-03-30"
SHIFTS=("白班" "夜班" "早班" "正休")
BASE_EPOCH=$(date -d "$BASE_DATE" +%s)
TODAY_EPOCH=$(date -d "$(date +%Y-%m-%d)" +%s)
DAYS_DIFF=$(( (TODAY_EPOCH - BASE_EPOCH) / 86400 ))
IDX=$(( DAYS_DIFF % 4 ))
TODAY_SHIFT="${SHIFTS[$IDX]}"

# 正休日不发任何消息
if [ "$TODAY_SHIFT" = "正休" ]; then
  echo "[skip] 今日正休"
  exit 0
fi

# 触发班次与今日班次不匹配则跳过
if [ -n "$TRIGGER_SHIFT" ] && [ "$TRIGGER_SHIFT" != "$TODAY_SHIFT" ]; then
  echo "[skip] 触发班次=$TRIGGER_SHIFT 今日=$TODAY_SHIFT 不匹配"
  exit 0
fi

SHIFT_LABEL="$TODAY_SHIFT"

send_bark() {
  local title="$1" body="$2" level="${3:-timeSensitive}"
  [ -z "$BARK_KEY" ] && { echo "[warn] BARK_KEY 未配置" >&2; return 1; }
  local http_code
  # 用 python 生成合法 JSON：body 含换行/引号时手工拼串会让 JSON 非法，Bark 返回 400
  local payload
  payload=$(TITLE="$title" BODY="$body" LEVEL="$level" DKEY="$BARK_KEY" GRP="$BARK_GROUP" LINK="$BARK_URL" \
    python3 -c 'import os,json; print(json.dumps({"device_key":os.environ["DKEY"],"title":os.environ["TITLE"],"body":os.environ["BODY"],"level":os.environ["LEVEL"],"group":os.environ["GRP"],"url":os.environ["LINK"]}, ensure_ascii=False))')
  if [ -z "$payload" ]; then
    echo "[bark] JSON 生成失败" >&2; return 1
  fi
  http_code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 \
    -X POST "${BARK_SERVER}/push" \
    -H 'Content-Type: application/json' \
    -d "$payload")
  if [ "$http_code" = "200" ]; then
    echo "[bark] 已投递 $title"
    return 0
  else
    echo "[bark] 失败 HTTP $http_code" >&2
    return 1
  fi
}

# ── 查接口 ──────────────────────────────────────────────
RESP=$(curl -s --max-time 10 "$QUIZ_URL")
if [ $? -ne 0 ] || [ -z "$RESP" ]; then
  echo "[error] 接口无响应"
  send_bark "班组答题 · ${SHIFT_LABEL}" "⚠️ 答题系统接口无响应，可能已宕机。请检查 peixun 容器。"
  exit 1
fi

COUNT=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['completedCount'])" 2>/dev/null)
REACHED=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['reached'])" 2>/dev/null)
MISSING=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['missing'])" 2>/dev/null)
NAMES=$(echo "$RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print('、'.join(d['completed']) if d['completed'] else '（无）')" 2>/dev/null)
DATE=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['date'])" 2>/dev/null)

if [ "$REACHED" = "True" ]; then
  echo "[ok] ${SHIFT_LABEL} 达标，${COUNT}人完成（不推送）"
  exit 0
elif [ "$COUNT" = "0" ]; then
  echo "[alert] 今日无人完成"
  send_bark "班组答题 · ${SHIFT_LABEL} 🚨" "今日暂无人完成答题！
📅 ${DATE}
请立即提醒班组成员完成答题。对生产任务有影响！" "critical"
  exit 0
else
  echo "[alert] 未达标，还差 ${MISSING} 人"
  send_bark "班组答题 · ${SHIFT_LABEL}" "答题未达标
📅 ${DATE}
✔️ 已完成：${NAMES}（${COUNT}人）
❌ 还差 ${MISSING} 人，请催促未完成人员。" "timeSensitive"
  exit 0
fi
