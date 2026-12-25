import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  ClipboardList,
  Flame,
  Heart,
  Layers,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { QUESTIONS } from '../content';
import {
  DAILY_GOAL_OPTIONS,
  achievementSummary,
  achievements,
  buildLeaderboardReport,
  dailyGoalProgress,
  streakStats,
  type AchievementIcon,
  type DailyGoal,
  type MotivationSource,
} from '../core/motivation';
import { LeaderboardPanel } from '../components/LeaderboardPanel';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../lib/cn';
import { PRIMARY_BTN } from '../lib/ui';

const ACHIEVEMENT_ICONS: Record<AchievementIcon, LucideIcon> = {
  sparkles: Sparkles,
  target: Target,
  layers: Layers,
  book: BookOpen,
  trophy: Trophy,
  flame: Flame,
  calendar: CalendarCheck,
  shield: Shield,
  heart: Heart,
  clipboard: ClipboardList,
  star: Star,
};

type TabKey = 'checkin' | 'leaderboard';

export function MotivationPage() {
  const answerLog = useAppStore((state) => state.answerLog);
  const mistakes = useAppStore((state) => state.mistakes);
  const favorites = useAppStore((state) => state.favorites);
  const fillSubmitted = useAppStore((state) => state.fillSubmitted);
  const subjectiveViewed = useAppStore((state) => state.subjectiveViewed);
  const examRecords = useAppStore((state) => state.examRecords);
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const [tab, setTab] = useState<TabKey>('checkin');

  const source = useMemo<MotivationSource>(
    () => ({ answerLog, mistakes, favorites, fillSubmitted, subjectiveViewed, examRecords }),
    [answerLog, mistakes, favorites, fillSubmitted, subjectiveViewed, examRecords],
  );

  const goalProgress = dailyGoalProgress(source, QUESTIONS, settings.dailyGoal);
  const streak = streakStats(source, QUESTIONS);
  const achievementList = achievements(source, QUESTIONS);
  const achievementInfo = achievementSummary(achievementList);
  const localReport = buildLeaderboardReport(source, QUESTIONS);

  const handleGoalChange = (goal: DailyGoal) => {
    updateSettings({ dailyGoal: goal });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">刷题激励</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            每日打卡、成就徽章与可选匿名周榜，给期末复习一点正反馈；打卡与成就全部在本机离线计算。
          </p>
        </div>
        <Link to="/practice" className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}>
          去刷题
          <ChevronRight size={16} />
        </Link>
      </div>

      <div role="tablist" aria-label="刷题激励视图" className="flex gap-2 border-b border-line pb-3">
        <button
          type="button"
          role="tab"
          id="motivation-tab-checkin"
          aria-selected={tab === 'checkin'}
          aria-controls="motivation-panel-checkin"
          onClick={() => setTab('checkin')}
          className={cn(
            'inline-flex h-10 items-center gap-1.5 rounded-btn px-4 text-sm transition-colors',
            tab === 'checkin' ? 'bg-primary font-medium text-white' : 'border border-line bg-surface text-ink-secondary hover:text-ink',
          )}
        >
          <Award size={15} />
          打卡与成就
        </button>
        <button
          type="button"
          role="tab"
          id="motivation-tab-leaderboard"
          aria-selected={tab === 'leaderboard'}
          aria-controls="motivation-panel-leaderboard"
          onClick={() => setTab('leaderboard')}
          className={cn(
            'inline-flex h-10 items-center gap-1.5 rounded-btn px-4 text-sm transition-colors',
            tab === 'leaderboard' ? 'bg-primary font-medium text-white' : 'border border-line bg-surface text-ink-secondary hover:text-ink',
          )}
        >
          <Trophy size={15} />
          每周排行榜
        </button>
      </div>

      {tab === 'checkin' ? (
        <div
          id="motivation-panel-checkin"
          role="tabpanel"
          aria-labelledby="motivation-tab-checkin"
          className="space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">今日打卡</h2>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
                    goalProgress.met ? 'bg-success-soft text-success' : 'bg-bg text-ink-secondary',
                  )}
                >
                  {goalProgress.met ? (
                    <>
                      <Check size={13} />
                      今日已达标
                    </>
                  ) : (
                    `还差 ${goalProgress.remaining} 道达标`
                  )}
                </span>
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tabular-nums text-primary sm:text-5xl">{goalProgress.todayCount}</span>
                <span className="text-sm text-ink-secondary sm:text-base">/ {goalProgress.goal} 道</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                有效刷题按北京时间自然日去重统计：当天做过的不同题目，自动判分题作答、填空题提交、主观题看答案各计 1 道，重复作答同一题不重复计数。
              </p>
              <div
                className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-bg"
                role="progressbar"
                aria-label="今日打卡进度"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={goalProgress.percent}
              >
                <div
                  className={cn('h-full rounded-full transition-all', goalProgress.met ? 'bg-success' : 'bg-primary')}
                  style={{ width: `${goalProgress.percent}%` }}
                />
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-ink-secondary sm:text-sm">每日目标</span>
                {DAILY_GOAL_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={settings.dailyGoal === option}
                    onClick={() => handleGoalChange(option)}
                    className={cn(
                      'h-10 min-w-[56px] rounded-btn border px-3 text-sm transition-colors',
                      settings.dailyGoal === option
                        ? 'border-primary bg-primary font-medium text-white'
                        : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary',
                    )}
                  >
                    {option} 道
                  </button>
                ))}
              </div>
            </section>

            <section className="flex flex-col rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Flame size={18} />
                </span>
                <h2 className="text-base font-semibold text-ink">连续打卡</h2>
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tabular-nums text-ink">{streak.current}</span>
                <span className="text-sm text-ink-secondary">天</span>
              </div>
              <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
                {streak.practicedToday
                  ? '今日已打卡，保持节奏。'
                  : streak.current > 0
                    ? '今日还未打卡，别让连续记录断掉。'
                    : '今天刷 1 道题即可开始连续打卡。'}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-card bg-bg px-3 py-2.5">
                  <dt className="text-xs text-ink-secondary">最长连续</dt>
                  <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">{streak.longest} 天</dd>
                </div>
                <div className="rounded-card bg-bg px-3 py-2.5">
                  <dt className="text-xs text-ink-secondary">累计打卡</dt>
                  <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">{streak.activeDays} 天</dd>
                </div>
              </dl>
              <Link to="/practice" className={cn(PRIMARY_BTN, 'mt-4 w-full lg:mt-auto')}>
                {goalProgress.met ? '继续刷题' : '去完成今日目标'}
                <ChevronRight size={16} />
              </Link>
            </section>
          </div>

          <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">近 7 天打卡</h2>
              <p className="text-xs text-ink-secondary">每日完成 {goalProgress.goal} 道即达标</p>
            </div>
            <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
              {goalProgress.recent.map((day) => (
                <div
                  key={day.date}
                  className={cn(
                    'flex flex-col items-center rounded-btn border px-1 py-2 text-center',
                    day.isToday ? 'border-primary bg-primary-soft' : day.count > 0 ? 'border-line bg-bg' : 'border-line bg-surface',
                  )}
                >
                  <span className="text-[10px] text-ink-secondary sm:text-[11px]">{day.isToday ? '今天' : day.label}</span>
                  <span
                    className={cn(
                      'mt-1.5 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums sm:h-8 sm:w-8',
                      day.met
                        ? 'bg-primary text-white'
                        : day.count > 0
                          ? 'bg-surface text-ink ring-1 ring-primary'
                          : 'bg-bg text-ink-secondary',
                    )}
                  >
                    {day.count}
                  </span>
                  <span className="mt-1 text-[10px] text-ink-secondary sm:text-[11px]">{day.met ? '达标' : day.count > 0 ? '未达标' : '—'}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
                <Award size={18} className="text-primary" />
                成就徽章
              </h2>
              <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary">
                已解锁 {achievementInfo.unlocked} / {achievementInfo.total}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {achievementList.map((item) => {
                const Icon = ACHIEVEMENT_ICONS[item.icon];
                return (
                  <article
                    key={item.id}
                    className={cn(
                      'rounded-card border p-3.5 transition-colors',
                      item.unlocked ? 'border-primary bg-primary-soft' : 'border-line bg-bg',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                          item.unlocked ? 'bg-primary text-white' : 'bg-surface text-ink-secondary',
                        )}
                      >
                        <Icon size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className={cn('truncate text-sm font-semibold', item.unlocked ? 'text-primary' : 'text-ink')}>
                            {item.title}
                          </h3>
                          {item.unlocked ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-white">
                              <Check size={11} />
                              已解锁
                            </span>
                          ) : (
                            <span className="shrink-0 text-[11px] tabular-nums text-ink-secondary">
                              {Math.round(item.progress * 100)}%
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{item.description}</p>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                          <div
                            className={cn('h-full rounded-full transition-all', item.unlocked ? 'bg-primary' : 'bg-ink-secondary')}
                            style={{ width: `${Math.round(item.progress * 100)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] tabular-nums text-ink-secondary">
                          {item.current} / {item.target} {item.unit}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-ink-secondary">
              成就由本机学习记录实时派生，不额外保存进度；连续打卡与单日达标依据历史答题、填空提交与主观题看答案记录计算。清除学习数据或导入备份后会随之重新计算。
            </p>
          </section>
        </div>
      ) : (
        <div
          id="motivation-panel-leaderboard"
          role="tabpanel"
          aria-labelledby="motivation-tab-leaderboard"
        >
          <LeaderboardPanel localReport={localReport} />
        </div>
      )}
    </div>
  );
}
