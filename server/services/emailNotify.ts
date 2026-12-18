/**
 * 24K Biz Card — Universal Walkie-Talkie Audio & Owner Email Notification Service
 * - Saves & transcodes incoming browser voice recordings (webm/ogg/mp4/wav) into universal
 *   all-browser playable MP3 (via FFmpeg when available) so iOS Safari, Chrome, Firefox, Edge,
 *   and every email client can play back voice notes seamlessly.
 * - Sends luxury branded email notifications to the profile owner's account email with the
 *   voice note attached directly + direct playback/reply links.
 * - Logs every notification in SQLite (`walkie_email_notifications`) for dashboard visibility.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import nodemailer from 'nodemailer';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db.js';

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export interface SavedAudioAsset {
  filePath: string;
  publicUrl: string;
  filename: string;
  mimeType: string;
  universalDataUrl: string;
}

function getExtForMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return 'm4a';
  if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
  if (m.includes('wav')) return 'wav';
  if (m.includes('ogg')) return 'ogg';
  return 'webm';
}

/**
 * Decodes a data:audio/...;base64,... string, saves it under public/uploads/,
 * and transcodes webm/ogg to universal MP3 via FFmpeg when available so Safari/iOS
 * and email clients can play it cleanly.
 */
export function saveUniversalWalkieAudio(messageId: string, audioDataUrl: string): SavedAudioAsset | null {
  if (!audioDataUrl || !audioDataUrl.startsWith('data:audio/')) return null;

  const match = audioDataUrl.match(/^data:(audio\/[^;]+)(?:;[^,]*)?;base64,(.+)$/i);
  if (!match) return null;

  const rawMime = match[1].toLowerCase();
  const rawBuffer = Buffer.from(match[2], 'base64');
  if (rawBuffer.length < 32) return null;

  const rawExt = getExtForMime(rawMime);
  const rawFilename = `walkie-${messageId}.${rawExt}`;
  const rawPath = path.join(UPLOADS_DIR, rawFilename);
  fs.writeFileSync(rawPath, rawBuffer);

  // If already universal (mp3, wav, m4a/mp4), keep directly; otherwise transcode webm/ogg -> mp3 via ffmpeg
  if (rawExt === 'webm' || rawExt === 'ogg') {
    const mp3Filename = `walkie-${messageId}.mp3`;
    const mp3Path = path.join(UPLOADS_DIR, mp3Filename);
    try {
      execFileSync(
        'ffmpeg',
        ['-y', '-hide_banner', '-loglevel', 'error', '-i', rawPath, '-ar', '44100', '-ac', '1', '-b:a', '128k', mp3Path],
        { timeout: 12000 }
      );
      if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 100) {
        const mp3Buf = fs.readFileSync(mp3Path);
        try { fs.unlinkSync(rawPath); } catch {}
        return {
          filePath: mp3Path,
          publicUrl: `/uploads/${mp3Filename}`,
          filename: mp3Filename,
          mimeType: 'audio/mpeg',
          universalDataUrl: `data:audio/mpeg;base64,${mp3Buf.toString('base64')}`,
        };
      }
    } catch {
      // FFmpeg unavailable or unsupported stream — gracefully keep original recording
    }
  }

  return {
    filePath: rawPath,
    publicUrl: `/uploads/${rawFilename}`,
    filename: rawFilename,
    mimeType: rawMime,
    universalDataUrl: audioDataUrl,
  };
}

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  secure: boolean;
}

export function getSmtpConfig(): SmtpConfig {
  const rows = db
    .prepare("SELECT key, value FROM platform_settings WHERE key LIKE 'smtp_%'")
    .all() as Array<{ key: string; value: string }>;
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  const host = (map.smtp_host || process.env.SMTP_HOST || '').trim();
  const port = Number(map.smtp_port || process.env.SMTP_PORT || 587) || 587;
  const user = (map.smtp_user || process.env.SMTP_USER || '').trim();
  const pass = (map.smtp_pass || process.env.SMTP_PASS || '').trim();
  const from = (map.smtp_from || process.env.SMTP_FROM || user || 'notifications@24kbizcard.com').trim();

  return {
    host,
    port,
    user,
    pass,
    from,
    secure: port === 465,
  };
}

export function isSmtpConfigured(): boolean {
  const cfg = getSmtpConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

export async function notifyOwnerOfWalkieMessage(params: {
  messageId: string;
  ownerUserId: string;
  ownerEmail: string;
  ownerName: string;
  channelSlug: string;
  senderName: string;
  senderEmail?: string;
  textNote?: string;
  durationMs?: number;
  audioAsset?: SavedAudioAsset | null;
  baseUrl?: string;
}) {
  const notifId = uuidv4();
  const createdAt = new Date().toISOString();
  const isVoice = Boolean(params.audioAsset);
  const durationSec = Math.max(1, Math.round((params.durationMs || 1000) / 1000));
  const baseUrl = (params.baseUrl || 'http://localhost:4024').replace(/\/+$/, '');
  const audioLink = params.audioAsset ? `${baseUrl}${params.audioAsset.publicUrl}` : '';
  const replyLink = `${baseUrl}/dashboard`;
  const profileLink = `${baseUrl}/u/${params.channelSlug}`;

  const subject = isVoice
    ? `🔊 New 24K Walkie-Talkie Voice Note from ${params.senderName} (0:${String(durationSec).padStart(2, '0')})`
    : `📡 New 24K Walkie-Talkie Dispatch from ${params.senderName}`;

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;background:#0a0908;color:#f7f2e7;padding:28px;border-radius:18px;max-width:580px;margin:0 auto;border:1px solid #d4af37;">
      <div style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#d4af37;margin-bottom:8px;">
        24K BIZ CARD • DIRECT 2-WAY WALKIE-TALKIE ALERT
      </div>
      <h2 style="margin:0 0 12px 0;color:#ffffff;font-size:22px;">
        ${isVoice ? 'Incoming Voice Note on Your Public Card' : 'Incoming Radio Dispatch on Your Public Card'}
      </h2>
      <p style="margin:0 0 18px 0;color:#d6cbb7;font-size:14px;line-height:1.6;">
        Hello <strong>${params.ownerName}</strong>,<br/>
        <strong>${params.senderName}</strong> just transmitted a ${isVoice ? `<strong>0:${String(durationSec).padStart(2, '0')} voice note</strong>` : 'message'} on your public 24K Biz Card Walkie-Talkie line (<code>/u/${params.channelSlug}</code>).
      </p>
      <div style="background:#151310;border:1px solid rgba(212,175,55,0.35);border-radius:14px;padding:16px;margin-bottom:20px;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.14em;color:#d4af37;margin-bottom:6px;">
          FROM: ${params.senderName}${params.senderEmail ? ` (${params.senderEmail})` : ''}
        </div>
        ${
          params.textNote
            ? `<div style="font-size:15px;color:#ffffff;line-height:1.5;">“${params.textNote}”</div>`
            : `<div style="font-size:14px;color:#f3dc93;">🎙️ Voice Note Attached (${params.audioAsset?.filename} • 0:${String(durationSec).padStart(2, '0')})</div>`
        }
        ${
          audioLink
            ? `<div style="margin-top:12px;">
                 <a href="${audioLink}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#d4af37;color:#0a0908;text-decoration:none;font-weight:700;font-size:12px;">
                   ▶ Play / Download Voice Note
                 </a>
               </div>`
            : ''
        }
      </div>
      <div style="text-align:center;">
        <a href="${replyLink}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(135deg,#f5e4aa,#d4af37);color:#0a0908;text-decoration:none;font-weight:800;font-size:13px;">
          Open 24K Walkie-Talkie Desk &amp; Reply →
        </a>
        <div style="margin-top:12px;font-size:11px;color:#8c8273;">
          Public Card: <a href="${profileLink}" style="color:#d4af37;">${profileLink}</a>
        </div>
      </div>
    </div>
  `;

  const textBody = [
    `24K Biz Card — New Walkie-Talkie ${isVoice ? 'Voice Note' : 'Dispatch'}`,
    `From: ${params.senderName}`,
    `Profile: ${profileLink}`,
    params.textNote ? `Message: ${params.textNote}` : `Voice Note (0:${String(durationSec).padStart(2, '0')}) attached.`,
    audioLink ? `Play/Download Voice Note: ${audioLink}` : '',
    `Reply in Dashboard: ${replyLink}`,
  ]
    .filter(Boolean)
    .join('\n');

  let status = 'queued_smtp_setup';
  let detail = 'Configure SMTP in Admin Console (or .env) to enable live inbox delivery.';

  const smtp = getSmtpConfig();
  if (smtp.host && smtp.user && smtp.pass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
      });

      const attachments = params.audioAsset
        ? [
            {
              filename: `24k-voice-note-${params.senderName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${params.audioAsset.filename}`,
              path: params.audioAsset.filePath,
              contentType: params.audioAsset.mimeType,
            },
          ]
        : [];

      const info = await transporter.sendMail({
        from: `"24K Biz Card Walkie-Talkie" <${smtp.from}>`,
        to: params.ownerEmail,
        ...(params.senderEmail ? { replyTo: params.senderEmail } : {}),
        subject,
        text: textBody,
        html,
        attachments,
      });

      status = 'sent';
      detail = `Delivered via ${smtp.host} (id: ${info.messageId})`;
    } catch (err: any) {
      status = 'failed';
      detail = err?.message || 'SMTP send failed';
    }
  }

  db.prepare(`
    INSERT INTO walkie_email_notifications (
      id, owner_user_id, walkie_message_id, recipient_email, sender_name, subject,
      has_voice_attachment, audio_url, delivery_status, delivery_detail, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    notifId,
    params.ownerUserId,
    params.messageId,
    params.ownerEmail,
    params.senderName,
    subject,
    isVoice ? 1 : 0,
    params.audioAsset?.publicUrl || '',
    status,
    detail,
    createdAt
  );

  return {
    id: notifId,
    recipient: params.ownerEmail,
    status,
    detail,
    hasVoiceAttachment: isVoice,
    audioUrl: params.audioAsset?.publicUrl || '',
  };
}

export async function notifyVisitorOfOwnerReply(params: {
  messageId: string;
  ownerUserId: string;
  ownerName: string;
  ownerEmail?: string;
  channelSlug: string;
  visitorName: string;
  visitorEmail: string;
  textNote?: string;
  durationMs?: number;
  audioAsset?: SavedAudioAsset | null;
  baseUrl?: string;
}) {
  const notifId = uuidv4();
  const createdAt = new Date().toISOString();
  const isVoice = Boolean(params.audioAsset);
  const durationSec = Math.max(1, Math.round((params.durationMs || 1000) / 1000));
  const baseUrl = (params.baseUrl || 'http://localhost:4024').replace(/\/+$/, '');
  const audioLink = params.audioAsset ? `${baseUrl}${params.audioAsset.publicUrl}` : '';
  const profileLink = `${baseUrl}/u/${params.channelSlug}#walkie`;

  const subject = isVoice
    ? `🔊 ${params.ownerName} replied with a Voice Note on 24K Walkie-Talkie (0:${String(durationSec).padStart(2, '0')})`
    : `📡 ${params.ownerName} replied to your 24K Walkie-Talkie message`;

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;background:#0a0908;color:#f7f2e7;padding:28px;border-radius:18px;max-width:580px;margin:0 auto;border:1px solid #d4af37;">
      <div style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#d4af37;margin-bottom:8px;">
        24K BIZ CARD • DIRECT WALKIE-TALKIE REPLY
      </div>
      <h2 style="margin:0 0 12px 0;color:#ffffff;font-size:22px;">
        ${params.ownerName} Replied to You
      </h2>
      <p style="margin:0 0 18px 0;color:#d6cbb7;font-size:14px;line-height:1.6;">
        Hello <strong>${params.visitorName || 'there'}</strong>,<br/>
        <strong>${params.ownerName}</strong> just sent you a ${isVoice ? `<strong>0:${String(durationSec).padStart(2, '0')} voice reply</strong>` : 'direct reply'} on 24K Walkie-Talkie.
      </p>
      <div style="background:#151310;border:1px solid rgba(212,175,55,0.35);border-radius:14px;padding:16px;margin-bottom:20px;">
        ${
          params.textNote
            ? `<div style="font-size:15px;color:#ffffff;line-height:1.5;">“${params.textNote}”</div>`
            : `<div style="font-size:14px;color:#f3dc93;">🎙️ Voice Reply Attached (${params.audioAsset?.filename} • 0:${String(durationSec).padStart(2, '0')})</div>`
        }
        ${
          audioLink
            ? `<div style="margin-top:12px;">
                 <a href="${audioLink}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#d4af37;color:#0a0908;text-decoration:none;font-weight:700;font-size:12px;">
                   ▶ Listen to Voice Reply
                 </a>
               </div>`
            : ''
        }
      </div>
      <div style="text-align:center;">
        <a href="${profileLink}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:linear-gradient(135deg,#f5e4aa,#d4af37);color:#0a0908;text-decoration:none;font-weight:800;font-size:13px;">
          Open Walkie-Talkie &amp; Reply Back →
        </a>
      </div>
    </div>
  `;

  const textBody = [
    `${params.ownerName} replied to you on 24K Walkie-Talkie`,
    params.textNote ? `Reply: ${params.textNote}` : `Voice Reply (0:${String(durationSec).padStart(2, '0')}) attached.`,
    audioLink ? `Listen: ${audioLink}` : '',
    `Reply back live: ${profileLink}`,
  ]
    .filter(Boolean)
    .join('\n');

  let status = 'queued_smtp_setup';
  let detail = 'Configure SMTP in Admin Console (or .env) to enable live inbox delivery.';

  const smtp = getSmtpConfig();
  if (smtp.host && smtp.user && smtp.pass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
      });
      const attachments = params.audioAsset
        ? [
            {
              filename: `24k-reply-${params.ownerName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${params.audioAsset.filename}`,
              path: params.audioAsset.filePath,
              contentType: params.audioAsset.mimeType,
            },
          ]
        : [];
      const info = await transporter.sendMail({
        from: `"${params.ownerName} via 24K Walkie-Talkie" <${smtp.from}>`,
        to: params.visitorEmail,
        ...(params.ownerEmail ? { replyTo: params.ownerEmail } : {}),
        subject,
        text: textBody,
        html,
        attachments,
      });
      status = 'sent';
      detail = `Delivered via ${smtp.host} (id: ${info.messageId})`;
    } catch (err: any) {
      status = 'failed';
      detail = err?.message || 'SMTP send failed';
    }
  }

  db.prepare(`
    INSERT INTO walkie_email_notifications (
      id, owner_user_id, walkie_message_id, recipient_email, sender_name, subject,
      has_voice_attachment, audio_url, delivery_status, delivery_detail, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    notifId,
    params.ownerUserId,
    params.messageId,
    params.visitorEmail,
    params.ownerName,
    subject,
    isVoice ? 1 : 0,
    params.audioAsset?.publicUrl || '',
    status,
    detail,
    createdAt
  );

  return {
    id: notifId,
    recipient: params.visitorEmail,
    status,
    detail,
    hasVoiceAttachment: isVoice,
    audioUrl: params.audioAsset?.publicUrl || '',
  };
}

export async function sendTestWalkieEmail(toEmail: string, baseUrl: string) {
  const smtp = getSmtpConfig();
  if (!smtp.host || !smtp.user || !smtp.pass) {
    throw new Error('SMTP host, username, and password must be saved before sending a test email.');
  }
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
  });
  const info = await transporter.sendMail({
    from: `"24K Biz Card Walkie-Talkie" <${smtp.from}>`,
    to: toEmail,
    subject: '✅ 24K Biz Card Walkie-Talkie Email Notifications Active',
    text: `Your 24K Biz Card SMTP email alerts are active! Incoming Walkie-Talkie voice notes and dispatches will be delivered with audio attachments directly to account holders. Dashboard: ${baseUrl}/dashboard`,
    html: `<div style="font-family:Inter,Arial,sans-serif;background:#0a0908;color:#f7f2e7;padding:24px;border-radius:16px;border:1px solid #d4af37;max-width:520px;">
      <div style="color:#d4af37;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;">24K BIZ CARD SYSTEM TEST</div>
      <h2 style="color:#fff;margin:8px 0;">Walkie-Talkie Email Alerts Connected ✅</h2>
      <p style="color:#d6cbb7;font-size:14px;">Incoming public Walkie-Talkie messages and voice notes will now automatically email each profile owner with the voice note attached.</p>
    </div>`,
  });
  return { ok: true, messageId: info.messageId };
}
