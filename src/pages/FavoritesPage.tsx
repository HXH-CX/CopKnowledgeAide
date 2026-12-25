import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, PlayCircle } from 'lucide-react';
import { CHAPTERS, getChapterById } from '../content/chapters';
import { getQuestionById } from '../content';
import { TYPE_LABELS } from '../content/labels';
import { useAppStore } from '../store/useAppStore';
import { Badge } from '../components/Badge';
import { FavoriteButton } from '../components/FavoriteButton';
import { MarkdownView } from '../components/MarkdownView';
import { cn } from '../lib/cn';
import { PRIMARY_BTN } from '../lib/ui';

type ChapterFilter = 'all' | number;

export function FavoritesPage() {
  const navigate = useNavigate();
  const favorites = useAppStore((state) => state.favorites);
  const [filter, setFilter] = useState<ChapterFilter>('all');

  const entries = useMemo(
    () =>
      favorites.flatMap((questionId) => {
        const question = getQuestionById(questionId);
        return question ? [question] : [];
      }),
    [favorites],
  );

  const chapterCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const question of entries) {
      counts.set(question.chapterId, (counts.get(question.chapterId) ?? 0) + 1);
    }
    return counts;
  }, [entries]);

  const chaptersWithFavorites = CHAPTERS.filter((chapter) => (chapterCounts.get(chapter.id) ?? 0) > 0);
  const visible = filter === 'all' ? entries : entries.filter((question) => question.chapterId === filter);

  const startRetry = () => {
    if (visible.length === 0) return;
    navigate(filter === 'all' ? '/favorites/retry' : `/favorites/retry?chapter=${filter}`);
  };

  return (
    <div className="mx-auto max-w-[960px]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">收藏</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            在解析区、主观题参考答案区或模拟考试结果回顾中收藏题目（含简答 / 计算题），按章节筛选后可集中重练。
          </p>
        </div>
        <button type="button" onClick={startRetry} disabled={visible.length === 0} className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}>
          <PlayCircle size={16} />
          开始重练（{visible.length} 题）
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface p-6 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Heart size={24} />
          </div>
          <h2 className="text-lg font-semibold">还没有收藏题目</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            做题、查看参考答案或回顾解析时点击「收藏」，把需要反复看的题目集中到这里；简答 / 计算题重练时可先自测再显示参考答案。
          </p>
          <Link to="/practice" className={cn(PRIMARY_BTN, 'mt-5')}>
            去章节练习
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap gap-2">
            <FilterChip
              active={filter === 'all'}
              label={`全部 ${entries.length}`}
              onClick={() => setFilter('all')}
            />
            {chaptersWithFavorites.map((chapter) => (
              <FilterChip
                key={chapter.id}
                active={filter === chapter.id}
                label={`${chapter.title} ${chapterCounts.get(chapter.id) ?? 0}`}
                onClick={() => setFilter(chapter.id)}
              />
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="mt-4 rounded-card border border-line bg-surface p-5 text-center shadow-card sm:p-8">
              <p className="text-sm text-ink-secondary">当前章节暂无收藏题目。</p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-3 text-sm font-medium text-primary hover:underline"
              >
                查看全部收藏
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {visible.map((question) => {
                const chapter = getChapterById(question.chapterId);
                return (
                  <article
                    key={question.id}
                    className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-5"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="primary">{TYPE_LABELS[question.type]}</Badge>
                          {chapter && (
                            <Badge>
                              {chapter.label} {chapter.title}
                            </Badge>
                          )}
                          <span className="ml-auto text-xs text-ink-secondary">{question.id}</span>
                        </div>
                        <div className="mt-3 text-[15px] leading-relaxed">
                          <MarkdownView inline>{question.stem.replace(/\s+/g, ' ')}</MarkdownView>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <FavoriteButton questionId={question.id} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function FilterChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-10 rounded-full border px-4 text-sm transition-colors sm:h-9',
        active
          ? 'border-primary bg-primary text-white'
          : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary',
      )}
    >
      {label}
    </button>
  );
}
