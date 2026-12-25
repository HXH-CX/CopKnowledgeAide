import type { Question } from '../content/schema';

export interface QuestionSearchQuery {
  keyword?: string;
  topic?: string | null;
  chapterId?: number | null;
}

export interface TopicOption {
  topic: string;
  chapterId: number;
  count: number;
}

export function searchQuestions(bank: readonly Question[], query: QuestionSearchQuery): Question[] {
  const terms = (query.keyword ?? '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const topic = query.topic?.trim() ?? '';
  if (terms.length === 0 && !topic) return [];
  const primary: Question[] = [];
  const optionOnly: Question[] = [];
  for (const question of bank) {
    if (query.chapterId != null && question.chapterId !== query.chapterId) continue;
    if (topic && !question.topics.includes(topic)) continue;
    if (terms.length === 0) {
      primary.push(question);
      continue;
    }
    const primaryText = [question.id, question.stem, ...question.topics].join('\n').toLowerCase();
    if (!terms.every((term) => primaryText.includes(term))) {
      const optionText = (question.options ?? []).map((option) => option.text).join('\n').toLowerCase();
      const fullText = `${primaryText}\n${optionText}`;
      if (terms.every((term) => fullText.includes(term))) optionOnly.push(question);
      continue;
    }
    primary.push(question);
  }
  return [...primary, ...optionOnly];
}

export function collectTopics(bank: readonly Question[]): TopicOption[] {
  const map = new Map<string, TopicOption>();
  for (const question of bank) {
    for (const topic of question.topics) {
      const key = `${question.chapterId}::${topic}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { topic, chapterId: question.chapterId, count: 1 });
      }
    }
  }
  return [...map.values()].sort(
    (a, b) => a.chapterId - b.chapterId || a.topic.localeCompare(b.topic, 'zh-Hans-CN'),
  );
}
