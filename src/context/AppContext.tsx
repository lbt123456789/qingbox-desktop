import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { appConfig } from '../config/appConfig';
import * as api from '../lib/api';
import { demoApiKey, demoLogs, demoRecharges, resolveDemoTools, resolveDemoUser } from '../lib/demo';
import { toFriendlyError } from '../lib/errors';
import { isPreview } from '../lib/preview';
import { parseHttpUrl, resolveRoutes, type ServiceRoute } from '../lib/routes';
import {
  clearSession,
  dismissAnnouncement,
  isAnnouncementDismissed,
  loadActiveRoute,
  loadApiKey,
  loadSession,
  saveActiveRoute,
  saveApiKey,
  saveRouteUrls,
  saveServerUrl,
  saveSession,
} from '../lib/storage';
import {
  checkBackendNative,
  detectToolsNative,
  isTauriRuntime,
} from '../lib/tauri';
import type {
  AccountSection,
  AlipayOrder,
  AuthSession,
  PageId,
  ToastState,
  RechargeRecord,
  ToolDetection,
  ToolsSection,
  UsageLog,
  UserProfile,
} from '../types';
import { listEnabledPlugins } from '../lib/plugins';

interface AppContextValue {
  ready: boolean;
  tauriAvailable: boolean;
  session: AuthSession | null;
  user: UserProfile | null;
  apiKey: string;
  page: PageId;
  toolsSection: ToolsSection;
  accountSection: AccountSection;
  commandOpen: boolean;
  focusPluginId: string | null;
  enabledPluginIds: string[];
  tools: ToolDetection | null;
  logs: UsageLog[];
  recharges: RechargeRecord[];
  todayUsage: number;
  backendOnline: boolean;
  authIssue: string | null;
  balanceError: string | null;
  paymentAvailable: boolean;
  announcementVisible: boolean;
  toast: ToastState | null;
  serverUrl: string;
  routes: ServiceRoute[];
  activeRouteId: string;
  setPage: (page: PageId) => void;
  setToolsSection: (section: ToolsSection) => void;
  setAccountSection: (section: AccountSection) => void;
  setCommandOpen: (open: boolean) => void;
  openPlugin: (pluginId: string) => void;
  openHelp: () => void;
  clearFocus: () => void;
  reconnectAccount: () => void;
  refreshPlugins: () => Promise<void>;
  setEnabledPluginIds: (ids: string[]) => void;
  setServerUrl: (url: string) => boolean;
  setActiveRoute: (routeId: string) => void;
  saveRouteUrl: (routeId: string, url: string) => boolean;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  hideAnnouncement: () => void;
  enterDemo: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  register: (payload: {
    username: string;
    password: string;
    email: string;
    verificationCode: string;
  }) => Promise<{ loggedIn: boolean }>;
  codexManagerOpen: boolean;
  openCodexManager: () => void;
  closeCodexManager: () => void;
  sendCode: (email: string) => Promise<void>;
  logout: () => void;
  refreshAccount: () => Promise<void>;
  refreshTools: () => Promise<void>;
  refreshLogs: () => Promise<void>;
  refreshRecharges: () => Promise<void>;
  syncKey: () => Promise<string>;
  createAlipayOrder: (amountUsd: number, payCny?: number) => Promise<AlipayOrder>;
  completeAlipayOrder: (order: AlipayOrder) => Promise<void>;
  updateAlipayOrderStatus: (order: AlipayOrder, status: AlipayOrder['status']) => void;
  markToolConfigured: (tool: 'codex' | 'dsh') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [page, setPage] = useState<PageId>('dashboard');
  const [toolsSection, setToolsSection] = useState<ToolsSection>('connect');
  const [accountSection, setAccountSection] = useState<AccountSection>('usage');
  const [commandOpen, setCommandOpen] = useState(false);
  const [focusPluginId, setFocusPluginId] = useState<string | null>(null);
  const [authIssue, setAuthIssue] = useState<string | null>(null);
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [enabledPluginIds, setEnabledPluginIds] = useState<string[]>([]);
  const [tools, setTools] = useState<ToolDetection | null>(null);
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [recharges, setRecharges] = useState<RechargeRecord[]>([]);
  const [todayUsage, setTodayUsage] = useState(0);
  const [backendOnline, setBackendOnline] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(
    appConfig.announcement.enabled && !isAnnouncementDismissed(),
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const [codexManagerOpen, setCodexManagerOpen] = useState(false);
  const [routes, setRoutes] = useState<ServiceRoute[]>(() => resolveRoutes());
  const [activeRouteId, setActiveRouteId] = useState(() => {
    const stored = loadActiveRoute(appConfig.routes[0].id);
    return appConfig.routes.some((route) => route.id === stored) ? stored : appConfig.routes[0].id;
  });
  const [serverUrl, setServerUrlState] = useState(() => {
    const initialRoutes = resolveRoutes();
    const stored = loadActiveRoute(appConfig.routes[0].id);
    return initialRoutes.find((route) => route.id === stored)?.url || initialRoutes[0]?.url || appConfig.defaultServerUrl;
  });
  const tauriAvailable = isTauriRuntime();
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const openCodexManager = useCallback(() => {
    setCodexManagerOpen(true);
  }, []);

  const closeCodexManager = useCallback(() => {
    setCodexManagerOpen(false);
  }, []);

  const openPlugin = useCallback((pluginId: string) => {
    setPage('tools');
    setToolsSection('plugins');
    setFocusPluginId(pluginId);
    setCommandOpen(false);
  }, []);

  const openHelp = useCallback(() => {
    setPage('help');
    setCommandOpen(false);
  }, []);

  const clearFocus = useCallback(() => {
    setFocusPluginId(null);
  }, []);

  const refreshPlugins = useCallback(async () => {
    const demo = session?.mode === 'demo' || !tauriAvailable;
    try {
      setEnabledPluginIds(await listEnabledPlugins(demo));
    } catch {
      setEnabledPluginIds([]);
    }
  }, [session?.mode, tauriAvailable]);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 4200);
  }, []);

  const persistRoutes = useCallback((nextRoutes: ServiceRoute[], nextActiveId: string) => {
    const active = nextRoutes.find((route) => route.id === nextActiveId) ?? nextRoutes[0];
    const nextUrl = active?.url || appConfig.defaultServerUrl;
    setRoutes(nextRoutes);
    setActiveRouteId(active?.id || appConfig.routes[0].id);
    setServerUrlState(nextUrl);
    saveActiveRoute(active?.id || appConfig.routes[0].id);
    saveServerUrl(nextUrl);
    saveRouteUrls(Object.fromEntries(nextRoutes.map((route) => [route.id, route.url])));
    setSession((current) => {
      if (!current) return current;
      const nextSession = { ...current, serverUrl: nextUrl };
      saveSession(nextSession);
      return nextSession;
    });
  }, []);

  const setServerUrl = useCallback((url: string) => {
    const next = parseHttpUrl(url);
    if (!next) return false;
    const nextRoutes = routes.map((route) => (route.id === activeRouteId ? { ...route, url: next } : route));
    setRoutes(nextRoutes);
    saveRouteUrls(Object.fromEntries(nextRoutes.map((route) => [route.id, route.url])));
    setServerUrlState(next);
    saveServerUrl(next);
    setSession((current) => {
      if (!current) return current;
      const nextSession = { ...current, serverUrl: next };
      saveSession(nextSession);
      return nextSession;
    });
    return true;
  }, [activeRouteId, routes]);

  const setActiveRoute = useCallback((routeId: string) => {
    if (!routes.some((route) => route.id === routeId)) return;
    persistRoutes(routes, routeId);
  }, [persistRoutes, routes]);

  const saveRouteUrl = useCallback((routeId: string, url: string) => {
    const next = parseHttpUrl(url);
    if (!next) return false;
    const nextRoutes = routes.map((route) => (route.id === routeId ? { ...route, url: next } : route));
    persistRoutes(nextRoutes, activeRouteId);
    return true;
  }, [activeRouteId, persistRoutes, routes]);

  const refreshTools = useCallback(async () => {
    if (session?.mode === 'demo' || !tauriAvailable) {
      setTools((current) => current ?? resolveDemoTools());
      return;
    }
    try {
      const detected = await detectToolsNative();
      if (sessionRef.current && session?.token && sessionRef.current.token !== session.token) return;
      setTools(detected);
    } catch (error) {
      showToast(toFriendlyError(error, '工具检测失败，请稍后重试。').message, 'error');
    }
  }, [session?.mode, showToast, tauriAvailable]);

  const refreshLogs = useCallback(async () => {
    if (!session) return;
    if (session.mode === 'demo') {
      if (isPreview('nodata')) {
        setLogs([]);
        setTodayUsage(0);
        return;
      }
      setLogs(demoLogs);
      setTodayUsage(268000);
      return;
    }
    try {
      const [nextLogs, usage] = await Promise.all([
        api.fetchLogs(session),
        api.fetchTodayUsage(session).catch(() => 0),
      ]);
      if (sessionRef.current?.token !== session.token) return;
      setLogs(nextLogs);
      setTodayUsage(usage);
    } catch (error) {
      const friendly = toFriendlyError(error, '读取消费明细失败，请稍后重试。');
      if (friendly.kind === 'auth') setAuthIssue(friendly.message);
      showToast(friendly.message, 'error');
    }
  }, [session, showToast]);

  const refreshRecharges = useCallback(async () => {
    if (!session) return;
    if (session.mode === 'demo') {
      setRecharges((current) => (current.length > 0 ? current : demoRecharges));
      return;
    }
    try {
      const next = await api.fetchTopUps(session);
      if (sessionRef.current?.token !== session.token) return;
      setRecharges(next);
    } catch (error) {
      const friendly = toFriendlyError(error, '读取充值记录失败，请稍后重试。');
      if (friendly.kind === 'auth') setAuthIssue(friendly.message);
      showToast(friendly.message, 'error');
    }
  }, [session, showToast]);

  const refreshAccount = useCallback(async () => {
    if (!session) return;
    if (session.mode === 'demo') {
      setApiKey((current) => current || demoApiKey);
      setBackendOnline(false);
      setAuthIssue(isPreview('autherror') ? '登录状态已失效，请重新连接账户后再试。' : null);
      setUser(resolveDemoUser());
      if (isPreview('balanceerror')) {
        setBalanceError('余额加载失败，当前无法确认账户余额，暂不可充值。');
        return;
      }
      setBalanceError(null);
      return;
    }
    try {
      const profile = await api.fetchSelf(session);
      if (sessionRef.current?.token !== session.token) return;
      setUser(profile);
      setBackendOnline(true);
      setAuthIssue(null);
      setBalanceError(null);
    } catch (error) {
      setBackendOnline(false);
      const friendly = toFriendlyError(error, '同步账号信息失败，请稍后重试。');
      if (friendly.kind === 'auth') {
        setAuthIssue(friendly.message);
      } else {
        setBalanceError('余额加载失败，当前无法确认账户余额，暂不可充值。');
      }
      showToast(friendly.message, 'error');
    }
  }, [session, showToast]);

  const persistSession = useCallback((next: AuthSession) => {
    setSession(next);
    saveSession(next);
    saveServerUrl(next.serverUrl);
    setServerUrlState(next.serverUrl);
  }, []);

  const enterDemo = useCallback(async () => {
    const next: AuthSession = {
      mode: 'demo',
      serverUrl,
      token: 'demo-token',
      userId: resolveDemoUser().id,
    };
    persistSession(next);
    setUser(resolveDemoUser());
    setApiKey(demoApiKey);
    saveApiKey(demoApiKey);
    setTools(resolveDemoTools());
    setLogs(isPreview('nodata') ? [] : demoLogs);
    setRecharges(demoRecharges);
    setTodayUsage(isPreview('nodata') ? 0 : 268000);
    setBackendOnline(false);
    setAuthIssue(isPreview('autherror') ? '登录状态已失效，请重新连接账户后再试。' : null);
    setBalanceError(isPreview('balanceerror') ? '余额加载失败，当前无法确认账户余额，暂不可充值。' : null);
    setPage('dashboard');
    setToolsSection('connect');
    setAccountSection('usage');
  }, [persistSession, serverUrl]);

  const login = useCallback(
    async (username: string, password: string) => {
      const result = await api.login(serverUrl, username, password);
      const next: AuthSession = {
        mode: 'live',
        serverUrl,
        token: result.token,
        userId: result.user.id,
      };
      persistSession(next);
      setUser(result.user);
      setBackendOnline(true);
      setAuthIssue(null);
      setBalanceError(null);
      setPage('dashboard');
      showToast('登录成功', 'success');
    },
    [persistSession, serverUrl, showToast],
  );

  const register = useCallback(
    async (payload: {
      username: string;
      password: string;
      email: string;
      verificationCode: string;
    }) => {
      await api.register(serverUrl, {
        username: payload.username,
        password: payload.password,
        email: payload.email.trim(),
        verification_code: payload.verificationCode.trim(),
      });
      try {
        const result = await api.login(serverUrl, payload.username, payload.password);
        const next: AuthSession = {
          mode: 'live',
          serverUrl,
          token: result.token,
          userId: result.user.id,
        };
        persistSession(next);
        setUser(result.user);
        setBackendOnline(true);
        setAuthIssue(null);
        setBalanceError(null);
        setPage('dashboard');
        showToast('注册成功', 'success');
        return { loggedIn: true };
      } catch {
        showToast('注册成功，请登录', 'success');
        return { loggedIn: false };
      }
    },
    [persistSession, serverUrl, showToast],
  );

  const sendCode = useCallback(
    async (email: string) => {
      await api.sendVerification(serverUrl, email);
      showToast('验证码已发送，请查收邮箱', 'success');
    },
    [serverUrl, showToast],
  );

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    setUser(null);
    setApiKey('');
    setTools(null);
    setLogs([]);
    setRecharges([]);
    setTodayUsage(0);
    setPage('dashboard');
    setToolsSection('connect');
    setAccountSection('usage');
    setAuthIssue(null);
    setBalanceError(null);
    setCommandOpen(false);
    setCodexManagerOpen(false);
  }, []);

  const reconnectAccount = useCallback(() => {
    logout();
  }, [logout]);

  const syncKey = useCallback(async () => {
    if (!session) throw new Error('请先登录');
    if (session.mode === 'demo') {
      setApiKey(demoApiKey);
      saveApiKey(demoApiKey);
      return demoApiKey;
    }
    const token = await api.syncApiKey(session);
    setApiKey(token.key);
    saveApiKey(token.key);
    return token.key;
  }, [session]);

  const paymentAvailable = Boolean(session) && (session?.mode === 'demo' || backendOnline);

  const createAlipayOrder = useCallback(
    async (amountUsd: number, payCny?: number) => {
      if (!session) throw new Error('请先登录');
      if (authIssue) throw new Error('登录状态已失效，请重新连接账户后再试。');
      if (balanceError || !user) throw new Error('余额加载失败，当前无法确认账户余额，暂不可充值。');
      if (session.mode !== 'demo' && !backendOnline) {
        throw new Error('支付暂不可用，请稍后再试或联系客服。');
      }
      const simulated = session.mode === 'demo';
      let orderId = `ALI${Date.now()}`;
      let payUrl: string | undefined;
      if (!simulated) {
        const created = await api.createAlipayPayment(session, amountUsd);
        orderId = created.orderId;
        payUrl = created.payUrl;
      }
      const recordId = Date.now();
      setRecharges((current) => [
        {
          id: recordId,
          createdAt: Math.floor(Date.now() / 1000),
          typeLabel: '充值',
          method: '支付宝',
          amountUsd,
          payCny,
          status: 'paying',
          orderId,
        },
        ...current,
      ]);
      return {
        orderId,
        recordId,
        amountUsd,
        payCny,
        payUrl,
        simulated,
        status: 'paying' as const,
      };
    },
    [authIssue, backendOnline, balanceError, session, user],
  );

  const completeAlipayOrder = useCallback(
    async (order: AlipayOrder) => {
      if (!session) throw new Error('请先登录');
      if (!order.simulated || session.mode !== 'demo') {
        throw new Error('请在支付宝完成支付后刷新余额');
      }
      setUser((current) =>
        current
          ? { ...current, quota: current.quota + Math.round(order.amountUsd * appConfig.quotaPerUnit) }
          : current,
      );
      setRecharges((current) =>
        current.map((record) =>
          record.id === order.recordId ? { ...record, status: 'credited' } : record,
        ),
      );
    },
    [session],
  );

  const updateAlipayOrderStatus = useCallback((order: AlipayOrder, status: AlipayOrder['status']) => {
    setRecharges((current) =>
      current.map((record) => (record.id === order.recordId ? { ...record, status } : record)),
    );
  }, []);

  const markToolConfigured = useCallback((tool: 'codex' | 'dsh') => {
    setTools((current) => {
      if (!current) return current;
      return tool === 'codex'
        ? { ...current, codexConfigured: true }
        : { ...current, dshConfigured: true };
    });
  }, []);

  useEffect(() => {
    const stored = loadSession<AuthSession>();
    if (stored) {
      setSession(stored);
      setApiKey(loadApiKey());
      if (stored.mode === 'demo') {
        setUser(resolveDemoUser());
        setTools(resolveDemoTools());
        setLogs(isPreview('nodata') ? [] : demoLogs);
        setRecharges(demoRecharges);
        setTodayUsage(isPreview('nodata') ? 0 : 268000);
        setAuthIssue(isPreview('autherror') ? '登录状态已失效，请重新连接账户后再试。' : null);
        setBalanceError(isPreview('balanceerror') ? '余额加载失败，当前无法确认账户余额，暂不可充值。' : null);
      }
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!session) {
      setEnabledPluginIds([]);
      return;
    }
    void refreshPlugins();
  }, [refreshPlugins, session]);

  useEffect(() => {
    if (!session || session.mode === 'demo') return;
    void refreshAccount();
    void refreshLogs();
    void refreshRecharges();
    void refreshTools();
  }, [session, refreshAccount, refreshLogs, refreshRecharges, refreshTools]);

  useEffect(() => {
    if (!session || session.mode === 'demo') {
      if (session?.mode !== 'demo') {
        void (async () => {
          try {
            if (tauriAvailable) {
              const result = await checkBackendNative(serverUrl);
              setBackendOnline(Boolean(result.ok));
            } else {
              setBackendOnline(false);
            }
          } catch {
            setBackendOnline(false);
          }
        })();
      }
      return;
    }
    const timer = window.setInterval(() => {
      void refreshAccount();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [refreshAccount, serverUrl, session, tauriAvailable]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      tauriAvailable,
      session,
      user,
      apiKey,
      page,
      toolsSection,
      accountSection,
      commandOpen,
      focusPluginId,
      enabledPluginIds,
      tools,
      logs,
      recharges,
      todayUsage,
      backendOnline,
      authIssue,
      balanceError,
      paymentAvailable,
      announcementVisible,
      toast,
      serverUrl,
      routes,
      activeRouteId,
      setPage,
      setToolsSection,
      setAccountSection,
      setCommandOpen,
      openPlugin,
      openHelp,
      clearFocus,
      reconnectAccount,
      refreshPlugins,
      setEnabledPluginIds,
      setServerUrl,
      setActiveRoute,
      saveRouteUrl,
      showToast,
      hideAnnouncement: () => {
        dismissAnnouncement();
        setAnnouncementVisible(false);
      },
      codexManagerOpen,
      openCodexManager,
      closeCodexManager,
      enterDemo,
      login,
      register,
      sendCode,
      logout,
      refreshAccount,
      refreshTools,
      refreshLogs,
      refreshRecharges,
      syncKey,
      createAlipayOrder,
      completeAlipayOrder,
      updateAlipayOrderStatus,
      markToolConfigured,
    }),
    [
      accountSection,
      announcementVisible,
      apiKey,
      authIssue,
      backendOnline,
      balanceError,
      paymentAvailable,
      enterDemo,
      login,
      logout,
      markToolConfigured,
      clearFocus,
      closeCodexManager,
      commandOpen,
      codexManagerOpen,
      enabledPluginIds,
      focusPluginId,
      openCodexManager,
      openHelp,
      openPlugin,
      page,
      reconnectAccount,
      refreshPlugins,
      ready,
      completeAlipayOrder,
      createAlipayOrder,
      updateAlipayOrderStatus,
      refreshAccount,
      refreshLogs,
      refreshRecharges,
      refreshTools,
      register,
      sendCode,
      activeRouteId,
      routes,
      saveRouteUrl,
      serverUrl,
      session,
      setActiveRoute,
      setServerUrl,
      showToast,
      syncKey,
      tauriAvailable,
      toast,
      todayUsage,
      tools,
      toolsSection,
      user,
      logs,
      recharges,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp 必须在 AppProvider 内使用');
  }
  return ctx;
}
