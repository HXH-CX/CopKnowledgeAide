# 技术设计文档（Tech Design）：CopKnowledgeAide

> 阶段 3 产出 · 日期：2026-12-24 · 更新：2026-12-25（追加 Supabase 匿名评论区与移动端响应式适配） · 状态：待用户确认
> 上游文档：[需求研究](./research.md) · [PRD](./PRD.md)

## 1. 设计目标与约束

- **形态**：前端为纯前端静态单页应用（SPA），构建产物为静态文件，可本地运行或部署到任意静态托管（含 Qoder Sites）；仅匿名评论区通过 Supabase Edge Function 访问 Supabase Postgres 与私有 Storage，学习数据仍只存浏览器本地。
- **平台**：桌面端优先，设计基准宽度 ≥1280px；响应式适配手机 / 平板（≥360px）。Tailwind 断点：`sm` 640px、`md` 768px、`lg` 1024px。桌面端导航与双栏布局在 `lg+` 保持；`<lg` 导航折叠为下拉菜单，评论区与模拟考试侧栏转为单列；宽表格在卡片内横向滚动；触屏隐藏键盘快捷键提示；`<640px` 表单控件统一 16px 字号避免 iOS 自动缩放。
- **数据**：收藏、错题、答题记录、考试会话全部存浏览器本地（localStorage），刷新不丢；评论、回复、点赞、举报与图片元数据存 Supabase（仅保留规则内期限）。
- **题库**：按教材第六版第 1–8 章组织的结构化 JSON，随构建打包；录入后由校验脚本 + 单测兜底数据质量。
- **智能体**：讲题助手为规则版（读取题目预置字段），通过 `TutorProvider` 接口隔离，预留 LLM 实现；评论区内置独立规则审核智能体（服务端强制 + 前端预检，同一套规则模块）。
- **非目标**：账号系统、实时同步、原生移动端 App / 小程序、SSR；除评论区外不增加其他后端能力。

## 2. 技术选型

| 领域 | 选型 | 理由 |
|---|---|---|
| 框架 | React 18 + TypeScript 5 | 生态成熟、组件化适合多状态答题界面；TS 保证题库与业务逻辑类型安全 |
| 构建 | Vite 5 | 启动快、开箱 TS/JSX、`base:'./'` 便于任意子路径部署 |
| 路由 | React Router v6（`HashRouter`） | Hash 路由在静态托管上无需服务端重写规则，刷新不 404 |
| 状态管理 | Zustand + `persist` 中间件 | 轻量、无样板代码；持久化与版本迁移简单 |
| 样式 | Tailwind CSS | 快速实现清爽学院风设计令牌，避免全局样式冲突 |
| 公式渲染 | `react-markdown` + `remark-math` + `rehype-katex` + `katex` + `rehype-sanitize` | 题干/解析支持上下标与数学公式、简单表格/列表，且默认安全过滤 |
| 数据校验 | Zod | 题目 JSON、持久化数据结构校验；同时用于 `validate:bank` 脚本 |
| 测试 | Vitest（纯逻辑单测）+ 浏览器实点验收 | 判分、组卷、错题状态机、统计口径必须有单测 |
| 图标 | `lucide-react` | 简洁线性图标，契合学院风 |
| 评论区后端 | Supabase Free（Postgres + 私有 Storage + Edge Function/Deno + `supabase-js`） | 当前 Qoder Sites 套餐不支持后端；Supabase 免费额度足够、无需给访客登录；静态前端通过 CORS 仅允许本站的 HTTPS Function 调用 |

> 版本以创建项目时 `npm create vite` 拉取的最新稳定版为准（React 18/19、Vite 5/6 均可，接口不变）。

## 3. 整体架构

```
┌────────────────────────────── Browser (Desktop) ──────────────────────────────┐
│  React App (HashRouter)                                                        │
│  ┌───────────────┐   ┌──────────────────────────────────────────────────────┐  │
│  │   Pages/UI    │──▶│  Zustand Store (persist → localStorage `copknow:v1`) │  │
│  │  7 个导航页 +   │   │  progress / mistakes / favorites / exams / settings   │  │
│  │  答题/结果页   │◀──└──────────────────────────────────────────────────────┘  │
│  └───────┬───────┘                     ▲                                       │
│          │ 调用纯函数业务层               │ 写入                                   │
│          ▼                              │                                       │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │ core: grading │ assembleExam │ mistakeBook │ stats │ tutor(provider)      │  │
│  └───────────────────────────────▲─────────────────────────────────────────┘  │
│                                  │ 只读                                         │
│  ┌───────────────────────────────┴─────────────────────────────────────────┐  │
│  │ content: chapters.ts(1-8) + bank/ch1.json…ch8.json (import.meta.glob)    │  │
│  │ 按章异步加载后经 Zod schema 校验                                          │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────┘
```

**数据流**：用户答题 → 自动判分题经 `grading` 判分写 `answerLog` + 错题状态（`mistakeBook`），填空题写 `fillSubmitted` 对照内置答案，主观题写 `subjectiveViewed` → UI 从 store 派生统计（`stats`）→ 学习报告/首页展示。模拟考试额外维护 `activeExam` 会话，提交时自动判分题统一判分、填空题记录对照进度并落盘 `examRecords`。

**评论区数据流**：`CommentsPage`（懒加载 chunk）→ `lib/commentsApi.ts`（带 `apikey` + anon JWT + `X-Device-Id`，可选 `X-Admin-Key`）→ Supabase Edge Function `comments-api`（`verify_jwt = false`，CORS 白名单）→ 规则审核（`rules.mjs`）→ Postgres（service role，RLS 开启且无公开策略）与私有 Storage bucket `comment-images`。页面加载先 `POST /maintenance` 再 `GET /feed`；所有写接口前也执行维护。图片经 Function `/images/:id` 校验帖子可见性后流式返回，浏览器不直接访问 Storage。

## 4. 数据设计

### 4.1 章节与知识点

- **章节固定 8 个**：定义在 `src/content/chapters.ts`，`id` 为 `1`–`8`，`name` 对应第六版章名，另含 `shortName` 与一句简介：

| id | 名称 | shortName |
|---|---|---|
| 1 | 计算机系统概论 | 系统概论 |
| 2 | 运算方法和运算器 | 运算方法 |
| 3 | 存储系统 | 存储系统 |
| 4 | 指令系统 | 指令系统 |
| 5 | 中央处理器 | 中央处理器 |
| 6 | 总线系统 | 总线系统 |
| 7 | 外围设备 | 外围设备 |
| 8 | 输入/输出系统 | 输入输出系统 |

- **知识点**：题目上的 `topics: string[]`（如 `["Cache映射", "地址计算"]`）。知识点清单由题目汇总派生，不单独维护注册表；录题时按约定词典命名（后续可加 `topics.ts` 常量约束）。

### 4.2 题目 Schema（`src/content/schema.ts`，Zod）

```ts
type QuestionType = 'single' | 'multiple' | 'judge' | 'fill' | 'short' | 'calc';
type Difficulty = 'basic' | 'intermediate' | 'challenge'; // 基础/进阶/挑战

// 自动判分题：single/multiple/judge；对照答案题：fill（提交后对照内置答案，不判分）；主观题：short（简答，含名词解释/论述）/ calc（计算，含设计/应用/综合）
interface Question {
  id: string;              // 唯一，如 "ch3-001"（章节前缀 + 三位序号）
  chapterId: 1|2|3|4|5|6|7|8;
  type: QuestionType;
  difficulty: Difficulty;
  topics: string[];        // ≥1 个知识点标签
  stem: string;            // 题干，Markdown + $LaTeX$（无图时纯文本即可）
  options?: { key: 'A'|'B'|'C'|'D'|'E'|'F'; text: string }[]; // single/multiple 必填，2–6 项
  answer: string | string[] | boolean; // single: "A"；multiple: ["A","C"]；judge: true/false；fill: 不单独存（保留 acceptedAnswers 作题库参考答案）；主观题禁用
  acceptedAnswers?: string[];          // fill 必填（≥1 个参考答案字符串，不参与自动校验）
  answerDisplay?: string;  // 非主观题必填，展示用内置/标准答案，如 "C"、"1152"、"对"
  referenceAnswer?: string; // 主观题必填，参考答案（Markdown + $LaTeX$）
  hint?: string;           // ① 思路提示（不剧透答案）
  steps: string[];         // ② 关键步骤（非主观题 ≥1 条，每条一步逐条揭示；主观题可为空数组）
  analysis?: string;       // ③ 完整解答/补充说明（可选；无则用 steps 汇总）
  pitfalls?: string[];     // ④ 易错点（可选）
  aiDerived?: boolean;     // 原卷无答案、由 AI 推导时置 true，题干上方展示提示徽标
}
```

- 类型联动校验（Zod `superRefine`）：`single` 的 `answer` 必须是存在的选项 key；`multiple` 至少 2 个不重复 key；`fill` 必须有 `acceptedAnswers`；`judge` 的 `answer` 为布尔；非主观题必须有 `answerDisplay` 且 `steps` ≥1；主观题（`short`/`calc`）必须有 `referenceAnswer`、不得带 `options`/`answer`/`acceptedAnswers`/`answerDisplay`；`id` 全局唯一、以 `ch{chapterId}-` 开头。
- 样例（单选题）：

```json
{
  "id": "ch3-001",
  "chapterId": 3,
  "type": "single",
  "difficulty": "basic",
  "topics": ["Cache映射", "地址位数计算"],
  "stem": "某计算机主存地址为 32 位，按字节编址，Cache 数据区容量为 32KB，块大小为 64B，采用直接映射。则 Cache 地址中 tag 字段的位数为（  ）。",
  "options": [
    { "key": "A", "text": "15" },
    { "key": "B", "text": "16" },
    { "key": "C", "text": "17" },
    { "key": "D", "text": "18" }
  ],
  "answer": "C",
  "answerDisplay": "C（17 位）",
  "hint": "把主存地址拆成 tag / index / offset 三段，先算 offset 和 index 各占几位。",
  "steps": [
    "块大小为 64B = 2^6 字节，按字节编址，所以块内地址 offset 占 6 位。",
    "Cache 行数 = 32KB ÷ 64B = 512 = 2^9，直接映射下 index 占 9 位。",
    "tag 位数 = 主存地址位数 − index 位数 − offset 位数 = 32 − 9 − 6 = 17 位。",
    "对照选项，tag 字段为 17 位，选 C。"
  ],
  "pitfalls": ["直接映射的 tag 不含 index 和 offset 的位", "KB 要写成 2 的幂再参与指数运算"]
}
```

> 说明：以上为格式示例；正式题目与解析以 `raw/` 资料整理并人工核对后为准，入库前保证 `answer` 与 `answerDisplay` 一致。

### 4.3 题库文件与加载

```
src/content/
  chapters.ts        // 8 章元数据
  schema.ts          // Zod schema + 类型导出
  bank/
    ch1.json … ch8.json   // 每章一个 JSON 数组，可先空数组
  index.ts           // import.meta.glob 汇总 + 校验 + 导出
```

- `index.ts` 用 `import.meta.glob('./bank/ch*.json', { import: 'default' })` 按章注册加载器，由 `loadChapter` / `loadAllQuestions` 异步加载并校验后按章序重建 `QUESTIONS`、`questionsByChapter` 与 `byId` 索引。
- 开发模式校验失败直接 `throw`（带题目 id 与字段路径）；生产模式记录 `console.error` 并跳过非法题。
- `npm run validate:bank`（`scripts/validate-bank.mjs`，用 `tsx` 运行）对 `bank/*.json` 全量校验并输出每章题量、题型/难度分布统计，录题后必跑。
- `npm run audit:bank`（`scripts/audit-bank.mjs`，用 `tsx` 运行）额外审计 KaTeX 公式解析、未配对 `$`、占位/样板文案、判断题旧模板提示、单选 hint 剧透、答案引用、判断题结论与重复题干。

### 4.4 本地持久化数据（Zustand persist，key `copknow:v1`，数据结构 version 7）

```ts
interface PersistedState {
  version: 7;

  // 自动判分题答题流水：每次提交一条，统计唯一数据源（上限 5000 条，超出丢弃最旧）
  answerLog: {
    questionId: string;
    chapterId: number;
    correct: boolean;
    source: 'practice' | 'exam' | 'mistake-retry' | 'favorite-retry';
    ts: number;            // epoch ms
  }[];

  // 错题本（自动判分题自动收录；填空 / 主观题手动加入，wrongCount=0、manual=true）
  mistakes: Record<string, {
    wrongCount: number;    // 累计答错次数（手动加入题为 0）
    streak: 0 | 1;         // 错题重练连续答对次数（达到 2 即移出；手动加入题恒为 0）
    firstWrongAt: number;
    lastWrongAt: number;
    manual?: boolean;      // true 表示手动加入
    reason?: 'concept' | 'calculate' | 'read' | 'memory' | 'other';  // v7：可选错误原因
    note?: string;         // v7：可选个人笔记（纯文本 ≤200 字，去除首尾空白后非空才写入）
  }>;

  favorites: string[];     // questionId 列表（保持收藏时间顺序，含主观题）

  // 主观题看答案进度：questionId -> 最近一次点击「显示答案」的时间；仅用于进度，不计正确率
  subjectiveViewed: Record<string, number>;

  // 填空题对照进度：questionId -> 最近一次提交时间；仅用于进度，不计正确率
  fillSubmitted: Record<string, number>;

  // 进行中的章节练习（最多 1 个，离开页面/刷新后可恢复）
  activePractice: ActivePracticeSession | null;

  // 进行中的错题重练 / 收藏重练 / 今日复习 / 薄弱章专项（最多 1 个，完成返回或范围变化时重置）
  activeRetry: ActiveRetrySession | null;

  // 模拟考试（抽自动判分题与填空题，填空交卷后不计分）
  activeExam: ExamSession | null;    // 最多 1 场未交卷
  examRecords: ExamRecord[];         // 已交卷记录（用于结果页刷新回看）

  // 本地设置（随持久化与备份保存；激励模块使用）
  settings: {
    dailyGoal: 10 | 20 | 30 | 50;       // 每日有效刷题目标，默认 20
    leaderboardOptIn: boolean;          // 是否参加匿名周榜，默认 false（不参与）
    leaderboardNickname: string;        // 匿名昵称（最多 12 字符），默认空
  };
}

interface SessionProgress {
  index: number;           // 当前题号
  phase: 'running' | 'summary';
  attempts: Record<string, { userAnswer: string | string[] | boolean; correct: boolean | null; mastered?: boolean }>;
  viewedIds: Record<string, boolean>;       // 本次会话中已看答案的主观题
  selfMastered: Record<string, boolean>;    // 本次会话中已掌握的主观/填空题
}

interface ActivePracticeSession extends SessionProgress {
  chapterId: number;
  order: 'sequential' | 'random';
  typeFilter: 'all' | 'single' | 'multiple' | 'judge' | 'fill' | 'short' | 'calc';
  questionIds: string[];   // 本次练习题序（随机练习顺序）
  startedAt: number;
  updatedAt: number;
}

interface ActiveRetrySession extends SessionProgress {
  kind: 'mistake-retry' | 'favorite-retry' | 'daily-review' | 'weak-review';
  chapterId: number | null;  // 重练时的章节筛选（null 表示全部章节）
  filterKey?: string;        // v7：筛选 / 日期标识；错题重练筛选为 c{chapter}|r:{reason}|t:{topic}，今日复习为北京日期，薄弱章专项为 weak:{北京日期}
  questionIds: string[];
  startedAt: number;
  updatedAt: number;
}

interface ExamSession {
  id: string;              // crypto.randomUUID()
  chapterIds: number[];
  questionIds: string[];   // 抽题顺序即试卷题序
  durationSec: number;
  startedAt: number;       // epoch ms，用于恢复倒计时
  answers: Record<string, string | string[] | boolean>;
  marked: string[];        // 标记“不确定”的题
  status: 'active';
}

interface ExamRecord {
  id: string;
  submittedAt: number;
  durationSec: number;
  usedSec: number;
  chapterIds: number[];
  questionIds: string[];
  answers: Record<string, string | string[] | boolean>;
  results: { questionId: string; correct: boolean; userAnswer: ...; }[];
  correctCount: number;
  totalCount: number;
}
```

- 持久化使用 `zustand/middleware` 的 `persist`，key 仍为 `copknow:v1`，内部 `version: 7`；`migrate` 将 v1–v6 数据补 `subjectiveViewed`（仅 v1 需补）、`fillSubmitted: {}`（仅 v1/v2 需补）、`activePractice: null`（仅 v1–v3 需补）、`activeRetry: null`（v1–v4 需补），并统一通过 `normalizeSettings` 补齐/校验 `settings`（非法目标回退 20，昵称截断到 12 字符，`leaderboardOptIn` 仅 `true` 生效）；v6 错题记录没有 `reason`/`note` 仍合法，v7 新字段均为可选。
- 备份文件 `BACKUP_VERSION = 7`，包含 `settings`、错题 `reason`/`note` 与 `activeRetry.filterKey` / 4 种 `kind`；`parseBackup` 按 v7 → v6 → v5 → v4 → v3 → v2 → v1 依次兼容并升级为 v7（v6 保留 `settings`，v5 及更早补默认 `settings`）；导入先校验文件 ≤ 2 MB（`BACKUP_MAX_BYTES`，按 UTF-8 字节）及集合上限（`answerLog` ≤ 5000，`mistakes` / `favorites` / `subjectiveViewed` / `fillSubmitted` / `examRecords` ≤ 1000），`ReportPage` 选文件时先检查 `file.size`。
- 不持久化派生态（正确率、进度、每日复习队列、薄弱章专项顺序等一律由 `answerLog`/`mistakes`/`favorites`/`subjectiveViewed`/`fillSubmitted` 实时计算）。

### 4.5 评论区数据模型（Supabase Postgres + Storage）

迁移文件：`supabase/migrations/20261225000000_comments.sql`。评论数据不使用 Zustand/localStorage 保存（仅设备标识存 localStorage 键 `copknow:comments-device`）。

```sql
comment_posts (
  id uuid PRIMARY KEY, device_hash text NOT NULL, ip_hash text NOT NULL,
  created_day text NOT NULL,              -- 北京时间 YYYY-MM-DD
  created_at timestamptz NOT NULL,
  tag text NOT NULL,                      -- bug | question | suggestion
  title text NOT NULL, body text NOT NULL,
  status text NOT NULL DEFAULT 'active',  -- active | curated | hidden
  curated_day text, curated_until_day text,
  report_count integer NOT NULL DEFAULT 0,
  moderation jsonb NOT NULL DEFAULT '{}',
  UNIQUE (device_hash, created_day)       -- 每浏览器每天 1 条新帖
);
comment_replies (
  id uuid PRIMARY KEY, post_id uuid NOT NULL REFERENCES comment_posts(id) ON DELETE CASCADE,
  device_hash text NOT NULL, ip_hash text NOT NULL,
  created_day text NOT NULL, created_at timestamptz NOT NULL,
  body text NOT NULL, status text NOT NULL DEFAULT 'active', -- active | hidden
  report_count integer NOT NULL DEFAULT 0, moderation jsonb NOT NULL DEFAULT '{}'
);
comment_likes (
  post_id uuid NOT NULL REFERENCES comment_posts(id) ON DELETE CASCADE,
  device_hash text NOT NULL, ip_hash text NOT NULL,
  created_day text NOT NULL, created_at timestamptz NOT NULL,
  PRIMARY KEY (post_id, device_hash)
);
comment_reports (
  target_type text NOT NULL, target_id uuid NOT NULL, device_hash text NOT NULL,
  created_day text NOT NULL, created_at timestamptz NOT NULL,
  PRIMARY KEY (target_type, target_id, device_hash)
);
comment_images (
  id uuid PRIMARY KEY, device_hash text NOT NULL,
  post_id uuid REFERENCES comment_posts(id) ON DELETE CASCADE,
  object_path text NOT NULL UNIQUE, mime text NOT NULL,
  width integer NOT NULL, height integer NOT NULL, size_bytes integer NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending | attached
  created_day text NOT NULL, created_at timestamptz NOT NULL
);
```

- 所有表 `enable row level security` 且不创建公开策略，并 `revoke all ... from anon, authenticated`；只有 Edge Function 的 service role 能访问。
- Storage：私有 bucket `comment-images`；对象路径由服务端生成 `comments/<uuid>.<ext>`，不接受客户端路径。前端不持有 service role key。
- 索引：`comment_posts(created_day,status)`、`comment_posts(status,curated_until_day)`、`comment_replies(post_id,created_at)`、`comment_replies(device_hash,created_day)`、`comment_likes(post_id)`、`comment_likes(device_hash,created_day)`、`comment_reports(target_type,target_id)`、`comment_reports(device_hash,created_day)`、`comment_images(post_id)`、`comment_images(status,created_at)`、`comment_images(device_hash,created_day)`。
- 清理与 Top3：见 `rules.mjs` 的 `planRetention` / `selectTopPosts` 与 Function 的 `runMaintenance`；保留口径与 PRD F11 一致（同分按 `created_at` 升序、再按 `id` 升序；`curated_until_day = addDays(created_day, 3)`，`< today` 即删除）。

### 4.6 每周匿名排行榜数据模型（Supabase Postgres）

迁移文件：`supabase/migrations/20261225010000_leaderboard.sql`。与评论区共用同一 Supabase 项目与 `comments-api` Edge Function，不与本地学习数据混存。

```sql
leaderboard_entries (
  week_start text NOT NULL,               -- 北京时间周一 YYYY-MM-DD
  device_hash text NOT NULL,              -- 设备 sha256 哈希（与评论区同一算法）
  ip_hash text NOT NULL,                  -- IP sha256 哈希，仅用于服务端限频/排查，不返回前端
  nickname text NOT NULL,                 -- 审核通过后的匿名昵称 2–12 字符
  score integer NOT NULL CHECK (0..700),  -- 本周积分：每日有效刷题封顶 100，周上限 700
  days integer NOT NULL CHECK (0..7),     -- 本周活跃天数
  streak_days integer NOT NULL CHECK (0..60), -- 当前连续打卡天数
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (week_start, device_hash)   -- 每设备每周 1 条，同周积分只升不降
);
CREATE INDEX leaderboard_entries_rank_idx
  ON leaderboard_entries (week_start, score DESC, days DESC, updated_at ASC);
```

- RLS 开启且无公开策略，`revoke all ... from anon, authenticated`，仅 `service_role` 有 select/insert/update/delete 权限；浏览器只能经 Edge Function 访问（前端不持有 service role key）。
- 排序：`score DESC, days DESC, updated_at ASC, created_at ASC`，只取前 50；同设备 `me` 单独查询，未进前 50 仍返回我的成绩且 `rank = null`。
- 周重置与清理：`week_start = beijingWeekStart(now)`（北京时间周一；周日归上一周）；`runMaintenance` 删除 `week_start < addDays(currentWeekStart, -7)` 的旧周记录（保留当前周与上一周，防止跨时区边界问题）。
- 隐私：响应映射只含 `rank / nickname / score / days / streakDays / updatedAt / isMe`，永不返回 `device_hash` 或 `ip_hash`。

## 5. 核心业务逻辑（纯函数模块，全部配 Vitest 单测）

### 5.1 `core/grading.ts`

- `judge(question, userAnswer): boolean`
  - `single`：字符串相等。
  - `multiple`：集合完全相等（排序后比较），少选/多选/错选判错。
  - `judge`：布尔相等。
  - `fill`/`short`/`calc`：不参与自动判分，`judge` 返回 `false`；填空题由 UI 展示「你的答案 / 内置答案」供自行核对，主观题展示 `referenceAnswer`。
- `formatUserAnswer(question, userAnswer)`：用于结果页/错题本展示（如多选 "A、C"，判断 "对/错"）。

### 5.2 `core/assembleExam.ts`

- 输入：`{ chapterIds, count, pool }`，输出：`questionIds`（长度 ≤ count）。
- 抽题规则：
  1. 过滤出所选章节的**非主观题**（单选/多选/判断/填空，跳过 `short`/`calc`）；其中填空题只对照答案、不计分；若不足 count，先用全部并在返回中带 `actualCount` 供 UI 提示；组卷设置页也按同一口径统计。
  2. **名额分配**：按各章节可用题量占比计算 `quota_i = count * n_i / N`，取整数部分，剩余名额按小数部分从大到小（最大余数法）分配；某章题量小于名额则封顶并把多余名额再按余数分给其他章。
  3. 每章内部 Fisher–Yates 洗牌后取前 `quota_i` 题；最后整体洗牌得到试卷题序。
- 纯函数、注入随机源（默认 `Math.random`）便于单测。

### 5.3 `core/examHistory.ts`

- `summarizeExamRecord(record, bank)`：从 `examRecords` 的 results 计算考试摘要 `{ autoTotal, autoCorrect, accuracy, fillCount }`；仅统计题库中存在的自动判分题（单选 / 多选 / 判断），填空题单列 `fillCount` 不计分，忽略主观题与未知题目；无自动判分题时 `accuracy = null`。

### 5.4 `core/mistakeBook.ts`（状态机）

| 事件 | 当前状态 | 结果 |
|---|---|---|
| `recordWrong(qid)`（任何来源答错） | 不在错题本 | 入本：`wrongCount=1, streak=0` |
| `recordWrong(qid)` | 已在错题本 | `wrongCount+1, streak=0` |
| `recordRetryCorrect(qid)`（错题重练答对） | 在错题本 `streak=0` | `streak=1`（显示「已连对 1 次」） |
| `recordRetryCorrect(qid)` | 在错题本 `streak=1` | **移出错题本**，返回 `{ removed: true }` 供 UI 提示「已掌握」 |
| `removeManually(qid)` | 在错题本 | 移出 |
| 收藏/章节练习/模拟考中答对同一错题 | 在错题本 | 不改变状态（只有「错题重练」计入连对；避免非重练场景误清错题） |
| `addManual(qid)`（填空 / 主观题「加入错题本」） | 不在错题本 | 入本：`wrongCount=0, streak=0, manual=true` |
| `addManual(qid)` | 已在错题本 | 不改变状态 |
| 填空 / 主观题错题重练点「我已掌握」 | 在错题本 | 直接移出（不走连对计数） |

### 5.5 `core/stats.ts`（口径与 PRD F7 一致）

- `chapterStats(state, bank)`：每章 `{ total, uniqueDone, attempts, correctAttempts, accuracy, mistakeCount, subjectiveTotal, subjectiveViewed, fillTotal, fillSubmitted }`；
  - `total` = 该章全部题目数（自动判分 + 填空 + 主观）；`subjectiveTotal`/`fillTotal` 分别对应该章主观题数/填空数；
  - `attempts/correctAttempts/accuracy` 仅来自自动判分题（单选/多选/判断）的 `answerLog`（按 `chapterId` 聚合，`accuracy = correct/attempts`，无作答为 `null`）；填空与主观题不进入正确率；
  - `uniqueDone` = 该章自动判分题在 `answerLog` 中出现过的不同题目数 + 填空题在 `fillSubmitted`（含旧版 `answerLog` 填空记录）中出现过的不同题目数 + 主观题在 `subjectiveViewed` 中出现过的不同题目数；
  - `fillSubmitted` = 该章已提交过的不同填空题数；`subjectiveViewed` = 该章主观题已看答案的不同题目数；
  - `mistakeCount` = 该章当前错题本中的题目数（含填空/主观题手动加入）。
- `topicStats(state, bank)`：按自动判分题的 `topics` 展开聚合（一题多标签分别计入）→ `{ topic, chapterId, attempts, wrongCount, accuracy }[]`；过滤 `attempts ≥ 3`，按 `wrongCount` 降序取 Top 10 给 UI；填空与主观题不计入。
- `weakChapters(state, bank)`：`attempts ≥ 5 && accuracy < 0.6`，按 `accuracy` 升序（仅自动判分题口径）。
- `overview(state, bank)`：`{ uniqueDoneTotal, attempts, correctAttempts, accuracy, mistakeCount, favoriteCount, objectiveTotal, subjectiveTotal, subjectiveViewedTotal, fillTotal, fillSubmittedTotal }` 供首页卡片；`uniqueDoneTotal` 口径同章节进度（自动判分已做 + 填空已提交 + 主观已看答案去重）。
- `latestPractice(source, bank)`：合并自动判分作答、填空题提交与主观题看答案时间戳，取最新一条；填空按 `objective` 类型返回用于首页继续练习。
- `dailyActivity(state, bank, days = 7, now)`：按本地日期把最近 N 天的 `answerLog` 自动判分题聚合为 `{ date, label, attempts, correctAttempts, accuracy }[]`（按日期升序，未作答日也在结果中且 `accuracy = null`）；用于学习报告近 7 天趋势。
- `typeStats(state, bank)`：按题库中存在的自动判分题型（`single` / `multiple` / `judge` 顺序）统计 `{ type, attempts, correctAttempts, accuracy }`，无作答时 `accuracy = null`。

### 5.6 `core/tutor.ts`（规则版助手 + 预留接口）

```ts
interface TutorProvider {
  id: string;                                  // 'rule' | 未来 'llm'
  getHint(q: Question): string | null;         // ① 思路提示
  getSteps(q: Question): string[];             // ② 关键步骤（逐条揭示）
  getSolution(q: Question): { answerDisplay: string; analysis?: string }; // ③ 完整答案
  getPitfalls(q: Question): string[];          // ④ 易错点
}
```

- MVP 只有 `RuleTutorProvider`：直接读取题目预置字段；字段缺失时对应层级显示"暂无提示"。
- 未来 `LlmTutorProvider` 只需实现同一接口（可另加异步追问方法），UI 组件 `LayeredHint` 不感知来源。
- 「讲题追问」UI 逻辑：`LayeredHint` 组件接收 `question` 与 `mode: 'after-correct' | 'after-wrong' | 'review'`；答错时默认仅展开思路提示，关键步骤逐条点击揭示；答对/回顾时默认展开完整解析。

### 5.7 评论区规则模块与 Edge Function 接口

**共享规则模块** `supabase/functions/comments-api/rules.mjs`（纯 ESM，无 Deno/Node 依赖；前端经 `src/core/commentsRules.ts` 复用，单测直接覆盖）：

- 常量：`LIMITS`（标题 2–50、正文 2–500、回复 1–300、图片 ≤1MiB/≤2 张/天 6 张、每设备每天 1 帖/8 回复/60 赞/20 举报、IP 上限等）、`POST_TAGS`。
- 时间：`beijingDayKey(date)`（固定 UTC+8）、`beijingWeekStart(date)`（北京时间周一 `YYYY-MM-DD`）、`addDays(dayKey, n)`、`beijingDayRange`。
- 排行榜常量（`LIMITS`）：Top 50、昵称 2–12 字符、单日积分上限 100、周上限 700、每设备每天上报 20 次、最长连续打卡 60 天、旧周保留当前周 + 上一周。
- 文本规范化与审核：`normalizeForModeration`（NFKC、转小写、去零宽/控制字符、去空白标点、常见符号/数字替换）→ `moderateContent({ title, body })` 返回 `{ allowed, score, categories:[{ id,label,severity }], suggestion, summary }`；词库 + 正则覆盖违法、色情低俗、暴恐自残、赌博诈骗、毒品违禁、广告引流、隐私联系方式（手机/身份证/邮箱/QQ/微信/URL）、辱骂骚扰、灌水刷屏；高风险或中风险累计达到阈值即拒绝，不回显命中词；保存 `summary`（仅类别与分值）。
- 图片校验：`inspectImage(bytes)` 校验魔数与结构（PNG 逐 chunk + CRC、JPEG 段解析且拒绝 EXIF/XMP/注释、WebP RIFF/VP8 且拒绝 EXIF/XMP/动图）、尺寸 16–1600、大小 ≤1MiB、拒绝尾部附加数据；返回 `{ ok, mime, width, height, size, ext }` 或安全错误码。
- 排序/保留：`selectTopPosts(posts, scoreById, limit=3)`（score=赞+有效回复，同分 `createdAt` 升序、`id` 升序）；`curatedUntilDay(dayKey)`；`isPubliclyVisible(post, today)`；`buildFeed` 等纯函数。

**Edge Function** `supabase/functions/comments-api/`（`supabase/config.toml` 中 `verify_jwt = false`；源码含 `index.ts`、`app.mjs`、`rules.mjs`、`rules.d.mts`）：

| 方法与路径 | 说明 |
|---|---|
| `GET /config` | 返回 `adminEnabled`、`limits`、`tags`；不读库 |
| `POST /maintenance` | 执行惰性维护（Top3 转精选、过期/落选/隐藏清理、过期 pending 图片清理），返回 `today` 与删除数量 |
| `GET /feed` | 返回 `today`、`todayPosts`（今日 active）、`curated`（`status=curated` 且未过期，按 `curated_day` 倒序）、`quota`、`limits`、`serverNow`；按设备返回 `likedByMe` / `reportedByMe` / `isMine` |
| `POST /posts` | 校验 `tag/title/body/imageIds`、设备额度、规则审核；校验图片归属与 pending 状态；创建帖子并绑定图片（≤2 张） |
| `POST /posts/:id/like` | body `{ action: 'like' \| 'unlike' }`；幂等；校验可见性与点赞日额度 |
| `POST /posts/:id/replies` | 校验回复文本、每日额度与审核；创建一级回复 |
| `POST /reports` | body `{ targetType: 'post' \| 'reply', targetId }`；每设备去重；同一目标第 3 个不同设备举报后置 `hidden` |
| `POST /images` | 原始二进制上传（`Content-Type` 为 PNG/JPEG/WebP）；`inspectImage` 严格校验后存私有 bucket + pending 行；返回尺寸/类型 |
| `DELETE /images/:id` | 仅设备本人可删除 pending 图片（提交失败时清理） |
| `GET /images/:id` | 仅当图片已 attached 且所属帖子公开可见时返回字节；严格响应头 |
| `GET /admin/hidden` | 需 `X-Admin-Key`；列出隐藏帖子/回复 |
| `DELETE /admin/posts/:id`、`DELETE /admin/replies/:id` | 需 `X-Admin-Key`；物理删除并清理关联记录与 Storage 对象 |
| `POST /admin/posts/:id/restore`、`POST /admin/replies/:id/restore` | 需 `X-Admin-Key`；隐藏内容恢复（过期的帖子拒绝恢复） |
| `GET /leaderboard` | 返回当前北京周的 `weekStart / weekEnd / entries`（Top 50，含 `rank` 与 `isMe`）、`me`（本设备条目，可能未入榜）、`limits`、`serverNow`；不返回设备/IP 哈希 |
| `POST /leaderboard/report` | body `{ nickname, score, days, streakDays }`；校验范围与 `score ≤ days × 100`、`days ≤ score`；昵称复用共享规则审核；每设备每天最多 20 次上报；同设备同周已有记录时积分只升不降，可更新昵称与 `updated_at`；插入冲突（23505）回退为更新 |
| `DELETE /leaderboard/me` | 删除本设备当前周的榜单条目（幂等）；退出并删除成绩 |

- **身份与限频**：`X-Device-Id`（16–64 位小写十六进制）→ SHA-256 加盐 `device_hash`；IP 取 `x-forwarded-for` / `x-real-ip` 首项并哈希为 `ip_hash`；不存原始值。日期均按 UTC+8。`comment_posts(device_hash, created_day)` 唯一约束兜底并发；点赞/举报主键兜底重复；回复/点赞/图片/举报按设备哈希 + 日期计数限频，帖子/回复/点赞/图片另有单 IP 宽松上限。
- **错误约定**：JSON `{ error: code, message?, categories?, requestId? }`；不返回 SQL/Storage 原始错误。主要 code：`invalid_input`、`device_required`、`moderation_blocked`、`daily_post_limit`、`rate_limited`、`not_found`、`admin_required`、`admin_not_configured`、`invalid_upload`、`payload_too_large`、`service_unavailable`。排行榜复用同一错误格式与 `Origin`/限频中间件。
- **CORS 与请求限制**：允许来源 = `https://cop-quiz-f75gxhr5rba.qoder.zone` + 本地开发来源（`http://localhost:5173`、`http://127.0.0.1:5173`），可由 `ALLOWED_ORIGINS` 追加；`OPTIONS` 返回允许的方法/头；不使用 Cookie；JSON 请求体 ≤ 8KB，图片 ≤ 1.1MB（流式计字节）；写接口检查 `Origin`（若存在）在白名单内。前端使用 `apikey` + anon key 调用，Function 内只使用服务端注入的 `SUPABASE_SERVICE_ROLE_KEY`；`ADMIN_KEY` 为 Supabase Secret，常量时间比较，未配置时管理接口返回 `admin_not_configured`。
- **本地验证**：`dev/comments-local-server.mjs` 用内存 fake Supabase + fake Storage 运行 `app.mjs`（不进入部署包），`npm run dev:comments` 启动；生产函数入口 `index.ts` 通过 `npm:@supabase/supabase-js@2` 创建真实客户端与 Storage 适配器。

### 5.8 `core/motivation.ts`（刷题激励口径与纯派生）

- **输入**：`MotivationSource` = 现有 `StatsSource`（`answerLog / mistakes / favorites / subjectiveViewed / fillSubmitted`）+ `examRecords`；不新增持久化字段（除 `settings`）。
- **有效刷题**：`effectiveDailyCounts(source, bank)` 按北京日（`beijingDayKey`）构造 `Map<dayKey, Set<questionId>>`：`answerLog` 仅统计题库中自动判分题（`ts`）、`fillSubmitted` 统计填空题（时间戳）、`subjectiveViewed` 统计主观题（时间戳）；同题同日去重，最后转为每日计数。
- **每日目标**：`dailyGoalProgress(source, bank, goal, now)` 返回 `today / todayCount / goal / percent / met / remaining / recent[7]`；`goal` 不在 10/20/30/50 中时回退 20；`recent` 为近 7 天（含今天）计数与是否达标。
- **连续打卡**：`streakStats(source, bank, now)`：今日已练则从今日向前数连续活跃日；今日未练但昨日已练则从昨日向前数（不断签）；否则当前为 0；`longest` 取历史最长连续，`activeDays` 为累计有记录天数。
- **每周积分**：`weeklyProgress` 取 `beijingWeekStart(now)` 起 7 天，按日 `min(count, 100)` 求和（周上限 700），统计活跃天数；`buildLeaderboardReport` 输出 `{ score, days, streakDays }`（连续天数截断到 60）。
- **成就**：`achievements(source, bank, now)` 返回 17 个纯派生徽章（含 `id / title / description / icon / current / target / unit / progress / unlocked`），覆盖首次做题、累计完成 50/100/300/全库、累计答对 100、作答 ≥100 且正确率 ≥80%、连续 3/7/14 天、单日 20 道、单章 100%、全章开始、挑战题答对 5、填空 10、收藏 5、模考 3；`achievementSummary` 统计解锁数。
- **昵称预检**：`checkLeaderboardNickname(raw)` 复用共享 `validateText`（2–12 字符、单行）与 `moderateContent`，并要求至少含文字/字母/数字；返回 `{ ok: true, text }` 或 `{ ok: false, message }`，与后端同规则。
- 单测覆盖北京时间跨日去重、目标回退、连续打卡断档/延续、单日 100 与周 700 封顶、上报载荷、17 成就解锁与门槛、昵称预检。

### 5.9 `core/reviewQueue.ts`（每日复习队列与薄弱章专项）

- **输入**：`StatsSource`（`answerLog / mistakes / favorites / subjectiveViewed / fillSubmitted`）与全库题目；复用 `stats.weakChapters`（自动判分作答 ≥5 且正确率 <60%）与 `commentsRules.beijingDayKey`。
- **每日复习（`mode: 'daily'`）**：`buildReviewQueue(source, bank, { now })` 默认 `DAILY_REVIEW_SIZE = 15`，按以下顺序去重选取：
  1. 错题巩固：`mistakes` 中能映射到题库的题，按 `streak` 升序、`wrongCount` 降序、`lastWrongAt` 升序、题号升序；
  2. 薄弱章节：按 `weakChapters` 排序，最多补 6 题，章内按 `seededKey(北京日期, 题号)` 稳定排序；
  3. 收藏回看：最多补 3 题，按 `fav:{北京日期}` 稳定排序；
  4. 待练新题：未在 `answerLog`（自动判分题）、`fillSubmitted`（填空）、`subjectiveViewed`（主观题）中出现的题，按章节 + `seededKey` 排序；
  5. 仍不足 15 题时按 `rest:{北京日期}` 稳定排序补齐。
- **薄弱章专项（`mode: 'weak'`）**：无薄弱章返回空队列；有薄弱章时先选薄弱章内错题，其余薄弱章题目按薄弱排名 + 日期种子排序，最多 `WEAK_REVIEW_SIZE = 15` 题；`counts` 为 `mistake / weak / favorite / new` 四类计数。
- **稳定性**：`seededKey` 使用 FNV-1a 对 `seed + id` 取 32 位哈希并拼题号比较，`day = beijingDayKey(now)`，同一天内列表顺序不变、跨天重新生成。
- 单测覆盖空数据生成 15 道新题与同日稳定、错题优先排序、薄弱章与收藏补足、薄弱专项空队列与仅薄弱章出题且错题优先。

### 5.10 `core/practiceFilter.ts`（章节练习范围筛选）

- **范围**：`PracticeScope = 'all' | 'unanswered' | 'wrong' | 'favorite'`；`PRACTICE_SCOPE_META` 提供中文标签（全部题目 / 未做 / 错题 / 收藏）。
- **口径**：`doneQuestionIds` 与章节进度 / 有效刷题一致（自动判分题看 `answerLog`、填空看 `fillSubmitted`、主观题看 `subjectiveViewed`，仅统计传入题目且忽略题库外记录）；错题取 `mistakes` 中存在的题，收藏取 `favorites` 中存在的题；`filterPracticeQuestions(questions, source, scope)` 返回筛选后题目，`practiceScopeCounts` 返回四类计数。
- 单测覆盖未做去重口径、错题 / 收藏交集、计数与筛选一致及忽略题库外历史记录。

## 6. 路由与页面/组件设计

| 路由（HashRouter） | 页面组件 | 说明 |
|---|---|---|
| `/` | `HomePage` | 概览卡片 + 继续练习 + 今日复习摘要卡 + 一键专项（只练错题 / 只练收藏 / 只练薄弱章，无数据时置灰）+ 薄弱章节摘要 |
| `/review` | `ReviewPage` | 今日复习（`?mode=weak` 为薄弱章专项）：调用 `buildReviewQueue` 预览构成与清单，开始后复用 `QuestionRunner`（来源 `mistake-retry`、`sessionKind="retry"`），会话写入 `activeRetry`（`daily-review` / `weak-review` + `filterKey`），当天刷新自动恢复；不占导航入口 |
| `/practice` | `ChapterListPage` | 8 张章节卡片（题目统计来自 `chapterStats`） |
| `/practice/:chapterId` | `PracticePage` | 设置态（顺序/随机、题型筛选、练习范围全部题目/未做/错题/收藏，范围逻辑在 `core/practiceFilter.ts`）→ 答题态（逐题即时反馈）；会话持久化在 `activePractice`，进入章节/首页「继续练习」自动恢复上次题号与作答，答题页可「重新设置」返回设置态 |
| `/practice/search` | `QuestionSearchPage` | 关键词 + 按章节分组的「章节::知识点」下拉筛选，匹配逻辑在 `core/searchQuestions.ts`（`searchQuestions` 多词 AND、主字段命中优先于仅选项命中；`collectTopics` 按章节聚合题数）；筛选条件同步 URL 的 `q` / `topic` / `chapter`；空输入引导、无结果空状态与清空筛选；结果最多展示 50 条并跳转单题练习 |
| `/practice/item/:questionId` | `QuestionItemPage` | 从全库按 id 取单题，复用 `QuestionRunner`（单题数组、来源 `practice`、不持久化章节会话）；「返回搜索」按 URL 参数还原搜索页条件；题目不存在时重定向 `/practice/search` |
| `/exam` | `ExamSetupPage` | 章节多选、题量、时长（默认全选/20 题/30 分钟）；若有 `activeExam` 提示"有未交卷考试：继续/放弃重开"；下方「历史考试」按交卷时间倒序列出 `examRecords`（`core/examHistory.ts` 摘要），点击回到 `/exam/:id/result` |
| `/exam/:examId` | `ExamPage` | 倒计时 + 答题卡 + 交卷；未交卷刷新自动恢复（从 `activeExam` 读，剩余时间 = `durationSec - (now - startedAt)/1000`，≤0 自动交卷） |
| `/exam/:examId/result` | `ExamResultPage` | 从 `examRecords` 读取该 id；含各章正确率与逐题回顾 |
| `/mistakes` | `MistakeBookPage` | 章节 chips + 错误原因 / 知识点下拉组合筛选、列表展示原因标签与笔记、行内编辑（原因 chips + ≤200 字 textarea + 字数统计，调用 `setMistakeMeta`）、按筛选结果开始重练（携带 `chapter` / `reason` / `topic` 参数）、手动移出与撤销 |
| `/mistakes/retry` | `MistakeRetryPage` | 重练答题页（复用 `QuestionRunner`，来源 `mistake-retry`）；解析 `chapter` / `reason` / `topic` 过滤错题并生成 `filterKey`；`lib/retrySession.ts` 的 `resolveRetrySession` 校验 `activeRetry`（题型、章节筛选、`filterKey`、题序仍在当前池、题号合法）决定恢复或新建会话，完成后返回清空 |
| `/favorites` | `FavoritesPage` | 收藏列表、筛选、取消收藏、开始重练 |
| `/favorites/retry` | `FavoriteRetryPage` | 复用 `QuestionRunner`，来源 `favorite-retry`；同样通过 `activeRetry` 恢复上次重练进度 |
| `/report` | `ReportPage` | 近 7 天答题趋势（柱状图）+ 按题型正确率 + 章节统计表 + 知识点错误 Top + 薄弱章节卡片（含「只练薄弱章」链接）+ 清空数据入口 |
| `/about` | `AboutPage` | 关于页：站点信息、创作者、致敬测试人员、励志语句、搞笑小故事、技术/数据说明；文案配置在 `src/content/about.ts` |
| `/motivation` | `MotivationPage` | 刷题激励（位于 `BankGate` 内，独立懒加载 chunk + Suspense 加载态）：标签页「打卡与成就」（今日目标与进度、目标切换、连续/最长打卡、近 7 天打卡、17 徽章）与「每周排行榜」（`LeaderboardPanel`：可选匿名上榜、昵称预检、本周积分摘要、Top 50、同步昵称、退出并删除、刷新与缓存）；无 Supabase 环境变量时排行榜显示未开放提示，本地打卡仍可用 |
| `/comments` | `CommentsPage` | 匿名评论区（独立懒加载 chunk，不经过 `BankGate`）：今日发帖表单（标签/标题/正文/图片 + 规则预检）、今日讨论/往期精选、点赞、一级回复、举报、图片预览、管理模式；无 Supabase 环境变量时显示未配置提示 |
| `/friends` | `FriendsPage` | 友情链接（独立懒加载 chunk，不经过 `BankGate`，不加载题库）：标题卡片 + 六个外链卡片（数据结构刷题助手 / 镇在画中 / DS-Visu + GitHub / AtomGit / Gitee 开源仓库），展示标签、简介与域名，整卡新窗口打开；文案配置在 `src/content/friends.ts` |

**共享组件（`src/components/`）**

- `AppShell`：顶部导航（10 个入口：含「刷题激励」「评论区」「友情链接」）；`<lg` 折叠为菜单（手机 2 列、`sm` 起 3 列），≥1024px 横向展示；内容容器（max-width 1200px）。
- `MotivationPage` / `LeaderboardPanel`：打卡与成就展示、每日目标切换；排行榜编排（缓存首屏 + 后台刷新、昵称预检、自动同步更高分、退出删除确认）；API 调用集中在 `lib/commentsApi.ts` 的 leaderboard 函数与按周内存缓存。
- `CommentsPage` / `CommentComposer` / `CommentPostCard` / `CommentAdminPanel`：评论页编排、发帖表单与图片压缩、帖子/回复/点赞/举报展示、管理员密钥与隐藏内容治理；API 调用集中在 `lib/commentsApi.ts`，设备标识在 `lib/commentsDevice.ts`，图片预处理在 `lib/commentImage.ts`。
- `AboutPage`：站点信息与数据速览、创作者/测试人员致敬卡、励志语句墙、搞笑小故事、技术小档案与快捷入口；内容读取 `src/content/about.ts`。
- `FriendsPage`：友情链接标题卡 + 响应式卡片网格（手机单列 / 平板两列 / 桌面三列）；外链读自 `src/content/friends.ts`，整卡新窗口打开（`noopener noreferrer`），卡片含名称、标签、简介与域名。
- `QuestionCard`：题干（Markdown/KaTeX 渲染）+ `AnswerInput`（单选/多选/判断/填空）+ 提交按钮；用于非主观题。
- `SubjectiveCard`：主观题（简答/计算）题干 + 「显示答案/收起答案」（MarkdownView 渲染 `referenceAnswer`）+ 「加入错题本/移出错题本」+ 收藏按钮；错题重练场景提供「我已掌握，移出错题本」。
- `MarkdownView`：`react-markdown` + remark-math + rehype-katex + rehype-sanitize 封装。
- `ExplanationPanel`：判分/对照结果条（自动判分题显示对错，填空题显示「你的答案 / 内置答案」）+ `LayeredHint` + 收藏按钮；填空题额外提供手动错题与重练掌握移出。
- `LayeredHint`：四级折叠条（思路提示 / 关键步骤[逐条揭示] / 完整答案 / 易错点），对接 `TutorProvider`。
- `QuestionRunner`：通用答题流（题序、当前索引、作答记录、上一题/下一题、结束小结、可展开答题卡按题号跳题并展示未答/答对/答错/已对照状态），被章节练习/错题重练/收藏重练/今日复习复用；`session`（`SessionProgress`）用于初始化与持久化同步，`sessionKind`（`practice` / `retry`）决定调用章节练习或重练的 store actions；`onResetSession` 供章节练习返回设置页。
- `ExamAnswerCard`、`CountdownTimer`、`Sentence? no`、`StatBar`、`EmptyState`、`ConfirmDialog`、`Badge`（题型/难度/状态标签）。

## 7. 状态管理设计（`src/store/useAppStore.ts`）

- 一个 store，按领域暴露 actions：
  - 答题：`submitAnswer({ questionId, chapterId, userAnswer, source })` → 内部调 `judge`，写 `answerLog`；若错则 `recordWrong`；若 `source==='mistake-retry'` 且对则 `recordRetryCorrect`。返回 `{ correct }`。仅用于自动判分题。
  - 收藏：`toggleFavorite(qid)`、`removeFavorite(qid)`。
  - 错题：`removeMistake(qid)`、`restoreMistake(qid, record)`、`addManualMistake(qid)`（填空/主观题手动加入，已存在则不重复添加）、`setMistakeMeta(qid, { reason?, note? })`（仅更新存在的错题；`reason: null` / 空笔记删除字段，笔记 trim 后截断到 200 字符，不改动其他字段）。
  - 填空：`markFillSubmitted(qid)`（记录填空题提交进度，仅 `fill` 有效）。
  - 主观题与填空：`markSubjectiveViewed(qid)`（主观题看答案进度，仅主观题有效）。
  - 章节练习会话：`startPractice(input)` 新建；`setPracticePosition(index, phase?)`、`recordPracticeAttempt(qid, attempt)`、`markPracticeViewed(qid)`、`markPracticeMastered(qid)` 同步进度；`restartPractice()` 重练、`clearPractice()` 清空；`activePractice` 随 persist 持久化并纳入备份。
  - 错题 / 收藏重练与今日复习 / 薄弱章专项会话：`startRetry(session)` 新建或恢复；`setRetryPosition(index, phase?)`、`recordRetryAttempt(qid, attempt)`、`markRetryViewed(qid)`、`markRetryMastered(qid)` 同步进度；`restartRetry()` 重练、`clearRetry()` 清空；`activeRetry` 支持 4 种 `kind` 与可选 `filterKey`，随 persist 持久化并纳入备份。
  - 考试：`startExam(config)` → 调 `assembleExam` 建 `activeExam`；`setExamAnswer(qid, ans)`；`toggleMark(qid)`；`submitExam(examId)` → 自动判分题判分并写 `answerLog`/错题，填空题写 `fillSubmitted` 对照答案且不计分，生成 `ExamRecord`、清空 `activeExam`；`abandonExam()`。
  - 设置：`updateSettings(patch)`（合并并 `normalizeSettings`：每日目标 10/20/30/50、排行榜参与开关、昵称最多 12 字符）；`settings` 随 persist 与备份保存。
  - 其他：`clearAllData()`（重置为初始态，含清空 `subjectiveViewed`、`fillSubmitted`、`activePractice`、`activeRetry` 与恢复默认 `settings`）、`importBackup(data)`（兼容 v1–v6 升级为 v7）；`subjectiveViewed`/`fillSubmitted`/`activePractice`/`activeRetry`/`settings` 随 persist 持久化。
- 考试提交的持久化顺序：先生成 record 并写入 `examRecords`，再清 `activeExam`，避免中途失败丢结果。
- 选择器 hooks：`useChapterStats`、`useOverview`、`useWeakChapters`、`useTopicTop` 封装 `stats` 计算（用 `useMemo` 按 `answerLog`/`mistakes` 引用缓存）。

## 8. 视觉系统（清爽学院风，Tailwind 主题令牌）

| 令牌 | 值 | 用途 |
|---|---|---|
| `--bg` | `#F4F7FB` | 页面底色（浅灰蓝） |
| `--surface` | `#FFFFFF` | 卡片/面板 |
| `--primary` | `#2456C8`（学院蓝） | 主按钮、导航激活、链接 |
| `--primary-soft` | `#E8EFFC` | 选中项/标签浅底 |
| `--success` / `--success-soft` | `#15803D` / `#E8F7EE` | 答对、已掌握 |
| `--danger` / `--danger-soft` | `#C62828` / `#FDECEC` | 答错、倒计时告急 |
| `--warning` | `#B45309` / `#FEF3C7` | 待巩固、提示 |
| `--text` / `--text-secondary` | `#0F172A` / `#5B6B82` | 正文 / 辅助文字 |
| `--border` | `#E2E8F0` | 卡片描边、分割线 |
| 字体 | `"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif` | 中文无衬线 |
| 圆角/阴影 | 卡片 `12px`、按钮 `8px`；阴影 `0 1px 3px rgba(15,23,42,.08)` | 轻量层次 |

- 间距采用 4px 基准；题干 17px/1.8；导航栏高 60px 固定吸顶；卡片网格 `grid-cols-4`。
- 状态色仅用于判分与状态标签，不用于装饰。

## 9. 目录结构

```
CopKnowledgeAide/
├─ docs/                    # research.md / PRD.md / tech-design.md
├─ raw/                     # 用户提供的原始 PPT / 真题 / 作业（不打包）
├─ scripts/
│  └─ validate-bank.mjs     # 题库校验 + 统计报告（npm run validate:bank）
├─ supabase/
│  ├─ config.toml            # functions.comments-api verify_jwt = false
│  ├─ migrations/20261225000000_comments.sql
│  └─ functions/comments-api/ # index.ts / app.mjs / rules.mjs / rules.d.mts
├─ dev/comments-local-server.mjs # 本地 fake Supabase/Storage（不部署）
├─ src/
│  ├─ main.tsx / App.tsx    # 入口 + 路由表
│  ├─ index.css             # Tailwind 入口与设计令牌
│  ├─ content/              # chapters.ts / schema.ts / index.ts / bank/ch1..8.json
│  ├─ core/                 # grading.ts / assembleExam.ts / mistakeBook.ts / stats.ts / tutor.ts
│  ├─ store/useAppStore.ts
│  ├─ components/           # AppShell, QuestionCard, LayeredHint, ExplanationPanel, QuestionRunner, ...
│  ├─ pages/                # HomePage, ChapterListPage, PracticePage, ExamSetupPage, ExamPage, ...
│  ├─ hooks/                # useChapterStats 等
│  ├─ lib/                  # 格式化、常量、cn 等
│  └─ test/                 # 单测（或与 core 同目录 *.test.ts）
├─ index.html / vite.config.ts / tailwind.config.js / tsconfig.json / package.json
├─ AGENTS.md                # 阶段 4 产出
└─ .gitignore
```

## 10. 里程碑计划

### M1 基建 + 题库 + 章节练习（对应验收 A1 / A2 / A3 部分 / A10 部分）

- `git init`、Vite + React + TS 脚手架、Tailwind 令牌、KaTeX/Markdown 渲染、HashRouter、Zustand persist 骨架、`.gitignore`。
- `chapters.ts`、Zod `schema.ts`、`bank/ch1..8.json`（先用覆盖 8 章 × 4 题型 × 3 难度的**示例题约 24–32 题**开发，后续被你 `raw/` 正式题替换/扩充）、`validate-bank.mjs`。
- `AppShell` + 顶部导航 + 首页骨架。
- 章节列表 → 练习设置（顺序/随机、题型筛选）→ `QuestionRunner` 答题 → 即时判分 → `ExplanationPanel`（含基础解析展示）→ 上一题/下一题 → 小结。
- `core/grading.ts` 单测。
- **验收**：`npm run dev` 走通一章练习；`npm run test` 通过；`npm run validate:bank` 通过；git 提交 `M1: ...`。

### M2 模拟考试 + 错题本 + 收藏（A4 / A5 / A6 / A7 / A8）

- `core/assembleExam.ts` + 单测；`ExamSetupPage`（默认参数、未交卷提示）。
- `ExamPage`：倒计时（最后 5 分钟标红）、答题卡、跳题、交卷确认（提示未答数）、到时自动交卷、刷新恢复。
- `ExamResultPage`：得分概览、各章正确率、逐题回顾（含解析）、已入错题本提示。
- `core/mistakeBook.ts` 状态机 + 单测；错题本列表/筛选/手动移出/重练页（连对 2 次移出提示）。
- 收藏：解析区/回顾/错题本收藏按钮、收藏页筛选/取消/重练。
- 首页统计卡片接真实数据。
- **验收**：完整走通「组卷 → 答题 → 交卷 → 结果 → 错题重练 → 收藏重练」；刷新恢复；单测全绿；git 提交 `M2: ...`。

### M3 智能体分层提示 + 学情诊断 + 打磨（A3 / A9 / A11 + P1 可选项）

- `core/tutor.ts`（`TutorProvider` + `RuleTutorProvider`）+ `LayeredHint` 四级折叠组件（答错先看思路、步骤逐条揭示），接入解析区与结果页。
- `core/stats.ts` + 单测；`ReportPage`（章节统计表、知识点错误 Top、薄弱章节「去加练」）；首页学情摘要与薄弱提示。
- 视觉打磨（设计令牌/空状态/加载态/各类 Badge）；1280px+ 与手机 / 平板宽度布局检查。
- 清空数据（二次确认）；P1 挑选：键盘快捷键、导出/导入备份、答题卡标记不确定（如工期允许）。
- 最终验收：逐条过 A1–A11，浏览器实点；`npm run build` 产物抽查；更新部署说明（可部署 Qoder Sites，`base:'./'` + HashRouter 免重写）。
- **验收**：全部验收项通过；git 提交 `M3: ...`。

### M4 匿名评论区（追加，A14）

- Supabase 迁移与 RLS/私有 bucket；Edge Function `comments-api`（规则审核、发帖/回复/点赞/举报/图片/管理员/维护）。
- 前端 `/comments` 路由与导航入口（懒加载）、发帖预检、图片客户端压缩、今日/精选/管理模式。
- 单测覆盖规则审核、图片校验、清理/Top3、接口路由与限频、页面交互；本地 fake 后端实点与真实 Supabase 部署验证。
- **验收**：过 A14；`npm run verify` 全绿；浏览器实点发帖/回复/点赞/举报/图片/审核/清理/管理员；提交信息 `M4: ...`。

### M5 移动端响应式适配（追加，A11 扩展）

- 顶部导航 `<lg` 折叠菜单；主要页面响应式单列/两列网格、宽表格横向滚动、触屏按钮高度、`<sm` 隐藏快捷键提示、表单 16px 防缩放；评论区与考试答题卡双栏在 `<lg` 转单列；桌面 ≥1280px 布局不变；详见 AGENTS 第 10 节。

### M6 刷题激励 + 每周匿名排行榜（追加，A15 / A16）

- 文档先行：PRD F12/F13、A15/A16，tech-design 4.4/4.6/5.7/5.8/6/7，AGENTS 持久化 version 6 与排行榜约定。
- 本地持久化升级 v6：`settings` 增加每日目标、排行榜参与开关与昵称；`migrate` 与备份 v6 兼容 v1–v5。
- `core/motivation.ts` + 单测：有效刷题、每日目标、连续打卡、近 7 天、周积分与上报载荷、17 成就、昵称预检。
- 后端：迁移 `leaderboard_entries`（RLS + service_role 授权 + 排名索引）；`comments-api` 增加 `/leaderboard`、`/leaderboard/report`、`/leaderboard/me`，维护任务清理旧周；fake 后端与接口测试补齐。
- 前端：`/motivation` 路由与导航入口（9 项，移动端 3 列菜单）、`MotivationPage`、`LeaderboardPanel`、`commentsApi` 排行榜客户端与按周缓存；组件/页面测试与 API 客户端测试。
- 验收：`npm run verify` 全绿；桌面与 360/375/390 宽度无横向溢出；本地 fake 后端与真实 Supabase 部署验证上报/榜单/退出/规则拦截/RLS；重新发布 Qoder Sites；提交 `M6: ...`。

### M7 每日复习 + 错题笔记与原因筛选 + 性能优化（追加，A17 / A18）

- 文档先行：PRD F14/F15、A17/A18 与 A10/A11 口径更新，tech-design 4.4/5.9/6/7/10，AGENTS 持久化 version 7 与复习队列约定。
- 本地持久化升级 v7：错题记录新增可选 `reason` / `note`，`activeRetry` 支持 `daily-review` / `weak-review` 与 `filterKey`；`migrate` 与备份 v7 兼容 v1–v6。
- `core/reviewQueue.ts` + 单测：每日 15 题稳定队列（错题 → 薄弱章 → 收藏 → 新题 → 补齐）与薄弱章专项；`mistakeBook` 增加原因枚举与标签常量，`lib/retrySession.ts` 支持 `filterKey`。
- 前端：新增 `ReviewPage`（`/review`、`/review?mode=weak`，不占导航）；首页今日复习摘要与「只练错题 / 只练收藏 / 只练薄弱章」一键入口；学习报告「只练薄弱章」；`MistakeBookPage` 原因标签 / 笔记展示与行内编辑、章节 + 原因 + 知识点组合筛选；`MistakeRetryPage` 解析筛选参数并记录 `filterKey`；`MotivationPage` 改为独立懒加载 chunk。
- 验收：`npm run verify` 全绿；页面/存储单测补齐；无头 Chrome 在 1280 / 768 / 390 / 360 视口实点今日复习、薄弱章专项、错题笔记与筛选、一键入口与懒加载；重新发布 Qoder Sites；提交 `M7: ...`。

## 11. 测试与验收策略

- **单测（Vitest）**：
  - `grading`：自动判分题（单选/多选/判断）判分边界，填空/主观题恒判错、格式化。
  - `assembleExam`：题量不足、单章、全章、名额余数分配、不重复抽题、确定性随机种子、跳过主观题。
  - `examHistory`：仅统计自动判分题、填空单列、忽略主观/未知题、无自动判分题时正确率为 null。
  - `mistakeBook`：入本、累加、streak 1→2 移出、答错归零、非重练答对不改状态、手动移出、填空/主观题手动加入。
  - `reviewQueue`：空数据生成 15 道新题且同日稳定、错题优先排序、薄弱章与收藏补足、薄弱专项空队列与仅薄弱章出题且错题优先。
  - `practiceFilter`：未做口径、错题 / 收藏范围、范围计数与忽略题库外记录。
  - `stats`：正确率/进度/薄弱判定/知识点 Top 的阈值与口径，填空题提交与主观题看答案进度口径，`dailyActivity` 本地日期聚合与 `typeStats` 题型口径。
  - `backup`：v7 导出导入（含错题原因与笔记、settings、daily-review / weak-review 与 filterKey）、v6 及 v1–v5 兼容升级、settings 结构校验与非法结构（含非法原因、超长笔记）拒绝。
  - `motivation`：有效刷题北京时间去重、每日目标回退、连续打卡延续/断档、单日 100 与周 700 封顶、上报载荷、17 成就解锁与门槛、昵称预检。
  - `retrySession`：重练会话恢复条件（题型/章节筛选/filterKey/题序仍在池中/题号合法）与新建、空池返回 null。
  - `searchQuestions`：空查询返回空、大小写不敏感匹配题号/题干/知识点/选项、多词 AND 与知识点/章节叠加、仅选项命中排在主字段命中之后、`collectTopics` 按章节聚合与排序。
  - `tutor`：规则版四级提示读取与字段缺失兜底。
  - `content`：题库全量通过 Zod（`validate:bank` 同源）。
  - `commentsRules`：文本规范化/敏感词与变体拦截、隐私与广告、正常题目讨论放行；图片魔数/尺寸/EXIF/尾部数据校验；北京时间日期边界；Top3 同分与保留期计算；评论可见性过滤。
  - `commentsApi`：Edge Function 路由（fake Supabase + fake Storage）：发帖额度与唯一约束、规则拦截、回复/点赞/举报限频、3 人举报自动隐藏、管理员密钥、图片上传/归属/可见性输出、维护清理与 Storage 对象删除、CORS/路径规范化/请求体大小；排行榜上报校验/规则拦截/Top 排序/单调积分/改昵称/退出/跨周清理/Top 50 截断与不暴露设备哈希。
  - `commentsApiClient`：环境变量缺失、请求头、错误映射、设备标识生成与持久化、图片 URL；排行榜按周缓存、上报/退出方法与缓存更新、排行榜错误文案。
- **组件与页面测试（Vitest + jsdom + Testing Library）**：
  - `MarkdownView`：KaTeX 行内公式与 Markdown 列表渲染、原始 HTML 脚本清理。
  - `QuestionRunner`：单选即时判分与小结、答错默认只展思路提示、填空题不判对错并列出用户答案与内置答案、数字快捷键作答与 ←/→ 切题。
  - `SubjectiveCard`：显示/收起参考答案与 `subjectiveViewed` 写入、手动加入/移出错题本与收藏、重练掌握移出。
  - `App`：题库按需加载后渲染首页空状态与继续练习入口。
  - `AboutPage`：站点信息、创作者、测试人员致敬、励志语句、小故事、技术说明与刷题/报告入口。
  - `CommentsPage`：加载/空状态/错误重试、今日与精选 tab、发帖预检与提交、回复与点赞调用、图片预览与移除、举报确认、管理员密钥进入/退出；1280px 与 375px 无横向溢出（窄屏双栏转单列）。
  - `MotivationPage`：打卡/成就/目标切换、未配置排行榜降级、开启上榜与昵称校验/规则拦截、已开启自动同步、退出删除确认与设置持久化。
  - `HomePage`：今日复习摘要与一键专项入口（无数据置灰、有数据正确跳转）。
  - `ReviewPage`：今日复习生成/开始/当天恢复、薄弱章专项空状态与仅薄弱章出题。
  - `MistakeBookPage`：原因标签与笔记展示、章节 / 原因 / 知识点组合筛选、空筛选重置、行内编辑原因与笔记、按筛选开始重练传递 URL 参数。
  - `useAppStore`：`setMistakeMeta` 设置 / 清空 / 超长截断 / 不存在错题不生效。
  - `PracticePage`：章节练习离开后恢复题号与作答、重新设置清空会话。
  - `MistakeRetryPage`：错题重练离开后恢复题号与作答、完成后返回清空会话、题型不匹配时新建会话、按错误原因筛选并记录 `filterKey`。
  - `QuestionSearchPage`：输入关键词搜索并展示结果、点击进入单题练习、返回后保留搜索条件；无匹配展示空状态并可清空筛选。
  - 测试 setup 注入内存版 `localStorage`，避免 Node 24 实验性全局 `localStorage` 遮蔽 jsdom 实现（当前共 166 条测试 / 32 个测试文件）。
- **题库内容审计**：`npm run audit:bank` 固化 KaTeX、答案引用、提示质量、占位模板与重复题干检查；`npm run verify` 串联 `validate:bank → audit:bank → test → build`，GitHub Actions（`.github/workflows/ci.yml`）在 push / PR 时执行同一命令。
- **浏览器实点（每个里程碑后）**：用内置浏览器打开 dev server 实际操作主流程与边界（全错/全对、空数据空状态、刷新恢复、清空数据）。
- **构建**：`npm run build` 成功，检查 `dist/` 体积合理（目标首包 JS gzip < 300KB，评论页与 KaTeX 按需加载），本地 `npm run preview` 可运行。
- **Git**：每里程碑一次提交，提交信息 `M1: ...` / `M2: ...` / `M3: ...` / `M4: ...`。

## 12. 部署方案

- `vite.config.ts` 设 `base: './'`，配合 `HashRouter`，`dist/` 可直接丢到任意静态目录/子路径。
- 前端仍可上传 `dist/` 到 Qoder Sites（当前套餐仅静态）或其他静态托管；评论区需要额外配置 Supabase：
  1. 新建 Supabase Free 项目；依次执行 `supabase/migrations/20261225000000_comments.sql`（评论表、RLS、私有 bucket）与 `20261225010000_leaderboard.sql`（排行榜表、RLS、索引），或使用 `npx supabase db push --remote <ref> --yes`。
  2. 安装/使用 `npx supabase` 登录，`npx supabase functions deploy comments-api --project-ref <ref>`（`verify_jwt = false` 由 `supabase/config.toml` 或 `--no-verify-jwt` 指定）。
  3. 在 Supabase 项目 Secrets 设置 `ADMIN_KEY`（管理员密钥，勿提交仓库）；可选 `ALLOWED_ORIGINS`（额外允许来源，逗号分隔）。
  4. 构建前端时提供 `VITE_COMMENTS_API_URL=https://<ref>.supabase.co/functions/v1/comments-api` 与 `VITE_COMMENTS_ANON_KEY=<anon/publishable key>`（存 `.env.local`，不提交；anon key 为公开客户端密钥，数据库由 RLS 拒绝直连）。
  5. 上线后验证 CORS、发帖/回复/点赞/举报/图片/清理与管理模式，以及排行榜 `/leaderboard`、上报、积分单调、退出与匿名 REST 被拒；若校园网访问 `<ref>.supabase.co` 不稳定，可在 Supabase 配置自定义域名。
- 本地：`npm run dev` + `npm run dev:comments`（fake 后端，指定 `VITE_COMMENTS_API_URL=http://127.0.0.1:8787`）；`npm run preview` 仅适配已构建好的真实 Supabase 地址。

## 13. 风险与应对

| 风险 | 影响 | 应对 |
|---|---|---|
| 题库人工核对不足 / 原卷答案存疑 | 学生被误导 | 主观题仅录有完整参考答案且不依赖插图的题目；存疑处已在参考答案中注明或按教材口径校正；上线前持续抽查 |
| 题目解析与答案人工错误 | 学生被误导 | 录入后你抽查；`answer` 与 `answerDisplay` 一致性校验；样板题先确认风格 |
| 公式/上下标在 JSON 中书写易错 | 渲染异常 | 统一 `$...$` 语法；`MarkdownView` 解析失败兜底为纯文本；录题后浏览器检查 |
| localStorage 数据丢失（清缓存/换浏览器） | 进度丢失 | 文档明示；M3 视工期加导出/导入 JSON（P1） |
| 答题流水增长 | 存储变慢/超限 | `answerLog` 上限 5000 条滚动丢弃最旧；记录很小，单条约 <100B |
| 考试会话跨页/断点 | 刷新丢答卷 | `activeExam` 持久化 + `startedAt` 计算剩余时间；页面加载时已超时自动交卷 |
| 纯前端无法接真 AI | 助手智能度有限 | MVP 规则版 + `TutorProvider` 抽象，后续可接用户 API Key 的 LLM Provider |
| 评论区违规内容/图片滥用 | 站点合规与安全风险 | 服务端规则审核 + 图片严格解析/客户端重编码/私有存储代理 + 举报自动隐藏 + 管理员删除；不渲染 HTML/Markdown |
| 匿名设备额度被清缓存绕过 | 每日 1 帖可被规避 | 接受为软限制；叠加 IP 日上限、回复/点赞限频、审核与人工治理 |
| 排行榜成绩由客户端计算上报可被篡改 | 榜单公平性受影响 | 接受为轻量激励：服务端校验范围与积分/天数一致性、同设备同周只升不降、单设备每日上报限次、昵称审核、Top 50 展示；不做高价值奖励，主要起同伴激励作用 |
| Supabase 免费项目闲置暂停/额度 | 评论区暂不可用 | README 说明唤醒方式；每日写入量远低于免费额度；函数返回安全错误码，页面显示重试提示 |
| 跨域/部署配置错误 | 评论区不可用 | CORS 白名单可配置；本地 fake 适配器与真实部署分别验证；未配置 env 时页面降级提示不崩溃 |

## 14. 决策记录（问答结论）

| 问题 | 结论 |
|---|---|
| 前端技术栈 | React + Vite + TypeScript + Tailwind CSS + KaTeX + Zustand |
| 交付方式 | 本地开发验证 + 产出可部署纯静态站 |
| 里程碑 | 3 个：M1 题库+章节练习 → M2 模拟考试+错题本+收藏 → M3 学情报告+分层提示+打磨 |
| 版本管理 | `git init` + 每个里程碑一次提交 |
| 刷题激励（追加） | 先做零后端本地打卡/成就（纯派生、不落盘），再做可选匿名周榜；周榜复用评论 Edge Function 与安全中间件，默认不参与、可退出删除 |

## 15. 当前状态 / 后续

1. M1–M3 与主观题（简答 / 计算）已完成：题库 562 题（客观 462 + 主观 100，其中 191 题为 `raw/` 无答案题目由 AI 推导并标记 `aiDerived`），单测与组件测试当前共 166 条全绿，`validate:bank`、`audit:bank` 与生产构建通过；M4 匿名评论区已实现并部署到 Supabase（详见第 13、14 条）。
2. 已补 `README.md` 与静态部署说明；`dist/` 可直接部署到任意静态托管（`base:'./'` + HashRouter）。
3. 题库参考答案、解析、知识点与难度仍建议人工抽查；`raw/` 中无答案或依赖框图/拍照上传的大题未录入。
4. 首页已补「继续练习」卡片：有未交卷模拟考试时优先恢复考试；否则恢复 `activePractice` 进行中的章节练习（显示题号进度，点击自动回到上次题目与作答）；无进行中会话时回退到 `core/stats.ts` 的 `latestPractice`（最近作答或看答案的章节），无记录时引导选择章节。
5. 题库已改为按章异步加载（`src/content/index.ts` 的 `loadChapter` / `loadAllQuestions` + `App.tsx` 的 `BankGate`）：直接进入章节练习仅加载该章 chunk，其余页面加载全部 8 章；主 JS gzip 从 289.81 kB 降至约 250 kB，8 个章节 chunk 合计约 120 kB gzip（按需加载）。
6. 已固化题库审计脚本（`npm run audit:bank`）、组件/页面测试（Testing Library + jsdom）与统一验收入口（`npm run verify`），并新增 GitHub Actions CI（`.github/workflows/ci.yml`）。
7. 填空题改为对照答案模式：不做答案校验、不计正确率/知识点/薄弱判定，不自动进错题本；提交后展示「你的答案 / 内置答案」并写入 `fillSubmitted` 计入进度；填空题在模拟考试中单列对照、不计分；持久化升级为 version 4，备份兼容 v1/v2/v3。
8. 新增「关于」页（`/about` + 顶部导航入口），展示站点初衷、创作者、致敬测试人员、励志语句、搞笑小故事、技术/数据说明与快捷入口；文案集中在 `src/content/about.ts`。
9. 新增模拟考试历史（组卷页「历史考试」列表，`core/examHistory.ts` 摘要并跳回结果页）、学习报告「近 7 天答题趋势」与「按题型正确率」（`core/stats.ts` 的 `dailyActivity` / `typeStats`）、错题重练与收藏重练续答（`activeRetry` 持久化 + `lib/retrySession.ts` 恢复校验）；持久化与备份升级为 version 5，`migrate` 与 `parseBackup` 兼容 v1–v4。
10. 新增题库搜索与按知识点筛选：`core/searchQuestions.ts`（`searchQuestions` / `collectTopics`）+ `/practice/search` 搜索页 + `/practice/item/:questionId` 单题练习页，章节列表页提供「搜索题目」入口；搜索条件同步 URL，返回时保留条件。
11. 对 191 道 `aiDerived` 题目完成两轮答案与解析复核：第一轮修正 `ch2-080`（规格化负尾数最小值改为 `1.011…1`）、`ch3-106`（低电平有效使能端取反后经与非门实现译码器）、`ch5-076`（流水线阻塞 / 气泡）并澄清 `ch4-037`；第二轮修正 `ch6-022`（物理特性）、`ch7-021`（30 帧/S）、`ch7-027`（自然语言）、`ch7-026`（清除残像）、`ch3-107`（按课程口径平均存取时间 15ns）、`ch2-104`（Booth 5 次比较与逐步表）、`ch2-095`（舍入验算）及若干表述与填空变体；同时将全库 100 处数学模式中文下标（`_补/_原/_反/_移`）改为 `_{\text{…}}`，消除 KaTeX 严格模式警告。`validate:bank` 与 `audit:bank`（519 题、703 处 KaTeX）通过。
12. 第 6–8 章与挑战题扩充：优先补入 `raw/章节习题` 与 `raw/模拟试卷` 中尚未录入的 13 道带答案题（第六章 3 / 第七章 6 / 第八章 4），并选用 2010–2025 年 408 统考真题中总线、外存/显示器、I/O 与中断/DMA 相关的 30 题（第六至八章 10 / 5 / 15，含 2022 年第 44 题计算题，解析中标注年份与题号）；挑战题由 19 道增至 29 道。全库现为 562 题（第一章 61 / 第二章 105 / 第三章 108 / 第四章 58 / 第五章 77 / 第六章 62 / 第七章 42 / 第八章 49；单选 292 / 判断 55 / 填空 115 / 简答 54 / 计算 46；基础 285 / 中等 248 / 挑战 29），`aiDerived` 仍为 191 题。`raw/模拟试卷` 试题 B 选择 10 等待时间原卷答案与教材口径冲突且已有同考点题，未录入。`validate:bank` 与 `audit:bank`（562 题、717 处 KaTeX）通过，KaTeX 严格模式 0 警告。
13. M4 匿名评论区已上线 Supabase：部署 `comments-api`（`--remote=kvxsculgomswviolijsp --use-api --no-verify-jwt`），项目 `kvxsculgomswviolijsp` 已执行迁移并为 `service_role` 显式授予评论表读写权限（新项目默认未自动授权，曾导致 42501），已配置 `ADMIN_KEY` Secret；线上验证 CORS/`/config`（`adminEnabled: true`）/`/maintenance`/`/feed`、审核拒绝 422、RLS 拒绝匿名访问、图片上传与代理安全头、发帖额度与幂等、回复/点赞、3 设备举报自动隐藏、隐藏后图片 404、pending 图片删除、生产构建浏览器发帖无控制台报错，测试数据已清空。
14. 评论区请求/爬虫防护加固：非 OPTIONS 接口强制合法 `Origin` 白名单；新增 `comment_rate_limits` 表与 `consume_comment_rate_limit` 原子计数函数，按 IP 通用 300 次/分与 3000 次/小时、写入 60 次/分与 600 次/小时限流，过期记录由日常维护清理；图片改用 `crossOrigin="anonymous"` 携带 `Origin`；新增 `public/robots.txt`、页面 `noindex, nofollow` 与接口/图片 `X-Robots-Tag: noindex, nofollow`。线上已验证缺失/非法 Origin 403、合法 Origin 与安全响应头正常、限流表写入、`robots.txt`/meta 生效及 `crossOrigin` 图片加载正常。
15. 评论区加载与交互优化：首屏 `GET /config` 与 `POST /maintenance` 改为并行（配置失败不阻塞 feed）；`commentsApi` 增加内存态当日 feed 与管理开关缓存（按北京时间日期校验，跨日即失效，不落盘），切回评论区先直接展示当日缓存并在后台静默刷新，刷新失败保留缓存并提示；点赞改为乐观更新并同步缓存（失败回滚到原状态并提示），回复发布后使用服务端返回的 `replyId` 即时追加并关闭输入框；`silent` 刷新不再调用维护接口（写操作后端已先执行维护），避免点赞 / 回复 / 删除后额外等待。
16. 移动端响应式适配（M5）：`AppShell` 顶部导航在 `<lg` 折叠为汉堡菜单（3 列 9 入口、点击/切路由/Esc 收起），主容器与页头内边距随屏宽收缩；首页、章节列表 / 练习、题目搜索、模拟考试与结果、错题本、收藏、学习报告、关于页的网格改为手机单列 / 两列、平板两列 / 四列、桌面保持原布局；评论区与模拟考试双栏在 `<lg` 改为单列；宽表格（结果页章节表、报告章节表与知识点表）在卡片内横向滚动；键盘快捷键提示在 `<sm` 隐藏；确认弹窗小屏自适应高度；`<640px` 表单控件 16px 字号与 Markdown 表格滚动；桌面 ≥1280px 布局保持不变。已在无头 Chrome 以 390×844 / 375×800 / 360×800 / 768×1024 / 1280×900 视口实测主要页面无横向溢出与导航折叠菜单、练习作答、模拟考试与结果、报告表格滚动、评论区单列布局，并新增 `AppShell` 移动端菜单组件测试。
17. 本地持久化 version 6（`settings` 增加每日目标、排行榜参与开关与昵称，兼容旧版迁移与 v1–v5 备份导入）；`core/motivation.ts` 纯派生每日有效刷题、每日目标、连续打卡、近 7 天、周积分与 17 个成就徽章；新增 `/motivation` 页面（`MotivationPage` + `LeaderboardPanel`）与顶部导航第 9 个入口「刷题激励」（移动端 3 列菜单）；可选匿名周榜接入 `comments-api`（`/leaderboard`、`/leaderboard/report`、`/leaderboard/me`）与 `leaderboard_entries` 迁移，复用 Origin 白名单、限频、设备哈希与共享昵称规则审核；`runMaintenance` 清理旧周数据；线上已验证排行榜接口、规则拦截、积分单调、退出删除与 RLS 拒绝匿名直连。
18. 本地持久化 version 7（错题记录新增可选 `reason` / `note`，`activeRetry` 支持 `daily-review` / `weak-review` 与 `filterKey`，备份 v7 兼容 v1–v6）；`core/reviewQueue.ts` 实现每日 15 题稳定复习队列与薄弱章专项；新增 `/review`（今日复习 / `?mode=weak` 薄弱章专项，不占导航）、首页今日复习卡与一键专项、学习报告「只练薄弱章」；错题本支持原因标签、≤200 字笔记行内编辑与章节 / 原因 / 知识点组合筛选，筛选参数传入 `/mistakes/retry`；`MotivationPage` 改为独立懒加载 chunk（主包 JS gzip 265.23 kB，激励页 chunk gzip 7.63 kB），测试共 157 条 / 30 个文件全绿；开发服务器、`npm run preview` 与线上站点各 35/35 项无头 Chrome 检查通过（桌面 1280 与 768 / 390 / 360 响应式、0 控制台报错），线上重新发布（actionId `a92e0e9f-5c19-4804-90ab-ae8f140507b2`）。
19. 性能与安全加固：备份导入增加 2 MB 与集合数量上限；章节练习增加全部题目 / 未做 / 错题 / 收藏范围筛选（`core/practiceFilter.ts`）与答题卡跳题；路由页面全部改为 `lazy` 懒加载（首页保持同步首屏，其余页面由 `BankGate` 内 `Suspense` 提供加载态），Markdown/KaTeX 拆为独立按需 chunk，主 JS gzip 从 266.55 kB 降至 92.39 kB（MarkdownView chunk 135.72 kB gzip），测试共 163 条 / 31 个文件全绿。
20. 友情链接（A19）：新增 `/friends` 独立懒加载页（`FriendsPage` + `src/content/friends.ts`，不经过 `BankGate` 不加载题库），顶部导航第 10 个入口「友情链接」位于「关于」前；六张卡片展示数据结构刷题助手 / 镇在画中 / DS-Visu 与 CopKnowledgeAide 的 GitHub / AtomGit / Gitee 开源仓库（名称、标签、简介与域名），整卡新窗口打开并带 `noopener noreferrer`；桌面 3 列（两行）、平板 2 列、手机单列，移动端菜单 10 项（手机 2 列、`sm` 起 3 列）。无头 Chrome 检查通过（1280 / 1024 / 390 / 360，无横向溢出与 0 控制台报错）；测试共 166 条 / 32 个文件全绿。
