import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, FolderOpen, RefreshCw, X } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { useApp } from '../context/AppContext';
import { toFriendlyError } from '../lib/errors';
import {
  loadCodexAccountSource,
  loadCodexCustomApiKey,
  loadCodexCustomBaseUrl,
  loadCodexModel,
  saveCodexAccountSource,
  saveCodexCustomApiKey,
  saveCodexCustomBaseUrl,
  saveCodexModel,
} from '../lib/storage';
import {
  applyCodexAccountNative,
  fetchAvailableModelsNative,
  getCodexManagerStateNative,
  installCodexNative,
  isTauriRuntime,
  launchToolNative,
  listenCodexInstallProgress,
  openCodexTerminalNative,
  resetCodexNative,
  revealCodexDirNative,
  uninstallCodexNative,
} from '../lib/tauri';
import type { CodexAccountSource, CodexManagerState } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { CodexBadge } from './ToolIcons';

const PRESET_MODELS = ['gpt-5-codex', 'gpt-5', 'o3', 'o4-mini'] as const;
const DEMO_MODELS = ['gpt-5-codex', 'gpt-5', 'gpt-4.1', 'o3', 'o4-mini', 'codex-mini-latest'];
const CUSTOM_MODEL = '__custom__';
const DEFAULT_OPENAI_BASE = 'https://api.openai.com';

const SOURCE_CARDS: Array<{
  id: CodexAccountSource;
  title: string;
  desc: string;
}> = [
  { id: 'lumi', title: '当前账号', desc: '使用当前账户余额' },
  { id: 'official', title: '官方账号', desc: 'ChatGPT 会员账号' },
  { id: 'custom', title: '自有 API Key', desc: '使用指定的密钥' },
];

export function accountSourceLabel(source: CodexAccountSource | null | undefined): string {
  if (source === 'official') return '官方账号';
  if (source === 'custom') return '自有 API Key';
  if (source === 'lumi') return '当前账号';
  return '尚未选择';
}

function demoState(): CodexManagerState {
  return {
    installed: true,
    version: 'codex 0.180.0',
    binaryPath: '/usr/local/bin/codex',
    desktopInstalled: true,
    desktopPath: '/Applications/ChatGPT.app',
    configDir: '~/.codex',
    configPath: '~/.codex/config.toml',
    accountSource: loadCodexAccountSource(),
    model: loadCodexModel('gpt-5-codex'),
    customBaseUrl: loadCodexCustomBaseUrl() || null,
    npmAvailable: true,
    nodeAvailable: true,
  };
}

export function CodexManagerModal() {
  const {
    apiKey,
    serverUrl,
    routes,
    activeRouteId,
    session,
    showToast,
    refreshTools,
    markToolConfigured,
    syncKey,
    closeCodexManager,
  } = useApp();
  const demo = !isTauriRuntime() || session?.mode === 'demo';
  const endpoint = routes.find((route) => route.id === activeRouteId)?.url || serverUrl;

  const [state, setState] = useState<CodexManagerState | null>(null);
  const [source, setSource] = useState<CodexAccountSource>(loadCodexAccountSource());
  const [modelChoice, setModelChoice] = useState(() =>
    loadCodexModel(appConfig.tools.defaultModel === 'gpt-4o' ? 'gpt-5-codex' : appConfig.tools.defaultModel),
  );
  const [customModel, setCustomModel] = useState('');
  const [customKey, setCustomKey] = useState(loadCodexCustomApiKey());
  const [customBaseUrl, setCustomBaseUrl] = useState(loadCodexCustomBaseUrl());
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'uninstall' | 'reset' | null>(null);
  const [clearPlugins, setClearPlugins] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([...PRESET_MODELS]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsStatus, setModelsStatus] = useState('使用官方常用模型');
  const [modelsError, setModelsError] = useState<string | null>(null);
  const fetchSeq = useRef(0);

  const selectedModel = modelChoice === CUSTOM_MODEL ? customModel.trim() : modelChoice;
  const dropdownModels = useMemo(() => {
    const models = [...availableModels];
    if (modelChoice !== CUSTOM_MODEL && selectedModel && !models.includes(selectedModel)) {
      models.unshift(selectedModel);
    }
    return models;
  }, [availableModels, modelChoice, selectedModel]);
  const versionLabel = useMemo(() => {
    if (!state?.installed) return '未安装';
    const raw = state.version?.replace(/^codex\s+/i, '').trim();
    return raw ? `版本 ${raw}` : '已安装';
  }, [state]);

  function applyDetectedState(next: CodexManagerState) {
    setState(next);
    if (next.accountSource) {
      setSource(next.accountSource);
      saveCodexAccountSource(next.accountSource);
    } else if (!next.installed) {
      setSource(loadCodexAccountSource());
    }
    if (next.model) {
      saveCodexModel(next.model);
      setModelChoice(next.model);
      setCustomModel('');
    }
    if (next.customBaseUrl) {
      setCustomBaseUrl(next.customBaseUrl);
    }
  }

  async function loadState() {
    if (demo) {
      setState((current) => current ?? demoState());
      return;
    }
    applyDetectedState(await getCodexManagerStateNative());
  }

  async function redetect() {
    setDetecting(true);
    try {
      if (demo) {
        setState((current) => current ?? demoState());
        await refreshTools();
        showToast('已重新检测 Codex 状态', 'success');
        return;
      }
      const next = await getCodexManagerStateNative();
      applyDetectedState(next);
      await refreshTools();
      showToast(next.installed ? '已重新检测，Codex 已安装' : '已重新检测，当前未安装 Codex', 'success');
    } catch (error) {
      showToast(toFriendlyError(error, '重新检测失败，请稍后重试。').message, 'error');
    } finally {
      setDetecting(false);
    }
  }

  function applyFetchedModels(models: string[]) {
    setAvailableModels(models);
    setModelsError(null);
    setModelsStatus(`已获取 ${models.length} 个可用模型`);
    if (modelChoice !== CUSTOM_MODEL && selectedModel && !models.includes(selectedModel) && models[0]) {
      setModelChoice(models[0]);
    }
  }

  async function refreshModels(nextSource = source) {
    const seq = ++fetchSeq.current;
    if (nextSource === 'official') {
      setAvailableModels([...PRESET_MODELS]);
      setModelsLoading(false);
      setModelsError(null);
      setModelsStatus('官方账号使用常用模型列表');
      return;
    }

    setModelsLoading(true);
    setModelsStatus('正在获取可用模型…');
    setModelsError(null);
    try {
      let models: string[] = [];
      if (nextSource === 'lumi') {
        if (demo) {
          models = [...DEMO_MODELS];
        } else {
          const key = await resolveLumiKey();
          models = await fetchAvailableModelsNative(endpoint, key);
        }
      } else {
        const key = customKey.trim();
        if (!key) {
          if (seq !== fetchSeq.current) return;
          setAvailableModels([...PRESET_MODELS]);
          setModelsStatus('填写 API Key 后可获取可用模型');
          setModelsLoading(false);
          return;
        }
        const base = customBaseUrl.trim() || DEFAULT_OPENAI_BASE;
        if (!/^https?:\/\//i.test(base)) {
          throw new Error('接口地址需以 http:// 或 https:// 开头');
        }
        models = demo ? [...DEMO_MODELS] : await fetchAvailableModelsNative(base, key);
      }
      if (seq !== fetchSeq.current) return;
      applyFetchedModels(models);
    } catch (error) {
      if (seq !== fetchSeq.current) return;
      const message =
        error instanceof Error && /[\u4e00-\u9fff]/.test(error.message)
          ? error.message
          : '暂时无法获取可用模型，可改用自定义模型后继续保存。';
      setAvailableModels((current) => (current.length > 0 ? current : [...PRESET_MODELS]));
      setModelsError(message);
      setModelsStatus('获取可用模型失败');
    } finally {
      if (seq === fetchSeq.current) setModelsLoading(false);
    }
  }

  useEffect(() => {
    void loadState().catch((error: unknown) => {
      showToast(toFriendlyError(error, '读取 Codex 状态失败，请稍后重试。').message, 'error');
    });
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy && !confirm) closeCodexManager();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (source === 'custom') return;
    void refreshModels(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, endpoint, apiKey, demo]);

  useEffect(() => {
    if (source !== 'custom') return;
    const timer = window.setTimeout(() => {
      void refreshModels('custom');
    }, 450);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, customKey, customBaseUrl, demo]);

  async function withBusy(key: string, task: () => Promise<void>) {
    setBusy(key);
    try {
      await task();
    } catch (error) {
      showToast(toFriendlyError(error, '操作没有完成，请稍后重试。').message, 'error');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  async function resolveLumiKey(): Promise<string> {
    if (apiKey) return apiKey;
    return syncKey();
  }

  async function applySource(nextSource: CodexAccountSource, silent = false) {
    if (!selectedModel) {
      showToast('请选择或填写默认模型', 'error');
      return;
    }
    let key = '';
    if (nextSource === 'lumi') {
      key = await resolveLumiKey();
    } else if (nextSource === 'custom') {
      key = customKey.trim();
      if (!key) {
        showToast('请填写自有 API Key', 'error');
        return;
      }
      if (customBaseUrl.trim() && !/^https?:\/\//i.test(customBaseUrl.trim())) {
        showToast('接口地址需以 http:// 或 https:// 开头', 'error');
        return;
      }
    }

    saveCodexAccountSource(nextSource);
    saveCodexModel(selectedModel);
    saveCodexCustomApiKey(customKey);
    saveCodexCustomBaseUrl(customBaseUrl);
    setSource(nextSource);

    if (demo) {
      markToolConfigured('codex');
      setState((current) =>
        current
          ? { ...current, accountSource: nextSource, model: selectedModel, customBaseUrl: customBaseUrl || null }
          : demoState(),
      );
      if (!silent) showToast(`已切换为${accountSourceLabel(nextSource)}`, 'success');
      return;
    }

    const result = await applyCodexAccountNative({
      source: nextSource,
      endpoint,
      apiKey: key,
      customBaseUrl: customBaseUrl.trim(),
      model: selectedModel,
    });
    markToolConfigured('codex');
    await refreshTools();
    await loadState();
    if (!silent) showToast(result.message, 'success');
  }

  async function install(reinstall: boolean) {
    const steps = [
      '1/3 正在通过国内镜像安装…',
      typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent)
        ? '2/3 国内镜像未成功，正在尝试微软商店…'
        : '2/3 国内镜像未成功，正在尝试系统备选源…',
      '3/3 正在从官方渠道下载…',
    ];
    setProgress(reinstall ? '正在准备重新安装 Codex…' : steps[0]);
    if (demo) {
      for (const step of steps) {
        setProgress(step);
        await new Promise((resolve) => window.setTimeout(resolve, 280));
      }
      setState((current) => ({
        ...(current ?? demoState()),
        installed: true,
        version: 'codex 0.180.0',
        binaryPath: '/usr/local/bin/codex',
      }));
      showToast('演示预览已模拟安装 Codex', 'success');
      return;
    }
    const unlisten = await listenCodexInstallProgress((event) => {
      setProgress(event.message);
    });
    try {
      const result = await installCodexNative(reinstall);
      showToast(result.message, 'success');
      await refreshTools();
      applyDetectedState(await getCodexManagerStateNative());
    } finally {
      unlisten();
    }
  }

  async function uninstall() {
    if (demo) {
      setState((current) => ({ ...(current ?? demoState()), installed: false, version: null, binaryPath: null }));
      showToast('演示预览已模拟卸载 Codex', 'success');
      setConfirm(null);
      return;
    }
    const result = await uninstallCodexNative();
    showToast(result.message, 'success');
    await refreshTools();
    applyDetectedState(await getCodexManagerStateNative());
    setConfirm(null);
  }

  async function reset() {
    if (demo) {
      saveCodexAccountSource('official');
      setSource('official');
      showToast('Codex 已重置。原配置已备份到：~/.codex/config.toml.bak.demo', 'success');
      setConfirm(null);
      return;
    }
    const result = await resetCodexNative(clearPlugins);
    saveCodexAccountSource('official');
    setSource('official');
    showToast(result.message, 'success');
    await refreshTools();
    applyDetectedState(await getCodexManagerStateNative());
    setConfirm(null);
  }

  const installPath = state?.binaryPath || state?.configDir || '尚未检测到安装位置';

  return (
    <>
      <div className="modal-backdrop z-50" onClick={() => !busy && closeCodexManager()}>
        <div
          className="surface flex max-h-[min(760px,calc(100vh-48px))] w-full max-w-[640px] flex-col overflow-hidden"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="flex items-center gap-3">
              <CodexBadge size={40} />
              <div>
                <h2 className="text-[18px] font-semibold text-ink">Codex</h2>
                <div className="mt-0.5 text-[12px] text-muted">{detecting ? '正在检测…' : versionLabel}</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="btn-secondary h-8"
                disabled={busy !== null || detecting}
                onClick={() => void redetect()}
              >
                <RefreshCw size={14} className={detecting ? 'animate-spin' : ''} />
                {detecting ? '检测中…' : '重新检测'}
              </button>
              <button type="button" className="icon-btn" onClick={closeCodexManager} title="关闭">
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-auto px-5 py-5">
            {!state?.installed ? (
              <div className="rounded-xl border border-line bg-canvas px-4 py-3">
                <div className="text-[13px] font-medium text-ink">未安装</div>
                <p className="mt-1 text-[12px] leading-5 text-muted">
                  当前没有检测到 Codex。安装时会依次尝试国内镜像、系统备选源和官方渠道，完成后再选择账号来源。
                </p>
                <button
                  type="button"
                  className="btn-primary mt-3"
                  disabled={busy !== null}
                  onClick={() => void withBusy('install', () => install(false))}
                >
                  {busy === 'install' ? '正在安装…' : '下载并安装 Codex'}
                </button>
              </div>
            ) : null}

            {progress ? (
              <div className="rounded-xl border border-line bg-canvas px-3 py-2 text-[12px] leading-5 text-ink">
                {progress}
              </div>
            ) : null}

            <section>
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="text-[13px] font-medium text-ink">账号来源</div>
                <div className="text-[12px] text-muted">当前来源：{accountSourceLabel(source)}</div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SOURCE_CARDS.map((card) => {
                  const active = source === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={busy !== null}
                      onClick={() => {
                        setSource(card.id);
                        if (card.id !== 'custom' || customKey.trim()) {
                          void withBusy('apply', () => applySource(card.id));
                        }
                      }}
                      className={`rounded-xl border px-3 py-3 text-left transition ${
                        active ? 'border-accent bg-emerald-500/10' : 'border-line bg-canvas hover:bg-hover'
                      }`}
                    >
                      <div className="text-[13px] font-medium text-ink">{card.title}</div>
                      <div className="mt-1 text-[11px] leading-4 text-muted">{card.desc}</div>
                    </button>
                  );
                })}
              </div>
              {source === 'official' ? (
                <p className="mt-2 text-[12px] leading-5 text-muted">
                  已切换到官方账号模式。打开终端中的 Codex 后，可使用 ChatGPT 会员账号登录。
                </p>
              ) : null}
              {source === 'custom' ? (
                <div className="mt-3 space-y-3 rounded-xl border border-line bg-canvas p-3">
                  <label className="block text-[12px] font-medium text-ink">
                    API Key
                    <div className="relative mt-1.5">
                      <input
                        className="input pr-10"
                        type={showKey ? 'text' : 'password'}
                        value={customKey}
                        autoComplete="off"
                        placeholder="粘贴你的 API Key"
                        onChange={(event) => setCustomKey(event.target.value)}
                        onBlur={() => void refreshModels('custom')}
                      />
                      <button
                        type="button"
                        className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink"
                        onClick={() => setShowKey((current) => !current)}
                        title={showKey ? '隐藏' : '显示'}
                      >
                        {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </label>
                  <label className="block text-[12px] font-medium text-ink">
                    接口地址
                    <input
                      className="input mt-1.5"
                      value={customBaseUrl}
                      placeholder="可选，留空则使用官方 OpenAI 地址"
                      onChange={(event) => setCustomBaseUrl(event.target.value)}
                      onBlur={() => void refreshModels('custom')}
                    />
                  </label>
                </div>
              ) : null}
            </section>

            <section className="space-y-2">
              <div className="rounded-xl border border-line bg-canvas px-3 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-[12px] font-medium text-ink">默认模型</div>
                  <div className="flex items-center gap-2">
                    <div className="text-[11px] text-muted">
                      {modelsLoading ? '正在获取可用模型…' : modelsStatus}
                    </div>
                    <button
                      type="button"
                      className="btn-secondary h-8"
                      disabled={busy !== null || modelsLoading}
                      onClick={() => void refreshModels(source)}
                    >
                      <RefreshCw size={14} className={modelsLoading ? 'animate-spin' : ''} />
                      {modelsLoading ? '获取中…' : '刷新模型'}
                    </button>
                  </div>
                </div>
                <select
                  className="input mt-1.5"
                  value={dropdownModels.includes(modelChoice) || modelChoice === CUSTOM_MODEL ? modelChoice : CUSTOM_MODEL}
                  onChange={(event) => setModelChoice(event.target.value)}
                >
                  {dropdownModels.map((model) => (
                    <option key={model} value={model}>
                      {model}
                      {modelChoice !== CUSTOM_MODEL && selectedModel === model && !availableModels.includes(model)
                        ? '（当前已选）'
                        : ''}
                    </option>
                  ))}
                  <option value={CUSTOM_MODEL}>自定义模型</option>
                </select>
                {modelChoice === CUSTOM_MODEL ? (
                  <input
                    className="input mt-2"
                    value={customModel}
                    placeholder="输入模型名称"
                    onChange={(event) => setCustomModel(event.target.value)}
                  />
                ) : null}
                {modelsError ? <div className="mt-2 text-[12px] leading-5 text-muted">{modelsError}</div> : null}
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas px-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium text-ink">安装位置</div>
                  <div className="mt-1 truncate text-[12px] text-muted" title={installPath}>
                    {state?.installed ? installPath : '未安装'}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  title="重新检测"
                  disabled={busy !== null || detecting}
                  onClick={() => void redetect()}
                >
                  <RefreshCw size={16} className={detecting ? 'animate-spin' : ''} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="打开文件夹"
                  disabled={busy !== null}
                  onClick={() =>
                    void withBusy('reveal', async () => {
                      if (demo) {
                        showToast('演示预览无法打开本机文件夹，请在桌面端使用。', 'info');
                        return;
                      }
                      const result = await revealCodexDirNative();
                      showToast(result.message, 'success');
                    })
                  }
                >
                  <FolderOpen size={16} />
                </button>
              </div>
            </section>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-4">
            <button
              type="button"
              className="btn-ghost text-rose-600 hover:text-rose-700"
              disabled={busy !== null || !state?.installed}
              onClick={() => setConfirm('uninstall')}
            >
              卸载
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={busy !== null}
              onClick={() => void withBusy('reinstall', () => install(true))}
            >
              重新安装
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={busy !== null}
              onClick={() => {
                setClearPlugins(false);
                setConfirm('reset');
              }}
            >
              重置 Codex
            </button>
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secondary"
                disabled={busy !== null}
                onClick={() =>
                  void withBusy('terminal', async () => {
                    if (demo) {
                      showToast('演示预览无法打开终端，请在桌面端使用。', 'info');
                      return;
                    }
                    await applySource(source, true);
                    const result = await openCodexTerminalNative();
                    showToast(result.message, 'success');
                  })
                }
              >
                在终端中打开
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={busy !== null}
                onClick={() =>
                  void withBusy('save', async () => {
                    await applySource(source);
                    if (!demo && state?.installed) {
                      const result = await launchToolNative('codex');
                      showToast(result.message, 'success');
                    }
                  })
                }
              >
                {source === 'custom' ? '保存并应用' : '打开 Codex'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {confirm === 'uninstall' ? (
        <ConfirmDialog
          title="卸载 Codex"
          confirmLabel="确认卸载"
          danger
          busy={busy === 'uninstall'}
          onClose={() => setConfirm(null)}
          onConfirm={() => void withBusy('uninstall', uninstall)}
        >
          卸载后需要重新安装才能继续使用 Codex。本机配置文件会保留，方便以后再次接入。
        </ConfirmDialog>
      ) : null}

      {confirm === 'reset' ? (
        <ConfirmDialog
          title="重置 Codex"
          confirmLabel="确认重置"
          danger
          busy={busy === 'reset'}
          onClose={() => setConfirm(null)}
          onConfirm={() => void withBusy('reset', reset)}
        >
          <p>重置前会先备份当前配置到 ~/.codex/config.toml.bak.时间戳。</p>
          <p className="mt-2">随后会清除账号接入覆盖和登录缓存，并恢复一份干净的默认配置，用来修复损坏设置或卡住的登录。</p>
          <p className="mt-2">默认会保留已启用的插件配置。</p>
          <label className="mt-3 flex items-center gap-2 text-[13px] text-ink">
            <input
              type="checkbox"
              checked={clearPlugins}
              onChange={(event) => setClearPlugins(event.target.checked)}
            />
            同时清空插件配置
          </label>
        </ConfirmDialog>
      ) : null}
    </>
  );
}
