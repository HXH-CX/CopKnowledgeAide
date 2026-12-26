// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { App } from './App';
import { useAppStore } from './store/useAppStore';

beforeEach(() => {
  localStorage.clear();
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
  window.location.hash = '#/';
});

afterEach(() => {
  cleanup();
});

describe('App', () => {
  it('按需加载题库后渲染首页空状态与继续练习入口', async () => {
    render(<App />);
    expect(await screen.findByText(/当前题库共 \d+ 道题/, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText('还没有练习记录')).toBeTruthy();
    expect(screen.getByRole('link', { name: /去选择章节/ })).toBeTruthy();
  });

  it('可直接进入友情链接页并展示三个站点与三个仓库卡片', async () => {
    window.location.hash = '#/friends';
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: '友情链接' }, { timeout: 5000 })).toBeTruthy();
    const main = screen.getByRole('main');
    expect(within(main).getAllByRole('link')).toHaveLength(6);
    expect(within(main).getByText('数据结构刷题助手')).toBeTruthy();
    expect(within(main).getByText('镇在画中')).toBeTruthy();
    expect(within(main).getByText('DS-Visu · 数据结构可视化教学站')).toBeTruthy();
    expect(within(main).getByText('CopKnowledgeAide · GitHub')).toBeTruthy();
    expect(within(main).getByText('CopKnowledgeAide · AtomGit')).toBeTruthy();
    expect(within(main).getByText('CopKnowledgeAide · Gitee')).toBeTruthy();
  });
});
