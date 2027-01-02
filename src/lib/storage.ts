const KEYS = {
  serverUrl: 'qingbox.serverUrl',
  session: 'qingbox.session',
  announcementDismissed: 'qingbox.announcementDismissed',
  apiKey: 'qingbox.apiKey',
  activeRoute: 'qingbox.activeRoute',
  routeUrls: 'qingbox.routeUrls',
  codexAccountSource: 'qingbox.codexAccountSource',
  codexModel: 'qingbox.codexModel',
  codexCustomApiKey: 'qingbox.codexCustomApiKey',
  codexCustomBaseUrl: 'qingbox.codexCustomBaseUrl',
} as const;

export function loadServerUrl(fallback: string): string {
  return localStorage.getItem(KEYS.serverUrl) || fallback;
}

export function saveServerUrl(url: string): void {
  localStorage.setItem(KEYS.serverUrl, url);
}

export function loadSession<T>(): T | null {
  const raw = localStorage.getItem(KEYS.session);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveSession(value: unknown): void {
  localStorage.setItem(KEYS.session, JSON.stringify(value));
}

export function clearSession(): void {
  localStorage.removeItem(KEYS.session);
  localStorage.removeItem(KEYS.apiKey);
}

export function loadApiKey(): string {
  return localStorage.getItem(KEYS.apiKey) || '';
}

export function saveApiKey(key: string): void {
  localStorage.setItem(KEYS.apiKey, key);
}

export function isAnnouncementDismissed(): boolean {
  return localStorage.getItem(KEYS.announcementDismissed) === '1';
}

export function dismissAnnouncement(): void {
  localStorage.setItem(KEYS.announcementDismissed, '1');
}

export function loadActiveRoute(fallback: string): string {
  return localStorage.getItem(KEYS.activeRoute) || fallback;
}

export function saveActiveRoute(routeId: string): void {
  localStorage.setItem(KEYS.activeRoute, routeId);
}

export function loadRouteUrls(): Record<string, string> {
  const raw = localStorage.getItem(KEYS.routeUrls);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveRouteUrls(urls: Record<string, string>): void {
  localStorage.setItem(KEYS.routeUrls, JSON.stringify(urls));
}

export function loadCodexAccountSource(): 'lumi' | 'official' | 'custom' {
  const value = localStorage.getItem(KEYS.codexAccountSource);
  if (value === 'official' || value === 'custom' || value === 'lumi') return value;
  return 'lumi';
}

export function saveCodexAccountSource(source: 'lumi' | 'official' | 'custom'): void {
  localStorage.setItem(KEYS.codexAccountSource, source);
}

export function loadCodexModel(fallback: string): string {
  return localStorage.getItem(KEYS.codexModel) || fallback;
}

export function saveCodexModel(model: string): void {
  localStorage.setItem(KEYS.codexModel, model);
}

export function loadCodexCustomApiKey(): string {
  return localStorage.getItem(KEYS.codexCustomApiKey) || '';
}

export function saveCodexCustomApiKey(key: string): void {
  if (key.trim()) {
    localStorage.setItem(KEYS.codexCustomApiKey, key.trim());
  } else {
    localStorage.removeItem(KEYS.codexCustomApiKey);
  }
}

export function loadCodexCustomBaseUrl(): string {
  return localStorage.getItem(KEYS.codexCustomBaseUrl) || '';
}

export function saveCodexCustomBaseUrl(url: string): void {
  localStorage.setItem(KEYS.codexCustomBaseUrl, url.trim());
}
