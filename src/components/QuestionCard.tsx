import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { Question } from '../content/schema';
import { correctOptionKeys, type UserAnswer } from '../core/grading';
import { cn } from '../lib/cn';
import { MarkdownView } from './MarkdownView';

interface QuestionCardProps {
  question: Question;
  submitted: boolean;
  userAnswer: UserAnswer | null;
  onSubmit: (answer: UserAnswer) => void;
}

const PICKABLE = 'border-line bg-surface hover:border-primary hover:bg-primary-soft/40';
const CORRECT = 'border-success bg-success-soft';
const WRONG = 'border-danger bg-danger-soft';

export function QuestionCard({ question, submitted, userAnswer, onSubmit }: QuestionCardProps) {
  const [selected, setSelected] = useState<string[]>(() => (Array.isArray(userAnswer) ? userAnswer : []));
  const [text, setText] = useState(() => (typeof userAnswer === 'string' ? userAnswer : ''));
  const correctKeys = correctOptionKeys(question);

  const handleOptionClick = (key: string) => {
    if (submitted) return;
    if (question.type === 'single') {
      onSubmit(key);
      return;
    }
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const optionClass = (key: string) => {
    if (!submitted) return PICKABLE;
    if (correctKeys.includes(key)) return CORRECT;
    const picked = question.type === 'single' ? userAnswer === key : selected.includes(key);
    return picked ? WRONG : 'border-line bg-surface opacity-70';
  };

  const judgeClass = (value: boolean) => {
    if (!submitted) return PICKABLE;
    if (question.answer === value) return CORRECT;
    return userAnswer === value ? WRONG : 'border-line bg-surface opacity-70';
  };

  const handleFillSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (submitted || !text.trim()) return;
    onSubmit(text);
  };

  return (
    <div>
      <MarkdownView className="text-[17px] leading-[1.8]">{question.stem}</MarkdownView>

      {question.options && (
        <div className="mt-5 flex flex-col gap-2.5">
          {question.options.map((option) => {
            const picked = question.type === 'single' ? userAnswer === option.key : selected.includes(option.key);
            return (
              <button
                key={option.key}
                type="button"
                disabled={submitted}
                onClick={() => handleOptionClick(option.key)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-btn border px-4 py-3 text-left transition-colors',
                  optionClass(option.key),
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-sm font-semibold',
                    question.type === 'multiple' && picked ? 'border-primary bg-primary text-white' : 'border-current',
                  )}
                >
                  {question.type === 'multiple' && picked ? <Check size={14} /> : option.key}
                </span>
                <MarkdownView inline className="flex-1 pt-0.5">
                  {option.text}
                </MarkdownView>
              </button>
            );
          })}
        </div>
      )}

      {question.type === 'multiple' && !submitted && (
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => onSubmit(selected)}
            className="h-10 rounded-btn bg-primary px-5 text-sm font-medium text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            确认答案
          </button>
          <span className="text-xs text-ink-secondary">多选题：少选、多选、错选均不得分</span>
        </div>
      )}

      {question.type === 'judge' && (
        <div className="mt-5 grid grid-cols-2 gap-3">
          {[
            { label: '对', value: true },
            { label: '错', value: false },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={submitted}
              onClick={() => onSubmit(item.value)}
              className={cn(
                'h-12 rounded-btn border text-base font-semibold transition-colors',
                judgeClass(item.value),
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {question.type === 'fill' && (
        <form className="mt-5" onSubmit={handleFillSubmit}>
          <div className="flex items-center gap-3">
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              disabled={submitted}
              placeholder="请输入答案，按回车或点击提交"
              className="h-11 flex-1 rounded-btn border border-line bg-surface px-3.5 text-[15px] text-ink outline-none transition-colors placeholder:text-ink-secondary/60 focus:border-primary disabled:bg-bg"
            />
            <button
              type="submit"
              disabled={submitted || !text.trim()}
              className="h-11 rounded-btn bg-primary px-5 text-sm font-medium text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              提交答案
            </button>
          </div>
          {!submitted && <p className="mt-2 text-xs text-ink-secondary">填空题忽略大小写、空格与全半角差异。</p>}
        </form>
      )}
    </div>
  );
}
