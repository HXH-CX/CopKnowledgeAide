import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LayoutGrid, ListChecks, RotateCcw, XCircle } from 'lucide-react';
import { isAutoGradedType, isFillType, isSubjectiveType, type Question } from '../content/schema';
import { DIFFICULTY_LABELS, TYPE_LABELS } from '../content/labels';
import type { UserAnswer } from '../core/grading';
import { useAppStore, type AnswerSource, type SessionProgress } from '../store/useAppStore';
import { cn } from '../lib/cn';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';
import { Badge } from './Badge';
import { ExplanationPanel } from './ExplanationPanel';
import { MarkdownView } from './MarkdownView';
import { QuestionCard } from './QuestionCard';
import { SubjectiveCard } from './SubjectiveCard';

interface Attempt {
  userAnswer: UserAnswer;
  correct: boolean | null;
  mastered?: boolean;
}

interface QuestionRunnerProps {
  questions: Question[];
  source: AnswerSource;
  title: string;
  backHref: string;
  backLabel: string;
  session?: SessionProgress;
  sessionKind?: 'practice' | 'retry';
  onResetSession?: () => void;
}

export function QuestionRunner({
  questions,
  source,
  title,
  backHref,
  backLabel,
  session,
  sessionKind = 'practice',
  onResetSession,
}: QuestionRunnerProps) {
  const submitAnswer = useAppStore((state) => state.submitAnswer);
  const markFillSubmitted = useAppStore((state) => state.markFillSubmitted);
  const setPracticePosition = useAppStore((state) => state.setPracticePosition);
  const recordPracticeAttempt = useAppStore((state) => state.recordPracticeAttempt);
  const markPracticeViewed = useAppStore((state) => state.markPracticeViewed);
  const markPracticeMastered = useAppStore((state) => state.markPracticeMastered);
  const restartPractice = useAppStore((state) => state.restartPractice);
  const clearPractice = useAppStore((state) => state.clearPractice);
  const setRetryPosition = useAppStore((state) => state.setRetryPosition);
  const recordRetryAttempt = useAppStore((state) => state.recordRetryAttempt);
  const markRetryViewed = useAppStore((state) => state.markRetryViewed);
  const markRetryMastered = useAppStore((state) => state.markRetryMastered);
  const restartRetry = useAppStore((state) => state.restartRetry);
  const clearRetry = useAppStore((state) => state.clearRetry);
  const setSessionPosition = sessionKind === 'retry' ? setRetryPosition : setPracticePosition;
  const recordSessionAttempt = sessionKind === 'retry' ? recordRetryAttempt : recordPracticeAttempt;
  const markSessionViewed = sessionKind === 'retry' ? markRetryViewed : markPracticeViewed;
  const markSessionMastered = sessionKind === 'retry' ? markRetryMastered : markPracticeMastered;
  const restartSession = sessionKind === 'retry' ? restartRetry : restartPractice;
  const clearSession = sessionKind === 'retry' ? clearRetry : clearPractice;
  const [index, setIndex] = useState(() => session?.index ?? 0);
  const [phase, setPhase] = useState<'running' | 'summary'>(() => session?.phase ?? 'running');
  const [showCard, setShowCard] = useState(false);
  const [attempts, setAttempts] = useState<Record<string, Attempt>>(() => session?.attempts ?? {});
  const [viewedIds, setViewedIds] = useState<Record<string, boolean>>(() => session?.viewedIds ?? {});
  const [selfMastered, setSelfMastered] = useState<Record<string, boolean>>(() => session?.selfMastered ?? {});

  const total = questions.length;
  const current = questions[index];
  const attempt = current ? attempts[current.id] : undefined;

  const stats = useMemo(() => {
    const autoQuestions = questions.filter((q) => isAutoGradedType(q.type));
    const fillTotal = questions.filter((q) => isFillType(q.type)).length;
    const subjectiveTotal = questions.filter((q) => isSubjectiveType(q.type)).length;
    const gradedAnswered = autoQuestions.filter((q) => Boolean(attempts[q.id])).length;
    const correct = autoQuestions.filter((q) => attempts[q.id]?.correct === true).length;
    const fillSubmitted = questions.filter((q) => isFillType(q.type) && Boolean(attempts[q.id])).length;
    const viewed = questions.filter((q) => isSubjectiveType(q.type) && viewedIds[q.id]).length;
    return { gradedAnswered, correct, wrong: gradedAnswered - correct, fillTotal, fillSubmitted, viewed, subjectiveTotal };
  }, [questions, attempts, viewedIds]);

  const wrongQuestions = useMemo(
    () => questions.filter((q) => attempts[q.id] && attempts[q.id].correct === false),
    [questions, attempts],
  );
  const masteredCount = useMemo(
    () =>
      questions.filter(
        (q) =>
          attempts[q.id]?.mastered ||
          ((isFillType(q.type) || isSubjectiveType(q.type)) && selfMastered[q.id]),
      ).length,
    [questions, attempts, selfMastered],
  );

  useEffect(() => {
    if (phase !== 'running') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const next = Math.max(0, index - 1);
        setIndex(next);
        if (session) setSessionPosition(next, 'running');
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        const next = Math.min(total - 1, index + 1);
        setIndex(next);
        if (session) setSessionPosition(next, 'running');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, total, index, session, setSessionPosition]);

  if (total === 0) return null;

  const handleSubmit = (userAnswer: UserAnswer) => {
    if (attempt) return;
    if (isFillType(current.type)) {
      markFillSubmitted(current.id);
      setAttempts((prev) => ({ ...prev, [current.id]: { userAnswer, correct: null } }));
      if (session) recordSessionAttempt(current.id, { userAnswer, correct: null });
      return;
    }
    const { correct, mastered } = submitAnswer({
      questionId: current.id,
      chapterId: current.chapterId,
      userAnswer,
      source,
    });
    setAttempts((prev) => ({ ...prev, [current.id]: { userAnswer, correct, mastered } }));
    if (session) recordSessionAttempt(current.id, { userAnswer, correct, mastered });
  };

  const goPrev = () => {
    const next = Math.max(0, index - 1);
    setIndex(next);
    if (session) setSessionPosition(next, 'running');
  };

  const goNext = () => {
    if (index < total - 1) {
      const next = index + 1;
      setIndex(next);
      if (session) setSessionPosition(next, 'running');
    } else {
      setPhase('summary');
      if (session) setSessionPosition(index, 'summary');
    }
  };

  const restart = () => {
    setAttempts({});
    setViewedIds({});
    setSelfMastered({});
    setIndex(0);
    setPhase('running');
    if (session) restartSession();
  };

  const handleSubjectiveReveal = (questionId: string) => {
    setViewedIds((prev) => (prev[questionId] ? prev : { ...prev, [questionId]: true }));
    if (session) markSessionViewed(questionId);
  };

  const handleSelfMaster = (questionId: string) => {
    setSelfMastered((prev) => ({ ...prev, [questionId]: true }));
    if (session) markSessionMastered(questionId);
  };

  const jumpTo = (questionId: string) => {
    const target = questions.findIndex((q) => q.id === questionId);
    if (target >= 0) {
      setIndex(target);
      setPhase('running');
      if (session) setSessionPosition(target, 'running');
    }
  };

  if (phase === 'summary') {
    const accuracy = stats.gradedAnswered > 0 ? Math.round((stats.correct / stats.gradedAnswered) * 100) : 0;
    const summaryCards = [
      ...(stats.gradedAnswered > 0
        ? [
            { label: '答对', value: `${stats.correct} 题`, tone: 'success' as const },
            { label: '答错', value: `${stats.wrong} 题`, tone: 'danger' as const },
            { label: '正确率', value: `${accuracy}%`, tone: 'primary' as const },
          ]
        : []),
      ...(stats.fillTotal > 0
        ? [{ label: '填空已对照', value: `${stats.fillSubmitted} 题`, tone: 'primary' as const }]
        : []),
      ...(stats.subjectiveTotal > 0
        ? [{ label: '主观题已看答案', value: `${stats.viewed} 题`, tone: 'primary' as const }]
        : []),
    ];
    return (
      <div className="mx-auto max-w-[760px]">
        <div className="rounded-card border border-line bg-surface p-5 text-center shadow-card sm:p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <ListChecks size={24} />
          </div>
          <h1 className="text-xl font-semibold">{title} · 练习小结</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            本次共 {total} 题
            {stats.gradedAnswered > 0 ? `，自动判分题已答 ${stats.gradedAnswered} 题` : ''}
            {stats.fillTotal > 0 ? `，填空题已对照 ${stats.fillSubmitted} 题` : ''}
            {stats.subjectiveTotal > 0 ? `，主观题已看答案 ${stats.viewed} 题` : ''}
          </p>
          {masteredCount > 0 && (
            <p className="mt-2 text-sm font-medium text-success">已掌握并移出错题本 {masteredCount} 题</p>
          )}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:justify-center sm:gap-4">
            {summaryCards.map((card) => (
              <Stat key={card.label} label={card.label} value={card.value} tone={card.tone} />
            ))}
          </div>
          {(stats.fillTotal > 0 || stats.subjectiveTotal > 0) && (
            <p className="mt-2 text-xs text-ink-secondary">
              填空题与主观题仅记录完成进度，不计入自动判分正确率。
            </p>
          )}
          <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-3">
            {wrongQuestions.length > 0 && (
              <button type="button" onClick={() => jumpTo(wrongQuestions[0].id)} className={cn(SECONDARY_BTN, 'w-full sm:w-auto')}>
                回看错题
              </button>
            )}
            <button type="button" onClick={restart} className={cn(SECONDARY_BTN, 'w-full sm:w-auto')}>
              <RotateCcw size={16} />
              再练一遍
            </button>
            <Link
              to={backHref}
              className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}
              onClick={() => {
                if (session) clearSession();
              }}
            >
              {backLabel}
            </Link>
          </div>
        </div>

        {wrongQuestions.length > 0 && (
          <div className="mt-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-5">
            <h2 className="mb-3 text-sm font-semibold">错题一览</h2>
            <ul className="space-y-1.5">
              {wrongQuestions.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    onClick={() => jumpTo(q.id)}
                    className="flex w-full items-center gap-2 rounded-btn px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-bg"
                  >
                    <XCircle size={16} className="shrink-0 text-danger" />
                    <span className="min-w-0 flex-1 truncate">
                      <MarkdownView inline className="max-w-full align-bottom">
                        {q.stem.replace(/\s+/g, ' ')}
                      </MarkdownView>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const shortcutHint =
    current.type === 'single'
      ? '快捷键：数字 / A–D 直接作答 · ← / → 切题'
      : current.type === 'multiple'
        ? '快捷键：数字 / A–D 勾选选项 · Enter 确认答案 · ← / → 切题'
        : current.type === 'fill'
          ? '快捷键：Enter 提交 · ← / → 切题'
          : '快捷键：← / → 切题';

  return (
    <div className="mx-auto max-w-[860px]">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <Link to={backHref} className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-primary">
            <ArrowLeft size={16} />
            {backLabel}
          </Link>
          <h1 className="mt-1 text-lg font-semibold sm:text-xl">{title}</h1>
        </div>
        <div className="sm:text-right">
          <div className="text-sm text-ink-secondary">
            第 <span className="font-semibold text-primary">{index + 1}</span> / {total} 题
          </div>
          <div className="mt-1 text-xs text-ink-secondary">
            判分题已答 {stats.gradedAnswered} 题 · 答对 {stats.correct} 题
            {stats.fillTotal > 0 ? ` · 填空对照 ${stats.fillSubmitted} 题` : ''}
            {stats.subjectiveTotal > 0 ? ` · 看答案 ${stats.viewed} 题` : ''}
          </div>
          {session && onResetSession && (
            <button
              type="button"
              onClick={onResetSession}
              className="mt-1 inline-flex items-center gap-1 text-xs text-ink-secondary transition-colors hover:text-primary"
            >
              <RotateCcw size={12} />
              重新设置
            </button>
          )}
        </div>
      </div>

      <div className="mb-5 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </div>
        <button
          type="button"
          onClick={() => setShowCard((value) => !value)}
          aria-expanded={showCard}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-btn border border-line bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:text-primary"
        >
          <LayoutGrid size={13} />
          答题卡
        </button>
      </div>

      {showCard && (
        <section className="mb-5 rounded-card border border-line bg-surface p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">答题卡</h2>
            <span className="text-xs text-ink-secondary">点击题号跳转 · 已答 {Object.keys(attempts).length} / {total}</span>
          </div>
          <div className="mt-3 grid max-h-64 grid-cols-5 gap-2 overflow-y-auto pr-1 sm:grid-cols-10">
            {questions.map((question, questionIndex) => {
              const questionAttempt = attempts[question.id];
              const viewed = Boolean(viewedIds[question.id]);
              const currentQuestion = questionIndex === index;
              const tone = currentQuestion
                ? 'border-primary bg-primary text-white'
                : questionAttempt?.correct === true
                  ? 'border-success bg-success-soft text-success'
                  : questionAttempt?.correct === false
                    ? 'border-danger bg-danger-soft text-danger'
                    : questionAttempt || viewed
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface text-ink-secondary';
              return (
                <button
                  key={question.id}
                  type="button"
                  aria-label={`第 ${questionIndex + 1} 题`}
                  aria-current={currentQuestion ? 'step' : undefined}
                  onClick={() => {
                    jumpTo(question.id);
                    setShowCard(false);
                  }}
                  className={cn(
                    'flex h-9 items-center justify-center rounded-btn border text-xs font-medium tabular-nums transition-colors hover:border-primary',
                    tone,
                  )}
                >
                  {questionIndex + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-secondary">
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border border-success bg-success-soft" />答对</span>
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border border-danger bg-danger-soft" />答错</span>
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border border-primary bg-primary-soft" />已对照 / 已看答案</span>
            <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm border border-line bg-surface" />未答</span>
          </div>
        </section>
      )}

      <article className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="primary">{TYPE_LABELS[current.type]}</Badge>
          <Badge>{DIFFICULTY_LABELS[current.difficulty]}</Badge>
          {current.topics.map((topic) => (
            <Badge key={topic}>{topic}</Badge>
          ))}
          <span className="ml-auto text-xs text-ink-secondary">{current.id}</span>
        </div>
        {isSubjectiveType(current.type) ? (
          <SubjectiveCard
            key={current.id}
            question={current}
            retryMode={source === 'mistake-retry'}
            mastered={Boolean(selfMastered[current.id])}
            onReveal={handleSubjectiveReveal}
            onMaster={handleSelfMaster}
          />
        ) : (
          <QuestionCard
            key={current.id}
            question={current}
            submitted={Boolean(attempt)}
            userAnswer={attempt ? attempt.userAnswer : null}
            onSubmit={handleSubmit}
            keyboard
          />
        )}
      </article>

      {attempt && !isSubjectiveType(current.type) && (
        <ExplanationPanel
          key={current.id}
          question={current}
          userAnswer={attempt.userAnswer}
          correct={attempt.correct}
          mastered={Boolean(attempt.mastered || (isFillType(current.type) && selfMastered[current.id]))}
          manualMistake={isFillType(current.type)}
          retryMode={source === 'mistake-retry'}
          onMaster={() => handleSelfMaster(current.id)}
        />
      )}

      <div className="mt-5 flex items-center justify-between gap-3 sm:gap-4">
        <button type="button" onClick={goPrev} disabled={index === 0} className={cn(SECONDARY_BTN, 'flex-1 px-3 sm:flex-none sm:px-4')}>
          <ArrowLeft size={16} />
          上一题
        </button>
        <span className="hidden text-xs text-ink-secondary sm:inline">{shortcutHint}</span>
        <button type="button" onClick={goNext} className={cn(PRIMARY_BTN, 'flex-1 px-3 sm:flex-none sm:px-5')}>
          {index === total - 1 ? '完成练习' : '下一题'}
          {index !== total - 1 && <ArrowRight size={16} />}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: 'success' | 'danger' | 'primary' }) {
  const toneClass =
    tone === 'success' ? 'bg-success-soft text-success' : tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary';
  return (
    <div className={cn('rounded-card px-3 py-3 sm:min-w-[140px] sm:flex-1 sm:px-4 sm:py-4', toneClass)}>
      <div className="text-xl font-semibold sm:text-2xl">{value}</div>
      <div className="mt-1 text-xs opacity-80">{label}</div>
    </div>
  );
}
