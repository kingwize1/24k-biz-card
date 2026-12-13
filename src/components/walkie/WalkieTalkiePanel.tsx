/**
 * 24K Push-to-Talk (PTT) 2-Way Voice & Text Walkie-Talkie
 * Faithfully implements the luxury hardware walkie-talkie from 24KBizCard-Coachg.html
 * (giant central 24K Gold HOLD TO TALK button, live HTML5 Canvas audio waveform visualizer,
 * authentic Web Audio API squelch chirps & Roger beeps, MediaRecorder voice capture + playback)
 * upgraded with REAL live 2-way SSE channel streaming across public profiles, user dashboards,
 * and the global 24K Members Radio network.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Play, Square, Radio, Volume2, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { isStaticHosting } from '../../lib/assets';
import type { WalkieMessage } from '../../types';

interface WalkieTalkiePanelProps {
  channelSlug: string;
  channelTitle: string;
  channelCode?: string;
  defaultSenderName?: string;
  allowSenderEdit?: boolean;
  compact?: boolean;
}

export function WalkieTalkiePanel({
  channelSlug,
  channelTitle,
  channelCode = 'CH-24K-SECURE',
  defaultSenderName = 'VIP Visitor',
  allowSenderEdit = true,
  compact = false,
}: WalkieTalkiePanelProps) {
  const [senderName, setSenderName] = useState(defaultSenderName);
  const [messages, setMessages] = useState<WalkieMessage[]>([]);
  const [onlineCount, setOnlineCount] = useState(1);
  const [remoteSpeaker, setRemoteSpeaker] = useState<string | null>(null);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [micNote, setMicNote] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const animRef = useRef<number>(0);
  const isTxRef = useRef(false);
  const txStartRef = useRef<number>(0);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setSenderName(defaultSenderName);
  }, [defaultSenderName]);

  const playChirpTone = (frequency: number, duration: number, type: OscillatorType = 'sine') => {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new AC();
      if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume().catch(() => {});
      const ctx = audioCtxRef.current;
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

  // Load history + connect live 2-way SSE stream
  useEffect(() => {
    let closed = false;
    apiFetch<{ messages: WalkieMessage[]; presence: { onlineCount: number } }>(
      `/api/walkie/${encodeURIComponent(channelSlug)}/history`
    )
      .then((res) => {
        if (closed) return;
        setMessages(res.messages || []);
        setOnlineCount(res.presence?.onlineCount || 1);
      })
      .catch(() => {});

    if (isStaticHosting()) {
      let bc: BroadcastChannel | null = null;
      try {
        bc = new BroadcastChannel(`24k-walkie-${channelSlug}`);
        bc.onmessage = (ev) => {
          if (ev.data?.type === 'transmission' && ev.data.payload) {
            const msg: WalkieMessage = ev.data.payload;
            setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
            if (msg.sender_name !== senderName) playChirpTone(700, 0.08, 'square');
          }
        };
      } catch {}
      return () => {
        closed = true;
        bc?.close();
      };
    }

    const es = new EventSource(
      `/api/walkie/${encodeURIComponent(channelSlug)}/stream?name=${encodeURIComponent(senderName || 'VIP')}`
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
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        if (msg.sender_name !== senderName) {
          playChirpTone(700, 0.08, 'square');
        }
      } catch {}
    });

    return () => {
      closed = true;
      es.close();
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
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new AC();
      const ctxAudio = audioCtxRef.current;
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

  const startTransmitting = async () => {
    if (isTxRef.current) return;
    isTxRef.current = true;
    setIsTransmitting(true);
    setMicNote('');
    txStartRef.current = Date.now();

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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const durationMs = Math.max(500, Date.now() - txStartRef.current);
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const reader = new FileReader();
        reader.onloadend = () => {
          const audioDataUrl = typeof reader.result === 'string' ? reader.result : '';
          apiFetch<{ message?: WalkieMessage }>(`/api/walkie/${encodeURIComponent(channelSlug)}/transmit`, {
            method: 'POST',
            body: JSON.stringify({
              sender_name: senderName || 'VIP Visitor',
              audio_data: audioDataUrl,
              duration_ms: durationMs,
            }),
          })
            .then((res) => {
              if (isStaticHosting() && res?.message) {
                setMessages((prev) => (prev.some((m) => m.id === res.message!.id) ? prev : [...prev, res.message!]));
              }
            })
            .catch(() => {});
        };
        reader.readAsDataURL(blob);

        // Roger Beep
        setTimeout(() => playChirpTone(1400, 0.12, 'sine'), 180);
      };

      recorder.start();
      drawLiveMicWave(stream);
    } catch {
      setMicNote('Mic unavailable — transmitting radio check tone');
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
      mediaRecorderRef.current.stop();
    } else {
      const durationMs = Math.max(600, Date.now() - txStartRef.current);
      playChirpTone(900, 0.08, 'triangle');
      setTimeout(() => playChirpTone(1400, 0.12, 'sine'), 140);
      apiFetch<{ message?: WalkieMessage }>(`/api/walkie/${encodeURIComponent(channelSlug)}/transmit`, {
        method: 'POST',
        body: JSON.stringify({
          sender_name: senderName || 'VIP Visitor',
          text_note: '🔊 Voice Radio Check (Over)',
          duration_ms: durationMs,
        }),
      })
        .then((res) => {
          if (isStaticHosting() && res?.message) {
            setMessages((prev) => (prev.some((m) => m.id === res.message!.id) ? prev : [...prev, res.message!]));
          }
        })
        .catch(() => {});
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
    try {
      const res = await apiFetch<{ message?: WalkieMessage }>(`/api/walkie/${encodeURIComponent(channelSlug)}/transmit`, {
        method: 'POST',
        body: JSON.stringify({
          sender_name: senderName || 'VIP Visitor',
          text_note: text,
        }),
      });
      if (isStaticHosting() && res?.message) {
        setMessages((prev) => (prev.some((m) => m.id === res.message!.id) ? prev : [...prev, res.message!]));
      }
    } catch {
      // ignore
    }
  };

  const handlePlayVoice = (msg: WalkieMessage) => {
    if (playingId === msg.id) {
      audioPlayerRef.current?.pause();
      setPlayingId(null);
      return;
    }
    if (!msg.audio_data) {
      playChirpTone(760, 0.1, 'sine');
      setTimeout(() => playChirpTone(1040, 0.14, 'sine'), 110);
      return;
    }
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    const audio = new Audio(msg.audio_data);
    audioPlayerRef.current = audio;
    setPlayingId(msg.id);
    audio.play().catch(() => setPlayingId(null));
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

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4af37]/10 border border-[#d4af37]/25 text-[10px] font-mono-lux tracking-[0.14em] text-stone-200">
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
              : 'READY • DIRECT 2-WAY SECURE LINE'}
          </span>
        </div>

        {allowSenderEdit && (
          <div className="flex items-center justify-center gap-2 pt-1">
            <span className="text-[10px] uppercase tracking-wider text-stone-400">Callsign:</span>
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="bg-white/[0.05] border border-white/15 rounded-full px-3 py-0.5 text-[11px] text-amber-100 text-center w-36 outline-none focus:border-[#d4af37]"
              placeholder="Your Name"
            />
          </div>
        )}
      </div>

      {/* Live Canvas Audio Waveform */}
      <div className="px-5 pt-3">
        <div className="h-[56px] w-full rounded-xl bg-black/35 border border-white/[0.06] overflow-hidden flex items-center justify-center px-2">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>
        {micNote && (
          <div className="text-[10px] text-amber-300/80 text-center mt-1">{micNote}</div>
        )}
      </div>

      {/* Giant Central 24K Gold Circular PTT Button */}
      <div className={`relative flex justify-center items-center ${compact ? 'my-4' : 'my-5'}`}>
        {isTransmitting && (
          <div className="absolute w-36 h-36 rounded-full border-2 border-[#d4af37] animate-ptt-ring pointer-events-none" />
        )}
        <button
          type="button"
          onMouseDown={startTransmitting}
          onMouseUp={stopTransmitting}
          onMouseLeave={stopTransmitting}
          onTouchStart={(e) => {
            e.preventDefault();
            startTransmitting();
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            stopTransmitting();
          }}
          className={`relative z-10 w-[124px] h-[124px] rounded-full flex flex-col items-center justify-center border-[5px] border-[#141210] transition-transform duration-100 select-none cursor-pointer ${
            isTransmitting ? 'scale-95' : 'hover:scale-[1.02]'
          }`}
          style={{
            background: 'linear-gradient(155deg, #f5e5ab 0%, #d4af37 55%, #aa7c11 100%)',
            boxShadow: isTransmitting
              ? '0 6px 20px rgba(0,0,0,0.85), 0 0 38px rgba(212,175,55,0.68)'
              : '0 12px 30px rgba(0,0,0,0.65), inset 0 2px 4px rgba(255,255,255,0.45), 0 0 0 2px #d4af37',
          }}
        >
          <Mic className="w-7 h-7 text-[#0a0908] mb-1" strokeWidth={2.2} />
          <span className="text-[11px] font-extrabold tracking-[0.14em] text-[#0a0908] uppercase">
            {isTransmitting ? 'LIVE TX' : 'HOLD TO TALK'}
          </span>
          <span className="text-[8px] font-bold tracking-[0.12em] text-[#0a0908]/75 uppercase mt-0.5">
            {isTransmitting ? 'RELEASE TO SEND' : 'PRESS & HOLD'}
          </span>
        </button>
      </div>

      {/* Dual Voice & Text Live Feed */}
      <div
        ref={feedRef}
        className={`mx-4 mb-3 rounded-2xl bg-black/50 border border-white/[0.07] p-3 overflow-y-auto space-y-2 ${
          compact ? 'max-h-44 min-h-36' : 'max-h-56 min-h-44'
        }`}
      >
        {messages.length === 0 ? (
          <div className="text-center text-xs text-stone-500 py-8">
            Channel clear. Hold the 24K PTT button or type below to transmit.
          </div>
        ) : (
          messages.map((m) => {
            const isOwner = m.sender_role === 'owner';
            return (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-xs border-l-2 ${
                  isOwner
                    ? 'border-l-[#d4af37] bg-[#d4af37]/[0.07]'
                    : 'border-l-stone-400 bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-lux uppercase text-stone-400 mb-1">
                  <span className={isOwner ? 'text-[#e5c158] font-semibold' : 'text-stone-300'}>
                    {m.sender_name} {isOwner ? '• HOST' : ''}
                  </span>
                  <span>
                    {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {m.audio_data ? (
                  <div className="flex items-center gap-2.5 bg-black/40 rounded-lg px-2.5 py-1.5 mt-1">
                    <button
                      type="button"
                      onClick={() => handlePlayVoice(m)}
                      className="inline-flex items-center gap-1 text-[#d4af37] font-semibold text-[11px] hover:text-amber-200 cursor-pointer"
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
                    <span className="text-[10px] font-mono-lux text-stone-400">
                      {m.duration_ms ? `0:${String(Math.max(1, Math.round(m.duration_ms / 1000))).padStart(2, '0')}` : 'VOICE'}
                    </span>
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
      <form onSubmit={handleSendText} className="px-4 pb-4 flex items-center gap-2">
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Type instant walkie-talkie dispatch..."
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
    </div>
  );
}
