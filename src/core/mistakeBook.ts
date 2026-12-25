export const MISTAKE_REASONS = [
  { value: 'concept', label: '概念不清' },
  { value: 'calculate', label: '计算失误' },
  { value: 'read', label: '审题错误' },
  { value: 'memory', label: '记忆混淆' },
  { value: 'other', label: '其他' },
] as const;

export type MistakeReason = (typeof MISTAKE_REASONS)[number]['value'];
export const MISTAKE_REASON_VALUES = MISTAKE_REASONS.map((item) => item.value) as [
  MistakeReason,
  ...MistakeReason[],
];
export const MISTAKE_REASON_LABELS = Object.fromEntries(
  MISTAKE_REASONS.map((item) => [item.value, item.label]),
) as Record<MistakeReason, string>;
export const MISTAKE_NOTE_MAX = 200;

export interface MistakeRecord {
  wrongCount: number;
  streak: 0 | 1;
  firstWrongAt: number;
  lastWrongAt: number;
  manual?: boolean;
  reason?: MistakeReason;
  note?: string;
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
