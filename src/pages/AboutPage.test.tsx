// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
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
  it('展示站点信息、创作者、测试人员致敬、励志语句、小故事与技术说明', () => {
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
    expect(screen.getByRole('heading', { name: '技术小档案' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /开始刷题/ }).getAttribute('href')).toBe('/practice');
    expect(screen.getByRole('link', { name: '查看学习报告' }).getAttribute('href')).toBe('/report');
  });
});
