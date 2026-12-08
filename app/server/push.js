const crypto = require('crypto');
const { db } = require('./db');
const { getTrainingPlanForDate } = require('./helpers');
const { logAdmin } = require('./middleware');

// 格式化培训计划为钉钉消息行
// ── Magic link ─────────────────────────────────────────────────────────────
function generateMagicToken(staffId, targetScreen = 'home', hoursValid = 48) {
  // 清理过期 token
  db.prepare('DELETE FROM magic_tokens WHERE expires_at < ?').run(Date.now());
  const token = crypto.randomBytes(20).toString('hex');
  const expiresAt = Date.now() + hoursValid * 3600 * 1000;
  db.prepare('INSERT INTO magic_tokens (token, staff_id, target_screen, expires_at) VALUES (?,?,?,?)')
    .run(token, String(staffId), targetScreen, expiresAt);
  return token;
}

function formatTrainingLines(plan, dateLabel, mode) {
  const lines = [];
  const g = plan.group;
  const typeMap = { '培训': '实操培训', '理论': '理论培训', '中旬会': '中旬会' };
  const typeText = typeMap[plan.plan_type] || plan.plan_type;
  const location = plan.location || '工人村';
  const isZhxh = plan.plan_type === '中旬会';

  // 1. 日期
  lines.push(`📅 ${dateLabel}`);
  // 2. 小组 + 培训类型 + 地点
  lines.push(`📍 ${isZhxh ? '' : (g?.name || '') + ' · '}${typeText} · ${location}`);

  if (isZhxh) {
    const leaveNames  = new Set((plan.zhxhLeavers || []).map(l => l.staffName));
    const leaderNames = (plan.zhxhLeaders || []).map(l => l.real_name || l.name);
    const memberNames = (plan.zhxhMembers || []).map(m => m.real_name || m.name);
    const total       = plan.zhxhTotal || (leaderNames.length + memberNames.length);
    const attending   = memberNames.filter(n => !leaveNames.has(n));
    // 班组长行保留名字，但去掉请假的（与「请假」「实到」联动，不写死）
    const leaderAttending = leaderNames.filter(n => !leaveNames.has(n));
    const actualCount = leaderAttending.length + attending.length;

    if (leaderAttending.length > 0) lines.push(`班组长：${leaderAttending.join(' ')}`);
    if (leaveNames.size > 0)    lines.push(`🏖 请假：${[...leaveNames].join('、')}`);
    lines.push(`应到组内班表${total}人，实到${actualCount}人`);
  } else if (g) {
    const fixedIds = new Set((plan.fixedStaff || []).map(f => f.staff_id));
    const normalMembers = (g.members || []).filter(m => !fixedIds.has(m.id));
    const fixedNames = (plan.fixedStaff || []).map(f => f.real_name || f.name);

    // 3. 教员 + 班组长 一行
    const roleParts = [];
    if (g.instructor_name) roleParts.push(`教员 ${g.instructor_name}`);
    if (plan.leader_name)  roleParts.push(`班组长 ${plan.leader_name}`);
    if (roleParts.length)  lines.push(roleParts.join('　　'));

    // 4. 组员一行
    if (normalMembers.length > 0) {
      lines.push(`👥 ${normalMembers.map(m => m.real_name || m.name).join('、')}`);
    }
    // 5. 固定成员另起一行
    if (fixedNames.length > 0) {
      lines.push(`📌 固定成员：${fixedNames.join('、')}`);
    }

    // 6. 备注（人员调整）另起一行
    if (plan.adjustNotes && plan.adjustNotes.length > 0) {
      const noteStr = plan.adjustNotes.map(n => {
        if (!n.date) return `${n.name}（调整中）`;
        const [, mo, d] = n.date.split('-');
        return `${n.name}→${parseInt(mo)}月${parseInt(d)}日`;
      }).join('，');
      lines.push(`📝 ${noteStr}`);
    }
  }

  if (mode === 'preview') {
    const leaveContact = isZhxh ? '班组长' : '教员';
    lines.push(`⚠️ 如需请假，请在今晚 18:00 前联系${leaveContact}登记。`);
  } else if (mode === 'reminder') {
    // 中旬会固定 10:00 集合；普通培训仍按各自场地
    const verb = isZhxh ? '10:00集合，请退勤后尽快回段避免影响会议进程。' : `前往${location}参加实操培训`;
    lines.push(isZhxh ? `🚀 ${verb}` : `🚀 请以上人员退勤后尽快${verb}！`);
    // 底部追加本月培训项点（中旬会跳过）
    if (!isZhxh) {
      const parts = (plan.shift_date || '').split('-');
      if (parts.length === 3) {
        const itemsRow = db.prepare('SELECT sessions_json FROM training_year_plan WHERE year=? AND month=?')
          .get(parseInt(parts[0]), parseInt(parts[1]));
        const items = JSON.parse(itemsRow?.sessions_json || '[]');
        if (items.length > 0) {
          lines.push(`📚 本月培训项点（共${items.length}项）：`);
          items.forEach(it => {
            const t = it.trainType || '实操';
            lines.push(`  · ${it.item}（${t}）`);
          });
        }
      }
    }
  }
  return lines;
}

// ── 调试/测试护栏 ────────────────────────────────────────────────────────────
// 副本测试实例（独立端口 + 副本库）与生产共用 .env，走"调组员/改计划"等接口会真的把
// 消息发到真实钉钉群 → 调试期间会刷屏。规则：PUSH_DISABLED=1，或端口不是 3000
// （生产端口，nginx 反代目标），一律跳过推送；确认要发就显式 PUSH_FORCE=1。
function pushDisabled() {
  const forced = String(process.env.PUSH_FORCE || '') === '1';
  const disabled = String(process.env.PUSH_DISABLED || '') === '1';
  const notProdPort = !!process.env.PORT && String(process.env.PORT) !== '3000';
  return !forced && (disabled || notProdPort);
}
function logSkip(kind, detail) {
  console.log(`[push] 跳过${kind}（测试/调试模式）: ${String(detail || '').replace(/\n/g, ' ').slice(0, 80)}`);
}

// ── 按群推送 ──────────────────────────────────────────────────────────────────
// 现在有多个钉钉群，各自用途不同（老韩 2026-11-25 定）：
//   CREW_MAIN_*  「乘务四组」大群    —— 全体组员群，申报预告/提醒发这里
//   DINGTALK_GROUP_* 「四组办事处」群（骨干+管理群，狗蛋在此）
//                 —— 顶班确认、申报/撤销变动都发这里
//   DINGTALK_*      四组大群        —— 培训计划卡、答题完成通报
// 注意：狗蛋 = 培训系统接入钉钉群的机器人，它所在的群是「四组办事处」，
// 所以 crewOps 与 group 是同一个 webhook（老韩 2026-11-25 确认）。
// 不另设 CREW_OPS_* 变量，避免两份相同的值各自漂移。
// 传 channel 决定发哪个群，默认沿用原来的狗蛋群，保持既有调用不变。
const GROUP_CHANNELS = {
  crewMain: { webhook: 'CREW_MAIN_WEBHOOK',       secret: 'CREW_MAIN_SECRET',       name: '四组大群' },
  crewOps:  { webhook: 'DINGTALK_GROUP_WEBHOOK',  secret: 'DINGTALK_GROUP_SECRET',  name: '四组办事处' },
  group:    { webhook: 'DINGTALK_GROUP_WEBHOOK',  secret: 'DINGTALK_GROUP_SECRET',  name: '四组办事处（狗蛋）' },
  admin:    { webhook: 'DINGTALK_WEBHOOK',        secret: 'DINGTALK_SECRET',        name: '四组大群' },
};

async function sendToChannel(channel, text, opts = {}) {
  const conf = GROUP_CHANNELS[channel] || GROUP_CHANNELS.group;
  const asMarkdown = !!opts.markdown;
  const webhook = process.env[conf.webhook];
  const secret  = process.env[conf.secret];

  if (!webhook || !secret) {
    console.error(`[push] 未配置「${conf.name}」的 webhook/secret（${conf.webhook}），跳过发送`);
    return { errcode: -1, errmsg: `未配置${conf.name}` };
  }
  if (pushDisabled()) { logSkip(`${conf.name}${asMarkdown ? 'markdown' : '消息'}`, text); return { skipped: true }; }

  try {
    const timestamp = Date.now();
    const sign = crypto.createHmac('sha256', secret).update(`${timestamp}\n${secret}`).digest('base64');
    const url = `${webhook}&timestamp=${timestamp}&sign=${encodeURIComponent(sign)}`;
    const payload = asMarkdown
      ? { msgtype: 'markdown', markdown: { title: opts.title || '通知', text } }
      : { msgtype: 'text', text: { content: text } };
    // @ 人：官方要求 at 字段 + 正文里带 @手机号 同时存在才生效
    if (opts.at && (opts.at.atMobiles?.length || opts.at.atUserIds?.length || opts.at.isAtAll)) {
      payload.at = {
        atMobiles: opts.at.atMobiles || [],
        atUserIds: opts.at.atUserIds || [],
        isAtAll: !!opts.at.isAtAll,
      };
    }
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    if (data && data.errcode !== undefined && data.errcode !== 0) {
      console.error(`[push] 「${conf.name}」发送失败: ${data.errcode} ${data.errmsg}`);
    }
    return data;
  } catch (e) {
    console.error(`[push] 「${conf.name}」发送异常:`, e.message);
    return { errcode: -1, errmsg: e.message };
  }
}

// ── 教员群实时推送 ────────────────────────────────────────────────────────────
// 默认 text；传 { markdown: true } 走 markdown 消息（可嵌 ![图片](URL)）。
// 为什么需要 markdown：钉钉群机器人 Webhook 【不支持 image 消息】
// （官方文档「消息类型」表：图片 Image 类型 接口方式 ✅ / Webhook 方式 ❌），
// 想发图只能走 markdown 嵌图，且图片必须公网可访问。
async function sendGroupPush(text, opts = {}) {
  // opts.channel 可指定群；不传则沿用教员群（既有调用不受影响）
  if (opts.channel && opts.channel !== 'group') {
    return sendToChannel(opts.channel, text, opts);
  }
  const asMarkdown = !!opts.markdown;
  if (pushDisabled()) { logSkip(asMarkdown ? '群markdown' : '群消息', text); return; }
  const webhook = process.env.DINGTALK_GROUP_WEBHOOK;
  const secret  = process.env.DINGTALK_GROUP_SECRET;
  if (!webhook || !secret) return;
  try {
    const timestamp = Date.now();
    const sign = crypto.createHmac('sha256', secret).update(`${timestamp}\n${secret}`).digest('base64');
    const url = `${webhook}&timestamp=${timestamp}&sign=${encodeURIComponent(sign)}`;
    const payload = asMarkdown
      ? { msgtype: 'markdown', markdown: { title: opts.title || '通知', text } }
      : { msgtype: 'text', text: { content: text } };
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    if (data && data.errcode !== undefined && data.errcode !== 0) {
      console.error(`[push] 钉钉群消息失败: ${data.errcode} ${data.errmsg}`);
    }
    return data;
  } catch(e) {
    console.error('[push] 钉钉群消息异常:', e.message);
  }
}

// 格式化日期为 "4月13日"
function fmtDate(dateStr) {
  if (!dateStr) return '';
  const [, m, d] = dateStr.split('-');
  return `${parseInt(m)}月${parseInt(d)}日`;
}

// 获取计划的当前成员名单（应用 overrides 后）
function getPlanMemberNames(planId) {
  const plan = db.prepare('SELECT * FROM monthly_training_plans WHERE id=?').get(planId);
  if (!plan) return [];
  const full = getTrainingPlanForDate(plan.shift_date);
  if (!full) return [];
  const fixedIds = new Set((full.fixedStaff||[]).map(f=>String(f.staff_id)));
  const members = (full.group?.members||[]).filter(m=>!fixedIds.has(String(m.id)));
  return members.map(m=>m.real_name||m.name);
}

// 公共：发钉钉 ActionCard 消息
async function sendDingTalkCard({ title, bodyLines, plan, logTag, operator = 'admin' }) {
  if (pushDisabled()) { logSkip('卡片', `${title} / ${logTag}`); return; }
  const webhook = process.env.DINGTALK_WEBHOOK;
  const secret  = process.env.DINGTALK_SECRET;
  if (!webhook || !secret) throw new Error('未配置钉钉Webhook');

  const BASE = process.env.PUBLIC_URL || 'https://whrt.zealerhan.cn:15443';
  const instructorId = plan?.group?.instructor_id;

  // 为教员生成专属免登链接（48h有效）
  const instrToken = instructorId ? generateMagicToken(String(instructorId), 'workshop') : null;
  const workshopUrl = instrToken ? `${BASE}/go?t=${instrToken}` : `${BASE}/?_nav=workshop`;

  const btns = [
    { title: '📱 乘务系统', actionURL: `${BASE}/?_nav=home` },
    { title: '📋 月度任务', actionURL: workshopUrl },
  ];

  // 钉钉 actionCard 走 markdown 渲染，单 \n 不换行，必须用双换行分段
  const text = bodyLines.join('\n\n');
  const timestamp = Date.now();
  const sign = crypto.createHmac('sha256', secret).update(`${timestamp}\n${secret}`).digest('base64');
  const url = `${webhook}&timestamp=${timestamp}&sign=${encodeURIComponent(sign)}`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      msgtype: 'actionCard',
      actionCard: { title, text, btns, btnOrientation: '1' },
    }),
  });
  const data = await resp.json();
  if (data.errcode !== 0) throw new Error(data.errmsg);
  logAdmin('钉钉通知', logTag, operator);
}

// ── 批量通知：同一张计划卡的"调组员"合并成一条（点一下发一条太吵）────────────────
// 机制：每次增删只入队，8 秒内没有新动作才发（连续点选 = 一条）；前端在关闭
// 「调组员」面板时调 flushMemberNotice 立即发出。
const _memberNotice = new Map(); // planId -> {actorName, adds:Set, removes:Set, restores:Set, timer}
const MEMBER_NOTICE_DELAY = 8000;
function queueMemberNotice({ planId, actorName, action, memberName }) {
  const key = String(planId);
  let s = _memberNotice.get(key);
  if (!s) { s = { actorName: '', adds: new Set(), removes: new Set(), restores: new Set(), timer: null }; _memberNotice.set(key, s); }
  if (actorName) s.actorName = actorName;
  if (action === 'add') s.adds.add(memberName);
  else if (action === 'restore') s.restores.add(memberName);
  else s.removes.add(memberName);
  if (s.timer) clearTimeout(s.timer);
  s.timer = setTimeout(() => { flushMemberNotice(planId); }, MEMBER_NOTICE_DELAY);
  if (s.timer.unref) s.timer.unref();
}
async function flushMemberNotice(planId) {
  const key = String(planId);
  const s = _memberNotice.get(key);
  if (!s) return null;
  if (s.timer) clearTimeout(s.timer);
  _memberNotice.delete(key);
  const parts = [];
  if (s.adds.size)     parts.push(`加入：${[...s.adds].join('、')}`);
  if (s.removes.size)  parts.push(`移除：${[...s.removes].join('、')}`);
  if (s.restores.size) parts.push(`恢复：${[...s.restores].join('、')}`);
  if (!parts.length) return null;
  const shiftDate = db.prepare('SELECT shift_date FROM monthly_training_plans WHERE id=?').get(planId)?.shift_date || '';
  const nowTime = new Date().toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' });
  const members = getPlanMemberNames(planId).join('、');
  const lines = [
    `${nowTime}  ${s.actorName || '管理员'}`,
    `${fmtDate(shiftDate)} 培训人员调整`,
    parts.join('\n'),
    members ? `\n当日培训人员：${members}` : '',
  ].filter(Boolean);
  const text = lines.join('\n');
  await sendGroupPush(text);
  return text;
}

module.exports = { generateMagicToken, formatTrainingLines, sendGroupPush, sendToChannel, GROUP_CHANNELS, fmtDate, getPlanMemberNames, sendDingTalkCard, isPushDisabled: pushDisabled, queueMemberNotice, flushMemberNotice };
