import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, ChevronRight, Clock, FileText, History, PlayCircle, RotateCcw, Timer } from 'lucide-react';
import { CHAPTERS } from '../content/chapters';
import { getQuestionsByChapter, QUESTIONS } from '../content';
import { isSubjectiveType } from '../content/schema';
import { summarizeExamRecord } from '../core/examHistory';
import { useAppStore } from '../store/useAppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { cn } from '../lib/cn';
import { formatClock, formatPercent } from '../lib/format';
import { PRIMARY_BTN, SECONDARY_BTN } from '../lib/ui';

const COUNT_OPTIONS = [10, 20, 30, 50];
const DURATION_OPTIONS = [15, 30, 60, 90];

export function ExamSetupPage() {
  const navigate = useNavigate();
  const activeExam = useAppStore((state) => state.activeExam);
  const examRecords = useAppStore((state) => state.examRecords);
  const startExam = useAppStore((state) => state.startExam);
  const abandonExam = useAppStore((state) => state.abandonExam);

  const [selectedChapters, setSelectedChapters] = useState<number[]>(() => CHAPTERS.map((chapter) => chapter.id));
  const [count, setCount] = useState(20);
  const [duration, setDuration] = useState(30);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const chapterQuestionCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const chapter of CHAPTERS) {
      map.set(chapter.id, getQuestionsByChapter(chapter.id).filter((q) => !isSubjectiveType(q.type)).length);
    }
    return map;
  }, []);
  const examHistory = useMemo(
    () => [...examRecords].sort((a, b) => b.submittedAt - a.submittedAt),
    [examRecords],
  );

  if (activeExam) {
    return (
      <div className="mx-auto max-w-[860px]">
        <h1 className="text-xl font-semibold sm:text-2xl">模拟考试</h1>
        <p className="mt-1 text-sm text-ink-secondary">按章节组卷、限时作答、交卷后统一判分并生成结果报告。</p>

        <div className="mt-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning">
              <AlertTriangle size={22} />
            </span>
            <div>
              <h2 className="text-lg font-semibold">有一场未交卷的模拟考试</h2>
              <p className="mt-1 text-sm text-ink-secondary">
                共 {activeExam.questionIds.length} 题 · 时长 {Math.round(activeExam.durationSec / 60)} 分钟 · 开始于{' '}
                {new Date(activeExam.startedAt).toLocaleString('zh-CN', { hour12: false })}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">可以继续作答，或放弃本场考试后重新组卷。</p>
            </div>
          </div>
          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
            <button type="button" onClick={() => setConfirmAbandon(true)} className={cn(SECONDARY_BTN, 'w-full sm:w-auto')}>
              <RotateCcw size={16} />
              放弃并重新组卷
            </button>
            <Link to={`/exam/${activeExam.id}`} className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}>
              <PlayCircle size={16} />
              继续考试
            </Link>
          </div>
        </div>

        <ConfirmDialog
          open={confirmAbandon}
          title="放弃当前考试？"
          description="放弃后本场考试的作答不会保存，可以重新选择章节组卷。"
          confirmLabel="放弃考试"
          danger
          onConfirm={() => {
            abandonExam();
            setConfirmAbandon(false);
          }}
          onCancel={() => setConfirmAbandon(false)}
        />
      </div>
    );
  }

  const selectedTotal = selectedChapters.reduce((sum, id) => sum + (chapterQuestionCounts.get(id) ?? 0), 0);
  const actualCount = Math.min(count, selectedTotal);
  const insufficient = selectedTotal > 0 && selectedTotal < count;

  const toggleChapter = (chapterId: number) => {
    setSelectedChapters((prev) =>
      prev.includes(chapterId) ? prev.filter((id) => id !== chapterId) : [...prev, chapterId],
    );
  };

  const handleStart = () => {
    if (selectedTotal === 0) return;
    const examId = startExam({
      chapterIds: [...selectedChapters].sort((a, b) => a - b),
      count,
      durationSec: duration * 60,
    });
    navigate(`/exam/${examId}`);
  };

  return (
    <div className="mx-auto max-w-[960px]">
      <h1 className="text-xl font-semibold sm:text-2xl">模拟考试</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        勾选章节模块、选择题量与时长，一键生成一份随机模拟卷。模拟考试从单选 / 多选 / 判断 / 填空中抽题，简答 / 计算题不参与组卷；其中填空题交卷后对照内置答案、不计分。
      </p>

      <div className="mt-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">章节模块</h2>
            <span className="text-xs text-ink-secondary">已选 {selectedChapters.length} 章 · 共 {selectedTotal} 题</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4">
            {CHAPTERS.map((chapter) => {
              const active = selectedChapters.includes(chapter.id);
              const total = chapterQuestionCounts.get(chapter.id) ?? 0;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleChapter(chapter.id)}
                  className={cn(
                    'rounded-card border px-3 py-3 text-left transition-colors sm:px-4',
                    active ? 'border-primary bg-primary-soft' : 'border-line bg-surface hover:border-primary',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn('text-xs font-medium', active ? 'text-primary' : 'text-ink-secondary')}>
                      {chapter.label}
                    </span>
                    <span
                      className={cn(
                        'flex h-4 w-4 items-center justify-center rounded border',
                        active ? 'border-primary bg-primary text-white' : 'border-line bg-surface',
                      )}
                    >
                      {active && <Check size={12} />}
                    </span>
                  </div>
                  <div className={cn('mt-1.5 text-sm font-medium', active ? 'text-primary' : 'text-ink')}>
                    {chapter.title}
                  </div>
                  <div className="mt-1 text-xs text-ink-secondary">{total} 题</div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-7">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-ink-secondary" />
            <h2 className="text-sm font-semibold">题量</h2>
            <span className="text-xs text-ink-secondary">默认 20 题</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {COUNT_OPTIONS.map((option) => (
              <OptionChip
                key={option}
                active={count === option}
                label={`${option} 题`}
                onClick={() => setCount(option)}
              />
            ))}
          </div>
          {selectedTotal === 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-danger">
              <AlertTriangle size={15} />
              请至少选择一个有题目的章节。
            </p>
          )}
          {insufficient && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-warning">
              <AlertTriangle size={15} />
              所选章节共 {selectedTotal} 题，不足 {count} 题，本次将抽取 {actualCount} 题。
            </p>
          )}
        </section>

        <section className="mt-7">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-ink-secondary" />
            <h2 className="text-sm font-semibold">考试时长</h2>
            <span className="text-xs text-ink-secondary">默认 30 分钟</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {DURATION_OPTIONS.map((option) => (
              <OptionChip
                key={option}
                active={duration === option}
                label={`${option} 分钟`}
                onClick={() => setDuration(option)}
              />
            ))}
          </div>
        </section>

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            <Timer size={16} />
            本次试卷：{selectedChapters.length} 个章节 · {actualCount} 题 · {duration} 分钟
          </div>
          <button type="button" onClick={handleStart} disabled={selectedTotal === 0} className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}>
            <PlayCircle size={16} />
            开始考试（{actualCount} 题）
          </button>
        </div>
      </div>

      <section className="mt-6 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <History size={18} className="text-primary" />
            <h2 className="text-base font-semibold">历史考试</h2>
          </div>
          <span className="text-xs text-ink-secondary">共 {examHistory.length} 场</span>
        </div>
        {examHistory.length === 0 ? (
          <p className="mt-4 rounded-btn bg-bg px-4 py-3 text-sm text-ink-secondary">
            还没有已交卷的模拟考试。完成一场考试后，成绩和逐题回顾会保存在这里。
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {examHistory.map((record) => {
              const summary = summarizeExamRecord(record, QUESTIONS);
              const chapters = record.chapterIds
                .map((id) => CHAPTERS.find((chapter) => chapter.id === id)?.label ?? `第${id}章`)
                .join('、');
              return (
                <Link
                  key={record.id}
                  to={`/exam/${record.id}/result`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-btn border border-line bg-bg px-4 py-3 transition-colors hover:border-primary sm:gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink">
                      {new Date(record.submittedAt).toLocaleString('zh-CN', { hour12: false })}
                    </div>
                    <p className="mt-0.5 text-xs leading-5 text-ink-secondary">
                      {chapters} · 自动判分 {summary.autoCorrect} / {summary.autoTotal} 题
                      {summary.fillCount > 0 ? ` · 填空 ${summary.fillCount} 道不计分` : ''} · 用时{' '}
                      {formatClock(record.usedSec)}
                    </p>
                  </div>
                  <div className="ml-auto flex shrink-0 items-center gap-3">
                    <span className="text-lg font-semibold text-primary">{formatPercent(summary.accuracy)}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      查看结果
                      <ChevronRight size={14} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function OptionChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-10 rounded-full border px-4 text-sm transition-colors sm:h-9',
        active
          ? 'border-primary bg-primary text-white'
          : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary',
      )}
    >
      {label}
    </button>
  );
}
