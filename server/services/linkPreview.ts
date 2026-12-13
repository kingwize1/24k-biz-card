/**
 * Smart Link Preview & URL Categorizer
 * Supports YouTube (exact embed ID), Documents (PDF/Docs/Notion/Drive),
 * Checkout & Payment links (Stripe/PayPal/CashApp/Calendly/Gumroad/Shopify),
 * Amazon pages, Music streaming (Spotify/Apple Music/SoundCloud/Tidal),
 * Affiliate links, and any general website with live OpenGraph metadata fetch.
 */

export interface LinkPreviewResult {
  url: string;
  domain: string;
  title: string;
  description: string;
  preview_image: string;
  favicon_url: string;
  category:
    | 'youtube'
    | 'document'
    | 'checkout'
    | 'amazon'
    | 'payment'
    | 'music'
    | 'affiliate'
    | 'social'
    | 'website';
  youtube_id: string;
  badge_text: string;
}

export function extractYouTubeId(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace(/^\//, '').split('/')[0] || '';
    }
    if (u.hostname.includes('youtube.com')) {
      if (u.searchParams.get('v')) return u.searchParams.get('v') || '';
      const shorts = u.pathname.match(/\/shorts\/([a-zA-Z0-9_-]+)/);
      if (shorts) return shorts[1];
      const embed = u.pathname.match(/\/embed\/([a-zA-Z0-9_-]+)/);
      if (embed) return embed[1];
      const live = u.pathname.match(/\/live\/([a-zA-Z0-9_-]+)/);
      if (live) return live[1];
    }
  } catch {
    // ignore
  }
  return '';
}

export function classifyUrl(rawUrl: string): {
  category: LinkPreviewResult['category'];
  badge_text: string;
  youtube_id: string;
  domain: string;
} {
  const lower = rawUrl.toLowerCase();
  const ytId = extractYouTubeId(rawUrl);

  let domain = '24kbizcard.com';
  try {
    const u = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    domain = u.hostname.replace(/^www\./, '');
  } catch {
    if (rawUrl.startsWith('/')) domain = '24kbizcard.com';
  }

  if (ytId) {
    return { category: 'youtube', badge_text: 'YouTube Video', youtube_id: ytId, domain };
  }
  if (/youtube\.com|youtu\.be/.test(domain)) {
    return { category: 'youtube', badge_text: 'YouTube', youtube_id: '', domain };
  }
  if (/linkedin\.com/.test(domain)) {
    return { category: 'social', badge_text: 'LinkedIn', youtube_id: '', domain };
  }
  if (/(^|\.)x\.com$|twitter\.com/.test(domain)) {
    return { category: 'social', badge_text: 'X (Twitter)', youtube_id: '', domain };
  }
  if (/instagram\.com/.test(domain)) {
    return { category: 'social', badge_text: 'Instagram', youtube_id: '', domain };
  }
  if (/tiktok\.com/.test(domain)) {
    return { category: 'social', badge_text: 'TikTok', youtube_id: '', domain };
  }
  if (/facebook\.com|fb\.com/.test(domain)) {
    return { category: 'social', badge_text: 'Facebook', youtube_id: '', domain };
  }
  if (/amazon\.|amzn\.to/.test(domain)) {
    return { category: 'amazon', badge_text: 'Amazon Store', youtube_id: '', domain };
  }
  if (/spotify\.|music\.apple\.|soundcloud\.|tidal\.|audiomack\.|bandcamp\./.test(domain)) {
    return { category: 'music', badge_text: 'Music Streaming', youtube_id: '', domain };
  }
  if (/buy\.stripe\.|checkout\.|shopify\.|gumroad\.|whop\.|stan\.store|calendly\./.test(domain) || /checkout|cart|book/.test(lower)) {
    return { category: 'checkout', badge_text: 'Checkout Page', youtube_id: '', domain };
  }
  if (/paypal\.|cash\.app|venmo\.|zelle|wise\.com|pay\./.test(domain) || /payment|invoice|pay/.test(lower)) {
    return { category: 'payment', badge_text: 'Payment Link', youtube_id: '', domain };
  }
  if (/\.pdf($|\?)|docs\.google\.|drive\.google\.|notion\.site|dropbox\.|docsend\./.test(lower)) {
    return { category: 'document', badge_text: 'Document', youtube_id: '', domain };
  }
  if (/[\?&]ref=|\/ref\/|affiliate|partner|invite/.test(lower)) {
    return { category: 'affiliate', badge_text: 'Affiliate Link', youtube_id: '', domain };
  }
  return { category: 'website', badge_text: 'Official Link', youtube_id: '', domain };
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreviewResult> {
  let normalized = rawUrl.trim();
  if (!normalized.startsWith('http://') && !normalized.startsWith('https://') && !normalized.startsWith('/')) {
    normalized = `https://${normalized}`;
  }
  // Fix common X.com/@handle URL format so links open cleanly
  normalized = normalized.replace(/^https?:\/\/(www\.)?x\.com\/@/i, 'https://x.com/');

  const { category, badge_text, youtube_id, domain } = classifyUrl(normalized);
  const favicon_url = domain !== '24kbizcard.com'
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
    : '';

  const fallback: LinkPreviewResult = {
    url: normalized,
    domain,
    title: domain === '24kbizcard.com' ? '24K Biz Card Exclusive Link' : domain,
    description: `Explore ${domain} directly from this 24K Biz Card luxury profile.`,
    preview_image: youtube_id ? `https://img.youtube.com/vi/${youtube_id}/hqdefault.jpg` : '',
    favicon_url,
    category,
    youtube_id,
    badge_text,
  };

  if (normalized.startsWith('/')) {
    return fallback;
  }

  // Try fetching YouTube oEmbed or HTML OpenGraph metadata safely with a 3.5s timeout
  try {
    if (youtube_id) {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtube_id}`)}&format=json`,
        { signal: AbortSignal.timeout(3500) }
      );
      if (oembedRes.ok) {
        const data = (await oembedRes.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
        return {
          ...fallback,
          title: data.title || fallback.title,
          description: data.author_name ? `Video by ${data.author_name} on YouTube` : fallback.description,
          preview_image: data.thumbnail_url || fallback.preview_image,
        };
      }
      return fallback;
    }

    const res = await fetch(normalized, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; 24KBizCardPreviewBot/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(3500),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      return fallback;
    }

    const html = (await res.text()).slice(0, 65000);
    const getMeta = (prop: string) => {
      const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
      const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
      const m = html.match(re1) || html.match(re2);
      return m ? decodeHtml(m[1]) : '';
    };

    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const ogTitle = getMeta('og:title') || getMeta('twitter:title') || (titleTag ? decodeHtml(titleTag[1]) : '');
    const ogDesc = getMeta('og:description') || getMeta('description') || getMeta('twitter:description');
    let ogImg = getMeta('og:image') || getMeta('twitter:image');

    if (ogImg && ogImg.startsWith('/')) {
      try {
        const u = new URL(normalized);
        ogImg = `${u.origin}${ogImg}`;
      } catch {
        ogImg = '';
      }
    }

    return {
      ...fallback,
      title: ogTitle || fallback.title,
      description: ogDesc || fallback.description,
      preview_image: ogImg || fallback.preview_image,
    };
  } catch {
    return fallback;
  }
}
