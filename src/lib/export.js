import { oklchCss, toLch } from './color.js';
import { apca, fmtLc, fmtRatio, wcag } from './contrast.js';

const WHITE = [255, 255, 255];
const slug = (s) => (s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'custom';

export const FORMATS = {
  css: { label: 'CSS', ext: 'css' },
  tokens: { label: 'Tokens', ext: 'json' },
  hex: { label: 'Hex', ext: 'txt' },
  oklch: { label: 'OKLCH', ext: 'txt' },
  csv: { label: 'CSV', ext: 'csv' },
};

export function exportPalette(steps, format, name) {
  const id = slug(name);
  const v = (i) => `--dataviz-${id}-${i + 1}`;
  if (format === 'hex') return steps.map((s) => s.hex).join(', ');
  if (format === 'oklch') return steps.map((s) => oklchCss(s.lab)).join('\n');
  if (format === 'tokens') {
    const group = {};
    steps.forEach((s, i) => {
      const [L, C, H] = toLch(s.lab);
      group[i + 1] = {
        $type: 'color',
        $value: {
          colorSpace: 'oklch',
          components: [+L.toFixed(4), Number.isNaN(H) ? 0 : +C.toFixed(4), Number.isNaN(H) ? 'none' : +H.toFixed(2)],
          hex: s.hex.toLowerCase(), // DTCG: the sRGB fallback
        },
      };
    });
    return JSON.stringify({ dataviz: { [id]: group } }, null, 2);
  }
  if (format === 'csv') {
    const rows = steps.map((s, i) => {
      const [L, C, H] = toLch(s.lab);
      return [i + 1, s.hex, (L * 100).toFixed(2), C.toFixed(4), Number.isNaN(H) ? '' : H.toFixed(2), s.isWide ? 'P3' : 'sRGB',
        fmtRatio(wcag(WHITE, s.rgb)), fmtLc(apca(WHITE, s.rgb)).replace('−', '-'),
        fmtRatio(wcag([0, 0, 0], s.rgb)), fmtLc(apca([0, 0, 0], s.rgb)).replace('−', '-')].join(',');
    });
    return ['step,srgb_hex,oklch_l_pct,oklch_c,oklch_h,gamut,wcag_white_text,apca_white_text,wcag_black_text,apca_black_text', ...rows].join('\n');
  }
  // CSS. A custom property holding an unsupported value does not fall back to an earlier
  // line, so hex sits in @supports not, and wide-gamut values only load on P3 screens.
  const block = (f, pad, list = steps) => list.map((s) => `${pad}${v(s.index)}: ${f(s)};`).join('\n');
  const wide = steps.filter((s) => s.isWide);
  return [
    `:root {\n${block((s) => oklchCss(s.isWide ? s.fallback : s.lab), '  ')}\n}`,
    wide.length && `\n/* Display P3: ${wide.length} step${wide.length > 1 ? 's' : ''} outside sRGB */\n@media (color-gamut: p3) {\n  :root {\n${block((s) => oklchCss(s.lab), '    ', wide)}\n  }\n}`,
    `\n/* sRGB fallback */\n@supports not (color: oklch(0 0 0)) {\n  :root {\n${block((s) => s.hex, '    ')}\n  }\n}`,
  ].filter(Boolean).join('\n');
}
