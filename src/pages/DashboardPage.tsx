import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CreditCard,
  Link2,
  Sparkles,
  Radio,
  Activity,
  GitBranch,
  Shield,
  LogOut,
  ExternalLink,
  Upload,
  Save,
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  Bot,
  PanelRightClose,
  PanelRightOpen,
  FileDown,
  Search,
  Wand2,
  Crown,
  Eye,
} from 'lucide-react';
import { apiFetch, downloadVCardContactAndImage, setStoredToken } from '../lib/api';
import { assetUrl } from '../lib/assets';
import { LuxuryVCard } from '../components/vcards/LuxuryVCard';
import { LuxuryLinkPill } from '../components/links/LuxuryLinkPill';
import { SmartFunnelModal } from '../components/funnel/SmartFunnelModal';
import { WalkieTalkiePanel } from '../components/walkie/WalkieTalkiePanel';
import { AntigravityAgentPanel } from '../components/dashboard/AntigravityAgentPanel';
import { TrackifyAnalyticsPanel } from '../components/dashboard/TrackifyAnalyticsPanel';
import {
  LUXURY_TEMPLATES,
  AFFILIATE_TIER_PAYOUTS,
  AFFILIATE_TIER_LABELS,
  getTemplateMeta,
  type AuthUser,
  type FunnelLead,
  type ProfileLink,
  type SmartFunnelConfig,
  type VCardData,
} from '../types';

type TabId = 'vcard' | 'links' | 'funnel' | 'walkie' | 'trackify' | 'affiliate' | 'admin';

interface DashboardPageProps {
  currentUser: AuthUser | null;
  onUserChange: (u: AuthUser | null) => void;
}

export function DashboardPage({ currentUser, onUserChange }: DashboardPageProps) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabId>('vcard');
  const [agentOpen, setAgentOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Workspace state
  const [user, setUser] = useState<AuthUser | null>(currentUser);
  const [vcard, setVcard] = useState<VCardData | null>(null);
  const [links, setLinks] = useState<ProfileLink[]>([]);
  const [funnel, setFunnel] = useState<SmartFunnelConfig | null>(null);
  const [leads, setLeads] = useState<FunnelLead[]>([]);
  const [trackifyData, setTrackifyData] = useState<any>(null);
  const [affiliateData, setAffiliateData] = useState<any>(null);
  const [adminData, setAdminData] = useState<any>(null);
  const [walkieChannels, setWalkieChannels] = useState<any[]>([]);
  const [walkieNotifs, setWalkieNotifs] = useState<{ smtp_configured: boolean; account_email: string; notifications: any[] } | null>(null);
  const [activeWalkieChannel, setActiveWalkieChannel] = useState<string>('');

  // Local editor UI states
  const [savingVcard, setSavingVcard] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [previewFunnelOpen, setPreviewFunnelOpen] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [leadSearch, setLeadSearch] = useState('');
  const [discordWebhook, setDiscordWebhook] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');

  // Link composer state
  const [linkSlot, setLinkSlot] = useState(1);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkDesc, setLinkDesc] = useState('');
  const [linkBadge, setLinkBadge] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [previewingUrl, setPreviewingUrl] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadWorkspace = useCallback(async () => {
    try {
      const ws = await apiFetch<{
        user: AuthUser;
        vcard: VCardData;
        links: ProfileLink[];
        funnel: SmartFunnelConfig;
        leads: FunnelLead[];
      }>('/api/me/workspace');
      setUser(ws.user);
      onUserChange(ws.user);
      setVcard(ws.vcard);
      setLinks(ws.links || []);
      setFunnel(ws.funnel);
      setLeads(ws.leads || []);
      setActiveWalkieChannel((prev) => prev || ws.user.slug);

      const [tr, aff, ch, wn] = await Promise.all([
        apiFetch('/api/me/trackify').catch(() => null),
        apiFetch('/api/me/affiliate').catch(() => null),
        apiFetch<{ channels: any[] }>('/api/walkie/channels').catch(() => ({ channels: [] })),
        apiFetch<{ smtp_configured: boolean; account_email: string; notifications: any[] }>('/api/me/walkie-notifications').catch(() => null),
      ]);
      setTrackifyData(tr);
      setAffiliateData(aff);
      setWalkieChannels(ch.channels || []);
      setWalkieNotifs(wn);

      if (ws.user.role === 'admin') {
        const adm = await apiFetch('/api/admin/overview').catch(() => null);
        setAdminData(adm);
        if (adm?.settings?.trackify_discord_webhook !== undefined) {
          setDiscordWebhook(adm.settings.trackify_discord_webhook);
        }
        if (adm?.settings?.smtp_host !== undefined) setSmtpHost(adm.settings.smtp_host);
        if (adm?.settings?.smtp_port !== undefined) setSmtpPort(String(adm.settings.smtp_port || 587));
        if (adm?.settings?.smtp_user !== undefined) setSmtpUser(adm.settings.smtp_user);
        if (adm?.settings?.smtp_from !== undefined) setSmtpFrom(adm.settings.smtp_from);
      }
    } catch {
      setStoredToken(null);
      onUserChange(null);
      navigate('/');
    } finally {
      setLoading(false);
    }
  }, [navigate, onUserChange]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setStoredToken(null);
    onUserChange(null);
    navigate('/');
  };

  const handleSaveVCard = async (override?: Partial<VCardData>) => {
    if (!vcard) return;
    setSavingVcard(true);
    try {
      const payload = { ...vcard, ...(override || {}) };
      const res = await apiFetch<{ vcard: VCardData }>('/api/me/vcard', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setVcard(res.vcard);
      flashToast('24K VCard & Public Profile saved live!');
    } catch (err: any) {
      flashToast(`Error: ${err.message}`);
    } finally {
      setSavingVcard(false);
    }
  };

  const handleUploadPortrait = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const form = new FormData();
      form.append('portrait', file);
      const res = await apiFetch<{ portrait_url: string }>('/api/me/portrait', {
        method: 'POST',
        body: form,
      });
      setVcard((prev) => (prev ? { ...prev, portrait_url: res.portrait_url } : prev));
      flashToast('Right-side portrait image updated!');
    } catch (err: any) {
      flashToast(`Upload failed: ${err.message}`);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const form = new FormData();
      form.append('avatar', file);
      const res = await apiFetch<{ avatar_url: string }>('/api/me/avatar', {
        method: 'POST',
        body: form,
      });
      setVcard((prev) => (prev ? { ...prev, avatar_url: res.avatar_url } : prev));
      flashToast('Top public profile avatar updated!');
    } catch (err: any) {
      flashToast(`Upload failed: ${err.message}`);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const parseAvatarPosY = (pos?: string) => {
    const m = String(pos || '50% 18%').match(/(\d+)%\s+(\d+)%/);
    return m ? Math.min(100, Math.max(0, Number(m[2]))) : 18;
  };

  const handleAutoFetchPreview = async () => {
    if (!linkUrl.trim()) return;
    setPreviewingUrl(true);
    try {
      const res = await apiFetch<{ preview: any }>('/api/preview', {
        method: 'POST',
        body: JSON.stringify({ url: linkUrl.trim() }),
      });
      setLinkTitle(res.preview.title || '');
      setLinkDesc(res.preview.description || '');
      setLinkBadge(res.preview.badge_text || '');
      flashToast(`Detected ${res.preview.badge_text} preview!`);
    } catch (err: any) {
      flashToast(err.message);
    } finally {
      setPreviewingUrl(false);
    }
  };

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    setSavingLink(true);
    try {
      const res = await apiFetch<{ links: ProfileLink[] }>('/api/me/links', {
        method: 'POST',
        body: JSON.stringify({
          position: linkSlot,
          url: linkUrl.trim(),
          title: linkTitle.trim(),
          description: linkDesc.trim(),
          badge_text: linkBadge.trim(),
        }),
      });
      setLinks(res.links);
      setLinkUrl('');
      setLinkTitle('');
      setLinkDesc('');
      setLinkBadge('');
      flashToast(`Link slot #${linkSlot} saved!`);
    } catch (err: any) {
      flashToast(`Error: ${err.message}`);
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteLink = async (id: string) => {
    const res = await apiFetch<{ links: ProfileLink[] }>(`/api/me/links/${id}`, { method: 'DELETE' });
    setLinks(res.links);
    flashToast('Link removed.');
  };

  const handleSaveFunnel = async (updated: SmartFunnelConfig) => {
    setFunnel(updated);
    try {
      const res = await apiFetch<{ funnel: SmartFunnelConfig }>('/api/me/funnel', {
        method: 'PUT',
        body: JSON.stringify(updated),
      });
      setFunnel(res.funnel);
      flashToast('OpenFunnel Smart Quiz updated!');
    } catch (err: any) {
      flashToast(`Error: ${err.message}`);
    }
  };

  const updateFunnelStep = (idx: number, patch: Record<string, any>) => {
    if (!funnel) return;
    const steps = [...(funnel.funnel_json?.steps || [])];
    steps[idx] = { ...steps[idx], ...patch };
    setFunnel({ ...funnel, funnel_json: { ...funnel.funnel_json, steps } });
  };

  const handleExportLeadsCsv = (rows: FunnelLead[]) => {
    const header = ['Name', 'Email', 'Phone', 'Score', 'Status', 'Source', 'Answers', 'Created'];
    const csvRows = [
      header.join(','),
      ...rows.map((l) =>
        [
          `"${(l.name || '').replace(/"/g, '""')}"`,
          `"${(l.email || '').replace(/"/g, '""')}"`,
          `"${(l.phone || '').replace(/"/g, '""')}"`,
          l.score,
          l.status,
          `"${l.utm_source || ''}"`,
          `"${JSON.stringify(l.answers || {}).replace(/"/g, '""')}"`,
          `"${l.created_at}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `24k-funnel-leads-${user?.slug || 'export'}.csv`;
    a.click();
  };

  if (loading || !user || !vcard) {
    return (
      <div className="min-h-screen bg-[#0a0908] text-amber-200 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-[#d4af37]/30 border-t-[#d4af37] animate-spin" />
        <div className="font-mono-lux text-xs uppercase tracking-[0.22em]">Loading 24K Studio...</div>
      </div>
    );
  }

  const activeTemplate = getTemplateMeta(vcard.template_id);
  const basePrefix = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const publicProfileUrl = `${window.location.origin}${basePrefix}/u/${user.slug}`;
  const fullAffiliateUrl = `${window.location.origin}${basePrefix}/?ref=${user.referral_code}`;

  const filteredLeads = leads.filter((l) => {
    if (!leadSearch.trim()) return true;
    const q = leadSearch.toLowerCase();
    return (
      (l.name || '').toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      JSON.stringify(l.answers || {}).toLowerCase().includes(q)
    );
  });

  const navItems: Array<{ id: TabId; label: string; icon: React.ComponentType<any>; badge?: string }> = [
    { id: 'vcard', label: 'VCard & Templates', icon: CreditCard },
    { id: 'links', label: 'Profile Links', icon: Link2, badge: `${links.length}/10` },
    { id: 'funnel', label: 'Smart Quiz & Leads', icon: Sparkles, badge: String(leads.length) },
    { id: 'walkie', label: '2-Way Walkie-Talkie', icon: Radio, badge: vcard.walkie_enabled ? 'LIVE' : 'OFF' },
    { id: 'trackify', label: 'Trackify Analytics', icon: Activity },
    { id: 'affiliate', label: '5-Tier Affiliate', icon: GitBranch, badge: `$${Math.round(affiliateData?.affiliate_total_earned || 0)}` },
    ...(user.role === 'admin'
      ? [{ id: 'admin' as TabId, label: 'Admin Console', icon: Shield, badge: 'ADMIN' }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#090807] text-stone-100 flex flex-col">
      {/* Top Studio Header Bar */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-white/10 bg-[#0d0c0a]/90 backdrop-blur-xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-full bg-gold-gradient text-[#0a0908] font-display-lux font-extrabold text-[11px] flex items-center justify-center shadow">
              24K
            </span>
            <div className="hidden sm:block">
              <div className="font-display-lux font-bold text-sm text-white leading-none">24K Biz Card</div>
              <div className="text-[10px] font-mono-lux uppercase tracking-widest text-[#d4af37] mt-0.5">
                {user.role === 'admin' ? 'Admin Executive Studio' : 'Member Luxury Studio'}
              </div>
            </div>
          </Link>

          <span className="hidden md:inline-block h-5 w-[1px] bg-white/10" />

          <div className="hidden md:flex items-center gap-2 text-xs text-stone-400 truncate">
            <span className="text-white font-medium truncate">{user.full_name}</span>
            <span className="px-2 py-0.5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/30 text-[10px] font-mono-lux text-amber-200">
              {user.referral_code}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/u/${user.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/15 text-xs font-medium text-white transition"
          >
            <Eye className="w-3.5 h-3.5 text-[#d4af37]" />
            <span className="hidden sm:inline">Live Profile</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </Link>

          <button
            type="button"
            onClick={() => setAgentOpen((o) => !o)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
              agentOpen
                ? 'bg-gold-gradient text-[#0a0908] border-transparent'
                : 'bg-white/[0.06] text-amber-200 border-[#d4af37]/40 hover:bg-[#d4af37]/15'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Antigravity AI</span>
            {agentOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 rounded-full bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-stone-400 hover:text-rose-200 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#151310] border border-[#d4af37]/60 text-amber-100 text-xs font-medium shadow-2xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main 3-Column Studio Shell (Sidebar | Workspace | Antigravity AI Agent) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Navigation Sidebar */}
        <aside className="lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0c0b0a] p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#d4af37]/15 border border-[#d4af37]/40 text-amber-100'
                    : 'text-stone-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className={`w-4 h-4 ${active ? 'text-[#d4af37]' : ''}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono-lux ${
                      item.badge === 'ADMIN'
                        ? 'bg-rose-500/20 text-rose-300'
                        : item.badge === 'LIVE'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white/10 text-stone-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="hidden lg:block mt-auto pt-4">
            <div className="rounded-2xl bg-gradient-to-br from-[#19150f] to-[#0f0d0a] border border-[#d4af37]/25 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-lux uppercase tracking-wider text-[#d4af37]">
                <Crown className="w-3.5 h-3.5" />
                <span>{user.billing_plan === 'monthly' ? '$29/mo Plan Active' : '$299 One-Time Active'}</span>
              </div>
              <div className="text-[11px] text-stone-400">
                5-Tier Auto Payouts per 3 signups: <strong className="text-white">$100 · $50 · $25 · $15 · $10</strong>.
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(fullAffiliateUrl);
                  setCopiedRef(true);
                  flashToast('Affiliate referral link copied!');
                  setTimeout(() => setCopiedRef(false), 2000);
                }}
                className="w-full py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRef ? 'Copied!' : 'Copy Affiliate Link'}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Center Main Workspace */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 min-w-0">
          {/* =========================================================== */}
          {/* TAB 1: VCARD & 5 LUXURY TEMPLATES STUDIO                    */}
          {/* =========================================================== */}
          {tab === 'vcard' && (
            <div className="space-y-6 max-w-5xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-display-lux font-bold text-white">24K VCard & Profile Studio</h1>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Choose from 10 custom luxury color finishes — your standalone public profile page matches automatically.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadVCardContactAndImage(user.slug, cardRef.current, 'both')}
                    className="px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/12 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#d4af37]" />
                    <span>Download VCF + PNG</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingVcard}
                    onClick={() => handleSaveVCard()}
                    className="px-5 py-2.5 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-bold flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingVcard ? 'Saving...' : 'Save Live Changes'}</span>
                  </button>
                </div>
              </div>

              {/* Live 3D VCard Preview + Portrait Uploader */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7 space-y-4">
                  <div className="rounded-[26px] p-5 sm:p-6 border border-white/10" style={{ background: activeTemplate.pageBg }}>
                    <LuxuryVCard
                      ref={cardRef}
                      vcard={vcard}
                      profileUrl={publicProfileUrl}
                      referralCode={user.referral_code}
                    />
                  </div>

                  {/* 10 Custom Color Luxury Template Selector */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono-lux uppercase tracking-wider text-stone-400">
                      Select Luxury VCard & Matching Public Profile Template (10 Custom Color Editions)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {LUXURY_TEMPLATES.map((t) => {
                        const selected = vcard.template_id === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setVcard({ ...vcard, template_id: t.id });
                              handleSaveVCard({ template_id: t.id });
                            }}
                            title={`${t.name} — ${t.subtitle}`}
                            className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                              selected
                                ? 'border-[#d4af37] bg-[#d4af37]/15 shadow-lg'
                                : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                            }`}
                          >
                            <div
                              className="w-full h-7 rounded-lg mb-1.5 border border-white/20 flex items-center justify-end p-1"
                              style={{ background: t.pageBg }}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-white/40"
                                style={{ background: t.swatch }}
                              />
                            </div>
                            <div className="text-[10.5px] font-semibold text-white leading-tight truncate">
                              {t.name.split(' ').slice(0, 2).join(' ')}
                            </div>
                            <div className="text-[8.5px] text-stone-400 truncate mt-0.5">{t.id}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Top Public Avatar + Right-Side Portrait Uploaders + Core Fields */}
                <div className="xl:col-span-5 rounded-2xl bg-white/[0.03] border border-white/10 p-5 space-y-4">
                  {/* Top Public Profile Circular Avatar Editor */}
                  <div className="pb-4 border-b border-white/10 space-y-3">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-16 h-16 rounded-full overflow-hidden shrink-0"
                        style={{
                          border: '2px solid #d4af37',
                          boxShadow: '0 0 0 3px rgba(212,175,55,0.2)',
                        }}
                      >
                        <img
                          src={assetUrl(vcard.avatar_url || vcard.portrait_url || '/assets/coachg-portrait.jpg')}
                          alt="Top Profile Icon"
                          className="w-full h-full object-cover"
                          style={{ objectPosition: vcard.avatar_position || '50% 18%' }}
                        />
                      </div>
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="text-xs font-semibold text-white">Top Public Profile Image</div>
                        <p className="text-[11px] text-stone-400">
                          Circular gold-halo icon at the top of your public profile page. Adjust crop so your head stays centered.
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <input
                            ref={avatarFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleUploadAvatar}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={uploadingAvatar}
                            onClick={() => avatarFileInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-lg bg-[#d4af37]/20 hover:bg-[#d4af37]/30 border border-[#d4af37]/40 text-[11px] font-semibold text-amber-200 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingAvatar ? 'Uploading...' : 'Upload Top Photo'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-mono-lux uppercase text-stone-400">Top Profile Image URL</label>
                        <input
                          type="text"
                          value={vcard.avatar_url || ''}
                          placeholder="/assets/coachg-avatar.jpg"
                          onChange={(e) => setVcard({ ...vcard, avatar_url: e.target.value })}
                          className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[10px] font-mono-lux uppercase text-stone-400">
                          <span>Head Crop Framing</span>
                          <span className="text-[#d4af37]">{parseAvatarPosY(vcard.avatar_position)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={parseAvatarPosY(vcard.avatar_position)}
                          onChange={(e) =>
                            setVcard({ ...vcard, avatar_position: `50% ${e.target.value}%` })
                          }
                          className="mt-2.5 w-full accent-[#d4af37] cursor-pointer"
                        />
                        <div className="flex justify-between text-[9px] text-stone-500">
                          <span>Top / Head</span>
                          <span>Center</span>
                          <span>Lower</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right-Side Image Editor */}
                  <div className="flex items-center gap-4 pb-4 border-b border-white/10">
                    <img
                      src={assetUrl(vcard.portrait_url || '/assets/coachg-portrait.jpg')}
                      alt="VCard Portrait"
                      className="w-16 h-20 rounded-xl object-cover object-top border border-[#d4af37]/40 shrink-0"
                    />
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white">Right-Side VCard Portrait</div>
                      <p className="text-[11px] text-stone-400">
                        Upload any portrait photo or paste an image URL. Updates card & .VCF photo live.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleUploadPortrait}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={uploadingImg}
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-[#d4af37]/20 hover:bg-[#d4af37]/30 border border-[#d4af37]/40 text-[11px] font-semibold text-amber-200 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingImg ? 'Uploading...' : 'Upload Portrait'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-mono-lux uppercase text-stone-400">Portrait URL</label>
                      <input
                        type="text"
                        value={vcard.portrait_url}
                        onChange={(e) => setVcard({ ...vcard, portrait_url: e.target.value })}
                        className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-mono-lux uppercase text-stone-400">Display Name</label>
                      <input
                        type="text"
                        value={vcard.display_name}
                        onChange={(e) => setVcard({ ...vcard, display_name: e.target.value })}
                        className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-mono-lux uppercase text-stone-400">Title Line 1</label>
                        <input
                          type="text"
                          value={vcard.title_line_1}
                          onChange={(e) => setVcard({ ...vcard, title_line_1: e.target.value })}
                          className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono-lux uppercase text-stone-400">Title Line 2</label>
                        <input
                          type="text"
                          value={vcard.title_line_2}
                          onChange={(e) => setVcard({ ...vcard, title_line_2: e.target.value })}
                          className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-mono-lux uppercase text-stone-400">Title Line 3</label>
                        <input
                          type="text"
                          value={vcard.title_line_3}
                          onChange={(e) => setVcard({ ...vcard, title_line_3: e.target.value })}
                          className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono-lux uppercase text-stone-400">Company / Trust</label>
                        <input
                          type="text"
                          value={vcard.company}
                          onChange={(e) => setVcard({ ...vcard, company: e.target.value })}
                          className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contact Details & Bio Editor */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">Phone</label>
                  <input
                    type="text"
                    value={vcard.phone}
                    onChange={(e) => setVcard({ ...vcard, phone: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">Website</label>
                  <input
                    type="text"
                    value={vcard.website}
                    onChange={(e) => setVcard({ ...vcard, website: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">LinkedIn</label>
                  <input
                    type="text"
                    value={vcard.linkedin}
                    onChange={(e) => setVcard({ ...vcard, linkedin: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">Public Email</label>
                  <input
                    type="text"
                    value={vcard.email_public}
                    onChange={(e) => setVcard({ ...vcard, email_public: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">Location</label>
                  <input
                    type="text"
                    value={vcard.location}
                    onChange={(e) => setVcard({ ...vcard, location: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">Profile Tagline</label>
                  <input
                    type="text"
                    value={vcard.tagline}
                    onChange={(e) => setVcard({ ...vcard, tagline: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">Executive Bio</label>
                  <textarea
                    rows={2}
                    value={vcard.bio}
                    onChange={(e) => setVcard({ ...vcard, bio: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* =========================================================== */}
          {/* TAB 2: 5 LUXURY LINKS MANAGER (YOUTUBE + RICH PILL PREVIEWS)*/}
          {/* =========================================================== */}
          {tab === 'links' && (
            <div className="space-y-6 max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-display-lux font-bold text-white">Public Profile Links (Up to 10)</h1>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Add, edit, or remove up to 10 links displayed on your public profile page — Websites, LinkedIn, X,
                    Instagram, TikTok, YouTube videos/channels, Facebook, Documents, Checkout, Amazon, Payment, Music,
                    or Affiliate links.
                  </p>
                </div>
                {links.length < 10 && (
                  <button
                    type="button"
                    onClick={() => {
                      const used = new Set(links.map((l) => l.position));
                      const nextFree = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find((p) => !used.has(p)) || 1;
                      setLinkSlot(nextFree);
                      setLinkUrl('');
                      setLinkTitle('');
                      setLinkDesc('');
                      setLinkBadge('');
                      flashToast(`Ready to add new link in Slot #${nextFree}`);
                    }}
                    className="px-4 py-2 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add New Link ({10 - links.length} left)</span>
                  </button>
                )}
              </div>

              {/* Add / Edit Link Slot Form */}
              <form
                onSubmit={handleSaveLink}
                className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-white">
                    {links.some((l) => l.position === linkSlot)
                      ? `Editing Link Slot #${linkSlot}`
                      : `Add New Link to Slot #${linkSlot}`}{' '}
                    <span className="text-stone-400 font-normal">(Slots 1–10)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          setLinkSlot(slot);
                          const existing = links.find((l) => l.position === slot);
                          if (existing) {
                            setLinkUrl(existing.url);
                            setLinkTitle(existing.title);
                            setLinkDesc(existing.description);
                            setLinkBadge(existing.badge_text);
                          } else {
                            setLinkUrl('');
                            setLinkTitle('');
                            setLinkDesc('');
                            setLinkBadge('');
                          }
                        }}
                        className={`w-8 h-8 rounded-lg text-xs font-bold transition cursor-pointer ${
                          linkSlot === slot
                            ? 'bg-gold-gradient text-[#0a0908]'
                            : links.some((l) => l.position === slot)
                            ? 'bg-[#d4af37]/20 text-amber-200 border border-[#d4af37]/40 hover:bg-[#d4af37]/30'
                            : 'bg-white/[0.06] text-stone-300 hover:bg-white/10'
                        }`}
                      >
                        #{slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://youtube.com/watch?v=... or Amazon / Stripe / Spotify / PDF URL"
                    className="flex-1 rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                  <button
                    type="button"
                    disabled={previewingUrl || !linkUrl.trim()}
                    onClick={handleAutoFetchPreview}
                    className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/15 border border-white/15 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{previewingUrl ? 'Fetching...' : 'Auto-Preview'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    placeholder="Custom Headline (optional)"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                  <input
                    type="text"
                    value={linkDesc}
                    onChange={(e) => setLinkDesc(e.target.value)}
                    placeholder="Short Preview Description (optional)"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                  <input
                    type="text"
                    value={linkBadge}
                    onChange={(e) => setLinkBadge(e.target.value)}
                    placeholder="Badge (e.g. Checkout, YouTube, VIP)"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingLink}
                  className="px-5 py-2.5 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{savingLink ? 'Saving Link...' : `Save to Slot #${linkSlot}`}</span>
                </button>
              </form>

              {/* Live Pill Previews of Published Links */}
              <div className="space-y-3">
                <div className="text-xs font-mono-lux uppercase tracking-wider text-stone-400">
                  Live Public Profile Links ({links.length}/10 Published)
                </div>
                {links.map((l) => (
                  <div key={l.id} className="relative group">
                    <LuxuryLinkPill link={l} template={activeTemplate} />
                    <div className="mt-1.5 px-3 flex items-center justify-between text-[11px] text-stone-400">
                      <span>
                        Slot #{l.position} • Category: <strong className="text-amber-200">{l.category}</strong> •{' '}
                        <strong className="text-emerald-300">{l.clicks_count}</strong> Trackify clicks
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setLinkSlot(l.position);
                            setLinkUrl(l.url);
                            setLinkTitle(l.title);
                            setLinkDesc(l.description);
                            setLinkBadge(l.badge_text);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="text-amber-300 hover:text-amber-200 font-medium cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLink(l.id)}
                          className="text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================== */}
          {/* TAB 3: OPENFUNNEL SMART QUIZ BUILDER + COLLECTED LEADS      */}
          {/* =========================================================== */}
          {tab === 'funnel' && funnel && (
            <div className="space-y-6 max-w-5xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-mono-lux uppercase tracking-[0.22em] text-[#d4af37]">
                    NATIVE OPENFUNNEL ENGINE (luispdoesai/openFunnel)
                  </div>
                  <h1 className="text-2xl font-display-lux font-bold text-white">Smart Quiz Funnel & Lead Table</h1>
                </div>

                <div className="flex items-center gap-2.5">
                  {/* Master Public Visibility ON/OFF Toggle */}
                  <button
                    type="button"
                    onClick={() => handleSaveFunnel({ ...funnel, enabled: !funnel.enabled })}
                    className={`px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                      funnel.enabled
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-white/[0.05] border-white/15 text-stone-400'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${funnel.enabled ? 'bg-emerald-400' : 'bg-stone-500'}`} />
                    <span>{funnel.enabled ? 'Public Popup: ON' : 'Public Popup: OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewFunnelOpen(true)}
                    className="px-4 py-2 rounded-full bg-white/[0.07] hover:bg-white/12 border border-white/15 text-xs font-semibold text-white cursor-pointer"
                  >
                    Test Live Popup
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveFunnel(funnel)}
                    className="px-5 py-2 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Funnel</span>
                  </button>
                </div>
              </div>

              {/* Trigger Button Config */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">
                    Public Profile Button Label
                  </label>
                  <input
                    type="text"
                    value={funnel.trigger_label}
                    onChange={(e) => setFunnel({ ...funnel, trigger_label: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-mono-lux uppercase text-stone-400">
                    Button Subtitle / Hook
                  </label>
                  <input
                    type="text"
                    value={funnel.trigger_sublabel}
                    onChange={(e) => setFunnel({ ...funnel, trigger_sublabel: e.target.value })}
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
              </div>

              {/* Visual Step Editor */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-lux uppercase tracking-wider text-stone-400">
                    Interactive Quiz Steps (Edit Manually or via Antigravity AI Chat →)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const steps = [...(funnel.funnel_json?.steps || [])];
                      const insertAt = Math.max(0, steps.length - 2);
                      steps.splice(insertAt, 0, {
                        id: `q_${Date.now()}`,
                        type: 'choice',
                        eyebrow: 'NEW QUALIFYING QUESTION',
                        headline: 'What matters most to you right now?',
                        subtext: 'Choose the closest match.',
                        autoAdvance: true,
                        options: [
                          { id: 'opt1', label: 'Option A — Fast Execution', icon: '⚡' },
                          { id: 'opt2', label: 'Option B — Long-Term Strategy', icon: '🏛️' },
                        ],
                      });
                      setFunnel({ ...funnel, funnel_json: { ...funnel.funnel_json, steps } });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-[11px] font-semibold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Quiz Step</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {(funnel.funnel_json?.steps || []).map((step: any, idx: number) => (
                    <div
                      key={step.id || idx}
                      className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full bg-[#d4af37]/15 text-[10px] font-mono-lux uppercase text-amber-200">
                          Step {idx + 1} • {step.type}
                        </span>
                        {step.type === 'choice' && (
                          <button
                            type="button"
                            onClick={() => {
                              const steps = (funnel.funnel_json?.steps || []).filter((_: any, i: number) => i !== idx);
                              setFunnel({ ...funnel, funnel_json: { ...funnel.funnel_json, steps } });
                            }}
                            className="text-stone-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        value={step.headline || ''}
                        onChange={(e) => updateFunnelStep(idx, { headline: e.target.value })}
                        placeholder="Step headline"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/10 px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-[#d4af37]"
                      />
                      <input
                        type="text"
                        value={step.subtext || ''}
                        onChange={(e) => updateFunnelStep(idx, { subtext: e.target.value })}
                        placeholder="Subtext"
                        className="w-full rounded-lg bg-white/[0.05] border border-white/10 px-3 py-1.5 text-[11px] text-stone-300 outline-none focus:border-[#d4af37]"
                      />

                      {step.type === 'choice' && Array.isArray(step.options) && (
                        <div className="space-y-1.5 pt-1">
                          {step.options.map((opt: any, oIdx: number) => (
                            <div key={opt.id || oIdx} className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={opt.icon || ''}
                                onChange={(e) => {
                                  const options = [...step.options];
                                  options[oIdx] = { ...opt, icon: e.target.value };
                                  updateFunnelStep(idx, { options });
                                }}
                                className="w-9 text-center rounded-lg bg-white/[0.05] border border-white/10 py-1 text-xs"
                              />
                              <input
                                type="text"
                                value={opt.label || ''}
                                onChange={(e) => {
                                  const options = [...step.options];
                                  options[oIdx] = { ...opt, label: e.target.value };
                                  updateFunnelStep(idx, { options });
                                }}
                                className="flex-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1 text-[11px] text-stone-200 outline-none focus:border-[#d4af37]"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Collected Leads Table */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
                <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Smart Funnel Collected Leads ({filteredLeads.length})
                    </h3>
                    <p className="text-[11px] text-stone-400">
                      Leads captured directly from your public profile quiz popup.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={leadSearch}
                        onChange={(e) => setLeadSearch(e.target.value)}
                        placeholder="Search leads..."
                        className="pl-8 pr-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/15 text-xs text-white outline-none focus:border-[#d4af37]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportLeadsCsv(filteredLeads)}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/12 border border-white/15 text-xs font-medium text-amber-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.03] text-[10px] font-mono-lux uppercase text-stone-400">
                      <tr>
                        <th className="px-4 py-2.5">Lead</th>
                        <th className="px-4 py-2.5">Quiz Answers</th>
                        <th className="px-4 py-2.5">Score</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Captured</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredLeads.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                            No leads yet. Test your Smart Quiz Popup to see leads appear instantly!
                          </td>
                        </tr>
                      ) : (
                        filteredLeads.map((l) => (
                          <tr key={l.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{l.name}</div>
                              <div className="text-[11px] text-stone-400">{l.email}</div>
                              {l.phone && <div className="text-[10px] text-amber-200/80">{l.phone}</div>}
                            </td>
                            <td className="px-4 py-3 max-w-xs">
                              <div className="flex flex-wrap gap-1">
                                {Object.entries(l.answers || {}).map(([k, v]) => (
                                  <span
                                    key={k}
                                    className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[10px] text-stone-300"
                                  >
                                    {String(v)}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-mono-lux font-bold">
                                {l.score}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <select
                                value={l.status}
                                onChange={async (e) => {
                                  const st = e.target.value as FunnelLead['status'];
                                  await apiFetch(`/api/me/leads/${l.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: st }),
                                  });
                                  setLeads((prev) => prev.map((x) => (x.id === l.id ? { ...x, status: st } : x)));
                                  flashToast(`Lead marked ${st}`);
                                }}
                                className="bg-[#151310] border border-white/15 rounded-lg px-2 py-1 text-[11px] text-stone-200 outline-none"
                              >
                                <option value="new">New</option>
                                <option value="qualified">Qualified</option>
                                <option value="contacted">Contacted</option>
                                <option value="closed">Closed</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 text-stone-400 whitespace-nowrap">
                              {new Date(l.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================== */}
          {/* TAB 4: 2-WAY PUSH-TO-TALK WALKIE-TALKIE COMMS DESK          */}
          {/* =========================================================== */}
          {tab === 'walkie' && (
            <div className="space-y-6 max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-mono-lux uppercase tracking-[0.22em] text-[#d4af37]">
                    DIRECT 2-WAY VOICE & TEXT COMMS
                  </div>
                  <h1 className="text-2xl font-display-lux font-bold text-white">24K Push-to-Talk Walkie-Talkie</h1>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveVCard({ walkie_enabled: vcard.walkie_enabled ? 0 : 1 })}
                    className={`px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer ${
                      vcard.walkie_enabled
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-white/[0.05] border-white/15 text-stone-400'
                    }`}
                  >
                    Public Walkie-Talkie: {vcard.walkie_enabled ? 'ON' : 'OFF'}
                  </button>

                  <select
                    value={vcard.walkie_status || 'online'}
                    onChange={(e) => handleSaveVCard({ walkie_status: e.target.value as any })}
                    className="rounded-full bg-white/[0.06] border border-white/15 px-3 py-2 text-xs text-amber-200 outline-none"
                  >
                    <option value="online" className="bg-[#11100e]">Status: Online</option>
                    <option value="busy" className="bg-[#11100e]">Status: Busy</option>
                    <option value="offline" className="bg-[#11100e]">Status: Standby</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Channel Directory */}
                <div className="lg:col-span-5 rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5">
                  <div className="text-[10px] font-mono-lux uppercase tracking-wider text-stone-400 px-1">
                    Active 24K Radio Channels (Public + Member Network)
                  </div>

                  {[
                    { slug: user.slug, name: `My Public Profile Line (@${user.slug})`, code: vcard.walkie_channel_code || 'DIRECT' },
                    { slug: 'global-24k', name: 'Global 24K Members Radio', code: 'CH-24K-GLOBAL' },
                    ...walkieChannels.filter((c) => c.slug !== user.slug && c.slug !== 'global-24k'),
                  ].map((ch) => (
                    <button
                      key={ch.slug}
                      type="button"
                      onClick={() => setActiveWalkieChannel(ch.slug)}
                      className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        activeWalkieChannel === ch.slug
                          ? 'bg-[#d4af37]/15 border-[#d4af37]/50 text-white'
                          : 'bg-white/[0.02] border-white/10 text-stone-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{ch.name}</div>
                        <div className="text-[10px] font-mono-lux text-amber-200/70">{ch.code}</div>
                      </div>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    </button>
                  ))}
                </div>

                {/* Live PTT Hardware Panel */}
                <div className="lg:col-span-7">
                  <WalkieTalkiePanel
                    channelSlug={activeWalkieChannel || user.slug}
                    channelTitle={
                      activeWalkieChannel === 'global-24k'
                        ? 'Global 24K Members Radio'
                        : `2-Way PTT Channel • @${activeWalkieChannel || user.slug}`
                    }
                    channelCode={
                      activeWalkieChannel === 'global-24k'
                        ? 'CH-24K-GLOBAL'
                        : vcard.walkie_channel_code || `CH-${(activeWalkieChannel || user.slug).toUpperCase()}`
                    }
                    defaultSenderName={vcard.display_name || user.full_name}
                    allowSenderEdit={false}
                  />
                </div>
              </div>

              {/* Automatic Email Alert Log (Voice Notes & Dispatches Emailed to Account Owner) */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Walkie-Talkie Email Notifications → <span className="text-[#d4af37]">{walkieNotifs?.account_email || user.email}</span>
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Every public voice note or radio dispatch automatically emails your account with the audio clip attached.
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono-lux uppercase ${
                      walkieNotifs?.smtp_configured
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                        : 'bg-amber-500/15 text-amber-200 border border-amber-400/30'
                    }`}
                  >
                    {walkieNotifs?.smtp_configured ? 'SMTP Email Active' : 'Alerts Logged • Connect SMTP in Admin'}
                  </span>
                </div>
                <div className="divide-y divide-white/[0.06] max-h-60 overflow-y-auto">
                  {!walkieNotifs?.notifications?.length ? (
                    <div className="px-5 py-6 text-center text-xs text-stone-500">
                      No incoming public Walkie-Talkie email notifications yet. Visitors on /u/{user.slug} can talk without logging in.
                    </div>
                  ) : (
                    walkieNotifs.notifications.map((n: any) => (
                      <div key={n.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-white truncate">{n.subject}</div>
                          <div className="text-[11px] text-stone-400 mt-0.5">
                            To: {n.recipient_email} • {new Date(n.created_at).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {n.audio_url && (
                            <a
                              href={assetUrl(n.audio_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/35 text-[10px] font-semibold text-amber-200 hover:bg-[#d4af37]/25"
                            >
                              ▶ Voice Note
                            </a>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono-lux uppercase ${
                              n.delivery_status === 'sent'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-white/10 text-stone-300'
                            }`}
                          >
                            {n.delivery_status === 'sent' ? 'Emailed' : 'Logged'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================== */}
          {/* TAB 5: TRACKIFY ANALYTICS (USER DASHBOARD)                  */}
          {/* =========================================================== */}
          {tab === 'trackify' && (
            <div className="max-w-5xl">
              <TrackifyAnalyticsPanel
                data={trackifyData}
                pixelSlug={user.slug}
                title={`${user.full_name} — Personal Trackify Telemetry`}
              />
            </div>
          )}

          {/* =========================================================== */}
          {/* TAB 6: 5-TIER AFFILIATE PROGRAM ($100 EVERY 3 SIGNUPS)      */}
          {/* =========================================================== */}
          {tab === 'affiliate' && affiliateData && (
            <div className="space-y-6 max-w-5xl">
              <div>
                <div className="text-[10px] font-mono-lux uppercase tracking-[0.22em] text-[#d4af37]">
                  5-TIER AUTOMATIC AFFILIATE ENGINE
                </div>
                <h1 className="text-2xl font-display-lux font-bold text-white">
                  5-Tier Auto-Payouts Every 3 Signups
                </h1>
                <p className="text-xs text-stone-400 mt-1">
                  Tier 1 Direct: <strong className="text-white">$100</strong> · Tier 2: <strong className="text-white">$50</strong> · Tier 3: <strong className="text-white">$25</strong> · Tier 4 (L3 Signups): <strong className="text-white">$15</strong> · Tier 5 (Org Tree Top): <strong className="text-white">$10</strong>
                </p>
              </div>

              {/* Referral Link + Cycle Progress */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#19150f] to-[#0f0d0a] border border-[#d4af37]/35 p-5 space-y-3">
                  <div className="text-xs font-semibold text-amber-200">Your Personal 24K Affiliate Link</div>
                  <div className="flex rounded-xl overflow-hidden border border-white/15 bg-black/50">
                    <input
                      type="text"
                      readOnly
                      value={fullAffiliateUrl}
                      className="flex-1 bg-transparent px-3.5 py-2.5 text-xs font-mono-lux text-amber-100 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(fullAffiliateUrl);
                        flashToast('Affiliate referral URL copied!');
                      }}
                      className="px-4 bg-gold-gradient text-[#0a0908] text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      Copy Link
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-stone-300">
                    <span>
                      Trackify Link Clicks: <strong className="text-white">{affiliateData.affiliate_clicks}</strong>
                    </span>
                    <span>
                      Total 5-Tier Network: <strong className="text-amber-300">{affiliateData.total_network_signups}</strong>
                    </span>
                    <span>
                      Direct Tier 1: <strong className="text-emerald-300">{affiliateData.direct_tier1_signups}</strong>
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl bg-white/[0.04] border border-white/10 p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-stone-400">Total Earned</span>
                    <span className="text-xs font-mono-lux text-emerald-400">AUTO-CREDITED</span>
                  </div>
                  <div className="text-4xl font-display-lux font-bold text-[#f3dc93] my-1">
                    ${Number(affiliateData.affiliate_total_earned || 0).toLocaleString()}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-stone-400">
                      <span>Next $100 Tier-1 Cycle</span>
                      <span className="font-mono-lux text-white">
                        {affiliateData.progress_to_next_100} / 3 signups
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gold-gradient transition-all duration-500"
                        style={{ width: `${(affiliateData.progress_to_next_100 / 3) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 5-Tier Breakdown Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {affiliateData.tierBreakdown.map((t: any) => {
                  const per3 = t.payoutPer3 ?? AFFILIATE_TIER_PAYOUTS[t.tier] ?? 10;
                  const lbl = t.label ?? AFFILIATE_TIER_LABELS[t.tier] ?? `Level ${t.tier}`;
                  return (
                    <div
                      key={t.tier}
                      className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono-lux uppercase text-[#d4af37]">Tier {t.tier}</span>
                        <span className="text-xs font-mono-lux text-emerald-400">${t.payoutsEarned}</span>
                      </div>
                      <div className="text-[10px] text-stone-400 truncate">{lbl}</div>
                      <div className="flex items-baseline justify-between pt-0.5">
                        <div className="text-2xl font-display-lux font-bold text-white">{t.signups}</div>
                        <span className="text-[10px] font-mono-lux text-amber-200/90">${per3}/3</span>
                      </div>
                      <div className="text-[10px] text-stone-400">
                        {t.progressTowardNext100}/3 toward next ${per3}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Automatic Payout Ledger */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/10 text-xs font-mono-lux uppercase tracking-wider text-stone-300">
                  Automatic 5-Tier Commission Payout Ledger ($100 · $50 · $25 · $15 · $10)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.03] text-[10px] font-mono-lux uppercase text-stone-400">
                      <tr>
                        <th className="px-4 py-2.5">Milestone</th>
                        <th className="px-4 py-2.5">Tier</th>
                        <th className="px-4 py-2.5">Amount</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {affiliateData.payouts.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                            Refer 3 members on your link to automatically trigger your first $100 Tier-1 payout ($50 T2 · $25 T3 · $15 T4 · $10 T5)!
                          </td>
                        </tr>
                      ) : (
                        affiliateData.payouts.map((p: any) => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 text-white font-medium">{p.milestone_label}</td>
                            <td className="px-4 py-3 font-mono-lux text-amber-200">Tier {p.tier}</td>
                            <td className="px-4 py-3 font-mono-lux font-bold text-emerald-400">+${p.amount}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] uppercase">
                                {p.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-stone-400">
                              {new Date(p.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================== */}
          {/* TAB 7: ADMIN MASTER CONSOLE (coachg & kingwizemusic)        */}
          {/* =========================================================== */}
          {tab === 'admin' && user.role === 'admin' && adminData && (
            <div className="space-y-6 max-w-6xl">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-mono-lux uppercase tracking-[0.22em] text-rose-400">
                    PLATFORM SUPER-ADMIN CONSOLE
                  </div>
                  <h1 className="text-2xl font-display-lux font-bold text-white">
                    24K Biz Card Global Command Center
                  </h1>
                </div>
              </div>

              {/* Platform KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6 gap-3">
                {[
                  { label: 'Active Members', value: adminData.kpis.activeSubscribers },
                  { label: 'Platform Revenue', value: `$${adminData.kpis.mrr.toLocaleString()}` },
                  { label: '5-Tier Payouts', value: `$${adminData.kpis.totalPayouts.toLocaleString()}` },
                  { label: 'Total Users', value: adminData.kpis.totalUsers },
                  { label: 'Funnel Leads', value: adminData.kpis.totalLeads },
                  { label: 'Trackify Events', value: adminData.kpis.totalTrackifyEvents },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 min-w-0">
                    <div className="text-[10px] font-mono-lux uppercase text-stone-400 truncate">{k.label}</div>
                    <div className="text-xl font-display-lux font-bold text-white mt-1 truncate">{k.value}</div>
                  </div>
                ))}
              </div>

              {/* Trackify Discord Webhook Setting (from h9zdev/Trackify) */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="flex-1">
                  <div className="text-xs font-semibold text-white">
                    Trackify Real-Time Discord Webhook (Optional)
                  </div>
                  <input
                    type="text"
                    value={discordWebhook}
                    onChange={(e) => setDiscordWebhook(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="mt-1.5 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/admin/settings', {
                      method: 'PUT',
                      body: JSON.stringify({ trackify_discord_webhook: discordWebhook }),
                    });
                    flashToast('Trackify Discord webhook saved!');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gold-gradient text-[#0a0908] text-xs font-bold self-end cursor-pointer"
                >
                  Save Webhook
                </button>
              </div>

              {/* Walkie-Talkie Owner Email Notification SMTP Configuration */}
              <div className="rounded-2xl bg-white/[0.03] border border-[#d4af37]/25 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Walkie-Talkie Email Notifications (SMTP — Voice Notes Attached Automatically)
                    </div>
                    <div className="text-[11px] text-stone-400">
                      Connect Gmail, Outlook, Resend, or Brevo SMTP so profile owners receive an instant email + attached voice note on every incoming public Walkie-Talkie message.
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono-lux uppercase ${
                      adminData?.settings?.smtp_configured
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-200'
                    }`}
                  >
                    {adminData?.settings?.smtp_configured ? 'SMTP Connected' : 'Setup Needed for Live Inbox'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <input
                    type="text"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                  <input
                    type="text"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    placeholder="587"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                  <input
                    type="text"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    placeholder="SMTP Email / User"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                  <input
                    type="password"
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    placeholder="App Password / API Key"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                  <input
                    type="text"
                    value={smtpFrom}
                    onChange={(e) => setSmtpFrom(e.target.value)}
                    placeholder="From Email (optional)"
                    className="rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/admin/settings', {
                        method: 'PUT',
                        body: JSON.stringify({
                          smtp_host: smtpHost,
                          smtp_port: smtpPort,
                          smtp_user: smtpUser,
                          smtp_pass: smtpPass,
                          smtp_from: smtpFrom,
                        }),
                      });
                      setSmtpPass('');
                      flashToast('SMTP email notification settings saved!');
                      loadWorkspace();
                    }}
                    className="px-4 py-2 rounded-xl bg-gold-gradient text-[#0a0908] text-xs font-bold cursor-pointer"
                  >
                    Save SMTP Settings
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiFetch('/api/admin/test-email', {
                          method: 'POST',
                          body: JSON.stringify({ to_email: user.email }),
                        });
                        flashToast(`Test email sent to ${user.email}!`);
                      } catch (err: any) {
                        flashToast(`SMTP Error: ${err.message}`);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-white/[0.07] hover:bg-white/12 border border-white/15 text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    Send Test Email to {user.email}
                  </button>
                </div>
              </div>

              {/* All Users & 5-Tier Affiliate Performance Table */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/10 text-xs font-mono-lux uppercase tracking-wider text-stone-300">
                  All Platform Members & Affiliates ({adminData.users.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.03] text-[10px] font-mono-lux uppercase text-stone-400">
                      <tr>
                        <th className="px-4 py-2.5">Member</th>
                        <th className="px-4 py-2.5">Role / Plan</th>
                        <th className="px-4 py-2.5">Template</th>
                        <th className="px-4 py-2.5">Affiliate Code</th>
                        <th className="px-4 py-2.5">T1 / 5-Tier</th>
                        <th className="px-4 py-2.5">Earned</th>
                        <th className="px-4 py-2.5">Public Card</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-stone-300">
                      {adminData.users.map((u: any) => (
                        <tr key={u.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-white">{u.full_name}</div>
                            <div className="text-[11px] text-stone-400">{u.email}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-mono-lux ${
                                u.role === 'admin'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-emerald-500/15 text-emerald-300'
                              }`}
                            >
                              {u.role} • {u.billing_plan === 'monthly' || Number(u.subscription_price) === 29 ? '$29/mo' : `$${u.subscription_price || 299} one-time`}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-mono-lux text-[11px]">{u.template_id}</td>
                          <td className="px-4 py-2.5 font-mono-lux text-amber-200">{u.referral_code}</td>
                          <td className="px-4 py-2.5">
                            {u.tier1_signups} / <strong className="text-white">{u.total_downline}</strong>
                          </td>
                          <td className="px-4 py-2.5 font-mono-lux text-emerald-400 font-bold">
                            ${Number(u.affiliate_total_earned || 0).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5">
                            <Link
                              to={`/u/${u.slug}`}
                              target="_blank"
                              className="text-[#d4af37] hover:underline inline-flex items-center gap-1"
                            >
                              <span>/u/{u.slug}</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Done-For-You Concierge Intake Requests ($3,997/mo) */}
              <div className="rounded-2xl bg-white/[0.03] border border-[#d4af37]/30 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
                  <span className="text-xs font-mono-lux uppercase tracking-wider text-[#f3dc93]">
                    $3,997/mo Done-For-You Concierge Setup Requests ({(adminData.conciergeRequests || []).length})
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.03] text-[10px] font-mono-lux uppercase text-stone-400">
                      <tr>
                        <th className="px-4 py-2.5">Client / Organization</th>
                        <th className="px-4 py-2.5">Tier & Seats</th>
                        <th className="px-4 py-2.5">Website & Assets</th>
                        <th className="px-4 py-2.5">Setup Brief</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-stone-300">
                      {(adminData.conciergeRequests || []).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-6 text-center text-stone-500">
                            No $3,997/mo Done-For-You Concierge requests submitted yet.
                          </td>
                        </tr>
                      ) : (
                        (adminData.conciergeRequests || []).map((req: any) => (
                          <tr key={req.id} className="hover:bg-white/[0.02]">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{req.full_name}</div>
                              <div className="text-[11px] text-amber-200">{req.organization}</div>
                              <div className="text-[10px] text-stone-400">{req.email} · {req.phone}</div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full bg-[#d4af37]/15 text-[#f3dc93] text-[10px] uppercase font-mono-lux">
                                {req.account_type} • $3,997/mo
                              </span>
                              <div className="text-[11px] text-stone-400 mt-1">{req.seats_count}</div>
                            </td>
                            <td className="px-4 py-3 max-w-[200px]">
                              <div className="truncate text-sky-300">{req.website}</div>
                              <div className="text-[10px] text-stone-400 truncate">Finish: {req.preferred_template}</div>
                              {req.brand_assets_url && (
                                <div className="text-[10px] text-emerald-300 truncate">Assets: {req.brand_assets_url}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 max-w-[240px]">
                              <div className="text-[11px] text-stone-300 line-clamp-2">{req.links_to_include || '—'}</div>
                              {req.funnel_goals && (
                                <div className="text-[10px] text-stone-400 truncate mt-0.5">Goal: {req.funnel_goals}</div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <select
                                value={req.status || 'new'}
                                onChange={async (e) => {
                                  const st = e.target.value;
                                  await apiFetch(`/api/admin/concierge/${req.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: st }),
                                  });
                                  setAdminData((prev: any) => ({
                                    ...prev,
                                    conciergeRequests: (prev.conciergeRequests || []).map((x: any) =>
                                      x.id === req.id ? { ...x, status: st } : x
                                    ),
                                  }));
                                  flashToast(`Concierge request marked ${st}`);
                                }}
                                className="bg-[#151310] border border-white/15 rounded-lg px-2 py-1 text-[11px] text-stone-200 outline-none"
                              >
                                <option value="new">New</option>
                                <option value="onboarding">Onboarding</option>
                                <option value="active">Active ($3,997/mo)</option>
                                <option value="archived">Archived</option>
                              </select>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Global Platform-Wide Trackify Analytics */}
              <TrackifyAnalyticsPanel
                data={adminData.trackify}
                title="Platform-Wide Trackify Telemetry (All Users & Affiliates)"
              />
            </div>
          )}
        </main>

        {/* Right Docked Gemini Antigravity Clone Studio Agent */}
        {agentOpen && (
          <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 p-3 bg-[#080706] h-[540px] lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16">
            <AntigravityAgentPanel
              userName={user.full_name}
              onWorkspaceMutated={() => {
                loadWorkspace();
                flashToast('Antigravity AI updated your live workspace!');
              }}
            />
          </aside>
        )}
      </div>

      {/* Live Preview Modal of the User's OpenFunnel Smart Quiz */}
      {funnel && (
        <SmartFunnelModal
          open={previewFunnelOpen}
          onClose={() => setPreviewFunnelOpen(false)}
          slug={user.slug}
          ownerName={vcard.display_name}
          funnel={funnel}
          template={activeTemplate}
          isPreview={false}
        />
      )}
    </div>
  );
}
