// Static specimens of suite parts, drawn with the live tokens of one theme. Specs follow the design
// skill (components.md). They are pictures of states, so they are inert: no focus, no clicks.
import React from 'react';
import { useWidth } from './charts.jsx';
import { Icon } from './ui.jsx';

const Frame = ({ theme, title, className = '', children }) => (
  <figure className="pv" data-theme={theme} aria-label={title + ', ' + theme}>
    <figcaption>{theme === 'dark' ? 'Dark' : 'Light'}</figcaption>
    <div className={'pv__in ' + className} inert="">{children}</div>
  </figure>
);

function Shell({ theme, title }) {
  return (
    <Frame theme={theme} title={title}>
      <div className="pv__top"><strong>Upton 1D</strong><span className="pv__2">Scenario 3</span><span className="grow" /><span className="pv__3 mono">11:42 GMT</span></div>
      <div className="pv__body">
        <div className="pv__panel">
          <span className="pv__tabs"><span className="pv__tab">Model</span><span className="pv__2">Layers</span></span>
          <span className="pv__input">Search model</span>
          <span className="pv__row pv__row--hover"><Icon name="layers" />River sections</span>
          <span className="pv__row pv__row--sel"><Icon name="layers" />Upton_003<span className="grow" /><span className="pv__pill">Active</span></span>
          <span className="pv__row pv__2"><Icon name="visible" />Boundaries</span>
          <span className="pv__row pv__off">Not simulated</span>
        </div>
        <div className="pv__canvas">
          <span className="pv__tools"><i className="is-on"><Icon name="add" /></i><i><Icon name="layers" /></i><i><Icon name="visible" /></i></span>
          <div className="pv__float">
            <strong>Section M016</strong>
            <span className="pv__2">Bed <span className="mono">12.40 mAOD</span></span>
            <span className="pv__3">Modelled, run 14</span>
            <span className="pv__press">Pressed</span>
          </div>
        </div>
      </div>
    </Frame>
  );
}

const ROWS = [
  ['M014', 'Flow-Time', '12.403', '48.20'], ['M015', 'River Section', '12.371', '48.17', 'hover'],
  ['M016', 'River Section', '12.340', '48.15', 'sel'], ['M017', 'Weir', null, null], ['M018', 'River Section', '12.296', '0.000', 'dry'],
];
const Table = ({ theme, title }) => (
  <Frame theme={theme} title={title}>
    <table className="ex-t">
      <thead><tr><th>Label</th><th>Unit</th><th className="num">Level, mAOD</th><th className="num">Flow, m³/s</th></tr></thead>
      <tbody>
        <tr className="ex-t__g"><td colSpan="3"><i className="ex-dot" />Severn, Upton</td><td className="num mono">23</td></tr>
        {ROWS.map(([label, unit, level, flow, state]) => (
          <tr key={label} className={state ? 'is-' + state : ''}>
            <td className="mono">{label}</td><td className="ex-t__u">{unit}</td>
            {level ? <><td className="num mono">{level}</td><td className="num mono">{flow}</td></> : <td className="num mono pv__3" colSpan="2">NO DATA, last 10:15 GMT</td>}
          </tr>
        ))}
      </tbody>
    </table>
  </Frame>
);

const Field = ({ label, value, unit, state = '', note }) => (
  <div className="ex-f">
    <span className="pv__2">{label}</span>
    <span className={'ex-i ' + state}><span className="mono">{value}</span>{unit && <span className="mono ex-i__u">{unit}</span>}</span>
    {note && <span className="ex-err"><Icon name="warning" small />{note}</span>}
  </div>
);
const Form = ({ theme, title }) => (
  <Frame theme={theme} title={title} className="ex-form">
    <Field label="Chainage" value="1240.0" unit="m" />
    <Field label="Mannings n" value="0.035" state="is-focus" />
    <Field label="Bank level" value="1240" unit="mAOD" state="is-error" note="Above the surrounding ground" />
    <Field label="Time step" value="Auto" state="is-off" />
    <div className="ex-f"><span className="pv__2">Options</span>
      <span className="ex-opts"><i className="ex-sw is-on" /><i className="ex-sw" /><i className="ex-cb is-on"><Icon name="check" small /></i><i className="ex-cb" /></span>
    </div>
    <div className="ex-btns">
      <span className="btn btn--s btn--primary">Run</span><span className="btn btn--s">Cancel</span>
      <span className="btn btn--s ex-ghost">More</span><button className="btn btn--s" disabled>Disabled</button>
    </div>
  </Frame>
);

const UNITS = [['River Section', 'River'], ['Interpolate', 'River', 'hover'], ['Weir', 'Structure'], ['Reservoir', 'Storage', 'off']];
const Picker = ({ theme, title }) => (
  <Frame theme={theme} title={title} className="ex-well">
    <div className="ex-menu">
      <span className="ex-i"><span className="pv__2">Search 1D units…</span></span>
      {UNITS.map(([name, type, state]) => (
        <span key={name} className={'ex-menu__r' + (state ? ' is-' + state : '')}><Icon name="layers" /><span className="stop"><span>{name}</span><span className="pv__3">{type}</span></span></span>
      ))}
    </div>
    <div className="ex-stack">
      <span className="ex-tip">Add a unit <span className="mono">A</span></span>
      <div className="ex-legend">
        <strong>Depth, m</strong>
        {[1, 2, 3, 4, 5].map((i) => <span key={i}><i style={{ background: 'var(--results-depth-' + i + ')' }} /><span className="mono">{['0.0', '0.3', '0.6', '1.0', '2.0'][i - 1]}</span></span>)}
      </div>
    </div>
  </Frame>
);

const Dialog = ({ theme, title }) => (
  <Frame theme={theme} title={title} className="ex-scrim">
    <div className="ex-dlg">
      <strong>Revert to start of run 14</strong>
      <p>Three units lose their edits. The run results stay.</p>
      <div className="ex-diff mono"><span className="pv__2">M016 n</span><span>0.040 → 0.035</span><span className="pv__2">M018 n</span><span>0.042 → 0.035</span></div>
      <div className="ex-btns ex-btns--end"><span className="btn">Cancel</span><span className="btn ex-danger">Revert to start</span></div>
    </div>
  </Frame>
);

// Level in mAOD every 2 h, from 12 h before now to 12 h after. Invented figures.
const LEVEL = [11.2, 11.25, 11.35, 11.6, 11.95, 12.2, 12.3, 12.42, 12.5, 12.44, 12.3, 12.1, 11.9];
const MODEL = [11.15, 11.22, 11.4, 11.7, 12.02, 12.22, 12.34];
const NOW = 6;
function Plot() {
  const [ref, w] = useWidth();
  const h = 168;
  const x = (i) => 36 + (i / 12) * (w - 48);
  const y = (v) => 12 + ((12.8 - v) / 1.8) * (h - 36);
  const path = (list, from = 0) => list.map((v, i) => (i ? 'L' : 'M') + x(i + from) + ',' + y(v)).join('');
  const ahead = LEVEL.slice(NOW);
  const spread = (sign) => ahead.map((v, i) => v + sign * i * 0.045);
  const band = path(spread(1), NOW) + spread(-1).reverse().map((v, i) => 'L' + x(12 - i) + ',' + y(v)).join('') + 'Z';
  return (
    <div ref={ref}>
      <svg width={w} height={h} role="img" aria-label="Observed, modelled and forecast level at Upton gauge, demo data">
        {[11, 11.5, 12, 12.5].map((v) => <g key={v}><line className="grid" x1="36" x2={w - 12} y1={y(v)} y2={y(v)} /><text className="tick" x="30" y={y(v) + 3} textAnchor="end">{v.toFixed(1)}</text></g>)}
        <path d={band} fill="var(--series-forecast-band)" />
        <line className="threshold" x1="36" x2={w - 12} y1={y(12.4)} y2={y(12.4)} /><text className="tick tick--strong tick--halo" x="40" y={y(12.4) - 5}>Bank 12.40 mAOD</text>
        <line x1={x(NOW)} x2={x(NOW)} y1="12" y2={h - 24} stroke="var(--series-now)" /><text className="tick tick--strong tick--halo" x={x(NOW) + 4} y={h - 30}>NOW 12:00</text>
        <path d={path(MODEL)} fill="none" stroke="var(--series-modelled)" strokeWidth="2" />
        <path d={path(LEVEL.slice(0, NOW + 1))} fill="none" stroke="var(--series-observed)" strokeWidth="2" />
        {LEVEL.slice(0, NOW + 1).map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="4" fill="var(--series-observed)" stroke="var(--surface-0)" strokeWidth="2" />)}
        <path d={path(ahead, NOW)} fill="none" stroke="var(--series-forecast)" strokeWidth="2" strokeDasharray="6 4" />
        {[['00:00', 0], ['12:00', NOW], ['24:00', 12]].map(([t, i]) => <text key={t} className="tick" x={x(i)} y={h - 8} textAnchor={i === 12 ? 'end' : i ? 'middle' : 'start'}>{t}</text>)}
      </svg>
    </div>
  );
}
const Hydrograph = ({ theme, title }) => (
  <Frame theme={theme} title={title} className="ex-plot">
    <div className="ex-plot__h"><strong>Level at Upton</strong><span className="pv__3 mono">mAOD, GMT, demo data</span></div>
    <Plot />
    <div className="ex-keys pv__2">
      <span><i style={{ borderTopColor: 'var(--series-observed)' }} />Observed</span>
      <span><i style={{ borderTopColor: 'var(--series-modelled)' }} />Modelled</span>
      <span><i className="is-dash" style={{ borderTopColor: 'var(--series-forecast)' }} />Forecast</span>
    </div>
  </Frame>
);

export const EXAMPLES = [
  ['Shell', 'Panel, well, floating tools and a selected row.', Shell],
  ['Network table', 'Hover, selected, missing and dry rows. One line under the header, no zebra.', Table],
  ['Form controls', 'Inputs at rest, focused, in error and disabled, with switches, checkboxes and buttons.', Form],
  ['Menu, legend and tooltip', 'Raised surfaces floating over the well.', Picker],
  ['Confirm dialog', 'An overlay on the scrim, with a sunken before and after.', Dialog],
  ['Hydrograph', 'Text tiers, grid lines and thresholds on the shell.', Hydrograph],
];
