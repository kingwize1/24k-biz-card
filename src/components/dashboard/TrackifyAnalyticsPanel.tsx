import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Activity, Eye, MousePointerClick, Download, Sparkles, Radio, Globe } from 'lucide-react';

interface TrackifyAnalyticsPanelProps {
  data: {
    totalEvents: number;
    counts: Record<string, number>;
    dailySeries: Array<{ day: string; total: number; views: number; clicks: number; conversions: number }>;
    devices: Array<{ name: string; value: number }>;
    topReferrers: Array<{ referrer: string; count: number }>;
    recentEvents: Array<{
      id: string;
      event_type: string;
      affiliate_code: string;
      target_label: string;
      target_url?: string;
      referrer_url: string;
      ip_address: string;
      device_type: string;
      browser: string;
      created_at: string;
    }>;
  } | null;
  pixelSlug?: string;
  title?: string;
}

export function TrackifyAnalyticsPanel({
  data,
  pixelSlug,
  title = 'Trackify Live Telemetry',
}: TrackifyAnalyticsPanelProps) {
  if (!data) {
    return (
      <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-8 text-center text-sm text-stone-400">
        Loading Trackify analytics...
      </div>
    );
  }

  const views = (data.counts.profile_view || 0) + (data.counts.pixel_hit || 0);
  const clicks = (data.counts.link_click || 0) + (data.counts.affiliate_click || 0);
  const downloads = data.counts.vcard_download || 0;
  const leads = data.counts.funnel_lead || 0;
  const ptts = data.counts.walkie_ptt || 0;

  return (
    <div className="space-y-6">
      {/* Header + Native Pixel Snippet */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono-lux uppercase tracking-[0.2em] text-[#d4af37]">
            <Activity className="w-4 h-4" />
            <span>POWERED BY TRACKIFY (h9zdev/Trackify)</span>
          </div>
          <h2 className="text-xl font-display-lux font-bold text-white mt-0.5">{title}</h2>
        </div>

        {pixelSlug && (
          <div className="rounded-xl bg-black/50 border border-[#d4af37]/30 px-3 py-2 text-[11px] font-mono-lux text-amber-200 max-w-full overflow-x-auto">
            {`<img src="${window.location.origin}/pixel/${pixelSlug}" alt="" />`}
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Views & Pixel Hits', value: views, icon: Eye, color: 'text-amber-300' },
          { label: 'Link & Aff Clicks', value: clicks, icon: MousePointerClick, color: 'text-sky-300' },
          { label: 'VCard Downloads', value: downloads, icon: Download, color: 'text-emerald-300' },
          { label: 'Quiz Leads', value: leads, icon: Sparkles, color: 'text-purple-300' },
          { label: 'Walkie-Talkie PTTs', value: ptts, icon: Radio, color: 'text-rose-300' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-stone-400 text-[11px]">
              <span>{kpi.label}</span>
              <kpi.icon className={`w-4 h-4 ${kpi.color}`} />
            </div>
            <div className="text-2xl font-display-lux font-bold text-white mt-2">
              {kpi.value.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      {/* Charts + Referrers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl bg-white/[0.03] border border-white/10 p-5">
          <div className="text-xs font-mono-lux uppercase tracking-wider text-stone-400 mb-4">
            Daily Views, Clicks & Conversions
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailySeries}>
                <defs>
                  <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d4af37" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#d4af37" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="emeraldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#34d399" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#34d399" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="day" stroke="#78716c" fontSize={10} />
                <YAxis stroke="#78716c" fontSize={10} />
                <Tooltip
                  contentStyle={{
                    background: '#141210',
                    border: '1px solid rgba(212,175,55,0.35)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="views" stroke="#d4af37" fill="url(#goldFill)" strokeWidth={2} name="Views" />
                <Area type="monotone" dataKey="clicks" stroke="#34d399" fill="url(#emeraldFill)" strokeWidth={2} name="Clicks" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white/[0.03] border border-white/10 p-5 space-y-4">
          <div className="text-xs font-mono-lux uppercase tracking-wider text-stone-400">
            Top Traffic Sources & Devices
          </div>
          <div className="space-y-2">
            {data.topReferrers.slice(0, 5).map((r) => (
              <div key={r.referrer} className="flex items-center justify-between text-xs gap-2">
                <span className="truncate text-stone-300 flex items-center gap-1.5">
                  <Globe className="w-3 h-3 text-[#d4af37] shrink-0" />
                  {r.referrer}
                </span>
                <span className="font-mono-lux text-amber-200 shrink-0">{r.count}</span>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-white/10 space-y-2">
            {data.devices.slice(0, 4).map((d) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="text-stone-400">{d.name}</span>
                <span className="font-mono-lux text-stone-200">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Trackify Event Stream Table */}
      <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-mono-lux uppercase tracking-wider text-stone-300">
            Real-Time Trackify Telemetry Stream ({data.totalEvents} total events)
          </span>
        </div>
        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.03] text-[10px] font-mono-lux uppercase text-stone-400 sticky top-0">
              <tr>
                <th className="px-4 py-2.5">Event</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Affiliate</th>
                <th className="px-4 py-2.5">Device / IP</th>
                <th className="px-4 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-stone-300">
              {data.recentEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[10px] font-mono-lux text-amber-200">
                      {ev.event_type}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 max-w-[200px] truncate">{ev.target_label || ev.target_url}</td>
                  <td className="px-4 py-2.5 font-mono-lux text-[11px] text-emerald-300">
                    {ev.affiliate_code || 'Direct'}
                  </td>
                  <td className="px-4 py-2.5 text-stone-400">
                    {ev.device_type} • <span className="font-mono-lux">{ev.ip_address}</span>
                  </td>
                  <td className="px-4 py-2.5 text-stone-400 whitespace-nowrap">
                    {new Date(ev.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
