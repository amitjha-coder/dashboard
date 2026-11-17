'use client';

import { useRef, useState } from 'react';
import { Loader2, Plus, Upload, X, Image as ImageIcon } from 'lucide-react';
import { toast } from 'react-toastify';
import { uploadToShopify } from '@/lib/utils';
import { assetUrl } from './_preview';

export const inputCls =
  'w-full h-9 px-3 bg-panel-alt border border-hairline-soft rounded-[8px] text-sm text-ink focus:outline-none focus:ring-2 focus:ring-black/80';

export function Card({ title, description, children, right }) {
  return (
    <section className="bg-panel border border-hairline-soft rounded-[10px] p-5 shadow-sm">
      {(title || right) && (
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            {title && <h3 className="font-bold text-[15px] text-ink">{title}</h3>}
            {description && <p className="text-xs text-ink-muted mt-0.5">{description}</p>}
          </div>
          {right}
        </div>
      )}
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-ink-muted mt-1">{hint}</span>}
    </label>
  );
}

export function TextField({ label, hint, value, onChange, placeholder, multiline = false, maxLength = 300 }) {
  return (
    <Field label={label} hint={hint}>
      {multiline ? (
        <textarea
          className={`${inputCls} h-auto py-2 min-h-[64px]`}
          value={value ?? ''}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input className={inputCls} value={value ?? ''} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  );
}

const HEX6 = /^#[0-9a-f]{6}$/i;

export function ColorField({ label, value, onChange, hint }) {
  const [text, setText] = useState(value || '');
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    setText(value || '');
  }
  const pickerValue = HEX6.test(String(value).slice(0, 7)) ? String(value).slice(0, 7) : '#000000';
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={pickerValue}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-[8px] border border-hairline-soft bg-panel-alt p-1"
        />
        <input
          className={`${inputCls} font-mono`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#[0-9a-f]{3,8}$/i.test(e.target.value.trim())) onChange(e.target.value.trim());
          }}
        />
      </div>
    </Field>
  );
}

export function Slider({ label, value, onChange, min, max, step = 1, suffix = '', hint }) {
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value ?? min}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 accent-[#5A413F]"
        />
        <span className="w-16 text-right text-sm font-semibold text-ink tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
    </Field>
  );
}

export function Toggle({ label, checked, onChange, hint }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{label}</p>
        {hint && <p className="text-[11px] text-ink-muted mt-0.5">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!!checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-zinc-300'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

export function Segmented({ label, value, options, onChange }) {
  return (
    <Field label={label}>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              value === o.value ? 'bg-[#5A413F] text-white border-[#5A413F]' : 'bg-panel-alt text-ink-soft border-hairline-soft hover:border-zinc-400'
            }`}
          >
            {o.icon ? `${o.icon} ` : ''}
            {o.label}
          </button>
        ))}
      </div>
    </Field>
  );
}

export function ColorList({ label, colors = [], onChange, max = 8 }) {
  return (
    <Field label={label}>
      <div className="flex flex-wrap items-center gap-2">
        {colors.map((c, i) => (
          <div key={i} className="relative group">
            <input
              type="color"
              value={HEX6.test(String(c).slice(0, 7)) ? String(c).slice(0, 7) : '#ffffff'}
              onChange={(e) => onChange(colors.map((x, j) => (j === i ? e.target.value : x)))}
              className="h-9 w-9 cursor-pointer rounded-full border border-hairline-soft p-0.5 bg-panel-alt"
              title={c}
            />
            {colors.length > 1 && (
              <button
                type="button"
                onClick={() => onChange(colors.filter((_, j) => j !== i))}
                className="absolute -top-1.5 -right-1.5 hidden group-hover:flex h-4 w-4 items-center justify-center rounded-full bg-zinc-800 text-white"
                aria-label="Remove colour"
              >
                <X size={10} />
              </button>
            )}
          </div>
        ))}
        {colors.length < max && (
          <button
            type="button"
            onClick={() => onChange([...colors, '#ffffff'])}
            className="h-9 w-9 flex items-center justify-center rounded-full border-2 border-dashed border-hairline text-ink-muted hover:border-zinc-400"
            aria-label="Add colour"
          >
            <Plus size={14} />
          </button>
        )}
      </div>
    </Field>
  );
}

export function ImageField({ label, value, onChange, hint, aspect = 'aspect-square', allowClear = true, checker = false }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image file');
    try {
      setUploading(true);
      const url = await uploadToShopify(file);
      onChange(url);
      toast.success('Uploaded to Shopify CDN');
    } catch (err) {
      toast.error('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Field label={label} hint={hint}>
      <div className="flex gap-3">
        <div
          className={`relative w-24 ${aspect} shrink-0 overflow-hidden rounded-[8px] border border-hairline-soft flex items-center justify-center ${
            checker ? 'bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#fafafa_0%_50%)] bg-[length:14px_14px]' : 'bg-panel-alt'
          }`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetUrl(value)} alt="" className="w-full h-full object-contain" />
          ) : (
            <ImageIcon size={20} className="text-ink-muted" />
          )}
          {uploading && (
            <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
              <Loader2 size={18} className="animate-spin" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <input className={`${inputCls} text-xs`} value={value || ''} placeholder="https://cdn.shopify.com/…" onChange={(e) => onChange(e.target.value.trim())} />
          {/\/scratch-theme-[a-z-]+-cover\.svg/.test(value || '') && <p className="text-[10px] text-ink-muted">Built-in template artwork — upload your own to replace it.</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#5A413F] rounded-[8px] hover:bg-[#463230] disabled:opacity-50"
            >
              <Upload size={13} /> {uploading ? 'Uploading…' : 'Upload'}
            </button>
            {allowClear && value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-ink-soft bg-field rounded-[8px] hover:bg-zinc-200"
              >
                <X size={13} /> Remove
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
        </div>
      </div>
    </Field>
  );
}
