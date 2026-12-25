import { z } from 'zod';
import { MISTAKE_NOTE_MAX, MISTAKE_REASON_VALUES } from '../core/mistakeBook';
import { DEFAULT_SETTINGS, type PersistedState } from '../store/useAppStore';

export const BACKUP_VERSION = 7;
export const BACKUP_MAX_BYTES = 2 * 1024 * 1024;

const BACKUP_COLLECTION_LIMITS: Record<string, number> = {
  answerLog: 5000,
  mistakes: 1000,
  favorites: 1000,
  subjectiveViewed: 1000,
  fillSubmitted: 1000,
  examRecords: 1000,
};

const settingsSchema = z
  .object({
    dailyGoal: z.union([z.literal(10), z.literal(20), z.literal(30), z.literal(50)]),
    leaderboardOptIn: z.boolean(),
    leaderboardNickname: z.string().max(12),
  })
  .strict();

const userAnswerSchema = z.union([z.string(), z.array(z.string()), z.boolean()]);

const answerLogEntrySchema = z
  .object({
    questionId: z.string().min(1),
    chapterId: z.number().int().min(1).max(8),
    correct: z.boolean(),
    source: z.enum(['practice', 'exam', 'mistake-retry', 'favorite-retry']),
    ts: z.number().int().nonnegative(),
  })
  .strict();

const mistakeEntryV2Schema = z
  .object({
    wrongCount: z.number().int().nonnegative(),
    streak: z.union([z.literal(0), z.literal(1)]),
    firstWrongAt: z.number().int().nonnegative(),
    lastWrongAt: z.number().int().nonnegative(),
    manual: z.boolean().optional(),
  })
  .strict();

const mistakeEntryV3Schema = z
  .object({
    wrongCount: z.number().int().nonnegative(),
    streak: z.union([z.literal(0), z.literal(1)]),
    firstWrongAt: z.number().int().nonnegative(),
    lastWrongAt: z.number().int().nonnegative(),
    manual: z.boolean().optional(),
    reason: z.enum(MISTAKE_REASON_VALUES).optional(),
    note: z.string().min(1).max(MISTAKE_NOTE_MAX).optional(),
  })
  .strict();

const mistakeEntryV1Schema = z
  .object({
    wrongCount: z.number().int().min(1),
    streak: z.union([z.literal(0), z.literal(1)]),
    firstWrongAt: z.number().int().nonnegative(),
    lastWrongAt: z.number().int().nonnegative(),
  })
  .strict();

const examSessionSchema = z
  .object({
    id: z.string().min(1),
    chapterIds: z.array(z.number().int().min(1).max(8)),
    questionIds: z.array(z.string().min(1)),
    durationSec: z.number().int().positive(),
    startedAt: z.number().int().nonnegative(),
    answers: z.record(z.string(), userAnswerSchema),
    marked: z.array(z.string()),
    status: z.literal('active'),
  })
  .strict();

const examRecordSchema = z
  .object({
    id: z.string().min(1),
    submittedAt: z.number().int().nonnegative(),
    durationSec: z.number().int().positive(),
    usedSec: z.number().int().nonnegative(),
    chapterIds: z.array(z.number().int().min(1).max(8)),
    questionIds: z.array(z.string().min(1)),
    answers: z.record(z.string(), userAnswerSchema),
    results: z
      .array(
        z
          .object({
            questionId: z.string().min(1),
            correct: z.boolean(),
            userAnswer: userAnswerSchema.nullable(),
          })
          .strict(),
      )
      .min(1),
    correctCount: z.number().int().nonnegative(),
    totalCount: z.number().int().nonnegative(),
  })
  .strict();

const practiceAttemptSchema = z
  .object({
    userAnswer: userAnswerSchema,
    correct: z.boolean().nullable(),
    mastered: z.boolean().optional(),
  })
  .strict();

const activePracticeSchema = z
  .object({
    chapterId: z.number().int().min(1).max(8),
    order: z.enum(['sequential', 'random']),
    typeFilter: z.enum(['all', 'single', 'multiple', 'judge', 'fill', 'short', 'calc']),
    questionIds: z.array(z.string().min(1)).min(1),
    index: z.number().int().nonnegative(),
    phase: z.enum(['running', 'summary']),
    attempts: z.record(z.string(), practiceAttemptSchema),
    viewedIds: z.record(z.string(), z.boolean()),
    selfMastered: z.record(z.string(), z.boolean()),
    startedAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict();

const activeRetrySchema = z
  .object({
    kind: z.enum(['mistake-retry', 'favorite-retry']),
    chapterId: z.number().int().min(1).max(8).nullable(),
    questionIds: z.array(z.string().min(1)).min(1),
    index: z.number().int().nonnegative(),
    phase: z.enum(['running', 'summary']),
    attempts: z.record(z.string(), practiceAttemptSchema),
    viewedIds: z.record(z.string(), z.boolean()),
    selfMastered: z.record(z.string(), z.boolean()),
    startedAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict();

const activeRetrySchemaV7 = z
  .object({
    kind: z.enum(['mistake-retry', 'favorite-retry', 'daily-review', 'weak-review']),
    chapterId: z.number().int().min(1).max(8).nullable(),
    filterKey: z.string().max(80).optional(),
    questionIds: z.array(z.string().min(1)).min(1),
    index: z.number().int().nonnegative(),
    phase: z.enum(['running', 'summary']),
    attempts: z.record(z.string(), practiceAttemptSchema),
    viewedIds: z.record(z.string(), z.boolean()),
    selfMastered: z.record(z.string(), z.boolean()),
    startedAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict();

const backupV7Schema = z
  .object({
    version: z.literal(BACKUP_VERSION),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntryV3Schema),
    favorites: z.array(z.string().min(1)),
    subjectiveViewed: z.record(z.string(), z.number().int().nonnegative()),
    fillSubmitted: z.record(z.string(), z.number().int().nonnegative()),
    activePractice: activePracticeSchema.nullable(),
    activeRetry: activeRetrySchemaV7.nullable(),
    activeExam: examSessionSchema.nullable(),
    examRecords: z.array(examRecordSchema),
    settings: settingsSchema,
  })
  .strict();

const backupV6Schema = z
  .object({
    version: z.literal(6),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntryV2Schema),
    favorites: z.array(z.string().min(1)),
    subjectiveViewed: z.record(z.string(), z.number().int().nonnegative()),
    fillSubmitted: z.record(z.string(), z.number().int().nonnegative()),
    activePractice: activePracticeSchema.nullable(),
    activeRetry: activeRetrySchema.nullable(),
    activeExam: examSessionSchema.nullable(),
    examRecords: z.array(examRecordSchema),
    settings: settingsSchema,
  })
  .strict();

const backupV5Schema = z
  .object({
    version: z.literal(5),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntryV2Schema),
    favorites: z.array(z.string().min(1)),
    subjectiveViewed: z.record(z.string(), z.number().int().nonnegative()),
    fillSubmitted: z.record(z.string(), z.number().int().nonnegative()),
    activePractice: activePracticeSchema.nullable(),
    activeRetry: activeRetrySchema.nullable(),
    activeExam: examSessionSchema.nullable(),
    examRecords: z.array(examRecordSchema),
    settings: z.record(z.string(), z.never()),
  })
  .strict();

const backupV4Schema = z
  .object({
    version: z.literal(4),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntryV2Schema),
    favorites: z.array(z.string().min(1)),
    subjectiveViewed: z.record(z.string(), z.number().int().nonnegative()),
    fillSubmitted: z.record(z.string(), z.number().int().nonnegative()),
    activePractice: activePracticeSchema.nullable(),
    activeExam: examSessionSchema.nullable(),
    examRecords: z.array(examRecordSchema),
    settings: z.record(z.string(), z.never()),
  })
  .strict();

const backupV3Schema = z
  .object({
    version: z.literal(3),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntryV2Schema),
    favorites: z.array(z.string().min(1)),
    subjectiveViewed: z.record(z.string(), z.number().int().nonnegative()),
    fillSubmitted: z.record(z.string(), z.number().int().nonnegative()),
    activeExam: examSessionSchema.nullable(),
    examRecords: z.array(examRecordSchema),
    settings: z.record(z.string(), z.never()),
  })
  .strict();

const backupV2Schema = z
  .object({
    version: z.literal(2),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntryV2Schema),
    favorites: z.array(z.string().min(1)),
    subjectiveViewed: z.record(z.string(), z.number().int().nonnegative()),
    activeExam: examSessionSchema.nullable(),
    examRecords: z.array(examRecordSchema),
    settings: z.record(z.string(), z.never()),
  })
  .strict();

const backupV1Schema = z
  .object({
    version: z.literal(1),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntryV1Schema),
    favorites: z.array(z.string().min(1)),
    activeExam: examSessionSchema.nullable(),
    examRecords: z.array(examRecordSchema),
    settings: z.record(z.string(), z.never()),
  })
  .strict();

export function buildBackup(state: PersistedState): PersistedState {
  return {
    version: BACKUP_VERSION,
    answerLog: state.answerLog,
    mistakes: state.mistakes,
    favorites: state.favorites,
    subjectiveViewed: state.subjectiveViewed,
    fillSubmitted: state.fillSubmitted,
    activePractice: state.activePractice,
    activeRetry: state.activeRetry,
    activeExam: state.activeExam,
    examRecords: state.examRecords,
    settings: { ...state.settings },
  };
}

export function serializeBackup(state: PersistedState): string {
  return JSON.stringify(buildBackup(state), null, 2);
}

function assertBackupLimits(raw: unknown): void {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const record = raw as Record<string, unknown>;
  for (const [key, limit] of Object.entries(BACKUP_COLLECTION_LIMITS)) {
    const value = record[key];
    if (Array.isArray(value) && value.length > limit) {
      throw new Error(`备份数据过多（${key} 最多 ${limit} 条）`);
    }
    if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > limit) {
      throw new Error(`备份数据过多（${key} 最多 ${limit} 项）`);
    }
  }
}

export function parseBackup(text: string): PersistedState {
  if (text.length > BACKUP_MAX_BYTES || new TextEncoder().encode(text).length > BACKUP_MAX_BYTES) {
    throw new Error('备份文件过大（最大 2 MB）');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('文件不是有效的 JSON');
  }
  assertBackupLimits(raw);
  const current = backupV7Schema.safeParse(raw);
  if (current.success) {
    const data = current.data;
    return {
      version: BACKUP_VERSION,
      answerLog: data.answerLog,
      mistakes: data.mistakes,
      favorites: data.favorites,
      subjectiveViewed: data.subjectiveViewed,
      fillSubmitted: data.fillSubmitted,
      activePractice: data.activePractice,
      activeRetry: data.activeRetry,
      activeExam: data.activeExam,
      examRecords: data.examRecords,
      settings: data.settings,
    };
  }
  const v6 = backupV6Schema.safeParse(raw);
  if (v6.success) {
    const data = v6.data;
    return {
      version: BACKUP_VERSION,
      answerLog: data.answerLog,
      mistakes: data.mistakes,
      favorites: data.favorites,
      subjectiveViewed: data.subjectiveViewed,
      fillSubmitted: data.fillSubmitted,
      activePractice: data.activePractice,
      activeRetry: data.activeRetry,
      activeExam: data.activeExam,
      examRecords: data.examRecords,
      settings: data.settings,
    };
  }
  const v5 = backupV5Schema.safeParse(raw);
  if (v5.success) {
    const data = v5.data;
    return {
      version: BACKUP_VERSION,
      answerLog: data.answerLog,
      mistakes: data.mistakes,
      favorites: data.favorites,
      subjectiveViewed: data.subjectiveViewed,
      fillSubmitted: data.fillSubmitted,
      activePractice: data.activePractice,
      activeRetry: data.activeRetry,
      activeExam: data.activeExam,
      examRecords: data.examRecords,
      settings: { ...DEFAULT_SETTINGS },
    };
  }
  const v4 = backupV4Schema.safeParse(raw);
  if (v4.success) {
    const data = v4.data;
    return {
      version: BACKUP_VERSION,
      answerLog: data.answerLog,
      mistakes: data.mistakes,
      favorites: data.favorites,
      subjectiveViewed: data.subjectiveViewed,
      fillSubmitted: data.fillSubmitted,
      activePractice: data.activePractice,
      activeRetry: null,
      activeExam: data.activeExam,
      examRecords: data.examRecords,
      settings: { ...DEFAULT_SETTINGS },
    };
  }
  const v3 = backupV3Schema.safeParse(raw);
  if (v3.success) {
    const data = v3.data;
    return {
      version: BACKUP_VERSION,
      answerLog: data.answerLog,
      mistakes: data.mistakes,
      favorites: data.favorites,
      subjectiveViewed: data.subjectiveViewed,
      fillSubmitted: data.fillSubmitted,
      activePractice: null,
      activeRetry: null,
      activeExam: data.activeExam,
      examRecords: data.examRecords,
      settings: { ...DEFAULT_SETTINGS },
    };
  }
  const v2 = backupV2Schema.safeParse(raw);
  if (v2.success) {
    const data = v2.data;
    return {
      version: BACKUP_VERSION,
      answerLog: data.answerLog,
      mistakes: data.mistakes,
      favorites: data.favorites,
      subjectiveViewed: data.subjectiveViewed,
      fillSubmitted: {},
      activePractice: null,
      activeRetry: null,
      activeExam: data.activeExam,
      examRecords: data.examRecords,
      settings: { ...DEFAULT_SETTINGS },
    };
  }
  const legacy = backupV1Schema.safeParse(raw);
  if (legacy.success) {
    const data = legacy.data;
    return {
      version: BACKUP_VERSION,
      answerLog: data.answerLog,
      mistakes: data.mistakes,
      favorites: data.favorites,
      subjectiveViewed: {},
      fillSubmitted: {},
      activePractice: null,
      activeRetry: null,
      activeExam: data.activeExam,
      examRecords: data.examRecords,
      settings: { ...DEFAULT_SETTINGS },
    };
  }
  const issue = current.error.issues[0];
  const path = issue && issue.path.length > 0 ? issue.path.join('.') : '根节点';
  throw new Error(`数据结构不符合备份格式（${path}）`);
}
