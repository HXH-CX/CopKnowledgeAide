import { useState, type ReactNode } from 'react';
import { AlertTriangle, BookOpenCheck, ChevronDown, ChevronRight, Lightbulb, ListOrdered } from 'lucide-react';
import type { Question } from '../content/schema';
import { getTutorProvider } from '../core/tutor';
import { cn } from '../lib/cn';
import { MarkdownView } from './MarkdownView';

export type LayeredHintMode = 'after-correct' | 'after-wrong' | 'review';

interface LayeredHintProps {
  question: Question;
  mode: LayeredHintMode;
}

type SectionKey = 'hint' | 'steps' | 'solution' | 'pitfalls';

export function LayeredHint({ question, mode }: LayeredHintProps) {
  const provider = getTutorProvider();
  const hint = provider.getHint(question);
  const steps = provider.getSteps(question);
  const solution = provider.getSolution(question);
  const pitfalls = provider.getPitfalls(question);

  const [open, setOpen] = useState<Record<SectionKey, boolean>>(() => ({
    hint: mode === 'after-wrong',
    steps: false,
    solution: mode !== 'after-wrong',
    pitfalls: false,
  }));
  const [revealedSteps, setRevealedSteps] = useState(0);

  const toggle = (key: SectionKey) => setOpen((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-2.5">
      <HintSection
        title="思路提示"
        caption={mode === 'after-wrong' && open.hint ? '先看思路，再展开步骤' : undefined}
        icon={<Lightbulb size={16} />}
        open={open.hint}
        onToggle={() => toggle('hint')}
      >
        {hint ? (
          <MarkdownView>{hint}</MarkdownView>
        ) : (
          <p className="text-sm text-ink-secondary">暂无思路提示</p>
        )}
      </HintSection>

      <HintSection
        title="关键步骤"
        caption={steps.length > 0 ? `共 ${steps.length} 步` : undefined}
        icon={<ListOrdered size={16} />}
        open={open.steps}
        onToggle={() => toggle('steps')}
      >
        {steps.length === 0 ? (
          <p className="text-sm text-ink-secondary">暂无关键步骤</p>
        ) : (
          <>
            {revealedSteps > 0 && (
              <ol className="list-decimal space-y-1.5 pl-5 text-[15px] leading-[1.8] marker:text-sm marker:font-medium marker:text-ink-secondary">
                {steps.slice(0, revealedSteps).map((step, index) => (
                  <li key={index} className="pl-1">
                    <MarkdownView inline>{step}</MarkdownView>
                  </li>
                ))}
              </ol>
            )}
            <div className={cn('flex flex-wrap items-center gap-3', revealedSteps > 0 && 'mt-3')}>
              {revealedSteps < steps.length ? (
                <>
                  <button
                    type="button"
                    onClick={() => setRevealedSteps((count) => Math.min(steps.length, count + 1))}
                    className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-primary bg-primary-soft px-4 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-white"
                  >
                    {revealedSteps === 0 ? '展开第 1 步' : `展开下一步（${revealedSteps + 1}/${steps.length}）`}
                  </button>
                  {revealedSteps === 0 && (
                    <span className="text-xs text-ink-secondary">按步骤逐步推导，每次只展开一步</span>
                  )}
                </>
              ) : (
                <span className="text-xs text-ink-secondary">已展开全部 {steps.length} 步</span>
              )}
            </div>
          </>
        )}
      </HintSection>

      <HintSection
        title="完整答案"
        icon={<BookOpenCheck size={16} />}
        open={open.solution}
        onToggle={() => toggle('solution')}
      >
        <div className="rounded-btn bg-primary-soft px-3.5 py-2.5 text-sm">
          <span className="text-ink-secondary">正确答案：</span>
          <strong className="text-base font-semibold text-primary">{solution.answerDisplay}</strong>
        </div>
        {solution.analysis ? (
          <div className="mt-3">
            <MarkdownView>{solution.analysis}</MarkdownView>
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-secondary">暂无补充解析</p>
        )}
      </HintSection>

      {pitfalls.length > 0 && (
        <HintSection
          title="易错点"
          caption={`${pitfalls.length} 条`}
          icon={<AlertTriangle size={16} />}
          tone="warning"
          open={open.pitfalls}
          onToggle={() => toggle('pitfalls')}
        >
          <ul className="list-disc space-y-1 pl-5 text-[15px] leading-[1.8] text-ink">
            {pitfalls.map((pitfall, index) => (
              <li key={index}>
                <MarkdownView inline>{pitfall}</MarkdownView>
              </li>
            ))}
          </ul>
        </HintSection>
      )}
    </div>
  );
}

interface HintSectionProps {
  title: string;
  caption?: string;
  icon: ReactNode;
  tone?: 'default' | 'warning';
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

function HintSection({ title, caption, icon, tone = 'default', open, onToggle, children }: HintSectionProps) {
  return (
    <div className="rounded-btn border border-line bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-ink"
      >
        <span className={tone === 'warning' ? 'text-warning' : 'text-primary'}>{icon}</span>
        <span>{title}</span>
        {caption && <span className="text-xs font-normal text-ink-secondary">{caption}</span>}
        {open ? (
          <ChevronDown size={16} className="ml-auto text-ink-secondary" />
        ) : (
          <ChevronRight size={16} className="ml-auto text-ink-secondary" />
        )}
      </button>
      {open && <div className="px-4 pb-4 text-[15px] leading-[1.8]">{children}</div>}
    </div>
  );
}
