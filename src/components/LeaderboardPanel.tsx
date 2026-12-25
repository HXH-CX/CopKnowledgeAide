import { useEffect, useRef, useState } from 'react';
import { Check, Clock, Loader2, RefreshCw, Trash2, Trophy, Users } from 'lucide-react';
import { cn } from '../lib/cn';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';
import {
  deleteLeaderboardEntry,
  fetchLeaderboard,
  getCachedLeaderboard,
  getCommentsConfig,
  leaderboardErrorMessage,
  reportLeaderboard,
  type LeaderboardData,
  type LeaderboardEntry,
} from '../lib/commentsApi';
import { getCommentDeviceId } from '../lib/commentsDevice';
import { checkLeaderboardNickname, type LeaderboardReport } from '../core/motivation';
import { useAppStore } from '../store/useAppStore';
import { ConfirmDialog } from './ConfirmDialog';

interface LeaderboardPanelProps {
  localReport: LeaderboardReport;
}

function defaultNickname(): string {
  return `匿名同学#${getCommentDeviceId().slice(-4)}`;
}

function formatUpdatedAt(iso: string): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  const date = new Date(time + 8 * 60 * 60 * 1000);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()} ${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
}

function RankBadge({ rank }: { rank: number | null }) {
  if (rank === null) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg text-xs font-medium text-ink-secondary">
        —
      </span>
    );
  }
  return (
    <span
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
        rank === 1
          ? 'bg-primary text-white'
          : rank <= 3
            ? 'bg-primary-soft text-primary'
            : 'bg-bg text-ink-secondary',
      )}
    >
      {rank}
    </span>
  );
}

function EntryRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <li
      className={cn(
        'grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-btn border px-3 py-2.5',
        entry.isMe ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
      )}
    >
      <RankBadge rank={entry.rank} />
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink">
          <span className="truncate">{entry.nickname}</span>
          {entry.isMe ? (
            <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-white">我</span>
          ) : null}
        </p>
        <p className="mt-0.5 truncate text-xs text-ink-secondary">
          活跃 {entry.days} 天 · 连续打卡 {entry.streakDays} 天
          {entry.updatedAt ? ` · ${formatUpdatedAt(entry.updatedAt)} 更新` : ''}
        </p>
      </div>
      <div className="text-right">
        <p className="text-base font-semibold tabular-nums text-primary">{entry.score}</p>
        <p className="text-[11px] text-ink-secondary">积分</p>
      </div>
    </li>
  );
}

export function LeaderboardPanel({ localReport }: LeaderboardPanelProps) {
  const configured = getCommentsConfig() !== null;
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const [data, setData] = useState<LeaderboardData | null>(() => getCachedLeaderboard());
  const [loading, setLoading] = useState(configured && !getCachedLeaderboard());
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState(() => settings.leaderboardNickname || defaultNickname());
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const autoSyncedRef = useRef(false);
  const settingsRef = useRef(settings);
  const localReportRef = useRef(localReport);
  settingsRef.current = settings;
  localReportRef.current = localReport;

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    const run = async () => {
      const hasCache = getCachedLeaderboard() !== null;
      setLoading(!hasCache);
      try {
        const result = await fetchLeaderboard();
        if (cancelled) return;
        setData(result);
        setError(null);
        const currentSettings = settingsRef.current;
        if (!autoSyncedRef.current && currentSettings.leaderboardOptIn) {
          autoSyncedRef.current = true;
          const report = localReportRef.current;
          const currentScore = result.me?.score ?? 0;
          if (report.score >= 1 && report.score > currentScore) {
            const check = checkLeaderboardNickname(currentSettings.leaderboardNickname);
            if (check.ok) {
              try {
                setReporting(true);
                const reported = await reportLeaderboard({ nickname: check.text, ...report });
                if (cancelled) return;
                setData((previous) =>
                  previous
                    ? {
                        ...previous,
                        me: { ...reported.entry, rank: previous.me?.rank ?? null, isMe: true },
                      }
                    : previous,
                );
                fetchLeaderboard().then(
                  (fresh) => {
                    if (!cancelled) setData(fresh);
                  },
                  () => undefined,
                );
              } catch (reportError) {
                if (!cancelled) setActionError(leaderboardErrorMessage(reportError));
              } finally {
                if (!cancelled) setReporting(false);
              }
            }
          }
        }
      } catch (loadError) {
        if (!cancelled) setError(leaderboardErrorMessage(loadError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [configured]);

  if (!configured) {
    return (
      <section className="rounded-card border border-line bg-surface p-5 text-center shadow-card sm:p-6">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-bg text-ink-secondary">
          <Trophy size={20} />
        </div>
        <h2 className="mt-3 text-base font-semibold text-ink">排行榜尚未开放</h2>
        <p className="mx-auto mt-1 max-w-[420px] text-sm leading-relaxed text-ink-secondary">
          当前构建未配置匿名排行榜服务，本地打卡与成就仍可正常使用。
        </p>
      </section>
    );
  }

  async function refreshData(options: { silent?: boolean } = {}): Promise<void> {
    if (!options.silent) setLoading(true);
    try {
      const result = await fetchLeaderboard();
      setData(result);
      setError(null);
    } catch (loadError) {
      if (options.silent) setActionError(leaderboardErrorMessage(loadError));
      else setError(leaderboardErrorMessage(loadError));
    } finally {
      if (!options.silent) setLoading(false);
    }
  }

  async function submitReport(nickname: string, options: { silent?: boolean; successText?: string } = {}): Promise<boolean> {
    const report = localReportRef.current;
    if (report.score < 1) {
      if (!options.silent) setActionError('本周还没有有效刷题记录，先去刷几道题再上榜吧。');
      return false;
    }
    setReporting(true);
    setActionError(null);
    try {
      const reported = await reportLeaderboard({ nickname, ...report });
      setData((previous) =>
        previous
          ? {
              ...previous,
              me: { ...reported.entry, rank: previous.me?.rank ?? null, isMe: true },
            }
          : previous,
      );
      if (!options.silent) {
        setNotice(options.successText ?? `已同步本周成绩：${report.score} 分（活跃 ${report.days} 天）。`);
      }
      void refreshData({ silent: true });
      return true;
    } catch (reportError) {
      setActionError(leaderboardErrorMessage(reportError));
      return false;
    } finally {
      setReporting(false);
    }
  }

  async function handleJoin() {
    setNicknameError(null);
    setNotice(null);
    const check = checkLeaderboardNickname(nicknameDraft);
    if (!check.ok) {
      setNicknameError(check.message);
      return;
    }
    updateSettings({ leaderboardOptIn: true, leaderboardNickname: check.text });
    setNicknameDraft(check.text);
    if (localReport.score >= 1) {
      await submitReport(check.text, { successText: `已加入本周排行榜并同步 ${localReport.score} 分。` });
    } else {
      setNotice('已开启匿名上榜，本周完成刷题并回到本页后会自动同步成绩。');
    }
  }

  async function handleSaveNickname() {
    setNicknameError(null);
    setNotice(null);
    const check = checkLeaderboardNickname(nicknameDraft);
    if (!check.ok) {
      setNicknameError(check.message);
      return;
    }
    updateSettings({ leaderboardNickname: check.text });
    setNicknameDraft(check.text);
    const currentScore = data?.me?.score ?? 0;
    if (localReport.score >= 1 && (data?.me || localReport.score > currentScore)) {
      await submitReport(check.text, { successText: `昵称已更新为「${check.text}」。` });
    } else {
      setNotice('昵称已保存。');
    }
  }

  async function handleSync() {
    setNotice(null);
    setNicknameError(null);
    const check = checkLeaderboardNickname(settings.leaderboardNickname || nicknameDraft);
    if (!check.ok) {
      setNicknameError(check.message);
      return;
    }
    await submitReport(check.text);
  }

  async function handleDelete() {
    setConfirmDelete(false);
    setDeleting(true);
    setActionError(null);
    setNotice(null);
    try {
      await deleteLeaderboardEntry();
      updateSettings({ leaderboardOptIn: false });
      setNotice('已退出本周排行榜并删除我的成绩。');
      await refreshData();
    } catch (deleteError) {
      setActionError(leaderboardErrorMessage(deleteError));
    } finally {
      setDeleting(false);
    }
  }

  const optIn = settings.leaderboardOptIn;
  const me = data?.me ?? null;
  const localPending = localReport.score > (me?.score ?? 0);
  const weekRange = data ? `${data.weekStart} ~ ${data.weekEnd}` : '本周';
  const busy = reporting || deleting;

  return (
    <div className="space-y-5">
      <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <Trophy size={18} className="text-primary" />
              本周匿名排行榜
            </h2>
            <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
              {weekRange} · 每周一 00:00（北京时间）清零 · 展示前 {data?.limits.top ?? 50} 名
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshData()}
            disabled={loading || busy}
            className={cn(SECONDARY_BTN, 'h-10 px-3')}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            刷新
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-card bg-bg px-3 py-3">
            <p className="text-xs text-ink-secondary">我的本周积分</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-primary">{localReport.score}</p>
          </div>
          <div className="rounded-card bg-bg px-3 py-3">
            <p className="text-xs text-ink-secondary">活跃天数</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{localReport.days} 天</p>
          </div>
          <div className="rounded-card bg-bg px-3 py-3">
            <p className="text-xs text-ink-secondary">当前连续打卡</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{localReport.streakDays} 天</p>
          </div>
          <div className="rounded-card bg-bg px-3 py-3">
            <p className="text-xs text-ink-secondary">榜单名次</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {me ? (me.rank !== null ? `第 ${me.rank} 名` : '未进前 50') : optIn ? '待同步' : '未上榜'}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-card border border-line bg-bg p-3.5 sm:p-4">
          {optIn ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                  <Check size={15} className="text-primary" />
                  已开启匿名上榜
                </p>
                {me ? (
                  <p className="text-xs text-ink-secondary">
                    榜单成绩：{me.score} 分 · {me.nickname}
                    {me.rank !== null ? ` · 第 ${me.rank} 名` : ''}
                  </p>
                ) : (
                  <p className="text-xs text-ink-secondary">本周尚未同步到榜单</p>
                )}
              </div>
              {localPending && me ? (
                <p className="rounded-btn border border-warning bg-warning-soft px-3 py-2 text-xs text-ink">
                  本地本周已提高到 {localReport.score} 分，点击「同步本周成绩」更新榜单（同周积分只升不降）。
                </p>
              ) : null}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={nicknameDraft}
                  onChange={(event) => {
                    setNicknameDraft(event.target.value);
                    setNicknameError(null);
                  }}
                  maxLength={12}
                  aria-label="排行榜昵称"
                  placeholder="2–12 个字符的匿名昵称"
                  className="h-11 w-full rounded-btn border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-secondary/70 focus:border-primary focus:outline-none sm:h-10 sm:max-w-[240px]"
                />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void handleSaveNickname()}
                    disabled={busy}
                    className={cn(SECONDARY_BTN, 'h-11 w-full sm:h-10 sm:w-auto')}
                  >
                    保存昵称
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSync()}
                    disabled={busy || localReport.score < 1}
                    className={cn(PRIMARY_BTN, 'h-11 w-full sm:h-10 sm:w-auto')}
                  >
                    {reporting ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                    同步本周成绩
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <p className="text-xs text-ink-secondary">
                  退出后会立即删除你本周在榜单上的昵称与成绩。
                </p>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={busy}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-btn border border-danger bg-surface px-3.5 text-sm font-medium text-danger transition-colors hover:bg-danger hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  退出并删除成绩
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-ink">参加本周匿名排行榜</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary sm:text-sm">
                  默认不参与。开启后仅上报：匿名昵称、本周积分（每日有效刷题上限 100 分，周上限 700 分）、活跃天数与连续打卡天数；不保存 IP 明文，不上传做题内容，可随时退出并删除本周成绩。
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={nicknameDraft}
                  onChange={(event) => {
                    setNicknameDraft(event.target.value);
                    setNicknameError(null);
                  }}
                  maxLength={12}
                  aria-label="排行榜昵称"
                  placeholder="2–12 个字符的匿名昵称"
                  className="h-11 w-full rounded-btn border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-secondary/70 focus:border-primary focus:outline-none sm:h-10 sm:max-w-[240px]"
                />
                <button
                  type="button"
                  onClick={() => void handleJoin()}
                  disabled={busy}
                  className={cn(PRIMARY_BTN, 'h-11 w-full sm:h-10 sm:w-auto')}
                >
                  {reporting ? <Loader2 size={15} className="animate-spin" /> : <Trophy size={15} />}
                  {localReport.score >= 1 ? `开启并同步本周 ${localReport.score} 分` : '开启匿名上榜'}
                </button>
              </div>
            </div>
          )}
          {nicknameError ? (
            <p role="alert" className="mt-2 rounded-btn border border-danger bg-danger-soft px-3 py-2 text-xs text-danger">
              {nicknameError}
            </p>
          ) : null}
          {actionError ? (
            <p role="alert" className="mt-2 rounded-btn border border-danger bg-danger-soft px-3 py-2 text-xs text-danger">
              {actionError}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="mt-2 rounded-btn border border-primary bg-primary-soft px-3 py-2 text-xs text-primary">
              {notice}
            </p>
          ) : null}
        </div>
      </section>

      <section className="rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-semibold text-ink">
            <Users size={17} className="text-primary" />
            本周榜单
          </h3>
          <p className="flex items-center gap-1 text-xs text-ink-secondary">
            <Clock size={13} />
            同分按活跃天数、更新时间排序
          </p>
        </div>

        {error && !data ? (
          <div className="mt-4 rounded-card border border-danger bg-danger-soft p-4 text-center">
            <p className="text-sm text-danger">{error}</p>
            <button type="button" onClick={() => void refreshData()} className={cn(SECONDARY_BTN, 'mt-3')}>
              重新加载
            </button>
          </div>
        ) : loading && !data ? (
          <div className="flex min-h-[160px] items-center justify-center gap-2 text-sm text-ink-secondary">
            <Loader2 size={17} className="animate-spin text-primary" />
            正在加载排行榜…
          </div>
        ) : data && data.entries.length === 0 ? (
          <div className="mt-4 rounded-card border border-dashed border-line bg-bg px-4 py-8 text-center">
            <Trophy size={24} className="mx-auto text-ink-secondary" />
            <p className="mt-2 text-sm font-medium text-ink">本周还没有人上榜</p>
            <p className="mt-1 text-xs text-ink-secondary">完成几道题，成为本周第一位上榜的同学吧。</p>
          </div>
        ) : data ? (
          <>
            {error ? (
              <p className="mt-3 rounded-btn border border-warning bg-warning-soft px-3 py-2 text-xs text-ink">
                {error} 当前展示的是上次加载的榜单。
              </p>
            ) : null}
            <ul className="mt-4 space-y-2">
              {data.entries.map((entry) => (
                <EntryRow key={`${entry.rank ?? 'me'}-${entry.nickname}`} entry={entry} />
              ))}
            </ul>
            {me && me.rank === null ? (
              <div className="mt-3 rounded-btn border border-primary bg-primary-soft px-3 py-2.5 text-xs text-ink">
                我的成绩：{me.nickname} · {me.score} 分（活跃 {me.days} 天，连续打卡 {me.streakDays} 天），暂未进入前 {data.limits.top} 名。
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="退出并删除本周成绩？"
        description="删除后你将从本周匿名排行榜消失，已上报的本周积分与昵称无法恢复；之后可以重新开启上榜。"
        confirmLabel="退出并删除"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
