import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useWidth } from '../components/charts.jsx';
import { hexOf } from '../lib/color.js';
import { simulate } from '../lib/cvd.js';
import { CrossSection, Properties, Scatter, Scenarios, Timeline } from './InUseCharts.jsx';

// A made-up valley: a meandering channel, a side stream and some floodplain relief.
// Returns depth in metres, or null for dry ground.
function depthAt(x, y) {
  const centre = 0.5 + 0.17 * Math.sin(x * 5.2 + 0.4) + 0.05 * Math.sin(x * 13);
  const width = 0.2 + 0.07 * Math.sin(x * 4 + 2);
  const main = 1 - Math.abs(y - centre) / width;
  const side = x > 0.5 ? 0.55 - Math.abs(x - 0.72 - 0.06 * Math.sin(y * 9)) / 0.1 - Math.max(0, y - centre) * 0.6 : -1;
  const ground = 0.16 * Math.sin(x * 21 + y * 9) + 0.12 * Math.cos(y * 27 - x * 11) + 0.06 * Math.sin(x * 47) * Math.cos(y * 41);
  const d = (Math.max(main, side) + ground * 0.8) * 2.6;
  return d > 0.05 ? Math.min(3, d) : null;
}
const diffAt = (x, y) => {
  const d = depthAt(x, y);
  if (d == null) return null;
  return Math.max(-1, Math.min(1, 1.1 * Math.sin(x * 6 + 1) * Math.cos(y * 4 - x * 2)));
};

function MapView({ colours, type }) {
  const [box, w] = useWidth(240);
  const ref = useRef(null);
  const [tip, setTip] = useState(null);
  const h = 300;
  const n = colours.length;
  const div = type === 'diverging';
  const at = div ? diffAt : depthAt;
  const classOf = (v) => Math.max(0, Math.min(n - 1, Math.floor((div ? (v + 1) / 2 : v / 3) * n)));

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const v = at(x / w, y / h);
        if (v != null) {
          ctx.fillStyle = colours[classOf(v)];
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }
  });

  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    setTip({ x, y, v: at((Math.floor(x / 4) * 4) / w, (Math.floor(y / 4) * 4) / h) });
  };
  const range = (i) => (div ? -1 + (2 * i) / n : (3 * i) / n);
  return (
    <figure className="chart" ref={box}>
      <figcaption><span>{div ? 'Depth difference, B − A' : 'Flood depth'}</span><span className="cap mono">m, demo data</span></figcaption>
      <div className="chart__plot map" onMouseMove={move} onMouseLeave={() => setTip(null)}>
        <canvas ref={ref} width={w} height={h} role="img" aria-label="Demo flood map drawn with the current palette" />
        {tip && (
          <div className="tip" style={{ left: Math.min(tip.x + 12, w - 96), top: Math.max(0, tip.y - 30) }}>
            <span className="mono">{tip.v == null ? 'Dry' : tip.v.toFixed(2) + ' m'}</span>
          </div>
        )}
      </div>
      <div className="legend" aria-label="Legend">
        {colours.map((c, i) => (
          <span key={i}><i style={{ background: c }} /><span className="mono">{n > 12 && i % 2 ? '' : range(i).toFixed(2)}</span></span>
        ))}
      </div>
      <p className="cap">Number is the lower bound of each class. Dry ground is never coloured.</p>
    </figure>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Bars({ colours, strokes }) {
  const [tip, setTip] = useState(null);
  const n = colours.length;
  const vals = colours.map((_, i) => 34 + 58 * Math.abs(Math.sin(i * 1.7 + 0.8)));
  return (
    <figure className="chart">
      <figcaption><span>Flooded area by class</span><span className="cap mono">ha, demo data</span></figcaption>
      <div className="bars" onMouseLeave={() => setTip(null)}>
        {colours.map((c, i) => (
          <div key={i} className="bars__c" onMouseEnter={() => setTip(i)}>
            <span className="bars__b" style={{ height: vals[i] + '%', background: c, borderColor: strokes ? strokes[i] : 'transparent' }} />
            <span className="mono cap">{n > 14 && i % 2 ? '' : i + 1}</span>
          </div>
        ))}
      </div>
      <p className="cap" aria-live="polite">{tip == null ? 'Point at a bar to read its value.' : 'Class ' + (tip + 1) + ': ' + (vals[tip] * 1.4).toFixed(1) + ' ha'}</p>
    </figure>
  );
}

function Heat({ colours, strokes, type }) {
  const [tip, setTip] = useState(null);
  const n = colours.length;
  const cells = [];
  for (let r = 0; r < 6; r++) {
    for (let m = 0; m < 12; m++) {
      const v = 0.5 + 0.42 * Math.cos(((m - 0.5) / 12) * 2 * Math.PI) + 0.14 * Math.sin(r * 3 + m * 1.9);
      cells.push(Math.max(0, Math.min(0.999, v)));
    }
  }
  return (
    <figure className="chart">
      <figcaption><span>{type === 'diverging' ? 'Monthly rainfall against average' : 'Monthly rainfall by gauge'}</span><span className="cap mono">mm, demo data</span></figcaption>
      <div className="heat" onMouseLeave={() => setTip(null)}>
        {cells.map((v, i) => {
          const k = Math.floor(v * n);
          return <span key={i} style={{ background: colours[k], borderColor: strokes ? strokes[k] : 'transparent' }} onMouseEnter={() => setTip(i)} />;
        })}
        {MONTHS.map((m) => <b key={m} className="mono cap">{m}</b>)}
      </div>
      <p className="cap" aria-live="polite">{tip == null ? 'Point at a cell to read its value.' : 'Gauge G0' + (Math.floor(tip / 12) + 1) + ', ' + MONTHS[tip % 12] + ': ' + (type === 'diverging' ? (cells[tip] >= 0.5 ? '+' : '−') + Math.abs((cells[tip] - 0.5) * 160).toFixed(0) : (20 + cells[tip] * 160).toFixed(0)) + ' mm'}</p>
    </figure>
  );
}

export default function InUse({ steps: given, type, vision }) {
  const [stroke, setStroke] = useState(true);
  // Flood results run pale for little to dark for a lot, whichever way round the palette was built.
  const steps = useMemo(
    () => (type === 'sequential' && given[0].lab[0] < given[given.length - 1].lab[0] ? given.slice().reverse() : given),
    [given, type]
  );
  const colours = useMemo(() => steps.map((s) => hexOf(simulate(s.fallback, vision))), [steps, vision]);
  const strokes = useMemo(
    () => (stroke ? steps.map((s) => hexOf(simulate([s.fallback[0] * 0.8, s.fallback[1] * 0.9, s.fallback[2] * 0.9], vision))) : null),
    [steps, stroke, vision]
  );
  const div = type === 'diverging';
  return (
    <section className="block">
      <header>
        <h2>In use</h2>
        <span className="cap">Drawn with the sRGB fallback, so this is the least every screen will show. {type === 'sequential' && 'Pale is low, dark is high.'}</span>
        <span className="grow" />
        <label className="inline"><input type="checkbox" checked={stroke} onChange={(e) => setStroke(e.target.checked)} /> 20% darker stroke</label>
      </header>
      <MapView colours={colours} type={type} />
      <div className="cols">
        <Bars colours={colours} strokes={strokes} />
        <Heat colours={colours} strokes={strokes} type={type} />
      </div>
      <div className="cols">
        <CrossSection colours={colours} strokes={strokes} div={div} />
        <Timeline colours={colours} strokes={strokes} div={div} />
      </div>
      <div className="cols">
        <Scenarios colours={colours} strokes={strokes} />
        <Scatter colours={colours} strokes={strokes} div={div} />
      </div>
      <Properties colours={colours} strokes={strokes} div={div} />
    </section>
  );
}
