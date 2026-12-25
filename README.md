# 计组刷题助手（CopKnowledgeAide）

在线体验：**https://cop-quiz-f75gxhr5rba.qoder.zone**

面向《计算机组成原理》（白中英、戴志涛 · 科学出版社 第六版，第 1–8 章）期末复习的刷题 Web 应用。纯前端静态单页应用，桌面端（≥1280px）使用，中文界面；无需登录，学习数据全部保存在本机浏览器中。

## 界面预览

| 首页与学习概览 | 章节练习与即时解析 |
| --- | --- |
| ![首页与学习概览](docs/screenshots/home.png) | ![章节练习与即时解析](docs/screenshots/practice.png) |
| 学习报告与薄弱章节 | 模拟考试组卷 |
| ![学习报告与薄弱章节](docs/screenshots/report.png) | ![模拟考试组卷](docs/screenshots/exam.png) |

![关于页：机房小故事](docs/screenshots/about.png)

## 功能

- **章节练习**：按 8 章逐章练习，支持顺序 / 随机出题与题型筛选；离开页面后再次进入会自动恢复上次题号、作答结果与练习小结。
  - 自动判分题（单选 / 多选 / 判断）：提交后即时判分，展示分层提示（思路提示 → 关键步骤 → 完整答案 → 易错点）。
  - 填空题：不做答案校验，提交后列出「你的答案」与「内置答案」自行核对，计入进度但不计正确率；可手动加入 / 移出错题本与收藏。
  - 主观题（简答 / 计算）：不自动判分，先独立作答，再点「显示答案」核对参考答案；可手动加入 / 移出错题本、收藏。
- **题目搜索**：章节列表页「搜索题目」进入，关键词不区分大小写、多个关键词按 AND 匹配题号 / 题干 / 知识点 / 选项（题干、知识点与题号命中优先于仅选项命中），可按「章节 + 知识点」叠加筛选；搜索条件同步 URL，点击结果进入单题练习，返回时保留搜索条件与结果。
- **模拟考试**：勾选章节、题量与时长后按章节配额随机组卷（从自动判分题与填空题抽取），支持倒计时、答题卡、标记不确定、刷新恢复、到期自动交卷与结果回顾；填空题交卷后对照内置答案、不计分；组卷页下方展示「历史考试」列表（交卷时间、章节、自动判分得分、填空数、用时与正确率），可直接回到任意一场的结果页。
- **错题本**：自动判分题答错自动收录，错题重练连续答对 2 次自动移出（再次答错计数归零）；填空 / 主观题可手动加入，重练时点「我已掌握，移出错题本」移出；支持手动移出与撤销；重练中途离开或刷新后再次进入会恢复上次题号与作答（完成后返回清空会话）。
- **收藏**：各题型均可收藏，支持按章节筛选与集中重练；收藏重练同样支持离开后续答。
- **学习报告**：近 7 天答题趋势（每日作答次数与正确率）、按题型正确率、章节进度、自动判分正确率、错题数、知识点错误 Top、薄弱章节（自动判分作答 ≥5 次且正确率 <60%）与「去加练」；填空对照与主观题看答案单列进度（仅计入进度，不计正确率、知识点 Top 与薄弱判定）。
- **首页学习概览**：总览指标、薄弱章节摘要与「继续练习」卡片（优先恢复未交卷的模拟考试，其次恢复进行中的章节练习并回到上次题号/作答结果，否则回到最近练习的章节）。
- **本地数据**：支持 JSON 备份导出 / 导入（兼容旧版 v1–v4 备份）、清空全部数据（二次确认）。
- **关于页**：展示站点初衷、创作者、致敬测试人员名单、励志语句墙与「今日抽签」、8 则机房小故事、计组冷知识、计组黑话翻译器、互动「复习人格测试」、技术小档案与数据说明；文案集中在 `src/content/about.ts`，方便补充名单与故事。
- **键盘快捷键**：自动判分题数字 / A–D 作答、Enter 提交，填空 Enter 提交，← / → 切题。

## 题库概览

当前共 **519 题**：客观题 420 题（单选 263 / 判断 55 / 填空 102）+ 主观题 99 题（简答 54 / 计算 45）。其中 191 题为 `raw/` 中无答案题目由 AI 推导整理，题干上方会显示「AI 推导答案，仅供参考」。

| 章节 | 总题数 | 客观题（含填空） | 主观题（简答 + 计算） |
|---|---:|---:|---:|
| 第一章 计算机系统概论 | 61 | 51 | 10 |
| 第二章 运算方法和运算器 | 105 | 83 | 22 |
| 第三章 多层次的存储器 | 108 | 85 | 23 |
| 第四章 指令系统 | 58 | 46 | 12 |
| 第五章 中央处理器 | 77 | 65 | 12 |
| 第六章 总线 | 49 | 42 | 7 |
| 第七章 外存与 I/O 设备 | 31 | 26 | 5 |
| 第八章 输入输出系统 | 30 | 22 | 8 |
| **合计** | **519** | **420** | **99** |

- 题目与解析据课程原始复习资料整理；新增的章节测试习题与试卷 C 原卷无答案，由 AI 推导并标记 `aiDerived`（题干上方提示「AI 推导答案，仅供参考」），供自测核对，若有出入请以教材为准。2026-12 已对 191 道 AI 推导题完成两轮复核，修正 `ch2-080`、`ch3-106`、`ch5-076`、`ch6-022`、`ch7-021`、`ch7-027`、`ch7-026`、`ch3-107`、`ch2-104` 等答案与算例，并消除全库 100 处数学模式中文下标引起的 KaTeX 警告。
- 构建时题库按章拆分为独立 chunk：直接进入章节练习仅加载对应章节，其余页面（含搜索）按需加载全部 8 章；首屏主 JS gzip 约 250 kB。
- 原始资料（`raw/`）不随仓库提交，仓库内 `src/content/bank/ch1..8.json` 即完整题库。

## 技术栈

React 18 · Vite 5 · TypeScript（strict）· Tailwind CSS · React Router（HashRouter）· Zustand（persist）· react-markdown / remark-math / remark-gfm / rehype-katex / KaTeX · Zod · Vitest。

## 快速开始

环境要求：Node.js 18+（开发时使用 Node 24）。

```bash
npm install            # 安装依赖
npm run dev            # 启动开发服务器（默认 http://localhost:5173）
npm run test           # 运行 Vitest 单元测试（核心逻辑 + 组件/页面）
npm run validate:bank  # 校验题库 JSON 并输出各章题量 / 题型 / 难度分布
npm run audit:bank     # 审计 KaTeX 公式、答案引用、提示质量、占位模板与重复题干
npm run verify         # 依次执行 validate:bank → audit:bank → test → build
npm run build          # 类型检查 + 生产构建（输出 dist/）
npm run preview        # 预览构建产物（默认 http://localhost:4173）
```

## 测试与校验

- `npm run test`：86 条 Vitest 测试（18 个测试文件）。核心覆盖自动判分题判分（多选、填空/主观题不判分）、组卷配额、考试摘要、错题状态机、统计口径（含近 7 天趋势与题型正确率）、题目搜索匹配与知识点聚合、规则版助手、重练会话恢复与备份导入（兼容 v1–v4）；组件覆盖 `MarkdownView`（KaTeX 与 XSS 清理）、`QuestionRunner`（即时判分、答错默认折叠解析、填空题对照答案、快捷键）、`QuestionCard` / `SubjectiveCard`（AI 推导提示徽标、显示答案、手动错题/收藏与掌握移出）、`App`（题库按需加载后首页空状态）、`AboutPage`（关于页内容、抽签切换与复习人格测试）、`PracticePage`（离开后重新进入恢复题目位置与作答结果）、`QuestionSearchPage`（搜索、进入单题练习与返回保留条件）及 `MistakeRetryPage`（错题重练离开后续答与完成清空）。
- `npm run validate:bank`：用 Zod 校验全部题目字段联动与 id 唯一性，并输出各章题量、题型、难度与知识点分布。
- `npm run audit:bank`：检查全库 KaTeX 公式解析、未配对 `$`、占位/样板文案、判断题旧模板提示、单选 hint 剧透、答案引用、判断题结论与重复题干。
- `npm run verify`：本地与 CI 的统一验收入口（校验题库 → 内容审计 → 全部测试 → 类型检查与构建）。
- GitHub Actions（`.github/workflows/ci.yml`）会在 push / PR 到 `main` 时安装依赖并执行 `npm run verify`。
- 前端主流程已在开发服务器与 `npm run preview` 产物中实际走通：章节练习、主观题显示答案、模拟考试与刷新恢复、错题本、收藏、学习报告、数据备份导入导出。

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
src/components/             通用组件（QuestionRunner / SubjectiveCard / LayeredHint 等）
src/pages/                  路由页面（首页 / 章节 / 练习 / 题目搜索 / 单题练习 / 考试 / 错题本 / 收藏 / 报告 / 关于）
src/hooks/ src/lib/         辅助 hooks 与工具（备份校验、格式化等）
```

完整开发规则见 [AGENTS.md](AGENTS.md)，产品与设计细节见 [docs/PRD.md](docs/PRD.md)、[docs/tech-design.md](docs/tech-design.md)、[docs/research.md](docs/research.md)。

## 数据与持久化

- 全部学习数据保存在浏览器 `localStorage` 的 `copknow:v1` 键下，当前数据结构 `version: 5`（含 `answerLog`、`mistakes`、`favorites`、`subjectiveViewed`、`fillSubmitted`、`activePractice`、`activeRetry`、`activeExam`、`examRecords`）。
- 学习报告、首页统计与进度均为实时派生，不额外存储冗余指标。
- 备份文件版本为 v5，可在学习报告页导出 / 导入；导入兼容 v1 / v2 / v3 / v4 旧备份并自动升级。
- 清空浏览器站点数据或更换浏览器 / 设备会丢失记录，建议先导出备份。

## 部署

```bash
npm run build
```

构建产物位于 `dist/`。Vite 已配置 `base: './'`，路由使用 HashRouter，因此无需服务端重写规则，可将 `dist/` 放到任意静态托管（Nginx / 对象存储 / GitHub Pages / 子路径站点等）：

```bash
# 本地快速验证构建产物
npm run preview
# 或使用任意静态服务器
npx serve dist
```

本项目无后端、无环境变量，仅需部署静态文件。线上版本现托管于 Qoder Sites：https://cop-quiz-f75gxhr5rba.qoder.zone

## 范围说明

- 仅面向桌面端（≥1280px），不做移动端适配；无后端、无登录、无云同步。
- 当前题库不含多选题。
- 主观题仅提供参考答案、手动加入 / 移出错题本与收藏，不自动判分；未接入真实大模型，规则版讲题助手通过 `TutorProvider` 接口预留扩展。
- 题目解析、知识点与难度为据原始资料整理，欢迎对照教材核对后反馈。
