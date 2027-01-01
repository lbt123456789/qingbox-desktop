import { appConfig } from '../config/appConfig';
import { loadRouteUrls } from './storage';
import { invokeCommand, isTauriRuntime } from './tauri';

export interface ServiceRoute {
  id: string;
  name: string;
  label: string;
  description: string;
  url: string;
}

export interface RouteLatency {
  ok: boolean;
  latencyMs: number | null;
}

const DEMO_LATENCY_MS: Record<string, number> = {
  'line-1': 28,
  'line-2': 64,
};

export function resolveRoutes(): ServiceRoute[] {
  const saved = loadRouteUrls();
  const legacy = localStorage.getItem('qingbox.serverUrl');
  return appConfig.routes.map((route, index) => {
    const savedUrl = saved[route.id]?.trim();
    const fallback = index === 0 && legacy?.trim() ? legacy.trim() : route.url;
    return {
      ...route,
      url: savedUrl || fallback,
    };
  });
}

export function normalizeRouteUrl(url: string, fallback: string): string {
  return url.trim().replace(/\/$/, '') || fallback;
}

export async function probeRouteLatency(route: ServiceRoute, demo: boolean): Promise<RouteLatency> {
  if (demo || !isTauriRuntime()) {
    await wait(220);
    return {
      ok: true,
      latencyMs: DEMO_LATENCY_MS[route.id] ?? 48,
    };
  }

  const result = await invokeCommand<{ ok: boolean; latency_ms: number | null }>('probe_route_latency', {
    url: route.url,
  });
  return {
    ok: result.ok,
    latencyMs: result.latency_ms,
  };
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
