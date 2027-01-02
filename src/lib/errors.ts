export type FriendlyErrorKind = 'auth' | 'network' | 'generic';

export interface FriendlyError {
  message: string;
  kind: FriendlyErrorKind;
  actionLabel: '重新连接' | '重试' | null;
}

const AUTH_PATTERN =
  /401|403|unauthorized|unauthorised|invalid[_\s-]?token|token[_\s-]?expired|expired[_\s-]?token|jwt|not\s+logged|login required|未授权|登录过期|令牌无效|无效令牌/i;

const NETWORK_PATTERN =
  /failed to fetch|networkerror|network request failed|econnrefused|enotfound|etimedout|timeout|无法连接|网络请求失败/i;

export function toFriendlyError(error: unknown, fallback = '操作没有完成，请稍后重试。'): FriendlyError {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const text = raw.trim();

  if (AUTH_PATTERN.test(text)) {
    return {
      message: '登录状态已失效，请重新连接账户后再试。',
      kind: 'auth',
      actionLabel: '重新连接',
    };
  }

  if (NETWORK_PATTERN.test(text)) {
    return {
      message: '暂时无法连接账户服务，请检查网络后重试。',
      kind: 'network',
      actionLabel: '重试',
    };
  }

  if (!text) {
    return { message: fallback, kind: 'generic', actionLabel: '重试' };
  }

  const hasChinese = /[\u4e00-\u9fff]/.test(text);
  const looksEnglish = /[A-Za-z]{4,}/.test(text);
  if (!hasChinese && looksEnglish) {
    return { message: fallback, kind: 'generic', actionLabel: '重试' };
  }

  return { message: text, kind: 'generic', actionLabel: null };
}

export function friendlyErrorMessage(error: unknown, fallback?: string): string {
  return toFriendlyError(error, fallback).message;
}
