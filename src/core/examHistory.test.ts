import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import { summarizeExamRecord } from './examHistory';

const bank = [
  { id: 'ch1-001', chapterId: 1, type: 'single' },
  { id: 'ch1-002', chapterId: 1, type: 'judge' },
  { id: 'ch1-003', chapterId: 1, type: 'fill' },
  { id: 'ch1-004', chapterId: 1, type: 'short' },
] as Question[];

describe('examHistory.summarizeExamRecord', () => {
  it('只统计自动判分题得分，填空题单列且忽略缺失题目', () => {
    const summary = summarizeExamRecord(
      {
        results: [
          { questionId: 'ch1-001', correct: true },
          { questionId: 'ch1-002', correct: false },
          { questionId: 'ch1-003', correct: false },
          { questionId: 'ch1-004', correct: false },
          { questionId: 'ch9-999', correct: true },
        ],
      },
      bank,
    );
    expect(summary).toEqual({ autoTotal: 2, autoCorrect: 1, accuracy: 0.5, fillCount: 1 });
  });

  it('没有自动判分题时正确率为 null', () => {
    const summary = summarizeExamRecord({ results: [{ questionId: 'ch1-003', correct: false }] }, bank);
    expect(summary).toEqual({ autoTotal: 0, autoCorrect: 0, accuracy: null, fillCount: 1 });
  });
});
