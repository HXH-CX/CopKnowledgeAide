import { useEffect, useState, type FormEvent } from 'react';
import { Check, Sparkles } from 'lucide-react';
import type { Question } from '../content/schema';
import { correctOptionKeys, type UserAnswer } from '../core/grading';
import { cn } from '../lib/cn';
import { MarkdownView } from './MarkdownView';

interface QuestionCardProps {
  question: Question;
  submitted?: boolean;
  userAnswer: UserAnswer | null;
  onSubmit?: (answer: UserAnswer) => void;
  onChange?: (answer: UserAnswer) => void;
  keyboard?: boolean;
}

const PICKABLE = 'border-line bg-surface hover:border-primary hover:bg-primary-soft';
const PICKED = 'border-primary bg-primary-soft';
const CORRECT = 'border-success bg-success-soft';
const WRONG = 'border-danger bg-danger-soft';

export function QuestionCard({
  question,
  submitted = false,
  userAnswer,
  onSubmit,
  onChange,
  keyboard = false,
}: QuestionCardProps) {
  const [selected, setSelected] = useState<string[]>(() => (Array.isArray(userAnswer) ? userAnswer : []));
  const [text, setText] = useState(() => (typeof userAnswer === 'string' ? userAnswer : ''));
  const correctKeys = correctOptionKeys(question);
  const live = !submitted && Boolean(onChange);

  useEffect(() => {
    if (!keyboard || submitted || live) return;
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

      if (question.type === 'single' || question.type === 'multiple') {
        const options = question.options ?? [];
        const key = event.key.toLowerCase();
        let index = -1;
        if (key >= '1' && key <= '9') index = Number(key) - 1;
        else if (key.length === 1 && key >= 'a' && key <= 'f') index = key.charCodeAt(0) - 97;
        if (index >= 0 && index < options.length) {
          event.preventDefault();
          const optionKey = options[index].key;
          if (question.type === 'single') {
            if (onChange) onChange(optionKey);
            else onSubmit?.(optionKey);
          } else {
            const next = selected.includes(optionKey)
              ? selected.filter((item) => item !== optionKey)
              : [...selected, optionKey];
            setSelected(next);
            if (onChange) onChange(next);
          }
          return;
        }
        if (question.type === 'multiple' && event.key === 'Enter' && selected.length > 0) {
          event.preventDefault();
          onSubmit?.(selected);
        }
        return;
      }

      if (question.type === 'fill' && event.key === 'Enter' && text.trim()) {
        event.preventDefault();
        onSubmit?.(text);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyboard, submitted, live, question, selected, text, onSubmit, onChange]);

  const isPicked = (key: string) => {
    if (question.type === 'single') return userAnswer === key;
    const list = submitted ? (Array.isArray(userAnswer) ? userAnswer : []) : selected;
    return list.includes(key);
  };

  const handleOptionClick = (key: string) => {
    if (submitted) return;
    if (question.type === 'single') {
      if (onChange) onChange(key);
      else onSubmit?.(key);
      return;
    }
    const next = selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key];
    setSelected(next);
    if (onChange) onChange(next);
  };

  const optionClass = (key: string) => {
    if (!submitted) return isPicked(key) ? PICKED : PICKABLE;
    if (correctKeys.includes(key)) return CORRECT;
    return isPicked(key) ? WRONG : 'border-line bg-surface opacity-70';
  };

  const handleJudge = (value: boolean) => {
    if (submitted) return;
    if (onChange) onChange(value);
    else onSubmit?.(value);
  };

  const judgeClass = (value: boolean) => {
    if (!submitted) return userAnswer === value ? PICKED : PICKABLE;
    if (question.answer === value) return CORRECT;
    return userAnswer === value ? WRONG : 'border-line bg-surface opacity-70';
  };

  const handleFillSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (submitted || live || !text.trim()) return;
    onSubmit?.(text);
  };

  return (
    <div>
      {question.aiDerived && (
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-xs font-medium text-warning">
          <Sparkles size={13} />
          AI 推导答案，仅供参考
        </div>
      )}
      <MarkdownView className="text-[17px] leading-[1.8]">{question.stem}</MarkdownView>

      {question.options && (
        <div className="mt-5 flex flex-col gap-2.5">
          {question.options.map((option) => {
            const picked = isPicked(option.key);
            return (
              <button
                key={option.key}
                type="button"
                disabled={submitted}
                onClick={() => handleOptionClick(option.key)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-btn border px-3 py-3 text-left transition-colors sm:px-4',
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

      {question.type === 'multiple' && !submitted && !live && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => onSubmit?.(selected)}
            className="h-11 rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:h-10"
          >
            确认答案
          </button>
          <span className="text-xs text-ink-secondary">多选题：少选、多选、错选均不得分</span>
        </div>
      )}

      {question.type === 'multiple' && live && (
        <p className="mt-3 text-xs text-ink-secondary">多选题：少选、多选、错选均不得分。</p>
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
              onClick={() => handleJudge(item.value)}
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
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
            <input
              value={text}
              onChange={(event) => {
                const next = event.target.value;
                setText(next);
                if (live) onChange?.(next);
              }}
              disabled={submitted}
              placeholder={live ? '请输入答案，填写后自动保存' : '请输入答案，按回车或点击提交'}
              className="h-11 w-full flex-1 rounded-btn border border-line bg-surface px-3.5 text-[15px] text-ink outline-none transition-colors placeholder:text-ink-secondary focus:border-primary disabled:bg-bg"
            />
            {!live && (
              <button
                type="submit"
                disabled={submitted || !text.trim()}
                className="h-11 w-full rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
              >
                提交答案
              </button>
            )}
          </div>
          {!submitted && (
            <p className="mt-2 text-xs text-ink-secondary">
              {live ? '填写后自动保存，交卷前可随时修改。' : '填空题不自动判分，提交后对照内置答案自行核对。'}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
