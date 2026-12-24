import { CheckCircle2, XCircle } from 'lucide-react';
import type { Question } from '../content/schema';
import { formatUserAnswer, type UserAnswer } from '../core/grading';
import { cn } from '../lib/cn';
import { FavoriteButton } from './FavoriteButton';
import { MarkdownView } from './MarkdownView';

interface ExplanationPanelProps {
  question: Question;
  userAnswer: UserAnswer | null;
  correct: boolean;
  mastered?: boolean;
}

export function ExplanationPanel({ question, userAnswer, correct, mastered = false }: ExplanationPanelProps) {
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
          正确答案：<strong>{question.answerDisplay}</strong>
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

      <div className="mt-5 space-y-4">
        <div>
          <h4 className="mb-1 text-sm font-semibold text-ink">关键步骤</h4>
          <ol className="list-decimal space-y-1.5 pl-5 marker:text-sm marker:font-medium marker:text-ink-secondary">
            {question.steps.map((step, index) => (
              <li key={index} className="pl-1">
                <MarkdownView inline>{step}</MarkdownView>
              </li>
            ))}
          </ol>
        </div>

        {question.analysis && (
          <div>
            <h4 className="mb-1 text-sm font-semibold text-ink">完整解答</h4>
            <MarkdownView>{question.analysis}</MarkdownView>
          </div>
        )}

        {question.pitfalls && question.pitfalls.length > 0 && (
          <div className="rounded-btn border border-warning-soft bg-warning-soft/60 px-4 py-3">
            <h4 className="mb-1 text-sm font-semibold text-warning">易错点</h4>
            <ul className="list-disc space-y-1 pl-5 text-[15px] leading-[1.8] text-ink">
              {question.pitfalls.map((pitfall, index) => (
                <li key={index}>
                  <MarkdownView inline>{pitfall}</MarkdownView>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
