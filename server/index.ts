import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { v4 as uuidv4 } from 'uuid';
import {
  db,
  initDatabase,
  buildDefaultFunnelJson,
  processAffiliateSignup,
  AFFILIATE_TIER_PAYOUTS,
} from './db.js';
import {
  signToken,
  attachOptionalUser,
  requireAuth,
  requireAdmin,
} from './auth.js';
import {
  TRACKIFY_PIXEL_GIF,
  getClientIp,
  recordTrackifyEvent,
  getTrackifySummary,
} from './services/trackify.js';
import { fetchLinkPreview } from './services/linkPreview.js';
import {
  addWalkieSubscriber,
  removeWalkieSubscriber,
  getChannelPresence,
  setChannelSpeaking,
  saveAndBroadcastWalkieTransmission,
  getWalkieHistory,
} from './services/walkie.js';
import { runAntigravityAgentChat } from './services/geminiAgent.js';
import {
  saveUniversalWalkieAudio,
  notifyOwnerOfWalkieMessage,
  notifyVisitorOfOwnerReply,
  getSmtpConfig,
  isSmtpConfigured,
  sendTestWalkieEmail,
} from './services/emailNotify.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 4024);

app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '25mb' }));
app.use(attachOptionalUser);

// Static files (uploaded portraits + assets)
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/assets', express.static(path.resolve(process.cwd(), 'public', 'assets')));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').toLowerCase() || '.jpg';
    cb(null, `portrait-${req.user?.slug || 'user'}-${Date.now()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

function slugify(str: string) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || `member-${Math.floor(Math.random() * 9000 + 1000)}`;
}

// =========================================================================
// 1. NATIVE TRACKIFY ROUTES (exact compatibility with h9zdev/Trackify)
// =========================================================================
app.get('/pixel', (req, res) => {
  const ref = String(req.query.ref || '');
  recordTrackifyEvent({
    affiliate_code: ref,
    event_type: 'pixel_hit',
    target_label: 'Global Trackify Pixel',
    target_url: String(req.query.page || '/'),
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
  });
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.send(TRACKIFY_PIXEL_GIF);
});

app.get('/pixel/:id', (req, res) => {
  const idParam = req.params.id;
  // Resolve owner by slug, user_id, or referral_code
  const owner = db
    .prepare('SELECT id, referral_code, slug FROM users WHERE id = ? OR slug = ? OR referral_code = ?')
    .get(idParam, idParam, idParam) as { id: string; referral_code: string; slug: string } | undefined;

  recordTrackifyEvent({
    owner_user_id: owner?.id || null,
    affiliate_code: owner?.referral_code || String(req.query.ref || ''),
    event_type: 'pixel_hit',
    target_label: owner ? `Profile Pixel (${owner.slug})` : `Pixel ${idParam}`,
    target_url: owner ? `/u/${owner.slug}` : `/pixel/${idParam}`,
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
  });
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.send(TRACKIFY_PIXEL_GIF);
});

app.get('/track', (req, res) => {
  const id = recordTrackifyEvent({
    affiliate_code: String(req.query.ref || ''),
    event_type: 'profile_view',
    target_label: String(req.query.label || 'Trackify Visit'),
    target_url: String(req.query.url || '/'),
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
  });
  res.json({ ok: true, trackify_event_id: id });
});

app.post(['/user_behavior', '/api/trackify/event'], (req, res) => {
  const {
    owner_slug,
    owner_user_id,
    affiliate_code,
    event_type,
    eventType,
    target_label,
    element,
    target_url,
    metadata,
  } = req.body || {};

  let resolvedOwnerId = owner_user_id || null;
  let resolvedAffCode = affiliate_code || '';

  if (!resolvedOwnerId && owner_slug) {
    const u = db.prepare('SELECT id, referral_code FROM users WHERE slug = ?').get(owner_slug) as any;
    if (u) {
      resolvedOwnerId = u.id;
      if (!resolvedAffCode) resolvedAffCode = u.referral_code;
    }
  } else if (!resolvedOwnerId && resolvedAffCode) {
    const u = db.prepare('SELECT id FROM users WHERE referral_code = ?').get(resolvedAffCode) as any;
    if (u) resolvedOwnerId = u.id;
  }

  const id = recordTrackifyEvent({
    owner_user_id: resolvedOwnerId,
    affiliate_code: resolvedAffCode,
    event_type: event_type || eventType || 'click',
    target_label: target_label || element || 'Interaction',
    target_url: target_url || '',
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
    metadata: metadata || {},
  });

  res.json({ ok: true, id });
});

// =========================================================================
// 2. AUTH & $299/MO ONBOARDING WITH 5-TIER AFFILIATE AUTO-PAYOUT
// =========================================================================
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const user = db
    .prepare('SELECT * FROM users WHERE lower(email) = lower(?)')
    .get(String(email).trim()) as any;

  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const authUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    slug: user.slug,
    full_name: user.full_name,
    referral_code: user.referral_code,
  };
  const token = signToken(authUser);
  res.cookie('24k_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 14 * 86400 * 1000 });
  res.json({ token, user: authUser });
});

app.post('/api/auth/register', (req, res) => {
  const {
    email,
    password,
    full_name,
    company,
    title,
    phone,
    template_id,
    referral_code,
    billing_plan,
  } = req.body || {};

  if (!email || !password || !full_name) {
    res.status(400).json({ error: 'Full name, email, and password are required.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  // Resolve referring affiliate if referral_code was supplied
  let referrer: { id: string; referral_code: string; full_name: string } | undefined;
  if (referral_code && String(referral_code).trim()) {
    const code = String(referral_code).trim().toUpperCase();
    referrer = db
      .prepare('SELECT id, referral_code, full_name FROM users WHERE upper(referral_code) = ? OR lower(slug) = lower(?)')
      .get(code, String(referral_code).trim()) as any;
  }

  const userId = uuidv4();
  let baseSlug = slugify(String(full_name));
  if (db.prepare('SELECT id FROM users WHERE slug = ?').get(baseSlug)) {
    baseSlug = `${baseSlug}-${Math.floor(Math.random() * 900 + 100)}`;
  }

  const newReferralCode = `24K-${baseSlug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8)}${Math.floor(Math.random() * 90 + 10)}`;
  const passwordHash = bcrypt.hashSync(String(password), 10);
  const chosenBillingPlan = billing_plan === 'monthly' ? 'monthly' : 'one_time';
  const chosenPrice = chosenBillingPlan === 'monthly' ? 29 : 299;

  db.prepare(`
    INSERT INTO users (id, email, password_hash, role, slug, full_name, referral_code, referred_by_user_id, billing_plan, subscription_status, subscription_price)
    VALUES (?, ?, ?, 'member', ?, ?, ?, ?, ?, 'active', ?)
  `).run(userId, normalizedEmail, passwordHash, baseSlug, String(full_name).trim(), newReferralCode, referrer?.id || null, chosenBillingPlan, chosenPrice);

  const validTemplates = [
    'obsidian-24k', 'champagne-atelier', 'royal-emerald', 'crimson-monarch', 'titanium-glass',
    'sapphire-sovereign', 'amethyst-royale', 'rosegold-blush', 'bronze-imperial', 'arctic-pearl',
  ];
  const chosenTemplate = validTemplates.includes(template_id)
    ? template_id
    : 'obsidian-24k';

  db.prepare(`
    INSERT INTO vcards (
      user_id, template_id, display_name, title_line_1, title_line_2, company,
      tagline, bio, phone, email_public, website, linkedin, portrait_url, walkie_channel_code
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    chosenTemplate,
    String(full_name).trim().toUpperCase(),
    String(title || 'FOUNDER · EXECUTIVE').toUpperCase(),
    '24K VERIFIED MEMBER',
    String(company || 'PRIVATE ENTERPRISE').toUpperCase(),
    '24K Luxury Digital Identity · Verified Partner',
    `Welcome to ${full_name}'s official 24K Biz Card luxury hub.`,
    String(phone || '+1 301-555-2400'),
    normalizedEmail,
    `${baseSlug}.24kbizcard.com`,
    `linkedin.com/in/${baseSlug}`,
    '/assets/coachg-portrait.jpg',
    `CH-${newReferralCode}`
  );

  // Add default starter link (their own affiliate invite link!)
  db.prepare(`
    INSERT INTO profile_links (id, user_id, position, title, url, category, description, domain, badge_text)
    VALUES (?, ?, 1, ?, ?, 'affiliate', ?, '24kbizcard.com', '5-Tier Partner Link')
  `).run(
    uuidv4(),
    userId,
    'Get Your Own 24K Biz Card ($299 One-Time + 5-Tier Affiliate)',
    `/?ref=${newReferralCode}`,
    'Activate your luxury digital VCard and earn $100 / $50 / $25 / $15 / $10 automatically every 3 signups across 5 tiers.'
  );

  db.prepare(`
    INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json)
    VALUES (?, 1, 'Take Private Qualification Quiz', '60-sec interactive intake • Direct response', ?)
  `).run(userId, JSON.stringify(buildDefaultFunnelJson(String(full_name), String(company || '24K Partner'), baseSlug)));

  // Run 5-Tier Affiliate Engine ($100 / $50 / $25 / $15 / $10 auto-payout every 3 signups per tier!)
  const affiliateResult = processAffiliateSignup(userId, referrer?.id || null);

  // Record Trackify conversion event
  recordTrackifyEvent({
    owner_user_id: referrer?.id || userId,
    affiliate_code: referrer?.referral_code || newReferralCode,
    event_type: 'affiliate_signup',
    target_label: `New ${chosenBillingPlan === 'monthly' ? '$29/mo' : '$299 One-Time'} Member: ${full_name}`,
    target_url: `/u/${baseSlug}`,
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
    metadata: {
      new_user_id: userId,
      referred_by: referrer?.referral_code || 'direct',
      payouts_triggered: affiliateResult.payoutsTriggered,
    },
  });

  const authUser = {
    id: userId,
    email: normalizedEmail,
    role: 'member' as const,
    slug: baseSlug,
    full_name: String(full_name).trim(),
    referral_code: newReferralCode,
  };
  const token = signToken(authUser);
  res.cookie('24k_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 14 * 86400 * 1000 });
  res.status(201).json({ token, user: authUser, affiliateResult });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('24k_token');
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const full = db
    .prepare('SELECT id, email, role, slug, full_name, referral_code, billing_plan, subscription_status, subscription_price, affiliate_balance, affiliate_total_earned, created_at FROM users WHERE id = ?')
    .get(req.user!.id);
  res.json({ user: full });
});

// =========================================================================
// 3. USER WORKSPACE (VCARD, PORTRAIT UPLOAD, 10 LINKS, FUNNEL, LEADS)
// =========================================================================
app.get('/api/me/workspace', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const user = db
    .prepare('SELECT id, email, role, slug, full_name, referral_code, billing_plan, subscription_status, subscription_price, affiliate_balance, affiliate_total_earned, created_at FROM users WHERE id = ?')
    .get(userId);
  const vcard = db.prepare('SELECT * FROM vcards WHERE user_id = ?').get(userId);
  const links = db.prepare('SELECT * FROM profile_links WHERE user_id = ? ORDER BY position ASC').all(userId);
  const funnelRow = db.prepare('SELECT * FROM smart_funnels WHERE user_id = ?').get(userId) as any;
  const leads = db.prepare('SELECT * FROM funnel_leads WHERE owner_user_id = ? ORDER BY created_at DESC').all(userId);

  res.json({
    user,
    vcard,
    links,
    funnel: funnelRow
      ? {
          enabled: Boolean(funnelRow.enabled),
          trigger_label: funnelRow.trigger_label,
          trigger_sublabel: funnelRow.trigger_sublabel,
          funnel_json: JSON.parse(funnelRow.funnel_json),
          updated_at: funnelRow.updated_at,
        }
      : null,
    leads: leads.map((l: any) => ({ ...l, answers: JSON.parse(l.answers_json || '{}') })),
  });
});

app.put('/api/me/vcard', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const body = req.body || {};
  const allowed = [
    'template_id', 'display_name', 'title_line_1', 'title_line_2', 'title_line_3',
    'company', 'tagline', 'bio', 'phone', 'email_public', 'website', 'linkedin',
    'instagram', 'location', 'portrait_url', 'avatar_url', 'avatar_position', 'badge_label', 'accent_color',
    'qr_target_url', 'walkie_channel_code', 'walkie_status',
  ];
  const sets: string[] = [];
  const values: any[] = [];
  for (const key of allowed) {
    if (body[key] !== undefined) {
      sets.push(`${key} = ?`);
      values.push(String(body[key]));
    }
  }
  if (body.walkie_enabled !== undefined) {
    sets.push('walkie_enabled = ?');
    values.push(body.walkie_enabled ? 1 : 0);
  }
  if (sets.length > 0) {
    sets.push("updated_at = datetime('now')");
    values.push(userId);
    db.prepare(`UPDATE vcards SET ${sets.join(', ')} WHERE user_id = ?`).run(...values);
  }
  const updated = db.prepare('SELECT * FROM vcards WHERE user_id = ?').get(userId);
  res.json({ vcard: updated });
});

app.post('/api/me/portrait', requireAuth, upload.single('portrait'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No portrait image file uploaded.' });
    return;
  }
  const portraitUrl = `/uploads/${req.file.filename}`;
  db.prepare("UPDATE vcards SET portrait_url = ?, updated_at = datetime('now') WHERE user_id = ?").run(
    portraitUrl,
    req.user!.id
  );
  res.json({ portrait_url: portraitUrl });
});

app.post('/api/me/avatar', requireAuth, upload.single('avatar'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No top profile avatar image file uploaded.' });
    return;
  }
  const avatarUrl = `/uploads/${req.file.filename}`;
  db.prepare("UPDATE vcards SET avatar_url = ?, updated_at = datetime('now') WHERE user_id = ?").run(
    avatarUrl,
    req.user!.id
  );
  res.json({ avatar_url: avatarUrl });
});

app.post('/api/preview', requireAuth, async (req, res) => {
  const { url } = req.body || {};
  if (!url) {
    res.status(400).json({ error: 'URL is required.' });
    return;
  }
  const preview = await fetchLinkPreview(String(url));
  res.json({ preview });
});

app.post('/api/me/links', requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const { position, url, title, description, badge_text, category, preview_image } = req.body || {};
  if (!url) {
    res.status(400).json({ error: 'URL is required.' });
    return;
  }

  const existingLinks = db
    .prepare('SELECT * FROM profile_links WHERE user_id = ? ORDER BY position ASC')
    .all(userId) as any[];

  let targetPos = Number(position);
  if (!targetPos || targetPos < 1 || targetPos > 10) {
    const used = new Set(existingLinks.map((l) => Number(l.position)));
    targetPos = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((p) => !used.has(p)) || 0;
  }

  const existingSlot = existingLinks.find((l) => Number(l.position) === targetPos);
  if (!existingSlot && existingLinks.length >= 10) {
    res.status(400).json({ error: 'Maximum of 10 luxury links allowed per profile. Edit or remove an existing link first.' });
    return;
  }
  if (!targetPos) targetPos = 1;

  const preview = await fetchLinkPreview(String(url));
  const finalTitle = title?.trim() || preview.title;
  const finalDesc = description?.trim() || preview.description;
  const finalBadge = badge_text?.trim() || preview.badge_text;
  const finalCat = category?.trim() || preview.category;
  const finalImg = preview_image?.trim() || preview.preview_image;

  if (existingSlot) {
    db.prepare(`
      UPDATE profile_links
      SET title = ?, url = ?, category = ?, description = ?, preview_image = ?,
          favicon_url = ?, domain = ?, youtube_id = ?, badge_text = ?
      WHERE id = ?
    `).run(
      finalTitle, preview.url, finalCat, finalDesc, finalImg,
      preview.favicon_url, preview.domain, preview.youtube_id, finalBadge, existingSlot.id
    );
  } else {
    db.prepare(`
      INSERT INTO profile_links (id, user_id, position, title, url, category, description, preview_image, favicon_url, domain, youtube_id, badge_text)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(), userId, targetPos, finalTitle, preview.url, finalCat, finalDesc, finalImg,
      preview.favicon_url, preview.domain, preview.youtube_id, finalBadge
    );
  }

  const links = db.prepare('SELECT * FROM profile_links WHERE user_id = ? ORDER BY position ASC').all(userId);
  res.json({ links });
});

app.delete('/api/me/links/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM profile_links WHERE id = ? AND user_id = ?').run(String(req.params.id), req.user!.id);
  const links = db.prepare('SELECT * FROM profile_links WHERE user_id = ? ORDER BY position ASC').all(req.user!.id);
  res.json({ links });
});

// Smart Quiz Funnel (OpenFunnel) CRUD
app.put('/api/me/funnel', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const { enabled, trigger_label, trigger_sublabel, funnel_json } = req.body || {};
  const existing = db.prepare('SELECT * FROM smart_funnels WHERE user_id = ?').get(userId) as any;

  const finalEnabled = enabled !== undefined ? (enabled ? 1 : 0) : (existing ? existing.enabled : 1);
  const finalLabel = trigger_label ?? existing?.trigger_label ?? 'Private Qualification Quiz';
  const finalSub = trigger_sublabel ?? existing?.trigger_sublabel ?? '60-sec interactive intake';
  const finalJson = funnel_json
    ? (typeof funnel_json === 'string' ? funnel_json : JSON.stringify(funnel_json))
    : existing?.funnel_json;

  db.prepare(`
    INSERT INTO smart_funnels (user_id, enabled, trigger_label, trigger_sublabel, funnel_json, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      enabled = excluded.enabled,
      trigger_label = excluded.trigger_label,
      trigger_sublabel = excluded.trigger_sublabel,
      funnel_json = excluded.funnel_json,
      updated_at = datetime('now')
  `).run(userId, finalEnabled, finalLabel, finalSub, finalJson);

  res.json({
    funnel: {
      enabled: Boolean(finalEnabled),
      trigger_label: finalLabel,
      trigger_sublabel: finalSub,
      funnel_json: JSON.parse(finalJson),
    },
  });
});

app.patch('/api/me/leads/:id', requireAuth, (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'qualified', 'contacted', 'closed'].includes(status)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  const where = req.user!.role === 'admin' ? 'WHERE id = ?' : 'WHERE id = ? AND owner_user_id = ?';
  const params = req.user!.role === 'admin' ? [status, req.params.id] : [status, req.params.id, req.user!.id];
  db.prepare(`UPDATE funnel_leads SET status = ? ${where}`).run(...params);
  res.json({ ok: true });
});

app.delete('/api/me/leads/:id', requireAuth, (req, res) => {
  if (req.user!.role === 'admin') {
    db.prepare('DELETE FROM funnel_leads WHERE id = ?').run(String(req.params.id));
  } else {
    db.prepare('DELETE FROM funnel_leads WHERE id = ? AND owner_user_id = ?').run(String(req.params.id), req.user!.id);
  }
  res.json({ ok: true });
});

// =========================================================================
// 4. PUBLIC PROFILE, VCARD .VCF DOWNLOAD, LINK CLICK & OPENFUNNEL LEADS
// =========================================================================
app.get('/api/public/:slug', (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  const user = db
    .prepare('SELECT id, slug, full_name, referral_code, role FROM users WHERE lower(slug) = ?')
    .get(slug) as any;

  if (!user) {
    res.status(404).json({ error: '24K profile not found' });
    return;
  }

  const vcard = db.prepare('SELECT * FROM vcards WHERE user_id = ?').get(user.id);
  const links = db
    .prepare('SELECT * FROM profile_links WHERE user_id = ? AND is_active = 1 ORDER BY position ASC LIMIT 10')
    .all(user.id);
  const funnelRow = db.prepare('SELECT * FROM smart_funnels WHERE user_id = ?').get(user.id) as any;

  // Record Trackify profile view
  recordTrackifyEvent({
    owner_user_id: user.id,
    affiliate_code: user.referral_code,
    event_type: 'profile_view',
    target_label: `Profile: ${user.full_name}`,
    target_url: `/u/${user.slug}`,
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
  });

  res.json({
    user,
    vcard,
    links,
    funnel: funnelRow
      ? {
          enabled: Boolean(funnelRow.enabled),
          trigger_label: funnelRow.trigger_label,
          trigger_sublabel: funnelRow.trigger_sublabel,
          funnel_json: JSON.parse(funnelRow.funnel_json),
        }
      : { enabled: false },
  });
});

app.get('/api/public/:slug/vcard.vcf', (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  const user = db.prepare('SELECT id, slug, full_name, referral_code FROM users WHERE lower(slug) = ?').get(slug) as any;
  if (!user) {
    res.status(404).send('Not found');
    return;
  }
  const vcard = db.prepare('SELECT * FROM vcards WHERE user_id = ?').get(user.id) as any;

  recordTrackifyEvent({
    owner_user_id: user.id,
    affiliate_code: user.referral_code,
    event_type: 'vcard_download',
    target_label: `VCF + Card Download (${vcard.display_name})`,
    target_url: `/api/public/${slug}/vcard.vcf`,
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
  });

  // Embed portrait image inside VCF PHOTO field if local file exists!
  let photoLine = '';
  try {
    if (vcard.portrait_url && (vcard.portrait_url.startsWith('/assets/') || vcard.portrait_url.startsWith('/uploads/'))) {
      const absImg = path.resolve(process.cwd(), 'public', vcard.portrait_url.replace(/^\//, ''));
      if (fs.existsSync(absImg)) {
        const b64 = fs.readFileSync(absImg).toString('base64');
        const type = absImg.endsWith('.png') ? 'PNG' : 'JPEG';
        photoLine = `PHOTO;ENCODING=b;TYPE=${type}:${b64}`;
      }
    }
  } catch {
    // skip photo embed on error
  }

  const titleJoined = [vcard.title_line_1, vcard.title_line_2, vcard.title_line_3].filter(Boolean).join(' ');
  const websiteFull = vcard.website
    ? (vcard.website.startsWith('http') ? vcard.website : `https://${vcard.website}`)
    : '';
  const linkedinFull = vcard.linkedin
    ? (vcard.linkedin.startsWith('http') ? vcard.linkedin : `https://${vcard.linkedin}`)
    : '';

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${vcard.display_name}`,
    `N:${vcard.display_name};;;;`,
    vcard.company ? `ORG:${vcard.company}` : '',
    titleJoined ? `TITLE:${titleJoined}` : '',
    vcard.phone ? `TEL;TYPE=WORK,VOICE:${vcard.phone}` : '',
    vcard.email_public ? `EMAIL;TYPE=PREF,INTERNET:${vcard.email_public}` : '',
    websiteFull ? `URL:${websiteFull}` : '',
    linkedinFull ? `X-SOCIALPROFILE;TYPE=linkedin:${linkedinFull}` : '',
    vcard.bio ? `NOTE:${vcard.bio.replace(/\r?\n/g, ' ')} | 24K Biz Card` : 'NOTE:24K Biz Card Digital Identity',
    photoLine,
    'END:VCARD',
  ].filter(Boolean);

  res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${slug}-24k-vcard.vcf"`);
  res.send(lines.join('\r\n'));
});

app.post('/api/public/:slug/link/:linkId/click', (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  const user = db.prepare('SELECT id, referral_code FROM users WHERE lower(slug) = ?').get(slug) as any;
  const link = db.prepare('SELECT * FROM profile_links WHERE id = ?').get(req.params.linkId) as any;

  if (link) {
    db.prepare('UPDATE profile_links SET clicks_count = clicks_count + 1 WHERE id = ?').run(link.id);
    recordTrackifyEvent({
      owner_user_id: user?.id || link.user_id,
      affiliate_code: user?.referral_code || '',
      event_type: link.category === 'affiliate' ? 'affiliate_click' : 'link_click',
      target_label: link.title,
      target_url: link.url,
      referrer_url: req.get('referer') || '',
      ip_address: getClientIp(req),
      user_agent: req.get('user-agent') || '',
    });
  }
  res.json({ ok: true });
});

// OpenFunnel Lead Ingest & Step Telemetry
app.post('/api/public/:slug/funnel/lead', (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  const owner = db.prepare('SELECT id, referral_code, full_name FROM users WHERE lower(slug) = ?').get(slug) as any;
  if (!owner) {
    res.status(404).json({ error: 'Profile not found' });
    return;
  }

  const body = req.body || {};
  const fields = body.fields || body.form || body;
  const answers = body.answers || {};
  const utm = body.utm || {};

  const name = String(fields.name || fields.full_name || body.name || 'VIP Prospect').trim();
  const email = String(fields.email || body.email || '').trim();
  const phone = String(fields.phone || body.phone || '').trim();

  // Compute smart qualification score
  let score = 78;
  const answerText = JSON.stringify(answers).toLowerCase();
  if (answerText.includes('immediate') || answerText.includes('1m') || answerText.includes('capital')) score += 16;
  if (phone) score += 4;
  score = Math.min(99, score);

  const leadId = uuidv4();
  db.prepare(`
    INSERT INTO funnel_leads (
      id, owner_user_id, funnel_slug, name, email, phone, answers_json, score, status,
      utm_source, utm_campaign, ref_code, ip_address, user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?)
  `).run(
    leadId,
    owner.id,
    body.funnelSlug || `${slug}-vip-funnel`,
    name,
    email,
    phone,
    JSON.stringify(answers),
    score,
    String(utm.utm_source || body.utm_source || '24k_profile'),
    String(utm.utm_campaign || body.utm_campaign || ''),
    String(utm.ref || body.ref || owner.referral_code),
    getClientIp(req),
    req.get('user-agent') || ''
  );

  recordTrackifyEvent({
    owner_user_id: owner.id,
    affiliate_code: owner.referral_code,
    event_type: 'funnel_lead',
    target_label: `Quiz Lead: ${name} (${email || phone || 'captured'})`,
    target_url: `/u/${slug}`,
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
    metadata: { leadId, score },
  });

  res.status(201).json({ ok: true, id: leadId, score });
});

app.post('/api/public/:slug/funnel/event', (req, res) => {
  const slug = String(req.params.slug).toLowerCase();
  const owner = db.prepare('SELECT id, referral_code FROM users WHERE lower(slug) = ?').get(slug) as any;
  if (owner) {
    const { type, stepId } = req.body || {};
    recordTrackifyEvent({
      owner_user_id: owner.id,
      affiliate_code: owner.referral_code,
      event_type: type === 'open' ? 'funnel_open' : 'funnel_step',
      target_label: `OpenFunnel ${type || 'step'} (${stepId || 'start'})`,
      target_url: `/u/${slug}`,
      referrer_url: req.get('referer') || '',
      ip_address: getClientIp(req),
      user_agent: req.get('user-agent') || '',
    });
  }
  res.json({ ok: true });
});

// =========================================================================
// 5. 5-TIER AFFILIATE SYSTEM & TRACKIFY USER DASHBOARD
// =========================================================================
app.post('/api/ref/:code/track', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const owner = db
    .prepare('SELECT id, referral_code, full_name, slug FROM users WHERE upper(referral_code) = ? OR lower(slug) = lower(?)')
    .get(code, code) as any;

  if (owner) {
    recordTrackifyEvent({
      owner_user_id: owner.id,
      affiliate_code: owner.referral_code,
      event_type: 'affiliate_click',
      target_label: `Referral Link Visit (${owner.referral_code})`,
      target_url: `/?ref=${owner.referral_code}`,
      referrer_url: req.get('referer') || '',
      ip_address: getClientIp(req),
      user_agent: req.get('user-agent') || '',
    });
    res.json({ ok: true, referrer: { full_name: owner.full_name, referral_code: owner.referral_code, slug: owner.slug } });
    return;
  }
  res.json({ ok: false });
});

app.get('/api/me/affiliate', requireAuth, (req, res) => {
  const userId = req.user!.id;
  const user = db
    .prepare('SELECT id, referral_code, slug, affiliate_balance, affiliate_total_earned FROM users WHERE id = ?')
    .get(userId) as any;

  const referrals = db
    .prepare(`
      SELECT ar.id, ar.tier, ar.created_at,
             u.full_name, u.email, u.slug, u.subscription_status, u.subscription_price
      FROM affiliate_referrals ar
      JOIN users u ON u.id = ar.referred_user_id
      WHERE ar.referrer_id = ?
      ORDER BY ar.tier ASC, ar.created_at DESC
    `)
    .all(userId) as any[];

  const payouts = db
    .prepare('SELECT * FROM affiliate_payouts WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId);

  const tierLabels: Record<number, string> = {
    1: 'Direct Referrals',
    2: 'Level 2 Network',
    3: 'Level 3 Network',
    4: 'Level 4 (L3 Signups)',
    5: 'Level 5 (Org Tree Top)',
  };

  const tierBreakdown = [1, 2, 3, 4, 5].map((tier) => {
    const tierRefs = referrals.filter((r) => Number(r.tier) === tier);
    const count = tierRefs.length;
    const completedCycles = Math.floor(count / 3);
    const progressInCycle = count % 3;
    const payoutPer3 = AFFILIATE_TIER_PAYOUTS[tier] ?? 10;
    return {
      tier,
      label: tierLabels[tier],
      payoutPer3,
      signups: count,
      payoutsEarned: completedCycles * payoutPer3,
      progressTowardNext100: progressInCycle,
      neededForNext100: 3 - progressInCycle,
      members: tierRefs,
    };
  });

  const affClicks = (db
    .prepare("SELECT COUNT(*) as c FROM trackify_events WHERE affiliate_code = ? AND event_type = 'affiliate_click'")
    .get(user.referral_code) as any)?.c || 0;

  res.json({
    referral_code: user.referral_code,
    referral_url: `/?ref=${user.referral_code}`,
    affiliate_balance: Number(user.affiliate_balance || 0),
    affiliate_total_earned: Number(user.affiliate_total_earned || 0),
    total_network_signups: referrals.length,
    direct_tier1_signups: tierBreakdown[0].signups,
    progress_to_next_100: tierBreakdown[0].progressTowardNext100,
    affiliate_clicks: Number(affClicks),
    tierBreakdown,
    payouts,
  });
});

app.get('/api/me/trackify', requireAuth, (req, res) => {
  res.json(getTrackifySummary(req.user!.id));
});

// =========================================================================
// 6. 2-WAY WALKIE-TALKIE PUSH-TO-TALK COMMS ENGINE (PUBLIC + USERS + ADMIN)
// =========================================================================
app.get('/api/walkie/channels', (_req, res) => {
  const profiles = db
    .prepare(`
      SELECT u.id, u.slug, u.full_name, v.display_name, v.company, v.walkie_enabled, v.walkie_channel_code, v.walkie_status, v.portrait_url
      FROM users u
      JOIN vcards v ON v.user_id = u.id
      WHERE v.walkie_enabled = 1
      ORDER BY u.role DESC, u.created_at ASC
    `)
    .all() as any[];

  const channels = [
    {
      slug: 'global-24k',
      name: '24K Global Members Radio',
      code: 'CH-24K-GLOBAL',
      status: 'online',
      presence: getChannelPresence('global-24k'),
    },
    ...profiles.map((p) => ({
      slug: p.slug,
      name: `${p.display_name} Direct Line`,
      code: p.walkie_channel_code || `CH-${p.slug.toUpperCase()}`,
      status: p.walkie_status || 'online',
      portrait_url: p.portrait_url,
      presence: getChannelPresence(p.slug),
    })),
  ];

  res.json({ channels });
});

app.get('/api/walkie/:channel/history', (req, res) => {
  const channel = String(req.params.channel).toLowerCase();
  res.json({
    channel,
    presence: getChannelPresence(channel),
    messages: getWalkieHistory(channel, 40),
  });
});

app.get('/api/walkie/:channel/stream', (req, res) => {
  const channel = String(req.params.channel).toLowerCase();
  const displayName = String(req.query.name || req.user?.full_name || 'VIP Visitor').slice(0, 48);
  const role = req.user
    ? (req.user.slug === channel ? 'owner' : 'member')
    : 'public';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const subId = uuidv4();
  addWalkieSubscriber({ id: subId, channelSlug: channel, displayName, role, res });

  res.write(`event: connected\ndata: ${JSON.stringify({ subId, presence: getChannelPresence(channel) })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    removeWalkieSubscriber(subId);
  });
});

app.post('/api/walkie/:channel/speaking', (req, res) => {
  const channel = String(req.params.channel).toLowerCase();
  const { speaking, sender_name } = req.body || {};
  const role = req.user ? (req.user.slug === channel ? 'owner' : 'member') : 'public';
  setChannelSpeaking(channel, sender_name || req.user?.full_name || 'VIP Visitor', role, Boolean(speaking));
  res.json({ ok: true });
});

app.post('/api/walkie/:channel/transmit', async (req, res) => {
  const channel = String(req.params.channel).toLowerCase();
  const {
    sender_name,
    sender_email,
    reply_to_id,
    reply_to_name,
    reply_to_email,
    audio_data,
    text_note,
    duration_ms,
  } = req.body || {};

  const owner = db
    .prepare(`
      SELECT u.id, u.email, u.full_name, u.referral_code, v.email_public, v.display_name
      FROM users u
      LEFT JOIN vcards v ON v.user_id = u.id
      WHERE lower(u.slug) = ?
    `)
    .get(channel) as any;

  const role: 'owner' | 'member' | 'public' = req.user
    ? (req.user.slug === channel || (req.user.role === 'admin' && channel === 'global-24k') ? 'owner' : 'member')
    : 'public';

  const cleanSenderEmail = String(sender_email || req.user?.email || '').trim().toLowerCase().slice(0, 120);
  if (role === 'public' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanSenderEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address so you receive reply notifications.' });
    return;
  }

  // Resolve explicit Reply-To target (or auto-target latest visitor with email when owner replies)
  let resolvedReplyId = String(reply_to_id || '').trim();
  let resolvedReplyName = String(reply_to_name || '').trim().slice(0, 48);
  let resolvedReplyEmail = String(reply_to_email || '').trim().toLowerCase().slice(0, 120);

  if (resolvedReplyId && !resolvedReplyEmail) {
    const targetMsg = db
      .prepare('SELECT sender_name, sender_email FROM walkie_messages WHERE id = ?')
      .get(resolvedReplyId) as { sender_name?: string; sender_email?: string } | undefined;
    if (targetMsg) {
      if (!resolvedReplyName) resolvedReplyName = targetMsg.sender_name || '';
      if (targetMsg.sender_email) resolvedReplyEmail = targetMsg.sender_email;
    }
  } else if (role === 'owner' && !resolvedReplyEmail) {
    const latestGuest = db
      .prepare("SELECT id, sender_name, sender_email FROM walkie_messages WHERE channel_slug = ? AND sender_role != 'owner' AND sender_email != '' ORDER BY created_at DESC LIMIT 1")
      .get(channel) as { id?: string; sender_name?: string; sender_email?: string } | undefined;
    if (latestGuest?.sender_email) {
      resolvedReplyId = latestGuest.id || '';
      resolvedReplyName = latestGuest.sender_name || '';
      resolvedReplyEmail = latestGuest.sender_email;
    }
  }

  const msgId = uuidv4();
  const safeSender = String(sender_name || req.user?.full_name || 'VIP Visitor').slice(0, 48);
  const safeText = typeof text_note === 'string' ? text_note.slice(0, 500) : '';
  const safeDuration = Number(duration_ms) || 0;

  // Save & transcode incoming browser audio into universal all-browser MP3/WAV asset
  const audioAsset =
    typeof audio_data === 'string' && audio_data.startsWith('data:audio/')
      ? saveUniversalWalkieAudio(msgId, audio_data)
      : null;

  const msg = saveAndBroadcastWalkieTransmission({
    id: msgId,
    channelSlug: channel,
    ownerUserId: owner?.id || null,
    senderName: safeSender,
    senderEmail: cleanSenderEmail,
    senderRole: role,
    senderUserId: req.user?.id || null,
    replyToId: resolvedReplyId,
    replyToName: resolvedReplyName,
    replyToEmail: resolvedReplyEmail,
    audioData: audioAsset?.universalDataUrl || (typeof audio_data === 'string' ? audio_data : ''),
    audioUrl: audioAsset?.publicUrl || '',
    textNote: safeText,
    durationMs: safeDuration,
  });

  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  const baseUrl = `${proto}://${host}`;

  // Bidirectional Email Notifications:
  // 1) Public/Member -> Owner: email profile owner with voice note attached
  // 2) Owner -> Public Visitor (Reply): email visitor with owner's voice/text reply attached!
  let emailNotification: any = null;
  if (owner && role !== 'owner') {
    const recipientEmail = owner.email || owner.email_public;
    if (recipientEmail) {
      try {
        emailNotification = await notifyOwnerOfWalkieMessage({
          messageId: msgId,
          ownerUserId: owner.id,
          ownerEmail: recipientEmail,
          ownerName: owner.full_name || owner.display_name || channel,
          channelSlug: channel,
          senderName: safeSender,
          senderEmail: cleanSenderEmail,
          textNote: safeText,
          durationMs: safeDuration,
          audioAsset,
          baseUrl,
        });
      } catch {
        // Non-blocking notification failure
      }
    }
  } else if (owner && role === 'owner' && resolvedReplyEmail && resolvedReplyEmail !== owner.email?.toLowerCase()) {
    try {
      emailNotification = await notifyVisitorOfOwnerReply({
        messageId: msgId,
        ownerUserId: owner.id,
        ownerName: owner.full_name || owner.display_name || safeSender,
        ownerEmail: owner.email || owner.email_public,
        channelSlug: channel,
        visitorName: resolvedReplyName || 'Guest',
        visitorEmail: resolvedReplyEmail,
        textNote: safeText,
        durationMs: safeDuration,
        audioAsset,
        baseUrl,
      });
    } catch {
      // Non-blocking notification failure
    }
  }

  recordTrackifyEvent({
    owner_user_id: owner?.id || req.user?.id || null,
    affiliate_code: owner?.referral_code || '',
    event_type: 'walkie_ptt',
    target_label: `PTT ${audioAsset ? 'Voice' : 'Text'} on ${channel}`,
    target_url: `/u/${channel}`,
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
  });

  res.status(201).json({ message: msg, email_notified: emailNotification });
});

app.get('/api/me/walkie-notifications', requireAuth, (req, res) => {
  const notifications = db
    .prepare('SELECT * FROM walkie_email_notifications WHERE owner_user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user!.id);
  res.json({
    smtp_configured: isSmtpConfigured(),
    account_email: req.user!.email,
    notifications,
  });
});

// =========================================================================
// 7. GEMINI ANTIGRAVITY STUDIO AGENT ROUTE
// =========================================================================
app.post('/api/agent/chat', requireAuth, async (req, res) => {
  const { message, previousInteractionId, model } = req.body || {};
  if (!message || !String(message).trim()) {
    res.status(400).json({ error: 'Message is required.' });
    return;
  }
  try {
    const result = await runAntigravityAgentChat({
      userId: req.user!.id,
      message: String(message).trim(),
      previousInteractionId: previousInteractionId || null,
      model: model || 'gemini-4-hydrogen',
    });
    res.json(result);
  } catch (err: any) {
    console.error('Antigravity Agent Error:', err);
    res.status(500).json({
      error: err?.message || 'Antigravity Agent encountered an error.',
    });
  }
});

// =========================================================================
// 7B. DONE-FOR-YOU CONCIERGE ($3,997/MO) INTAKE ROUTE
// =========================================================================
app.post('/api/concierge/request', (req, res) => {
  const {
    account_type,
    seats_count,
    full_name,
    email,
    phone,
    organization,
    website,
    preferred_template,
    links_to_include,
    brand_assets_url,
    funnel_goals,
    ref_code,
  } = req.body || {};

  if (!full_name || !email) {
    res.status(400).json({ error: 'Primary contact name and email are required.' });
    return;
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO concierge_requests (
      id, account_type, seats_count, full_name, email, phone, organization, website,
      preferred_template, links_to_include, brand_assets_url, funnel_goals, ref_code, monthly_price, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 3997, 'new')
  `).run(
    id,
    String(account_type || 'business'),
    String(seats_count || '2–5 Team Cards'),
    String(full_name).trim(),
    String(email).trim(),
    String(phone || '').trim(),
    String(organization || '').trim(),
    String(website || '').trim(),
    String(preferred_template || 'obsidian-24k'),
    String(links_to_include || '').trim(),
    String(brand_assets_url || '').trim(),
    String(funnel_goals || '').trim(),
    String(ref_code || '').trim()
  );

  recordTrackifyEvent({
    owner_user_id: null,
    affiliate_code: String(ref_code || ''),
    event_type: 'concierge_inquiry',
    target_label: `$3,997/mo DFY Concierge: ${organization || full_name} (${seats_count || account_type})`,
    target_url: '/#concierge',
    referrer_url: req.get('referer') || '',
    ip_address: getClientIp(req),
    user_agent: req.get('user-agent') || '',
    metadata: { id, account_type, seats_count, monthly_price: 3997 },
  });

  res.status(201).json({ ok: true, id });
});

app.patch('/api/admin/concierge/:id', requireAdmin, (req, res) => {
  const { status } = req.body || {};
  if (!['new', 'onboarding', 'active', 'archived'].includes(status)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  db.prepare('UPDATE concierge_requests SET status = ? WHERE id = ?').run(status, String(req.params.id));
  res.json({ ok: true });
});

// =========================================================================
// 8. ADMIN MASTER DASHBOARD ROUTES (coachg & kingwizemusic)
// =========================================================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const users = db
    .prepare(`
      SELECT u.id, u.email, u.role, u.slug, u.full_name, u.referral_code,
             u.billing_plan, u.subscription_status, u.subscription_price, u.affiliate_balance,
             u.affiliate_total_earned, u.created_at,
             v.template_id, v.company, v.portrait_url, v.walkie_enabled,
             (SELECT COUNT(*) FROM affiliate_referrals ar WHERE ar.referrer_id = u.id AND ar.tier = 1) as tier1_signups,
             (SELECT COUNT(*) FROM affiliate_referrals ar WHERE ar.referrer_id = u.id) as total_downline,
             (SELECT COUNT(*) FROM funnel_leads fl WHERE fl.owner_user_id = u.id) as leads_count
      FROM users u
      LEFT JOIN vcards v ON v.user_id = u.id
      ORDER BY u.role ASC, u.created_at DESC
    `)
    .all() as any[];

  const payouts = db
    .prepare(`
      SELECT ap.*, u.full_name, u.email, u.referral_code
      FROM affiliate_payouts ap
      JOIN users u ON u.id = ap.user_id
      ORDER BY ap.created_at DESC
      LIMIT 50
    `)
    .all();

  const leads = db
    .prepare(`
      SELECT fl.*, u.full_name as owner_name, u.slug as owner_slug
      FROM funnel_leads fl
      JOIN users u ON u.id = fl.owner_user_id
      ORDER BY fl.created_at DESC
      LIMIT 100
    `)
    .all()
    .map((l: any) => ({ ...l, answers: JSON.parse(l.answers_json || '{}') }));

  const trackify = getTrackifySummary();
  const conciergeRequests = db
    .prepare('SELECT * FROM concierge_requests ORDER BY created_at DESC LIMIT 50')
    .all();
  const webhookSetting = db
    .prepare("SELECT value FROM platform_settings WHERE key = 'trackify_discord_webhook'")
    .get() as { value: string } | undefined;

  const activeSubscribers = users.filter((u) => u.subscription_status === 'active').length;
  const totalRevenue = users
    .filter((u) => u.subscription_status === 'active')
    .reduce((sum, u) => sum + Number(u.subscription_price || 299), 0);
  const totalPayouts = (db.prepare('SELECT COALESCE(SUM(amount), 0) as s FROM affiliate_payouts').get() as any)?.s || 0;

  res.json({
    kpis: {
      totalUsers: users.length,
      activeSubscribers,
      mrr: totalRevenue,
      totalPayouts: Number(totalPayouts),
      totalLeads: leads.length,
      totalTrackifyEvents: trackify.totalEvents,
    },
    users,
    payouts,
    leads,
    conciergeRequests,
    trackify,
    settings: {
      trackify_discord_webhook: webhookSetting?.value || '',
      smtp_host: getSmtpConfig().host,
      smtp_port: getSmtpConfig().port,
      smtp_user: getSmtpConfig().user,
      smtp_from: getSmtpConfig().from,
      smtp_configured: isSmtpConfigured(),
      platform_fee_one_time: 299,
      monthly_alt_price: 29,
      tier_payouts: AFFILIATE_TIER_PAYOUTS,
    },
  });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const {
    trackify_discord_webhook,
    smtp_host,
    smtp_port,
    smtp_user,
    smtp_pass,
    smtp_from,
  } = req.body || {};
  const upsert = db.prepare(
    "INSERT OR REPLACE INTO platform_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))"
  );
  if (trackify_discord_webhook !== undefined) upsert.run('trackify_discord_webhook', String(trackify_discord_webhook).trim());
  if (smtp_host !== undefined) upsert.run('smtp_host', String(smtp_host).trim());
  if (smtp_port !== undefined) upsert.run('smtp_port', String(smtp_port).trim());
  if (smtp_user !== undefined) upsert.run('smtp_user', String(smtp_user).trim());
  if (smtp_pass !== undefined && String(smtp_pass).trim()) upsert.run('smtp_pass', String(smtp_pass).trim());
  if (smtp_from !== undefined) upsert.run('smtp_from', String(smtp_from).trim());
  res.json({ ok: true, smtp_configured: isSmtpConfigured() });
});

app.post('/api/admin/test-email', requireAdmin, async (req, res) => {
  const toEmail = String(req.body?.to_email || req.user!.email).trim();
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  try {
    const result = await sendTestWalkieEmail(toEmail, `${proto}://${host}`);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Test email failed.' });
  }
});

// Serve built SPA in production (handles all deep links like /u/coachg, /u/kingwize, /dashboard)
const DIST_DIR = path.resolve(process.cwd(), 'dist');
app.use(express.static(DIST_DIR));
app.use((req, res, next) => {
  if (
    req.method === 'GET' &&
    !req.path.startsWith('/api/') &&
    !req.path.startsWith('/pixel') &&
    !req.path.startsWith('/track') &&
    !req.path.startsWith('/uploads') &&
    !req.path.startsWith('/assets')
  ) {
    const indexPath = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile('index.html', { root: DIST_DIR });
      return;
    }
  }
  next();
});

app.listen(PORT, () => {
  console.log(`24K Biz Card SaaS Server running on http://localhost:${PORT}`);
});
