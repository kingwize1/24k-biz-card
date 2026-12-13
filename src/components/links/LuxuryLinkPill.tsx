import React from 'react';
import {
  Youtube,
  FileText,
  CreditCard,
  ShoppingBag,
  Music,
  Share2,
  Globe,
  ExternalLink,
  DollarSign,
  Sparkles,
  Linkedin,
  Instagram,
  Facebook,
} from 'lucide-react';
import type { LuxuryTemplateMeta, ProfileLink } from '../../types';
import { assetUrl } from '../../lib/assets';

interface LuxuryLinkPillProps {
  link: ProfileLink;
  template: LuxuryTemplateMeta;
  onTrackClick?: (link: ProfileLink) => void;
  primary?: boolean;
}

function XIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function TikTokIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.26 8.26 0 0 0 4.83 1.56V6.82a4.85 4.85 0 0 1-1.06-.13z" />
    </svg>
  );
}

function getBrandIcon(link: ProfileLink): React.ComponentType<{ className?: string }> {
  const lower = `${link.domain} ${link.url} ${link.title}`.toLowerCase();
  if (lower.includes('primeanswer')) return Sparkles;
  if (lower.includes('linkedin.com')) return Linkedin;
  if (lower.includes('x.com') || lower.includes('twitter.com')) return XIcon;
  if (lower.includes('instagram.com')) return Instagram;
  if (lower.includes('tiktok.com')) return TikTokIcon;
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return Youtube;
  if (lower.includes('facebook.com') || lower.includes('fb.com')) return Facebook;

  const map: Record<string, React.ComponentType<any>> = {
    youtube: Youtube,
    document: FileText,
    checkout: CreditCard,
    amazon: ShoppingBag,
    payment: DollarSign,
    music: Music,
    affiliate: Share2,
    website: Globe,
  };
  return map[link.category] || Globe;
}

export function LuxuryLinkPill({ link, template, onTrackClick, primary }: LuxuryLinkPillProps) {
  const Icon = getBrandIcon(link);
  const isLight = Boolean(template.isLight);
  const isPrimary =
    primary !== undefined
      ? primary
      : /primary/i.test(link.badge_text || '') || (link.category !== 'social' && !link.youtube_id && link.position <= 2);

  const handleOpen = () => {
    onTrackClick?.(link);
  };

  // YouTube Video Link (specific video ID) -> Luxury Card with LIVE embedded YouTube iframe!
  if (link.category === 'youtube' && link.youtube_id) {
    return (
      <div
        className="rounded-[18px] p-3.5 sm:p-4 backdrop-blur-xl border transition-all duration-300 hover:-translate-y-0.5"
        style={{
          background: template.glassBg,
          borderColor: template.glassBorder,
          boxShadow: isLight
            ? '0 10px 26px rgba(24,18,10,0.08)'
            : '0 10px 28px rgba(0,0,0,0.45)',
        }}
      >
        <div className="flex items-center justify-between gap-3 mb-3 px-0.5">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 border"
              style={{
                background: 'rgba(239, 68, 68, 0.14)',
                borderColor: 'rgba(239, 68, 68, 0.35)',
                color: '#f87171',
              }}
            >
              <Youtube className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate" style={{ color: template.textPrimary }}>
                {link.title}
              </div>
              <div className="text-[11px] opacity-65 truncate" style={{ color: template.textSecondary }}>
                {link.description || 'Embedded YouTube Preview'}
              </div>
            </div>
          </div>

          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpen}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold transition hover:brightness-110"
            style={{ background: `${template.accent}22`, color: template.accent }}
          >
            <span>Watch</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="relative w-full aspect-video rounded-[14px] overflow-hidden border border-white/10 bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${link.youtube_id}?rel=0&modestbranding=1`}
            title={link.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            className="w-full h-full border-0"
          />
        </div>
      </div>
    );
  }

  // Normalize x.com/@handle just in case
  const safeUrl = link.url.replace(/^https?:\/\/(www\.)?x\.com\/@/i, 'https://x.com/');
  const isInternal = safeUrl.startsWith('/');
  const resolvedHref = isInternal ? assetUrl(safeUrl) : safeUrl;

  return (
    <a
      href={resolvedHref}
      target={isInternal ? undefined : '_blank'}
      rel={isInternal ? undefined : 'noopener noreferrer'}
      onClick={handleOpen}
      className="group relative flex items-center gap-3.5 w-full px-4 py-3.5 rounded-[15px] backdrop-blur-xl border overflow-hidden transition-all duration-300 hover:-translate-y-[3px]"
      style={{
        background: isPrimary
          ? isLight
            ? 'linear-gradient(145deg, rgba(255,253,247,0.95) 0%, rgba(244,235,216,0.92) 100%)'
            : `linear-gradient(145deg, rgba(30,25,18,0.88) 0%, rgba(16,14,11,0.92) 100%)`
          : template.glassBg,
        borderColor: isPrimary ? `${template.accent}66` : template.glassBorder,
        boxShadow: isLight
          ? '0 8px 22px rgba(24,18,10,0.07)'
          : '0 8px 24px rgba(0,0,0,0.40)',
      }}
    >
      {/* Subtle luxury gold shimmer sweep on hover (honoring Coach G's uploaded HTML!) */}
      <span
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background:
            'linear-gradient(105deg, transparent 35%, rgba(212,175,55,0.09) 50%, transparent 65%)',
        }}
      />

      {/* Left Rounded-Square Luxury Icon / Thumbnail Box */}
      <div
        className="relative z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-[11px] shrink-0 overflow-hidden flex items-center justify-center border transition-all duration-300 group-hover:scale-105"
        style={
          link.preview_image
            ? {
                borderColor: `${template.accent}55`,
                background: '#11100e',
              }
            : isPrimary
            ? {
                background: `linear-gradient(155deg, #f3e5ab 0%, ${template.accent} 58%, #9e7117 100%)`,
                borderColor: 'transparent',
                color: '#0a0908',
                boxShadow: '0 4px 14px rgba(212,175,55,0.28)',
              }
            : {
                background: isLight
                  ? 'linear-gradient(145deg, #f8f2e4, #ebe0c8)'
                  : 'linear-gradient(145deg, #1d1a16, #100e0c)',
                borderColor: `${template.accent}40`,
                color: template.accent,
              }
        }
      >
        {link.preview_image ? (
          <img
            src={assetUrl(link.preview_image)}
            alt={link.title}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <Icon className="w-[18px] h-[18px]" />
        )}
      </div>

      {/* Center Label + Subtitle */}
      <div className="relative z-10 flex-1 min-w-0">
        <div
          className="font-semibold text-[14px] leading-snug truncate"
          style={{ color: template.textPrimary }}
        >
          {link.title}
        </div>
        {link.description && (
          <div
            className="text-[11.5px] opacity-70 truncate mt-0.5"
            style={{ color: template.textSecondary }}
          >
            {link.description}
          </div>
        )}
      </div>

      {/* Right External Arrow */}
      <ExternalLink
        className="relative z-10 w-3.5 h-3.5 shrink-0 opacity-55 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
        style={{ color: template.accent }}
      />
    </a>
  );
}
