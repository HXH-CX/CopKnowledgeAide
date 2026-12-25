import { NavLink, Outlet } from 'react-router-dom';
import { BookOpenCheck } from 'lucide-react';
import { cn } from '../lib/cn';

const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/practice', label: '章节练习', end: false },
  { to: '/exam', label: '模拟考试', end: false },
  { to: '/mistakes', label: '错题本', end: false },
  { to: '/favorites', label: '收藏', end: false },
  { to: '/report', label: '学习报告', end: false },
  { to: '/comments', label: '评论区', end: false },
  { to: '/about', label: '关于', end: false },
];

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 h-[60px] border-b border-line bg-surface">
        <div className="mx-auto flex h-full max-w-content items-center justify-between px-6">
          <NavLink to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-btn bg-primary text-white">
              <BookOpenCheck size={18} />
            </span>
            <span className="text-base font-semibold tracking-tight text-ink">计组刷题助手</span>
          </NavLink>
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-btn px-3.5 py-1.5 text-sm transition-colors',
                    isActive ? 'bg-primary-soft font-medium text-primary' : 'text-ink-secondary hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-content flex-1 px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
