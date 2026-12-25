import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import { collectTopics, searchQuestions } from './searchQuestions';

const bank = [
  {
    id: 'ch1-001',
    chapterId: 1,
    type: 'single',
    difficulty: 'basic',
    topics: ['计算机系统组成'],
    stem: '对计算机软、硬件资源进行管理的是',
    options: [
      { key: 'A', text: '操作系统' },
      { key: 'B', text: '数据库管理系统' },
    ],
    answer: 'A',
    steps: ['step'],
  },
  {
    id: 'ch2-010',
    chapterId: 2,
    type: 'fill',
    difficulty: 'basic',
    topics: ['Cache 映射', '直接映像'],
    stem: '直接映像 Cache 的主存地址分为标记、块号和（ ）',
    acceptedAnswers: ['块内地址'],
    answerDisplay: '块内地址',
    steps: ['step'],
  },
  {
    id: 'ch5-001',
    chapterId: 5,
    type: 'calc',
    difficulty: 'intermediate',
    topics: ['Cache 映射'],
    stem: '已知 Cache 容量为 16KB，求平均存取时间',
    referenceAnswer: '参考',
    steps: [],
  },
] as Question[];

describe('searchQuestions', () => {
  it('无关键词且未选知识点时返回空结果', () => {
    expect(searchQuestions(bank, {})).toEqual([]);
    expect(searchQuestions(bank, { keyword: '   ', topic: '' })).toEqual([]);
  });

  it('关键词不区分大小写，可匹配题干、选项、知识点与题号', () => {
    expect(searchQuestions(bank, { keyword: 'cache' }).map((q) => q.id)).toEqual(['ch2-010', 'ch5-001']);
    expect(searchQuestions(bank, { keyword: '操作系统' }).map((q) => q.id)).toEqual(['ch1-001']);
    expect(searchQuestions(bank, { keyword: 'CH2-010' }).map((q) => q.id)).toEqual(['ch2-010']);
  });

  it('多个关键词按 AND 匹配，知识点筛选与关键词可叠加', () => {
    expect(searchQuestions(bank, { keyword: 'cache 地址' }).map((q) => q.id)).toEqual(['ch2-010']);
    expect(searchQuestions(bank, { keyword: 'trace' })).toEqual([]);
    expect(searchQuestions(bank, { topic: 'Cache 映射' }).map((q) => q.id)).toEqual(['ch2-010', 'ch5-001']);
    expect(searchQuestions(bank, { keyword: '存取时间', topic: 'Cache 映射' }).map((q) => q.id)).toEqual(['ch5-001']);
    expect(searchQuestions(bank, { topic: 'Cache 映射', chapterId: 2 }).map((q) => q.id)).toEqual(['ch2-010']);
  });

  it('题干、知识点与题号命中的结果排在仅选项命中的结果之前', () => {
    const optionOnly = {
      id: 'rank-1',
      chapterId: 1,
      type: 'single',
      difficulty: 'basic',
      topics: ['其他'],
      stem: '下列存储器中读写速度最快的是',
      options: [
        { key: 'A', text: 'Cache' },
        { key: 'B', text: '主存' },
      ],
      answer: 'A',
      steps: ['step'],
    } as Question;
    expect(searchQuestions([optionOnly, bank[1]], { keyword: 'cache' }).map((q) => q.id)).toEqual([
      'ch2-010',
      'rank-1',
    ]);
  });

  it('collectTopics 按章节聚合知识点题数并按章节与名称排序', () => {
    expect(collectTopics(bank)).toEqual([
      { topic: '计算机系统组成', chapterId: 1, count: 1 },
      { topic: '直接映像', chapterId: 2, count: 1 },
      { topic: 'Cache 映射', chapterId: 2, count: 1 },
      { topic: 'Cache 映射', chapterId: 5, count: 1 },
    ]);
  });
});
