'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, RotateCcw, Smartphone, Monitor, AlertTriangle, Maximize2, X } from 'lucide-react';

const MSG = 'lucira-scratch-preview';
// Virtual desktop window the preview iframe renders at, then scales down.
const DESK_W = 1440;
const DESK_H = 900;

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
 * Live preview: embeds the storefront's /scratch-card-preview route, which
 * runs the real popup component in demo mode, and streams the draft theme
 * (and draft desktop settings) into it with postMessage — what you see here
 * is exactly what ships. Phone or desktop layout; desktop can be expanded.
 */
export default function PhonePreview({
  theme,
  prizes,
  desktop,
  savedThemeIds = [],
  savedDesktopEnabled = false,
  device: deviceProp, // optional: controlled by the Studio's Mobile/Desktop styling switch
  onDeviceChange,
  onMetrics, // desktop fit report from the iframe (see PreviewClient)
}) {
  const frameRef = useRef(null);
  const [base, setBase] = useState('');
  const [ready, setReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [step, setStep] = useState('phone');
  const [deviceState, setDeviceState] = useState('mobile');
  const onMetricsRef = useRef(onMetrics);
  useEffect(() => {
    onMetricsRef.current = onMetrics;
  });
  const device = deviceProp || deviceState;
  const [expandedRaw, setExpanded] = useState(false);
  const expanded = expandedRaw && device === 'desktop'; // phone view never shows the expanded overlay
  const [expandedScale, setExpandedScale] = useState(0.6);
  // Bumped on every "ready" from the iframe: it reloads when the expanded
  // view is portaled to <body>, and must then get the full state again.
  const [frameTick, setFrameTick] = useState(0);
  const latest = useRef({});
  useEffect(() => {
    latest.current = { theme, prizes, desktop, step, device };
  });

  useEffect(() => {
    setBase(storefrontUrl()); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  useEffect(() => {
    const onMsg = (e) => {
      if (e.data?.type === `${MSG}-metrics` && e.source === frameRef.current?.contentWindow) {
        onMetricsRef.current?.(e.data);
        return;
      }
      if (e.data?.type === `${MSG}-ready` && e.source === frameRef.current?.contentWindow) {
        setReady(true);
        setTimedOut(false);
        setFrameTick((t) => t + 1);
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

  useEffect(() => {
    if (!frameTick) return;
    const { theme: th, prizes: pz, desktop: dk, step: st, device: dv } = latest.current;
    if (!th) return;
    frameRef.current?.contentWindow?.postMessage({ type: MSG, theme: th, prizes: pz, desktop: dk, step: st, layout: dv, nonce: frameTick }, '*');
  }, [frameTick]);

  // Debounced live theme stream.
  useEffect(() => {
    if (!ready || !theme) return;
    const t = setTimeout(() => {
      frameRef.current?.contentWindow?.postMessage({ type: MSG, theme, prizes, desktop }, '*');
    }, 120);
    return () => clearTimeout(t);
  }, [ready, theme, prizes, desktop]);

  useEffect(() => {
    if (!expanded) return;
    const fit = () => setExpandedScale(Math.min((window.innerWidth * 0.92) / DESK_W, (window.innerHeight * 0.82) / DESK_H, 1));
    fit();
    const onKey = (e) => e.key === 'Escape' && setExpanded(false);
    window.addEventListener('resize', fit);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', fit);
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const nonceRef = useRef(0);
  const post = (s, layout) => {
    nonceRef.current += 1;
    frameRef.current?.contentWindow?.postMessage({ type: MSG, theme, prizes, desktop, step: s, layout, nonce: nonceRef.current }, '*');
  };

  const go = (s) => {
    setStep(s);
    post(s, device);
  };

  const switchDevice = (d) => {
    setDeviceState(d);
    onDeviceChange?.(d);
  };

  // Restart the frame in the new layout whenever the device changes (from the
  // buttons here or the Studio's styling switch).
  const postedDevice = useRef(device);
  useEffect(() => {
    if (postedDevice.current === device) return;
    postedDevice.current = device;
    const { theme: th, prizes: pz, desktop: dk, step: st } = latest.current;
    nonceRef.current += 1;
    frameRef.current?.contentWindow?.postMessage({ type: MSG, theme: th, prizes: pz, desktop: dk, step: st, layout: device, nonce: nonceRef.current }, '*');
  }, [device]);

  const isDesktop = device === 'desktop';
  const isSaved = theme && savedThemeIds.includes(theme.id);
  // signup_variant=scratch_card forces the scratch card on desktop too, even while the desktop switch is off.
  const liveUrl =
    base && theme ? `${base}/?scratch_preview=1&signup_variant=scratch_card&scratch_theme=${encodeURIComponent(theme.id)}` : '';
  const thumbScale = 280 / DESK_W;
  const scale = expanded ? expandedScale : thumbScale;
  const frameStyle = isDesktop
    ? { width: DESK_W, height: DESK_H, transform: `scale(${scale})` }
    : { width: 375, height: 776, transform: 'scale(0.7467)' };

  const iframe = base && (
    <iframe
      ref={frameRef}
      key={base}
      title="Scratch card preview"
      src={`${base}/scratch-card-preview`}
      className="absolute left-0 top-0 border-0 origin-top-left"
      style={frameStyle}
    />
  );

  const loadingOverlay = !ready && (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center bg-[#f4f1ee]">
      {timedOut ? (
        <>
          <AlertTriangle size={22} className="text-amber-600" />
          <p className="text-xs font-semibold text-ink">Preview unavailable</p>
          <p className="text-[11px] text-ink-muted">
            {base}/scratch-card-preview didn&apos;t respond. The storefront needs the s-2311-signup build running (locally on port 3000) for the live preview.
          </p>
        </>
      ) : (
        <p className="text-xs text-ink-muted">Loading storefront preview…</p>
      )}
    </div>
  );

  // The iframe stays in the same spot of the tree for both devices and both
  // desktop sizes, so switching only restyles wrappers and never reloads it.
  const frameBox = isDesktop
    ? {
        className: 'relative mx-auto overflow-hidden rounded-[8px] border-[6px] border-zinc-900 bg-[#f4f1ee] shadow-xl',
        style: { width: DESK_W * scale + 12, height: DESK_H * scale + 12 },
      }
    : {
        className: 'relative mx-auto overflow-hidden rounded-[40px] border-[10px] border-zinc-900 bg-[#f4f1ee] shadow-xl',
        style: { width: 300, height: 600 },
      };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          {isDesktop ? <Monitor size={16} /> : <Smartphone size={16} />} Live preview
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full bg-field p-0.5">
            {[
              { value: 'mobile', label: 'Phone', icon: Smartphone },
              { value: 'desktop', label: 'Desktop', icon: Monitor },
            ].map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => switchDevice(value)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  device === value ? 'bg-panel text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon size={12} /> {label}
              </button>
            ))}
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

      {expanded ? (
        <>
          <div className="flex h-[120px] items-center justify-center rounded-[8px] border border-dashed border-hairline-soft text-[11px] text-ink-muted">
            Showing the expanded desktop preview
          </div>
          {/* Portaled so the dashboard's fixed sidebar can't sit on top of it (the iframe reloads and re-syncs). */}
          {createPortal(
            <div className="fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-3 bg-black/70" onClick={() => setExpanded(false)}>
              <div className="flex items-center gap-3 text-xs font-semibold text-white" onClick={(e) => e.stopPropagation()}>
                Desktop preview ({DESK_W}×{DESK_H})
                <button type="button" onClick={() => setExpanded(false)} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">
                  <X size={13} /> Close
                </button>
              </div>
              <div className={frameBox.className} style={frameBox.style} onClick={(e) => e.stopPropagation()}>
                {iframe}
              </div>
            </div>,
            document.body
          )}
        </>
      ) : (
        <div className={frameBox.className} style={frameBox.style}>
          {iframe}
          {loadingOverlay}
        </div>
      )}

      {isDesktop && !expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-hairline-soft bg-panel py-2 text-xs font-semibold text-ink hover:bg-field"
        >
          <Maximize2 size={13} /> Expand desktop preview
        </button>
      )}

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
          title={
            isSaved
              ? isDesktop
                ? 'Opens the real site with this saved theme — use a desktop-sized window'
                : 'Opens the real site on a phone-sized window with this saved theme'
              : 'Save first — the storefront can only show saved themes'
          }
        >
          <ExternalLink size={13} /> {isSaved ? 'Test on storefront (saved version)' : 'Save to test on storefront'}
        </a>
      )}
      {isDesktop && !savedDesktopEnabled && (
        <p className="text-[11px] text-amber-700 text-center">
          The desktop scratch card is off (saved setting), so desktop shoppers see the spin wheel. Turn it on under Visibility &amp; trigger.
        </p>
      )}
    </div>
  );
}
