import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import { getTutorProvider, RuleTutorProvider } from './tutor';

const question = {
  id: 'ch1-001',
  chapterId: 1,
  type: 'single',
  difficulty: 'basic',
  topics: ['测试'],
  stem: '题干',
  answer: 'A',
  answerDisplay: 'A',
  hint: '先看题干关键词。',
  steps: ['第一步', '第二步'],
  analysis: '完整解析。',
  pitfalls: ['易错点一'],
} as Question;

describe('tutor.RuleTutorProvider', () => {
  it('默认提供规则版 provider', () => {
    expect(getTutorProvider()).toBe(RuleTutorProvider);
    expect(getTutorProvider().id).toBe('rule');
  });

  it('读取题目预置的四级提示内容', () => {
    expect(RuleTutorProvider.getHint(question)).toBe('先看题干关键词。');
    expect(RuleTutorProvider.getSteps(question)).toEqual(['第一步', '第二步']);
    expect(RuleTutorProvider.getSolution(question)).toEqual({ answerDisplay: 'A', analysis: '完整解析。' });
    expect(RuleTutorProvider.getPitfalls(question)).toEqual(['易错点一']);
  });

  it('字段缺失时返回空值与空数组，完整答案只保留标准答案', () => {
    const bare = { ...question, hint: undefined, analysis: undefined, pitfalls: undefined } as Question;
    expect(RuleTutorProvider.getHint(bare)).toBeNull();
    expect(RuleTutorProvider.getSolution(bare)).toEqual({ answerDisplay: 'A' });
    expect(RuleTutorProvider.getPitfalls(bare)).toEqual([]);
  });
});
