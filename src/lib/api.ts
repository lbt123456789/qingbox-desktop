import { httpRequestNative, isTauriRuntime } from './tauri';
import type { ApiTokenInfo, AuthSession, RechargeRecord, UsageLog, UserProfile } from '../types';
import { appConfig } from '../config/appConfig';

interface NewApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  url?: string;
}

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/$/, '')}${path}`;
}

async function request<T>(
  serverUrl: string,
  path: string,
  options: {
    method?: string;
    body?: unknown;
    session?: Pick<AuthSession, 'token' | 'userId'> | null;
  } = {},
): Promise<T> {
  const envelope = await requestEnvelope<T>(serverUrl, path, options);
  return envelope.data as T;
}

async function requestEnvelope<T>(
  serverUrl: string,
  path: string,
  options: {
    method?: string;
    body?: unknown;
    session?: Pick<AuthSession, 'token' | 'userId'> | null;
  } = {},
): Promise<NewApiEnvelope<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.session?.token) {
    headers.Authorization = `Bearer ${options.session.token}`;
  }
  if (options.session?.userId) {
    headers['New-Api-User'] = String(options.session.userId);
  }

  const url = path.startsWith('http://') || path.startsWith('https://') ? path : joinUrl(serverUrl, path);
  const method = options.method || 'GET';
  const body = options.body === undefined ? undefined : JSON.stringify(options.body);

  let status = 0;
  let raw = '';
  try {
    if (isTauriRuntime()) {
      const response = await httpRequestNative({ method, url, headers, body });
      status = response.status;
      raw = response.body;
    } else {
      const response = await fetch(url, {
        method,
        headers,
        body,
        credentials: 'include',
      });
      status = response.status;
      raw = await response.text();
    }
  } catch {
    throw new ApiError('暂时无法连接账户服务，请检查网络后重试。');
  }

  let parsed: NewApiEnvelope<T> | null = null;
  try {
    parsed = raw ? (JSON.parse(raw) as NewApiEnvelope<T>) : null;
  } catch {
    throw new ApiError(status >= 400 ? '账户服务暂时无法完成这次请求，请稍后重试。' : '账户服务返回了无法识别的内容，请稍后重试。');
  }

  if (!parsed) {
    throw new ApiError('账户服务没有返回内容，请稍后重试。');
  }
  if (status === 401 || status === 403) {
    throw new ApiError('登录状态已失效，请重新连接账户后再试。');
  }
  if (!parsed.success) {
    throw new ApiError(parsed.message || '请求未成功');
  }
  return parsed;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function readNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' ? value : fallback;
}

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function normalizeUser(raw: unknown): UserProfile {
  const data = asRecord(raw);
  return {
    id: readNumber(data.id),
    username: readString(data.username, '用户'),
    displayName: readString(data.display_name) || undefined,
    email: readString(data.email) || undefined,
    quota: readNumber(data.quota),
    usedQuota: readNumber(data.used_quota),
  };
}

export async function login(
  serverUrl: string,
  username: string,
  password: string,
): Promise<{ token: string; user: UserProfile }> {
  const data = await request<unknown>(serverUrl, '/api/user/login', {
    method: 'POST',
    body: { username, password },
  });
  const record = asRecord(data);
  if (record.require_2fa) {
    throw new ApiError('该账号已开启两步验证，请先在网页端完成验证后再使用桌面端。');
  }
  const userRaw = record.user ?? data;
  const user = normalizeUser(userRaw);
  let token = readString(record.token);
  if (!token) {
    try {
      token = await request<string>(serverUrl, '/api/user/token', {
        session: { token: '', userId: user.id },
      });
    } catch {
      token = `session-${user.id}`;
    }
  }
  return { token, user };
}

export async function register(
  serverUrl: string,
  payload: { username: string; password: string; email?: string; verification_code?: string },
): Promise<void> {
  const body: { username: string; password: string; email?: string; verification_code?: string } = {
    username: payload.username,
    password: payload.password,
  };
  if (payload.email !== undefined) {
    body.email = payload.email;
  }
  if (payload.verification_code !== undefined) {
    body.verification_code = payload.verification_code;
  }
  await request(serverUrl, '/api/user/register', {
    method: 'POST',
    body,
  });
}

export async function sendVerification(serverUrl: string, email: string): Promise<void> {
  await request(serverUrl, `/api/verification?email=${encodeURIComponent(email)}`);
}

export async function fetchSelf(session: AuthSession): Promise<UserProfile> {
  const data = await request<unknown>(session.serverUrl, '/api/user/self', { session });
  return normalizeUser(data);
}

export async function fetchTodayUsage(session: AuthSession): Promise<number> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const startTs = Math.floor(start.getTime() / 1000);
  const endTs = Math.floor(Date.now() / 1000);
  const data = await request<{ quota?: number }>(
    session.serverUrl,
    `/api/log/self/stat?type=2&start_timestamp=${startTs}&end_timestamp=${endTs}`,
    { session },
  );
  return readNumber(data?.quota);
}

export async function fetchLogs(session: AuthSession): Promise<UsageLog[]> {
  const data = await request<unknown>(session.serverUrl, '/api/log/self?p=1&page_size=100&type=2', {
    session,
  });
  const record = asRecord(data);
  const items = Array.isArray(record.items) ? record.items : Array.isArray(data) ? data : [];
  return items.map((item, index) => {
    const row = asRecord(item);
    return {
      id: readNumber(row.id, index + 1),
      createdAt: readNumber(row.created_at),
      modelName: readString(row.model_name, '未知模型'),
      promptTokens: readNumber(row.prompt_tokens),
      completionTokens: readNumber(row.completion_tokens),
      quota: readNumber(row.quota),
      type: readNumber(row.type, 2),
      content: readString(row.content, '调用记录'),
    };
  });
}

export async function fetchTopUps(session: AuthSession): Promise<RechargeRecord[]> {
  try {
    const data = await request<unknown>(session.serverUrl, '/api/user/topup/self?p=1&page_size=20', {
      session,
    });
    const record = asRecord(data);
    const items = Array.isArray(record.items) ? record.items : Array.isArray(data) ? data : [];
    if (items.length > 0) {
      return items.map((item, index) => {
        const row = asRecord(item);
        const money = Number(row.money);
        const amount = Number(row.amount);
        const quota = Number(row.quota);
        let amountUsd = 0;
        if (Number.isFinite(money) && money > 0 && money < 100000) {
          amountUsd = money;
        } else if (Number.isFinite(amount) && amount > 0 && amount < 100000) {
          amountUsd = amount;
        } else if (Number.isFinite(quota) && quota > 0) {
          amountUsd = quota / appConfig.quotaPerUnit;
        } else if (Number.isFinite(amount) && amount > 0) {
          amountUsd = amount / appConfig.quotaPerUnit;
        }
        const statusRaw = (readString(row.status) || String(row.status ?? '')).toLowerCase();
        return {
          id: Number(row.id) || index + 1,
          createdAt: Number(row.create_time) || Number(row.created_at) || Number(row.complete_time) || 0,
          typeLabel: '充值',
          method: readString(row.payment_method, '支付宝') || '支付宝',
          amountUsd,
          orderId: readString(row.trade_no) || readString(row.order_id) || undefined,
          status: mapPaymentStatus(statusRaw),
        };
      });
    }
  } catch {
    // fall through to recharge logs
  }

  const logs = await request<unknown>(session.serverUrl, '/api/log/self?p=1&page_size=20&type=1', {
    session,
  });
  const record = asRecord(logs);
  const items = Array.isArray(record.items) ? record.items : Array.isArray(logs) ? logs : [];
  return items.map((item, index) => {
    const row = asRecord(item);
    return {
      id: readNumber(row.id, index + 1),
      createdAt: readNumber(row.created_at),
      typeLabel: '充值',
      method: '支付宝',
      amountUsd: readNumber(row.quota) / appConfig.quotaPerUnit,
      status: 'credited' as const,
    };
  });
}

function mapPaymentStatus(statusRaw: string): 'paying' | 'credited' | 'failed' | 'pending' | 'canceled' {
  if (['pending', '待支付', '待确认', 'confirming'].includes(statusRaw)) return 'pending';
  if (['paying', '支付中', 'processing'].includes(statusRaw)) return 'paying';
  if (['failed', '失败', 'fail'].includes(statusRaw)) return 'failed';
  if (['canceled', 'cancelled', '已取消', 'cancel'].includes(statusRaw)) return 'canceled';
  return 'credited';
}

export function resolveAlipayGateway(session: AuthSession): string {
  const configured = appConfig.alipay.gatewayUrl.trim();
  if (!configured) return '';
  if (configured.startsWith('http://') || configured.startsWith('https://')) {
    return configured;
  }
  return joinUrl(session.serverUrl, configured.startsWith('/') ? configured : `/${configured}`);
}

export async function createAlipayPayment(
  session: AuthSession,
  amountUsd: number,
): Promise<{ orderId: string; payUrl?: string }> {
  const gateway = resolveAlipayGateway(session) || joinUrl(session.serverUrl, appConfig.alipay.createOrderPath);
  const envelope = await requestEnvelope<Record<string, unknown>>(session.serverUrl, gateway, {
    method: 'POST',
    session,
    body: {
      amount: Math.round(amountUsd * appConfig.quotaPerUnit),
      payment_method: appConfig.alipay.paymentMethod,
    },
  });
  const data = asRecord(envelope.data);
  const orderId =
    readString(data.out_trade_no) ||
    readString(data.trade_no) ||
    readString(data.order_id) ||
    `ALI${Date.now()}`;
  const payUrl = readString(envelope.url) || readString(data.url) || undefined;
  return { orderId, payUrl };
}

function extractTokens(data: unknown): ApiTokenInfo[] {
  const record = asRecord(data);
  const items = Array.isArray(record.items) ? record.items : Array.isArray(data) ? data : [];
  return items.map((item, index) => {
    const row = asRecord(item);
    return {
      id: readNumber(row.id, index + 1),
      name: readString(row.name, 'API Token'),
      key: readString(row.key),
      status: readNumber(row.status, 1),
    };
  });
}

function isUsableKey(key: string): boolean {
  return Boolean(key) && !key.includes('*') && key.length >= 8;
}

export async function syncApiKey(session: AuthSession): Promise<ApiTokenInfo> {
  const listed = extractTokens(
    await request<unknown>(session.serverUrl, '/api/token/?p=1&size=20', { session }),
  );
  const active = listed.find((item) => item.status === 1) || listed[0];

  if (active) {
    if (isUsableKey(active.key)) {
      return active;
    }
    try {
      const detail = asRecord(
        await request<unknown>(session.serverUrl, `/api/token/${active.id}`, { session }),
      );
      const key = readString(detail.key);
      if (isUsableKey(key)) {
        return { ...active, key };
      }
    } catch {
      // continue to create a dedicated desktop token
    }
  }

  await request(session.serverUrl, '/api/token/', {
    method: 'POST',
    session,
    body: {
      name: 'Lumi Desktop',
      expired_time: -1,
      remain_quota: 0,
      unlimited_quota: true,
      model_limits_enabled: false,
    },
  });

  const refreshed = extractTokens(
    await request<unknown>(session.serverUrl, '/api/token/?p=1&size=20', { session }),
  );
  const created =
    refreshed.find((item) => item.name === 'Lumi Desktop') ||
    refreshed.find((item) => item.name === 'QingBox Desktop') ||
    refreshed[0];
  if (!created) {
    throw new ApiError('已尝试创建令牌，但未能读取到可用 API Key');
  }
  if (isUsableKey(created.key)) {
    return created;
  }
  const detail = asRecord(
    await request<unknown>(session.serverUrl, `/api/token/${created.id}`, { session }),
  );
  const key = readString(detail.key);
  if (!isUsableKey(key)) {
    throw new ApiError('令牌已创建，但当前站点未返回完整 API Key，请在网页控制台复制后重试同步');
  }
  return { ...created, key };
}

export async function checkStatus(serverUrl: string): Promise<boolean> {
  try {
    await request(serverUrl, '/api/status');
    return true;
  } catch {
    return false;
  }
}

export async function fetchEmailVerificationRequired(serverUrl: string): Promise<boolean> {
  try {
    const data = await request<unknown>(serverUrl, '/api/status');
    const record = asRecord(data);
    const nested = asRecord(record.data);
    const flag = record.email_verification ?? nested.email_verification;
    return flag === true;
  } catch {
    return false;
  }
}
