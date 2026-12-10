'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wand2, Save, Loader2, Plus, Copy, Trash2, Star, CalendarClock, Power, History, Gift, Palette,
  Sparkles, Type, Clock, Undo2, AlertTriangle, CheckCircle2, Layers, MousePointerClick, LayoutTemplate, Smartphone, Monitor,
} from 'lucide-react';
import { toast } from 'react-toastify';
import PageHeader, { StatusPill } from '@/components/common/PageHeader';
import { buildThemeFromPreset, applyPresetToTheme, mergeDeep } from './_presets';
import { Card, ColorField, ColorList, Field, ImageField, Segmented, Slider, TextField, Toggle, inputCls } from './_fields';
import PhonePreview, { assetUrl } from './_preview';
import TemplateGallery from './_gallery';

// On a local dashboard, talk to the local backend (same rule as lib/api.js) so
// the Studio works against the branch you're running; deployed, use the env URL.
const IS_LOCAL = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
const BASE_URL = IS_LOCAL ? 'http://127.0.0.1:8080' : process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8080';
const API = `${BASE_URL}/api/settings/signup-scratch-card`;

const AMBIENT = [
  { value: 'fireworks', label: 'Fireworks', icon: '🎆' },
  { value: 'snow', label: 'Snow', icon: '❄️' },
  { value: 'hearts', label: 'Hearts', icon: '💖' },
  { value: 'petals', label: 'Petals', icon: '🌸' },
  { value: 'sparkles', label: 'Sparkles', icon: '✨' },
  { value: 'confetti', label: 'Confetti rain', icon: '🎊' },
  { value: 'none', label: 'None', icon: '⦸' },
];
const ENTRANCES = [
  { value: 'spring', label: 'Spring' },
  { value: 'fade', label: 'Fade' },
  { value: 'zoom', label: 'Zoom pop' },
  { value: 'drop', label: 'Drop in' },
  { value: 'flip', label: '3D flip' },
];

// Mirrors DEFAULT_DESKTOP in lucira-backend/lib/scratchCardConfig.js (used
// until a backend with desktop support has filled config.desktop in).
const DEFAULT_DESKTOP = {
  enabled: false,
  width: 730,
  delaySeconds: 15,
  pdpDelaySeconds: 10,
  frequency: 'session',
};

// "Use recommended layout": the Figma desktop layout every theme starts from.
const RECOMMENDED_DESKTOP_WIDTH = 730;
const RECOMMENDED_DESKTOP_BADGE = { widthPct: 57, deskAlign: 'center', deskSpaceTop: 0, deskSpaceBottom: 0 };

// Mirrors DEFAULT_DESKTOP_OVERRIDES in lucira-backend/lib/scratchCardConfig.js:
// theme.desktop for a theme that has no desktop styling yet.
const DESKTOP_OVERRIDE_DEFAULTS = { backdrop: { opacity: 60 }, badge: { widthPct: 57 } };
const STYLE_SECTIONS = { badge: 'Badge', cover: 'Scratch cover', ticket: 'Reward ticket', backdrop: 'Backdrop', sheet: 'Buttons', effects: 'Animations', scratch: 'Scratch feel', copy: 'Copy' };

const COPY_GROUPS = [
  {
    title: '1 · Mobile number',
    fields: [
      ['phoneTitle', 'Heading'],
      ['phoneSubtitle', 'Subheading'],
      ['continueCta', 'Button'],
    ],
  },
  {
    title: '2 · OTP',
    fields: [
      ['otpWelcomeNew', 'Line for new customers'],
      ['otpWelcomeExisting', 'Line for returning customers'],
      ['verifyCta', 'Button'],
      ['revealCta', 'Button — already won'],
      ['reactivateCta', 'Button — reward expired'],
    ],
  },
  {
    title: '3 · New-customer details',
    fields: [
      ['detailsTitle', 'Heading'],
      ['detailsSubtitle', 'Subheading'],
      ['createAccountCta', 'Button'],
    ],
  },
  {
    title: '4 · Ready to scratch',
    fields: [
      ['verifiedTitle', 'Heading'],
      ['verifiedNewSubtitle', 'Subheading — new account'],
      ['verifiedExistingSubtitle', 'Subheading — returning'],
      ['scratchCta', 'Button'],
    ],
  },
  {
    title: '5 · Reward won',
    fields: [
      ['wonTitle', 'Heading', 'Use {amount} for the reward amount'],
      ['validityText', 'Validity line', 'Use {days} and {s} (plural “s”)'],
      ['wonFootnote', 'Footnote'],
      ['continueShoppingCta', 'Button'],
    ],
  },
  {
    title: 'Ticket (under the scratch layer)',
    fields: [
      ['ticketWonTitle', 'Won — top line'],
      ['ticketWonSubtitle', 'Won — bottom line'],
      ['ticketAlreadyTitle', 'Already won — top line'],
      ['ticketRevealSubtitle', 'Already won — reveal line'],
      ['ticketReactivateSubtitle', 'Expired — reactivate line'],
    ],
  },
];

// ---------- helpers ----------

const clone = (v) => JSON.parse(JSON.stringify(v));

function setIn(obj, path, value) {
  const keys = path.split('.');
  const out = { ...obj };
  let cur = out;
  for (let i = 0; i < keys.length - 1; i++) {
    cur[keys[i]] = { ...(cur[keys[i]] || {}) };
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
  return out;
}

const getIn = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

function inWindow(t, now) {
  if (!t.startAt && !t.endAt) return false;
  const s = t.startAt ? new Date(t.startAt).getTime() : -Infinity;
  const e = t.endAt ? new Date(t.endAt).getTime() : Infinity;
  return now >= s && now < e;
}

/** Same rule as the backend/storefront: open scheduled window wins, else the default. */
function resolveLive(config, now = Date.now()) {
  const themes = (config?.themes || []).filter((t) => t.enabled !== false);
  return themes.find((t) => inWindow(t, now)) || themes.find((t) => t.id === config?.activeThemeId) || themes[0] || null;
}

function themeStatus(t, config, liveId, now) {
  if (t.enabled === false) return { label: 'Disabled', tone: 'bg-zinc-100 text-zinc-500' };
  if (t.id === liveId) return { label: 'Live now', tone: 'bg-emerald-50 text-emerald-700' };
  if (t.startAt && new Date(t.startAt).getTime() > now) return { label: `Starts ${fmtDate(t.startAt)}`, tone: 'bg-sky-50 text-sky-700' };
  if (t.endAt && new Date(t.endAt).getTime() <= now) return { label: 'Ended', tone: 'bg-zinc-100 text-zinc-500' };
  if (t.id === config.activeThemeId) return { label: 'Default', tone: 'bg-amber-50 text-amber-700' };
  return { label: 'Draft', tone: 'bg-zinc-100 text-zinc-600' };
}

function validate(config) {
  const errors = [];
  const warnings = [];
  if (!config.themes.length) errors.push('Add at least one theme.');
  config.themes.forEach((t) => {
    if (!String(t.name || '').trim()) errors.push('Every theme needs a name.');
    if (t.startAt && t.endAt && new Date(t.endAt) <= new Date(t.startAt)) errors.push(`“${t.name}”: end must be after start.`);
    if (t.badge?.mode === 'image' && !t.badge?.image) warnings.push(`“${t.name}”: badge is set to image but has none — nothing will show above the card.`);
  });
  // A theme reusing another theme's badge shows that festival's art while it's
  // live (e.g. a Christmas theme still carrying the Diwali badge).
  const badgeKey = (t, desktop) => {
    const b = desktop ? { ...(t.badge || {}), ...(t.desktop?.badge || {}) } : t.badge || {};
    return b.mode === 'image' && b.image ? String(b.image).split('?')[0] : '';
  };
  const enabledThemes = config.themes.filter((t) => t.enabled !== false);
  for (const desktop of [false, true]) {
    for (let i = 0; i < enabledThemes.length; i++) {
      for (let j = i + 1; j < enabledThemes.length; j++) {
        const a = enabledThemes[i];
        const b = enabledThemes[j];
        const key = badgeKey(a, desktop);
        if (key && key === badgeKey(b, desktop)) {
          warnings.push(`“${b.name}” uses the same ${desktop ? 'desktop ' : ''}badge image as “${a.name}”, so shoppers see “${a.name}” art while “${b.name}” is live. Upload its own badge (Creatives → Badge).`);
        }
      }
    }
  }
  const prizes = config.rewards?.prizes || [];
  const live = prizes.filter((p) => p.enabled !== false && Number(p.chance) > 0);
  if (!live.length) errors.push('At least one enabled prize needs a chance above 0%.');
  prizes.forEach((p, i) => {
    if (!(Number(p.amount) > 0)) errors.push(`Prize ${i + 1}: amount must be above 0.`);
    if (!String(p.code || '').trim()) errors.push(`Prize ${i + 1}: coupon code is required.`);
  });
  const amounts = prizes.map((p) => Number(p.amount));
  if (new Set(amounts).size !== amounts.length) errors.push('Two prizes have the same amount — each amount must be unique.');
  // Overlapping schedules: the first one in the list wins.
  const scheduled = config.themes.filter((t) => t.enabled !== false && (t.startAt || t.endAt));
  for (let i = 0; i < scheduled.length; i++) {
    for (let j = i + 1; j < scheduled.length; j++) {
      const a = scheduled[i];
      const b = scheduled[j];
      const as = a.startAt ? +new Date(a.startAt) : -Infinity;
      const ae = a.endAt ? +new Date(a.endAt) : Infinity;
      const bs = b.startAt ? +new Date(b.startAt) : -Infinity;
      const be = b.endAt ? +new Date(b.endAt) : Infinity;
      if (as < be && bs < ae) warnings.push(`“${a.name}” and “${b.name}” overlap — “${a.name}” wins (higher in the list).`);
    }
  }
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}

// ---------- page ----------

export default function ScratchCardStudioPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [defaults, setDefaults] = useState(null);
  const [savedJson, setSavedJson] = useState('');
  const [savedThemeIds, setSavedThemeIds] = useState([]);
  const [meta, setMeta] = useState({ updatedAt: null, updatedBy: '' });
  const [draft, setDraft] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState('themes');
  const [themeTab, setThemeTab] = useState('creatives');
  // Which device the theme editor styles. Desktop edits go to theme.desktop
  // (overrides); anything not overridden follows the mobile design.
  const [editDevice, setEditDevice] = useState('mobile');
  // Last desktop fit report from the live preview (badge + form column vs card).
  const [deskMetrics, setDeskMetrics] = useState(null);
  const [history, setHistory] = useState([]);
  const [note, setNote] = useState('');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, defRes] = await Promise.all([fetch(`${API}/admin`, { cache: 'no-store' }), fetch(`${API}/defaults`)]);
      if (!cfgRes.ok || !defRes.ok) throw new Error('Backend did not respond');
      const { config } = await cfgRes.json();
      const def = await defRes.json();
      const { updatedAt, updatedBy, ...rest } = config;
      setDefaults(def.theme);
      setDraft(rest);
      setSavedJson(JSON.stringify(rest));
      setSavedThemeIds(rest.themes.map((t) => t.id));
      setMeta({ updatedAt, updatedBy });
      setSelectedId((id) => (rest.themes.some((t) => t.id === id) ? id : resolveLive(rest)?.id || rest.themes[0]?.id));
    } catch (err) {
      toast.error('Could not load scratch card settings: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API}/history`, { cache: 'no-store' });
      const data = await res.json();
      setHistory(data.history || []);
    } catch {
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [load]);

  useEffect(() => {
    if (tab === 'history') loadHistory(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [tab, loadHistory]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const dirty = !!draft && JSON.stringify(draft) !== savedJson;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const theme = draft?.themes.find((t) => t.id === selectedId) || draft?.themes[0] || null;
  const live = useMemo(() => (draft ? resolveLive(draft, now) : null), [draft, now]);
  const { errors, warnings } = useMemo(() => (draft ? validate(draft) : { errors: [], warnings: [] }), [draft]);

  // ---------- mutations ----------
  const updateTheme = (path, value) => {
    setDraft((d) => ({ ...d, themes: d.themes.map((t) => (t.id === theme.id ? setIn(t, path, value) : t)) }));
  };
  const editingDesktop = editDevice === 'desktop';
  const desktopOv = theme ? theme.desktop ?? DESKTOP_OVERRIDE_DEFAULTS : {};
  // What the selected device shows: the theme, or the theme with its desktop overrides on top.
  const view = theme && editingDesktop ? mergeDeep(theme, desktopOv) : theme;
  const isOverridden = (section) => !!desktopOv[section] && Object.keys(desktopOv[section]).length > 0;
  const updateStyle = (path, value) => {
    if (!editingDesktop) return updateTheme(path, value);
    setDraft((d) => ({
      ...d,
      themes: d.themes.map((t) => (t.id === theme.id ? { ...t, desktop: setIn(t.desktop ?? clone(DESKTOP_OVERRIDE_DEFAULTS), path, value) } : t)),
    }));
  };
  const revertToMobile = (section) => {
    setDraft((d) => ({
      ...d,
      themes: d.themes.map((t) => {
        if (t.id !== theme.id) return t;
        const { [section]: _drop, ...rest } = t.desktop ?? clone(DESKTOP_OVERRIDE_DEFAULTS);
        return { ...t, desktop: rest };
      }),
    }));
  };
  const bind = (path) => ({ value: getIn(view, path), onChange: (v) => updateStyle(path, v) });

  const addFromPreset = (preset, withDates = false) => {
    const t = buildThemeFromPreset(defaults, preset, draft.themes.map((x) => x.id), { withDates });
    setDraft((d) => ({ ...d, themes: [...d.themes, t] }));
    setSelectedId(t.id);
    setGalleryOpen(false);
    setThemeTab('creatives');
    toast.info(`“${t.name}” added${t.startAt ? ' and scheduled' : ''} — tweak anything, then save.`);
  };

  const applyPreset = (preset) => {
    if (!confirm(`Restyle “${theme.name}” with the ${preset.name} template? Its creatives, colours, animations and copy are replaced; name and schedule stay. Unsaved, so Discard undoes it.`)) return;
    const next = applyPresetToTheme(defaults, preset, theme);
    setDraft((d) => ({ ...d, themes: d.themes.map((t) => (t.id === theme.id ? next : t)) }));
    setGalleryOpen(false);
    toast.info(`${preset.name} template applied to “${theme.name}”.`);
  };

  const duplicateTheme = () => {
    const ids = draft.themes.map((x) => x.id);
    let id = `${theme.id}-copy`;
    let n = 2;
    while (ids.includes(id)) id = `${theme.id}-copy-${n++}`;
    const copy = { ...clone(theme), id, name: `${theme.name} (copy)`, startAt: null, endAt: null };
    setDraft((d) => ({ ...d, themes: [...d.themes, copy] }));
    setSelectedId(id);
  };

  const deleteTheme = () => {
    if (draft.themes.length <= 1) return toast.error('Keep at least one theme.');
    if (!confirm(`Delete the “${theme.name}” theme? You can still restore it from History after saving.`)) return;
    const rest = draft.themes.filter((t) => t.id !== theme.id);
    setDraft((d) => ({ ...d, themes: rest, activeThemeId: d.activeThemeId === theme.id ? rest[0].id : d.activeThemeId }));
    setSelectedId(rest[0].id);
  };

  const moveTheme = (dir) => {
    const i = draft.themes.findIndex((t) => t.id === theme.id);
    const j = i + dir;
    if (j < 0 || j >= draft.themes.length) return;
    const next = [...draft.themes];
    [next[i], next[j]] = [next[j], next[i]];
    setDraft((d) => ({ ...d, themes: next }));
  };

  const resetSection = (section) => {
    if (!defaults?.[section]) return;
    if (!confirm(`Reset ${section} to the original Diwali defaults?`)) return;
    updateTheme(section, clone(defaults[section]));
  };

  // Card header action: Reset (mobile), or Use mobile / "Same as mobile" (desktop).
  const sectionAction = (section, label = 'Reset') =>
    editingDesktop ? (
      isOverridden(section) ? (
        <span className="inline-flex items-center gap-2">
          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">Desktop only</span>
          <ResetBtn onClick={() => revertToMobile(section)} label="Use mobile" />
        </span>
      ) : (
        <span className="text-[11px] font-semibold text-ink-muted">Same as mobile</span>
      )
    ) : (
      <ResetBtn onClick={() => resetSection(section)} label={label} />
    );

  const updatePrize = (i, key, value) =>
    setDraft((d) => ({ ...d, rewards: { ...d.rewards, prizes: d.rewards.prizes.map((p, j) => (j === i ? { ...p, [key]: value } : p)) } }));

  const balanceOdds = () => {
    const live = draft.rewards.prizes.filter((p) => p.enabled !== false && Number(p.chance) > 0);
    const total = live.reduce((s, p) => s + Number(p.chance), 0);
    if (!total) return;
    let acc = 0;
    const prizes = draft.rewards.prizes.map((p) => {
      if (!(p.enabled !== false && Number(p.chance) > 0)) return p;
      const c = Math.round((Number(p.chance) / total) * 10000) / 100;
      acc += c;
      return { ...p, chance: c };
    });
    // Push rounding drift onto the last live prize so it sums to exactly 100.
    const lastLive = prizes.map((p, i) => [p, i]).filter(([p]) => p.enabled !== false && Number(p.chance) > 0).pop();
    if (lastLive) prizes[lastLive[1]] = { ...lastLive[0], chance: Math.round((lastLive[0].chance + (100 - acc)) * 100) / 100 };
    setDraft((d) => ({ ...d, rewards: { ...d.rewards, prizes } }));
  };

  const save = async () => {
    if (errors.length) return toast.error(errors[0]);
    try {
      setSaving(true);
      const role = typeof window !== 'undefined' ? localStorage.getItem('lucira_admin_role') || 'admin' : 'admin';
      const res = await fetch(`${API}/admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: draft, note: note.trim(), updatedBy: role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Save failed');
      toast.success('Scratch card saved — live on the storefront within a minute.');
      setNote('');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    if (!confirm('Discard all unsaved changes?')) return;
    const saved = JSON.parse(savedJson);
    setDraft(saved);
    if (!saved.themes.some((t) => t.id === selectedId)) setSelectedId(saved.themes[0]?.id);
  };

  const restore = async (row) => {
    if (dirty && !confirm('You have unsaved changes that will be lost. Continue?')) return;
    if (!confirm(`Restore the version saved ${fmtDate(row.savedAt)}? The current version is kept in history.`)) return;
    try {
      const res = await fetch(`${API}/history/${row.id}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updatedBy: localStorage.getItem('lucira_admin_role') || 'admin' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Restore failed');
      toast.success('Version restored.');
      await load();
      await loadHistory();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading && !draft) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-ink-muted" />
      </div>
    );
  }
  if (!draft || !theme) {
    return (
      <div className="p-8">
        <p className="text-sm text-ink-muted">Settings could not be loaded. Check that the backend is running, then refresh.</p>
      </div>
    );
  }

  const tabs = [
    { key: 'themes', label: 'Themes & creatives', icon: Palette },
    { key: 'rewards', label: 'Rewards', icon: Gift },
    { key: 'trigger', label: 'Visibility & trigger', icon: Power },
    { key: 'history', label: 'History', icon: History },
  ];
  const themeTabs = [
    { key: 'creatives', label: 'Creatives', icon: Layers },
    { key: 'effects', label: 'Animations', icon: Sparkles },
    { key: 'scratch', label: 'Scratch feel', icon: MousePointerClick },
    { key: 'copy', label: 'Copy', icon: Type },
    { key: 'schedule', label: 'Schedule', icon: CalendarClock },
  ];
  const desk = { ...DEFAULT_DESKTOP, ...(draft.desktop || {}) };
  const setDesk = (key, value) => setDraft((d) => ({ ...d, desktop: { ...DEFAULT_DESKTOP, ...(d.desktop || {}), [key]: value } }));
  // Popup width back to 730px and every theme's desktop badge size/position to
  // the recommended values. Images, colours and copy are untouched; unsaved,
  // so Discard undoes it.
  const applyRecommendedDesktop = () => {
    if (!confirm('Apply the recommended desktop layout? Popup width goes to 730px and every theme\'s desktop badge size and position are reset. Images, colours and copy stay. Not saved until you click Save.')) return;
    setDraft((d) => ({
      ...d,
      desktop: { ...DEFAULT_DESKTOP, ...(d.desktop || {}), width: RECOMMENDED_DESKTOP_WIDTH },
      themes: d.themes.map((t) => {
        const ov = t.desktop ?? clone(DESKTOP_OVERRIDE_DEFAULTS);
        return { ...t, desktop: { ...ov, badge: { ...(ov.badge || {}), ...RECOMMENDED_DESKTOP_BADGE } } };
      }),
    }));
    toast.info('Recommended desktop layout applied. Adjust from here, then save.');
  };
  let savedDesktopEnabled = false;
  try {
    savedDesktopEnabled = JSON.parse(savedJson)?.desktop?.enabled === true;
  } catch {}
  const totalChance = draft.rewards.prizes.filter((p) => p.enabled !== false).reduce((s, p) => s + (Number(p.chance) || 0), 0);

  return (
    <div className="px-6 py-8 lg:px-8">
      <PageHeader
        icon={Wand2}
        title="Scratch Card Studio"
        subtitle="Design the signup scratch card for mobile and desktop: festival creatives, animations, copy, rewards and schedule — no deploy needed."
        actions={
          <>
            {draft.enabled ? (
              <StatusPill tone="success" pulse>
                Live: {live?.name || '—'}
              </StatusPill>
            ) : (
              <StatusPill>Scratch card off (spin wheel)</StatusPill>
            )}
            {dirty && (
              <button
                type="button"
                onClick={discard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-ink-soft bg-panel border border-hairline-soft rounded-full hover:bg-field"
              >
                <Undo2 size={15} /> Discard
              </button>
            )}
            <button
              type="button"
              onClick={save}
              disabled={saving || !dirty}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#5A413F] rounded-full hover:bg-[#463230] disabled:opacity-50 shadow-sm"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Saving…' : dirty ? 'Save & publish' : 'Saved'}
            </button>
          </>
        }
      />

      {/* Status strip */}
      <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
        <span>
          Last saved {fmtDate(meta.updatedAt)}
          {meta.updatedBy ? ` by ${meta.updatedBy}` : ''}
        </span>
        {dirty && <span className="font-semibold text-amber-700">● Unsaved changes</span>}
        {dirty && (
          <input
            className={`${inputCls} h-8 max-w-xs text-xs`}
            placeholder="Change note (optional) — e.g. Christmas creatives"
            value={note}
            maxLength={140}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </div>

      {(errors.length > 0 || warnings.length > 0) && (
        <div className="mb-6 space-y-2">
          {errors.map((e) => (
            <div key={e} className="flex items-start gap-2 rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {e}
            </div>
          ))}
          {warnings.map((w) => (
            <div key={w} className="flex items-start gap-2 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {w}
            </div>
          ))}
        </div>
      )}

      {/* Main tabs */}
      <div className="flex gap-1 border-b border-hairline-soft mb-6 overflow-x-auto">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-sm font-bold -mb-px border-b-2 transition-colors ${
              tab === key ? 'border-[#5A413F] text-ink' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {/* ================= THEMES ================= */}
          {tab === 'themes' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {draft.themes.map((t) => {
                  const st = themeStatus(t, draft, live?.id, now);
                  const thumb = assetUrl(t.badge?.mode === 'image' && t.badge?.image ? t.badge.image : t.cover?.image);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`flex items-center gap-3 rounded-[10px] border p-3 text-left transition-all ${
                        t.id === theme.id ? 'border-[#5A413F] bg-panel ring-2 ring-[#5A413F]/15' : 'border-hairline-soft bg-panel hover:border-zinc-400'
                      }`}
                    >
                      <span
                        className="h-12 w-12 shrink-0 overflow-hidden rounded-[8px] border border-hairline-soft flex items-center justify-center"
                        style={{ background: t.cover?.fillColor || '#5a413f' }}
                      >
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumb} alt="" className="h-full w-full object-contain" />
                        ) : (
                          <span className="text-[9px] font-bold text-white px-1 text-center leading-tight">{t.badge?.text || t.name}</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-ink">{t.name}</span>
                          {t.id === draft.activeThemeId && <Star size={12} className="shrink-0 fill-amber-400 text-amber-400" />}
                        </span>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${st.tone}`}>{st.label}</span>
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setGalleryOpen(true)}
                  className="flex h-full min-h-[74px] w-full items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-hairline text-sm font-bold text-ink-soft hover:border-zinc-400 hover:bg-panel"
                >
                  <Plus size={16} /> New theme from template
                </button>
              </div>

              {/* Selected theme header */}
              <Card
                right={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button type="button" onClick={() => moveTheme(-1)} className="rounded-full bg-field px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-zinc-200" title="Higher priority when schedules overlap">
                      ↑
                    </button>
                    <button type="button" onClick={() => moveTheme(1)} className="rounded-full bg-field px-2.5 py-1 text-xs font-semibold text-ink-soft hover:bg-zinc-200">
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft((d) => ({ ...d, activeThemeId: theme.id }))}
                      disabled={draft.activeThemeId === theme.id}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                    >
                      <Star size={12} /> {draft.activeThemeId === theme.id ? 'Default theme' : 'Make default'}
                    </button>
                    <button type="button" onClick={() => setGalleryOpen(true)} className="inline-flex items-center gap-1 rounded-full bg-field px-3 py-1 text-xs font-semibold text-ink-soft hover:bg-zinc-200">
                      <LayoutTemplate size={12} /> Apply template
                    </button>
                    <button type="button" onClick={duplicateTheme} className="inline-flex items-center gap-1 rounded-full bg-field px-3 py-1 text-xs font-semibold text-ink-soft hover:bg-zinc-200">
                      <Copy size={12} /> Duplicate
                    </button>
                    <button type="button" onClick={deleteTheme} className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 hover:bg-red-100">
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                }
                title={
                  <input
                    value={theme.name}
                    maxLength={60}
                    onChange={(e) => updateTheme('name', e.target.value)}
                    className="w-full max-w-xs bg-transparent text-lg font-bold text-ink outline-none border-b border-transparent focus:border-hairline"
                  />
                }
                description={`id: ${theme.id} · The default theme shows whenever no scheduled theme is live.`}
              >
                {themeTab !== 'schedule' && (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Styling for</span>
                    <div className="flex rounded-full bg-field p-0.5">
                      {[
                        { value: 'mobile', label: 'Mobile', icon: Smartphone },
                        { value: 'desktop', label: 'Desktop', icon: Monitor },
                      ].map(({ value, label, icon: Icon }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setEditDevice(value)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                            editDevice === value ? 'bg-[#5A413F] text-white' : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          <Icon size={13} /> {label}
                        </button>
                      ))}
                    </div>
                    {editingDesktop && (
                      <span className="text-[11px] text-ink-muted">
                        {Object.keys(STYLE_SECTIONS).filter(isOverridden).length
                          ? `Desktop changes: ${Object.keys(STYLE_SECTIONS).filter(isOverridden).map((k) => STYLE_SECTIONS[k]).join(', ')}`
                          : 'Desktop currently matches mobile'}
                      </span>
                    )}
                  </div>
                )}
                {editingDesktop && themeTab !== 'schedule' && <DesktopFit metrics={deskMetrics} onRecommended={applyRecommendedDesktop} />}
                {editingDesktop && themeTab !== 'schedule' && (
                  <p className="rounded-[8px] border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
                    Editing the desktop popup. Fields show the mobile value until you change them here; changed sections are marked &ldquo;Desktop only&rdquo; and &ldquo;Use mobile&rdquo; undoes them. Name and schedule are shared.
                  </p>
                )}
                <div className="flex gap-1 overflow-x-auto rounded-[10px] bg-field p-1">
                  {themeTabs.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setThemeTab(key)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] px-3 py-1.5 text-xs font-bold transition-all ${
                        themeTab === key ? 'bg-panel text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Icon size={13} /> {label}
                    </button>
                  ))}
                </div>
              </Card>

              {themeTab === 'creatives' && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card title="Badge above the card" description="The festival heading (e.g. “Happy Diwali”). Use an image, or a text badge if there's no creative yet." right={sectionAction('badge')}>
                    <Segmented
                      label="Badge type"
                      {...bind('badge.mode')}
                      options={[
                        { value: 'image', label: 'Image' },
                        { value: 'text', label: 'Text' },
                        { value: 'none', label: 'None' },
                      ]}
                    />
                    {view.badge.mode === 'image' && (
                      <>
                        <ImageField label="Badge image" hint="Transparent PNG/WebP, ~700px wide. Aspect ratio is detected automatically." checker {...bind('badge.image')} />
                        <TextField label="Alt text" {...bind('badge.alt')} />
                      </>
                    )}
                    {view.badge.mode === 'text' && (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <TextField label="Title" maxLength={40} {...bind('badge.text')} />
                          <TextField label="Subtitle" maxLength={40} {...bind('badge.subtext')} />
                        </div>
                        <div className="grid grid-cols-[1fr_120px] gap-3">
                          <Segmented
                            label="Shape"
                            {...bind('badge.style')}
                            options={[
                              { value: 'pill', label: 'Card' },
                              { value: 'ribbon', label: 'Ribbon' },
                              { value: 'plain', label: 'Text only' },
                            ]}
                          />
                          <TextField label="Icon (emoji)" maxLength={4} placeholder="🎄" {...bind('badge.icon')} />
                        </div>
                        <Segmented
                          label="Font"
                          {...bind('badge.font')}
                          options={[
                            { value: 'script', label: 'Script' },
                            { value: 'serif', label: 'Serif' },
                            { value: 'sans', label: 'Sans' },
                          ]}
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <ColorField label="Text colour" {...bind('badge.textColor')} />
                          <ColorField label="Background" {...bind('badge.bgColor')} />
                        </div>
                      </>
                    )}
                    {view.badge.mode !== 'none' && (
                      <div className="grid grid-cols-2 gap-3">
                        <Slider label="Width" min={30} max={100} suffix="%" hint={editingDesktop ? 'Of the form column' : undefined} {...bind('badge.widthPct')} />
                        {!editingDesktop && <Slider label="Overlap card" min={0} max={50} suffix="%" {...bind('badge.overlapPct')} />}
                      </div>
                    )}
                    {editingDesktop && view.badge.mode !== 'none' && (
                      <>
                        <Segmented
                          label="Position above the form"
                          {...bind('badge.deskAlign')}
                          options={[
                            { value: 'top', label: 'Top' },
                            { value: 'center', label: 'Centre' },
                            { value: 'bottom', label: 'Bottom' },
                          ]}
                        />
                        <div className="grid grid-cols-2 gap-3">
                          <Slider label="Space above" min={0} max={80} suffix="px" hint="From the top of the popup" {...bind('badge.deskSpaceTop')} />
                          <Slider label="Space below" min={0} max={80} suffix="px" hint="Before the heading" {...bind('badge.deskSpaceBottom')} />
                        </div>
                        <p className="text-[11px] text-ink-muted">The badge shrinks if the spacing leaves it less room.</p>
                      </>
                    )}
                  </Card>

                  <Card title="Scratch cover" description="What the shopper scratches off. Square image; it's cropped to fill the card." right={sectionAction('cover')}>
                    <ImageField label="Cover image" hint="Square, ~600×600. Leave empty for a solid colour." {...bind('cover.image')} />
                    <div className="grid grid-cols-2 gap-3">
                      <ColorField label="Fill colour" hint="Shows while the image loads / if none" {...bind('cover.fillColor')} />
                      <ColorField label="Border colour" {...bind('cover.borderColor')} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Slider label="Border width" min={0} max={8} suffix="px" {...bind('cover.borderWidth')} />
                      <Slider label="Corner radius" min={0} max={32} suffix="px" {...bind('cover.radius')} />
                    </div>
                  </Card>

                  <Card title="Reward ticket" description="Revealed under the scratch layer." right={sectionAction('ticket')}>
                    <ImageField label="Logo" aspect="aspect-[2/1]" {...bind('ticket.logo')} />
                    <Toggle label="Show logo in white" hint="Turns a dark logo white on the top half" checked={view.ticket.logoWhite} onChange={(v) => updateStyle('ticket.logoWhite', v)} />
                    <div className="grid grid-cols-2 gap-3">
                      <ColorField label="Top half" {...bind('ticket.topColor')} />
                      <ColorField label="Bottom half" {...bind('ticket.bottomColor')} />
                      <ColorField label="Amount text" {...bind('ticket.textColor')} />
                      <ColorField label="Small text" {...bind('ticket.subTextColor')} />
                      <ColorField label="Perforation" {...bind('ticket.perforationColor')} />
                    </div>
                  </Card>

                  <div className="space-y-6">
                    <Card title="Backdrop" description={editingDesktop ? 'The layer over the page behind the desktop popup.' : 'The dimmed layer behind the card.'} right={sectionAction('backdrop')}>
                      <ColorField label="Colour" {...bind('backdrop.color')} />
                      <Slider label="Darkness" min={0} max={100} suffix="%" {...bind('backdrop.opacity')} />
                      <ImageField label="Background image (optional)" hint="Full-screen festive art, tinted by the colour above." aspect="aspect-[9/16]" {...bind('backdrop.image')} />
                    </Card>
                    <Card title={editingDesktop ? 'Buttons' : 'Bottom sheet buttons'} right={sectionAction('sheet')}>
                      <div className="grid grid-cols-2 gap-3">
                        <ColorField label="Button colour" {...bind('sheet.primaryColor')} />
                        <ColorField label="Button text" {...bind('sheet.primaryTextColor')} />
                      </div>
                      <Slider label="Button corner radius" min={0} max={24} suffix="px" {...bind('sheet.buttonRadius')} />
                    </Card>
                  </div>
                </div>
              )}

              {themeTab === 'effects' && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card title="Ambient animation" description="Plays around the card until it's revealed (paused while typing)." right={sectionAction('effects', 'Reset all')}>
                    <Segmented label="Effect" {...bind('effects.ambient.type')} options={AMBIENT} />
                    {view.effects.ambient.type !== 'none' && (
                      <>
                        <ColorList label="Colours" {...colorListBind(view, updateStyle, 'effects.ambient.colors')} />
                        <Slider label="Density" min={1} max={12} {...bind('effects.ambient.density')} />
                        <Slider label="Speed" min={0.5} max={2} step={0.1} suffix="×" {...bind('effects.ambient.speed')} />
                      </>
                    )}
                  </Card>
                  <Card title="Card entrance & idle">
                    <Segmented label="Entrance" {...bind('effects.entrance')} options={ENTRANCES} />
                    {!editingDesktop && (
                      <Toggle label="Floating card" hint="Gentle bob while waiting for verification" checked={view.effects.float.enabled} onChange={(v) => updateStyle('effects.float.enabled', v)} />
                    )}
                    <Toggle label="Shimmer sweep" hint="Light sweep across the cover before scratching" checked={view.effects.shimmer.enabled} onChange={(v) => updateStyle('effects.shimmer.enabled', v)} />
                    {editingDesktop && <p className="text-[11px] text-ink-muted">Floating card and glow are mobile only: the desktop card sits flat in its white frame.</p>}
                    {!editingDesktop && (
                      <Toggle label="Glow behind card" checked={view.effects.glow.enabled} onChange={(v) => updateStyle('effects.glow.enabled', v)} />
                    )}
                    {!editingDesktop && view.effects.glow.enabled && (
                      <div className="grid grid-cols-2 gap-3">
                        <ColorField label="Glow colour" {...bind('effects.glow.color')} />
                        <Slider label="Intensity" min={0} max={2} step={0.1} suffix="×" {...bind('effects.glow.intensity')} />
                      </div>
                    )}
                  </Card>
                  <Card title="Reveal celebration">
                    <Toggle label="Confetti burst on reveal" checked={view.effects.confetti.enabled} onChange={(v) => updateStyle('effects.confetti.enabled', v)} />
                    {view.effects.confetti.enabled && (
                      <>
                        <ColorList label="Confetti colours" {...colorListBind(view, updateStyle, 'effects.confetti.colors')} />
                        <Slider label="Pieces" min={10} max={120} {...bind('effects.confetti.count')} />
                      </>
                    )}
                  </Card>
                  <Card title="While scratching">
                    <Toggle label="Sparkle dust under the finger" checked={view.effects.sparks.enabled} onChange={(v) => updateStyle('effects.sparks.enabled', v)} />
                    {view.effects.sparks.enabled && <ColorList label="Dust colours" {...colorListBind(view, updateStyle, 'effects.sparks.colors')} />}
                    {!editingDesktop && (
                      <Toggle label="Haptic feedback" hint="Vibration ticks on Android while scratching" checked={view.effects.haptics.enabled} onChange={(v) => updateStyle('effects.haptics.enabled', v)} />
                    )}
                  </Card>
                </div>
              )}

              {themeTab === 'scratch' && (
                <Card title="Scratch behaviour" right={sectionAction('scratch')}>
                  <div className="grid gap-4 md:grid-cols-3">
                    <Slider label="Brush size" min={10} max={40} suffix="px" hint="Bigger = faster reveal" {...bind('scratch.brushSize')} />
                    <Slider label="Auto-reveal at" min={20} max={90} suffix="%" hint="Share of the card scratched" {...bind('scratch.threshold')} />
                    <Slider label="“Tap to reveal” after" min={0} max={30} suffix="s" hint="0 = never offer it" {...bind('scratch.tapRevealAfterSecs')} />
                  </div>
                  <div className="grid gap-4 md:grid-cols-3">
                    <TextField label="Hint on the card" {...bind('scratch.hintText')} />
                    <TextField label="Locked label" hint="Empty hides the pill" {...bind('scratch.lockedText')} />
                    <TextField label="Tap-to-reveal link" {...bind('scratch.tapRevealText')} />
                  </div>
                </Card>
              )}

              {themeTab === 'copy' && (
                <div className="grid gap-6 lg:grid-cols-2">
                  {COPY_GROUPS.map((g) => (
                    <Card key={g.title} title={g.title}>
                      {g.fields.map(([k, label, hint]) => (
                        <TextField key={k} label={label} hint={hint} {...bind(`copy.${k}`)} />
                      ))}
                    </Card>
                  ))}
                  <div className="lg:col-span-2 flex justify-end">
                    {sectionAction('copy', 'Reset all copy')}
                  </div>
                </div>
              )}

              {themeTab === 'schedule' && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <Card title="Schedule this theme" description="While the window is open this theme replaces the default automatically — e.g. Christmas from 20 Dec to 26 Dec. Times are your local time.">
                    <Toggle label="Theme enabled" hint="Disabled themes never show, even when scheduled" checked={theme.enabled !== false} onChange={(v) => updateTheme('enabled', v)} />
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Starts">
                        <input type="datetime-local" className={inputCls} value={toLocalInput(theme.startAt)} onChange={(e) => updateTheme('startAt', fromLocalInput(e.target.value))} />
                      </Field>
                      <Field label="Ends">
                        <input type="datetime-local" className={inputCls} value={toLocalInput(theme.endAt)} onChange={(e) => updateTheme('endAt', fromLocalInput(e.target.value))} />
                      </Field>
                    </div>
                    {(theme.startAt || theme.endAt) && (
                      <button
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, themes: d.themes.map((t) => (t.id === theme.id ? { ...t, startAt: null, endAt: null } : t)) }))}
                        className="text-xs font-semibold text-ink-soft underline"
                      >
                        Clear schedule
                      </button>
                    )}
                  </Card>
                  <Card title="Timeline" description="What shoppers see, in order. The first open window in the list wins.">
                    <ScheduleTimeline config={draft} now={now} liveId={live?.id} onSelect={setSelectedId} />
                  </Card>
                </div>
              )}
            </>
          )}

          {/* ================= REWARDS ================= */}
          {tab === 'rewards' && (
            <>
              <Card
                title="Prize table"
                description="Each new scratch draws one prize by these odds. Coupon codes must already exist as discounts in Shopify. Codes are never sent to the browser before OTP."
                right={
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${Math.abs(totalChance - 100) < 0.01 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                    Total {Math.round(totalChance * 100) / 100}%
                  </span>
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-ink-muted">
                        <th className="pb-2 pr-3">On</th>
                        <th className="pb-2 pr-3">Amount (₹)</th>
                        <th className="pb-2 pr-3">Coupon code</th>
                        <th className="pb-2 pr-3">Chance %</th>
                        <th className="pb-2 pr-3">Real odds</th>
                        <th className="pb-2">Shown as</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {draft.rewards.prizes.map((p, i) => {
                        const realOdds = p.enabled !== false && totalChance > 0 ? (Number(p.chance) / totalChance) * 100 : 0;
                        return (
                          <tr key={i} className="border-t border-hairline-soft">
                            <td className="py-2 pr-3">
                              <input type="checkbox" checked={p.enabled !== false} onChange={(e) => updatePrize(i, 'enabled', e.target.checked)} className="h-4 w-4 accent-[#5A413F]" />
                            </td>
                            <td className="py-2 pr-3">
                              <input type="number" min={1} className={`${inputCls} w-28`} value={p.amount} onChange={(e) => updatePrize(i, 'amount', Number(e.target.value))} />
                            </td>
                            <td className="py-2 pr-3">
                              <input className={`${inputCls} w-36 font-mono uppercase`} value={p.code} onChange={(e) => updatePrize(i, 'code', e.target.value.toUpperCase())} />
                            </td>
                            <td className="py-2 pr-3">
                              <input type="number" min={0} max={100} step={0.01} className={`${inputCls} w-24`} value={p.chance} onChange={(e) => updatePrize(i, 'chance', Number(e.target.value))} />
                            </td>
                            <td className="py-2 pr-3 tabular-nums text-ink-soft">{realOdds.toFixed(1)}%</td>
                            <td className="py-2 font-semibold text-ink whitespace-nowrap">₹{Number(p.amount || 0).toLocaleString('en-IN')} OFF</td>
                            <td className="py-2 pl-2">
                              <button
                                type="button"
                                onClick={() => setDraft((d) => ({ ...d, rewards: { ...d.rewards, prizes: d.rewards.prizes.filter((_, j) => j !== i) } }))}
                                className="rounded-full p-1.5 text-red-500 hover:bg-red-50"
                                aria-label="Remove prize"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, rewards: { ...d.rewards, prizes: [...d.rewards.prizes, { amount: 500, code: '', chance: 0, enabled: true }] } }))}
                    className="inline-flex items-center gap-1.5 rounded-full bg-field px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-zinc-200"
                  >
                    <Plus size={13} /> Add prize
                  </button>
                  <button type="button" onClick={balanceOdds} className="inline-flex items-center gap-1.5 rounded-full bg-field px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-zinc-200">
                    <CheckCircle2 size={13} /> Balance to 100%
                  </button>
                </div>
                <p className="text-[11px] text-ink-muted">
                  Customers who already won a prize keep it even if you remove it here. Prizes apply to the scratch card on mobile and desktop (the spin wheel keeps its own table).
                </p>
              </Card>
              <Card title="Reward window">
                <Slider label="Days a reward stays active" min={1} max={30} suffix=" days" hint="Drives “Coupon valid for next N days” and when a returning customer sees “Reactivate”." value={draft.rewards.windowDays} onChange={(v) => setDraft((d) => ({ ...d, rewards: { ...d.rewards, windowDays: v } }))} />
              </Card>
            </>
          )}

          {/* ================= TRIGGER ================= */}
          {tab === 'trigger' && (
            <>
              <Card title="Scratch card on mobile" description="Master switch. When off, mobile visitors get the spin wheel instead — instantly, no deploy.">
                <Toggle
                  label={draft.enabled ? 'Scratch card is live' : 'Scratch card is off — spin wheel shows'}
                  checked={draft.enabled}
                  onChange={(v) => setDraft((d) => ({ ...d, enabled: v }))}
                />
              </Card>
              <Card title="When the popup opens (mobile)" description="Mobile auto-popup timing. Desktop timing is set in the card below.">
                <div className="grid gap-4 md:grid-cols-2">
                  <Slider label="Delay on most pages" min={0} max={60} suffix="s" value={draft.trigger.delaySeconds} onChange={(v) => setDraft((d) => ({ ...d, trigger: { ...d.trigger, delaySeconds: v } }))} />
                  <Slider label="Delay on product pages" min={0} max={60} suffix="s" value={draft.trigger.pdpDelaySeconds} onChange={(v) => setDraft((d) => ({ ...d, trigger: { ...d.trigger, pdpDelaySeconds: v } }))} />
                </div>
                <Field label="Never auto-open on these paths" hint="Mobile and desktop scratch card. One per line, e.g. /collections/gold-coins — also covers everything under it. Account, login and policy pages are always excluded.">
                  <textarea
                    className={`${inputCls} h-auto min-h-[96px] py-2 font-mono text-xs`}
                    value={(draft.trigger.excludedPaths || []).join('\n')}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        trigger: { ...d.trigger, excludedPaths: e.target.value.split('\n').map((x) => x.trim()).filter((x, i, a) => x || i === a.length - 1) },
                      }))
                    }
                    onBlur={() => setDraft((d) => ({ ...d, trigger: { ...d.trigger, excludedPaths: (d.trigger.excludedPaths || []).filter((x) => x.startsWith('/')) } }))}
                  />
                </Field>
              </Card>
              <Card
                title="Scratch card on desktop"
                description="Shows the scratch card on desktop as one horizontal popup: the card on the left, the badge and form on the right. When off, desktop visitors keep the spin wheel."
              >
                <Toggle
                  label={desk.enabled ? 'Desktop scratch card is live' : 'Desktop scratch card is off — spin wheel shows'}
                  checked={desk.enabled}
                  onChange={(v) => setDesk('enabled', v)}
                />
                {!draft.enabled && desk.enabled && (
                  <p className="text-[11px] text-amber-700">The mobile master switch above is off; desktop follows its own switch and will still show the scratch card.</p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-field px-3 py-2">
                  <span className="text-[11px] text-ink-muted">
                    Recommended: 730px popup, badge 57% of the form column, centred, no extra spacing (matches the Figma design).
                  </span>
                  <button
                    type="button"
                    onClick={applyRecommendedDesktop}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#5A413F] px-3 py-1 text-xs font-semibold text-white hover:bg-[#463230]"
                  >
                    <Wand2 size={12} /> Use recommended layout
                  </button>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Slider label="Delay on most pages" min={0} max={60} suffix="s" value={desk.delaySeconds} onChange={(v) => setDesk('delaySeconds', v)} />
                  <Slider label="Delay on product pages" min={0} max={60} suffix="s" value={desk.pdpDelaySeconds} onChange={(v) => setDesk('pdpDelaySeconds', v)} />
                </div>
                <Segmented
                  label="How often it auto-opens"
                  value={desk.frequency}
                  onChange={(v) => setDesk('frequency', v)}
                  options={[
                    { value: 'session', label: 'Once per session' },
                    { value: 'day', label: 'Once a day' },
                    { value: 'week', label: 'Once a week' },
                  ]}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <Slider label="Popup width" min={560} max={900} step={10} suffix="px" hint="Card left + form right; shrinks on small windows" value={desk.width} onChange={(v) => setDesk('width', v)} />
                </div>
                {editingDesktop && <DesktopFit metrics={deskMetrics} onRecommended={applyRecommendedDesktop} />}
                <p className="text-[11px] text-ink-muted">Desktop styling (badge, cover, colours, backdrop, copy…) is per theme: Themes &amp; creatives → Styling for → Desktop.</p>
              </Card>
            </>
          )}

          {/* ================= HISTORY ================= */}
          {tab === 'history' && (
            <Card title="Saved versions" description="Every save keeps the previous version (last 25). Restoring makes it live and keeps the current one here too.">
              {history.length === 0 ? (
                <p className="text-sm text-ink-muted">No earlier versions yet.</p>
              ) : (
                <ul className="divide-y divide-hairline-soft">
                  {history.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">
                          <Clock size={13} className="mr-1 inline" /> Replaced {fmtDate(h.savedAt)}
                          {h.updatedBy ? <span className="font-normal text-ink-muted"> · saved by {h.updatedBy}</span> : null}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Themes: {h.themes.join(', ') || '—'} · default: {h.activeThemeId || '—'}
                          {h.note ? ` · “${h.note}”` : ''}
                        </p>
                      </div>
                      <button type="button" onClick={() => restore(h)} className="inline-flex items-center gap-1.5 rounded-full bg-field px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-zinc-200">
                        <Undo2 size={13} /> Restore
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <TemplateGallery
          open={galleryOpen}
          onClose={() => setGalleryOpen(false)}
          defaults={defaults}
          currentTheme={theme}
          onCreate={addFromPreset}
          onApply={applyPreset}
        />

        {/* Live preview */}
        <aside className="xl:sticky xl:top-6 h-fit">
          <PhonePreview
            theme={theme}
            prizes={draft.rewards.prizes}
            desktop={desk}
            savedThemeIds={savedThemeIds}
            savedDesktopEnabled={savedDesktopEnabled}
            device={editDevice}
            onDeviceChange={setEditDevice}
            onMetrics={(m) => setDeskMetrics(m.layout === 'desktop' ? m : null)}
          />
          {tab !== 'themes' && <p className="mt-2 text-center text-[11px] text-ink-muted">Previewing “{theme.name}”</p>}
        </aside>
      </div>
    </div>
  );
}

const STEP_NAMES = { phone: 'Mobile number', otp: 'OTP', existing: 'Already won', details: 'Details', verified: 'Scratch', won: 'Won' };

/** Desktop preview fit: does badge + form fit next to the card at these settings? */
function DesktopFit({ metrics, onRecommended }) {
  if (!metrics) return null;
  const stepName = STEP_NAMES[metrics.step] || metrics.step;
  const shrink = Math.max(0, (metrics.badgeWanted || 0) - (metrics.badgeShown || 0));
  const fixHint = (
    <>
      To show it full size: widen the popup (Visibility &amp; trigger → Popup width), lower the badge Width or its spacing, or shorten the
      heading and subheading.
      {onRecommended && (
        <>
          {' '}
          <button type="button" onClick={onRecommended} className="font-bold underline">
            Use recommended layout
          </button>
        </>
      )}
    </>
  );
  if (metrics.overflow > 2) {
    return (
      <div className="flex items-start gap-2 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        <span>
          Desktop, {stepName} step: the form alone is {metrics.formHeight}px but the card is {metrics.cardSize}px, so the form runs past the
          card. {fixHint}
        </span>
      </div>
    );
  }
  if (shrink > 4) {
    return (
      <div className="flex items-start gap-2 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
        <span>
          Desktop, {stepName} step: the badge is shown {metrics.badgeShown}px tall instead of {metrics.badgeWanted}px so the form stays level
          with the {metrics.cardSize}px card. {fixHint}
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 rounded-[8px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
      <CheckCircle2 size={14} className="shrink-0" />
      Desktop, {stepName} step: badge (full size) and form fit next to the {metrics.cardSize}px card.
    </div>
  );
}

function colorListBind(source, update, path) {
  return { colors: getIn(source, path) || [], onChange: (v) => update(path, v) };
}

function ResetBtn({ onClick, label = 'Reset' }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-ink">
      <Undo2 size={12} /> {label}
    </button>
  );
}

function ScheduleTimeline({ config, now, liveId, onSelect }) {
  const rows = config.themes
    .filter((t) => t.enabled !== false && (t.startAt || t.endAt))
    .sort((a, b) => (a.startAt ? +new Date(a.startAt) : 0) - (b.startAt ? +new Date(b.startAt) : 0));
  const def = config.themes.find((t) => t.id === config.activeThemeId);
  return (
    <ul className="space-y-2">
      {rows.map((t) => {
        const ended = t.endAt && +new Date(t.endAt) <= now;
        return (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onSelect(t.id)}
              className={`flex w-full items-center justify-between gap-3 rounded-[8px] border px-3 py-2 text-left text-xs ${
                t.id === liveId ? 'border-emerald-300 bg-emerald-50' : 'border-hairline-soft bg-panel-alt'
              } ${ended ? 'opacity-50' : ''}`}
            >
              <span className="font-bold text-ink">{t.name}</span>
              <span className="text-ink-muted">
                {fmtDate(t.startAt)} → {fmtDate(t.endAt)}
              </span>
            </button>
          </li>
        );
      })}
      <li className="flex items-center justify-between gap-3 rounded-[8px] border border-dashed border-hairline px-3 py-2 text-xs">
        <span className="font-bold text-ink">
          <Star size={11} className="mr-1 inline fill-amber-400 text-amber-400" />
          {def?.name || '—'}
        </span>
        <span className="text-ink-muted">all other times (default)</span>
      </li>
    </ul>
  );
}
