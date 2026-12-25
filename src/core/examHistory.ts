import { isAutoGradedType, isFillType, type Question } from '../content/schema';

export interface ExamRecordLike {
  results: readonly { questionId: string; correct: boolean }[];
}

export interface ExamSummary {
  autoTotal: number;
  autoCorrect: number;
  accuracy: number | null;
  fillCount: number;
}

export function summarizeExamRecord(record: ExamRecordLike, bank: readonly Question[]): ExamSummary {
  const byId = new Map(bank.map((question) => [question.id, question]));
  let autoTotal = 0;
  let autoCorrect = 0;
  let fillCount = 0;
  for (const result of record.results) {
    const question = byId.get(result.questionId);
    if (!question) continue;
    if (isAutoGradedType(question.type)) {
      autoTotal += 1;
      if (result.correct) autoCorrect += 1;
    } else if (isFillType(question.type)) {
      fillCount += 1;
    }
  }
  return {
    autoTotal,
    autoCorrect,
    accuracy: autoTotal > 0 ? autoCorrect / autoTotal : null,
    fillCount,
  };
}
