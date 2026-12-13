import React, { useEffect, useState } from 'react';
import { X, ArrowLeft, CheckCircle2, Sparkles, ShieldCheck, ChevronRight } from 'lucide-react';
import { pipe } from '../../lib/openfunnel/piping.js';
import type { LuxuryTemplateMeta, SmartFunnelConfig } from '../../types';

interface SmartFunnelModalProps {
  open: boolean;
  onClose: () => void;
  slug: string;
  ownerName: string;
  funnel: SmartFunnelConfig;
  template: LuxuryTemplateMeta;
  isPreview?: boolean;
}

export function SmartFunnelModal({
  open,
  onClose,
  slug,
  ownerName,
  funnel,
  template,
  isPreview = false,
}: SmartFunnelModalProps) {
  const steps: any[] = funnel?.funnel_json?.steps || [];
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [formValues, setFormValues] = useState<Record<string, string>>({ name: '', email: '', phone: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setStepIdx(0);
      setAnswers({});
      setFormValues({ name: '', email: '', phone: '' });
      setError('');
      if (!isPreview) {
        fetch(`/api/public/${encodeURIComponent(slug)}/funnel/event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'open', stepId: steps[0]?.id || 'start' }),
        }).catch(() => {});
      }
    }
  }, [open, slug, isPreview]);

  if (!open || steps.length === 0) return null;

  const currentStep = steps[Math.min(stepIdx, steps.length - 1)];
  const totalInteractive = Math.max(1, steps.filter((s) => s.type !== 'success').length);
  const progressPct = currentStep.type === 'success'
    ? 100
    : Math.round(((stepIdx + 1) / totalInteractive) * 100);

  const renderPiped = (txt?: string) => {
    if (!txt) return '';
    try {
      return pipe(txt, { lead: { ...formValues, name: formValues.name || 'VIP Guest' }, answers });
    } catch {
      return txt.replace(/\{\{name\}\}/g, formValues.name || 'VIP Guest');
    }
  };

  const emitStepEvent = (nextStepId: string) => {
    if (isPreview) return;
    fetch(`/api/public/${encodeURIComponent(slug)}/funnel/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'step', stepId: nextStepId }),
    }).catch(() => {});
  };

  const handleChooseOption = (opt: any) => {
    const nextAnswers = { ...answers, [currentStep.id]: opt.label || opt.id };
    setAnswers(nextAnswers);
    if (opt.next) {
      const targetIdx = steps.findIndex((s) => s.id === opt.next);
      if (targetIdx >= 0) {
        setStepIdx(targetIdx);
        emitStepEvent(opt.next);
        return;
      }
    }
    const nextIdx = Math.min(stepIdx + 1, steps.length - 1);
    setStepIdx(nextIdx);
    emitStepEvent(steps[nextIdx]?.id || 'next');
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const fields: any[] = currentStep.fields || [];
    for (const f of fields) {
      const key = f.name || f.id;
      if (f.required && !String(formValues[key] || '').trim()) {
        setError(`Please fill in ${f.label || key}.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (!isPreview) {
        const params = new URLSearchParams(window.location.search);
        const res = await fetch(`/api/public/${encodeURIComponent(slug)}/funnel/lead`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            funnelSlug: funnel.funnel_json?.slug || `${slug}-vip-funnel`,
            fields: formValues,
            answers,
            utm: {
              utm_source: params.get('utm_source') || '24k_profile',
              utm_campaign: params.get('utm_campaign') || '',
              ref: params.get('ref') || '',
            },
          }),
        });
        if (!res.ok) throw new Error('Unable to submit right now.');
      }
      const successIdx = steps.findIndex((s) => s.type === 'success');
      setStepIdx(successIdx >= 0 ? successIdx : Math.min(stepIdx + 1, steps.length - 1));
    } catch (err: any) {
      setError(err.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const isLight = Boolean(template.isLight);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-lg rounded-[28px] overflow-hidden shadow-2xl border transition-all"
        style={{
          background: isLight
            ? 'linear-gradient(155deg, #fdfbf6 0%, #f1e9d9 100%)'
            : 'linear-gradient(155deg, rgba(22,20,17,0.96) 0%, rgba(11,10,8,0.98) 100%)',
          borderColor: template.glassBorder,
          color: template.textPrimary,
        }}
      >
        {/* Top Progress Hairline */}
        <div className="h-1 w-full bg-white/10">
          <div
            className="h-full transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%`, background: template.accent }}
          />
        </div>

        {/* Modal Top Controls */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <div className="flex items-center gap-2">
            {stepIdx > 0 && currentStep.type !== 'success' ? (
              <button
                type="button"
                onClick={() => setStepIdx(Math.max(0, stepIdx - 1))}
                className="p-1.5 rounded-full hover:bg-white/10 transition"
                aria-label="Back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <Sparkles className="w-4 h-4" style={{ color: template.accent }} />
            )}
            <span className="text-[10px] font-mono-lux uppercase tracking-[0.22em] opacity-75">
              {currentStep.eyebrow || `OPENFUNNEL • ${ownerName.toUpperCase()}`}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 transition opacity-70 hover:opacity-100"
            aria-label="Close quiz"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Body */}
        <div className="px-6 pb-7 pt-2 max-h-[78vh] overflow-y-auto">
          {currentStep.type === 'success' ? (
            <div className="text-center py-6 space-y-4">
              <div
                className="w-16 h-16 rounded-full mx-auto flex items-center justify-center border"
                style={{
                  background: `${template.accent}22`,
                  borderColor: `${template.accent}66`,
                  color: template.accent,
                }}
              >
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-display-lux font-bold">
                {renderPiped(currentStep.headline)}
              </h3>
              <p className="text-sm opacity-75 max-w-sm mx-auto leading-relaxed">
                {renderPiped(currentStep.subtext)}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-3 px-7 py-3 rounded-full font-semibold text-sm transition hover:scale-[1.02]"
                style={{
                  background: template.accent,
                  color: isLight ? '#fff' : '#0a0908',
                }}
              >
                {currentStep.cta?.label || 'Return to Profile'}
              </button>
            </div>
          ) : currentStep.type === 'form' ? (
            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div>
                <h3 className="text-2xl font-display-lux font-bold leading-snug">
                  {renderPiped(currentStep.headline)}
                </h3>
                {currentStep.subtext && (
                  <p className="text-sm opacity-70 mt-1.5">{renderPiped(currentStep.subtext)}</p>
                )}
              </div>

              <div className="space-y-3 pt-1">
                {(currentStep.fields || []).map((field: any) => {
                  const key = field.name || field.id;
                  return (
                    <div key={key} className="space-y-1">
                      <label className="text-xs font-medium uppercase tracking-wider opacity-75">
                        {field.label} {field.required && <span style={{ color: template.accent }}>*</span>}
                      </label>
                      <input
                        type={field.type || 'text'}
                        required={Boolean(field.required)}
                        placeholder={field.placeholder || ''}
                        value={formValues[key] || ''}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, [key]: e.target.value }))}
                        className={`w-full rounded-xl px-4 py-3 text-sm outline-none border transition ${
                          isLight
                            ? 'bg-white border-stone-300 text-stone-900 focus:border-amber-600'
                            : 'bg-white/[0.05] border-white/15 text-white placeholder:text-white/35 focus:border-[#d4af37]'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              {error && <div className="text-xs text-rose-400 font-medium">{error}</div>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl font-semibold text-sm tracking-wide transition hover:brightness-110 disabled:opacity-50"
                style={{
                  background: `linear-gradient(135deg, #f5e4aa 0%, ${template.accent} 60%, #9b7016 100%)`,
                  color: '#0a0908',
                }}
              >
                {submitting ? 'Dispatching to Executive Desk...' : (currentStep.submitLabel || 'Submit Inquiry →')}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] opacity-60 pt-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Powered by OpenFunnel Native Engine • Encrypted Private Intake</span>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-2xl font-display-lux font-bold leading-snug">
                  {renderPiped(currentStep.headline)}
                </h3>
                {currentStep.subtext && (
                  <p className="text-sm opacity-70 mt-1.5">{renderPiped(currentStep.subtext)}</p>
                )}
              </div>

              <div className="space-y-2.5 pt-2">
                {(currentStep.options || []).map((opt: any) => (
                  <button
                    key={opt.id || opt.label}
                    type="button"
                    onClick={() => handleChooseOption(opt)}
                    className={`w-full group flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-all duration-200 hover:scale-[1.01] ${
                      isLight
                        ? 'bg-white/80 hover:bg-white border-amber-900/15 hover:border-amber-600/60'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 hover:border-[#d4af37]/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {opt.icon && <span className="text-xl shrink-0">{opt.icon}</span>}
                      <div className="min-w-0">
                        <div className="font-medium text-sm sm:text-[15px] leading-snug">{opt.label}</div>
                        {opt.badge && (
                          <span
                            className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-mono-lux uppercase tracking-wider"
                            style={{ background: `${template.accent}22`, color: template.accent }}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
