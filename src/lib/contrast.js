// WCAG 2.x contrast ratio and APCA-W3 0.0.98G-4g. Both work on final sRGB (0–255).
import { toLinear } from './color.js';

export function wcag(a, b) {
  const lum = (c) => 0.2126 * toLinear(c[0] / 255) + 0.7152 * toLinear(c[1] / 255) + 0.0722 * toLinear(c[2] / 255);
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const apcaY = (c) =>
  0.2126729 * (c[0] / 255) ** 2.4 + 0.7151522 * (c[1] / 255) ** 2.4 + 0.072175 * (c[2] / 255) ** 2.4;
const softClamp = (y) => (y > 0.022 ? y : y + (0.022 - y) ** 1.414);

/** Signed Lc. Positive = dark on light, negative = light on dark. Order matters. */
export function apca(text, bg) {
  const t = softClamp(apcaY(text));
  const b = softClamp(apcaY(bg));
  if (Math.abs(b - t) < 0.0005) return 0;
  if (b > t) {
    const s = (b ** 0.56 - t ** 0.57) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (b ** 0.65 - t ** 0.62) * 1.14;
  return s > -0.1 ? 0 : (s + 0.027) * 100;
}

// Targets follow the Flood design system contrast audit (APCA leads, WCAG 2 is the subset check).
// WCAG 2.0 has no graphics rule: 3:1 for graphics arrived in 2.1 (1.4.11), and is labelled so.
export const TARGETS = {
  body: { label: 'Body text', lc: 75, ratio: 4.5, aaa: 7, rule: 'WCAG 2.0 · 1.4.3 / 1.4.6' },
  large: { label: 'Large text', lc: 60, ratio: 3, aaa: 4.5, rule: 'WCAG 2.0 · 1.4.3 / 1.4.6' },
  graphic: { label: 'Graphics', lc: 45, ratio: 3, aaa: null, rule: 'WCAG 2.1 · 1.4.11' },
};

export function wcagLevel(ratio, target) {
  const t = TARGETS[target];
  if (t.aaa && ratio >= t.aaa) return 'AAA';
  return ratio >= t.ratio ? (t.aaa ? 'AA' : 'Pass') : 'Fail';
}
export const apcaTier = (lc) => {
  const a = Math.abs(lc);
  return a >= 90 ? 'Preferred' : a >= 75 ? 'Body' : a >= 60 ? 'Content' : a >= 45 ? 'Large' : a >= 30 ? 'Spot' : a >= 15 ? 'Divider' : 'Invisible';
};

/** Full result for one foreground on one background. */
export function evaluate(fg, bg, target) {
  const t = TARGETS[target];
  const ratio = wcag(fg, bg);
  const lc = apca(fg, bg);
  return {
    ratio, lc,
    level: wcagLevel(ratio, target),
    tier: apcaTier(lc),
    wcagPass: ratio >= t.ratio,
    apcaPass: Math.abs(lc) >= t.lc,
  };
}

// Truncate, never round: 4.499 must not read as 4.50 beside a fail.
export const fmtRatio = (r) => (Math.floor(r * 100 + 1e-9) / 100).toFixed(2);
export const fmtLc = (lc) => (lc < 0 ? '−' : '') + (Math.floor(Math.abs(lc) * 10 + 1e-9) / 10).toFixed(1);

// The four standard pairs. Light and dark surfaces are the suite's --surface-0 values.
// "on" = text sits on the step; otherwise the step sits on the surface. APCA cares which is which.
export const PAIRS = [
  { id: 'white', label: 'White text on it', short: 'White text', rgb: [255, 255, 255], on: true },
  { id: 'black', label: 'Black text on it', short: 'Black text', rgb: [0, 0, 0], on: true },
  { id: 'light', label: 'It on light surface', short: 'On light surface', rgb: [250, 250, 250], on: false },
  { id: 'dark', label: 'It on dark surface', short: 'On dark surface', rgb: [34, 34, 34], on: false },
];
export const test = (rgb, pair, target) =>
  pair.on ? evaluate(pair.rgb, rgb, target) : evaluate(rgb, pair.rgb, target);
