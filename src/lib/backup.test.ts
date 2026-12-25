import { describe, expect, it } from 'vitest';
import type { PersistedState } from '../store/useAppStore';
import { BACKUP_MAX_BYTES, BACKUP_VERSION, buildBackup, parseBackup, serializeBackup } from './backup';

const DEFAULT_SETTINGS = { dailyGoal: 20, leaderboardOptIn: false, leaderboardNickname: '' } as const;

const sample: PersistedState = {
  version: 7,
  answerLog: [
    { questionId: 'ch1-001', chapterId: 1, correct: true, source: 'practice', ts: 1700000000000 },
    { questionId: 'ch2-001', chapterId: 2, correct: false, source: 'exam', ts: 1700000001000 },
  ],
  mistakes: {
    'ch2-001': {
      wrongCount: 2,
      streak: 1,
      firstWrongAt: 1700000001000,
      lastWrongAt: 1700000002000,
      reason: 'calculate',
      note: '补码加法忘记进位',
    },
    'ch2-061': { wrongCount: 0, streak: 0, firstWrongAt: 1700000003000, lastWrongAt: 1700000003000, manual: true },
  },
  favorites: ['ch1-001', 'ch2-061'],
  subjectiveViewed: { 'ch2-061': 1700000004000 },
  fillSubmitted: { 'ch1-028': 1700000004500 },
  activePractice: {
    chapterId: 1,
    order: 'sequential',
    typeFilter: 'all',
    questionIds: ['ch1-001', 'ch1-002', 'ch1-003'],
    index: 1,
    phase: 'running',
    attempts: { 'ch1-001': { userAnswer: 'A', correct: true } },
    viewedIds: {},
    selfMastered: {},
    startedAt: 1700000004600,
    updatedAt: 1700000004700,
  },
  activeRetry: {
    kind: 'mistake-retry',
    chapterId: null,
    questionIds: ['ch2-001', 'ch2-061'],
    index: 1,
    phase: 'running',
    attempts: { 'ch2-001': { userAnswer: 'B', correct: false } },
    viewedIds: { 'ch2-061': true },
    selfMastered: {},
    startedAt: 1700000004800,
    updatedAt: 1700000004900,
  },
  activeExam: {
    id: 'exam-active',
    chapterIds: [1, 2],
    questionIds: ['ch1-001', 'ch2-001'],
    durationSec: 1800,
    startedAt: 1700000000000,
    answers: { 'ch1-001': 'D', 'ch2-001': ['A', 'C'], 'ch1-003': true },
    marked: ['ch2-001'],
    status: 'active',
  },
  examRecords: [
    {
      id: 'exam-done',
      submittedAt: 1700000005000,
      durationSec: 1800,
      usedSec: 321,
      chapterIds: [2],
      questionIds: ['ch2-001'],
      answers: { 'ch2-001': 'B' },
      results: [
        { questionId: 'ch2-001', correct: false, userAnswer: 'B' },
        { questionId: 'ch2-002', correct: false, userAnswer: null },
      ],
      correctCount: 0,
      totalCount: 2,
    },
  ],
  settings: { dailyGoal: 30, leaderboardOptIn: true, leaderboardNickname: '小明' },
};

const mistakesWithoutMeta = {
  'ch2-001': { wrongCount: 2, streak: 1, firstWrongAt: 1700000001000, lastWrongAt: 1700000002000 },
  'ch2-061': { wrongCount: 0, streak: 0, firstWrongAt: 1700000003000, lastWrongAt: 1700000003000, manual: true },
} as const;

function legacyBackup(version: number): Record<string, unknown> {
  const copy = JSON.parse(serializeBackup(sample)) as Record<string, unknown>;
  copy.version = version;
  copy.mistakes = mistakesWithoutMeta;
  if (version <= 5) copy.settings = {};
  return copy;
}

describe('backup', () => {
  it('导出再导入可完整还原学习数据（含错题原因与笔记）', () => {
    const text = serializeBackup(sample);
    expect(parseBackup(text)).toEqual(sample);
    expect(buildBackup(sample)).toEqual(sample);
    expect(JSON.parse(text).version).toBe(BACKUP_VERSION);
    expect(BACKUP_VERSION).toBe(7);
  });

  it('接受空的学习数据', () => {
    const empty: PersistedState = {
      version: 7,
      answerLog: [],
      mistakes: {},
      favorites: [],
      subjectiveViewed: {},
      fillSubmitted: {},
      activePractice: null,
      activeRetry: null,
      activeExam: null,
      examRecords: [],
      settings: { dailyGoal: 20, leaderboardOptIn: false, leaderboardNickname: '' },
    };
    expect(parseBackup(serializeBackup(empty))).toEqual(empty);
  });

  it('支持 v7 的今日复习 / 薄弱章专项会话与 filterKey', () => {
    const reviewState: PersistedState = {
      ...sample,
      activeRetry: {
        kind: 'daily-review',
        chapterId: null,
        filterKey: '2026-12-25',
        questionIds: ['ch1-001', 'ch2-001'],
        index: 0,
        phase: 'running',
        attempts: {},
        viewedIds: {},
        selfMastered: {},
        startedAt: 1700000004800,
        updatedAt: 1700000004900,
      },
    };
    expect(parseBackup(serializeBackup(reviewState))).toEqual(reviewState);
    const weakState: PersistedState = {
      ...reviewState,
      activeRetry: { ...reviewState.activeRetry!, kind: 'weak-review', filterKey: 'weak' },
    };
    expect(parseBackup(serializeBackup(weakState))).toEqual(weakState);
  });

  it('兼容导入 v6 备份：升级为 v7 并保留设置与旧错题', () => {
    const v6 = legacyBackup(6);
    const parsed = parseBackup(JSON.stringify(v6));
    expect(parsed).toEqual({
      ...sample,
      mistakes: mistakesWithoutMeta,
      settings: sample.settings,
    });
  });

  it('兼容导入 v5 备份：升级为 v7 并补默认激励设置', () => {
    const parsed = parseBackup(JSON.stringify(legacyBackup(5)));
    expect(parsed).toEqual({
      ...sample,
      mistakes: mistakesWithoutMeta,
      settings: DEFAULT_SETTINGS,
    });
  });

  it('兼容导入 v4 备份：升级为 v7 并补空的进行中重练', () => {
    const v4 = legacyBackup(4);
    delete v4.activeRetry;
    const parsed = parseBackup(JSON.stringify(v4));
    expect(parsed).toEqual({
      ...sample,
      mistakes: mistakesWithoutMeta,
      activeRetry: null,
      settings: DEFAULT_SETTINGS,
    });
  });

  it('兼容导入 v3 备份：升级为 v7 并补空的进行中练习与重练', () => {
    const v3 = legacyBackup(3);
    delete v3.activePractice;
    delete v3.activeRetry;
    const parsed = parseBackup(JSON.stringify(v3));
    expect(parsed).toEqual({
      ...sample,
      mistakes: mistakesWithoutMeta,
      activePractice: null,
      activeRetry: null,
      settings: DEFAULT_SETTINGS,
    });
  });

  it('兼容导入 v2 备份：升级为 v7 并补空的填空对照、进行中练习与重练', () => {
    const v2 = legacyBackup(2);
    delete v2.fillSubmitted;
    delete v2.activePractice;
    delete v2.activeRetry;
    const parsed = parseBackup(JSON.stringify(v2));
    expect(parsed).toEqual({
      ...sample,
      mistakes: mistakesWithoutMeta,
      fillSubmitted: {},
      activePractice: null,
      activeRetry: null,
      settings: DEFAULT_SETTINGS,
    });
  });

  it('兼容导入 v1 备份：升级为 v7 并补空的主观题、填空、进行中练习与重练记录', () => {
    const v1 = {
      version: 1,
      answerLog: [{ questionId: 'ch1-001', chapterId: 1, correct: true, source: 'practice', ts: 1 }],
      mistakes: { 'ch2-001': { wrongCount: 2, streak: 1, firstWrongAt: 1, lastWrongAt: 2 } },
      favorites: ['ch1-001'],
      activeExam: null,
      examRecords: [],
      settings: {},
    };
    const parsed = parseBackup(JSON.stringify(v1));
    expect(parsed).toEqual({
      version: 7,
      answerLog: v1.answerLog,
      mistakes: v1.mistakes,
      favorites: v1.favorites,
      subjectiveViewed: {},
      fillSubmitted: {},
      activePractice: null,
      activeRetry: null,
      activeExam: null,
      examRecords: [],
      settings: DEFAULT_SETTINGS,
    });
  });

  it('拒绝非法 JSON 并给出中文提示', () => {
    expect(() => parseBackup('not json')).toThrow('文件不是有效的 JSON');
    expect(() => parseBackup('')).toThrow('文件不是有效的 JSON');
  });

  it('拒绝过大的备份文件与超限集合', () => {
    expect(() => parseBackup('x'.repeat(BACKUP_MAX_BYTES + 1))).toThrow('备份文件过大（最大 2 MB）');
    expect(() => parseBackup('数'.repeat(Math.ceil(BACKUP_MAX_BYTES / 2)))).toThrow('备份文件过大（最大 2 MB）');
    const base = JSON.parse(serializeBackup(sample)) as Record<string, unknown>;
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          favorites: Array.from({ length: 1001 }, (_, index) => `ch1-${index}`),
        }),
      ),
    ).toThrow('备份数据过多（favorites 最多 1000 条）');
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          answerLog: Array.from({ length: 5001 }, () => sample.answerLog[0]),
        }),
      ),
    ).toThrow('备份数据过多（answerLog 最多 5000 条）');
  });

  it('拒绝版本不符、字段缺失或结构错误的备份', () => {
    const base = JSON.parse(serializeBackup(sample)) as Record<string, unknown>;
    expect(() => parseBackup(JSON.stringify({ ...base, version: BACKUP_VERSION + 1 }))).toThrow(
      '数据结构不符合备份格式（version）',
    );
    expect(() => parseBackup(JSON.stringify({ ...base, favorites: undefined }))).toThrow(
      '数据结构不符合备份格式（favorites）',
    );
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          answerLog: [{ questionId: 'ch1-001', chapterId: 1, correct: true, source: 'unknown', ts: 1 }],
        }),
      ),
    ).toThrow('数据结构不符合备份格式（answerLog.0.source）');
    expect(() => parseBackup(JSON.stringify({ ...base, extra: true }))).toThrow('数据结构不符合备份格式');
    expect(() => parseBackup(JSON.stringify({ ...base, settings: { apiKey: 'x' } }))).toThrow(
      '数据结构不符合备份格式',
    );
    expect(() =>
      parseBackup(JSON.stringify({ ...base, settings: { ...sample.settings, dailyGoal: 25 } })),
    ).toThrow('数据结构不符合备份格式');
    expect(() =>
      parseBackup(JSON.stringify({ ...base, settings: { ...sample.settings, leaderboardNickname: 'x'.repeat(13) } })),
    ).toThrow('数据结构不符合备份格式');
    expect(() => parseBackup(JSON.stringify({ ...base, fillSubmitted: undefined }))).toThrow(
      '数据结构不符合备份格式',
    );
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          activePractice: { ...(base.activePractice as Record<string, unknown>), phase: 'paused' },
        }),
      ),
    ).toThrow('数据结构不符合备份格式');
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          activeRetry: { ...(base.activeRetry as Record<string, unknown>), kind: 'practice' },
        }),
      ),
    ).toThrow('数据结构不符合备份格式');
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          mistakes: { 'ch2-001': { ...sample.mistakes['ch2-001'], reason: 'lazy' } },
        }),
      ),
    ).toThrow('数据结构不符合备份格式');
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          mistakes: { 'ch2-001': { ...sample.mistakes['ch2-001'], note: 'x'.repeat(201) } },
        }),
      ),
    ).toThrow('数据结构不符合备份格式');
  });
});
