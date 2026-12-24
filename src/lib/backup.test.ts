import { describe, expect, it } from 'vitest';
import type { PersistedState } from '../store/useAppStore';
import { BACKUP_VERSION, buildBackup, parseBackup, serializeBackup } from './backup';

const sample: PersistedState = {
  version: 3,
  answerLog: [
    { questionId: 'ch1-001', chapterId: 1, correct: true, source: 'practice', ts: 1700000000000 },
    { questionId: 'ch2-001', chapterId: 2, correct: false, source: 'exam', ts: 1700000001000 },
  ],
  mistakes: {
    'ch2-001': { wrongCount: 2, streak: 1, firstWrongAt: 1700000001000, lastWrongAt: 1700000002000 },
    'ch2-061': { wrongCount: 0, streak: 0, firstWrongAt: 1700000003000, lastWrongAt: 1700000003000, manual: true },
  },
  favorites: ['ch1-001', 'ch2-061'],
  subjectiveViewed: { 'ch2-061': 1700000004000 },
  fillSubmitted: { 'ch1-028': 1700000004500 },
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
  settings: {},
};

describe('backup', () => {
  it('导出再导入可完整还原学习数据', () => {
    const text = serializeBackup(sample);
    expect(parseBackup(text)).toEqual(sample);
    expect(buildBackup(sample)).toEqual(sample);
    expect(JSON.parse(text).version).toBe(BACKUP_VERSION);
    expect(BACKUP_VERSION).toBe(3);
  });

  it('接受空的学习数据', () => {
    const empty: PersistedState = {
      version: 3,
      answerLog: [],
      mistakes: {},
      favorites: [],
      subjectiveViewed: {},
      fillSubmitted: {},
      activeExam: null,
      examRecords: [],
      settings: {},
    };
    expect(parseBackup(serializeBackup(empty))).toEqual(empty);
  });

  it('兼容导入 v2 备份：升级为 v3 并补空的填空对照记录', () => {
    const v2 = JSON.parse(serializeBackup(sample)) as Record<string, unknown>;
    delete v2.fillSubmitted;
    v2.version = 2;
    const parsed = parseBackup(JSON.stringify(v2));
    expect(parsed).toEqual({
      ...sample,
      fillSubmitted: {},
    });
  });

  it('兼容导入 v1 备份：升级为 v3 并补空的主观题与填空记录', () => {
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
      version: 3,
      answerLog: v1.answerLog,
      mistakes: v1.mistakes,
      favorites: v1.favorites,
      subjectiveViewed: {},
      fillSubmitted: {},
      activeExam: null,
      examRecords: [],
      settings: {},
    });
  });

  it('拒绝非法 JSON 并给出中文提示', () => {
    expect(() => parseBackup('not json')).toThrow('文件不是有效的 JSON');
    expect(() => parseBackup('')).toThrow('文件不是有效的 JSON');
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
    expect(() => parseBackup(JSON.stringify({ ...base, version: 3, fillSubmitted: undefined }))).toThrow(
      '数据结构不符合备份格式',
    );
  });
});
