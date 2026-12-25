// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { loadChapter } from '../content';
import { useAppStore } from '../store/useAppStore';
import { PracticePage } from './PracticePage';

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

function renderPractice() {
  return render(
    <MemoryRouter initialEntries={['/practice/1']}>
      <Routes>
        <Route path="/practice/:chapterId" element={<PracticePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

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

describe('PracticePage', () => {
  it('离开后重新进入章节练习会恢复上次题目位置与作答结果', async () => {
    const user = userEvent.setup();
    const first = renderPractice();

    await user.click(screen.getByRole('button', { name: /开始练习/ }));
    expect(first.container.textContent).toContain('第 1 / 61 题');

    await user.click(screen.getByRole('button', { name: /操作系统/ }));
    expect(screen.getByText('回答正确')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /下一题/ }));
    expect(first.container.textContent).toContain('第 2 / 61 题');
    expect(useAppStore.getState().activePractice).toMatchObject({ chapterId: 1, index: 1 });

    first.unmount();

    const second = renderPractice();
    expect(second.container.textContent).toContain('第 2 / 61 题');
    expect(second.container.textContent).not.toContain('开始练习（61 题）');

    await user.click(screen.getByRole('button', { name: /上一题/ }));
    expect(second.container.textContent).toContain('第 1 / 61 题');
    expect(screen.getByText('回答正确')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /重新设置/ }));
    expect(second.container.textContent).toContain('开始练习（61 题）');
    expect(useAppStore.getState().activePractice).toBeNull();
  });
});
