'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, RotateCcw, Smartphone, AlertTriangle } from 'lucide-react';

const MSG = 'lucira-scratch-preview';

export const PREVIEW_STEPS = [
  { value: 'phone', label: 'Locked' },
  { value: 'otp', label: 'OTP' },
  { value: 'details', label: 'Details' },
  { value: 'verified', label: 'Scratch' },
  { value: 'won', label: 'Won' },
  { value: 'existing', label: 'Already won' },
];

export function storefrontUrl() {
  if (typeof window === 'undefined') return '';
  if (/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) return 'http://localhost:3000';
  return (process.env.NEXT_PUBLIC_STOREFRONT_URL || 'https://www.lucirajewelry.com').replace(/\/$/, '');
}

/** Resolve storefront-relative paths (e.g. themes saved before template art moved to the Shopify CDN). */
export function assetUrl(src) {
  if (!src) return '';
  return src.startsWith('/') ? `${storefrontUrl()}${src}` : src;
}

/**
 * Live phone preview: embeds the storefront's /scratch-card-preview route,
 * which runs the real popup component in demo mode, and streams the draft
 * theme into it with postMessage — what you see here is exactly what ships.
 */
export default function PhonePreview({ theme, prizes, savedThemeIds = [] }) {
  const frameRef = useRef(null);
  const [base, setBase] = useState('');
  const [ready, setReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [step, setStep] = useState('phone');

  useEffect(() => {
    setBase(storefrontUrl()); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    const onMsg = (e) => {
      if (e.data?.type === `${MSG}-ready` && e.source === frameRef.current?.contentWindow) {
        setReady(true);
        setTimedOut(false);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    if (ready || !base) return;
    const t = setTimeout(() => setTimedOut(true), 10000);
    return () => clearTimeout(t);
  }, [ready, base]);

  // Debounced live theme stream.
  useEffect(() => {
    if (!ready || !theme) return;
    const t = setTimeout(() => {
      frameRef.current?.contentWindow?.postMessage({ type: MSG, theme, prizes }, '*');
    }, 120);
    return () => clearTimeout(t);
  }, [ready, theme, prizes]);

  const go = (s) => {
    const n = Date.now();
    setStep(s);
    frameRef.current?.contentWindow?.postMessage({ type: MSG, theme, prizes, step: s, nonce: n }, '*');
  };

  const isSaved = theme && savedThemeIds.includes(theme.id);
  const liveUrl = base && theme ? `${base}/?scratch_preview=1&signup_variant=scratch_card&scratch_theme=${encodeURIComponent(theme.id)}` : '';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <Smartphone size={16} /> Live preview
        </div>
        <button
          type="button"
          onClick={() => go(step)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-ink-soft hover:text-ink"
          title="Restart this step"
        >
          <RotateCcw size={13} /> Replay
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PREVIEW_STEPS.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => go(s.value)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
              step === s.value ? 'bg-[#5A413F] text-white border-[#5A413F]' : 'bg-panel text-ink-soft border-hairline-soft hover:border-zinc-400'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="mx-auto w-[300px] rounded-[40px] border-[10px] border-zinc-900 bg-zinc-900 shadow-xl overflow-hidden">
        <div className="relative w-[280px] h-[580px] overflow-hidden rounded-[30px] bg-[#f4f1ee]">
          {base && (
            <iframe
              ref={frameRef}
              key={base}
              title="Scratch card preview"
              src={`${base}/scratch-card-preview`}
              className="absolute left-0 top-0 border-0 origin-top-left"
              style={{ width: 375, height: 776, transform: 'scale(0.7467)' }}
            />
          )}
          {!ready && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center bg-[#f4f1ee]">
              {timedOut ? (
                <>
                  <AlertTriangle size={22} className="text-amber-600" />
                  <p className="text-xs font-semibold text-ink">Preview unavailable</p>
                  <p className="text-[11px] text-ink-muted">
                    {base}/scratch-card-preview didn&apos;t respond. The storefront needs the s-1711-signup build running (locally on port 3000) for the live preview.
                  </p>
                </>
              ) : (
                <p className="text-xs text-ink-muted">Loading storefront preview…</p>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="text-[11px] text-ink-muted text-center">
        Demo mode — any 4-digit OTP works; a number ending in 0000 previews the &ldquo;already won&rdquo; flow.
      </p>
      {liveUrl && (
        <a
          href={isSaved ? liveUrl : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!isSaved}
          className={`flex items-center justify-center gap-1.5 w-full py-2 text-xs font-semibold rounded-[8px] border ${
            isSaved ? 'text-ink border-hairline-soft bg-panel hover:bg-field' : 'text-ink-muted border-dashed border-hairline-soft cursor-not-allowed'
          }`}
          title={isSaved ? 'Opens the real site on a phone-sized window with this saved theme' : 'Save first — the storefront can only show saved themes'}
        >
          <ExternalLink size={13} /> {isSaved ? 'Test on storefront (saved version)' : 'Save to test on storefront'}
        </a>
      )}
    </div>
  );
}
