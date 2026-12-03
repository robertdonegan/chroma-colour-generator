import React, { useState } from 'react';
import { Icon } from '../ui.jsx';
import { Pair, take } from './common.jsx';

const ROWS = [
  { label: 'M014', unit: 'Flow-Time', level: 12.403, flow: 48.2 }, { label: 'M015', unit: 'River Section', level: 12.371, flow: 48.17 },
  { label: 'M016', unit: 'River Section', level: 12.34, flow: 48.15 },
  { label: 'M017', unit: 'Weir', level: null, flow: null, why: 'Telemetry outage. Last good 12.331 mAOD at 10:15 GMT.' },
  { label: 'M018', unit: 'River Section', level: 12.296, flow: 0, why: 'Dry. Computed, not missing.' },
];
const COLS = [['label', 'Label'], ['unit', 'Unit'], ['level', 'Level, mAOD'], ['flow', 'Flow, m³/s']];

export default function Table({ title }) {
  const [sort, setSort] = useState({ by: 'label', dir: 1 });
  const [open, setOpen] = useState(true);
  const [picked, setPicked] = useState(['M016']);
  const [from, setFrom] = useState('M016');
  // A missing value has no rank, so it stays last whichever way the column runs.
  const rows = [...ROWS].sort((a, b) => {
    const [x, y] = [a[sort.by], b[sort.by]];
    if (x == null || y == null) return (x == null) - (y == null);
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir;
  });
  const order = rows.map((r) => r.label);

  const pick = (label, e) => {
    if (e.shiftKey) {
      const [a, b] = [order.indexOf(from), order.indexOf(label)].sort((x, y) => x - y);
      setPicked(order.slice(a, b + 1));
      return;
    }
    if (e.metaKey || e.ctrlKey) setPicked(picked.includes(label) ? picked.filter((x) => x !== label) : [...picked, label]);
    else setPicked([label]);
    setFrom(label);
  };
  const key = (e, label) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') { take(e); pick(label, e); }
    const list = [...e.currentTarget.parentElement.querySelectorAll('tr[data-row]')];
    const to = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (to) { take(e); list[Math.max(0, Math.min(list.length - 1, list.indexOf(e.currentTarget) + to))].focus(); }
  };
  const stop = rows.some((r) => r.label === from) ? from : order[0];

  return (
    <Pair title={title} say={picked.length + ' of ' + ROWS.length + ' rows selected'}>
      {() => (
        <div onKeyDown={(e) => { if (e.key === 'Escape' && picked.length) { take(e); setPicked([]); } }}>
          <table className="ex-t" role="grid" aria-multiselectable="true" aria-label="Network">
            <thead><tr>{COLS.map(([id, name], i) => (
              <th key={id} className={i > 1 ? 'num' : ''} aria-sort={sort.by === id ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
                <button type="button" onClick={() => setSort({ by: id, dir: sort.by === id ? -sort.dir : 1 })}>{name}{sort.by === id && <Icon name={sort.dir > 0 ? 'up-arrow' : 'down-arrow'} small />}</button>
              </th>
            ))}</tr></thead>
            <tbody>
              <tr className="ex-t__g"><td colSpan="3"><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? 'key-down' : 'key-right'} small /><i className="ex-dot" />Severn, Upton</button></td><td className="num mono">{ROWS.length}</td></tr>
              {open && rows.map((r) => (
                <tr key={r.label} data-row tabIndex={r.label === stop ? 0 : -1} aria-selected={picked.includes(r.label)} onMouseDown={(e) => e.shiftKey && e.preventDefault() /* extend rows, not the text selection */} onClick={(e) => pick(r.label, e)} onKeyDown={(e) => key(e, r.label)}>
                  <td className="mono">{r.label}</td><td className="ex-t__u">{r.unit}</td>
                  {r.level == null
                    ? <td className="num" colSpan="2"><button type="button" className="ex-why mono" data-tip={r.why}>NO DATA</button></td>
                    : <><td className="num mono">{r.level.toFixed(3)}</td><td className="num mono">{r.why ? <button type="button" className="ex-why mono" data-tip={r.why}>0.000</button> : r.flow.toFixed(2)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ex-foot pv__3">{picked.length ? picked.length + ' selected. Shift or ⌘ selects more, Escape clears.' : 'Click a row to select it. Arrow keys move between rows.'}</p>
        </div>
      )}
    </Pair>
  );
}
