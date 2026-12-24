import { describe, expect, it } from 'vitest';
import { correctOptionKeys, formatUserAnswer, judge, type GradableQuestion } from './grading';

const single: GradableQuestion = { type: 'single', answer: 'B' };
const multiple: GradableQuestion = { type: 'multiple', answer: ['A', 'C'] };
const judgeQ: GradableQuestion = { type: 'judge', answer: true };
const fill: GradableQuestion = { type: 'fill' };

describe('judge', () => {
  it('单选题：仅选对正确 key 才判对', () => {
    expect(judge(single, 'B')).toBe(true);
    expect(judge(single, 'A')).toBe(false);
    expect(judge(single, '')).toBe(false);
    expect(judge(single, ['B'])).toBe(false);
  });

  it('多选题：集合完全相等才判对，少选/多选/错选均判错', () => {
    expect(judge(multiple, ['C', 'A'])).toBe(true);
    expect(judge(multiple, ['A'])).toBe(false);
    expect(judge(multiple, ['A', 'C', 'D'])).toBe(false);
    expect(judge(multiple, ['A', 'B'])).toBe(false);
    expect(judge(multiple, [])).toBe(false);
    expect(judge(multiple, 'AC')).toBe(false);
  });

  it('判断题：仅布尔值相等才判对', () => {
    expect(judge(judgeQ, true)).toBe(true);
    expect(judge(judgeQ, false)).toBe(false);
    expect(judge(judgeQ, '对')).toBe(false);
  });

  it('填空题与主观题不参与自动判分，恒判错', () => {
    expect(judge(fill, '地址码')).toBe(false);
    expect(judge(fill, ' 地址 字段 ')).toBe(false);
    expect(judge(fill, '')).toBe(false);
    expect(judge({ type: 'short' }, '任意作答')).toBe(false);
    expect(judge({ type: 'calc' }, '任意作答')).toBe(false);
  });
});

describe('formatUserAnswer', () => {
  it('按题型格式化作答展示', () => {
    expect(formatUserAnswer({ type: 'single' }, 'B')).toBe('B');
    expect(formatUserAnswer({ type: 'multiple' }, ['C', 'A'])).toBe('A、C');
    expect(formatUserAnswer({ type: 'judge' }, true)).toBe('对');
    expect(formatUserAnswer({ type: 'judge' }, false)).toBe('错');
    expect(formatUserAnswer({ type: 'fill' }, ' 0.3 ')).toBe('0.3');
  });

  it('未作答或空答案统一显示未作答', () => {
    expect(formatUserAnswer({ type: 'single' }, null)).toBe('未作答');
    expect(formatUserAnswer({ type: 'multiple' }, [])).toBe('未作答');
    expect(formatUserAnswer({ type: 'fill' }, '   ')).toBe('未作答');
    expect(formatUserAnswer({ type: 'short' }, '文字')).toBe('未作答');
    expect(formatUserAnswer({ type: 'calc' }, '文字')).toBe('未作答');
  });
});

describe('correctOptionKeys', () => {
  it('返回选择题的正确选项 key 列表', () => {
    expect(correctOptionKeys({ type: 'single', answer: 'C' })).toEqual(['C']);
    expect(correctOptionKeys({ type: 'multiple', answer: ['A', 'D'] })).toEqual(['A', 'D']);
    expect(correctOptionKeys({ type: 'judge', answer: true })).toEqual([]);
    expect(correctOptionKeys({ type: 'fill' })).toEqual([]);
  });
});
