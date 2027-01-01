import { useEffect, useState } from 'react';
import { Copy, Download, Eye, FileText, X } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { MATERIAL_ACCENTS } from '../components/ScenarioCover';
import { useApp } from '../context/AppContext';
import { CURATED_MATERIALS, type CuratedMaterial } from '../data/scenarioPacks';
import { exportMarkdownFileNative, isTauriRuntime } from '../lib/tauri';

export function MaterialsPage() {
  const { showToast, focusMaterialId, clearFocus } = useApp();
  const [preview, setPreview] = useState<CuratedMaterial | null>(null);

  useEffect(() => {
    if (!focusMaterialId) return;
    setPreview(CURATED_MATERIALS.find((item) => item.id === focusMaterialId) ?? null);
    clearFocus();
  }, [clearFocus, focusMaterialId]);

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
      <PageHeader title="精选素材" subtitle="打开即可预览、复制或导出，适合直接交给 Codex 或 DeepSeek Harness 继续改写。" />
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
                <button type="button" className="btn-secondary h-8 px-2 text-[12px]" onClick={() => setPreview(material)}>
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

      {preview ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4 py-6">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
            <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
              <div>
                <div className="text-[12px] text-muted">{preview.categoryLabel}</div>
                <h2 className="mt-1 text-[18px] font-semibold text-ink">{preview.title}</h2>
              </div>
              <button type="button" className="icon-btn" onClick={() => setPreview(null)} title="关闭">
                <X size={16} />
              </button>
            </div>
            <pre className="overflow-auto whitespace-pre-wrap px-5 py-5 text-[13px] leading-7 text-ink">{preview.content}</pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
