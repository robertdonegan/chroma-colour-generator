import React, { useState } from 'react';
import { useWidth } from '../charts.jsx';
import { Pair, take } from './common.jsx';

// Level in mAOD every 2 h, from 12 h before now to 12 h after. Invented figures.
const LEVEL = [11.2, 11.25, 11.35, 11.6, 11.95, 12.2, 12.3, 12.42, 12.5, 12.44, 12.3, 12.1, 11.9];
const MODEL = [11.15, 11.22, 11.4, 11.7, 12.02, 12.22, 12.34];
const [NOW, LAST, BANK] = [6, 12, 12.4];
const spread = (i) => (i - NOW) * 0.045;
const clock = (i) => String(i * 2).padStart(2, '0') + ':00';
const SERIES = [
  ['observed', 'Observed', (i) => (i <= NOW ? LEVEL[i].toFixed(2) : null)],
  ['modelled', 'Modelled, run 14', (i) => (i <= NOW ? MODEL[i].toFixed(2) : null)],
  ['forecast', 'Forecast', (i) => (i > NOW ? LEVEL[i].toFixed(2) + ' ± ' + spread(i).toFixed(2) : null)],
];
const readings = (i, hidden) => SERIES.filter(([id]) => !hidden.includes(id)).map(([id, name, f]) => [id, name, f(i)]).filter((r) => r[2]);

function Plot({ at, onAt, hidden }) {
  const [ref, w] = useWidth();
  const h = 176;
  const x = (i) => 36 + (i / LAST) * (w - 48);
  const y = (v) => 12 + ((12.8 - v) / 1.8) * (h - 36);
  const path = (list, from = 0) => list.map((v, i) => (i ? 'L' : 'M') + x(i + from) + ',' + y(v)).join('');
  const ahead = LEVEL.slice(NOW);
  const edge = (sign) => ahead.map((v, i) => v + sign * spread(i + NOW));
  const band = path(edge(1), NOW) + edge(-1).reverse().map((v, i) => 'L' + x(LAST - i) + ',' + y(v)).join('') + 'Z';
  const on = (id) => !hidden.includes(id);
  const rows = at == null ? [] : readings(at, hidden);
  const point = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    onAt(Math.max(0, Math.min(LAST, Math.round(((e.clientX - r.left - 36) / (w - 48)) * LAST))));
  };
  const key = (e) => {
    const from = at ?? NOW;
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: LAST }[e.key];
    if (to != null) { take(e); onAt(Math.max(0, Math.min(LAST, to))); }
    if (e.key === 'Escape' && at != null) { take(e); onAt(null); }
  };
  return (
    <div ref={ref} className="ex-chart" role="slider" tabIndex={0} aria-label="Time on the level chart, demo data" aria-valuemin={0} aria-valuemax={24} aria-valuenow={(at ?? NOW) * 2}
      aria-valuetext={clock(at ?? NOW) + ' GMT. ' + (readings(at ?? NOW, hidden).map((r) => r[1] + ' ' + r[2] + ' mAOD').join(', ') || 'No series shown')}
      onMouseMove={point} onMouseLeave={() => onAt(null)} onFocus={(e) => e.target.matches(':focus-visible') && at == null && onAt(NOW)} onBlur={() => onAt(null)} onKeyDown={key}>
      <svg width={w} height={h} aria-hidden="true">
        {[11, 11.5, 12, 12.5].map((v) => <g key={v}><line className="grid" x1="36" x2={w - 12} y1={y(v)} y2={y(v)} /><text className="tick" x="30" y={y(v) + 3} textAnchor="end">{v.toFixed(1)}</text></g>)}
        {on('forecast') && <path d={band} fill="var(--series-forecast-band)" />}
        <line className="threshold" x1="36" x2={w - 12} y1={y(BANK)} y2={y(BANK)} /><text className="tick tick--strong tick--halo" x="40" y={y(BANK) - 5}>Bank 12.40 mAOD</text>
        <line x1={x(NOW)} x2={x(NOW)} y1="12" y2={h - 24} stroke="var(--series-now)" /><text className="tick tick--strong tick--halo" x={x(NOW) + 4} y={h - 30}>NOW 12:00</text>
        {on('modelled') && <path d={path(MODEL)} fill="none" stroke="var(--series-modelled)" strokeWidth="2" />}
        {on('observed') && <path d={path(LEVEL.slice(0, NOW + 1))} fill="none" stroke="var(--series-observed)" strokeWidth="2" />}
        {on('observed') && LEVEL.slice(0, NOW + 1).map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === at ? 6 : 4} fill="var(--series-observed)" stroke="var(--surface-0)" strokeWidth="2" />)}
        {on('forecast') && <path d={path(ahead, NOW)} fill="none" stroke="var(--series-forecast)" strokeWidth="2" strokeDasharray="6 4" />}
        {at != null && <line className="cross" x1={x(at)} x2={x(at)} y1="12" y2={h - 24} />}
        {at != null && at > NOW && on('forecast') && <circle cx={x(at)} cy={y(LEVEL[at])} r="5" fill="var(--surface-0)" stroke="var(--series-forecast)" strokeWidth="2" />}
        {[0, NOW, LAST].map((i) => <text key={i} className="tick" x={x(i)} y={h - 8} textAnchor={i === LAST ? 'end' : i ? 'middle' : 'start'}>{clock(i)}</text>)}
      </svg>
      {at != null && (
        <div className="tip ex-read" style={at > 5 ? { right: w - x(at) + 10 } : { left: x(at) + 10 }}>
          <span className="mono">{clock(at)} GMT</span>
          {rows.map(([id, name, v]) => <span key={id}><i className={id === 'forecast' ? 'is-dash' : ''} style={{ borderTopColor: 'var(--series-' + id + ')' }} /><b className="mono">{v}</b> {name}</span>)}
          {!rows.length && <span>No series here</span>}
          {rows.length > 0 && LEVEL[at] > BANK && <span>{(LEVEL[at] - BANK).toFixed(2)} m above bank</span>}
        </div>
      )}
    </div>
  );
}

export default function Hydrograph({ title }) {
  const [at, setAt] = useState(null);
  const [hidden, setHidden] = useState([]);
  return (
    <Pair title={title} className="ex-plot">
      {() => (
        <>
          <div className="ex-plot__h"><strong>Level at Upton</strong><span className="pv__3 mono">mAOD, GMT, demo data</span></div>
          <Plot at={at} onAt={setAt} hidden={hidden} />
          <div className="ex-keys" role="group" aria-label="Series">
            {SERIES.map(([id, name]) => (
              <button key={id} type="button" aria-pressed={!hidden.includes(id)} onClick={() => setHidden(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id])}>
                <i className={id === 'forecast' ? 'is-dash' : ''} style={{ borderTopColor: 'var(--series-' + id + ')' }} />{name.split(',')[0]}
              </button>
            ))}
            {hidden.length === SERIES.length && <button type="button" className="link" onClick={() => setHidden([])}>Show all</button>}
          </div>
        </>
      )}
    </Pair>
  );
}
