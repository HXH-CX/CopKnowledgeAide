// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { loadAllQuestions } from '../content';
import { useAppStore } from '../store/useAppStore';
import { QuestionSearchPage } from './QuestionSearchPage';
import { QuestionItemPage } from './QuestionItemPage';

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

function renderSearch() {
  return render(
    <MemoryRouter initialEntries={['/practice/search']}>
      <Routes>
        <Route path="/practice/search" element={<QuestionSearchPage />} />
        <Route path="/practice/item/:questionId" element={<QuestionItemPage />} />
        <Route path="/practice" element={<div>章节列表页</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeAll(async () => {
  await loadAllQuestions();
}, 15000);

beforeEach(() => {
  localStorage.clear();
  resetStore();
});

afterEach(() => {
  cleanup();
});

describe('QuestionSearchPage', () => {
  it('按关键词搜索题库、进入单题练习并在返回时保留搜索条件', async () => {
    const user = userEvent.setup();
    const view = renderSearch();

    expect(view.container.textContent).toContain('输入关键词或选择知识点开始搜索');
    await user.type(screen.getByLabelText('搜索题目关键词'), 'Cache');
    expect(view.container.textContent).toMatch(/共命中 \d+ 题/);

    const firstResult = screen.getAllByRole('link').find((link) => link.textContent?.includes('去做这题'));
    expect(firstResult).toBeTruthy();
    await user.click(firstResult as HTMLElement);

    expect(view.container.textContent).toContain('· 单题练习');
    await user.click(screen.getByRole('link', { name: /返回搜索/ }));
    expect((screen.getByLabelText('搜索题目关键词') as HTMLInputElement).value).toBe('Cache');
  });

  it('无匹配结果时显示空状态并可清空筛选条件', async () => {
    const user = userEvent.setup();
    const view = renderSearch();
    await user.type(screen.getByLabelText('搜索题目关键词'), '不存在的关键词xyz');
    expect(view.container.textContent).toContain('没有找到匹配的题目');
    await user.click(screen.getByRole('button', { name: '清空筛选条件' }));
    expect(view.container.textContent).toContain('输入关键词或选择知识点开始搜索');
  });
});
