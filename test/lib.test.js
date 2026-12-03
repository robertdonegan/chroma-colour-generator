import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as c from '../src/lib/color.js';
import { apca, fmtRatio, PAIRS, test as check, wcag, wcagLevel } from '../src/lib/contrast.js';
import { simulate, VISION } from '../src/lib/cvd.js';
import { drops, parseTheme, roles } from '../src/lib/neutrals.js';
import { exportPalette, FORMATS } from '../src/lib/export.js';
import { nearest, parseFlood } from '../src/lib/flood-parse.js';
import * as p from '../src/lib/palette.js';
import { DEFAULTS, FORMULATE, fromHash, PRESETS, sanitize, toHash } from '../src/lib/state.js';

const rgb = (h) => c.rgb8(c.parseColor(h));
const labs = (...l) => l.map(c.parseColor);
const preset = (id) => PRESETS.find((x) => x.id === id);
const BRAND = { ...DEFAULTS, ...FORMULATE, steps: 9, anchors: labs(...preset('blue').anchors) };
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

describe('colour', () => {
  it('round-trips every Flood primitive to the identical hex, via OKLCH text too', () => {
    const all = parseFlood(css).all;
    expect(all.length).toBeGreaterThan(110);
    for (const s of all) {
      expect(c.hexOf(s.lab)).toBe(s.hex);
      expect(c.hexOf(c.parseColor(c.oklchCss(s.lab)))).toBe(s.hex);
      expect(c.hexOf(c.cielabToOklab(c.oklabToCielab(s.lab)))).toBe(s.hex);
    }
  });
  it('knows reference values', () => {
    const [L, C, H] = c.toLch(c.parseColor('#f00'));
    expect([L, C, H].map((v) => +v.toFixed(3))).toEqual([0.628, 0.258, 29.234]);
    expect(c.oklabToCielab(c.parseColor('#00f')).map(Math.round)).toEqual([32, 79, -108]);
    const p3red = c.p3ToOklab([1, 0, 0]);
    expect(c.inSrgb(p3red)).toBe(false);
    expect(c.inP3(p3red)).toBe(true);
  });
  it('returns null for rubbish', () => {
    for (const s of ['', 'nope', '#12', 'rgb()', 'oklch(a b c)', 'constructor', '__proto__', null, 7, '#gggggg']) expect(c.parseColor(s)).toBe(null);
  });
  it('gamut mapping keeps lightness and lands inside', () => {
    const x = c.fromLch([0.7, 0.4, 150]);
    for (const g of ['srgb', 'p3']) {
      const m = c.mapToGamut(x, g);
      expect(m[0]).toBe(0.7);
      expect((g === 'p3' ? c.inP3 : c.inSrgb)(m)).toBe(true);
    }
  });
});

describe('contrast', () => {
  it('matches published APCA-W3 0.0.98G values', () => {
    for (const [t, b, lc] of [['#888', '#fff', 63.056], ['#fff', '#888', -68.541], ['#000', '#aaa', 58.146], ['#aaa', '#000', -56.241],
      ['#123', '#def', 91.668], ['#def', '#123', -93.068], ['#123', '#444', 8.323], ['#444', '#123', -7.527]]) {
      expect(apca(rgb(t), rgb(b))).toBeCloseTo(lc, 2);
    }
  });
  it('matches WCAG 2 and never rounds a fail up', () => {
    expect(wcag([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(wcag(rgb('#767676'), rgb('#fff'))).toBeCloseTo(4.54, 2);
    expect(fmtRatio(4.4999)).toBe('4.49');
    expect(wcagLevel(4.4999, 'body')).toBe('Fail');
    expect(wcagLevel(4.5, 'body')).toBe('AA');
    expect(wcagLevel(7, 'body')).toBe('AAA');
  });
});

describe('vision', () => {
  it('matrices keep greys grey', () => {
    for (const v of VISION) expect(c.deltaE(simulate(c.parseColor('#808080'), v.id), c.parseColor('#808080'))).toBeLessThan(0.002);
  });
  it('flags red/green, passes blue/orange', () => {
    const run = (a, b) => p.checkVision(p.generate(sanitize({ ...DEFAULTS, type: 'diverging', anchors: labs(a, '#e5e5e5'), anchorsB: labs('#e5e5e5', b) })).steps, 'diverging');
    const deut = (r) => r.find((v) => v.id === 'deuteranopia');
    expect(deut(run('#B8860B', '#5F9F00')).opposite).toBeLessThan(0.08);
    expect(deut(run('#1F3AB5', '#922700')).opposite).toBeGreaterThan(0.15);
  });
});

describe('generator', () => {
  it('reproduces the finalised Hero ramp from the brand P colours (Chroma.js settings)', () => {
    const want = ['#001E55', '#10288C', '#1F3AB5', '#2D52D2', '#3B6DE6', '#468AF3', '#4FA8FB', '#55C7FF', '#5AE6FF'];
    const got = p.generate({ ...BRAND, space: 'lab', gamut: 'srgb' }).steps;
    got.forEach((s, i) => expect(c.deltaE(s.fallback, c.parseColor(want[i])), `${s.hex} vs ${want[i]}`).toBeLessThan(0.03));
  });
  it('keeps the end anchors exact and the lightness even', () => {
    for (const pre of PRESETS) {
      const s = sanitize({ ...BRAND, type: pre.type, anchors: labs(...pre.anchors), anchorsB: pre.anchorsB && labs(...pre.anchorsB) });
      const g = p.generate(s);
      expect(g.steps[0].hex).toBe(pre.anchors[0]);
      expect(g.steps.at(-1).hex).toBe((pre.type ? pre.anchorsB : pre.anchors).at(-1));
      if (!pre.type && !g.fellBack) expect(p.evenness(g.steps.map((x) => x.lab)), pre.id).toBeGreaterThan(0.97);
    }
  });
  it('spline passes through every anchor', () => {
    const g = p.generate({ ...BRAND, steps: 4, curve: 'spline', spacing: 'position' });
    expect(g.steps.map((s) => s.hex)).toEqual(preset('blue').anchors);
  });
  it('opens on the finalised Flood blue ramp, and every finalised ramp is hex-exact', () => {
    const ramps = parseFlood(css).ramps;
    expect(DEFAULTS).toMatchObject({ steps: 12, space: 'oklch', type: 'sequential' });
    expect(p.generate(DEFAULTS).steps.map((s) => s.hex)).toEqual(ramps[0].steps.map((s) => s.hex));
    for (const r of ramps) {
      const pre = preset('flood-' + r.id);
      for (const gamut of ['p3', 'srgb']) {
        const g = p.generate(sanitize({ ...DEFAULTS, ...pre.settings, gamut, steps: pre.steps, anchors: labs(...pre.anchors) }));
        expect(g.steps.map((s) => s.hex)).toEqual(r.steps.map((s) => s.hex));
        expect(g.steps.some((s) => s.isWide)).toBe(false);
      }
    }
  });
  it('survives anything (fuzz)', () => {
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const of = (a) => a[Math.floor(r() * a.length)];
    const colour = () => of([c.fromLch([r(), r() * 0.4, r() * 360]), [1, 0, 0], [0, 0, 0], [0.5, 0, 0]]);
    const list = () => Array.from({ length: 1 + Math.floor(r() * 12) }, colour);
    for (let i = 0; i < 1500; i++) {
      const s = sanitize({
        type: of(['sequential', 'diverging', 'x']), steps: of([-1, 0, 1, 2, 3, 8, 9, 24, 1e9, NaN, '7', null]), anchors: of([list(), [], null]), anchorsB: list(),
        space: of(Object.keys(p.SPACES)), curve: of(['bezier', 'spline', 'linear']), spacing: of(['lightness', 'difference', 'position']), gamut: of(['p3', 'srgb']),
        overrides: of([{}, { 1: [0.5, 0.1, 20] }, { 99: [1, 1, 1], x: 3 }]),
      });
      const g = p.generate(s);
      expect(g.steps.length).toBe(s.steps);
      for (const x of g.steps) {
        expect(x.hex).toMatch(/^#[0-9A-F]{6}$/);
        expect(x.lab.every(Number.isFinite)).toBe(true);
      }
      p.checkVision(g.steps, s.type).forEach((v) => expect(Number.isFinite(v.min)).toBe(true));
      const again = fromHash(toHash(s));
      expect(again.steps).toBe(s.steps);
      expect(again.anchors.length).toBe(s.anchors.length);
    }
  });
});

describe('links', () => {
  it('reads Chroma.js palette helper links', () => {
    const s = fromHash('https://gka.github.io/palettes/#/9|s|00429d,96ffea,ffffe0|ffffe0,ff005e,93003a|1|1');
    expect(s).toMatchObject({ type: 'sequential', steps: 9, curve: 'bezier', spacing: 'lightness', space: 'oklch' });
    expect(s.anchors.map(c.hexOf)).toEqual(['#00429D', '#96FFEA', '#FFFFE0']);
    expect(fromHash('#/9%7Cd%7C00429d,ffffe0%7C%7C0%7C0').anchorsB.map(c.hexOf)).toEqual(['#FFFFE0', '#00429D']);
  });
  it('ignores broken links', () => {
    for (const h of ['', '#', '#/', '#/9|s', '#/0|s||||', '#%E0%A4%A', '#a=', '#a=zzz|', null]) expect(() => fromHash(h)).not.toThrow();
    expect(fromHash('#/|||||')).toBe(null);
  });
  it('round-trips edits and wide-gamut anchors', () => {
    const s = sanitize({ ...DEFAULTS, anchors: [c.p3ToOklab([0, 1, 0]), ...DEFAULTS.anchors], overrides: { 2: [0.5, 0.1, 200] } });
    const r = fromHash(toHash(s));
    expect(r.overrides).toEqual({ 2: [0.5, 0.1, 200] });
    expect(c.deltaE(r.anchors[0], s.anchors[0])).toBeLessThan(0.001);
  });
});

describe('flood tokens and export', () => {
  const f = parseFlood(css);
  it('reads the full system', () => {
    expect(f.ramps.map((r) => r.steps.length)).toEqual([12, 12, 12, 12, 12, 12]);
    expect(f.brand.map((r) => r.steps.length)).toEqual([4, 4, 4, 4, 4, 4, 6]);
    expect(preset('neutral').anchors).toEqual(['#333333', '#999999', '#C8C8C8', '#E5E5E5', '#F3F3F3', '#FAFAFA']);
    expect(preset('neutral').group).toBe(preset('blue').group);
    expect(f.dataviz.length).toBeGreaterThan(25);
    expect(nearest(c.parseColor('#55C7FF'), f.all).name).toBe('--ui-blue-500');
  });
  it('agrees with the ticks on the "Unlocking more colour stops" slide (white, 3:1)', () => {
    const passes = (r) => r.steps.filter((s) => check(s.rgb, PAIRS[0], 'large').wcagPass).length;
    const want = { blue: [3, 6], purple: [3, 7], green: [2, 5], yellow: [1, 3], red: [3, 7] };
    const got = Object.fromEntries(Object.keys(want).map((id) => [id, [f.brand, f.ramps].map((l) => passes(l.find((r) => r.id === id)))]));
    expect(got).toEqual(want);
  });
  it('exports every format', () => {
    const g = p.generate(DEFAULTS).steps;
    for (const k of Object.keys(FORMATS)) expect(exportPalette(g, k, 'My Depth!').length).toBeGreaterThan(40);
    const out = exportPalette(g, 'css', 'My Depth!');
    expect(out).toContain('--dataviz-my-depth-9:');
    expect(out).toContain('@supports not (color: oklch(0 0 0))');
    expect(JSON.parse(exportPalette(g, 'tokens', '')).dataviz.custom['1'].$value.hex).toBe('#def8ff');
  });
});

describe('neutral roles', () => {
  const by = (theme) => Object.fromEntries(roles(theme, css).map((r) => [r.token, r]));
  it('hold the Pluto decisions of 3 December 2026', () => {
    const want = {
      dark: { '--surface-canvas': '#161616', '--surface-sunken': '#161616', '--surface-0': '#222222', '--surface-2': '#333333', '--surface-3': '#333333', '--border-primary': '#333333', '--border-secondary': '#434343', '--surface-selected': '#2D52D2' },
      light: { '--surface-canvas': '#F7F7F7', '--surface-sunken': '#F3F3F3', '--surface-0': '#FAFAFA', '--text-primary': '#333333', '--surface-selected': '#3B6DE6', '--text-on-selected': '#FFFFFF' },
    };
    for (const theme of ['dark', 'light']) for (const [k, v] of Object.entries(want[theme])) expect(by(theme)[k].hex, theme + k).toBe(v);
  });
  it('pass WCAG on every surface and APCA on the shell', () => {
    for (const theme of ['dark', 'light']) {
      for (const r of roles(theme, css).filter((x) => x.kind !== 'step')) {
        expect(r.worstOk.wcag, theme + r.token).toBe(true);
        expect(r.shellOk.apca, theme + r.token).toBe(true);
      }
    }
  });
  it('keep the light and system-light blocks identical', () => {
    expect(parseTheme(css, 'system')).toEqual(parseTheme(css, 'light'));
  });
  it('use stops in hundreds only, and no draft dark stops', () => {
    for (const m of css.matchAll(/--ui-(?:light|dark)-neutral-n?(\d+):/g)) expect(Number(m[1]) % 100).toBe(0);
    expect(css).not.toMatch(/neutral-n\d00:.*DRAFT/);
  });
  it('use the brightest Flood blue that carries white text', () => {
    const ok = parseFlood(css).ramps[0].steps.filter((s) => check(s.rgb, PAIRS[0], 'body').wcagPass && check(s.rgb, PAIRS[0], 'body').apcaPass);
    expect(by('light')['--surface-selected'].hex).toBe(ok[0].hex);
  });
  it('open hex-exact in the generator', () => {
    for (const id of ['flood-light-neutral', 'flood-dark-neutral']) {
      const pre = preset(id);
      const g = p.generate(sanitize({ ...DEFAULTS, ...pre.settings, steps: pre.steps, anchors: labs(...pre.anchors) }));
      expect(g.steps.map((s) => s.hex)).toEqual(pre.anchors);
    }
  });
  it('return null, not an error, for tokens they cannot read', () => expect(roles('dark', ':root { --surface-0: red; }')).toBe(null));
});

describe('neutral ramps', () => {
  const [light, dark] = parseFlood(css).neutrals;
  const hexes = (r) => r.steps.map((s) => s.hex);
  it('are twelve stops each, 100 to 1200, with no overlap', () => {
    const names = Array.from({ length: 12 }, (_, i) => String((i + 1) * 100));
    for (const r of [light, dark]) expect(r.steps.map((s) => s.label)).toEqual(names);
    expect(new Set([...hexes(light), ...hexes(dark)]).size).toBe(24);
  });
  it('run from #161616 through N1 to #999999, and from #FDFDFD to #B1B1B1, one way', () => {
    expect([hexes(dark)[0], hexes(dark)[4], hexes(dark)[11]]).toEqual(['#161616', '#333333', '#999999']);
    expect([hexes(light)[0], hexes(light)[11]]).toEqual(['#FDFDFD', '#B1B1B1']);
    expect(p.lightnessOrder(light.steps.map((s) => s.lab), 'sequential')).toBe(true);
    expect(p.lightnessOrder(dark.steps.map((s) => s.lab), 'sequential')).toBe(true);
    expect(Math.max(...drops(light.steps).slice(1))).toBeLessThan(4);
    expect(Math.max(...drops(dark.steps).slice(1))).toBeLessThan(9);
  });
  it('put each brand neutral in exactly one ramp', () => {
    for (const m of css.matchAll(/--brand-neutral-n\d: (#\w{6})/g)) {
      expect([light, dark].filter((r) => hexes(r).includes(m[1].toUpperCase())).length, m[1]).toBe(1);
    }
  });
  it('leave no reference to a stop that is gone', () => {
    const defined = new Set([...css.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]));
    for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/var\((--[\w-]+)/g)) expect(defined.has(m[1]), m[1]).toBe(true);
  });
  it('let control edges and tertiary text read on dark surface-1', () => {
    const r = Object.fromEntries(roles('dark', css).map((x) => [x.token, x.hex]));
    expect(r['--surface-1']).toBe('#2D2D2D');
    expect(wcag(rgb(r['--border-secondary']), rgb(r['--surface-1']))).toBeGreaterThan(1.35);
    expect(Math.abs(apca(rgb(r['--text-tertiary']), rgb(r['--surface-1'])))).toBeGreaterThan(75);
  });
});
