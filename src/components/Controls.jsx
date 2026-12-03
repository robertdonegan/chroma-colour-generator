import React, { useEffect, useState } from 'react';
import { hexOf, inSrgb, oklchCss, parseColor, splitColors } from '../lib/color.js';
import { MAX_ANCHORS, MAX_STEPS, MIN_STEPS, SPACES } from '../lib/palette.js';
import { FORMULATE, PRESETS } from '../lib/state.js';
import { Icon, Segmented, Select } from './ui.jsx';

const textOf = (lab) => (inSrgb(lab) ? hexOf(lab) : oklchCss(lab));

/** Keeps the last valid colour while the user types; the palette never sees a bad one. */
export function ColorField({ value, onChange, onPasteMany, label }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState(false);

  const edit = (t) => {
    setDraft(t);
    setError(false);
    const many = onPasteMany ? splitColors(t).map(parseColor).filter(Boolean) : [];
    if (many.length > 1) {
      onPasteMany(many);
      setDraft(null);
      return;
    }
    // Wait for six digits: "#00F" on the way to "#00F0AA" is not an edit yet.
    const c = parseColor(t);
    if (c && !/^#?[0-9a-f]{3}$/i.test(t.trim())) onChange(c);
  };
  const done = () => {
    if (draft == null) return;
    const c = parseColor(draft);
    if (!c) {
      setError(true);
      return;
    }
    onChange(c);
    setDraft(null);
  };
  const pick = (t) => {
    const c = parseColor(t);
    if (!c) return;
    setDraft(null);
    setError(false);
    onChange(c);
  };

  return (
    <span className="cf">
      <input type="color" className="cf__s" aria-label={label + ', picker'} value={hexOf(value).toLowerCase()} onChange={(e) => pick(e.target.value)} />
      <input className="input mono" aria-label={label} aria-invalid={error} spellCheck="false" value={draft ?? textOf(value)}
        onChange={(e) => edit(e.target.value)} onBlur={done}
        onKeyDown={(e) => {
          if (e.key === 'Enter') done();
          if (e.key === 'Escape') { setDraft(null); setError(false); }
        }} />
      {error && <span className="err" role="alert"><Icon name="warning" small />Not a colour. Use hex, rgb(), oklch() or a name.</span>}
    </span>
  );
}

function Anchors({ title, list, onChange }) {
  const set = (i, c) => onChange(list.map((x, k) => (k === i ? c : x)), 'anchor-' + title + i);
  const up = (i) => {
    const n = list.slice();
    [n[i - 1], n[i]] = [n[i], n[i - 1]];
    onChange(n);
  };
  return (
    <section className="sec">
      <header>
        <h2>{title}</h2>
        <button className="ib" title="Reverse order" aria-label={'Reverse ' + title} onClick={() => onChange(list.slice().reverse())}><Icon name="switch" /></button>
        <button className="ib" title="Add a colour" aria-label={'Add to ' + title} disabled={list.length >= MAX_ANCHORS}
          onClick={() => onChange([...list, list[list.length - 1]])}><Icon name="add" /></button>
      </header>
      <ol className="anchors">
        {list.map((c, i) => (
          <li key={i}>
            <ColorField label={title + ' ' + (i + 1)} value={c} onChange={(v) => set(i, v)}
              onPasteMany={(many) => onChange([...list.slice(0, i), ...many, ...list.slice(i + 1)].slice(0, MAX_ANCHORS))} />
            <button className="ib" title="Move up" aria-label={'Move colour ' + (i + 1) + ' up'} disabled={i === 0} onClick={() => up(i)}><Icon name="up-arrow" /></button>
            <button className="ib" title="Remove" aria-label={'Remove colour ' + (i + 1)} disabled={list.length === 1} onClick={() => onChange(list.filter((_, k) => k !== i))}><Icon name="bin" /></button>
          </li>
        ))}
      </ol>
      <p className="cap">Paste a list to add several. {list.length} of {MAX_ANCHORS}.</p>
    </section>
  );
}

function Stepper({ value, onChange }) {
  const [draft, setDraft] = useState(null);
  useEffect(() => setDraft(null), [value]);
  const commit = (t) => {
    const n = Math.round(Number(t));
    if (t !== '' && Number.isFinite(n)) onChange(Math.max(MIN_STEPS, Math.min(MAX_STEPS, n)));
    setDraft(null);
  };
  const key = (e) => {
    if (e.key === 'Enter') commit(e.currentTarget.value);
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      commit(value + (e.key === 'ArrowUp' ? 1 : -1));
    }
  };
  return (
    <span className="stepper">
      <button className="ib" aria-label="Fewer steps" disabled={value <= MIN_STEPS} onClick={() => onChange(value - 1)}><Icon name="minus" /></button>
      <input className="input mono" inputMode="numeric" aria-label={'Number of steps, ' + MIN_STEPS + ' to ' + MAX_STEPS}
        value={draft ?? value} onChange={(e) => setDraft(e.target.value)} onBlur={(e) => draft != null && commit(e.target.value)} onKeyDown={key} />
      <button className="ib" aria-label="More steps" disabled={value >= MAX_STEPS} onClick={() => onChange(value + 1)}><Icon name="add" /></button>
    </span>
  );
}

const CURVES = [
  ['bezier', 'Bézier', 'Smoothest. Bends towards the middle colours without touching them'],
  ['spline', 'Through', 'Smooth, and passes through every input colour'],
  ['linear', 'Straight', 'Straight legs between input colours'],
];
const SPACINGS = [
  ['lightness', 'Lightness', 'Equal OKLCH lightness between steps (corrects lightness)'],
  ['difference', 'Difference', 'Equal OKLab colour difference between steps'],
  ['position', 'Position', 'Equal distance along the curve, uncorrected'],
];
const GAMUTS = [
  ['p3', 'P3 + fallback', 'OKLCH up to Display P3, with an sRGB fallback for each step'],
  ['srgb', 'sRGB only', 'Every step stays inside sRGB. Required for interface colour'],
];
const GROUPS = [...new Set(PRESETS.map((p) => p.group))];

export default function Controls({ state, update, fellBack }) {
  const set = (k) => (v) => update({ [k]: v });
  const preset = (id) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    const next = { ...(p.settings || FORMULATE), type: p.type || 'sequential', anchors: p.anchors.map(parseColor) };
    if (p.steps) next.steps = p.steps;
    if (p.anchorsB) next.anchorsB = p.anchorsB.map(parseColor);
    update(next);
  };
  const div = state.type === 'diverging';
  return (
    <div className="panel__scroll">
      <section className="sec">
        <header><h2>Palette</h2></header>
        <Segmented full label="Palette type" value={state.type} onChange={set('type')} options={[['sequential', 'Sequential'], ['diverging', 'Diverging']]} />
        <div className="row"><span>Steps</span><Stepper value={state.steps} onChange={(n) => update({ steps: n }, 'steps')} /></div>
        <label className="field">
          <span className="field__l">Start from</span>
          <select className="input" value="" onChange={(e) => preset(e.target.value)}>
            <option value="">Choose a set…</option>
            {GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {PRESETS.filter((p) => p.group === g).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      </section>

      <Anchors title={div ? 'Left arm, outside to middle' : 'Input colours'} list={state.anchors} onChange={(l, k) => update({ anchors: l }, k)} />
      {div && <Anchors title="Right arm, middle to outside" list={state.anchorsB} onChange={(l, k) => update({ anchorsB: l }, k)} />}

      <section className="sec">
        <header><h2>Interpolation</h2></header>
        <label className="field">
          <span className="field__l">Colour space</span>
          <Select value={state.space} onChange={set('space')} options={Object.entries(SPACES).map(([k, s]) => [k, s.label + (k === 'oklch' ? ' (default)' : '')])} />
          <span className="cap">{SPACES[state.space].note}</span>
        </label>
        <div className="field"><span className="field__l">Curve</span><Segmented full label="Curve" value={state.curve} onChange={set('curve')} options={CURVES} /></div>
        <div className="field"><span className="field__l">Even steps by</span><Segmented full label="Even steps by" value={state.spacing} onChange={set('spacing')} options={SPACINGS} /></div>
        {fellBack && (
          <p className="notice notice--warn"><Icon name="warning" small /><span>Lightness doubles back along this path, so steps are spaced by colour difference instead. Reorder the colours from dark to light to fix it.</span></p>
        )}
      </section>

      <section className="sec">
        <header><h2>Output gamut</h2></header>
        <Segmented full label="Output gamut" value={state.gamut} onChange={set('gamut')} options={GAMUTS} />
        <p className="cap">{state.gamut === 'p3' ? 'For data visualisation. Interface colour must be sRGB only.' : 'OKLCH and sRGB values are the same colour.'}</p>
      </section>
    </div>
  );
}
