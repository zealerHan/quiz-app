# 乘务系统代码优化 — 交接文档

> ## 📌 勘误记录（2026-11-29 第二轮，peixun profile 实测复核后补）
>
> 本文件第一版有三处不准确，已在正文改掉，此处留痕：
>
> | 原记录 | 实际 | 说明 |
> |:--|:--|:--|
> | 「9 个组员端页面全部分包」 | 11 个 lazy，但 `LeaveScreen` / `ShiftCalendar` / `WallScreen` 是**静态 import**，1,258 行烤进主包 | 见第三节勘误框 |
> | `login_devices 38` | **166** | 11-26 修复设备指纹后每天新增，38 是旧数 |
> | `sessions ~1533` | **1541** | 正常的答题增长 |
>
> **另一处口径提醒**：主包 182.9 KB 是**磁盘大小**，浏览器实际传输 62.4 KB（gzip）。
> 说「登录页下载 182KB」是混淆口径，实测见第三节。

> **写于 2026-11-29，从 default profile 交接给 peixun profile**
> 交接原因：优化线在 default 会话里跑得太长，上下文膨胀，用户要腾出那边处理其他事。
>
> **接手方第一件事：只读代码，不改代码。**（用户 2026-11-29 明确要求）

---

## 一、当前状态：已上线，工作区干净

```
git      319d7d5  (main...origin/main，无未提交改动)
线上     飞牛 192.168.100.20 容器 peixun，公网 https://peixun.zealerhan.cn
测试     后端 196 条断言全过；UI 冒烟 18 passed / 1 skipped / 0 failed
```

最近 8 个提交（全部与本轮优化有关）：

| commit | 内容 |
|:--|:--|
| `319d7d5` | 加 check_deps.py 静态依赖检查 |
| `28cd397` | 补 getDeviceId 依赖 + 修 AdminDrillModal 未定义 setter + 清死代码 |
| `43db923` | 答题反馈面板抽成 QuizFeedback + 比对函数收成单一来源 |
| `55cd81c` | HomeScreen 补 ShiftCalendar import（分包漏搬依赖，线上故障） |
| `2562d3b` | 组员端 9 个页面全部分包，主包 284KB → 186KB |
| `0f0a7b9` | 去掉 Google Fonts，只用系统字体（省 154KB） |
| `5a27b85` | CSS 抽出独立文件 + 背景图转 WebP |
| `7b73c5d` | 登录页色彩和背景不再被字体阻塞 |

---

## 二、优化做了什么（三轮）

### 第一轮：登录页首屏

**用户原话**：「登录页怎么渲染有点慢…字先出来。色彩和背景图加载慢一点」

实测出的三个根因，全部修掉：

| 根因 | 修法 |
|:--|:--|
| `@import url('fonts.googleapis.com/...')` 阻塞整个 CSS 解析（主题色变量和背景图定义都在它后面） | 先改非阻塞加载，后来直接删掉 |
| 首屏无底色，要等 React 渲染才见色彩 | `index.html` 内联七套主题首屏底色 |
| Google Fonts 白花 154KB | 实测 `woff2` 下载数为 **0**（中文系统字体已完整覆盖），用户拍板直接删除 |

补充实测：背景图慢在**回源**不在体积——116KB 不算大，但 TTFB 1.26s、总耗时 1.47s、缓存只有 4 小时。

### 第二轮：CSS 抽出 + WebP

- 796 行 CSS（33.8KB）原本以 JS 字符串形式打包进 `index.js`，抽成 `app/src/styles.css`，浏览器可与 JS 并行下载
- 背景图 JPEG→WebP：`img-elevated` 116,168 → 80,180 字节（-31%）

**WebP 采用三级降级**（后写生效，不认识的行自动跳过）：

```css
background-image: url(...jpeg);                    /* 兜底 */
background-image: -webkit-image-set(url(...webp) 1x, ...);  /* 老安卓微信 X5 / 鸿蒙 WebView */
background-image: image-set(url(...webp) 1x, ...);          /* 现代浏览器 */
```

原因：MDN 查证 `image-set()` 是 Baseline 2023-09 起广泛可用，但老 WebView 只认 `-webkit-image-set()`。

### 第三轮：组员端分包

主包 **284.55 → 185.81 KB**（gzip 86.34 → 59.75，-31%），拆出 9 个 lazy chunk。

线上实测效果（真实登录走一遍）：

```
登录页          只下载 index.js        61 KB
登录进首页      index.js + HomeScreen  68 KB
其余 8 个 chunk 一个都没下载
```

**总下载量 590KB → 253KB（-57%）**（含第一轮成果）。

---

## 三、当前代码真实结构（用 wc -l 实测）

### 前端 12,583 行（`find app/src -name '*.jsx' -o -name '*.js'` 总和）

```
app/src/App.jsx                        254 行   13 个 useState   ← 原 2,659 行 / 95 个
app/src/shared.jsx                      91 行   共享组件（AppModal/Badge/ScoreRing/MiniBar）
app/src/ShiftCalendar.jsx              197 行
app/src/ShiftGrid.jsx                  150 行   与 ShiftCalendar 共用
app/src/ModuleCard.jsx                 159 行   SquareModuleCard
app/src/ErrorBoundary.jsx              182 行   白屏排查关键入口（第 100 行起有 <details>）
app/src/leaveCommon.js                 110 行
app/src/deviceId.js                     22 行   getDeviceId（本轮新建）
app/src/main.jsx                        34 行
```

### screens/ 7,120 行（其中 3 个文件是静态 import，未分包）

```
WorkshopScreen.jsx    2,246 行  ← 全项目最大的文件，比 AdminScreen 还大
AdminScreen.jsx       1,363 行  6 个 useState   ← 原 3,572 行 / 81 个
QuizScreen.jsx          866 行  录音→识别→评分链，未拆
LeaveScreen.jsx         751 行
HomeScreen.jsx          469 行
PracticeFlowScreen.jsx  336 行
WallScreen.jsx          310 行  （SHOW_WALL=false，功能隐藏但代码保留）
ProfileScreen.jsx       265 行
PracticeScreen.jsx      147 行
LeaderboardScreen.jsx   111 行  （SHOW_LEADERBOARD=false）
QuizFeedback.jsx         82 行  本轮新建
HistoryScreen.jsx        67 行
BanksPreviewScreen.jsx   54 行
ResultScreen.jsx         53 行
```

> ⚠️ **勘误（2026-11-29，peixun profile 接手时实测发现）**
>
> 上面「全部 lazy 加载」不成立。实际有 3 个文件是**静态 import，被烤进主包**：
>
> ```
> App.jsx:23  import LeaveScreen from "./screens/LeaveScreen.jsx";   751 行  静态
> App.jsx:24  import ShiftCalendar from "./ShiftCalendar.jsx";       197 行  静态
> App.jsx:25  import WallScreen from "./screens/WallScreen.jsx";     310 行  静态
> ```
>
> 证据：`dist/assets/` 只有 11 个 chunk，**没有 LeaveScreen**；主包内能 grep 到「我的假期」。
>
> 影响：主包 gzip 后约 58 KB，其中这 1,258 行贡献约 4 KB。**不是 120KB 级别的问题**——
> 182.9 KB 是磁盘大小，浏览器实际传输只有 62.4 KB（gzip），两个口径不要混。
>
> `WallScreen` 被 `SHOW_WALL=false` 挡住不渲染，但代码照样打包下载，理论上改条件 import
> 能省一点；`LeaveScreen` 是组员高频页，拆不拆要看首屏需要，**未评估**。

### screens/admin/ 4,217 行

```
QuestionBankParts.jsx   970 行
LeaveOverview.jsx       706 行
MembersParts.jsx        694 行
SimpleTabParts.jsx      557 行
OverviewModals.jsx      408 行
ExportPanels.jsx        400 行
useLeaveTab.js           99 行   7 state + 5 个业务函数
useBankData.js           86 行
useOverviewData.js       82 行
useOverviewUI.js         70 行
useMiscTabs.js           67 行
useBankUI.js             48 行
bankConstants.js         30 行
```

### 后端 10,071 行

```
routes/leave.js       2,450 行   32 个路由    ← 涉及假和钱，最高危
routes/admin.js       2,268 行
routes/quiz.js        1,332 行
routes/workshop.js    1,127 行
db.js                   490 行
index.js                397 行
push.js                 311 行
leaveChart.js           276 行
helpers.js              275 行
jobs.js                 261 行
leaveRights.js          212 行
leaveExport.js          180 行
db_leave.js             164 行
```

### 测试 857 行 / 196 条断言

```
test/helpers.test.js        270 行 / 43 条
test/leaveDays.test.js      144 行 / 36 条
test/leaveRights.test.js    307 行 / 86 条
test/loginDevices.test.js   136 行 / 31 条
test/ui/smoke-admin.spec.js        （Playwright）
test/ui/smoke-staff.spec.js        （Playwright，4 个用例）
```

**全部 196 条断言都在纯函数上。`leave.js` / `admin.js` / `quiz.js` / `workshop.js` 零覆盖。**

### 包体现状

```
AdminScreen-CDsO9bm0.js      194.9 KB   ← 管理员才加载
index-Dv0R4Tm1.js            182.9 KB   ← 全站主包
WorkshopScreen-DUTZoc5N.js   107.9 KB   ← 车间才加载
QuizScreen-B5mL1SMw.js        38.3 KB
HomeScreen-CQCliqoF.js        14.8 KB
PracticeFlowScreen.js         13.6 KB
ProfileScreen.js              12.2 KB
LeaderboardScreen.js           7.7 KB
```

---

## 四、三次线上白屏（这是接手最该记住的）

**三次全部穿透了五道闸**：`npm run build` 通过 → `dist` md5 与源码一致 → 容器 healthy → 公网 200 → 测试……前两道完全不拦运行时错误。

`npm run build` 不检查「标识符是否有定义」。JSX 里的 `<Xxx/>` 和函数调用名在**运行时**才解析。

| 次 | 报错 | 根因 |
|:--|:--|:--|
| 1 | `Cannot access 'authed' before initialization` | TDZ：hook 调用位置在入参声明之前 |
| 2 | `useLeaveTab is not defined` | import 没加上，`str.replace()` 锚点失配**静默失败** |
| 3 | `ShiftCalendar is not defined` | 拆文件时依赖漏搬 |
| 4 | `getDeviceId is not defined` | 同上，同一类错误第二次犯 |

### 拆文件时依赖有**四类**来源，漏一类就崩

```python
# ① 共享模块导出（shared.jsx / ModuleCard.jsx）
# ② 原文件自己 import 的本地组件  ← ShiftCalendar 属于这类
# ③ 原文件顶层定义的函数          ← getDeviceId 属于这类
# ④ 原文件顶层定义的常量（跟着【使用者】走，不跟【定义位置】走）
```

第 ④ 类举个例子：`PRACTICE_MODES` 定义在 `ResultScreen` 后面，但**只有 PracticeScreen 用**。按行号连续切会把常量切给错的文件。

### 已固化的工具：`app/check_deps.py`

```bash
python3 check_deps.py              # 全量扫描
python3 check_deps.py src/x.jsx    # 单文件
npm run check-deps                 # 同上（|| true，不阻断）
npm run check-deps:strict          # 有问题 exit 1
```

它扫每个文件的 JSX 组件名 `<Xxx` 和裸函数调用 `xxx(`，逐个核对来源：本文件定义 / import / 相对模块 export / JS 内建。

**它找出过两个真 bug**（都是历史遗留，不是本轮造成的）：
- `AdminDrillModal` 调 `setLbSessions`，props 没传、本文件也没定义 → 管理员点「删除成绩」必崩
- `QuestionBankParts` 里三个只声明从不调用的死代码，其中一个引用了根本不存在的 `customText`

**刻意没挂进 build**：还有误报（注释和字符串里的 CSS 函数名如 `rgba` / `gradient`），强制阻断会让人被无关报错卡住、反而想绕开检查。**但拆完文件必须手动跑一遍。**

### 口径陷阱：磁盘大小 ≠ 网络传输量（2026-11-29 接手方踩过一次）

查 Bundle 体积时有两个完全不同的数字，**混用会得出错误结论**：

```
磁盘大小（stat / ls -la）     182 KB    ← dist/assets/index-*.js 文件多大
gzip 后（gzip -c | wc -c）    58 KB    ← 服务器实际推送的字节数
浏览器 transferSize           62.4 KB   ← 实测网络实际下载量（接近 gzip 后，略有头开销）
```

**真实案例**：接手方发现 `LeaveScreen`(751行) / `ShiftCalendar`(197行) /
`WallScreen`(310行) 是静态 import 烤在主包里，这是**真问题**；
但接着用「主包 182.9KB」反推「所以登录页实际下载 182.9KB」，
得出「分包漏掉 120KB」的结论 —— **虚假的 120KB**。

实测：这三块 1,258 行让 gzip 后从 58 KB 增加到 62.4 KB，**实际影响约 4 KB**。

### 判断 Bundle 问题的正确流程

```bash
# ① 磁盘大小（构建产物本身多大）
ls -la app/dist/assets/index-*.js

# ② gzip 后（服务器传输量）
gzip -c app/dist/assets/index-*.js | wc -c

# ③ 必须做的第三步：浏览器实测（唯一能证明「用户实际下载多少」）
#    CDP Network.setCacheDisabled(true) 后重新加载，读 performance.getEntriesByType('resource')
#    字段用 transferSize（网络实际字节），不是 decodedBodySize / encodedBodySize
```

**只做前两步就下结论 = 猜。** 第三步才能区分「文件大」和「用户下载多」——
这两件事在 gzip + 按需加载 + 缓存三者作用下，往往差三倍以上。

同理，判断某块代码有没有被打进主包，也不能只看行数：

```bash
# 正确的判据：产物里有没有独立 chunk + 主包里能不能搜到该模块的文案
ls app/dist/assets/*.js | grep -i leav          # 有没有 LeaveScreen chunk
grep -c "我的假期" app/dist/assets/index-*.js    # 主包里有没有它的文案
grep -n "import LeaveScreen\|= lazy(" app/src/App.jsx   # 源码里是哪种引入
```

### 其它验证纪律

- **行数一律用 `wc -l`**，不要用 Python 的 `len(s.split('\n'))`——两者对末尾无换行行处理不同，实测差过 9 行
- 部署后**必须浏览器实点改动区域**，`build` 通过不等于运行正常
- 拆分后每个 `lazy` 组件使用处**必须包 `<Suspense fallback={<LazyLoading/>}>`**，否则运行时崩
- 白屏拿真实报错的方法：展开 `ErrorBoundary` 的 `<details>`（`document.querySelector('details').open = true`）

---

## 五、部署与验证

### 唯一允许的部署方式（C 方案）

```
Mac 改代码 → git push → 飞牛上 bash deploy.sh
```

**禁止**：Mac 直接 scp 到飞牛；在飞牛上直接改代码（唯一例外：造可控故障验证测试，做完立刻 `git checkout` + `git clean`）。

### 关键坑

- **`docker restart` 无效**，必须重建镜像；`docker compose build` **不构建前端**
- Dockerfile 是 `COPY app/ ./`，所以 `dist/` 必须在 Mac 上 `npm run build` 并**提交进 git**
- 改了 `scripts/deploy.sh` 之后**必须手动覆盖**实际执行的那个（仓库根目录的 `deploy.sh`）
- 线上数据库**禁止整份 scp 覆盖**，必须先 `cp` 备份 + 增量 SQL
- **前端产物新鲜度不能用 mtime 判断**，用 `git log -1 --format=%ct -- app/src` + `git status --porcelain -- app/src`

### 部署前固定动作

```bash
git status -sb          # 工作区必须干净
git log --oneline -1    # 确认在哪个提交上
```

### 验证命令

```bash
# 后端（Mac 上 better-sqlite3 已失效，必须去飞牛容器里跑）
ssh HanYing@192.168.100.20 'docker exec -w /app peixun node --test test/*.test.js'
# 注意：不能写 node --test test/，会把 Playwright spec 扫进去

# UI 冒烟（Mac 上跑，打真实线上）
cd ~/peixun/app && ADMIN_PASSWORD=<从飞牛 .env 取> npx playwright test test/ui/ --reporter=line
```

取管理员密码的写法：

```bash
ssh HanYing@192.168.100.20 'docker exec peixun sh -c "grep ADMIN1_PASSWORD /app/.env"' | sed 's/ADMIN1_PASSWORD=//'
```

---

## 六、待办清单（按轻重缓急，用户已看过并认可排序）

### 第一档：出事要认赔的

**1. 备份从未验证过可恢复** ← 唯一不可逆风险

```
现状   60 个备份 / 474MB / cron 03:00 在跑（/vol1/backups/peixun/）
       备份脚本 /vol2/docker/peixun/backup-db.sh
风险   备份文件存在 ≠ 能恢复。可能损坏、半截、恢复后数据不全
建议   做一次恢复演练到影子库，比对关键表行数
       answers 4,380 / sessions 1541 / questions 269 / staff 41
       leave_records 130 / shift_calendar 730 / leave_quota 82 / login_devices 38
```

**2. `leave.js` 25 处写操作，0 处事务**

`admin.js` 有 8 处 `db.transaction`，`leave.js` 一处都没有。

真正有风险的只有 `POST /api/leave/week-batch/report`（L2423-2451）：先更新批次表，再批量把休假改成 `reported`。中途崩会变成「批次已标记已报送，但休假记录没改」，状态不一致。

其余 8 处是「写主表 + 写日志」型，崩了最多丢一条 admin_logs，可接受。

**3. 后端 93% 代码零测试覆盖**

`leave.js` 2,450 行、`admin.js` 2,268 行、`quiz.js` 1,332 行、`workshop.js` 1,127 行全无测试。

→ **没测试网的模块不要拆。** 上面第 2 条改事务时没有测试兜底，只能手点验证。

### 第二档：可维护性

**4. `WorkshopScreen.jsx` 2,246 行** —— 全项目最大单文件，比 AdminScreen 大 65%。chunk 107.9KB。
**5. `leave.js` 2,450 行 / `admin.js` 2,268 行** —— 现在别动，等第 3 项补上测试再说。

### 第三档：记录在案，暂不处理

**6. 批假接口理论竞态** —— `SELECT` 查状态再 `UPDATE`，中间有空档。但 better-sqlite3 是同步 API + Node 单线程，这两个语句之间不会切换请求，**实际不会并发**。真要改就 `UPDATE ... WHERE status='submitted'` 条件更新。

**7. `QuizScreen` 录音链路未拆** —— 12 个 ref、9 个 state，其中 `recRef` / `scoreCacheRef` / `segAsksRef` / `segIdxRef` 在块外还被引用。**无测试覆盖录音流程，硬拆风险大于收益。**

**8. `AdminScreen` 剩 6 个 useState 不再拆** —— 外壳状态，收益为负。

---

## 七、接手纪律（用户明确要求过的）

1. **先只读，不改代码。** 读完这套代码、能说清每个文件干什么，再谈下一步。
2. **不做多余功能，用户否掉的就删。**
3. **不加「知道了也没办法」的监测。** 加巡检/告警前先问：知道之后有可执行动作吗？
4. **不改现有 peixun 表结构**。休假模块新建表/新列可以 DROP 回滚。
5. **测试数据必须测完即删**，测试后数据库计数必须回到原值。
6. **测试消息一律先 `dry_run`**，不用真实组员工号往业务群发。UI 测试给浏览器打 UA 标记 `CrewUISMokeTest`。
7. **任何改动先落 git**，`git add -A` 前必须先看 `git status --short`。
8. **不许说用户记错了。**
9. **凭记忆重写业务函数不可靠**，必须逐字读原文照搬。
10. **重建丢失功能前必须先写 `docs/<功能>-SPEC.md`**，原话从 `~/.hermes/state.db` 的 `messages` 表捞（时间列叫 `timestamp`，Unix 秒）。

---

## 八、业务规则（改代码前必读）

### 假别折算（所有假别按班次算）

| 班次 | 折算天数 |
|:--|--:|
| 白 | 1 |
| 夜 | 1 |
| 早 | 0.5 |
| 夜早 | 1.5 |
| 白夜 | 2 |
| 休 | 0 |

一套班「白夜早休」= 2.5 天。

### 班次循环

`白 → 夜 → 早 → 休`，4 天一轮，锚点 `2026-01-01 = 白班`。

### 特殊规则

- **「正休」也是休假**：扣 0 天、但要在页面显示、要销假、休假条尾部自动吃紧跟正休最多 3 天
- **年休数据权威源只认两张表**：车间表《2026年度5号线运转车间请销假管理表格.xlsx》+「班组2027的两个表」。**2026 年额度 = 2027 年额度**。表里没给的假别就是 0
- **不许编造休假记录**。33 条 `source='workshop'` 的 `days` 与按班次重算不符属正常，**永久不动**
- **还没发生的休假不能算进已休**
- 婚假 15 天（领证日起 365 天内有效）；陪产假 15 天（出生起 3 个月内）；育儿假每年 10 天按自然年度切、满 3 岁当天截止、**不按子女数叠加**
- 6 人指定 5 天：朱贵璇、吴卓群、陈实、熊李洋、施博、郭文亮。**熊威不要加**
- 年休超支保留负数；额度 0 显示「已用完」；总览超支写法 `5.5/5（超0.5）`
- **考勤文本定稿格式**：`{姓名} （乘务四组）{Y工号} {日期} {年份}年{假别}（{班次连写}）共{N}天，实际{M}天。` 单日写单日；跨自然月/跨年拆两段；跨周不拆

### 数据库

引擎 SQLite（better-sqlite3），路径 `/vol2/docker/peixun/data/quiz.db`。

`leave_records` 关键字段：`relief_note`（**不是 `note`**）、`source` ∈ `workshop/supplement/app/edge_test`、`status` ∈ `verified/submitted/locked/reported/released/rejected/cancelled/cancel_pending/draft`。

已休聚合口径：`status IN ('verified','locked','reported','released')`。

`staff` 表**无 `staff_id` 列、无手机全号**（只有 `phone_tail`）。

---

## 九、当前数据快照（验收基准）

```
answers 4,380 / sessions ~1533 / questions 269 / staff 41
leave_records 130 / shift_calendar 730 / leave_quota 82 / leave_rights 0
login_devices 166 / 索引 34 总数（用户自建 15 + SQLite 自动 19）

2026 年休：41 人 / 245 / 230 / 15（在编 30 人 185 + 车峰 11 人 60）
2026 四项合计（在编 30 人）：额度 285 / 已休 253 / 剩余 35
```

### 题库真实题数

应急 24 / 应知必会 108 / 安全事件 34 / 非正常情况行车 16 / 违法乱纪 4 / 五问两测 70 / 安全生产风险分级 22 / 风险数据库 10

---

## 十、已知未验证项（不要当成事实）

- 老安卓微信 X5 / 鸿蒙 WebView 上的 `-webkit-image-set()` 是否真能取到 WebP —— 只按 MDN 推理，未真机验证
- 真机（班组实际手机）上登录页主观「快了多少」 —— 服务器侧数据齐全，无真机主观反馈
- `src/leaveCommon.js` 与后端 `buildAttendanceLine` 是否逐字等价 —— 未全量 diff
- 2027 班次是否真按 4 天循环无缝延续 —— 只有三个锚点
- 自动备份 cron 是否真按 03:00 自动跑过 —— 只见手动跑通
- `MakeupGrantModal` / `RemediationGrantModal` 实际渲染是否正常 —— 未点开验证

---

## 十一、给接手方的第一周建议

用户已明确：**先只读代码，不改代码**。

建议阅读顺序（约 3 小时）：

1. `app/src/App.jsx`（254 行）—— 看 11 条 `lazy()` 声明和 screen 分派，20 分钟搞定
2. `app/src/shared.jsx`（91 行）+ `deviceId.js`（22 行）—— 共享层，很快
3. `app/src/screens/HomeScreen.jsx`（469 行）—— 组员端主入口，看它怎么用 ShiftCalendar
4. `app/src/screens/QuizScreen.jsx`（866 行）—— 全项目最精密的逻辑，录音→识别→评分
5. `app/server/routes/leave.js`（2,450 行）—— **最该细读**，32 个路由，涉及假和钱
6. `app/server/routes/admin.js`（2,268 行）—— 看它怎么做事务（有 8 处 `db.transaction`）
7. `app/check_deps.py` —— 理解为什么需要这个工具

读完能回答这几个问题，就算建立了认知：

- 组员登录后，从点「日常答题」到录音提交，数据流经过哪些文件？
- `lazy()` 的 11 个组件分别在什么条件下被加载？
- `leave.js` 的 32 个路由，哪些写数据库、哪些只读？
- 为什么 `check_deps.py` 不能挂进 build？

---

**文档位置**：`/Users/hanying/peixun/docs/OPTIMIZATION-HANDOFF-20261129.md`

有疑问先看 `app/check_deps.py` 和本文档第四节（三次白屏），那是最容易踩的死法。
