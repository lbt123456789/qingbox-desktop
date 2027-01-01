import { FormEvent, useState } from 'react';
import { appConfig } from '../config/appConfig';
import { Logo } from '../components/Logo';
import { useApp } from '../context/AppContext';

export function AuthPage() {
  const { login, register, sendCode, enterDemo, serverUrl, setServerUrl, showToast } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [serverOpen, setServerOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(username.trim(), password);
      } else {
        await register({
          username: username.trim(),
          password,
          email: email.trim() || undefined,
          verificationCode: code.trim() || undefined,
        });
        setMode('login');
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : '操作失败', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen">
      <section className="relative hidden w-[42%] overflow-hidden bg-brand-700 px-12 py-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <div className="absolute bottom-10 right-10 h-28 w-28 rounded-full bg-gold-400/20" />
        <div className="flex items-center gap-3">
          <Logo size={52} />
          <div>
            <div className="text-2xl font-semibold">{appConfig.appName}</div>
            <div className="text-sm text-emerald-100">{appConfig.brandByline} · 商业轻装版</div>
          </div>
        </div>
        <div className="mt-20 max-w-md">
          <h1 className="text-4xl font-semibold leading-tight">官方工具安装与账号服务，一站完成。</h1>
          <p className="mt-5 text-base leading-7 text-emerald-50">
            登录 QingBox 账号后，即可安装 Codex 与 DeepSeek Harness，写入官方配置，并管理余额与使用明细。
          </p>
        </div>
        <div className="mt-auto grid grid-cols-3 gap-3 text-sm text-emerald-50">
          <div className="rounded-2xl bg-white/10 p-4">账号登录</div>
          <div className="rounded-2xl bg-white/10 p-4">工具接入</div>
          <div className="rounded-2xl bg-white/10 p-4">余额管理</div>
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo size={44} />
            <div>
              <div className="text-xl font-semibold">{appConfig.appName}</div>
              <div className="text-xs text-slate-400">{appConfig.brandByline}</div>
            </div>
          </div>

          <div className="card p-7">
            <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                className={`flex-1 rounded-lg py-2 text-sm font-medium ${mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                onClick={() => setMode('login')}
              >
                登录
              </button>
              <button
                type="button"
                className={`flex-1 rounded-lg py-2 text-sm font-medium ${mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                onClick={() => setMode('register')}
              >
                注册
              </button>
            </div>

            <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
              <label className="block text-sm text-slate-600">
                用户名
                <input className="input mt-1.5" value={username} onChange={(e) => setUsername(e.target.value)} required />
              </label>
              <label className="block text-sm text-slate-600">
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
                <>
                  <label className="block text-sm text-slate-600">
                    邮箱（如站点开启验证则必填）
                    <input className="input mt-1.5" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </label>
                  <div className="flex gap-2">
                    <input
                      className="input"
                      placeholder="邮箱验证码"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-secondary shrink-0"
                      onClick={() => {
                        if (!email.trim()) {
                          showToast('请先填写邮箱', 'error');
                          return;
                        }
                        void sendCode(email.trim()).catch((error: unknown) => {
                          showToast(error instanceof Error ? error.message : '发送失败', 'error');
                        });
                      }}
                    >
                      获取验证码
                    </button>
                  </div>
                </>
              ) : null}

              <button type="submit" className="btn-primary w-full" disabled={busy}>
                {busy ? '请稍候…' : mode === 'login' ? '登录 QingBox' : '创建账号'}
              </button>
            </form>

            <button
              type="button"
              className="btn-ghost mt-3 w-full text-sm"
              onClick={() => setServerOpen((open) => !open)}
            >
              服务器地址设置
            </button>
            {serverOpen ? (
              <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3">
                <input className="input" value={draftUrl} onChange={(e) => setDraftUrl(e.target.value)} />
                <button
                  type="button"
                  className="btn-secondary w-full"
                  onClick={() => {
                    setServerUrl(draftUrl);
                    showToast('服务器地址已保存', 'success');
                  }}
                >
                  保存地址
                </button>
              </div>
            ) : null}

            <button type="button" className="btn-secondary mt-4 w-full" onClick={() => void enterDemo()}>
              进入演示预览
            </button>
            <p className="mt-3 text-center text-xs leading-5 text-slate-400">
              演示预览可在后端离线时浏览全部模块。真实登录将连接 {serverUrl}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
