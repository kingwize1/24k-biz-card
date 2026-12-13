export type TemplateId =
  | 'obsidian-24k'
  | 'champagne-atelier'
  | 'royal-emerald'
  | 'crimson-monarch'
  | 'titanium-glass';

export interface LuxuryTemplateMeta {
  id: TemplateId;
  name: string;
  subtitle: string;
  swatch: string;
  swatchRing: string;
  accent: string;
  pageBg: string;
  orb1: string;
  orb2: string;
  glassBg: string;
  glassBorder: string;
  textPrimary: string;
  textSecondary: string;
  isLight?: boolean;
}

export const LUXURY_TEMPLATES: LuxuryTemplateMeta[] = [
  {
    id: 'obsidian-24k',
    name: '24K Obsidian Executive',
    subtitle: 'Signature Matte Black & 24K Gold Foil',
    swatch: '#161412',
    swatchRing: '#d4af37',
    accent: '#d4af37',
    pageBg: 'radial-gradient(ellipse at top, #1f1a12 0%, #0d0c0a 52%, #070605 100%)',
    orb1: 'rgba(212, 175, 55, 0.22)',
    orb2: 'rgba(166, 124, 30, 0.16)',
    glassBg: 'rgba(20, 18, 15, 0.62)',
    glassBorder: 'rgba(212, 175, 55, 0.24)',
    textPrimary: '#f9f6ef',
    textSecondary: '#c7b89c',
  },
  {
    id: 'champagne-atelier',
    name: 'Champagne Silk Atelier',
    subtitle: 'Warm Ivory Pearl & Brushed Gold',
    swatch: '#efe8db',
    swatchRing: '#b88c2e',
    accent: '#b68928',
    pageBg: 'radial-gradient(ellipse at top, #fbf8f1 0%, #efe9dc 55%, #e4dbc9 100%)',
    orb1: 'rgba(212, 175, 55, 0.24)',
    orb2: 'rgba(182, 137, 40, 0.14)',
    glassBg: 'rgba(255, 253, 248, 0.72)',
    glassBorder: 'rgba(182, 137, 40, 0.28)',
    textPrimary: '#1a1714',
    textSecondary: '#665c4e',
    isLight: true,
  },
  {
    id: 'royal-emerald',
    name: 'Sovereign Emerald Vault',
    subtitle: 'Deep Jade Obsidian & Liquid Gold',
    swatch: '#0a2e22',
    swatchRing: '#34d399',
    accent: '#d4af37',
    pageBg: 'radial-gradient(ellipse at top, #0a2a20 0%, #051610 55%, #030b08 100%)',
    orb1: 'rgba(16, 185, 129, 0.20)',
    orb2: 'rgba(212, 175, 55, 0.20)',
    glassBg: 'rgba(6, 26, 20, 0.65)',
    glassBorder: 'rgba(52, 211, 153, 0.22)',
    textPrimary: '#ecfdf5',
    textSecondary: '#a7c9bc',
  },
  {
    id: 'crimson-monarch',
    name: 'Monarch Noir & Crimson',
    subtitle: 'Velvet Onyx, Ruby Glow & Rose Gold',
    swatch: '#5e1222',
    swatchRing: '#fb7185',
    accent: '#e8b4a2',
    pageBg: 'radial-gradient(ellipse at top, #290b13 0%, #12070a 55%, #080405 100%)',
    orb1: 'rgba(225, 29, 72, 0.22)',
    orb2: 'rgba(232, 180, 162, 0.16)',
    glassBg: 'rgba(24, 10, 14, 0.66)',
    glassBorder: 'rgba(244, 63, 94, 0.24)',
    textPrimary: '#fff1f2',
    textSecondary: '#d4b3ba',
  },
  {
    id: 'titanium-glass',
    name: 'Platinum Frosted Prism',
    subtitle: 'Liquid Brushed Titanium & Chrome',
    swatch: '#4a5568',
    swatchRing: '#cbd5e1',
    accent: '#e2e8f0',
    pageBg: 'radial-gradient(ellipse at top, #1e2633 0%, #0f131a 55%, #080a0e 100%)',
    orb1: 'rgba(148, 163, 184, 0.24)',
    orb2: 'rgba(212, 175, 55, 0.14)',
    glassBg: 'rgba(24, 30, 41, 0.60)',
    glassBorder: 'rgba(203, 213, 225, 0.24)',
    textPrimary: '#f8fafc',
    textSecondary: '#94a3b8',
  },
];

export function getTemplateMeta(id?: string): LuxuryTemplateMeta {
  return LUXURY_TEMPLATES.find((t) => t.id === id) || LUXURY_TEMPLATES[0];
}

export const AFFILIATE_TIER_PAYOUTS: Record<number, number> = {
  1: 100,
  2: 50,
  3: 25,
  4: 15,
  5: 10,
};

export const AFFILIATE_TIER_LABELS: Record<number, string> = {
  1: 'Direct Referrals',
  2: 'Level 2 Network',
  3: 'Level 3 Network',
  4: 'Level 4 (L3 Signups)',
  5: 'Level 5 (Org Tree Top)',
};

export interface AuthUser {
  id: string;
  email: string;
  role: 'admin' | 'member';
  slug: string;
  full_name: string;
  referral_code: string;
  billing_plan?: 'one_time' | 'monthly';
  subscription_status?: string;
  subscription_price?: number;
  affiliate_balance?: number;
  affiliate_total_earned?: number;
  created_at?: string;
}

export interface VCardData {
  user_id?: string;
  template_id: TemplateId;
  display_name: string;
  title_line_1: string;
  title_line_2: string;
  title_line_3: string;
  company: string;
  tagline: string;
  bio: string;
  phone: string;
  email_public: string;
  website: string;
  linkedin: string;
  instagram: string;
  location: string;
  portrait_url: string;
  avatar_url?: string;
  avatar_position?: string;
  badge_label: string;
  accent_color: string;
  qr_target_url: string;
  walkie_enabled: number | boolean;
  walkie_channel_code: string;
  walkie_status: 'online' | 'busy' | 'offline';
}

export interface ProfileLink {
  id: string;
  user_id?: string;
  position: number;
  title: string;
  url: string;
  category: 'youtube' | 'document' | 'checkout' | 'amazon' | 'payment' | 'music' | 'affiliate' | 'social' | 'website';
  description: string;
  preview_image: string;
  favicon_url: string;
  domain: string;
  youtube_id: string;
  badge_text: string;
  clicks_count: number;
}

export interface SmartFunnelConfig {
  enabled: boolean;
  trigger_label: string;
  trigger_sublabel: string;
  funnel_json: any;
  updated_at?: string;
}

export interface FunnelLead {
  id: string;
  owner_user_id: string;
  owner_name?: string;
  owner_slug?: string;
  funnel_slug: string;
  name: string;
  email: string;
  phone: string;
  answers: Record<string, any>;
  score: number;
  status: 'new' | 'qualified' | 'contacted' | 'closed';
  utm_source: string;
  utm_campaign: string;
  ref_code: string;
  ip_address: string;
  created_at: string;
}

export interface WalkieMessage {
  id: string;
  channel_slug: string;
  sender_name: string;
  sender_role: 'owner' | 'member' | 'public';
  audio_data?: string;
  text_note?: string;
  duration_ms?: number;
  created_at: string;
}
