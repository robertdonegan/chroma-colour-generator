// Palette generation. Pure and total: any state in, a full palette out.
import {
  cielabToOklab, deltaE, fromLch, hexOf, inSrgb, mapToGamut, oklabToCielab, oklabToRgb,
  rgb8, rgbToOklab, toLch,
} from './color.js';
import { simulate, VISION } from './cvd.js';

export const MIN_STEPS = 3;
export const MAX_STEPS = 24;
export const MAX_ANCHORS = 24;

export const SPACES = {
  oklch: { label: 'OKLCH', note: 'Hue travels around the wheel, chroma is kept' },
  oklab: { label: 'OKLab', note: 'Straight line, perceptual' },
  lab: { label: 'CIE Lab', note: 'What Chroma.js uses' },
  srgb: { label: 'sRGB', note: 'Naïve mix, for comparison' },
};

/* ---------- into / out of the interpolation space ---------- */
function encode(anchors, space) {
  if (space === 'oklab') return anchors.map((c) => c.slice());
  if (space === 'lab') return anchors.map(oklabToCielab);
  if (space === 'srgb') return anchors.map(oklabToRgb);
  const pts = anchors.map(toLch);
  // Greys have no hue: borrow the nearest anchor's, so white doesn't drag the ramp through red.
  const hues = pts.map((p) => p[2]);
  const borrowed = hues.map((h, i) => {
    if (!Number.isNaN(h)) return h;
    for (let d = 1; d < hues.length; d++) {
      if (!Number.isNaN(hues[i - d] ?? NaN)) return hues[i - d];
      if (!Number.isNaN(hues[i + d] ?? NaN)) return hues[i + d];
    }
    return 0;
  });
  // Unwrap so each leg takes the shorter way round.
  for (let i = 1; i < borrowed.length; i++) {
    const d = ((((borrowed[i] - borrowed[i - 1]) % 360) + 540) % 360) - 180;
    borrowed[i] = borrowed[i - 1] + d;
  }
  return pts.map((p, i) => [p[0], p[1], borrowed[i]]);
}
const decode = (p, space) =>
  space === 'oklab' ? p
    : space === 'lab' ? cielabToOklab(p)
      : space === 'srgb' ? rgbToOklab(p)
        : fromLch([p[0], Math.max(0, p[1]), p[2]]);

/* ---------- curves ---------- */
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function bezier(pts, t) {
  let p = pts;
  while (p.length > 1) p = p.slice(1).map((q, i) => mix(p[i], q, t));
  return p[0];
}
function segment(pts, t) {
  const x = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(x));
  return [i, x - i];
}
function linear(pts, t) {
  const [i, f] = segment(pts, t);
  return mix(pts[i], pts[i + 1], f);
}
// Monotone cubic Hermite (Fritsch–Carlson): passes through every anchor, never overshoots.
function spline(pts, t) {
  const [i, f] = segment(pts, t);
  return pts[0].map((_, k) => {
    const v = pts.map((p) => p[k]);
    const d = v.slice(1).map((x, j) => x - v[j]);
    const slope = (j) => {
      if (j === 0) return d[0];
      if (j === v.length - 1) return d[d.length - 1];
      return d[j - 1] * d[j] <= 0 ? 0 : (2 * d[j - 1] * d[j]) / (d[j - 1] + d[j]);
    };
    const [m0, m1] = [slope(i), slope(i + 1)];
    const [f2, f3] = [f * f, f * f * f];
    return (2 * f3 - 3 * f2 + 1) * v[i] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * v[i + 1] + (f3 - f2) * m1;
  });
}
const CURVES = { bezier, spline, linear };

/* ---------- one arm: anchors → f(u) with even spacing ---------- */
const SAMPLES = 256;
function arm(anchors, { space, curve, spacing }) {
  if (anchors.length === 1) return { at: () => anchors[0], spacing, fellBack: false };
  const pts = encode(anchors, space);
  const raw = (t) => decode(CURVES[curve](pts, t), space);
  if (spacing === 'position') return { at: raw, spacing, fellBack: false };

  const s = Array.from({ length: SAMPLES + 1 }, (_, i) => raw(i / SAMPLES));
  const dir = Math.sign(s[SAMPLES][0] - s[0][0]);
  const monotone = dir !== 0 && Math.abs(s[SAMPLES][0] - s[0][0]) > 0.02 &&
    s.every((c, i) => i === 0 || (c[0] - s[i - 1][0]) * dir >= -1e-4);
  const useL = spacing === 'lightness' && monotone;
  // Cumulative "distance" travelled: lightness when it only goes one way, else colour difference.
  const cum = [0];
  for (let i = 1; i <= SAMPLES; i++) {
    cum.push(cum[i - 1] + (useL ? Math.max(0, (s[i][0] - s[i - 1][0]) * dir) : deltaE(s[i], s[i - 1])));
  }
  const total = cum[SAMPLES];
  const at = (u) => {
    if (u <= 0 || total === 0) return s[0];
    if (u >= 1) return s[SAMPLES];
    const want = u * total;
    let lo = 0;
    let hi = SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= want) lo = mid;
      else hi = mid;
    }
    const gap = cum[hi] - cum[lo];
    return raw((lo + (gap ? (want - cum[lo]) / gap : 0)) / SAMPLES);
  };
  return { at, spacing: useL ? 'lightness' : 'difference', fellBack: spacing === 'lightness' && !useL };
}

/* ---------- palette ---------- */
export function makeStep(lab, gamut, index, edited = false) {
  const wide = mapToGamut(lab, gamut);
  const hex = hexOf(wide);
  const rgb = rgb8(wide);
  const fallback = rgbToOklab(rgb.map((c) => c / 255));
  return {
    index, edited, lab: wide, hex, rgb, fallback,
    isWide: !inSrgb(wide),
    shift: inSrgb(wide) ? 0 : deltaE(wide, fallback),
  };
}

export function generate(state) {
  const { type, steps, gamut, overrides = {} } = state;
  const A = state.anchors;
  const B = state.anchorsB;
  const left = arm(A, state);
  const right = type === 'diverging' ? arm(B, state) : null;
  const f = right ? (t) => (t <= 0.5 ? left.at(t * 2) : right.at(t * 2 - 1)) : left.at;

  const list = Array.from({ length: steps }, (_, i) => {
    const o = overrides[i];
    return makeStep(o ? fromLch(o) : f(i / (steps - 1)), gamut, i, !!o);
  });
  const path = Array.from({ length: 65 }, (_, i) => mapToGamut(f(i / 64), gamut));
  return { steps: list, path, fellBack: left.fellBack || !!right?.fellBack };
}

/* ---------- checks ---------- */
// Neighbour difference: 0.02 ≈ just noticeable side by side; 0.06 stays readable as a
// separate class in a legend. Opposite arms reuse the suite's categorical floor (0.08 / 0.15).
export const DISTINCT = { pass: 0.06, warn: 0.02 };
export const OPPOSITE = { pass: 0.15, warn: 0.08 };
export const grade = (v, t) => (v >= t.pass - 1e-9 ? 'pass' : v >= t.warn ? 'warn' : 'fail');

export function neighbours(labs) {
  return labs.slice(1).map((c, i) => deltaE(c, labs[i]));
}

export function checkVision(steps, type) {
  return VISION.map((v) => {
    const labs = steps.map((s) => simulate(s.fallback, v.id));
    const d = neighbours(labs);
    const min = Math.min(...d);
    let result = grade(min, DISTINCT);
    let opposite = null;
    if (type === 'diverging') {
      // Mirror pairs share a lightness, so only hue separates them.
      // The outer half of each arm carries the message; pairs beside the midpoint are meant to be close.
      const n = steps.length;
      const reach = Math.max(1, Math.floor(n / 4));
      opposite = Math.min(...Array.from({ length: reach }, (_, i) => deltaE(labs[i], labs[n - 1 - i])));
      const g = grade(opposite, OPPOSITE);
      if (g === 'fail' || (g === 'warn' && result === 'pass')) result = g;
    }
    return { ...v, labs, min, at: d.indexOf(min), opposite, result };
  });
}

/** 0–1: how even the lightness steps are (1 = identical). Null when lightness barely moves. */
export function evenness(labs) {
  const d = neighbours(labs.map((c) => [c[0], 0, 0]));
  const mean = d.reduce((a, b) => a + b, 0) / d.length;
  if (mean < 0.005) return null;
  const sd = Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length);
  return Math.max(0, 1 - sd / mean);
}

export function lightnessOrder(labs, type) {
  const d = labs.slice(1).map((c, i) => c[0] - labs[i][0]);
  const oneWay = (x) => x.every((v) => v > 1e-4) || x.every((v) => v < -1e-4);
  if (type !== 'diverging') return oneWay(d);
  const n = labs.length;
  const left = d.slice(0, Math.floor((n - 1) / 2));
  const right = d.slice(Math.ceil((n - 1) / 2));
  return oneWay(left) && oneWay(right) && Math.sign(left[0]) === -Math.sign(right[0]);
}
