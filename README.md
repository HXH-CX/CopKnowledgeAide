# 计组刷题助手（CopKnowledgeAide）

在线体验：**https://cop-quiz-f75gxhr5rba.qoder.zone**

[![Online Demo](https://img.shields.io/badge/在线体验-cop--quiz-f75gxhr5rba.qoder.zone-2563eb)](https://cop-quiz-f75gxhr5rba.qoder.zone)
[![CI](https://github.com/HXH-CX/CopKnowledgeAide/actions/workflows/ci.yml/badge.svg)](https://github.com/HXH-CX/CopKnowledgeAide/actions/workflows/ci.yml)
![React 18](https://img.shields.io/badge/React-18-149eca)
![Vite 5](https://img.shields.io/badge/Vite-5-646cff)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06b6d4)
![Vitest](https://img.shields.io/badge/Vitest-118_tests-6da55f)
![Supabase](https://img.shields.io/badge/Supabase-Edge_Function-3ecf8e)

面向《计算机组成原理》（白中英、戴志涛 · 科学出版社 第六版，第 1–8 章）期末复习的刷题 Web 应用（桌面端优先，并适配手机 / 平板）。**562 道题**覆盖章节练习、模拟考试、错题本、收藏、学习报告与题目搜索，并提供一个带规则审核与安全防护的**匿名评论区**。

前端是纯静态 SPA，学习数据全部保存在本机浏览器；评论区后端使用 Supabase（Postgres + 私有 Storage + Edge Function），仅存储评论内容。无需登录，桌面端优先（≥1280px）并响应式适配手机 / 平板（≥360px），中文界面。

## 目录

- [项目亮点](#项目亮点)
- [界面预览](#界面预览)
- [功能详解](#功能详解)
- [题库概览](#题库概览)
- [技术架构](#技术架构)
- [快速开始](#快速开始)
- [测试与质量保障](#测试与质量保障)
- [目录结构](#目录结构)
- [数据与持久化](#数据与持久化)
- [部署指南](#部署指南)
- [验收对照（A1–A14）](#验收对照a1a14)
- [常见问题](#常见问题)
- [更新日志](#更新日志)
- [范围与已知限制](#范围与已知限制)
- [文档导航](#文档导航)

## 项目亮点

- **562 题完整题库**：8 章客观题（单选 / 判断 / 填空）+ 主观题（简答 / 计算），按教材章节与知识点组织，难度分基础 / 中等 / 挑战；题干与解析统一走 Markdown + KaTeX，公式与上下标渲染稳定。
- **客观题即时判分，主观题对照学习**：自动判分题提交即出结果；填空题不做答案校验，提交后对照内置答案并计入进度；主观题先独立作答再看参考答案，所有题型均可手动加入错题本与收藏。
- **四级分层提示**：思路提示 → 关键步骤（逐条揭示）→ 完整答案 → 易错点；答错时默认只展示思路提示，避免「一眼看穿答案」。
- **完整的刷题闭环**：章节练习续答、按章节配额组卷的模拟考试、历史考试、错题连续答对 2 次自动移出、收藏重练续答、学习报告薄弱章节定位与一键加练、题目搜索与知识点筛选。
- **本地优先与数据可迁移**：学习数据保存在 `localStorage`（`copknow:v1`，schema `version: 5`），支持 JSON 导出 / 导入（兼容 v1–v4 旧备份）与一键清空；学习报告与首页统计均为实时派生，不存冗余指标。
- **有治理的匿名评论区**：免登录发帖（含图片）、一级回复、点赞、举报、每日 Top3 转精选保留 3 天；规则审核智能体（前端预检 + 服务端强制）覆盖违法、色情、暴恐、赌博诈骗、毒品、广告代考、隐私联系方式、辱骂、刷屏及零宽 / 繁简 / 分隔变体，拒绝时不回显命中词；图片压缩去 EXIF + 服务端魔数 / 结构校验 + 私有存储代理输出；3 个不同设备举报自动隐藏；管理员通过服务端 Secret `ADMIN_KEY` 恢复 / 删除。
- **请求与爬虫防护**：所有非 OPTIONS 接口强制合法 `Origin` 白名单，按 IP 做分钟 / 小时限流（通用 300 次/分、3000 次/小时；写入 60 次/分、600 次/小时），每日北京时间 00:00 惰性维护清理；站点 `robots.txt`、页面 `noindex` 与接口 / 图片 `X-Robots-Tag` 禁止收录。
- **桌面与手机都可用**：桌面端 ≥1280px 保持双栏与完整导航；窄屏自动切换为汉堡菜单与单列布局，模拟考试答题卡、评论区侧栏落到正文下方，宽表格在卡片内横向滚动；触屏隐藏键盘快捷键提示，小屏表单 16px 字号避免 iOS 自动缩放。
- **工程化保障**：核心算法全部收敛在 `src/core/` 纯函数中；118 条 Vitest 测试、题库 Zod 校验脚本、内容审计脚本、统一 `npm run verify` 入口与 GitHub Actions CI。

## 界面预览

| 首页与学习概览 | 章节练习与即时解析 |
| --- | --- |
| ![首页与学习概览](docs/screenshots/home.png) | ![章节练习与即时解析](docs/screenshots/practice.png) |
| 学习报告与薄弱章节 | 模拟考试组卷 |
| ![学习报告与薄弱章节](docs/screenshots/report.png) | ![模拟考试组卷](docs/screenshots/exam.png) |

![关于页：机房小故事](docs/screenshots/about.png)

| 移动端首页（390px） | 移动端章节练习（390px） |
| --- | --- |
| ![移动端首页](docs/screenshots/mobile-home.png) | ![移动端章节练习](docs/screenshots/mobile-practice.png) |

> 错题本、收藏、题目搜索与匿名评论区可在[线上站点](https://cop-quiz-f75gxhr5rba.qoder.zone)直接体验。

## 功能详解

### 章节练习与解析

- 按教材 8 章逐章练习，支持**顺序 / 随机**出题与**题型筛选**；离开页面后再次进入自动恢复上次题号、作答结果与练习小结，首页「继续练习」可一键回到上次位置。
- **自动判分题（单选 / 多选 / 判断）**：提交后即时判分（多选全对才得分），并展示分层提示：
  - `hint` 思路提示（不剧透答案）→ `steps` 关键步骤（逐条揭示）→ `analysis` 完整解答 → `pitfalls` 易错点。
  - 答错默认只展开思路提示；答对或结果回顾默认展开完整答案。
- **填空题**：不判对错，提交后列出「你的答案 / 内置答案」并展示解析，写入 `fillSubmitted` 计入进度，不计正确率、知识点 Top 与薄弱判定，不自动进错题本；可手动加入 / 移出错题本与收藏。
- **主观题（简答 / 计算）**：不自动判分，先独立作答，再点「显示答案 / 收起答案」核对 `referenceAnswer`；首次看答案写入 `subjectiveViewed`（仅计入进度）；可手动加入 / 移出错题本与收藏。

### 题目搜索与知识点筛选

- 章节列表页「搜索题目」进入 `/practice/search`；关键词不区分大小写，多个关键词按 AND 匹配题号 / 题干 / 知识点 / 选项（题干、知识点与题号命中优先于仅选项命中）。
- 支持「章节 + 知识点」叠加筛选；搜索条件同步 URL，点击结果进入单题练习，返回时保留搜索条件与结果；空输入与无匹配分别给出引导与空状态。

### 模拟考试

- 勾选章节、题量与时长（默认 20 题 / 30 分钟），按章节配额最大余数法随机组卷，仅抽自动判分题与填空题（主观题不参与组卷）；题量不足时给出提示。
- 答题页提供倒计时与最后 5 分钟提醒、答题卡跳转、标记不确定、作答实时持久化、刷新恢复、未答提示与交卷二次确认、到期自动交卷。
- 交卷后自动判分题计分并自动收录错题；填空题单列对照内置答案、不计分；结果页展示得分 / 用时 / 各章正确率 / 逐题回顾与新增错题提示。
- 组卷页「历史考试」列出已交卷记录（交卷时间、章节、得分、填空数、用时、正确率），可回到任意一场结果页。

### 错题本与收藏

- **错题本**：自动判分题答错自动收录、错误次数累加；重练连续答对 2 次自动移出，再次答错计数归零；填空 / 主观题可手动加入，重练中点「我已掌握，移出错题本」直接移出；支持章节筛选、移出确认与撤销。
- **收藏**：各题型均可收藏 / 取消，支持按章节筛选与集中重练；刷新后保留。
- 错题重练与收藏重练均支持离开或刷新后续答（`activeRetry` 持久化），完成返回后清空会话。

### 学习报告与首页概览

- **学习报告** `/report`：近 7 天答题趋势（每日作答次数与正确率）、按题型正确率、章节进度、自动判分正确率、错题数、知识点错误 Top（作答 ≥3 次取前 10）、薄弱章节（自动判分作答 ≥5 次且正确率 <60%）与「去加练」一键跳转。
- 填空对照与主观题看答案单列进度，不计入正确率、知识点 Top 与薄弱判定。
- 首页提供总览指标、薄弱章节摘要与「继续练习」卡片（优先恢复未交卷考试，其次恢复进行中的章节练习，否则回到最近练习的章节）；支持导出 / 导入 JSON 备份与清空全部数据（二次确认）。

### 移动端适配

- 顶部导航在 `<1024px` 折叠为两列汉堡菜单，点击入口、切换路由或按 Esc 自动收起；桌面端保持 8 个横向入口。
- 首页、章节列表、练习设置、题目搜索、模拟考试与结果、错题本、收藏、学习报告、关于页的网格随屏宽从 4 / 3 / 2 列收敛为手机单列或两列，卡片内边距与标题字号同步收紧。
- 模拟考试答题卡与评论区右侧栏在 `<1024px` 改为正文下方单列；结果页与学习报告宽表格在卡片内横向滚动；确认弹窗限制最大高度并可滚动。
- 小屏隐藏键盘快捷键提示（外接键盘仍可用）；`<640px` 表单控件保持 16px、Markdown 表格可横向滚动、长公式不撑破卡片；按钮与选项适配触控。

### 匿名评论区

- 顶部导航「评论区」进入 `/comments`；免登录发布，支持 **Bug 反馈 / 题目讨论 / 建议** 三个标签、一级回复、点赞与举报。
- 每浏览器每天最多发布 **1 条新帖**（设备哈希 + 北京日期唯一约束，前端显示额度，服务端强校验）；回复、点赞不占发帖额度但受限频。
- 每帖最多 **2 张图片**：仅支持 PNG / JPEG / WebP，单张 ≤1MB、16–1600px；客户端 Canvas 压缩并去除 EXIF 与 Chrome WebP ICC 段，服务端严格校验魔数 / 尺寸 / 结构 / 尾部数据后存入私有 bucket，经 Edge Function 代理输出并附 `nosniff`、CSP `sandbox`、`X-Robots-Tag` 等安全响应头。
- **每日清理与精选**：北京时间 00:00 惰性清理前一日帖子，前一日按「点赞 + 回复」Top3（同分先发）转为精选保留 3 个自然日、最多同时 9 条；保留期内可继续点赞 / 回复。
- **规则审核智能体**（`rules.mjs`，前端复用做预检）：覆盖违法、色情低俗、暴恐自残、毒品、赌博诈骗、广告代考、隐私联系方式、辱骂、刷屏及零宽字符 / 繁体 / 分隔符变体；拒绝时只返回命中类别与修改建议，不回显命中词；用户文本一律纯文本渲染，不解析 Markdown / HTML。
- **社区治理**：3 个不同设备举报同一内容自动隐藏；管理员在页面「站点管理 → 管理员入口」输入服务端 Secret `ADMIN_KEY` 进入管理模式，可查看隐藏内容并恢复或删除（删除级联清理回复、点赞、举报与图片）。
- **加载与交互体验**：首次进入并行请求配置与维护接口；`commentsApi` 保留内存态当日缓存（按北京时间日期校验，不落盘），切回评论区先直接展示缓存并在后台静默刷新，刷新失败保留缓存并提示；点赞采用乐观更新（失败自动回滚并提示），回复发布后直接追加到帖子，二者均不再额外触发维护与 feed 拉取，点击即时生效。

## 题库概览

当前共 **562 题**：

- 客观题 462 题：单选 292 / 判断 55 / 填空 115
- 主观题 100 题：简答 54 / 计算 46
- 难度分布：基础 285 / 中等 248 / 挑战 29
- 其中 191 题为 `raw/` 中无答案题目由 AI 推导整理，题干上方显示「AI 推导答案，仅供参考」。

| 章节 | 总题数 | 客观题（含填空） | 主观题（简答 + 计算） |
|---|---:|---:|---:|
| 第一章 计算机系统概论 | 61 | 51 | 10 |
| 第二章 运算方法和运算器 | 105 | 83 | 22 |
| 第三章 多层次的存储器 | 108 | 85 | 23 |
| 第四章 指令系统 | 58 | 46 | 12 |
| 第五章 中央处理器 | 77 | 65 | 12 |
| 第六章 总线 | 62 | 55 | 7 |
| 第七章 外存与 I/O 设备 | 42 | 36 | 6 |
| 第八章 输入输出系统 | 49 | 41 | 8 |
| **合计** | **562** | **462** | **100** |

题库来源与整理说明：

- 基础题源为课程原始复习资料（超星客观题、章节习题、模拟试卷 A/B 等）；章节测试习题与试卷 C 原卷无答案，由 AI 推导并标记 `aiDerived`，2026-12 已完成两轮复核并修正 `ch2-080`、`ch3-106`、`ch5-076`、`ch6-022`、`ch7-021`、`ch7-027`、`ch7-026`、`ch3-107`、`ch2-104` 等答案与算例，同时消除全库 100 处数学模式中文下标引发的 KaTeX 警告。
- 2026-12-25 扩充第 6–8 章与挑战题：补入 `raw/章节习题` 与 `raw/模拟试卷` 中 13 道带答案题；其余缺口选用 2010–2025 年 408 统考真题中总线、外存 / 显示器、I/O 与中断 / DMA 相关的 30 题（解析中标注年份与题号，以公开参考答案为准），挑战题由 19 道增至 29 道。
- 2026-12-25 完成内容抽查：核对新增 43 题（13 道 raw + 30 道 408 真题）与 12 道主观计算题，细化 `ch4-037` RISC 80/20 规律表述、补全 `ch7-033` 汉字编码名称、为 `ch8-041` 增补 K 按 $10^3$ 计的口径提示。
- `raw/模拟试卷` 试题 B 选择 10（磁盘等待时间）原卷答案与教材「平均等待时间为半周」口径冲突且已有同考点题，未录入。
- 构建时题库按章拆分为独立 chunk：直接进入章节练习仅加载对应章节，其余页面（含搜索）按需加载全部 8 章；首屏主 JS gzip 约 250 kB。
- 原始资料（`raw/`）不随仓库提交，仓库内 `src/content/bank/ch1..8.json` 即完整题库。

## 技术架构

**技术栈**：React 18 · Vite 5 · TypeScript（strict）· Tailwind CSS · React Router（HashRouter）· Zustand（persist）· react-markdown / remark-math / remark-gfm / rehype-katex / KaTeX · Zod · Vitest。

**分层约定**（详见 [AGENTS.md](AGENTS.md)）：

- `src/core/`：纯函数业务逻辑（判分 `grading`、组卷 `assembleExam`、错题状态机 `mistakeBook`、统计 `stats`、搜索 `searchQuestions`、讲题 `tutor` 等），不 import React 与 store，全部可单测。
- `src/store/`：Zustand 持久化 store，组件只通过 actions 修改持久状态。
- `src/components/` 与 `src/pages/`：只负责展示与调用；公式与 Markdown 统一走 `MarkdownView`。
- `src/lib/commentsApi.ts`：评论 API 调用唯一入口；组件不直接接触 Supabase / Storage，不持有 service role key。
- `supabase/functions/comments-api/rules.mjs`：审核词库、限频常量、精选算法与图片校验的单一事实来源，前端通过 `src/core/commentsRules.ts` 直接复用，避免双份规则漂移。

**评论区请求链路**：

```mermaid
flowchart LR
  B[浏览器 SPA] -->|合法 Origin + X-Device-Id| EF[Supabase Edge Function comments-api]
  EF --> MOD[规则审核 / 图片校验 / 限频]
  MOD --> DB[(Postgres 评论表 + 限流表, RLS 开启)]
  MOD --> ST[(私有 Storage bucket comment-images)]
  EF -->|图片代理输出 + 安全响应头| B
```

## 快速开始

环境要求：Node.js 18+（开发时使用 Node 24）。

```bash
npm install                 # 安装依赖
cp .env.example .env.local  # 填写评论区 Supabase 地址与 Publishable key（不配置也可运行其他页面）
npm run dev                 # 启动开发服务器（默认 http://localhost:5173）
npm run dev:comments        # 本地 fake 评论后端（127.0.0.1:8787；加 -- --seed 注入示例帖）
npm run test                # 运行 Vitest 单元测试（核心逻辑 + 组件/页面）
npm run validate:bank       # Zod 校验题库 JSON 并输出各章题量 / 题型 / 难度分布
npm run audit:bank          # 审计 KaTeX 公式、答案引用、提示质量、占位模板与重复题干
npm run verify              # 依次执行 validate:bank → audit:bank → test → build
npm run build               # 类型检查 + 生产构建（输出 dist/）
npm run preview             # 预览构建产物（默认 http://localhost:4173）
```

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | Vite 开发服务器，浏览器实点验证 |
| `npm run build` | `tsc --noEmit` + 生产构建，输出 `dist/`（`base: './'`） |
| `npm run preview` | 本地预览构建产物 |
| `npm run test` | Vitest 单测 + 组件测试（118 条） |
| `npm run validate:bank` | 校验 562 题字段联动、id 唯一性并输出分布 |
| `npm run audit:bank` | 题库内容审计（公式 / 提示 / 答案引用 / 重复题干） |
| `npm run verify` | 本地与 CI 的统一验收入口 |
| `npm run dev:comments` | 本地 fake Supabase / Storage 评论后端（不部署） |

> 本地调试评论区时，在 `.env.development.local` 设置 `VITE_COMMENTS_API_URL=http://127.0.0.1:8787` 与任意非空 `VITE_COMMENTS_ANON_KEY`（该文件已被忽略，不提交）；`npm run dev:comments -- --seed` 默认管理员密钥为 `dev-admin-key`。注意线上后端 Origin 白名单仅包含线上站点与 `localhost:5173`，本地 `preview`（4173）无法直连线上评论后端。

## 测试与质量保障

- **`npm run test`：118 条 Vitest 测试（23 个测试文件）**
  - 核心逻辑：自动判分（多选、填空 / 主观题不判分）、组卷配额、考试摘要、错题状态机、统计口径（近 7 天趋势与题型正确率）、题目搜索与知识点聚合、规则版助手、重练会话恢复、备份导入（兼容 v1–v4）。
  - 组件与页面：`MarkdownView`（KaTeX 与 XSS 清理）、`QuestionRunner`（即时判分、答错默认折叠、填空对照、快捷键）、`QuestionCard` / `SubjectiveCard`（AI 推导徽标、显示答案、手动错题 / 收藏与掌握移出）、`App`（题库按需加载）、`AboutPage`、`PracticePage`、`QuestionSearchPage`、`MistakeRetryPage` 与 `AppShell`（移动端导航菜单展开、跳转收起与 Esc 关闭）。
  - 评论区：规则审核（正常 / 广告隐私 / 零宽 / 繁体 / 辱骂 / 脚本 / 刷屏 / 链接 / 英文不误杀）、文本清理与长度、北京时间与 Top3 精选、图片魔数与结构校验（合法 PNG / JPEG / WebP 与 EXIF / 动画 / 尾随 / 过小 / 超限 / SVG 拒绝）、Edge Function 发帖限额 / 幂等 / 回复点赞举报 / 自动隐藏 / 管理员恢复删除 / 维护清理 / 图片代理安全头 / 强制 Origin 与 IP 分钟小时限流、前端 API 请求头与错误映射、评论页缓存直显 / 预检拦截 / 发帖 / 点赞乐观更新与失败回滚 / 回复追加 / 管理员恢复。
- **`npm run validate:bank`**：用 Zod 校验全部题目字段联动与 id 唯一性，并输出各章题量、题型、难度与知识点分布。
- **`npm run audit:bank`**：检查全库 KaTeX 公式解析、未配对 `$`、占位 / 样板文案、判断题旧模板提示、单选 hint 剧透、答案引用、判断题结论与重复题干。
- **`npm run verify`**：校验题库 → 内容审计 → 全部测试 → 类型检查与构建；GitHub Actions（`.github/workflows/ci.yml`）在 push / PR 到 `main` 时自动执行。
- **人工验证证据**：开发服务器与 `npm run preview` 产物均实点走通章节练习、主观题显示答案、模拟考试与刷新恢复、错题本、收藏、学习报告、数据备份导入导出；评论区在本地 fake 后端与线上 Supabase 均验证发帖 / 图片 / 回复 / 点赞 / 举报自动隐藏 / 管理员恢复 / 维护清理 / Origin 与限流 / 爬虫防护 / 缓存直显，控制台 0 报错。
- **移动端验证**：无头 Chrome 在 390×844、375×800、360×800 与 768×1024 视口下检查全部主要页面（首页、章节列表与设置、章节练习作答解析、模拟考试与交卷结果、错题本、收藏、学习报告、题库搜索、关于、评论区）均无横向溢出；验证汉堡菜单展开 / 跳转 / 收起、快捷键提示隐藏、双栏转单列（答题卡与评论区侧栏位于正文下方）、宽表格卡片内滚动；1280×900 桌面导航与布局回归通过。

## 目录结构

```
docs/                       需求研究、PRD、技术设计、界面截图（screenshots/）
raw/                        课程原始资料（只读，不随仓库提交）
scripts/validate-bank.mjs   题库校验与分布统计脚本
scripts/audit-bank.mjs      题库内容审计脚本（KaTeX / 提示 / 答案引用 / 重复题干）
.github/workflows/ci.yml    GitHub Actions：npm run verify
src/content/                章节配置、题目 Schema、标签、关于页文案与题库（bank/ch1..8.json）
src/core/                   纯函数业务逻辑（grading / assembleExam / examHistory / mistakeBook / searchQuestions / stats / tutor）
src/store/                  Zustand 持久化 store
src/components/             通用组件（QuestionRunner / SubjectiveCard / LayeredHint / CommentComposer / CommentPostCard / CommentAdminPanel 等）
src/pages/                  路由页面（首页 / 章节 / 练习 / 题目搜索 / 单题练习 / 考试 / 错题本 / 收藏 / 报告 / 评论区 / 关于）
src/hooks/ src/lib/         辅助 hooks 与工具（备份校验、格式化、commentsApi / commentImage / commentsDevice 等）
supabase/migrations/        评论区 Postgres 迁移（表、索引、RLS、私有 bucket、限流函数）
supabase/functions/comments-api/  评论 Edge Function（index.ts / app.mjs / rules.mjs）
dev/                        本地 fake Supabase / Storage 调试后端（不进入部署包）
```

## 数据与持久化

- 全部学习数据保存在浏览器 `localStorage` 的 `copknow:v1` 键下，当前数据结构 `version: 5`（含 `answerLog`、`mistakes`、`favorites`、`subjectiveViewed`、`fillSubmitted`、`activePractice`、`activeRetry`、`activeExam`、`examRecords`）。
- `answerLog` 上限 5000 条滚动丢弃最旧；学习报告、首页统计与进度均为实时派生，不额外存储冗余指标。
- 备份文件版本为 v5，可在学习报告页导出 / 导入；导入兼容 v1 / v2 / v3 / v4 旧备份并自动升级，且经过 Zod 校验。
- 清空浏览器站点数据或更换浏览器 / 设备会丢失记录，建议先导出备份。
- **评论区数据独立存储于 Supabase**：`comment_posts` / `comment_replies` / `comment_likes` / `comment_reports` / `comment_images` 表、`comment_rate_limits` 限流表与私有 bucket `comment-images`；浏览器只通过 Edge Function 访问，数据表开启 RLS 且不向 `anon` / `authenticated` 开放。
- 浏览器仅在本机 `localStorage` 的 `copknow:comments-device` 保存匿名设备标识（32 位随机 hex），服务端只存 SHA-256 哈希与 IP 哈希，不存原始值；所有非 OPTIONS 接口要求合法 `Origin`，按 IP 限流（通用 300 次/分、3000 次/小时；写入 60 次/分、600 次/小时），过期记录由维护任务清理；服务端错误只返回安全错误码，不记录 / 回传数据库原始错误、设备标识、IP、管理密钥或签名 URL。

## 部署指南

### 前端静态部署

```bash
npm run build
```

构建产物位于 `dist/`。Vite 已配置 `base: './'`，路由使用 HashRouter，因此无需服务端重写规则，可将 `dist/` 放到任意静态托管（Nginx / 对象存储 / GitHub Pages / 子路径站点等）：

```bash
npm run preview    # 本地快速验证构建产物
npx serve dist     # 或使用任意静态服务器
```

线上前端版本托管于 Qoder Sites：https://cop-quiz-f75gxhr5rba.qoder.zone 。发布前需在构建环境中提供 `.env.local` 的评论区配置（见下）。

### 评论区 Supabase 部署

1. 在 Supabase 项目的 SQL Editor 执行 `supabase/migrations/20261225000000_comments.sql`（建表、索引、RLS、`service_role` 显式授权、限流函数与私有 bucket `comment-images`）。
2. 登录并部署 Edge Function：
   ```bash
   npx supabase login
   npx supabase functions deploy comments-api --remote=<project-ref> --use-api --no-verify-jwt
   ```
   `supabase/config.toml` 已设置 `projectId` 与 `[functions.comments-api] verify_jwt = false`；`--use-api` 可在不启动 Docker 的情况下完成部署。
3. 在 Supabase Dashboard → Edge Functions → Secrets 配置 `ADMIN_KEY`（高强度随机串，仅用于评论区管理模式，不要写进前端或提交仓库）；可选 `ALLOWED_ORIGINS`（逗号分隔额外来源，默认已允许线上站点与 `http://localhost:5173` / `http://127.0.0.1:5173`）。
4. 将项目 URL 与 Publishable key 写入 `.env.local`（不提交）：
   ```bash
   VITE_COMMENTS_API_URL=https://<project-ref>.supabase.co/functions/v1/comments-api
   VITE_COMMENTS_ANON_KEY=sb_publishable_xxx
   ```
5. 重新 `npm run build` 并发布 `dist/`；未配置 env 时评论区显示「暂未开放」，不影响其他页面。

> 安全提示：`ADMIN_KEY` 只在服务端 Secret 中比较，浏览器仅在管理模式输入框临时传递，不落盘、不写进仓库；`service_role` key 永远不进入前端。`.env.local` 已被 `.gitignore` 忽略。

## 验收对照（A1–A14）

| 编号 | 验收项 | 状态 |
| --- | --- | --- |
| A1 | 题库加载与公式渲染 | ✅ |
| A2 | 章节练习（顺序 / 随机、题型筛选、即时判分、填空对照、主观题看答案、续答恢复） | ✅ |
| A3 | 分层提示（思路 → 步骤 → 答案 → 易错点）与主观题参考答案 | ✅ |
| A4 | 模拟组卷（章节配额、题量时长、题量不足提示） | ✅ |
| A5 | 模拟考试（倒计时、答题卡、交卷确认、自动交卷、刷新恢复、历史考试） | ✅ |
| A6 | 结果页（得分、用时、章节正确率、逐题回顾、填空单列） | ✅ |
| A7 | 收藏与收藏重练续答 | ✅ |
| A8 | 错题本状态机、手动增删、重练续答 | ✅ |
| A9 | 学习报告（趋势、题型正确率、章节进度、知识点 Top、薄弱章节） | ✅ |
| A10 | 本地持久化、清空数据与旧版备份导入 | ✅ |
| A11 | 视觉与布局（1280px / 768px / 390px / 375px / 360px 响应式） | ✅ |
| A12 | 关于页（P1） | ✅ |
| A13 | 题目搜索与知识点筛选 | ✅ |
| A14 | 匿名评论区（发帖 / 图片 / 回复 / 点赞 / 举报 / 精选 / 审核 / 管理员 / 防护） | ✅ |

详细验收口径见 [docs/PRD.md](docs/PRD.md)。

## 常见问题

**Q：学习数据会上传到服务器吗？**
不会。答题记录、错题、收藏、考试与报告全部保存在当前浏览器的 `localStorage`（`copknow:v1`），无账号、无云同步；换设备或清浏览器数据前请先在学习报告页导出 JSON 备份。

**Q：为什么有些题带「AI 推导答案，仅供参考」？**
部分 `raw/` 原始资料只有题目没有答案（章节测试习题、试卷 C 等），这些题由 AI 推导并标记 `aiDerived`，已经过两轮复核，但仍建议对照教材确认；题目卡片给出提示。

**Q：填空题和主观题为什么不算分？**
为了口径清晰：只有单选 / 多选 / 判断进入自动判分、正确率、知识点 Top、薄弱判定与模拟考试计分；填空题提交后对照内置答案并计入进度；主观题仅提供参考答案与手动错题 / 收藏。

**Q：评论区是匿名的吗？怎么防滥用？**
免登录匿名发布；服务端只保存设备哈希与 IP 哈希，不存原始值。防护包括：每浏览器每天 1 条新帖、回复 / 点赞限频、按 IP 限流、强制 Origin 白名单、规则审核（前端预检 + 服务端强制）、图片结构校验与私有存储、3 设备举报自动隐藏、管理员恢复 / 删除，以及 `robots.txt` / `noindex` 禁止爬虫收录。

**Q：被规则审核误拦了怎么办？**
拒绝提示只给出命中类别与修改建议，不会回显命中词；请按提示调整措辞后重试。确有误判可在页面反馈或联系维护者调整规则。

**Q：管理员模式在哪里？**
线上站点进入「评论区」→ 右侧栏「站点管理」→「管理员入口」，输入服务端配置的 `ADMIN_KEY` 即可查看隐藏内容并恢复 / 删除；密钥只保存在页面内存，退出或刷新即清除。

**Q：为什么第一次进评论区要等几秒？**
首次进入需依次经过维护清理与 feed 查询（后端位于 Supabase 跨境节点）；页面已将配置与维护改为并行，并缓存当日 feed，切回评论区会立即展示缓存并在后台静默刷新。

**Q：支持手机吗？**
支持。桌面端优先设计，手机 / 平板通过响应式布局访问（支持 ≥360px 宽度）：顶部导航折叠为菜单，双栏变单列，宽表格可在卡片内横向滑动；暂不提供原生 App / 小程序。

## 更新日志

- **2026-12-25 · M5 移动端响应式适配**：顶部导航在窄屏折叠为汉堡菜单；全部页面网格、弹窗与表单响应式调整；模拟考试与评论区双栏转单列；宽表格卡片内横向滚动；触屏隐藏快捷键提示；小屏表单 16px 字号；新增移动端界面截图与 `AppShell` 导航组件测试。
- **2026-12-25 · 评论区交互与加载优化**：首屏配置与维护请求并行；新增当日 feed 内存缓存，切回评论区即时展示并后台静默刷新；点赞乐观更新（失败回滚）、回复即时追加，写操作后不再重复请求维护与 feed。
- **2026-12-25 · 评论区请求与爬虫防护加固**：强制合法 `Origin`；新增 `comment_rate_limits` 表与原子限流函数（通用 300 次/分、3000 次/小时；写入 60 次/分、600 次/小时）；图片 `crossOrigin="anonymous"`；`robots.txt`、页面 `noindex`、接口与图片 `X-Robots-Tag`。
- **2026-12-25 · M4 匿名评论区上线**：Supabase 迁移、`comments-api` Edge Function（规则审核 / 图片校验与代理 / 限频 / 维护 / 管理员）、`/comments` 页面与导航入口、本地 fake 后端。
- **2026-12-25 · 题库扩充与内容抽查**：补入 13 道 raw 带答案题与 30 道 408 统考真题，全库 562 题；完成两轮 AI 推导题复核与新增 43 题抽查。
- **2026-12 · 主观题与搜索**：新增简答 / 计算共 100 题（`referenceAnswer`）、题目搜索与知识点筛选、学习报告趋势 / 题型正确率、考试历史、关于页、P1 键盘快捷键与数据备份。
- **2026-12 · M1–M3 完成**：题库校验与审计脚本、章节练习与即时判分、模拟考试、错题本、收藏、分层提示、规则版助手、学习报告与首页统计。

## 范围与已知限制

- 桌面端优先并响应式适配手机 / 平板（≥360px），不提供原生移动端 App / 小程序；学习数据无后端、无登录、无云同步；匿名评论区仅以 Supabase 保存评论内容，不接入账号体系。
- 当前题库不含多选题。
- 主观题仅提供参考答案、手动加入 / 移出错题本与收藏，不自动判分；未接入真实大模型，规则版讲题助手通过 `TutorProvider` 接口预留扩展。
- 题目解析、知识点与难度为据原始资料整理，部分 `aiDerived` 题与存在口径争议的题目（如 `ch3-107`、`ch5-059`、`ch6-038` 等）欢迎对照教材核对后反馈。
- 评论区为轻量匿名讨论：不支持 Markdown / HTML、富文本、二层回复与编辑，图片仅限白名单格式与大小；管理员真实密钥的恢复 / 删除流程需由维护者本人在线上验证。
- 移动端已在 Chrome 响应式视口（360–768px）自动化实测，尚未在真实 iOS Safari / 微信内置浏览器上逐页人工走查；如遇特定机型问题欢迎反馈。
- 评论区限流阈值（300 / 分、3000 / 小时、写入 60 / 分、600 / 小时）为兼顾校园共享 IP 的初始值，可按实际流量调整。

## 文档导航

- [AGENTS.md](AGENTS.md)：开发规则、目录职责、里程碑进度与验证记录
- [docs/research.md](docs/research.md)：需求研究与竞品分析
- [docs/PRD.md](docs/PRD.md)：产品需求文档与 A1–A14 验收标准
- [docs/tech-design.md](docs/tech-design.md)：技术设计、数据模型、算法与部署
- [.env.example](.env.example)：评论区环境变量示例（占位符）

---

如果这个项目对你的期末复习有帮助，欢迎 Star 支持；题目答案纠错与评论区体验建议也欢迎反馈。
