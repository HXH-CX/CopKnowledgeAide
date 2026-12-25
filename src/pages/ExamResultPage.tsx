import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info, RotateCcw, Trophy } from 'lucide-react';
import { CHAPTERS, getChapterById } from '../content/chapters';
import { getQuestionById } from '../content';
import { DIFFICULTY_LABELS, TYPE_LABELS } from '../content/labels';
import { isAutoGradedType, isFillType } from '../content/schema';
import { useAppStore } from '../store/useAppStore';
import { Badge } from '../components/Badge';
import { ExplanationPanel } from '../components/ExplanationPanel';
import { QuestionCard } from '../components/QuestionCard';
import { cn } from '../lib/cn';
import { formatClock, formatPercent } from '../lib/format';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';

export function ExamResultPage() {
  const { examId } = useParams();
  const record = useAppStore((state) => state.examRecords.find((item) => item.id === examId));

  if (!record) return <Navigate to="/exam" replace />;

  const items = record.results.flatMap((result) => {
    const question = getQuestionById(result.questionId);
    return question ? [{ result, question }] : [];
  });

  const gradedItems = items.filter(({ question }) => isAutoGradedType(question.type));
  const fillCount = items.filter(({ question }) => isFillType(question.type)).length;
  const autoTotal = gradedItems.length;
  const autoCorrect = gradedItems.filter(({ result }) => result.correct).length;
  const accuracy = autoTotal > 0 ? autoCorrect / autoTotal : null;
  const wrongCount = autoTotal - autoCorrect;

  const chapterRows = CHAPTERS.map((chapter) => {
    const list = gradedItems.filter((item) => item.question.chapterId === chapter.id);
    if (list.length === 0) return null;
    const correct = list.filter((item) => item.result.correct).length;
    return { chapter, total: list.length, correct, accuracy: correct / list.length };
  }).filter((row): row is NonNullable<typeof row> => row !== null);

  return (
    <div className="mx-auto max-w-[960px]">
      <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-8">
        <div className="flex items-start justify-between gap-4 sm:gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
              <Trophy size={14} />
              模拟考试结果
            </span>
            <h1 className="mt-3 text-xl font-semibold sm:text-2xl">
              自动判分答对 {autoCorrect} / {autoTotal} 题
            </h1>
            <p className="mt-2 text-sm text-ink-secondary">
              交卷时间：{new Date(record.submittedAt).toLocaleString('zh-CN', { hour12: false })} · 用时{' '}
              {formatClock(record.usedSec)} / 考试时长 {formatClock(record.durationSec)}
            </p>
            {fillCount > 0 && (
              <p className="mt-1 text-xs text-ink-secondary">
                本场共 {items.length} 题，其中 {fillCount} 道填空题仅对照内置答案，不计入得分与正确率。
              </p>
            )}
          </div>
          <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full bg-primary-soft text-primary sm:h-20 sm:w-20">
            <span className="text-xl font-semibold">{formatPercent(accuracy)}</span>
            <span className="text-[11px]">正确率</span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">
          <ResultStat label="答对题数" value={`${autoCorrect} / ${autoTotal} 题`} tone="success" />
          <ResultStat label="正确率" value={formatPercent(accuracy)} tone="primary" />
          <ResultStat label="用时" value={formatClock(record.usedSec)} tone="neutral" />
        </div>

        <div
          className={cn(
            'mt-5 flex items-center gap-2 rounded-btn px-4 py-3 text-sm',
            wrongCount > 0 || autoTotal === 0 ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success',
          )}
        >
          {wrongCount > 0 || autoTotal === 0 ? <Info size={16} /> : <CheckCircle2 size={16} />}
          {autoTotal === 0
            ? '本场没有自动判分题，请逐题对照内置答案自查。'
            : wrongCount > 0
              ? `自动判分题答错 ${wrongCount} 题，已收入错题本，可在错题本中集中重练。`
              : '自动判分题全部答对，没有新增错题。'}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3">
          <Link to="/exam" className={PRIMARY_BTN}>
            <RotateCcw size={16} />
            再考一次
          </Link>
          {wrongCount > 0 && (
            <Link to="/mistakes" className={SECONDARY_BTN}>
              去错题本重练
              <ArrowRight size={15} />
            </Link>
          )}
          <Link to="/" className="w-full text-center text-sm text-ink-secondary transition-colors hover:text-primary sm:ml-auto sm:w-auto sm:text-left">
            返回首页
          </Link>
        </div>
      </section>

      <section className="mt-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <h2 className="text-base font-semibold">各章节自动判分正确率</h2>
        <p className="mt-1 text-xs text-ink-secondary">仅统计单选 / 多选 / 判断，不含填空题。</p>
        {chapterRows.length === 0 ? (
          <p className="mt-4 text-sm text-ink-secondary">本次没有自动判分题。</p>
        ) : (
          <div className="-mx-1 mt-2 overflow-x-auto px-1">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-secondary">
                <th className="py-2 font-medium">章节</th>
                <th className="w-20 py-2 font-medium">判分题数</th>
                <th className="w-20 py-2 font-medium">答对</th>
                <th className="w-60 py-2 font-medium">正确率</th>
              </tr>
            </thead>
            <tbody>
              {chapterRows.map(({ chapter, total, correct, accuracy: chapterAccuracy }) => (
                <tr key={chapter.id} className="border-b border-line last:border-0">
                  <td className="py-2.5">
                    {chapter.label} {chapter.title}
                  </td>
                  <td className="py-2.5">{total}</td>
                  <td className="py-2.5">{correct}</td>
                  <td className="py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.round(chapterAccuracy * 100)}%` }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs font-medium">
                        {formatPercent(chapterAccuracy)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>

      <section className="mt-7">
        <h2 className="text-lg font-semibold">逐题回顾</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          共 {items.length} 题，含你的作答、内置答案 / 正确答案与详细解析，可逐题收藏。
        </p>
        <div className="mt-4 space-y-6">
          {items.map(({ result, question }, index) => {
            const chapter = getChapterById(question.chapterId);
            return (
              <div key={question.id}>
                <article className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-primary">第 {index + 1} 题</span>
                    {isFillType(question.type) ? (
                      <Badge tone="primary">对照答案（不计分）</Badge>
                    ) : (
                      <Badge tone={result.correct ? 'success' : 'danger'}>
                        {result.correct ? '回答正确' : '回答错误'}
                      </Badge>
                    )}
                    <Badge tone="primary">{TYPE_LABELS[question.type]}</Badge>
                    <Badge>{DIFFICULTY_LABELS[question.difficulty]}</Badge>
                    {chapter && (
                      <Badge>
                        {chapter.label} {chapter.title}
                      </Badge>
                    )}
                    <span className="ml-auto text-xs text-ink-secondary">{question.id}</span>
                  </div>
                  <QuestionCard question={question} submitted userAnswer={result.userAnswer} />
                </article>
                <ExplanationPanel
                  question={question}
                  userAnswer={result.userAnswer}
                  correct={isAutoGradedType(question.type) ? result.correct : null}
                  hintMode="review"
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ResultStat({ label, value, tone }: { label: string; value: string; tone: 'success' | 'primary' | 'neutral' }) {
  const toneClass =
    tone === 'success'
      ? 'bg-success-soft text-success'
      : tone === 'primary'
        ? 'bg-primary-soft text-primary'
        : 'bg-bg text-ink';
  return (
    <div className={cn('rounded-card px-3 py-3 sm:px-4 sm:py-4', toneClass)}>
      <div className="text-lg font-semibold sm:text-2xl">{value}</div>
      <div className="mt-1 text-xs opacity-80">{label}</div>
    </div>
  );
}
