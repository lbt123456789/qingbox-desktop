import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { appConfig } from '../config/appConfig';
import { Logo } from '../components/Logo';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { fetchEmailVerificationRequired } from '../lib/api';
import { toFriendlyError } from '../lib/errors';

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function AuthPage() {
  const { login, register, sendCode, enterDemo, serverUrl, setServerUrl, showToast, session } = useApp();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [serverOpen, setServerOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [busy, setBusy] = useState(false);
  const [emailVerificationRequired, setEmailVerificationRequired] = useState(false);

  useEffect(() => {
    setDraftUrl(serverUrl);
    let cancelled = false;
    setEmailVerificationRequired(false);
    void fetchEmailVerificationRequired(serverUrl).then((required) => {
      if (!cancelled) {
        setEmailVerificationRequired(required);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [serverUrl]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!username.trim()) {
      showToast('请填写用户名', 'error');
      return;
    }
    if (!password) {
      showToast('请填写密码', 'error');
      return;
    }
    if (mode === 'register') {
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        showToast('请填写邮箱', 'error');
        return;
      }
      if (!isValidEmail(trimmedEmail)) {
        showToast('请填写有效的邮箱地址', 'error');
        return;
      }
      if (emailVerificationRequired && !code.trim()) {
        showToast('请填写邮箱验证码', 'error');
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(username.trim(), password);
      } else {
        await register({
          username: username.trim(),
          password,
          email: email.trim(),
          verificationCode: emailVerificationRequired ? code.trim() || undefined : undefined,
        });
        if (!session) {
          setMode('login');
        }
      }
    } catch (error) {
      showToast(toFriendlyError(error, '操作没有完成，请稍后重试。').message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas px-6">
      <button type="button" className="icon-btn absolute right-5 top-5" onClick={toggleTheme} title="切换外观">
        {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
      </button>

      <div className="surface w-[400px] p-7">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={52} />
          <div className="mt-3 text-[20px] font-semibold tracking-tight text-ink">{appConfig.appName}</div>
          <div className="mt-1 text-[13px] text-muted">登录后即可连接官方工具并管理账户</div>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-lg bg-sidebar p-1">
          <button
            type="button"
            className={`h-8 rounded-md text-[13px] font-medium ${mode === 'login' ? 'bg-card text-ink shadow-card' : 'text-muted'}`}
            onClick={() => setMode('login')}
          >
            登录
          </button>
          <button
            type="button"
            className={`h-8 rounded-md text-[13px] font-medium ${mode === 'register' ? 'bg-card text-ink shadow-card' : 'text-muted'}`}
            onClick={() => setMode('register')}
          >
            注册
          </button>
        </div>

        <form className="space-y-3.5" noValidate onSubmit={(event) => void onSubmit(event)}>
          <label className="block text-[12px] font-medium text-ink">
            用户名
            <input className="input mt-1.5" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </label>
          {mode === 'register' ? (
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
          ) : null}
          {mode === 'register' && emailVerificationRequired ? (
            <div className="flex gap-2">
              <input
                className="input"
                placeholder="邮箱验证码"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
              <button
                type="button"
                className="btn-secondary shrink-0"
                onClick={() => {
                  const trimmedEmail = email.trim();
                  if (!trimmedEmail) {
                    showToast('请先填写邮箱', 'error');
                    return;
                  }
                  if (!isValidEmail(trimmedEmail)) {
                    showToast('请填写有效的邮箱地址', 'error');
                    return;
                  }
                  void sendCode(trimmedEmail).catch((error: unknown) => {
                    showToast(toFriendlyError(error, '验证码发送失败，请稍后重试。').message, 'error');
                  });
                }}
              >
                获取验证码
              </button>
            </div>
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
          {mode === 'register' && !emailVerificationRequired ? (
            <p className="text-[12px] leading-5 text-muted">请填写真实邮箱，方便管理账户。当前可直接注册。</p>
          ) : null}

          <button type="submit" className="btn-primary mt-1 h-10 w-full" disabled={busy}>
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
