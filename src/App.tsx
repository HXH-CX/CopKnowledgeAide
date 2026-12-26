import { Suspense, lazy, useEffect, useState } from 'react';
import { HashRouter, Navigate, Outlet, Route, Routes, matchPath, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { isBankLoaded, isChapterLoaded, loadAllQuestions, loadChapter } from './content';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';

const ChapterListPage = lazy(() => import('./pages/ChapterListPage').then((module) => ({ default: module.ChapterListPage })));
const PracticePage = lazy(() => import('./pages/PracticePage').then((module) => ({ default: module.PracticePage })));
const QuestionSearchPage = lazy(() => import('./pages/QuestionSearchPage').then((module) => ({ default: module.QuestionSearchPage })));
const QuestionItemPage = lazy(() => import('./pages/QuestionItemPage').then((module) => ({ default: module.QuestionItemPage })));
const ExamSetupPage = lazy(() => import('./pages/ExamSetupPage').then((module) => ({ default: module.ExamSetupPage })));
const ExamPage = lazy(() => import('./pages/ExamPage').then((module) => ({ default: module.ExamPage })));
const ExamResultPage = lazy(() => import('./pages/ExamResultPage').then((module) => ({ default: module.ExamResultPage })));
const MistakeBookPage = lazy(() => import('./pages/MistakeBookPage').then((module) => ({ default: module.MistakeBookPage })));
const MistakeRetryPage = lazy(() => import('./pages/MistakeRetryPage').then((module) => ({ default: module.MistakeRetryPage })));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage').then((module) => ({ default: module.FavoritesPage })));
const FavoriteRetryPage = lazy(() => import('./pages/FavoriteRetryPage').then((module) => ({ default: module.FavoriteRetryPage })));
const ReportPage = lazy(() => import('./pages/ReportPage').then((module) => ({ default: module.ReportPage })));
const ReviewPage = lazy(() => import('./pages/ReviewPage').then((module) => ({ default: module.ReviewPage })));
const MotivationPage = lazy(() => import('./pages/MotivationPage').then((module) => ({ default: module.MotivationPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })));
const FriendsPage = lazy(() => import('./pages/FriendsPage').then((module) => ({ default: module.FriendsPage })));
const CommentsPage = lazy(() => import('./pages/CommentsPage'));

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
    return <LazyFallback label="正在加载题库…" />;
  }
  return (
    <Suspense fallback={<LazyFallback label="正在加载页面…" />}>
      <Outlet key={tick} />
    </Suspense>
  );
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
            <Route path="/motivation" element={<MotivationPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
          <Route
            path="/friends"
            element={
              <Suspense fallback={<LazyFallback label="正在加载友情链接…" />}>
                <FriendsPage />
              </Suspense>
            }
          />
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
