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

export const AFFILIATE_TIER_PAYOUTS: Record<number, number> = {
  1: 100,
  2: 50,
  3: 25,
  4: 15,
  5: 10,
};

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
      billing_plan TEXT NOT NULL DEFAULT 'one_time',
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
      avatar_url TEXT NOT NULL DEFAULT '',
      avatar_position TEXT NOT NULL DEFAULT '50% 18%',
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
      sender_email TEXT NOT NULL DEFAULT '',
      sender_role TEXT NOT NULL DEFAULT 'public',
      sender_user_id TEXT,
      reply_to_id TEXT NOT NULL DEFAULT '',
      reply_to_name TEXT NOT NULL DEFAULT '',
      reply_to_email TEXT NOT NULL DEFAULT '',
      audio_data TEXT NOT NULL DEFAULT '',
      audio_url TEXT NOT NULL DEFAULT '',
      text_note TEXT NOT NULL DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS walkie_email_notifications (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL,
      walkie_message_id TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      has_voice_attachment INTEGER NOT NULL DEFAULT 0,
      audio_url TEXT NOT NULL DEFAULT '',
      delivery_status TEXT NOT NULL DEFAULT 'queued_smtp_setup',
      delivery_detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS concierge_requests (
      id TEXT PRIMARY KEY,
      account_type TEXT NOT NULL DEFAULT 'business',
      seats_count TEXT NOT NULL DEFAULT '2–5 Team Cards',
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      organization TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      preferred_template TEXT NOT NULL DEFAULT 'obsidian-24k',
      links_to_include TEXT NOT NULL DEFAULT '',
      brand_assets_url TEXT NOT NULL DEFAULT '',
      funnel_goals TEXT NOT NULL DEFAULT '',
      ref_code TEXT NOT NULL DEFAULT '',
      monthly_price REAL NOT NULL DEFAULT 3997,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_trackify_owner ON trackify_events(owner_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_trackify_aff ON trackify_events(affiliate_code, created_at);
    CREATE INDEX IF NOT EXISTS idx_leads_owner ON funnel_leads(owner_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_aff_ref ON affiliate_referrals(referrer_id, tier);
    CREATE INDEX IF NOT EXISTS idx_walkie_chan ON walkie_messages(channel_slug, created_at);
  `);

  // Safe schema migration for existing SQLite databases
  const userCols = (db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>).map((c) => c.name);
  if (!userCols.includes('billing_plan')) {
    db.exec("ALTER TABLE users ADD COLUMN billing_plan TEXT NOT NULL DEFAULT 'one_time'");
  }
  const vcardCols = (db.prepare('PRAGMA table_info(vcards)').all() as Array<{ name: string }>).map((c) => c.name);
  if (!vcardCols.includes('avatar_url')) {
    db.exec("ALTER TABLE vcards ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''");
  }
  if (!vcardCols.includes('avatar_position')) {
    db.exec("ALTER TABLE vcards ADD COLUMN avatar_position TEXT NOT NULL DEFAULT '50% 18%'");
  }
  const walkieCols = (db.prepare('PRAGMA table_info(walkie_messages)').all() as Array<{ name: string }>).map((c) => c.name);
  if (!walkieCols.includes('audio_url')) {
    db.exec("ALTER TABLE walkie_messages ADD COLUMN audio_url TEXT NOT NULL DEFAULT ''");
  }
  if (!walkieCols.includes('sender_email')) {
    db.exec("ALTER TABLE walkie_messages ADD COLUMN sender_email TEXT NOT NULL DEFAULT ''");
  }
  if (!walkieCols.includes('reply_to_id')) {
    db.exec("ALTER TABLE walkie_messages ADD COLUMN reply_to_id TEXT NOT NULL DEFAULT ''");
  }
  if (!walkieCols.includes('reply_to_name')) {
    db.exec("ALTER TABLE walkie_messages ADD COLUMN reply_to_name TEXT NOT NULL DEFAULT ''");
  }
  if (!walkieCols.includes('reply_to_email')) {
    db.exec("ALTER TABLE walkie_messages ADD COLUMN reply_to_email TEXT NOT NULL DEFAULT ''");
  }

  seedPlatformDefaults();

  // Reconcile platform settings & existing Tier 2-5 payouts to the $100 / $50 / $25 / $15 / $10 schedule
  db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('platform_fee_one_time', '299')").run();
  db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('monthly_alt_price', '29')").run();
  db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('tier_payouts', '100,50,25,15,10')").run();
  for (const [tierStr, amt] of Object.entries(AFFILIATE_TIER_PAYOUTS)) {
    const t = Number(tierStr);
    if (t > 1) {
      db.prepare(
        `UPDATE affiliate_payouts
         SET amount = ?,
             milestone_label = CASE
               WHEN tier = 5 THEN 'Tier 5 Org Tree Top Milestone (' || trigger_signup_count || ' signups → $' || ? || ' Auto-Payout)'
               ELSE 'Tier ' || tier || ' Network Milestone (' || trigger_signup_count || ' signups → $' || ? || ' Auto-Payout)'
             END
         WHERE tier = ? AND amount != ?`
      ).run(amt, amt, amt, t, amt);
    }
  }
  db.exec(`
    UPDATE users
    SET affiliate_total_earned = COALESCE((SELECT SUM(amount) FROM affiliate_payouts WHERE user_id = users.id), 0),
        affiliate_balance = COALESCE((SELECT SUM(amount) FROM affiliate_payouts WHERE user_id = users.id), 0);
  `);

  // Ensure Coach G uses his newly cropped head-and-shoulders portrait for the top circular avatar if unset
  db.prepare(
    "UPDATE vcards SET avatar_url = '/assets/coachg-avatar.jpg', avatar_position = '50% 18%' WHERE user_id = 'admin-coachg-24k' AND (avatar_url = '' OR avatar_url IS NULL)"
  ).run();
  db.prepare(
    "UPDATE vcards SET avatar_url = portrait_url, avatar_position = '50% 15%' WHERE user_id = 'admin-kingwize-24k' AND (avatar_url = '' OR avatar_url IS NULL)"
  ).run();

  ensureChintanaProfile();
}

function ensureChintanaProfile() {
  const passHash = bcrypt.hashSync('Amazinglife888$$$', 10);
  const existing = db.prepare("SELECT id FROM users WHERE lower(slug) = 'chintana' OR lower(email) = 'chintanavann@live.com'").get() as { id: string } | undefined;
  if (existing) {
    db.prepare('UPDATE users SET email = ?, password_hash = ? WHERE id = ?').run(
      'chintanavann@live.com',
      passHash,
      existing.id
    );
    return;
  }

  const chintanaId = 'mem-chintana-24k';
  const coachId = 'admin-coachg-24k';

  db.prepare(`
    INSERT INTO users (id, email, password_hash, role, slug, full_name, referral_code, referred_by_user_id, billing_plan, subscription_status, subscription_price)
    VALUES (?, ?, ?, 'member', 'chintana', 'Chintana Ketsongkhram', '24K-CHINTANA', ?, 'one_time', 'active', 299)
  `).run(chintanaId, 'chintanavann@live.com', passHash, coachId);

  db.prepare(`
    INSERT INTO vcards (
      user_id, template_id, display_name, title_line_1, title_line_2, title_line_3, company,
      tagline, bio, phone, email_public, website, linkedin, instagram, location, portrait_url,
      avatar_url, avatar_position, badge_label, accent_color, walkie_enabled, walkie_channel_code, walkie_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    chintanaId,
    'crimson-monarch',
    'CHINTANA KETSONGKHRAM',
    'TRADITION · CULTURE · GRACE',
    'UNITY · KINDNESS',
    'INSPIRATION',
    "THAILAND'S PRIDE · VFOX ISLAND",
    'Honoring Our Past · Celebrating Our Present · Inspiring Our Future',
    'Chintana Ketsongkhram — Celebrating tradition, culture, and grace. Honoring our past, celebrating our present, and inspiring our future through unity, kindness, and inspiration.',
    '+1 (561) 543-3808',
    'chintanavann@live.com',
    'vfoxisland.com/',
    'linkedin.com/in/vfoxisland',
    '@chintanakindness',
    'Palm Beach, FL · Thailand · Global',
    '/assets/chintana-portrait.jpg',
    '/assets/chintana-avatar.jpg',
    '50% 15%',
    '24K Biz Card',
    '#e8b4a2',
    1,
    'CH-24K-CHINTANA',
    'online'
  );

  const chintanaLinks = [
    {
      position: 1,
      title: 'Instagram',
      url: 'https://www.instagram.com/chintanakindness?jplx=MXRzZHQ5ZG51dmYxYg==',
      category: 'social',
      description: '@chintanakindness • Unity, Kindness & Inspiration',
      preview_image: '/assets/chintana-poster.jpg',
      favicon_url: '',
      domain: 'instagram.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 142,
    },
    {
      position: 2,
      title: 'Facebook',
      url: 'https://www.facebook.com/share/1D1LP6e5rk/',
      category: 'social',
      description: 'Connect with Chintana Ketsongkhram',
      preview_image: '/assets/chintana-poster.jpg',
      favicon_url: '',
      domain: 'facebook.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 118,
    },
    {
      position: 3,
      title: 'LinkedIn',
      url: 'https://www.linkedin.com/in/vfoxisland?utm_source=share_via&utm_content=profile&utm_medium=member_android',
      category: 'social',
      description: 'VFOX Island • Professional Profile',
      preview_image: '',
      favicon_url: '',
      domain: 'linkedin.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 164,
    },
  ];

  const insertLink = db.prepare(`
    INSERT INTO profile_links (id, user_id, position, title, url, category, description, preview_image, favicon_url, domain, youtube_id, badge_text, clicks_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const l of chintanaLinks) {
    insertLink.run(
      uuidv4(), chintanaId, l.position, l.title, l.url, l.category,
      l.description, l.preview_image, l.favicon_url, l.domain, l.youtube_id, l.badge_text, l.clicks_count
    );
  }

  db.prepare(`
    INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json)
    VALUES (?, 1, ?, ?, ?)
  `).run(
    chintanaId,
    'Connect With Chintana',
    '60-second private collaboration & event inquiry • Direct response',
    JSON.stringify(buildDefaultFunnelJson('Chintana Ketsongkhram', "Thailand's Pride · VFOX Island", 'chintana'))
  );

  db.prepare(`
    INSERT INTO walkie_messages (id, channel_slug, owner_user_id, sender_name, sender_role, text_note, duration_ms)
    VALUES (?, 'chintana', ?, 'CHINTANA KETSONGKHRAM', 'owner', ?, 2800)
  `).run(
    uuidv4(),
    chintanaId,
    'Welcome! Hold Push-to-Talk to connect directly with Chintana Ketsongkhram on 24K Direct Comms.'
  );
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

/**
 * Core 5-Tier Affiliate Attribution & Auto-Payout Engine:
 * - Walks up to 5 levels of referrers from `directReferrerId`
 * - Records every referral across Tiers 1..5 in `affiliate_referrals`
 * - Every 3 signups on each tier automatically generates the tier payout:
 *   Tier 1: $100 | Tier 2: $50 | Tier 3: $25 | Tier 4: $15 | Tier 5 (Org Tree Top): $10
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

    // Count total signups for this affiliate at this tier (every 3 signups triggers tier auto-payout!)
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM affiliate_referrals WHERE referrer_id = ? AND tier = ?')
      .get(refUser.id, tier) as { cnt: number };

    const count = Number(row?.cnt || 0);
    if (count > 0 && count % 3 === 0) {
      const amount = AFFILIATE_TIER_PAYOUTS[tier] ?? 10;
      const label =
        tier === 1
          ? `Tier 1 Direct Link Milestone (${count} signups → $${amount} Auto-Payout)`
          : tier === 5
          ? `Tier 5 Org Tree Top Milestone (${count} signups → $${amount} Auto-Payout)`
          : `Tier ${tier} Network Milestone (${count} signups → $${amount} Auto-Payout)`;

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
  upsertSetting.run('platform_fee_one_time', '299');
  upsertSetting.run('monthly_alt_price', '29');
  upsertSetting.run('tier_payouts', '100,50,25,15,10');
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
      avatar_url, avatar_position, badge_label, accent_color, walkie_enabled, walkie_channel_code, walkie_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    coachId,
    'obsidian-24k',
    'COACH G WHEELER',
    'FOUNDER · PRINCIPAL',
    'SIGNATORY · CHIEF RISK',
    'OFFICER',
    'VFOX ISLAND TRUST',
    'Digital Media Agency Founder · Fintech Gold Exchange Founder · Executive Producer',
    'Coach G Wheeler - Digital Media Agency Founder / Fintech Gold Exchange Founder. Executive Producer - Capital Markets Investment Banker.',
    '+1 301-237-7938',
    'coachg@vfoxisland.com',
    'vfoxisland.com/',
    'linkedin.com/in/gwheelerjr',
    '@coachgwheeler',
    '8300 Greensboro Dr., McLean, VA · Global',
    '/assets/coachg-portrait.jpg',
    '/assets/coachg-avatar.jpg',
    '50% 18%',
    '24K Biz Card',
    '#d4af37',
    1,
    'CH-24K-VFOX',
    'online'
  );

  // Coach G's 9 official public profile links (Primary Platforms + Connect & Follow — all editable from Admin Studio!)
  const coachLinks = [
    {
      position: 1,
      title: 'VFOX Island',
      url: 'https://vfoxisland.com/',
      category: 'website',
      description: 'Official Platform',
      preview_image: '',
      favicon_url: '',
      domain: 'vfoxisland.com',
      youtube_id: '',
      badge_text: 'Primary Platform',
      clicks_count: 248,
    },
    {
      position: 2,
      title: 'Prime Answer',
      url: 'https://primeanswer-qlyzqqna.manus.space/',
      category: 'website',
      description: 'Platform Access',
      preview_image: '',
      favicon_url: '',
      domain: 'primeanswer-qlyzqqna.manus.space',
      youtube_id: '',
      badge_text: 'Primary Platform',
      clicks_count: 182,
    },
    {
      position: 3,
      title: 'LinkedIn',
      url: 'https://www.linkedin.com/in/gwheelerjr',
      category: 'social',
      description: 'Professional Profile',
      preview_image: '',
      favicon_url: '',
      domain: 'linkedin.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 194,
    },
    {
      position: 4,
      title: 'X (Twitter)',
      url: 'https://x.com/gwheelerjr',
      category: 'social',
      description: '@gwheelerjr',
      preview_image: '',
      favicon_url: '',
      domain: 'x.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 138,
    },
    {
      position: 5,
      title: 'Instagram',
      url: 'https://www.instagram.com/coachgwheeler',
      category: 'social',
      description: '@coachgwheeler',
      preview_image: '',
      favicon_url: '',
      domain: 'instagram.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 167,
    },
    {
      position: 6,
      title: 'TikTok',
      url: 'https://www.tiktok.com/@coachgwheeler',
      category: 'social',
      description: '@coachgwheeler',
      preview_image: '',
      favicon_url: '',
      domain: 'tiktok.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 151,
    },
    {
      position: 7,
      title: 'YouTube',
      url: 'https://www.youtube.com/@CoachGTheBackStory',
      category: 'youtube',
      description: '@CoachGTheBackStory',
      preview_image: '',
      favicon_url: '',
      domain: 'youtube.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 209,
    },
    {
      position: 8,
      title: 'Facebook',
      url: 'https://www.facebook.com/gee.wheeler.2025',
      category: 'social',
      description: 'Personal',
      preview_image: '',
      favicon_url: '',
      domain: 'facebook.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 118,
    },
    {
      position: 9,
      title: 'Facebook',
      url: 'https://www.facebook.com/vfoxisland/',
      category: 'social',
      description: 'VFOX Island',
      preview_image: '',
      favicon_url: '',
      domain: 'facebook.com',
      youtube_id: '',
      badge_text: 'Connect',
      clicks_count: 143,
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

  // 2. Second Admin Account: kingwizemusic@gmail.com (Darien Baker / King Wize — thinkbigordietrying.com)
  const kingId = 'admin-kingwize-24k';
  db.prepare(`
    INSERT INTO users (id, email, password_hash, role, slug, full_name, referral_code, referred_by_user_id, subscription_status, subscription_price)
    VALUES (?, ?, ?, 'admin', 'kingwize', 'Darien Baker (King Wize)', '24K-KINGWIZE', ?, 'active', 299)
  `).run(kingId, 'kingwizemusic@gmail.com', adminPassHash, coachId);

  db.prepare(`
    INSERT INTO vcards (
      user_id, template_id, display_name, title_line_1, title_line_2, title_line_3, company,
      tagline, bio, phone, email_public, website, linkedin, instagram, location, portrait_url,
      avatar_url, avatar_position, badge_label, accent_color, walkie_enabled, walkie_channel_code, walkie_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    kingId,
    'crimson-monarch',
    'DARIEN BAKER',
    'WEB DESIGNER · AI AGENT',
    'BUILDER · DATA ENGINEER',
    'AI PROMPT ENGINEER',
    'THINK BIG OR DIE TRYING',
    'I design experiences. I engineer systems. · Web · AI Agents · Data',
    'Darien Baker (King Wize) is a multidisciplinary builder based in Atlanta, GA working across web design, AI agent development, data engineering, and prompt engineering. Clear prompts make systems easier to direct. Strong engineering makes creative work dependable. Thoughtful design makes the result easier to use.',
    '',
    'kingwizemusic@gmail.com',
    'thinkbigordietrying.com',
    'linkedin.com/in/darienbaker',
    'github.com/kingwize1',
    'Atlanta, GA · Global',
    '/assets/kingwize-portrait.jpg',
    '/assets/kingwize-portrait.jpg',
    '50% 15%',
    '24K Biz Card',
    '#e11d48',
    1,
    'CH-24K-WIZE',
    'online'
  );

  const kingLinks = [
    {
      position: 1,
      title: 'WebBuilder Copilot — AI Business Operating System',
      url: 'https://webbuildercopilot.com/',
      category: 'website',
      description: 'Connecting AI-assisted websites, customer acquisition, and automated growth workflows.',
      preview_image: '/assets/kingwize-design.jpg',
      favicon_url: 'https://www.google.com/s2/favicons?domain=webbuildercopilot.com&sz=64',
      domain: 'webbuildercopilot.com',
      youtube_id: '',
      badge_text: 'AI Business OS',
      clicks_count: 196,
    },
    {
      position: 2,
      title: 'ColdReachIQ — Intent-Aware AI Revenue Agent',
      url: 'https://coldreachiq.com/',
      category: 'website',
      description: 'Connecting prospect discovery with coordinated outreach and intelligent CRM follow-up.',
      preview_image: '/assets/kingwize-agents.jpg',
      favicon_url: 'https://www.google.com/s2/favicons?domain=coldreachiq.com&sz=64',
      domain: 'coldreachiq.com',
      youtube_id: '',
      badge_text: 'AI Revenue Agent',
      clicks_count: 184,
    },
    {
      position: 3,
      title: 'Implemento AI — Creative & AI Agent Workspace',
      url: 'https://implemento.ai/',
      category: 'website',
      description: 'AI agent studio connecting prompt engineering, visual systems, and scalable data pipelines.',
      preview_image: '/assets/kingwize-data.jpg',
      favicon_url: 'https://www.google.com/s2/favicons?domain=implemento.ai&sz=64',
      domain: 'implemento.ai',
      youtube_id: '',
      badge_text: 'AI Studio',
      clicks_count: 147,
    },
    {
      position: 4,
      title: 'Think Big Or Die Trying — Official Executive Portfolio',
      url: 'https://www.thinkbigordietrying.com',
      category: 'website',
      description: 'Explore all 8 digital properties including JetBlack Card, VFox Island, CovalPro & Tootlio.',
      preview_image: '/assets/kingwize-machine.jpg',
      favicon_url: '',
      domain: 'thinkbigordietrying.com',
      youtube_id: '',
      badge_text: 'Official Portfolio',
      clicks_count: 238,
    },
    {
      position: 5,
      title: 'Launch Your 24K Biz Card ($100 / 3 Signups)',
      url: '/?ref=24K-KINGWIZE',
      category: 'affiliate',
      description: 'Join Darien Baker / King Wize’s 5-tier 24K Biz Card network and earn $100 every 3 signups.',
      preview_image: '/assets/kingwize-portrait.jpg',
      favicon_url: '',
      domain: '24kbizcard.com',
      youtube_id: '',
      badge_text: '5-Tier Partner Link',
      clicks_count: 162,
    },
  ];
  for (const l of kingLinks) {
    insertLink.run(
      uuidv4(), kingId, l.position, l.title, l.url, l.category,
      l.description, l.preview_image, l.favicon_url, l.domain, l.youtube_id, l.badge_text, l.clicks_count
    );
  }

  const kingFunnel = buildDefaultFunnelJson('Darien Baker (King Wize)', 'Think Big Or Die Trying', 'kingwize');
  kingFunnel.steps[0].headline = 'Have a system to build or an experience to create?';
  kingFunnel.steps[0].subtext = 'Select your craft focus — let’s build something memorable together.';
  kingFunnel.steps[0].options = [
    { id: 'web_design', label: 'Web Design & Interactive Experience (Three.js / Next.js)', icon: '🎨', badge: 'Craft 01' },
    { id: 'ai_agents', label: 'Custom AI Agents & Prompt Engineering Workflows', icon: '🤖', badge: 'Craft 02' },
    { id: 'data_eng', label: 'Data Engineering & Cloud Pipelines (AWS / Spark / Kafka)', icon: '⚡', badge: 'Craft 03' },
    { id: 'partner_24k', label: '24K Biz Card Membership & 5-Tier Affiliate Partner', icon: '👑', badge: '24K Network' },
  ];

  db.prepare(`
    INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json)
    VALUES (?, 1, ?, ?, ?)
  `).run(
    kingId,
    'Build Something Memorable — Start Project Quiz',
    'Web Design · AI Agents · Data Engineering intake with Darien Baker',
    JSON.stringify(kingFunnel)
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
      VALUES (?, ?, ?, ?, ?, ?, '+1 212-555-0148', ?, ?, ?, ?, ?)
    `).run(m.id, m.tpl, m.name.toUpperCase(), m.title1, m.title2, m.company, m.email, `${m.slug}.24kbizcard.com`, `linkedin.com/in/${m.slug}`, m.slug === 'aria' ? '/assets/kingwize-machine.jpg' : '/assets/coachg-portrait.jpg', `CH-${m.code}`);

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
    { owner: coachId, slug: 'coachg-vip-funnel', name: 'Andre Morales', email: 'andre@moralesventures.io', phone: '+1 786-555-4410', answers: { welcome: '24K Digital Identity & Affiliate Network', timeline: 'Immediately (Within 7 Days)', scale: '24K Biz Card Member / Affiliate ($299 One-Time or $29/mo)' }, score: 89, status: 'contacted', utm: 'instagram' },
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
