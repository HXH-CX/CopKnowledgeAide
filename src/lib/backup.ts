import { z } from 'zod';
import type { PersistedState } from '../store/useAppStore';

export const BACKUP_VERSION = 1;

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

const mistakeEntrySchema = z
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

export const backupSchema = z
  .object({
    version: z.literal(BACKUP_VERSION),
    answerLog: z.array(answerLogEntrySchema),
    mistakes: z.record(z.string(), mistakeEntrySchema),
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
    activeExam: state.activeExam,
    examRecords: state.examRecords,
    settings: {},
  };
}

export function serializeBackup(state: PersistedState): string {
  return JSON.stringify(buildBackup(state), null, 2);
}

export function parseBackup(text: string): PersistedState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('文件不是有效的 JSON');
  }
  const result = backupSchema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue && issue.path.length > 0 ? issue.path.join('.') : '根节点';
    throw new Error(`数据结构不符合备份格式（${path}）`);
  }
  const data = result.data;
  return {
    version: data.version,
    answerLog: data.answerLog,
    mistakes: data.mistakes,
    favorites: data.favorites,
    activeExam: data.activeExam,
    examRecords: data.examRecords,
    settings: {},
  };
}
