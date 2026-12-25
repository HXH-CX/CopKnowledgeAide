import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ListChecks, Search } from 'lucide-react';
import { CHAPTERS } from '../content/chapters';
import { QUESTIONS } from '../content';
import { chapterStats, WEAK_ACCURACY_THRESHOLD, WEAK_MIN_ATTEMPTS, type ChapterStat } from '../core/stats';
import { cn } from '../lib/cn';
import { formatPercent } from '../lib/format';
import { useAppStore } from '../store/useAppStore';

export function ChapterListPage() {
  const answerLog = useAppStore((state) => state.answerLog);
  const mistakes = useAppStore((state) => state.mistakes);
  const favorites = useAppStore((state) => state.favorites);
  const subjectiveViewed = useAppStore((state) => state.subjectiveViewed);
  const fillSubmitted = useAppStore((state) => state.fillSubmitted);

  const statByChapter = useMemo(() => {
    const map = new Map<number, ChapterStat>();
    for (const stat of chapterStats({ answerLog, mistakes, favorites, subjectiveViewed, fillSubmitted }, QUESTIONS)) {
      map.set(stat.chapterId, stat);
    }
    return map;
  }, [answerLog, mistakes, favorites, subjectiveViewed, fillSubmitted]);

  return (
    <div>
      <div className="mb-6 flex flex-col items-stretch gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">章节练习</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            按教材第 1–8 章逐章练习，可选择顺序或随机出题，并按题型筛选。进度含自动判分题作答、填空题提交与主观题看答案。
          </p>
        </div>
        <Link
          to="/practice/search"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-btn border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-primary hover:text-primary sm:self-auto"
        >
          <Search size={15} />
          搜索题目
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {CHAPTERS.map((chapter) => {
          const stat: ChapterStat = statByChapter.get(chapter.id) ?? {
            chapterId: chapter.id,
            total: 0,
            uniqueDone: 0,
            attempts: 0,
            correctAttempts: 0,
            accuracy: null,
            mistakeCount: 0,
            subjectiveTotal: 0,
            subjectiveViewed: 0,
            fillTotal: 0,
            fillSubmitted: 0,
          };
          const progress = stat.total > 0 ? stat.uniqueDone / stat.total : 0;
          const weak =
            stat.attempts >= WEAK_MIN_ATTEMPTS && stat.accuracy !== null && stat.accuracy < WEAK_ACCURACY_THRESHOLD;
          return (
            <div
              key={chapter.id}
              className="flex flex-col rounded-card border border-line bg-surface p-4 shadow-card sm:p-5 transition-colors hover:border-primary"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-primary">{chapter.label}</span>
                <span className="text-xs text-ink-secondary">共 {stat.total} 题</span>
              </div>
              <h2 className="mt-1.5 text-base font-semibold">{chapter.title}</h2>
              <p className="mt-2 flex-1 text-xs leading-5 text-ink-secondary">{chapter.description}</p>
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-ink-secondary">
                  <span>
                    已做 {stat.uniqueDone} / {stat.total} 题
                  </span>
                  <span>自动判分作答 {stat.attempts} 次</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-ink-secondary">
                  <span>
                    正确率{' '}
                    <span className={cn('font-medium', weak ? 'text-warning' : 'text-ink')}>
                      {formatPercent(stat.accuracy)}
                    </span>
                  </span>
                  <span>
                    错题{' '}
                    <span className={cn('font-medium', stat.mistakeCount > 0 ? 'text-warning' : 'text-ink')}>
                      {stat.mistakeCount}
                    </span>{' '}
                    题
                  </span>
                </div>
                {stat.fillTotal > 0 && (
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>填空（对照答案）</span>
                    <span>
                      已提交{' '}
                      <span className={cn('font-medium', stat.fillSubmitted > 0 ? 'text-primary' : 'text-ink')}>
                        {stat.fillSubmitted}
                      </span>{' '}
                      / {stat.fillTotal} 题
                    </span>
                  </div>
                )}
                {stat.subjectiveTotal > 0 && (
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>大题（简答/计算）</span>
                    <span>
                      已看答案{' '}
                      <span className={cn('font-medium', stat.subjectiveViewed > 0 ? 'text-primary' : 'text-ink')}>
                        {stat.subjectiveViewed}
                      </span>{' '}
                      / {stat.subjectiveTotal} 题
                    </span>
                  </div>
                )}
              </div>
              <Link
                to={`/practice/${chapter.id}`}
                className="mt-4 inline-flex h-10 items-center justify-center gap-1.5 rounded-btn bg-primary-soft text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <ListChecks size={15} />
                开始练习
                <ArrowRight size={14} />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
