import { Suspense, lazy, useEffect, useState } from 'react';
import { HashRouter, Navigate, Outlet, Route, Routes, matchPath, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { isBankLoaded, isChapterLoaded, loadAllQuestions, loadChapter } from './content';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { ChapterListPage } from './pages/ChapterListPage';
import { PracticePage } from './pages/PracticePage';
import { QuestionSearchPage } from './pages/QuestionSearchPage';
import { QuestionItemPage } from './pages/QuestionItemPage';
import { ExamSetupPage } from './pages/ExamSetupPage';
import { ExamPage } from './pages/ExamPage';
import { ExamResultPage } from './pages/ExamResultPage';
import { MistakeBookPage } from './pages/MistakeBookPage';
import { MistakeRetryPage } from './pages/MistakeRetryPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { FavoriteRetryPage } from './pages/FavoriteRetryPage';
import { ReportPage } from './pages/ReportPage';
import { ReviewPage } from './pages/ReviewPage';
import { AboutPage } from './pages/AboutPage';

const CommentsPage = lazy(() => import('./pages/CommentsPage'));
const MotivationPage = lazy(() =>
  import('./pages/MotivationPage').then((module) => ({ default: module.MotivationPage })),
);

function LazyFallback({ label }: { label: string }) {
  return (
    <div className="flex min-h-[280px] items-center justify-center gap-2 rounded-card border border-line bg-surface text-sm text-ink-secondary shadow-card">
      <Loader2 size={18} className="animate-spin text-primary" />
      {label}
    </div>
  );
}

function resolvePracticeChapter(pathname: string): number | null {
  const match = matchPath('/practice/:chapterId', pathname);
  if (!match) return null;
  const chapterId = Number(match.params.chapterId);
  return Number.isInteger(chapterId) && chapterId >= 1 && chapterId <= 8 ? chapterId : null;
}

function BankGate() {
  const location = useLocation();
  const chapterId = resolvePracticeChapter(location.pathname);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const ready = chapterId === null ? isBankLoaded() : isChapterLoaded(chapterId);

  useEffect(() => {
    setError(null);
  }, [chapterId]);

  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    const load = chapterId === null ? loadAllQuestions() : loadChapter(chapterId);
    load.then(
      () => {
        if (!cancelled) setTick((value) => value + 1);
      },
      (reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : '题库加载失败');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [chapterId, ready]);

  if (error) {
    return (
      <div className="whitespace-pre-wrap rounded-card border border-danger bg-danger-soft p-5 text-sm text-danger shadow-card">
        {error}
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="flex min-h-[280px] items-center justify-center gap-2 rounded-card border border-line bg-surface text-sm text-ink-secondary shadow-card">
        <Loader2 size={18} className="animate-spin text-primary" />
        正在加载题库…
      </div>
    );
  }
  return <Outlet key={tick} />;
}

export function App() {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route element={<AppShell />}>
          <Route element={<BankGate />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/practice" element={<ChapterListPage />} />
            <Route path="/practice/search" element={<QuestionSearchPage />} />
            <Route path="/practice/item/:questionId" element={<QuestionItemPage />} />
            <Route path="/practice/:chapterId" element={<PracticePage />} />
            <Route path="/exam" element={<ExamSetupPage />} />
            <Route path="/exam/:examId" element={<ExamPage />} />
            <Route path="/exam/:examId/result" element={<ExamResultPage />} />
            <Route path="/mistakes" element={<MistakeBookPage />} />
            <Route path="/mistakes/retry" element={<MistakeRetryPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/favorites/retry" element={<FavoriteRetryPage />} />
            <Route path="/report" element={<ReportPage />} />
            <Route path="/review" element={<ReviewPage />} />
            <Route
              path="/motivation"
              element={
                <Suspense fallback={<LazyFallback label="正在加载刷题激励…" />}>
                  <MotivationPage />
                </Suspense>
              }
            />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
          <Route
            path="/comments"
            element={
              <Suspense fallback={<LazyFallback label="正在加载评论区…" />}>
                <CommentsPage />
              </Suspense>
            }
          />
        </Route>
      </Routes>
    </HashRouter>
  );
}
