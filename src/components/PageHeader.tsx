import type { ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import { StatusDot } from './StatusDot';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  const { backendOnline, session } = useApp();
  const tone = backendOnline ? 'ok' : session?.mode === 'demo' ? 'warn' : 'muted';
  const label = backendOnline ? '服务已连接' : session?.mode === 'demo' ? '演示预览' : '服务未连接';

  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-1 text-[13px] text-muted">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3 pt-1">
        <StatusDot tone={tone} label={label} />
        {action}
      </div>
    </div>
  );
}
