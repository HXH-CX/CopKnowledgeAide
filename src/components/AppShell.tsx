import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BookOpenCheck, Menu, X } from 'lucide-react';
import { cn } from '../lib/cn';

const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/practice', label: '章节练习', end: false },
  { to: '/exam', label: '模拟考试', end: false },
  { to: '/mistakes', label: '错题本', end: false },
  { to: '/favorites', label: '收藏', end: false },
  { to: '/report', label: '学习报告', end: false },
  { to: '/motivation', label: '刷题激励', end: false },
  { to: '/comments', label: '评论区', end: false },
  { to: '/friends', label: '友情链接', end: false },
  { to: '/about', label: '关于', end: false },
];

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="relative mx-auto flex h-14 max-w-content items-center justify-between px-4 sm:px-6 lg:h-[60px]">
          <NavLink to="/" className="flex min-w-0 items-center gap-2.5" onClick={() => setMenuOpen(false)}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-btn bg-primary text-white">
              <BookOpenCheck size={18} />
            </span>
            <span className="truncate text-[15px] font-semibold tracking-tight text-ink sm:text-base">
              计组刷题助手
            </span>
          </NavLink>
          <nav className="hidden items-center gap-0.5 lg:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-btn px-3 py-1.5 text-sm transition-colors xl:px-3.5',
                    isActive ? 'bg-primary-soft font-medium text-primary' : 'text-ink-secondary hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? '关闭导航菜单' : '打开导航菜单'}
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-btn border border-line text-ink transition-colors hover:border-primary hover:text-primary lg:hidden"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          {menuOpen ? (
            <nav
              id="mobile-nav"
              className="absolute inset-x-0 top-full border-b border-line bg-surface px-4 pb-4 pt-2 shadow-card lg:hidden"
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex h-11 items-center justify-center rounded-btn px-3 text-sm transition-colors',
                        isActive
                          ? 'bg-primary-soft font-medium text-primary'
                          : 'bg-bg text-ink-secondary hover:text-ink',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </nav>
          ) : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-content flex-1 px-4 py-5 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
