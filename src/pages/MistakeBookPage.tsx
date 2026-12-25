import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Inbox, PlayCircle, Trash2 } from 'lucide-react';
import { CHAPTERS, getChapterById } from '../content/chapters';
import { getQuestionById } from '../content';
import { TYPE_LABELS } from '../content/labels';
import { isManualMistakeType } from '../content/schema';
import { useAppStore, type MistakeEntry } from '../store/useAppStore';
import { Badge } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FavoriteButton } from '../components/FavoriteButton';
import { MarkdownView } from '../components/MarkdownView';
import { cn } from '../lib/cn';
import { PRIMARY_BTN } from '../lib/ui';

type ChapterFilter = 'all' | number;

export function MistakeBookPage() {
  const navigate = useNavigate();
  const mistakes = useAppStore((state) => state.mistakes);
  const removeMistake = useAppStore((state) => state.removeMistake);
  const restoreMistake = useAppStore((state) => state.restoreMistake);
  const [filter, setFilter] = useState<ChapterFilter>('all');
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ questionId: string; record: MistakeEntry } | null>(null);

  const entries = useMemo(
    () =>
      Object.entries(mistakes)
        .flatMap(([questionId, record]) => {
          const question = getQuestionById(questionId);
          return question ? [{ question, record }] : [];
        })
        .sort((a, b) => b.record.lastWrongAt - a.record.lastWrongAt),
    [mistakes],
  );

  const chapterCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const { question } of entries) {
      counts.set(question.chapterId, (counts.get(question.chapterId) ?? 0) + 1);
    }
    return counts;
  }, [entries]);

  const chaptersWithMistakes = CHAPTERS.filter((chapter) => (chapterCounts.get(chapter.id) ?? 0) > 0);
  const visible = filter === 'all' ? entries : entries.filter(({ question }) => question.chapterId === filter);
  const pendingEntry = pendingRemove ? entries.find(({ question }) => question.id === pendingRemove) : undefined;

  const startRetry = () => {
    if (visible.length === 0) return;
    navigate(filter === 'all' ? '/mistakes/retry' : `/mistakes/retry?chapter=${filter}`);
  };

  return (
    <div className="mx-auto max-w-[960px]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">错题本</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            答错的自动判分题（单选 / 多选 / 判断）会自动收录，在错题重练中连续答对 2 次自动移出；填空题与简答 / 计算题不自动判分，可在练习或收藏重练中手动加入，重练时点「我已掌握，移出错题本」移出。
          </p>
        </div>
        <button type="button" onClick={startRetry} disabled={visible.length === 0} className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}>
          <PlayCircle size={16} />
          开始重练（{visible.length} 题）
        </button>
      </div>

      {undo && (
        <div
          aria-live="polite"
          className="mt-5 flex items-center justify-between gap-3 rounded-btn border border-line bg-primary-soft px-4 py-2.5 text-sm text-primary"
        >
          <span>已移出「{undo.questionId}」</span>
          <button
            type="button"
            onClick={() => {
              restoreMistake(undo.questionId, undo.record);
              setUndo(null);
            }}
            className="font-medium underline-offset-2 hover:underline"
          >
            撤销
          </button>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface p-6 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Inbox size={24} />
          </div>
          <h2 className="text-lg font-semibold">错题本还是空的</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            在章节练习或模拟考试中答错的自动判分题会自动收录到这里；填空题与简答 / 计算题可核对答案后手动加入，方便二轮集中回刷。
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
            {chaptersWithMistakes.map((chapter) => (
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
              <p className="text-sm text-ink-secondary">当前章节暂无错题。</p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-3 text-sm font-medium text-primary hover:underline"
              >
                查看全部错题
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {visible.map(({ question, record }) => {
                const chapter = getChapterById(question.chapterId);
                const manual = isManualMistakeType(question.type);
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
                          {manual ? (
                            <Badge tone="primary">手动加入</Badge>
                          ) : (
                            <>
                              <Badge tone={record.streak === 1 ? 'primary' : 'warning'}>
                                {record.streak === 1 ? '已连对 1 次' : '待巩固'}
                              </Badge>
                              <span className="text-xs text-ink-secondary">错误 {record.wrongCount} 次</span>
                            </>
                          )}
                          <span className="ml-auto text-xs text-ink-secondary">{question.id}</span>
                        </div>
                        <div className="mt-3 text-[15px] leading-relaxed">
                          <MarkdownView inline>{question.stem.replace(/\s+/g, ' ')}</MarkdownView>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <FavoriteButton questionId={question.id} />
                        <button
                          type="button"
                          onClick={() => setPendingRemove(question.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-btn border border-line bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-danger hover:text-danger"
                        >
                          <Trash2 size={14} />
                          移出
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={pendingRemove !== null}
        title="移出错题本？"
        description={
          pendingEntry
            ? isManualMistakeType(pendingEntry.question.type)
              ? `移出后「${pendingEntry.question.id}」将不再出现在错题本，需要时可在练习或收藏重练中重新手动加入。`
              : `移出后「${pendingEntry.question.id}」的连对记录会被清除，以后再次答错会重新收录。`
            : '移出后该题的连对记录会被清除。'
        }
        confirmLabel="移出"
        danger
        onConfirm={() => {
          if (pendingEntry) {
            removeMistake(pendingEntry.question.id);
            setUndo({ questionId: pendingEntry.question.id, record: pendingEntry.record });
          }
          setPendingRemove(null);
        }}
        onCancel={() => setPendingRemove(null)}
      />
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
