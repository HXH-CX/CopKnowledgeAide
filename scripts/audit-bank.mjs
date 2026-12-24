import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import { CHAPTERS } from '../src/content/chapters.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bankDir = path.join(root, 'src/content/bank');
const OBJECTIVE_TYPES = new Set(['single', 'multiple', 'judge', 'fill']);
const PLACEHOLDER_TEXT = [
  'TODO',
  '待补',
  '待确认',
  '本题考查',
  '原卷无参考答案',
  '逐句审题，结合相关概念判断表述是否正确。',
];

const normalize = (value) =>
  String(value ?? '')
    .replace(/\$|\^|_|\{|\}|\*|\s+/g, '')
    .replace(/[（）()，。、；：？?！!“”"'‘’\-—…·.．,＿_]/g, '')
    .toLowerCase();

const errors = [];
const questions = [];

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
  for (const item of data) {
    if (typeof item === 'object' && item !== null && typeof item.id === 'string') {
      questions.push(item);
    } else {
      errors.push(`${file}: 存在缺少 id 的题目`);
    }
  }
}

let formulaCount = 0;

function checkText(question, field, value) {
  if (typeof value !== 'string' || value.length === 0) return;
  const displayFormulas = [];
  let rest = value.replace(/\$\$([\s\S]*?)\$\$/g, (_, expr) => {
    displayFormulas.push({ expr, display: true });
    return '';
  });
  const inlineFormulas = [];
  rest = rest.replace(/\$([^$\n]+?)\$/g, (_, expr) => {
    inlineFormulas.push({ expr, display: false });
    return '';
  });
  if (rest.includes('$')) {
    errors.push(`${question.id} ${field}: 存在未配对的 $`);
  }
  for (const { expr, display } of [...displayFormulas, ...inlineFormulas]) {
    formulaCount += 1;
    try {
      katex.renderToString(expr, { throwOnError: true, displayMode: display, strict: false });
    } catch (error) {
      errors.push(`${question.id} ${field}: KaTeX 解析失败「${expr.slice(0, 60)}」：${error.message}`);
    }
  }
}

const stemSeen = new Map();

for (const question of questions) {
  const id = question.id;

  for (const field of ['stem', 'hint', 'analysis', 'referenceAnswer', 'answerDisplay']) {
    checkText(question, field, question[field]);
  }
  for (const option of question.options ?? []) checkText(question, 'options', option.text);
  for (const field of ['steps', 'pitfalls']) {
    for (const value of question[field] ?? []) checkText(question, field, value);
  }

  const allText = [
    question.stem,
    question.hint ?? '',
    question.analysis ?? '',
    question.referenceAnswer ?? '',
    ...(question.steps ?? []),
    ...(question.pitfalls ?? []),
    ...(question.options ?? []).map((option) => option.text),
  ].join('\n');

  for (const marker of PLACEHOLDER_TEXT) {
    if (allText.includes(marker)) {
      errors.push(`${id}: 含占位/模板文案「${marker}」`);
    }
  }

  if (OBJECTIVE_TYPES.has(question.type) && !question.hint) {
    errors.push(`${id}: 客观题缺少 hint 思路提示`);
  }

  if (question.type === 'single') {
    if (!question.answerDisplay?.includes(question.answer)) {
      errors.push(`${id}: answerDisplay 未包含正确选项键 ${question.answer}`);
    }
    const option = (question.options ?? []).find((item) => item.key === question.answer);
    if (option && question.hint) {
      const optionText = normalize(option.text);
      if (optionText.length >= 4 && normalize(question.hint).includes(optionText)) {
        errors.push(`${id}: hint 直接包含正确选项文本「${option.text}」，疑似剧透答案`);
      }
    }
    const source = [question.analysis ?? '', ...(question.steps ?? [])]
      .join('\n')
      .split(/[。；;\n]/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 0 && !/原卷|修订|有误|笔误/.test(sentence));
    const references = new Set();
    for (const sentence of source) {
      for (const match of sentence.matchAll(/(?:正确答案|答案|应选|故选)\s*(?:是|为|：|:)?\s*([A-F])(?![A-Za-z])/g)) {
        references.add(match[1]);
      }
      for (const match of sentence.matchAll(/(?<!不)(?<!排除)选(?:择)?\s*([A-F])(?![A-Za-z])/g)) {
        references.add(match[1]);
      }
    }
    if (references.size > 0 && !references.has(question.answer)) {
      errors.push(`${id}: 解析中答案引用 ${[...references].join('/')} 与答案 ${question.answer} 不一致`);
    }
  }

  if (question.type === 'judge') {
    const expected = question.answer ? '对' : '错';
    if (question.answerDisplay !== expected) {
      errors.push(`${id}: 判断题 answerDisplay 应为「${expected}」，实际为「${question.answerDisplay}」`);
    }
    if (question.analysis) {
      let verdict = null;
      for (const sentence of question.analysis.split(/[。；;\n]/)) {
        if (/原卷|修订|有误|笔误/.test(sentence)) continue;
        const match = sentence.match(/(?:所以|因此|故|该说法|说法)([^。；;\n]{0,15}?)(不正确|正确|错误|不对|对)/);
        if (match) verdict = !/不对|错误|不正确/.test(match[2]);
      }
      if (verdict !== null && verdict !== question.answer) {
        errors.push(`${id}: 判断题解析结论与答案「${expected}」不一致`);
      }
    }
  }

  const stemKey = normalize(question.stem);
  if (stemSeen.has(stemKey)) {
    errors.push(`${id}: 题干与 ${stemSeen.get(stemKey)} 重复`);
  } else {
    stemSeen.set(stemKey, id);
  }
}

if (errors.length > 0) {
  console.error(`题库内容审计失败（${errors.length} 处）：`);
  for (const line of errors) console.error(`  - ${line}`);
  process.exit(1);
}

const counts = Object.fromEntries(
  CHAPTERS.map((chapter) => [chapter.label, questions.filter((question) => question.chapterId === chapter.id).length]),
);
console.log(
  `题库内容审计通过：${questions.length} 题，KaTeX 公式 ${formulaCount} 处解析正常，答案引用/提示/占位模板/重复题干检查通过。`,
);
console.log(Object.entries(counts).map(([label, count]) => `${label} ${count} 题`).join(' · '));
