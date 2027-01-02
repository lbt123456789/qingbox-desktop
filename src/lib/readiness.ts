import type { ToolDetection } from '../types';

export interface ReadinessState {
  connected: boolean;
  statusLabel: string;
  statusTone: 'ok' | 'warn' | 'muted';
  primaryLabel: string;
  primaryTool: 'codex' | 'dsh' | 'tools';
}

export function resolveReadiness(tools: ToolDetection | null): ReadinessState {
  const codexReady = Boolean(tools?.codexConfigured);
  const dshReady = Boolean(tools?.dshConfigured);

  if (codexReady) {
    return {
      connected: true,
      statusLabel: '已连接 Codex',
      statusTone: 'ok',
      primaryLabel: '打开 Codex',
      primaryTool: 'codex',
    };
  }

  if (dshReady) {
    return {
      connected: true,
      statusLabel: '已连接 DeepSeek Harness',
      statusTone: 'ok',
      primaryLabel: '打开 DeepSeek Harness',
      primaryTool: 'dsh',
    };
  }

  return {
    connected: false,
    statusLabel: '尚未连接工具',
    statusTone: 'warn',
    primaryLabel: '连接工具',
    primaryTool: 'tools',
  };
}
