// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getQuestionById, loadChapter } from '../content';
import { useAppStore } from '../store/useAppStore';
import { SubjectiveCard } from './SubjectiveCard';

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

beforeAll(async () => {
  await loadChapter(2);
});

beforeEach(() => {
  localStorage.clear();
  resetStore();
});

afterEach(() => {
  cleanup();
});

describe('SubjectiveCard', () => {
  it('AI 推导题目显示提示徽标', () => {
    const question = getQuestionById('ch2-063');
    if (!question) return;
    render(<SubjectiveCard question={{ ...question, aiDerived: true }} />);
    expect(screen.getByText('AI 推导答案，仅供参考')).toBeTruthy();
  });

  it('显示答案后渲染参考答案并记录看答案进度，再次点击可收起', async () => {
    const user = userEvent.setup();
    const question = getQuestionById('ch2-063');
    expect(question?.type).toBe('short');
    if (!question) return;
    const onReveal = vi.fn();

    render(<SubjectiveCard question={question} onReveal={onReveal} />);
    expect(screen.getByText(question.stem)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '显示答案' }));
    expect(screen.getByText(/结果的双符号位判断/)).toBeTruthy();
    expect(screen.getByRole('button', { name: '收起答案' })).toBeTruthy();
    expect(onReveal).toHaveBeenCalledWith(question.id);
    expect(useAppStore.getState().subjectiveViewed[question.id]).toBeTypeOf('number');

    await user.click(screen.getByRole('button', { name: '收起答案' }));
    expect(screen.queryByText(/结果的双符号位判断/)).toBeNull();
    expect(screen.getByRole('button', { name: '显示答案' })).toBeTruthy();
  });

  it('支持手动加入/移出错题本与收藏', async () => {
    const user = userEvent.setup();
    const question = getQuestionById('ch2-063');
    if (!question) return;

    render(<SubjectiveCard question={question} />);

    await user.click(screen.getByRole('button', { name: '加入错题本' }));
    expect(useAppStore.getState().mistakes[question.id]).toMatchObject({ manual: true, wrongCount: 0 });
    expect(screen.getByRole('button', { name: '移出错题本' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '移出错题本' }));
    expect(useAppStore.getState().mistakes[question.id]).toBeUndefined();

    await user.click(screen.getByRole('button', { name: '收藏' }));
    expect(useAppStore.getState().favorites).toContain(question.id);
    expect(screen.getByRole('button', { name: '已收藏' })).toBeTruthy();
  });

  it('错题重练模式提供「我已掌握，移出错题本」并回调 onMaster', async () => {
    const user = userEvent.setup();
    const question = getQuestionById('ch2-063');
    if (!question) return;
    useAppStore.setState({
      mistakes: {
        [question.id]: { wrongCount: 0, streak: 0, firstWrongAt: 1, lastWrongAt: 1, manual: true },
      },
    });
    const onMaster = vi.fn();

    render(<SubjectiveCard question={question} retryMode onMaster={onMaster} />);
    expect(screen.queryByRole('button', { name: '加入错题本' })).toBeNull();

    await user.click(screen.getByRole('button', { name: '我已掌握，移出错题本' }));
    expect(onMaster).toHaveBeenCalledWith(question.id);
    expect(useAppStore.getState().mistakes[question.id]).toBeUndefined();
  });
});
