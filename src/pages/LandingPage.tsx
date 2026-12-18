import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Radio,
  Sparkles,
  Activity,
  Layers,
  GitBranch,
  Bot,
  Download,
  ExternalLink,
  Crown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { LuxuryVCard } from '../components/vcards/LuxuryVCard';
import { AuthCheckoutModal } from '../components/auth/AuthCheckoutModal';
import { ConciergeModal } from '../components/concierge/ConciergeModal';
import { LUXURY_TEMPLATES, type AuthUser, type TemplateId, type VCardData } from '../types';
import { assetUrl, isStaticHosting } from '../lib/assets';
import { apiFetch } from '../lib/api';

interface LandingPageProps {
  currentUser: AuthUser | null;
  onAuthenticated: (user: AuthUser) => void;
}

const FEATURE_TICKER_ITEMS = [
  { tag: 'VCARD STUDIO', text: '10 CUSTOM LUXURY COLOR EDITIONS', delta: '+EXACT 24K' },
  { tag: 'AFFILIATE ENGINE', text: '5-TIER PAYOUTS • $100 · $50 · $25 · $15 · $10 PER 3 SIGNUPS', delta: 'AUTO-PAYOUT' },
  { tag: 'GLASSMORPHIC HUB', text: 'UP TO 10 RICH LINK PILLS + YOUTUBE IFRAME EMBEDS', delta: 'LIVE PREVIEW' },
  { tag: 'OPENFUNNEL QUIZ', text: 'NATIVE SMART QUIZ POPUP + LEAD TABLE', delta: 'TOGGLE ON/OFF' },
  { tag: '2-WAY PTT COMMS', text: 'DIRECT VOICE & TEXT WALKIE-TALKIE', delta: 'REAL-TIME' },
  { tag: 'TRACKIFY PIXEL', text: '1×1 TELEMETRY • USER & ADMIN DASHBOARDS', delta: 'LIVE TRACKING' },
  { tag: 'ANTIGRAVITY AI', text: 'GEMINI STUDIO AGENT • LIVE CARD & FUNNEL EDITS', delta: 'GEMINI 4' },
  { tag: 'ONE-TAP SAVE', text: 'DOWNLOAD VCF CONTACT + HD VCARD PNG', delta: 'INSTANT' },
];

const SHOWCASE_VCARD: VCardData = {
  template_id: 'obsidian-24k',
  display_name: 'COACH G WHEELER',
  title_line_1: 'FOUNDER · PRINCIPAL',
  title_line_2: 'SIGNATORY · CHIEF RISK',
  title_line_3: 'OFFICER',
  company: 'VFOX ISLAND TRUST',
  tagline: 'Sovereign Capital · Risk Architecture',
  bio: '',
  phone: '+1 301-237-7938',
  email_public: 'coachg@vfoxisland.com',
  website: 'vfoxisland.com/',
  linkedin: 'linkedin.com/in/gwheelerjr',
  instagram: '@vfoxisland',
  location: 'Washington, D.C. · Global',
  portrait_url: '/assets/coachg-portrait.jpg',
  badge_label: '24K Biz Card',
  accent_color: '#d4af37',
  qr_target_url: '',
  walkie_enabled: 1,
  walkie_channel_code: 'CH-24K-VFOX',
  walkie_status: 'online',
};

const DEFAULT_KINGWIZE_VCARD: VCardData = {
  template_id: 'crimson-monarch',
  display_name: 'DARIEN BAKER',
  title_line_1: 'WEB DESIGNER · AI AGENT',
  title_line_2: 'BUILDER · DATA ENGINEER',
  title_line_3: 'AI PROMPT ENGINEER',
  company: 'THINK BIG OR DIE TRYING',
  tagline: 'I design experiences. I engineer systems.',
  bio: '',
  phone: '',
  email_public: 'kingwizemusic@gmail.com',
  website: 'thinkbigordietrying.com',
  linkedin: 'linkedin.com/in/darienbaker',
  instagram: 'github.com/kingwize1',
  location: 'Atlanta, GA · Global',
  portrait_url: '/assets/kingwize-portrait.jpg',
  badge_label: '24K Biz Card',
  accent_color: '#e11d48',
  qr_target_url: '',
  walkie_enabled: 1,
  walkie_channel_code: 'CH-24K-WIZE',
  walkie_status: 'online',
};

const DEFAULT_CHINTANA_VCARD: VCardData = {
  template_id: 'crimson-monarch',
  display_name: 'CHINTANA KETSONGKHRAM',
  title_line_1: 'TRADITION · CULTURE · GRACE',
  title_line_2: 'UNITY · KINDNESS',
  title_line_3: 'INSPIRATION',
  company: "THAILAND'S PRIDE · VFOX ISLAND",
  tagline: 'Honoring Our Past · Celebrating Our Present · Inspiring Our Future',
  bio: '',
  phone: '+1 (561) 543-3808',
  email_public: 'chintanavann@live.com',
  website: 'vfoxisland.com/',
  linkedin: 'linkedin.com/in/vfoxisland',
  instagram: '@chintanakindness',
  location: 'Palm Beach, FL · Thailand · Global',
  portrait_url: '/assets/chintana-portrait.jpg',
  avatar_url: '/assets/chintana-avatar.jpg',
  avatar_position: '50% 15%',
  badge_label: '24K Biz Card',
  accent_color: '#e8b4a2',
  qr_target_url: '',
  walkie_enabled: 1,
  walkie_channel_code: 'CH-24K-CHINTANA',
  walkie_status: 'online',
};

export function LandingPage({ currentUser, onAuthenticated }: LandingPageProps) {
  const [searchParams] = useSearchParams();
  const [activeNav, setActiveNav] = useState<'features' | 'affiliate' | 'pricing'>('features');
  const [heroTemplate, setHeroTemplate] = useState<TemplateId>('obsidian-24k');
  const [heroFlipped, setHeroFlipped] = useState(false);
  const [liveCoachVcard, setLiveCoachVcard] = useState<VCardData>(SHOWCASE_VCARD);
  const [liveKingWizeVcard, setLiveKingWizeVcard] = useState<VCardData>(DEFAULT_KINGWIZE_VCARD);
  const [liveChintanaVcard, setLiveChintanaVcard] = useState<VCardData>(DEFAULT_CHINTANA_VCARD);

  // Interactive Bento Toggle (like Servo lockscreen switch!)
  const [demoQuizOn, setDemoQuizOn] = useState(true);
  const [demoWalkieOn, setDemoWalkieOn] = useState(true);

  // Interactive 5-Tier Affiliate Calculator ($100 / $50 / $25 / $15 / $10 per 3 signups)
  const [tier1Signups, setTier1Signups] = useState(9);
  const [tier2Signups, setTier2Signups] = useState(9);
  const [tier3Signups, setTier3Signups] = useState(9);
  const [tier4Signups, setTier4Signups] = useState(6);
  const [tier5Signups, setTier5Signups] = useState(6);

  // Auth / $299 One-Time (or $29/mo) Checkout Modal & $3,997 Done-For-You Concierge Modal
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [authPlan, setAuthPlan] = useState<'one_time' | 'monthly'>('one_time');
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [refCode, setRefCode] = useState('');
  const [referrerName, setReferrerName] = useState('');

  // Load latest saved Coach G & King Wize VCards from admin studio so landing page always reflects admin edits live
  useEffect(() => {
    apiFetch<{ vcard?: VCardData }>('/api/public/coachg')
      .then((res) => {
        if (res?.vcard) setLiveCoachVcard(res.vcard);
      })
      .catch(() => {});
    apiFetch<{ vcard?: VCardData }>('/api/public/kingwize')
      .then((res) => {
        if (res?.vcard) setLiveKingWizeVcard(res.vcard);
      })
      .catch(() => {});
    apiFetch<{ vcard?: VCardData }>('/api/public/chintana')
      .then((res) => {
        if (res?.vcard) setLiveChintanaVcard(res.vcard);
      })
      .catch(() => {});
  }, []);

  // Track referral code via Trackify on arrival
  useEffect(() => {
    const code = searchParams.get('ref');
    if (code) {
      setRefCode(code.toUpperCase());
      apiFetch(`/api/ref/${encodeURIComponent(code)}/track`, { method: 'POST' })
        .then((d: any) => {
          if (d?.referrer?.full_name) setReferrerName(d.referrer.full_name);
        })
        .catch(() => {});
    }
  }, [searchParams]);

  const affiliateMath = useMemo(() => {
    const t1 = Math.floor(tier1Signups / 3) * 100;
    const t2 = Math.floor(tier2Signups / 3) * 50;
    const t3 = Math.floor(tier3Signups / 3) * 25;
    const t4 = Math.floor(tier4Signups / 3) * 15;
    const t5 = Math.floor(tier5Signups / 3) * 10;
    const totalEarned = t1 + t2 + t3 + t4 + t5;
    const netAfterFee = totalEarned - 299;
    return { t1, t2, t3, t4, t5, totalEarned, netAfterFee };
  }, [tier1Signups, tier2Signups, tier3Signups, tier4Signups, tier5Signups]);

  const heroCardData: VCardData = useMemo(
    () => ({
      ...liveCoachVcard,
      template_id: heroTemplate,
      ...(heroTemplate === 'crimson-monarch' || heroTemplate === 'rosegold-blush'
        ? {
            ...liveChintanaVcard,
            template_id: heroTemplate,
          }
        : {}),
      // On Platinum Frosted Prism (titanium-glass), showcase King Wize's crisp studio/machine portrait
      ...(heroTemplate === 'titanium-glass'
        ? {
            display_name: liveKingWizeVcard.display_name,
            title_line_1: liveKingWizeVcard.title_line_1,
            title_line_2: liveKingWizeVcard.title_line_2,
            title_line_3: liveKingWizeVcard.title_line_3,
            company: liveKingWizeVcard.company,
            phone: liveKingWizeVcard.phone,
            website: liveKingWizeVcard.website,
            linkedin: liveKingWizeVcard.linkedin,
            portrait_url: '/assets/kingwize-machine.jpg',
          }
        : {}),
    }),
    [heroTemplate, liveCoachVcard, liveKingWizeVcard, liveChintanaVcard]
  );

  const activeTemplateIdx = Math.max(
    0,
    LUXURY_TEMPLATES.findIndex((t) => t.id === heroTemplate)
  );
  const activeTemplateObj = LUXURY_TEMPLATES[activeTemplateIdx] || LUXURY_TEMPLATES[0];
  const stepHeroCarousel = (dir: -1 | 1) => {
    const nextIdx = (activeTemplateIdx + dir + LUXURY_TEMPLATES.length) % LUXURY_TEMPLATES.length;
    setHeroTemplate(LUXURY_TEMPLATES[nextIdx].id);
  };

  const openSignup = (tpl?: TemplateId, plan: 'one_time' | 'monthly' = 'one_time') => {
    if (tpl) setHeroTemplate(tpl);
    setAuthPlan(plan);
    setAuthMode('signup');
    setAuthOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#eceae6] text-[#11100e] selection:bg-[#d4af37]/30 selection:text-[#11100e]">
      {/* Invisible native Trackify pixel */}
      {!isStaticHosting() && (
        <img
          src={`/pixel?page=landing${refCode ? `&ref=${encodeURIComponent(refCode)}` : ''}`}
          alt=""
          width={1}
          height={1}
          className="sr-only"
        />
      )}

      {/* ================================================================= */}
      {/* FLOATING SERVO-STYLE TOP NAVIGATION BAR                           */}
      {/* ================================================================= */}
      <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-8 pt-4 pointer-events-none">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <a
            href="#top"
            className="pointer-events-auto inline-flex items-center gap-2.5 group"
          >
            <span className="w-8 h-8 rounded-full bg-[#11100e] text-[#e5c158] flex items-center justify-center font-display-lux font-extrabold text-[11px] tracking-tighter shadow-md border border-[#d4af37]/40">
              24K
            </span>
            <span className="font-display-lux font-bold text-sm sm:text-base tracking-tight text-[#11100e]">
              24K Biz Card
            </span>
          </a>

          {/* Center Floating Pill Menu: Features | Affiliate | Pricing */}
          <nav className="pointer-events-auto hidden md:flex items-center gap-1 p-1.5 rounded-full bg-white/75 backdrop-blur-xl border border-black/[0.08] shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
            {[
              { id: 'features' as const, label: 'Features', href: '#features' },
              { id: 'affiliate' as const, label: 'Affiliate', href: '#affiliate' },
              { id: 'pricing' as const, label: 'Pricing', href: '#pricing' },
            ].map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setActiveNav(item.id)}
                className={`px-5 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${
                  activeNav === item.id
                    ? 'bg-[#11100e] text-white shadow-sm'
                    : 'text-stone-600 hover:text-[#11100e] hover:bg-black/[0.04]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right Action Pills */}
          <div className="pointer-events-auto flex items-center gap-2">
            {currentUser ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full bg-[#11100e] text-white text-xs font-semibold tracking-wide hover:bg-stone-800 transition shadow-lg"
              >
                <Crown className="w-3.5 h-3.5 text-[#e5c158]" />
                <span>Open Studio</span>
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-full bg-white/75 hover:bg-white border border-black/10 text-xs font-semibold text-[#11100e] transition cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openSignup()}
                  className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-full bg-[#11100e] text-white text-xs font-semibold tracking-wide hover:bg-stone-800 transition shadow-lg cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-[#e5c158]" />
                  <span>Get 24K Card</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Referral Attribution Banner if arriving from an affiliate link */}
      {refCode && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-[#11100e]/90 text-amber-200 border border-[#d4af37]/40 text-[11px] font-mono-lux tracking-wide shadow-xl backdrop-blur-md">
          ✦ VIP Invite Active: {referrerName ? `${referrerName} (${refCode})` : refCode} • Trackify Attributed
        </div>
      )}

      {/* ================================================================= */}
      {/* 01 / HERO SECTION (SERVO EDITORIAL ARCHITECTURAL LAYOUT)          */}
      {/* ================================================================= */}
      <section
        id="top"
        className="relative pt-24 sm:pt-28 pb-10 px-4 sm:px-8 overflow-hidden"
      >
        <div className="max-w-[1360px] w-full mx-auto space-y-6">
          {/* Top-Left Monospace Index */}
          <div className="font-mono-lux text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-stone-500 leading-relaxed">
            <div>01 / 24K BIZ CARD</div>
            <div>LUXURY DIGITAL IDENTITY • 5-TIER AFFILIATE SAAS</div>
          </div>

          {/* 2-Column Editorial Hero Grid — Guaranteed zero navbar overlap at every viewport */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-end">
            {/* Left Column: Giant Editorial Headline + CTA Pills */}
            <div className="lg:col-span-6 pb-4 lg:pb-8 order-2 lg:order-1">
              <div className="inline-flex items-center gap-2 font-mono-lux text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-stone-600 mb-3">
                <span className="w-2 h-2 rounded-full bg-[#c9971c]" />
                <span>THE 24K LUXURY DIGITAL CARD</span>
              </div>

              <h1 className="font-display-lux font-semibold tracking-[-0.035em] text-[42px] sm:text-[60px] xl:text-[72px] leading-[1.02] text-[#11100e]">
                Share like an icon,
                <br />
                <span className="text-stone-500 font-normal">earn in 5 tiers.</span>
              </h1>

              <div className="flex flex-wrap items-center gap-2.5 mt-7">
                <button
                  type="button"
                  onClick={() => openSignup()}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#11100e] text-white text-xs sm:text-sm font-semibold hover:bg-stone-800 transition shadow-xl cursor-pointer"
                >
                  <span>Claim 24K Card — $299 One-Time</span>
                  <ArrowRight className="w-4 h-4 text-[#e5c158]" />
                </button>

                <Link
                  to="/u/coachg"
                  className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-full bg-white/80 hover:bg-white border border-black/10 text-xs sm:text-sm font-medium text-[#11100e] transition"
                >
                  <span>Live Coach G Card</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </Link>

                <a
                  href="#affiliate"
                  className="px-5 py-3.5 rounded-full bg-white/55 hover:bg-white/90 border border-black/10 text-xs sm:text-sm font-medium text-stone-700 transition"
                >
                  $100 / 3 Signups
                </a>
              </div>
            </div>

            {/* Right Column: Sculptural Obsidian Hand + Floating 3D Flippable 24K Card + 5 Swatches */}
            <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col items-center lg:items-end">
              <div className="relative w-full max-w-[490px] flex flex-col items-center pt-2">
                {/* Floating Interactive 3D Flippable 24K VCard */}
                <motion.div
                  initial={{ opacity: 0, y: 18, rotate: -2.5 }}
                  animate={{ opacity: 1, y: 0, rotate: -2.5 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-20 w-[94%] sm:w-[440px] animate-float-slow"
                >
                  <LuxuryVCard
                    vcard={heroCardData}
                    profileUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/u/coachg`}
                    referralCode="24K-COACHG"
                    flipped={heroFlipped}
                    onFlipChange={setHeroFlipped}
                  />
                </motion.div>

                {/* Sculptural Matte Obsidian Hand rising cleanly beneath the card */}
                <div className="relative -mt-10 sm:-mt-14 z-10 w-[240px] sm:w-[310px] pointer-events-none select-none">
                  <img
                    src={assetUrl('/assets/hero-hand.jpg')}
                    alt="Sculptural Obsidian Hand holding 24K Biz Card"
                    className="w-full h-auto object-contain mix-blend-multiply"
                    style={{
                      maskImage: 'linear-gradient(to bottom, black 72%, transparent 100%)',
                      WebkitMaskImage: 'linear-gradient(to bottom, black 72%, transparent 100%)',
                    }}
                  />
                </div>
              </div>

              {/* Bottom-Right 10-Edition Color Carousel Selector */}
              <div className="flex flex-col items-center lg:items-end gap-2.5 -mt-4 relative z-20">
                <div className="flex items-center gap-2 font-mono-lux text-[10px] uppercase tracking-[0.22em] text-stone-500">
                  <span>
                    {String(activeTemplateIdx + 1).padStart(2, '0')} / {String(LUXURY_TEMPLATES.length).padStart(2, '0')}
                  </span>
                  <span>·</span>
                  <span className="text-[#11100e] font-semibold">{activeTemplateObj.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepHeroCarousel(-1)}
                    aria-label="Previous card finish"
                    className="w-7 h-7 rounded-full bg-white/80 hover:bg-white border border-black/15 flex items-center justify-center text-[#11100e] shadow-sm transition cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex flex-wrap items-center justify-center gap-2 max-w-[300px] sm:max-w-none">
                    {LUXURY_TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setHeroTemplate(t.id)}
                        title={`${t.name} — ${t.subtitle}`}
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full transition-all cursor-pointer flex items-center justify-center ${
                          heroTemplate === t.id
                            ? 'ring-2 ring-offset-2 ring-offset-[#eceae6] ring-[#11100e] scale-110'
                            : 'opacity-80 hover:opacity-100 hover:scale-105'
                        }`}
                        style={{
                          background: t.swatch,
                          border: '1px solid rgba(0,0,0,0.22)',
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => stepHeroCarousel(1)}
                    aria-label="Next card finish"
                    className="w-7 h-7 rounded-full bg-white/80 hover:bg-white border border-black/15 flex items-center justify-center text-[#11100e] shadow-sm transition cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setHeroFlipped((f) => !f)}
                  className="font-mono-lux text-[10px] uppercase tracking-[0.2em] text-stone-500 hover:text-[#11100e] transition cursor-pointer"
                >
                  TAP THE CARD TO FLIP ↻
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* FULL-WIDTH OBSIDIAN SCROLLING FEATURE TICKER BAR (FROM VIDEO!)    */}
      {/* ================================================================= */}
      <div className="w-full bg-[#0b0a09] text-stone-100 border-y border-[#d4af37]/25 py-3.5 overflow-hidden">
        <div className="animate-marquee flex items-center gap-10">
          {[...FEATURE_TICKER_ITEMS, ...FEATURE_TICKER_ITEMS].map((item, idx) => (
            <div key={idx} className="inline-flex items-center gap-3 whitespace-nowrap font-mono-lux text-xs tracking-wider">
              <span className="text-[#d4af37] font-bold">{item.tag}</span>
              <span className="text-stone-300">{item.text}</span>
              <span className="text-emerald-400 font-semibold">{item.delta}</span>
              <span className="text-stone-600 ml-4">✦</span>
            </div>
          ))}
        </div>
      </div>

      {/* ================================================================= */}
      {/* 02 — PLATFORM FEATURES ASYMMETRIC BENTO GRID (SERVO LAYOUT)       */}
      {/* ================================================================= */}
      <section id="features" className="max-w-[1360px] mx-auto px-4 sm:px-8 py-20 sm:py-28">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div>
            <div className="font-mono-lux text-[11px] uppercase tracking-[0.2em] text-stone-500 mb-3">
              02 — PLATFORM FEATURES
            </div>
            <h2 className="font-display-lux font-semibold tracking-[-0.03em] text-4xl sm:text-6xl leading-[1.04] text-[#11100e]">
              Luxury by default.
              <br />
              <span className="text-stone-500 font-normal">Built to convert.</span>
            </h2>
          </div>
          <p className="max-w-md text-sm sm:text-base text-stone-600 leading-relaxed">
            One all-inclusive flagship system: exact 24K VCard studio, glassmorphic 5-link profile,
            native OpenFunnel smart quiz popup, 2-way Push-to-Talk walkie-talkie, Trackify telemetry,
            Gemini Antigravity AI agent, and a 5-tier affiliate engine.
          </p>
        </div>

        {/* 4-Card Asymmetric Bento Grid matching servo-card.mp4 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT TALL DARK CARD: 5-Tier Affiliate Orbital Network */}
          <div className="lg:col-span-4 lg:row-span-2 rounded-[28px] bg-[#0c0b0a] text-white p-8 flex flex-col justify-between min-h-[520px] relative overflow-hidden border border-black/15 shadow-xl">
            {/* Orbital SVG Globe Visual */}
            <div className="relative h-60 flex items-center justify-center">
              <svg viewBox="0 0 260 260" className="w-60 h-60 opacity-90">
                <circle cx="130" cy="130" r="96" fill="none" stroke="rgba(212,175,55,0.22)" strokeDasharray="3 5" />
                <circle cx="130" cy="130" r="68" fill="none" stroke="rgba(255,255,255,0.12)" strokeDasharray="2 4" />
                <circle cx="130" cy="130" r="40" fill="none" stroke="rgba(212,175,55,0.35)" />
                <ellipse cx="130" cy="130" rx="96" ry="38" fill="none" stroke="rgba(212,175,55,0.28)" transform="rotate(-24 130 130)" />
                <ellipse cx="130" cy="130" rx="96" ry="38" fill="none" stroke="rgba(255,255,255,0.14)" transform="rotate(32 130 130)" />
                <circle cx="130" cy="130" r="8" fill="#d4af37" />
                <circle cx="204" cy="94" r="5" fill="#f5e4aa" />
                <circle cx="62" cy="166" r="5" fill="#34d399" />
                <circle cx="176" cy="198" r="4.5" fill="#e11d48" />
                <circle cx="88" cy="58" r="4.5" fill="#e5c158" />
              </svg>
              <div className="absolute top-3 right-2 px-3 py-1 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/40 text-[10px] font-mono-lux text-[#f3dc93]">
                AUTO $100 / 3 SIGNUPS
              </div>
            </div>

            <div>
              <div className="font-display-lux font-bold text-6xl sm:text-7xl tracking-tight text-white">
                5<span className="text-[#d4af37]">-Tier</span>
              </div>
              <div className="text-lg font-semibold mt-2 text-white">Affiliate Income Engine</div>
              <p className="text-sm text-stone-400 mt-2 leading-relaxed">
                Every member receives a live referral link on day one. Earn automatically every 3 signups across 5 tiers:
                <strong className="text-[#f3dc93]"> $100 (T1) · $50 (T2) · $25 (T3) · $15 (T4) · $10 (T5 Org Top)</strong> — Trackify-verified.
              </p>
            </div>
          </div>

          {/* TOP-MIDDLE WHITE CARD: 5 Luxury Templates + Glassmorphic Profile */}
          <div className="lg:col-span-4 rounded-[28px] bg-[#f7f6f3] p-7 flex flex-col justify-between min-h-[260px] border border-black/[0.06] shadow-sm">
            <div className="relative h-32 flex items-center justify-center">
              <div className="relative w-56 h-28">
                <div className="absolute left-0 top-3 w-36 h-22 rounded-xl bg-[#07261c] border border-[#d4af37]/40 -rotate-12 shadow-lg" />
                <div className="absolute left-8 top-1 w-36 h-22 rounded-xl bg-[#5c1222] border border-rose-300/30 -rotate-3 shadow-lg" />
                <div className="absolute left-16 top-2 w-36 h-22 rounded-xl bg-[#13110f] border border-[#d4af37]/70 rotate-6 shadow-xl flex flex-col justify-between p-2.5">
                  <span className="text-[9px] font-bold text-[#e5c158]">24K</span>
                  <span className="text-[8px] font-mono-lux text-white/80">5 TEMPLATES + PNG/VCF</span>
                </div>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-lux uppercase tracking-wider text-stone-500 mb-1">
                <Layers className="w-3.5 h-3.5 text-[#b68928]" />
                <span>10 CUSTOM COLOR FINISHES</span>
              </div>
              <h3 className="text-xl font-semibold text-[#11100e]">VCard + Full Glassmorphic Hub</h3>
              <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed">
                Choose from 10 luxury color finishes, edit your portrait & top avatar, publish up to 10 link pills,
                and let visitors save both your .vcf contact & HD VCard PNG.
              </p>
            </div>
          </div>

          {/* TOP-RIGHT WHITE CARD: Trackify Live Telemetry Sparkline */}
          <div className="lg:col-span-4 rounded-[28px] bg-[#f7f6f3] p-7 flex flex-col justify-between min-h-[260px] border border-black/[0.06] shadow-sm">
            <div className="h-32 flex items-center justify-center">
              <svg viewBox="0 0 280 90" className="w-full h-24">
                <path
                  d="M 8 72 L 48 64 L 84 68 L 122 46 L 164 52 L 204 28 L 240 32 L 272 14"
                  fill="none"
                  stroke="#11100e"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="122" cy="46" r="4" fill="#d4af37" />
                <circle cx="204" cy="28" r="4" fill="#d4af37" />
                <circle cx="272" cy="14" r="5" fill="#e11d48" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-lux uppercase tracking-wider text-stone-500 mb-1">
                <Activity className="w-3.5 h-3.5 text-[#b68928]" />
                <span>POWERED BY TRACKIFY</span>
              </div>
              <h3 className="text-xl font-semibold text-[#11100e]">Real-Time Pixel & Click Telemetry</h3>
              <p className="text-xs sm:text-sm text-stone-600 mt-1.5 leading-relaxed">
                1×1 pixel tracking, link clicks, QR scans, affiliate referrals, and Discord webhooks —
                unified inside every User & Admin dashboard.
              </p>
            </div>
          </div>

          {/* BOTTOM-RIGHT WIDE WHITE CARD: OpenFunnel Smart Quiz + 2-Way Walkie-Talkie + Antigravity AI */}
          <div className="lg:col-span-8 rounded-[28px] bg-[#f7f6f3] p-7 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 border border-black/[0.06] shadow-sm">
            <div className="max-w-md">
              <div className="flex items-center gap-2 text-xs font-mono-lux uppercase tracking-wider text-stone-500 mb-2">
                <Bot className="w-3.5 h-3.5 text-[#b68928]" />
                <span>OPENFUNNEL + WALKIE-TALKIE + ANTIGRAVITY AI</span>
              </div>
              <h3 className="text-2xl font-semibold text-[#11100e]">
                Toggle Quiz Funnels & 2-Way PTT Comms live.
              </h3>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Capture qualified leads with a native OpenFunnel popup right on your card, speak live via
                2-way Push-to-Talk voice & text walkie-talkie, and edit everything manually or through your
                built-in Gemini Antigravity Studio Agent.
              </p>
            </div>

            {/* Interactive Lock-Screen Style Control Card (exact homage to Servo's 09:41 toggle card!) */}
            <div className="w-full md:w-[320px] rounded-[24px] bg-[#dfddd8] p-5 space-y-3 border border-black/[0.07] shrink-0">
              <div className="text-center">
                <div className="font-mono-lux text-[10px] uppercase tracking-[0.2em] text-stone-500">
                  24K STUDIO • LIVE CONTROLS
                </div>
                <div className="font-display-lux font-bold text-3xl tracking-tight text-[#11100e] mt-0.5">
                  24:00
                </div>
              </div>

              <div className="rounded-2xl bg-white p-3.5 flex items-center justify-between shadow-sm">
                <div>
                  <div className="text-xs font-semibold text-[#11100e]">OpenFunnel Smart Quiz</div>
                  <div className="text-[10px] text-stone-500">
                    {demoQuizOn ? 'Visible on public profile' : 'Hidden from public profile'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDemoQuizOn((v) => !v)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                    demoQuizOn ? 'bg-[#11100e]' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      demoQuizOn ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="rounded-2xl bg-white p-3.5 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-2">
                  <Radio className={`w-4 h-4 ${demoWalkieOn ? 'text-[#b68928]' : 'text-stone-400'}`} />
                  <div>
                    <div className="text-xs font-semibold text-[#11100e]">2-Way Walkie-Talkie</div>
                    <div className="text-[10px] text-stone-500">
                      {demoWalkieOn ? 'Direct PTT Voice & Text LIVE' : 'Channel Standby'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDemoWalkieOn((v) => !v)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                    demoWalkieOn ? 'bg-[#d4af37]' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      demoWalkieOn ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 03 — 5-TIER AFFILIATE CALCULATOR (SERVO CONVERTER AESTHETIC)      */}
      {/* ================================================================= */}
      <section id="affiliate" className="max-w-[1360px] mx-auto px-4 sm:px-8 py-20 border-t border-black/[0.08]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="font-mono-lux text-[11px] uppercase tracking-[0.2em] text-stone-500">
              03 — 5-TIER AFFILIATE ENGINE
            </div>
            <h2 className="font-display-lux font-semibold tracking-[-0.03em] text-4xl sm:text-5xl leading-[1.06] text-[#11100e]">
              See what you earn
              <br />
              every 3 signups.
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              Every 24K Biz Card user automatically receives a Trackify-powered referral link. Every <strong>3 signups</strong> on each level triggers an automatic payout all the way up your <strong>5-tier organization tree</strong>:
            </p>
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {[
                { tier: 'T1', amt: '$100', sub: 'Direct' },
                { tier: 'T2', amt: '$50', sub: 'Level 2' },
                { tier: 'T3', amt: '$25', sub: 'Level 3' },
                { tier: 'T4', amt: '$15', sub: 'Level 4' },
                { tier: 'T5', amt: '$10', sub: 'Org Top' },
              ].map((row) => (
                <div
                  key={row.tier}
                  className="rounded-2xl bg-white border border-black/10 p-2.5 text-center shadow-sm"
                >
                  <div className="text-[10px] font-mono-lux text-stone-400">{row.tier}</div>
                  <div className="text-base font-display-lux font-bold text-[#11100e]">{row.amt}</div>
                  <div className="text-[9px] text-stone-500">{row.sub}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {['$100 T1 Direct', '$50 T2 · $25 T3', '$15 T4 · $10 T5 Top', 'Trackify Verified'].map((chip) => (
                <span
                  key={chip}
                  className="px-3.5 py-1.5 rounded-full bg-white border border-black/10 text-xs font-medium text-stone-700"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>

          {/* Interactive 5-Tier Payout Calculator Card */}
          <div className="lg:col-span-7 rounded-[28px] bg-[#f7f6f3] p-6 sm:p-8 border border-black/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.06)] space-y-4">
            {[
              { label: 'TIER 1 DIRECT REFERRALS ($100 / 3)', val: tier1Signups, set: setTier1Signups, max: 30, earned: affiliateMath.t1, accent: 'accent-[#11100e]' },
              { label: 'TIER 2 NETWORK REFERRALS ($50 / 3)', val: tier2Signups, set: setTier2Signups, max: 45, earned: affiliateMath.t2, accent: 'accent-[#b68928]' },
              { label: 'TIER 3 NETWORK REFERRALS ($25 / 3)', val: tier3Signups, set: setTier3Signups, max: 60, earned: affiliateMath.t3, accent: 'accent-[#b68928]' },
              { label: 'TIER 4 FROM LEVEL 3 AFFILIATES ($15 / 3)', val: tier4Signups, set: setTier4Signups, max: 60, earned: affiliateMath.t4, accent: 'accent-stone-700' },
              { label: 'TIER 5 TO ORG TREE TOP ($10 / 3)', val: tier5Signups, set: setTier5Signups, max: 60, earned: affiliateMath.t5, accent: 'accent-stone-600' },
            ].map((row) => (
              <div key={row.label} className="rounded-2xl bg-white px-4 py-3 border border-black/[0.06]">
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-mono-lux uppercase tracking-wider text-stone-500">
                  <span>{row.label}</span>
                  <span className="text-[#11100e] font-bold">
                    {row.val} SIGNUPS → <span className="text-[#b68928]">${row.earned.toLocaleString()}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={row.max}
                  step={3}
                  value={row.val}
                  onChange={(e) => row.set(Number(e.target.value))}
                  className={`w-full mt-2 cursor-pointer ${row.accent}`}
                />
              </div>
            ))}

            <div className="space-y-1.5 pt-2 text-sm">
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono-lux text-xs uppercase tracking-wider text-stone-500">
                  TOTAL 5-TIER AUTO COMMISSIONS
                </span>
                <span className="font-display-lux font-bold text-3xl text-[#b68928]">
                  ${affiliateMath.totalEarned.toLocaleString()}
                </span>
              </div>
              <div className="text-right text-xs font-mono-lux text-emerald-700">
                {affiliateMath.netAfterFee >= 0
                  ? `+$${affiliateMath.netAfterFee.toLocaleString()} net profit after your $299 one-time platform fee`
                  : `Only ${Math.max(0, 9 - tier1Signups)} more Tier 1 signups to fully pay back your $299 one-time fee`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 04 — PRICING & 5 TEMPLATES SHOWCASE (SERVO 3-CARD METAL LAYOUT)   */}
      {/* ================================================================= */}
      <section id="pricing" className="max-w-[1360px] mx-auto px-4 sm:px-8 py-20 border-t border-black/[0.08]">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div>
            <div className="font-mono-lux text-[11px] uppercase tracking-[0.2em] text-stone-500 mb-3">
              04 — PRICING & LUXURY FINISHES
            </div>
            <h2 className="font-display-lux font-semibold tracking-[-0.03em] text-4xl sm:text-6xl leading-[1.04] text-[#11100e]">
              One $299 platform fee.
            </h2>
          </div>
          <p className="max-w-md text-sm text-stone-600 leading-relaxed">
            Pay once for full platform access — or opt into our subtle $29/mo payment plan. Every member unlocks all 10 custom color VCard & profile templates, up to 10 links, OpenFunnel quiz builder, 2-way walkie-talkie, Trackify telemetry, Antigravity AI Agent, and a 5-tier affiliate link.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Champagne Silk Preview */}
          <div className="rounded-[28px] bg-[#f7f6f3] p-6 border border-black/[0.08] flex flex-col justify-between">
            <div>
              <LuxuryVCard
                vcard={{ ...SHOWCASE_VCARD, template_id: 'champagne-atelier' }}
                flippable={false}
                interactiveTilt={false}
              />
              <div className="flex items-baseline justify-between mt-6">
                <h3 className="text-2xl font-semibold text-[#11100e]">Identity Studio</h3>
                <span className="font-mono-lux text-xs text-stone-500">Included</span>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-stone-600">
                {[
                  'All 10 Custom Color VCard & Glassmorphic Profile Editions',
                  'Editable top avatar, right-side portrait & full contact fields',
                  'One-tap .VCF contact + HD VCard PNG download',
                  'Up to 10 Luxury Link Pills + live YouTube iframe embeds',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#b68928] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => openSignup('champagne-atelier')}
              className="mt-7 w-full py-3.5 rounded-full bg-white hover:bg-stone-100 border border-black/15 text-xs font-semibold text-[#11100e] transition cursor-pointer"
            >
              Start with Champagne Atelier
            </button>
          </div>

          {/* Card 2: King Wize Live Card (auto-synced with King Wize's Admin Studio edits!) */}
          <div className="rounded-[28px] bg-[#f7f6f3] p-6 border border-black/[0.08] flex flex-col justify-between">
            <div>
              <LuxuryVCard
                vcard={liveKingWizeVcard}
                profileUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}${import.meta.env.BASE_URL.replace(/\/+$/, '')}/u/kingwize`}
                referralCode="24K-KINGWIZE"
                flippable={true}
                interactiveTilt={false}
              />
              <div className="flex items-baseline justify-between mt-6">
                <h3 className="text-2xl font-semibold text-[#11100e]">Conversion & AI</h3>
                <Link to="/u/kingwize" className="font-mono-lux text-xs text-[#b68928] hover:underline">
                  View King Wize Live →
                </Link>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-stone-600">
                {[
                  'Native OpenFunnel Smart Quiz Popup (toggle ON/OFF)',
                  'Dashboard Lead Table + CSV export & UTM tracking',
                  'Gemini Antigravity Clone AI Agent edits card & quiz live',
                  '2-Way Direct Push-to-Talk Voice & Text Walkie-Talkie',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#b68928] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => openSignup('crimson-monarch')}
              className="mt-7 w-full py-3.5 rounded-full bg-[#11100e] hover:bg-stone-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              Start with Monarch Crimson
            </button>
          </div>

          {/* Card 3: Featured Obsidian 24K Flagship — $299/mo (exact Servo Metal dark featured card!) */}
          <div className="rounded-[28px] bg-[#0d0c0a] text-white p-6 border border-[#d4af37]/45 shadow-2xl flex flex-col justify-between relative overflow-hidden">
            <div>
              <LuxuryVCard
                vcard={SHOWCASE_VCARD}
                flippable={false}
                interactiveTilt={false}
              />
              <div className="flex items-baseline justify-between mt-6">
                <div>
                  <h3 className="text-2xl font-semibold text-white">24K Flagship</h3>
                  <div className="text-[11px] font-mono-lux uppercase tracking-wider text-[#d4af37]">
                    ONE-TIME PLATFORM FEE
                  </div>
                </div>
                <div className="text-right">
                  <span className="font-display-lux font-bold text-3xl text-white">$299</span>
                  <span className="text-xs text-stone-400"> once</span>
                </div>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-stone-300">
                {[
                  'Everything in Identity Studio + Conversion & AI',
                  'Automatic 5-Tier Affiliate Link upon signup',
                  'Auto payouts per 3 signups: $100 · $50 · $25 · $15 · $10',
                  'Full Trackify Pixel & Click Analytics Dashboard',
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-[#e5c158] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-7 space-y-2.5">
              <button
                type="button"
                onClick={() => openSignup('obsidian-24k', 'one_time')}
                className="w-full py-3.5 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-extrabold uppercase tracking-wider hover:brightness-110 transition cursor-pointer"
              >
                Activate 24K Platform — $299 One-Time
              </button>
              <button
                type="button"
                onClick={() => openSignup('obsidian-24k', 'monthly')}
                className="w-full py-1.5 text-center text-[11px] text-stone-400 hover:text-[#f3dc93] transition cursor-pointer"
              >
                Or start on the subtle <span className="underline underline-offset-2 text-stone-300">$29/mo payment plan</span> →
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================= */}
        {/* DONE-FOR-YOU WHITE-GLOVE CONCIERGE BANNER ($3,997 / MONTH)    */}
        {/* ============================================================= */}
        <div
          id="concierge"
          className="mt-8 rounded-[30px] p-7 sm:p-10 text-white border border-[#d4af37]/45 shadow-2xl relative overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse at 92% 20%, rgba(212, 175, 55, 0.24) 0%, rgba(24, 19, 13, 0.98) 46%, #0a0908 100%)',
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/40 text-[10px] font-mono-lux uppercase tracking-[0.22em] text-[#f3dc93]">
                <Crown className="w-3.5 h-3.5 text-[#d4af37]" />
                <span>WHITE-GLOVE DONE-FOR-YOU CONCIERGE</span>
              </div>

              <h3 className="font-display-lux font-semibold tracking-[-0.025em] text-3xl sm:text-4xl leading-tight text-white">
                Want our team to build & maintain everything for you?
              </h3>

              <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-2xl">
                Built for busy <strong className="text-white">Individual Executives</strong>,{' '}
                <strong className="text-white">Businesses</strong>, and{' '}
                <strong className="text-white">Enterprise Organizations</strong>. Our platform team handles 100% of
                your setup, luxury VCard art direction, 5-link curation, OpenFunnel Smart Quiz buildout, 2-Way
                Walkie-Talkie routing, Trackify reporting, and unlimited monthly account maintenance.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs sm:text-sm text-stone-200">
                {[
                  'Full done-for-you setup for 1 executive or entire enterprise team',
                  'Custom portrait retouching, luxury VCard & brand alignment',
                  'Managed OpenFunnel Smart Quiz & CRM lead capture optimization',
                  'Dedicated 24K Concierge Engineer + ongoing monthly maintenance',
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#e5c158] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-[24px] bg-white/[0.04] border border-white/15 p-6 sm:p-7 flex flex-col justify-between gap-5 backdrop-blur-md">
              <div className="flex items-baseline justify-between border-b border-white/10 pb-4">
                <div>
                  <div className="text-xs font-mono-lux uppercase tracking-wider text-[#d4af37]">
                    FULL PLATFORM MANAGEMENT
                  </div>
                  <div className="text-sm text-stone-300 mt-0.5">Individual · Business · Enterprise</div>
                </div>
                <div className="text-right">
                  <div className="font-display-lux font-bold text-4xl text-white">$3,997</div>
                  <div className="text-[11px] font-mono-lux text-stone-400">/month</div>
                </div>
              </div>

              <div className="text-xs text-stone-300 leading-relaxed">
                Complete our simple 2-minute concierge setup brief with your links, brand details, and team count — our
                team launches your fully managed 24K ecosystem within 48 hours.
              </div>

              <button
                type="button"
                onClick={() => setConciergeOpen(true)}
                className="w-full py-4 rounded-full bg-gold-gradient text-[#0a0908] text-xs sm:text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-110 transition shadow-xl cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Start Done-For-You Setup ($3,997/mo)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 05 — EXECUTIVE TESTIMONIALS ROW                                   */}
      {/* ================================================================= */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-8 py-14 border-t border-black/[0.08]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              quote:
                '“Tapped my 24K Obsidian card at a private family office dinner—captured 4 qualified leads through my OpenFunnel quiz before dessert.”',
              initials: 'CG',
              name: 'Coach G Wheeler',
              role: 'Founder & CRO, VFOX Island Trust',
            },
            {
              quote:
                '“Having WebBuilder Copilot, ColdReachIQ, Implemento AI, and my 2-Way Walkie-Talkie live on one glassmorphic profile turns every tap into a build conversation.”',
              initials: 'DB',
              name: 'Darien Baker (King Wize)',
              role: 'Web Designer, AI Agent & Data Engineer · Atlanta, GA',
            },
            {
              quote:
                '“My 9 direct referrals paid back my entire $299 one-time platform fee in week one, and Trackify lets me watch every payout across all 5 tiers in real time.”',
              initials: 'ER',
              name: 'Elena Rostova',
              role: 'Managing Partner, Aurelia Capital',
            },
          ].map((t) => (
            <div key={t.name} className="space-y-4">
              <p className="text-base sm:text-lg leading-relaxed text-[#1a1815] font-medium">{t.quote}</p>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#11100e] text-[#e5c158] flex items-center justify-center text-xs font-bold">
                  {t.initials}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#11100e]">{t.name}</div>
                  <div className="text-[11px] text-stone-500">{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 06 — DARK OBSIDIAN-GOLD FINAL CTA BANNER (SERVO CLOSING FRAME!)   */}
      {/* ================================================================= */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-8 pb-20 pt-6">
        <div
          className="rounded-[32px] p-10 sm:p-16 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-10 relative overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse at 82% 35%, rgba(196, 148, 36, 0.36) 0%, rgba(74, 18, 28, 0.32) 38%, #0a0908 75%)',
            border: '1px solid rgba(212, 175, 55, 0.25)',
          }}
        >
          <div className="max-w-xl">
            <h2 className="font-display-lux font-semibold tracking-[-0.03em] text-4xl sm:text-6xl leading-[1.04]">
              Your next deal
              <br />
              <span className="text-stone-400 font-normal">starts with one tap.</span>
            </h2>
          </div>

          <div className="max-w-md space-y-5">
            <p className="text-sm text-stone-300 leading-relaxed">
              Launch your luxury 24K VCard, standalone glassmorphic profile, OpenFunnel smart quiz,
              2-way walkie-talkie, and 5-tier affiliate link in under 2 minutes.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => openSignup('obsidian-24k', 'one_time')}
                className="px-6 py-3.5 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-extrabold uppercase tracking-wider hover:brightness-110 transition cursor-pointer"
              >
                Claim 24K Card — $299 One-Time
              </button>
              <Link
                to="/u/coachg"
                className="px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold transition"
              >
                Explore Coach G’s Profile →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Minimal 4-Column Footer */}
      <footer className="max-w-[1360px] mx-auto px-4 sm:px-8 pb-12 pt-8 border-t border-black/[0.08] text-xs text-stone-500">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-8">
          <div className="col-span-2 md:col-span-1 space-y-2">
            <div className="flex items-center gap-2 text-[#11100e] font-bold text-sm">
              <span className="w-6 h-6 rounded-full bg-[#11100e] text-[#e5c158] flex items-center justify-center text-[9px]">
                24K
              </span>
              <span>24K Biz Card</span>
            </div>
            <p className="leading-relaxed">
              Luxury digital identity sharing, native smart quiz funnels, 2-way walkie-talkie comms,
              and 5-tier Trackify affiliate infrastructure.
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-mono-lux uppercase tracking-wider text-[10px] text-stone-400">Platform</div>
            <div className="flex flex-col gap-1.5">
              <a href="#features" className="hover:text-[#11100e]">Features</a>
              <a href="#affiliate" className="hover:text-[#11100e]">5-Tier Affiliate</a>
              <a href="#pricing" className="hover:text-[#11100e]">$299 One-Time / $29/mo</a>
            </div>
          </div>
          <div className="space-y-2">
            <div className="font-mono-lux uppercase tracking-wider text-[10px] text-stone-400">Live Cards</div>
            <div className="flex flex-col gap-1.5">
              <Link to="/u/coachg" className="hover:text-[#11100e]">Coach G Wheeler</Link>
              <Link to="/u/kingwize" className="hover:text-[#11100e]">King Wize</Link>
              <Link to="/u/chintana" className="hover:text-[#11100e]">Chintana Ketsongkhram</Link>
              <Link to="/dashboard" className="hover:text-[#11100e]">Member Studio</Link>
            </div>
          </div>
          <div className="space-y-2">
            <div className="font-mono-lux uppercase tracking-wider text-[10px] text-stone-400">Powered By</div>
            <div className="flex flex-col gap-1.5">
              <span>Trackify Telemetry Engine</span>
              <span>OpenFunnel Quiz Engine</span>
              <span>Gemini Antigravity Studio AI</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-black/[0.06] text-[11px]">
          <span>© {new Date().getFullYear()} 24K BIZ CARD • VFOX ISLAND ECOSYSTEM</span>
          <span className="inline-flex items-center gap-4">
            <span className="inline-flex items-center gap-1"><GitBranch className="w-3 h-3" /> 5-Tier Auto Payout</span>
            <span className="inline-flex items-center gap-1"><Download className="w-3 h-3" /> VCF + PNG VCards</span>
          </span>
        </div>
      </footer>

      <AuthCheckoutModal
        open={authOpen}
        initialMode={authMode}
        initialBillingPlan={authPlan}
        initialRefCode={refCode}
        initialTemplate={heroTemplate}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={onAuthenticated}
      />

      <ConciergeModal
        open={conciergeOpen}
        onClose={() => setConciergeOpen(false)}
        refCode={refCode}
      />
    </div>
  );
}
