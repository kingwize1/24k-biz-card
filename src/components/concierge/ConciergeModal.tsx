import React, { useState } from 'react';
import { X, Crown, CheckCircle2, ShieldCheck, Building2, User, Briefcase, Sparkles, ArrowRight } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { LUXURY_TEMPLATES } from '../../types';

interface ConciergeModalProps {
  open: boolean;
  onClose: () => void;
  refCode?: string;
}

export function ConciergeModal({ open, onClose, refCode = '' }: ConciergeModalProps) {
  const [accountType, setAccountType] = useState<'individual' | 'business' | 'enterprise'>('business');
  const [seatsCount, setSeatsCount] = useState('2–5 Team Cards');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [website, setWebsite] = useState('');
  const [preferredTemplate, setPreferredTemplate] = useState('obsidian-24k');
  const [linksToInclude, setLinksToInclude] = useState('');
  const [brandAssetsUrl, setBrandAssetsUrl] = useState('');
  const [funnelGoals, setFunnelGoals] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/concierge/request', {
        method: 'POST',
        body: JSON.stringify({
          account_type: accountType,
          seats_count: seatsCount,
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          organization: organization.trim(),
          website: website.trim(),
          preferred_template: preferredTemplate,
          links_to_include: linksToInclude.trim(),
          brand_assets_url: brandAssetsUrl.trim(),
          funnel_goals: funnelGoals.trim(),
          ref_code: refCode,
        }),
      });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Could not submit concierge request.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setSubmitted(false);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="relative w-full max-w-2xl rounded-[28px] bg-[#11100e] border border-[#d4af37]/40 text-stone-100 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/10 bg-gradient-to-r from-[#1a150e] via-[#11100e] to-[#17120c]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gold-gradient text-[#0a0908] flex items-center justify-center shrink-0 shadow">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono-lux uppercase tracking-[0.22em] text-[#d4af37]">
                WHITE-GLOVE DONE-FOR-YOU • $3,997 / MONTH
              </div>
              <h3 className="text-base sm:text-lg font-display-lux font-bold text-white">
                24K Full Setup & Ongoing Account Concierge
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close concierge form"
            className="p-1.5 rounded-full hover:bg-white/10 text-stone-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 sm:p-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-full mx-auto bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="text-[11px] font-mono-lux uppercase tracking-[0.22em] text-[#d4af37]">
              CONCIERGE ONBOARDING RECEIVED
            </div>
            <h4 className="text-2xl font-display-lux font-bold text-white">
              Welcome to 24K White-Glove, {fullName}.
            </h4>
            <p className="text-sm text-stone-300 max-w-md mx-auto leading-relaxed">
              Our platform concierge team has received your setup brief for{' '}
              <strong className="text-white">{organization || fullName}</strong> ({seatsCount}). We will reach out
              within 2 business hours to finalize your $3,997/mo concierge onboarding and launch your card(s).
            </p>
            <button
              type="button"
              onClick={resetAndClose}
              className="mt-2 px-7 py-3 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
            >
              Return to 24K Biz Card
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
            {/* Value Summary Strip */}
            <div className="rounded-2xl p-4 bg-[#d4af37]/[0.08] border border-[#d4af37]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-stone-300 leading-relaxed">
                <strong className="text-[#f5e4aa]">We build & maintain everything for you:</strong> bespoke VCard &
                portrait design, all 5 links, OpenFunnel Smart Quiz copywriting, 2-Way Walkie-Talkie routing, Trackify
                telemetry & ongoing monthly updates.
              </div>
              <div className="text-left sm:text-right shrink-0">
                <div className="text-2xl font-display-lux font-bold text-white">$3,997</div>
                <div className="text-[10px] font-mono-lux uppercase text-[#d4af37]">/month • All Managed</div>
              </div>
            </div>

            {/* Step 1: Account Type */}
            <div>
              <label className="text-[11px] font-mono-lux uppercase tracking-wider text-stone-400">
                1. Account Tier *
              </label>
              <div className="grid grid-cols-3 gap-2 mt-1.5">
                {[
                  { id: 'individual' as const, label: 'Individual', sub: 'Executive / Founder', icon: User, defaultSeats: '1 Executive Card' },
                  { id: 'business' as const, label: 'Business', sub: 'Leadership Team', icon: Briefcase, defaultSeats: '2–5 Team Cards' },
                  { id: 'enterprise' as const, label: 'Enterprise', sub: 'Organization Rollout', icon: Building2, defaultSeats: '6–25 Enterprise Cards' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAccountType(opt.id);
                      setSeatsCount(opt.defaultSeats);
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      accountType === opt.id
                        ? 'border-[#d4af37] bg-[#d4af37]/15 text-white'
                        : 'border-white/10 bg-white/[0.03] text-stone-400 hover:border-white/25'
                    }`}
                  >
                    <opt.icon className={`w-4 h-4 mb-1 ${accountType === opt.id ? 'text-[#d4af37]' : ''}`} />
                    <div className="text-xs font-semibold text-white">{opt.label}</div>
                    <div className="text-[10px] text-stone-400 truncate">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Primary Contact & Organization */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">Primary Contact Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jordan Vance"
                  className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">Business / Organization *</label>
                <input
                  type="text"
                  required
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Vance Capital Holdings"
                  className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">Work Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@company.com"
                  className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">Direct Phone / WhatsApp *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (301) 555-0199"
                  className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>

            {/* Step 3: Accounts Needed, Website & Preferred Finish */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">Cards / Accounts</label>
                <select
                  value={seatsCount}
                  onChange={(e) => setSeatsCount(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#191714] border border-white/15 px-3 py-2.5 text-xs text-white outline-none focus:border-[#d4af37]"
                >
                  <option value="1 Executive Card">1 Executive Card</option>
                  <option value="2–5 Team Cards">2–5 Team Cards</option>
                  <option value="6–25 Enterprise Cards">6–25 Enterprise Cards</option>
                  <option value="25+ Custom Rollout">25+ Custom Rollout</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">Company Website *</label>
                <input
                  type="text"
                  required
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://yourdomain.com"
                  className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3 py-2.5 text-xs text-white outline-none focus:border-[#d4af37]"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">Preferred Card Finish</label>
                <select
                  value={preferredTemplate}
                  onChange={(e) => setPreferredTemplate(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#191714] border border-white/15 px-3 py-2.5 text-xs text-white outline-none focus:border-[#d4af37]"
                >
                  {LUXURY_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                  <option value="mixed-team">Mix Across Team</option>
                </select>
              </div>
            </div>

            {/* Step 4: Setup Assets, 5 Links & Funnel/Walkie Goals */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-stone-400">
                Up to 5 Links to Feature (Website, YouTube, Checkout, LinkedIn, Docs)
              </label>
              <textarea
                rows={2}
                value={linksToInclude}
                onChange={(e) => setLinksToInclude(e.target.value)}
                placeholder="Paste URLs or social handles we should configure on your luxury link pills..."
                className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">
                  Portrait / Logo Folder Link (Drive / Dropbox / Site)
                </label>
                <input
                  type="text"
                  value={brandAssetsUrl}
                  onChange={(e) => setBrandAssetsUrl(e.target.value)}
                  placeholder="Link to headshots & logos (optional)"
                  className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">
                  Quiz Funnel & Walkie-Talkie Goals
                </label>
                <input
                  type="text"
                  value={funnelGoals}
                  onChange={(e) => setFunnelGoals(e.target.value)}
                  placeholder="e.g. Qualify $1M+ investors, route VIP calls"
                  className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-xs text-white outline-none focus:border-[#d4af37]"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-gold-gradient text-[#0a0908] font-extrabold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{submitting ? 'Submitting Setup Brief...' : 'Request Done-For-You Concierge ($3,997/mo)'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[10px] text-stone-500">
              <ShieldCheck className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>Dedicated 24K Concierge Engineer • Full Setup in 48 Hours • Unlimited Monthly Maintenance</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
