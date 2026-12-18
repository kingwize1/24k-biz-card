/**
 * Full-Featured Browser-Side SaaS Runtime for Public GitHub Pages Hosting
 * Mirrors 100% of the Express + SQLite backend in localStorage + BroadcastChannel
 * so every public page (/u/coachg, /u/kingwize), $299/mo signup, 5-tier affiliate auto-payout,
 * OpenFunnel Smart Quiz & Leads table, 2-Way PTT Walkie-Talkie, Trackify Telemetry,
 * VCard .VCF + HD .PNG downloads, and Antigravity Studio Agent work live on github.io!
 */
import { assetUrl } from './assets';

const STORE_KEY = '24k_bizcard_static_db_v9';
const SESSION_KEY = '24k_static_session_uid';
const STATIC_TIER_PAYOUTS: Record<number, number> = { 1: 100, 2: 50, 3: 25, 4: 15, 5: 10 };
const STATIC_TIER_LABELS: Record<number, string> = {
  1: 'Direct Referrals',
  2: 'Level 2 Network',
  3: 'Level 3 Network',
  4: 'Level 4 (L3 Signups)',
  5: 'Level 5 (Org Tree Top)',
};

function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

function buildDefaultFunnel(ownerName: string, company: string, slug: string) {
  return {
    id: `${slug}-vip-funnel`,
    slug: `${slug}-vip-funnel`,
    title: `${ownerName} Private Qualification`,
    theme: { primary: '#d4af37', mode: 'dark' },
    branding: { hidden: true },
    steps: [
      {
        id: 'welcome',
        type: 'choice',
        eyebrow: `${company.toUpperCase()} • PRIVATE INTAKE`,
        headline: `How can ${ownerName} help elevate your portfolio?`,
        subtext: 'Select your primary focus to unlock priority calendar & concierge access.',
        autoAdvance: true,
        options: [
          { id: 'capital', label: 'Capital Structuring & Risk Advisory', icon: '🏛️', badge: 'VIP Priority' },
          { id: 'partnership', label: 'Strategic Joint Venture / Deal Flow', icon: '🤝', badge: 'High Impact' },
          { id: 'brand', label: '24K Digital Identity & Affiliate Network', icon: '✨', badge: '24K Ecosystem' },
          { id: 'private', label: 'Private 1-on-1 Executive Strategy Call', icon: '👑' },
        ],
      },
      {
        id: 'timeline',
        type: 'choice',
        eyebrow: 'STEP 2 OF 3 • TIMELINE',
        headline: 'What is your target execution window?',
        subtext: 'This routes your inquiry directly to our priority desk.',
        autoAdvance: true,
        options: [
          { id: 'immediate', label: 'Immediately (Within 7 Days)', icon: '⚡', badge: 'Fast Track' },
          { id: '30days', label: 'Within 30 Days', icon: '📅' },
          { id: 'quarter', label: 'This Quarter (60–90 Days)', icon: '🧭' },
          { id: 'exploring', label: 'Exploring Strategic Fit', icon: '💎' },
        ],
      },
      {
        id: 'scale',
        type: 'choice',
        eyebrow: 'STEP 3 OF 3 • COMMITMENT LEVEL',
        headline: 'Estimated project or capital allocation tier?',
        subtext: 'Confidential — used solely to prepare your executive brief.',
        autoAdvance: true,
        options: [
          { id: 'tier_1m', label: '$1M+ Institutional / Private Wealth', icon: '🏆', badge: 'Sovereign' },
          { id: 'tier_250k', label: '$250K – $1M Growth Mandate', icon: '📈' },
          { id: 'tier_50k', label: '$25K – $250K Strategic Advisory', icon: '💼' },
          { id: 'tier_24k', label: '24K Biz Card Member / Affiliate ($299 One-Time or $29/mo)', icon: '💳' },
        ],
      },
      {
        id: 'capture',
        type: 'form',
        eyebrow: 'FINAL STEP • PRIORITY CONCIERGE',
        headline: 'Where should we send your private brief?',
        subtext: `Direct dispatch to ${ownerName}'s executive dashboard.`,
        submitLabel: 'Unlock Priority Access →',
        fields: [
          { id: 'name', name: 'name', label: 'Full Name', type: 'text', placeholder: 'Jordan Vance', required: true },
          { id: 'email', name: 'email', label: 'Executive Email', type: 'email', placeholder: 'jordan@enterprise.com', required: true },
          { id: 'phone', name: 'phone', label: 'Direct Phone / WhatsApp', type: 'tel', placeholder: '+1 (301) 555-0199', required: false },
        ],
      },
      {
        id: 'success',
        type: 'success',
        eyebrow: 'CONFIRMED • VIP DISPATCHED',
        headline: 'Thank you, {{name}}. Your brief is live.',
        subtext: `${ownerName} has received your profile and quiz responses directly inside the 24K Executive Dashboard.`,
        cta: { label: 'Return to Profile', action: 'close' },
      },
    ],
  };
}

function createSeedStore() {
  const now = Date.now();
  const isoAgo = (hrs: number) => new Date(now - hrs * 3600 * 1000).toISOString();

  const coachId = 'admin-coachg-24k';
  const kingId = 'admin-kingwize-24k';
  const chintanaId = 'mem-chintana-24k';

  const users: any[] = [
    {
      id: coachId,
      email: 'coachg@vfoxisland.com',
      password: 'Wealthiest7$',
      role: 'admin',
      slug: 'coachg',
      full_name: 'Coach G Wheeler',
      referral_code: '24K-COACHG',
      referred_by_user_id: null,
      billing_plan: 'one_time',
      subscription_status: 'active',
      subscription_price: 299,
      affiliate_balance: 150,
      affiliate_total_earned: 150,
      created_at: isoAgo(240),
    },
    {
      id: kingId,
      email: 'kingwizemusic@gmail.com',
      password: 'Wealthiest7$',
      role: 'admin',
      slug: 'kingwize',
      full_name: 'Darien Baker (King Wize)',
      referral_code: '24K-KINGWIZE',
      referred_by_user_id: coachId,
      billing_plan: 'one_time',
      subscription_status: 'active',
      subscription_price: 299,
      affiliate_balance: 100,
      affiliate_total_earned: 100,
      created_at: isoAgo(220),
    },
    { id: 'mem-elena', email: 'elena@aureliacapital.io', password: '24KMember2026!', role: 'member', slug: 'elena', full_name: 'Elena Rostova', referral_code: '24K-ELENA', referred_by_user_id: coachId, billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(190) },
    { id: 'mem-marcus', email: 'marcus@sovereignjets.com', password: '24KMember2026!', role: 'member', slug: 'marcus', full_name: 'Marcus Sterling', referral_code: '24K-MARCUS', referred_by_user_id: coachId, billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(170) },
    { id: 'mem-aria', email: 'aria@prismventures.vc', password: '24KMember2026!', role: 'member', slug: 'aria', full_name: 'Aria Vance', referral_code: '24K-ARIA', referred_by_user_id: coachId, billing_plan: 'monthly', subscription_status: 'active', subscription_price: 29, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(150) },
    { id: 'mem-dante', email: 'dante@noirrecords.co', password: '24KMember2026!', role: 'member', slug: 'dante', full_name: 'Dante Mercer', referral_code: '24K-DANTE', referred_by_user_id: kingId, billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(130) },
    { id: 'mem-sienna', email: 'sienna@luxestates.com', password: '24KMember2026!', role: 'member', slug: 'sienna', full_name: 'Sienna Laurent', referral_code: '24K-SIENNA', referred_by_user_id: kingId, billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(110) },
    { id: 'mem-julian', email: 'julian@apexwealth.io', password: '24KMember2026!', role: 'member', slug: 'julian', full_name: 'Julian Cross', referral_code: '24K-JULIAN', referred_by_user_id: kingId, billing_plan: 'monthly', subscription_status: 'active', subscription_price: 29, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(90) },
    { id: 'mem-nova', email: 'nova@solarismedia.co', password: '24KMember2026!', role: 'member', slug: 'nova', full_name: 'Nova Sinclair', referral_code: '24K-NOVA', referred_by_user_id: 'mem-dante', billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(70) },
    { id: 'mem-roman', email: 'roman@vanguardhq.io', password: '24KMember2026!', role: 'member', slug: 'roman', full_name: 'Roman Kael', referral_code: '24K-ROMAN', referred_by_user_id: 'mem-nova', billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(50) },
    { id: 'mem-zara', email: 'zara@meridianfund.com', password: '24KMember2026!', role: 'member', slug: 'zara', full_name: 'Zara Chen', referral_code: '24K-ZARA', referred_by_user_id: 'mem-roman', billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(30) },
    { id: chintanaId, email: 'chintanavann@live.com', password: 'Amazinglife888$$$', role: 'member', slug: 'chintana', full_name: 'Chintana Ketsongkhram', referral_code: '24K-CHINTANA', referred_by_user_id: coachId, billing_plan: 'one_time', subscription_status: 'active', subscription_price: 299, affiliate_balance: 0, affiliate_total_earned: 0, created_at: isoAgo(12) },
  ];

  const vcards: Record<string, any> = {
    [coachId]: {
      user_id: coachId,
      template_id: 'obsidian-24k',
      display_name: 'COACH G WHEELER',
      title_line_1: 'FOUNDER · PRINCIPAL',
      title_line_2: 'SIGNATORY · CHIEF RISK',
      title_line_3: 'OFFICER',
      company: 'VFOX ISLAND TRUST',
      tagline: 'Digital Media Agency Founder · Fintech Gold Exchange Founder · Executive Producer',
      bio: 'Coach G Wheeler - Digital Media Agency Founder / Fintech Gold Exchange Founder. Executive Producer - Capital Markets Investment Banker.',
      phone: '+1 301-237-7938',
      email_public: 'coachg@vfoxisland.com',
      website: 'vfoxisland.com/',
      linkedin: 'linkedin.com/in/gwheelerjr',
      instagram: '@coachgwheeler',
      location: '8300 Greensboro Dr., McLean, VA · Global',
      portrait_url: '/assets/coachg-portrait.jpg',
      avatar_url: '/assets/coachg-avatar.jpg',
      avatar_position: '50% 18%',
      badge_label: '24K Biz Card',
      accent_color: '#d4af37',
      qr_target_url: '',
      walkie_enabled: 1,
      walkie_channel_code: 'CH-24K-VFOX',
      walkie_status: 'online',
    },
    [kingId]: {
      user_id: kingId,
      template_id: 'crimson-monarch',
      display_name: 'DARIEN BAKER',
      title_line_1: 'WEB DESIGNER · AI AGENT',
      title_line_2: 'BUILDER · DATA ENGINEER',
      title_line_3: 'AI PROMPT ENGINEER',
      company: 'THINK BIG OR DIE TRYING',
      tagline: 'I design experiences. I engineer systems. · Web · AI Agents · Data',
      bio: 'Darien Baker (King Wize) is a multidisciplinary builder based in Atlanta, GA working across web design, AI agent development, data engineering, and prompt engineering. Clear prompts make systems easier to direct. Strong engineering makes creative work dependable. Thoughtful design makes the result easier to use.',
      phone: '',
      email_public: 'kingwizemusic@gmail.com',
      website: 'thinkbigordietrying.com',
      linkedin: 'linkedin.com/in/darienbaker',
      instagram: 'github.com/kingwize1',
      location: 'Atlanta, GA · Global',
      portrait_url: '/assets/kingwize-portrait.jpg',
      avatar_url: '/assets/kingwize-portrait.jpg',
      avatar_position: '50% 15%',
      badge_label: '24K Biz Card',
      accent_color: '#e11d48',
      qr_target_url: '',
      walkie_enabled: 1,
      walkie_channel_code: 'CH-24K-WIZE',
      walkie_status: 'online',
    },
    [chintanaId]: {
      user_id: chintanaId,
      template_id: 'crimson-monarch',
      display_name: 'CHINTANA KETSONGKHRAM',
      title_line_1: 'TRADITION · CULTURE · GRACE',
      title_line_2: 'UNITY · KINDNESS',
      title_line_3: 'INSPIRATION',
      company: "THAILAND'S PRIDE · VFOX ISLAND",
      tagline: 'Honoring Our Past · Celebrating Our Present · Inspiring Our Future',
      bio: 'Chintana Ketsongkhram — Celebrating tradition, culture, and grace. Honoring our past, celebrating our present, and inspiring our future through unity, kindness, and inspiration.',
      phone: '+1 (561) 543-3808',
      email_public: 'chintanavann@live.com',
      website: 'vfoxisland.com/',
      linkedin: 'linkedin.com/in/vfoxisland',
      instagram: '@chintanakindness',
      location: 'Palm Beach, FL · Thailand · Global',
      portrait_url: '/assets/chintana-portrait.jpg',
      avatar_url: '/assets/chintana-avatar.jpg',
      avatar_position: '50% 15%',
      badge_label: '24K Biz Card',
      accent_color: '#e8b4a2',
      qr_target_url: '',
      walkie_enabled: 1,
      walkie_channel_code: 'CH-24K-CHINTANA',
      walkie_status: 'online',
    },
  };

  for (const u of users.slice(2)) {
    if (vcards[u.id]) continue;
    vcards[u.id] = {
      user_id: u.id,
      template_id: u.slug === 'elena' ? 'champagne-atelier' : u.slug === 'marcus' ? 'royal-emerald' : u.slug === 'aria' ? 'titanium-glass' : 'obsidian-24k',
      display_name: u.full_name.toUpperCase(),
      title_line_1: 'MANAGING PARTNER',
      title_line_2: '24K VERIFIED MEMBER',
      title_line_3: '',
      company: '24K PRIVATE NETWORK',
      tagline: 'Luxury Digital Identity · 5-Tier Affiliate Partner',
      bio: `Official 24K Biz Card profile for ${u.full_name}.`,
      phone: '+1 212-555-0148',
      email_public: u.email,
      website: `${u.slug}.24kbizcard.com`,
      linkedin: `linkedin.com/in/${u.slug}`,
      instagram: `@${u.slug}`,
      location: 'Global',
      portrait_url: u.slug === 'aria' ? '/assets/kingwize-machine.jpg' : '/assets/coachg-portrait.jpg',
      avatar_url: u.slug === 'aria' ? '/assets/kingwize-machine.jpg' : '/assets/coachg-portrait.jpg',
      avatar_position: '50% 18%',
      badge_label: '24K Biz Card',
      accent_color: '#d4af37',
      qr_target_url: '',
      walkie_enabled: 1,
      walkie_channel_code: `CH-${u.referral_code}`,
      walkie_status: 'online',
    };
  }

  const links: any[] = [
    { id: 'lnk-cg-1', user_id: coachId, position: 1, title: 'VFOX Island', url: 'https://vfoxisland.com/', category: 'website', description: 'Official Platform', preview_image: '', favicon_url: '', domain: 'vfoxisland.com', youtube_id: '', badge_text: 'Primary Platform', clicks_count: 248 },
    { id: 'lnk-cg-2', user_id: coachId, position: 2, title: 'Prime Answer', url: 'https://primeanswer-qlyzqqna.manus.space/', category: 'website', description: 'Platform Access', preview_image: '', favicon_url: '', domain: 'primeanswer-qlyzqqna.manus.space', youtube_id: '', badge_text: 'Primary Platform', clicks_count: 182 },
    { id: 'lnk-cg-3', user_id: coachId, position: 3, title: 'LinkedIn', url: 'https://www.linkedin.com/in/gwheelerjr', category: 'social', description: 'Professional Profile', preview_image: '', favicon_url: '', domain: 'linkedin.com', youtube_id: '', badge_text: 'Connect', clicks_count: 194 },
    { id: 'lnk-cg-4', user_id: coachId, position: 4, title: 'X (Twitter)', url: 'https://x.com/gwheelerjr', category: 'social', description: '@gwheelerjr', preview_image: '', favicon_url: '', domain: 'x.com', youtube_id: '', badge_text: 'Connect', clicks_count: 138 },
    { id: 'lnk-cg-5', user_id: coachId, position: 5, title: 'Instagram', url: 'https://www.instagram.com/coachgwheeler', category: 'social', description: '@coachgwheeler', preview_image: '', favicon_url: '', domain: 'instagram.com', youtube_id: '', badge_text: 'Connect', clicks_count: 167 },
    { id: 'lnk-cg-6', user_id: coachId, position: 6, title: 'TikTok', url: 'https://www.tiktok.com/@coachgwheeler', category: 'social', description: '@coachgwheeler', preview_image: '', favicon_url: '', domain: 'tiktok.com', youtube_id: '', badge_text: 'Connect', clicks_count: 151 },
    { id: 'lnk-cg-7', user_id: coachId, position: 7, title: 'YouTube', url: 'https://www.youtube.com/@CoachGTheBackStory', category: 'youtube', description: '@CoachGTheBackStory', preview_image: '', favicon_url: '', domain: 'youtube.com', youtube_id: '', badge_text: 'Connect', clicks_count: 209 },
    { id: 'lnk-cg-8', user_id: coachId, position: 8, title: 'Facebook', url: 'https://www.facebook.com/gee.wheeler.2025', category: 'social', description: 'Personal', preview_image: '', favicon_url: '', domain: 'facebook.com', youtube_id: '', badge_text: 'Connect', clicks_count: 118 },
    { id: 'lnk-cg-9', user_id: coachId, position: 9, title: 'Facebook', url: 'https://www.facebook.com/vfoxisland/', category: 'social', description: 'VFOX Island', preview_image: '', favicon_url: '', domain: 'facebook.com', youtube_id: '', badge_text: 'Connect', clicks_count: 143 },

    { id: 'lnk-kw-1', user_id: kingId, position: 1, title: 'WebBuilder Copilot — AI Business Operating System', url: 'https://webbuildercopilot.com/', category: 'website', description: 'Connecting AI-assisted websites, customer acquisition, and automated growth workflows.', preview_image: '/assets/kingwize-design.jpg', favicon_url: 'https://www.google.com/s2/favicons?domain=webbuildercopilot.com&sz=64', domain: 'webbuildercopilot.com', youtube_id: '', badge_text: 'AI Business OS', clicks_count: 196 },
    { id: 'lnk-kw-2', user_id: kingId, position: 2, title: 'ColdReachIQ — Intent-Aware AI Revenue Agent', url: 'https://coldreachiq.com/', category: 'website', description: 'Connecting prospect discovery with coordinated outreach and intelligent CRM follow-up.', preview_image: '/assets/kingwize-agents.jpg', favicon_url: 'https://www.google.com/s2/favicons?domain=coldreachiq.com&sz=64', domain: 'coldreachiq.com', youtube_id: '', badge_text: 'AI Revenue Agent', clicks_count: 184 },
    { id: 'lnk-kw-3', user_id: kingId, position: 3, title: 'Implemento AI — Creative & AI Agent Workspace', url: 'https://implemento.ai/', category: 'website', description: 'AI agent studio connecting prompt engineering, visual systems, and scalable data pipelines.', preview_image: '/assets/kingwize-data.jpg', favicon_url: 'https://www.google.com/s2/favicons?domain=implemento.ai&sz=64', domain: 'implemento.ai', youtube_id: '', badge_text: 'AI Studio', clicks_count: 147 },
    { id: 'lnk-kw-4', user_id: kingId, position: 4, title: 'Think Big Or Die Trying — Official Executive Portfolio', url: 'https://www.thinkbigordietrying.com', category: 'website', description: 'Explore all 8 digital properties including JetBlack Card, VFox Island, CovalPro & Tootlio.', preview_image: '/assets/kingwize-machine.jpg', favicon_url: '', domain: 'thinkbigordietrying.com', youtube_id: '', badge_text: 'Official Portfolio', clicks_count: 238 },
    { id: 'lnk-kw-5', user_id: kingId, position: 5, title: 'Launch Your 24K Biz Card ($100 / 3 Signups)', url: '/?ref=24K-KINGWIZE', category: 'affiliate', description: 'Join Darien Baker / King Wize’s 5-tier 24K Biz Card network and earn $100 every 3 signups.', preview_image: '/assets/kingwize-portrait.jpg', favicon_url: '', domain: '24kbizcard.com', youtube_id: '', badge_text: '5-Tier Partner Link', clicks_count: 162 },

    { id: 'lnk-ch-1', user_id: chintanaId, position: 1, title: 'Instagram', url: 'https://www.instagram.com/chintanakindness?jplx=MXRzZHQ5ZG51dmYxYg==', category: 'social', description: '@chintanakindness • Unity, Kindness & Inspiration', preview_image: '/assets/chintana-poster.jpg', favicon_url: '', domain: 'instagram.com', youtube_id: '', badge_text: 'Connect', clicks_count: 142 },
    { id: 'lnk-ch-2', user_id: chintanaId, position: 2, title: 'Facebook', url: 'https://www.facebook.com/share/1D1LP6e5rk/', category: 'social', description: 'Connect with Chintana Ketsongkhram', preview_image: '/assets/chintana-poster.jpg', favicon_url: '', domain: 'facebook.com', youtube_id: '', badge_text: 'Connect', clicks_count: 118 },
    { id: 'lnk-ch-3', user_id: chintanaId, position: 3, title: 'LinkedIn', url: 'https://www.linkedin.com/in/vfoxisland?utm_source=share_via&utm_content=profile&utm_medium=member_android', category: 'social', description: 'VFOX Island • Professional Profile', preview_image: '', favicon_url: '', domain: 'linkedin.com', youtube_id: '', badge_text: 'Connect', clicks_count: 164 },
  ];

  const funnels: Record<string, any> = {};
  for (const u of users) {
    const v = vcards[u.id];
    const fj = buildDefaultFunnel(u.full_name, v.company, u.slug);
    if (u.id === kingId) {
      fj.steps[0].headline = 'Have a system to build or an experience to create?';
      fj.steps[0].subtext = 'Select your craft focus — let’s build something memorable together.';
      fj.steps[0].options = [
        { id: 'web_design', label: 'Web Design & Interactive Experience (Three.js / Next.js)', icon: '🎨', badge: 'Craft 01' },
        { id: 'ai_agents', label: 'Custom AI Agents & Prompt Engineering Workflows', icon: '🤖', badge: 'Craft 02' },
        { id: 'data_eng', label: 'Data Engineering & Cloud Pipelines (AWS / Spark / Kafka)', icon: '⚡', badge: 'Craft 03' },
        { id: 'partner_24k', label: '24K Biz Card Membership & 5-Tier Affiliate Partner', icon: '👑', badge: '24K Network' },
      ];
    }
    funnels[u.id] = {
      enabled: true,
      trigger_label: u.id === coachId ? 'Private Qualification Quiz' : u.id === kingId ? 'Build Something Memorable — Start Project Quiz' : 'Private Inquiry Quiz',
      trigger_sublabel: u.id === coachId ? '60-second VFOX Island executive intake • Instant priority routing' : u.id === kingId ? 'Web Design · AI Agents · Data Engineering intake with Darien Baker' : '60-sec interactive assessment • Priority response',
      funnel_json: fj,
    };
  }

  const leads: any[] = [
    { id: 'lead-1', owner_user_id: coachId, funnel_slug: 'coachg-vip-funnel', name: 'Devon Harrington', email: 'devon@harringtonholdings.com', phone: '+1 301-555-8821', answers: { welcome: 'Capital Structuring & Risk Advisory', timeline: 'Immediately (Within 7 Days)', scale: '$1M+ Institutional / Private Wealth' }, score: 98, status: 'qualified', utm_source: 'linkedin', utm_campaign: '', ref_code: '24K-COACHG', ip_address: '198.51.100.42', created_at: isoAgo(18) },
    { id: 'lead-2', owner_user_id: coachId, funnel_slug: 'coachg-vip-funnel', name: 'Camille Beaumont', email: 'camille@beaumontfamilyoffice.ch', phone: '+41 44 555 0192', answers: { welcome: 'Strategic Joint Venture / Deal Flow', timeline: 'Within 30 Days', scale: '$1M+ Institutional / Private Wealth' }, score: 94, status: 'new', utm_source: 'qr_scan', utm_campaign: '', ref_code: '24K-COACHG', ip_address: '198.51.100.88', created_at: isoAgo(11) },
    { id: 'lead-3', owner_user_id: coachId, funnel_slug: 'coachg-vip-funnel', name: 'Andre Morales', email: 'andre@moralesventures.io', phone: '+1 786-555-4410', answers: { welcome: '24K Digital Identity & Affiliate Network', timeline: 'Immediately (Within 7 Days)', scale: '24K Biz Card Member / Affiliate ($299 One-Time or $29/mo)' }, score: 89, status: 'contacted', utm_source: 'instagram', utm_campaign: '', ref_code: '24K-COACHG', ip_address: '198.51.100.91', created_at: isoAgo(5) },
    { id: 'lead-4', owner_user_id: kingId, funnel_slug: 'kingwize-vip-funnel', name: 'Tasha Sterling', email: 'tasha@apexsync.tv', phone: '+1 310-555-7743', answers: { welcome: 'Strategic Joint Venture / Deal Flow', timeline: 'Immediately (Within 7 Days)', scale: '$250K – $1M Growth Mandate' }, score: 95, status: 'qualified', utm_source: 'youtube', utm_campaign: '', ref_code: '24K-KINGWIZE', ip_address: '198.51.100.22', created_at: isoAgo(9) },
  ];

  // Build 5-tier affiliate referrals cleanly
  const affiliate_referrals: any[] = [];
  const affiliate_payouts: any[] = [];
  const userById = new Map(users.map((u) => [u.id, u]));
  for (const u of users) {
    let refId = u.referred_by_user_id;
    for (let tier = 1; tier <= 5 && refId; tier++) {
      affiliate_referrals.push({
        id: uid('ar'),
        referrer_id: refId,
        referred_user_id: u.id,
        tier,
        created_at: u.created_at,
      });
      const count = affiliate_referrals.filter((r) => r.referrer_id === refId && r.tier === tier).length;
      if (count % 3 === 0) {
        const amt = STATIC_TIER_PAYOUTS[tier] ?? 10;
        affiliate_payouts.push({
          id: uid('ap'),
          user_id: refId,
          amount: amt,
          tier,
          trigger_signup_count: count,
          milestone_label:
            tier === 1
              ? `Tier 1 Direct Link Milestone (${count} signups → $${amt} Auto-Payout)`
              : tier === 5
              ? `Tier 5 Org Tree Top Milestone (${count} signups → $${amt} Auto-Payout)`
              : `Tier ${tier} Network Milestone (${count} signups → $${amt} Auto-Payout)`,
          status: 'auto_credited',
          created_at: u.created_at,
        });
      }
      refId = userById.get(refId)?.referred_by_user_id || null;
    }
  }

  const eventTypes = ['profile_view', 'pixel_hit', 'link_click', 'vcard_download', 'qr_scan', 'affiliate_click', 'funnel_open', 'funnel_lead', 'walkie_ptt'];
  const devices = ['iPhone iOS', 'Desktop macOS', 'Desktop Windows', 'Android Mobile'];
  const referrers = ['https://linkedin.com/in/gwheelerjr', 'https://vfoxisland.com/', 'https://instagram.com/vfoxisland', 'Direct / NFC Tap', 'https://youtube.com/'];
  const trackify_events: any[] = [];
  for (let i = 0; i < 64; i++) {
    const isCoach = i % 3 !== 2;
    const evType = eventTypes[i % eventTypes.length];
    trackify_events.push({
      id: `te-${i}`,
      owner_user_id: isCoach ? coachId : kingId,
      affiliate_code: isCoach ? '24K-COACHG' : '24K-KINGWIZE',
      event_type: evType,
      target_label: evType === 'link_click' ? (isCoach ? 'VFOX Island Trust Portal' : 'Spotify Catalog') : evType.replace('_', ' '),
      target_url: isCoach ? '/u/coachg' : '/u/kingwize',
      referrer_url: referrers[i % referrers.length],
      ip_address: `172.58.${(i * 7) % 250}.${(i * 13) % 250}`,
      device_type: devices[i % devices.length],
      browser: i % 2 === 0 ? 'Safari' : 'Chrome',
      created_at: isoAgo(i * 2.4),
    });
  }

  const walkie_messages: any[] = [
    {
      id: 'wm-cg-1',
      channel_slug: 'coachg',
      sender_name: 'COACH G WHEELER',
      sender_role: 'owner',
      text_note: 'Welcome to the VFOX Island 24K Direct Comms Channel. Hold the PTT button to transmit a live voice dispatch or drop a radio check.',
      duration_ms: 3200,
      created_at: isoAgo(2),
    },
    {
      id: 'wm-kw-1',
      channel_slug: 'kingwize',
      sender_name: 'DARIEN BAKER (KING WIZE)',
      sender_role: 'owner',
      text_note: 'Atlanta Builder Desk live on 24K Comms. Hold Push-to-Talk to discuss Web Design, AI Agents, or Data Engineering.',
      duration_ms: 2800,
      created_at: isoAgo(1),
    },
    {
      id: 'wm-ch-1',
      channel_slug: 'chintana',
      sender_name: 'CHINTANA KETSONGKHRAM',
      sender_role: 'owner',
      text_note: 'Welcome! Hold Push-to-Talk to connect directly with Chintana Ketsongkhram on 24K Direct Comms.',
      duration_ms: 2600,
      created_at: isoAgo(1),
    },
  ];

  return {
    users,
    vcards,
    links,
    funnels,
    leads,
    affiliate_referrals,
    affiliate_payouts,
    trackify_events,
    walkie_messages,
    walkie_email_notifications: [],
    concierge_requests: [],
    settings: { trackify_discord_webhook: '', platform_fee_one_time: 299, monthly_alt_price: 29, tier_payouts: STATIC_TIER_PAYOUTS },
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const seeded = createSeedStore();
  saveStore(seeded);
  return seeded;
}

function saveStore(store: any) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {}
}

function getCurrentUser(store: any) {
  const uidVal = localStorage.getItem(SESSION_KEY);
  if (!uidVal) return null;
  return store.users.find((u: any) => u.id === uidVal) || null;
}

function classifyStaticUrl(rawUrl: string) {
  let url = rawUrl.trim();
  if (!url.startsWith('http') && !url.startsWith('/')) url = `https://${url}`;
  // Fix common x.com/@handle format so links resolve cleanly
  url = url.replace(/^https?:\/\/(www\.)?x\.com\/@/i, 'https://x.com/');
  let domain = '24kbizcard.com';
  let youtube_id = '';
  let pathname = '';
  try {
    const u = new URL(url.startsWith('/') ? `https://24kbizcard.com${url}` : url);
    domain = u.hostname.replace(/^www\./, '');
    pathname = u.pathname.replace(/\/+$/, '');
    if (domain.includes('youtu.be')) youtube_id = u.pathname.replace(/^\//, '').split('/')[0] || '';
    else if (domain.includes('youtube.com')) {
      youtube_id = u.searchParams.get('v') || (u.pathname.match(/\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]+)/)?.[1] || '');
    }
  } catch {}

  let category = 'website';
  let badge_text = 'Primary Platform';
  let title = domain;
  let description = `Official Platform`;
  const handle = pathname.replace(/^\//, '').split('/')[0] || '';

  if (youtube_id) { category = 'youtube'; badge_text = 'YouTube Video'; title = 'Featured YouTube Video'; description = 'Watch inside profile'; }
  else if (/youtube\.com|youtu\.be/.test(domain)) { category = 'youtube'; badge_text = 'Connect'; title = 'YouTube'; description = handle || 'Official Channel'; }
  else if (/linkedin\.com/.test(domain)) { category = 'social'; badge_text = 'Connect'; title = 'LinkedIn'; description = 'Professional Profile'; }
  else if (/(^|\.)x\.com$|twitter\.com/.test(domain)) { category = 'social'; badge_text = 'Connect'; title = 'X (Twitter)'; description = handle ? `@${handle.replace(/^@/, '')}` : 'Official Profile'; }
  else if (/instagram\.com/.test(domain)) { category = 'social'; badge_text = 'Connect'; title = 'Instagram'; description = handle ? `@${handle.replace(/^@/, '')}` : 'Official Profile'; }
  else if (/tiktok\.com/.test(domain)) { category = 'social'; badge_text = 'Connect'; title = 'TikTok'; description = handle ? `@${handle.replace(/^@/, '')}` : 'Official Profile'; }
  else if (/facebook\.com|fb\.com/.test(domain)) { category = 'social'; badge_text = 'Connect'; title = 'Facebook'; description = /vfox/i.test(pathname) ? 'VFOX Island' : handle || 'Official Page'; }
  else if (/vfoxisland\.com/.test(domain)) { category = 'website'; badge_text = 'Primary Platform'; title = 'VFOX Island'; description = 'Official Platform'; }
  else if (/primeanswer/i.test(domain)) { category = 'website'; badge_text = 'Primary Platform'; title = 'Prime Answer'; description = 'Platform Access'; }
  else if (/amazon\.|amzn\.to/.test(domain)) { category = 'amazon'; badge_text = 'Amazon Store'; title = 'Amazon'; description = 'Featured Storefront'; }
  else if (/spotify\.|music\.apple\.|soundcloud\./.test(domain)) { category = 'music'; badge_text = 'Music Streaming'; title = 'Music Streaming'; description = domain; }
  else if (/stripe\.|checkout\.|shopify\.|calendly\./.test(domain) || /checkout|book/i.test(url)) { category = 'checkout'; badge_text = 'Checkout Page'; title = 'Direct Checkout'; description = domain; }
  else if (/paypal\.|cash\.app|venmo\./.test(domain) || /payment|pay/i.test(url)) { category = 'payment'; badge_text = 'Payment Link'; title = 'Direct Payment'; description = domain; }
  else if (/\.pdf|docs\.google\.|notion\./i.test(url)) { category = 'document'; badge_text = 'Document'; title = 'Featured Document'; description = domain; }
  else if (/ref=|affiliate/i.test(url)) { category = 'affiliate'; badge_text = 'Affiliate Link'; title = '24K Partner Link'; description = 'Earn $100 every 3 signups'; }

  return {
    url,
    domain,
    youtube_id,
    category,
    badge_text,
    title,
    description,
    preview_image: youtube_id ? `https://img.youtube.com/vi/${youtube_id}/hqdefault.jpg` : '',
    favicon_url: '',
  };
}

function buildTrackifySummary(store: any, ownerUserId?: string) {
  const events = ownerUserId
    ? store.trackify_events.filter((e: any) => e.owner_user_id === ownerUserId)
    : store.trackify_events;

  const counts: Record<string, number> = {};
  const byDay = new Map<string, { day: string; total: number; views: number; clicks: number; conversions: number }>();
  const devMap = new Map<string, number>();
  const refMap = new Map<string, number>();

  for (const ev of events) {
    counts[ev.event_type] = (counts[ev.event_type] || 0) + 1;
    const day = String(ev.created_at).slice(0, 10);
    const cur = byDay.get(day) || { day, total: 0, views: 0, clicks: 0, conversions: 0 };
    cur.total++;
    if (['profile_view', 'pixel_hit'].includes(ev.event_type)) cur.views++;
    if (['link_click', 'affiliate_click'].includes(ev.event_type)) cur.clicks++;
    if (['vcard_download', 'funnel_lead', 'affiliate_signup'].includes(ev.event_type)) cur.conversions++;
    byDay.set(day, cur);

    devMap.set(ev.device_type || 'Desktop', (devMap.get(ev.device_type || 'Desktop') || 0) + 1);
    const r = ev.referrer_url || 'Direct / NFC / QR';
    refMap.set(r, (refMap.get(r) || 0) + 1);
  }

  return {
    totalEvents: events.length,
    counts,
    dailySeries: Array.from(byDay.values()).sort((a, b) => a.day.localeCompare(b.day)),
    devices: Array.from(devMap.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    topReferrers: Array.from(refMap.entries()).map(([referrer, count]) => ({ referrer, count })).sort((a, b) => b.count - a.count),
    recentEvents: [...events].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50),
  };
}

export function buildStaticVcfBlobUrl(slug: string): string | null {
  const store = loadStore();
  const user = store.users.find((u: any) => u.slug.toLowerCase() === slug.toLowerCase());
  if (!user) return null;
  const v = store.vcards[user.id];
  const titleJoined = [v.title_line_1, v.title_line_2, v.title_line_3].filter(Boolean).join(' ');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${v.display_name}`,
    `N:${v.display_name};;;;`,
    v.company ? `ORG:${v.company}` : '',
    titleJoined ? `TITLE:${titleJoined}` : '',
    v.phone ? `TEL;TYPE=WORK,VOICE:${v.phone}` : '',
    v.email_public ? `EMAIL;TYPE=PREF,INTERNET:${v.email_public}` : '',
    v.website ? `URL:${v.website.startsWith('http') ? v.website : `https://${v.website}`}` : '',
    v.linkedin ? `X-SOCIALPROFILE;TYPE=linkedin:https://${v.linkedin.replace(/^https?:\/\//, '')}` : '',
    `NOTE:${(v.bio || '24K Biz Card').replace(/\r?\n/g, ' ')}`,
    'END:VCARD',
  ].filter(Boolean);
  const blob = new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' });
  return URL.createObjectURL(blob);
}

export async function handleStaticApi(url: string, options: RequestInit = {}): Promise<any> {
  const store = loadStore();
  const method = (options.method || 'GET').toUpperCase();
  const cleanPath = url.split('?')[0];
  let body: any = {};
  if (typeof options.body === 'string') {
    try { body = JSON.parse(options.body); } catch {}
  }

  // AUTH
  if (cleanPath === '/api/auth/login' && method === 'POST') {
    const user = store.users.find(
      (u: any) => u.email.toLowerCase() === String(body.email || '').trim().toLowerCase() && u.password === String(body.password || '')
    );
    if (!user) throw new Error('Invalid email or password.');
    localStorage.setItem(SESSION_KEY, user.id);
    const { password: _p, ...safe } = user;
    return { token: `static-${user.id}`, user: safe };
  }

  if (cleanPath === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !body.password || !body.full_name) throw new Error('Full name, email, and password are required.');
    if (store.users.some((u: any) => u.email.toLowerCase() === email)) throw new Error('Account already exists.');

    const refCodeIn = String(body.referral_code || '').trim().toUpperCase();
    const referrer = refCodeIn
      ? store.users.find((u: any) => u.referral_code.toUpperCase() === refCodeIn || u.slug.toLowerCase() === refCodeIn.toLowerCase())
      : null;

    const baseSlug = String(body.full_name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `member-${Date.now()}`;
    const slug = store.users.some((u: any) => u.slug === baseSlug) ? `${baseSlug}-${Math.floor(Math.random() * 90 + 10)}` : baseSlug;
    const newId = uid('usr');
    const newRef = `24K-${slug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8)}${Math.floor(Math.random() * 90 + 10)}`;

    const chosenBillingPlan = body.billing_plan === 'monthly' ? 'monthly' : 'one_time';
    const chosenPrice = chosenBillingPlan === 'monthly' ? 29 : 299;

    const newUser = {
      id: newId,
      email,
      password: String(body.password),
      role: 'member',
      slug,
      full_name: String(body.full_name).trim(),
      referral_code: newRef,
      referred_by_user_id: referrer?.id || null,
      billing_plan: chosenBillingPlan,
      subscription_status: 'active',
      subscription_price: chosenPrice,
      affiliate_balance: 0,
      affiliate_total_earned: 0,
      created_at: new Date().toISOString(),
    };
    store.users.push(newUser);
    store.vcards[newId] = {
      user_id: newId,
      template_id: body.template_id || 'obsidian-24k',
      display_name: newUser.full_name.toUpperCase(),
      title_line_1: String(body.title || 'FOUNDER · EXECUTIVE').toUpperCase(),
      title_line_2: '24K VERIFIED MEMBER',
      title_line_3: '',
      company: String(body.company || 'PRIVATE ENTERPRISE').toUpperCase(),
      tagline: '24K Luxury Digital Identity · Verified Partner',
      bio: `Official 24K Biz Card luxury hub for ${newUser.full_name}.`,
      phone: body.phone || '+1 301-555-2400',
      email_public: email,
      website: `${slug}.24kbizcard.com`,
      linkedin: `linkedin.com/in/${slug}`,
      instagram: `@${slug}`,
      location: 'Global',
      portrait_url: '/assets/coachg-portrait.jpg',
      avatar_url: '/assets/coachg-portrait.jpg',
      avatar_position: '50% 18%',
      badge_label: '24K Biz Card',
      accent_color: '#d4af37',
      qr_target_url: '',
      walkie_enabled: 1,
      walkie_channel_code: `CH-${newRef}`,
      walkie_status: 'online',
    };
    store.links.push({
      id: uid('lnk'),
      user_id: newId,
      position: 1,
      title: 'Get Your Own 24K Biz Card ($299 One-Time + 5-Tier Affiliate)',
      url: `/?ref=${newRef}`,
      category: 'affiliate',
      description: 'Activate your luxury digital VCard and earn $100 / $50 / $25 / $15 / $10 automatically every 3 signups across 5 tiers.',
      preview_image: '',
      favicon_url: '',
      domain: '24kbizcard.com',
      youtube_id: '',
      badge_text: '5-Tier Partner Link',
      clicks_count: 0,
    });
    store.funnels[newId] = {
      enabled: true,
      trigger_label: 'Take Private Qualification Quiz',
      trigger_sublabel: '60-sec interactive intake • Direct response',
      funnel_json: buildDefaultFunnel(newUser.full_name, body.company || '24K Partner', slug),
    };

    // 5-tier affiliate auto-payout every 3 signups ($100 / $50 / $25 / $15 / $10)
    let curRefId = referrer?.id || null;
    for (let tier = 1; tier <= 5 && curRefId; tier++) {
      store.affiliate_referrals.push({ id: uid('ar'), referrer_id: curRefId, referred_user_id: newId, tier, created_at: new Date().toISOString() });
      const cnt = store.affiliate_referrals.filter((r: any) => r.referrer_id === curRefId && r.tier === tier).length;
      if (cnt % 3 === 0) {
        const amt = STATIC_TIER_PAYOUTS[tier] ?? 10;
        store.affiliate_payouts.push({
          id: uid('ap'),
          user_id: curRefId,
          amount: amt,
          tier,
          trigger_signup_count: cnt,
          milestone_label:
            tier === 5
              ? `Tier 5 Org Tree Top Milestone (${cnt} signups → $${amt} Auto-Payout)`
              : `Tier ${tier} Milestone (${cnt} signups → $${amt} Auto-Payout)`,
          status: 'auto_credited',
          created_at: new Date().toISOString(),
        });
        const rUser = store.users.find((u: any) => u.id === curRefId);
        if (rUser) {
          rUser.affiliate_balance += amt;
          rUser.affiliate_total_earned += amt;
        }
      }
      curRefId = store.users.find((u: any) => u.id === curRefId)?.referred_by_user_id || null;
    }

    store.trackify_events.push({
      id: uid('te'),
      owner_user_id: referrer?.id || newId,
      affiliate_code: referrer?.referral_code || newRef,
      event_type: 'affiliate_signup',
      target_label: `New ${chosenBillingPlan === 'monthly' ? '$29/mo' : '$299 One-Time'} Member: ${newUser.full_name}`,
      target_url: `/u/${slug}`,
      referrer_url: document.referrer || 'Direct',
      ip_address: 'GitHub Pages Client',
      device_type: 'Browser',
      browser: 'Chrome',
      created_at: new Date().toISOString(),
    });

    saveStore(store);
    localStorage.setItem(SESSION_KEY, newId);
    const { password: _p, ...safe } = newUser;
    return { token: `static-${newId}`, user: safe };
  }

  if (cleanPath === '/api/auth/logout') {
    localStorage.removeItem(SESSION_KEY);
    return { ok: true };
  }

  if (cleanPath === '/api/auth/me') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    const { password: _p, ...safe } = user;
    return { user: safe };
  }

  // PUBLIC PROFILE
  const pubMatch = cleanPath.match(/^\/api\/public\/([^/]+)$/);
  if (pubMatch && method === 'GET') {
    const slug = decodeURIComponent(pubMatch[1]).toLowerCase();
    const user = store.users.find((u: any) => u.slug.toLowerCase() === slug);
    if (!user) throw new Error('24K profile not found');
    store.trackify_events.push({
      id: uid('te'),
      owner_user_id: user.id,
      affiliate_code: user.referral_code,
      event_type: 'profile_view',
      target_label: `Profile: ${user.full_name}`,
      target_url: `/u/${user.slug}`,
      referrer_url: document.referrer || 'Direct',
      ip_address: 'Public Visitor',
      device_type: /mobile|iphone|android/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop',
      browser: 'Browser',
      created_at: new Date().toISOString(),
    });
    saveStore(store);
    const { password: _p, ...safeUser } = user;
    return {
      user: safeUser,
      vcard: store.vcards[user.id],
      links: store.links.filter((l: any) => l.user_id === user.id).sort((a: any, b: any) => a.position - b.position),
      funnel: store.funnels[user.id] || { enabled: false },
    };
  }

  // PUBLIC FUNNEL LEAD
  const leadMatch = cleanPath.match(/^\/api\/public\/([^/]+)\/funnel\/lead$/);
  if (leadMatch && method === 'POST') {
    const slug = decodeURIComponent(leadMatch[1]).toLowerCase();
    const owner = store.users.find((u: any) => u.slug.toLowerCase() === slug);
    if (!owner) throw new Error('Profile not found');
    const fields = body.fields || body;
    const lead = {
      id: uid('lead'),
      owner_user_id: owner.id,
      funnel_slug: body.funnelSlug || `${slug}-vip-funnel`,
      name: fields.name || 'VIP Prospect',
      email: fields.email || '',
      phone: fields.phone || '',
      answers: body.answers || {},
      score: 94,
      status: 'new',
      utm_source: body.utm?.utm_source || '24k_profile',
      utm_campaign: body.utm?.utm_campaign || '',
      ref_code: owner.referral_code,
      ip_address: 'Public Visitor',
      created_at: new Date().toISOString(),
    };
    store.leads.unshift(lead);
    store.trackify_events.push({
      id: uid('te'),
      owner_user_id: owner.id,
      affiliate_code: owner.referral_code,
      event_type: 'funnel_lead',
      target_label: `Quiz Lead: ${lead.name}`,
      target_url: `/u/${slug}`,
      referrer_url: document.referrer || 'Direct',
      ip_address: 'Public Visitor',
      device_type: 'Browser',
      browser: 'Chrome',
      created_at: new Date().toISOString(),
    });
    saveStore(store);
    return { ok: true, id: lead.id, score: lead.score };
  }

  // PUBLIC LINK CLICK
  const clickMatch = cleanPath.match(/^\/api\/public\/([^/]+)\/link\/([^/]+)\/click$/);
  if (clickMatch && method === 'POST') {
    const link = store.links.find((l: any) => l.id === clickMatch[2]);
    if (link) {
      link.clicks_count = (link.clicks_count || 0) + 1;
      store.trackify_events.push({
        id: uid('te'),
        owner_user_id: link.user_id,
        affiliate_code: store.users.find((u: any) => u.id === link.user_id)?.referral_code || '',
        event_type: link.category === 'affiliate' ? 'affiliate_click' : 'link_click',
        target_label: link.title,
        target_url: link.url,
        referrer_url: document.referrer || 'Direct',
        ip_address: 'Public Visitor',
        device_type: 'Browser',
        browser: 'Chrome',
        created_at: new Date().toISOString(),
      });
      saveStore(store);
    }
    return { ok: true };
  }

  // WORKSPACE
  if (cleanPath === '/api/me/workspace') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    const { password: _p, ...safe } = user;
    return {
      user: safe,
      vcard: store.vcards[user.id],
      links: store.links.filter((l: any) => l.user_id === user.id).sort((a: any, b: any) => a.position - b.position),
      funnel: store.funnels[user.id],
      leads: store.leads.filter((l: any) => l.owner_user_id === user.id),
    };
  }

  if (cleanPath === '/api/me/vcard' && method === 'PUT') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    store.vcards[user.id] = { ...store.vcards[user.id], ...body };
    saveStore(store);
    return { vcard: store.vcards[user.id] };
  }

  if (cleanPath === '/api/me/portrait' && method === 'POST') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    const form = options.body as FormData;
    const file = form?.get('portrait') as File | null;
    if (!file) throw new Error('No image selected');
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(file);
    });
    store.vcards[user.id].portrait_url = dataUrl;
    saveStore(store);
    return { portrait_url: dataUrl };
  }

  if (cleanPath === '/api/me/avatar' && method === 'POST') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    const form = options.body as FormData;
    const file = form?.get('avatar') as File | null;
    if (!file) throw new Error('No image selected');
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Read failed'));
      reader.readAsDataURL(file);
    });
    store.vcards[user.id].avatar_url = dataUrl;
    saveStore(store);
    return { avatar_url: dataUrl };
  }

  if (cleanPath === '/api/preview' && method === 'POST') {
    return { preview: classifyStaticUrl(String(body.url || '')) };
  }

  if (cleanPath === '/api/me/links' && method === 'POST') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    const preview = classifyStaticUrl(String(body.url || ''));
    const myLinks = store.links.filter((l: any) => l.user_id === user.id);
    let pos = Number(body.position);
    if (!pos || pos < 1 || pos > 10) {
      const used = new Set(myLinks.map((l: any) => Number(l.position)));
      pos = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((p) => !used.has(p)) || 0;
    }
    const existingIdx = store.links.findIndex((l: any) => l.user_id === user.id && l.position === pos);
    if (existingIdx < 0 && myLinks.length >= 10) {
      throw new Error('Maximum of 10 luxury links allowed per profile. Edit or remove an existing link first.');
    }
    if (!pos) pos = 1;
    const linkObj = {
      id: existingIdx >= 0 ? store.links[existingIdx].id : uid('lnk'),
      user_id: user.id,
      position: pos,
      title: body.title || preview.title,
      url: preview.url,
      category: body.category || preview.category,
      description: body.description || preview.description,
      preview_image: preview.preview_image,
      favicon_url: preview.favicon_url,
      domain: preview.domain,
      youtube_id: preview.youtube_id,
      badge_text: body.badge_text || preview.badge_text,
      clicks_count: existingIdx >= 0 ? store.links[existingIdx].clicks_count : 0,
    };
    if (existingIdx >= 0) store.links[existingIdx] = linkObj;
    else store.links.push(linkObj);
    saveStore(store);
    return { links: store.links.filter((l: any) => l.user_id === user.id).sort((a: any, b: any) => a.position - b.position) };
  }

  const delLinkMatch = cleanPath.match(/^\/api\/me\/links\/([^/]+)$/);
  if (delLinkMatch && method === 'DELETE') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    store.links = store.links.filter((l: any) => !(l.id === delLinkMatch[1] && l.user_id === user.id));
    saveStore(store);
    return { links: store.links.filter((l: any) => l.user_id === user.id).sort((a: any, b: any) => a.position - b.position) };
  }

  if (cleanPath === '/api/me/funnel' && method === 'PUT') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    store.funnels[user.id] = { ...store.funnels[user.id], ...body };
    saveStore(store);
    return { funnel: store.funnels[user.id] };
  }

  const patchLeadMatch = cleanPath.match(/^\/api\/me\/leads\/([^/]+)$/);
  if (patchLeadMatch && method === 'PATCH') {
    const lead = store.leads.find((l: any) => l.id === patchLeadMatch[1]);
    if (lead && body.status) lead.status = body.status;
    saveStore(store);
    return { ok: true };
  }

  // TRACKIFY & AFFILIATE
  if (cleanPath === '/api/me/trackify') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    return buildTrackifySummary(store, user.id);
  }

  if (cleanPath === '/api/me/affiliate') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    const myRefs = store.affiliate_referrals.filter((r: any) => r.referrer_id === user.id);
    const tierBreakdown = [1, 2, 3, 4, 5].map((tier) => {
      const refs = myRefs.filter((r: any) => r.tier === tier);
      const payoutPer3 = STATIC_TIER_PAYOUTS[tier] ?? 10;
      return {
        tier,
        label: STATIC_TIER_LABELS[tier],
        payoutPer3,
        signups: refs.length,
        payoutsEarned: Math.floor(refs.length / 3) * payoutPer3,
        progressTowardNext100: refs.length % 3,
        neededForNext100: 3 - (refs.length % 3),
        members: refs,
      };
    });
    const payouts = store.affiliate_payouts.filter((p: any) => p.user_id === user.id);
    const affClicks = store.trackify_events.filter((e: any) => e.affiliate_code === user.referral_code && e.event_type === 'affiliate_click').length;
    return {
      referral_code: user.referral_code,
      referral_url: `/?ref=${user.referral_code}`,
      affiliate_balance: user.affiliate_balance,
      affiliate_total_earned: user.affiliate_total_earned,
      total_network_signups: myRefs.length,
      direct_tier1_signups: tierBreakdown[0].signups,
      progress_to_next_100: tierBreakdown[0].progressTowardNext100,
      affiliate_clicks: affClicks,
      tierBreakdown,
      payouts,
    };
  }

  // WALKIE-TALKIE
  if (cleanPath === '/api/walkie/channels') {
    return {
      channels: [
        { slug: 'global-24k', name: '24K Global Members Radio', code: 'CH-24K-GLOBAL', status: 'online' },
        ...store.users.map((u: any) => ({
          slug: u.slug,
          name: `${store.vcards[u.id]?.display_name || u.full_name} Direct Line`,
          code: store.vcards[u.id]?.walkie_channel_code || `CH-${u.slug.toUpperCase()}`,
          status: store.vcards[u.id]?.walkie_status || 'online',
          portrait_url: assetUrl(store.vcards[u.id]?.portrait_url || '/assets/coachg-portrait.jpg'),
        })),
      ],
    };
  }

  const walkieHistMatch = cleanPath.match(/^\/api\/walkie\/([^/]+)\/history$/);
  if (walkieHistMatch) {
    const ch = decodeURIComponent(walkieHistMatch[1]).toLowerCase();
    return {
      channel: ch,
      presence: { channelSlug: ch, onlineCount: 2, listeners: [] },
      messages: store.walkie_messages.filter((m: any) => m.channel_slug === ch).slice(-40),
    };
  }

  const walkieTxMatch = cleanPath.match(/^\/api\/walkie\/([^/]+)\/transmit$/);
  if (walkieTxMatch && method === 'POST') {
    const ch = decodeURIComponent(walkieTxMatch[1]).toLowerCase();
    const curUser = getCurrentUser(store);
    const owner = store.users.find((u: any) => u.slug.toLowerCase() === ch);
    const role = curUser && (curUser.slug === ch || curUser.role === 'admin') ? 'owner' : 'public';
    const cleanEmail = String(body.sender_email || curUser?.email || '').trim().toLowerCase();
    if (role === 'public' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address so you receive reply notifications.');
    }

    let replyToId = String(body.reply_to_id || '').trim();
    let replyToName = String(body.reply_to_name || '').trim();
    let replyToEmail = String(body.reply_to_email || '').trim().toLowerCase();
    if (role === 'owner' && !replyToEmail) {
      const latestGuest = [...store.walkie_messages]
        .reverse()
        .find((m: any) => m.channel_slug === ch && m.sender_role !== 'owner' && m.sender_email);
      if (latestGuest) {
        replyToId = latestGuest.id;
        replyToName = latestGuest.sender_name;
        replyToEmail = latestGuest.sender_email;
      }
    }

    const msg = {
      id: uid('wm'),
      channel_slug: ch,
      sender_name: body.sender_name || curUser?.full_name || 'VIP Visitor',
      sender_email: cleanEmail,
      sender_role: role,
      reply_to_id: replyToId,
      reply_to_name: replyToName,
      reply_to_email: replyToEmail,
      audio_data: body.audio_data || '',
      audio_url: '',
      text_note: body.text_note || '',
      duration_ms: Number(body.duration_ms) || 0,
      created_at: new Date().toISOString(),
    };
    store.walkie_messages.push(msg);

    let emailNotified: any = null;
    if (!Array.isArray(store.walkie_email_notifications)) store.walkie_email_notifications = [];
    const isVoice = Boolean(msg.audio_data);
    if (owner && role !== 'owner') {
      const notif = {
        id: uid('wn'),
        owner_user_id: owner.id,
        walkie_message_id: msg.id,
        recipient_email: owner.email,
        sender_name: msg.sender_name,
        subject: isVoice
          ? `🔊 New 24K Walkie-Talkie Voice Note from ${msg.sender_name}`
          : `📡 New 24K Walkie-Talkie Dispatch from ${msg.sender_name}`,
        has_voice_attachment: isVoice ? 1 : 0,
        audio_url: msg.audio_data || '',
        delivery_status: 'queued_smtp_setup',
        delivery_detail: 'Logged in static mode. Live Node server sends SMTP email with voice attachment.',
        created_at: msg.created_at,
      };
      store.walkie_email_notifications.unshift(notif);
      emailNotified = { recipient: owner.email, status: notif.delivery_status, hasVoiceAttachment: isVoice };
    } else if (owner && role === 'owner' && replyToEmail) {
      const notif = {
        id: uid('wn'),
        owner_user_id: owner.id,
        walkie_message_id: msg.id,
        recipient_email: replyToEmail,
        sender_name: msg.sender_name,
        subject: isVoice
          ? `🔊 ${owner.full_name} replied with a Voice Note`
          : `📡 ${owner.full_name} replied to your Walkie-Talkie message`,
        has_voice_attachment: isVoice ? 1 : 0,
        audio_url: msg.audio_data || '',
        delivery_status: 'queued_smtp_setup',
        delivery_detail: 'Logged in static mode. Live Node server sends SMTP reply email with voice attachment.',
        created_at: msg.created_at,
      };
      store.walkie_email_notifications.unshift(notif);
      emailNotified = { recipient: replyToEmail, status: notif.delivery_status, hasVoiceAttachment: isVoice };
    }

    saveStore(store);
    try {
      const bc = new BroadcastChannel(`24k-walkie-${ch}`);
      bc.postMessage({ type: 'transmission', payload: msg });
      bc.close();
    } catch {}
    return { message: msg, email_notified: emailNotified };
  }

  if (cleanPath === '/api/me/walkie-notifications') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    return {
      smtp_configured: Boolean(store.settings?.smtp_host && store.settings?.smtp_user),
      account_email: user.email,
      notifications: (store.walkie_email_notifications || []).filter((n: any) => n.owner_user_id === user.id),
    };
  }

  if (cleanPath === '/api/admin/test-email' && method === 'POST') {
    return { ok: true, messageId: 'static-preview-ok' };
  }

  // CONCIERGE ($3,997/MO DONE-FOR-YOU)
  if (cleanPath === '/api/concierge/request' && method === 'POST') {
    if (!body.full_name || !body.email) throw new Error('Primary contact name and email are required.');
    const reqObj = {
      id: uid('dfy'),
      account_type: body.account_type || 'business',
      seats_count: body.seats_count || '2–5 Team Cards',
      full_name: String(body.full_name).trim(),
      email: String(body.email).trim(),
      phone: String(body.phone || '').trim(),
      organization: String(body.organization || '').trim(),
      website: String(body.website || '').trim(),
      preferred_template: body.preferred_template || 'obsidian-24k',
      links_to_include: String(body.links_to_include || '').trim(),
      brand_assets_url: String(body.brand_assets_url || '').trim(),
      funnel_goals: String(body.funnel_goals || '').trim(),
      ref_code: String(body.ref_code || '').trim(),
      monthly_price: 3997,
      status: 'new',
      created_at: new Date().toISOString(),
    };
    if (!Array.isArray(store.concierge_requests)) store.concierge_requests = [];
    store.concierge_requests.unshift(reqObj);
    store.trackify_events.push({
      id: uid('te'),
      owner_user_id: null,
      affiliate_code: reqObj.ref_code,
      event_type: 'concierge_inquiry',
      target_label: `$3,997/mo DFY Concierge: ${reqObj.organization || reqObj.full_name}`,
      target_url: '/#concierge',
      referrer_url: document.referrer || 'Direct',
      ip_address: 'Public Visitor',
      device_type: 'Browser',
      browser: 'Chrome',
      created_at: new Date().toISOString(),
    });
    saveStore(store);
    return { ok: true, id: reqObj.id };
  }

  const patchConcierge = cleanPath.match(/^\/api\/admin\/concierge\/([^/]+)$/);
  if (patchConcierge && method === 'PATCH') {
    const item = (store.concierge_requests || []).find((c: any) => c.id === patchConcierge[1]);
    if (item && body.status) item.status = body.status;
    saveStore(store);
    return { ok: true };
  }

  // ADMIN OVERVIEW
  if (cleanPath === '/api/admin/overview') {
    const user = getCurrentUser(store);
    if (!user || user.role !== 'admin') throw new Error('Admin privileges required');
    const usersList = store.users.map((u: any) => ({
      ...u,
      template_id: store.vcards[u.id]?.template_id || 'obsidian-24k',
      company: store.vcards[u.id]?.company || '',
      tier1_signups: store.affiliate_referrals.filter((r: any) => r.referrer_id === u.id && r.tier === 1).length,
      total_downline: store.affiliate_referrals.filter((r: any) => r.referrer_id === u.id).length,
      leads_count: store.leads.filter((l: any) => l.owner_user_id === u.id).length,
    }));
    const trackify = buildTrackifySummary(store);
    return {
      kpis: {
        totalUsers: usersList.length,
        activeSubscribers: usersList.length,
        mrr: usersList.reduce((sum: number, u: any) => sum + Number(u.subscription_price || 299), 0),
        totalPayouts: store.affiliate_payouts.reduce((s: number, p: any) => s + Number(p.amount), 0),
        totalLeads: store.leads.length,
        totalTrackifyEvents: trackify.totalEvents,
      },
      users: usersList,
      payouts: store.affiliate_payouts,
      leads: store.leads,
      conciergeRequests: store.concierge_requests || [],
      trackify,
      settings: store.settings,
    };
  }

  if (cleanPath === '/api/admin/settings' && method === 'PUT') {
    store.settings = { ...store.settings, ...body };
    saveStore(store);
    return { ok: true };
  }

  // ANTIGRAVITY AGENT (Full Studio Tool Engine on GitHub Pages — handles multi-link updates, bio/VCard edits, templates, quizzes, walkie-talkie & optional BYO Gemini API key)
  if (cleanPath === '/api/agent/chat' && method === 'POST') {
    const user = getCurrentUser(store);
    if (!user) throw new Error('Authentication required');
    const rawMsg = String(body.message || '').trim();
    const msg = rawMsg.toLowerCase();
    const vcard = store.vcards[user.id];
    const funnel = store.funnels[user.id];
    const toolActions: any[] = [];
    const summaries: string[] = [];
    let mutated = false;

    // 1. Detect pasted URLs -> bulk replace or add profile links cleanly!
    const urlMatches = rawMsg.match(/https?:\/\/[^\s,]+/gi) || [];
    if (urlMatches.length > 0) {
      const cleanedUrls = Array.from(new Set(urlMatches.map((u) => u.replace(/[).,;]+$/, ''))));
      const isReplaceAll = cleanedUrls.length >= 2 || /replace|update all|set all|my links to/i.test(rawMsg);
      if (isReplaceAll) {
        store.links = store.links.filter((l: any) => l.user_id !== user.id);
        cleanedUrls.slice(0, 10).forEach((u, idx) => {
          const p = classifyStaticUrl(u);
          store.links.push({
            id: uid('lnk'),
            user_id: user.id,
            position: idx + 1,
            title: p.title,
            url: p.url,
            category: p.category,
            description: p.description,
            preview_image: p.preview_image,
            favicon_url: p.favicon_url,
            domain: p.domain,
            youtube_id: p.youtube_id,
            badge_text: p.badge_text,
            clicks_count: 0,
          });
        });
        toolActions.push({ name: 'replace_all_profile_links', args: { count: Math.min(10, cleanedUrls.length) }, result: { ok: true } });
        summaries.push(`Updated all **${Math.min(10, cleanedUrls.length)} public profile links** cleanly (with normalized URLs and brand icons).`);
      } else {
        const p = classifyStaticUrl(cleanedUrls[0]);
        const myLinks = store.links.filter((l: any) => l.user_id === user.id);
        const slotMatch = rawMsg.match(/slot\s*#?(\d+)/i);
        const pos = slotMatch ? Math.max(1, Math.min(10, Number(slotMatch[1]))) : Math.min(10, myLinks.length + 1);
        const existingIdx = store.links.findIndex((l: any) => l.user_id === user.id && l.position === pos);
        const obj = { id: existingIdx >= 0 ? store.links[existingIdx].id : uid('lnk'), user_id: user.id, position: pos, ...p, clicks_count: 0 };
        if (existingIdx >= 0) store.links[existingIdx] = obj;
        else store.links.push(obj);
        toolActions.push({ name: 'upsert_profile_link', args: { position: pos, url: p.url }, result: { ok: true } });
        summaries.push(`Saved **${p.title}** (\`${p.url}\`) to link slot **#${pos}**.`);
      }
      mutated = true;
    }

    // 2. Detect Bio / Tagline / Name / Company / Phone / Website edits
    const bioMatch = rawMsg.match(/(?:bio\s*(?:\)|:|-|to)\s*)([^\n]+(?:\n(?!https?:\/\/)[^\n]+)*)/i);
    if (bioMatch && bioMatch[1].trim().length > 6) {
      const nextBio = bioMatch[1].replace(/^[-:\s]+/, '').trim();
      vcard.bio = nextBio;
      toolActions.push({ name: 'update_vcard', args: { bio: nextBio }, result: { ok: true } });
      summaries.push(`Updated your public **bio** to: *"${nextBio}"*`);
      mutated = true;
    }

    const nameMatch = rawMsg.match(/(?:change|set|update)\s+(?:my\s+)?(?:display\s+)?name\s+to\s+["']?([^"'\n.]+)["']?/i);
    if (nameMatch) {
      vcard.display_name = nameMatch[1].trim().toUpperCase();
      toolActions.push({ name: 'update_vcard', args: { display_name: vcard.display_name }, result: { ok: true } });
      summaries.push(`Updated your VCard name to **${vcard.display_name}**.`);
      mutated = true;
    }

    const companyMatch = rawMsg.match(/(?:change|set|update)\s+(?:my\s+)?company\s+to\s+["']?([^"'\n.]+)["']?/i);
    if (companyMatch) {
      vcard.company = companyMatch[1].trim().toUpperCase();
      toolActions.push({ name: 'update_vcard', args: { company: vcard.company }, result: { ok: true } });
      summaries.push(`Updated your company to **${vcard.company}**.`);
      mutated = true;
    }

    const taglineMatch = rawMsg.match(/(?:change|set|update)\s+(?:my\s+)?tagline\s+to\s+["']?([^"'\n]+)["']?/i);
    if (taglineMatch) {
      vcard.tagline = taglineMatch[1].trim();
      toolActions.push({ name: 'update_vcard', args: { tagline: vcard.tagline }, result: { ok: true } });
      summaries.push(`Updated your executive tagline to **${vcard.tagline}**.`);
      mutated = true;
    }

    const phoneMatch = rawMsg.match(/(?:change|set|update)\s+(?:my\s+)?phone\s+to\s+([+\d\s().-]{7,20})/i);
    if (phoneMatch) {
      vcard.phone = phoneMatch[1].trim();
      toolActions.push({ name: 'update_vcard', args: { phone: vcard.phone }, result: { ok: true } });
      summaries.push(`Updated your VCard phone number to **${vcard.phone}**.`);
      mutated = true;
    }

    // 3. Template Switching
    if (msg.includes('emerald')) {
      vcard.template_id = 'royal-emerald';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'royal-emerald' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Sovereign Emerald Vault** (`royal-emerald`).');
      mutated = true;
    } else if (msg.includes('champagne') || msg.includes('silk')) {
      vcard.template_id = 'champagne-atelier';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'champagne-atelier' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Champagne Silk Atelier** (`champagne-atelier`).');
      mutated = true;
    } else if (msg.includes('crimson') || msg.includes('monarch')) {
      vcard.template_id = 'crimson-monarch';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'crimson-monarch' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Monarch Noir & Crimson** (`crimson-monarch`).');
      mutated = true;
    } else if (msg.includes('sapphire') || msg.includes('cobalt') || msg.includes('blue')) {
      vcard.template_id = 'sapphire-sovereign';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'sapphire-sovereign' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Midnight Sapphire Sovereign** (`sapphire-sovereign`).');
      mutated = true;
    } else if (msg.includes('amethyst') || msg.includes('purple') || msg.includes('violet') || msg.includes('plum')) {
      vcard.template_id = 'amethyst-royale';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'amethyst-royale' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Imperial Amethyst Velvet** (`amethyst-royale`).');
      mutated = true;
    } else if (msg.includes('rose gold') || msg.includes('rosegold') || msg.includes('blush') || msg.includes('couture')) {
      vcard.template_id = 'rosegold-blush';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'rosegold-blush' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Rose Gold Silk Couture** (`rosegold-blush`).');
      mutated = true;
    } else if (msg.includes('bronze') || msg.includes('copper') || msg.includes('espresso')) {
      vcard.template_id = 'bronze-imperial';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'bronze-imperial' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Burnished Copper & Obsidian** (`bronze-imperial`).');
      mutated = true;
    } else if (msg.includes('arctic') || msg.includes('pearl') || msg.includes('white gold') || msg.includes('frost')) {
      vcard.template_id = 'arctic-pearl';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'arctic-pearl' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Arctic Frost & White Gold** (`arctic-pearl`).');
      mutated = true;
    } else if (msg.includes('titanium') || msg.includes('platinum')) {
      vcard.template_id = 'titanium-glass';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'titanium-glass' }, result: { ok: true } });
      summaries.push('Switched VCard & public profile to **Platinum Frosted Prism** (`titanium-glass`).');
      mutated = true;
    } else if (msg.includes('obsidian')) {
      vcard.template_id = 'obsidian-24k';
      toolActions.push({ name: 'update_vcard', args: { template_id: 'obsidian-24k' }, result: { ok: true } });
      summaries.push('Restored VCard & public profile to **24K Obsidian Executive** (`obsidian-24k`).');
      mutated = true;
    }

    // 4. Smart Quiz Funnel & Walkie-Talkie Controls
    if (msg.includes('turn off') && (msg.includes('quiz') || msg.includes('funnel'))) {
      funnel.enabled = false;
      toolActions.push({ name: 'update_smart_funnel', args: { enabled: false }, result: { ok: true } });
      summaries.push('Toggled your **OpenFunnel Smart Quiz Popup OFF** on your public profile.');
      mutated = true;
    } else if ((msg.includes('quiz') || msg.includes('funnel')) && (msg.includes('turn on') || msg.includes('rewrite') || msg.includes('real estate') || msg.includes('investor'))) {
      funnel.enabled = true;
      if (msg.includes('real estate') || msg.includes('investor')) {
        funnel.trigger_label = 'VIP Real Estate & Capital Quiz';
        funnel.funnel_json.steps[0].headline = 'What type of real estate or capital mandate are you seeking?';
      }
      toolActions.push({ name: 'update_smart_funnel', args: { enabled: true, trigger_label: funnel.trigger_label }, result: { ok: true } });
      summaries.push(`Updated **OpenFunnel Smart Quiz** (**${funnel.trigger_label}**) and set visibility **ON**.`);
      mutated = true;
    }

    if (msg.includes('walkie') && (msg.includes('turn off') || msg.includes('disable'))) {
      vcard.walkie_enabled = 0;
      toolActions.push({ name: 'update_vcard', args: { walkie_enabled: false }, result: { ok: true } });
      summaries.push('Toggled **2-Way Walkie-Talkie OFF** on your public profile.');
      mutated = true;
    } else if (msg.includes('walkie') && (msg.includes('turn on') || msg.includes('enable'))) {
      vcard.walkie_enabled = 1;
      toolActions.push({ name: 'update_vcard', args: { walkie_enabled: true }, result: { ok: true } });
      summaries.push('Toggled **2-Way Walkie-Talkie ON** on your public profile.');
      mutated = true;
    }

    if (msg.includes('badge')) {
      vcard.badge_label = '24K Sovereign Partner';
      toolActions.push({ name: 'update_vcard', args: { badge_label: '24K Sovereign Partner' }, result: { ok: true } });
      summaries.push('Updated your VCard badge label to **24K Sovereign Partner**.');
      mutated = true;
    }

    let reply = '';
    if (mutated) {
      saveStore(store);
      reply = `### Live Changes Applied\n${summaries.map((s) => `- ${s}`).join('\n')}\n\nYour VCard Studio and public profile \`/u/${user.slug}\` have been updated live.`;
    } else {
      const tr = buildTrackifySummary(store, user.id);
      const myLeads = store.leads.filter((l: any) => l.owner_user_id === user.id).length;
      const myLinksCount = store.links.filter((l: any) => l.user_id === user.id).length;
      toolActions.push({ name: 'get_workspace_snapshot', args: {}, result: { ok: true } });
      reply = `### 24K Studio Snapshot for ${user.full_name}\n- **Active Template**: \`${vcard.template_id}\`\n- **Published Links**: **${myLinksCount}** live links\n- **Trackify Telemetry**: **${tr.totalEvents}** tracked events\n- **OpenFunnel Leads**: **${myLeads}** captured leads (Quiz is **${funnel.enabled ? 'ON' : 'OFF'}**)\n- **5-Tier Affiliate Earned**: **$${user.affiliate_total_earned}** (Code: \`${user.referral_code}\`)\n\nYou can paste a list of links, say *"Update bio: ..."*, switch between all 5 templates, or toggle your Quiz Funnel & Walkie-Talkie right here.`;
    }

    return { reply, interactionId: null, model: 'gemini-4-hydrogen (studio)', toolActions, mutated };
  }

  return { ok: true };
}
