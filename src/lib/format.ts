import { appConfig } from '../config/appConfig';

export function quotaAmount(quota: number): number {
  return quota / appConfig.quotaPerUnit;
}

export function formatQuota(quota: number): string {
  return formatAccountMoney(quotaAmount(quota));
}

export function formatAccountMoney(amount: number, digits = 2): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function currencyLabel(): string {
  return `${appConfig.currencyCode} ($)`;
}

export function formatCny(quota: number): string {
  return formatCnyAmount(quotaAmount(quota));
}

export function formatCnyAmount(amount: number, digits = 2): string {
  return `¥${amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function isLowBalance(quota: number): boolean {
  return quotaAmount(quota) < appConfig.lowBalanceThreshold;
}

export function formatUsd(amount: number, digits = 2): string {
  return formatAccountMoney(amount, digits);
}

export function quotaFromUsd(amount: number): number {
  return Math.round(amount * appConfig.quotaPerUnit);
}

export function formatShortDate(unixSeconds: number): string {
  if (!unixSeconds) return '--';
  const date = new Date(unixSeconds * 1000);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function formatQuotaDetail(quota: number): string {
  return `${quota.toLocaleString('zh-CN')} 额度`;
}

export function formatTime(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function maskKey(key: string): string {
  if (!key) return '尚未同步';
  if (key.length <= 10) return `${key.slice(0, 2)}••••`;
  return `${key.slice(0, 6)}••••••••${key.slice(-4)}`;
}

export function todayStartUnix(): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.floor(now.getTime() / 1000);
}

export function logStatusLabel(type: number): string {
  if (type === 2) return '成功';
  if (type === 4) return '失败';
  if (type === 1) return '充值';
  return '记录';
}
