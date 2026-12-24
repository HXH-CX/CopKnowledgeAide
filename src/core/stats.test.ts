import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import { overview, type StatsSource } from './stats';

const bank = [
  { id: 'ch1-001', chapterId: 1 },
  { id: 'ch1-002', chapterId: 1 },
  { id: 'ch2-001', chapterId: 2 },
] as Question[];

describe('stats.overview', () => {
  it('无数据时返回空概览且正确率为 null', () => {
    const state: StatsSource = { answerLog: [], mistakes: {}, favorites: [] };
    expect(overview(state, bank)).toEqual({
      uniqueDoneTotal: 0,
      attempts: 0,
      correctAttempts: 0,
      accuracy: null,
      mistakeCount: 0,
      favoriteCount: 0,
    });
  });

  it('已做题数按不同题目去重，正确率按作答次数计算', () => {
    const state: StatsSource = {
      answerLog: [
        { questionId: 'ch1-001', chapterId: 1, correct: true },
        { questionId: 'ch1-001', chapterId: 1, correct: false },
        { questionId: 'ch1-002', chapterId: 1, correct: true },
        { questionId: 'ch2-001', chapterId: 2, correct: false },
      ],
      mistakes: { 'ch1-001': {}, 'ch2-001': {} },
      favorites: ['ch1-002', 'ch2-001'],
    };
    const result = overview(state, bank);
    expect(result.uniqueDoneTotal).toBe(3);
    expect(result.attempts).toBe(4);
    expect(result.correctAttempts).toBe(2);
    expect(result.accuracy).toBeCloseTo(0.5);
    expect(result.mistakeCount).toBe(2);
    expect(result.favoriteCount).toBe(2);
  });

  it('忽略题库中不存在的脏数据', () => {
    const state: StatsSource = {
      answerLog: [{ questionId: 'ch9-999', chapterId: 9, correct: true }],
      mistakes: { 'ch9-999': {} },
      favorites: ['ch9-999'],
    };
    const result = overview(state, bank);
    expect(result.uniqueDoneTotal).toBe(0);
    expect(result.mistakeCount).toBe(0);
    expect(result.favoriteCount).toBe(0);
  });
});
