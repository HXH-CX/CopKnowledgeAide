import { CheckCircle2, XCircle } from 'lucide-react';
import type { Question } from '../content/schema';
import { formatUserAnswer, type UserAnswer } from '../core/grading';
import { cn } from '../lib/cn';
import { FavoriteButton } from './FavoriteButton';
import { LayeredHint, type LayeredHintMode } from './LayeredHint';

interface ExplanationPanelProps {
  question: Question;
  userAnswer: UserAnswer | null;
  correct: boolean;
  mastered?: boolean;
  hintMode?: LayeredHintMode;
}

export function ExplanationPanel({
  question,
  userAnswer,
  correct,
  mastered = false,
  hintMode,
}: ExplanationPanelProps) {
  return (
    <section className="mt-5 rounded-card border border-line bg-surface p-6 shadow-card">
      <div
        className={cn(
          'flex flex-wrap items-center gap-x-6 gap-y-2 rounded-btn px-4 py-3 text-sm',
          correct ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
        )}
      >
        <span className="flex items-center gap-1.5 font-semibold">
          {correct ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          {correct ? '回答正确' : '回答错误'}
        </span>
        <span className="text-ink">
          正确答案：<strong>{question.answerDisplay ?? ''}</strong>
        </span>
        <span className="text-ink">你的答案：{formatUserAnswer(question, userAnswer)}</span>
        <FavoriteButton questionId={question.id} className="ml-auto" />
      </div>

      {mastered && (
        <div className="mt-3 flex items-center gap-1.5 rounded-btn bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          <CheckCircle2 size={16} />
          已掌握，移出错题本（连续答对 2 次）
        </div>
      )}

      <div className="mt-4">
        <LayeredHint
          key={question.id}
          question={question}
          mode={hintMode ?? (correct ? 'after-correct' : 'after-wrong')}
        />
      </div>
    </section>
  );
}
