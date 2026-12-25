// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { Question } from '../content/schema';
import { getQuestionById, loadChapter } from '../content';
import { useAppStore } from '../store/useAppStore';
import { QuestionRunner } from './QuestionRunner';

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

function renderRunner(questions: Question[]) {
  return render(
    <MemoryRouter>
      <QuestionRunner questions={questions} source="practice" title="测试练习" backHref="/practice" backLabel="返回章节列表" />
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

describe('QuestionRunner', () => {
  it('单选题点击选项即时判分，答对展示解析并可进入练习小结', async () => {
    const user = userEvent.setup();
    const question = getQuestionById('ch1-001');
    if (!question) return;

    renderRunner([question]);
    await user.click(screen.getByRole('button', { name: /操作系统/ }));

    expect(screen.getByText('回答正确')).toBeTruthy();
    expect(screen.getByText(/对软、硬件资源进行统一管理的是操作系统/)).toBeTruthy();
    const log = useAppStore.getState().answerLog;
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ questionId: question.id, correct: true, source: 'practice' });

    await user.click(screen.getByRole('button', { name: /完成练习/ }));
    expect(screen.getByText('测试练习 · 练习小结')).toBeTruthy();
    expect(screen.getByText('答对')).toBeTruthy();
    expect(screen.getByText('1 题')).toBeTruthy();
  });

  it('单选题答错时记录错题，并默认只展示思路提示不展开完整解析', async () => {
    const user = userEvent.setup();
    const question = getQuestionById('ch1-003');
    if (!question) return;

    renderRunner([question]);
    await user.click(screen.getByRole('button', { name: /价格/ }));

    expect(screen.getByText('回答错误')).toBeTruthy();
    expect(screen.getByText(question.hint ?? '')).toBeTruthy();
    expect(screen.getByText('先看思路，再展开步骤')).toBeTruthy();
    expect(screen.queryByText('计算机分类的依据是整机性能。')).toBeNull();

    const state = useAppStore.getState();
    expect(state.answerLog[0]).toMatchObject({ questionId: question.id, correct: false });
    expect(state.mistakes[question.id]).toMatchObject({ wrongCount: 1, streak: 0 });
  });

  it('填空题提交后不判对错，列出用户答案与内置答案并计入进度', async () => {
    const user = userEvent.setup();
    const question = getQuestionById('ch1-028');
    expect(question?.type).toBe('fill');
    if (!question) return;

    renderRunner([question]);
    await user.type(screen.getByRole('textbox'), '汇编');
    await user.click(screen.getByRole('button', { name: '提交答案' }));

    expect(screen.getByText('已提交，请对照内置答案')).toBeTruthy();
    expect(screen.getByText(/你的答案：汇编/)).toBeTruthy();
    expect(screen.getByText(/内置答案：/)).toBeTruthy();
    expect((screen.getAllByText(question.answerDisplay ?? '').length)).toBeGreaterThan(0);
    expect(screen.queryByText('回答正确')).toBeNull();
    expect(screen.queryByText('回答错误')).toBeNull();

    const state = useAppStore.getState();
    expect(state.fillSubmitted[question.id]).toBeTypeOf('number');
    expect(state.answerLog).toHaveLength(0);
    expect(state.mistakes[question.id]).toBeUndefined();

    await user.click(screen.getByRole('button', { name: '加入错题本' }));
    expect(useAppStore.getState().mistakes[question.id]).toMatchObject({ manual: true, wrongCount: 0 });
    expect(screen.getByRole('button', { name: '移出错题本' })).toBeTruthy();
  });

  it('支持数字快捷键作答与左右方向键切题', async () => {
    const user = userEvent.setup();
    const q1 = getQuestionById('ch1-001');
    const q2 = getQuestionById('ch1-002');
    if (!q1 || !q2) return;

    const { container } = renderRunner([q1, q2]);
    await user.keyboard('1');
    expect(screen.getByText('回答正确')).toBeTruthy();

    await user.keyboard('{ArrowRight}');
    expect(container.textContent).toContain('第 2 / 2 题');
    await user.keyboard('{ArrowLeft}');
    expect(container.textContent).toContain('第 1 / 2 题');
  });
});
