import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { Logo } from '../components/Logo';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { toFriendlyError } from '../lib/errors';

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function registerErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message.trim() : '';
  if (raw && /[\u4e00-\u9fff]/.test(raw)) return raw;
  return toFriendlyError(error, '注册没有完成，请稍后重试。').message;
}

export function AuthPage() {
  const { login, register, sendCode, enterDemo, serverUrl, setServerUrl, showToast } = useApp();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [serverOpen, setServerOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [busy, setBusy] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    setDraftUrl(serverUrl);
  }, [serverUrl]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const registerReady = useMemo(() => {
    return Boolean(
      username.trim() &&
        email.trim() &&
        code.trim() &&
        password &&
        confirmPassword &&
        password === confirmPassword,
    );
  }, [username, email, code, password, confirmPassword]);

  async function onSendCode() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError('请先填写邮箱');
      showToast('请先填写邮箱', 'error');
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setFormError('请填写有效的邮箱地址');
      showToast('请填写有效的邮箱地址', 'error');
      return;
    }
    setSendingCode(true);
    setFormError(null);
    try {
      await sendCode(trimmedEmail);
      setCooldown(60);
    } catch (error) {
      const message = registerErrorMessage(error);
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSendingCode(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!username.trim()) {
      setFormError('请填写用户名');
      showToast('请填写用户名', 'error');
      return;
    }
    if (!password) {
      setFormError('请填写密码');
      showToast('请填写密码', 'error');
      return;
    }
    if (mode === 'register') {
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        setFormError('请填写邮箱');
        showToast('请填写邮箱', 'error');
        return;
      }
      if (!isValidEmail(trimmedEmail)) {
        setFormError('请填写有效的邮箱地址');
        showToast('请填写有效的邮箱地址', 'error');
        return;
      }
      if (!code.trim()) {
        setFormError('请填写邮箱验证码');
        showToast('请填写邮箱验证码', 'error');
        return;
      }
      if (password.length < 8) {
        setFormError('密码至少需要 8 位');
        showToast('密码至少需要 8 位', 'error');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('两次输入的密码不一致');
        showToast('两次输入的密码不一致', 'error');
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(username.trim(), password);
      } else {
        const result = await register({
          username: username.trim(),
          password,
          email: email.trim(),
          verificationCode: code.trim(),
        });
        if (!result.loggedIn) {
          setMode('login');
          setPassword('');
          setConfirmPassword('');
          setCode('');
          setSuccessBanner('注册成功，请使用刚才的用户名和密码登录。');
        }
      }
    } catch (error) {
      const message =
        mode === 'register' ? registerErrorMessage(error) : toFriendlyError(error, '操作没有完成，请稍后重试。').message;
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas px-6">
      <button type="button" className="icon-btn absolute right-5 top-5" onClick={toggleTheme} title="切换外观">
        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      </button>

      <div className="surface w-[420px] p-7">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={52} />
          <div className="mt-3 text-[20px] font-semibold tracking-tight text-ink">{appConfig.appName}</div>
          <div className="mt-1 text-[13px] text-muted">登录后即可连接官方工具并管理账户</div>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-lg bg-sidebar p-1">
          <button
            type="button"
            className={`h-8 rounded-md text-[13px] font-medium ${mode === 'login' ? 'bg-card text-ink shadow-card' : 'text-muted'}`}
            onClick={() => {
              setMode('login');
              setFormError(null);
            }}
          >
            登录
          </button>
          <button
            type="button"
            className={`h-8 rounded-md text-[13px] font-medium ${mode === 'register' ? 'bg-card text-ink shadow-card' : 'text-muted'}`}
            onClick={() => {
              setMode('register');
              setFormError(null);
              setSuccessBanner(null);
            }}
          >
            注册
          </button>
        </div>

        {successBanner && mode === 'login' ? (
          <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-[12px] leading-5 text-ink">
            {successBanner}
          </div>
        ) : null}

        <form className="space-y-3.5" noValidate onSubmit={(event) => void onSubmit(event)}>
          <label className="block text-[12px] font-medium text-ink">
            用户名
            <input className="input mt-1.5" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </label>
          {mode === 'register' ? (
            <>
              <label className="block text-[12px] font-medium text-ink">
                邮箱
                <input
                  className="input mt-1.5"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              <label className="block text-[12px] font-medium text-ink">
                邮箱验证码
                <div className="mt-1.5 flex gap-2">
                  <input
                    className="input"
                    placeholder="请输入验证码"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn-secondary shrink-0"
                    disabled={sendingCode || cooldown > 0}
                    onClick={() => void onSendCode()}
                  >
                    {cooldown > 0 ? `${cooldown}s 后重发` : sendingCode ? '发送中…' : '发送验证码'}
                  </button>
                </div>
              </label>
            </>
          ) : null}
          <label className="block text-[12px] font-medium text-ink">
            密码
            <input
              className="input mt-1.5"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {mode === 'register' ? (
            <label className="block text-[12px] font-medium text-ink">
              确认密码
              <input
                className="input mt-1.5"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </label>
          ) : null}

          {formError ? <div className="text-[12px] leading-5 text-rose-600 dark:text-rose-300">{formError}</div> : null}

          {mode === 'register' ? (
            <p className="text-[12px] leading-5 text-muted">注册需先完成邮箱验证。验证码验证成功后才能登录使用。</p>
          ) : null}

          <button
            type="submit"
            className="btn-primary mt-1 h-10 w-full"
            disabled={busy || (mode === 'register' && !registerReady)}
          >
            {busy ? '请稍候…' : mode === 'login' ? '登录' : '创建账号'}
            <ArrowRight size={15} />
          </button>
        </form>

        {serverOpen ? (
          <div className="mt-4 space-y-2 rounded-xl border border-line bg-canvas p-3">
            <label className="block text-[12px] font-medium text-ink">
              账户服务地址
              <input className="input mt-1.5" value={draftUrl} onChange={(e) => setDraftUrl(e.target.value)} />
            </label>
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={() => {
                if (!setServerUrl(draftUrl)) {
                  showToast('请填写以 http:// 或 https:// 开头的完整地址', 'error');
                  return;
                }
                showToast('连接地址已保存', 'success');
              }}
            >
              保存地址
            </button>
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-center gap-4 text-[12px]">
          <button type="button" className="text-muted hover:text-ink" onClick={() => setServerOpen((open) => !open)}>
            连接设置
          </button>
          <span className="text-line">·</span>
          <button type="button" className="text-muted hover:text-ink" onClick={() => void enterDemo()}>
            演示预览
          </button>
        </div>
      </div>
    </div>
  );
}
