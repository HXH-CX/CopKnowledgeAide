import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Inbox, Pencil, PlayCircle, RotateCcw, Trash2 } from 'lucide-react';
import { CHAPTERS, getChapterById } from '../content/chapters';
import { getQuestionById } from '../content';
import { TYPE_LABELS } from '../content/labels';
import { isManualMistakeType } from '../content/schema';
import {
  MISTAKE_NOTE_MAX,
  MISTAKE_REASONS,
  MISTAKE_REASON_LABELS,
  type MistakeReason,
} from '../core/mistakeBook';
import { useAppStore, type MistakeEntry } from '../store/useAppStore';
import { Badge } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FavoriteButton } from '../components/FavoriteButton';
import { MarkdownView } from '../components/MarkdownView';
import { cn } from '../lib/cn';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';

type ChapterFilter = 'all' | number;
type ReasonFilter = 'all' | MistakeReason;

const SELECT_CLASS =
  'h-10 rounded-btn border border-line bg-surface px-3 text-base text-ink outline-none transition-colors focus:border-primary sm:h-9 sm:text-sm';

export function MistakeBookPage() {
  const navigate = useNavigate();
  const mistakes = useAppStore((state) => state.mistakes);
  const removeMistake = useAppStore((state) => state.removeMistake);
  const restoreMistake = useAppStore((state) => state.restoreMistake);
  const setMistakeMeta = useAppStore((state) => state.setMistakeMeta);
  const [chapterFilter, setChapterFilter] = useState<ChapterFilter>('all');
  const [reasonFilter, setReasonFilter] = useState<ReasonFilter>('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ questionId: string; record: MistakeEntry } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftReason, setDraftReason] = useState<MistakeReason | null>(null);
  const [draftNote, setDraftNote] = useState('');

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

  const topics = useMemo(() => {
    const set = new Set<string>();
    for (const { question } of entries) {
      for (const topic of question.topics) set.add(topic);
    }
    return [...set].sort((left, right) => left.localeCompare(right, 'zh-Hans-CN'));
  }, [entries]);

  const hasActiveFilter = chapterFilter !== 'all' || reasonFilter !== 'all' || topicFilter !== 'all';
  const chaptersWithMistakes = CHAPTERS.filter((chapter) => (chapterCounts.get(chapter.id) ?? 0) > 0);
  const visible = entries.filter(
    ({ question, record }) =>
      (chapterFilter === 'all' || question.chapterId === chapterFilter) &&
      (reasonFilter === 'all' || record.reason === reasonFilter) &&
      (topicFilter === 'all' || question.topics.includes(topicFilter)),
  );
  const pendingEntry = pendingRemove ? entries.find(({ question }) => question.id === pendingRemove) : undefined;

  const resetFilters = () => {
    setChapterFilter('all');
    setReasonFilter('all');
    setTopicFilter('all');
  };

  const startEdit = (questionId: string, record: MistakeEntry) => {
    setEditingId(questionId);
    setDraftReason(record.reason ?? null);
    setDraftNote(record.note ?? '');
  };

  const saveEdit = (questionId: string) => {
    setMistakeMeta(questionId, { reason: draftReason, note: draftNote });
    setEditingId(null);
  };

  const startRetry = () => {
    if (visible.length === 0) return;
    const params = new URLSearchParams();
    if (chapterFilter !== 'all') params.set('chapter', String(chapterFilter));
    if (reasonFilter !== 'all') params.set('reason', reasonFilter);
    if (topicFilter !== 'all') params.set('topic', topicFilter);
    const query = params.toString();
    navigate(query ? `/mistakes/retry?${query}` : '/mistakes/retry');
  };

  return (
    <div className="mx-auto max-w-[960px]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">错题本</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            答错的自动判分题（单选 / 多选 / 判断）会自动收录，在错题重练中连续答对 2 次自动移出；填空题与简答 / 计算题不自动判分，可在练习或收藏重练中手动加入，重练时点「我已掌握，移出错题本」移出。可给错题标记错误原因与笔记，并按章节 / 原因 / 知识点筛选后集中重练。
          </p>
        </div>
        <button type="button" onClick={startRetry} disabled={visible.length === 0} className={cn(PRIMARY_BTN, 'w-full shrink-0 whitespace-nowrap sm:w-auto')}>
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
              active={chapterFilter === 'all'}
              label={`全部 ${entries.length}`}
              onClick={() => setChapterFilter('all')}
            />
            {chaptersWithMistakes.map((chapter) => (
              <FilterChip
                key={chapter.id}
                active={chapterFilter === chapter.id}
                label={`${chapter.title} ${chapterCounts.get(chapter.id) ?? 0}`}
                onClick={() => setChapterFilter(chapter.id)}
              />
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
              错误原因
              <select
                aria-label="按错误原因筛选"
                value={reasonFilter}
                onChange={(event) => setReasonFilter(event.target.value as ReasonFilter)}
                className={SELECT_CLASS}
              >
                <option value="all">全部原因</option>
                {MISTAKE_REASONS.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
              知识点
              <select
                aria-label="按知识点筛选"
                value={topicFilter}
                onChange={(event) => setTopicFilter(event.target.value)}
                className={cn(SELECT_CLASS, 'max-w-[220px]')}
              >
                <option value="all">全部知识点</option>
                {topics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </label>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 items-center gap-1.5 rounded-btn px-2 text-xs font-medium text-primary hover:underline sm:h-9"
              >
                <RotateCcw size={13} />
                重置筛选
              </button>
            )}
          </div>

          {visible.length === 0 ? (
            <div className="mt-4 rounded-card border border-line bg-surface p-5 text-center shadow-card sm:p-8">
              <p className="text-sm text-ink-secondary">当前筛选条件下暂无错题。</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 text-sm font-medium text-primary hover:underline"
              >
                重置筛选
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {visible.map(({ question, record }) => {
                const chapter = getChapterById(question.chapterId);
                const manual = isManualMistakeType(question.type);
                const editing = editingId === question.id;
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
                          {record.reason && <Badge>{MISTAKE_REASON_LABELS[record.reason]}</Badge>}
                          <span className="ml-auto text-xs text-ink-secondary">{question.id}</span>
                        </div>
                        <div className="mt-3 text-[15px] leading-relaxed">
                          <MarkdownView inline>{question.stem.replace(/\s+/g, ' ')}</MarkdownView>
                        </div>
                        {!editing && record.note && (
                          <div className="mt-3 rounded-btn border border-line bg-bg px-3.5 py-2.5">
                            <div className="text-xs font-medium text-ink-secondary">我的笔记</div>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                              {record.note}
                            </p>
                          </div>
                        )}
                        {editing && (
                          <div className="mt-3 rounded-btn border border-line bg-bg p-3.5 sm:p-4">
                            <div className="text-xs font-medium text-ink-secondary">错误原因（可选）</div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <ReasonChip
                                active={draftReason === null}
                                label="不选原因"
                                onClick={() => setDraftReason(null)}
                              />
                              {MISTAKE_REASONS.map((reason) => (
                                <ReasonChip
                                  key={reason.value}
                                  active={draftReason === reason.value}
                                  label={reason.label}
                                  onClick={() => setDraftReason(reason.value)}
                                />
                              ))}
                            </div>
                            <label className="mt-3.5 block text-xs font-medium text-ink-secondary" htmlFor={`mistake-note-${question.id}`}>
                              笔记（最多 {MISTAKE_NOTE_MAX} 字）
                            </label>
                            <textarea
                              id={`mistake-note-${question.id}`}
                              value={draftNote}
                              onChange={(event) => setDraftNote(event.target.value.slice(0, MISTAKE_NOTE_MAX))}
                              rows={3}
                              placeholder="记录错因、关键思路或容易混淆的知识点…"
                              className="mt-1.5 w-full resize-y rounded-btn border border-line bg-surface px-3 py-2 text-base leading-relaxed text-ink outline-none transition-colors placeholder:text-ink-secondary focus:border-primary sm:text-sm"
                            />
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <span className="text-xs tabular-nums text-ink-secondary">
                                {Array.from(draftNote).length} / {MISTAKE_NOTE_MAX}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className={cn(SECONDARY_BTN, 'h-9 px-3 text-xs')}
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEdit(question.id)}
                                  className={cn(PRIMARY_BTN, 'h-9 px-4 text-xs')}
                                >
                                  保存
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <FavoriteButton questionId={question.id} />
                        <button
                          type="button"
                          onClick={() => (editing ? setEditingId(null) : startEdit(question.id, record))}
                          aria-expanded={editing}
                          className="inline-flex h-8 items-center gap-1 rounded-btn border border-line bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:text-primary"
                        >
                          <Pencil size={13} />
                          {editing ? '收起' : record.note || record.reason ? '编辑笔记' : '添加笔记'}
                        </button>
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
            if (editingId === pendingEntry.question.id) setEditingId(null);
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

function ReasonChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-9 rounded-full border px-3 text-xs font-medium transition-colors',
        active
          ? 'border-primary bg-primary text-white'
          : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary',
      )}
    >
      {label}
    </button>
  );
}
