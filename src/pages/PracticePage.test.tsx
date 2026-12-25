// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getQuestionsByChapter, loadChapter } from '../content';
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

  it('支持未做 / 错题 / 收藏范围筛选并带入练习', async () => {
    const user = userEvent.setup();
    const chapterQuestions = getQuestionsByChapter(1);
    const wrongQuestion = chapterQuestions.find((question) => question.type === 'single');
    const favoriteQuestion = chapterQuestions.find((question) => question.id !== wrongQuestion?.id);
    if (!wrongQuestion || !favoriteQuestion) throw new Error('题库缺少测试所需题目');
    useAppStore.setState({
      answerLog: [{ questionId: wrongQuestion.id, chapterId: 1, correct: false, source: 'practice', ts: 1 }],
      mistakes: { [wrongQuestion.id]: { wrongCount: 1, streak: 0, firstWrongAt: 1, lastWrongAt: 1 } },
      favorites: [favoriteQuestion.id],
    });
    const view = renderPractice();
    expect(screen.getByRole('button', { name: /全部题目 61/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /未做 60/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /错题 1/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /收藏 1/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /错题 1/ }));
    await user.click(screen.getByRole('button', { name: /开始练习（1 题）/ }));
    expect(view.container.textContent).toContain('第 1 / 1 题');
    expect(view.container.textContent).toContain(wrongQuestion.id);
  });

  it('答题卡可展示作答状态并跳题', async () => {
    const user = userEvent.setup();
    const view = renderPractice();
    await user.click(screen.getByRole('button', { name: /开始练习/ }));
    await user.click(screen.getByRole('button', { name: /下一题/ }));
    expect(view.container.textContent).toContain('第 2 / 61 题');

    await user.click(screen.getByRole('button', { name: /答题卡/ }));
    expect(screen.getByRole('button', { name: '第 1 题' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '第 1 题' }));
    expect(view.container.textContent).toContain('第 1 / 61 题');
    expect(screen.queryByRole('button', { name: '第 1 题' })).toBeNull();
  });
});
