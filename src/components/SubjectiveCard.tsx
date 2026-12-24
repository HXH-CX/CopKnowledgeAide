import { useState } from 'react';
import { BookOpenCheck, CheckCircle2, Eye, EyeOff, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { Question } from '../content/schema';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../lib/cn';
import { FavoriteButton } from './FavoriteButton';
import { MarkdownView } from './MarkdownView';

interface SubjectiveCardProps {
  question: Question;
  retryMode?: boolean;
  mastered?: boolean;
  onReveal?: (questionId: string) => void;
  onMaster?: (questionId: string) => void;
}

export function SubjectiveCard({ question, retryMode = false, mastered = false, onReveal, onMaster }: SubjectiveCardProps) {
  const [revealed, setRevealed] = useState(false);
  const inMistakes = useAppStore((state) => question.id in state.mistakes);
  const addManualMistake = useAppStore((state) => state.addManualMistake);
  const removeMistake = useAppStore((state) => state.removeMistake);
  const markSubjectiveViewed = useAppStore((state) => state.markSubjectiveViewed);

  const toggleReveal = () => {
    if (!revealed) {
      setRevealed(true);
      markSubjectiveViewed(question.id);
      onReveal?.(question.id);
    } else {
      setRevealed(false);
    }
  };

  const handleMistakeToggle = () => {
    if (inMistakes) removeMistake(question.id);
    else addManualMistake(question.id);
  };

  const handleMaster = () => {
    removeMistake(question.id);
    onMaster?.(question.id);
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

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={toggleReveal}
          className="inline-flex h-10 items-center gap-1.5 rounded-btn bg-primary px-5 text-sm font-medium text-white transition-opacity hover:opacity-90"
        >
          {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
          {revealed ? '收起答案' : '显示答案'}
        </button>
        {!retryMode && (
          <button
            type="button"
            aria-pressed={inMistakes}
            onClick={handleMistakeToggle}
            className={cn(
              'inline-flex h-10 items-center gap-1.5 rounded-btn border px-4 text-sm font-medium transition-colors',
              inMistakes
                ? 'border-warning bg-warning-soft text-warning'
                : 'border-line bg-surface text-ink hover:border-primary hover:text-primary',
            )}
          >
            {inMistakes ? <Trash2 size={15} /> : <Plus size={15} />}
            {inMistakes ? '移出错题本' : '加入错题本'}
          </button>
        )}
        <FavoriteButton questionId={question.id} className="h-10 px-4 text-sm" />
        {retryMode && inMistakes && !mastered && (
          <button
            type="button"
            onClick={handleMaster}
            className="inline-flex h-10 items-center gap-1.5 rounded-btn border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-success hover:text-success"
          >
            <CheckCircle2 size={15} />
            我已掌握，移出错题本
          </button>
        )}
      </div>

      {retryMode && mastered && (
        <div className="mt-3 flex items-center gap-1.5 rounded-btn bg-success-soft px-4 py-2.5 text-sm font-medium text-success">
          <CheckCircle2 size={16} />
          已掌握，已移出错题本
        </div>
      )}

      {revealed && (
        <section className="mt-5 rounded-card border border-line bg-bg p-5">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-primary">
            <BookOpenCheck size={16} />
            参考答案
          </h3>
          <MarkdownView>{question.referenceAnswer ?? ''}</MarkdownView>
        </section>
      )}

      <p className="mt-3 text-xs text-ink-secondary">
        {retryMode
          ? '主观题不自动判分：先独立作答，再点「显示答案」核对参考答案，掌握后可移出错题本。'
          : '主观题不自动判分：先独立作答，再点「显示答案」核对参考答案，可加入错题本或收藏。'}
      </p>
    </div>
  );
}
