import { deltaE, parseColor, rgb8 } from './color.js';

const step = (name, hex, label, alias) => {
  const lab = parseColor(hex);
  return { name, hex: hex.toUpperCase(), label, alias, lab, rgb: rgb8(lab) };
};
const title = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function parseFlood(css) {
  const raw = {};
  // First declaration wins: primitives sit above the themed blocks.
  for (const m of css.matchAll(/(--(?:ui|brand|dataviz)-[\w-]+)\s*:\s*([^;]+);\s*(?:\/\*\s*(.*?)\s*\*\/)?/g)) {
    if (!raw[m[1]]) raw[m[1]] = { value: m[2].trim(), note: m[3] };
  }
  const resolve = (name, depth = 0) => {
    const v = raw[name]?.value;
    if (!v || depth > 8) return null;
    const ref = v.match(/^var\((--[\w-]+)\)$/);
    return ref ? resolve(ref[1], depth + 1) : /^#[0-9a-f]{6}$/i.test(v) ? v : null;
  };

  const ramps = ['blue', 'green', 'yellow', 'orange', 'red', 'purple'].map((id) => ({
    id, label: title(id),
    steps: Array.from({ length: 12 }, (_, i) => (i + 1) * 100)
      .map((n) => [n, resolve(`--ui-${id}-${n}`)]).filter(([, h]) => h)
      .map(([n, h]) => step(`--ui-${id}-${n}`, h, String(n))),
  }));

  const neutral = (id, label) => ({
    id, label,
    steps: Object.keys(raw)
      .filter((k) => new RegExp(`^--ui-${id}-n?\\d+$`).test(k) && resolve(k))
      .map((k) => step(k, resolve(k), k.replace(`--ui-${id}-`, '').replace(/^n/, '−'))),
  });
  const neutrals = [neutral('light-neutral', 'Light neutral'), neutral('dark-neutral', 'Dark neutral')];

  const brand = ['blue', 'green', 'purple', 'red', 'yellow', 'orange'].map((id) => ({
    id, label: title(id),
    steps: [1, 2, 3, 4].map((p) => [p, resolve(`--brand-${id}-p${p}`)]).filter(([, h]) => h)
      .map(([p, h]) => step(`--brand-${id}-p${p}`, h, `P${p}`)),
  }));
  brand.push({
    id: 'neutral', label: 'Neutral',
    steps: [1, 2, 3, 4, 5, 6].map((n) => [n, resolve(`--brand-neutral-n${n}`)]).filter(([, h]) => h)
      .map(([n, h]) => step(`--brand-neutral-n${n}`, h, `N${n}`)),
  });

  const fams = {};
  for (const k of Object.keys(raw)) {
    const m = k.match(/^--dataviz-(.+)-(\d+)$/);
    const hex = m && resolve(k);
    if (hex) (fams[m[1]] ??= []).push(step(k, hex, raw[k].note || m[2], raw[k].value.replace(/^var\((.*)\)$/, '$1')));
  }
  const kind = (id) =>
    /^seq/.test(id) ? 'Sequential, single hue'
      : /^div/.test(id) ? 'Diverging'
        : /^(cat|pastel)/.test(id) ? 'Categorical'
          : /^rag/.test(id) ? 'Pass / fail bands' : 'Sequential, multi-hue';
  const dataviz = Object.entries(fams).map(([id, steps]) => ({ id, label: id, kind: kind(id), steps }));

  // Every named primitive, for "nearest Flood step".
  const all = [...ramps, ...neutrals, ...brand].flatMap((r) => r.steps);
  return { ramps, neutrals, brand, dataviz, all };
}

export function nearest(lab, all) {
  let best = null;
  for (const s of all) {
    const d = deltaE(lab, s.lab);
    if (!best || d < best.d) best = { ...s, d };
  }
  return best;
}
