import { isPreview } from './preview';
import type { DiagnosticItem, RechargeRecord, ToolDetection, UsageLog, UserProfile } from '../types';

export const demoUser: UserProfile = {
  id: 1001,
  username: 'lumi_demo',
  displayName: '晴幼',
  email: 'demo@qydw.men',
  quota: 64250000,
  usedQuota: 8750000,
};

/** 仅在 ?demoLowBalance=1 时使用，方便预览低余额提醒。默认演示余额仍是 $128.50。 */
export const demoLowBalanceUser: UserProfile = {
  ...demoUser,
  quota: 1600000,
};

export function resolveDemoUser(): UserProfile {
  if (typeof window === 'undefined') return demoUser;
  const previewLow = new URLSearchParams(window.location.search).get('demoLowBalance') === '1';
  return previewLow ? demoLowBalanceUser : demoUser;
}

export const demoApiKey = 'sk-lumi-demo-7f3a9c21e8b4';

export const demoTools: ToolDetection = {
  platform: 'browser-preview',
  nodeInstalled: true,
  nodeVersion: 'v22.14.0',
  npmInstalled: true,
  npmVersion: '10.9.2',
  codexCliInstalled: true,
  codexCliPath: '/usr/local/bin/codex',
  codexCliVersion: 'codex 0.180.0',
  codexDesktopInstalled: true,
  codexDesktopPath: '/Applications/ChatGPT.app',
  codexConfigured: true,
  codexAccountSource: 'lumi',
  codexModel: 'gpt-5-codex',
  codexConfigDir: '~/.codex',
  dshInstalled: true,
  dshPath: '/usr/local/bin/dsh',
  dshDesktopInstalled: false,
  dshDesktopPath: null,
  dshConfigured: false,
};

export function resolveDemoTools(): ToolDetection {
  if (!isPreview('disconnected')) return demoTools;
  return {
    ...demoTools,
    nodeInstalled: true,
    codexConfigured: false,
    dshConfigured: false,
  };
}

export const demoRecharges: RechargeRecord[] = [
  {
    id: 1,
    createdAt: Math.floor(Date.now() / 1000) - 3600,
    typeLabel: '充值',
    method: '支付宝',
    amountUsd: 50,
    status: 'credited',
    orderId: 'ALI-DEMO-50',
  },
  {
    id: 2,
    createdAt: Math.floor(Date.now() / 1000) - 86400,
    typeLabel: '充值',
    method: '支付宝',
    amountUsd: 20,
    status: 'credited',
    orderId: 'ALI-DEMO-20',
  },
  {
    id: 3,
    createdAt: Math.floor(Date.now() / 1000) - 172800,
    typeLabel: '充值',
    method: '支付宝',
    amountUsd: 10,
    status: 'pending',
    orderId: 'ALI-DEMO-10',
  },
];

/** 演示预览近 7 天消耗，合计 $4.82，今日 $0.54 */
export const demoDailyUsageUsd = [0.42, 0.68, 0.55, 0.91, 0.73, 0.99, 0.54];

function demoLogAt(daysAgo: number, amountUsd: number, id: number): UsageLog {
  const date = new Date();
  date.setHours(15, 20, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return {
    id,
    createdAt: Math.floor(date.getTime() / 1000),
    modelName: daysAgo === 0 ? 'gpt-4o' : 'deepseek-chat',
    promptTokens: 360 + id * 70,
    completionTokens: 640 + id * 80,
    quota: Math.round(amountUsd * 500000),
    type: 2,
    content: '调用成功',
  };
}

export const demoLogs: UsageLog[] = demoDailyUsageUsd.map((amountUsd, index) =>
  demoLogAt(demoDailyUsageUsd.length - 1 - index, amountUsd, index + 1),
);

export function demoDiagnostics(): DiagnosticItem[] {
  return [
    {
      id: 'network',
      title: '本机网络连通性',
      status: 'green',
      summary: '网络连接正常',
      detail: '演示预览中模拟本机网络检查结果。',
    },
    {
      id: 'node',
      title: 'Node.js / npm 环境检测',
      status: 'green',
      summary: 'Node.js 与 npm 已就绪',
      detail: '演示环境：Node.js v22.14.0，npm 10.9.2。',
    },
    {
      id: 'tools',
      title: 'Codex 与 DeepSeek Harness 安装及配置',
      status: 'yellow',
      summary: 'Codex 已接入，DeepSeek Harness 待写入配置',
      detail: '演示数据用于展示工具连接状态，不会改写本机文件。',
      actionLabel: '前往工具',
      actionKind: 'tools',
    },
    {
      id: 'quota',
      title: '当前账号余额状态',
      status: 'green',
      summary: '账号余额充足',
      detail: '演示账号余额可用于查看充值与消费明细页面。',
    },
  ];
}
