import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarCheck, ListChecks, PlayCircle, Sparkles } from 'lucide-react';
import { getQuestionById, QUESTIONS } from '../content';
import { getChapterById } from '../content/chapters';
import { TYPE_LABELS } from '../content/labels';
import {
  DAILY_REVIEW_SIZE,
  REVIEW_REASON_META,
  buildReviewQueue,
  type ReviewReason,
} from '../core/reviewQueue';
import { resolveRetrySession } from '../lib/retrySession';
import { useAppStore, type ActiveRetrySession } from '../store/useAppStore';
import { QuestionRunner } from '../components/QuestionRunner';
import { Badge } from '../components/Badge';
import { MarkdownView } from '../components/MarkdownView';
import { cn } from '../lib/cn';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';

const REASON_TONE: Record<ReviewReason, 'warning' | 'primary' | 'neutral'> = {
  mistake: 'warning',
  weak: 'primary',
  favorite: 'neutral',
  new: 'neutral',
};

export function ReviewPage() {
  const [searchParams] = useSearchParams();
  const weakMode = searchParams.get('mode') === 'weak';
  const answerLog = useAppStore((state) => state.answerLog);
  const mistakes = useAppStore((state) => state.mistakes);
  const favorites = useAppStore((state) => state.favorites);
  const fillSubmitted = useAppStore((state) => state.fillSubmitted);
  const subjectiveViewed = useAppStore((state) => state.subjectiveViewed);
  const activeRetry = useAppStore((state) => state.activeRetry);
  const startRetry = useAppStore((state) => state.startRetry);

  const source = useMemo(
    () => ({ answerLog, mistakes, favorites, fillSubmitted, subjectiveViewed }),
    [answerLog, mistakes, favorites, fillSubmitted, subjectiveViewed],
  );
  const queue = useMemo(
    () => buildReviewQueue(source, QUESTIONS, { mode: weakMode ? 'weak' : 'daily' }),
    [source, weakMode],
  );

  const kind = weakMode ? 'weak-review' : 'daily-review';
  const filterKey = weakMode ? `weak:${queue.day}` : queue.day;
  const candidateIds = useMemo(() => queue.items.map((item) => item.question.id), [queue]);

  const resumable = useMemo<ActiveRetrySession | null>(() => {
    if (!activeRetry) return null;
    if (activeRetry.kind !== kind || (activeRetry.filterKey ?? null) !== filterKey) return null;
    if (activeRetry.questionIds.length === 0) return null;
    if (!activeRetry.questionIds.every((questionId) => Boolean(getQuestionById(questionId)))) return null;
    if (activeRetry.index < 0 || activeRetry.index >= activeRetry.questionIds.length) return null;
    return activeRetry;
  }, [activeRetry, kind, filterKey]);

  const sessionQuestions = useMemo(
    () =>
      resumable
        ? resumable.questionIds.flatMap((questionId) => {
            const question = getQuestionById(questionId);
            return question ? [question] : [];
          })
        : [],
    [resumable],
  );

  const title = weakMode ? '薄弱章专项' : '今日复习';

  if (resumable && sessionQuestions.length === resumable.questionIds.length) {
    return (
      <QuestionRunner
        questions={sessionQuestions}
        source="mistake-retry"
        title={title}
        backHref={weakMode ? '/report' : '/'}
        backLabel={weakMode ? '返回学习报告' : '返回首页'}
        session={resumable}
        sessionKind="retry"
      />
    );
  }

  const handleStart = () => {
    const next = resolveRetrySession({
      existing: activeRetry,
      kind,
      chapterId: null,
      filterKey,
      questionIds: candidateIds,
    });
    if (next) startRetry(next);
  };

  if (queue.items.length === 0) {
    return (
      <div className="mx-auto max-w-[860px]">
        <Link to={weakMode ? '/report' : '/'} className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-primary">
          <ArrowLeft size={16} />
          {weakMode ? '返回学习报告' : '返回首页'}
        </Link>
        <div className="mt-4 rounded-card border border-line bg-surface p-6 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Sparkles size={24} />
          </div>
          <h1 className="text-lg font-semibold">{weakMode ? '暂无薄弱章节' : '暂无复习题目'}</h1>
          <p className="mx-auto mt-2 max-w-[460px] text-sm leading-relaxed text-ink-secondary">
            {weakMode
              ? '薄弱章节需要该章自动判分题作答次数 ≥ 5 且正确率低于 60% 才会出现；先去做几道章节练习或模拟考试吧。'
              : '当前题库暂无可安排的复习题目，先去章节练习做几道题吧。'}
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Link to="/practice" className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}>
              去章节练习
            </Link>
            <Link to="/report" className={cn(SECONDARY_BTN, 'w-full sm:w-auto')}>
              查看学习报告
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const reasonOrder: ReviewReason[] = ['mistake', 'weak', 'favorite', 'new'];

  return (
    <div className="mx-auto max-w-[860px]">
      <Link to={weakMode ? '/report' : '/'} className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-primary">
        <ArrowLeft size={16} />
        {weakMode ? '返回学习报告' : '返回首页'}
      </Link>

      <div className="mt-3 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
              <CalendarCheck size={13} />
              {queue.day}
            </div>
            <h1 className="mt-3 text-xl font-semibold sm:text-2xl">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {weakMode
                ? '从当前薄弱章节中抽题集中补短板：错题优先，其余按章节顺序与当日稳定随机顺序补足。'
                : `根据本机错题、薄弱章节、收藏与未完成题目生成的每日复习清单（${queue.items.length} 题，最多 ${DAILY_REVIEW_SIZE} 题），同一天顺序保持稳定；复习结果正常计入答题记录、错题本与今日打卡。`}
            </p>
          </div>
          <button type="button" onClick={handleStart} className={cn(PRIMARY_BTN, 'h-11 w-full shrink-0 sm:h-10 sm:w-auto')}>
            <PlayCircle size={17} />
            开始{weakMode ? '专项练习' : '今日复习'}（{queue.items.length} 题）
          </button>
        </div>

        <div className="mt-5 rounded-card border border-line bg-bg p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-secondary">题目构成</span>
            {reasonOrder.map((reason) => (
              <Badge key={reason} tone={REASON_TONE[reason]}>
                {REVIEW_REASON_META[reason].label} {queue.counts[reason]}
              </Badge>
            ))}
          </div>
          <ul className="mt-3 space-y-1 text-xs text-ink-secondary">
            {reasonOrder
              .filter((reason) => queue.counts[reason] > 0)
              .map((reason) => (
                <li key={reason}>
                  · {REVIEW_REASON_META[reason].label}：{REVIEW_REASON_META[reason].description}
                </li>
              ))}
          </ul>
        </div>
      </div>

      <section className="mt-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <ListChecks size={17} className="text-primary" />
            复习清单
          </h2>
          <span className="text-xs text-ink-secondary">共 {queue.items.length} 题 · 点击上方按钮按顺序作答</span>
        </div>
        <ol className="mt-3 divide-y divide-line">
          {queue.items.map((item, index) => {
            const chapter = getChapterById(item.question.chapterId);
            return (
              <li key={item.question.id} className="flex items-start gap-3 py-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bg text-xs font-semibold tabular-nums text-ink-secondary">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={REASON_TONE[item.reason]}>{REVIEW_REASON_META[item.reason].label}</Badge>
                    <Badge>{TYPE_LABELS[item.question.type]}</Badge>
                    {chapter ? (
                      <Badge>
                        {chapter.label} {chapter.title}
                      </Badge>
                    ) : null}
                    <span className="ml-auto text-xs text-ink-secondary">{item.question.id}</span>
                  </div>
                  <div className="mt-1.5 text-sm leading-relaxed text-ink">
                    <MarkdownView inline>{item.question.stem.replace(/\s+/g, ' ')}</MarkdownView>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-ink-secondary">
            复习过程中答错的自动判分题会自动进入错题本；在错题本中的题答对会累计连对进度，连对 2 次自动移出。
          </p>
          <button type="button" onClick={handleStart} className={cn(SECONDARY_BTN, 'w-full shrink-0 sm:w-auto')}>
            开始复习
            <ArrowRight size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
