import React, { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '../ui.jsx';
import { Pair, take, useHistory } from './common.jsx';

const UNITS = [['River Section', 'River'], ['Interpolate', 'River'], ['Weir', 'Structure'], ['Bridge', 'Structure'], ['Reservoir', 'Needs a 2D domain', true]];
const CLASSES = [0, 0.3, 0.6, 1, 2];
const [COLS, ROWS] = [22, 14];
// Invented depths along a curving channel. Null is dry, and dry cells are never coloured.
const CELLS = Array.from({ length: COLS * ROWS }, (_, i) => {
  const [x, y] = [i % COLS, Math.floor(i / COLS)];
  const d = 2.7 - Math.abs(y - 7.5 - 3.6 * Math.sin(x / 3.6)) * 0.72 + 0.2 * Math.sin(x * 2.1 + y);
  return d > 0.05 ? d : null;
});
const classOf = (d) => CLASSES.filter((c) => d >= c).length;

export default function Picker({ title }) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const [cell, setCell] = useState(null);
  const [only, setOnly] = useState(null);
  const added = useHistory([]);
  const opener = useRef({});
  const input = useRef({});
  const move = useRef(null); // where focus goes after the next render
  const found = UNITS.filter(([name, type]) => (name + ' ' + type).toLowerCase().includes(query.trim().toLowerCase()));
  const usable = found.filter((u) => !u[2]);
  const current = usable[Math.min(at, usable.length - 1)];
  const last = added.now[added.now.length - 1];
  const lit = cell == null ? only : classOf(CELLS[cell]);

  useLayoutEffect(() => { move.current?.()?.focus(); move.current = null; });
  const show = (theme) => { setOpen(true); setQuery(''); setAt(0); move.current = () => input.current[theme]; };
  const close = (theme) => { setOpen(false); move.current = () => opener.current[theme]; };
  const choose = (unit, theme) => {
    if (!unit || unit[2]) return;
    added.set([...added.now, unit[0] + ' ' + unit[0][0] + String(added.now.length + 1).padStart(2, '0')]);
    close(theme);
  };
  const key = (e, theme) => {
    if (e.key === 'Escape') { take(e); close(theme); }
    if (e.key === 'Enter') { take(e); choose(current, theme); }
    const to = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (to && usable.length) { take(e); setAt((Math.min(at, usable.length - 1) + to + usable.length) % usable.length); }
  };

  return (
    <Pair title={title} className="ex-well" onUndo={added.undo} say={last ? last + ' added, not saved' : ''}>
      {(theme) => (
        <>
          <svg className="ex-depth" viewBox={'0 0 ' + COLS + ' ' + ROWS} preserveAspectRatio="none" aria-hidden="true" onMouseLeave={() => setCell(null)} onClick={() => setOpen(false)}>
            <rect width={COLS} height={ROWS} fill="transparent" onMouseEnter={() => setCell(null)} />
            {CELLS.map((d, i) => d != null && (
              <rect key={i} x={i % COLS} y={Math.floor(i / COLS)} width="1.02" height="1.02" opacity={only && classOf(d) !== only ? 0.15 : 1} style={{ fill: 'var(--results-depth-' + classOf(d) + ')' }} onMouseEnter={() => setCell(i)} />
            ))}
          </svg>
          <div className="ex-left">
            <button type="button" ref={(el) => { opener.current[theme] = el; }} className="btn btn--s ex-solid" aria-expanded={open} onClick={() => (open ? close(theme) : show(theme))}
              onKeyDown={(e) => { if (e.key === 'Escape' && open) { take(e); close(theme); } }}><Icon name="add" />Add a unit</button>
            {open && (
              <div className="ex-menu">
                <input ref={(el) => { input.current[theme] = el; }} className="input" role="combobox" aria-expanded="true" aria-controls={'ex-units-' + theme} aria-label="Search 1D units" placeholder="Search 1D units…"
                  aria-activedescendant={current ? 'ex-' + theme + '-' + current[0].replace(' ', '') : undefined} value={query} onChange={(e) => { setQuery(e.target.value); setAt(0); }} onKeyDown={(e) => key(e, theme)} />
                <div role="listbox" id={'ex-units-' + theme} aria-label="1D units">
                  {found.map((u) => (
                    <div key={u[0]} role="option" id={'ex-' + theme + '-' + u[0].replace(' ', '')} className="ex-menu__r" aria-selected={u === current} aria-disabled={!!u[2]}
                      onMouseMove={() => !u[2] && u !== current && setAt(usable.indexOf(u))} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(u, theme)}>
                      <Icon name="layers" /><span className="stop"><span>{u[0]}</span><span className="pv__3">{u[1]}</span></span>
                    </div>
                  ))}
                </div>
                {!found.length && <p className="ex-none">No unit matches “{query}”. <button type="button" className="link" onClick={() => { setQuery(''); move.current = () => input.current[theme]; }}>Clear search</button></p>}
              </div>
            )}
            {last && !open && <p className="ex-note"><i className="ex-mark" /><span>{last} added, not saved</span><button type="button" className="link" onClick={added.undo}>Undo</button></p>}
          </div>
          <div className="ex-legend">
            <strong>Depth, m</strong>
            {CLASSES.map((c, i) => (
              <button key={c} type="button" aria-pressed={only === i + 1} className={lit === i + 1 ? 'is-lit' : ''} onClick={() => setOnly(only === i + 1 ? null : i + 1)}>
                <i style={{ background: 'var(--results-depth-' + (i + 1) + ')' }} /><span className="mono">{c.toFixed(1)}</span><span className="sr">{i < 4 ? ' to ' + CLASSES[i + 1].toFixed(1) : ' and over'} metres, show only</span>
              </button>
            ))}
            <span className="mono ex-legend__v">{cell == null ? '– –' : CELLS[cell].toFixed(2) + ' m'}</span>
          </div>
        </>
      )}
    </Pair>
  );
}
