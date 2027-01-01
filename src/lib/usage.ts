import { appConfig } from '../config/appConfig';
import type { UsageLog } from '../types';

export interface DayUsage {
  key: string;
  label: string;
  quota: number;
  amountUsd: number;
  isToday: boolean;
}

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function lastSevenDays(): Date[] {
  const today = startOfDay(new Date());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return date;
  });
}

export function buildWeekUsage(logs: UsageLog[], todayQuota?: number): DayUsage[] {
  const days = lastSevenDays();
  const totals = new Map<string, number>();
  for (const log of logs) {
    if (!log.createdAt) continue;
    const key = dayKey(startOfDay(new Date(log.createdAt * 1000)));
    totals.set(key, (totals.get(key) ?? 0) + log.quota);
  }

  return days.map((date, index) => {
    const key = dayKey(date);
    const isToday = index === days.length - 1;
    const quota = isToday && typeof todayQuota === 'number' ? todayQuota : (totals.get(key) ?? 0);
    return {
      key,
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      quota,
      amountUsd: quota / appConfig.quotaPerUnit,
      isToday,
    };
  });
}

export function weekTotalUsd(days: DayUsage[]): number {
  return days.reduce((sum, day) => sum + day.amountUsd, 0);
}
