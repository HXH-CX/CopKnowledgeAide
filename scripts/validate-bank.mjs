import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { questionSchema } from '../src/content/schema.ts';
import { CHAPTERS } from '../src/content/chapters.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bankDir = path.join(root, 'src/content/bank');

const TYPE_LABELS = { single: '单选', multiple: '多选', judge: '判断', fill: '填空', short: '简答', calc: '计算' };
const DIFFICULTY_LABELS = { basic: '基础', intermediate: '中等', challenge: '挑战' };

const errors = [];
const questions = [];
const seenIds = new Map();

const files = readdirSync(bankDir)
  .filter((name) => /^ch\d+\.json$/.test(name))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

for (const file of files) {
  let data;
  try {
    data = JSON.parse(readFileSync(path.join(bankDir, file), 'utf8'));
  } catch (error) {
    errors.push(`${file}: JSON 解析失败：${error.message}`);
    continue;
  }
  if (!Array.isArray(data)) {
    errors.push(`${file}: 顶层必须是题目数组`);
    continue;
  }
  data.forEach((item, index) => {
    const parsed = questionSchema.safeParse(item);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      const id = typeof item === 'object' && item !== null && 'id' in item ? String(item.id) : `#${index}`;
      errors.push(`${file} ${id}: ${detail}`);
      return;
    }
    const question = parsed.data;
    const expectedFile = `ch${question.chapterId}.json`;
    if (file !== expectedFile) {
      errors.push(`${file} ${question.id}: 题目应放在 ${expectedFile} 中`);
    }
    if (seenIds.has(question.id)) {
      errors.push(`${file} ${question.id}: id 与 ${seenIds.get(question.id)} 重复`);
    }
    seenIds.set(question.id, file);
    questions.push(question);
  });
}

if (errors.length > 0) {
  console.error(`题库校验失败（${errors.length} 处）：`);
  for (const line of errors) console.error(`  - ${line}`);
  process.exit(1);
}

console.log(`题库校验通过：共 ${questions.length} 题（${files.length} 个章节文件）\n`);

const header = ['章节', '题数', ...Object.values(TYPE_LABELS), ...Object.values(DIFFICULTY_LABELS), '知识点'];
console.log(header.join(' | '));

let total = questions.length;
for (const chapter of CHAPTERS) {
  const list = questions.filter((q) => q.chapterId === chapter.id);
  const types = Object.keys(TYPE_LABELS).map((t) => list.filter((q) => q.type === t).length);
  const diffs = Object.keys(DIFFICULTY_LABELS).map((d) => list.filter((q) => q.difficulty === d).length);
  const topics = [...new Set(list.flatMap((q) => q.topics))];
  console.log(
    [`${chapter.label} ${chapter.title}`, list.length, ...types, ...diffs, topics.join('、')].join(' | '),
  );
}

const overallTypes = Object.keys(TYPE_LABELS).map((t) => `${TYPE_LABELS[t]} ${questions.filter((q) => q.type === t).length}`);
const overallDiffs = Object.keys(DIFFICULTY_LABELS).map(
  (d) => `${DIFFICULTY_LABELS[d]} ${questions.filter((q) => q.difficulty === d).length}`,
);
console.log(`\n合计 ${total} 题：${overallTypes.join(' / ')}；难度：${overallDiffs.join(' / ')}`);
