export interface MistakeRecord {
  wrongCount: number;
  streak: 0 | 1;
  firstWrongAt: number;
  lastWrongAt: number;
  manual?: boolean;
}

export type MistakeMap = Record<string, MistakeRecord>;

export const MISTAKE_MASTER_STREAK = 2;

export function recordWrong(mistakes: MistakeMap, questionId: string, now: number): MistakeMap {
  const existing = mistakes[questionId];
  return {
    ...mistakes,
    [questionId]: existing
      ? { ...existing, wrongCount: existing.wrongCount + 1, streak: 0, lastWrongAt: now }
      : { wrongCount: 1, streak: 0, firstWrongAt: now, lastWrongAt: now },
  };
}

export function recordRetryCorrect(
  mistakes: MistakeMap,
  questionId: string,
): { mistakes: MistakeMap; removed: boolean; streak: 0 | 1 } {
  const existing = mistakes[questionId];
  if (!existing) return { mistakes, removed: false, streak: 0 };
  if (existing.streak === 0) {
    return {
      mistakes: { ...mistakes, [questionId]: { ...existing, streak: 1 } },
      removed: false,
      streak: 1,
    };
  }
  const next = { ...mistakes };
  delete next[questionId];
  return { mistakes: next, removed: true, streak: 0 };
}

export function addManualMistake(mistakes: MistakeMap, questionId: string, now: number): MistakeMap {
  if (questionId in mistakes) return mistakes;
  return {
    ...mistakes,
    [questionId]: { wrongCount: 0, streak: 0, firstWrongAt: now, lastWrongAt: now, manual: true },
  };
}

export function removeMistake(mistakes: MistakeMap, questionId: string): MistakeMap {
  if (!(questionId in mistakes)) return mistakes;
  const next = { ...mistakes };
  delete next[questionId];
  return next;
}
