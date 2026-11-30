# 培训系统 开发文档

> 这份文档面向开发者或 AI 协作者，描述系统的全貌、架构、核心逻辑和迭代历史。  
> 读完此文档，任何人（或模型）都应能独立理解项目并继续维护。

---

## 一、项目背景

**武汉地铁5号线乘务工班组业务考核系统**，内部简称"培训系统"或"peixun"。

使用场景：班组内部（约20人规模），每套班由管理员指定抽问题目，乘务员通过手机答题（语音或文字），系统 AI 评分，答题结果实时推送钉钉群。管理员可在后台查看答题情况、题库、排行榜。

访问地址：`https://peixun.zealerhan.cn`（Nginx 反代，本机 `localhost:3000`）

---

## 二、技术栈

| 层 | 技术 |
|----|------|
| 前端 | React 18 + Vite（单文件 `App.jsx`，约7000行） |
| 后端 | Node.js + Express（单文件 `server/index.js`） |
| 数据库 | SQLite（`better-sqlite3`，文件位于 `data/quiz.db`） |
| 实时语音 | DashScope WebSocket（Paraformer-realtime-v2） |
| AI 评分 | DashScope HTTP API（qwen-plus） |
| 推送 | 钉钉 Webhook（加签模式） |
| 构建 | `npm run build` → `dist/`，由 Express 静态托管 |

前端构建产物（`dist/`）已提交到 git，部署时无需单独构建步骤，直接 `node server/index.js` 即可。

---

## 三、目录结构

```
peixun/
├── app/
│   ├── src/App.jsx          # 全部前端代码（React）
│   ├── server/index.js      # 全部后端代码（Express + WS）
│   ├── data/quiz.db         # SQLite 数据库（不进 git）
│   ├── dist/                # Vite 构建产物（已提交，方便部署）
│   ├── uploads/             # 上传的图片/文件
│   ├── .env                 # 环境变量（不进 git）
│   └── package.json
├── DEV.md                   # 本文档
└── README.md                # 面向用户的操作指南
```

---

## 四、环境变量（.env）

```env
PORT=3000
ADMIN_PASSWORD=...          # 管理员登录密码

# DashScope（阿里云）——语音识别 + AI评分共用同一个 key
DASHSCOPE_API_KEY=sk-...

# 阿里云 NLS（已废弃，迁移到 Paraformer 后不再使用）
ALI_APPKEY=...
ALI_AK_ID=...
ALI_AK_SEC=...

# 钉钉推送（主群：四组一班抽问通知）
DINGTALK_WEBHOOK=https://oapi.dingtalk.com/robot/send?access_token=...
DINGTALK_SECRET=SEC...

# 钉钉推送（四组办事群：无抽问提醒）
DINGTALK_GROUP_WEBHOOK=...
DINGTALK_GROUP_SECRET=...

PUBLIC_URL=https://peixun.zealerhan.cn  # 推送消息中的答题链接
```

---

## 五、数据库核心表

### 业务主表

| 表 | 作用 |
|----|------|
| `staff` | 乘务员名册，字段：`id`, `name`, `real_name`, `is_exempt`（免考）, `is_cp`（车峰）, `is_instructor`（教员）, `is_leader`（班长）, `is_tester`（测试账号） |
| `cycles` | 轮班周期，每个周期对应一套班（白班+夜班+早班），`cycle_id` 格式 `cycle_YYYY-MM-DD`（以早班日期命名） |
| `shift_calendar` | 日期→班次映射表，`shift` 值：`白班`/`夜班`/`早班`/`休` |
| `sessions` | 答题会话，每人每周期一条，`completed=1` 表示完成 |
| `answers` | 具体答题记录，每题一条，含 AI 评分结果 |
| `questions` | 题库题目，`category` 分：`故障处置`/`应急处置`/`安全事件`/`隐患排查` |
| `question_banks` | 题库分组，`q_type` 区分类型 |
| `settings` | key-value 配置，包含 `pinned_questions`（抽问设置）、`exam_mode`、`shift_label` 等 |

### 培训相关表（v3 新增）

| 表 | 作用 |
|----|------|
| `monthly_training_plans` | 月度培训计划（每行一场培训） |
| `training_attendance` | 培训签到记录 |
| `training_groups` | 培训小组 |
| `training_year_plan` | 年度培训计划（JSON 结构） |

---

## 六、班次周期系统（核心业务逻辑）

### 周期规则

- 4天一个轮班：**白班 → 夜班 → 早班 → 休**
- 一个"周期"（cycle）= 一套班，以**早班日期**作为 `cycle_id`（`cycle_YYYY-MM-DD`）
- 答题截止时间：早班当天 **09:30**
- `shift_calendar` 表记录每天的班次，`getCurrentCycle()` 函数根据今天是哪个班次推算出当前周期

### 抽问设置（`settings.pinned_questions`，JSON）

```json
{
  "ids": [101, 205],          // 手动指定的题目 ID 列表
  "mode": "manual",           // "manual" | "random" | "emergency"
  "scope": "shift",           // "shift"（本套班）| "today"（今天）
  "bank_id": 3,               // random 模式：单题库随机
  "bank_ids": [3, 5],         // random 模式：多题库随机
  "pin_counts": {"3": 2},     // random 模式：各题库抽几题
  "created_date": "2026-05-27" // 设置日期，用于判断是否属于当前周期
}
```

- `scope=shift`：本套班有效（白班+夜班+早班），默认值
- `scope=today`：仅当天有效，特殊情况（如早班想单独出题）用此选项
- `mode=emergency`：应急模式，从应急/故障处置题库随机抽

---

## 七、语音识别（WebSocket）

### 当前方案：DashScope Paraformer-realtime-v2

- **连接地址**：`wss://dashscope.aliyuncs.com/api-ws/v1/inference/`
- **鉴权**：HTTP Header `Authorization: bearer $DASHSCOPE_API_KEY`
- **协议**：
  - 客户端（服务端代理）→ 服务：`run-task`（启动），binary PCM 帧（音频），`finish-task`（停止）
  - 服务 → 客户端：`task-started`，`result-generated`（含 `sentence_end: bool`），`task-finished`，`task-failed`
- **参数**：`format: pcm`, `sample_rate: 16000`, `sentence_silence_duration: 800`（ms）
- **超时保障**：服务端收到 `stop` 后启动 5s stopTimer，若 `task-finished` 未到则强制返回已有内容

### 前端↔服务端代理协议（`/ws/ali-asr`，路径名历史遗留未改）

| 方向 | 消息 |
|------|------|
| 前端 → 服务 | 二进制 PCM 帧（录音数据）|
| 前端 → 服务 | `{type: 'stop'}` JSON（录音结束）|
| 服务 → 前端 | `{type: 'partial', text: '...'}` 中间结果 |
| 服务 → 前端 | `{type: 'final', text: '...'}` 最终结果 |
| 服务 → 前端 | `{type: 'error', text: '...'}` 识别失败 |

### 超时机制（历史演进）

| 时期 | 客户端 timeout | 服务端 stopTimer | 问题 |
|------|---------------|-----------------|------|
| 早期 | 无 | 无 | 偶发死锁（识别不返回） |
| 中期 | 15s | 10s | 15s > 10s，服务先超时但客户端仍等，UI 无反馈 |
| 当前 | 8s | 5s | 服务端5s先触发 → 客户端8s前已收到 final，避免竞态 |

### 历史方案（已废弃）

- **阿里云 NLS SpeechTranscriber**：需要 AK_ID+AK_SEC 换 token（约24h有效期），token 刷新本身是一个故障点。2026-05-27 迁移至 Paraformer，删除了 `getCachedAliToken` 相关约50行代码。
- **讯飞 IAT**：服务端有 `/ws/iat` handler（`wssXunfei`），从未正式启用，XFYUN 的 key 在 .env 里但标记为"你的AppID"。

---

## 八、AI 评分

- **模型**：`qwen-plus`（DashScope HTTP API，同一个 `DASHSCOPE_API_KEY`）
- **接口**：`POST https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions`
- **评分方式**：将题目参考答案、关键词、学员回答拼成 prompt，返回 JSON `{score, level, summary, correct_points, missing_points, suggestion}`
- **降级**：若 DashScope 不可用，回退到关键词匹配模式（服务启动时打印 `AI评分: ⚠ 关键词模式`）

---

## 九、钉钉推送

### 两个 Webhook

| 变量 | 群 | 用途 |
|------|----|------|
| `DINGTALK_WEBHOOK` + `DINGTALK_SECRET` | 主通知群 | 每套班开始时推送抽问内容+截止时间 |
| `DINGTALK_GROUP_WEBHOOK` + `DINGTALK_GROUP_SECRET` | 四组办事群 | 无抽问内容时"狗蛋"提醒 |

### 自动提醒逻辑（server 内 setInterval，每分钟检查）

- **白班 11:00**：若当天是白班且未设置本套班抽问 → 推送提醒到四组办事群
- **夜班 17:30**：若当天是夜班且未设置本套班抽问 → 推送提醒到四组办事群
- 判断"是否已设置"：`hasActiveShiftQuiz()` 检查 `pinned_questions` 的 `scope`、`created_date`、是否有内容

### 推送内容格式（`/api/notify-start`）

```
📋 本套班抽问 | 白班 5月27日

📌 题目内容：
  题池：3题应急，2题隐患排查，随机抽3题
  （或列出具体题目编号和文字）

⏰ 截止时间：5月29日 09:30前
🔗 答题入口：https://peixun.zealerhan.cn
```

---

## 十、计分规则

- 基础分：每题有分值（`questions.difficulty` 决定），答对得分
- 速度加分：答题耗时越短，额外加分
- 总分 = 基础分 + 速度加分
- `sessions` 表中：`base_points`（基础）, `bonus_points`（速度），`total_points` = 二者之和
- 排行榜：同周期内按 `total_points` 降序，并列时按 `created_at` 先后排

---

## 十一、迭代历史

### v1-v2（2025年底）
- 系统初建，基本答题流程，关键词评分
- 目录名 `quiz-v3`

### 2026年3月初（b918793）
- 语音评分上线（接入讯飞星火）
- 语音流式输出：最初实时显示识别文字（体验差），后改为波浪动画遮盖中间过程，仅展示最终结果
- `max_sentence_silence` 调整历史：500ms（切断太快）→ 800ms（当前值）

### 2026年3月底（d9bec79）
- 车峰（`is_cp`）标签
- 手动选题支持跨题库混选
- AI 出题功能（管理员上传文档，AI 提取题目）
- 计分体系重构

### 2026年4月（d9dcded）
- 项目目录从 `quiz-v3` 重命名为 `app`
- 培训模块全面上线：签到、小组、年度计划
- 切屏检测（答题中切换 tab 记录次数）
- 答题结束拍照上传头像

### 2026年5月上旬（fe87641）
- **题目明牌**：任务中心显示具体抽问题目（手动模式列题目全文；随机模式显示类别分布）
- **题库搜索**：管理员后台题库卡片内加全局搜索框
- **默认本套班**：抽问范围默认改为 `scope=shift`（原为 `today`），同时调整按钮顺序
- **钉钉推送优化**：增加截止时间（09:30）、显示题目明细
- **无抽问自动提醒**：白班11:00 / 夜班17:30 检测，推送"狗蛋"提醒到四组办事群
- **识别超时 UI**：超时从无提示改为显示 ⚠️ 红色错误文字，引导重试
- **服务端 stopTimer**：10s → 5s，配合客户端 8s 形成正确的超时层级
- **语音迁移**：阿里云 NLS → DashScope Paraformer-realtime-v2，删除 token 刷新逻辑

### 2026年5月27日（当前版本）
- **培训确认着色**：日程卡成员名字实时着色（绿=教员已确认，红=未确认），`buildPlanResponse` 追加批量查询 `training_evaluations`，前端零额外请求
- **重复答题 bug 修复**：`/api/session/start` 的 `alreadyDone` 检查去掉 `q_count>=3` 条件，改为只要有 `completed=1` 的 session 即拦截，防止已完成后再次创建 session 覆盖成绩
- **Cloudflare Tunnel 修复**：`peixun.zealerhan.cn` 的 DNS CNAME 从失效隧道 `44fe9512` 改指向活跃隧道 `a203663e`，更新 `zealerhan.yml` 中 `host-gateway` → `localhost`

---

## 十二、已知注意事项

1. **单文件架构**：`App.jsx`（前端）和 `server/index.js`（后端）都是 6000-7000 行的单文件。优点是改动定位直接，缺点是需要 AI 辅助时要明确指定行号范围。

2. **重启命令**：端口 3000 若被占用，用 `lsof -ti :3000 | xargs kill -9`。cloudflared 用 `launchctl kickstart -k gui/$(id -u)/com.cloudflare.cloudflared`。

3. **构建后才生效**：前端改完要 `npm run build`，否则浏览器看到的是旧版。

4. **quiz.db 不进 git**：数据库文件在 `.gitignore` 里。线上数据库只在服务器本地。

5. **`/ws/ali-asr` 路径未改**：迁移 Paraformer 后，WebSocket 路由路径名历史遗留仍是 `/ws/ali-asr`，实际后端已连接 DashScope，前端无需改动。

6. **讯飞 IAT 残留**：`wssXunfei` handler 在 `server/index.js` 底部，未使用，保留未删。

7. **`cycle_id` 命名规则**：以早班日期命名，例如白班 5月27日、夜班 5月28日、早班 5月29日，对应的 `cycle_id = cycle_2026-05-29`。查历史数据时注意这个偏移。

8. **Cloudflare Tunnel 双配置**：两个隧道配置文件并存。`config.yml`（隧道 `a203663e`）由 launchd 服务管理，是当前活跃隧道，覆盖所有域名。`zealerhan.yml`（隧道 `44fe9512`）为旧 Docker 配置，已失效。DNS 应全部指向 `a203663e.cfargotunnel.com`。

9. **重复答题防护**：`/api/session/start` 的 `alreadyDone` 检查不依赖 `q_count`，只要当前周期有 `completed=1` 且未删除的正式 session，就拒绝新建。唯一重置途径是管理员操作。

---

## 十三、2026-11-29 勘误与事故复盘

本节的每一条都来自实际踩过的坑，不是推测。原文档第十二节多处已过期（仍描述 Mac + cloudflared 部署），以本节为准。

### 13.1 生产环境已迁到飞牛 NAS（原文档描述作废）

原文档说「线上数据库只在服务器本地」「Cloudflare Tunnel 双配置」——**已经不适用**。

- 生产：飞牛 NAS `192.168.100.20`，容器名 `peixun`，目录 `/vol2/docker/peixun`
- 公网：`peixun.zealerhan.cn` 经隧道回源 `192.168.100.20:13000`
- Mac 已停并摘除 LaunchAgents，**降为备份，不要再在 Mac 上改线上数据**
- 巡检：容器 `quiz-monitor`（自写调度器，容器内 cron 会静默失败）

**改代码铁律**：容器只挂载 `data`/`logs`，代码是 `COPY` 进镜像。
```
改宿主机 → docker compose build peixun → docker compose up -d peixun
```
`docker restart` **无效**。验证靠 `md5sum` 比对宿主机与容器内文件。

**改数据不需要重建镜像**，脚本要 `docker cp` 到 `/app` 下再执行；放 `/tmp` 会 require 不到模块。容器内无 `sqlite3`/`curl`/`ps`，用 `python3`。

### 13.2 飞牛 git pull 必须带代理

飞牛上 mihomo 监听 7890，但 git 不自动走。不带代理会卡 134 秒后报 `Failed to connect to github.com port 443`。

```bash
env https_proxy=http://127.0.0.1:7890 http_proxy=http://127.0.0.1:7890 git pull --ff-only
```

Mac 侧推送用 `scripts/push-github.sh`（读 `~/.hermes/.env` 的 GITHUB_TOKEN，走系统代理，实测 2 秒）。**不要清空代理**——清空后反而卡在低速超时。

### 13.3 check_deps.py 的两个盲区（2026-11-29 补了第一个）

**盲区一：全大写常量**（已修，bf65d10）
原逻辑只扫 `<大写开头` 组件和 `小写开头(` 函数调用，`CIRCLE_NUMS` 这类常量两边都不沾。现补了第三条判据：形如 `XXX_YYY`（≥2 个大写段带下划线）且既未本文件定义也未 import 的，报出。

**盲区二：注释和字符串里的名字**（未修，已知误报）
会把 `"drop-shadow(...)"` 里的 `shadow`、注释里提到的 `computeLeavePending()`、`console.log(componentDidCatch)` 都当成未定义依赖。
所以 **退出码 1 不等于代码有问题，必须逐条人工核对**。当前 7 处全是误报。

**这个工具的定位**：辅助排查，不是门禁。别把它接进 CI 当硬性检查。

### 13.4 前端分包漏了 2 个（2026-11-29 已补）

2026-11-29 改 lazy 时只包了 9 个页面，漏了 `LeaveScreen`(751 行) 和 `WallScreen`(310 行)：
- 二者仍是静态 `import`，代码打进主包
- `WallScreen` 因 `SHOW_WALL=false` **永远不渲染**，纯粹白下载

补上后主包 **183K → 161.5K（gzip 52.09K）**，chunk 数 12 → 15。

**改 App.jsx 分包时注意**：`lazy` 组件**必须**用 `<Suspense>` 包裹，否则切换页面会白屏崩溃。这是易漏点。

### 13.5 TTS 从来没配过（2026-11-29 已换成 DashScope）

`/api/tts` 原实现依赖讯飞 `XFYUN_APP_ID`/`API_KEY`/`API_SECRET`，**这三个环境变量从未配置过**，接口一直返回 500 `{"error":"讯飞未配置"}`。
前端 `speak()` 用 `.catch(()=>{})` 吞掉错误，所以表现是「朗读功能一直不响，但没有任何报错」。

现改为 DashScope CosyVoice：
- WebSocket `wss://dashscope.aliyuncs.com/api-ws/v1/inference`
- 模型 `cosyvoice-v3-flash`，音色 `longanyang`（实测可用；不传 voice 会 `Invalid voice, SetVoice failed`）
- 协议：`run-task` → 等 `task-started` → `continue-task`（间隔 300ms）→ `finish-task`
- 复用已有的 `DASHSCOPE_API_KEY`，零新增账号

**启动日志已改**：原来打印「AI评分: ⚠ 未配置讯飞」是误导（AI 评分走 DeepSeek，跟讯飞无关）。现分别显示 AI评分 / 语音识别 / 语音合成 三项真实状态。

### 13.6 答题链路测试（2026-11-29 新建）

```
npm test              日常纯函数测试（100 用例，Mac 可跑）
npm run test:quiz     QuizFeedback 渲染测试（9 用例，Mac 可跑）
npm run test:all      两者都跑
npm run test:fnas     容器内全量（132 用例，含依赖 better-sqlite3 的）
```

`test/quizFeedback.render.test.jsx` 是**唯一能拦住「组件用了不存在的变量」这类错误的测试**——它真的把组件用 `renderToString` 渲染出来。语法检查、build、部署、health check 全都拦不住这种错。

**Mac 上 `better-sqlite3` 二进制失效**，所以 `test/helpers.test.js` 在 Mac 跑不了，只在飞牛容器内跑。

### 13.7 dist 在 git 里，合并会回退构建产物

`dist/` 已进 git。合并分支时 git 会覆盖 dist，可能把**修复前的旧 chunk** 带回线上。

**每次部署前必须重新 `npm run build`**，并核对主包引用的 `QuizScreen-*.js` 含圈号 `①②③④⑤⑥⑦⑧⑨⑩`（验证 CIRCLE_NUMS 修复在位）。**不能相信仓库里的 dist。**

### 13.8 修了的两处事务（2026-11-29）

**`week-batch/report`**（leave.js）：标记批次「已报车场组」+ 推进休假记录状态，原来分两步。若①成功②失败 → 批次表显示已报、教员不会重报，休假记录永远卡在 `locked`。

**`session/start`**（quiz.js）：作废旧空壳 session + 建新 session，原来分两步。若①成功②失败 → 这人既没有新 session 也没了旧 session，重进答题直接报错，库里查不到残留，管理员不知道重置谁。**这处在答题入口，影响面最大。**

都改用 `db.transaction(() => {...})()`。

**故意不进事务的**：`session/start` 里的 `INSERT login_devices`（答题设备留痕）。原注释写明「只记录，不拦——记录失败也不能影响答题」，留痕失败不该连累答题。

剩余 17 处多步写入无事务（题库管理、培训计划、留言墙），都在管理端，失败有明确报错能重试，暂不处理。

### 13.9 备份机制（2026-11-26 建，三层）

```
① /vol2 生产库
② /vol1/backups/peixun     另一块物理盘，每天 03:00，cron 跑
③ 115 网盘 115:/nas/peixun-backup/   异地
```

脚本 `/vol2/docker/peixun/backup-db.sh`（**宿主机路径，不在 app/ 下**）。
用 `.backup()` 而非 `cp`——库是 WAL 模式，`cp` 副本会缺数据（实测 answers 少 3 条、新表整个丢失）。
校验：文件能打开 + 表数量对 + `answers`/`leave_records`/`staff` 行数 > 0，任一不过就拒绝保留。

**恢复演练结论（2026-11-29 实测）**：异地备份完整性 ok、35 表 34 索引、外键违规 0、孤儿 answer 0，可正常恢复。

### 13.10 其他零碎

- **`leave_batches.week_key` 有唯一索引**，事务里先查后写是安全的
- **`staff` 表没有 `role` 字段**，用 `is_exempt`/`is_tester`/`is_cp`/`on_leave`。写 SQL 时别猜
- **`answers` 表计数**才能区分「空壳 session」和「真中断」，不能用 `sessions.q_count`（只在交卷时写入）
- **56 条孤儿 session**：全是 2026-03-20/21 上线初期的测试数据（名字是「啥的」「1234」「1111」），`completed=0`，无业务价值也无引用。留着还原早期状态，不影响性能

## 十四、2026-11-30 休假模块治理

### 14.1 leave.js 拆分前后

| | 拆分前 | 拆分后 |
|---|---|---|
| `server/routes/leave.js` | 2517 行 | 20 行（转发层） |
| `server/leave/common.js` | — | 636 行（公共工具） |
| `route-apply.js` | — | 637 行（11 路由） |
| `route-relief.js` | — | 629 行（6 路由） |
| `route-notify.js` | — | 419 行（4 路由） |
| `route-quota.js` | — | 394 行（9 路由） |
| `route-shift.js` | — | 141 行（2 路由） |

`routes/leave.js` 保留为转发层（`module.exports = require('../leave')`），
**`server/index.js` 的挂载点不用改**。

### 14.2 ⚠ 基准快照必须存持久目录，不能放 /tmp

**这是我实际踩的坑（2026-11-30）。**

`scripts/verify-split.js` 的用法是 `snapshot` 存基准 → 拆分 → `compare` 比对。
我把基准存在容器内的 `/tmp/baseline.json`，结果**容器一重建（`docker compose up -d`）
`/tmp` 就清空了**，而那时生产已经是拆分后的版本，**再也生成不出拆分前的基准**。

后果：最后那次「部署后验证」只能改用其他方式（路由数量核对 + 接口实测 + 全量测试），
**做不到逐字节比对**。

**正确做法**：`data/` 是唯一挂载到宿主机的卷，基准往那儿放：

```bash
docker exec -w /app peixun node /tmp/vs.js snapshot /app/data/split-baseline.json
```

比对完记得删掉，别一直留在生产数据目录里。

### 14.3 verify-split.js 自己的 bug：路由要递归展开

**同样实际踩到。** 拆成子 router 之后，父 `router.stack` 里只有 `use()` 挂的中间件，
真正的路由藏在 `layer.handle.stack` 里。第一版只遍历 `router.stack`，于是报
「丢失全部 32 个路由」——**差点让我以为代码拆坏了**。

必须递归：

```js
function flatten(stack) {
  const out = [];
  for (const layer of stack || []) {
    if (layer.route) {
      for (const m of Object.keys(layer.route.methods || {}))
        out.push({ method: m.toUpperCase(), path: layer.route.path });
    } else if (layer.handle && Array.isArray(layer.handle.stack)) {
      out.push(...flatten(layer.handle.stack));
    }
  }
  return out;
}
```

**教训**：验证工具本身也要验证。它报「全丢」的时候，先怀疑工具。

### 14.4 静态扫描测试要跟着拆分改，且必须证明不是空转

`test/leaveTransaction.test.js` 原来是 `readFileSync(routes/leave.js)` 做正则扫描。
拆分后那文件只剩 20 行转发层 → **7 个用例假失败**。

改成拼接读取 `server/leave/` 下全部文件（`readAllSource()`）。

改完做了反向验证：故意把 `route-apply.js` 里 apply 的事务去掉，测试确实报
**「apply 里没有事务」**，确认不是因为没有匹配到代码而空绿。

> 这是本项目反复出现的模式：**任何「检查类」代码，都要故意改坏一次证明它会红。**
> 之前 `hookOrder.test.js` 第一版也是安慰剂（遇未定义变量 `continue` 跳过）。

### 14.5 这轮补的 8 处事务（leave.js）

| 接口 | 原来 | 风险 |
|---|---|---|
| `POST /api/leave/apply` | 查重 → 查余额 → INSERT 三步独立 | **最严重**：集中申报时两人同时报 → 同一人两条重叠记录 / 余额扣成负数 |
| `PATCH /api/leave/:id` | 冲突检测和 UPDATE 分开 | 两个管理员同时改 → 改出重叠 |
| `POST /api/leave/supplement` | 记录 + admin_logs 分开 | 假补录无日志 / 幽灵日志 |
| `DELETE /api/leave/:id` | 删除 + admin_logs 分开 | 记录没了查不到谁删的 |
| `PATCH /api/leave/:id/note` | 更新 + admin_logs 分开 | 同上 |
| `POST /api/leave/rights` | 查重→INSERT→更新 expires_on→日志，四步 | 权益录两份 → 额度算两遍 |
| `PATCH/DELETE /api/leave/rights/:id` | 更新 + 日志分开 | 半成功 |

**`relief-done` 是单条 UPDATE，不需要事务，没动。**

### 14.6 ⚠ writeAdminLog 不能吞错

原实现是 `try-catch + console.warn`，注释写「日志失败不影响主流程」。
**加了事务之后这变成 bug**：事务里 admin_logs 写失败被 catch 吞掉 →
事务回调正常结束 → 业务数据提交了、日志没了 → **事务等于白加**。

现在改成让异常正常抛出。取舍：`admin_logs` 是审计底线，
**宁可有记录失败可重来，不要留无法追溯的数据**。

> 通用规则：**事务里调用的任何函数都不能自己 catch 吞错**，
> 否则回滚信号传不上去。加事务时要顺着调用链查一遍有没有 catch。

### 14.7 拆分的验证手段（下次照做）

```bash
# 1. 拆分前存基准（⚠ 存 data/ 不是 /tmp）
docker exec -w /app peixun node /tmp/vs.js snapshot /app/data/split-baseline.json

# 2. 拆分

# 3. 比对：路由清单 + 函数返回值 + 接口响应，三者都要一致
docker exec -w /app peixun node /tmp/vs.js compare /app/data/split-baseline.json

# 4. 部署后再比一次（用 git 拉下来的版本，不是临时推的）

# 5. 清理基准
```

比对覆盖三层：**路由清单**（漏了就 404）、**公共函数返回值**（逻辑变了）、
**接口真实响应**（日期字段归一化后逐字节比）。

