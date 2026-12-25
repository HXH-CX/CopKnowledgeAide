import { isAutoGradedType, isFillType, isSubjectiveType, type Question } from '../content/schema';
import type { StatsSource } from './stats';

export type PracticeScope = 'all' | 'unanswered' | 'wrong' | 'favorite';

export const PRACTICE_SCOPE_META: Record<PracticeScope, { label: string }> = {
  all: { label: '全部题目' },
  unanswered: { label: '未做' },
  wrong: { label: '错题' },
  favorite: { label: '收藏' },
};

const SCOPE_ORDER: PracticeScope[] = ['all', 'unanswered', 'wrong', 'favorite'];

export function doneQuestionIds(
  source: StatsSource,
  questions: readonly Question[],
): Set<string> {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const done = new Set<string>();
  for (const entry of source.answerLog) {
    const question = byId.get(entry.questionId);
    if (question && isAutoGradedType(question.type)) done.add(question.id);
  }
  for (const questionId of Object.keys(source.fillSubmitted)) {
    const question = byId.get(questionId);
    if (question && isFillType(question.type)) done.add(question.id);
  }
  for (const questionId of Object.keys(source.subjectiveViewed)) {
    const question = byId.get(questionId);
    if (question && isSubjectiveType(question.type)) done.add(question.id);
  }
  return done;
}

export function filterPracticeQuestions(
  questions: readonly Question[],
  source: StatsSource,
  scope: PracticeScope,
): Question[] {
  if (scope === 'all') return [...questions];
  if (scope === 'wrong') return questions.filter((question) => Boolean(source.mistakes[question.id]));
  if (scope === 'favorite') {
    const favorites = new Set(source.favorites);
    return questions.filter((question) => favorites.has(question.id));
  }
  const done = doneQuestionIds(source, questions);
  return questions.filter((question) => !done.has(question.id));
}

export function practiceScopeCounts(
  questions: readonly Question[],
  source: StatsSource,
): Record<PracticeScope, number> {
  const counts: Record<PracticeScope, number> = { all: questions.length, unanswered: 0, wrong: 0, favorite: 0 };
  for (const scope of SCOPE_ORDER) {
    if (scope !== 'all') counts[scope] = filterPracticeQuestions(questions, source, scope).length;
  }
  return counts;
}
