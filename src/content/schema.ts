import { z } from 'zod';

export const QUESTION_TYPES = ['single', 'multiple', 'judge', 'fill', 'short', 'calc'] as const;
export const SUBJECTIVE_TYPES = ['short', 'calc'] as const;
export const DIFFICULTIES = ['basic', 'intermediate', 'challenge'] as const;
export const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];
export type SubjectiveType = (typeof SUBJECTIVE_TYPES)[number];
export type Difficulty = (typeof DIFFICULTIES)[number];
export type OptionKey = (typeof OPTION_KEYS)[number];

export function isSubjectiveType(type: QuestionType): type is SubjectiveType {
  return type === 'short' || type === 'calc';
}

export function isFillType(type: QuestionType): type is 'fill' {
  return type === 'fill';
}

export function isAutoGradedType(type: QuestionType): type is 'single' | 'multiple' | 'judge' {
  return type === 'single' || type === 'multiple' || type === 'judge';
}

export function isManualMistakeType(type: QuestionType): boolean {
  return type === 'fill' || isSubjectiveType(type);
}

export interface QuestionOption {
  key: OptionKey;
  text: string;
}

export interface Question {
  id: string;
  chapterId: number;
  type: QuestionType;
  difficulty: Difficulty;
  topics: string[];
  stem: string;
  options?: QuestionOption[];
  answer?: string | string[] | boolean;
  acceptedAnswers?: string[];
  answerDisplay?: string;
  referenceAnswer?: string;
  hint?: string;
  steps: string[];
  analysis?: string;
  pitfalls?: string[];
  aiDerived?: boolean;
}

const optionSchema = z
  .object({
    key: z.enum(OPTION_KEYS),
    text: z.string().trim().min(1),
  })
  .strict();

export const questionSchema = z
  .object({
    id: z.string().regex(/^ch[1-8]-\d{3}$/, 'id 需形如 ch1-001'),
    chapterId: z.number().int().min(1).max(8),
    type: z.enum(QUESTION_TYPES),
    difficulty: z.enum(DIFFICULTIES),
    topics: z.array(z.string().trim().min(1)).min(1, 'topics 至少 1 个'),
    stem: z.string().trim().min(1),
    options: z.array(optionSchema).min(2).max(6).optional(),
    answer: z.union([z.string(), z.array(z.string()), z.boolean()]).optional(),
    acceptedAnswers: z.array(z.string().trim().min(1)).min(1).optional(),
    answerDisplay: z.string().trim().min(1).optional(),
    referenceAnswer: z.string().trim().min(1).optional(),
    hint: z.string().trim().min(1).optional(),
    steps: z.array(z.string().trim().min(1)),
    analysis: z.string().trim().min(1).optional(),
    pitfalls: z.array(z.string().trim().min(1)).optional(),
    aiDerived: z.boolean().optional(),
  })
  .strict()
  .superRefine((q, ctx) => {
    const fail = (message: string, path: (string | number)[]) => {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message, path });
    };

    if (q.id.slice(0, q.id.indexOf('-')) !== `ch${q.chapterId}`) {
      fail(`id 前缀需与 chapterId=${q.chapterId} 一致`, ['id']);
    }

    if (isSubjectiveType(q.type)) {
      if (!q.referenceAnswer) fail('主观题必须提供 referenceAnswer', ['referenceAnswer']);
      if (q.options) fail('主观题不应提供 options', ['options']);
      if (q.answer !== undefined) fail('主观题不应提供 answer', ['answer']);
      if (q.acceptedAnswers) fail('主观题不应提供 acceptedAnswers', ['acceptedAnswers']);
      if (q.answerDisplay) fail('主观题不应提供 answerDisplay', ['answerDisplay']);
      return;
    }

    if (q.referenceAnswer) fail('客观题不应提供 referenceAnswer', ['referenceAnswer']);
    if (!q.answerDisplay) fail('客观题必须提供 answerDisplay', ['answerDisplay']);
    if (q.steps.length === 0) fail('steps 至少 1 条', ['steps']);

    const keys: string[] = (q.options ?? []).map((o) => o.key);
    if (new Set(keys).size !== keys.length) {
      fail('options 的 key 不能重复', ['options']);
    }

    switch (q.type) {
      case 'single':
        if (!q.options) fail('单选题必须提供 options', ['options']);
        if (typeof q.answer !== 'string' || !keys.includes(q.answer)) {
          fail('单选题 answer 必须是 options 中存在的 key', ['answer']);
        }
        break;
      case 'multiple':
        if (!q.options) fail('多选题必须提供 options', ['options']);
        if (
          !Array.isArray(q.answer) ||
          q.answer.length < 2 ||
          new Set(q.answer).size !== q.answer.length ||
          !q.answer.every((k) => keys.includes(k))
        ) {
          fail('多选题 answer 必须是至少 2 个不重复且存在于 options 的 key', ['answer']);
        }
        break;
      case 'judge':
        if (typeof q.answer !== 'boolean') fail('判断题 answer 必须是 boolean', ['answer']);
        break;
      case 'fill':
        if (q.answer !== undefined) fail('填空题不存 answer，请使用 acceptedAnswers', ['answer']);
        if (!q.acceptedAnswers) fail('填空题必须提供 acceptedAnswers', ['acceptedAnswers']);
        break;
    }
  });
