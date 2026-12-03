// App state: defaults, validation, and the shareable URL. Nothing here throws, and
// sanitize() is the only way in, so a broken link can never break the app.
import { hexOf, inSrgb, oklchCss, parseColor, splitColors } from './color.js';
import { FLOOD } from './flood.js';
import { MAX_ANCHORS, MAX_STEPS, MIN_STEPS, SPACES } from './palette.js';

const C = (list) => list.map(parseColor);

// Each finalised step is an input colour and the curve passes through all of them, so at the
// family's own step count the palette is the published one, hex for hex.
export const EXACT = { space: 'oklch', curve: 'spline', spacing: 'position', overrides: {} };
// The presentation's method: a few colours, a Bézier path, lightness evened out.
export const FORMULATE = { space: 'oklch', curve: 'bezier', spacing: 'lightness', overrides: {} };

const FINALISED = FLOOD.ramps.filter((r) => r.steps.length > 2).map((r) => ({
  id: 'flood-' + r.id, group: 'Finalised Flood steps', label: r.label + '  100 → 1200',
  anchors: r.steps.map((s) => s.hex), steps: r.steps.length, settings: EXACT,
}));

const NEUTRAL = [
  [FLOOD.neutrals[0], 'flood-light-neutral', 'Light neutral  100 → 1200'],
  [FLOOD.neutrals[1], 'flood-dark-neutral', 'Dark neutral  100 → 1200'],
].filter(([r]) => r.steps.length > 2).map(([r, id, label]) => ({
  id, group: 'Neutrals', label, anchors: r.steps.map((s) => s.hex), steps: r.steps.length, settings: EXACT,
}));

const BRAND_NEUTRAL = FLOOD.brand.filter((r) => r.id === 'neutral' && r.steps.length > 1).map((r) => ({
  id: 'neutral', group: 'Jacobs brand colours', label: 'Neutral  N1 → N6', anchors: r.steps.map((s) => s.hex),
}));

export const PRESETS = [
  ...FINALISED,
  ...NEUTRAL,
  { id: 'blue', group: 'Jacobs brand colours', label: 'Blue  P4 → P1 → P2 → P3', anchors: ['#001E55', '#231EDC', '#0A7DFF', '#5AE6FF'] },
  { id: 'purple', group: 'Jacobs brand colours', label: 'Purple  P4 → P1 → P2 → P3', anchors: ['#460F32', '#6F006E', '#A800A8', '#D7A5F5'] },
  { id: 'red', group: 'Jacobs brand colours', label: 'Red  P4 → P1 → P2 → P3', anchors: ['#690A28', '#D72850', '#FF465F', '#FF9191'] },
  { id: 'yellow', group: 'Jacobs brand colours', label: 'Yellow  P4 → P1 → P2 → P3', anchors: ['#C05C27', '#FFA014', '#FFB41E', '#FFDC78'] },
  { id: 'orange', group: 'Jacobs brand colours', label: 'Orange  P4 → P1 → P2 → P3', anchors: ['#922700', '#FF6100', '#FF8600', '#FFCA8F'] },
  { id: 'green', group: 'Jacobs brand colours', label: 'Green  P4 → P1 → P2 → P3', anchors: ['#036949', '#007D55', '#0AD287', '#78FAC8'] },
  ...BRAND_NEUTRAL,
  { id: 'diff', group: 'Diverging', label: 'Difference  blue ↔ red', type: 'diverging', anchors: ['#1F3AB5', '#4FA8FB', '#E5E5E5'], anchorsB: ['#E5E5E5', '#F35A69', '#821131'] },
  { id: 'blueorange', group: 'Diverging', label: 'Difference  blue ↔ orange', type: 'diverging', anchors: ['#1F3AB5', '#4FA8FB', '#E5E5E5'], anchorsB: ['#E5E5E5', '#FF9735', '#922700'] },
  { id: 'chroma', group: 'Chroma.js helper', label: 'Default  sequential', anchors: ['#00429D', '#96FFEA', '#FFFFE0'] },
  { id: 'chromadiv', group: 'Chroma.js helper', label: 'Default  diverging', type: 'diverging', anchors: ['#00429D', '#96FFEA', '#FFFFE0'], anchorsB: ['#FFFFE0', '#FF005E', '#93003A'] },
];

// If tokens.css is ever replaced with something unreadable, start from brand blue instead of nothing.
const START = FINALISED[0] || { ...PRESETS.find((p) => p.id === 'blue'), steps: 12, settings: FORMULATE };

export const DEFAULTS = {
  type: 'sequential',
  steps: START.steps, // 12
  anchors: C(START.anchors), // Flood blue, 100 → 1200
  anchorsB: C(PRESETS.find((p) => p.id === 'diff').anchorsB),
  gamut: 'p3',
  ...START.settings,
};

const pick = (v, allowed, d) => (allowed.includes(v) ? v : d);
const isLab = (c) => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite);

export function sanitize(s) {
  const src = s && typeof s === 'object' ? s : {};
  const anchorsOf = (list, d) => {
    const ok = (Array.isArray(list) ? list : []).filter(isLab).slice(0, MAX_ANCHORS);
    return ok.length ? ok : d;
  };
  const n = Math.round(Number(src.steps));
  const steps = Number.isFinite(n) ? Math.max(MIN_STEPS, Math.min(MAX_STEPS, n)) : DEFAULTS.steps;
  const overrides = {};
  for (const [k, v] of Object.entries(src.overrides || {})) {
    const i = Number(k);
    if (Number.isInteger(i) && i >= 0 && i < steps && Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) {
      overrides[i] = [Math.max(0, Math.min(1, v[0])), Math.max(0, Math.min(0.4, v[1])), ((v[2] % 360) + 360) % 360];
    }
  }
  return {
    type: pick(src.type, ['sequential', 'diverging'], DEFAULTS.type),
    steps,
    anchors: anchorsOf(src.anchors, DEFAULTS.anchors),
    anchorsB: anchorsOf(src.anchorsB, DEFAULTS.anchorsB),
    space: pick(src.space, Object.keys(SPACES), DEFAULTS.space),
    curve: pick(src.curve, ['bezier', 'spline', 'linear'], DEFAULTS.curve),
    spacing: pick(src.spacing, ['lightness', 'difference', 'position'], DEFAULTS.spacing),
    gamut: pick(src.gamut, ['p3', 'srgb'], DEFAULTS.gamut),
    overrides,
  };
}

/* ---------- URL ---------- */
const anchorText = (c) => (inSrgb(c) ? hexOf(c).slice(1) : oklchCss(c));

export function toHash(s) {
  const q = new URLSearchParams({
    t: s.type, n: String(s.steps), a: s.anchors.map(anchorText).join(','),
    sp: s.space, c: s.curve, e: s.spacing, g: s.gamut,
  });
  if (s.type === 'diverging') q.set('b', s.anchorsB.map(anchorText).join(','));
  const o = Object.entries(s.overrides);
  if (o.length) q.set('o', o.map(([i, v]) => [i, ...v.map((x) => +x.toFixed(4))].join('_')).join(','));
  return '#' + q.toString();
}

const parseList = (t) => splitColors(t || '').map(parseColor).filter(Boolean);

/** Our own links, plus Chroma.js Color Palette Helper links ("#/9|s|hex,hex|hex|1|1"). Null if neither. */
export function fromHash(hash) {
  let h = String(hash || '');
  const at = h.indexOf('#');
  if (at >= 0) h = h.slice(at + 1);
  const gka = (t) => {
    const p = t.replace(/^\//, '').split('|');
    if (p.length !== 6) return null;
    const anchors = parseList(p[2]);
    if (!anchors.length) return null;
    return sanitize({
      type: p[1] === 's' ? 'sequential' : 'diverging', steps: Number(p[0]),
      anchors,
      anchorsB: parseList(p[3]).length ? parseList(p[3]) : anchors.slice().reverse(),
      spacing: p[4] === '1' ? 'lightness' : 'position', curve: p[5] === '1' ? 'bezier' : 'linear',
    });
  };
  let plain = h;
  try { plain = decodeURIComponent(h); } catch { /* malformed escape: use as is */ }
  if (plain.includes('|')) return gka(plain);
  const q = new URLSearchParams(h);
  if (!q.get('a')) return null;
  const overrides = {};
  for (const part of (q.get('o') || '').split(',')) {
    const [i, ...v] = part.split('_').map(Number);
    if (v.length === 3) overrides[i] = v;
  }
  return sanitize({
    type: q.get('t'), steps: q.get('n'), anchors: parseList(q.get('a')), anchorsB: parseList(q.get('b')),
    space: q.get('sp'), curve: q.get('c'), spacing: q.get('e'), gamut: q.get('g'), overrides,
  });
}
