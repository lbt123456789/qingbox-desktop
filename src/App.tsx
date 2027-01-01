import { CommandPalette } from './components/CommandPalette';
import { LowBalanceBanner } from './components/LowBalanceBanner';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import { useApp } from './context/AppContext';
import { AccountPage } from './pages/AccountPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { PluginsPage } from './pages/PluginsPage';
import { ToolsPage } from './pages/ToolsPage';

export default function App() {
  const { ready, session, page } = useApp();

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-canvas text-[13px] text-muted">正在启动 QingBox…</div>;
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
      <main className="min-w-0 flex-1 overflow-auto px-8 py-7">
        {page === 'dashboard' ? <DashboardPage /> : null}
        {page === 'tools' ? <ToolsPage /> : null}
        {page === 'plugins' ? <PluginsPage /> : null}
        {page === 'materials' ? <MaterialsPage /> : null}
        {page === 'account' ? <AccountPage /> : null}
        {page === 'diagnostics' ? <DiagnosticsPage /> : null}
      </main>
      </div>
      <CommandPalette />
      <Toast />
    </div>
  );
}
