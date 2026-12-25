import type { ActiveRetrySession, RetryKind } from '../store/useAppStore';

interface ResolveRetryInput {
  existing: ActiveRetrySession | null;
  kind: RetryKind;
  chapterId: number | null;
  questionIds: readonly string[];
  now?: number;
}

export function resolveRetrySession({
  existing,
  kind,
  chapterId,
  questionIds,
  now = Date.now(),
}: ResolveRetryInput): ActiveRetrySession | null {
  if (questionIds.length === 0) return null;
  const pool = new Set(questionIds);
  if (
    existing &&
    existing.kind === kind &&
    existing.chapterId === chapterId &&
    existing.questionIds.length > 0 &&
    existing.questionIds.every((id) => pool.has(id)) &&
    existing.index >= 0 &&
    existing.index < existing.questionIds.length
  ) {
    return existing;
  }
  return {
    kind,
    chapterId,
    questionIds: [...questionIds],
    index: 0,
    phase: 'running',
    attempts: {},
    viewedIds: {},
    selfMastered: {},
    startedAt: now,
    updatedAt: now,
  };
}
