#!/bin/bash
# 巡检调度器 — 替代 cron，自己算时间
# 为什么不用 cron：Debian 容器里 pam_loginuid.so 会让 cron 任务静默失败，
# 且容器内 cron 的日志无处可看。这个循环每 60 秒检查一次，到点就跑，日志直接进 stdout。

set -u

LOG_TAG="[scheduler]"

echo "$LOG_TAG 启动，TZ=$(date +%Z) 当前时间 $(date '+%Y-%m-%d %H:%M:%S')"

# 三个触发点：8:40 早班 / 15:45 白班 / 22:00 夜班
check_and_run() {
  local now_hm
  now_hm=$(date +%H:%M)
  case "$now_hm" in
    "08:40") run_monitor "早班" ;;
    "15:45") run_monitor "白班" ;;
    "22:00") run_monitor "夜班" ;;
  esac
}

run_monitor() {
  local shift="$1"
  # 防重复：同一分钟内只跑一次
  local stamp="/tmp/last-run-${shift}"
  local today
  today=$(date +%Y-%m-%d)
  if [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$today" ]; then
    return 0
  fi
  echo "$today" > "$stamp"
  echo "$LOG_TAG ---- $(date '+%F %T') 触发巡检: $shift ----"
  /scripts/quiz-monitor.sh "$shift" 2>&1 | sed "s/^/  /"
  echo "$LOG_TAG ---- 巡检结束 ----"
}

# 启动时先跑一次自检（不推送，只验证接口可达）
echo "$LOG_TAG 启动自检..."
if curl -s --max-time 10 --fail "http://peixun:3000/api/monitor/today?token=monitor_quiz_5line" > /dev/null 2>&1; then
  echo "$LOG_TAG ✅ peixun 接口可达"
else
  echo "$LOG_TAG ⚠️ peixun 接口不可达（启动瞬间容器可能还在起）"
fi

# 主循环
while true; do
  check_and_run
  # 睡到下一分钟对齐（避免漂移）
  sleep $(( 60 - $(date +%S) ))
done
