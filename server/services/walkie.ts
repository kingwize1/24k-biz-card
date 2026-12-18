/**
 * 24K Real-Time 2-Way Walkie-Talkie Comms Engine
 * Enables instant Push-to-Talk (PTT) live audio dispatches, real-time presence,
 * active transmitter locking (roger beep / live squelch), public-to-owner channels,
 * and member-to-member / global 24K network channels via SSE + REST.
 */
import type { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db.js';

export interface WalkieSubscriber {
  id: string;
  channelSlug: string;
  displayName: string;
  role: 'owner' | 'member' | 'public';
  res: Response;
}

const subscribers = new Map<string, WalkieSubscriber>();
const activeSpeakers = new Map<string, { speakerName: string; speakerRole: string; startedAt: number }>();

export function addWalkieSubscriber(sub: WalkieSubscriber) {
  subscribers.set(sub.id, sub);
  broadcastChannelEvent(sub.channelSlug, 'presence', getChannelPresence(sub.channelSlug));
}

export function removeWalkieSubscriber(id: string) {
  const sub = subscribers.get(id);
  if (!sub) return;
  subscribers.delete(id);
  broadcastChannelEvent(sub.channelSlug, 'presence', getChannelPresence(sub.channelSlug));
}

export function getChannelPresence(channelSlug: string) {
  const listeners: Array<{ name: string; role: string }> = [];
  for (const sub of subscribers.values()) {
    if (sub.channelSlug === channelSlug) {
      listeners.push({ name: sub.displayName, role: sub.role });
    }
  }
  return {
    channelSlug,
    onlineCount: Math.max(1, listeners.length),
    listeners,
    activeSpeaker: activeSpeakers.get(channelSlug) || null,
  };
}

export function setChannelSpeaking(channelSlug: string, speakerName: string, speakerRole: string, speaking: boolean) {
  if (speaking) {
    activeSpeakers.set(channelSlug, { speakerName, speakerRole, startedAt: Date.now() });
  } else {
    activeSpeakers.delete(channelSlug);
  }
  broadcastChannelEvent(channelSlug, 'speaking', {
    channelSlug,
    speaking,
    speakerName,
    speakerRole,
  });
}

export function broadcastChannelEvent(channelSlug: string, eventName: string, payload: unknown) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const [id, sub] of subscribers.entries()) {
    if (sub.channelSlug === channelSlug || sub.channelSlug === '__all__') {
      try {
        sub.res.write(data);
      } catch {
        subscribers.delete(id);
      }
    }
  }
}

export function saveAndBroadcastWalkieTransmission(params: {
  id?: string;
  channelSlug: string;
  ownerUserId: string | null;
  senderName: string;
  senderEmail?: string;
  senderRole: 'owner' | 'member' | 'public';
  senderUserId?: string | null;
  replyToId?: string;
  replyToName?: string;
  replyToEmail?: string;
  audioData?: string;
  audioUrl?: string;
  textNote?: string;
  durationMs?: number;
}) {
  const id = params.id || uuidv4();
  const created_at = new Date().toISOString();

  db.prepare(`
    INSERT INTO walkie_messages (
      id, channel_slug, owner_user_id, sender_name, sender_email, sender_role, sender_user_id,
      reply_to_id, reply_to_name, reply_to_email, audio_data, audio_url, text_note, duration_ms, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.channelSlug,
    params.ownerUserId,
    params.senderName,
    params.senderEmail || '',
    params.senderRole,
    params.senderUserId || null,
    params.replyToId || '',
    params.replyToName || '',
    params.replyToEmail || '',
    params.audioData || '',
    params.audioUrl || '',
    params.textNote || '',
    params.durationMs || 0,
    created_at
  );

  const msg = {
    id,
    channel_slug: params.channelSlug,
    owner_user_id: params.ownerUserId,
    sender_name: params.senderName,
    sender_email: params.senderEmail || '',
    sender_role: params.senderRole,
    sender_user_id: params.senderUserId || null,
    reply_to_id: params.replyToId || '',
    reply_to_name: params.replyToName || '',
    reply_to_email: params.replyToEmail || '',
    audio_data: params.audioData || '',
    audio_url: params.audioUrl || '',
    text_note: params.textNote || '',
    duration_ms: params.durationMs || 0,
    created_at,
  };

  activeSpeakers.delete(params.channelSlug);
  broadcastChannelEvent(params.channelSlug, 'transmission', msg);
  return msg;
}

export function getWalkieHistory(channelSlug: string, limit = 30) {
  return db
    .prepare(`
      SELECT id, channel_slug, owner_user_id, sender_name, sender_email, sender_role, sender_user_id,
             reply_to_id, reply_to_name, reply_to_email, audio_data, audio_url, text_note, duration_ms, created_at
      FROM walkie_messages
      WHERE channel_slug = ?
      ORDER BY created_at DESC
      LIMIT ?
    `)
    .all(channelSlug, limit)
    .reverse();
}
