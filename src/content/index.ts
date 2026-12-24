import { questionSchema, type Question } from './schema';

type BankLoader = () => Promise<unknown>;

const bankModules = import.meta.glob('./bank/ch*.json', { import: 'default' }) as Record<string, BankLoader>;
const bankLoaders = new Map<number, BankLoader>();
for (const [path, loader] of Object.entries(bankModules)) {
  const match = /\/ch(\d+)\.json$/.exec(path);
  if (match) bankLoaders.set(Number(match[1]), loader);
}
const CHAPTER_IDS = [...bankLoaders.keys()].sort((a, b) => a - b);

const chapterCache = new Map<number, Question[]>();
const chapterPromises = new Map<number, Promise<void>>();
const allQuestions: Question[] = [];
let byId = new Map<string, Question>();
let byChapter = new Map<number, Question[]>();

export const QUESTIONS: Question[] = allQuestions;

function reportErrors(errors: string[]): void {
  if (errors.length === 0) return;
  const message = `题库校验失败（${errors.length} 处）：\n${errors.join('\n')}`;
  if (import.meta.env.DEV) throw new Error(message);
  console.error(message);
}

function parseChapter(file: string, raw: unknown): Question[] {
  const errors: string[] = [];
  const questions: Question[] = [];
  if (!Array.isArray(raw)) {
    reportErrors([`${file}: 顶层必须是题目数组`]);
    return questions;
  }
  const seen = new Set<string>();
  raw.forEach((item, index) => {
    const parsed = questionSchema.safeParse(item);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      const id = typeof item === 'object' && item !== null && 'id' in item ? String(item.id) : `#${index}`;
      errors.push(`${file} ${id}: ${detail}`);
      return;
    }
    const question: Question = parsed.data;
    if (seen.has(question.id)) {
      errors.push(`${file} ${question.id}: id 重复`);
      return;
    }
    seen.add(question.id);
    questions.push(question);
  });
  reportErrors(errors);
  return questions;
}

function rebuild(): void {
  const merged: Question[] = [];
  for (const chapterId of CHAPTER_IDS) {
    const list = chapterCache.get(chapterId);
    if (list) merged.push(...list);
  }
  allQuestions.length = 0;
  allQuestions.push(...merged);
  byId = new Map(merged.map((question) => [question.id, question]));
  byChapter = new Map<number, Question[]>();
  for (const question of merged) {
    const list = byChapter.get(question.chapterId) ?? [];
    list.push(question);
    byChapter.set(question.chapterId, list);
  }
}

export function isChapterLoaded(chapterId: number): boolean {
  return chapterCache.has(chapterId);
}

export function isBankLoaded(): boolean {
  return CHAPTER_IDS.every((chapterId) => chapterCache.has(chapterId));
}

export function loadChapter(chapterId: number): Promise<void> {
  if (chapterCache.has(chapterId)) return Promise.resolve();
  const pending = chapterPromises.get(chapterId);
  if (pending) return pending;
  const loader = bankLoaders.get(chapterId);
  if (!loader) {
    return Promise.reject(new Error(`未找到题库文件：ch${chapterId}.json`));
  }
  const promise = loader()
    .then((raw) => {
      chapterCache.set(chapterId, parseChapter(`ch${chapterId}.json`, raw));
      rebuild();
    })
    .finally(() => {
      chapterPromises.delete(chapterId);
    });
  chapterPromises.set(chapterId, promise);
  return promise;
}

export function loadAllQuestions(): Promise<void> {
  if (isBankLoaded()) return Promise.resolve();
  return Promise.all(CHAPTER_IDS.map((chapterId) => loadChapter(chapterId))).then(() => undefined);
}

export function getQuestionById(questionId: string): Question | undefined {
  return byId.get(questionId);
}

export function getQuestionsByChapter(chapterId: number): Question[] {
  return byChapter.get(chapterId) ?? [];
}
