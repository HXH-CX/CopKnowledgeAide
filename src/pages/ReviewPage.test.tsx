// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QUESTIONS, loadAllQuestions } from '../content';
import { isAutoGradedType } from '../content/schema';
import { beijingDayKey } from '../core/commentsRules';
import { useAppStore } from '../store/useAppStore';
import { ReviewPage } from './ReviewPage';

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

function renderReview(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/" element={<div>首页内容</div>} />
        <Route path="/report" element={<div>学习报告页</div>} />
        <Route path="/practice" element={<div>章节练习页</div>} />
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

describe('ReviewPage', () => {
  it('今日复习：无记录时生成 15 道待练新题，开始后进入答题并可返回清单', async () => {
    const user = userEvent.setup();
    const view = renderReview('/review');
    expect(view.container.textContent).toContain('今日复习');
    expect(view.container.textContent).toContain('待练新题 15');
    expect(screen.getByRole('button', { name: /开始今日复习（15 题）/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /开始今日复习（15 题）/ }));
    expect(view.container.textContent).toContain('第 1 / 15 题');
    expect(useAppStore.getState().activeRetry).toMatchObject({
      kind: 'daily-review',
      chapterId: null,
      filterKey: beijingDayKey(Date.now()),
      index: 0,
    });

    await user.click(screen.getByRole('link', { name: /返回首页/ }));
    expect(screen.getByText('首页内容')).toBeTruthy();
    expect(useAppStore.getState().activeRetry).toMatchObject({
      kind: 'daily-review',
      index: 0,
    });
  });

  it('今日复习：当天进行中的会话刷新后直接恢复', () => {
    useAppStore.setState({
      activeRetry: {
        kind: 'daily-review',
        chapterId: null,
        filterKey: beijingDayKey(Date.now()),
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
    const view = renderReview('/review');
    expect(view.container.textContent).toContain('第 2 / 2 题');
    expect(view.container.textContent).not.toContain('复习清单');
  });

  it('薄弱章专项：没有薄弱章节时显示空状态与引导', () => {
    const view = renderReview('/review?mode=weak');
    expect(view.container.textContent).toContain('暂无薄弱章节');
    expect(screen.getByRole('link', { name: '去章节练习' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '查看学习报告' })).toBeTruthy();
  });

  it('薄弱章专项：只从薄弱章节出题，错题优先并记录 weak-review 会话', async () => {
    const user = userEvent.setup();
    const ch1Questions = QUESTIONS.filter(
      (question) => question.chapterId === 1 && isAutoGradedType(question.type),
    ).slice(0, 5);
    const ch2Question = QUESTIONS.find(
      (question) => question.chapterId === 2 && isAutoGradedType(question.type),
    );
    if (ch1Questions.length < 5 || !ch2Question) throw new Error('题库缺少测试所需题目');
    const mistakeId = ch1Questions[0].id;
    useAppStore.setState({
      answerLog: [
        ...ch1Questions.map((question) => ({
          questionId: question.id,
          chapterId: 1,
          correct: false,
          source: 'practice' as const,
          ts: 1000,
        })),
        { questionId: ch2Question.id, chapterId: 2, correct: true, source: 'practice' as const, ts: 1000 },
      ],
      mistakes: {
        [mistakeId]: { wrongCount: 1, streak: 0, firstWrongAt: 1, lastWrongAt: 2 },
      },
    });
    const view = renderReview('/review?mode=weak');
    expect(view.container.textContent).toContain('薄弱章专项');
    expect(view.container.textContent).toContain('错题巩固 1');
    expect(view.container.textContent).toContain('薄弱章节 14');

    await user.click(screen.getByRole('button', { name: /开始专项练习（15 题）/ }));
    expect(view.container.textContent).toContain('第 1 / 15 题');
    const session = useAppStore.getState().activeRetry;
    expect(session).toMatchObject({
      kind: 'weak-review',
      chapterId: null,
      filterKey: `weak:${beijingDayKey(Date.now())}`,
    });
    expect(session?.questionIds).toHaveLength(15);
    expect(session?.questionIds[0]).toBe(mistakeId);
    expect(
      session?.questionIds.every((id) => QUESTIONS.find((question) => question.id === id)?.chapterId === 1),
    ).toBe(true);
    expect(screen.getByRole('link', { name: /返回学习报告/ })).toBeTruthy();
  });
});
