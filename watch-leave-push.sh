#!/bin/bash
# 周三钉钉推送看护（2026-11-27 建，2026-12-02 重写判据）
#
# 检查三条：
#   1. nudge-leave  周三 12:00 「还剩5小时」提醒
#   2. window-closed 周三 16:50 「即将截止」提醒
#   3. window-closed 周三 17:01 「已截止」预览
#
# 🔴 2026-12-02 修：原来判据是「日志里出现今天的日期就算跑过」，
#   结果 16:50 那条日志写的是「跳过：申报窗口还没截止」，
#   看护照报 window=yes —— 跳过和发送失败都被当成了成功。
#   真正的 bug 因此被掩盖了一整天。
#
# 现在只认「已发送/已发」成功标记，且必须当天：
#   nudge  : 已发送: {"ok":true
#   window : 已发「即将截止」 / 已发「已截止」预览
# 日志里出现 ❌/失败/跳过 一律算未成功。
#
# 静默原则：一切正常就什么都不发。

set -u

LOG_DIR=/vol2/docker/peixun/logs
BARK=/home/HanYing/.hermes/scripts/bark.sh
TODAY=$(date '+%Y-%m-%d')
NOW=$(date '+%Y-%m-%d %H:%M:%S')
OUT="$LOG_DIR/watch-leave-push.log"

# 只看今天的行；再要求含成功标记
has_today() {   # $1=文件 $2=模式
  [ -f "$1" ] || return 1
  grep "^\[$TODAY " "$1" 2>/dev/null | grep -qE "$2"
}

# 1) 12:00 申报提醒
NUDGE_OK=no
if has_today "$LOG_DIR/nudge-leave.log" '已发送: \{"ok":true'; then NUDGE_OK=yes; fi

# 2) 16:50 即将截止
REMIND_OK=no
if has_today "$LOG_DIR/window-closed.log" '已发「即将截止」'; then REMIND_OK=yes; fi

# 3) 17:01 截止预览
PREVIEW_OK=no
if has_today "$LOG_DIR/window-closed.log" '已发「已截止」预览'; then PREVIEW_OK=yes; fi

echo "[$NOW] nudge=$NUDGE_OK remind=$REMIND_OK preview=$PREVIEW_OK" >> "$OUT"

if [ "$NUDGE_OK" = "yes" ] && [ "$REMIND_OK" = "yes" ] && [ "$PREVIEW_OK" = "yes" ]; then
  exit 0
fi

# 同一个周三只告警一次：手动重跑或 cron 补跑不应反复弹窗
# （老韩手机静音，只有 critical 能穿透，重复弹会很烦）
STAMP="/vol2/docker/peixun/logs/.watch-$TODAY.alerted"
if [ -f "$STAMP" ]; then
  echo "[$NOW] 今天已告警过一次，不重复推送（缺：$NUDGE_OK/$REMIND_OK/$PREVIEW_OK）" >> "$OUT"
  exit 0
fi
touch "$STAMP"

# ── 有异常，Bark 告警（critical：老韩手机静音，只有 critical 能穿透）──
FAILED=""
[ "$NUDGE_OK" = "no" ]   && FAILED="$FAILED 12:00申报提醒"
[ "$REMIND_OK" = "no" ]  && FAILED="$FAILED 16:50即将截止"
[ "$PREVIEW_OK" = "no" ] && FAILED="$FAILED 17:01截止预览"

# 把该条日志的最后一行带上，一眼能看出是失败还是没跑
LAST_NUDGE=$(grep "^\[$TODAY " "$LOG_DIR/nudge-leave.log" 2>/dev/null | tail -1 | cut -c1-90)
LAST_WIN=$(grep "^\[$TODAY " "$LOG_DIR/window-closed.log" 2>/dev/null | tail -1 | cut -c1-90)

MSG="没发成功：$FAILED
nudge末行：${LAST_NUDGE:-（今天无记录）}
window末行：${LAST_WIN:-（今天无记录）}
时间 $NOW"

if [ -x "$BARK" ]; then
  "$BARK" "乘务系统推送异常" "$MSG" critical "乘务系统" 2>/dev/null || \
    echo "[$NOW] Bark 调用失败" >> "$OUT"
else
  echo "[$NOW] 找不到 bark.sh，无法通知" >> "$OUT"
fi
