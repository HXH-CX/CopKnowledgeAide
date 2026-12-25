import { CheckCircle2, Info, Plus, Trash2, XCircle } from 'lucide-react';
import type { Question } from '../content/schema';
import { formatUserAnswer, type UserAnswer } from '../core/grading';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../lib/cn';
import { FavoriteButton } from './FavoriteButton';
import { LayeredHint, type LayeredHintMode } from './LayeredHint';

interface ExplanationPanelProps {
  question: Question;
  userAnswer: UserAnswer | null;
  correct: boolean | null;
  mastered?: boolean;
  hintMode?: LayeredHintMode;
  manualMistake?: boolean;
  retryMode?: boolean;
  onMaster?: () => void;
}

export function ExplanationPanel({
  question,
  userAnswer,
  correct,
  mastered = false,
  hintMode,
  manualMistake = false,
  retryMode = false,
  onMaster,
}: ExplanationPanelProps) {
  const inMistakes = useAppStore((state) => question.id in state.mistakes);
  const addManualMistake = useAppStore((state) => state.addManualMistake);
  const removeMistake = useAppStore((state) => state.removeMistake);

  const graded = typeof correct === 'boolean';

  const handleMistakeToggle = () => {
    if (inMistakes) removeMistake(question.id);
    else addManualMistake(question.id);
  };

  const handleMaster = () => {
    removeMistake(question.id);
    onMaster?.();
  };

  return (
    <section className="mt-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
      <div
        className={cn(
          'flex flex-wrap items-center gap-x-6 gap-y-2 rounded-btn px-4 py-3 text-sm',
          graded ? (correct ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger') : 'bg-primary-soft text-primary',
        )}
      >
        <span className="flex items-center gap-1.5 font-semibold">
          {graded ? correct ? <CheckCircle2 size={18} /> : <XCircle size={18} /> : <Info size={18} />}
          {graded ? (correct ? '回答正确' : '回答错误') : userAnswer === null ? '请对照内置答案' : '已提交，请对照内置答案'}
        </span>
        {graded ? (
          <>
            <span className="text-ink">
              正确答案：<strong>{question.answerDisplay ?? ''}</strong>
            </span>
            <span className="text-ink">你的答案：{formatUserAnswer(question, userAnswer)}</span>
          </>
        ) : (
          <>
            <span className="text-ink">你的答案：{formatUserAnswer(question, userAnswer)}</span>
            <span className="text-ink">
              内置答案：<strong>{question.answerDisplay ?? ''}</strong>
            </span>
          </>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {manualMistake && !retryMode && (
            <button
              type="button"
              aria-pressed={inMistakes}
              onClick={handleMistakeToggle}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-btn border px-3 text-xs font-medium transition-colors',
                inMistakes
                  ? 'border-warning bg-warning-soft text-warning'
                  : 'border-line bg-surface text-ink hover:border-primary hover:text-primary',
              )}
            >
              {inMistakes ? <Trash2 size={14} /> : <Plus size={14} />}
              {inMistakes ? '移出错题本' : '加入错题本'}
            </button>
          )}
          {manualMistake && retryMode && inMistakes && !mastered && (
            <button
              type="button"
              onClick={handleMaster}
              className="inline-flex h-8 items-center gap-1.5 rounded-btn border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-success hover:text-success"
            >
              <CheckCircle2 size={14} />
              我已掌握，移出错题本
            </button>
          )}
          <FavoriteButton questionId={question.id} />
        </div>
      </div>

      {mastered && (
        <div className="mt-3 flex items-center gap-1.5 rounded-btn bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          <CheckCircle2 size={16} />
          {question.type === 'fill' ? '已掌握，已移出错题本' : '已掌握，移出错题本（连续答对 2 次）'}
        </div>
      )}

      <div className="mt-4">
        <LayeredHint
          key={question.id}
          question={question}
          mode={hintMode ?? (correct === null ? 'review' : correct ? 'after-correct' : 'after-wrong')}
        />
      </div>
    </section>
  );
}
