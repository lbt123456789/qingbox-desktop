export type PageId = 'dashboard' | 'tools' | 'account' | 'help';

export type ToolsSection = 'connect' | 'plugins';

export type AccountSection = 'usage' | 'help';

export type SessionMode = 'live' | 'demo';

export interface UserProfile {
  id: number;
  username: string;
  displayName?: string;
  email?: string;
  quota: number;
  usedQuota: number;
}

export interface AuthSession {
  mode: SessionMode;
  serverUrl: string;
  token: string;
  userId: number;
}

export interface ApiTokenInfo {
  id: number;
  name: string;
  key: string;
  status: number;
}

export type PaymentStatus = 'paying' | 'credited' | 'failed' | 'pending' | 'canceled';

export interface RechargeRecord {
  id: number;
  createdAt: number;
  typeLabel: string;
  method: string;
  amountUsd: number;
  payCny?: number;
  status: PaymentStatus;
  orderId?: string;
}

export interface AlipayOrder {
  orderId: string;
  recordId: number;
  amountUsd: number;
  payCny?: number;
  payUrl?: string;
  simulated: boolean;
  status: PaymentStatus;
}

export interface UsageLog {
  id: number;
  createdAt: number;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  quota: number;
  type: number;
  content: string;
}

export interface ToolDetection {
  platform: string;
  nodeInstalled: boolean;
  nodeVersion: string | null;
  npmInstalled: boolean;
  npmVersion: string | null;
  codexCliInstalled: boolean;
  codexCliPath: string | null;
  codexCliVersion: string | null;
  codexDesktopInstalled: boolean;
  codexDesktopPath: string | null;
  codexConfigured: boolean;
  codexAccountSource: 'lumi' | 'official' | 'custom' | null;
  codexModel: string | null;
  codexConfigDir: string | null;
  dshInstalled: boolean;
  dshPath: string | null;
  dshDesktopInstalled: boolean;
  dshDesktopPath: string | null;
  dshConfigured: boolean;
}

export interface WriteResult {
  ok: boolean;
  message: string;
  backups: string[];
  written: string[];
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

export type CodexAccountSource = 'lumi' | 'official' | 'custom';

export interface CodexManagerState {
  installed: boolean;
  version: string | null;
  binaryPath: string | null;
  desktopInstalled: boolean;
  desktopPath: string | null;
  configDir: string;
  configPath: string;
  accountSource: CodexAccountSource | null;
  model: string | null;
  customBaseUrl: string | null;
  npmAvailable: boolean;
  nodeAvailable: boolean;
}

export interface DiagnosticItem {
  id: string;
  title: string;
  status: 'green' | 'yellow' | 'red';
  summary: string;
  detail: string;
  actionLabel?: string | null;
  actionCommand?: string | null;
  actionKind?: string | null;
}

export interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}
