import type { Question } from '../content/schema';

export interface StatsSource {
  answerLog: readonly { questionId: string; chapterId: number; correct: boolean }[];
  mistakes: Readonly<Record<string, unknown>>;
  favorites: readonly string[];
}

export interface OverviewStats {
  uniqueDoneTotal: number;
  attempts: number;
  correctAttempts: number;
  accuracy: number | null;
  mistakeCount: number;
  favoriteCount: number;
}

export function overview(state: StatsSource, bank: readonly Question[]): OverviewStats {
  const validIds = new Set(bank.map((question) => question.id));
  const done = new Set<string>();
  let correctAttempts = 0;
  for (const entry of state.answerLog) {
    if (validIds.has(entry.questionId)) done.add(entry.questionId);
    if (entry.correct) correctAttempts += 1;
  }
  const attempts = state.answerLog.length;
  return {
    uniqueDoneTotal: done.size,
    attempts,
    correctAttempts,
    accuracy: attempts > 0 ? correctAttempts / attempts : null,
    mistakeCount: Object.keys(state.mistakes).filter((id) => validIds.has(id)).length,
    favoriteCount: state.favorites.filter((id) => validIds.has(id)).length,
  };
}
