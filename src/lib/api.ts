import { toPng } from 'html-to-image';
import { isStaticHosting } from './assets';
import { buildStaticVcfBlobUrl, handleStaticApi } from './staticEngine';

const TOKEN_KEY = '24k_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export async function apiFetch<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  if (isStaticHosting()) {
    return (await handleStaticApi(url, options)) as T;
  }

  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function trackifyEmit(payload: {
  owner_slug?: string;
  affiliate_code?: string;
  event_type: string;
  target_label?: string;
  target_url?: string;
  metadata?: Record<string, unknown>;
}) {
  if (isStaticHosting()) {
    handleStaticApi('/api/trackify/event', {
      method: 'POST',
      body: JSON.stringify(payload),
    }).catch(() => {});
    return;
  }
  fetch('/api/trackify/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}

/**
 * Downloads BOTH the .vcf contact file (with embedded portrait & full contact fields)
 * AND the exact rendered HD VCard PNG image!
 */
export async function downloadVCardContactAndImage(
  slug: string,
  cardElement: HTMLElement | null,
  mode: 'both' | 'vcf' | 'png' = 'both'
) {
  if (mode === 'both' || mode === 'vcf') {
    const a = document.createElement('a');
    if (isStaticHosting()) {
      const blobUrl = buildStaticVcfBlobUrl(slug);
      if (blobUrl) {
        a.href = blobUrl;
        a.download = `${slug}-24k-contact.vcf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      }
    } else {
      a.href = `/api/public/${encodeURIComponent(slug)}/vcard.vcf`;
      a.download = `${slug}-24k-contact.vcf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }

  if ((mode === 'both' || mode === 'png') && cardElement) {
    try {
      if (mode === 'both') {
        await new Promise((r) => setTimeout(r, 380));
      }
      const dataUrl = await toPng(cardElement, {
        cacheBust: true,
        pixelRatio: 3,
        skipAutoScale: true,
      });
      const imgLink = document.createElement('a');
      imgLink.href = dataUrl;
      imgLink.download = `${slug}-24k-biz-card.png`;
      document.body.appendChild(imgLink);
      imgLink.click();
      imgLink.remove();
    } catch (err) {
      console.warn('PNG capture fallback:', err);
    }
  }
}
