// Colour maths. Every colour inside the app is an OKLab triple [L, a, b] (L 0–1),
// which is unbounded, so wide-gamut values survive until the moment they are output.
// No function here throws on bad input: parsers return null.

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mul = (m, v) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const RAD = Math.PI / 180;

/* ---------- transfer functions (sRGB and Display P3 share the curve) ---------- */
export const toLinear = (c) => {
  const a = Math.abs(c);
  return a <= 0.04045 ? c / 12.92 : Math.sign(c) * ((a + 0.055) / 1.055) ** 2.4;
};
export const toGamma = (c) => {
  const a = Math.abs(c);
  return a <= 0.0031308 ? c * 12.92 : Math.sign(c) * (1.055 * a ** (1 / 2.4) - 0.055);
};

/* ---------- OKLab <-> linear sRGB (Björn Ottosson) ---------- */
export function linearToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function oklabToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export const rgbToOklab = (rgb) => linearToOklab(rgb.map(toLinear)); // rgb 0–1
export const oklabToRgb = (lab) => oklabToLinear(lab).map(toGamma);

export const toLch = ([L, a, b]) => {
  const C = Math.hypot(a, b);
  const H = (Math.atan2(b, a) / RAD + 360) % 360;
  return [L, C, C < 0.002 ? NaN : H]; // hue is powerless for greys
};
export const fromLch = ([L, C, H]) =>
  Number.isNaN(H) ? [L, 0, 0] : [L, C * Math.cos(H * RAD), C * Math.sin(H * RAD)];

/* ---------- Display P3 ---------- */
const SRGB_TO_P3 = [
  [0.8224619687, 0.1775380313, 0],
  [0.0331941989, 0.9668058011, 0],
  [0.0170826307, 0.0723974407, 0.9105199286],
];
const P3_TO_SRGB = [
  [1.2249401763, -0.2249401763, 0],
  [-0.0420569547, 1.0420569547, 0],
  [-0.0196375546, -0.0786360456, 1.0982736002],
];
export const oklabToP3 = (lab) => mul(SRGB_TO_P3, oklabToLinear(lab)).map(toGamma);
export const p3ToOklab = (p3) => linearToOklab(mul(P3_TO_SRGB, p3.map(toLinear)));

/* ---------- CIE Lab, D65 (the space chroma.js interpolates in) ---------- */
const RGB_XYZ = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
];
const XYZ_RGB = [
  [3.2404542, -1.5371385, -0.4985314],
  [-0.969266, 1.8760108, 0.041556],
  [0.0556434, -0.2040259, 1.0572252],
];
const WHITE = [0.95047, 1, 1.08883];
const E = 216 / 24389;
const K = 24389 / 27;
export function oklabToCielab(lab) {
  const f = mul(RGB_XYZ, oklabToLinear(lab)).map((v, i) => {
    const t = v / WHITE[i];
    return t > E ? Math.cbrt(t) : (K * t + 16) / 116;
  });
  return [116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])];
}
export function cielabToOklab([L, a, b]) {
  const fy = (L + 16) / 116;
  const inv = (t) => (t ** 3 > E ? t ** 3 : (116 * t - 16) / K);
  return linearToOklab(
    mul(XYZ_RGB, [inv(fy + a / 500) * WHITE[0], inv(fy) * WHITE[1], inv(fy - b / 200) * WHITE[2]])
  );
}

/* ---------- gamut ---------- */
const within = (rgb, eps) => rgb.every((c) => c >= -eps && c <= 1 + eps);
export const inSrgb = (lab, eps = 0.0006) => within(oklabToRgb(lab), eps);
export const inP3 = (lab, eps = 0.0006) => within(oklabToP3(lab), eps);

// CSS Color 4 style mapping: hold lightness and hue, reduce chroma until it fits.
export function mapToGamut(lab, gamut = 'srgb') {
  const ok = gamut === 'p3' ? inP3 : inSrgb;
  if (!lab.every(Number.isFinite)) return [0, 0, 0];
  if (lab[0] >= 1) return [1, 0, 0];
  if (lab[0] <= 0) return [0, 0, 0];
  if (ok(lab)) return lab;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (ok([lab[0], lab[1] * mid, lab[2] * mid])) lo = mid;
    else hi = mid;
  }
  return [lab[0], lab[1] * lo, lab[2] * lo];
}

/* ---------- output ---------- */
export const rgb8 = (lab) => oklabToRgb(mapToGamut(lab)).map((c) => Math.round(clamp01(c) * 255));
export const hexOf = (lab) =>
  '#' + rgb8(lab).map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
const trim = (n, d) => String(+n.toFixed(d));
export function oklchCss(lab) {
  const [L, C, H] = toLch(lab);
  return `oklch(${trim(L * 100, 2)}% ${trim(Number.isNaN(H) ? 0 : C, 4)} ${Number.isNaN(H) ? 'none' : trim(H, 2)})`;
}
export const p3Css = (lab) =>
  `color(display-p3 ${oklabToP3(lab).map((c) => trim(clamp01(c), 4)).join(' ')})`;

/* ---------- difference ---------- */
export const deltaE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/* ---------- parsing ---------- */
const NAMED = {
  white: 'ffffff', black: '000000', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00',
  lightyellow: 'ffffe0', orange: 'ffa500', purple: '800080', pink: 'ffc0cb', teal: '008080', navy: '000080',
  cyan: '00ffff', aqua: '00ffff', magenta: 'ff00ff', fuchsia: 'ff00ff', lime: '00ff00', maroon: '800000',
  olive: '808000', gray: '808080', grey: '808080', silver: 'c0c0c0', gold: 'ffd700', indigo: '4b0082',
  crimson: 'dc143c', tomato: 'ff6347', coral: 'ff7f50', salmon: 'fa8072', khaki: 'f0e68c', beige: 'f5f5dc',
  ivory: 'fffff0', turquoise: '40e0d0', skyblue: '87ceeb', steelblue: '4682b4', royalblue: '4169e1',
  darkred: '8b0000', darkgreen: '006400', darkblue: '00008b', darkorange: 'ff8c00', hotpink: 'ff69b4',
  deeppink: 'ff1493', orchid: 'da70d6', plum: 'dda0dd', violet: 'ee82ee', chocolate: 'd2691e', brown: 'a52a2a',
  lightblue: 'add8e6', lightgreen: '90ee90', seagreen: '2e8b57', forestgreen: '228b22', midnightblue: '191970',
};
const num = (s, scale = 1) => {
  if (s === 'none') return 0;
  const v = parseFloat(s);
  return s.endsWith('%') ? (v / 100) * scale : v;
};
const NUM = '([+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:%|deg)?|none)';
const FN = new RegExp(`^(rgba?|oklch|oklab)\\(\\s*${NUM}[\\s,]+${NUM}[\\s,]+${NUM}\\s*(?:[/,][^)]*)?\\)$`);
const P3 = new RegExp(`^color\\(\\s*display-p3\\s+${NUM}\\s+${NUM}\\s+${NUM}\\s*(?:/[^)]*)?\\)$`);

/** Any supported colour string → OKLab, or null. Alpha is ignored. */
export function parseColor(input) {
  if (typeof input !== 'string') return null;
  let s = input.trim().toLowerCase();
  if (Object.hasOwn(NAMED, s)) s = NAMED[s];
  const h = s.replace(/^#/, '');
  if (/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(h)) {
    const f = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
    return rgbToOklab([0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255));
  }
  let out = null;
  let m = s.match(FN);
  if (m) {
    const [, fn, x, y, z] = m;
    if (fn.startsWith('rgb')) out = rgbToOklab([x, y, z].map((v) => clamp01(num(v, 255) / 255)));
    else if (fn === 'oklch') out = fromLch([clamp01(num(x, 1)), Math.max(0, num(y, 0.4)), num(z, 360)]);
    else out = [clamp01(num(x, 1)), num(y, 0.4), num(z, 0.4)];
  } else if ((m = s.match(P3))) {
    out = p3ToOklab(m.slice(1).map((v) => clamp01(num(v, 1))));
  }
  return out && out.every(Number.isFinite) ? out.map((v, i) => (i ? Math.max(-0.5, Math.min(0.5, v)) : v)) : null;
}

/** Split "a, b c; oklch(…)" into colour strings without breaking functions. */
export const splitColors = (text) =>
  String(text).match(/[a-z0-9-]+\([^)]*\)|#?[a-z0-9]+/gi) || [];
