import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import {
  chapterStats,
  dailyActivity,
  latestPractice,
  overview,
  topicStats,
  typeStats,
  weakChapters,
  type StatsSource,
  WEAK_ACCURACY_THRESHOLD,
  WEAK_MIN_ATTEMPTS,
} from './stats';

const bank = [
  { id: 'ch1-001', chapterId: 1, type: 'single', topics: ['补码', '溢出'] },
  { id: 'ch1-002', chapterId: 1, type: 'judge', topics: ['补码'] },
  { id: 'ch2-001', chapterId: 2, type: 'multiple', topics: ['Cache'] },
] as Question[];

type LogEntry = StatsSource['answerLog'][number];

function log(questionId: string, chapterId: number, correct: boolean): LogEntry {
  return { questionId, chapterId, correct };
}

function source(
  entries: LogEntry[],
  mistakes: Record<string, unknown> = {},
  subjectiveViewed: Record<string, number> = {},
  fillSubmitted: Record<string, number> = {},
): StatsSource {
  return { answerLog: entries, mistakes, favorites: [], subjectiveViewed, fillSubmitted };
}

describe('stats.overview', () => {
  it('无数据时返回空概览且正确率为 null', () => {
    expect(overview(source([]), bank)).toEqual({
      uniqueDoneTotal: 0,
      attempts: 0,
      correctAttempts: 0,
      accuracy: null,
      mistakeCount: 0,
      favoriteCount: 0,
      objectiveTotal: 3,
      subjectiveTotal: 0,
      subjectiveViewedTotal: 0,
      fillTotal: 0,
      fillSubmittedTotal: 0,
    });
  });

  it('已做题数按不同题目去重，正确率按作答次数计算', () => {
    const state: StatsSource = {
      ...source(
        [
          log('ch1-001', 1, true),
          log('ch1-001', 1, false),
          log('ch1-002', 1, true),
          log('ch2-001', 2, false),
        ],
        { 'ch1-001': {}, 'ch2-001': {} },
      ),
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
      answerLog: [log('ch9-999', 9, true)],
      mistakes: { 'ch9-999': {} },
      favorites: ['ch9-999'],
      subjectiveViewed: { 'ch9-999': 1 },
      fillSubmitted: { 'ch9-999': 1 },
    };
    const result = overview(state, bank);
    expect(result.uniqueDoneTotal).toBe(0);
    expect(result.attempts).toBe(0);
    expect(result.mistakeCount).toBe(0);
    expect(result.favoriteCount).toBe(0);
    expect(result.subjectiveViewedTotal).toBe(0);
  });
});

describe('stats.chapterStats', () => {
  it('无作答时按题库返回各章题量，正确率为 null', () => {
    expect(chapterStats(source([]), bank)).toEqual([
      {
        chapterId: 1,
        total: 2,
        uniqueDone: 0,
        attempts: 0,
        correctAttempts: 0,
        accuracy: null,
        mistakeCount: 0,
        subjectiveTotal: 0,
        subjectiveViewed: 0,
        fillTotal: 0,
        fillSubmitted: 0,
      },
      {
        chapterId: 2,
        total: 1,
        uniqueDone: 0,
        attempts: 0,
        correctAttempts: 0,
        accuracy: null,
        mistakeCount: 0,
        subjectiveTotal: 0,
        subjectiveViewed: 0,
        fillTotal: 0,
        fillSubmitted: 0,
      },
    ]);
  });

  it('按章节聚合作答次数、去重已做题数、正确率与错题数', () => {
    const state = source(
      [
        log('ch1-001', 1, true),
        log('ch1-001', 1, false),
        log('ch1-002', 1, true),
        log('ch2-001', 2, false),
      ],
      { 'ch1-001': {}, 'ch2-001': {}, 'ch9-999': {} },
    );
    const rows = chapterStats(state, bank);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      chapterId: 1,
      total: 2,
      uniqueDone: 2,
      attempts: 3,
      correctAttempts: 2,
      mistakeCount: 1,
    });
    expect(rows[0].accuracy).toBeCloseTo(2 / 3);
    expect(rows[1]).toMatchObject({
      chapterId: 2,
      total: 1,
      uniqueDone: 1,
      attempts: 1,
      correctAttempts: 0,
      accuracy: 0,
      mistakeCount: 1,
    });
  });

  it('忽略题库中不存在的作答与错题', () => {
    const state = source([log('ch9-999', 9, true)], { 'ch9-999': {} });
    const rows = chapterStats(state, bank);
    expect(rows.every((row) => row.attempts === 0 && row.mistakeCount === 0)).toBe(true);
  });

  it('主观题看答案计入进度与看答案数，不计作答次数与正确率', () => {
    const mixedBank = [
      ...bank,
      { id: 'ch1-003', chapterId: 1, type: 'short', topics: ['简答'] },
      { id: 'ch2-002', chapterId: 2, type: 'calc', topics: ['计算'] },
      { id: 'ch2-003', chapterId: 2, type: 'short', topics: ['简答'] },
    ] as Question[];
    const state = source(
      [log('ch1-001', 1, true), log('ch1-003', 1, false)],
      { 'ch1-003': { wrongCount: 0, streak: 0, firstWrongAt: 1, lastWrongAt: 1, manual: true } },
      { 'ch1-003': 100, 'ch2-002': 200, 'ch9-999': 300 },
    );
    const rows = chapterStats(state, mixedBank);
    expect(rows[0]).toMatchObject({
      chapterId: 1,
      total: 3,
      uniqueDone: 2,
      attempts: 1,
      correctAttempts: 1,
      accuracy: 1,
      mistakeCount: 1,
      subjectiveTotal: 1,
      subjectiveViewed: 1,
      fillTotal: 0,
      fillSubmitted: 0,
    });
    expect(rows[1]).toMatchObject({
      chapterId: 2,
      total: 3,
      uniqueDone: 1,
      attempts: 0,
      correctAttempts: 0,
      accuracy: null,
      mistakeCount: 0,
      subjectiveTotal: 2,
      subjectiveViewed: 1,
      fillTotal: 0,
      fillSubmitted: 0,
    });
    expect(weakChapters(state, mixedBank)).toEqual([]);
    expect(topicStats(state, mixedBank)).toEqual([]);
  });

  it('填空题提交计入进度与填空进度，不计作答次数、正确率、知识点与薄弱判定', () => {
    const mixedBank = [
      ...bank,
      { id: 'ch1-004', chapterId: 1, type: 'fill', topics: ['填空'] },
    ] as Question[];
    const state = source(
      [log('ch1-001', 1, true), log('ch1-004', 1, false)],
      {},
      {},
      { 'ch1-004': 300, 'ch9-999': 400 },
    );
    const rows = chapterStats(state, mixedBank);
    expect(rows[0]).toMatchObject({
      chapterId: 1,
      total: 3,
      uniqueDone: 2,
      attempts: 1,
      correctAttempts: 1,
      accuracy: 1,
      fillTotal: 1,
      fillSubmitted: 1,
    });
    expect(rows[1]).toMatchObject({ chapterId: 2, fillTotal: 0, fillSubmitted: 0, attempts: 0 });
    expect(weakChapters(state, mixedBank)).toEqual([]);
    expect(topicStats(state, mixedBank)).toEqual([]);
  });
});

describe('stats.overview 主观题与填空口径', () => {
  const mixedBank = [
    ...bank,
    { id: 'ch1-003', chapterId: 1, type: 'short', topics: ['简答'] },
    { id: 'ch1-004', chapterId: 1, type: 'fill', topics: ['填空'] },
    { id: 'ch2-002', chapterId: 2, type: 'calc', topics: ['计算'] },
  ] as Question[];

  it('看答案与填空进度计入已做题数，正确率只按自动判分题作答记录计算', () => {
    const state: StatsSource = {
      answerLog: [log('ch1-001', 1, true), log('ch1-003', 1, false), log('ch1-004', 1, false)],
      mistakes: {
        'ch1-001': { wrongCount: 1, streak: 0, firstWrongAt: 1, lastWrongAt: 1 },
        'ch1-003': { wrongCount: 0, streak: 0, firstWrongAt: 1, lastWrongAt: 1, manual: true },
      },
      favorites: ['ch1-003'],
      subjectiveViewed: { 'ch1-003': 100, 'ch9-999': 200 },
      fillSubmitted: { 'ch1-004': 150, 'ch9-999': 250 },
    };
    const result = overview(state, mixedBank);
    expect(result.uniqueDoneTotal).toBe(3);
    expect(result.attempts).toBe(1);
    expect(result.correctAttempts).toBe(1);
    expect(result.accuracy).toBe(1);
    expect(result.mistakeCount).toBe(2);
    expect(result.favoriteCount).toBe(1);
    expect(result.objectiveTotal).toBe(4);
    expect(result.subjectiveTotal).toBe(2);
    expect(result.subjectiveViewedTotal).toBe(1);
    expect(result.fillTotal).toBe(1);
    expect(result.fillSubmittedTotal).toBe(1);
  });
});

describe('stats.weakChapters', () => {
  const weakBank = [
    { id: 'ch1-001', chapterId: 1, type: 'single', topics: ['A'] },
    { id: 'ch2-001', chapterId: 2, type: 'single', topics: ['B'] },
    { id: 'ch3-001', chapterId: 3, type: 'single', topics: ['C'] },
    { id: 'ch4-001', chapterId: 4, type: 'single', topics: ['D'] },
  ] as Question[];

  function repeated(questionId: string, chapterId: number, correctCount: number, wrongCount: number): LogEntry[] {
    return [
      ...Array.from({ length: correctCount }, () => log(questionId, chapterId, true)),
      ...Array.from({ length: wrongCount }, () => log(questionId, chapterId, false)),
    ];
  }

  it('仅作答次数 ≥ 5 且正确率 < 60% 的章节入选，并按正确率升序排列', () => {
    const state = source([
      ...repeated('ch1-001', 1, 2, 3),
      ...repeated('ch2-001', 2, 3, 2),
      ...repeated('ch3-001', 3, 0, 4),
      ...repeated('ch4-001', 4, 1, 4),
    ]);
    const weak = weakChapters(state, weakBank);
    expect(weak.map((row) => row.chapterId)).toEqual([4, 1]);
    expect(weak[0].accuracy).toBeCloseTo(0.2);
    expect(weak[1].accuracy).toBeCloseTo(0.4);
  });

  it('边界值：作答 5 次且正确率恰好 60% 不算薄弱，作答 4 次正确率 0% 也不算薄弱', () => {
    const state = source([...repeated('ch2-001', 2, 3, 2), ...repeated('ch3-001', 3, 0, 4)]);
    expect(weakChapters(state, weakBank)).toEqual([]);
    expect(WEAK_MIN_ATTEMPTS).toBe(5);
    expect(WEAK_ACCURACY_THRESHOLD).toBe(0.6);
  });
});

describe('stats.latestPractice', () => {
  const mixedBank = [
    ...bank,
    { id: 'ch1-003', chapterId: 1, type: 'short', topics: ['简答'] },
    { id: 'ch2-002', chapterId: 2, type: 'fill', topics: ['填空'] },
  ] as Question[];

  it('无记录时返回 null', () => {
    expect(latestPractice({ answerLog: [], subjectiveViewed: {}, fillSubmitted: {} }, mixedBank)).toBeNull();
  });

  it('取作答、填空提交与看答案中时间最新的一条', () => {
    const source = {
      answerLog: [
        { questionId: 'ch1-001', ts: 100 },
        { questionId: 'ch2-001', ts: 300 },
        { questionId: 'ch1-002', ts: 200 },
      ],
      subjectiveViewed: { 'ch1-003': 250 },
      fillSubmitted: {},
    };
    expect(latestPractice(source, mixedBank)).toEqual({
      questionId: 'ch2-001',
      chapterId: 2,
      kind: 'objective',
      ts: 300,
    });
    expect(latestPractice({ ...source, fillSubmitted: { 'ch2-002': 350 } }, mixedBank)).toEqual({
      questionId: 'ch2-002',
      chapterId: 2,
      kind: 'objective',
      ts: 350,
    });
    expect(
      latestPractice({ ...source, subjectiveViewed: { 'ch1-003': 400 } }, mixedBank),
    ).toEqual({ questionId: 'ch1-003', chapterId: 1, kind: 'subjective', ts: 400 });
  });

  it('忽略题库中不存在或题型不匹配的记录', () => {
    const source = {
      answerLog: [
        { questionId: 'ch9-999', ts: 900 },
        { questionId: 'ch1-003', ts: 800 },
        { questionId: 'ch1-001', ts: 100 },
      ],
      subjectiveViewed: { 'ch1-001': 950, 'ch9-999': 999 },
      fillSubmitted: { 'ch1-001': 950, 'ch2-002': 50, 'ch9-999': 999 },
    };
    expect(latestPractice(source, mixedBank)).toEqual({
      questionId: 'ch1-001',
      chapterId: 1,
      kind: 'objective',
      ts: 100,
    });
  });
});

describe('stats.topicStats', () => {
  it('一题多知识点分别计入，过滤作答不足 3 次的知识点', () => {
    const state = source([
      log('ch1-001', 1, false),
      log('ch1-001', 1, false),
      log('ch1-001', 1, true),
      log('ch1-002', 1, false),
      log('ch1-002', 1, true),
      log('ch1-002', 1, true),
      log('ch2-001', 2, false),
      log('ch2-001', 2, false),
    ]);
    expect(topicStats(state, bank)).toEqual([
      { topic: '补码', chapterId: 1, attempts: 6, correctAttempts: 3, wrongCount: 3, accuracy: 0.5 },
      { topic: '溢出', chapterId: 1, attempts: 3, correctAttempts: 1, wrongCount: 2, accuracy: 1 / 3 },
    ]);
  });

  it('按错误次数降序取前 10 个，错误次数相同则正确率低者靠前', () => {
    const syntheticBank = Array.from({ length: 12 }, (_, index) => ({
      id: `q${index}`,
      chapterId: 1,
      type: 'single',
      topics: [`T${index}`],
    })) as Question[];
    const entries: LogEntry[] = [];
    syntheticBank.forEach((question, index) => {
      const attempts = 12;
      for (let i = 0; i < attempts; i += 1) {
        entries.push(log(question.id, 1, i >= index));
      }
    });
    const result = topicStats(source(entries), syntheticBank);
    expect(result).toHaveLength(10);
    expect(result[0].topic).toBe('T11');
    expect(result[0].wrongCount).toBe(11);
    expect(result[9].topic).toBe('T2');
    expect(result.map((row) => row.topic)).not.toContain('T1');
    expect(result.map((row) => row.topic)).not.toContain('T0');

    const tieBank = [
      { id: 'tie-a', chapterId: 1, type: 'single', topics: ['错误多但正确率稍高'] },
      { id: 'tie-b', chapterId: 1, type: 'single', topics: ['错误相同但正确率更低'] },
    ] as Question[];
    const tieState = source([
      log('tie-a', 1, true),
      log('tie-a', 1, true),
      log('tie-a', 1, true),
      log('tie-a', 1, true),
      log('tie-a', 1, false),
      log('tie-a', 1, false),
      log('tie-b', 1, true),
      log('tie-b', 1, false),
      log('tie-b', 1, false),
    ]);
    const tieResult = topicStats(tieState, tieBank);
    expect(tieResult.map((row) => row.topic)).toEqual(['错误相同但正确率更低', '错误多但正确率稍高']);
  });
});

describe('stats.dailyActivity', () => {
  it('按本地日期聚合最近 N 天自动判分题作答，忽略填空题与未知题', () => {
    const now = new Date(2026, 2, 10, 12, 0, 0).getTime();
    const day = (offset: number, hour = 10) => new Date(2026, 2, 10 - offset, hour, 0, 0).getTime();
    const result = dailyActivity(
      {
        answerLog: [
          { questionId: 'ch1-001', correct: true, ts: day(0) },
          { questionId: 'ch1-002', correct: false, ts: day(0, 11) },
          { questionId: 'ch1-001', correct: true, ts: day(2) },
          { questionId: 'ch1-003', correct: false, ts: day(1) },
          { questionId: 'ch9-999', correct: true, ts: day(1) },
          { questionId: 'ch1-001', correct: true, ts: day(8) },
        ],
      },
      bank,
      3,
      now,
    );
    expect(result).toEqual([
      { date: '2026-03-08', label: '3/8', attempts: 1, correctAttempts: 1, accuracy: 1 },
      { date: '2026-03-09', label: '3/9', attempts: 0, correctAttempts: 0, accuracy: null },
      { date: '2026-03-10', label: '3/10', attempts: 2, correctAttempts: 1, accuracy: 0.5 },
    ]);
  });
});

describe('stats.typeStats', () => {
  it('按题库中存在的自动判分题型统计作答次数与正确率', () => {
    const state = source([
      log('ch1-001', 1, true),
      log('ch1-001', 1, false),
      log('ch1-002', 1, true),
      log('ch2-001', 2, false),
    ]);
    expect(typeStats(state, bank)).toEqual([
      { type: 'single', attempts: 2, correctAttempts: 1, accuracy: 0.5 },
      { type: 'multiple', attempts: 1, correctAttempts: 0, accuracy: 0 },
      { type: 'judge', attempts: 1, correctAttempts: 1, accuracy: 1 },
    ]);
  });

  it('题型暂无作答时正确率为 null', () => {
    expect(typeStats(source([]), bank)).toEqual([
      { type: 'single', attempts: 0, correctAttempts: 0, accuracy: null },
      { type: 'multiple', attempts: 0, correctAttempts: 0, accuracy: null },
      { type: 'judge', attempts: 0, correctAttempts: 0, accuracy: null },
    ]);
  });
});
