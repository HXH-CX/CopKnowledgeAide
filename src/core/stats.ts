import { isAutoGradedType, isFillType, isSubjectiveType, type Question, type QuestionType } from '../content/schema';

export interface StatsSource {
  answerLog: readonly { questionId: string; chapterId: number; correct: boolean }[];
  mistakes: Readonly<Record<string, unknown>>;
  favorites: readonly string[];
  subjectiveViewed: Readonly<Record<string, number>>;
  fillSubmitted: Readonly<Record<string, number>>;
}

export interface OverviewStats {
  uniqueDoneTotal: number;
  attempts: number;
  correctAttempts: number;
  accuracy: number | null;
  mistakeCount: number;
  favoriteCount: number;
  objectiveTotal: number;
  subjectiveTotal: number;
  subjectiveViewedTotal: number;
  fillTotal: number;
  fillSubmittedTotal: number;
}

export interface ChapterStat {
  chapterId: number;
  total: number;
  uniqueDone: number;
  attempts: number;
  correctAttempts: number;
  accuracy: number | null;
  mistakeCount: number;
  subjectiveTotal: number;
  subjectiveViewed: number;
  fillTotal: number;
  fillSubmitted: number;
}

export interface TopicStat {
  topic: string;
  chapterId: number;
  attempts: number;
  correctAttempts: number;
  wrongCount: number;
  accuracy: number;
}

export interface DailyActivity {
  date: string;
  label: string;
  attempts: number;
  correctAttempts: number;
  accuracy: number | null;
}

export interface ActivityLogEntry {
  questionId: string;
  correct: boolean;
  ts: number;
}

export interface DailyActivitySource {
  answerLog: readonly ActivityLogEntry[];
}

export interface TypeStat {
  type: QuestionType;
  attempts: number;
  correctAttempts: number;
  accuracy: number | null;
}

export const WEAK_MIN_ATTEMPTS = 5;
export const WEAK_ACCURACY_THRESHOLD = 0.6;
export const TOPIC_MIN_ATTEMPTS = 3;
export const TOPIC_TOP_LIMIT = 10;

export interface RecentPracticeSource {
  answerLog: readonly { questionId: string; ts: number }[];
  subjectiveViewed: Readonly<Record<string, number>>;
  fillSubmitted: Readonly<Record<string, number>>;
}

export interface RecentPractice {
  questionId: string;
  chapterId: number;
  kind: 'objective' | 'subjective';
  ts: number;
}

export function latestPractice(source: RecentPracticeSource, bank: readonly Question[]): RecentPractice | null {
  const byId = new Map(bank.map((question) => [question.id, question]));
  let latest: RecentPractice | null = null;
  const consider = (question: Question, kind: RecentPractice['kind'], ts: number) => {
    if (!latest || ts > latest.ts) {
      latest = { questionId: question.id, chapterId: question.chapterId, kind, ts };
    }
  };
  for (const entry of source.answerLog) {
    const question = byId.get(entry.questionId);
    if (!question || isSubjectiveType(question.type)) continue;
    consider(question, 'objective', entry.ts);
  }
  for (const [questionId, ts] of Object.entries(source.fillSubmitted)) {
    const question = byId.get(questionId);
    if (!question || !isFillType(question.type)) continue;
    consider(question, 'objective', ts);
  }
  for (const [questionId, ts] of Object.entries(source.subjectiveViewed)) {
    const question = byId.get(questionId);
    if (!question || !isSubjectiveType(question.type)) continue;
    consider(question, 'subjective', ts);
  }
  return latest;
}

interface LoggedQuestion {
  question: Question;
  correct: boolean;
}

function collectLoggedQuestions(state: Pick<StatsSource, 'answerLog'>, bank: readonly Question[]): LoggedQuestion[] {
  const byId = new Map(bank.map((question) => [question.id, question]));
  return state.answerLog.flatMap((entry) => {
    const question = byId.get(entry.questionId);
    return question && isAutoGradedType(question.type) ? [{ question, correct: entry.correct }] : [];
  });
}

function submittedFillIds(state: StatsSource, bank: readonly Question[]): Set<string> {
  const fillIds = new Set(bank.filter((question) => isFillType(question.type)).map((question) => question.id));
  const ids = new Set<string>();
  for (const questionId of Object.keys(state.fillSubmitted)) {
    if (fillIds.has(questionId)) ids.add(questionId);
  }
  for (const entry of state.answerLog) {
    if (fillIds.has(entry.questionId)) ids.add(entry.questionId);
  }
  return ids;
}

function viewedSubjectiveIds(state: StatsSource, bank: readonly Question[]): string[] {
  const subjectiveIds = new Set(
    bank.filter((question) => isSubjectiveType(question.type)).map((question) => question.id),
  );
  return Object.keys(state.subjectiveViewed).filter((id) => subjectiveIds.has(id));
}

export function overview(state: StatsSource, bank: readonly Question[]): OverviewStats {
  const validIds = new Set(bank.map((question) => question.id));
  const logged = collectLoggedQuestions(state, bank);
  const fillDone = submittedFillIds(state, bank);
  const viewed = viewedSubjectiveIds(state, bank);
  const doneIds = new Set([...logged.map((item) => item.question.id), ...fillDone, ...viewed]);
  const correctAttempts = logged.filter((item) => item.correct).length;
  const attempts = logged.length;
  return {
    uniqueDoneTotal: doneIds.size,
    attempts,
    correctAttempts,
    accuracy: attempts > 0 ? correctAttempts / attempts : null,
    mistakeCount: Object.keys(state.mistakes).filter((id) => validIds.has(id)).length,
    favoriteCount: state.favorites.filter((id) => validIds.has(id)).length,
    objectiveTotal: bank.filter((question) => !isSubjectiveType(question.type)).length,
    subjectiveTotal: bank.filter((question) => isSubjectiveType(question.type)).length,
    subjectiveViewedTotal: viewed.length,
    fillTotal: bank.filter((question) => isFillType(question.type)).length,
    fillSubmittedTotal: fillDone.size,
  };
}

export function chapterStats(state: StatsSource, bank: readonly Question[]): ChapterStat[] {
  const rows = new Map<number, ChapterStat>();
  for (const question of bank) {
    const existing = rows.get(question.chapterId);
    if (existing) {
      existing.total += 1;
      if (isSubjectiveType(question.type)) existing.subjectiveTotal += 1;
      if (isFillType(question.type)) existing.fillTotal += 1;
    } else {
      rows.set(question.chapterId, {
        chapterId: question.chapterId,
        total: 1,
        uniqueDone: 0,
        attempts: 0,
        correctAttempts: 0,
        accuracy: null,
        mistakeCount: 0,
        subjectiveTotal: isSubjectiveType(question.type) ? 1 : 0,
        subjectiveViewed: 0,
        fillTotal: isFillType(question.type) ? 1 : 0,
        fillSubmitted: 0,
      });
    }
  }

  const doneByChapter = new Map<number, Set<string>>();
  const addDone = (chapterId: number, questionId: string) => {
    let done = doneByChapter.get(chapterId);
    if (!done) {
      done = new Set();
      doneByChapter.set(chapterId, done);
    }
    done.add(questionId);
  };

  for (const { question, correct } of collectLoggedQuestions(state, bank)) {
    const row = rows.get(question.chapterId);
    if (!row) continue;
    row.attempts += 1;
    if (correct) row.correctAttempts += 1;
    addDone(question.chapterId, question.id);
  }

  const byId = new Map(bank.map((question) => [question.id, question]));
  for (const questionId of submittedFillIds(state, bank)) {
    const question = byId.get(questionId);
    if (!question) continue;
    const row = rows.get(question.chapterId);
    if (!row) continue;
    row.fillSubmitted += 1;
    addDone(question.chapterId, question.id);
  }

  for (const questionId of Object.keys(state.subjectiveViewed)) {
    const question = byId.get(questionId);
    if (!question || !isSubjectiveType(question.type)) continue;
    const row = rows.get(question.chapterId);
    if (!row) continue;
    row.subjectiveViewed += 1;
    addDone(question.chapterId, question.id);
  }

  for (const questionId of Object.keys(state.mistakes)) {
    const question = byId.get(questionId);
    if (!question) continue;
    const row = rows.get(question.chapterId);
    if (row) row.mistakeCount += 1;
  }

  return [...rows.values()]
    .map((row) => ({
      ...row,
      uniqueDone: doneByChapter.get(row.chapterId)?.size ?? 0,
      accuracy: row.attempts > 0 ? row.correctAttempts / row.attempts : null,
    }))
    .sort((a, b) => a.chapterId - b.chapterId);
}

export function weakChapters(state: StatsSource, bank: readonly Question[]): ChapterStat[] {
  return chapterStats(state, bank)
    .filter(
      (row) =>
        row.attempts >= WEAK_MIN_ATTEMPTS && row.accuracy !== null && row.accuracy < WEAK_ACCURACY_THRESHOLD,
    )
    .sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1));
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dailyActivity(
  state: DailyActivitySource,
  bank: readonly Question[],
  days = 7,
  now = Date.now(),
): DailyActivity[] {
  const byId = new Map(bank.map((question) => [question.id, question]));
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const buckets = new Map<string, { date: string; label: string; attempts: number; correctAttempts: number }>();
  const ordered: { date: string; label: string; attempts: number; correctAttempts: number }[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - offset);
    const item = {
      date: localDateKey(day),
      label: `${day.getMonth() + 1}/${day.getDate()}`,
      attempts: 0,
      correctAttempts: 0,
    };
    buckets.set(item.date, item);
    ordered.push(item);
  }
  for (const entry of state.answerLog) {
    const question = byId.get(entry.questionId);
    if (!question || !isAutoGradedType(question.type)) continue;
    const bucket = buckets.get(localDateKey(new Date(entry.ts)));
    if (!bucket) continue;
    bucket.attempts += 1;
    if (entry.correct) bucket.correctAttempts += 1;
  }
  return ordered.map((item) => ({
    ...item,
    accuracy: item.attempts > 0 ? item.correctAttempts / item.attempts : null,
  }));
}

const AUTO_TYPE_ORDER: QuestionType[] = ['single', 'multiple', 'judge'];

export function typeStats(state: Pick<StatsSource, 'answerLog'>, bank: readonly Question[]): TypeStat[] {
  const logged = collectLoggedQuestions(state, bank);
  return AUTO_TYPE_ORDER.filter((type) => bank.some((question) => question.type === type)).map((type) => {
    const entries = logged.filter((item) => item.question.type === type);
    const correctAttempts = entries.filter((item) => item.correct).length;
    return {
      type,
      attempts: entries.length,
      correctAttempts,
      accuracy: entries.length > 0 ? correctAttempts / entries.length : null,
    };
  });
}

export function topicStats(state: StatsSource, bank: readonly Question[]): TopicStat[] {
  const rows = new Map<string, TopicStat>();
  for (const { question, correct } of collectLoggedQuestions(state, bank)) {
    for (const topic of question.topics) {
      const key = `${question.chapterId}::${topic}`;
      let row = rows.get(key);
      if (!row) {
        row = {
          topic,
          chapterId: question.chapterId,
          attempts: 0,
          correctAttempts: 0,
          wrongCount: 0,
          accuracy: 0,
        };
        rows.set(key, row);
      }
      row.attempts += 1;
      if (correct) {
        row.correctAttempts += 1;
      } else {
        row.wrongCount += 1;
      }
    }
  }

  return [...rows.values()]
    .filter((row) => row.attempts >= TOPIC_MIN_ATTEMPTS)
    .map((row) => ({ ...row, accuracy: row.correctAttempts / row.attempts }))
    .sort(
      (a, b) =>
        b.wrongCount - a.wrongCount ||
        a.accuracy - b.accuracy ||
        a.topic.localeCompare(b.topic, 'zh-Hans-CN'),
    )
    .slice(0, TOPIC_TOP_LIMIT);
}
