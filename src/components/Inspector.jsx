import React, { useMemo, useState } from 'react';
import { oklabToCielab, oklchCss, p3Css, toLch } from '../lib/color.js';
import { evaluate, fmtLc, fmtRatio, PAIRS, TARGETS, test } from '../lib/contrast.js';
import { exportPalette, FORMATS } from '../lib/export.js';
import { nearest } from '../lib/flood-parse.js';
import { FLOOD } from '../lib/flood.js';
import { DISTINCT, evenness, grade, lightnessOrder, neighbours } from '../lib/palette.js';
import { Icon, Mark, paint, Segmented, Status } from './ui.jsx';

const Value = ({ label, text, onCopy }) => (
  <div className="kv"><dt>{label}</dt><dd><button className="copy mono" title="Copy" onClick={() => onCopy(text)}>{text}<Icon name="copy" small /></button></dd></div>
);

const SLIDERS = [
  ['Lightness', 1, 0.005, (v) => (v * 100).toFixed(1) + '%'],
  ['Chroma', 0.37, 0.002, (v) => v.toFixed(3)],
  ['Hue', 359, 1, (v) => v.toFixed(0) + '°'],
];

function StepTab({ step, title, update, state, onCopy, editable }) {
  const [L, C, H] = toLch(step.lab);
  const near = useMemo(() => nearest(step.fallback, FLOOD.all), [step]);
  const cur = (editable && state.overrides[step.index]) || [L, C, Number.isNaN(H) ? 0 : H];
  const put = (v) => update({ overrides: { ...state.overrides, [step.index]: v } }, 'override' + step.index);
  const reset = () => {
    const o = { ...state.overrides };
    delete o[step.index];
    update({ overrides: o });
  };
  const useNearest = () => {
    const [l, c, h] = toLch(near.lab);
    put([l, c, Number.isNaN(h) ? 0 : h]);
  };
  return (
    <>
      <div className="duo"><span style={{ background: paint(step) }} /><span style={{ background: step.hex }} /></div>
      <div className="duo__l cap"><span>OKLCH</span><span>sRGB fallback</span></div>
      <section className="sec">
        <header><h2 className={editable ? '' : 'mono'}>{title}</h2>{step.edited && <span className="badge badge--edit">EDITED</span>}</header>
        <dl>
          <Value label="OKLCH" text={oklchCss(step.lab)} onCopy={onCopy} />
          <Value label="sRGB" text={step.hex} onCopy={onCopy} />
          {step.isWide && <Value label="P3" text={p3Css(step.lab)} onCopy={onCopy} />}
          <div className="kv"><dt>CIE Lab</dt><dd className="mono">{oklabToCielab(step.lab).map((v) => v.toFixed(1)).join(', ')}</dd></div>
          <div className="kv"><dt>Gamut</dt><dd className="mono">{step.isWide ? 'P3, ΔE ' + step.shift.toFixed(3) + ' to sRGB' : 'sRGB'}</dd></div>
        </dl>
      </section>
      <section className="sec">
        <header><h2>Contrast for body text</h2></header>
        <table className="mini">
          <thead><tr><th>Pair</th><th className="num">WCAG 2</th><th className="num">APCA Lc</th></tr></thead>
          <tbody>
            {PAIRS.map((p) => {
              const r = test(step.rgb, p, 'body');
              return <tr key={p.id}><td>{p.label}</td><td className="num"><Mark ok={r.wcagPass}>{fmtRatio(r.ratio)}</Mark></td><td className="num"><Mark ok={r.apcaPass}>{fmtLc(r.lc)}</Mark></td></tr>;
            })}
          </tbody>
        </table>
        <p className="cap">Targets {TARGETS.body.ratio}:1 and Lc {TARGETS.body.lc}, measured on the sRGB fallback.</p>
      </section>
      {editable && (
        <section className="sec">
          <header><h2>Adjust by eye</h2><button className="btn btn--s" disabled={!step.edited} onClick={reset}>Reset</button></header>
          {SLIDERS.map(([label, max, inc, fmt], k) => (
            <label className="slide" key={label}>
              <span>{label}</span>
              <input type="range" min="0" max={max} step={inc} value={cur[k]} onChange={(e) => put(cur.map((x, j) => (j === k ? Number(e.target.value) : x)))} />
              <output className="mono">{fmt(cur[k])}</output>
            </label>
          ))}
          {cur[1] - C > 0.002 && <p className="cap">Chroma stops at {C.toFixed(3)}, the edge of {state.gamut === 'p3' ? 'Display P3' : 'sRGB'} for this lightness and hue.</p>}
        </section>
      )}
      <section className="sec">
        <header><h2>Nearest Flood step</h2></header>
        <div className="near">
          <span className="chip" style={{ background: near.hex }} />
          <span className="mono">{near.name.replace(/^--/, '')}</span>
          <span className="grow" />
          <span className="mono cap">ΔE {near.d.toFixed(3)}</span>
        </div>
        {editable && <button className="btn btn--s" disabled={near.d < 0.0005} onClick={useNearest}>Use this step</button>}
      </section>
    </>
  );
}

function ChecksTab({ steps, state, vision, onMode }) {
  const labs = steps.map((s) => s.lab);
  const ordered = lightnessOrder(labs, state.type);
  const even = evenness(labs);
  const d = neighbours(steps.map((s) => s.fallback));
  const min = Math.min(...d);
  const at = d.indexOf(min);
  const rank = { fail: 0, warn: 1, pass: 2 };
  const worst = [...vision].sort((a, b) => rank[a.result] - rank[b.result] || a.min - b.min)[0];
  const wide = steps.filter((s) => s.isWide);
  const shift = Math.max(0, ...wide.map((s) => s.shift));
  const white = steps.filter((s) => evaluate([255, 255, 255], s.rgb, 'body').wcagPass).length;
  const evenResult = even == null ? 'warn' : even >= 0.9 ? 'pass' : even >= 0.7 ? 'warn' : 'fail';
  const orderText = state.type === 'diverging' ? 'Each arm runs one way to the middle' : 'Runs one way from end to end';
  const rows = [
    [ordered ? 'pass' : 'fail', 'Lightness order', ordered ? orderText : 'Lightness doubles back, so order is lost in greyscale'],
    [evenResult, 'Even lightness', even == null ? 'Lightness hardly changes' : (even * 100).toFixed(0) + '% even'],
    [grade(min, DISTINCT), 'Neighbours differ', 'Closest are ' + (at + 1) + ' and ' + (at + 2) + ', ΔE ' + min.toFixed(3) + ' (target ' + DISTINCT.pass + ')'],
    [worst.result, 'Colour vision', worst.result === 'pass' ? 'All nine types pass' : 'Weakest: ' + worst.label.toLowerCase(), 'vision'],
    [shift < 0.02 ? 'pass' : shift < 0.06 ? 'warn' : 'fail', 'sRGB fallback', wide.length ? wide.length + ' of ' + steps.length + ' shift, at most ΔE ' + shift.toFixed(3) : 'Identical to OKLCH'],
  ];
  return (
    <section className="sec">
      <header><h2>Palette checks</h2></header>
      <ul className="checks">
        {rows.map(([r, t, text, mode]) => (
          <li key={t}>
            <Status result={r} />
            <div><strong>{t}</strong><span className="cap">{text}</span>{mode && <button className="link" onClick={() => onMode(mode)}>Show every type</button>}</div>
          </li>
        ))}
      </ul>
      {steps.every((s) => toLch(s.lab)[1] < 0.01) && <p className="cap">This is a neutral ramp. Its surface steps are meant to be close, so judge it by role in <button className="link" onClick={() => onMode('neutrals')}>Neutrals</button>.</p>}
      <p className="cap">White body text passes WCAG 2.0 AA on <span className="mono">{white}</span> of <span className="mono">{steps.length}</span> steps.</p>
      <button className="link" onClick={() => onMode('contrast')}>Open the contrast table</button>
    </section>
  );
}

function ExportTab({ steps, onCopy }) {
  const [fmt, setFmt] = useState('css');
  const [name, setName] = useState('depth');
  const text = exportPalette(steps, fmt, name);
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'palette-' + (name.replace(/[^\w-]+/g, '-') || 'custom') + '.' + FORMATS[fmt].ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="sec">
      <header><h2>Export</h2></header>
      <label className="field"><span className="field__l">Token name</span><input className="input mono" value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} /></label>
      <Segmented full label="Format" value={fmt} onChange={setFmt} options={Object.entries(FORMATS).map(([k, f]) => [k, f.label])} />
      <pre className="code" tabIndex={0}>{text}</pre>
      <div className="btns">
        <button className="btn" onClick={save}><Icon name="download" />Download</button>
        <button className="btn btn--primary" onClick={() => onCopy(text)}><Icon name="copy" />Copy</button>
      </div>
    </section>
  );
}

export default function Inspector({ tab, onTab, steps, selected, floodSel, state, update, vision, onMode, onCopy }) {
  const step = floodSel || steps[selected] || steps[0];
  return (
    <>
      <div className="tabs"><Segmented full label="Right panel" value={tab} onChange={onTab} options={[['step', 'Step'], ['checks', 'Checks'], ['export', 'Export']]} /></div>
      <div className="panel__scroll">
        {tab === 'step' && <StepTab step={step} title={floodSel ? floodSel.name.replace(/^--/, '') : 'Step ' + (step.index + 1)} editable={!floodSel} state={state} update={update} onCopy={onCopy} />}
        {tab === 'checks' && <ChecksTab steps={steps} state={state} vision={vision} onMode={onMode} />}
        {tab === 'export' && <ExportTab steps={steps} onCopy={onCopy} />}
      </div>
    </>
  );
}
