import { CodexManagerModal } from './components/CodexManagerModal';
import { CommandPalette } from './components/CommandPalette';
import { LowBalanceBanner } from './components/LowBalanceBanner';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { useApp } from './context/AppContext';
import { AccountPage } from './pages/AccountPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { ToolsPage } from './pages/ToolsPage';

export default function App() {
  const { ready, session, page, codexManagerOpen } = useApp();

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-canvas text-[13px] text-muted">正在启动 Lumi…</div>;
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
    <div className="flex min-h-screen bg-canvas">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <LowBalanceBanner />
        <main className="min-w-0 flex-1 overflow-auto px-5 py-5 md:px-6">
          {page === 'dashboard' ? <DashboardPage /> : null}
          {page === 'tools' ? <ToolsPage /> : null}
          {page === 'account' ? <AccountPage /> : null}
          {page === 'help' ? <DiagnosticsPage /> : null}
        </main>
      </div>
      <CommandPalette />
      {codexManagerOpen ? <CodexManagerModal /> : null}
      <Toast />
    </div>
  );
}
