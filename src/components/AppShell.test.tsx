// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<div>首页内容</div>} />
          <Route path="/practice" element={<div>章节练习内容</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
});

describe('AppShell', () => {
  it('移动端菜单可展开、展示 10 个入口并在点击后跳转收起', async () => {
    const user = userEvent.setup();
    renderShell();

    const toggle = screen.getByRole('button', { name: '打开导航菜单' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    const mobileNav = document.getElementById('mobile-nav');
    expect(mobileNav).toBeTruthy();
    const links = within(mobileNav as HTMLElement).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      '首页',
      '章节练习',
      '模拟考试',
      '错题本',
      '收藏',
      '学习报告',
      '刷题激励',
      '评论区',
      '友情链接',
      '关于',
    ]);

    await user.click(within(mobileNav as HTMLElement).getByRole('link', { name: '章节练习' }));
    expect(await screen.findByText('章节练习内容')).toBeTruthy();
    expect(document.getElementById('mobile-nav')).toBeNull();
    expect(screen.getByRole('button', { name: '打开导航菜单' })).toBeTruthy();
  });

  it('按 Esc 可关闭移动端菜单', async () => {
    const user = userEvent.setup();
    renderShell();
    await user.click(screen.getByRole('button', { name: '打开导航菜单' }));
    expect(document.getElementById('mobile-nav')).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(document.getElementById('mobile-nav')).toBeNull();
    expect(screen.getByRole('button', { name: '打开导航菜单' })).toBeTruthy();
  });
});
