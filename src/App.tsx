import { Navigate, Route, Routes } from 'react-router-dom';
import { HashRouter } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { ChapterListPage } from './pages/ChapterListPage';
import { PracticePage } from './pages/PracticePage';
import { ExamSetupPage } from './pages/ExamSetupPage';
import { ExamPage } from './pages/ExamPage';
import { ExamResultPage } from './pages/ExamResultPage';
import { MistakeBookPage } from './pages/MistakeBookPage';
import { MistakeRetryPage } from './pages/MistakeRetryPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { FavoriteRetryPage } from './pages/FavoriteRetryPage';
import { ComingSoonPage } from './pages/ComingSoonPage';

export function App() {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/practice" element={<ChapterListPage />} />
          <Route path="/practice/:chapterId" element={<PracticePage />} />
          <Route path="/exam" element={<ExamSetupPage />} />
          <Route path="/exam/:examId" element={<ExamPage />} />
          <Route path="/exam/:examId/result" element={<ExamResultPage />} />
          <Route path="/mistakes" element={<MistakeBookPage />} />
          <Route path="/mistakes/retry" element={<MistakeRetryPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/favorites/retry" element={<FavoriteRetryPage />} />
          <Route path="/report" element={<ComingSoonPage title="学习报告" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
