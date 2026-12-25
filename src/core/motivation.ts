import { isAutoGradedType, isFillType, isSubjectiveType, type Question } from '../content/schema';
import { LIMITS, addDays, beijingDayKey, beijingWeekStart, moderateContent, validateText } from './commentsRules';
import { chapterStats, overview, type StatsSource } from './stats';

export const DAILY_GOAL_OPTIONS = [10, 20, 30, 50] as const;
export type DailyGoal = (typeof DAILY_GOAL_OPTIONS)[number];
export const DEFAULT_DAILY_GOAL: DailyGoal = 20;
export const DAILY_SCORE_CAP = 100;
export const WEEKLY_SCORE_CAP = 700;
export const MAX_REPORT_STREAK_DAYS = 60;

export interface MotivationSource extends StatsSource {
  answerLog: readonly { questionId: string; chapterId: number; correct: boolean; ts: number }[];
  examRecords: readonly unknown[];
}

export interface DailyGoalProgress {
  today: string;
  todayCount: number;
  goal: DailyGoal;
  percent: number;
  met: boolean;
  remaining: number;
  recent: { date: string; label: string; count: number; met: boolean; isToday: boolean }[];
}

export interface StreakStats {
  current: number;
  longest: number;
  practicedToday: boolean;
  activeDays: number;
}

export interface WeeklyProgress {
  weekStart: string;
  weekEnd: string;
  score: number;
  activeDays: number;
  days: { date: string; label: string; count: number; capped: number; isToday: boolean }[];
}

export interface LeaderboardReport {
  score: number;
  days: number;
  streakDays: number;
}

export type AchievementIcon =
  | 'sparkles'
  | 'target'
  | 'layers'
  | 'book'
  | 'trophy'
  | 'flame'
  | 'calendar'
  | 'shield'
  | 'heart'
  | 'clipboard'
  | 'star';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: AchievementIcon;
  current: number;
  target: number;
  unit: '题' | '天' | '次' | '%';
  progress: number;
  unlocked: boolean;
}

const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

function dayLabel(dayKey: string): string {
  const [, month, day] = dayKey.split('-').map(Number);
  return `${month}/${day}`;
}

function clampGoal(goal: number): DailyGoal {
  return DAILY_GOAL_OPTIONS.find((option) => option === goal) ?? DEFAULT_DAILY_GOAL;
}

// 有效刷题：按北京时间自然日去重统计当日做过的题（自动判分题作答、填空提交、主观题看答案各计 1）
export function effectiveDailyCounts(source: MotivationSource, bank: readonly Question[]): Map<string, number> {
  const byId = new Map(bank.map((question) => [question.id, question]));
  const seenByDay = new Map<string, Set<string>>();
  const mark = (questionId: string, ts: number) => {
    if (!Number.isFinite(ts)) return;
    const day = beijingDayKey(ts);
    let seen = seenByDay.get(day);
    if (!seen) {
      seen = new Set();
      seenByDay.set(day, seen);
    }
    seen.add(questionId);
  };
  for (const entry of source.answerLog) {
    const question = byId.get(entry.questionId);
    if (!question || !isAutoGradedType(question.type)) continue;
    mark(question.id, entry.ts);
  }
  for (const [questionId, ts] of Object.entries(source.fillSubmitted)) {
    const question = byId.get(questionId);
    if (!question || !isFillType(question.type)) continue;
    mark(question.id, ts);
  }
  for (const [questionId, ts] of Object.entries(source.subjectiveViewed)) {
    const question = byId.get(questionId);
    if (!question || !isSubjectiveType(question.type)) continue;
    mark(question.id, ts);
  }
  const counts = new Map<string, number>();
  for (const [day, seen] of seenByDay) counts.set(day, seen.size);
  return counts;
}

export function dailyGoalProgress(
  source: MotivationSource,
  bank: readonly Question[],
  goal: number = DEFAULT_DAILY_GOAL,
  now = Date.now(),
): DailyGoalProgress {
  const normalizedGoal = clampGoal(goal);
  const counts = effectiveDailyCounts(source, bank);
  const today = beijingDayKey(now);
  const todayCount = counts.get(today) ?? 0;
  const recent: DailyGoalProgress['recent'] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    const count = counts.get(date) ?? 0;
    recent.push({
      date,
      label: dayLabel(date),
      count,
      met: count >= normalizedGoal,
      isToday: date === today,
    });
  }
  return {
    today,
    todayCount,
    goal: normalizedGoal,
    percent: Math.min(100, Math.round((todayCount / normalizedGoal) * 100)),
    met: todayCount >= normalizedGoal,
    remaining: Math.max(0, normalizedGoal - todayCount),
    recent,
  };
}

export function streakStats(source: MotivationSource, bank: readonly Question[], now = Date.now()): StreakStats {
  const counts = effectiveDailyCounts(source, bank);
  const today = beijingDayKey(now);
  const practicedToday = (counts.get(today) ?? 0) > 0;
  let anchor = practicedToday ? today : (counts.get(addDays(today, -1)) ?? 0) > 0 ? addDays(today, -1) : null;
  let current = 0;
  while (anchor && (counts.get(anchor) ?? 0) > 0) {
    current += 1;
    anchor = addDays(anchor, -1);
  }
  const days = [...counts.keys()].filter((day) => (counts.get(day) ?? 0) > 0).sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    if (run > longest) longest = run;
    previous = day;
  }
  return { current, longest: Math.max(longest, current), practicedToday, activeDays: days.length };
}

export function weeklyProgress(source: MotivationSource, bank: readonly Question[], now = Date.now()): WeeklyProgress {
  const counts = effectiveDailyCounts(source, bank);
  const today = beijingDayKey(now);
  const weekStart = beijingWeekStart(now);
  const weekEnd = addDays(weekStart, 6);
  const days: WeeklyProgress['days'] = [];
  let score = 0;
  let activeDays = 0;
  for (let index = 0; index < 7; index += 1) {
    const date = addDays(weekStart, index);
    const count = counts.get(date) ?? 0;
    const capped = Math.min(DAILY_SCORE_CAP, count);
    score += capped;
    if (count > 0) activeDays += 1;
    days.push({ date, label: WEEKDAY_LABELS[index], count, capped, isToday: date === today });
  }
  return { weekStart, weekEnd, score, activeDays, days };
}

export function buildLeaderboardReport(
  source: MotivationSource,
  bank: readonly Question[],
  now = Date.now(),
): LeaderboardReport {
  const weekly = weeklyProgress(source, bank, now);
  const streak = streakStats(source, bank, now);
  return {
    score: Math.min(WEEKLY_SCORE_CAP, weekly.score),
    days: weekly.activeDays,
    streakDays: Math.min(MAX_REPORT_STREAK_DAYS, streak.current),
  };
}

function cappedProgress(current: number, target: number): number {
  if (target <= 0) return 1;
  return Math.max(0, Math.min(1, current / target));
}

export function achievements(
  source: MotivationSource,
  bank: readonly Question[],
  now = Date.now(),
): Achievement[] {
  const summary = overview(source, bank);
  const chapters = chapterStats(source, bank);
  const counts = effectiveDailyCounts(source, bank);
  const streak = streakStats(source, bank, now);
  const byId = new Map(bank.map((question) => [question.id, question]));
  const challengeCorrect = new Set<string>();
  for (const entry of source.answerLog) {
    if (!entry.correct) continue;
    const question = byId.get(entry.questionId);
    if (question && isAutoGradedType(question.type) && question.difficulty === 'challenge') {
      challengeCorrect.add(question.id);
    }
  }
  const maxDayCount = [...counts.values()].reduce((max, count) => Math.max(max, count), 0);
  const totalQuestions = Math.max(1, bank.length);
  const startedChapters = chapters.filter((row) => row.uniqueDone > 0).length;
  const chapterTotal = Math.max(1, chapters.length);
  const bestChapterRatio = chapters.reduce((best, row) => {
    if (row.total <= 0) return best;
    return Math.max(best, row.uniqueDone / row.total);
  }, 0);

  const definitions: Omit<Achievement, 'progress' | 'unlocked'>[] = [
    {
      id: 'first-step',
      title: '初来乍到',
      description: '完成第 1 道题，开启计组复习',
      icon: 'sparkles',
      current: Math.min(summary.uniqueDoneTotal, 1),
      target: 1,
      unit: '题',
    },
    {
      id: 'fifty',
      title: '小试牛刀',
      description: '累计完成 50 道不同题目',
      icon: 'target',
      current: Math.min(summary.uniqueDoneTotal, 50),
      target: 50,
      unit: '题',
    },
    {
      id: 'hundred',
      title: '百题斩',
      description: '累计完成 100 道不同题目',
      icon: 'layers',
      current: Math.min(summary.uniqueDoneTotal, 100),
      target: 100,
      unit: '题',
    },
    {
      id: 'three-hundred',
      title: '题海泛舟',
      description: '累计完成 300 道不同题目',
      icon: 'book',
      current: Math.min(summary.uniqueDoneTotal, 300),
      target: 300,
      unit: '题',
    },
    {
      id: 'full-bank',
      title: '全库通关',
      description: `完成题库全部 ${bank.length} 道题`,
      icon: 'trophy',
      current: Math.min(summary.uniqueDoneTotal, totalQuestions),
      target: totalQuestions,
      unit: '题',
    },
    {
      id: 'hundred-correct',
      title: '答对百题',
      description: '累计答对 100 道自动判分题',
      icon: 'shield',
      current: Math.min(summary.correctAttempts, 100),
      target: 100,
      unit: '题',
    },
    {
      id: 'sharp-shooter',
      title: '稳扎稳打',
      description: '累计作答满 100 次且正确率不低于 80%',
      icon: 'target',
      current: Math.min(summary.attempts, 100),
      target: 100,
      unit: '次',
    },
    {
      id: 'streak-3',
      title: '三日连击',
      description: '连续 3 天保持有效刷题',
      icon: 'flame',
      current: Math.min(streak.longest, 3),
      target: 3,
      unit: '天',
    },
    {
      id: 'streak-7',
      title: '七日不断',
      description: '连续 7 天保持有效刷题',
      icon: 'flame',
      current: Math.min(streak.longest, 7),
      target: 7,
      unit: '天',
    },
    {
      id: 'streak-14',
      title: '半月坚持',
      description: '连续 14 天保持有效刷题',
      icon: 'calendar',
      current: Math.min(streak.longest, 14),
      target: 14,
      unit: '天',
    },
    {
      id: 'daily-20',
      title: '单日达标',
      description: '任意一天有效刷题达到 20 道',
      icon: 'calendar',
      current: Math.min(maxDayCount, 20),
      target: 20,
      unit: '题',
    },
    {
      id: 'chapter-master',
      title: '章节通关',
      description: '任意一章完成度达到 100%',
      icon: 'star',
      current: Math.round(bestChapterRatio * 100),
      target: 100,
      unit: '%',
    },
    {
      id: 'all-chapters',
      title: '全面开花',
      description: '每一章都至少完成 1 道题',
      icon: 'layers',
      current: Math.min(startedChapters, chapterTotal),
      target: chapterTotal,
      unit: '题',
    },
    {
      id: 'challenge-5',
      title: '挑战者',
      description: '答对 5 道挑战难度题目',
      icon: 'shield',
      current: Math.min(challengeCorrect.size, 5),
      target: 5,
      unit: '题',
    },
    {
      id: 'fill-10',
      title: '填空能手',
      description: '提交 10 道填空题对照内置答案',
      icon: 'clipboard',
      current: Math.min(summary.fillSubmittedTotal, 10),
      target: 10,
      unit: '题',
    },
    {
      id: 'favorites-5',
      title: '收藏家',
      description: '收藏 5 道值得回看的题目',
      icon: 'heart',
      current: Math.min(summary.favoriteCount, 5),
      target: 5,
      unit: '题',
    },
    {
      id: 'exam-3',
      title: '模考达人',
      description: '完成 3 次模拟考试',
      icon: 'clipboard',
      current: Math.min(source.examRecords.length, 3),
      target: 3,
      unit: '次',
    },
  ];

  return definitions.map((item) => {
    const unlocked =
      item.id === 'sharp-shooter'
        ? summary.attempts >= 100 && (summary.accuracy ?? 0) >= 0.8
        : item.id === 'chapter-master'
          ? bestChapterRatio >= 1
          : item.current >= item.target;
    return {
      ...item,
      progress: unlocked ? 1 : cappedProgress(item.current, item.target),
      unlocked,
    };
  });
}

export function achievementSummary(list: readonly Achievement[]): { unlocked: number; total: number } {
  return {
    unlocked: list.filter((item) => item.unlocked).length,
    total: list.length,
  };
}

export type NicknameCheck = { ok: true; text: string } | { ok: false; message: string };

export function checkLeaderboardNickname(raw: unknown): NicknameCheck {
  const result = validateText(raw, {
    min: LIMITS.leaderboardNicknameMin,
    max: LIMITS.leaderboardNicknameMax,
    multiline: false,
  });
  if (!result.ok) {
    return { ok: false, message: `昵称需为 ${LIMITS.leaderboardNicknameMin}–${LIMITS.leaderboardNicknameMax} 个字符。` };
  }
  if (!/[A-Za-z0-9\u3400-\u9fff]/u.test(result.text)) {
    return { ok: false, message: '昵称需包含文字、字母或数字。' };
  }
  const moderation = moderateContent({ body: result.text });
  if (!moderation.allowed) {
    return { ok: false, message: moderation.suggestion || '昵称未通过合规检测，请修改后重试。' };
  }
  return { ok: true, text: result.text };
}
