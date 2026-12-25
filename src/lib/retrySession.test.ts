import { describe, expect, it } from 'vitest';
import type { ActiveRetrySession } from '../store/useAppStore';
import { resolveRetrySession } from './retrySession';

const existing: ActiveRetrySession = {
  kind: 'mistake-retry',
  chapterId: null,
  questionIds: ['ch1-001', 'ch1-002'],
  index: 1,
  phase: 'running',
  attempts: { 'ch1-001': { userAnswer: 'A', correct: true } },
  viewedIds: {},
  selfMastered: {},
  startedAt: 100,
  updatedAt: 200,
};

describe('retrySession.resolveRetrySession', () => {
  it('题型与筛选一致且题目仍在池中时恢复原会话', () => {
    expect(
      resolveRetrySession({
        existing,
        kind: 'mistake-retry',
        chapterId: null,
        questionIds: ['ch1-002', 'ch1-001', 'ch1-003'],
        now: 300,
      }),
    ).toBe(existing);
  });

  it('题型、章节筛选或题目池变化时创建新会话', () => {
    const base = {
      existing,
      questionIds: ['ch1-001', 'ch1-002'],
      now: 300,
    };
    expect(
      resolveRetrySession({ ...base, kind: 'favorite-retry', chapterId: null }),
    ).toMatchObject({ kind: 'favorite-retry', index: 0, attempts: {}, startedAt: 300, updatedAt: 300 });
    expect(
      resolveRetrySession({ ...base, kind: 'mistake-retry', chapterId: 1 }),
    ).toMatchObject({ chapterId: 1, index: 0, questionIds: ['ch1-001', 'ch1-002'] });
    expect(
      resolveRetrySession({ ...base, kind: 'mistake-retry', chapterId: null, questionIds: ['ch1-001', 'ch1-003'] }),
    ).toMatchObject({ index: 0, attempts: {}, questionIds: ['ch1-001', 'ch1-003'] });
  });

  it('索引越界时创建新会话，题目池为空时返回 null', () => {
    expect(
      resolveRetrySession({
        existing: { ...existing, index: 2 },
        kind: 'mistake-retry',
        chapterId: null,
        questionIds: ['ch1-001', 'ch1-002'],
      }),
    ).toMatchObject({ index: 0, attempts: {} });
    expect(
      resolveRetrySession({ existing, kind: 'mistake-retry', chapterId: null, questionIds: [] }),
    ).toBeNull();
  });
});
