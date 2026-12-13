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
} from 'lucide-react';
import type { LuxuryTemplateMeta, ProfileLink } from '../../types';
import { assetUrl } from '../../lib/assets';

interface LuxuryLinkPillProps {
  link: ProfileLink;
  template: LuxuryTemplateMeta;
  onTrackClick?: (link: ProfileLink) => void;
}

const CATEGORY_ICON: Record<string, React.ComponentType<any>> = {
  youtube: Youtube,
  document: FileText,
  checkout: CreditCard,
  amazon: ShoppingBag,
  payment: DollarSign,
  music: Music,
  affiliate: Share2,
  website: Globe,
};

export function LuxuryLinkPill({ link, template, onTrackClick }: LuxuryLinkPillProps) {
  const Icon = CATEGORY_ICON[link.category] || Globe;
  const isLight = Boolean(template.isLight);

  const handleOpen = () => {
    onTrackClick?.(link);
  };

  // YouTube Link -> Luxury Pill Card with LIVE embedded YouTube iframe preview!
  if (link.category === 'youtube' && link.youtube_id) {
    return (
      <div
        className="rounded-[26px] p-3.5 sm:p-4 backdrop-blur-xl border transition-all duration-300 hover:scale-[1.01]"
        style={{
          background: template.glassBg,
          borderColor: template.glassBorder,
          boxShadow: isLight
            ? '0 12px 30px rgba(24,18,10,0.08)'
            : '0 14px 36px rgba(0,0,0,0.45)',
        }}
      >
        <div className="flex items-center justify-between gap-3 mb-3 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 border"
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

        {/* Embedded YouTube iframe inside luxury rounded frame */}
        <div className="relative w-full aspect-video rounded-[18px] overflow-hidden border border-white/10 bg-black">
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

  // Standard Luxury Pill Bar with Exact Preview Thumbnail / Favicon, Category Badge & Description
  const isInternal = link.url.startsWith('/');
  const resolvedHref = isInternal ? assetUrl(link.url) : link.url;
  return (
    <a
      href={resolvedHref}
      target={isInternal ? undefined : '_blank'}
      rel={isInternal ? undefined : 'noopener noreferrer'}
      onClick={handleOpen}
      className="group flex items-center gap-3.5 sm:gap-4 rounded-full sm:rounded-[999px] p-2.5 pr-5 backdrop-blur-xl border transition-all duration-300 hover:scale-[1.015] hover:shadow-xl"
      style={{
        background: template.glassBg,
        borderColor: template.glassBorder,
        boxShadow: isLight
          ? '0 10px 28px rgba(24,18,10,0.07)'
          : '0 12px 32px rgba(0,0,0,0.42)',
      }}
    >
      {/* Left Pill Thumbnail / Exact Site Preview */}
      <div
        className="w-14 h-14 sm:w-16 sm:h-16 rounded-full shrink-0 overflow-hidden flex items-center justify-center border relative"
        style={{
          background: isLight ? 'rgba(184,140,46,0.1)' : 'rgba(255,255,255,0.06)',
          borderColor: `${template.accent}44`,
        }}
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
        ) : link.favicon_url ? (
          <img
            src={link.favicon_url}
            alt={link.domain}
            className="w-7 h-7 object-contain"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <Icon className="w-6 h-6" style={{ color: template.accent }} />
        )}
      </div>

      {/* Center Rich Preview Metadata */}
      <div className="flex-1 min-w-0 py-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono-lux uppercase tracking-wider font-semibold"
            style={{ background: `${template.accent}22`, color: template.accent }}
          >
            <Icon className="w-2.5 h-2.5" />
            {link.badge_text || link.category}
          </span>
          <span className="text-[10px] font-mono-lux opacity-55 truncate" style={{ color: template.textSecondary }}>
            {link.domain}
          </span>
        </div>

        <div
          className="font-semibold text-sm sm:text-[15px] truncate mt-0.5 group-hover:underline decoration-amber-400/50"
          style={{ color: template.textPrimary }}
        >
          {link.title}
        </div>
        {link.description && (
          <div className="text-xs opacity-70 truncate" style={{ color: template.textSecondary }}>
            {link.description}
          </div>
        )}
      </div>

      {/* Right Pill Arrow Button */}
      <div
        className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center border transition-transform duration-300 group-hover:translate-x-0.5"
        style={{
          background: `${template.accent}1a`,
          borderColor: `${template.accent}44`,
          color: template.accent,
        }}
      >
        <ExternalLink className="w-4 h-4" />
      </div>
    </a>
  );
}
