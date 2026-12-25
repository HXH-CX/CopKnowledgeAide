// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { loadAllQuestions, QUESTIONS } from '../content';
import type { Question } from '../content/schema';
import { useAppStore } from '../store/useAppStore';
import { MistakeBookPage } from './MistakeBookPage';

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

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/mistakes']}>
      <Routes>
        <Route path="/mistakes" element={<MistakeBookPage />} />
        <Route path="/mistakes/retry" element={<LocationProbe />} />
        <Route path="/practice" element={<div>章节练习页</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const record = {
  wrongCount: 2,
  streak: 1 as const,
  firstWrongAt: 1,
  lastWrongAt: 2,
};

let q1: Question;
let q2: Question;
let sharedTopic: string;

beforeAll(async () => {
  await loadAllQuestions();
  const first = QUESTIONS.find((question) => question.chapterId === 1 && question.type === 'single');
  if (!first) throw new Error('题库缺少第一章单选题');
  q1 = first;
  sharedTopic = q1.topics[0];
  const second = QUESTIONS.find(
    (question) =>
      question.chapterId === 2 && question.type === 'single' && !question.topics.includes(sharedTopic),
  );
  if (!second) throw new Error('题库缺少第二章单选题');
  q2 = second;
});

beforeEach(() => {
  localStorage.clear();
  resetStore();
});

afterEach(() => {
  cleanup();
});

describe('MistakeBookPage', () => {
  it('展示错误原因与笔记，可按原因 / 知识点筛选并按筛选结果开始重练', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      mistakes: {
        [q1.id]: { ...record, reason: 'calculate', note: '补码加法忘记进位' },
        [q2.id]: { ...record, wrongCount: 1, streak: 0, reason: 'concept' },
      },
    });
    const view = renderPage();
    expect(view.container.textContent).toContain('计算失误');
    expect(view.container.textContent).toContain('补码加法忘记进位');
    expect(screen.getByText(q1.id)).toBeTruthy();
    expect(screen.getByText(q2.id)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('按错误原因筛选'), 'calculate');
    expect(screen.getByText(q1.id)).toBeTruthy();
    expect(screen.queryByText(q2.id)).toBeNull();
    expect(screen.getByRole('button', { name: /开始重练（1 题）/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /开始重练（1 题）/ }));
    expect(screen.getByTestId('location').textContent).toBe('/mistakes/retry?reason=calculate');
  });

  it('知识点筛选生效，筛选无结果时可重置筛选', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      mistakes: {
        [q1.id]: { ...record, reason: 'calculate' },
        [q2.id]: { ...record, wrongCount: 1, streak: 0, reason: 'concept' },
      },
    });
    renderPage();
    await user.selectOptions(screen.getByLabelText('按知识点筛选'), sharedTopic);
    expect(screen.getByText(q1.id)).toBeTruthy();
    expect(screen.queryByText(q2.id)).toBeNull();

    await user.selectOptions(screen.getByLabelText('按错误原因筛选'), 'memory');
    expect(screen.getByText('当前筛选条件下暂无错题。')).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: '重置筛选' })[0]);
    expect(screen.getByText(q1.id)).toBeTruthy();
    expect(screen.getByText(q2.id)).toBeTruthy();
  });

  it('可编辑错误原因与笔记，也能清空原因与笔记', async () => {
    const user = userEvent.setup();
    useAppStore.setState({
      mistakes: {
        [q1.id]: { ...record, reason: 'calculate', note: '旧笔记' },
      },
    });
    const view = renderPage();
    await user.click(screen.getByRole('button', { name: /编辑笔记/ }));
    await user.click(screen.getByRole('button', { name: '审题错误' }));
    const textarea = screen.getByLabelText(/笔记（最多 200 字）/);
    await user.clear(textarea);
    await user.type(textarea, '新笔记内容');
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(useAppStore.getState().mistakes[q1.id]).toMatchObject({
      reason: 'read',
      note: '新笔记内容',
      wrongCount: 2,
      streak: 1,
    });
    expect(view.container.textContent).toContain('审题错误');
    expect(view.container.textContent).toContain('新笔记内容');
    expect(view.container.textContent).not.toContain('旧笔记');

    await user.click(screen.getByRole('button', { name: /编辑笔记/ }));
    await user.click(screen.getByRole('button', { name: '不选原因' }));
    const nextTextarea = screen.getByLabelText(/笔记（最多 200 字）/);
    await user.clear(nextTextarea);
    await user.click(screen.getByRole('button', { name: '保存' }));

    const saved = useAppStore.getState().mistakes[q1.id];
    expect(saved.reason).toBeUndefined();
    expect(saved.note).toBeUndefined();
    expect(saved.wrongCount).toBe(2);
    expect(saved.streak).toBe(1);
  });
});
