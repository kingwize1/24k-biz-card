import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Wrench, RotateCcw, Loader2, CheckCircle2, Cpu } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface ToolAction {
  name: string;
  args: Record<string, any>;
  result: any;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  toolActions?: ToolAction[];
}

interface AntigravityAgentPanelProps {
  userName: string;
  onWorkspaceMutated: () => void;
}

const QUICK_PROMPTS = [
  'Switch to Royal Emerald template',
  'Update bio: Digital Media Agency Founder / Fintech Gold Exchange Founder',
  'Rewrite my Smart Quiz Funnel for VIP investors and turn it ON',
  'Summarize my Trackify analytics and 5-tier affiliate performance',
];

function renderFormattedMarkdown(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const isHeading = /^#{1,3}\s+/.test(trimmed);
        const isBullet = /^[-*•]\s+/.test(trimmed);
        const clean = trimmed.replace(/^#{1,3}\s+/, '').replace(/^[-*•]\s+/, '');
        const parts = clean.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, j) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return <strong key={j} className="font-semibold text-white">{seg.slice(2, -2)}</strong>;
          }
          if (seg.startsWith('`') && seg.endsWith('`')) {
            return (
              <code key={j} className="px-1 py-0.5 rounded bg-black/40 text-amber-200 font-mono-lux text-[11px]">
                {seg.slice(1, -1)}
              </code>
            );
          }
          return <React.Fragment key={j}>{seg}</React.Fragment>;
        });
        if (isHeading) {
          return <div key={i} className="text-xs font-bold uppercase tracking-wider text-[#e5c158] pt-1">{parts}</div>;
        }
        if (isBullet) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-[#d4af37] mt-0.5">•</span>
              <span className="flex-1">{parts}</span>
            </div>
          );
        }
        return <p key={i}>{parts}</p>;
      })}
    </div>
  );
}

export function AntigravityAgentPanel({ userName, onWorkspaceMutated }: AntigravityAgentPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      model: 'gemini-4-hydrogen',
      text: `Welcome to **Antigravity Studio Agent**, ${userName}. I have direct live tool access to your **24K VCard**, all **5 luxury templates**, up to **12 public profile links**, your **OpenFunnel Smart Quiz Funnel**, **2-Way Walkie-Talkie**, and **Trackify telemetry**.\n\nPaste a new bio, drop a list of URLs to update your entire link tree, switch templates, or edit your quiz funnel — I will apply every change live.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [model, setModel] = useState('gemini-4-hydrogen');
  const [interactionId, setInteractionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textOverride?: string) => {
    const prompt = (textOverride ?? input).trim();
    if (!prompt || loading) return;

    setInput('');
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: prompt };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await apiFetch<{
        reply: string;
        interactionId: string | null;
        model: string;
        toolActions: ToolAction[];
        mutated: boolean;
      }>('/api/agent/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: prompt,
          previousInteractionId: interactionId,
          model,
        }),
      });

      if (res.interactionId) setInteractionId(res.interactionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          model: res.model,
          toolActions: res.toolActions || [],
        },
      ]);

      if (res.mutated) {
        onWorkspaceMutated();
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Agent error: ${err.message || 'Unable to reach Gemini API right now.'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full rounded-[24px] bg-[#0c0b0a] border border-[#d4af37]/30 overflow-hidden shadow-2xl">
      {/* Antigravity IDE Header */}
      <div className="px-4 py-3.5 border-b border-white/10 bg-gradient-to-r from-[#151310] via-[#11100e] to-[#17130d] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gold-gradient text-[#0a0908] flex items-center justify-center shrink-0 shadow">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-display-lux font-bold tracking-wide text-white truncate">
              Antigravity Studio Agent
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-mono-lux text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>GEMINI LIVE • TOOL-ENABLED</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setInteractionId(null);
            }}
            className="bg-white/[0.06] border border-white/15 rounded-lg px-2 py-1 text-[10px] font-mono-lux text-amber-200 outline-none cursor-pointer"
          >
            <option value="gemini-4-hydrogen" className="bg-[#11100e]">Gemini 4 Hydrogen</option>
            <option value="gemini-4-neon" className="bg-[#11100e]">Gemini 4 Neon</option>
            <option value="gemini-3.5-flash-lite" className="bg-[#11100e]">Gemini 3.5 Flash-Lite</option>
          </select>
          <button
            type="button"
            title="New Agent Thread"
            onClick={() => {
              setInteractionId(null);
              setMessages((prev) => prev.slice(0, 1));
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-stone-400 hover:text-white transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Messages Timeline */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            {/* Executed Tool Call Badges (Antigravity Style!) */}
            {m.toolActions && m.toolActions.length > 0 && (
              <div className="mb-1.5 flex flex-wrap gap-1.5 max-w-[92%]">
                {m.toolActions.map((ta, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-[10px] font-mono-lux text-emerald-300"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <Wrench className="w-2.5 h-2.5 opacity-75" />
                    <span>{ta.name}</span>
                  </div>
                ))}
              </div>
            )}

            <div
              className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#d4af37]/20 border border-[#d4af37]/40 text-amber-50 rounded-br-sm'
                  : 'bg-white/[0.05] border border-white/10 text-stone-200 rounded-bl-sm'
              }`}
            >
              {m.role === 'assistant' ? renderFormattedMarkdown(m.text) : m.text}
            </div>

            {m.role === 'assistant' && m.model && (
              <div className="mt-1 flex items-center gap-1 text-[9px] font-mono-lux text-stone-500 uppercase tracking-wider px-1">
                <Cpu className="w-2.5 h-2.5" />
                <span>{m.model}</span>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-amber-300/90 bg-[#d4af37]/10 border border-[#d4af37]/25 rounded-2xl px-3.5 py-2.5 w-fit">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span className="font-mono-lux text-[11px]">Antigravity Agent executing workspace tools...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompt Chips */}
      <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => sendMessage(q)}
            className="shrink-0 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-[#d4af37]/15 border border-white/10 hover:border-[#d4af37]/40 text-[10px] text-stone-300 hover:text-amber-200 transition cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Multi-line Antigravity Composer (supports pasting multi-link lists & full bios!) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 border-t border-white/10 bg-[#11100e] flex items-end gap-2"
      >
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Paste links, update bio, switch template, or edit quiz funnel... (Enter to send, Shift+Enter for new line)"
          className="flex-1 resize-none rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-xs text-white placeholder:text-stone-500 outline-none focus:border-[#d4af37]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="w-9 h-9 rounded-xl bg-gold-gradient text-[#0a0908] flex items-center justify-center shrink-0 hover:brightness-110 disabled:opacity-40 transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
