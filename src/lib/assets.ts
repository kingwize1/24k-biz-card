/**
 * Resolves public asset paths cleanly on both local Express (base = '/')
 * and GitHub Pages subpaths (base = '/24k-biz-card/').
 */
export function assetUrl(p: string): string {
  if (!p) return '';
  if (p.startsWith('http://') || p.startsWith('https://') || p.startsWith('data:') || p.startsWith('blob:')) {
    return p;
  }
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const clean = p.startsWith('/') ? p : `/${p}`;
  if (base && clean.startsWith(`${base}/`)) return clean;
  return `${base}${clean}`;
}

export function isStaticHosting(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    import.meta.env.VITE_STATIC_MODE === 'true' ||
    window.location.hostname.endsWith('github.io')
  );
}
