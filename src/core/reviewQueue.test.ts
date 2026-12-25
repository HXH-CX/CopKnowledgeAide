import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import { buildReviewQueue, DAILY_REVIEW_SIZE, REVIEW_REASON_META } from './reviewQueue';

function q(id: string, chapterId: number): Question {
  const [, seq] = id.split('-');
  return {
    id,
    chapterId,
    type: 'single',
    difficulty: 'basic',
    topics: ['测试'],
    stem: `题目 ${seq}`,
    options: [
      { key: 'A', text: '甲' },
      { key: 'B', text: '乙' },
    ],
    answer: 'A',
    answerDisplay: 'A',
    steps: ['步骤'],
  };
}

const BANK: Question[] = [
  ...Array.from({ length: 8 }, (_, index) => q(`ch1-${String(index + 1).padStart(3, '0')}`, 1)),
  ...Array.from({ length: 8 }, (_, index) => q(`ch2-${String(index + 1).padStart(3, '0')}`, 2)),
  ...Array.from({ length: 8 }, (_, index) => q(`ch3-${String(index + 1).padStart(3, '0')}`, 3)),
];

const NOW = Date.parse('2026-12-25T04:00:00Z');

function baseState(overrides: Record<string, unknown> = {}) {
  return {
    answerLog: [],
    mistakes: {},
    favorites: [],
    subjectiveViewed: {},
    fillSubmitted: {},
    ...overrides,
  };
}

describe('reviewQueue：每日复习队列', () => {
  it('空数据时生成 15 道待练新题，同一天结果稳定且不重复', () => {
    const first = buildReviewQueue(baseState(), BANK, { now: NOW });
    const second = buildReviewQueue(baseState(), BANK, { now: NOW + 60 * 60 * 1000 });
    expect(first.day).toBe('2026-12-25');
    expect(first.items).toHaveLength(DAILY_REVIEW_SIZE);
    expect(new Set(first.items.map((item) => item.question.id)).size).toBe(DAILY_REVIEW_SIZE);
    expect(first.items.every((item) => item.reason === 'new')).toBe(true);
    expect(first.counts).toEqual({ mistake: 0, weak: 0, favorite: 0, new: DAILY_REVIEW_SIZE });
    expect(second.items.map((item) => item.question.id)).toEqual(first.items.map((item) => item.question.id));
    expect(REVIEW_REASON_META.new.label).toBe('待练新题');
  });

  it('错题优先：待巩固在前、错误次数多在前，且不重复', () => {
    const state = baseState({
      mistakes: {
        'ch1-003': { wrongCount: 1, streak: 0, firstWrongAt: 1, lastWrongAt: 10 },
        'ch2-002': { wrongCount: 3, streak: 0, firstWrongAt: 1, lastWrongAt: 20 },
        'ch3-001': { wrongCount: 1, streak: 1, firstWrongAt: 1, lastWrongAt: 30 },
        'ch1-001': { wrongCount: 3, streak: 0, firstWrongAt: 1, lastWrongAt: 15 },
        'unknown-id': { wrongCount: 9, streak: 0, firstWrongAt: 1, lastWrongAt: 1 },
      },
      favorites: ['ch2-002', 'ch3-005'],
    });
    const queue = buildReviewQueue(state, BANK, { now: NOW, size: 6 });
    expect(queue.items.slice(0, 4).map((item) => [item.question.id, item.reason])).toEqual([
      ['ch1-001', 'mistake'],
      ['ch2-002', 'mistake'],
      ['ch1-003', 'mistake'],
      ['ch3-001', 'mistake'],
    ]);
    const favoriteItem = queue.items.find((item) => item.reason === 'favorite');
    expect(favoriteItem?.question.id).toBe('ch3-005');
    expect(queue.counts.mistake).toBe(4);
    expect(queue.counts.favorite).toBe(1);
    expect(queue.items).toHaveLength(6);
    expect(new Set(queue.items.map((item) => item.question.id)).size).toBe(6);
  });

  it('薄弱章节题纳入复习队列，收藏回看与待练新题补足', () => {
    const wrongLog = Array.from({ length: 5 }, (_, index) => ({
      questionId: `ch1-${String(index + 1).padStart(3, '0')}`,
      chapterId: 1,
      correct: false,
      ts: NOW - 1000,
    }));
    const state = baseState({
      answerLog: [
        ...wrongLog,
        { questionId: 'ch2-001', chapterId: 2, correct: true, ts: NOW - 500 },
      ],
      favorites: ['ch2-002', 'ch3-001'],
    });
    const queue = buildReviewQueue(state, BANK, { now: NOW, size: 15 });
    expect(queue.counts.weak).toBe(6);
    expect(queue.items.filter((item) => item.reason === 'weak').every((item) => item.question.chapterId === 1)).toBe(true);
    expect(queue.counts.favorite).toBe(2);
    const newItems = queue.items.filter((item) => item.reason === 'new');
    expect(newItems.length).toBeGreaterThan(0);
    expect(newItems.some((item) => item.question.id === 'ch2-001')).toBe(false);
    expect(queue.items).toHaveLength(15);
    expect(new Set(queue.items.map((item) => item.question.id)).size).toBe(15);
  });
});

describe('reviewQueue：薄弱章专项', () => {
  it('没有薄弱章节时返回空队列', () => {
    const queue = buildReviewQueue(baseState(), BANK, { mode: 'weak', now: NOW });
    expect(queue.items).toEqual([]);
    expect(queue.counts).toEqual({ mistake: 0, weak: 0, favorite: 0, new: 0 });
  });

  it('仅从薄弱章节出题，错题优先且同天稳定', () => {
    const state = baseState({
      answerLog: [
        ...Array.from({ length: 5 }, (_, index) => ({
          questionId: `ch1-${String(index + 1).padStart(3, '0')}`,
          chapterId: 1,
          correct: false,
          ts: NOW - 1000,
        })),
        ...Array.from({ length: 5 }, (_, index) => ({
          questionId: `ch2-${String(index + 1).padStart(3, '0')}`,
          chapterId: 2,
          correct: false,
          ts: NOW - 1000,
        })),
      ],
      mistakes: { 'ch2-008': { wrongCount: 1, streak: 0, firstWrongAt: 1, lastWrongAt: 2 } },
      favorites: ['ch3-001'],
    });
    const queue = buildReviewQueue(state, BANK, { mode: 'weak', now: NOW, size: 10 });
    expect(queue.mode).toBe('weak');
    expect(queue.items).toHaveLength(10);
    expect(queue.items[0]).toMatchObject({ reason: 'mistake', question: { id: 'ch2-008' } });
    expect(queue.items.every((item) => item.question.chapterId === 1 || item.question.chapterId === 2)).toBe(true);
    expect(queue.items.some((item) => item.question.id === 'ch3-001')).toBe(false);
    expect(queue.counts.mistake).toBe(1);
    expect(queue.counts.weak).toBe(9);
    const again = buildReviewQueue(state, BANK, { mode: 'weak', now: NOW + 30 * 60 * 1000, size: 10 });
    expect(again.items.map((item) => item.question.id)).toEqual(queue.items.map((item) => item.question.id));
  });
});
