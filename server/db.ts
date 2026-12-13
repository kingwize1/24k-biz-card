import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, '24k-biz-card.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      slug TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      referral_code TEXT UNIQUE NOT NULL,
      referred_by_user_id TEXT,
      subscription_status TEXT NOT NULL DEFAULT 'active',
      subscription_price REAL NOT NULL DEFAULT 299,
      affiliate_balance REAL NOT NULL DEFAULT 0,
      affiliate_total_earned REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (referred_by_user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS vcards (
      user_id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL DEFAULT 'obsidian-24k',
      display_name TEXT NOT NULL,
      title_line_1 TEXT NOT NULL DEFAULT '',
      title_line_2 TEXT NOT NULL DEFAULT '',
      title_line_3 TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      tagline TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email_public TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      linkedin TEXT NOT NULL DEFAULT '',
      instagram TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      portrait_url TEXT NOT NULL DEFAULT '/assets/coachg-portrait.jpg',
      badge_label TEXT NOT NULL DEFAULT '24K Biz Card',
      accent_color TEXT NOT NULL DEFAULT '#d4af37',
      qr_target_url TEXT NOT NULL DEFAULT '',
      walkie_enabled INTEGER NOT NULL DEFAULT 1,
      walkie_channel_code TEXT NOT NULL DEFAULT '24K-VIP',
      walkie_status TEXT NOT NULL DEFAULT 'online',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS profile_links (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'website',
      description TEXT NOT NULL DEFAULT '',
      preview_image TEXT NOT NULL DEFAULT '',
      favicon_url TEXT NOT NULL DEFAULT '',
      domain TEXT NOT NULL DEFAULT '',
      youtube_id TEXT NOT NULL DEFAULT '',
      badge_text TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      clicks_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS smart_funnels (
      user_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      trigger_label TEXT NOT NULL DEFAULT 'Take Private Qualification Quiz',
      trigger_sublabel TEXT NOT NULL DEFAULT '60-sec interactive assessment • Instant concierge response',
      funnel_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS funnel_leads (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      funnel_slug TEXT NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      answers_json TEXT NOT NULL DEFAULT '{}',
      score INTEGER NOT NULL DEFAULT 85,
      status TEXT NOT NULL DEFAULT 'new',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      ref_code TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS affiliate_referrals (
      id TEXT PRIMARY KEY,
      referrer_id TEXT NOT NULL,
      referred_user_id TEXT NOT NULL,
      tier INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (referred_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS affiliate_payouts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 100,
      tier INTEGER NOT NULL DEFAULT 1,
      trigger_signup_count INTEGER NOT NULL DEFAULT 3,
      milestone_label TEXT NOT NULL DEFAULT '3-Signup $100 Auto-Payout',
      status TEXT NOT NULL DEFAULT 'auto_credited',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trackify_events (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT,
      affiliate_code TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL,
      target_label TEXT NOT NULL DEFAULT '',
      target_url TEXT NOT NULL DEFAULT '',
      referrer_url TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      device_type TEXT NOT NULL DEFAULT 'Desktop',
      browser TEXT NOT NULL DEFAULT 'Chrome',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS walkie_messages (
      id TEXT PRIMARY KEY,
      channel_slug TEXT NOT NULL,
      owner_user_id TEXT,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL DEFAULT 'public',
      sender_user_id TEXT,
      audio_data TEXT NOT NULL DEFAULT '',
      text_note TEXT NOT NULL DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_trackify_owner ON trackify_events(owner_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_trackify_aff ON trackify_events(affiliate_code, created_at);
    CREATE INDEX IF NOT EXISTS idx_leads_owner ON funnel_leads(owner_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_aff_ref ON affiliate_referrals(referrer_id, tier);
    CREATE INDEX IF NOT EXISTS idx_walkie_chan ON walkie_messages(channel_slug, created_at);
  `);

  seedPlatformDefaults();
}

export function buildDefaultFunnelJson(ownerName: string, company: string, slug: string) {
  return {
    id: `${slug}-vip-funnel`,
    slug: `${slug}-vip-funnel`,
    title: `${ownerName} Private Qualification`,
    theme: {
      primary: '#d4af37',
      background: '#0d0c0a',
      surface: '#171512',
      ink: '#f8f5ef',
      mode: 'dark',
      radius: 'lg',
      buttonStyle: 'glow',
    },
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
          { id: 'tier_24k', label: '24K Biz Card Member / Affiliate ($299/mo)', icon: '💳' },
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

/**
 * Core 5-Tier Affiliate Attribution & Auto-Payout Engine:
 * - Walks up to 5 levels of referrers from `directReferrerId`
 * - Records every referral across Tiers 1..5 in `affiliate_referrals`
 * - Whenever a referrer hits a multiple of 3 signups (3, 6, 9, 12...) on their referral link (Tier 1)
 *   OR any tier reaches a 3-signup milestone, automatically generates $100 payout!
 */
export function processAffiliateSignup(newUserId: string, directReferrerId: string | null) {
  if (!directReferrerId) return { tiersCredited: [], payoutsTriggered: [] };

  const tiersCredited: Array<{ referrerId: string; tier: number }> = [];
  const payoutsTriggered: Array<{ referrerId: string; tier: number; amount: number; count: number }> = [];

  let currentReferrerId: string | null = directReferrerId;
  const visited = new Set<string>([newUserId]);

  for (let tier = 1; tier <= 5; tier++) {
    if (!currentReferrerId || visited.has(currentReferrerId)) break;
    visited.add(currentReferrerId);

    const refUser = db
      .prepare('SELECT id, referred_by_user_id, referral_code FROM users WHERE id = ?')
      .get(currentReferrerId) as { id: string; referred_by_user_id: string | null; referral_code: string } | undefined;

    if (!refUser) break;

    // Insert referral record for this tier
    db.prepare(
      'INSERT INTO affiliate_referrals (id, referrer_id, referred_user_id, tier) VALUES (?, ?, ?, ?)'
    ).run(uuidv4(), refUser.id, newUserId, tier);

    tiersCredited.push({ referrerId: refUser.id, tier });

    // Count total signups for this affiliate at this tier (every 3 signups automatically generates $100!)
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM affiliate_referrals WHERE referrer_id = ? AND tier = ?')
      .get(refUser.id, tier) as { cnt: number };

    const count = Number(row?.cnt || 0);
    if (count > 0 && count % 3 === 0) {
      const amount = 100;
      const label =
        tier === 1
          ? `Tier 1 Direct Link Milestone (${count} signups → $100 Auto-Payout)`
          : `Tier ${tier} Network Milestone (${count} signups → $100 Auto-Payout)`;

      db.prepare(
        `INSERT INTO affiliate_payouts (id, user_id, amount, tier, trigger_signup_count, milestone_label, status)
         VALUES (?, ?, ?, ?, ?, ?, 'auto_credited')`
      ).run(uuidv4(), refUser.id, amount, tier, count, label);

      db.prepare(
        `UPDATE users
         SET affiliate_balance = affiliate_balance + ?,
             affiliate_total_earned = affiliate_total_earned + ?
         WHERE id = ?`
      ).run(amount, amount, refUser.id);

      payoutsTriggered.push({ referrerId: refUser.id, tier, amount, count });
    }

    currentReferrerId = refUser.referred_by_user_id;
  }

  return { tiersCredited, payoutsTriggered };
}

function seedPlatformDefaults() {
  const existingCoach = db.prepare('SELECT id FROM users WHERE email = ?').get('coachg@vfoxisland.com');
  if (existingCoach) return;

  // Platform settings
  const upsertSetting = db.prepare(
    'INSERT OR REPLACE INTO platform_settings (key, value) VALUES (?, ?)'
  );
  upsertSetting.run('monthly_price', '299');
  upsertSetting.run('payout_per_3_signups', '100');
  upsertSetting.run('affiliate_tiers', '5');
  upsertSetting.run('trackify_discord_webhook', process.env.TRACKIFY_DISCORD_WEBHOOK || '');

  const adminPassHash = bcrypt.hashSync('Wealthiest7$', 10);
  const memberPassHash = bcrypt.hashSync('24KMember2026!', 10);

  // 1. Primary Admin Account: coachg@vfoxisland.com (EXACT uploaded VCard!)
  const coachId = 'admin-coachg-24k';
  db.prepare(`
    INSERT INTO users (id, email, password_hash, role, slug, full_name, referral_code, subscription_status, subscription_price)
    VALUES (?, ?, ?, 'admin', 'coachg', 'Coach G Wheeler', '24K-COACHG', 'active', 299)
  `).run(coachId, 'coachg@vfoxisland.com', adminPassHash);

  db.prepare(`
    INSERT INTO vcards (
      user_id, template_id, display_name, title_line_1, title_line_2, title_line_3, company,
      tagline, bio, phone, email_public, website, linkedin, instagram, location, portrait_url,
      badge_label, accent_color, walkie_enabled, walkie_channel_code, walkie_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    coachId,
    'obsidian-24k',
    'COACH G WHEELER',
    'FOUNDER · PRINCIPAL',
    'SIGNATORY · CHIEF RISK',
    'OFFICER',
    'VFOX ISLAND TRUST',
    'Sovereign Wealth · Strategic Funding · Capital Preservation · Private Advisory',
    'Founder, Principal Signatory & Chief Risk Officer at VFOX Island Trust (McLean, VA). Architecting sovereign wealth platforms, capital preservation & stewardship, hard-asset & infrastructure deployment, cross-border capital formation, and discreet institutional advisory for aligned principals and humanitarian-impact leaders.',
    '+1 301-237-7938',
    'coachg@vfoxisland.com',
    'vfoxisland.com/',
    'linkedin.com/in/gwheelerjr',
    '@vfoxisland',
    '8300 Greensboro Dr., McLean, VA · Global',
    '/assets/coachg-portrait.jpg',
    '24K Biz Card',
    '#d4af37',
    1,
    'CH-24K-VFOX',
    'online'
  );

  // Coach G's 5 authentic VFOX Island Trust & 24K links (fully editable from coachg@vfoxisland.com Admin Studio!)
  const coachLinks = [
    {
      position: 1,
      title: 'VFOX Island Trust — Sovereign Wealth Platform',
      url: 'https://vfoxisland.com/',
      category: 'website',
      description: 'Strategic capital markets, private advisory, funding architecture, and durable capital preservation.',
      preview_image: '/assets/coachg-vcard-original.jpg',
      favicon_url: 'https://www.google.com/s2/favicons?domain=vfoxisland.com&sz=64',
      domain: 'vfoxisland.com',
      youtube_id: '',
      badge_text: 'Official Portal',
      clicks_count: 248,
    },
    {
      position: 2,
      title: 'Coach G Wheeler — Executive LinkedIn',
      url: 'https://www.linkedin.com/in/gwheelerjr',
      category: 'website',
      description: 'Principal Signatory & Chief Risk Officer — institutional leadership, governance, and global partnerships.',
      preview_image: '/assets/coachg-portrait.jpg',
      favicon_url: 'https://www.google.com/s2/favicons?domain=linkedin.com&sz=64',
      domain: 'linkedin.com',
      youtube_id: '',
      badge_text: 'LinkedIn',
      clicks_count: 194,
    },
    {
      position: 3,
      title: 'VFOX Island — Strategic Deployment & Hard Assets',
      url: 'https://vfoxisland.com/#deployment',
      category: 'document',
      description: 'Purposeful capital placement across hard assets, infrastructure, cross-border growth & humanitarian impact.',
      preview_image: '',
      favicon_url: 'https://www.google.com/s2/favicons?domain=vfoxisland.com&sz=64',
      domain: 'vfoxisland.com',
      youtube_id: '',
      badge_text: 'Trust Mandate',
      clicks_count: 132,
    },
    {
      position: 4,
      title: 'Private Advisory Desk — McLean, VA (8300 Greensboro Dr.)',
      url: 'https://vfoxisland.com/#advisory',
      category: 'checkout',
      description: 'Discreet institutional positioning, vetted execution & private principal briefings with Coach G Wheeler.',
      preview_image: '',
      favicon_url: 'https://www.google.com/s2/favicons?domain=vfoxisland.com&sz=64',
      domain: 'vfoxisland.com',
      youtube_id: '',
      badge_text: 'Private Advisory',
      clicks_count: 89,
    },
    {
      position: 5,
      title: 'Join 24K Biz Card — Earn $100 Every 3 Signups',
      url: '/?ref=24K-COACHG',
      category: 'affiliate',
      description: 'Claim your luxury 24K Digital Identity & activate your automatic 5-tier affiliate income stream.',
      preview_image: '',
      favicon_url: '',
      domain: '24kbizcard.com',
      youtube_id: '',
      badge_text: '5-Tier Partner Link',
      clicks_count: 215,
    },
  ];

  const insertLink = db.prepare(`
    INSERT INTO profile_links (id, user_id, position, title, url, category, description, preview_image, favicon_url, domain, youtube_id, badge_text, clicks_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const l of coachLinks) {
    insertLink.run(
      uuidv4(), coachId, l.position, l.title, l.url, l.category,
      l.description, l.preview_image, l.favicon_url, l.domain, l.youtube_id, l.badge_text, l.clicks_count
    );
  }

  db.prepare(`
    INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json)
    VALUES (?, 1, ?, ?, ?)
  `).run(
    coachId,
    'Private Qualification Quiz',
    '60-second VFOX Island executive intake • Instant priority routing',
    JSON.stringify(buildDefaultFunnelJson('Coach G Wheeler', 'VFOX Island Trust', 'coachg'))
  );

  // 2. Second Admin Account: kingwizemusic@gmail.com (Same password: Wealthiest7$)
  const kingId = 'admin-kingwize-24k';
  db.prepare(`
    INSERT INTO users (id, email, password_hash, role, slug, full_name, referral_code, referred_by_user_id, subscription_status, subscription_price)
    VALUES (?, ?, ?, 'admin', 'kingwize', 'King Wize', '24K-KINGWIZE', ?, 'active', 299)
  `).run(kingId, 'kingwizemusic@gmail.com', adminPassHash, coachId);

  db.prepare(`
    INSERT INTO vcards (
      user_id, template_id, display_name, title_line_1, title_line_2, title_line_3, company,
      tagline, bio, phone, email_public, website, linkedin, instagram, location, portrait_url,
      badge_label, accent_color, walkie_enabled, walkie_channel_code, walkie_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    kingId,
    'crimson-monarch',
    'KING WIZE',
    'EXECUTIVE PRODUCER',
    'RECORDING ARTIST ·',
    'CREATIVE DIRECTOR',
    'KING WIZE MUSIC GROUP',
    'Sonic Luxury · Global Publishing · 24K Co-Architect',
    'Platinum-caliber music executive, producer, and creative visionary bridging luxury soundscapes, Web3 publishing, and global entertainment partnerships.',
    '+1 305-842-2400',
    'kingwizemusic@gmail.com',
    'kingwizemusic.com/',
    'linkedin.com/in/kingwizemusic',
    '@kingwizemusic',
    'Miami · Atlanta · Worldwide',
    '/assets/kingwize-portrait.jpg',
    '24K Biz Card',
    '#e11d48',
    1,
    'CH-24K-WIZE',
    'online'
  );

  const kingLinks = [
    {
      position: 1,
      title: 'King Wize — Official Studio Visual & Release',
      url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      category: 'youtube',
      description: 'Watch the latest luxury visual session and live studio breakdown.',
      preview_image: 'https://img.youtube.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
      favicon_url: 'https://www.youtube.com/favicon.ico',
      domain: 'youtube.com',
      youtube_id: 'aqz-KE-bpKQ',
      badge_text: 'Official Video',
      clicks_count: 112,
    },
    {
      position: 2,
      title: 'Stream King Wize Catalog on Spotify',
      url: 'https://open.spotify.com/',
      category: 'music',
      description: 'Full discography, executive playlists, and exclusive unreleased mixes.',
      preview_image: '',
      favicon_url: 'https://open.spotify.com/favicon.ico',
      domain: 'open.spotify.com',
      youtube_id: '',
      badge_text: 'Music Streaming',
      clicks_count: 184,
    },
    {
      position: 3,
      title: 'King Wize Official Merch & Vinyl Collection (Amazon)',
      url: 'https://www.amazon.com/',
      category: 'amazon',
      description: 'Limited-edition 24K vinyl pressings, studio gear picks, and signature capsule.',
      preview_image: '',
      favicon_url: 'https://www.amazon.com/favicon.ico',
      domain: 'amazon.com',
      youtube_id: '',
      badge_text: 'Amazon Store',
      clicks_count: 79,
    },
    {
      position: 4,
      title: 'Book Production / Sync Licensing Deposit',
      url: 'https://buy.stripe.com/kingwize-studio-booking',
      category: 'payment',
      description: 'Reserve executive production, sync clearance, or VIP studio lockouts.',
      preview_image: '',
      favicon_url: '',
      domain: 'buy.stripe.com',
      youtube_id: '',
      badge_text: 'Direct Payment',
      clicks_count: 53,
    },
    {
      position: 5,
      title: 'Launch Your 24K Biz Card ($100 / 3 Signups)',
      url: '/?ref=24K-KINGWIZE',
      category: 'affiliate',
      description: 'Join King Wize’s 5-tier 24K Biz Card network and monetize your influence.',
      preview_image: '',
      favicon_url: '',
      domain: '24kbizcard.com',
      youtube_id: '',
      badge_text: '5-Tier Partner Link',
      clicks_count: 129,
    },
  ];
  for (const l of kingLinks) {
    insertLink.run(
      uuidv4(), kingId, l.position, l.title, l.url, l.category,
      l.description, l.preview_image, l.favicon_url, l.domain, l.youtube_id, l.badge_text, l.clicks_count
    );
  }

  db.prepare(`
    INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json)
    VALUES (?, 1, ?, ?, ?)
  `).run(
    kingId,
    'Book Studio / Sync Inquiry Quiz',
    '60-second artist & brand collaboration intake',
    JSON.stringify(buildDefaultFunnelJson('King Wize', 'King Wize Music Group', 'kingwize'))
  );

  // Trigger affiliate attribution for King Wize -> Coach G (signup #1 for Coach G)
  processAffiliateSignup(kingId, coachId);

  // Seed realistic 5-tier affiliate members so Coach G immediately has 3+ Tier-1 signups ($100 auto-payout triggered!) and deep 5-tier tree
  const demoMembers = [
    { id: 'mem-elena', email: 'elena@aureliacapital.io', slug: 'elena', name: 'Elena Rostova', code: '24K-ELENA', refBy: coachId, tpl: 'champagne-atelier', company: 'AURELIA CAPITAL', title1: 'MANAGING PARTNER', title2: 'PRIVATE EQUITY' },
    { id: 'mem-marcus', email: 'marcus@sovereignjets.com', slug: 'marcus', name: 'Marcus Sterling', code: '24K-MARCUS', refBy: coachId, tpl: 'royal-emerald', company: 'SOVEREIGN AVIATION', title1: 'FOUNDER · CEO', title2: 'CHARTER BROKERAGE' },
    { id: 'mem-aria', email: 'aria@prismventures.vc', slug: 'aria', name: 'Aria Vance', code: '24K-ARIA', refBy: coachId, tpl: 'titanium-glass', company: 'PRISM VENTURES', title1: 'GENERAL PARTNER', title2: 'AI & FINTECH' },
    // Tier 2 under King Wize & Elena
    { id: 'mem-dante', email: 'dante@noirrecords.co', slug: 'dante', name: 'Dante Mercer', code: '24K-DANTE', refBy: kingId, tpl: 'obsidian-24k', company: 'NOIR PUBLISHING', title1: 'HEAD OF A&R', title2: 'GLOBAL LICENSING' },
    { id: 'mem-sienna', email: 'sienna@luxestates.com', slug: 'sienna', name: 'Sienna Laurent', code: '24K-SIENNA', refBy: kingId, tpl: 'champagne-atelier', company: 'LAURENT ESTATES', title1: 'LUXURY BROKER', title2: 'WATERFRONT ASSETS' },
    { id: 'mem-julian', email: 'julian@apexwealth.io', slug: 'julian', name: 'Julian Cross', code: '24K-JULIAN', refBy: kingId, tpl: 'royal-emerald', company: 'APEX WEALTH', title1: 'CHIEF STRATEGIST', title2: 'FAMILY OFFICE' },
    // Tier 3 under Dante
    { id: 'mem-nova', email: 'nova@solarismedia.co', slug: 'nova', name: 'Nova Sinclair', code: '24K-NOVA', refBy: 'mem-dante', tpl: 'crimson-monarch', company: 'SOLARIS MEDIA', title1: 'CREATIVE DIRECTOR', title2: 'BRAND ARCHITECTURE' },
    // Tier 4 under Nova
    { id: 'mem-roman', email: 'roman@vanguardhq.io', slug: 'roman', name: 'Roman Kael', code: '24K-ROMAN', refBy: 'mem-nova', tpl: 'titanium-glass', company: 'VANGUARD LABS', title1: 'FOUNDER', title2: 'ENTERPRISE AI' },
    // Tier 5 under Roman
    { id: 'mem-zara', email: 'zara@meridianfund.com', slug: 'zara', name: 'Zara Chen', code: '24K-ZARA', refBy: 'mem-roman', tpl: 'obsidian-24k', company: 'MERIDIAN FUND', title1: 'PRINCIPAL', title2: 'CROSS-BORDER M&A' },
  ];

  for (const m of demoMembers) {
    db.prepare(`
      INSERT INTO users (id, email, password_hash, role, slug, full_name, referral_code, referred_by_user_id, subscription_status, subscription_price)
      VALUES (?, ?, ?, 'member', ?, ?, ?, ?, 'active', 299)
    `).run(m.id, m.email, memberPassHash, m.slug, m.name, m.code, m.refBy);

    db.prepare(`
      INSERT INTO vcards (user_id, template_id, display_name, title_line_1, title_line_2, company, phone, email_public, website, linkedin, portrait_url, walkie_channel_code)
      VALUES (?, ?, ?, ?, ?, ?, '+1 212-555-0148', ?, ?, ?, '/assets/coachg-portrait.jpg', ?)
    `).run(m.id, m.tpl, m.name.toUpperCase(), m.title1, m.title2, m.company, m.email, `${m.slug}.24kbizcard.com`, `linkedin.com/in/${m.slug}`, `CH-${m.code}`);

    db.prepare(`
      INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json)
      VALUES (?, 1, 'Private Inquiry Quiz', '60-sec executive assessment', ?)
    `).run(m.id, JSON.stringify(buildDefaultFunnelJson(m.name, m.company, m.slug)));

    processAffiliateSignup(m.id, m.refBy);
  }

  // Seed initial Funnel Leads for Coach G & King Wize
  const seedLeads = [
    { owner: coachId, slug: 'coachg-vip-funnel', name: 'Devon Harrington', email: 'devon@harringtonholdings.com', phone: '+1 301-555-8821', answers: { welcome: 'Capital Structuring & Risk Advisory', timeline: 'Immediately (Within 7 Days)', scale: '$1M+ Institutional / Private Wealth' }, score: 98, status: 'qualified', utm: 'linkedin' },
    { owner: coachId, slug: 'coachg-vip-funnel', name: 'Camille Beaumont', email: 'camille@beaumontfamilyoffice.ch', phone: '+41 44 555 0192', answers: { welcome: 'Strategic Joint Venture / Deal Flow', timeline: 'Within 30 Days', scale: '$1M+ Institutional / Private Wealth' }, score: 94, status: 'new', utm: 'qr_scan' },
    { owner: coachId, slug: 'coachg-vip-funnel', name: 'Andre Morales', email: 'andre@moralesventures.io', phone: '+1 786-555-4410', answers: { welcome: '24K Digital Identity & Affiliate Network', timeline: 'Immediately (Within 7 Days)', scale: '24K Biz Card Member / Affiliate ($299/mo)' }, score: 89, status: 'contacted', utm: 'instagram' },
    { owner: kingId, slug: 'kingwize-vip-funnel', name: 'Tasha Sterling', email: 'tasha@apexsync.tv', phone: '+1 310-555-7743', answers: { welcome: 'Strategic Joint Venture / Deal Flow', timeline: 'Immediately (Within 7 Days)', scale: '$250K – $1M Growth Mandate' }, score: 95, status: 'qualified', utm: 'youtube' },
  ];
  for (const l of seedLeads) {
    db.prepare(`
      INSERT INTO funnel_leads (id, owner_user_id, funnel_slug, name, email, phone, answers_json, score, status, utm_source, ref_code, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '24K-COACHG', '198.51.100.42')
    `).run(uuidv4(), l.owner, l.slug, l.name, l.email, l.phone, JSON.stringify(l.answers), l.score, l.status, l.utm);
  }

  // Seed realistic Trackify historical telemetry events (last 7 days) so charts & live feeds look crisp immediately
  const eventTypes = ['profile_view', 'pixel_hit', 'link_click', 'vcard_download', 'qr_scan', 'affiliate_click', 'funnel_open', 'funnel_lead', 'walkie_ptt'];
  const devices = ['iPhone iOS', 'Desktop macOS', 'Desktop Windows', 'Android Mobile'];
  const referrers = ['https://linkedin.com/in/gwheelerjr', 'https://instagram.com/vfoxisland', 'https://vfoxisland.com/', 'Direct / NFC Tap', 'https://youtube.com/'];

  const insertEvent = db.prepare(`
    INSERT INTO trackify_events (id, owner_user_id, affiliate_code, event_type, target_label, target_url, referrer_url, ip_address, user_agent, device_type, browser, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);

  for (let i = 0; i < 64; i++) {
    const isCoach = i % 3 !== 2;
    const owner = isCoach ? coachId : kingId;
    const affCode = isCoach ? '24K-COACHG' : '24K-KINGWIZE';
    const evType = eventTypes[i % eventTypes.length];
    const hoursAgo = -Math.floor((i * 2.5));
    insertEvent.run(
      uuidv4(),
      owner,
      affCode,
      evType,
      evType === 'link_click' ? (isCoach ? 'VFOX Island Trust Portal' : 'Spotify Catalog') : evType.replace('_', ' '),
      isCoach ? '/u/coachg' : '/u/kingwize',
      referrers[i % referrers.length],
      `172.58.${(i * 7) % 250}.${(i * 13) % 250}`,
      'Mozilla/5.0 (24K Trackify Telemetry Agent)',
      devices[i % devices.length],
      i % 2 === 0 ? 'Safari' : 'Chrome',
      `${hoursAgo} hours`
    );
  }

  // Seed welcoming Walkie-Talkie voice/radio dispatches on Coach G & King Wize channels
  db.prepare(`
    INSERT INTO walkie_messages (id, channel_slug, owner_user_id, sender_name, sender_role, sender_user_id, text_note, duration_ms)
    VALUES (?, 'coachg', ?, 'COACH G WHEELER', 'owner', ?, 'Welcome to the VFOX Island 24K Direct Comms Channel. Hold the PTT button to transmit a live voice dispatch or drop a radio check.', 3200)
  `).run(uuidv4(), coachId, coachId);

  db.prepare(`
    INSERT INTO walkie_messages (id, channel_slug, owner_user_id, sender_name, sender_role, sender_user_id, text_note, duration_ms)
    VALUES (?, 'kingwize', ?, 'KING WIZE', 'owner', ?, 'Studio channel live on 24K Comms. Hold Push-to-Talk to reach the desk directly.', 2800)
  `).run(uuidv4(), kingId, kingId);
}
