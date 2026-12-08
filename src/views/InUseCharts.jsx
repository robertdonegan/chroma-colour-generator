import React, { useMemo, useState } from 'react';
import { useWidth } from '../components/charts.jsx';

// Every chart works in t, 0 to 1 across the palette, so it suits sequential and diverging alike.
const clamp = (t) => Math.max(0, Math.min(0.999, t));
const pick = (colours, t) => Math.floor(clamp(t) * colours.length);
const label = (t, div) => (div ? (-1 + 2 * t).toFixed(2) : (3 * t).toFixed(2)) + ' m';
const noise = (i, k) => Math.sin(i * 12.9898 + k * 78.233) * 0.5 + 0.5;

/** Ground profile across the valley with the flood rising in palette-coloured bands. */
export function CrossSection({ colours, strokes, div }) {
  const [box, w] = useWidth(240);
  const [tip, setTip] = useState(null);
  const h = 190;
  const n = colours.length;
  const cols = 48;
  const ground = (u) => 0.18 + 0.55 * Math.pow(Math.abs(u - 0.5) * 2, 1.6) + 0.04 * Math.sin(u * 40);
  const level = 0.62;
  const top = 10;
  const ih = h - top - 18;
  const yOf = (v) => top + ih - v * ih;
  const pts = Array.from({ length: cols + 1 }, (_, i) => [(i / cols) * w, yOf(ground(i / cols))]);
  const path = 'M0,' + (h - 18) + ' ' + pts.map(([x, y]) => 'L' + x + ',' + y).join(' ') + ' L' + w + ',' + (h - 18) + 'Z';
  return (
    <figure className="chart" ref={box}>
      <figcaption><span>Cross-section at peak</span><span className="cap mono">m AOD, demo data</span></figcaption>
      <div className="chart__plot" onMouseLeave={() => setTip(null)}>
        <svg width={w} height={h} role="img" aria-label="Valley cross-section with water depth shaded by the palette">
          <path d={path} fill="var(--surface-3, #8884)" stroke="var(--text-secondary)" strokeWidth="1.25" pointerEvents="none" />
          {Array.from({ length: cols }, (_, i) => {
            const u = (i + 0.5) / cols;
            const g = ground(u);
            if (g >= level) return null;
            const t = (level - g) / (level - 0.18);
            const k = pick(colours, t);
            // Insets keep 1px clear of the neighbouring bars and the ground; the stroke sits inside.
            const top = yOf(level) + 1.5;
            const bottom = yOf(g) - 2;
            if (bottom <= top) return null;
            return (
              <rect key={i} x={(i / cols) * w + 1.5} width={w / cols - 2} y={top} height={bottom - top}
                fill={colours[k]} stroke={strokes ? strokes[k] : 'none'} strokeWidth="1" onMouseEnter={() => setTip({ x: u * w, t })} />
            );
          })}
          <line x1="0" x2={w} y1={yOf(level)} y2={yOf(level)} stroke="var(--text-secondary)" strokeDasharray="3 3" pointerEvents="none" />
          <text x="4" y={yOf(level) - 4} className="mono cap" fill="var(--text-secondary)" fontSize="10">peak level</text>
        </svg>
        {tip && (
          <div className="tip" style={{ left: Math.min(tip.x + 10, w - 90), top: 4 }}>
            <span className="mono">{label(tip.t, div)}</span>
          </div>
        )}
      </div>
      <p className="cap">Each column takes the colour of its depth at the peak of the event.</p>
    </figure>
  );
}

/** Share of the floodplain in each class, one 100% bar per return period. */
export function Scenarios({ colours, strokes }) {
  const [tip, setTip] = useState(null);
  const n = colours.length;
  const periods = ['2', '10', '30', '100', '200', '1000'];
  const rows = periods.map((p, r) => {
    const raw = colours.map((_, i) => Math.exp(-Math.pow((i - (0.18 + r * 0.12) * n) / (n * 0.28), 2)) + 0.05 * noise(i, r));
    const sum = raw.reduce((a, b) => a + b, 0);
    return raw.map((v) => v / sum);
  });
  return (
    <figure className="chart">
      <figcaption><span>Class share by return period</span><span className="cap mono">% of flooded area, demo data</span></figcaption>
      <div className="stack" onMouseLeave={() => setTip(null)}>
        {rows.map((row, r) => (
          <div key={r} className="stack__r">
            <span className="mono cap">1 in {periods[r]}</span>
            <div className="stack__b">
              {row.map((v, i) => (
                <span key={i} style={{ flex: v, background: colours[i], borderColor: strokes ? strokes[i] : 'transparent' }} onMouseEnter={() => setTip([r, i, v])} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="cap" aria-live="polite">{tip ? '1 in ' + periods[tip[0]] + ', class ' + (tip[1] + 1) + ': ' + (tip[2] * 100).toFixed(1) + '%' : 'Point at a segment to read its share.'}</p>
    </figure>
  );
}

/** Depth against velocity for sampled points, coloured by depth. */
export function Scatter({ colours, strokes, div }) {
  const [box, w] = useWidth(240);
  const [tip, setTip] = useState(null);
  const h = 200;
  const m = { l: 34, r: 8, t: 8, b: 22 };
  const iw = w - m.l - m.r;
  const ih = h - m.t - m.b;
  const pts = useMemo(() => {
    const out = Array.from({ length: 90 }, (_, i) => {
      const t = clamp(noise(i, 1) * 0.95 + 0.02);
      const v = Math.min(1, 0.08 + 0.7 * Math.pow(t, 0.8) * (0.6 + 0.8 * noise(i, 2)) + 0.12 * noise(i, 3));
      return { t, v, px: t * iw, py: v * ih };
    });
    // Push overlapping points apart until at least 1px of space shows between neighbours (r = 5).
    for (let pass = 0; pass < 40; pass++) {
      let moved = false;
      for (let a = 0; a < out.length; a++) {
        for (let b = a + 1; b < out.length; b++) {
          const dx = out[b].px - out[a].px;
          const dy = out[b].py - out[a].py;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d < 11.5) {
            const k = (11.5 - d) / 2 / d;
            const [ux, uy] = d === 0.01 ? [1, 0] : [dx * k, dy * k];
            out[a].px -= ux; out[a].py -= uy; out[b].px += ux; out[b].py += uy;
            moved = true;
          }
        }
      }
      out.forEach((p) => { p.px = Math.max(5, Math.min(iw - 5, p.px)); p.py = Math.max(5, Math.min(ih - 5, p.py)); });
      if (!moved) break;
    }
    return out;
  }, [iw, ih]);
  return (
    <figure className="chart" ref={box}>
      <figcaption><span>Depth against velocity</span><span className="cap mono">sampled points, demo data</span></figcaption>
      <div className="chart__plot" onMouseLeave={() => setTip(null)}>
        <svg width={w} height={h} role="img" aria-label="Scatter of depth against velocity, points coloured by depth">
          <line x1={m.l} x2={w - m.r} y1={h - m.b} y2={h - m.b} stroke="var(--border-primary)" />
          <line x1={m.l} x2={m.l} y1={m.t} y2={h - m.b} stroke="var(--border-primary)" />
          <text x={m.l + iw / 2} y={h - 4} textAnchor="middle" fontSize="10" fill="var(--text-secondary)" className="mono">depth</text>
          <text x="10" y={m.t + ih / 2} textAnchor="middle" fontSize="10" fill="var(--text-secondary)" className="mono" transform={'rotate(-90 10 ' + (m.t + ih / 2) + ')'}>velocity</text>
          {pts.map((p, i) => {
            const k = pick(colours, p.t);
            return (
              <circle key={i} cx={m.l + p.px} cy={m.t + ih - p.py} r="5" fill={colours[k]} stroke={strokes ? strokes[k] : 'none'} strokeWidth="1"
                onMouseEnter={() => setTip(p)} />
            );
          })}
        </svg>
        {tip && (
          <div className="tip" style={{ left: Math.min(m.l + tip.px + 10, w - 130), top: Math.max(0, m.t + ih - tip.py - 30) }}>
            <span className="mono">{label(tip.t, div)}, {(tip.v * 3).toFixed(1)} m/s</span>
          </div>
        )}
      </div>
    </figure>
  );
}

/** Depth at one node through an event: a line over a ribbon coloured by the palette. */
export function Timeline({ colours, strokes, div }) {
  const [box, w] = useWidth(240);
  const [tip, setTip] = useState(null);
  const h = 170;
  const m = { l: 8, r: 8, t: 8, b: 20 };
  const iw = w - m.l - m.r;
  const ih = h - m.t - m.b;
  const steps = 72;
  const series = Array.from({ length: steps }, (_, i) => {
    const u = i / (steps - 1);
    return clamp(Math.exp(-Math.pow((u - 0.38) / 0.17, 2)) * 0.92 + 0.12 * Math.exp(-Math.pow((u - 0.72) / 0.08, 2)));
  });
  const x = (i) => m.l + (i / (steps - 1)) * iw;
  const y = (t) => m.t + ih - t * ih;
  const line = series.map((t, i) => (i ? 'L' : 'M') + x(i) + ',' + y(t)).join('');
  const bw = iw / steps - 1;
  return (
    <figure className="chart" ref={box}>
      <figcaption><span>Depth through the event</span><span className="cap mono">hours, demo data</span></figcaption>
      <div className="chart__plot" onMouseLeave={() => setTip(null)}>
        <svg width={w} height={h} role="img" aria-label="Depth at one node over time, with a colour ribbon">
          {series.map((t, i) => {
            const k = pick(colours, t);
            return <rect key={i} x={x(i) - bw / 2} width={bw} y={y(t)} height={h - m.b - y(t)} fill={colours[k]} fillOpacity="0.9" onMouseEnter={() => setTip({ i, t })} />;
          })}
          <path d={line} fill="none" stroke={strokes ? strokes[pick(colours, 0.9)] : 'var(--text-secondary)'} strokeWidth="1.5" pointerEvents="none" />
          <rect x={m.l} y={h - m.b + 3} width={iw} height="8" fill="none" />
          {series.map((t, i) => <rect key={'r' + i} x={x(i) - bw / 2} y={h - m.b + 4} width={bw} height="8" fill={colours[pick(colours, t)]} pointerEvents="none" />)}
        </svg>
        {tip && (
          <div className="tip" style={{ left: Math.min(x(tip.i) + 10, w - 130), top: 4 }}>
            <span className="mono">T+{Math.round((tip.i / (steps - 1)) * 48)} h, {label(tip.t, div)}</span>
          </div>
        )}
      </div>
    </figure>
  );
}

/** A street grid of properties, each coloured by its worst depth. */
export function Properties({ colours, strokes, div }) {
  const [tip, setTip] = useState(null);
  const rows = 9;
  const cols = 24;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const river = 0.5 + 0.28 * Math.sin(c * 0.33);
      const near = 1 - Math.abs(r / (rows - 1) - river) / 0.55;
      cells.push(clamp(near * 0.95 + 0.25 * (noise(r * cols + c, 5) - 0.5)));
    }
  }
  return (
    <figure className="chart">
      <figcaption><span>Properties by worst depth</span><span className="cap mono">one tile per property, demo data</span></figcaption>
      <div className="props" style={{ gridTemplateColumns: 'repeat(' + cols + ', 1fr)' }} onMouseLeave={() => setTip(null)}>
        {cells.map((t, i) => {
          const k = pick(colours, t);
          return <span key={i} style={{ background: colours[k], borderColor: strokes ? strokes[k] : 'transparent' }} onMouseEnter={() => setTip(i)} />;
        })}
      </div>
      <p className="cap" aria-live="polite">{tip == null ? 'Point at a tile to read its depth.' : 'Property ' + (tip + 1) + ': ' + label(cells[tip], div)}</p>
    </figure>
  );
}
