import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BarChart3, CheckCircle2, Database, Download, Trash2, Upload } from 'lucide-react';
import { CHAPTERS, getChapterById } from '../content/chapters';
import { QUESTIONS } from '../content';
import {
  chapterStats,
  dailyActivity,
  overview,
  topicStats,
  typeStats,
  weakChapters,
  WEAK_ACCURACY_THRESHOLD,
  WEAK_MIN_ATTEMPTS,
} from '../core/stats';
import { TYPE_LABELS } from '../content/labels';
import { useAppStore } from '../store/useAppStore';
import { Badge } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { cn } from '../lib/cn';
import { formatPercent } from '../lib/format';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';
import { BACKUP_MAX_BYTES, parseBackup, serializeBackup } from '../lib/backup';

interface Notice {
  tone: 'success' | 'danger';
  text: string;
}

export function ReportPage() {
  const answerLog = useAppStore((state) => state.answerLog);
  const mistakes = useAppStore((state) => state.mistakes);
  const favorites = useAppStore((state) => state.favorites);
  const subjectiveViewed = useAppStore((state) => state.subjectiveViewed);
  const fillSubmitted = useAppStore((state) => state.fillSubmitted);
  const examRecords = useAppStore((state) => state.examRecords);
  const activeExam = useAppStore((state) => state.activeExam);
  const importBackup = useAppStore((state) => state.importBackup);
  const clearAllData = useAppStore((state) => state.clearAllData);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const report = useMemo(() => {
    const source = { answerLog, mistakes, favorites, subjectiveViewed, fillSubmitted };
    return {
      overview: overview(source, QUESTIONS),
      chapters: chapterStats(source, QUESTIONS),
      weak: weakChapters(source, QUESTIONS),
      topics: topicStats(source, QUESTIONS),
      daily: dailyActivity(source, QUESTIONS),
      types: typeStats(source, QUESTIONS),
    };
  }, [answerLog, mistakes, favorites, subjectiveViewed, fillSubmitted]);

  const weekAttempts = report.daily.reduce((sum, day) => sum + day.attempts, 0);
  const weekCorrect = report.daily.reduce((sum, day) => sum + day.correctAttempts, 0);
  const weekAccuracy = weekAttempts > 0 ? weekCorrect / weekAttempts : null;
  const maxDailyAttempts = Math.max(1, ...report.daily.map((day) => day.attempts));

  const weakIds = new Set(report.weak.map((row) => row.chapterId));
  const chapterRows = CHAPTERS.map((chapter) => {
    const stat = report.chapters.find((row) => row.chapterId === chapter.id);
    return {
      chapter,
      stat: stat ?? {
        chapterId: chapter.id,
        total: 0,
        uniqueDone: 0,
        attempts: 0,
        correctAttempts: 0,
        accuracy: null,
        mistakeCount: 0,
        subjectiveTotal: 0,
        subjectiveViewed: 0,
        fillTotal: 0,
        fillSubmitted: 0,
      },
    };
  });
  const hasAnyData =
    answerLog.length > 0 ||
    Object.keys(mistakes).length > 0 ||
    favorites.length > 0 ||
    Object.keys(subjectiveViewed).length > 0 ||
    Object.keys(fillSubmitted).length > 0 ||
    examRecords.length > 0 ||
    activeExam !== null;

  const handleExport = () => {
    const blob = new Blob([serializeBackup(useAppStore.getState())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    link.href = url;
    link.download = `copknow-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice({ tone: 'success', text: '已导出学习数据备份（JSON 文件）。' });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > BACKUP_MAX_BYTES) {
      setNotice({ tone: 'danger', text: '导入失败：备份文件过大（最大 2 MB）。' });
      return;
    }
    try {
      const data = parseBackup(await file.text());
      importBackup(data);
      setNotice({
        tone: 'success',
        text: `已导入学习数据：作答记录 ${data.answerLog.length} 条、错题 ${Object.keys(data.mistakes).length} 道、收藏 ${data.favorites.length} 题、填空对照 ${Object.keys(data.fillSubmitted).length} 题、大题看答案 ${Object.keys(data.subjectiveViewed).length} 题。`,
      });
    } catch (error) {
      setNotice({ tone: 'danger', text: `导入失败：${error instanceof Error ? error.message : '未知错误'}` });
    }
  };

  const handleClear = () => {
    clearAllData();
    setConfirmClear(false);
    setNotice({ tone: 'success', text: '已清空全部学习数据。' });
  };

  return (
    <div className="mx-auto max-w-[1040px]">
      <div>
        <h1 className="text-xl font-semibold sm:text-2xl">学习报告</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          基于本机全部作答记录（章节练习、模拟考试、错题重练、收藏重练）实时统计；正确率、近 7 天趋势、题型正确率、知识点 Top 与薄弱章节仅统计自动判分题（单选 / 多选 / 判断），填空题与简答 / 计算题单列核对进度。
        </p>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'mt-5 flex items-start gap-2 rounded-btn px-4 py-3 text-sm',
            notice.tone === 'success' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
          )}
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          )}
          <span className="flex-1">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 text-xs underline-offset-2 hover:underline"
          >
            关闭
          </button>
        </div>
      )}

      {report.overview.attempts === 0 &&
      report.overview.subjectiveViewedTotal === 0 &&
      report.overview.fillSubmittedTotal === 0 ? (
        <div className="mt-6 rounded-card border border-line bg-surface p-6 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <BarChart3 size={24} />
          </div>
          <h2 className="text-lg font-semibold">还没有学习数据</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            完成章节练习、提交填空题、查看大题参考答案或参加模拟考试后，这里会生成章节进度与正确率、填空对照与大题看答案进度、知识点错误 Top 与薄弱章节推荐。
          </p>
          <Link to="/practice" className={cn(PRIMARY_BTN, 'mt-5')}>
            去章节练习
          </Link>
        </div>
      ) : (
        <>
          <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold">填空题对照进度</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  填空题不自动判分：提交后列出你的答案与内置答案，计入进度，不计正确率、知识点 Top 与薄弱判定。
                </p>
              </div>
              <div className="sm:text-right">
                <div className="text-2xl font-semibold text-primary">
                  {report.overview.fillSubmittedTotal}
                  <span className="text-sm font-normal text-ink-secondary"> / {report.overview.fillTotal}</span>
                </div>
                <div className="text-xs text-ink-secondary">已提交 / 填空总数</div>
              </div>
            </div>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width: `${
                    report.overview.fillTotal > 0
                      ? Math.round((report.overview.fillSubmittedTotal / report.overview.fillTotal) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </section>

          <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold">主观题看答案进度</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  简答 / 计算题不自动判分：首次点击「显示答案」计入进度，不计正确率、知识点 Top 与薄弱判定。
                </p>
              </div>
              <div className="sm:text-right">
                <div className="text-2xl font-semibold text-primary">
                  {report.overview.subjectiveViewedTotal}
                  <span className="text-sm font-normal text-ink-secondary"> / {report.overview.subjectiveTotal}</span>
                </div>
                <div className="text-xs text-ink-secondary">已看答案 / 大题总数</div>
              </div>
            </div>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width: `${
                    report.overview.subjectiveTotal > 0
                      ? Math.round((report.overview.subjectiveViewedTotal / report.overview.subjectiveTotal) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </section>

          <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold">近 7 天答题趋势</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  按本机日期统计最近 7 天自动判分题的作答次数与正确率（含章节练习、模拟考试与错题重练，仅单选 / 多选 / 判断）。
                </p>
              </div>
              <div className="text-right text-xs text-ink-secondary">
                7 日合计作答 <span className="font-medium text-ink">{weekAttempts}</span> 次 · 答对{' '}
                <span className="font-medium text-ink">{weekCorrect}</span> 次 · 正确率{' '}
                <span className="font-medium text-primary">{formatPercent(weekAccuracy)}</span>
              </div>
            </div>
            <div className="mt-5 flex items-end gap-1 sm:gap-3">
              {report.daily.map((day) => (
                <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                  <span className="h-4 text-xs font-medium tabular-nums text-ink-secondary">
                    {day.attempts > 0 ? day.attempts : ''}
                  </span>
                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      className={cn('w-6 rounded-t-btn transition-all sm:w-9', day.attempts > 0 ? 'bg-primary' : 'bg-line')}
                      style={{
                        height: day.attempts > 0 ? `${Math.max(Math.round((day.attempts / maxDailyAttempts) * 100), 8)}%` : '2px',
                      }}
                      title={`${day.date}：作答 ${day.attempts} 次，答对 ${day.correctAttempts} 次${
                        day.accuracy !== null ? `，正确率 ${formatPercent(day.accuracy)}` : ''
                      }`}
                    />
                  </div>
                  <span className="text-xs text-ink-secondary">{day.label}</span>
                  <span className="text-[11px] tabular-nums text-ink-secondary">
                    {day.attempts > 0 ? formatPercent(day.accuracy) : '—'}
                  </span>
                </div>
              ))}
            </div>
            {weekAttempts === 0 && (
              <p className="mt-3 rounded-btn bg-bg px-4 py-3 text-sm text-ink-secondary">
                最近 7 天还没有自动判分题作答记录，完成几次练习后这里会显示每日趋势。
              </p>
            )}
          </section>

          <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <h2 className="text-base font-semibold">按题型正确率</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              按题型汇总全部作答记录中的自动判分题；正确率 = 答对次数 ÷ 总作答次数，填空题与简答 / 计算题不计入。
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              {report.types.map((row) => (
                <div key={row.type} className="rounded-card border border-line bg-bg p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{TYPE_LABELS[row.type]}</span>
                    <span className="text-xs text-ink-secondary">作答 {row.attempts} 次</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-semibold">{formatPercent(row.accuracy)}</span>
                    <span className="text-xs text-ink-secondary">正确率</span>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.round((row.accuracy ?? 0) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 text-xs tabular-nums text-ink-secondary">
                    答对 {row.correctAttempts} / {row.attempts} 次
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-6">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
              <div>
                <h2 className="text-lg font-semibold">薄弱章节</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  自动判分题章节作答次数 ≥ {WEAK_MIN_ATTEMPTS} 且正确率低于 {Math.round(WEAK_ACCURACY_THRESHOLD * 100)}%
                  时判定为薄弱章节，点击「去加练」直接进入该章练习。
                </p>
              </div>
              {report.weak.length > 0 && (
                <Link to="/review?mode=weak" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                  只练薄弱章
                  <ArrowRight size={15} />
                </Link>
              )}
            </div>
            {report.weak.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                {report.weak.map((stat) => {
                  const chapter = getChapterById(stat.chapterId);
                  if (!chapter) return null;
                  return (
                    <article
                      key={stat.chapterId}
                      className="rounded-card border border-line bg-surface p-5 shadow-card"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-primary">{chapter.label}</span>
                            <Badge tone="warning">薄弱</Badge>
                          </div>
                          <h3 className="mt-1.5 text-base font-semibold">{chapter.title}</h3>
                        </div>
                        <div className="sm:text-right">
                          <div className="text-2xl font-semibold text-warning">
                            {formatPercent(stat.accuracy)}
                          </div>
                          <div className="text-xs text-ink-secondary">正确率</div>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-4">
                        <span className="text-xs text-ink-secondary">
                          作答 {stat.attempts} 次 · 错题 {stat.mistakeCount} 题
                        </span>
                        <Link
                          to={`/practice/${chapter.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-btn bg-primary-soft px-3 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-white"
                        >
                          去加练
                          <ArrowRight size={13} />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-card border border-line bg-surface px-5 py-4 text-sm text-ink-secondary shadow-card">
                <CheckCircle2 size={18} className="shrink-0 text-success" />
                当前没有薄弱章节：暂无同时满足“自动判分题作答次数 ≥ {WEAK_MIN_ATTEMPTS} 且正确率低于{' '}
                {Math.round(WEAK_ACCURACY_THRESHOLD * 100)}%”的章节。
              </div>
            )}
          </section>

          <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <h2 className="text-base font-semibold">章节维度</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              正确率 = 答对次数 ÷ 总作答次数（仅单选 / 多选 / 判断）；进度 = 已做过的不同题目数 ÷ 章节总题数（含填空提交与主观题看答案）。
            </p>
            <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-secondary">
                  <th className="py-2 font-medium">章节</th>
                  <th className="w-44 py-2 font-medium">进度（已做 / 总题）</th>
                  <th className="w-24 py-2 font-medium">填空对照</th>
                  <th className="w-24 py-2 font-medium">大题看答案</th>
                  <th className="w-20 py-2 font-medium">自动判分作答</th>
                  <th className="w-36 py-2 font-medium">正确率</th>
                  <th className="w-16 py-2 font-medium">错题数</th>
                </tr>
              </thead>
              <tbody>
                {chapterRows.map(({ chapter, stat }) => {
                  const progress = stat.total > 0 ? stat.uniqueDone / stat.total : 0;
                  const weak = weakIds.has(chapter.id);
                  return (
                    <tr key={chapter.id} className="border-b border-line last:border-0">
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <span>
                            {chapter.label} {chapter.title}
                          </span>
                          {weak && <Badge tone="warning">薄弱</Badge>}
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${Math.round(progress * 100)}%` }}
                            />
                          </div>
                          <span className="w-14 shrink-0 text-right text-xs font-medium tabular-nums">
                            {stat.uniqueDone} / {stat.total}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 text-xs tabular-nums text-ink-secondary">
                        {stat.fillSubmitted} / {stat.fillTotal}
                      </td>
                      <td className="py-3 text-xs tabular-nums text-ink-secondary">
                        {stat.subjectiveViewed} / {stat.subjectiveTotal}
                      </td>
                      <td className="py-3 tabular-nums">{stat.attempts}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                            <div
                              className={cn('h-full rounded-full', weak ? 'bg-warning' : 'bg-primary')}
                              style={{ width: `${Math.round((stat.accuracy ?? 0) * 100)}%` }}
                            />
                          </div>
                          <span
                            className={cn(
                              'w-10 shrink-0 text-right text-xs font-medium tabular-nums',
                              weak && 'text-warning',
                            )}
                          >
                            {formatPercent(stat.accuracy)}
                          </span>
                        </div>
                      </td>
                      <td className={cn('py-3 tabular-nums', stat.mistakeCount > 0 && 'font-medium text-warning')}>
                        {stat.mistakeCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </section>

          <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
            <h2 className="text-base font-semibold">知识点错误 Top</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              按知识点标签聚合自动判分题作答；仅纳入作答次数 ≥ 3 的知识点，按错误次数降序展示前 10 个。
            </p>
            {report.topics.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-ink-secondary">
                    <th className="w-14 py-2 font-medium">排名</th>
                    <th className="py-2 font-medium">知识点</th>
                    <th className="w-48 py-2 font-medium">所属章节</th>
                    <th className="w-24 py-2 font-medium">作答次数</th>
                    <th className="w-24 py-2 font-medium">错误次数</th>
                    <th className="w-24 py-2 font-medium">正确率</th>
                  </tr>
                </thead>
                <tbody>
                  {report.topics.map((row, index) => {
                    const chapter = getChapterById(row.chapterId);
                    return (
                      <tr key={`${row.chapterId}-${row.topic}`} className="border-b border-line last:border-0">
                        <td className="py-2.5">
                          <span
                            className={cn(
                              'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                              index < 3 ? 'bg-warning-soft text-warning' : 'bg-bg text-ink-secondary',
                            )}
                          >
                            {index + 1}
                          </span>
                        </td>
                        <td className="py-2.5 font-medium">{row.topic}</td>
                        <td className="py-2.5 text-ink-secondary">
                          {chapter ? `${chapter.label} ${chapter.title}` : row.chapterId}
                        </td>
                        <td className="py-2.5 tabular-nums">{row.attempts}</td>
                        <td className="py-2.5 font-medium tabular-nums text-danger">{row.wrongCount}</td>
                        <td className="py-2.5 tabular-nums">{formatPercent(row.accuracy)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            ) : (
              <p className="mt-4 rounded-btn bg-bg px-4 py-3 text-sm text-ink-secondary">
                暂无满足条件（作答次数 ≥ 3）的知识点，多练几题后再来看看。
              </p>
            )}
          </section>
        </>
      )}

      <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Database size={16} className="text-ink-secondary" />
              <h2 className="text-base font-semibold">数据管理</h2>
            </div>
            <p className="mt-1 max-w-[560px] text-sm text-ink-secondary">
              全部学习数据仅保存在本机浏览器中。可导出 JSON 备份用于换浏览器迁移，或清空后重新开始。
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <button type="button" onClick={handleExport} disabled={!hasAnyData} className={cn(SECONDARY_BTN, 'w-full sm:w-auto')}>
              <Download size={15} />
              导出备份
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()} className={cn(SECONDARY_BTN, 'w-full sm:w-auto')}>
              <Upload size={15} />
              导入备份
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={!hasAnyData}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-btn border border-danger bg-surface px-4 text-sm font-medium text-danger transition-colors hover:bg-danger hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
            >
              <Trash2 size={15} />
              清空全部学习数据
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClear}
        title="清空全部学习数据？"
        description="将清除全部作答记录、错题本、收藏、填空对照进度、主观题看答案进度、考试记录与未完成的考试，且无法恢复。建议先导出备份。"
        confirmLabel="确认清空"
        danger
        onConfirm={handleClear}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
