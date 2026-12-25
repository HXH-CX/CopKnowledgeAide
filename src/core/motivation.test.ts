import { describe, expect, it } from 'vitest';
import type { Question } from '../content/schema';
import {
  achievementSummary,
  achievements,
  buildLeaderboardReport,
  checkLeaderboardNickname,
  dailyGoalProgress,
  effectiveDailyCounts,
  streakStats,
  weeklyProgress,
  type MotivationSource,
} from './motivation';

function objective(id: string, chapterId: number, overrides: Partial<Question> = {}): Question {
  return {
    id,
    chapterId,
    type: 'single',
    difficulty: 'basic',
    topics: ['测试'],
    stem: '题干',
    options: [
      { key: 'A', text: '甲' },
      { key: 'B', text: '乙' },
    ],
    answer: 'A',
    answerDisplay: 'A',
    steps: ['步骤'],
    ...overrides,
  };
}

function fill(id: string, chapterId: number): Question {
  return {
    id,
    chapterId,
    type: 'fill',
    difficulty: 'basic',
    topics: ['测试'],
    stem: '填空',
    acceptedAnswers: ['1'],
    answerDisplay: '1',
    steps: ['步骤'],
  };
}

function subjective(id: string, chapterId: number): Question {
  return {
    id,
    chapterId,
    type: 'short',
    difficulty: 'basic',
    topics: ['测试'],
    stem: '简答',
    referenceAnswer: '答案',
    steps: [],
  };
}

const BANK: Question[] = [
  objective('ch1-001', 1),
  objective('ch1-002', 1, { difficulty: 'challenge' }),
  fill('ch1-003', 1),
  subjective('ch1-004', 1),
  objective('ch2-001', 2, { type: 'judge', answer: true, answerDisplay: '正确', options: undefined }),
];

function source(overrides: Partial<MotivationSource> = {}): MotivationSource {
  return {
    answerLog: [],
    mistakes: {},
    favorites: [],
    subjectiveViewed: {},
    fillSubmitted: {},
    examRecords: [],
    ...overrides,
  };
}

function at(day: string, hour = 12): number {
  const [year, month, date] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date, hour - 8, 0, 0);
}

describe('motivation：每日有效刷题与打卡', () => {
  it('按北京时间自然日去重统计自动判分、填空与主观题', () => {
    const state = source({
      answerLog: [
        { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-25', 10) },
        { questionId: 'ch1-001', chapterId: 1, correct: false, ts: at('2026-12-25', 11) },
        { questionId: 'ch1-002', chapterId: 1, correct: true, ts: Date.parse('2026-12-25T15:59:00Z') },
        { questionId: 'ch1-002', chapterId: 1, correct: true, ts: Date.parse('2026-12-25T16:01:00Z') },
        { questionId: 'unknown', chapterId: 1, correct: true, ts: at('2026-12-25', 12) },
        { questionId: 'ch1-003', chapterId: 1, correct: true, ts: at('2026-12-25', 12) },
      ],
      fillSubmitted: { 'ch1-003': at('2026-12-25', 13), 'ch1-001': at('2026-12-25', 13) },
      subjectiveViewed: { 'ch1-004': at('2026-12-26', 9), 'ch1-003': at('2026-12-26', 9) },
    });
    const counts = effectiveDailyCounts(state, BANK);
    expect(counts.get('2026-12-25')).toBe(3);
    expect(counts.get('2026-12-26')).toBe(2);
    expect(counts.size).toBe(2);
  });

  it('每日目标进度与近 7 天打卡，非法目标回退为默认 20', () => {
    const state = source({
      answerLog: [
        { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-24', 9) },
        { questionId: 'ch1-002', chapterId: 1, correct: true, ts: at('2026-12-24', 10) },
        { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-25', 9) },
        { questionId: 'ch1-002', chapterId: 1, correct: true, ts: at('2026-12-25', 10) },
        { questionId: 'ch2-001', chapterId: 2, correct: true, ts: at('2026-12-25', 11) },
      ],
    });
    const progress = dailyGoalProgress(state, BANK, 10, at('2026-12-25', 18));
    expect(progress).toMatchObject({
      today: '2026-12-25',
      todayCount: 3,
      goal: 10,
      percent: 30,
      met: false,
      remaining: 7,
    });
    expect(progress.recent).toHaveLength(7);
    expect(progress.recent[6]).toMatchObject({ date: '2026-12-25', label: '12/25', count: 3, met: false, isToday: true });
    expect(progress.recent[5]).toMatchObject({ date: '2026-12-24', count: 2, met: false, isToday: false });
    expect(progress.recent[0]).toMatchObject({ date: '2026-12-19', count: 0 });

    const met = dailyGoalProgress(state, BANK, 20, at('2026-12-24', 18));
    expect(met).toMatchObject({ goal: 20, todayCount: 2, met: false, remaining: 18 });
    const fallback = dailyGoalProgress(state, BANK, 25, at('2026-12-24', 18));
    expect(fallback.goal).toBe(20);
    expect(dailyGoalProgress(state, BANK, 10, at('2026-12-25', 18)).todayCount).toBe(3);
  });

  it('连续打卡：今日已练或昨日已练均可延续，最长连续独立统计', () => {
    const entries = [
      { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-20', 9) },
      { questionId: 'ch1-002', chapterId: 1, correct: true, ts: at('2026-12-21', 9) },
      { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-23', 9) },
      { questionId: 'ch1-002', chapterId: 1, correct: true, ts: at('2026-12-24', 9) },
    ];
    const continuing = source({ answerLog: entries });
    expect(streakStats(continuing, BANK, at('2026-12-25', 8))).toEqual({
      current: 2,
      longest: 2,
      practicedToday: false,
      activeDays: 4,
    });
    expect(streakStats(continuing, BANK, at('2026-12-26', 8))).toMatchObject({ current: 0, longest: 2 });
    const withToday = source({
      answerLog: [...entries, { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-25', 9) }],
    });
    expect(streakStats(withToday, BANK, at('2026-12-25', 20))).toEqual({
      current: 3,
      longest: 3,
      practicedToday: true,
      activeDays: 5,
    });
  });
});

describe('motivation：每周成绩与上报载荷', () => {
  it('按北京时间周一至周日累计，单日上限 100、周上限 700', () => {
    const bigBank = Array.from({ length: 110 }, (_, index) =>
      objective(`ch1-${String(index + 1).padStart(3, '0')}`, 1),
    );
    const monday = at('2026-12-21', 9);
    const answerLog = [
      ...bigBank.map((question) => ({ questionId: question.id, chapterId: 1, correct: true, ts: monday })),
      { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-23', 9) },
      { questionId: 'ch1-002', chapterId: 1, correct: true, ts: at('2026-12-23', 10) },
    ];
    const state = source({ answerLog });
    const weekly = weeklyProgress(state, bigBank, at('2026-12-25', 12));
    expect(weekly.weekStart).toBe('2026-12-21');
    expect(weekly.weekEnd).toBe('2026-12-27');
    expect(weekly.days.map((day) => day.label)).toEqual(['周一', '周二', '周三', '周四', '周五', '周六', '周日']);
    expect(weekly.days[0]).toMatchObject({ date: '2026-12-21', count: 110, capped: 100 });
    expect(weekly.days[2]).toMatchObject({ date: '2026-12-23', count: 2, capped: 2 });
    expect(weekly.days[4]).toMatchObject({ date: '2026-12-25', isToday: true });
    expect(weekly.score).toBe(102);
    expect(weekly.activeDays).toBe(2);
    expect(buildLeaderboardReport(state, bigBank, at('2026-12-25', 12))).toEqual({ score: 102, days: 2, streakDays: 0 });

    const streakState = source({
      answerLog: [
        { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-23', 9) },
        { questionId: 'ch1-002', chapterId: 1, correct: true, ts: at('2026-12-24', 9) },
        { questionId: 'ch1-003', chapterId: 1, correct: true, ts: at('2026-12-25', 9) },
      ],
    });
    expect(buildLeaderboardReport(streakState, bigBank, at('2026-12-25', 12))).toEqual({ score: 3, days: 3, streakDays: 3 });
  });
});

describe('motivation：成就（纯派生、不落盘）', () => {
  it('空数据时全部未解锁且进度为 0', () => {
    const list = achievements(source(), BANK, at('2026-12-25'));
    expect(list).toHaveLength(17);
    expect(list.every((item) => !item.unlocked && item.progress === 0)).toBe(true);
    expect(achievementSummary(list)).toEqual({ unlocked: 0, total: 17 });
  });

  it('根据作答、打卡、收藏、填空与模考数据解锁对应成就', () => {
    const bank: Question[] = [];
    for (let index = 1; index <= 4; index += 1) {
      bank.push(objective(`ch1-${String(index).padStart(3, '0')}`, 1));
    }
    for (let index = 5; index <= 9; index += 1) {
      bank.push(objective(`ch1-${String(index).padStart(3, '0')}`, 1, { difficulty: 'challenge' }));
    }
    const ch2: Question[] = [];
    for (let index = 1; index <= 9; index += 1) ch2.push(fill(`ch2-${String(index).padStart(3, '0')}`, 2));
    ch2.push(fill('ch2-010', 2));
    ch2.push(objective('ch2-011', 2));
    bank.push(...ch2);
    // 共 21 题：第一章 9 题（5 道挑战），第二章 11 题（10 道填空）

    const day = '2026-12-25';
    const answerLog = [
      ...ch2
        .filter((question) => question.type !== 'fill')
        .map((question) => ({ questionId: question.id, chapterId: 2, correct: true, ts: at(day, 8) })),
      ...bank.map((question) => ({ questionId: question.id, chapterId: question.chapterId, correct: true, ts: at(day, 9) })),
      { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-23', 9) },
      { questionId: 'ch1-001', chapterId: 1, correct: true, ts: at('2026-12-24', 9) },
      { questionId: 'ch1-001', chapterId: 1, correct: false, ts: at('2026-12-24', 10) },
    ];
    const fillSubmitted = Object.fromEntries(
      bank.filter((question) => question.type === 'fill').map((question, index) => [question.id, at(day, 10 + index)]),
    );
    const state = source({
      answerLog,
      fillSubmitted,
      favorites: bank.slice(0, 5).map((question) => question.id),
      examRecords: [{ id: 'e1' }, { id: 'e2' }, { id: 'e3' }],
    });
    const list = achievements(state, bank, at(day, 20));
    const unlocked = new Set(list.filter((item) => item.unlocked).map((item) => item.id));
    expect(unlocked).toEqual(
      new Set([
        'first-step',
        'full-bank',
        'streak-3',
        'daily-20',
        'chapter-master',
        'all-chapters',
        'challenge-5',
        'fill-10',
        'favorites-5',
        'exam-3',
      ]),
    );
    expect(achievementSummary(list)).toEqual({ unlocked: 10, total: 17 });
    expect(list.find((item) => item.id === 'fifty')).toMatchObject({ current: 20, target: 50, progress: 0.4, unlocked: false });
    expect(list.find((item) => item.id === 'hundred-correct')).toMatchObject({ current: 13, unlocked: false });
    expect(list.find((item) => item.id === 'streak-7')).toMatchObject({ current: 3, target: 7, unlocked: false });
    expect(list.find((item) => item.id === 'chapter-master')).toMatchObject({ current: 100, target: 100, unit: '%', unlocked: true });
  });

  it('稳扎稳打需同时满足作答次数与正确率门槛', () => {
    const entries = Array.from({ length: 100 }, (_, index) => ({
      questionId: index < 79 ? 'ch1-001' : 'ch1-002',
      chapterId: 1,
      correct: index < 79,
      ts: at('2026-12-25', 9),
    }));
    const almost = achievements(source({ answerLog: entries }), BANK, at('2026-12-25', 20))
      .find((item) => item.id === 'sharp-shooter');
    expect(almost).toMatchObject({ current: 100, target: 100, unlocked: false });
    const almostList = achievements(source({ answerLog: entries }), BANK, at('2026-12-25', 20));
    expect(almostList.find((item) => item.id === 'hundred-correct')?.unlocked).toBe(false);

    const passed = achievements(
      source({ answerLog: entries.map((entry, index) => (index === 79 ? { ...entry, correct: true } : entry)) }),
      BANK,
      at('2026-12-25', 20),
    ).find((item) => item.id === 'sharp-shooter');
    expect(passed).toMatchObject({ current: 100, target: 100, unlocked: true, progress: 1 });
    const passedList = achievements(
      source({ answerLog: entries.map((entry, index) => (index === 79 ? { ...entry, correct: true } : entry)) }),
      BANK,
      at('2026-12-25', 20),
    );
    expect(passedList.find((item) => item.id === 'hundred-correct')?.unlocked).toBe(false);

    const allCorrect = Array.from({ length: 100 }, () => ({
      questionId: 'ch1-001',
      chapterId: 1,
      correct: true,
      ts: at('2026-12-25', 9),
    }));
    const perfect = achievements(source({ answerLog: allCorrect }), BANK, at('2026-12-25', 20));
    expect(perfect.find((item) => item.id === 'hundred-correct')).toMatchObject({ current: 100, target: 100, unlocked: true });
    expect(perfect.find((item) => item.id === 'sharp-shooter')).toMatchObject({ unlocked: true });
  });
});

describe('motivation：昵称预检（与后端共享规则一致）', () => {
  it('接受正常昵称并规范化空白，拦截过短过长、纯符号与广告联系方式', () => {
    expect(checkLeaderboardNickname('  小明  ')).toEqual({ ok: true, text: '小明' });
    expect(checkLeaderboardNickname('匿名同学#a1b2')).toEqual({ ok: true, text: '匿名同学#a1b2' });
    expect(checkLeaderboardNickname('小')).toMatchObject({ ok: false });
    expect(checkLeaderboardNickname('小明小明小明小明小明小明小明')).toMatchObject({ ok: false });
    expect(checkLeaderboardNickname('😀😀')).toMatchObject({ ok: false });
    const blocked = checkLeaderboardNickname('加微信abc');
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.message).not.toContain('加微信abc');
  });
});
