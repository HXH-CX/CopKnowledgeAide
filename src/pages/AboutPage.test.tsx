// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QUESTIONS, loadAllQuestions } from '../content';
import { AboutPage } from './AboutPage';

beforeAll(async () => {
  await loadAllQuestions();
});

afterEach(() => {
  cleanup();
});

describe('AboutPage', () => {
  it('展示站点信息、创作者、测试人员致敬、励志语句、小故事、冷知识与技术说明', () => {
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: '关于计组刷题助手' })).toBeTruthy();
    expect(screen.getByText(`${QUESTIONS.length} 题`)).toBeTruthy();
    expect(screen.getByRole('heading', { name: '创作者' })).toBeTruthy();
    expect(screen.getByText('吸吸脆筒')).toBeTruthy();
    expect(screen.getByRole('heading', { name: '致敬测试人员名单' })).toBeTruthy();
    expect(screen.getByText('贺小光')).toBeTruthy();
    expect(screen.getByText(/Cache 会缺失/)).toBeTruthy();
    expect(screen.getByText('一次总线仲裁')).toBeTruthy();
    expect(screen.getByText('流水线的早高峰')).toBeTruthy();
    expect(screen.getByRole('heading', { name: '计组冷知识' })).toBeTruthy();
    expect(screen.getByText(/ENIAC 于 1946 年公开/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: '计组黑话翻译器' })).toBeTruthy();
    expect(screen.getByText(/不是你学崩溃了/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: '技术小档案' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /开始刷题/ }).getAttribute('href')).toBe('/practice');
    expect(screen.getByRole('link', { name: '查看学习报告' }).getAttribute('href')).toBe('/report');
  });

  it('今日抽签可切换下一句鼓励', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('先坐下，把第一道题读完，你就已经赢了拖延。')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '换一句' }));
    expect(screen.getByText('不会的题不是敌人，是提前来报信的考点。')).toBeTruthy();
  });

  it('复习人格测试选择三题后展示对应结果，并可重新测试', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: '先翻目录和考点清单' }));
    await user.click(screen.getByRole('button', { name: '先找类似题和常用套路' }));
    await user.click(screen.getByRole('button', { name: '高频考点基本都在脑子里，越刷越顺' }));
    expect(screen.getByText('Cache 型选手')).toBeTruthy();
    expect(screen.getByText('高频套路随手调用')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '重新测一次' }));
    expect(screen.queryByText('Cache 型选手')).toBeNull();
    expect(screen.getByText(/已完成 0 \/ 3 题/)).toBeTruthy();
  });
});
