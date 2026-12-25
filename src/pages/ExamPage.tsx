import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AlarmClock, ArrowLeft, ChevronLeft, ChevronRight, Flag, Send } from 'lucide-react';
import { getChapterById } from '../content/chapters';
import { getQuestionById } from '../content';
import { DIFFICULTY_LABELS, TYPE_LABELS } from '../content/labels';
import { useAppStore } from '../store/useAppStore';
import { Badge } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { QuestionCard } from '../components/QuestionCard';
import { cn } from '../lib/cn';
import { formatClock } from '../lib/format';
import { SECONDARY_BTN } from '../lib/ui';

export function ExamPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const exam = useAppStore((state) => state.activeExam);
  const setExamAnswer = useAppStore((state) => state.setExamAnswer);
  const toggleExamMark = useAppStore((state) => state.toggleExamMark);
  const submitExam = useAppStore((state) => state.submitExam);

  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = exam ? Math.max(0, exam.durationSec - Math.floor((now - exam.startedAt) / 1000)) : 0;

  const finish = () => {
    if (!exam || finishedRef.current) return;
    finishedRef.current = true;
    setConfirmOpen(false);
    submitExam(exam.id);
    navigate(`/exam/${exam.id}/result`, { replace: true });
  };

  useEffect(() => {
    if (exam && remaining <= 0) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam, remaining]);

  if (!exam) {
    return finishedRef.current ? null : <Navigate to="/exam" replace />;
  }
  if (exam.id !== examId) {
    return <Navigate to={`/exam/${exam.id}`} replace />;
  }

  const total = exam.questionIds.length;
  const currentQuestion = getQuestionById(exam.questionIds[index]);
  if (!currentQuestion) return <Navigate to="/exam" replace />;

  const chapter = getChapterById(currentQuestion.chapterId);
  const answeredCount = exam.questionIds.filter((id) => exam.answers[id] !== undefined).length;
  const unanswered = total - answeredCount;
  const urgent = remaining <= 300;
  const marked = exam.marked.includes(currentQuestion.id);

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <Link to="/exam" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-primary">
            <ArrowLeft size={16} />
            模拟考试
          </Link>
          <h1 className="mt-1 text-xl font-semibold">模拟考试</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            共 {total} 题 · 已答 {answeredCount} 题 · 交卷后自动判分题统一判分，填空题对照内置答案
          </p>
        </div>
        <div
          className={cn(
            'flex items-center gap-2.5 self-start rounded-card px-4 py-2 sm:self-auto sm:px-5 sm:py-2.5',
            urgent ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary',
          )}
        >
          <AlarmClock size={20} />
          <div className="text-right leading-tight">
            <div className="text-[11px] opacity-80">剩余时间</div>
            <div className="font-mono text-xl font-semibold tabular-nums">{formatClock(remaining)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_264px] lg:gap-5">
        <div>
          <article className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge tone="primary">{TYPE_LABELS[currentQuestion.type]}</Badge>
              <Badge>{DIFFICULTY_LABELS[currentQuestion.difficulty]}</Badge>
              {chapter && (
                <Badge>
                  {chapter.label} {chapter.title}
                </Badge>
              )}
              <span className="ml-auto text-xs text-ink-secondary">{currentQuestion.id}</span>
              <button
                type="button"
                aria-pressed={marked}
                onClick={() => toggleExamMark(currentQuestion.id)}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-btn border px-2.5 text-xs font-medium transition-colors',
                  marked
                    ? 'border-warning bg-warning-soft text-warning'
                    : 'border-line bg-surface text-ink-secondary hover:border-warning hover:text-warning',
                )}
              >
                <Flag size={13} />
                {marked ? '已标记' : '标记不确定'}
              </button>
            </div>
            <QuestionCard
              key={currentQuestion.id}
              question={currentQuestion}
              userAnswer={exam.answers[currentQuestion.id] ?? null}
              onChange={(answer) => setExamAnswer(currentQuestion.id, answer)}
            />
          </article>

          <div className="mt-4 flex items-center justify-between gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              className={cn(SECONDARY_BTN, 'flex-1 px-3 sm:flex-none sm:px-4')}
            >
              <ChevronLeft size={16} />
              上一题
            </button>
            <span className="shrink-0 text-sm text-ink-secondary">
              第 <span className="font-semibold text-primary">{index + 1}</span> / {total} 题
            </span>
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
              disabled={index === total - 1}
              className={cn(SECONDARY_BTN, 'flex-1 px-3 sm:flex-none sm:px-4')}
            >
              下一题
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <aside className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5 lg:sticky lg:top-[84px]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">答题卡</h2>
            <span className="text-xs text-ink-secondary">
              已答 {answeredCount} / {total}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-1.5 sm:gap-2">
            {exam.questionIds.map((questionId, i) => {
              const answered = exam.answers[questionId] !== undefined;
              const isCurrent = i === index;
              const isMarked = exam.marked.includes(questionId);
              return (
                <button
                  key={questionId}
                  type="button"
                  aria-label={`第 ${i + 1} 题${answered ? '，已答' : '，未答'}${isMarked ? '，已标记' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => setIndex(i)}
                  className={cn(
                    'relative flex h-10 items-center justify-center rounded-btn border text-sm font-medium transition-colors sm:h-9',
                    answered
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary',
                    isCurrent && 'border-primary ring-2 ring-primary',
                  )}
                >
                  {i + 1}
                  {isMarked && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-warning" />}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-primary bg-primary-soft" />
              已答
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-line bg-surface" />
              未答
            </span>
            <span className="flex items-center gap-1.5">
              <span className="relative h-3 w-3 rounded-sm border border-line bg-surface">
                <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-warning" />
              </span>
              标记
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm border border-primary ring-2 ring-primary" />
              当前
            </span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-btn bg-primary text-sm font-medium text-white transition-opacity hover:opacity-90 sm:h-10"
          >
            <Send size={15} />
            交卷
          </button>
          <p className="mt-2 text-center text-xs text-ink-secondary">
            {unanswered > 0 ? `还有 ${unanswered} 题未作答` : '已全部作答'}
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="确认交卷？"
        description={
          unanswered > 0
            ? `还有 ${unanswered} 题未作答，交卷后将无法修改。`
            : '所有题目均已作答，交卷后将无法修改。'
        }
        confirmLabel="确认交卷"
        onConfirm={finish}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
