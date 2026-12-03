import React, { useMemo, useState } from 'react';
import { StepChart } from '../components/charts.jsx';
import { EXAMPLES } from '../components/examples.jsx';
import { Icon, Mark, Segmented } from '../components/ui.jsx';
import { fmtLc, fmtRatio } from '../lib/contrast.js';
import { FLOOD } from '../lib/flood.js';
import { drops, KINDS, roles } from '../lib/neutrals.js';
import { makeStep } from '../lib/palette.js';
import { EXACT } from '../lib/state.js';
import { Ramp } from './Flood.jsx';

const SHELL = {
  light: { id: 'light', short: 'On light shell', rgb: [250, 250, 250], on: false },
  dark: { id: 'dark', short: 'On dark shell', rgb: [34, 34, 34], on: false },
};

const Value = ({ hex, name }) => (
  <span className="pair"><span className="chip chip--line" style={{ background: hex }} /><span className="stop"><span className="mono">{hex}</span><span className="cap">{name}</span></span></span>
);

function Cells({ r, on }) {
  const worst = on === 'worst' && r.kind !== 'step';
  const m = worst ? r.worst : r.shell;
  const ok = worst ? r.worstOk : r.shellOk;
  return (
    <>
      <td><Value hex={r.hex} name={r.from} /></td>
      <td className="num">{KINDS[r.kind].ratio == null ? <span className="mono">{fmtRatio(m.ratio)}</span> : <Mark ok={ok.wcag}>{fmtRatio(m.ratio)}</Mark>}</td>
      <td className="num">{r.kind === 'step' ? <span className="mono">{fmtLc(m.lc)}</span> : <Mark ok={ok.apca}>{fmtLc(m.lc)}</Mark>}</td>
    </>
  );
}

const NOTES = [
  ['The same names mean other greys elsewhere', 'These two ramps are Flood’s own since 3 December 2026. AquaDNA, the Jacobs Experience Library and the Figma variables still hold the older values, so do not copy a neutral between them by name.'],
  ['Figma still needs the border change', 'Dividers are border-primary and control edges are border-secondary. Figma’s border/border-primary is still #434343, so move inputs and tabs bound to it to border-secondary.'],
  ['Light tertiary text on the well and inputs', 'It passes WCAG AA but drops below Lc 75 there. Use secondary text.'],
];

export default function Neutrals({ picked, onPick, onOpen }) {
  const [on, setOn] = useState('shell');
  const [active, setActive] = useState(null);
  const light = useMemo(() => roles('light'), []);
  const dark = useMemo(() => roles('dark'), []);
  if (!light || !dark) {
    return <section className="block"><p className="notice notice--warn"><Icon name="warning" small /><span>tokens.css lacks some of the neutral roles this view measures.</span></p></section>;
  }
  const open = (r) => onOpen({ ...EXACT, type: 'sequential', steps: r.steps.length, anchors: r.steps.map((s) => s.lab) });
  const ramp = (r, theme) => <Ramp ramp={r} steps={r.steps} pair={SHELL[theme]} target="body" onPick={onPick} picked={picked} onOpen={() => open(r)} />;

  return (
    <section className="block">
      <header><h2>Neutrals</h2><span className="cap">Read from the Flood design skill’s tokens.css. Figures under each stop test it as body text on the shell.</span></header>
      <p className="cap">The canvas is the well and the shell sits above it. Dark follows the Pluto concept: a #161616 well under a #222222 shell. Light keeps a softer well.</p>

      {EXAMPLES.map(([title, note, Example]) => (
        <div key={title} className="ramp">
          <header><h3>{title}</h3><span className="cap">{note}</span></header>
          <div className="cols cols--ex"><Example theme="dark" title={title} /><Example theme="light" title={title} /></div>
        </div>
      ))}

      {ramp(FLOOD.neutrals[1], 'dark')}
      {ramp(FLOOD.neutrals[0], 'light')}
      <p className="cap">The ramps do not overlap, and each brand neutral sits in one: N1 #333333 and N2 #999999 in dark, N3 to N6 in light. Light is for surfaces and lines, so body text failing on it is expected.</p>
      <div className="cols">
        {[FLOOD.neutrals[1], FLOOD.neutrals[0]].map((r) => (
          <StepChart key={r.id} title={'Change between stops, ' + r.label.toLowerCase()} unit="OKLCH points" steps={r.steps.map((s, i) => makeStep(s.lab, 'srgb', i))}
            values={drops(r.steps)} domain={[0, 10]} ticks={[0, 5, 10]} format={(v) => v.toFixed(1)} none="First stop" active={active} onActive={setActive} />
        ))}
      </div>

      <div className="ramp">
        <header>
          <h3>Roles</h3><span className="grow" />
          <span className="inline">Text and icons on <Segmented label="Text and icons measured on" value={on} onChange={setOn} options={[['shell', 'Shell'], ['worst', 'Hardest surface']]} /></span>
        </header>
        <div className="scroll-x">
          <table className="table table--roles">
            <thead>
              <tr><th rowSpan="2">Role</th><th rowSpan="2">Target</th><th colSpan="3">Dark</th><th colSpan="3">Light</th></tr>
              <tr>{['d', 'l'].map((k) => <React.Fragment key={k}><th>Value</th><th className="num">WCAG 2</th><th className="num">APCA Lc</th></React.Fragment>)}</tr>
            </thead>
            <tbody>
              {dark.map((d, i) => {
                const k = KINDS[d.kind];
                return (
                  <tr key={d.token}>
                    <th scope="row" className="mono">{d.token.slice(2)}</th>
                    <td className="cap">{d.kind === 'step' ? 'None set' : (k.ratio ? k.ratio + ':1, ' : '') + 'Lc ' + k.lc}</td>
                    <Cells r={d} on={on} /><Cells r={light[i]} on={on} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="kind">
        <h3>Worth knowing</h3>
        <ul className="asks">{NOTES.map(([q, a]) => <li key={q}><strong>{q}</strong><p>{a}</p></li>)}</ul>
      </div>
    </section>
  );
}
