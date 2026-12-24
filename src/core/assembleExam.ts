import { isSubjectiveType, type Question } from '../content/schema';
import { shuffle } from './shuffle';

export interface AssembleExamInput {
  chapterIds: number[];
  count: number;
  pool: Question[];
  rng?: () => number;
}

export interface AssembleExamResult {
  questionIds: string[];
  actualCount: number;
}

export function assembleExam({ chapterIds, count, pool, rng = Math.random }: AssembleExamInput): AssembleExamResult {
  const target = Math.floor(count);
  if (target <= 0) return { questionIds: [], actualCount: 0 };

  const selected = new Set(chapterIds);
  const groups = new Map<number, Question[]>();
  for (const question of pool) {
    if (isSubjectiveType(question.type)) continue;
    if (!selected.has(question.chapterId)) continue;
    const list = groups.get(question.chapterId) ?? [];
    list.push(question);
    groups.set(question.chapterId, list);
  }

  const chapters = [...groups.entries()].sort((a, b) => a[0] - b[0]);
  const total = chapters.reduce((sum, [, list]) => sum + list.length, 0);
  if (total === 0) return { questionIds: [], actualCount: 0 };

  const take = Math.min(target, total);
  const quotas = allocateQuotas(
    chapters.map(([, list]) => list.length),
    take,
  );

  const picked: Question[] = [];
  chapters.forEach(([, list], index) => {
    picked.push(...shuffle(list, rng).slice(0, quotas[index]));
  });

  return { questionIds: shuffle(picked, rng).map((question) => question.id), actualCount: picked.length };
}

function allocateQuotas(sizes: number[], take: number): number[] {
  const n = sizes.length;
  const quotas = new Array<number>(n).fill(0);
  if (take <= 0 || n === 0) return quotas;

  let seatsLeft = Math.min(take, sizes.reduce((sum, size) => sum + size, 0));
  let weights: number[];

  if (seatsLeft >= n) {
    for (let i = 0; i < n; i += 1) quotas[i] = 1;
    seatsLeft -= n;
    weights = sizes.map((size) => size - 1);
  } else {
    weights = sizes.slice();
  }

  if (seatsLeft === 0) return quotas;

  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalWeight === 0) return quotas;

  const remainders: { index: number; frac: number }[] = [];
  let assigned = 0;
  for (let i = 0; i < n; i += 1) {
    const exact = (seatsLeft * weights[i]) / totalWeight;
    const base = Math.floor(exact);
    quotas[i] += base;
    assigned += base;
    remainders.push({ index: i, frac: exact - base });
  }

  let left = seatsLeft - assigned;
  remainders.sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (const { index } of remainders) {
    if (left <= 0) break;
    if (quotas[index] < sizes[index]) {
      quotas[index] += 1;
      left -= 1;
    }
  }

  for (let i = 0; left > 0 && i < n; i += 1) {
    if (quotas[i] < sizes[i]) {
      quotas[i] += 1;
      left -= 1;
    }
  }

  return quotas;
}
