import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Crown, ShieldCheck, Sparkles, Check, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { apiFetch, setStoredToken } from '../../lib/api';
import { LUXURY_TEMPLATES, type AuthUser, type TemplateId } from '../../types';

interface AuthCheckoutModalProps {
  open: boolean;
  initialMode?: 'login' | 'signup';
  initialBillingPlan?: 'one_time' | 'monthly';
  initialRefCode?: string;
  initialTemplate?: TemplateId;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthCheckoutModal({
  open,
  initialMode = 'signup',
  initialBillingPlan = 'one_time',
  initialRefCode = '',
  initialTemplate = 'obsidian-24k',
  onClose,
  onAuthenticated,
}: AuthCheckoutModalProps) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [billingPlan, setBillingPlan] = useState<'one_time' | 'monthly'>(initialBillingPlan);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [refCode, setRefCode] = useState(initialRefCode);
  const [templateId, setTemplateId] = useState<TemplateId>(initialTemplate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setBillingPlan(initialBillingPlan);
      setError('');
      if (initialRefCode) setRefCode(initialRefCode);
      if (initialTemplate) setTemplateId(initialTemplate);
    }
  }, [open, initialMode, initialBillingPlan, initialRefCode, initialTemplate]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
        onClose();
        navigate('/dashboard');
      } else {
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            full_name: fullName,
            company,
            title,
            phone,
            template_id: templateId,
            referral_code: refCode,
            billing_plan: billingPlan,
          }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
        onClose();
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg rounded-[28px] bg-[#11100e] border border-[#d4af37]/35 text-stone-100 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Top Mode Tabs */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gold-gradient flex items-center justify-center text-[#0a0908]">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-mono-lux uppercase tracking-[0.2em] text-[#d4af37]">
                24K BIZ CARD
              </div>
              <div className="text-sm font-semibold text-white">
                {mode === 'login'
                  ? 'Executive Member Sign In'
                  : billingPlan === 'monthly'
                  ? 'Activate $29/mo Payment Plan'
                  : 'Activate $299 One-Time Platform Access'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-stone-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toggle Switch */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 p-1 rounded-full bg-white/[0.05] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                mode === 'signup' ? 'bg-gold-gradient text-[#0a0908]' : 'text-stone-400 hover:text-white'
              }`}
            >
              Join 24K ({billingPlan === 'monthly' ? '$29/mo' : '$299 One-Time'})
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                mode === 'login' ? 'bg-gold-gradient text-[#0a0908]' : 'text-stone-400 hover:text-white'
              }`}
            >
              Member / Admin Login
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-3.5 overflow-y-auto">
          {mode === 'signup' && (
            <>
              <div className="rounded-2xl p-3.5 bg-[#d4af37]/[0.08] border border-[#d4af37]/30 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#f3dc93]">
                      {billingPlan === 'monthly' ? '24K Flexible Monthly Plan' : '24K One-Time Platform Access'}
                    </div>
                    <div className="text-[11px] text-stone-300 mt-0.5">
                      10 Color Editions • Up to 10 Links • OpenFunnel Quiz • Walkie-Talkie • Antigravity AI • 5-Tier Affiliate ($100/$50/$25/$15/$10 per 3)
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold text-white">
                      {billingPlan === 'monthly' ? '$29' : '$299'}
                    </div>
                    <div className="text-[10px] text-stone-400">
                      {billingPlan === 'monthly' ? '/month' : 'one-time'}
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
                  <span className="text-stone-400">
                    {billingPlan === 'monthly'
                      ? 'Prefer a single one-time fee instead?'
                      : 'Need a flexible monthly option?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBillingPlan((p) => (p === 'one_time' ? 'monthly' : 'one_time'))}
                    className="text-[#f3dc93] hover:text-white underline underline-offset-2 font-medium cursor-pointer"
                  >
                    {billingPlan === 'monthly' ? 'Switch to $299 One-Time' : 'Or pay $29/mo instead'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-stone-400">Full Name *</label>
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
                  <label className="text-[11px] uppercase tracking-wider text-stone-400">Company / Trust</label>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Vance Capital Group"
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-stone-400">Executive Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Managing Partner"
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-stone-400">Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 301-555-0199"
                    className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
                  />
                </div>
              </div>

              {/* Template Picker (10 Custom Color Finishes) */}
              <div>
                <label className="text-[11px] uppercase tracking-wider text-stone-400">
                  Choose Starting VCard Finish (10 Custom Colors)
                </label>
                <div className="grid grid-cols-5 gap-1.5 mt-1.5">
                  {LUXURY_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTemplateId(t.id)}
                      title={`${t.name} — ${t.subtitle}`}
                      className={`p-1.5 rounded-xl border text-center transition cursor-pointer ${
                        templateId === t.id
                          ? 'border-[#d4af37] bg-[#d4af37]/15'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                      }`}
                    >
                      <span
                        className="block w-5 h-5 rounded-full mx-auto border border-white/30"
                        style={{ background: t.swatch }}
                      />
                      <span className="block text-[9px] text-stone-300 mt-1 truncate">
                        {t.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label className="text-[11px] uppercase tracking-wider text-stone-400">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="executive@domain.com"
              className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-stone-400">Password *</label>
            <div className="relative mt-1">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full rounded-xl bg-white/[0.05] border border-white/15 pl-3.5 pr-11 py-2.5 text-sm text-white outline-none focus:border-[#d4af37]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-stone-400 hover:text-amber-200 hover:bg-white/10 transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <div>
              <label className="text-[11px] uppercase tracking-wider text-stone-400 flex items-center justify-between">
                <span>Affiliate Referral Code (Optional)</span>
                {refCode && (
                  <span className="text-emerald-400 flex items-center gap-1 normal-case">
                    <Check className="w-3 h-3" /> Trackify Attribution Active
                  </span>
                )}
              </label>
              <input
                type="text"
                value={refCode}
                onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                placeholder="e.g. 24K-COACHG"
                className="mt-1 w-full rounded-xl bg-white/[0.05] border border-white/15 px-3.5 py-2 text-sm font-mono-lux text-amber-200 outline-none focus:border-[#d4af37]"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-full bg-gold-gradient text-[#0a0908] font-bold text-sm tracking-wide flex items-center justify-center gap-2 hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <span>Authenticating...</span>
            ) : mode === 'login' ? (
              <>
                <Lock className="w-4 h-4" />
                <span>Enter 24K Studio Dashboard</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  {billingPlan === 'monthly'
                    ? 'Activate Monthly Plan ($29/mo)'
                    : 'Activate 24K Access ($299 One-Time)'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {mode === 'login' && (
            <div className="pt-2 border-t border-white/10 text-[11px] text-stone-400 space-y-1.5">
              <div className="text-[10px] font-mono-lux uppercase tracking-wider text-[#d4af37]">
                Quick Access • Seeded Admin Accounts
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEmail('coachg@vfoxisland.com');
                    setPassword('Wealthiest7$');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-stone-200 cursor-pointer"
                >
                  Coach G Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('kingwizemusic@gmail.com');
                    setPassword('Wealthiest7$');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-stone-200 cursor-pointer"
                >
                  King Wize Admin
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[10px] text-stone-500 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>Instant VCard provisioning • Automatic 5-Tier Affiliate Link generated</span>
          </div>
        </form>
      </div>
    </div>
  );
}
