// Neutral roles, read live from the theme blocks of tokens.css and measured.
// Nothing is retyped: replace src/styles/tokens.css and this follows.
import css from '../styles/tokens.css?raw';
import { parseColor, rgb8 } from './color.js';
import { apca, wcag } from './contrast.js';

// What each kind of role has to reach. Same targets as the design system's contrast audit.
export const KINDS = {
  text: { label: 'Body text', ratio: 4.5, lc: 75 },
  icon: { label: 'Icon', ratio: 3, lc: 60 },
  spot: { label: 'Disabled', ratio: null, lc: 30 },
  selected: { label: 'Text on selected', ratio: 4.5, lc: 75 },
  step: { label: 'Surface or line', ratio: null, lc: null },
};
const ROLES = [
  ['--surface-canvas', 'step'], ['--surface-sunken', 'step'], ['--surface-0', 'step'], ['--surface-1', 'step'],
  ['--surface-2', 'step'], ['--surface-3', 'step'], ['--surface-4', 'step'],
  ['--border-primary', 'step'], ['--border-secondary', 'step'],
  ['--text-primary', 'text'], ['--text-secondary', 'text'], ['--text-tertiary', 'text'], ['--text-disabled', 'spot'],
  ['--icon-primary', 'icon'], ['--icon-secondary', 'icon'],
  ['--surface-selected', 'step'], ['--text-on-selected', 'selected'],
];

/** Custom properties of a theme as written: 'dark', 'light' or 'system' (the light values under an OS light theme). */
export function parseTheme(text, theme) {
  const vars = {};
  for (const [, selector, body] of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const system = selector.includes('"system"');
    const root = selector.includes(':root') && !system;
    if (root || (theme === 'light' && selector.includes('"light"')) || (theme === 'system' && system)) {
      for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[name] = value.trim();
    }
  }
  return vars;
}
function resolve(vars, name, depth = 0) {
  const v = vars[name];
  const ref = v?.match(/^var\((--[\w-]+)\)$/);
  if (ref) return depth < 10 ? resolve(vars, ref[1], depth + 1) : null;
  return /^#[0-9a-f]{6}$/i.test(v || '') ? v.toUpperCase() : null;
}

const rgb = (hex) => rgb8(parseColor(hex));
const on = (hex, bg) => ({ ratio: wcag(rgb(hex), rgb(bg)), lc: apca(rgb(hex), rgb(bg)) });

// Text and icons are measured on the shell and on the hardest surface they sit on, the well included.
// Surfaces and lines are measured against the shell. Text on a selected row is measured on that row.
const UNDER_TEXT = ['--surface-0', '--surface-1', '--surface-2', '--surface-3', '--surface-sunken', '--surface-canvas'];

/** Every role of a theme with its primitive, hex and contrast. Null if tokens.css lacks one. */
export function roles(theme, text = css) {
  const vars = parseTheme(text, theme);
  const hex = Object.fromEntries(ROLES.map(([token]) => [token, resolve(vars, token)]));
  if (Object.values(hex).some((h) => !h)) return null;
  return ROLES.map(([token, kind]) => {
    const shell = on(hex[token], hex[kind === 'selected' ? '--surface-selected' : '--surface-0']);
    const row = { token, kind, hex: hex[token], from: vars[token].replace(/^var\(--(?:ui-)?|\)$/g, ''), shell };
    if (kind === 'step') return row;
    const worst = kind === 'selected' ? shell
      : UNDER_TEXT.map((s) => on(hex[token], hex[s])).reduce((a, b) => (Math.abs(b.lc) < Math.abs(a.lc) ? b : a));
    const k = KINDS[kind];
    const ok = (m) => ({ wcag: k.ratio == null || m.ratio >= k.ratio, apca: Math.abs(m.lc) >= k.lc });
    return { ...row, worst, shellOk: ok(shell), worstOk: ok(worst) };
  });
}

/** Lightness change from each stop to the next, in OKLCH points. The first stop has none. */
export const drops = (steps) => steps.map((s, i) => (i ? Math.abs(steps[i - 1].lab[0] - s.lab[0]) * 100 : null));
