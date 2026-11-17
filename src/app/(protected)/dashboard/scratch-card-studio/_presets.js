/**
 * Pre-designed festival templates for the scratch card.
 *
 * Each template is a partial theme merged over the backend's default theme
 * (the Diwali card), so anything it leaves out keeps the default. Cover art
 * is on the Shopify CDN as scratch-theme-<key>-cover.svg (generated
 * line-art pattern + Lucira monogram). Everything a template sets is just a
 * starting value — every field stays editable afterwards.
 *
 * `dates(now)` suggests the next schedule window for fixed-date festivals.
 * Lunar festivals (Diwali, Holi, Eid, Rakhi, Akshaya Tritiya) move every year,
 * so they don't suggest dates — set them in the Schedule tab.
 */

export const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function mergeDeep(base, src) {
  if (!isObj(src)) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(src)) {
    if (v === undefined) continue;
    out[k] = isObj(base?.[k]) && isObj(v) ? mergeDeep(base[k], v) : v;
  }
  return out;
}

const CDN = 'https://cdn.shopify.com/s/files/1/0739/8516/3482/files';
// Shopify Files cache-bust versions for each template cover.
const COVER_VERSIONS = {
  'akshaya-tritiya': 1794914202,
  'black-friday': 1794914203,
  christmas: 1794914203,
  classic: 1794914202,
  eid: 1794914203,
  holi: 1794914203,
  'independence-day': 1794914203,
  'mothers-day': 1794914203,
  'new-year': 1794914203,
  rakhi: 1794914203,
  valentines: 1794914203,
  wedding: 1794914203,
};
const cover = (key) => `${CDN}/scratch-theme-${key}-cover.svg?v=${COVER_VERSIONS[key]}`;

// ---- date helpers (local time) ----
const at = (y, m, d) => new Date(y, m, d, 0, 0, 0, 0);
/** Next window [start, end) that hasn't ended yet, trying this year then next. */
function nextWindow(now, build) {
  const y = new Date(now).getFullYear();
  for (const year of [y, y + 1]) {
    const [s, e] = build(year);
    if (e.getTime() > now) return { startAt: s.toISOString(), endAt: e.toISOString() };
  }
  return null;
}
function nthWeekday(year, month, weekday, n) {
  const first = at(year, month, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return at(year, month, 1 + offset + (n - 1) * 7);
}

const ticketOf = (top, text = top, perforation = '#00000055') => ({ topColor: top, textColor: text, perforationColor: perforation });

export const PRESETS = [
  {
    key: 'black-friday',
    name: 'Black Friday',
    emoji: '🖤',
    swatch: ['#0a0a0a', '#e8c873'],
    description: 'Black & gold sale look, price-tag art, gold sparkles. Through Cyber Monday.',
    dates: (now) =>
      nextWindow(now, (y) => {
        const thanksgiving = nthWeekday(y, 10, 4, 4); // 4th Thursday of November
        const friday = at(y, 10, thanksgiving.getDate() + 1);
        return [friday, at(y, 10, friday.getDate() + 4)]; // Fri → end of Cyber Monday
      }),
    theme: {
      badge: { mode: 'text', style: 'ribbon', icon: '', text: 'BLACK FRIDAY', subtext: 'SCRATCH & WIN', textColor: '#0a0a0a', bgColor: '#e8c873', font: 'sans', alt: 'Black Friday – Scratch & Win', widthPct: 82 },
      cover: { image: cover('black-friday'), fillColor: '#0a0a0a', borderColor: '#e8c873', borderWidth: 3 },
      ticket: { topColor: '#0a0a0a', bottomColor: '#ffffff', textColor: '#0a0a0a', perforationColor: '#e8c873', logoWhite: true },
      backdrop: { color: '#000000', opacity: 94 },
      sheet: { primaryColor: '#0a0a0a', primaryTextColor: '#e8c873', buttonRadius: 2 },
      effects: {
        ambient: { type: 'sparkles', colors: ['#e8c873', '#ffe7a3', '#ffffff'], density: 7, speed: 1.2 },
        glow: { enabled: true, color: '#e8c873', intensity: 1.3 },
        entrance: 'zoom',
        confetti: { enabled: true, colors: ['#e8c873', '#ffe7a3', '#ffffff', '#3a3a3a'], count: 70 },
        sparks: { enabled: true, colors: ['#e8c873', '#ffe7a3', '#ffffff'] },
      },
      copy: {
        phoneTitle: 'Black Friday Scratch & Win',
        phoneSubtitle: 'Our biggest drop of the year — verify to unlock your reward',
        scratchCta: 'Reveal My Deal',
        wonTitle: 'Deal Unlocked: ₹{amount} OFF',
        ticketWonSubtitle: 'Black Friday exclusive',
      },
    },
  },
  {
    key: 'christmas',
    name: 'Christmas',
    emoji: '🎄',
    swatch: ['#8b1e2d', '#f6e3c4'],
    description: 'Festive red with tree, gift & snowflake art, falling snow.',
    dates: (now) => nextWindow(now, (y) => [at(y, 11, 20), at(y, 11, 27)]),
    theme: {
      badge: { mode: 'text', style: 'pill', icon: '🎄', text: 'Merry Christmas', subtext: 'SCRATCH & WIN', textColor: '#8b1e2d', bgColor: '#ffffff', font: 'script', alt: 'Merry Christmas – Scratch & Win' },
      cover: { image: cover('christmas'), fillColor: '#8b1e2d', borderColor: '#ffffff' },
      ticket: ticketOf('#8b1e2d'),
      backdrop: { color: '#0d1b14', opacity: 92 },
      sheet: { primaryColor: '#8b1e2d' },
      effects: {
        ambient: { type: 'snow', colors: ['#ffffff', '#e8f1ff'], density: 8, speed: 1 },
        glow: { enabled: true, color: '#ffffff', intensity: 0.8 },
        entrance: 'drop',
        confetti: { enabled: true, colors: ['#8b1e2d', '#1f5f3b', '#ffffff', '#e6b85c'], count: 50 },
        sparks: { enabled: true, colors: ['#ffffff', '#e8f1ff', '#e6b85c'] },
      },
      copy: { phoneTitle: 'Christmas Scratch & Win', phoneSubtitle: 'Verify your number to unwrap your Lucira gift', scratchCta: 'Unwrap My Gift' },
    },
  },
  {
    key: 'new-year',
    name: 'New Year',
    emoji: '🎆',
    swatch: ['#0b0b1a', '#e6c27a'],
    description: 'Midnight navy & gold, fireworks, champagne & balloon art.',
    dates: (now) => nextWindow(now, (y) => [at(y, 11, 30), at(y + 1, 0, 3)]),
    theme: {
      badge: { mode: 'text', style: 'plain', icon: '🥂', text: 'Happy New Year', subtext: 'SCRATCH & WIN', textColor: '#f6e7c1', bgColor: '#e6c27a', font: 'serif', alt: 'Happy New Year – Scratch & Win' },
      cover: { image: cover('new-year'), fillColor: '#1c1c2e', borderColor: '#e6c27a' },
      ticket: ticketOf('#1c1c2e'),
      backdrop: { color: '#07070f', opacity: 94 },
      sheet: { primaryColor: '#1c1c2e', primaryTextColor: '#f6e7c1' },
      effects: {
        ambient: { type: 'fireworks', colors: ['#e6c27a', '#ffffff', '#c0c7d6'], density: 8, speed: 1.2 },
        glow: { enabled: true, color: '#e6c27a', intensity: 1.2 },
        entrance: 'zoom',
        confetti: { enabled: true, colors: ['#e6c27a', '#ffffff', '#c0c7d6', '#1c1c2e'], count: 60 },
        sparks: { enabled: true, colors: ['#e6c27a', '#ffffff'] },
      },
      copy: { phoneTitle: 'New Year Scratch & Win', phoneSubtitle: 'Start the year with an assured Lucira reward' },
    },
  },
  {
    key: 'valentines',
    name: "Valentine's",
    emoji: '💖',
    swatch: ['#b0284f', '#ffd6e2'],
    description: 'Rose pink with hearts, rings & floating hearts.',
    dates: (now) => nextWindow(now, (y) => [at(y, 1, 7), at(y, 1, 15)]),
    theme: {
      badge: { mode: 'text', style: 'pill', icon: '💖', text: 'Love, Lucira', subtext: 'SCRATCH & WIN', textColor: '#b0284f', bgColor: '#fff0f4', font: 'script', alt: "Valentine's – Scratch & Win" },
      cover: { image: cover('valentines'), fillColor: '#b0284f', borderColor: '#ffffff' },
      ticket: ticketOf('#b0284f'),
      backdrop: { color: '#2a0a14', opacity: 90 },
      sheet: { primaryColor: '#b0284f' },
      effects: {
        ambient: { type: 'hearts', colors: ['#ff6b8b', '#ffc2d4', '#ffffff'], density: 6, speed: 0.8 },
        glow: { enabled: true, color: '#ff6b8b', intensity: 1 },
        entrance: 'zoom',
        confetti: { enabled: true, colors: ['#b0284f', '#ff6b8b', '#ffc2d4', '#ffffff'], count: 44 },
        sparks: { enabled: true, colors: ['#ffc2d4', '#ffffff'] },
      },
      copy: { phoneTitle: "Valentine's Scratch & Win", phoneSubtitle: 'A little something for your love story' },
    },
  },
  {
    key: 'diwali',
    name: 'Diwali',
    emoji: '🪔',
    swatch: ['#5a413f', '#f5c76a'],
    description: 'The current Diwali card — designer badge & cover, gold fireworks.',
    dates: null,
    theme: {}, // the default theme is the Diwali card
  },
  {
    key: 'holi',
    name: 'Holi',
    emoji: '🎨',
    swatch: ['#7b2cbf', '#ffe066'],
    description: 'Vivid purple, colour-burst art and multicolour confetti rain.',
    dates: null,
    theme: {
      badge: { mode: 'text', style: 'pill', icon: '🎨', text: 'Happy Holi', subtext: 'SCRATCH & WIN', textColor: '#7b2cbf', bgColor: '#ffffff', font: 'script', alt: 'Happy Holi – Scratch & Win' },
      cover: { image: cover('holi'), fillColor: '#7b2cbf', borderColor: '#ffe066' },
      ticket: ticketOf('#7b2cbf'),
      backdrop: { color: '#1a0b26', opacity: 88 },
      sheet: { primaryColor: '#7b2cbf' },
      effects: {
        ambient: { type: 'confetti', colors: ['#ff006e', '#ff9f1c', '#3a86ff', '#38b000', '#ffbe0b'], density: 7, speed: 1 },
        glow: { enabled: true, color: '#ff9f1c', intensity: 1 },
        entrance: 'spring',
        confetti: { enabled: true, colors: ['#ff006e', '#ff9f1c', '#3a86ff', '#38b000', '#ffbe0b'], count: 70 },
        sparks: { enabled: true, colors: ['#ff006e', '#ff9f1c', '#3a86ff', '#ffbe0b'] },
      },
      copy: { phoneTitle: 'Holi Scratch & Win', phoneSubtitle: 'Add some colour — unlock your Lucira reward' },
    },
  },
  {
    key: 'rakhi',
    name: 'Raksha Bandhan',
    emoji: '🧡',
    swatch: ['#c2410c', '#facc15'],
    description: 'Saffron & marigold, rakhi and flower art, drifting petals.',
    dates: null,
    theme: {
      badge: { mode: 'text', style: 'ribbon', icon: '', text: 'Happy Rakhi', subtext: 'SCRATCH & WIN', textColor: '#c2410c', bgColor: '#fff7ed', font: 'script', alt: 'Raksha Bandhan – Scratch & Win' },
      cover: { image: cover('rakhi'), fillColor: '#c2410c', borderColor: '#facc15' },
      ticket: ticketOf('#c2410c'),
      backdrop: { color: '#24100a', opacity: 90 },
      sheet: { primaryColor: '#c2410c' },
      effects: {
        ambient: { type: 'petals', colors: ['#fb923c', '#fdba74', '#facc15'], density: 6, speed: 0.9 },
        glow: { enabled: true, color: '#fdba74', intensity: 1 },
        entrance: 'spring',
        confetti: { enabled: true, colors: ['#c2410c', '#fb923c', '#facc15', '#ffffff'], count: 44 },
        sparks: { enabled: true, colors: ['#fdba74', '#facc15', '#ffffff'] },
      },
      copy: { phoneTitle: 'Rakhi Scratch & Win', phoneSubtitle: 'Celebrate the bond — unlock your Lucira reward' },
    },
  },
  {
    key: 'akshaya-tritiya',
    name: 'Akshaya Tritiya',
    emoji: '✨',
    swatch: ['#7a5c1e', '#f5d27a'],
    description: 'Antique gold with coin, kalash & diya art — made for gold buying.',
    dates: null,
    theme: {
      badge: { mode: 'text', style: 'ribbon', icon: '', text: 'Akshaya Tritiya', subtext: 'SCRATCH & WIN', textColor: '#7a5c1e', bgColor: '#fff3c4', font: 'serif', alt: 'Akshaya Tritiya – Scratch & Win' },
      cover: { image: cover('akshaya-tritiya'), fillColor: '#7a5c1e', borderColor: '#f5d27a' },
      ticket: ticketOf('#7a5c1e'),
      backdrop: { color: '#1b1408', opacity: 92 },
      sheet: { primaryColor: '#7a5c1e' },
      effects: {
        ambient: { type: 'sparkles', colors: ['#f5d27a', '#fff3c4', '#ffffff'], density: 7, speed: 1 },
        glow: { enabled: true, color: '#f5d27a', intensity: 1.3 },
        entrance: 'flip',
        confetti: { enabled: true, colors: ['#7a5c1e', '#f5d27a', '#fff3c4', '#ffffff'], count: 50 },
        sparks: { enabled: true, colors: ['#f5d27a', '#fff3c4', '#ffffff'] },
      },
      copy: { phoneTitle: 'Akshaya Tritiya Scratch & Win', phoneSubtitle: 'An auspicious start — unlock your Lucira reward' },
    },
  },
  {
    key: 'eid',
    name: 'Eid',
    emoji: '🌙',
    swatch: ['#13584c', '#f2dca4'],
    description: 'Emerald & gold with crescent, lantern and star art.',
    dates: null,
    theme: {
      badge: { mode: 'text', style: 'pill', icon: '🌙', text: 'Eid Mubarak', subtext: 'SCRATCH & WIN', textColor: '#13584c', bgColor: '#fdf6e3', font: 'serif', alt: 'Eid Mubarak – Scratch & Win' },
      cover: { image: cover('eid'), fillColor: '#13584c', borderColor: '#f2dca4' },
      ticket: ticketOf('#13584c'),
      backdrop: { color: '#04140f', opacity: 92 },
      sheet: { primaryColor: '#13584c' },
      effects: {
        ambient: { type: 'sparkles', colors: ['#f2dca4', '#ffffff'], density: 6, speed: 0.8 },
        glow: { enabled: true, color: '#f2dca4', intensity: 1 },
        entrance: 'fade',
        confetti: { enabled: true, colors: ['#13584c', '#f2dca4', '#ffffff'], count: 44 },
        sparks: { enabled: true, colors: ['#f2dca4', '#ffffff'] },
      },
      copy: { phoneTitle: 'Eid Scratch & Win', phoneSubtitle: 'Celebrate with an assured Lucira reward' },
    },
  },
  {
    key: 'independence-day',
    name: 'Independence Day',
    emoji: '🇮🇳',
    swatch: ['#1c2f73', '#ff9933'],
    description: 'Navy with chakra & kite art, tricolour confetti.',
    dates: (now) => nextWindow(now, (y) => [at(y, 7, 12), at(y, 7, 16)]),
    theme: {
      badge: { mode: 'text', style: 'ribbon', icon: '', text: 'Independence Day', subtext: 'SCRATCH & WIN', textColor: '#1c2f73', bgColor: '#ffffff', font: 'serif', alt: 'Independence Day – Scratch & Win' },
      cover: { image: cover('independence-day'), fillColor: '#1c2f73', borderColor: '#ff9933' },
      ticket: ticketOf('#1c2f73'),
      backdrop: { color: '#060b20', opacity: 92 },
      sheet: { primaryColor: '#1c2f73' },
      effects: {
        ambient: { type: 'confetti', colors: ['#ff9933', '#ffffff', '#138808'], density: 6, speed: 0.9 },
        glow: { enabled: true, color: '#ff9933', intensity: 0.9 },
        entrance: 'spring',
        confetti: { enabled: true, colors: ['#ff9933', '#ffffff', '#138808', '#1c2f73'], count: 60 },
        sparks: { enabled: true, colors: ['#ff9933', '#ffffff', '#138808'] },
      },
      copy: { phoneTitle: 'Freedom Scratch & Win', phoneSubtitle: 'Celebrate the spirit — unlock your Lucira reward' },
    },
  },
  {
    key: 'mothers-day',
    name: "Mother's Day",
    emoji: '🌷',
    swatch: ['#b86b7d', '#fff0f3'],
    description: 'Dusty rose, flower & heart art, soft petals.',
    dates: (now) =>
      nextWindow(now, (y) => {
        const sunday = nthWeekday(y, 4, 0, 2); // 2nd Sunday of May
        return [at(y, 4, sunday.getDate() - 6), at(y, 4, sunday.getDate() + 1)];
      }),
    theme: {
      badge: { mode: 'text', style: 'pill', icon: '🌷', text: "Happy Mother's Day", subtext: 'SCRATCH & WIN', textColor: '#8c4a5a', bgColor: '#fff0f3', font: 'script', alt: "Mother's Day – Scratch & Win" },
      cover: { image: cover('mothers-day'), fillColor: '#b86b7d', borderColor: '#ffffff' },
      ticket: ticketOf('#8c4a5a'),
      backdrop: { color: '#24121a', opacity: 90 },
      sheet: { primaryColor: '#8c4a5a' },
      effects: {
        ambient: { type: 'petals', colors: ['#ffd1dc', '#ffffff', '#f4a7b9'], density: 5, speed: 0.7 },
        glow: { enabled: true, color: '#ffd1dc', intensity: 1 },
        entrance: 'fade',
        confetti: { enabled: true, colors: ['#8c4a5a', '#ffd1dc', '#ffffff'], count: 44 },
        sparks: { enabled: true, colors: ['#ffd1dc', '#ffffff'] },
      },
      copy: { phoneTitle: "Mother's Day Scratch & Win", phoneSubtitle: 'For the one who gave you everything' },
    },
  },
  {
    key: 'wedding',
    name: 'Wedding Season',
    emoji: '💍',
    swatch: ['#9d6b5f', '#fbe7de'],
    description: 'Rose-gold with ring & diamond art, drifting petals.',
    dates: null,
    theme: {
      badge: { mode: 'text', style: 'plain', icon: '💍', text: 'Wedding Season', subtext: 'SCRATCH & WIN', textColor: '#fbe7de', bgColor: '#9d6b5f', font: 'script', alt: 'Wedding Season – Scratch & Win' },
      cover: { image: cover('wedding'), fillColor: '#9d6b5f', borderColor: '#fbe7de' },
      ticket: ticketOf('#9d6b5f'),
      backdrop: { color: '#1f1412', opacity: 90 },
      sheet: { primaryColor: '#9d6b5f' },
      effects: {
        ambient: { type: 'petals', colors: ['#f3d9cf', '#e8b4a6', '#ffffff'], density: 5, speed: 0.7 },
        glow: { enabled: true, color: '#f3d9cf', intensity: 1 },
        entrance: 'fade',
        confetti: { enabled: true, colors: ['#9d6b5f', '#f3d9cf', '#e8b4a6', '#ffffff'], count: 44 },
        sparks: { enabled: true, colors: ['#f3d9cf', '#ffffff'] },
      },
    },
  },
  {
    key: 'classic',
    name: 'Lucira Classic',
    emoji: '💎',
    swatch: ['#5a413f', '#e9cfc2'],
    description: 'Evergreen brand look for between festivals — no festival badge.',
    dates: null,
    theme: {
      badge: { mode: 'none' },
      cover: { image: cover('classic'), fillColor: '#5a413f' },
      effects: {
        ambient: { type: 'sparkles', colors: ['#ffffff', '#f3d9b1'], density: 4, speed: 0.8 },
        glow: { enabled: true, color: '#f3d9b1', intensity: 0.7 },
        entrance: 'fade',
      },
    },
  },
];

/** A new theme from a template (unique id, optional suggested dates). */
export function buildThemeFromPreset(defaultTheme, preset, existingIds = [], { withDates = false } = {}) {
  const base = mergeDeep(defaultTheme, preset.theme);
  let id = preset.key;
  let n = 2;
  while (existingIds.includes(id)) id = `${preset.key}-${n++}`;
  const window = withDates && preset.dates ? preset.dates(Date.now()) : null;
  return {
    ...base,
    id,
    name: n > 2 ? `${preset.name} ${n - 1}` : preset.name,
    enabled: true,
    startAt: window?.startAt || null,
    endAt: window?.endAt || null,
  };
}

/** Re-style an existing theme with a template; keeps its id, name, on/off and schedule. */
export function applyPresetToTheme(defaultTheme, preset, theme) {
  const base = mergeDeep(defaultTheme, preset.theme);
  return { ...base, id: theme.id, name: theme.name, enabled: theme.enabled, startAt: theme.startAt, endAt: theme.endAt };
}
