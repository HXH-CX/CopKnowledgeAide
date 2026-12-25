// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { loadAllQuestions, QUESTIONS } from '../content';
import { useAppStore } from '../store/useAppStore';
import type { LeaderboardData } from '../lib/commentsApi';
import { MotivationPage } from './MotivationPage';

vi.mock('../lib/commentsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/commentsApi')>();
  return {
    ...actual,
    getCommentsConfig: vi.fn(),
    getCachedLeaderboard: vi.fn(),
    fetchLeaderboard: vi.fn(),
    reportLeaderboard: vi.fn(),
    deleteLeaderboardEntry: vi.fn(),
  };
});

import {
  deleteLeaderboardEntry,
  fetchLeaderboard,
  getCachedLeaderboard,
  getCommentsConfig,
  reportLeaderboard,
} from '../lib/commentsApi';

const fetchLeaderboardMock = vi.mocked(fetchLeaderboard);
const getCachedLeaderboardMock = vi.mocked(getCachedLeaderboard);
const getCommentsConfigMock = vi.mocked(getCommentsConfig);
const reportLeaderboardMock = vi.mocked(reportLeaderboard);
const deleteLeaderboardEntryMock = vi.mocked(deleteLeaderboardEntry);

const EMPTY_BOARD: LeaderboardData = {
  ok: true,
  today: '2026-12-25',
  weekStart: '2026-12-21',
  weekEnd: '2026-12-27',
  entries: [],
  me: null,
  limits: {
    top: 50,
    nicknameMin: 2,
    nicknameMax: 12,
    dailyCap: 100,
    weeklyCap: 700,
    reportsPerDeviceDay: 20,
    maxStreakDays: 60,
  },
  serverNow: '2026-12-25T04:00:00.000Z',
};

function resetStore(overrides: Partial<Parameters<typeof useAppStore.setState>[0]> = {}) {
  useAppStore.setState({
    version: 7,
    answerLog: [],
    mistakes: {},
    favorites: [],
    subjectiveViewed: {},
    fillSubmitted: {},
    activePractice: null,
    activeRetry: null,
    activeExam: null,
    examRecords: [],
    settings: { dailyGoal: 20, leaderboardOptIn: false, leaderboardNickname: '' },
    ...overrides,
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/motivation']}>
      <Routes>
        <Route path="/motivation" element={<MotivationPage />} />
        <Route path="/practice" element={<div>章节列表内容</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function todayPractice() {
  const single = QUESTIONS.find((question) => question.type === 'single');
  const judge = QUESTIONS.find((question) => question.type === 'judge');
  const fillQuestion = QUESTIONS.find((question) => question.type === 'fill');
  if (!single || !judge || !fillQuestion) throw new Error('题库缺少测试所需题型');
  const now = Date.now();
  return {
    single,
    judge,
    fillQuestion,
    answerLog: [
      { questionId: single.id, chapterId: single.chapterId, correct: true, source: 'practice' as const, ts: now },
      { questionId: judge.id, chapterId: judge.chapterId, correct: false, source: 'practice' as const, ts: now },
      { questionId: single.id, chapterId: single.chapterId, correct: true, source: 'practice' as const, ts: now },
    ],
    fillSubmitted: { [fillQuestion.id]: now },
  };
}

beforeAll(async () => {
  await loadAllQuestions();
});

beforeEach(() => {
  localStorage.clear();
  resetStore();
  getCommentsConfigMock.mockReturnValue({ apiUrl: 'https://example.supabase.co/functions/v1/comments-api', anonKey: 'anon-key' });
  getCachedLeaderboardMock.mockReturnValue(null);
  fetchLeaderboardMock.mockResolvedValue(EMPTY_BOARD);
  reportLeaderboardMock.mockResolvedValue({
    ok: true,
    weekStart: '2026-12-21',
    weekEnd: '2026-12-27',
    entry: { rank: null, nickname: '测试同学', score: 3, days: 1, streakDays: 1, updatedAt: '2026-12-25T04:00:00.000Z', isMe: true },
  });
  deleteLeaderboardEntryMock.mockResolvedValue({ ok: true, weekStart: '2026-12-21', removed: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('MotivationPage', () => {
  it('展示今日打卡、连续打卡、近 7 天与成就，并可切换每日目标', async () => {
    const user = userEvent.setup();
    const practice = todayPractice();
    resetStore({ answerLog: practice.answerLog, fillSubmitted: practice.fillSubmitted });
    renderPage();

    expect(screen.getByRole('heading', { name: '刷题激励' })).toBeTruthy();
    expect(screen.getByText('3', { selector: 'span.text-4xl' })).toBeTruthy();
    expect(screen.getByText('/ 20 道')).toBeTruthy();
    expect(screen.getByText('还差 17 道达标')).toBeTruthy();
    expect(screen.getByText('近 7 天打卡')).toBeTruthy();
    expect(screen.getAllByText('未达标').length).toBeGreaterThan(0);
    expect(screen.getByText('已解锁 1 / 17')).toBeTruthy();
    expect(screen.getByText('初来乍到')).toBeTruthy();
    expect(screen.getByText('今天')).toBeTruthy();
    expect(screen.getAllByText('今日已打卡，保持节奏。').length).toBe(1);

    await user.click(screen.getByRole('button', { name: '10 道' }));
    expect(screen.getByText('/ 10 道')).toBeTruthy();
    expect(screen.getByText('还差 7 道达标')).toBeTruthy();
    expect(useAppStore.getState().settings.dailyGoal).toBe(10);
    expect(screen.getByRole('button', { name: '10 道' }).getAttribute('aria-pressed')).toBe('true');

    await user.click(screen.getByRole('link', { name: /去刷题/ }));
    expect(await screen.findByText('章节列表内容')).toBeTruthy();
  });

  it('排行榜未配置时展示提示，本地打卡仍可用', async () => {
    const user = userEvent.setup();
    getCommentsConfigMock.mockReturnValue(null);
    renderPage();
    await user.click(screen.getByRole('tab', { name: '每周排行榜' }));
    expect(screen.getByText('排行榜尚未开放')).toBeTruthy();
    expect(fetchLeaderboardMock).not.toHaveBeenCalled();
  });

  it('开启匿名上榜：校验昵称、保存设置并上报本周成绩', async () => {
    const user = userEvent.setup();
    const practice = todayPractice();
    resetStore({ answerLog: practice.answerLog, fillSubmitted: practice.fillSubmitted });
    fetchLeaderboardMock
      .mockResolvedValueOnce(EMPTY_BOARD)
      .mockResolvedValue({
        ...EMPTY_BOARD,
        entries: [{ rank: 1, nickname: '测试同学', score: 3, days: 1, streakDays: 1, updatedAt: '2026-12-25T04:00:00.000Z', isMe: true }],
        me: { rank: 1, nickname: '测试同学', score: 3, days: 1, streakDays: 1, updatedAt: '2026-12-25T04:00:00.000Z', isMe: true },
      });
    renderPage();
    await user.click(screen.getByRole('tab', { name: '每周排行榜' }));
    expect(await screen.findByText('本周还没有人上榜')).toBeTruthy();
    expect(screen.getByText('开启并同步本周 3 分')).toBeTruthy();

    const input = screen.getByLabelText('排行榜昵称');
    await user.clear(input);
    await user.type(input, 'a');
    await user.click(screen.getByRole('button', { name: '开启并同步本周 3 分' }));
    expect(screen.getByRole('alert').textContent).toContain('2–12 个字符');
    expect(reportLeaderboardMock).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, '测试同学');
    await user.click(screen.getByRole('button', { name: '开启并同步本周 3 分' }));

    await waitFor(() => expect(reportLeaderboardMock).toHaveBeenCalledWith({ nickname: '测试同学', score: 3, days: 1, streakDays: 1 }));
    expect(useAppStore.getState().settings).toMatchObject({ leaderboardOptIn: true, leaderboardNickname: '测试同学' });
    expect(await screen.findByText('已加入本周排行榜并同步 3 分。')).toBeTruthy();
    expect((await screen.findAllByText('测试同学')).length).toBeGreaterThan(0);
    expect(screen.getByText('第 1 名')).toBeTruthy();
  });

  it('昵称触发共享规则审核时拦截且不上报', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('tab', { name: '每周排行榜' }));
    await screen.findByText('本周还没有人上榜');
    const input = screen.getByLabelText('排行榜昵称');
    await user.clear(input);
    await user.type(input, '加微信abc');
    await user.click(screen.getByRole('button', { name: /开启/ }));
    expect(screen.getByRole('alert').textContent).not.toContain('加微信abc');
    expect(reportLeaderboardMock).not.toHaveBeenCalled();
    expect(useAppStore.getState().settings.leaderboardOptIn).toBe(false);
  });

  it('已开启时自动同步更高成绩，并可在确认后退出删除成绩', async () => {
    const user = userEvent.setup();
    const practice = todayPractice();
    resetStore({
      answerLog: practice.answerLog,
      fillSubmitted: practice.fillSubmitted,
      settings: { dailyGoal: 20, leaderboardOptIn: true, leaderboardNickname: '小明' },
    });
    const withMe: LeaderboardData = {
      ...EMPTY_BOARD,
      entries: [{ rank: 1, nickname: '小明', score: 3, days: 1, streakDays: 1, updatedAt: '2026-12-25T04:00:00.000Z', isMe: true }],
      me: { rank: 1, nickname: '小明', score: 3, days: 1, streakDays: 1, updatedAt: '2026-12-25T04:00:00.000Z', isMe: true },
    };
    fetchLeaderboardMock.mockResolvedValueOnce(EMPTY_BOARD).mockResolvedValue(withMe);
    renderPage();
    await user.click(screen.getByRole('tab', { name: '每周排行榜' }));

    await waitFor(() => expect(reportLeaderboardMock).toHaveBeenCalledTimes(1));
    expect(reportLeaderboardMock).toHaveBeenCalledWith({ nickname: '小明', score: 3, days: 1, streakDays: 1 });
    expect(await screen.findByText('第 1 名')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '退出并删除成绩' }));
    expect(screen.getByRole('dialog').textContent).toContain('退出并删除本周成绩');
    fetchLeaderboardMock.mockResolvedValue(EMPTY_BOARD);
    await user.click(screen.getByRole('button', { name: '退出并删除' }));

    await waitFor(() => expect(deleteLeaderboardEntryMock).toHaveBeenCalledTimes(1));
    expect(useAppStore.getState().settings.leaderboardOptIn).toBe(false);
    expect(await screen.findByText('已退出本周排行榜并删除我的成绩。')).toBeTruthy();
    expect(screen.getByText('本周还没有人上榜')).toBeTruthy();
  });
});
