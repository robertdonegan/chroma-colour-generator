import React, { useLayoutEffect, useRef, useState } from 'react';
import { hexOf, toLch } from '../lib/color.js';
import { paint } from './ui.jsx';

export function useWidth(min = 200) {
  const ref = useRef(null);
  const [w, setW] = useState(min);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setW(Math.max(min, Math.floor(el.clientWidth))); // right on the first paint, not one frame later
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(min, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [min]);
  return [ref, w];
}

/** One value per step: a line, dots in the step colour, shared hover, optional thresholds. */
export function StepChart({
  title, unit, steps, values, domain, ticks, format, none = 'No hue (grey)', thresholds = [], ideal, active, onActive, onSelect, height = 132,
}) {
  const [ref, w] = useWidth();
  const m = { l: 36, r: thresholds.length ? 64 : 12, t: 10, b: 20 };
  const iw = w - m.l - m.r;
  const ih = height - m.t - m.b;
  const n = steps.length;
  const x = (i) => m.l + ((i + 0.5) / n) * iw;
  const y = (v) => {
    const c = Math.max(domain[0], Math.min(domain[1], v));
    return m.t + ih - ((c - domain[0]) / (domain[1] - domain[0])) * ih;
  };
  // A null value (a grey has no hue) breaks the line: never interpolate across a gap.
  const d = values
    .map((v, i) => (v == null ? '' : (i === 0 || values[i - 1] == null ? 'M' : 'L') + x(i) + ',' + y(v)))
    .join('');
  const every = Math.ceil(n / (iw / 22));
  const on = active != null && active < n;
  const flip = on && x(active) > w / 2;
  return (
    <figure className="chart" ref={ref}>
      <figcaption><span>{title}</span>{unit && <span className="cap mono">{unit}</span>}</figcaption>
      <div className="chart__plot" onMouseLeave={() => onActive(null)}>
        <svg width={w} height={height} role="img" aria-label={title + ' per step: ' + values.map((v) => (v == null ? 'none' : format(v))).join(', ')}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} />
              <text className="tick" x={m.l - 6} y={y(t) + 3} textAnchor="end">{t}</text>
            </g>
          ))}
          {thresholds.map(([v, label]) => (
            <g key={label}>
              <line className="threshold" x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} />
              <text className="tick tick--strong" x={w - m.r + 4} y={y(v) + 3}>{label}</text>
            </g>
          ))}
          {ideal && <path className="ideal" d={ideal.map(([i, v], k) => (k ? 'L' : 'M') + x(i) + ',' + y(v)).join('')} />}
          {on && <line className="cross" x1={x(active)} x2={x(active)} y1={m.t} y2={m.t + ih} />}
          <path className="line" d={d} />
          {steps.map((s, i) => values[i] != null && (
            <circle key={i} className="dot" cx={x(i)} cy={y(values[i])} r={i === active ? 6 : 4.5} style={{ fill: paint(s) }} />
          ))}
          {steps.map((s, i) => i % every === 0 && (
            <text key={i} className="tick" x={x(i)} y={height - 5} textAnchor="middle">{i + 1}</text>
          ))}
          {steps.map((s, i) => (
            <rect key={i} x={m.l + (i / n) * iw} y={0} width={iw / n} height={height} fill="transparent"
              onMouseEnter={() => onActive(i)} onClick={() => onSelect?.(i)} />
          ))}
        </svg>
        {on && (
          <div className="tip" style={{ [flip ? 'right' : 'left']: (flip ? w - x(active) : x(active)) + 10, top: 4 }}>
            <span className="mono">{values[active] == null ? none : format(values[active])}</span> Step {active + 1}
          </div>
        )}
      </div>
    </figure>
  );
}

/** OKLab seen from above: hue is direction, chroma is distance from the centre. */
export function PlaneChart({ steps, path, anchors, active, onActive, onSelect }) {
  const [ref, full] = useWidth();
  const w = full;
  const h = 320;
  const reach = Math.max(0.16, ...[...path, ...anchors].map((p) => Math.hypot(p[1], p[2]))) * 1.12;
  const r = Math.min(w, h) / 2 - 8;
  const pt = (c) => [w / 2 + (c[1] / reach) * r, h / 2 - (c[2] / reach) * r];
  const pts = path.map(pt);
  return (
    <figure className="chart" ref={ref}>
      <figcaption><span>Path through chromaticity</span><span className="cap mono">OKLab a × b</span></figcaption>
      <svg width={w} height={h} role="img" aria-label="Path of the palette through the OKLab chromaticity plane" onMouseLeave={() => onActive(null)}>
        <line className="grid" x1={w / 2 - r} x2={w / 2 + r} y1={h / 2} y2={h / 2} />
        <line className="grid" x1={w / 2} x2={w / 2} y1={h / 2 - r} y2={h / 2 + r} />
        {[0.1, 0.2, 0.3].filter((c) => c < reach).map((c) => (
          <g key={c}>
            <circle className="grid" fill="none" cx={w / 2} cy={h / 2} r={(c / reach) * r} />
            <text className="tick" x={w / 2 + 4} y={h / 2 + (c / reach) * r - 3}>C {c}</text>
          </g>
        ))}
        {pts.slice(1).map((p, i) => (
          <line key={i} x1={pts[i][0]} y1={pts[i][1]} x2={p[0]} y2={p[1]} style={{ stroke: hexOf(path[i]) }} strokeWidth="3" strokeLinecap="round" />
        ))}
        {anchors.map((a, i) => {
          const [x, y] = pt(a);
          return <rect key={i} className="anchor" x={x - 8} y={y - 8} width="16" height="16" rx="2"><title>{'Input colour ' + hexOf(a)}</title></rect>;
        })}
        {steps.map((s, i) => {
          const [x, y] = pt(s.lab);
          return (
            <g key={i} onMouseEnter={() => onActive(i)} onClick={() => onSelect(i)}>
              <circle cx={x} cy={y} r="12" fill="transparent" />
              <circle className="dot" cx={x} cy={y} r={i === active ? 7 : 5} style={{ fill: paint(s) }} />
              {i === active && <text className="tick tick--strong" x={x + 10} y={y - 8}>{i + 1}</text>}
            </g>
          );
        })}
      </svg>
      <p className="cap">Squares are input colours, dots are steps. Distance from the centre is chroma, direction is hue.</p>
    </figure>
  );
}

export function lchSeries(steps) {
  const lch = steps.map((s) => toLch(s.lab));
  // Unwrap hue so a ramp crossing 0°/360° draws as one line.
  let prev = null;
  const H = lch.map(([, , h]) => {
    if (Number.isNaN(h)) return null;
    const v = prev == null ? h : prev + ((((h - prev) % 360) + 540) % 360) - 180;
    prev = v;
    return v;
  });
  return { L: lch.map((c) => c[0] * 100), C: lch.map((c) => c[1]), H };
}
