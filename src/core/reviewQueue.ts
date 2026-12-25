import type { Question } from '../content/schema';
import { isAutoGradedType, isFillType, isSubjectiveType } from '../content/schema';
import { beijingDayKey } from './commentsRules';
import { weakChapters, type StatsSource } from './stats';
import type { MistakeRecord } from './mistakeBook';

export type ReviewMode = 'daily' | 'weak';
export type ReviewReason = 'mistake' | 'weak' | 'favorite' | 'new';

export const REVIEW_REASON_META: Record<ReviewReason, { label: string; description: string }> = {
  mistake: { label: '错题巩固', description: '来自错题本，优先安排待巩固与错误次数较多的题' },
  weak: { label: '薄弱章节', description: '来自正确率偏低的薄弱章节' },
  favorite: { label: '收藏回看', description: '来自收藏夹中的题目' },
  new: { label: '待练新题', description: '尚未完成的题目，用于补足当日复习量' },
};

export const DAILY_REVIEW_SIZE = 15;
export const WEAK_REVIEW_SIZE = 15;

export interface ReviewQueueItem {
  question: Question;
  reason: ReviewReason;
}

export interface ReviewQueue {
  day: string;
  mode: ReviewMode;
  items: ReviewQueueItem[];
  counts: Record<ReviewReason, number>;
}

export interface BuildReviewQueueOptions {
  mode?: ReviewMode;
  size?: number;
  now?: number;
}

function seededKey(seed: string, id: string): string {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${(hash >>> 0).toString(16).padStart(8, '0')}:${id}`;
}

function sortSeeded<T>(items: readonly T[], seed: string, getId: (item: T) => string): T[] {
  return [...items].sort((left, right) => seededKey(seed, getId(left)).localeCompare(seededKey(seed, getId(right))));
}

function sortedMistakes(
  state: StatsSource,
  bank: readonly Question[],
): { question: Question; record: MistakeRecord }[] {
  const byId = new Map(bank.map((question) => [question.id, question]));
  return Object.entries(state.mistakes)
    .flatMap(([questionId, record]) => {
      const question = byId.get(questionId);
      return question ? [{ question, record: record as MistakeRecord }] : [];
    })
    .sort(
      (left, right) =>
        (left.record.streak ?? 0) - (right.record.streak ?? 0) ||
        right.record.wrongCount - left.record.wrongCount ||
        left.record.lastWrongAt - right.record.lastWrongAt ||
        left.question.id.localeCompare(right.question.id),
    );
}

function doneQuestionIds(state: StatsSource, bank: readonly Question[]): Set<string> {
  const byId = new Map(bank.map((question) => [question.id, question]));
  const done = new Set<string>();
  for (const entry of state.answerLog) {
    const question = byId.get(entry.questionId);
    if (question && isAutoGradedType(question.type)) done.add(question.id);
  }
  for (const questionId of Object.keys(state.fillSubmitted)) {
    const question = byId.get(questionId);
    if (question && isFillType(question.type)) done.add(question.id);
  }
  for (const questionId of Object.keys(state.subjectiveViewed)) {
    const question = byId.get(questionId);
    if (question && isSubjectiveType(question.type)) done.add(question.id);
  }
  return done;
}

function emptyCounts(): Record<ReviewReason, number> {
  return { mistake: 0, weak: 0, favorite: 0, new: 0 };
}

export function buildReviewQueue(
  state: StatsSource,
  bank: readonly Question[],
  options: BuildReviewQueueOptions = {},
): ReviewQueue {
  const mode = options.mode ?? 'daily';
  const size = Math.max(1, options.size ?? (mode === 'weak' ? WEAK_REVIEW_SIZE : DAILY_REVIEW_SIZE));
  const now = options.now ?? Date.now();
  const day = beijingDayKey(now);
  const byId = new Map(bank.map((question) => [question.id, question]));
  const items: ReviewQueueItem[] = [];
  const selected = new Set<string>();
  const add = (question: Question, reason: ReviewReason): boolean => {
    if (selected.has(question.id) || items.length >= size) return false;
    selected.add(question.id);
    items.push({ question, reason });
    return true;
  };

  const mistakes = sortedMistakes(state, bank);
  const weak = weakChapters(state, bank);
  const weakIds = weak.map((row) => row.chapterId);
  const weakRank = new Map(weakIds.map((chapterId, index) => [chapterId, index]));

  if (mode === 'weak') {
    if (weakIds.length === 0) return { day, mode, items: [], counts: emptyCounts() };
    const weakSet = new Set(weakIds);
    for (const { question } of mistakes) {
      if (weakSet.has(question.chapterId)) add(question, 'mistake');
    }
    const ordered = bank
      .filter((question) => weakSet.has(question.chapterId) && !selected.has(question.id))
      .sort(
        (left, right) =>
          (weakRank.get(left.chapterId) ?? 0) - (weakRank.get(right.chapterId) ?? 0) ||
          seededKey(day, left.id).localeCompare(seededKey(day, right.id)),
      );
    for (const question of ordered) add(question, 'weak');
    return finalize(day, mode, items);
  }

  for (const { question } of mistakes) add(question, 'mistake');

  const weakQuota = Math.min(6, size - items.length);
  let weakAdded = 0;
  if (weakQuota > 0) {
    const orderedWeak = bank
      .filter((question) => weakRank.has(question.chapterId) && !selected.has(question.id))
      .sort(
        (left, right) =>
          (weakRank.get(left.chapterId) ?? 0) - (weakRank.get(right.chapterId) ?? 0) ||
          seededKey(day, left.id).localeCompare(seededKey(day, right.id)),
      );
    for (const question of orderedWeak) {
      if (weakAdded >= weakQuota) break;
      if (add(question, 'weak')) weakAdded += 1;
    }
  }

  const favoriteQuota = Math.min(3, size - items.length);
  let favoriteAdded = 0;
  if (favoriteQuota > 0) {
    const favorites = sortSeeded(
      state.favorites.flatMap((questionId) => {
        const question = byId.get(questionId);
        return question && !selected.has(question.id) ? [question] : [];
      }),
      `fav:${day}`,
      (question) => question.id,
    );
    for (const question of favorites) {
      if (favoriteAdded >= favoriteQuota) break;
      if (add(question, 'favorite')) favoriteAdded += 1;
    }
  }

  const done = doneQuestionIds(state, bank);
  const unfinished = bank
    .filter((question) => !selected.has(question.id) && !done.has(question.id))
    .sort(
      (left, right) =>
        left.chapterId - right.chapterId || seededKey(day, left.id).localeCompare(seededKey(day, right.id)),
    );
  for (const question of unfinished) {
    if (items.length >= size) break;
    add(question, 'new');
  }

  if (items.length < size) {
    const rest = sortSeeded(
      bank.filter((question) => !selected.has(question.id)),
      `rest:${day}`,
      (question) => question.id,
    );
    for (const question of rest) {
      if (items.length >= size) break;
      add(question, 'new');
    }
  }

  return finalize(day, mode, items);
}

function finalize(day: string, mode: ReviewMode, items: ReviewQueueItem[]): ReviewQueue {
  const counts = emptyCounts();
  for (const item of items) counts[item.reason] += 1;
  return { day, mode, items, counts };
}
