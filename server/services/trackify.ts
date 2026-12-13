/**
 * Native Trackify Telemetry Engine
 * Adapted & expanded from https://github.com/h9zdev/Trackify (MIT/CC attribution to Hay.Bnz / h9zdev)
 * Supports 1x1 transparent GIF pixel hits (/pixel, /pixel/:id), behavioral click telemetry (/user_behavior, /track),
 * affiliate attribution, real-time SQLite persistence for User & Admin dashboards, and optional Discord Webhook alerts.
 */
import { v4 as uuidv4 } from 'uuid';
import type { Request } from 'express';
import { db } from '../db.js';

// Authentic 1x1 transparent GIF buffer (matching h9zdev/Trackify)
export const TRACKIFY_PIXEL_GIF = Buffer.from(
  '4749463839610100010080ff00ffffff0000002c00000000010001000002024c01003b',
  'hex'
);

export function parseUserAgent(ua: string = '') {
  const lower = ua.toLowerCase();
  let device_type = 'Desktop';
  if (/iphone|ipad|ipod/.test(lower)) device_type = 'iPhone iOS';
  else if (/android/.test(lower)) device_type = 'Android Mobile';
  else if (/macintosh|mac os/.test(lower)) device_type = 'Desktop macOS';
  else if (/windows/.test(lower)) device_type = 'Desktop Windows';

  let browser = 'Other';
  if (/edg\//.test(lower)) browser = 'Edge';
  else if (/chrome\//.test(lower) && !/edg\//.test(lower)) browser = 'Chrome';
  else if (/safari\//.test(lower) && !/chrome\//.test(lower)) browser = 'Safari';
  else if (/firefox\//.test(lower)) browser = 'Firefox';

  return { device_type, browser };
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || req.ip || '127.0.0.1';
}

export interface TrackifyEventInput {
  owner_user_id?: string | null;
  affiliate_code?: string;
  event_type: string;
  target_label?: string;
  target_url?: string;
  referrer_url?: string;
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, unknown>;
}

export function recordTrackifyEvent(input: TrackifyEventInput) {
  const id = uuidv4();
  const ua = input.user_agent || '';
  const { device_type, browser } = parseUserAgent(ua);

  db.prepare(`
    INSERT INTO trackify_events (
      id, owner_user_id, affiliate_code, event_type, target_label, target_url,
      referrer_url, ip_address, user_agent, device_type, browser, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.owner_user_id ?? null,
    input.affiliate_code || '',
    input.event_type,
    input.target_label || '',
    input.target_url || '',
    input.referrer_url || '',
    input.ip_address || '',
    ua,
    device_type,
    browser,
    JSON.stringify(input.metadata || {})
  );

  // Fire-and-forget Discord webhook if configured in platform_settings (matching Trackify's send_to_discord)
  const webhookRow = db
    .prepare("SELECT value FROM platform_settings WHERE key = 'trackify_discord_webhook'")
    .get() as { value: string } | undefined;

  const webhookUrl = webhookRow?.value?.trim();
  if (webhookUrl && webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
    const discordPayload = {
      content: `24K Biz Card • Trackify Event: **${input.event_type}**`,
      embeds: [
        {
          title: '24K Trackify Telemetry',
          color: 0xd4af37,
          fields: [
            { name: 'Event ID', value: id, inline: true },
            { name: 'Type', value: input.event_type, inline: true },
            { name: 'Affiliate Code', value: input.affiliate_code || 'Direct', inline: true },
            { name: 'IP Address', value: input.ip_address || 'Unknown', inline: true },
            { name: 'Device / Browser', value: `${device_type} / ${browser}`, inline: true },
            { name: 'Target', value: input.target_label || input.target_url || 'N/A', inline: false },
            { name: 'Referrer', value: input.referrer_url || 'Direct', inline: false },
          ],
          timestamp: new Date().toISOString(),
        },
      ],
    };
    fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discordPayload),
    }).catch(() => {});
  }

  return id;
}

export function getTrackifySummary(ownerUserId?: string) {
  const where = ownerUserId ? 'WHERE owner_user_id = ?' : '';
  const params = ownerUserId ? [ownerUserId] : [];

  const totalsByType = db
    .prepare(`SELECT event_type, COUNT(*) as count FROM trackify_events ${where} GROUP BY event_type`)
    .all(...params) as Array<{ event_type: string; count: number }>;

  const counts: Record<string, number> = {};
  let totalEvents = 0;
  for (const row of totalsByType) {
    counts[row.event_type] = Number(row.count);
    totalEvents += Number(row.count);
  }

  const dailySeries = db
    .prepare(`
      SELECT substr(created_at, 1, 10) as day,
             COUNT(*) as total,
             SUM(CASE WHEN event_type IN ('profile_view', 'pixel_hit') THEN 1 ELSE 0 END) as views,
             SUM(CASE WHEN event_type IN ('link_click', 'affiliate_click') THEN 1 ELSE 0 END) as clicks,
             SUM(CASE WHEN event_type IN ('vcard_download', 'funnel_lead', 'affiliate_signup') THEN 1 ELSE 0 END) as conversions
      FROM trackify_events
      ${where}
      GROUP BY substr(created_at, 1, 10)
      ORDER BY day ASC
      LIMIT 14
    `)
    .all(...params);

  const devices = db
    .prepare(`SELECT device_type as name, COUNT(*) as value FROM trackify_events ${where} GROUP BY device_type ORDER BY value DESC`)
    .all(...params);

  const topReferrers = db
    .prepare(`
      SELECT COALESCE(NULLIF(referrer_url, ''), 'Direct / NFC / QR') as referrer, COUNT(*) as count
      FROM trackify_events ${where}
      GROUP BY referrer
      ORDER BY count DESC
      LIMIT 8
    `)
    .all(...params);

  const recentEvents = db
    .prepare(`
      SELECT id, owner_user_id, affiliate_code, event_type, target_label, target_url,
             referrer_url, ip_address, device_type, browser, created_at
      FROM trackify_events
      ${where}
      ORDER BY created_at DESC
      LIMIT 50
    `)
    .all(...params);

  return {
    totalEvents,
    counts,
    dailySeries,
    devices,
    topReferrers,
    recentEvents,
  };
}
