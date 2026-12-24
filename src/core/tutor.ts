import type { Question } from '../content/schema';

export interface TutorSolution {
  answerDisplay: string;
  analysis?: string;
}

export interface TutorProvider {
  id: string;
  getHint(question: Question): string | null;
  getSteps(question: Question): string[];
  getSolution(question: Question): TutorSolution;
  getPitfalls(question: Question): string[];
}

export const RuleTutorProvider: TutorProvider = {
  id: 'rule',
  getHint: (question) => question.hint ?? null,
  getSteps: (question) => question.steps,
  getSolution: (question) => ({
    answerDisplay: question.answerDisplay ?? '',
    ...(question.analysis ? { analysis: question.analysis } : {}),
  }),
  getPitfalls: (question) => question.pitfalls ?? [],
};

export function getTutorProvider(): TutorProvider {
  return RuleTutorProvider;
}
