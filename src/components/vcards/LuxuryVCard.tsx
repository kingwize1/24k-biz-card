import React, { forwardRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Phone, Globe, Linkedin, Mail, MapPin, Crown, Sparkles, Radio } from 'lucide-react';
import type { VCardData } from '../../types';
import { assetUrl } from '../../lib/assets';

interface LuxuryVCardProps {
  vcard: VCardData;
  profileUrl?: string;
  referralCode?: string;
  flippable?: boolean;
  flipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  className?: string;
  interactiveTilt?: boolean;
}

/**
 * Metallic 24K Biz Card Wing Emblem (scales proportionally via cqw!)
 */
function Emblem24K({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="inline-flex flex-col items-center select-none leading-none">
      <div className="flex items-center gap-[0.6cqw] leading-none">
        <div className="flex flex-col gap-[0.4cqw]">
          <span className="block h-[0.35cqw] w-[2.6cqw] rounded-full bg-gradient-to-r from-transparent via-[#e5c158] to-[#f8e7a8]" />
          <span className="block h-[0.35cqw] w-[1.9cqw] rounded-full bg-gradient-to-r from-transparent via-[#d4af37] to-[#f5de93] ml-[0.7cqw]" />
          <span className="block h-[0.35cqw] w-[1.2cqw] rounded-full bg-gradient-to-r from-transparent via-[#b88924] to-[#e5c158] ml-[1.4cqw]" />
        </div>
        <span
          className="font-display-lux font-extrabold tracking-tight leading-none"
          style={{
            fontSize: compact ? '3.4cqw' : '4.6cqw',
            background: light
              ? 'linear-gradient(180deg, #b88a24 0%, #8e6410 100%)'
              : 'linear-gradient(180deg, #fff3c4 0%, #e1b84b 48%, #9e7117 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.65))',
          }}
        >
          24K
        </span>
      </div>
      <span
        className="font-display-lux font-semibold tracking-wider leading-tight mt-[0.2cqw]"
        style={{
          fontSize: compact ? '1.35cqw' : '1.75cqw',
          color: light ? '#8c6512' : '#d9b55c',
        }}
      >
        24K Biz Card
      </span>
    </div>
  );
}

export const LuxuryVCard = forwardRef<HTMLDivElement, LuxuryVCardProps>(
  (
    {
      vcard,
      profileUrl,
      referralCode,
      flippable = true,
      flipped: controlledFlipped,
      onFlipChange,
      className = '',
      interactiveTilt = true,
    },
    ref
  ) => {
    const [internalFlipped, setInternalFlipped] = useState(false);
    const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
    const isFlipped = controlledFlipped !== undefined ? controlledFlipped : internalFlipped;

    const qrValue =
      vcard.qr_target_url?.trim() ||
      profileUrl ||
      (typeof window !== 'undefined' ? window.location.href : 'https://24kbizcard.com');

    const handleToggleFlip = () => {
      if (!flippable) return;
      const next = !isFlipped;
      if (onFlipChange) onFlipChange(next);
      else setInternalFlipped(next);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!interactiveTilt) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({ rx: -y * 8, ry: x * 10 });
    };

    const handleMouseLeave = () => setTilt({ rx: 0, ry: 0 });

    const tpl = vcard.template_id || 'obsidian-24k';
    const joinedTitles = [vcard.title_line_1, vcard.title_line_2, vcard.title_line_3].filter(Boolean).join(' · ');

    const renderFrontFace = () => {
      // ================================================================
      // TEMPLATE 1: EXACT 24K OBSIDIAN EXECUTIVE (Matches Uploaded Card!)
      // ================================================================
      if (tpl === 'obsidian-24k') {
        return (
          <div
            className="relative w-full h-full rounded-[18px] overflow-hidden select-none [container-type:inline-size]"
            style={{
              background:
                'radial-gradient(ellipse at 18% 12%, rgba(212,175,55,0.16) 0%, rgba(24,20,15,0.98) 42%, #11100e 100%)',
              border: '1.5px solid rgba(206, 170, 92, 0.48)',
              boxShadow: '0 26px 55px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,240,190,0.22)',
            }}
          >
            {/* Right-side editable portrait with exact smooth feathered obsidian blend */}
            <div className="absolute top-0 right-0 bottom-0 w-[39%] overflow-hidden">
              <img
                src={assetUrl(vcard.portrait_url || '/assets/coachg-portrait.jpg')}
                alt={vcard.display_name}
                crossOrigin="anonymous"
                className="w-full h-full object-cover object-top"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(90deg, #11100e 0%, rgba(17,16,14,0.82) 14%, rgba(17,16,14,0.25) 36%, rgba(17,16,14,0.04) 65%, rgba(0,0,0,0.12) 100%)',
                }}
              />
            </div>

            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(125deg, rgba(212,175,55,0.09) 0%, transparent 45%, rgba(0,0,0,0.25) 100%)',
              }}
            />

            {/* Left & Center Content Grid (guaranteed zero overlap at any card size) */}
            <div className="relative z-10 h-full w-[65%] p-[5.5%] flex flex-col justify-between">
              {/* Top Row: Left 24K Emblem + Right-Aligned Name & Champagne Gold Titles */}
              <div className="flex items-start justify-between gap-[2cqw]">
                <div className="shrink-0">
                  <Emblem24K />
                </div>
                <div className="text-right min-w-0 flex-1 pr-[1cqw]">
                  <div
                    className="font-display-lux font-bold tracking-[0.05em] text-white uppercase leading-tight whitespace-nowrap"
                    style={{ fontSize: '3.2cqw', textShadow: '0 2px 10px rgba(0,0,0,0.75)' }}
                  >
                    {vcard.display_name}
                  </div>
                  <div
                    className="mt-[1.1cqw] font-display-lux font-medium uppercase tracking-[0.1em] leading-[1.32]"
                    style={{ fontSize: '1.95cqw', color: '#c8a356' }}
                  >
                    {vcard.title_line_1 && <div className="truncate">{vcard.title_line_1}</div>}
                    {vcard.title_line_2 && <div className="truncate">{vcard.title_line_2}</div>}
                    {vcard.title_line_3 && <div className="truncate">{vcard.title_line_3}</div>}
                    {vcard.company && <div className="mt-[0.4cqw] text-[#dec077] truncate">{vcard.company}</div>}
                  </div>
                </div>
              </div>

              {/* Bottom Row: Compact 24K Emblem + Gold-Icon Contact Rows */}
              <div className="flex items-end gap-[2.4cqw]">
                <div className="shrink-0 mb-[0.3cqw]">
                  <Emblem24K compact />
                </div>
                <div className="flex flex-col gap-[0.9cqw] text-white/95 min-w-0 flex-1">
                  {vcard.phone && (
                    <div className="flex items-center gap-[1.4cqw] tracking-wide" style={{ fontSize: '2.35cqw' }}>
                      <Phone className="w-[2.5cqw] h-[2.5cqw] shrink-0 text-[#d4af37]" strokeWidth={1.8} />
                      <span className="truncate">{vcard.phone}</span>
                    </div>
                  )}
                  {vcard.website && (
                    <div className="flex items-center gap-[1.4cqw] tracking-wide" style={{ fontSize: '2.35cqw' }}>
                      <Globe className="w-[2.5cqw] h-[2.5cqw] shrink-0 text-[#d4af37]" strokeWidth={1.8} />
                      <span className="truncate">{vcard.website}</span>
                    </div>
                  )}
                  {vcard.linkedin && (
                    <div className="flex items-center gap-[1.4cqw] tracking-wide" style={{ fontSize: '2.35cqw' }}>
                      <Linkedin className="w-[2.5cqw] h-[2.5cqw] shrink-0 text-[#d4af37]" strokeWidth={1.8} />
                      <span className="truncate">{vcard.linkedin}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom-right Crisp White Rounded QR Code Container */}
            <div
              className="absolute bottom-[6.5%] right-[4.5%] z-20 bg-white rounded-[10px] p-[1.3cqw] shadow-2xl flex items-center justify-center"
              style={{ width: '16.5%', aspectRatio: '1 / 1' }}
            >
              <QRCodeSVG value={qrValue} size={120} className="w-full h-full" bgColor="#ffffff" fgColor="#0a0908" />
            </div>
          </div>
        );
      }

      // ================================================================
      // TEMPLATE 2: CHAMPAGNE SILK ATELIER (Warm Ivory Pearl & Brushed Gold)
      // ================================================================
      if (tpl === 'champagne-atelier') {
        return (
          <div
            className="relative w-full h-full rounded-[18px] overflow-hidden select-none text-[#1c1813] [container-type:inline-size]"
            style={{
              background: 'linear-gradient(135deg, #fdfbf7 0%, #f4ede0 52%, #e8dcc6 100%)',
              border: '1.5px solid rgba(184, 140, 46, 0.48)',
              boxShadow: '0 24px 55px rgba(24, 18, 10, 0.22), inset 0 1px 0 rgba(255,255,255,0.9)',
            }}
          >
            {/* Left Arched Editorial Portrait Frame */}
            <div className="absolute left-[4.8%] top-[8%] bottom-[8%] w-[30%] rounded-t-[999px] rounded-b-[12px] overflow-hidden border border-[#c7a048]/60 shadow-lg">
              <img
                src={assetUrl(vcard.portrait_url || '/assets/coachg-portrait.jpg')}
                alt={vcard.display_name}
                crossOrigin="anonymous"
                className="w-full h-full object-cover object-top"
              />
            </div>

            {/* Right Flex Column — zero overlap at any card width */}
            <div className="relative z-10 ml-[38.5%] h-full py-[6.5%] pr-[4.5%] flex flex-col justify-between">
              <div className="flex items-start justify-between gap-[2cqw]">
                <div className="min-w-0 flex-1">
                  <div className="uppercase tracking-[0.22em] text-[#9b7320] font-semibold truncate" style={{ fontSize: '1.75cqw' }}>
                    {vcard.company || 'PRIVATE ATELIER'}
                  </div>
                  <div
                    className="font-serif-lux font-semibold leading-[1.06] text-[#17130e] mt-[0.5cqw] truncate"
                    style={{ fontSize: '4.6cqw' }}
                  >
                    {vcard.display_name}
                  </div>
                  <div className="h-[1px] w-[10cqw] bg-gradient-to-r from-[#b88a24] to-transparent my-[1.2cqw]" />
                  <div
                    className="uppercase tracking-[0.12em] text-[#6d5935] leading-[1.3] line-clamp-2"
                    style={{ fontSize: '1.75cqw' }}
                  >
                    {joinedTitles}
                  </div>
                </div>
                <div className="shrink-0">
                  <Emblem24K light compact />
                </div>
              </div>

              <div className="flex items-end justify-between gap-[2cqw]">
                <div className="flex flex-col gap-[0.8cqw] text-[#3a3126] min-w-0 flex-1" style={{ fontSize: '2.15cqw' }}>
                  {vcard.phone && (
                    <div className="flex items-center gap-[1.2cqw]">
                      <Phone className="w-[2.2cqw] h-[2.2cqw] text-[#a67b1f] shrink-0" />
                      <span className="truncate">{vcard.phone}</span>
                    </div>
                  )}
                  {vcard.website && (
                    <div className="flex items-center gap-[1.2cqw]">
                      <Globe className="w-[2.2cqw] h-[2.2cqw] text-[#a67b1f] shrink-0" />
                      <span className="truncate">{vcard.website}</span>
                    </div>
                  )}
                  {vcard.linkedin && (
                    <div className="flex items-center gap-[1.2cqw]">
                      <Linkedin className="w-[2.2cqw] h-[2.2cqw] text-[#a67b1f] shrink-0" />
                      <span className="truncate">{vcard.linkedin}</span>
                    </div>
                  )}
                </div>

                <div
                  className="bg-white rounded-[9px] p-[1.1cqw] shadow-md border border-[#c7a048]/40 shrink-0"
                  style={{ width: '15.5cqw', height: '15.5cqw' }}
                >
                  <QRCodeSVG value={qrValue} size={120} className="w-full h-full" bgColor="#ffffff" fgColor="#1a150f" />
                </div>
              </div>
            </div>
          </div>
        );
      }

      // ================================================================
      // TEMPLATE 3: SOVEREIGN EMERALD VAULT (Deep Jade + Liquid 24K Gold)
      // ================================================================
      if (tpl === 'royal-emerald') {
        return (
          <div
            className="relative w-full h-full rounded-[18px] overflow-hidden select-none text-emerald-50 [container-type:inline-size]"
            style={{
              background: 'radial-gradient(ellipse at 25% 18%, #0d3a2c 0%, #061c15 55%, #030e0a 100%)',
              border: '1.5px solid rgba(212, 175, 55, 0.5)',
              boxShadow: '0 28px 60px rgba(0,0,0,0.7), inset 0 0 0 1px rgba(52,211,153,0.12)',
            }}
          >
            {/* Diagonal Clipped Right Portrait */}
            <div
              className="absolute top-0 right-0 bottom-0 w-[42%] overflow-hidden"
              style={{ clipPath: 'polygon(18% 0%, 100% 0%, 100% 100%, 0% 100%)' }}
            >
              <img
                src={assetUrl(vcard.portrait_url || '/assets/coachg-portrait.jpg')}
                alt={vcard.display_name}
                crossOrigin="anonymous"
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#061c15]/90 via-transparent to-black/20" />
            </div>

            {/* Clean Flex Column Left — Zero Overlap! */}
            <div className="relative z-10 h-full w-[58%] p-[5.5%] flex flex-col justify-between">
              <div className="flex items-center gap-[1.6cqw]">
                <div className="w-[5.2cqw] h-[5.2cqw] rounded-full border border-[#d4af37]/60 bg-[#d4af37]/10 flex items-center justify-center shrink-0">
                  <Crown className="w-[2.6cqw] h-[2.6cqw] text-[#f0d06c]" />
                </div>
                <Emblem24K compact />
              </div>

              <div className="space-y-[0.8cqw] my-auto py-[1.5cqw]">
                <div
                  className="font-display-lux font-bold tracking-[0.07em] text-white uppercase leading-tight truncate"
                  style={{ fontSize: '3.6cqw' }}
                >
                  {vcard.display_name}
                </div>
                <div
                  className="uppercase tracking-[0.12em] text-[#e5c158] font-medium line-clamp-2 leading-[1.3]"
                  style={{ fontSize: '1.75cqw' }}
                >
                  {joinedTitles}
                </div>
                {vcard.company && (
                  <div
                    className="inline-block px-[1.8cqw] py-[0.4cqw] rounded-full bg-emerald-400/10 border border-emerald-400/30 tracking-[0.14em] uppercase text-emerald-200 max-w-full truncate"
                    style={{ fontSize: '1.65cqw' }}
                  >
                    {vcard.company}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-[0.8cqw] text-emerald-100/90" style={{ fontSize: '2.15cqw' }}>
                {vcard.phone && (
                  <div className="flex items-center gap-[1.3cqw]">
                    <Phone className="w-[2.2cqw] h-[2.2cqw] text-[#d4af37] shrink-0" />
                    <span className="truncate">{vcard.phone}</span>
                  </div>
                )}
                {vcard.website && (
                  <div className="flex items-center gap-[1.3cqw]">
                    <Globe className="w-[2.2cqw] h-[2.2cqw] text-[#d4af37] shrink-0" />
                    <span className="truncate">{vcard.website}</span>
                  </div>
                )}
                {vcard.linkedin && (
                  <div className="flex items-center gap-[1.3cqw]">
                    <Linkedin className="w-[2.2cqw] h-[2.2cqw] text-[#d4af37] shrink-0" />
                    <span className="truncate">{vcard.linkedin}</span>
                  </div>
                )}
              </div>
            </div>

            <div
              className="absolute bottom-[6.5%] right-[4.5%] z-20 bg-white rounded-[10px] p-[1.2cqw] shadow-2xl border border-[#d4af37]/60"
              style={{ width: '16%', aspectRatio: '1 / 1' }}
            >
              <QRCodeSVG value={qrValue} size={120} className="w-full h-full" bgColor="#ffffff" fgColor="#041911" />
            </div>
          </div>
        );
      }

      // ================================================================
      // TEMPLATE 4: MONARCH NOIR & CRIMSON (Velvet Onyx & Rose-Gold)
      // ================================================================
      if (tpl === 'crimson-monarch') {
        return (
          <div
            className="relative w-full h-full rounded-[18px] overflow-hidden select-none text-rose-50 [container-type:inline-size]"
            style={{
              background:
                'radial-gradient(ellipse at 12% 85%, rgba(190, 18, 60, 0.36) 0%, #14080b 48%, #090507 100%)',
              border: '1.5px solid rgba(244, 114, 142, 0.35)',
              boxShadow: '0 28px 60px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,210,220,0.16)',
            }}
          >
            {/* Right Editorial Portrait Strip */}
            <div className="absolute top-[5%] right-[4%] bottom-[5%] w-[34%] rounded-[14px] overflow-hidden border border-rose-300/25 shadow-2xl">
              <img
                src={assetUrl(vcard.portrait_url || '/assets/coachg-portrait.jpg')}
                alt={vcard.display_name}
                crossOrigin="anonymous"
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
            </div>

            {/* Clean Flex Column Left */}
            <div className="relative z-10 h-full w-[60%] p-[5.5%] flex flex-col justify-between">
              <div className="flex items-center gap-[2cqw]">
                <Emblem24K compact />
                <span className="h-[2.6cqw] w-[1px] bg-rose-300/30" />
                <span className="uppercase tracking-[0.2em] text-rose-200/80 font-medium truncate" style={{ fontSize: '1.6cqw' }}>
                  MONARCH EDITION
                </span>
              </div>

              <div className="my-auto py-[1.2cqw]">
                <div className="font-serif-lux italic text-rose-200/90 truncate" style={{ fontSize: '2.4cqw' }}>
                  {vcard.company}
                </div>
                <div
                  className="font-display-lux font-extrabold tracking-[0.06em] uppercase text-white leading-tight truncate mt-[0.3cqw]"
                  style={{ fontSize: '3.9cqw' }}
                >
                  {vcard.display_name}
                </div>
                <div
                  className="mt-[0.8cqw] tracking-[0.14em] uppercase text-[#f0bfa8] line-clamp-2 leading-[1.3]"
                  style={{ fontSize: '1.75cqw' }}
                >
                  {joinedTitles}
                </div>
              </div>

              <div className="flex flex-col gap-[0.8cqw] text-rose-100/90" style={{ fontSize: '2.15cqw' }}>
                {vcard.phone && (
                  <div className="flex items-center gap-[1.3cqw]">
                    <Phone className="w-[2.2cqw] h-[2.2cqw] text-rose-400 shrink-0" />
                    <span className="truncate">{vcard.phone}</span>
                  </div>
                )}
                {vcard.website && (
                  <div className="flex items-center gap-[1.3cqw]">
                    <Globe className="w-[2.2cqw] h-[2.2cqw] text-rose-400 shrink-0" />
                    <span className="truncate">{vcard.website}</span>
                  </div>
                )}
                {vcard.linkedin && (
                  <div className="flex items-center gap-[1.3cqw]">
                    <Linkedin className="w-[2.2cqw] h-[2.2cqw] text-rose-400 shrink-0" />
                    <span className="truncate">{vcard.linkedin}</span>
                  </div>
                )}
              </div>
            </div>

            <div
              className="absolute bottom-[7.5%] right-[6.2%] z-20 bg-white rounded-[9px] p-[1cqw] shadow-xl"
              style={{ width: '14.5%', aspectRatio: '1 / 1' }}
            >
              <QRCodeSVG value={qrValue} size={120} className="w-full h-full" bgColor="#ffffff" fgColor="#1a070c" />
            </div>
          </div>
        );
      }

      // ================================================================
      // TEMPLATE 5: PLATINUM FROSTED PRISM (Liquid Brushed Titanium Glass)
      // ================================================================
      return (
        <div
          className="relative w-full h-full rounded-[18px] overflow-hidden select-none text-slate-100 [container-type:inline-size]"
          style={{
            background: 'linear-gradient(135deg, #27303f 0%, #151a23 48%, #0b0e14 100%)',
            border: '1.5px solid rgba(226, 232, 240, 0.34)',
            boxShadow: '0 28px 60px rgba(0,0,0,0.72), inset 0 1px 0 rgba(255,255,255,0.32)',
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(115deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 34%, transparent 52%, rgba(212,175,55,0.08) 100%)',
            }}
          />

          <div className="absolute top-[8%] right-[4.8%] bottom-[8%] w-[32%] rounded-[14px] overflow-hidden border border-white/25 shadow-2xl bg-[#0e121a]">
            <img
              src={assetUrl(vcard.portrait_url || '/assets/kingwize-machine.jpg')}
              alt={vcard.display_name}
              crossOrigin="anonymous"
              className="w-full h-full object-cover object-top scale-[1.12] origin-top"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(15,19,26,0.06) 0%, transparent 45%, rgba(11,14,20,0.68) 84%, rgba(11,14,20,0.92) 100%)',
              }}
            />
          </div>

          <div className="relative z-10 h-full w-[62%] p-[5.5%] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-[1.5cqw]">
              <Emblem24K compact />
              <span
                className="px-[1.8cqw] py-[0.4cqw] rounded-full bg-white/10 border border-white/20 font-mono-lux tracking-[0.18em] uppercase text-slate-200"
                style={{ fontSize: '1.55cqw' }}
              >
                TITANIUM · 24K
              </span>
            </div>

            <div className="my-auto py-[1.2cqw]">
              <div
                className="font-display-lux font-bold tracking-[0.07em] uppercase text-white leading-tight truncate"
                style={{ fontSize: '3.6cqw' }}
              >
                {vcard.display_name}
              </div>
              <div
                className="tracking-[0.12em] uppercase text-slate-300 mt-[0.6cqw] line-clamp-2 leading-[1.3]"
                style={{ fontSize: '1.75cqw' }}
              >
                {joinedTitles}
              </div>
              <div
                className="font-mono-lux tracking-[0.15em] text-[#e5c158] mt-[0.8cqw] uppercase truncate"
                style={{ fontSize: '1.75cqw' }}
              >
                {vcard.company}
              </div>
            </div>

            <div className="flex items-end justify-between gap-[1.5cqw]">
              <div className="flex flex-col gap-[0.75cqw] text-slate-200 min-w-0 flex-1" style={{ fontSize: '2.05cqw' }}>
                {vcard.phone && (
                  <div className="flex items-center gap-[1.2cqw]">
                    <Phone className="w-[2.1cqw] h-[2.1cqw] text-slate-300 shrink-0" />
                    <span className="truncate">{vcard.phone}</span>
                  </div>
                )}
                {vcard.website && (
                  <div className="flex items-center gap-[1.2cqw]">
                    <Globe className="w-[2.1cqw] h-[2.1cqw] text-slate-300 shrink-0" />
                    <span className="truncate">{vcard.website}</span>
                  </div>
                )}
                {vcard.linkedin && (
                  <div className="flex items-center gap-[1.2cqw]">
                    <Linkedin className="w-[2.1cqw] h-[2.1cqw] text-slate-300 shrink-0" />
                    <span className="truncate">{vcard.linkedin}</span>
                  </div>
                )}
              </div>
              <div
                className="bg-white rounded-[8px] p-[0.9cqw] shadow-lg shrink-0"
                style={{ width: '13cqw', height: '13cqw' }}
              >
                <QRCodeSVG value={qrValue} size={96} className="w-full h-full" bgColor="#ffffff" fgColor="#0f172a" />
              </div>
            </div>
          </div>
        </div>
      );
    };

    // Back face of 3D Flippable Card
    const renderBackFace = () => (
      <div
        className="relative w-full h-full rounded-[18px] overflow-hidden select-none flex flex-col justify-between p-[5.5%] [container-type:inline-size]"
        style={{
          background:
            tpl === 'champagne-atelier'
              ? 'linear-gradient(145deg, #f9f4ea 0%, #e7dac2 100%)'
              : 'linear-gradient(145deg, #171512 0%, #0b0a08 100%)',
          border: '1.5px solid rgba(212, 175, 55, 0.48)',
          boxShadow: '0 28px 60px rgba(0,0,0,0.7)',
          color: tpl === 'champagne-atelier' ? '#1a1510' : '#f8f5ef',
        }}
      >
        <div className="flex items-center justify-between">
          <Emblem24K compact light={tpl === 'champagne-atelier'} />
          <div className="flex items-center gap-[1cqw] font-mono-lux uppercase tracking-[0.18em] opacity-75" style={{ fontSize: '1.8cqw' }}>
            <Sparkles className="w-[2.2cqw] h-[2.2cqw] text-[#d4af37]" />
            <span>VERIFIED 24K IDENTITY</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-[3cqw] my-auto">
          <div className="space-y-[1cqw] min-w-0 flex-1">
            <div className="font-mono-lux uppercase tracking-[0.2em] text-[#d4af37]" style={{ fontSize: '1.75cqw' }}>
              SCAN TO CONNECT INSTANTLY
            </div>
            <div className="font-display-lux font-bold tracking-wider truncate" style={{ fontSize: '3.4cqw' }}>
              {vcard.display_name}
            </div>
            {vcard.email_public && (
              <div className="flex items-center gap-[1.2cqw] opacity-80 truncate" style={{ fontSize: '2.1cqw' }}>
                <Mail className="w-[2.3cqw] h-[2.3cqw] text-[#d4af37] shrink-0" />
                <span className="truncate">{vcard.email_public}</span>
              </div>
            )}
            {vcard.location && (
              <div className="flex items-center gap-[1.2cqw] opacity-75 truncate" style={{ fontSize: '2.1cqw' }}>
                <MapPin className="w-[2.3cqw] h-[2.3cqw] text-[#d4af37] shrink-0" />
                <span className="truncate">{vcard.location}</span>
              </div>
            )}
            {vcard.walkie_enabled && (
              <div
                className="inline-flex items-center gap-[1cqw] mt-[0.5cqw] px-[1.8cqw] py-[0.5cqw] rounded-full bg-[#d4af37]/15 border border-[#d4af37]/40 font-mono-lux text-[#d4af37]"
                style={{ fontSize: '1.75cqw' }}
              >
                <Radio className="w-[2cqw] h-[2cqw]" />
                <span>PTT {vcard.walkie_channel_code || 'LIVE'}</span>
              </div>
            )}
          </div>

          <div
            className="bg-white rounded-[12px] p-[1.5cqw] shadow-2xl shrink-0"
            style={{ width: '21cqw', height: '21cqw' }}
          >
            <QRCodeSVG value={qrValue} size={140} className="w-full h-full" bgColor="#ffffff" fgColor="#0a0908" />
          </div>
        </div>

        <div
          className="flex items-center justify-between font-mono-lux uppercase tracking-[0.16em] opacity-65 pt-[1.8cqw] border-t border-[#d4af37]/20"
          style={{ fontSize: '1.7cqw' }}
        >
          <span>24K BIZ CARD • PRIVATE NETWORK</span>
          <span>{referralCode ? `REF: ${referralCode}` : 'TAP TO FLIP'}</span>
        </div>
      </div>
    );

    return (
      <div
        className={`perspective-1600 w-full ${flippable ? 'cursor-pointer' : ''} ${className}`}
        style={{ aspectRatio: '1.586 / 1' }}
        onClick={handleToggleFlip}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <div
          className="relative w-full h-full preserve-3d transition-transform duration-700 ease-out"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${isFlipped ? 180 + tilt.ry : tilt.ry}deg)`,
          }}
        >
          <div ref={ref} className="absolute inset-0 backface-hidden">
            {renderFrontFace()}
          </div>
          <div className="absolute inset-0 backface-hidden rotate-y-180">
            {renderBackFace()}
          </div>
        </div>
      </div>
    );
  }
);

LuxuryVCard.displayName = 'LuxuryVCard';
