// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QUESTIONS, loadAllQuestions } from '../content';
import { isAutoGradedType } from '../content/schema';
import { useAppStore } from '../store/useAppStore';
import { HomePage } from './HomePage';

function resetStore() {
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
  });
}

function renderHome() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/review" element={<div>今日复习页</div>} />
        <Route path="/mistakes/retry" element={<div>错题重练页</div>} />
        <Route path="/favorites/retry" element={<div>收藏重练页</div>} />
        <Route path="/practice" element={<div>章节列表页</div>} />
        <Route path="/report" element={<div>学习报告页</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeAll(async () => {
  await loadAllQuestions();
});

beforeEach(() => {
  localStorage.clear();
  resetStore();
});

afterEach(() => {
  cleanup();
});

describe('HomePage', () => {
  it('展示今日复习清单摘要，无数据时三个一键专项入口置灰不可点击', () => {
    renderHome();
    expect(screen.getByText('今日复习')).toBeTruthy();
    expect(screen.getByRole('link', { name: /查看今日复习/ }).getAttribute('href')).toBe('/review');
    expect(screen.getByText(/待练新题 15/)).toBeTruthy();

    expect(screen.getByText('只练错题')).toBeTruthy();
    expect(screen.getByText('只练收藏')).toBeTruthy();
    expect(screen.getByText('只练薄弱章')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /只练错题/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /只练收藏/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /只练薄弱章/ })).toBeNull();
  });

  it('有错题、收藏与薄弱章节时展示可用的一键专项入口', () => {
    const ch1Questions = QUESTIONS.filter(
      (question) => question.chapterId === 1 && isAutoGradedType(question.type),
    ).slice(0, 5);
    const favorite = QUESTIONS.find((question) => question.chapterId === 2);
    if (ch1Questions.length < 5 || !favorite) throw new Error('题库缺少测试所需题目');
    const mistakeId = ch1Questions[0].id;
    useAppStore.setState({
      answerLog: ch1Questions.map((question) => ({
        questionId: question.id,
        chapterId: 1,
        correct: false,
        source: 'practice' as const,
        ts: 1000,
      })),
      mistakes: {
        [mistakeId]: { wrongCount: 1, streak: 0, firstWrongAt: 1, lastWrongAt: 2 },
      },
      favorites: [favorite.id],
    });

    renderHome();
    expect(screen.getByRole('link', { name: /只练错题/ }).getAttribute('href')).toBe('/mistakes/retry');
    expect(screen.getByRole('link', { name: /只练收藏/ }).getAttribute('href')).toBe('/favorites/retry');
    expect(screen.getByRole('link', { name: /只练薄弱章/ }).getAttribute('href')).toBe('/review?mode=weak');
    expect(screen.getByText(/错题本中的 1 题/)).toBeTruthy();
    expect(screen.getByText(/收藏夹中的 1 题/)).toBeTruthy();
    expect(screen.getByText(/当前 1 个薄弱章节/)).toBeTruthy();
  });
});
