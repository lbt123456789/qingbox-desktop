import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { useApp } from './context/AppContext';
import { AccountPage } from './pages/AccountPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { ToolsPage } from './pages/ToolsPage';

export default function App() {
  const { ready, session, page } = useApp();

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center text-slate-500">正在启动 QingBox…</div>;
  }

  if (!session) {
    return (
      <>
        <AuthPage />
        <Toast />
      </>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 overflow-auto px-6 py-6">
          {page === 'dashboard' ? <DashboardPage /> : null}
          {page === 'tools' ? <ToolsPage /> : null}
          {page === 'account' ? <AccountPage /> : null}
          {page === 'diagnostics' ? <DiagnosticsPage /> : null}
        </main>
      </div>
      <Toast />
    </div>
  );
}
