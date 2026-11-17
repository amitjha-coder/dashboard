'use client';

import { useEffect, useState } from 'react';
import { X, CalendarClock, Plus, Paintbrush } from 'lucide-react';
import { PRESETS, mergeDeep } from './_presets';
import { assetUrl } from './_preview';

const fmtDay = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const FONT = {
  script: "'Brush Script MT', 'Segoe Script', cursive",
  serif: "Georgia, 'Times New Roman', serif",
  sans: 'inherit',
};

/** Small static mock of the card: badge + cover, for the gallery tiles. */
function TemplateThumb({ theme }) {
  const b = theme.badge || {};
  const coverSrc = assetUrl(theme.cover?.image);
  return (
    <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-[10px]" style={{ background: theme.backdrop?.color || '#1f1f1f' }}>
      <div
        className="relative mt-6 h-24 w-24 overflow-hidden"
        style={{
          borderRadius: (theme.cover?.radius ?? 12) * 0.6,
          border: `2px solid ${theme.cover?.borderColor || '#fff'}`,
          background: theme.cover?.fillColor,
          boxShadow: `0 0 22px 4px ${theme.effects?.glow?.color || '#f5c76a'}55`,
        }}
      >
        {coverSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverSrc} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      {b.mode === 'image' && b.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetUrl(b.image)} alt="" className="absolute left-1/2 top-2 h-12 -translate-x-1/2 object-contain" />
      )}
      {b.mode === 'text' && (
        <div className="absolute left-1/2 top-2 -translate-x-1/2 flex flex-col items-center">
          {b.icon && <span className="text-sm leading-none">{b.icon}</span>}
          <span
            className={`mt-0.5 whitespace-nowrap px-2 py-0.5 text-[11px] leading-tight ${b.style === 'pill' ? 'rounded-md' : ''}`}
            style={{
              fontFamily: FONT[b.font] || FONT.script,
              fontWeight: b.font === 'sans' ? 800 : 600,
              color: b.textColor,
              background: b.style === 'plain' ? 'transparent' : b.bgColor,
              textShadow: b.style === 'plain' ? '0 1px 6px rgba(0,0,0,.6)' : 'none',
            }}
          >
            {b.text}
          </span>
        </div>
      )}
    </div>
  );
}

export default function TemplateGallery({ open, onClose, defaults, currentTheme, onCreate, onApply }) {
  const [withDates, setWithDates] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !defaults) return null;
  const now = Date.now();

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 p-4 md:p-10" onClick={onClose}>
      <div className="w-full max-w-6xl rounded-[14px] bg-panel p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-ink">Festival templates</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Pre-designed looks: artwork, badge, colours, animations and copy. Pick one, then change anything you like — upload your own creatives any time.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <input type="checkbox" className="h-4 w-4 accent-[#5A413F]" checked={withDates} onChange={(e) => setWithDates(e.target.checked)} />
              Schedule new themes on suggested dates
            </label>
            <button type="button" onClick={onClose} className="rounded-full p-2 text-ink-soft hover:bg-field" aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {PRESETS.map((p) => {
            const theme = mergeDeep(defaults, p.theme);
            const win = p.dates ? p.dates(now) : null;
            return (
              <div key={p.key} className="flex flex-col rounded-[12px] border border-hairline-soft bg-panel-alt p-3">
                <TemplateThumb theme={theme} />
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-lg leading-none">{p.emoji}</span>
                  <h3 className="flex-1 text-sm font-bold text-ink">{p.name}</h3>
                  <span className="flex">
                    {p.swatch.map((c) => (
                      <span key={c} className="-ml-1 h-4 w-4 rounded-full border border-white" style={{ background: c }} />
                    ))}
                  </span>
                </div>
                <p className="mt-1 flex-1 text-[11px] leading-snug text-ink-muted">{p.description}</p>
                <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-ink-soft">
                  <CalendarClock size={12} />
                  {win ? `${fmtDay(win.startAt)} → ${fmtDay(new Date(new Date(win.endAt).getTime() - 1).toISOString())}` : 'Dates vary — set in Schedule'}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onCreate(p, withDates)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-[8px] bg-[#5A413F] px-2 py-1.5 text-xs font-semibold text-white hover:bg-[#463230]"
                  >
                    <Plus size={13} /> New theme
                  </button>
                  {currentTheme && (
                    <button
                      type="button"
                      onClick={() => onApply(p)}
                      title={`Restyle “${currentTheme.name}” with this template (keeps its name and schedule)`}
                      className="inline-flex items-center justify-center gap-1 rounded-[8px] bg-field px-2 py-1.5 text-xs font-semibold text-ink-soft hover:bg-zinc-200"
                    >
                      <Paintbrush size={13} /> Apply
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
