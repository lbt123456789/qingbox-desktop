import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChartColumn,
  Copy,
  Download,
  Eye,
  FileText,
  FolderOpen,
  MessageSquareWarning,
  Package,
  Receipt,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MATERIAL_ACCENTS, ScenarioCover } from '../components/ScenarioCover';
import { CodexBadge, DshBadge } from '../components/ToolIcons';
import { useApp } from '../context/AppContext';
import {
  CURATED_MATERIALS,
  SCENARIO_PACKS,
  WORKSHOP_TABS,
  type CuratedMaterial,
  type ScenarioIcon,
  type ScenarioPack,
} from '../data/scenarioPacks';
import {
  exportMarkdownFileNative,
  isTauriRuntime,
  pickWorkFolderNative,
  prepareSampleWorkspaceNative,
  runScenarioTaskNative,
} from '../lib/tauri';

const ICONS: Record<ScenarioIcon, typeof Sparkles> = {
  message: MessageSquareWarning,
  package: Package,
  receipt: Receipt,
  fileUser: UserRound,
  book: BookOpen,
  chart: ChartColumn,
};

type EngineId = 'codex' | 'dsh';

export function ScenariosPage() {
  const { showToast, workshopTab: tab, setWorkshopTab: setTab, focusScenarioId, focusMaterialId, clearWorkshopFocus } = useApp();
  const [activeScenario, setActiveScenario] = useState<ScenarioPack | null>(null);
  const [previewMaterial, setPreviewMaterial] = useState<CuratedMaterial | null>(null);

  const scenarios = useMemo(() => {
    if (tab === 'ecommerce' || tab === 'career') {
      return SCENARIO_PACKS.filter((item) => item.category === tab);
    }
    return SCENARIO_PACKS;
  }, [tab]);

  useEffect(() => {
    if (focusScenarioId) {
      const scenario = SCENARIO_PACKS.find((item) => item.id === focusScenarioId) ?? null;
      setActiveScenario(scenario);
      setPreviewMaterial(null);
      clearWorkshopFocus();
    }
    if (focusMaterialId) {
      const material = CURATED_MATERIALS.find((item) => item.id === focusMaterialId) ?? null;
      setPreviewMaterial(material);
      setActiveScenario(null);
      clearWorkshopFocus();
    }
  }, [clearWorkshopFocus, focusMaterialId, focusScenarioId]);

  async function copyMaterial(material: CuratedMaterial) {
    try {
      await navigator.clipboard.writeText(material.content);
      showToast('已复制到剪贴板', 'success');
    } catch {
      showToast('复制失败，请打开预览后手动复制。', 'error');
    }
  }

  async function exportMaterial(material: CuratedMaterial) {
    try {
      if (isTauriRuntime()) {
        const path = await exportMarkdownFileNative(material.filename, material.content);
        showToast(`已导出到 ${path}`, 'success');
        return;
      }
      const blob = new Blob([material.content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = material.filename;
      link.click();
      URL.revokeObjectURL(url);
      showToast('已开始下载 Markdown 文件', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '导出失败', 'error');
    }
  }

  return (
    <div>
      <PageHeader
        title="场景工坊"
        subtitle="选好场景、拖入本地文件夹，直接调用 Codex 或 DeepSeek Harness 批量出成品。"
      />

      <div className="mb-5 inline-flex rounded-xl border border-line bg-sidebar p-1">
        {WORKSHOP_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-8 rounded-lg px-3 text-[13px] transition ${
              tab === item.id ? 'bg-card font-medium text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'library' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {CURATED_MATERIALS.map((material) => (
            <article key={material.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              <div className={`h-1.5 ${MATERIAL_ACCENTS[material.id] ?? 'bg-accent'}`} />
              <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas text-muted">
                  <FileText size={18} strokeWidth={1.8} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[12px] font-medium text-accent">
                      {material.categoryLabel}
                    </span>
                    <span className="rounded-full bg-pill px-2.5 py-1 text-[12px] text-muted">{material.format}</span>
                  </div>
                  <h2 className="mt-2 text-[15px] font-semibold leading-6 text-ink">{material.title}</h2>
                </div>
              </div>
              <p className="mt-2 flex-1 text-[13px] leading-6 text-muted">{material.description}</p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <button type="button" className="btn-secondary h-8 px-2 text-[12px]" onClick={() => setPreviewMaterial(material)}>
                  <Eye size={14} />
                  预览全文
                </button>
                <button type="button" className="btn-secondary h-8 px-2 text-[12px]" onClick={() => void copyMaterial(material)}>
                  <Copy size={14} />
                  复制内容
                </button>
                <button type="button" className="btn-secondary h-8 px-2 text-[12px]" onClick={() => void exportMaterial(material)}>
                  <Download size={14} />
                  导出到本地
                </button>
              </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {scenarios.map((scenario) => {
            const Icon = ICONS[scenario.icon];
            return (
              <article key={scenario.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
                <ScenarioCover
                  scenarioId={scenario.id}
                  category={scenario.categoryLabel}
                  icon={<Icon size={18} strokeWidth={1.8} />}
                />
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="text-[15px] font-semibold text-ink">{scenario.title}</h2>
                  <p className="mt-2 line-clamp-2 min-h-[48px] flex-1 text-[13px] leading-6 text-muted">{scenario.outcome}</p>
                  <div className="mt-4 rounded-xl bg-canvas px-3 py-2 text-[12px] text-muted">
                    输入: {scenario.inputLabel} → 输出: {scenario.outputLabel}
                  </div>
                  <button
                    type="button"
                    className="btn-primary mt-4 h-9 w-full"
                    onClick={() => setActiveScenario(scenario)}
                  >
                    立即使用 →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeScenario ? (
        <ScenarioModal scenario={activeScenario} onClose={() => setActiveScenario(null)} />
      ) : null}

      {previewMaterial ? (
        <MaterialPreview material={previewMaterial} onClose={() => setPreviewMaterial(null)} />
      ) : null}
    </div>
  );
}

function ScenarioModal({ scenario, onClose }: { scenario: ScenarioPack; onClose: () => void }) {
  const { showToast } = useApp();
  const [folder, setFolder] = useState('');
  const [usingSample, setUsingSample] = useState(false);
  const [engine, setEngine] = useState<EngineId>('codex');
  const [prompt, setPrompt] = useState(scenario.sop);
  const [sopOpen, setSopOpen] = useState(true);
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [deliverable, setDeliverable] = useState<string | null>(null);

  async function pickFolder() {
    if (!isTauriRuntime()) {
      showToast('浏览器预览请直接填写文件夹路径，或使用内置示例素材。', 'info');
      return;
    }
    try {
      const selected = await pickWorkFolderNative();
      if (selected) {
        setFolder(selected);
        setUsingSample(false);
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : '无法选择文件夹', 'error');
    }
  }

  async function useSample() {
    try {
      if (isTauriRuntime()) {
        const path = await prepareSampleWorkspaceNative(scenario.id, scenario.sampleFiles);
        setFolder(path);
      } else {
        setFolder(`内置示例素材 / ${scenario.title}`);
      }
      setUsingSample(true);
      showToast('已载入内置示例素材', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '无法准备示例素材', 'error');
    }
  }

  async function startWork() {
    if (!folder.trim()) {
      showToast('请先选择工作文件夹，或使用内置示例素材。', 'error');
      return;
    }
    setRunning(true);
    setDeliverable(null);
    setLogs([]);
    setSopOpen(false);

    if (!isTauriRuntime()) {
      for (const step of scenario.demoSteps) {
        await wait(420);
        setLogs((current) => [...current, step]);
      }
      setDeliverable(scenario.demoDeliverable.preview);
      setRunning(false);
      showToast('示例任务已完成，可查看成品预览。', 'success');
      return;
    }

    try {
      setLogs(['正在写入任务说明', `正在调用 ${engine === 'codex' ? 'Codex' : 'DeepSeek Harness'}`]);
      const result = await runScenarioTaskNative(folder.trim(), engine, prompt);
      setLogs((current) => [...current, result.message]);
      showToast(result.message, 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : '任务启动失败';
      setLogs((current) => [...current, message]);
      showToast(message, 'error');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4 py-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <div className="text-[12px] text-muted">{scenario.categoryLabel}</div>
            <h2 className="mt-1 text-[18px] font-semibold text-ink">{scenario.title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-5 overflow-auto px-5 py-5">
          <section>
            <h3 className="text-[13px] font-medium text-ink">步骤 1 · 选择工作文件夹</h3>
            <div className="mt-2 flex gap-2">
              <input
                className="input"
                value={folder}
                onChange={(event) => {
                  setFolder(event.target.value);
                  setUsingSample(false);
                }}
                placeholder="选择或粘贴本地文件夹路径"
              />
              <button type="button" className="btn-secondary shrink-0" onClick={() => void pickFolder()}>
                <FolderOpen size={15} />
                选择文件夹
              </button>
            </div>
            <button
              type="button"
              className={`mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] transition ${
                usingSample ? 'bg-emerald-500/10 font-medium text-accent' : 'text-muted hover:bg-hover hover:text-ink'
              }`}
              onClick={() => void useSample()}
            >
              <Sparkles size={14} />
              使用内置示例素材体验
            </button>
          </section>

          <section>
            <h3 className="text-[13px] font-medium text-ink">步骤 2 · 选择执行引擎</h3>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <EnginePill
                active={engine === 'codex'}
                label="Codex"
                icon={<CodexBadge size={28} />}
                onClick={() => setEngine('codex')}
              />
              <EnginePill
                active={engine === 'dsh'}
                label="DeepSeek Harness"
                icon={<DshBadge size={28} />}
                onClick={() => setEngine('dsh')}
              />
            </div>
          </section>

          <section>
            <button
              type="button"
              className="flex w-full items-center justify-between text-left"
              onClick={() => setSopOpen((open) => !open)}
            >
              <h3 className="text-[13px] font-medium text-ink">步骤 3 · 预览/微调任务要求</h3>
              <span className="text-[12px] text-muted">{sopOpen ? '收起' : '展开'}</span>
            </button>
            {sopOpen ? (
              <textarea
                className="mt-2 min-h-[180px] w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-[12px] leading-6 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-emerald-500/15"
                value={prompt}
                onChange={(event) => setPrompt(event.target.value)}
              />
            ) : null}
          </section>

          {logs.length > 0 ? (
            <section className="rounded-xl border border-line bg-sidebar px-3 py-3">
              <div className="mb-2 text-[12px] font-medium text-ink">执行进度</div>
              <ol className="space-y-1.5">
                {logs.map((line) => (
                  <li key={line} className="text-[12px] leading-5 text-muted">
                    {line}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {deliverable ? (
            <section className="rounded-xl border border-line bg-canvas px-4 py-3">
              <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-ink">
                <FileText size={15} />
                {scenario.demoDeliverable.title}
              </div>
              <pre className="whitespace-pre-wrap text-[12px] leading-6 text-muted">{deliverable}</pre>
            </section>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-4">
          <button type="button" className="btn-secondary" onClick={onClose}>
            关闭
          </button>
          <button type="button" className="btn-primary" disabled={running} onClick={() => void startWork()}>
            {running ? '正在执行…' : '开始干活'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EnginePill({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-12 items-center gap-2.5 rounded-xl border px-3 text-left text-[13px] transition ${
        active ? 'border-accent bg-emerald-500/10 font-medium text-ink' : 'border-line bg-canvas text-muted hover:bg-hover'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function MaterialPreview({ material, onClose }: { material: CuratedMaterial; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4 py-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <div className="text-[12px] text-muted">{material.categoryLabel}</div>
            <h2 className="mt-1 text-[18px] font-semibold text-ink">{material.title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="关闭">
            <X size={16} />
          </button>
        </div>
        <pre className="overflow-auto whitespace-pre-wrap px-5 py-5 text-[13px] leading-7 text-ink">{material.content}</pre>
      </div>
    </div>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}
