import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  Download,
  Radio,
  Sparkles,
  QrCode,
  Phone,
  Globe,
  Mail,
  MapPin,
  Check,
  Copy,
  X,
  ArrowUpRight,
  Image as ImageIcon,
  UserPlus,
  Crown,
} from 'lucide-react';
import { apiFetch, downloadVCardContactAndImage, trackifyEmit } from '../lib/api';
import { assetUrl, isStaticHosting } from '../lib/assets';
import { LuxuryVCard } from '../components/vcards/LuxuryVCard';
import { LuxuryLinkPill } from '../components/links/LuxuryLinkPill';
import { SmartFunnelModal } from '../components/funnel/SmartFunnelModal';
import { WalkieTalkiePanel } from '../components/walkie/WalkieTalkiePanel';
import {
  getTemplateMeta,
  type AuthUser,
  type ProfileLink,
  type SmartFunnelConfig,
  type VCardData,
} from '../types';

interface PublicProfileResponse {
  user: { id: string; slug: string; full_name: string; referral_code: string; role: string };
  vcard: VCardData;
  links: ProfileLink[];
  funnel: SmartFunnelConfig;
}

export function PublicProfilePage({ currentUser }: { currentUser: AuthUser | null }) {
  const { slug = 'coachg' } = useParams();
  const [data, setData] = useState<PublicProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [funnelOpen, setFunnelOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadToast, setDownloadToast] = useState('');
  const [cardFlipped, setCardFlipped] = useState(false);

  const cardFrontRef = useRef<HTMLDivElement | null>(null);
  const walkieSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    apiFetch<PublicProfileResponse>(`/api/public/${encodeURIComponent(slug)}`)
      .then((res) => setData(res))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0908] text-amber-200 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-full border-2 border-[#d4af37]/30 border-t-[#d4af37] animate-spin" />
        <div className="font-mono-lux text-xs uppercase tracking-[0.25em]">Loading 24K Identity...</div>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="min-h-screen bg-[#0a0908] text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/40 flex items-center justify-center text-[#d4af37] font-bold">
          24K
        </div>
        <h1 className="text-2xl font-display-lux font-bold">Profile Not Found</h1>
        <p className="text-sm text-stone-400 max-w-sm">
          We couldn’t locate a 24K Biz Card for <span className="font-mono-lux text-amber-300">@{slug}</span>.
        </p>
        <Link
          to="/"
          className="px-6 py-3 rounded-full bg-gold-gradient text-[#0a0908] text-xs font-bold uppercase tracking-wider"
        >
          Back to 24K Biz Card
        </Link>
      </div>
    );
  }

  const { user, vcard, links, funnel } = data;
  const tpl = getTemplateMeta(vcard.template_id);
  const isLight = Boolean(tpl.isLight);
  const publicUrl = typeof window !== 'undefined' ? window.location.href : `https://24kbizcard.com/u/${user.slug}`;

  // Use Coach G's circular avatar from the uploaded HTML when viewing Coach G (unless he uploaded a custom portrait)
  const avatarSrc =
    user.slug === 'coachg' && (!vcard.portrait_url || vcard.portrait_url === '/assets/coachg-portrait.jpg')
      ? assetUrl('/assets/coachg-avatar.jpg')
      : assetUrl(vcard.portrait_url || '/assets/coachg-portrait.jpg');

  // Split links cleanly into Primary Platforms + Connect & Follow (matching the uploaded mobile Linktree HTML!)
  const isSocialLink = (l: ProfileLink) =>
    l.category === 'social' ||
    (l.category === 'youtube' && !l.youtube_id) ||
    /connect/i.test(l.badge_text || '');

  const primaryLinks = links.filter((l) => !isSocialLink(l));
  const connectLinks = links.filter((l) => isSocialLink(l));

  const handleDownloadVCard = async (mode: 'both' | 'vcf' | 'png' = 'both') => {
    setDownloading(true);
    setCardFlipped(false);
    await new Promise((r) => setTimeout(r, 120));
    await downloadVCardContactAndImage(user.slug, cardFrontRef.current, mode);
    trackifyEmit({
      owner_slug: user.slug,
      affiliate_code: user.referral_code,
      event_type: 'vcard_download',
      target_label: `Downloaded VCard (${mode.toUpperCase()})`,
      target_url: publicUrl,
    });
    setDownloading(false);
    setDownloadToast(
      mode === 'both'
        ? 'Contact (.vcf) + HD VCard Image (.png) saved!'
        : mode === 'vcf'
        ? 'Contact (.vcf) saved!'
        : 'HD VCard Image (.png) saved!'
    );
    setTimeout(() => setDownloadToast(''), 3200);
  };

  const handleLinkClick = (link: ProfileLink) => {
    apiFetch(`/api/public/${encodeURIComponent(user.slug)}/link/${encodeURIComponent(link.id)}/click`, {
      method: 'POST',
    }).catch(() => {});
  };

  const copyShareUrl = () => {
    navigator.clipboard.writeText(publicUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const topBrandRight =
    user.slug === 'coachg' ? 'COACHG & CO.' : vcard.company || '24K EXECUTIVE';

  return (
    <div
      className="min-h-screen relative overflow-x-hidden transition-colors duration-700"
      style={{ background: tpl.pageBg, color: tpl.textPrimary }}
    >
      {/* Native Trackify 1x1 Tracking Pixel */}
      {!isStaticHosting() && (
        <img
          src={`/pixel/${encodeURIComponent(user.slug)}`}
          alt=""
          width={1}
          height={1}
          className="sr-only"
        />
      )}

      {/* Dynamic Ambient Animated Glassmorphic Orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <motion.div
          animate={{ x: [0, 42, -18, 0], y: [0, -32, 22, 0], scale: [1, 1.1, 0.96, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full blur-[110px]"
          style={{ background: tpl.orb1 }}
        />
        <motion.div
          animate={{ x: [0, -38, 28, 0], y: [0, 40, -18, 0], scale: [1, 0.92, 1.08, 1] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-[38%] -right-28 w-[440px] h-[440px] rounded-full blur-[120px]"
          style={{ background: tpl.orb2 }}
        />
      </div>

      {/* Sticky Compact Glass Top Bar */}
      <header
        className="sticky top-0 z-30 px-4 py-2.5 backdrop-blur-xl border-b"
        style={{
          background: isLight ? 'rgba(251,248,241,0.78)' : 'rgba(10,9,8,0.70)',
          borderColor: tpl.glassBorder,
        }}
      >
        <div className="max-w-[500px] mx-auto flex items-center justify-between gap-2">
          <Link to="/" className="inline-flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center font-display-lux font-extrabold text-[10px] border"
              style={{
                background: isLight ? '#1a1714' : 'linear-gradient(135deg,#f5e4aa,#d4af37)',
                color: isLight ? '#f5e4aa' : '#0a0908',
                borderColor: tpl.glassBorder,
              }}
            >
              24K
            </span>
            <span className="font-mono-lux text-[10px] uppercase tracking-[0.2em]" style={{ color: tpl.accent }}>
              24K Profile
            </span>
          </Link>

          <nav className="hidden xs:flex sm:flex items-center gap-1 text-[10px] font-mono-lux uppercase tracking-wider opacity-80">
            <a href="#links" className="px-2 py-1 rounded-full hover:bg-white/10 transition">Links</a>
            <a href="#vcard" className="px-2 py-1 rounded-full hover:bg-white/10 transition">VCard</a>
            {Boolean(vcard.walkie_enabled) && (
              <a href="#walkie" className="px-2 py-1 rounded-full hover:bg-white/10 transition">PTT</a>
            )}
          </nav>

          <div className="flex items-center gap-1.5">
            {currentUser?.id === user.id ? (
              <Link
                to="/dashboard"
                className="px-3 py-1.5 rounded-full text-[10px] font-semibold border transition hover:brightness-110"
                style={{ background: `${tpl.accent}22`, borderColor: tpl.glassBorder, color: tpl.accent }}
              >
                Edit Studio
              </Link>
            ) : (
              <Link
                to={`/?ref=${encodeURIComponent(user.referral_code)}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[10px] font-bold transition hover:brightness-110"
                style={{
                  background: `linear-gradient(135deg, #f5e4aa 0%, ${tpl.accent} 100%)`,
                  color: '#0a0908',
                }}
              >
                <Crown className="w-3 h-3" />
                <span>Get 24K</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* MOBILE-OPTIMIZED FULL-PAGE LUXURY LINKTREE COLUMN */}
      <main className="relative z-10 max-w-[490px] mx-auto px-4 pt-6 pb-20 space-y-7">
        {/* ============================================================= */}
        {/* SECTION 0: SIGNATURE LUXURY LINK-IN-BIO IDENTITY HERO         */}
        {/* ============================================================= */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center text-center"
        >
          {/* Hairline Top Brand Row (matching uploaded HTML) */}
          <div
            className="w-full flex items-center justify-between text-[10px] font-mono-lux uppercase tracking-[0.22em] pb-3 mb-6 border-b"
            style={{ borderColor: tpl.glassBorder }}
          >
            <span style={{ color: tpl.accent }}>{tpl.name}</span>
            <span className="opacity-70">{topBrandRight}</span>
          </div>

          {/* Circular 24K Gold Halo Portrait Frame (118x118px) */}
          <div
            className="w-[118px] h-[118px] rounded-full overflow-hidden mb-4 transition-transform duration-500 hover:scale-[1.03]"
            style={{
              border: `2px solid ${tpl.accent}`,
              boxShadow: `0 0 0 5px ${tpl.accent}22, 0 14px 32px rgba(0,0,0,0.55)`,
            }}
          >
            <img
              src={avatarSrc}
              alt={vcard.display_name}
              className="w-full h-full object-cover object-top"
            />
          </div>

          {/* Cormorant Garamond Luxury Gold Display Name */}
          <h1
            className="font-serif-lux font-semibold text-[32px] sm:text-[36px] leading-[1.12] tracking-wide"
            style={
              isLight
                ? { color: '#1a1510' }
                : {
                    background: `linear-gradient(155deg, #f8ecc2 0%, ${tpl.accent} 55%, #aa7c11 100%)`,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }
            }
          >
            {user.full_name || vcard.display_name}
          </h1>

          {/* Title & Company Subtitle */}
          <div className="text-[11px] uppercase tracking-[0.16em] opacity-75 font-medium mt-1.5">
            {vcard.title_line_1 || 'FOUNDER · EXECUTIVE'}
          </div>
          {vcard.company && (
            <div
              className="text-[11px] uppercase tracking-[0.2em] font-semibold mt-1"
              style={{ color: tpl.accent }}
            >
              {vcard.company}
            </div>
          )}

          {/* Executive Bio Glass Pill */}
          {vcard.bio && (
            <div
              className="mt-4 w-full rounded-[16px] px-4 py-3.5 backdrop-blur-xl border text-[13px] leading-relaxed"
              style={{
                background: tpl.glassBg,
                borderColor: tpl.glassBorder,
                color: tpl.textSecondary,
              }}
            >
              {vcard.bio}
            </div>
          )}

          {/* Quick Contact Chips */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-3 text-[11px] opacity-75">
            {vcard.email_public && (
              <a href={`mailto:${vcard.email_public}`} className="inline-flex items-center gap-1 hover:underline">
                <Mail className="w-3 h-3" style={{ color: tpl.accent }} />
                <span>{vcard.email_public}</span>
              </a>
            )}
            {vcard.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" style={{ color: tpl.accent }} />
                <span>{vcard.location}</span>
              </span>
            )}
          </div>
        </motion.section>

        {/* ============================================================= */}
        {/* SECTION 1: MOBILE-OPTIMIZED LUXURY LINKTREE STACK             */}
        {/* ============================================================= */}
        <motion.section
          id="links"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="space-y-3"
        >
          {links.length === 0 ? (
            <div
              className="rounded-[16px] p-6 text-center text-xs opacity-70 border backdrop-blur-xl"
              style={{ background: tpl.glassBg, borderColor: tpl.glassBorder }}
            >
              No links published yet.
            </div>
          ) : (
            <>
              {/* Primary Platforms */}
              {primaryLinks.map((link) => (
                <LuxuryLinkPill
                  key={link.id}
                  link={link}
                  template={tpl}
                  primary
                  onTrackClick={handleLinkClick}
                />
              ))}

              {/* Connect & Follow Divider (exact feel from uploaded HTML!) */}
              {connectLinks.length > 0 && (
                <>
                  <div className="pt-3 pb-1 text-center text-[10px] font-mono-lux uppercase tracking-[0.24em] opacity-65">
                    Connect &amp; Follow
                  </div>
                  <div className="space-y-2.5">
                    {connectLinks.map((link) => (
                      <LuxuryLinkPill
                        key={link.id}
                        link={link}
                        template={tpl}
                        primary={false}
                        onTrackClick={handleLinkClick}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </motion.section>

        {/* ============================================================= */}
        {/* SECTION 2: OPTIONAL NATIVE OPENFUNNEL SMART QUIZ POPUP CTA    */}
        {/* ============================================================= */}
        {funnel?.enabled && (
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-30px' }}
            transition={{ duration: 0.5 }}
          >
            <button
              type="button"
              onClick={() => setFunnelOpen(true)}
              className="w-full group rounded-[18px] p-4 sm:p-5 backdrop-blur-xl border text-left flex items-center justify-between gap-3.5 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer shadow-xl"
              style={{
                background: isLight
                  ? 'linear-gradient(135deg, rgba(255,253,248,0.95), rgba(244,234,210,0.9))'
                  : `linear-gradient(135deg, ${tpl.glassBg}, rgba(212,175,55,0.16))`,
                borderColor: tpl.accent,
              }}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 shadow-lg"
                  style={{
                    background: `linear-gradient(135deg, #f5e4aa 0%, ${tpl.accent} 100%)`,
                    color: '#0a0908',
                  }}
                >
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[9.5px] font-mono-lux uppercase tracking-[0.22em]" style={{ color: tpl.accent }}>
                    INTERACTIVE SMART QUIZ FUNNEL
                  </div>
                  <div className="font-display-lux font-bold text-sm sm:text-[15px] leading-snug truncate">
                    {funnel.trigger_label || 'Take Private Qualification Quiz'}
                  </div>
                  <div className="text-[11px] opacity-70 truncate mt-0.5">
                    {funnel.trigger_sublabel || '60-second interactive assessment'}
                  </div>
                </div>
              </div>
              <div
                className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center transition-transform group-hover:translate-x-0.5"
                style={{ background: tpl.accent, color: '#0a0908' }}
              >
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </button>
          </motion.section>
        )}

        {/* ============================================================= */}
        {/* SECTION 3: INTERACTIVE 3D VCARD + DOWNLOAD + ACTION DOCK      */}
        {/* ============================================================= */}
        <motion.section
          id="vcard"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-30px' }}
          transition={{ duration: 0.5 }}
          className="space-y-3.5"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-mono-lux uppercase tracking-[0.22em] opacity-70">
              24K Digital Business Card
            </span>
            <span className="text-[10px] font-mono-lux uppercase tracking-[0.18em] opacity-55">
              Tap Card to Flip ↻
            </span>
          </div>

          <LuxuryVCard
            ref={cardFrontRef}
            vcard={vcard}
            profileUrl={publicUrl}
            referralCode={user.referral_code}
            flipped={cardFlipped}
            onFlipChange={setCardFlipped}
          />

          {/* Download Bar + 4-Button Luxury Action Dock */}
          <div
            className="rounded-[18px] p-3.5 backdrop-blur-xl border space-y-3"
            style={{ background: tpl.glassBg, borderColor: tpl.glassBorder }}
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                disabled={downloading}
                onClick={() => handleDownloadVCard('both')}
                className="flex-1 py-3 px-4 rounded-full font-bold text-xs tracking-wide flex items-center justify-center gap-2 transition hover:brightness-110 active:scale-[0.99] cursor-pointer shadow-lg"
                style={{
                  background: `linear-gradient(135deg, #f5e4aa 0%, ${tpl.accent} 60%, #9b7016 100%)`,
                  color: '#0a0908',
                }}
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? 'Saving Contact & Card...' : 'Save Contact + VCard Image'}</span>
              </button>

              <div className="flex items-center gap-1.5 justify-center">
                <button
                  type="button"
                  onClick={() => handleDownloadVCard('vcf')}
                  title="Download .VCF Contact File Only"
                  className="px-3 py-2.5 rounded-full border text-[11px] font-medium flex items-center gap-1 hover:bg-white/10 transition cursor-pointer"
                  style={{ borderColor: tpl.glassBorder }}
                >
                  <UserPlus className="w-3.5 h-3.5" style={{ color: tpl.accent }} />
                  <span>.VCF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadVCard('png')}
                  title="Download HD VCard PNG Image Only"
                  className="px-3 py-2.5 rounded-full border text-[11px] font-medium flex items-center gap-1 hover:bg-white/10 transition cursor-pointer"
                  style={{ borderColor: tpl.glassBorder }}
                >
                  <ImageIcon className="w-3.5 h-3.5" style={{ color: tpl.accent }} />
                  <span>.PNG</span>
                </button>
              </div>
            </div>

            {downloadToast && (
              <div className="text-center text-xs font-medium flex items-center justify-center gap-1.5" style={{ color: tpl.accent }}>
                <Check className="w-3.5 h-3.5" />
                <span>{downloadToast}</span>
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5 pt-2 border-t" style={{ borderColor: tpl.glassBorder }}>
              <a
                href={vcard.phone ? `tel:${vcard.phone.replace(/[^+\d]/g, '')}` : `mailto:${vcard.email_public || ''}`}
                className="flex flex-col items-center gap-1 py-1.5 rounded-xl hover:bg-white/[0.06] transition"
              >
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center border"
                  style={{ borderColor: tpl.glassBorder, background: `${tpl.accent}18`, color: tpl.accent }}
                >
                  <Phone className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] uppercase tracking-wider font-medium opacity-80">Call</span>
              </a>

              <button
                type="button"
                onClick={() => walkieSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="flex flex-col items-center gap-1 py-1.5 rounded-xl hover:bg-white/[0.06] transition cursor-pointer"
              >
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center border"
                  style={{ borderColor: tpl.glassBorder, background: `${tpl.accent}18`, color: tpl.accent }}
                >
                  <Radio className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] uppercase tracking-wider font-medium opacity-80">Walkie</span>
              </button>

              {funnel?.enabled ? (
                <button
                  type="button"
                  onClick={() => setFunnelOpen(true)}
                  className="flex flex-col items-center gap-1 py-1.5 rounded-xl hover:bg-white/[0.06] transition cursor-pointer"
                >
                  <span
                    className="w-10 h-10 rounded-full flex items-center justify-center border"
                    style={{ borderColor: tpl.glassBorder, background: `${tpl.accent}18`, color: tpl.accent }}
                  >
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <span className="text-[9.5px] uppercase tracking-wider font-medium opacity-80">Quiz</span>
                </button>
              ) : (
                <a
                  href={vcard.website ? (vcard.website.startsWith('http') ? vcard.website : `https://${vcard.website}`) : '#links'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 py-1.5 rounded-xl hover:bg-white/[0.06] transition"
                >
                  <span
                    className="w-10 h-10 rounded-full flex items-center justify-center border"
                    style={{ borderColor: tpl.glassBorder, background: `${tpl.accent}18`, color: tpl.accent }}
                  >
                    <Globe className="w-4 h-4" />
                  </span>
                  <span className="text-[9.5px] uppercase tracking-wider font-medium opacity-80">Site</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="flex flex-col items-center gap-1 py-1.5 rounded-xl hover:bg-white/[0.06] transition cursor-pointer"
              >
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center border"
                  style={{ borderColor: tpl.glassBorder, background: `${tpl.accent}18`, color: tpl.accent }}
                >
                  <QrCode className="w-4 h-4" />
                </span>
                <span className="text-[9.5px] uppercase tracking-wider font-medium opacity-80">Share</span>
              </button>
            </div>
          </div>
        </motion.section>

        {/* ============================================================= */}
        {/* SECTION 4: 2-WAY DIRECT PUSH-TO-TALK WALKIE-TALKIE            */}
        {/* ============================================================= */}
        {Boolean(vcard.walkie_enabled) && (
          <motion.section
            id="walkie"
            ref={walkieSectionRef}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-30px' }}
            transition={{ duration: 0.5 }}
            className="space-y-2.5"
          >
            <div className="flex items-center justify-between px-1">
              <h2 className="font-mono-lux text-[10px] uppercase tracking-[0.22em] opacity-75 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" style={{ color: tpl.accent }} />
                <span>2-Way Direct PTT Walkie-Talkie</span>
              </h2>
              <span className="text-[10px] font-mono-lux uppercase tracking-wider text-emerald-400">
                ● {String(vcard.walkie_status || 'online').toUpperCase()}
              </span>
            </div>

            <WalkieTalkiePanel
              channelSlug={user.slug}
              channelTitle={`Direct PTT Line • ${vcard.display_name}`}
              channelCode={vcard.walkie_channel_code || `CH-24K-${user.slug.toUpperCase()}`}
              defaultSenderName={currentUser?.full_name || 'VIP Visitor'}
              allowSenderEdit={!currentUser}
              compact
            />
          </motion.section>
        )}

        {/* ============================================================= */}
        {/* LUXURY VIP FOOTER (matching uploaded HTML + Affiliate Link)   */}
        {/* ============================================================= */}
        <footer className="pt-4 text-center space-y-3">
          <div className="text-[10px] font-mono-lux uppercase tracking-[0.18em] opacity-75 leading-relaxed">
            <div style={{ color: tpl.accent }}>SECURE VIP NETWORK</div>
            <div>
              {topBrandRight} · {vcard.company || '24K BIZ CARD'}
            </div>
          </div>

          <Link
            to={`/?ref=${encodeURIComponent(user.referral_code)}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border backdrop-blur-xl text-[11px] font-medium hover:scale-[1.02] transition"
            style={{ background: tpl.glassBg, borderColor: tpl.glassBorder }}
          >
            <Crown className="w-3.5 h-3.5" style={{ color: tpl.accent }} />
            <span>Powered by <strong>24K Biz Card</strong> • Earn $100 / 3 Signups</span>
            <ArrowUpRight className="w-3.5 h-3.5" style={{ color: tpl.accent }} />
          </Link>
        </footer>
      </main>

      {/* OpenFunnel Smart Quiz Popup Modal */}
      {funnel?.enabled && (
        <SmartFunnelModal
          open={funnelOpen}
          onClose={() => setFunnelOpen(false)}
          slug={user.slug}
          ownerName={vcard.display_name}
          funnel={funnel}
          template={tpl}
        />
      )}

      {/* Luxury QR Share Modal */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShareOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-[26px] bg-[#141210] border border-[#d4af37]/35 p-6 text-center text-white shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-lux text-2xl font-semibold">Share 24K Identity</h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-white p-4 rounded-2xl inline-block shadow-xl">
              <QRCodeSVG value={publicUrl} size={180} bgColor="#ffffff" fgColor="#0a0908" />
            </div>
            <div className="flex rounded-xl overflow-hidden border border-white/15 bg-white/[0.04]">
              <input
                type="text"
                readOnly
                value={publicUrl}
                className="flex-1 bg-transparent px-3 py-2.5 text-xs text-stone-300 outline-none font-mono-lux"
              />
              <button
                type="button"
                onClick={copyShareUrl}
                className="px-4 bg-gold-gradient text-[#0a0908] text-xs font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
