import { appConfig } from '../config/appConfig';
import { useApp } from '../context/AppContext';
import { openExternal } from '../lib/tauri';
import { StatusBadge } from './StatusBadge';

export function TopBar() {
  const { announcementVisible, hideAnnouncement, backendOnline, session, tauriAvailable } = useApp();

  return (
    <div className="border-b border-slate-100 bg-white/90 px-6 py-3 backdrop-blur">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          {announcementVisible ? (
            <div className="flex items-center gap-3 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">
              <span className="rounded-full bg-gold-400/20 px-2 py-0.5 text-[11px] font-medium text-gold-600">
                公告
              </span>
              <span className="truncate">{appConfig.announcement.text}</span>
              <button
                type="button"
                className="shrink-0 text-brand-700 underline-offset-2 hover:underline"
                onClick={() => void openExternal(appConfig.announcement.linkUrl)}
              >
                {appConfig.announcement.linkLabel}
              </button>
              <button type="button" className="ml-auto shrink-0 text-brand-700" onClick={hideAnnouncement}>
                关闭
              </button>
            </div>
          ) : (
            <div className="text-sm text-slate-500">QingBox 商业桌面端 · 官方工具安装与账号服务</div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {session?.mode === 'demo' ? <StatusBadge status="yellow" label="演示预览" /> : null}
          {!tauriAvailable ? <StatusBadge status="slate" label="浏览器预览" /> : null}
          <StatusBadge
            status={backendOnline ? 'green' : 'yellow'}
            label={backendOnline ? '后端已连接' : '后端未连接'}
          />
        </div>
      </div>
    </div>
  );
}
