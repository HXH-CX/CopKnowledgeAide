import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import { filterPracticeQuestions, practiceScopeCounts } from './practiceFilter';

function q(id: string, type: Question['type']): Question {
  const base = {
    id,
    chapterId: 1,
    type,
    difficulty: 'basic' as const,
    topics: ['测试'],
    stem: id,
  };
  if (type === 'single') {
    return { ...base, type, options: [{ key: 'A', text: '甲' }], answer: 'A', answerDisplay: 'A', steps: ['步骤'] } as Question;
  }
  if (type === 'fill') return { ...base, type, acceptedAnswers: ['甲'], answerDisplay: '甲', steps: ['步骤'] } as Question;
  return { ...base, type, referenceAnswer: '参考答案' } as Question;
}

const BANK: Question[] = [
  q('ch1-001', 'single'),
  q('ch1-002', 'judge'),
  q('ch1-003', 'fill'),
  q('ch1-004', 'short'),
  q('ch1-005', 'single'),
];

function baseSource() {
  return {
    answerLog: [{ questionId: 'ch1-001', chapterId: 1, correct: false }],
    mistakes: { 'ch1-001': {}, 'ch1-005': {} },
    favorites: ['ch1-001', 'ch1-004'],
    subjectiveViewed: { 'ch1-004': 1 },
    fillSubmitted: { 'ch1-003': 1 },
  };
}

describe('practiceFilter', () => {
  it('按未做口径排除已答 / 已提交 / 已看答案题目', () => {
    const source = baseSource();
    expect(filterPracticeQuestions(BANK, source, 'unanswered').map((item) => item.id)).toEqual([
      'ch1-002',
      'ch1-005',
    ]);
  });

  it('错题与收藏范围按本机错题本 / 收藏夹取交集', () => {
    const source = baseSource();
    expect(filterPracticeQuestions(BANK, source, 'wrong').map((item) => item.id)).toEqual(['ch1-001', 'ch1-005']);
    expect(filterPracticeQuestions(BANK, source, 'favorite').map((item) => item.id)).toEqual(['ch1-001', 'ch1-004']);
    expect(filterPracticeQuestions(BANK, source, 'all')).toHaveLength(BANK.length);
  });

  it('范围计数与筛选结果一致，忽略题库外历史记录', () => {
    const source = baseSource();
    expect(practiceScopeCounts(BANK, source)).toEqual({ all: 5, unanswered: 2, wrong: 2, favorite: 2 });
    const unknownSource = {
      ...source,
      answerLog: [...source.answerLog, { questionId: 'ch9-999', chapterId: 9, correct: false }],
      favorites: [...source.favorites, 'ch9-999'],
      mistakes: { ...source.mistakes, 'ch9-999': {} },
    };
    expect(practiceScopeCounts(BANK, unknownSource)).toEqual({ all: 5, unanswered: 2, wrong: 2, favorite: 2 });
  });
});
