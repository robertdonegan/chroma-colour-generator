import React, { useMemo } from 'react';
import { lchSeries, PlaneChart, StepChart } from '../components/charts.jsx';
import { Icon, paint, Select } from '../components/ui.jsx';
import { nearest } from '../lib/flood-parse.js';
import { FLOOD } from '../lib/flood.js';
import { evenness, generate, neighbours, SPACES } from '../lib/palette.js';

const FAMILIES = [
  ...FLOOD.ramps.map((r) => ['ramp:' + r.id, r.label + ' ramp, 12 steps']),
  ...FLOOD.dataviz.map((r) => ['viz:' + r.id, 'dataviz ' + r.id]),
];
export const familyOf = (key) => {
  const [kind, id] = key.split(':');
  return (kind === 'ramp' ? FLOOD.ramps : FLOOD.dataviz).find((r) => r.id === id) || FLOOD.ramps[0];
};

function CompareRow({ name, note, colours, labs, onPick, active }) {
  const even = evenness(labs);
  const min = Math.min(...neighbours(labs));
  return (
    <tr className={active ? 'is-selected' : ''}>
      <th scope="row">
        {onPick ? <button className="link link--plain" aria-pressed={active} onClick={onPick}>{name}</button> : name}
        {active && <Icon name="check" small />}
        <span className="cap">{note}</span>
      </th>
      <td className="cmp"><div className="mini-strip">{colours.map((c, i) => <span key={i} style={{ background: c }} />)}</div></td>
      <td className="num mono">{even == null ? '–' : (even * 100).toFixed(0) + '%'}</td>
      <td className="num mono">{min.toFixed(3)}</td>
    </tr>
  );
}

export default function Build({ state, result, update, active, onActive, onSelect, compare, onCompare }) {
  const { steps, path } = result;
  const { L, C, H } = useMemo(() => lchSeries(steps), [steps]);
  const others = useMemo(
    () => Object.keys(SPACES).map((space) => [space, generate({ ...state, space, overrides: {} }).steps]),
    [state]
  );
  const near = useMemo(() => steps.map((s) => nearest(s.fallback, FLOOD.all)), [steps]);
  const family = familyOf(compare);
  const shared = { steps, active, onActive, onSelect };

  const hues = H.filter((h) => h != null);
  const lo = hues.length ? Math.floor((Math.min(...hues) - 10) / 30) * 30 : 0;
  const hi = hues.length ? Math.ceil((Math.max(...hues) + 10) / 30) * 30 : 360;
  const hueTicks = [lo, Math.round((lo + hi) / 2), hi];
  const last = steps.length - 1;
  const mid = last / 2;
  const ideal = state.type === 'diverging'
    ? (Number.isInteger(mid) ? [[0, L[0]], [mid, L[mid]], [last, L[last]]] : null)
    : [[0, L[0]], [last, L[last]]];
  const cMax = Math.max(0.2, Math.ceil(Math.max(...C) * 10) / 10);
  const anchors = state.type === 'diverging' ? [...state.anchors, ...state.anchorsB] : state.anchors;

  const allInputs = state.curve !== 'bezier' && state.spacing === 'position' && state.type === 'sequential' && state.anchors.length === state.steps;

  return (
    <>
      <section className="block">
        <header><h2>Shape of the palette</h2></header>
        <div className="cols">
          <div className="stack">
            <StepChart {...shared} title="Lightness" unit="OKLCH L, %" values={L} domain={[0, 100]} ticks={[0, 50, 100]} ideal={ideal} format={(v) => v.toFixed(1) + '%'} />
            <StepChart {...shared} title="Chroma" unit="OKLCH C" values={C} domain={[0, cMax]} ticks={[0, +(cMax / 2).toFixed(2), cMax]} format={(v) => v.toFixed(3)} />
            <StepChart {...shared} title="Hue" unit="OKLCH H, °" values={H} domain={[lo, hi]} ticks={hueTicks} format={(v) => (((v % 360) + 360) % 360).toFixed(0) + '°'} />
          </div>
          <PlaneChart {...shared} path={path} anchors={anchors} />
        </div>
      </section>

      <section className="block">
        <header>
          <h2>Compare</h2>
          <span className="grow" />
          <label className="inline">Flood family <Select value={compare} onChange={onCompare} options={FAMILIES} /></label>
        </header>
        {allInputs && <p className="cap">Every step is an input colour, so the four colour spaces agree. Change the number of steps or the curve to see them part.</p>}
        <div className="scroll-x">
          <table className="table">
            <thead><tr><th>Same inputs, other colour spaces</th><th>Palette</th><th className="num">Even lightness</th><th className="num">Min neighbour ΔE</th></tr></thead>
            <tbody>
              {others.map(([space, list]) => (
                <CompareRow key={space} name={SPACES[space].label} note={SPACES[space].note} colours={list.map(paint)} labs={list.map((s) => s.lab)}
                  active={space === state.space} onPick={() => update({ space })} />
              ))}
              <tr className="group"><th colSpan="4">Finalised Flood steps</th></tr>
              <CompareRow name="Nearest Flood steps" note="Closest token to each of your steps" colours={near.map((n) => n.hex)} labs={near.map((n) => n.lab)} />
              <CompareRow name={family.label} note="Chosen family, as published" colours={family.steps.map((s) => s.hex)} labs={family.steps.map((s) => s.lab)} />
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
