import React, { useState } from 'react';
import { Icon, Mark, Segmented } from '../components/ui.jsx';
import { oklchCss } from '../lib/color.js';
import { fmtLc, fmtRatio, PAIRS, TARGETS, test } from '../lib/contrast.js';
import { FLOOD } from '../lib/flood.js';
import { inkFor } from '../lib/ink.js';
import { EXACT } from '../lib/state.js';

export function Ramp({ ramp, steps, pair, target, onOpen, onPick, picked }) {
  const pass = steps.filter((s) => test(s.rgb, pair, target).wcagPass).length;
  return (
    <div className="ramp">
      <header>
        <h3>{ramp.label}</h3>
        <span className="cap mono">{pass}/{steps.length} pass WCAG 2</span>
        <span className="grow" />
        {onOpen && <button className="btn btn--s" onClick={onOpen}>Open in generator<Icon name="right-arrow" /></button>}
      </header>
      <div className="ramp__s">
        {steps.map((s, i) => {
          const r = test(s.rgb, pair, target);
          return (
            <button key={i} className="fs" aria-pressed={picked === s.name} onClick={() => onPick(s)}
              title={s.name + (s.alias ? ' = ' + s.alias : '') + '\n' + oklchCss(s.lab)}>
              <span className={'fs__c ' + inkFor(s.rgb)} style={{ background: s.hex }}><b>{s.label}</b><span className="mono">{s.hex}</span></span>
              <span className="fs__m"><Mark ok={r.wcagPass}>{fmtRatio(r.ratio)}</Mark><Mark ok={r.apcaPass}>{fmtLc(r.lc)}</Mark></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const MODES = {
  source: 'Stop 100 is the lightest, 1200 the darkest. Light mode uses the values as published.',
  dark: 'Dark mode mirrors it: dark stop N is light stop 1300 − N, so a stop keeps its contrast role in both themes.',
};

export default function Flood({ target, onTarget, onOpen, onPick, picked }) {
  const [set, setSet] = useState('ramps');
  const [mode, setMode] = useState('source');
  const [pairId, setPair] = useState('white');
  const pair = PAIRS.find((p) => p.id === pairId);
  const common = { pair, target, onPick, picked };
  const mirrored = (r) => r.steps.map((s, i) => ({ ...r.steps[r.steps.length - 1 - i], label: s.label }));
  const kinds = [...new Set(FLOOD.dataviz.map((r) => r.kind))];

  // Every token becomes an input colour, so the generator starts from exactly these steps.
  const open = (ramp) => {
    const labs = ramp.steps.map((s) => s.lab);
    if (ramp.kind === 'Diverging') {
      const mid = (labs.length - 1) / 2;
      onOpen({ ...EXACT, type: 'diverging', steps: labs.length, anchors: labs.slice(0, mid + 1), anchorsB: labs.slice(mid) });
    } else {
      onOpen({ ...EXACT, type: 'sequential', steps: labs.length, anchors: labs });
    }
  };
  const canOpen = (r) => r.kind !== 'Categorical' && r.kind !== 'Pass / fail bands';

  return (
    <section className="block">
      <header><h2>Finalised Flood colour steps</h2><span className="cap">Read from the Flood design skill’s tokens.css. Set by brand, so nothing is changed here.</span></header>
      <div className="filters">
        <div className="field"><span className="field__l">Show</span><Segmented label="Show" value={set} onChange={setSet} options={[['ramps', 'Interface ramps'], ['viz', 'Data visualisation'], ['brand', 'Brand and neutral']]} /></div>
        <div className="field"><span className="field__l">Test</span><Segmented label="Test" value={pairId} onChange={setPair} options={PAIRS.map((p) => [p.id, p.short])} /></div>
        <div className="field"><span className="field__l">Used for</span><Segmented label="Used for" value={target} onChange={onTarget} options={Object.entries(TARGETS).map(([k, v]) => [k, v.label])} /></div>
        {set === 'ramps' && <div className="field"><span className="field__l">Order</span><Segmented label="Order" value={mode} onChange={setMode} options={[['source', 'Published, light mode'], ['dark', 'Dark mode, mirrored']]} /></div>}
      </div>
      <p className="cap">Targets: WCAG 2 {TARGETS[target].ratio}:1 and APCA Lc {TARGETS[target].lc}. Under each step, the upper figure is the WCAG 2 ratio and the lower is APCA Lc. {set === 'ramps' && MODES[mode]}</p>

      {set === 'ramps' && FLOOD.ramps.map((r) => <Ramp key={r.id} ramp={r} steps={mode === 'dark' ? mirrored(r) : r.steps} {...common} onOpen={() => open(r)} />)}
      {set === 'viz' && kinds.map((k) => (
        <div key={k} className="kind">
          <h3>{k}</h3>
          {FLOOD.dataviz.filter((r) => r.kind === k).map((r) => <Ramp key={r.id} ramp={r} steps={r.steps} {...common} onOpen={canOpen(r) ? () => open(r) : undefined} />)}
        </div>
      ))}
      {set === 'brand' && (
        <>
          {FLOOD.brand.map((r) => <Ramp key={r.id} ramp={{ ...r, label: 'Brand ' + r.label.toLowerCase() }} steps={r.steps} {...common} />)}
          {FLOOD.neutrals.map((r) => <Ramp key={r.id} ramp={r} steps={r.steps} {...common} onOpen={() => open(r)} />)}
        </>
      )}
    </section>
  );
}
