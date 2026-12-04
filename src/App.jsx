import { Routes, Route, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import MainPage from './pages/MainPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SignupPage from './pages/SignupPage.jsx';
import WorkspaceLayout from './pages/workspace/WorkspaceLayout.jsx';
import WorkspaceHome from './pages/workspace/WorkspaceHome.jsx';
import RepoPage from './pages/workspace/RepoPage.jsx';
import SettingsPage from './pages/workspace/SettingsPage.jsx';
import DocEditorPage from './pages/workspace/DocEditorPage.jsx';
import DocsPage from './pages/workspace/DocsPage.jsx';
import AddRepoPage from './pages/workspace/AddRepoPage.jsx';

export default function App() {
  // 워크스페이스는 앱 화면이라 푸터를 숨김
  const inWorkspace = useLocation().pathname.startsWith('/mypage');

  return (
    <>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<MainPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/mypage" element={<WorkspaceLayout />}>
            <Route index element={<WorkspaceHome />} />
            <Route path="repos/:owner/:name" element={<RepoPage />} />
            <Route path="docs" element={<DocsPage />} />
            <Route path="docs/new" element={<DocEditorPage />} />
            <Route path="docs/:docId/edit" element={<DocEditorPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="add" element={<AddRepoPage />} />
          </Route>
          <Route path="*" element={<MainPage />} />
        </Routes>
      </main>
      {!inWorkspace && <Footer />}
    </>
  );
}
