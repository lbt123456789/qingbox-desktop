import { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import type { CapabilityPlugin, PluginConfigField } from '../data/pluginRegistry';

export function PluginConfigModal({
  plugin,
  env,
  enabling,
  busy,
  onClose,
  onSave,
}: {
  plugin: CapabilityPlugin;
  env: Record<string, string>;
  enabling: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (env: Record<string, string>) => void;
}) {
  const [draft, setDraft] = useState(env);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const fields = plugin.configFields ?? [];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  function submit() {
    for (const field of fields) {
      const value = draft[field.key]?.trim() ?? '';
      if (field.required !== false && !value) {
        setError(`请填写${field.label}`);
        return;
      }
      if (field.input === 'url' && value && !/^https?:\/\//i.test(value)) {
        setError('请填写以 https:// 开头的完整 Webhook 地址');
        return;
      }
    }
    setError(null);
    onSave(draft);
  }

  return (
    <div className="modal-backdrop z-50" onClick={() => !busy && onClose()}>
      <div className="surface w-full max-w-lg overflow-hidden" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <div className="text-[12px] text-muted">插件配置</div>
            <h2 className="mt-1 text-[18px] font-semibold text-ink">{plugin.name}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="关闭">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-4 px-5 py-5">
          <p className="text-[13px] leading-6 text-muted">
            这些信息只保存在本机，填好后即可开启插件。
          </p>
          {fields.map((field) => (
            <ConfigField
              key={field.key}
              field={field}
              value={draft[field.key] ?? ''}
              visible={Boolean(visible[field.key])}
              onToggle={() => setVisible((current) => ({ ...current, [field.key]: !current[field.key] }))}
              onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value }))}
            />
          ))}
          {error ? <div className="text-[12px] text-rose-600 dark:text-rose-300">{error}</div> : null}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className="btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="button" className="btn-primary" disabled={busy} onClick={submit}>
              {enabling ? '保存并开启' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConfigField({
  field,
  value,
  visible,
  onToggle,
  onChange,
}: {
  field: PluginConfigField;
  value: string;
  visible: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  const secret = Boolean(field.secret || field.input === 'password');
  return (
    <label className="block text-[12px] font-medium text-ink">
      {field.label}
      <div className="relative mt-1.5">
        <input
          className={`input ${secret ? 'pr-10' : ''}`}
          type={secret && !visible ? 'password' : field.input === 'url' ? 'url' : 'text'}
          placeholder={field.placeholder}
          value={value}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
        />
        {secret ? (
          <button
            type="button"
            className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-faint hover:bg-hover hover:text-ink"
            onClick={onToggle}
            title={visible ? '隐藏' : '显示'}
          >
            {visible ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        ) : null}
      </div>
      {field.helper ? <div className="mt-1.5 text-[12px] leading-5 text-faint">{field.helper}</div> : null}
    </label>
  );
}
