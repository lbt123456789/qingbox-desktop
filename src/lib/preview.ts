export type PreviewState = 'default' | 'disconnected' | 'nodata' | 'missingdeps' | 'autherror';

export function getPreviewState(): PreviewState {
  if (typeof window === 'undefined') return 'default';
  const value = new URLSearchParams(window.location.search).get('preview');
  if (value === 'disconnected' || value === 'nodata' || value === 'missingdeps' || value === 'autherror') {
    return value;
  }
  return 'default';
}

export function isPreview(state: PreviewState): boolean {
  return getPreviewState() === state;
}
