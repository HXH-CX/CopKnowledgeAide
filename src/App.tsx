import { Navigate, Route, Routes } from 'react-router-dom';
import { HashRouter } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { ChapterListPage } from './pages/ChapterListPage';
import { PracticePage } from './pages/PracticePage';
import { ComingSoonPage } from './pages/ComingSoonPage';

export function App() {
  return (
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/practice" element={<ChapterListPage />} />
          <Route path="/practice/:chapterId" element={<PracticePage />} />
          <Route path="/exam" element={<ComingSoonPage title="模拟考试" />} />
          <Route path="/mistakes" element={<ComingSoonPage title="错题本" />} />
          <Route path="/favorites" element={<ComingSoonPage title="收藏" />} />
          <Route path="/report" element={<ComingSoonPage title="学习报告" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
