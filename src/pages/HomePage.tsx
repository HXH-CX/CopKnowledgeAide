import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Heart,
  ListChecks,
  Target,
  XCircle,
} from 'lucide-react';
import { CHAPTERS, getChapterById } from '../content/chapters';
import { getQuestionsByChapter, getQuestionById, QUESTIONS } from '../content';
import { TYPE_LABELS } from '../content/labels';
import {
  chapterStats,
  latestPractice,
  overview,
  weakChapters,
  WEAK_ACCURACY_THRESHOLD,
  WEAK_MIN_ATTEMPTS,
} from '../core/stats';
import { DAILY_REVIEW_SIZE, buildReviewQueue } from '../core/reviewQueue';
import { formatPercent } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import { Badge } from '../components/Badge';

export function HomePage() {
  const answerLog = useAppStore((state) => state.answerLog);
  const mistakes = useAppStore((state) => state.mistakes);
  const favorites = useAppStore((state) => state.favorites);
  const subjectiveViewed = useAppStore((state) => state.subjectiveViewed);
  const fillSubmitted = useAppStore((state) => state.fillSubmitted);
  const activePractice = useAppStore((state) => state.activePractice);
  const activeExam = useAppStore((state) => state.activeExam);
  const source = useMemo(
    () => ({ answerLog, mistakes, favorites, subjectiveViewed, fillSubmitted }),
    [answerLog, mistakes, favorites, subjectiveViewed, fillSubmitted],
  );
  const stats = useMemo(() => overview(source, QUESTIONS), [source]);
  const weak = useMemo(() => weakChapters(source, QUESTIONS), [source]);
  const reviewQueue = useMemo(() => buildReviewQueue(source, QUESTIONS), [source]);
  const recent = useMemo(
    () => latestPractice({ answerLog, subjectiveViewed, fillSubmitted }, QUESTIONS),
    [answerLog, subjectiveViewed, fillSubmitted],
  );
  const activePracticeChapter = activePractice ? getChapterById(activePractice.chapterId) : undefined;
  const recentChapter = recent ? getChapterById(recent.chapterId) : undefined;
  const recentQuestion = recent ? getQuestionById(recent.questionId) : undefined;
  const recentProgress = useMemo(() => {
    if (!recent) return undefined;
    return chapterStats(source, QUESTIONS).find((row) => row.chapterId === recent.chapterId);
  }, [source, recent]);

  return (
    <div>
      <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-8">
        <div className="flex items-center justify-between gap-5 sm:gap-8">
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
              计算机组成原理 · 第六版（白中英、戴志涛）第 1–8 章
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">期末刷题，一章一章过</h1>
            <p className="mt-2 max-w-[560px] text-[15px] leading-relaxed text-ink-secondary">
              按章节练习高频考点或组卷模拟考试，单选 / 多选 / 判断即时判分并展示关键步骤与易错点，填空题提交后对照内置答案，简答 / 计算题可自行作答后核对参考答案。错题、收藏与学习记录自动保存在本机浏览器中，无需登录。
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3 sm:gap-4">
              <Link
                to="/practice"
                className="inline-flex h-11 items-center gap-2 rounded-btn bg-primary px-6 text-sm font-medium text-white transition-opacity hover:opacity-90"
              >
                <ListChecks size={17} />
                开始章节练习
              </Link>
              <span className="text-xs text-ink-secondary">当前题库共 {QUESTIONS.length} 道题</span>
            </div>
          </div>
          <div className="hidden h-32 w-32 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary sm:flex">
            <BookOpenCheck size={56} />
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-card border border-line bg-primary-soft p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-primary text-white">
              {activeExam ? <Clock size={22} /> : <BookOpenCheck size={22} />}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-primary">继续练习</div>
              {activeExam ? (
                <>
                  <h2 className="mt-0.5 text-[17px] font-semibold">有一场模拟考试尚未交卷</h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    共 {activeExam.questionIds.length} 题 · 已答{' '}
                    {activeExam.questionIds.filter((id) => activeExam.answers[id] !== undefined).length} 题 · 点击继续作答
                  </p>
                </>
              ) : activePractice && activePracticeChapter ? (
                <>
                  <h2 className="mt-0.5 text-[17px] font-semibold">
                    {activePractice.phase === 'summary' ? '已完成' : '继续'}
                    {activePracticeChapter.label} · {activePracticeChapter.title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    {activePractice.phase === 'summary'
                      ? `本次共 ${activePractice.questionIds.length} 题 · 练习已完成，可查看小结`
                      : `第 ${activePractice.index + 1} / ${activePractice.questionIds.length} 题 · 已作答 ${
                          Object.keys(activePractice.attempts).length + Object.keys(activePractice.viewedIds).length
                        } 题`}
                  </p>
                </>
              ) : recent && recentChapter ? (
                <>
                  <h2 className="mt-0.5 text-[17px] font-semibold">
                    继续{recentChapter.label} · {recentChapter.title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    上次{recent.kind === 'objective' ? '作答' : '查看'}
                    {recentQuestion ? TYPE_LABELS[recentQuestion.type] : '题目'}
                    {recent.kind === 'subjective' ? '参考答案' : ''} · 本章已完成{' '}
                    {recentProgress?.uniqueDone ?? 0} / {recentProgress?.total ?? getQuestionsByChapter(recentChapter.id).length} 题
                  </p>
                </>
              ) : (
                <>
                  <h2 className="mt-0.5 text-[17px] font-semibold">还没有练习记录</h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    从任意章节开始，作答与看答案进度会自动记录在这里。
                  </p>
                </>
              )}
            </div>
          </div>
          {activeExam ? (
            <Link
              to={`/exam/${activeExam.id}`}
              className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:w-auto"
            >
              继续考试
              <ArrowRight size={15} />
            </Link>
          ) : activePractice && activePracticeChapter ? (
            <Link
              to={`/practice/${activePracticeChapter.id}`}
              className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:w-auto"
            >
              {activePractice.phase === 'summary' ? '查看小结' : '继续练习'}
              <ArrowRight size={15} />
            </Link>
          ) : recent && recentChapter ? (
            <Link
              to={`/practice/${recentChapter.id}`}
              className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:w-auto"
            >
              继续练习
              <ArrowRight size={15} />
            </Link>
          ) : (
            <Link
              to="/practice"
              className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:w-auto"
            >
              去选择章节
              <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-primary-soft text-primary">
              <CalendarCheck size={22} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-semibold">今日复习</h2>
                <Badge>{reviewQueue.day}</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-secondary">
                按「错题巩固 → 薄弱章节 → 收藏回看 → 待练新题」生成 {reviewQueue.items.length} 题稳定清单（最多{' '}
                {DAILY_REVIEW_SIZE} 题），同一天顺序不变，复习结果正常计入答题记录、错题本与今日打卡。
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                错题巩固 {reviewQueue.counts.mistake} · 薄弱章节 {reviewQueue.counts.weak} · 收藏回看 {reviewQueue.counts.favorite} · 待练新题{' '}
                {reviewQueue.counts.new}
              </p>
            </div>
          </div>
          <Link
            to="/review"
            className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 sm:w-auto"
          >
            查看今日复习
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <QuickPracticeCard
          to="/mistakes/retry"
          available={stats.mistakeCount > 0}
          icon={<XCircle size={18} className="text-warning" />}
          title="只练错题"
          description={stats.mistakeCount > 0 ? `错题本中的 ${stats.mistakeCount} 题，随机顺序集中重练` : '错题本暂无题目'}
        />
        <QuickPracticeCard
          to="/favorites/retry"
          available={stats.favoriteCount > 0}
          icon={<Heart size={18} className="text-primary" />}
          title="只练收藏"
          description={stats.favoriteCount > 0 ? `收藏夹中的 ${stats.favoriteCount} 题，集中回刷` : '还没有收藏题目'}
        />
        <QuickPracticeCard
          to="/review?mode=weak"
          available={weak.length > 0}
          icon={<Target size={18} className="text-primary" />}
          title="只练薄弱章"
          description={weak.length > 0 ? `当前 ${weak.length} 个薄弱章节，错题优先集中补短板` : '暂无薄弱章节'}
        />
      </section>

      <section>
        <div className="mb-3 mt-8 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <div>
            <h2 className="text-lg font-semibold">学习概览</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              数据来自本机全部作答记录，实时更新；正确率与薄弱章节仅统计自动判分题（单选 / 多选 / 判断）。
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Link
            to="/practice"
            className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5 transition-colors hover:border-primary"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-secondary">已做题数</span>
              <ListChecks size={18} className="text-primary" />
            </div>
            <div className="mt-2 text-2xl font-semibold">
              {stats.uniqueDoneTotal}
              <span className="text-sm font-normal text-ink-secondary"> / {QUESTIONS.length}</span>
            </div>
            <div className="mt-1 text-xs text-ink-secondary">
              自动判分作答 {stats.attempts} 次
              {stats.fillTotal > 0 ? ` · 填空对照 ${stats.fillSubmittedTotal} 题` : ''}
              {stats.subjectiveTotal > 0 ? ` · 大题看答案 ${stats.subjectiveViewedTotal} 题` : ''}
            </div>
          </Link>
          <div className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-secondary">自动判分正确率</span>
              <Target size={18} className="text-primary" />
            </div>
            <div className="mt-2 text-2xl font-semibold">{formatPercent(stats.accuracy)}</div>
            <div className="mt-1 text-xs text-ink-secondary">
              答对 {stats.correctAttempts} 次 · 共作答 {stats.attempts} 次（不含填空）
            </div>
          </div>
          <Link
            to="/mistakes"
            className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5 transition-colors hover:border-primary"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-secondary">错题数</span>
              <XCircle size={18} className="text-warning" />
            </div>
            <div className="mt-2 text-2xl font-semibold">{stats.mistakeCount}</div>
            <div className="mt-1 text-xs text-ink-secondary">待巩固错题</div>
          </Link>
          <Link
            to="/favorites"
            className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5 transition-colors hover:border-primary"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-secondary">收藏数</span>
              <Heart size={18} className="text-primary" />
            </div>
            <div className="mt-2 text-2xl font-semibold">{stats.favoriteCount}</div>
            <div className="mt-1 text-xs text-ink-secondary">收藏的题目</div>
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <div>
            <h2 className="text-lg font-semibold">薄弱章节</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              自动判分题章节作答次数 ≥ {WEAK_MIN_ATTEMPTS} 且正确率低于 {Math.round(WEAK_ACCURACY_THRESHOLD * 100)}%
              时标记为薄弱章节，点击「去加练」直接进入该章练习。
            </p>
          </div>
          <Link to="/report" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
            查看学习报告
            <ArrowRight size={15} />
          </Link>
        </div>
        {weak.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {weak.map((stat) => {
              const chapter = getChapterById(stat.chapterId);
              if (!chapter) return null;
              return (
                <div key={stat.chapterId} className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-primary">{chapter.label}</span>
                    <Badge tone="warning">薄弱</Badge>
                  </div>
                  <h3 className="mt-2 text-[15px] font-semibold">{chapter.title}</h3>
                  <p className="mt-1.5 text-xs text-ink-secondary">
                    作答 {stat.attempts} 次 · 正确率{' '}
                    <span className="font-medium text-warning">{formatPercent(stat.accuracy)}</span>
                  </p>
                  <Link
                    to={`/practice/${chapter.id}`}
                    className="mt-3 inline-flex h-8 items-center gap-1 rounded-btn bg-primary-soft px-3 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-white"
                  >
                    去加练
                    <ArrowRight size={13} />
                  </Link>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-card border border-line bg-surface px-5 py-4 text-sm text-ink-secondary shadow-card">
            <CheckCircle2 size={18} className="shrink-0 text-success" />
            {stats.attempts === 0
              ? '还没有自动判分题作答记录，完成几次练习后这里会提示需要重点加练的章节。'
              : '当前没有薄弱章节，继续保持。'}
          </div>
        )}
      </section>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <div>
            <h2 className="text-lg font-semibold">章节速览</h2>
            <p className="mt-1 text-sm text-ink-secondary">共 8 章，点击卡片直接进入对应章节的练习设置。</p>
          </div>
          <Link to="/practice" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
            全部章节
            <ArrowRight size={15} />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {CHAPTERS.map((chapter) => {
            const count = getQuestionsByChapter(chapter.id).length;
            return (
              <Link
                key={chapter.id}
                to={`/practice/${chapter.id}`}
                className="group rounded-card border border-line bg-surface p-4 shadow-card sm:p-5 transition-colors hover:border-primary"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-primary">{chapter.label}</span>
                  <span className="text-xs text-ink-secondary">{count} 题</span>
                </div>
                <h3 className="mt-2 text-[15px] font-semibold group-hover:text-primary">{chapter.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-ink-secondary">{chapter.description}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function QuickPracticeCard({
  to,
  available,
  icon,
  title,
  description,
}: {
  to: string;
  available: boolean;
  icon: ReactNode;
  title: string;
  description: string;
}) {
  if (!available) {
    return (
      <div
        aria-disabled="true"
        className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 opacity-60 shadow-card"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-bg">{icon}</span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="mt-0.5 text-xs text-ink-secondary">{description}</p>
          </div>
        </div>
      </div>
    );
  }
  return (
    <Link
      to={to}
      className="group flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 shadow-card transition-colors hover:border-primary"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-bg">{icon}</span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold group-hover:text-primary">{title}</h3>
          <p className="mt-0.5 text-xs text-ink-secondary">{description}</p>
        </div>
      </div>
      <ArrowRight size={15} className="shrink-0 text-ink-secondary group-hover:text-primary" />
    </Link>
  );
}
