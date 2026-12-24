import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import { assembleExam } from './assembleExam';

function makePool(chapterSizes: Record<number, number>): Question[] {
  const pool: Question[] = [];
  for (const [chapterId, size] of Object.entries(chapterSizes)) {
    for (let i = 1; i <= size; i += 1) {
      pool.push({
        id: `ch${chapterId}-${String(i).padStart(3, '0')}`,
        chapterId: Number(chapterId),
        type: 'judge',
        difficulty: 'basic',
        topics: ['测试'],
        stem: '题干',
        answer: true,
        answerDisplay: '对',
        steps: ['步骤'],
      });
    }
  }
  return pool;
}

function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('assembleExam', () => {
  const pool = makePool({ 1: 3, 2: 3, 3: 4, 4: 3, 5: 3, 6: 3, 7: 3, 8: 3 });

  it('按设置题量抽题，不重复且数量符合', () => {
    const result = assembleExam({ chapterIds: [1, 2, 3, 4, 5, 6, 7, 8], count: 20, pool, rng: seededRng(42) });
    expect(result.actualCount).toBe(20);
    expect(result.questionIds).toHaveLength(20);
    expect(new Set(result.questionIds).size).toBe(20);
  });

  it('题量不足时返回所选章节全部题目', () => {
    const smallPool = makePool({ 1: 2, 2: 1 });
    const result = assembleExam({ chapterIds: [1, 2], count: 20, pool: smallPool });
    expect(result.actualCount).toBe(3);
    expect(result.questionIds.sort()).toEqual(['ch1-001', 'ch1-002', 'ch2-001']);
  });

  it('单章抽题', () => {
    const result = assembleExam({ chapterIds: [3], count: 2, pool, rng: seededRng(7) });
    expect(result.actualCount).toBe(2);
    expect(result.questionIds.every((id) => id.startsWith('ch3-'))).toBe(true);
  });

  it('未选章节或题量为 0 时返回空', () => {
    expect(assembleExam({ chapterIds: [], count: 10, pool })).toEqual({ questionIds: [], actualCount: 0 });
    expect(assembleExam({ chapterIds: [1], count: 0, pool })).toEqual({ questionIds: [], actualCount: 0 });
    expect(assembleExam({ chapterIds: [9], count: 10, pool })).toEqual({ questionIds: [], actualCount: 0 });
  });

  it('章节题量足够时各章至少分配 1 题，且不超过该章题量', () => {
    const result = assembleExam({ chapterIds: [1, 2, 3, 4, 5, 6, 7, 8], count: 8, pool, rng: seededRng(1) });
    expect(result.actualCount).toBe(8);
    for (let chapter = 1; chapter <= 8; chapter += 1) {
      expect(result.questionIds.filter((id) => id.startsWith(`ch${chapter}-`))).toHaveLength(1);
    }

    const bigger = assembleExam({ chapterIds: [1, 2, 3], count: 4, pool: makePool({ 1: 2, 2: 1, 3: 5 }) });
    expect(bigger.actualCount).toBe(4);
    expect(bigger.questionIds.filter((id) => id.startsWith('ch2-'))).toHaveLength(1);
    expect(bigger.questionIds.filter((id) => id.startsWith('ch1-')).length).toBeLessThanOrEqual(2);
    expect(bigger.questionIds.filter((id) => id.startsWith('ch3-')).length).toBeLessThanOrEqual(5);
  });

  it('只从所选章节抽题', () => {
    const result = assembleExam({ chapterIds: [2, 5], count: 10, pool, rng: seededRng(3) });
    expect(result.actualCount).toBe(6);
    expect(result.questionIds.every((id) => id.startsWith('ch2-') || id.startsWith('ch5-'))).toBe(true);
  });

  it('相同随机种子结果可复现', () => {
    const first = assembleExam({ chapterIds: [1, 2, 3], count: 6, pool, rng: seededRng(99) });
    const second = assembleExam({ chapterIds: [1, 2, 3], count: 6, pool, rng: seededRng(99) });
    expect(first.questionIds).toEqual(second.questionIds);
  });

  it('跳过主观题，只从客观题中抽题', () => {
    const mixedPool: Question[] = [
      ...pool,
      {
        id: 'ch1-901',
        chapterId: 1,
        type: 'short',
        difficulty: 'basic',
        topics: ['测试'],
        stem: '简答题干',
        referenceAnswer: '参考答案',
        steps: [],
      },
      {
        id: 'ch2-901',
        chapterId: 2,
        type: 'calc',
        difficulty: 'basic',
        topics: ['测试'],
        stem: '计算题干',
        referenceAnswer: '参考答案',
        steps: [],
      },
    ];
    const result = assembleExam({ chapterIds: [1, 2], count: 20, pool: mixedPool });
    expect(result.actualCount).toBe(6);
    expect(result.questionIds).not.toContain('ch1-901');
    expect(result.questionIds).not.toContain('ch2-901');

    const onlySubjective = assembleExam({ chapterIds: [1], count: 5, pool: mixedPool.filter((q) => q.type === 'short') });
    expect(onlySubjective).toEqual({ questionIds: [], actualCount: 0 });
  });
});
