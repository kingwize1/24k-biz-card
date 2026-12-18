/**
 * 24K Push-to-Talk (PTT) 2-Way Voice & Text Walkie-Talkie (Universal All-Browser Edition)
 * Works seamlessly across Chrome, Safari (iOS & macOS), Firefox, and Edge — completely open
 * on public profile pages with ZERO login required:
 * - Auto-negotiates best MediaRecorder MIME type (audio/mp4 AAC for Safari/iOS, audio/webm Opus
 *   for Chrome/Edge/Firefox) WITH a pure Web Audio API PCM-to-WAV fallback recorder for 100%
 *   cross-browser voice capture!
 * - Unified Pointer Events + optional Tap-to-Talk toggle (no double-firing on iOS/Android).
 * - Live SSE 2-way streaming + automatic 4s polling fallback so messages sync reliably everywhere.
 * - Automatically notifies the profile owner by email with the voice note attached!
 */
import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Play, Square, Radio, Volume2, Users, MailCheck, Download, Reply, Mail, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { assetUrl, isStaticHosting } from '../../lib/assets';
import type { WalkieMessage } from '../../types';

interface WalkieTalkiePanelProps {
  channelSlug: string;
  channelTitle: string;
  channelCode?: string;
  defaultSenderName?: string;
  allowSenderEdit?: boolean;
  compact?: boolean;
}

/** Pick best universally playable MediaRecorder MIME type for the current browser */
function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {}
  }
  return '';
}

/** Encode Float32 PCM chunks into a standard 16-bit mono WAV Blob (universal fallback for all browsers) */
function encodePcmToWavBlob(buffers: Float32Array[], sampleRate: number): Blob {
  const totalLen = buffers.reduce((sum, b) => sum + b.length, 0);
  const pcm = new Float32Array(totalLen);
  let offset = 0;
  for (const b of buffers) {
    pcm.set(b, offset);
    offset += b.length;
  }
  const dataBytes = pcm.length * 2;
  const view = new DataView(new ArrayBuffer(44 + dataBytes));
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);
  let idx = 44;
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(idx, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    idx += 2;
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}

const GUEST_STORAGE_KEY = '24k_walkie_guest_v1';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function WalkieTalkiePanel({
  channelSlug,
  channelTitle,
  channelCode = 'CH-24K-SECURE',
  defaultSenderName = 'VIP Visitor',
  allowSenderEdit = true,
  compact = false,
}: WalkieTalkiePanelProps) {
  const loadSavedGuest = () => {
    try {
      const raw = localStorage.getItem(GUEST_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as { name?: string; email?: string };
    } catch {}
    return {};
  };

  const savedGuest = allowSenderEdit ? loadSavedGuest() : {};
  const [senderName, setSenderName] = useState(savedGuest.name || defaultSenderName);
  const [senderEmail, setSenderEmail] = useState(savedGuest.email || '');
  const [guestUnlocked, setGuestUnlocked] = useState(
    !allowSenderEdit || EMAIL_RE.test(savedGuest.email || '')
  );
  const [guestError, setGuestError] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ id: string; name: string; email?: string } | null>(null);
  const [messages, setMessages] = useState<WalkieMessage[]>([]);
  const [onlineCount, setOnlineCount] = useState(1);
  const [remoteSpeaker, setRemoteSpeaker] = useState<string | null>(null);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [pttMode, setPttMode] = useState<'hold' | 'tap'>('hold');
  const [textInput, setTextInput] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [micNote, setMicNote] = useState('');
  const [emailToast, setEmailToast] = useState('');

  const textInputRef = useRef<HTMLInputElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const wavFallbackRef = useRef<{
    processor: ScriptProcessorNode;
    source: MediaStreamAudioSourceNode;
    buffers: Float32Array[];
    sampleRate: number;
  } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordedMimeRef = useRef<string>('audio/mp4');
  const animRef = useRef<number>(0);
  const isTxRef = useRef(false);
  const txStartRef = useRef<number>(0);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!allowSenderEdit) {
      setSenderName(defaultSenderName);
      setGuestUnlocked(true);
    }
  }, [defaultSenderName, allowSenderEdit]);

  const handleUnlockGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = senderEmail.trim().toLowerCase();
    const cleanName = senderName.trim() || cleanEmail.split('@')[0] || 'VIP Visitor';
    if (!EMAIL_RE.test(cleanEmail)) {
      setGuestError('Please enter a valid email address so you receive reply notifications.');
      return;
    }
    setGuestError('');
    setSenderName(cleanName);
    setSenderEmail(cleanEmail);
    setGuestUnlocked(true);
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ name: cleanName, email: cleanEmail }));
    } catch {}
    playChirpTone(1100, 0.08, 'sine');
  };

  const unlockAudioContext = () => {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      if (!audioCtxRef.current) audioCtxRef.current = new AC();
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  const playChirpTone = (frequency: number, duration: number, type: OscillatorType = 'sine') => {
    try {
      const ctx = unlockAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // AudioContext not unlocked yet
    }
  };

  const mergeIncomingMessage = (msg: WalkieMessage) => {
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
  };

  // Load history + live 2-way SSE stream + resilient polling fallback for all browsers/networks
  useEffect(() => {
    let closed = false;
    const fetchHistory = () => {
      apiFetch<{ messages: WalkieMessage[]; presence: { onlineCount: number } }>(
        `/api/walkie/${encodeURIComponent(channelSlug)}/history`
      )
        .then((res) => {
          if (closed) return;
          setMessages(res.messages || []);
          setOnlineCount(res.presence?.onlineCount || 1);
        })
        .catch(() => {});
    };

    fetchHistory();

    if (isStaticHosting()) {
      let bc: BroadcastChannel | null = null;
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          bc = new BroadcastChannel(`24k-walkie-${channelSlug}`);
          bc.onmessage = (ev) => {
            if (ev.data?.type === 'transmission' && ev.data.payload) {
              const msg: WalkieMessage = ev.data.payload;
              mergeIncomingMessage(msg);
              if (msg.sender_name !== senderName) playChirpTone(700, 0.08, 'square');
            }
          };
        }
      } catch {}
      const pollId = window.setInterval(fetchHistory, 5000);
      return () => {
        closed = true;
        window.clearInterval(pollId);
        bc?.close();
      };
    }

    let es: EventSource | null = null;
    try {
      if (typeof EventSource !== 'undefined') {
        es = new EventSource(
          `/api/walkie/${encodeURIComponent(channelSlug)}/stream?name=${encodeURIComponent(senderName || 'VIP Visitor')}`
        );

        es.addEventListener('presence', (ev: any) => {
          try {
            const p = JSON.parse(ev.data);
            setOnlineCount(p.onlineCount || 1);
          } catch {}
        });

        es.addEventListener('speaking', (ev: any) => {
          try {
            const s = JSON.parse(ev.data);
            if (s.speaking && s.speakerName !== senderName) {
              setRemoteSpeaker(s.speakerName);
              playChirpTone(700, 0.08, 'square');
            } else if (!s.speaking) {
              setRemoteSpeaker(null);
            }
          } catch {}
        });

        es.addEventListener('transmission', (ev: any) => {
          try {
            const msg: WalkieMessage = JSON.parse(ev.data);
            mergeIncomingMessage(msg);
            if (msg.sender_name !== senderName) {
              playChirpTone(700, 0.08, 'square');
            }
          } catch {}
        });
      }
    } catch {}

    // Lightweight 5s fallback sync in case a mobile browser sleeps or proxies buffer SSE
    const pollId = window.setInterval(fetchHistory, 5000);

    return () => {
      closed = true;
      window.clearInterval(pollId);
      es?.close();
    };
  }, [channelSlug]);

  // Auto-scroll feed on new transmission
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  // Idle canvas waveform visualizer
  const drawIdleWave = () => {
    const canvas = canvasRef.current;
    if (!canvas || isTxRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const steps = 60;
    const dx = w / steps;
    for (let i = 0; i <= steps; i++) {
      const x = i * dx;
      const amp = remoteSpeaker ? 12 : 3.5;
      const y = h / 2 + Math.sin(i * 0.38 + Date.now() * 0.006) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    animRef.current = requestAnimationFrame(drawIdleWave);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = canvas.parentElement?.clientWidth || 340;
      canvas.height = 56;
    }
    drawIdleWave();
    return () => cancelAnimationFrame(animRef.current);
  }, [remoteSpeaker]);

  const drawSimulatedTxWave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !isTxRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(212, 175, 55, 0.85)';
    const bars = 28;
    const bw = canvas.width / bars;
    for (let i = 0; i < bars; i++) {
      const bh = (Math.sin(i * 0.4 + Date.now() * 0.018) + 1.1) * (canvas.height * 0.38) + 4;
      ctx.fillRect(i * bw + 1, (canvas.height - bh) / 2, bw - 3, bh);
    }
    animRef.current = requestAnimationFrame(drawSimulatedTxWave);
  };

  const drawLiveMicWave = (stream: MediaStream) => {
    try {
      const ctxAudio = unlockAudioContext();
      if (!ctxAudio) {
        drawSimulatedTxWave();
        return;
      }
      const source = ctxAudio.createMediaStreamSource(stream);
      const analyser = ctxAudio.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const render = () => {
        const canvas = canvasRef.current;
        if (!canvas || !isTxRef.current) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        analyser.getByteFrequencyData(data);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#e5c158';
        const bw = (canvas.width / data.length) * 1.4;
        let x = 0;
        for (let i = 0; i < data.length; i++) {
          const bh = Math.max(4, (data[i] / 255) * canvas.height * 0.92);
          ctx.fillRect(x, (canvas.height - bh) / 2, Math.max(2, bw - 2), bh);
          x += bw;
        }
        animRef.current = requestAnimationFrame(render);
      };
      render();
    } catch {
      drawSimulatedTxWave();
    }
  };

  const dispatchTransmission = async (payload: { audio_data?: string; text_note?: string; duration_ms?: number }) => {
    if (allowSenderEdit && !EMAIL_RE.test(senderEmail.trim())) {
      setGuestUnlocked(false);
      setGuestError('Enter your email first so you receive reply alerts.');
      return;
    }
    const activeReply = replyTarget;
    try {
      const res = await apiFetch<{
        message?: WalkieMessage;
        email_notified?: { recipient: string; status: string; hasVoiceAttachment?: boolean } | null;
      }>(`/api/walkie/${encodeURIComponent(channelSlug)}/transmit`, {
        method: 'POST',
        body: JSON.stringify({
          sender_name: senderName.trim() || 'VIP Visitor',
          ...(allowSenderEdit ? { sender_email: senderEmail.trim().toLowerCase() } : {}),
          ...(activeReply
            ? {
                reply_to_id: activeReply.id,
                reply_to_name: activeReply.name,
                reply_to_email: activeReply.email || '',
              }
            : {}),
          ...payload,
        }),
      });
      if (res?.message) {
        mergeIncomingMessage(res.message);
      }
      if (activeReply) setReplyTarget(null);
      if (res?.email_notified) {
        setEmailToast(
          res.email_notified.hasVoiceAttachment
            ? `Voice note sent & emailed to ${res.email_notified.recipient}`
            : `Reply sent & emailed to ${res.email_notified.recipient}`
        );
        setTimeout(() => setEmailToast(''), 4500);
      }
    } catch (err: any) {
      if (err?.message) setMicNote(err.message);
    }
  };

  const cleanupMicStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startTransmitting = async () => {
    if (isTxRef.current) return;
    isTxRef.current = true;
    setIsTransmitting(true);
    setMicNote('');
    txStartRef.current = Date.now();
    unlockAudioContext();

    // Authentic Walkie-Talkie Squelch Chirp
    playChirpTone(880, 0.08, 'square');
    setTimeout(() => playChirpTone(1200, 0.05, 'sine'), 40);

    if (!isStaticHosting()) {
      fetch(`/api/walkie/${encodeURIComponent(channelSlug)}/speaking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speaking: true, sender_name: senderName || 'VIP Visitor' }),
      }).catch(() => {});
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone API unavailable on this connection');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      // If user released button before mic permission resolved
      if (!isTxRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const preferredMime = pickSupportedAudioMime();
      if (typeof MediaRecorder !== 'undefined') {
        const recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
        recordedMimeRef.current = recorder.mimeType || preferredMime || 'audio/mp4';
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = () => {
          const durationMs = Math.max(500, Date.now() - txStartRef.current);
          const blob = new Blob(chunksRef.current, { type: recordedMimeRef.current });
          cleanupMicStream();

          if (blob.size > 0) {
            const reader = new FileReader();
            reader.onloadend = () => {
              const audioDataUrl = typeof reader.result === 'string' ? reader.result : '';
              if (audioDataUrl) {
                dispatchTransmission({ audio_data: audioDataUrl, duration_ms: durationMs });
              }
            };
            reader.readAsDataURL(blob);
          }

          setTimeout(() => playChirpTone(1400, 0.12, 'sine'), 160);
        };

        recorder.start(250);
        drawLiveMicWave(stream);
      } else {
        // Pure Web Audio API PCM -> WAV fallback (works on legacy/restricted Safari & WebViews)
        const ctxAudio = unlockAudioContext();
        if (!ctxAudio) throw new Error('AudioContext unavailable');
        const source = ctxAudio.createMediaStreamSource(stream);
        const processor = ctxAudio.createScriptProcessor(4096, 1, 1);
        const buffers: Float32Array[] = [];
        processor.onaudioprocess = (ev) => {
          if (!isTxRef.current) return;
          buffers.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
        };
        source.connect(processor);
        processor.connect(ctxAudio.destination);
        wavFallbackRef.current = { processor, source, buffers, sampleRate: ctxAudio.sampleRate };
        drawLiveMicWave(stream);
      }
    } catch {
      setMicNote('Mic permission denied or unavailable — sending radio check or type below');
      drawSimulatedTxWave();
    }
  };

  const stopTransmitting = () => {
    if (!isTxRef.current) return;
    isTxRef.current = false;
    setIsTransmitting(false);

    if (!isStaticHosting()) {
      fetch(`/api/walkie/${encodeURIComponent(channelSlug)}/speaking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ speaking: false, sender_name: senderName || 'VIP Visitor' }),
      }).catch(() => {});
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupMicStream();
      }
    } else if (wavFallbackRef.current) {
      const { processor, source, buffers, sampleRate } = wavFallbackRef.current;
      wavFallbackRef.current = null;
      try {
        processor.disconnect();
        source.disconnect();
      } catch {}
      cleanupMicStream();
      const durationMs = Math.max(500, Date.now() - txStartRef.current);
      const wavBlob = encodePcmToWavBlob(buffers, sampleRate);
      const reader = new FileReader();
      reader.onloadend = () => {
        const audioDataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (audioDataUrl) dispatchTransmission({ audio_data: audioDataUrl, duration_ms: durationMs });
      };
      reader.readAsDataURL(wavBlob);
      setTimeout(() => playChirpTone(1400, 0.12, 'sine'), 160);
    } else {
      const durationMs = Math.max(600, Date.now() - txStartRef.current);
      cleanupMicStream();
      playChirpTone(900, 0.08, 'triangle');
      setTimeout(() => playChirpTone(1400, 0.12, 'sine'), 140);
      dispatchTransmission({
        text_note: '🔊 Voice Radio Check (Over)',
        duration_ms: durationMs,
      });
    }

    cancelAnimationFrame(animRef.current);
    drawIdleWave();
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = textInput.trim();
    if (!text) return;
    setTextInput('');
    playChirpTone(1200, 0.06, 'sine');
    await dispatchTransmission({ text_note: text });
  };

  const handlePlayVoice = (msg: WalkieMessage) => {
    unlockAudioContext();
    if (playingId === msg.id) {
      audioPlayerRef.current?.pause();
      setPlayingId(null);
      return;
    }
    const src = msg.audio_url ? assetUrl(msg.audio_url) : msg.audio_data;
    if (!src) {
      playChirpTone(760, 0.1, 'sine');
      setTimeout(() => playChirpTone(1040, 0.14, 'sine'), 110);
      return;
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    const audio = new Audio(src);
    (audio as any).playsInline = true;
    audio.setAttribute('playsinline', 'true');
    audioPlayerRef.current = audio;
    setPlayingId(msg.id);
    audio.play().catch(() => {
      // Fallback to raw data URL if relative file URL failed
      if (msg.audio_data && msg.audio_data !== src) {
        const fb = new Audio(msg.audio_data);
        audioPlayerRef.current = fb;
        fb.play().catch(() => setPlayingId(null));
        fb.onended = () => setPlayingId(null);
      } else {
        setPlayingId(null);
      }
    });
    audio.onended = () => setPlayingId(null);
  };

  return (
    <div
      className="rounded-[24px] border border-[#d4af37]/25 overflow-hidden flex flex-col"
      style={{
        background: 'linear-gradient(155deg, rgba(20,18,15,0.92) 0%, rgba(10,9,8,0.97) 100%)',
        boxShadow: '0 22px 50px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,240,190,0.1)',
      }}
    >
      {/* Top Radio Status Header */}
      <div className="px-5 pt-4 pb-3 border-b border-white/[0.07] text-center space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono-lux uppercase tracking-[0.2em] text-amber-200/70">
          <span className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-[#d4af37]" />
            {channelCode}
          </span>
          <span className="flex items-center gap-1 text-emerald-400">
            <Users className="w-3 h-3" />
            {onlineCount} LIVE
          </span>
        </div>

        <div className="text-xs font-display-lux font-bold tracking-[0.18em] uppercase text-[#d4af37]">
          {channelTitle}
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4af37]/10 border border-[#d4af37]/25 text-[10px] font-mono-lux tracking-[0.12em] text-stone-200">
          <span
            className={`w-2 h-2 rounded-full ${
              isTransmitting
                ? 'bg-rose-500 shadow-[0_0_10px_#f43f5e] animate-pulse'
                : remoteSpeaker
                ? 'bg-amber-400 shadow-[0_0_10px_#fbbf24] animate-pulse'
                : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
            }`}
          />
          <span>
            {isTransmitting
              ? 'TRANSMITTING VOICE...'
              : remoteSpeaker
              ? `INCOMING: ${remoteSpeaker.toUpperCase()}...`
              : allowSenderEdit
              ? 'PUBLIC LINE • NO LOGIN NEEDED'
              : 'READY • DIRECT 2-WAY SECURE LINE'}
          </span>
        </div>

        {allowSenderEdit && guestUnlocked && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[10px] text-stone-300">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/10">
              <Mail className="w-3 h-3 text-[#d4af37]" />
              <span className="text-amber-100 font-medium">{senderName}</span>
              <span className="text-stone-400">({senderEmail})</span>
            </span>
            <button
              type="button"
              onClick={() => setGuestUnlocked(false)}
              className="text-[10px] text-[#d4af37] hover:underline cursor-pointer"
            >
              Change
            </button>
          </div>
        )}
      </div>

      {/* Public Visitor Email Gate (No Login Required — captures email for instant reply notifications!) */}
      {allowSenderEdit && !guestUnlocked ? (
        <form onSubmit={handleUnlockGuest} className="p-5 space-y-3 bg-black/35 border-b border-white/[0.07]">
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-lux uppercase tracking-[0.18em] text-[#d4af37]">
              <Mail className="w-3.5 h-3.5" />
              <span>Instant 2-Way Radio Access • No Login Needed</span>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Enter your email to use the Walkie-Talkie and receive an instant email alert (with voice note) when the host replies.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Your Name (e.g. Jordan)"
              className="rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-stone-500 outline-none focus:border-[#d4af37]"
            />
            <input
              type="email"
              required
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="Your Email Address *"
              className="rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-stone-500 outline-none focus:border-[#d4af37]"
            />
          </div>
          {guestError && <div className="text-[11px] text-rose-300 text-center">{guestError}</div>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-extrabold uppercase tracking-wider hover:brightness-110 transition cursor-pointer"
          >
            Unlock 2-Way Walkie-Talkie →
          </button>
        </form>
      ) : (
        <>
          {/* Live Canvas Audio Waveform */}
          <div className="px-5 pt-3">
            <div className="h-[56px] w-full rounded-xl bg-black/35 border border-white/[0.06] overflow-hidden flex items-center justify-center px-2">
              <canvas ref={canvasRef} className="w-full h-full block" />
            </div>
            {micNote && (
              <div className="text-[10px] text-amber-300/85 text-center mt-1">{micNote}</div>
            )}
            {emailToast && (
              <div className="mt-1.5 flex items-center justify-center gap-1.5 text-[10px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 rounded-full px-3 py-1">
                <MailCheck className="w-3 h-3 shrink-0" />
                <span className="truncate">{emailToast}</span>
              </div>
            )}
          </div>

          {/* Active Reply-To Target Banner (for 1-click replies via Voice OR Text!) */}
          {replyTarget && (
            <div className="mx-4 mt-2.5 px-3 py-1.5 rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/40 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0 text-amber-100">
                <Reply className="w-3.5 h-3.5 text-[#d4af37] shrink-0" />
                <span className="truncate">
                  Replying to <strong>{replyTarget.name}</strong>
                  {replyTarget.email ? ` (${replyTarget.email})` : ''} — will notify by email
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="Cancel reply"
                className="p-0.5 rounded-md text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Mode Switch (Hold vs Tap — improves Safari / Mobile / Desktop accessibility) */}
          <div className="flex items-center justify-center gap-1.5 pt-3">
            <button
              type="button"
              onClick={() => setPttMode('hold')}
              className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-mono-lux uppercase tracking-wider border transition cursor-pointer ${
                pttMode === 'hold'
                  ? 'bg-[#d4af37]/20 border-[#d4af37]/50 text-amber-200'
                  : 'bg-white/[0.03] border-white/10 text-stone-400 hover:text-white'
              }`}
            >
              Hold to Talk
            </button>
            <button
              type="button"
              onClick={() => setPttMode('tap')}
              className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-mono-lux uppercase tracking-wider border transition cursor-pointer ${
                pttMode === 'tap'
                  ? 'bg-[#d4af37]/20 border-[#d4af37]/50 text-amber-200'
                  : 'bg-white/[0.03] border-white/10 text-stone-400 hover:text-white'
              }`}
            >
              Tap to Record
            </button>
          </div>

          {/* Giant Central 24K Gold Circular PTT Button (Unified Pointer Events!) */}
          <div className={`relative flex justify-center items-center ${compact ? 'my-3.5' : 'my-4'}`}>
            {isTransmitting && (
              <div className="absolute w-36 h-36 rounded-full border-2 border-[#d4af37] animate-ptt-ring pointer-events-none" />
            )}
            <button
              type="button"
              style={{
                touchAction: 'none',
                background: 'linear-gradient(155deg, #f5e5ab 0%, #d4af37 55%, #aa7c11 100%)',
                boxShadow: isTransmitting
                  ? '0 6px 20px rgba(0,0,0,0.85), 0 0 38px rgba(212,175,55,0.68)'
                  : '0 12px 30px rgba(0,0,0,0.65), inset 0 2px 4px rgba(255,255,255,0.45), 0 0 0 2px #d4af37',
              }}
              onPointerDown={(e) => {
                if (pttMode === 'tap') return;
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {}
                startTransmitting();
              }}
              onPointerUp={(e) => {
                if (pttMode === 'tap') return;
                e.preventDefault();
                stopTransmitting();
              }}
              onPointerCancel={() => {
                if (pttMode === 'tap') return;
                stopTransmitting();
              }}
              onClick={() => {
                if (pttMode !== 'tap') return;
                if (isTransmitting) stopTransmitting();
                else startTransmitting();
              }}
              className={`relative z-10 w-[124px] h-[124px] rounded-full flex flex-col items-center justify-center border-[5px] border-[#141210] transition-transform duration-100 select-none cursor-pointer ${
                isTransmitting ? 'scale-95' : 'hover:scale-[1.02]'
              }`}
            >
              <Mic className="w-7 h-7 text-[#0a0908] mb-1" strokeWidth={2.2} />
              <span className="text-[11px] font-extrabold tracking-[0.14em] text-[#0a0908] uppercase">
                {isTransmitting ? 'LIVE TX' : pttMode === 'tap' ? 'TAP TO TALK' : 'HOLD TO TALK'}
              </span>
              <span className="text-[8px] font-bold tracking-[0.12em] text-[#0a0908]/75 uppercase mt-0.5">
                {isTransmitting
                  ? pttMode === 'tap'
                    ? 'TAP TO SEND'
                    : 'RELEASE TO SEND'
                  : pttMode === 'tap'
                  ? 'TAP START / STOP'
                  : 'PRESS & HOLD'}
              </span>
            </button>
          </div>
        </>
      )}

      {/* Dual Voice & Text Live Feed (with Easy 1-Click Reply button!) */}
      <div
        ref={feedRef}
        className={`mx-4 my-3 rounded-2xl bg-black/50 border border-white/[0.07] p-3 overflow-y-auto space-y-2 ${
          compact ? 'max-h-44 min-h-36' : 'max-h-56 min-h-44'
        }`}
      >
        {messages.length === 0 ? (
          <div className="text-center text-xs text-stone-500 py-8">
            Channel clear. Hold or tap the 24K PTT button or type below — no login needed.
          </div>
        ) : (
          messages.map((m) => {
            const isOwner = m.sender_role === 'owner';
            const voiceSrc = m.audio_url ? assetUrl(m.audio_url) : m.audio_data;
            const isSelectedReply = replyTarget?.id === m.id;
            return (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-xs border-l-2 transition ${
                  isSelectedReply
                    ? 'border-l-emerald-400 bg-emerald-500/[0.08] ring-1 ring-emerald-400/30'
                    : isOwner
                    ? 'border-l-[#d4af37] bg-[#d4af37]/[0.07]'
                    : 'border-l-stone-400 bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-lux uppercase text-stone-400 mb-1">
                  <span className={`truncate ${isOwner ? 'text-[#e5c158] font-semibold' : 'text-stone-200'}`}>
                    {m.sender_name} {isOwner ? '• HOST' : ''}
                    {!allowSenderEdit && m.sender_email ? (
                      <span className="normal-case text-stone-400 font-normal"> ({m.sender_email})</span>
                    ) : null}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {guestUnlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTarget({ id: m.id, name: m.sender_name, email: m.sender_email });
                          textInputRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] hover:bg-[#d4af37]/25 border border-white/10 hover:border-[#d4af37]/40 text-[9.5px] text-amber-200 transition cursor-pointer"
                      >
                        <Reply className="w-2.5 h-2.5" />
                        <span>Reply</span>
                      </button>
                    )}
                    <span>
                      {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>

                {m.reply_to_name && (
                  <div className="inline-flex items-center gap-1 text-[10px] text-[#d4af37]/90 mb-1">
                    <Reply className="w-2.5 h-2.5" />
                    <span>Replying to {m.reply_to_name}</span>
                  </div>
                )}

                {voiceSrc ? (
                  <div className="flex items-center gap-2.5 bg-black/40 rounded-lg px-2.5 py-1.5 mt-1">
                    <button
                      type="button"
                      onClick={() => handlePlayVoice(m)}
                      className="inline-flex items-center gap-1 text-[#d4af37] font-semibold text-[11px] hover:text-amber-200 cursor-pointer shrink-0"
                    >
                      {playingId === m.id ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                      <span>{playingId === m.id ? 'Stop' : 'Play'}</span>
                    </button>
                    <div className="flex-1 flex items-center gap-[2px] h-3.5">
                      {[35, 70, 50, 90, 60, 80, 40, 85, 55, 75, 45, 65].map((pct, i) => (
                        <span
                          key={i}
                          className="flex-1 rounded-full bg-[#d4af37]/75"
                          style={{ height: `${pct}%` }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-mono-lux text-stone-400 shrink-0">
                      {m.duration_ms ? `0:${String(Math.max(1, Math.round(m.duration_ms / 1000))).padStart(2, '0')}` : 'VOICE'}
                    </span>
                    <a
                      href={voiceSrc}
                      download={`24k-voice-${m.id.slice(0, 8)}.mp3`}
                      title="Download voice note"
                      className="text-stone-400 hover:text-amber-200 transition shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="text-stone-100 leading-relaxed flex items-start gap-1.5">
                    {isOwner && <Volume2 className="w-3.5 h-3.5 text-[#d4af37] shrink-0 mt-0.5" />}
                    <span>{m.text_note}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Instant Text Walkie-Talkie Input Bar */}
      {guestUnlocked && (
        <form onSubmit={handleSendText} className="px-4 pb-3 flex items-center gap-2">
          <input
            ref={textInputRef}
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={
              replyTarget
                ? `Reply to ${replyTarget.name}...`
                : 'Type instant walkie-talkie dispatch...'
            }
            className="flex-1 rounded-full bg-white/[0.04] border border-white/15 px-4 py-2.5 text-xs text-white placeholder:text-stone-500 outline-none focus:border-[#d4af37]"
          />
          <button
            type="submit"
            aria-label="Send radio text"
            className="w-9 h-9 rounded-full bg-gold-gradient text-[#0a0908] flex items-center justify-center shrink-0 hover:scale-105 transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}

      <div className="px-4 pb-3 text-center text-[9.5px] font-mono-lux tracking-wider text-stone-500">
        ALL-BROWSER AUDIO (SAFARI · CHROME · FIREFOX · EDGE) • 2-WAY EMAIL ALERTS ACTIVE
      </div>
    </div>
  );
}
