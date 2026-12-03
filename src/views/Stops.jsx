import React, { useMemo, useState } from 'react';
import { useWidth } from '../components/charts.jsx';
import { Icon, Segmented } from '../components/ui.jsx';
import { hexOf, rgb8 } from '../lib/color.js';
import { fmtLc, fmtRatio, PAIRS, TARGETS, test } from '../lib/contrast.js';
import { FLOOD } from '../lib/flood.js';
import { inkFor } from '../lib/ink.js';

const METHODS = {
  wcag: {
    label: 'WCAG 2', axis: 'contrast ratio, log scale', ticks: [1, 3, 7, 21], domain: [1, 21],
    scale: Math.log, value: (r) => r.ratio, pass: (r) => r.wcagPass, limit: (t) => t.ratio,
    show: (r) => fmtRatio(r.ratio) + ':1', name: (t) => 'WCAG ' + t.ratio + ':1',
  },
  apca: {
    label: 'APCA', axis: '|Lc|', ticks: [0, 30, 60, 90], domain: [0, 108],
    scale: (v) => v, value: (r) => Math.abs(r.lc), pass: (r) => r.apcaPass, limit: (t) => t.lc,
    show: (r) => 'Lc ' + fmtLc(r.lc), name: (t) => 'APCA Lc ' + t.lc,
  },
};
const WHITE = { name: 'White', label: 'White', hex: '#FFFFFF', rgb: [255, 255, 255] };

// A tick is drawn in the text colour being tested, so you can judge the pass by eye.
// A cross takes the other ink, or it would be as hard to read as the text that failed.
const inkOf = (rgb, pair, ok) => {
  if (!pair.on) return inkFor(rgb);
  return (pair.id === 'white') === ok ? 'on-dark' : 'on-light';
};

function Curve({ subject, pair, target, method }) {
  const [ref, w] = useWidth(240);
  const [tip, setTip] = useState(null);
  const M = METHODS[method];
  const t = TARGETS[target];
  const { stops, path } = subject;
  const h = 260;
  const m = { l: 36, r: 12, t: 20, b: 36 };
  const n = stops.length;
  const size = Math.max(12, Math.min(26, (w - m.l - m.r) / n - 4));
  const x = (u) => m.l + size / 2 + u * (w - m.l - m.r - size);
  const [lo, hi] = M.domain.map(M.scale);
  const y = (v) => m.t + (1 - (M.scale(Math.max(M.domain[0], Math.min(M.domain[1], v))) - lo) / (hi - lo)) * (h - m.t - m.b);
  const results = stops.map((s) => test(s.rgb, pair, target));
  const line = path || stops.map((s) => s.rgb);
  const d = line.map((rgb, i) => (i ? 'L' : 'M') + x(i / (line.length - 1)) + ',' + y(M.value(test(rgb, pair, target)))).join('');
  const limit = y(M.limit(t));
  return (
    <figure className="chart" ref={ref}>
      <figcaption><span>{subject.label}</span><span className="cap mono">{M.axis}, {pair.short.toLowerCase()}</span></figcaption>
      <div className="chart__plot" onMouseLeave={() => setTip(null)}>
        <svg width={w} height={h} role="img" aria-label={subject.label + ', ' + M.label + ' per stop: ' + results.map(M.show).join(', ')}>
          {M.ticks.map((v) => (
            <g key={v}>
              <line className="grid" x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} />
              <text className="tick" x={m.l - 6} y={y(v) + 3} textAnchor="end">{v}</text>
            </g>
          ))}
          <path className="line" d={d} />
          <line className="threshold" x1={m.l} x2={w - m.r} y1={limit} y2={limit} />
          <text className="tick tick--strong tick--halo" x={w - m.r} y={limit - 6} textAnchor="end">{M.name(t)}</text>
          {stops.map((s, i) => <text key={i} className="tick" x={x(i / (n - 1))} y={h - 6} textAnchor="middle">{size < 20 && i % 2 ? '' : s.label}</text>)}
        </svg>
        {stops.map((s, i) => {
          const ok = M.pass(results[i]);
          return (
            <span key={i} className={'us__dot ' + inkOf(s.rgb, pair, ok)} onMouseEnter={() => setTip(i)}
              style={{ left: x(i / (n - 1)) - size / 2, top: y(M.value(results[i])) - size / 2, width: size, height: size, background: s.hex }}>
              <Icon name={ok ? 'check' : 'cancel'} small />
            </span>
          );
        })}
        {tip != null && tip < n && (
          <div className="tip" style={{ [tip > n / 2 ? 'right' : 'left']: tip > n / 2 ? w - x(tip / (n - 1)) + 20 : x(tip / (n - 1)) + 20, top: Math.max(0, y(M.value(results[tip])) - 30) }}>
            <span className="mono">{M.show(results[tip])}</span> Stop {stops[tip].label}, {M.pass(results[tip]) ? 'pass' : 'fail'}
          </div>
        )}
      </div>
    </figure>
  );
}

function Cells({ list, className, width, pair, target, method, onPick, picked }) {
  const M = METHODS[method];
  return (
    <div className={className}>
      {list.map((s, i) => {
        const r = test(s.rgb, pair, target);
        const ok = M.pass(r);
        const text = s.label + ', ' + s.hex + ', ' + M.show(r) + ', ' + (ok ? 'pass' : 'fail');
        return (
          <button key={i} className={'us__c ' + inkOf(s.rgb, pair, ok)} style={{ background: s.hex, width }} title={text} aria-label={text}
            aria-pressed={!!s.name && picked === s.name} onClick={() => onPick(s)}>
            <Icon name={ok ? 'check' : 'cancel'} small />
          </button>
        );
      })}
    </div>
  );
}

export default function Stops({ state, result, picked, onPick, onSelect }) {
  const [method, setMethod] = useState('wcag');
  const [target, setTarget] = useState('large'); // 3:1, the threshold the presentation used
  const [pairId, setPair] = useState('white');
  const [chosen, setChosen] = useState('yours');
  const pair = PAIRS.find((p) => p.id === pairId);
  const M = METHODS[method];

  const rows = useMemo(() => {
    const div = state.type === 'diverging';
    const { steps, path } = result;
    const flip = !div && steps[0].lab[0] > steps[steps.length - 1].lab[0]; // always dark to light, as in the slide
    const order = (l) => (flip ? l.slice().reverse() : l);
    const inputs = div ? [...state.anchors, ...state.anchorsB] : state.anchors;
    const yours = {
      id: 'yours', label: 'Your palette', from: 'Input colours',
      inputs: order(inputs.map((c, i) => ({ label: 'Input ' + (i + 1), hex: hexOf(c), rgb: rgb8(c) }))
        .filter((c, i, all) => !i || c.hex !== all[i - 1].hex)),
      stops: order(steps.map((s) => ({ label: String(s.index + 1), hex: s.hex, rgb: s.rgb, index: s.index }))),
      path: order(path.map(rgb8)),
    };
    const flood = FLOOD.ramps.map((r) => ({
      id: r.id, label: r.label, from: 'Brand P colours', white: true,
      inputs: FLOOD.brand.find((b) => b.id === r.id).steps.slice().sort((a, b) => a.lab[0] - b.lab[0]),
      stops: r.steps.slice().reverse(),
    }));
    return [yours, ...flood];
  }, [state, result]);

  const subject = rows.find((r) => r.id === chosen) || rows[0];
  const count = (list) => list.filter((s) => M.pass(test(s.rgb, pair, target))).length;
  const cells = { pair, target, method, picked };

  return (
    <section className="block">
      <header><h2>Usable stops</h2><span className="cap">How many more stops pass once the starting colours become a full ramp.</span></header>
      <div className="filters">
        <div className="field"><span className="field__l">Method</span><Segmented label="Method" value={method} onChange={setMethod} options={Object.entries(METHODS).map(([k, v]) => [k, v.label])} /></div>
        <div className="field"><span className="field__l">Test</span><Segmented label="Test" value={pairId} onChange={setPair} options={PAIRS.map((p) => [p.id, p.short])} /></div>
        <div className="field"><span className="field__l">Used for</span><Segmented label="Used for" value={target} onChange={setTarget} options={Object.entries(TARGETS).map(([k, v]) => [k, v.label])} /></div>
      </div>
      <Curve subject={subject} pair={pair} target={target} method={method} />
      <div className="us">
        {rows.map((r) => {
          const cols = r.stops.length + (r.white ? 1 : 0); // white takes one extra column, as in the slide
          const top = Math.max(cols, r.inputs.length);
          const [a, b] = [count(r.inputs), count(r.stops)];
          const same = r.inputs.length === r.stops.length && r.inputs.every((s, i) => s.hex === r.stops[i].hex);
          const pick = (s) => (s.index != null ? onSelect(s.index) : s.lab && onPick(s));
          return (
            <div key={r.id} className="us__row">
              <div className="us__l">
                <button className="seg__b us__pick" aria-pressed={subject.id === r.id} title="Show on the curve" onClick={() => setChosen(r.id)}>{r.label}</button>
                {!same && <span className="cap">{r.from} <span className="mono">{a}/{r.inputs.length}</span></span>}
                <span className="cap">Ramp <span className="mono">{b}/{r.stops.length}</span></span>
              </div>
              <div className="us__r">
                {!same && <Cells {...cells} className="us__top" list={r.white ? [...r.inputs, WHITE] : r.inputs} width={100 / top + '%'} onPick={pick} />}
                <Cells {...cells} className="us__ramp" list={r.stops} width={100 / cols + '%'} onPick={pick} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="cap">Threshold is {M.name(TARGETS[target])}. Ticks and crosses use the sRGB fallback. White is shown as the end of the path and is not counted. The presentation’s version of this chart is WCAG 2, white, 3:1. Its curve was drawn as an illustration; this one is measured.</p>
    </section>
  );
}
