import { questionSchema, type Question } from './schema';

function loadBank(): Question[] {
  const modules = import.meta.glob('./bank/ch*.json', { eager: true, import: 'default' });
  const errors: string[] = [];
  const questions: Question[] = [];
  const seen = new Set<string>();

  for (const [path, raw] of Object.entries(modules)) {
    const file = path.split('/').pop() ?? path;
    if (!Array.isArray(raw)) {
      errors.push(`${file}: 顶层必须是题目数组`);
      continue;
    }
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
  }

  if (errors.length > 0) {
    const message = `题库校验失败（${errors.length} 处）：\n${errors.join('\n')}`;
    if (import.meta.env.DEV) throw new Error(message);
    console.error(message);
  }
  return questions;
}

export const QUESTIONS: Question[] = loadBank();

const byId = new Map<string, Question>(QUESTIONS.map((q) => [q.id, q]));
const byChapter = new Map<number, Question[]>();
for (const q of QUESTIONS) {
  const list = byChapter.get(q.chapterId) ?? [];
  list.push(q);
  byChapter.set(q.chapterId, list);
}

export function getQuestionById(questionId: string): Question | undefined {
  return byId.get(questionId);
}

export function getQuestionsByChapter(chapterId: number): Question[] {
  return byChapter.get(chapterId) ?? [];
}
