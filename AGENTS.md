# AGENTS.md — CopKnowledgeAide 开发规则

本文件是 AI 编码代理在本仓库工作的行为准则。开始任何编码前，先读 `docs/` 下三份文档：

- `docs/research.md` — 需求研究（定位、范围、竞品）
- `docs/PRD.md` — 产品需求文档（功能、页面、验收标准 A1–A19）
- `docs/tech-design.md` — 技术设计（架构、数据模型、算法、里程碑）

文档与代码冲突时以文档为准；需要变更设计时先改文档并告知用户，再改代码。

## 1. 项目速览

- 定位：计算机组成原理（白中英/戴志涛·科学出版社 第六版，第 1–8 章）期末复习刷题 Web 应用。
- 形态：静态前端 SPA（桌面端优先 ≥1280px，并响应式适配手机 / 平板 ≥360px；中文界面，无登录、无学习数据云同步）+ 匿名评论区与可选的每周匿名排行榜 Supabase 后端（Postgres + 私有 Storage + Edge Function，仅存评论区内容与排行榜匿名条目）。
- 技术栈：React 18 + Vite + TypeScript + Tailwind CSS + React Router（HashRouter）+ Zustand（persist）+ react-markdown/KaTeX + Zod + Vitest；评论区后端使用 Supabase Free（`supabase/functions/comments-api` + `supabase/migrations`）。
- 数据：学习数据与本地设置存浏览器 localStorage（key `copknow:v1`，v7 含错题 `reason`/`note`、`activeRetry.filterKey` 与 `settings`：每日目标、排行榜参与开关与昵称）；题库是打包进前端的 JSON（`src/content/bank/ch1..8.json`）；评论区数据与每周排行榜条目存 Supabase（RLS 开启，浏览器只经 Edge Function 访问）；匿名设备标识存 `localStorage` 键 `copknow:comments-device`。
- 智能体助手：讲题为规则版（`core/tutor.ts` 的 `RuleTutorProvider`）；评论区内置规则审核智能体（`supabase/functions/comments-api/rules.mjs`，前端复用做预检、排行榜昵称也复用同一规则）；均不接真实大模型。
- 刷题激励：本地打卡/连续天数/17 个成就徽章全部由 `core/motivation.ts` 从本机学习记录实时派生（不新增落盘字段，`settings` 除外）；每周匿名排行榜默认不参与，复用评论 Edge Function 与安全机制（详见 PRD F12/F13）。
- 复习与错题整理：每日复习队列 / 薄弱章专项由 `core/reviewQueue.ts` 从本机记录实时生成（同日稳定、不落盘题序，仅会话存 `activeRetry`）；错题错误原因与笔记存 `mistakes[questionId].reason/note`（详见 PRD F14/F15）。

## 2. 常用命令

```bash
npm install            # 首次安装依赖
npm run dev            # 启动开发服务器（浏览器实点验证）
npm run build          # 生产构建（输出 dist/，base:'./'）
npm run preview        # 本地预览构建产物
npm run test           # Vitest 单测 + 组件测试（一次性运行）
npm run validate:bank  # 校验题库 JSON + 输出每章题量/题型/难度分布
npm run audit:bank     # 审计 KaTeX 公式/答案引用/提示/占位模板/重复题干
npm run verify         # 依次运行 validate:bank、audit:bank、test、build
npm run dev:comments   # 本地 fake Supabase 评论后端（127.0.0.1:8787，不部署）
npx supabase --version # 评论区部署工具（需登录；迁移 SQL 可在 Supabase SQL Editor 执行）
```

> 评论区生产配置：`VITE_COMMENTS_API_URL`、`VITE_COMMENTS_ANON_KEY` 写入 `.env.local`（不提交）；Supabase Function Secrets 配置 `ADMIN_KEY`（可选 `ALLOWED_ORIGINS`）。未配置 env 时评论页显示未配置提示，不影响其他页面。

## 3. 目录与职责边界

```
docs/        三阶段文档（只随设计变更更新）
raw/         用户提供的原始资料（PPT/真题/作业），只读，禁止修改或删除
scripts/     validate-bank.mjs 等工具脚本
src/content/ chapters.ts / schema.ts / index.ts / friends.ts / bank/ch1..8.json
src/core/    纯函数业务逻辑（grading / assembleExam / examHistory / mistakeBook / searchQuestions / stats / tutor / motivation / reviewQueue / practiceFilter），不 import React 与 store
src/store/   Zustand store（useAppStore.ts）与派生选择器
src/components/ 展示与交互组件（AppShell、QuestionCard、ExplanationPanel、LayeredHint、QuestionRunner 等）
src/pages/   路由页面组件
src/hooks/   选择器 hooks（useChapterStats 等）
src/test/    单测（或与 core 同目录 *.test.ts）
supabase/migrations/                评论与排行榜 Postgres 迁移（表、索引、RLS、私有 bucket）
supabase/functions/comments-api/    评论与排行榜 Edge Function（index.ts / app.mjs / rules.mjs / rules.d.mts）
dev/                                本地调试脚本（fake Supabase/Storage，不进入部署包）
```

- 业务算法只写在 `src/core/`（纯函数、可单测）；组件与页面只负责展示和调用，不得就地实现判分/抽题/统计逻辑。评论区共享规则在 `supabase/functions/comments-api/rules.mjs`，前端通过 `src/core/commentsRules.ts` 复用，不复制词库/限频常量。
- 持久状态的修改只通过 `src/store` 的 actions 完成；组件不直接写 localStorage（唯一例外：`src/lib/commentsDevice.ts` 管理匿名评论设备标识 `copknow:comments-device`）。
- 评论区与排行榜 API 调用集中在 `src/lib/commentsApi.ts`；组件不直接写 Supabase/Storage，不持有 service role key；`ADMIN_KEY` 只在服务端比较，浏览器只通过管理模式输入框临时传给 Function。
- 派生数据（正确率、进度、薄弱章、知识点榜、每日打卡、连续天数、成就、周积分）一律由 `core/stats.ts` / `core/motivation.ts` 从 `answerLog`/`mistakes`/`fillSubmitted`/`subjectiveViewed`/`examRecords` 实时计算，禁止冗余落盘；`settings` 只保存用户偏好（每日目标、排行榜参与开关与昵称）。

## 4. 编码约定

- TypeScript 严格模式；不使用 `any`（确需时写 `unknown` + 窄化）。
- 目录内文件命名：组件/页面 PascalCase；工具与 core 模块 camelCase；常量 UPPER_SNAKE。
- 路由固定为 HashRouter，路由表与 PRD 第 3 节一致；不得新增 PRD 外的导航入口。
- 样式只用 Tailwind 工具类 + 设计令牌（清爽学院风，色值见 tech-design 第 8 节）；不引入第三方 UI 组件库；状态色（绿/红/黄）只用于判分与状态标签。
- 响应式约定（M5）：移动端优先补 `sm:`/`md:`/`lg:` 类；桌面端 ≥1280px 布局保持不变，双栏（评论区、模拟考试答题卡）与横向导航在 `lg`（1024px）恢复，`<lg` 单列 + 汉堡菜单（10 个入口；手机 2 列、`sm` 起 3 列）；宽表格用卡片内横向滚动；`<sm` 隐藏键盘快捷键提示、表单控件保持 16px 防 iOS 缩放；触控按钮不低于约 40px 高。
- 公式与上下标统一用 Markdown + `$...$` / `$$...$$`（KaTeX），题干/解析禁止内嵌原始 HTML；所有渲染走 `MarkdownView`。
- 持久化：key `copknow:v1`（当前数据结构 `version: 7`，含 `subjectiveViewed`、`fillSubmitted`、`activePractice`、`activeRetry`（4 种 `kind`：`mistake-retry` / `favorite-retry` / `daily-review` / `weak-review`，可选 `filterKey`）、错题可选 `reason`/`note`（纯文本 ≤200 字）与 `settings`：`dailyGoal`（10/20/30/50，默认 20）、`leaderboardOptIn`（默认 false）、`leaderboardNickname`（≤12 字符））；任何字段结构变更必须 `version++` 并写 `migrate`；备份导入需兼容旧版（v1–v6），且限制文件 ≤2 MB（按 UTF-8 字节）与集合上限（`answerLog` ≤5000、其余集合 ≤1000），超限在解析前拒绝；`answerLog` 上限 5000 条滚动丢弃最旧。
- 只在系统边界做校验（题库加载、导入数据）；内部调用不写多余防御和 try/catch。
- 不写解释"代码在做什么"的注释；仅保留必要的一句式说明（如非显然约束、口径定义）。UI 文案用中文。
- 不添加 PRD 范围外的功能（评论/排行榜以外的后端、账号、原生移动端 App/小程序、拍照搜题、主观题自动批改、真实 LLM、其他社交等）；P1 项只在 M3 工期允许时做。主观题仅保留「显示参考答案 + 手动错题/收藏」形态。
- 匿名评论区（PRD F11）约定：免登录；每浏览器每天 1 条新帖（设备哈希 + 北京日期唯一约束，客户端 localStorage + 服务端 IP 限频，属软限制）；回复/点赞不占发帖额度但限频；北京时间 00:00 惰性清理，前一日按「赞 + 回复」Top3（同分先发）转精选保留 3 个自然日、最多同时 9 条，保留期可继续点赞/回复；标签限 bug/question/suggestion；一级回复；用户文本一律纯文本渲染，不解析 Markdown/HTML；图片限 PNG/JPEG/WebP、≤1MiB、≤2 张/帖，客户端压缩去 EXIF、服务端严格校验魔数/尺寸/结构/尾部数据，存私有 bucket 经 Function 代理输出；规则审核（服务端强制 + 前端预检）覆盖违法、色情、暴恐、赌博诈骗、毒品、广告隐私、辱骂、刷屏及零宽/分隔变体，拒绝时只返回类别与建议、不回显命中词；3 个不同设备举报自动隐藏；`ADMIN_KEY` 仅服务端 Secret，管理员可隐藏内容恢复/删除；所有非 OPTIONS 接口强制合法 `Origin` 白名单，按 IP 限流（通用 300 次/分与 3000 次/小时、写入 60 次/分与 600 次/小时，过期记录由维护任务清理），站点 `robots.txt` + `noindex` 与接口 `X-Robots-Tag` 禁止爬虫收录；不得放宽这些口径或绕过 RLS/CORS/限频。
- 评论区服务端错误只返回安全错误码，不记录/回传数据库或 Storage 原始错误、设备标识、IP、管理密钥或签名 URL；GET 不写业务状态，清理通过 `POST /maintenance` 与写操作前执行。
- 刷题激励与每周匿名排行榜（PRD F12/F13）约定：有效刷题按北京时间自然日去重（自动判分题作答、填空提交、主观题看答案各计 1 道）；每日目标 10/20/30/50 默认 20；成就纯派生不落盘；排行榜默认不参与（`settings.leaderboardOptIn=false`），仅开启后上报 `{ nickname, score, days, streakDays }`；周周期为北京时间周一 00:00 重置；积分每日封顶 100、周上限 700，`score ≤ days × 100` 且 `days ≤ score`；昵称 2–12 字符且复用 `rules.mjs` 的 `validateText`/`moderateContent`（服务端强制、前端预检）；同设备同周积分只升不降（可改昵称）、每设备每天上报 ≤20 次、`DELETE /leaderboard/me` 退出并删除；`leaderboard_entries` 开启 RLS 且仅 `service_role` 可访问，响应永不返回 `device_hash`/`ip_hash`；旧周由维护任务清理（保留当前周与上一周）；不得放宽这些口径或绕过 RLS/Origin 白名单/限频。
- 每日复习与错题笔记（PRD F14/F15）约定：`/review` 每日 15 题按「错题巩固 → 薄弱章节（≤6）→ 收藏回看（≤3）→ 待练新题 → 稳定随机补齐」去重生成，`/review?mode=weak` 仅在存在薄弱章节时出题且错题优先；题序用北京日期作稳定种子，同一天不变，跨天重算；会话存 `activeRetry`（`kind` 为 `daily-review` / `weak-review`，`filterKey` 为北京日期 / `weak:{北京日期}`），当天刷新恢复；复习答题结果正常计入答题记录、错题本与打卡；`/review` 不新增导航入口，首页快捷入口无数据时置灰。错题原因限定 `concept` / `calculate` / `read` / `memory` / `other`（可选），笔记纯文本 ≤200 字，编辑只经 `setMistakeMeta` 且不改变连对/错误次数/手动标记；错题筛选为章节 + 原因 + 知识点组合，开始重练携带 `chapter` / `reason` / `topic` 参数并写入会话 `filterKey`；`MotivationPage` 保持独立懒加载 chunk，评论与排行榜后端口径不得放宽。
- 练习范围、答题卡与路由懒加载（M7 后续增强）：章节练习设置提供「练习范围」全部题目 / 未做 / 错题 / 收藏，与题型筛选叠加；口径统一走 `core/practiceFilter.ts`（自动判分看 `answerLog`、填空看 `fillSubmitted`、主观题看 `subjectiveViewed`、错题看 `mistakes`、收藏看 `favorites`）。`QuestionRunner` 提供可展开答题卡（当前 / 答对 / 答错 / 已作答 / 已看答案 / 未答状态与跳题），供章节练习、重练与每日复习共用。首页 `HomePage` 同步加载，其余页面与评论区全部 `lazy`，`BankGate` 内用 `Suspense` 兜底；保持 Markdown/KaTeX 独立 chunk，不要重新打回主包。

## 5. 题库与录题规范

- 题目 JSON 必须通过 `src/content/schema.ts` 的 Zod 校验：`id` 形如 `ch{chapterId}-{三位序号}` 且全局唯一；`chapterId` ∈ 1–8；`type` ∈ single/multiple/judge/fill/short/calc；`difficulty` ∈ basic/intermediate/challenge；`topics` ≥1。
- 题型字段联动：自动判分题（single/multiple/judge）`answerDisplay` 必填且与 `answer` 语义一致，`steps` ≥1；single 的 `answer` 是存在的选项 key；multiple 为 ≥2 个不重复 key；judge 为 boolean；fill 必须有 `acceptedAnswers`（≥1，作题库参考答案，不参与自动校验）与 `answerDisplay`、`steps` ≥1，不写 `answer`。主观题 `short`（简答，含名词解释/论述）与 `calc`（计算，含设计/应用/综合）必填 `referenceAnswer`（Markdown 参考答案），不写 `options`/`answer`/`acceptedAnswers`/`answerDisplay`，`steps` 可为空数组；不参与自动判分与模拟组卷。
- 填空 / 主观题交互：填空题提交后不判对错，只列出「你的答案 / 内置答案」与解析，写入 `fillSubmitted` 计入进度，不计正确率、知识点 Top 与薄弱判定，不自动进错题本；填空 / 主观题都可手动「加入/移出错题本」与收藏，错题本显示「手动加入」，重练里点「我已掌握，移出错题本」直接移出。主观题在章节练习/收藏重练/错题重练中提供「显示答案/收起答案」，首次显示答案写入 `subjectiveViewed`。
- 模拟考试包含自动判分题与填空题（主观题不参与组卷）；交卷后仅自动判分题计分并自动收录错题，填空题单列对照内置答案、不计分，已作答填空写入 `fillSubmitted`。
- 解析字段分工：`hint`（思路提示，不剧透答案，可选）/ `steps`（关键步骤，每条一步，非主观题必填、主观题可为空）/ `analysis`（完整解答补充，可选）/ `pitfalls`（易错点数组，可选）；主观题参考答案写在 `referenceAnswer`；原卷无答案、由 AI 推导的题目必须写 `aiDerived: true`，题目卡片会显示「AI 推导答案，仅供参考」。
- 录题来源：优先从 `raw/` 原始资料与用户确认内容整理；当 `raw/` 缺少合适题目（尤其是后续章节与挑战题）时，可按用户授权选用公开的 408 统考真题，在解析中注明“（年份 408 统考第 X 题）”并以其公开参考答案为准；不得凭空编造与教材不符的答案；`raw/` 答案与教材口径冲突时按教材校正并在解析/交付说明中标注；答案有疑问时在交付说明里标出请用户核对。主观题录入 raw 中不依赖插图的题目（名词解释/论述归 `short`，设计/应用/综合计算归 `calc`）；原卷无答案的题目可由 AI 推导答案后录入，但所有此类题目必须 `aiDerived: true`，依赖缺失插图且无法独立作答的题目不录。
- 每次新增/修改 `bank/*.json` 后必须运行 `npm run validate:bank` 与 `npm run test`，并在浏览器抽查公式渲染与判分。
- 知识点（`topics`）命名保持统一措辞，同章同一考点不写多种叫法；每章题量分布输出给用户核对。

## 6. 里程碑与验收对照

| 里程碑 | 内容 | 对应验收 |
|---|---|---|
| M1 基建+题库+章节练习 | 脚手架、设计令牌、schema/校验脚本、示例题、导航、章节练习全流程、即时判分、基础解析展示 | A1、A2、A10（部分） |
| M2 模拟考试+错题本+收藏 | 组卷算法、考试页（倒计时/答题卡/恢复/自动交卷）、结果页、错题本状态机与重练、收藏与重练、首页真实统计 | A4、A5、A6、A7、A8 |
| M3 分层提示+学情报告+打磨 | `TutorProvider` 与 `LayeredHint` 四级揭示、学习报告（章节+知识点+薄弱章）、视觉打磨、清空数据、P1 可选项 | A3、A9、A11 + P1 |
| M4 匿名评论区（追加） | Supabase 迁移 + Edge Function（规则审核/图片/限频/维护/管理员）+ `/comments` 页面、导航入口、发帖/回复/点赞/举报/精选/管理模式 | A14 |
| M5 移动端响应式适配（追加） | 顶部导航折叠菜单；首页/练习/考试/错题本/收藏/报告/搜索/评论区/关于页响应式布局；双栏转单列、宽表格横向滚动、触屏隐藏快捷键提示、小屏表单 16px 字号 | A11（扩展）、A2/A5/A6/A9/A12/A13/A14 移动端宽度 |
| M6 刷题激励 + 每周匿名排行榜（追加） | 本地持久化 v6 设置、`core/motivation.ts`（每日打卡/连续/成就/周积分）、`/motivation` 页面（打卡与成就 + 排行榜）、`leaderboard_entries` 迁移与 `comments-api` 排行榜接口、维护清理旧周、导航第 9 入口 | A15、A16、A10（v6 备份） |
| M7 每日复习 + 错题笔记与原因筛选 + 性能与体验优化（追加） | 本地持久化 v7（错题 `reason`/`note`、`activeRetry.filterKey` 与 4 种 kind）、`core/reviewQueue.ts`（每日 15 题稳定队列与薄弱章专项）、`/review` 页面（不占导航）、首页今日复习与一键专项、错题本原因/笔记/组合筛选与重练参数、`MotivationPage` 懒加载；后续增强：备份导入体积与集合上限、章节练习范围筛选与通用答题卡、全部非首页路由及 Markdown/KaTeX 懒加载 | A2、A10（v7 备份）、A11（扩展）、A17、A18 |

- 不跳里程碑、不提前把后续里程碑的代码塞进当前提交。
- 每个里程碑结束前更新本文件的"当前进度"小节（完成项、提交号、遗留问题）。

## 7. 每步验证清单（必须执行并留下证据）

1. `npm run test` 全绿（判分、组卷、错题状态机、统计口径、激励口径、题库 schema 各有单测）。
2. `npm run validate:bank` 通过，并记录每章题量。
3. `npm run build` 成功，无 TS 报错；关注首包体积（JS gzip 目标 <300KB）。
4. 浏览器实点：启动 `npm run dev`，用内置浏览器真实点击走通主流程与边界（答对/答错、多选少选、填空不判分并对照内置答案、刷新恢复考试、空状态、清空数据）。类型检查和单测通过不等于功能可用。
5. `git status` / `git diff` 自查：无 `node_modules`、`dist`、`.env.local`、调试残留、`raw/` 改动；按里程碑提交，信息格式 `M1: ...` / `M2: ...` / `M3: ...` / `M4: ...`。
6. 向用户汇报时给出：改了什么、验证证据（测试/实点结果）、遗留问题，一段话以内。

## 8. 禁止事项

- 禁止修改或删除 `raw/` 中的原始资料。
- 禁止提交 `node_modules/`、`dist/`、`.env`、`.env.local` 或任何密钥（含 Supabase service role key、`ADMIN_KEY`、数据库密码）。
- 禁止擅自扩大范围（评论以外的后端、账号、云同步、原生移动端 App/小程序、主观题、真实 LLM 接入等）。
- 禁止提交半成品或留 `TODO` 占位功能；未完成就明说未完成。
- 禁止在未告知用户的情况下更改 PRD 验收口径（如错题连对次数、薄弱阈值、默认组卷参数）。
- 禁止用正则/手写解析处理 Markdown/公式，统一走 `MarkdownView` 的插件链。

## 9. 协作约定

- 用户负责产品决策、验收与资料提供；AI 负责实现、测试与文档同步。范围/技术选型的决定以 `docs/` 为准。
- 需要更强模型的任务（复杂跨文件重构、难调交互/动画、性能调优）开始前，先告知用户「本任务建议切换 Kimi-K3.1-Pro」并等待用户手动切换；任务完成后告知可切回默认模型（Qwen4-Max）。
- 沟通与文档统一用中文；先给结论再给依据，改动引用文件路径与行号。

## 10. 当前进度

- 已完成：阶段 1 需求研究、阶段 2 PRD、阶段 3 技术设计、阶段 4 本文件。
- 已完成 **M1**：Vite/React/TS/Tailwind 脚手架与设计令牌、Markdown+KaTeX 渲染、HashRouter 路由壳、Zustand persist 骨架（`copknow:v1`，仅写 `answerLog`）、示例题库 25 题（`src/content/bank/ch1..8.json`，按超星客观题型：单选 9 / 判断 8 / 填空 8，无多选）、`validate:bank` 校验脚本、`core/grading.ts` 判分与单测、首页章节速览、章节列表、章节练习设置（顺序/随机、题型筛选）、逐题即时判分与基础解析、回看上一题恢复作答、练习小结。
  - 验证：`npm run test` 9/9 通过；`npm run validate:bank` 通过；`npm run build` 通过（JS gzip 222.86 kB）；内置浏览器走通第二章全流程（答错单选、答对判断、填空全角+空格归一化判对、上一题恢复、小结与回看/再练）。
  - 提交号：`f6c64e4`。
  - 遗留问题：`/exam`、`/mistakes`、`/favorites`、`/report` 为占位页，分别属于 M2/M3；题库中部分题为依据 `raw/` 复习要点或模拟卷推导整理（ch2-002、ch3-001、ch6-001、ch6-003、ch7-001、ch7-003），待用户核对。
- 已完成 **M2**：模拟考试（`core/assembleExam.ts` 按章节配额最大余数法组卷 + 单测；`/exam` 组卷页默认 20 题/30 分钟、题量不足提示、未交卷恢复/放弃确认；`/exam/:examId` 倒计时与最后 5 分钟提醒、答题卡跳转、作答实时持久化、交卷确认提示未答数、到期自动交卷、刷新恢复；`/exam/:examId/result` 得分/用时/章节正确率/逐题回顾/新增错题提示）；错题本（`core/mistakeBook.ts` 状态机与单测：答错收录、连对 2 次自动移出、再次答错归零；`/mistakes` 章节筛选/移出确认/空状态、`/mistakes/retry` 重练与掌握提示）；收藏（解析区与结果页收藏按钮、`/favorites` 列表/筛选/取消、`/favorites/retry` 重练）；首页学习概览四项真实统计（`core/stats.ts` + 单测）。
  - 验证：`npm run test` 27/27 通过（grading 9 / assembleExam 7 / mistakeBook 8 / stats 3）；`npm run validate:bank` 通过（25 题，未改题库）；`npm run build` 通过（JS gzip 231.58 kB）；内置浏览器走通组卷（不足题量提示、单章抽 3 题）、答题/答题卡/刷新恢复、未答与全答交卷确认、自动交卷落结果页、结果页回顾与收藏、错题重练（答对→归零→连对 2 次掌握移出、移出确认、空状态）、收藏筛选/重练/取消、首页统计与占位路由，控制台无报错；修复考试时长传参（分钟→秒）与自动交卷跳转被重定向覆盖两处问题。
  - 提交号：`211e415`。
  - 遗留问题：`/report` 为占位页（M3）；题库中部分题为依据 `raw/` 复习要点或模拟卷推导整理（ch2-002、ch3-001、ch6-001、ch6-003、ch7-001、ch7-003），待用户核对。
- 已完成 **M3**：规则版助手（`core/tutor.ts` 的 `TutorProvider`/`RuleTutorProvider` + 单测）与 `LayeredHint` 四级折叠（思路提示/关键步骤逐条揭示/完整答案/易错点；答错默认只展思路提示、答对与结果回顾默认展开完整答案，接入解析区/重练/结果页）；题库 25 题补齐 `hint` 思路提示（不改答案与题量）；`core/stats.ts` 扩展章节统计/知识点错误 Top（作答 ≥3 取前 10）/薄弱章节（作答 ≥5 且正确率 <60%）与单测；`/report` 学习报告页（薄弱章节「去加练」、章节维度、知识点错误 Top、清空数据二次确认 + 空状态）；首页薄弱章节摘要与章节卡片学习统计；P1：键盘快捷键（数字/A–D 选项、Enter 提交、←/→ 切题）、考试答题卡标记不确定、错题移出撤销、学习数据 JSON 导出/导入（Zod 校验，`lib/backup.ts` + 单测）；设计令牌 hover 细节修正与 1280px 宽度检查。
  - 验证：`npm run test` 41/41 通过（grading 9 / assembleExam 7 / mistakeBook 8 / stats 10 / tutor 3 / backup 4）；`npm run validate:bank` 通过（25 题，题型分布不变）；`npm run build` 通过（JS gzip 239.29 kB）；内置浏览器走通分层提示（答错/答对/回顾默认展开、步骤逐条揭示、公式提示 KaTeX）、首页/章节列表/学习报告统计与独立口径核对一致、薄弱章节去加练、清空数据取消/确认与空状态、导出 JSON、导入非法/合法备份恢复、错题移出撤销、答题卡标记刷新保留、键盘快捷键，开发与 `npm run preview` 产物均无控制台报错；主要页面在 1280px 宽度下无横向溢出。
  - 提交号：`0b626bd`。
  - 遗留问题：题库仍为 25 道示例题（其中 6 道推导题 ch2-002、ch3-001、ch6-001、ch6-003、ch7-001、ch7-003 待用户核对；新增的 `hint` 思路提示据题目解析整理，待用户抽查）；真实 LLM 助手按要求未接入（保留 `TutorProvider` 接口）。
- 已完成 **题库扩充（超星客观题正式化）**：从 `raw/模拟试卷/超星考试_381题.md` 整理 250 道客观题（310 道客观题经清洗去重合并 49 处重复、剔除 9 道近似重复、暂跳过 2 道多空填空，沿用 raw 中 13 处答案修订），第六至八章保留 6 道示例题补充（ch6-001、ch6-003、ch7-001、ch7-002、ch7-003、ch8-001），全库 256 题按章重排 id 并统一 `topics` 与 `difficulty`（原卷全为“易”，按计算/概念难度重定为基础 102 / 中等 145 / 挑战 9）；`hint`/`steps`/`analysis`/`pitfalls` 对无 raw 解析的题目按题面与教材口径补写，有 raw 解析的沿用并清理“本题考查…”样板句；首页去掉“示例题”文案。各章题量：第一章 33 / 第二章 57 / 第三章 71 / 第四章 26 / 第五章 42 / 第六章 12 / 第七章 5 / 第八章 10（单选 186 / 判断 55 / 填空 15，无多选）。
  - 验证：`npm run test` 41/41 通过；`npm run validate:bank` 通过（256 题）；`npm run build` 通过（JS gzip 272.44 kB）；内置浏览器清空本地数据后实点第二章练习（单选答对/答错、分层提示默认折叠、步骤逐条展开、KaTeX 渲染、`x_1` 等下标文本原样展示）、第四章填空题（`操作数` 变体判对与答案展示）、第一章填空 `0.3s` 变体判对、20 题模拟考试组卷/标记/交卷/结果页回顾、错题本 20 题列表与章节筛选、学习报告统计与首页 256 题展示，开发与 `npm run preview` 产物均无控制台报错。
  - 提交号：`4cec347`。
  - 遗留问题：无 raw 解析题目的 `hint`/`steps`/`analysis`/`pitfalls`、全库 `topics` 与 `difficulty` 为人工/规则整理，待用户抽查；两道多空填空题（原题号 243、249）暂未录入；保留的 6 道示例补充题（含原推导题 ch6-001、ch6-003、ch7-001、ch7-003）待用户核对；raw 中 13 处修订说明已随题目写入易错点。
- 已完成 **题库二次补充**：从 `raw/章节习题/章节习题.md`（带答案的客观题）与 `raw/模拟试卷/模拟试卷.md` 试题 A/B（带答案）追加 26 道客观题（ch2 +3 / ch4 +6 / ch5 +1 / ch6 +4 / ch7 +9 / ch8 +3），原有 256 题 id 保持不变、新题顺序追加到各章末尾；其中 5 道计算题按题面作答结果改写为单空填空（480000、162MB/s、460MB、96MB/s 等），剩余多空填空、试卷 B 等待时间题（原卷答案与常见口径不一致）与无答案的试题 C/章节测试习题未录入。全库现为 282 题：第一章 33 / 第二章 60 / 第三章 71 / 第四章 32 / 第五章 43 / 第六章 16 / 第七章 14 / 第八章 13（单选 203 / 判断 55 / 填空 24；基础 119 / 中等 154 / 挑战 9）。
  - 验证：`npm run test` 41/41 通过；`npm run validate:bank` 通过（282 题）；`npm run build` 通过（JS gzip 278.11 kB）；内置浏览器清空数据后实点首页 282 题、章节列表题量、第七章新增填空（`480000字节`、`162MB/s` 变体判对）与第八章新增单选（ch8-013 判对），控制台无报错。
  - 提交号：`db227bc`。
  - 遗留问题：新增 26 题的 `hint`/`steps`/`analysis`/`pitfalls`/`topics`/`difficulty` 为据 raw 答案整理，待用户抽查；`raw/章节测试习题` 与 `raw/模拟试卷` 试题 C 无答案未录入。
- 已完成 **主观题（简答/计算）**：同步变更 PRD（F1–F8、范围外与 A1–A10）、tech-design（4.2/4.4/5/6/7）与 AGENTS §4–§5；题库新增 46 道主观题（`short` 简答 25 / `calc` 计算 21；超星 25、章节习题 18、模拟试卷 A/B 3），全库现为 328 题（第一章 35 / 第二章 69 / 第三章 88 / 第四章 38 / 第五章 46 / 第六章 18 / 第七章 16 / 第八章 18；客观题 282 + 主观题 46；基础 149 / 中等 168 / 挑战 11）；schema 支持 `short`/`calc` 与 `referenceAnswer`，`judge` 与 `assembleExam` 自动排除主观题；`core/mistakeBook.ts` 新增 `addManualMistake`；持久化升级为 `version: 2`（新增 `subjectiveViewed`、`MistakeEntry.manual`，v1 `migrate` 补空值），`lib/backup.ts` 升 `BACKUP_VERSION = 2` 并兼容导入 v1；`core/stats.ts` 增加客观/主观总数与看答案进度（进度含看答案，正确率/知识点 Top/薄弱判定仅客观题）；新增 `SubjectiveCard`（显示/收起答案、加入/移出错题本、收藏，错题重练「我已掌握，移出错题本」），`QuestionRunner`、章节练习、首页、章节列表、学习报告、错题本、收藏、模考组卷页适配；`scripts/validate-bank.mjs` 增补题型标签。
  - 验证：`npm run test` 48/48 通过（grading 10 / assembleExam 8 / mistakeBook 10 / stats 12 / backup 5 / tutor 3）；`npm run validate:bank` 通过（328 题）；`npm run build` 通过（JS gzip 289.19 kB）；内置浏览器走通 v1 localStorage 迁移、第二章简答题/计算题筛选与显示/收起答案（KaTeX 渲染无报错、看答案写入 `subjectiveViewed`）、加入错题本/收藏、错题本「手动加入」与移出确认、错题重练「我已掌握，移出错题本」、首页/章节列表/学习报告统计口径核对（进度含看答案、正确率仅客观）、模考组卷 282 道客观题且抽出的 20 题不含主观题、清空数据与空状态、预览产物章节练习与公式渲染，开发与预览控制台均无报错。
  - 提交号：`f38fcb9`。
  - 遗留问题：46 道主观题的参考答案为据 raw 整理并补 Markdown 步骤，待用户抽查；raw 章节习题 2-5 对双符号位 01/10 的文字说明与通行口径相反，已按“01 正溢、10 负溢”录入；ch2-068 原卷中间相加式有笔误已按补码重算（结果与原卷一致）；超星计算题 Q339 组号按 64 组重算为 17（原卷 35）、Q345 流水线加速比按原卷公式重算，均已写入参考答案注释；试题 A 加减交替法 raw 仅给要点与结果，未录原卷无参考答案或依赖框图/拍照上传的大题（超星课后习题与论述题、章节习题 2-3/2-8/2-10/2-13、模拟卷设计题、试题 C 与章节测试习题）。
- 已完成 **交付前抽查与部署**：全库 328 题 KaTeX 公式解析 0 错、无残留 `$`；人工复核 46 道主观题参考答案与计算（IEEE 754、补码、Cache 容量/组号、流水线、CPI/MIPS、DRAM 刷新等复算一致）；raw 章节习题 2-5 双符号位 01/10 已在参考答案按教材口径校正为“01 正溢、10 负溢”，ch2-068 笔误已在答案注明，Q339/Q345 修订说明保留；ch4-037 的 RISC raw 表述（“不常用的 80%”）仍建议核对；1280px 宽度回归覆盖首页、章节列表/设置、学习报告（含数据）、错题本、收藏、模考组卷、收藏重练主观题长答案与 KaTeX，无横向溢出/遮挡、无控制台报错；新增 `README.md` 与部署说明，更新 `docs/tech-design.md` 测试策略/风险/当前状态；通过 Qoder Sites 发布静态站点（`dist/`，HashRouter 无需回退），线上首页与 `#/practice/2` 验证可访问、无控制台报错；`.gitignore` 忽略 `*.qoder.site`。
- 修复 **切换时页面黑色竖线**：移除 `body` 的 `min-w-[1280px]`（窄于 1280 窗口/预览面板不再横向溢出），`html` 增加 `scrollbar-gutter: stable`，并统一定制浅色细滚动条（替换原生深色覆盖滚动条）；1280px 与 900px 宽度截图回归无横向滚动、布局正常，重新构建并发布线上站点。
- 已完成 **首页「继续练习」卡片**：`core/stats.ts` 新增 `latestPractice`（取作答与看答案中时间最新的一条，忽略未知题目与题型不匹配记录，+3 单测）；`HomePage` 新增卡片，未交卷模拟考试优先（显示题数/已答数并跳转 `/exam/:id`），否则回到最近练习章节（显示上次题型与本章进度并跳 `/practice/:chapterId`），无记录时引导 `/practice`；同步 PRD 首页行、README 与 tech-design 当前状态。
  - 验证：`npm run test` 51/51 通过（stats 15）；`npm run build` 通过（JS gzip 289.81 kB）；内置浏览器走通无记录引导、作答第一章后显示「继续第一章 · 本章已完成 1 / 35 题」并跳转、注入未交卷考试后优先显示「继续考试」并跳转 `/exam/exam-test-1`，控制台无报错。
  - 提交号：`126bb07`。
  - 遗留问题：题库内容抽查与 ch4-037 核对仍待用户完成。
- 已完成 **题库按章拆包**：`src/content/index.ts` 由 eager glob 改为按章动态 import（`loadChapter` / `loadAllQuestions` / `isChapterLoaded` / `isBankLoaded`，校验逻辑保留，`QUESTIONS` 原地按章序重建）；`src/App.tsx` 新增 `BankGate`：`/practice/:chapterId` 只加载对应章，其余路由加载全部章节，加载中显示占位、开发环境校验失败显示错误；首屏主 JS gzip 从 289.81 kB 降至 234.43 kB，另生成 ch1–ch8 共 8 个章节 chunk（合计约 61 kB gzip）；顺带修复模考组卷页未交卷提示把 `durationSec` 当分钟显示（1800 分钟 → 30 分钟）。
  - 验证：`npm run test` 51/51、`npm run validate:bank`（328 题）、`npm run build` 通过（主 JS gzip 234.43 kB）；开发与 `npm run preview` 均验证直接打开 `#/practice/2` 只加载 ch2 chunk、返回首页后加载全部 8 章、第一章客观题作答与第二章主观题显示答案（`subjectiveViewed` 写入）、模考放弃后重新组卷进入 20 题考试页、未交卷提示显示「时长 30 分钟」，控制台无报错。
  - 提交号：`fe38168`。
  - 遗留问题：题库内容抽查与 ch4-037 核对仍待用户完成。
- 已完成 **线上重新发布**：通过 Qoder Sites 更新现有站点（projectId `01a2a7db-f5c7-7496-9527-2e98f5ab3c7d`，actionId `832a4635-17da-421c-afe9-771d2b1ced32`，access_mode public），发布内容含首页「继续练习」、题库按章拆包与考试时长显示修复；线上 `https://cop-quiz-f75gxhr5rba.qoder.zone` 验证加载新构建（`index-DYPk_tzS.js` + 章节 chunk）、`#/practice/2` 仅加载 ch2、首页加载全部 8 章并显示继续练习卡片，控制台无报错。
- 已完成 **GitHub 托管**：仓库 `https://github.com/HXH-CX/CopKnowledgeAide`（main 分支），合并远端初始 README 提交（`8755f28`）且保留完整 README，推送 `df1a687`；仓库 68 个受管文件，未包含 `raw/`、`dist/`、`node_modules/`、`.qoder.site` 等本地内容；README 补充在线体验地址、测试校验、目录结构、部署与范围说明；仓库本地配置 schannel 以通过代理 TLS 推送。
- 已完成 **题库内容终审**：全库 328 题结构与 KaTeX 审计无解析错误、无残留 `$`；250 道超星客观题与 `raw/模拟试卷/超星考试_381题.md` 修订版答案键自动比对一致（5 处仅选项文本排版差异）；其余 32 道客观题逐题对照 `raw/` 章节习题/模拟试卷/复习要点核对一致；46 道主观题参考答案复算抽查通过（ch3-080 与 raw 章节习题解法一致，ch3-082 保留原卷地址矛盾注释，ch5-044 保留原卷流水线公式并注明替代口径，ch4-037 按 80/20 规律补充解释，超星 RISC 原表述与教材/常见说法一致）；修复 2 处题干错字（ch3-052「高速度/写」→「高速进行读/写」、ch6-008「也可能时不同步」→「也可能不同步」）；重写 14 道剧透型单选/填空 `hint`（ch1-003、ch1-005、ch1-013、ch2-008、ch3-028、ch3-046、ch3-048、ch4-016、ch5-005、ch5-006、ch5-013、ch5-019、ch5-025、ch7-011）与 53 道判断题通用模板 `hint` 为逐题思路提示；题量、题型与难度分布不变（328 题）。
  - 验证：`npm run validate:bank` 通过（328 题）；`npm run test` 51/51；`npm run build` 通过（主 JS gzip 234.43 kB）；审计脚本复跑无 KaTeX/占位模板/提示剧透残留；开发服务器抽查 ch1-003 答错默认展示新思路提示、ch4-037 新参考答案渲染，控制台无报错。
  - 提交号：`e286ebd`。
  - 线上发布：Qoder Sites 更新现有站点（actionId `39eb78eb-c4d4-4c17-bc1f-f09c82242f24`，access_mode public），`https://cop-quiz-f75gxhr5rba.qoder.zone` 验证加载新构建（`index-EWSnQrsH.js` + ch1 chunk）、`#/practice/1` 第 3 题答错后展示新版思路提示，控制台无报错。
- 已完成 **工程化：题库审计、组件测试与 CI**：新增 `scripts/audit-bank.mjs` 与 `npm run audit:bank`（KaTeX 公式、未配对 `$`、占位/样板文案、判断题旧模板提示、单选 hint 剧透、答案引用、判断题结论与重复题干）；新增 `npm run verify` 串联 validate/audit/test/build；引入 `@testing-library/react`、`@testing-library/user-event`、`jsdom` 与 `src/test/setup.ts`（注入内存 localStorage 规避 Node 24 全局实现遮蔽），补充 `MarkdownView`、`QuestionRunner`、`SubjectiveCard`、`App` 4 个测试文件共 9 条测试；新增 `.github/workflows/ci.yml`（Node 20，`npm ci` + `npm run verify`）；同步 README 与 tech-design。
  - 验证：`npm run audit:bank` 通过（328 题、186 处 KaTeX）；`npm run test` 60/60 通过（核心 51 + 组件/页面 9）；`npm run verify` 全通过（validate 328 题 + audit + test + build，主 JS gzip 234.43 kB）。
  - 提交号：`8320e0f`。
  - 遗留问题：GitHub Actions 需推送后观察首次运行结果；题库人工抽查与 ch4-037 核对仍待用户完成。
- 已完成 **填空题改为对照内置答案**：填空题不再做答案校验、不计正确率/知识点 Top/薄弱判定、不自动进错题本；提交后展示「你的答案 / 内置答案」与解析并写入 `fillSubmitted` 计入进度；填空可手动加入/移出错题本，错题重练中可点「我已掌握，移出错题本」；模拟考试包含填空题，但交卷后单列对照、不计分且不自动收录错题；持久化升级为 `version: 3`（新增 `fillSubmitted`），备份升级为 v3 并兼容 v1/v2；同步更新 PRD、tech-design、README 与 AGENTS 规则。
  - 验证：`npm run verify` 全通过（validate 328 题 + audit 186 处 KaTeX + test 60/60 + build，主 JS gzip 235.67 kB）；内置浏览器实点第一章填空题（用户输入「汇编」对照内置「汇编语言」不判对错、`fillSubmitted` 写入、可手动加入错题本）、错题重练提交后点「我已掌握」移出并显示小结、首页/学习报告进度与自动判分口径、模拟考试第六章填空（用户答案 100 vs 内置 96 MB/s、不计分且未进错题本）、v2 本地数据自动迁移到 v3，控制台无报错。
  - 提交号：`a5463e7`。
  - 线上发布：Qoder Sites 更新现有站点（actionId `e7f4aaac-ba08-41ba-ac13-7cd734bb6eef`，access_mode public），`https://cop-quiz-f75gxhr5rba.qoder.zone` 验证加载新构建（`index-1-fgszl6.js`）、首页新口径文案与 `#/practice/1` 填空提交后对照内置答案（不判对错），控制台无报错。
  - 遗留问题：GitHub Actions 首次运行结果仍未在本机确认。
- 已完成 **关于页**：顶部导航新增「关于」入口（`/about`）；新增 `src/content/about.ts` 与 `AboutPage`，展示站点初衷、数据速览（8 章 / 328 题 / 免登录 / 数据仅存本机）、创作者与致敬测试人员名单（当前为集体署名）、计组主题励志语句、4 则机房小故事、技术小档案、数据说明与「开始刷题 / 查看学习报告」入口；同步 PRD（导航 7 入口、F10、A12）与 tech-design（路由、组件、当前状态）、README；新增 `AboutPage` 测试。
  - 验证：`npm run verify` 全通过（validate 328 题 + audit + test 61/61 + build，主 JS gzip 240.45 kB）；内置浏览器实点 `/about` 全部区块渲染、顶部导航「关于」点击跳转正常、刷题/报告链接 href 正确，控制台无报错。
  - 提交号：`65b12e8`。
  - 遗留问题：线上站点尚未重新发布（不含关于页与最新署名）。
- 已完成 **关于页署名更新**：创作者改为「吸吸脆筒」（原 `HXH-CX`），致敬测试人员名单首位新增「贺小光」，测试人员副标题改为「个人与集体署名，名单持续补充中」；同步 `AboutPage` 测试断言与 PRD F10。
  - 验证：`npm run verify` 全通过（validate 328 题 + audit 186 处 KaTeX + test 61/61 + build，主 JS gzip 240.51 kB）。
  - 提交号：`94f0117`。
  - 线上发布：Qoder Sites 更新现有站点（actionId `18dcf0f2-b81d-4937-8343-e26a0d786f70`，access_mode public），`https://cop-quiz-f75gxhr5rba.qoder.zone` 验证加载新构建（`index-RbfD25H4.js`）、`#/about` 展示关于页与「吸吸脆筒」「贺小光」署名，控制台无报错。
  - 遗留问题：题库内容抽查与 ch4-037 核对仍待用户完成。
- 已完成 **AI 推导扩充 raw 未用题目**：录入 `raw/章节测试习题/章节测试习题.md` 可用题 166 道（跳过与现有题重复或依赖缺图的 54 道）与 `raw/模拟试卷/模拟试卷.md` 试题 C 可用题 24 道（跳过 4 道重复题、2 道依赖图题）及超星剩余多空填空 1 道，共新增 191 题；全库现为 519 题（第一章 61 / 第二章 105 / 第三章 108 / 第四章 58 / 第五章 77 / 第六章 49 / 第七章 31 / 第八章 30；单选 263 / 判断 55 / 填空 102 / 简答 54 / 计算 45；基础 266 / 中等 234 / 挑战 19），新增考点：总线仲裁、输入设备、打印机、DMA、控制器组成与功能、指令执行过程、运算器等；schema 新增可选 `aiDerived` 字段，`QuestionCard` 与 `SubjectiveCard` 题干上方显示「AI 推导答案，仅供参考」；同步 PRD F1、tech-design、README、AGENTS §5；测试补充 `QuestionCard` 徽标与 `SubjectiveCard` 徽标断言，首页/关于页题量测试改为动态取题库总数。
  - 验证：`npm run verify` 全通过（validate 519 题 + audit 677 处 KaTeX + test 64/64 + build，主 JS gzip 240.59 kB）；内置浏览器实点 `/about` 显示「519 题」、第一章练习第 36 题（ch1-036）题干上方显示「AI 推导答案，仅供参考」，控制台无报错。
  - 提交号：`aeda104`。
  - 遗留问题：新增 191 题的答案、解析、知识点与难度为 AI 推导整理，待用户抽查；raw 章节测试习题跳过 54 道（多为与现有超星题重复，另有 3 道画图题）、试题 C 跳过 4 道重复与 2 道依赖框图/流程图题。
- 已完成 **关于页趣味扩充**：小故事由 4 则增至 8 则（新增流水线的早高峰、Cache 的合租广告、DMA 的快递专线、虚拟存储的房产中介）；新增「今日抽签」鼓励语切换（8 条）、10 条励志语录、8 条计组冷知识、6 条「计组黑话翻译器」与互动「你是哪种计组复习人格？」（3 题 4 种结果，纯本地状态可重置）；文案集中在 `src/content/about.ts`；同步 PRD F10、README 与 tech-design 测试数；`AboutPage` 测试补充抽签切换与人格测试交互。
  - 验证：`npm run verify` 全通过（validate 519 题 + audit + test 66/66 + build，主 JS gzip 245.28 kB）；内置浏览器实点 `/about` 新故事/冷知识/黑话/人格测试渲染、切换「换一句」生效、选完 3 题显示「Cache 型选手」，控制台无报错。
  - 提交号：`63f646d`。
  - 线上发布：Qoder Sites 更新现有站点（actionId `8a87bc7a-0c3d-481e-8ae4-1f4d50a32b31`，access_mode public），`https://cop-quiz-f75gxhr5rba.qoder.zone` 验证加载新构建（`index-C45Y0n2c.js`）、`#/about` 显示 519 题、新故事/冷知识/黑话与人格测试及署名，控制台无报错。
- 已完成 **README 展示更新**：新增 `docs/screenshots/` 下 5 张 1440px 实际页面截图（首页、章节练习与解析、学习报告、模拟考试、关于页小故事），README 增加「界面预览」表格并修正目录说明；截图使用演示用本地学习数据，不涉及代码改动。
  - 验证：截图经人工查看内容与布局正常；`git status` 干净；未重新构建（仅文档与图片）。
  - 提交号：`1c065c5`。
- 修复 **章节练习离开后无法继续**：新增 `activePractice` 持久化会话（章节、顺序/筛选、题序、当前题号、phase、作答/看答案/掌握状态），store 新增 `startPractice` / `setPracticePosition` / `recordPracticeAttempt` / `markPracticeViewed` / `markPracticeMastered` / `restartPractice` / `clearPractice`；`PracticePage` 进入章节时自动恢复上次会话并渲染 `QuestionRunner`，答题页提供「重新设置」返回设置页；首页「继续练习」优先恢复未交卷考试与进行中章节练习（显示题号进度/小结）；持久化与备份升级为 version 4（`BACKUP_VERSION = 4`），`migrate` 与 `parseBackup` 兼容 v1/v2/v3 并补 `activePractice: null`；同步 PRD F2/F8 与 A2/A10、tech-design、README 与 AGENTS §4；新增 `PracticePage` 恢复测试与备份 v3 兼容测试。
  - 验证：`npm run verify` 全通过（validate 519 题 + audit + test 68/68 + build，主 JS gzip 246.17 kB）；内置浏览器清空数据后走通第一章开始练习→答对→下一题→返回首页显示「继续第一章 · 第 2 / 61 题」→点击继续回到第 2 题→上一题恢复「回答正确」→刷新仍恢复→点「重新设置」回到设置页；注入 v3 本地数据刷新后正常迁移到 v4 并保留统计，控制台无报错。
  - 提交号：`b9805bd`。
  - 线上发布：Qoder Sites 更新现有站点（actionId `c813272f-091c-4b58-88c0-fd87599f384a`，access_mode public），`https://cop-quiz-f75gxhr5rba.qoder.zone` 验证加载新构建（`index-Cs13RBjG.js`）、第一章开始练习→答对→下一题→首页显示继续卡片→点击恢复第 2 题，控制台无报错。
- 已完成 **考试历史 + 报告趋势/题型 + 重练续答**：新增 `core/examHistory.ts`（`summarizeExamRecord`：自动判分得分、填空单列、正确率）与组卷页「历史考试」列表（交卷时间、章节、自动判分得分、填空数、用时、正确率，点击回到结果页，含空状态）；`core/stats.ts` 新增 `dailyActivity`（近 7 天按本地日期聚合自动判分作答）与 `typeStats`（按题型正确率），学习报告新增「近 7 天答题趋势」柱状图与「按题型正确率」卡片；错题重练 / 收藏重练新增 `activeRetry` 持久化会话（`src/lib/retrySession.ts` 的 `resolveRetrySession` 校验题型、章节筛选、题序仍在当前池与题号合法后恢复，否则新建），store 新增 `startRetry` / `setRetryPosition` / `recordRetryAttempt` / `markRetryViewed` / `markRetryMastered` / `restartRetry` / `clearRetry`，`QuestionRunner` 通过 `sessionKind` 复用重练 actions 并在小结返回时清空会话；持久化与备份升级为 version 5（`BACKUP_VERSION = 5`），`migrate` 与 `parseBackup` 兼容 v1–v4 并补 `activeRetry: null`；同步 PRD（F3/F4/F5/F7/F8/A5/A7/A8/A9/A10）、tech-design、README；新增 `examHistory` / `retrySession` / `MistakeRetryPage` 测试与 stats 趋势/题型测试。
  - 验证：`npm run verify` 全通过（validate 519 题 + audit + test 79/79（16 个测试文件）+ build，主 JS gzip 248.20 kB）；内置浏览器清空数据后走通第一章作答 2 题→报告「7 日合计 2 次 / 正确率 50%」、单选 2 次 50%、判断 0 次「—」→错题重练答对第 1 题切到第 2 题→返回首页再进错题重练恢复「第 2 / 2 题」且上一题仍「回答正确」→完成小结返回后 `activeRetry` 清空且章节练习会话保留→收藏重练创建 `favorite-retry` 会话→10 题模拟考试交卷后组卷页「历史考试」显示自动判分 0 / 8、填空 2 不计分、用时与正确率并点回结果页→报告合计 13 次 23%、单选 11 次 27%、判断 2 次 0%；注入 v4 本地数据刷新后迁移到 v5 并保留原有记录；控制台无报错。
  - 提交号：`0314b64`。
- 已完成 **题库搜索/按知识点筛选 + 191 道 AI 推导题终审**：新增 `core/searchQuestions.ts`（`searchQuestions` / `collectTopics`）与单测；`/practice/search` 搜索页（关键词不区分大小写、多词按 AND 匹配题号/题干/知识点/选项，题干/知识点/题号命中优先于仅选项命中；按章节分组的「章节::知识点」下拉筛选；条件同步 URL `q`/`topic`/`chapter`；空输入引导、无结果空状态、清空筛选、结果最多 50 条）；`/practice/item/:questionId` 单题练习页（复用 `QuestionRunner`，返回保留搜索条件）；章节列表页新增「搜索题目」入口；PRD 新增两条路由、F2 搜索条目与 A13，tech-design 同步路由/测试/状态，README 同步功能与测试数。终审 191 道 `aiDerived` 题：修正 ch2-080（规格化负尾数最小值 `1.100…0` → `1.011…1`，同步 `acceptedAnswers`/`answerDisplay`/`steps`/`analysis`/`pitfalls`）、ch3-106（译码器参考答案改为低电平有效使能端取反后经与非门实现，并修复中文顿号入公式的 KaTeX 警告）、ch5-076（填空答案改为「阻塞（流水线断流）/ 气泡」并扩充接受变体）、澄清 ch4-037 的 RISC 80/20 表述；ch7-031 公式括号改半角避免数学模式中文标点。
  - 验证：`npm run verify` 全通过（validate 519 题 + audit 519 题 690 处 KaTeX + test 86/86（18 个测试文件）+ build，主 JS gzip 250.45 kB）；内置浏览器走通章节列表「搜索题目」入口、`Cache` 搜索 32 条且题干命中靠前、进入单题练习作答并记录 `answerLog`、返回保留 `q=Cache` 与结果、知识点筛选 `Cache` + 第三章 26 条、URL 同步、清空筛选回到引导；抽查 ch2-080 / ch3-106 / ch5-076 渲染，ch3-106 显示答案后 34 处 KaTeX 无错误、控制台无警告/报错。
  - 提交号：`f1a5b56`。
  - 遗留问题：191 道 AI 推导题为一轮复核而非逐题对照教材原书，部分表述可能因教材口径不同（如 ch5-076 用词）需用户按课堂口径抽查；ch4-037 的 RISC 表述已澄清但仍建议核对。
- 已完成 **191 道 AI 推导题第二轮复核**：逐章复审全部 `aiDerived` 题，修正选择题答案 ch6-022（物理特性）、ch7-021（30 帧/S），填空题参考答案 ch7-027②自然语言、ch7-026④清除残像（清洁/消电），计算题 ch3-107 平均存取时间按课程口径改为 15ns（14.5ns 作注）、ch2-104 补全 Booth 5 次比较与逐步表、ch2-095 舍入验算说明；澄清 ch2-075 严格最大值与选项瑕疵、ch1-053 分代年份、ch1-054 计算机辅助系统、ch4-042 解析、ch4-051 题干缺字、ch4-057 低 18 位固定为 0、ch8-030 程序控制层级等；移除 ch4-043 过宽答案“二进制”；补齐 ch2-101/102/105、ch3-103/105、ch5-064/074、ch6-043 多空参考答案变体；将全库 100 处数学模式中文下标（`_补/_原/_反/_移`）改为 `_{\text{…}}`，KaTeX 严格模式警告清零。
  - 验证：`npm run verify` 全通过（validate 519 题 + audit 519 题 703 处 KaTeX + test 86/86（18 个测试文件）+ build，主 JS gzip 250.45 kB）；KaTeX 严格模式扫描全库 0 警告；内置浏览器抽查 ch6-022 选 A、ch7-021 选 B 判对，ch7-026/027 填空显示新内置答案，ch2-104 显示答案表格与下标渲染无 KaTeX 错误/控制台警告，ch3-107 显示 15ns 与 14.5ns 注，ch2-087 下标渲染正常。
  - 提交号：`5cda50d`。
  - 遗留问题：部分题目存在教材口径差异（ch3-107 平均存取时间两种公式、ch5-059 大中型/微型控制器选择、ch6-038 标准化表述），已在内置答案或提示中注明；建议用户按任课老师口径再抽查。
- 已完成 **第 6–8 章与挑战题扩充**：优先补入 `raw/章节习题/章节习题.md` 与 `raw/模拟试卷/模拟试卷.md` 中尚未录入的 13 道带答案题（ch6 +3 / ch7 +6 / ch8 +4，含三总线、总线定义、适配器接口、像素/磁道、汉字编码、磁表面存储器指标、温彻斯特盘、光盘分类、磁盘三部分组成、外围设备定时、DMA 三种方式、I/O 接口功能、CPU 与外设交换信息方式）；其余缺口选用 2010–2025 年 408 统考真题中总线、外存/显示器、I/O 与中断/DMA 相关的 30 题（ch6 +10 / ch7 +5 / ch8 +15，含 2022 年第 44 题磁盘+DMA 计算题，均有公开参考答案并在解析中标注年份与题号）；ch7-038（2011-14 CDROM 随机存取）因与 ch3-032 重复未纳入；`raw/模拟试卷` 试题 B 选择 10（等待时间，原卷答案 1/3 周与教材“平均等待时间半周”冲突且已有同考点题）未录入；挑战题由 19 道增至 29 道（新增 ch6 5 / ch7 3 / ch8 2）。全库现为 562 题：第一章 61 / 第二章 105 / 第三章 108 / 第四章 58 / 第五章 77 / 第六章 62 / 第七章 42 / 第八章 49；单选 292 / 判断 55 / 填空 115 / 简答 54 / 计算 46；基础 285 / 中等 248 / 挑战 29；`aiDerived` 仍为 191 题。AGENTS §5 录题来源规则补充“`raw/` 不足时可经用户授权选用公开 408 真题、解析标注年份题号、raw 答案冲突按教材校正并标注”；同步 README 与 tech-design。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit 562 题 717 处 KaTeX + test 86/86（18 个测试文件）+ build，主 JS gzip 250.46 kB）；KaTeX 严格模式扫描全库 0 警告；内置浏览器实点 ch6-050 填空提交后对照内置答案（不判对错）、ch6-055 选 D 判对、ch6-056 挑战题选 C 判对、ch7-042（2022-44）显示参考答案后 13 处 KaTeX 无错误、ch8-041 挑战题选 A 判对，首页/关于页显示 562 题、章节题量 62/42/49，控制台无报错。
  - 提交号：`bf38112`。
  - 遗留问题：30 道 408 真题的题干、选项与解析按公开真题页面整理，建议用户按任课口径抽查；第 1、5 章暂无挑战题，第 6–8 章题量已明显增加但仍可继续补综合计算题。
- 已完成 **内容抽查（第 6–8 章新增题与历史遗留项）**：将本轮 30 道 408 真题与缓存真题页逐年逐题核对答案键（2010–2025 全部一致，未发现答案错误）；将 13 道 `raw/` 新题与 `raw/章节习题`、`raw/模拟试卷` 原文逐题核对（答案一致）；复核历史遗留争议项 `ch4-037`、`ch3-107`、`ch5-059`、`ch6-038`，并抽查主观题计算 `ch1-034`、`ch3-074`、`ch3-082`、`ch3-108`、`ch4-057`、`ch5-044`、`ch5-073`、`ch5-077`、`ch6-017`、`ch7-028`、`ch7-031`、`ch8-029`（计算过程与口径核对一致）。修正三处：`ch4-037` RISC 参考答案明确 80/20 为“20% 指令占 80% 动态执行频度、其余 80% 合计约 20%”并补充固定长度/少寻址方式/仅取数存数访存特点；`ch7-033` 内置答案改为全称“汉字输入编码/汉字机内码/汉字字模编码（点阵）”；`ch8-041` 增补“408 传输速率 K 按 10^3 计，按 1024 约得 1.28%”易错说明。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit 562 题 717 处 KaTeX + test 86/86（18 个测试文件）+ build，主 JS gzip 250.46 kB）；内置浏览器实点 ch4-037 显示新参考答案、ch7-033 提交后内置答案显示全称，控制台无报错。线上站点为抽查前的构建，三处文字修正待下次发布同步。
  - 提交号：`fd0d6c0`。
  - 遗留问题：`ch3-107`（平均存取时间两种公式）、`ch5-059`（大中型/微型控制器选择）、`ch6-038`（总线标准化表述）仍建议按任课老师口径确认；`ch5-044` 流水线实际吞吐率沿用 raw 的“首条指令 14ns + 99×4ns = 410ns”口径，若课程按同步流水线 5×4+99×4=416ns 计则数值略有差异。
- 里程碑 M1–M3 已全部完成，题库现为 562 题（客观 462 + 主观 100，主观题仅显示参考答案与手动错题/收藏），可部署静态产物（`npm run build` → `dist/`，`base:'./'` + HashRouter 免服务端重写）。
- 已完成 **M4 匿名评论区（已部署 Supabase）**：PRD F11/A14、tech-design §4.5/§5.7/M4、research 范围、AGENTS 约定已同步；新增 `supabase/migrations/20261225000000_comments.sql`（5 张表、索引、RLS、显式 `service_role` 授权、私有 bucket `comment-images`）、`supabase/functions/comments-api/`（`rules.mjs` 规则审核/限频/北京时间与精选算法/图片魔数与结构校验；`app.mjs` 路由、发帖/回复/点赞/举报、管理员、惰性维护、图片代理与安全响应头；`index.ts` Supabase + Storage 适配）、`dev/` fake Supabase/Storage 本地后端；前端新增 `core/commentsRules.ts` 复用、`lib/commentsDevice.ts`、`lib/commentsApi.ts`、`lib/commentImage.ts`（Canvas 压缩并剥离 Chrome WebP ICC 段）、`CommentComposer`/`CommentPostCard`/`CommentAdminPanel`/`CommentsPage`，`/comments` 懒加载路由与 AppShell 导航入口（学习报告后、关于前）；`.env.example` 与 `supabase/config.toml`；README 评论区说明与 Supabase 部署步骤。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit + test 110/110（22 个测试文件，含 commentsRules 9 / commentsApp 6 / commentsApi 6 / CommentsPage 3）+ build，主 JS gzip 250.68 kB + CommentsPage 懒加载 chunk gzip 16.79 kB）；本地 fake 后端 + 内置浏览器走通：敏感词/广告隐私预检拦截、EXIF 图片压缩上传与代理展示、发帖额度、回复、点赞、举报自动隐藏、管理员错误密钥/正确密钥、隐藏列表刷新/恢复、删除回复与帖子、删除后图片 404、精选切换与空状态。线上部署验证：`comments-api` 已部署（`--remote=kvxsculgomswviolijsp --use-api --no-verify-jwt`）；新项目 `service_role` 默认无评论表权限导致 42501，迁移与远端已补显式授权；已配置 `ADMIN_KEY`，`/config` 返回 `adminEnabled: true`，无密钥/错误密钥 401；匿名 REST 访问评论表 401；审核拒绝 422、图片上传/代理安全头/发帖幂等/每日额度 409/回复 201/点赞/3 设备举报自动隐藏/隐藏后图片 404/pending 图片删除均通过；生产构建 `preview` 连接真实 Supabase 加载并成功发帖，控制台 0 报错；测试数据已从表和 Storage 清理（计数均为 0）。
  - 提交号：`d3056af`。
  - 线上发布：Qoder Sites 更新现有站点（actionId `e68c4d61-6389-4a5f-af24-c25388734b64`，access_mode public），`https://cop-quiz-f75gxhr5rba.qoder.zone` 验证加载新构建与 `/comments` 页、导航 8 个入口、评论区加载线上 feed（200）且控制台无报错。至此 M4 验收 A14 完成（管理员真实密钥由用户自行在线上验证）。
  - 遗留问题：线上管理员模式仅验证了 `ADMIN_KEY` 生效与错误密钥 401，真实密钥恢复/删除流程待用户自行实测；`comments-api` 部署命令与 `service_role` 授权已写入 README 与迁移文件。
- 已完成 **评论区请求/爬虫防护加固**：所有非 OPTIONS 接口强制合法 `Origin`（缺失或不在白名单返回 403 `origin_not_allowed`）；新增 `comment_rate_limits` 表与 `consume_comment_rate_limit` PL/pgSQL 原子计数函数（`service_role` 授权、匿名无权限），通用 IP 限流 300 次/分与 3000 次/小时、写入接口 60 次/分与 600 次/小时，过期记录由 `runMaintenance` 清理；图片请求改用 `crossOrigin="anonymous"` 携带 Origin；新增 `public/robots.txt`（Disallow: /）、`index.html` 的 `noindex, nofollow` meta 与 JSON/图片响应 `X-Robots-Tag: noindex, nofollow`；同步 README/tech-design/PRD 说明与测试（commentsApp 新增 Origin 缺失与限流测试）。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit + test 111/111（22 个测试文件）+ build，主 JS gzip 250.68 kB + CommentsPage chunk 17.39 kB）；本地 fake 后端 + 浏览器验证图片在强制 Origin 下加载正常；线上应用迁移并通过 `--use-api --no-verify-jwt` 部署函数，验证无 Origin/非法 Origin 403、合法 Origin 200 与 `x-robots-tag`、`robots.txt` 与线上 `meta robots`、限流表落入记录、带 `crossOrigin` 图片在新后端下正常加载；线上测试数据与 Storage 对象已清理；前端再次发布（actionId `8d6cff28-fd97-477e-b464-d089290d7a02`）。
  - 提交号：`95745b2`（文档/README 同步更新）。
  - 遗留问题：限流配置（300/分、3000/小时、写入 60/分、600/小时）为平衡校园共享 IP 场景的初始值，后续可按实际流量调整；真实密钥管理员流程仍待用户线上确认。
- 已完成 **评论区加载优化**：首屏 `GET /config` 与 `POST /maintenance` 改为 `Promise.all` 并行（配置失败不阻塞 feed 展示）；`lib/commentsApi.ts` 增加内存态当日 feed 与管理开关缓存（按北京时间日期校验，跨日失效，不落盘），`CommentsPage` 切回时先展示当日缓存并在后台静默刷新（刷新失败保留缓存并提示）。
  - 验证：`npm run test` 114/114 通过（22 个测试文件，commentsApi 新增缓存跨日/清理用例、CommentsPage 新增缓存直显与配置失败不阻塞用例）；`npm run build` 通过（主 JS gzip 250.68 kB，CommentsPage chunk 17.57 kB）；本地 dev（5173 合法 Origin）实测切回评论区无加载态、直接显示内容并后台刷新（`/config` 与 `/maintenance` 同刻发起）；线上 `https://cop-quiz-f75gxhr5rba.qoder.zone` 验证新构建已生效（`index-VF3fpoNh.js`）、切回评论区即时展示缓存且后台静默刷新、控制台 0 报错；前端重新发布（actionId `5bec1a19-d6a1-46fd-9f43-14763c5630fc`，published=true）。
  - 提交号：`a03b329`。
  - 说明：线上首次进入仍需等待云端维护与 feed 请求（跨境网络约数秒）；切回评论区为瞬时展示 + 后台刷新。预览端口 4173 不在线上 Origin 白名单内，本地联调线上后端需用 5173。
- 已完成 **评论区互动优化（点赞/回复即时反馈）**：`loadFeed('silent')` 不再调用 `/maintenance`（写操作后端已先执行维护），仅拉取 `/feed`；点赞改为乐观更新（`patchPostInFeed` 同时更新 React 状态与当日内存缓存，失败回滚原状态并在卡片内提示），按钮不再显示转圈图标；回复使用服务端返回的 `replyId` 即时追加到帖子并关闭输入框，不再等待 feed 刷新；`createCommentReply` 返回 `{ ok, replyId }`；手动「刷新」仍执行维护 + feed。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit + test 116/116（22 个测试文件，新增点赞乐观更新/失败回滚与回复即时追加用例）+ build，主 JS gzip 250.68 kB）；本地 dev 连接真实 Supabase 实测点赞后网络仅出现 `POST /posts/:id/like`（无额外 `/maintenance` 与 `/feed`），再点取消点赞恢复原计数，控制台 0 报错；线上重新发布（actionId `3dddf200-7ef9-47bc-8f1e-37256487d051`，published=true），线上入口已切换到新构建 `index-DwSA9eJH.js`。
  - 提交号：`a648be0`。
  - 说明：点赞 / 回复为乐观更新，服务端真值在下次手动刷新或重新进入评论区时校准；点赞请求仍受 IP 限频（429 时回滚并提示「操作过于频繁」）。
- 已完成 **M5 移动端响应式适配**：`AppShell` 顶部导航在 `<lg` 折叠为汉堡菜单（两列 8 入口，点击/切换路由/Esc 自动收起），桌面 ≥1024px 保持横向导航；首页、章节列表、练习设置、题目搜索、模拟考试与结果、错题本、收藏、学习报告、关于页网格与卡片响应式调整（手机单列或两列、平板两列/四列、桌面 ≥1280px 布局保持不变）；模拟考试答题卡与评论区右侧栏在 `<lg` 改为正文下方单列；结果页与学习报告宽表格在卡片内横向滚动；`<sm` 隐藏键盘快捷键提示；确认弹窗小屏限高滚动；`<640px` 表单控件 16px 字号、Markdown 表格滚动；关于页标签更新为「桌面 / 手机自适应」；PRD/tech-design/AGENTS 同步设备范围与 A11 验收口径，README 增补移动端说明与截图。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit + test 118/118（23 个测试文件，新增 AppShell 移动端菜单展开/跳转/Esc 收起 2 条）+ build，主 JS gzip 251.69 kB，CommentsPage chunk 17.93 kB）；无头 Chrome 以 390×844、375×800、360×800、768×1024、1280×900 视口实测，主要页面无横向溢出（390 视口 30/30 项检查通过，360/375 各 10 页全通过）；验证汉堡菜单展开与跳转收起、快捷键提示隐藏、双栏转单列（答题卡与评论区侧栏位于正文下方）、章节练习作答解析、模拟考试答题/交卷/结果、学习报告带数据与宽表格滚动、评论区加载、桌面导航与 1280px 布局回归；线上重新发布（actionId `b8fe333b-0ec5-47af-acce-b531f3c6592d`，published=true），线上入口已切换新构建 `index-EWfH1XMl.js`。
  - 提交号：`2f52647`。
  - 遗留问题：已在 Chrome 响应式视口自动化验证，尚未在真实 iOS Safari / 微信内置浏览器上逐页人工走查。
- 已完成 **M6 刷题激励 + 每周匿名排行榜**：本地持久化升级为 `version: 6`（`settings` 增加 `dailyGoal` 10/20/30/50 默认 20、`leaderboardOptIn` 默认 false、`leaderboardNickname` ≤12 字符；`migrate` 与 `lib/backup.ts` 的 `BACKUP_VERSION = 6` 兼容 v1–v5 导入并补默认设置）；新增 `core/motivation.ts`（北京时间自然日去重有效刷题、每日目标、连续/最长打卡、近 7 天、周积分每日封顶 100/周 700、上报载荷、17 个纯派生徽章、昵称预检）与 8 条单测；新增 `/motivation` 页面（`MotivationPage` + `LeaderboardPanel`）与顶部导航第 9 入口「刷题激励」（`<lg` 菜单改 3 列）；后端新增 `leaderboard_entries` 迁移（RLS、service_role 授权、排名索引）与 `GET /leaderboard`、`POST /leaderboard/report`（校验、昵称规则审核、每设备每日 20 次、同周积分只升不降）、`DELETE /leaderboard/me`，`runMaintenance` 清理旧周；前端 `commentsApi` 增加排行榜 API 与按周缓存。社交/安全口径：默认不参与、只上报匿名昵称与聚合积分/天数、响应不含设备/IP 哈希、RLS 拒绝匿名直连、复用 Origin 白名单与限频。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit + test 138/138（25 个测试文件：新增 motivation 8、MotivationPage 5、leaderboard API 3、backend 排行榜 2、commentsRules 周起始 1、backup v5 兼容 1 等）+ build，主 JS gzip 268.14 kB）；`npx supabase db push --remote kvxsculgomswviolijsp --yes` 应用评论/排行榜迁移，`functions deploy comments-api --remote=... --use-api --no-verify-jwt --yes` 部署；线上实测 `/config`、`GET /leaderboard`（周 2026-12-21~27）、违规昵称 422、非法分数 400、上报/榜单/我的条目/积分单调、`/feed` 仍正常、`DELETE /leaderboard/me` 清理、匿名 REST 访问 `leaderboard_entries` 返回 401/42501；无头 Chrome 连接真实 Supabase 以 1280×900 / 768×1024 / 390×844 / 360×800 实点 20/20 项通过：练习后今日打卡 1、成就解锁 1/17、目标切换 10 道刷新保留、排行榜默认不参与、昵称广告预检拦截且不回显、开启上报上榜并显示第 1 名、退出删除确认与清理、移动端 3 列 9 入口菜单与各视口无横向溢出、控制台 0 报错；线上重新发布（actionId `61a209be-6bec-4c5a-b177-9f2da1a2d45f`，published=true），线上入口为 `index-BSS1wX1d.js`，生产来源访问 `/motivation` 与排行榜空状态正常、无测试数据残留与控制台报错；README 与 `docs/screenshots/motivation-*.png` 已更新。
  - 提交号：`2541bec`。
  - 遗留问题：排行榜成绩由客户端本地统计后上报，服务端只做范围/一致性校验与同周单调，属轻量激励（已写入 PRD/技术设计风险）；尚未在真实 iOS Safari / 微信内置浏览器人工走查。
- 已完成 **M7 每日复习 + 错题笔记与原因筛选 + 性能优化**：本地持久化升级为 `version: 7`（错题记录新增可选 `reason`（concept/calculate/read/memory/other）与 `note`（纯文本 ≤200 字，`setMistakeMeta` 编辑不改动连对/错误次数/手动标记）；`activeRetry` 支持 `daily-review` / `weak-review` 与 `filterKey`；`migrate` 与 `lib/backup.ts` 的 `BACKUP_VERSION = 7` 兼容 v1–v6 导入/迁移并保留错题原因与笔记）；新增 `core/reviewQueue.ts`（每日 15 题稳定清单：错题巩固 → 薄弱章 ≤6 → 收藏回看 ≤3 → 待练新题 → 稳定随机补齐；薄弱章专项仅薄弱章出题、错题优先；北京日期 FNV-1a 稳定排序；5 条单测）与 `ReviewPage`（`/review`、`/review?mode=weak`，不占导航，会话 `filterKey` 当天恢复）；首页新增今日复习摘要卡与「只练错题 / 只练收藏 / 只练薄弱章」一键入口（无数据置灰），学习报告薄弱章节区新增「只练薄弱章」；错题本展示原因标签与笔记、支持行内编辑与章节 + 原因 + 知识点组合筛选 / 重置，开始重练携带 `chapter`/`reason`/`topic` 并写入 `filterKey`；`MistakeRetryPage` 支持按原因 / 知识点筛选与 `filterKey` 会话匹配（`lib/retrySession.ts` 扩展）；`MotivationPage` 改为独立懒加载 chunk + Suspense 加载态；新增/更新测试至 30 个文件 157 条（reviewQueue 5、MistakeBookPage 3、ReviewPage 4、HomePage 2、useAppStore 2、backup v7/v6 兼容、MistakeRetry 筛选等）。
  - 验证：`npm run verify` 全通过（validate 562 题 + audit + test 157/157（30 个测试文件）+ build，主 JS gzip 265.23 kB，`MotivationPage` 独立 chunk gzip 7.63 kB）；无头 Chrome 以 1280×900 / 768×1024 / 390×844 / 360×800 对开发服务器、`npm run preview` 与线上站点各跑 35/35 项检查通过：首页空状态/有数据与一键入口置灰、今日复习 15 题生成/同日稳定/答错入错题本/返回续答、薄弱章专项仅第一章出题与 `weak-review` 会话、学习报告入口、错题原因/笔记编辑保存刷新保留且不改计数、原因/知识点/空筛选重置、带 `reason` 参数重练与 `r:calculate` `filterKey`、`MotivationPage` 懒加载（访问前 0 请求、访问后加载）、1280/768/390/360 无横向溢出与 0 控制台报错；修复错题本页头「开始重练」按钮在桌面被长文案挤压换行的问题；线上重新发布（actionId `a92e0e9f-5c19-4804-90ab-ae8f140507b2`，published=true，线上入口 `index-C2M_PRyV.js`，`MotivationPage-Y5lwZ7_H.js` 200），线上 35/35 项检查通过；README 与 `docs/screenshots/home.png`、`mobile-home.png`、`review.png`、`mistakes-notes.png` 已更新。
  - 提交号：`058feac`。
  - 遗留问题：真实 iOS Safari / 微信内置浏览器人工走查与线上 `ADMIN_KEY` 管理员流程仍待用户本人验证；排行榜成绩为客户端本地上报属轻量激励（沿用 M6 风险说明）。
- 已完成 **后续加固与体验/性能优化（M7 之后）**：
  - **备份导入防护**（提交号 `69b689a`）：`lib/backup.ts` 增加 `BACKUP_MAX_BYTES = 2 MB`（按 UTF-8 字节）与 `BACKUP_COLLECTION_LIMITS`（`answerLog` ≤5000、`mistakes` / `favorites` / `subjectiveViewed` / `fillSubmitted` / `examRecords` ≤1000），JSON 解析前拒绝超限；`ReportPage` 选择文件时预检 `file.size`；`backup` 单测扩至 12 条（含字节上限与集合上限）。
  - **章节练习范围筛选与答题卡**（提交号 `f8957b2`）：新增 `core/practiceFilter.ts`（`PracticeScope`：全部题目 / 未做 / 错题 / 收藏，与题型筛选叠加；口径：自动判分看 `answerLog`、填空看 `fillSubmitted`、主观题看 `subjectiveViewed`、错题看 `mistakes`、收藏看 `favorites`）及 3 条单测；`PracticePage` 新增「练习范围」筛选与各范围计数；`QuestionRunner` 新增可展开「答题卡」（当前 / 答对 / 答错 / 已作答 / 已看答案 / 未答状态，`aria-label="第 N 题"`，点击跳题并关闭），章节练习 / 错题重练 / 收藏重练 / 每日复习共用；`PracticePage` 测试扩至 3 条；无头 Chrome 7/7 项检查通过（含 1280 答题卡跳题与 390 无横向溢出）。
  - **路由级懒加载与渲染拆分**（提交号 `fda8454`）：仅 `HomePage` 同步加载，其余页面（含 `ReviewPage` / `MotivationPage` / `CommentsPage`）全部 `lazy` + 命名导出包装，`BankGate` 内用 `Suspense` 兜底；Markdown/KaTeX 拆为独立 chunk；主 JS gzip 92.39 kB（原 265.23 kB），`MarkdownView` chunk gzip 135.72 kB；路由懒加载冒烟检查 7/7 通过。
  - 验证与发布（文档提交 `4308839`）：`npm run verify` 全通过（validate 562 题 + audit 717 处公式 + test 163/163（31 个测试文件）+ build）；线上重新发布（actionId `3da9d0ac-04a5-472b-86c8-66f111816829`，published=true，线上入口 `index-D-Mvndjg.js`，`MarkdownView-6QeFp802.js` 与 `PracticePage-UqiiDbll.js` 均 200）；README / PRD / tech-design 已同步并推送 GitHub（`main` 至 `4308839`）。
  - 遗留问题：真实 iOS Safari / 微信内置浏览器人工走查与线上 `ADMIN_KEY` 管理员流程仍待用户本人验证；排行榜成绩为客户端本地上报属轻量激励（沿用 M6 风险说明）；CSP、PWA、首页题库数据按需加载等属后续可选优化（未实施）。
- 已完成 **友情链接模块**：新增 `src/content/friends.ts` 与 `FriendsPage`（`/friends` 独立懒加载，不经过 `BankGate`、不加载题库）；顶部导航新增第 10 个入口「友情链接」（位于「关于」前），移动端菜单改为手机 2 列 / `sm` 起 3 列并适配 10 项；页面为标题卡 + 三张外链卡片（数据结构刷题助手、镇在画中、DS-Visu），展示名称、标签、简介与域名，整卡新窗口打开并带 `noopener noreferrer`；桌面 3 列、平板 2 列、手机单列；同步 PRD F16 / A19 / A11、技术设计与 README。
  - 验证：相关测试 6/6 通过；`npm run verify` 全通过（validate 562 题 + audit + test 166/166（32 个测试文件）+ build，主 JS gzip 92.46 kB）；无头 Chrome 13/13 项检查通过：1280 三列且无溢出、1024 桌面 10 入口不溢出、390 移动菜单 10 项 2 列且跳转收起、友情链接页 390 单列 / 360 无溢出、外链 href / target / rel 与域名正确、0 控制台报错。
  - 提交号：`0ad7055`；线上重新发布（actionId `ed4b08d7-57e5-4501-be54-d188c9214c6b`，published=true，线上入口 `index-XNjYuFfb.js`，`FriendsPage-RVzpxG8O.js` 与 `index-Brg0SkXS.css` 200）。
- 已完成 **友情链接追加开源仓库**：`src/content/friends.ts` 新增 CopKnowledgeAide · GitHub / AtomGit / Gitee 三张「开源仓库」卡片，整卡新窗口打开并带 `noopener noreferrer`；页面现为 6 张卡片（三个站点 + 三个仓库，桌面两行三列、平板两列、手机单列）；同步更新 `FriendsPage` 测试、`App` 测试、README 截图与 PRD F16 / A19、技术设计。
  - 验证：相关测试 6/6；无头 Chrome 6/6 项检查通过（6 卡片、链接 / 域名 / 新窗口属性、1280 三列无溢出、390 单列无溢出、360 无溢出、0 控制台报错）；`npm run verify` 全通过（166/166，32 个测试文件）。
  - 提交号：`3584d9d`；线上重新发布（actionId `a85f30fa-12d8-41c4-b596-26563b10343a`，published=true，线上入口 `index-CiFWq0kq.js`，`FriendsPage-BpeUuVLW.js` 200，三个仓库地址均在线上 chunk 中）。
