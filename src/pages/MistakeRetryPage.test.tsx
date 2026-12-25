// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { loadChapter } from '../content';
import { useAppStore } from '../store/useAppStore';
import { MistakeRetryPage } from './MistakeRetryPage';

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

function renderRetry(path = '/mistakes/retry') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/mistakes/retry" element={<MistakeRetryPage />} />
        <Route path="/mistakes" element={<div>错题本列表页</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const mistakeRecord = {
  wrongCount: 1,
  streak: 0 as const,
  firstWrongAt: 1,
  lastWrongAt: 1,
};

beforeAll(async () => {
  await loadChapter(1);
});

beforeEach(() => {
  localStorage.clear();
  resetStore();
});

afterEach(() => {
  cleanup();
});

describe('MistakeRetryPage', () => {
  it('离开后重新进入错题重练会恢复题号与作答结果，完成后返回清空会话', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      mistakes: { 'ch1-001': mistakeRecord, 'ch1-002': mistakeRecord },
      activeRetry: {
        kind: 'mistake-retry',
        chapterId: null,
        questionIds: ['ch1-001', 'ch1-002'],
        index: 1,
        phase: 'running',
        attempts: { 'ch1-001': { userAnswer: 'A', correct: true } },
        viewedIds: {},
        selfMastered: {},
        startedAt: 1,
        updatedAt: 1,
      },
    });

    const first = renderRetry();
    expect(first.container.textContent).toContain('第 2 / 2 题');
    expect(first.container.textContent).not.toContain('回答正确');

    await user.click(screen.getByRole('button', { name: /上一题/ }));
    expect(first.container.textContent).toContain('第 1 / 2 题');
    expect(screen.getByText('回答正确')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /下一题/ }));
    await user.click(screen.getByRole('button', { name: /完成练习/ }));
    expect(first.container.textContent).toContain('错题重练 · 练习小结');

    await user.click(screen.getByRole('link', { name: /返回错题本/ }));
    expect(screen.getByText('错题本列表页')).toBeTruthy();
    expect(useAppStore.getState().activeRetry).toBeNull();
  });

  it('会话题型不匹配时按当前错题新建会话', async () => {
    useAppStore.setState({
      mistakes: { 'ch1-001': mistakeRecord },
      activeRetry: {
        kind: 'favorite-retry',
        chapterId: null,
        questionIds: ['ch1-002'],
        index: 0,
        phase: 'running',
        attempts: {},
        viewedIds: {},
        selfMastered: {},
        startedAt: 1,
        updatedAt: 1,
      },
    });

    const view = renderRetry();
    expect(view.container.textContent).toContain('第 1 / 1 题');
    await waitFor(() => {
      expect(useAppStore.getState().activeRetry).toMatchObject({
        kind: 'mistake-retry',
        questionIds: ['ch1-001'],
        index: 0,
      });
    });
  });

  it('按错误原因筛选错题重练范围并记录 filterKey', async () => {
    useAppStore.setState({
      mistakes: {
        'ch1-001': { ...mistakeRecord, reason: 'calculate' },
        'ch1-002': { ...mistakeRecord, reason: 'concept' },
      },
    });

    const view = renderRetry('/mistakes/retry?reason=calculate');
    expect(view.container.textContent).toContain('第 1 / 1 题');
    await waitFor(() => {
      expect(useAppStore.getState().activeRetry).toMatchObject({
        kind: 'mistake-retry',
        chapterId: null,
        filterKey: 'r:calculate',
        questionIds: ['ch1-001'],
      });
    });
  });
});
