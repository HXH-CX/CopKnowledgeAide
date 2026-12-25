import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ListChecks, Shuffle, ArrowDownWideNarrow } from 'lucide-react';
import { getChapterById } from '../content/chapters';
import { getQuestionById, getQuestionsByChapter } from '../content';
import { TYPE_LABELS } from '../content/labels';
import { QUESTION_TYPES, type Question, type QuestionType } from '../content/schema';
import { shuffle } from '../core/shuffle';
import {
  PRACTICE_SCOPE_META,
  filterPracticeQuestions,
  practiceScopeCounts,
  type PracticeScope,
} from '../core/practiceFilter';
import { QuestionRunner } from '../components/QuestionRunner';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../lib/cn';

type TypeFilter = 'all' | QuestionType;
type OrderMode = 'sequential' | 'random';

const ORDER_OPTIONS: { value: OrderMode; label: string; description: string; icon: typeof ListChecks }[] = [
  { value: 'sequential', label: '顺序练习', description: '按题库编号顺序出题', icon: ArrowDownWideNarrow },
  { value: 'random', label: '随机练习', description: '打乱本章题目顺序出题', icon: Shuffle },
];

export function PracticePage() {
  const params = useParams();
  const chapterId = Number(params.chapterId);
  const chapter = Number.isInteger(chapterId) ? getChapterById(chapterId) : undefined;
  const questions = useMemo(() => (chapter ? getQuestionsByChapter(chapter.id) : []), [chapter]);

  const activePractice = useAppStore((state) => state.activePractice);
  const startPractice = useAppStore((state) => state.startPractice);
  const clearPractice = useAppStore((state) => state.clearPractice);
  const answerLog = useAppStore((state) => state.answerLog);
  const mistakes = useAppStore((state) => state.mistakes);
  const favorites = useAppStore((state) => state.favorites);
  const fillSubmitted = useAppStore((state) => state.fillSubmitted);
  const subjectiveViewed = useAppStore((state) => state.subjectiveViewed);
  const [phase, setPhase] = useState<'setup' | 'running'>('setup');
  const [order, setOrder] = useState<OrderMode>('sequential');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [scopeFilter, setScopeFilter] = useState<PracticeScope>('all');
  const [practiceList, setPracticeList] = useState<Question[]>([]);

  const source = useMemo(
    () => ({ answerLog, mistakes, favorites, fillSubmitted, subjectiveViewed }),
    [answerLog, mistakes, favorites, fillSubmitted, subjectiveViewed],
  );

  const sessionQuestions = useMemo(() => {
    if (!activePractice || !chapter || activePractice.chapterId !== chapter.id) return [];
    return activePractice.questionIds.flatMap((questionId) => {
      const question = getQuestionById(questionId);
      return question && question.chapterId === chapter.id ? [question] : [];
    });
  }, [activePractice, chapter]);

  const resumable = useMemo(() => {
    if (!activePractice || !chapter || activePractice.chapterId !== chapter.id) return false;
    return (
      sessionQuestions.length === activePractice.questionIds.length &&
      sessionQuestions.length > 0 &&
      activePractice.index >= 0 &&
      activePractice.index < sessionQuestions.length
    );
  }, [activePractice, sessionQuestions, chapter]);

  const running = phase === 'running' || resumable;
  const runnerQuestions = resumable ? sessionQuestions : practiceList;
  const runnerSession = resumable ? (activePractice ?? undefined) : undefined;

  const typeCounts = useMemo(() => {
    const counts: Record<QuestionType, number> = { single: 0, multiple: 0, judge: 0, fill: 0, short: 0, calc: 0 };
    for (const q of questions) counts[q.type] += 1;
    return counts;
  }, [questions]);

  if (!chapter) return <Navigate to="/practice" replace />;

  const availableTypes = QUESTION_TYPES.filter((type) => typeCounts[type] > 0);
  const typeFiltered = typeFilter === 'all' ? questions : questions.filter((q) => q.type === typeFilter);
  const scopeCounts = useMemo(() => practiceScopeCounts(typeFiltered, source), [typeFiltered, source]);
  const filtered = useMemo(
    () => filterPracticeQuestions(typeFiltered, source, scopeFilter),
    [typeFiltered, source, scopeFilter],
  );

  const resetSession = () => {
    clearPractice();
    setPracticeList([]);
    setPhase('setup');
  };

  const start = () => {
    if (filtered.length === 0) return;
    const list = order === 'random' ? shuffle(filtered) : filtered;
    setPracticeList(list);
    startPractice({
      chapterId: chapter.id,
      order,
      typeFilter,
      questionIds: list.map((question) => question.id),
    });
    setPhase('running');
  };

  if (running) {
    return (
      <QuestionRunner
        questions={runnerQuestions}
        source="practice"
        title={`${chapter.label} ${chapter.title}`}
        backHref="/practice"
        backLabel="返回章节列表"
        session={runnerSession}
        onResetSession={resetSession}
      />
    );
  }

  return (
    <div className="mx-auto max-w-[860px]">
      <Link to="/practice" className="inline-flex items-center gap-1 text-sm text-ink-secondary hover:text-primary">
        <ArrowLeft size={16} />
        返回章节列表
      </Link>

      <div className="mt-3 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="flex items-start justify-between gap-4 sm:gap-6">
          <div className="min-w-0">
            <div className="text-sm font-medium text-primary">{chapter.label}</div>
            <h1 className="mt-1 text-xl font-semibold sm:text-2xl">{chapter.title}</h1>
            <p className="mt-1.5 text-sm text-ink-secondary">{chapter.description}</p>
          </div>
          <div className="shrink-0 rounded-card bg-bg px-4 py-2.5 text-center sm:px-5 sm:py-3">
            <div className="text-2xl font-semibold text-primary">{questions.length}</div>
            <div className="mt-0.5 text-xs text-ink-secondary">本章题数</div>
          </div>
        </div>

        <div className="mt-7 space-y-6">
          <section>
            <h2 className="text-sm font-semibold">题目顺序</h2>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
              {ORDER_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = order === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setOrder(option.value)}
                    className={cn(
                      'flex items-center gap-3 rounded-card border px-4 py-3 text-left transition-colors',
                      active ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:border-primary',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-btn',
                        active ? 'bg-primary text-white' : 'bg-bg text-ink-secondary',
                      )}
                    >
                      <Icon size={18} />
                    </span>
                    <span>
                      <span className={cn('block text-sm font-medium', active && 'text-primary')}>{option.label}</span>
                      <span className="mt-0.5 block text-xs text-ink-secondary">{option.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold">题型筛选</h2>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <FilterChip
                active={typeFilter === 'all'}
                label={`全部 ${questions.length}`}
                onClick={() => setTypeFilter('all')}
              />
              {availableTypes.map((type) => (
                <FilterChip
                  key={type}
                  active={typeFilter === type}
                  label={`${TYPE_LABELS[type]} ${typeCounts[type]}`}
                  onClick={() => setTypeFilter(type)}
                />
              ))}
            </div>
            <p className="mt-2.5 text-xs text-ink-secondary">
              当前筛选下共 {filtered.length} 题。单选 / 多选 / 判断提交后即时判分；填空题提交后列出你的答案与内置答案自行核对；简答 / 计算题不自动判分，先独立作答，再点「显示答案」核对参考答案。填空与简答 / 计算题均可手动加入错题本或收藏。
            </p>
          </section>

          <section>
            <h2 className="text-sm font-semibold">练习范围</h2>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {(Object.keys(PRACTICE_SCOPE_META) as PracticeScope[]).map((scope) => (
                <FilterChip
                  key={scope}
                  active={scopeFilter === scope}
                  label={`${PRACTICE_SCOPE_META[scope].label} ${scopeCounts[scope]}`}
                  onClick={() => setScopeFilter(scope)}
                />
              ))}
            </div>
            <p className="mt-2.5 text-xs text-ink-secondary">
              「未做」按章节进度口径排除已作答的自动判分题、已提交填空题与已看答案主观题；「错题」取错题本内题目；「收藏」取收藏夹内题目。可与题型筛选叠加。
            </p>
          </section>
        </div>

        <div className="mt-8 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
          <Link to="/practice" className="inline-flex h-10 items-center justify-center rounded-btn px-4 text-sm text-ink-secondary hover:text-ink">
            取消
          </Link>
          <button
            type="button"
            onClick={start}
            disabled={filtered.length === 0}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-btn bg-primary px-6 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-auto"
          >
            <ListChecks size={16} />
            开始练习（{filtered.length} 题）
          </button>
        </div>
      </div>
    </div>
  );
}

function FilterChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'h-10 rounded-full border px-4 text-sm transition-colors sm:h-9',
        active ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary',
      )}
    >
      {label}
    </button>
  );
}
