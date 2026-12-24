import type { Question } from '../content/schema';

export type UserAnswer = string | string[] | boolean;

export type GradableQuestion = Pick<Question, 'type' | 'answer' | 'acceptedAnswers'>;

export function normalizeFill(input: string): string {
  return input
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/\s+/g, '')
    .toLowerCase();
}

export function judge(question: GradableQuestion, userAnswer: UserAnswer): boolean {
  switch (question.type) {
    case 'single':
      return typeof userAnswer === 'string' && userAnswer === question.answer;
    case 'multiple': {
      if (!Array.isArray(userAnswer) || !Array.isArray(question.answer)) return false;
      const chosen = new Set(userAnswer);
      const expected = new Set(question.answer);
      if (chosen.size === 0 || chosen.size !== expected.size) return false;
      for (const key of chosen) {
        if (!expected.has(key)) return false;
      }
      return true;
    }
    case 'judge':
      return typeof userAnswer === 'boolean' && userAnswer === question.answer;
    case 'fill': {
      if (typeof userAnswer !== 'string') return false;
      const normalized = normalizeFill(userAnswer);
      if (!normalized) return false;
      return (question.acceptedAnswers ?? []).some((item) => normalizeFill(item) === normalized);
    }
    case 'short':
    case 'calc':
      return false;
  }
}

export function formatUserAnswer(question: Pick<Question, 'type'>, userAnswer: UserAnswer | null): string {
  if (userAnswer === null) return '未作答';
  switch (question.type) {
    case 'single':
      return typeof userAnswer === 'string' && userAnswer ? userAnswer : '未作答';
    case 'multiple':
      return Array.isArray(userAnswer) && userAnswer.length > 0 ? [...userAnswer].sort().join('、') : '未作答';
    case 'judge':
      return typeof userAnswer === 'boolean' ? (userAnswer ? '对' : '错') : '未作答';
    case 'fill':
      return typeof userAnswer === 'string' && userAnswer.trim() ? userAnswer.trim() : '未作答';
    case 'short':
    case 'calc':
      return '未作答';
  }
}

export function correctOptionKeys(question: Pick<Question, 'type' | 'answer'>): string[] {
  if (question.type === 'single' && typeof question.answer === 'string') return [question.answer];
  if (question.type === 'multiple' && Array.isArray(question.answer)) return question.answer;
  return [];
}
