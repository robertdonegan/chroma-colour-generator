import React, { useState } from 'react';
import { StepChart } from '../components/charts.jsx';
import { ColorField } from '../components/Controls.jsx';
import { Mark, paint, Segmented } from '../components/ui.jsx';
import { hexOf, oklchCss, parseColor, rgb8 } from '../lib/color.js';
import { fmtLc, fmtRatio, PAIRS, TARGETS, test } from '../lib/contrast.js';

export default function Contrast({ steps, active, onActive, onSelect, selected, target, onTarget }) {
  const [pairId, setPair] = useState('white');
  const [custom, setCustom] = useState(() => parseColor('#161616')) /* Pluto well */;
  const pairs = [...PAIRS, { id: 'custom', label: 'It on ' + hexOf(custom), short: 'On ' + hexOf(custom), rgb: rgb8(custom), on: false }];
  const pair = pairs.find((p) => p.id === pairId) || pairs[0];
  const t = TARGETS[target];
  const results = steps.map((s) => pairs.map((p) => test(s.rgb, p, target)));
  const at = pairs.indexOf(pair);
  const shared = { steps, active, onActive, onSelect, height: 168 };
  const ratioLines = [[t.ratio, (t.aaa ? 'AA ' : 'Pass ') + t.ratio]];
  if (t.aaa) ratioLines.push([t.aaa, 'AAA ' + t.aaa]);

  return (
    <section className="block">
      <header><h2>Contrast</h2><span className="cap">{t.rule}. APCA-W3 0.0.98G. Measured on the sRGB fallback.</span></header>
      <div className="filters">
        <div className="field"><span className="field__l">Used for</span><Segmented label="Used for" value={target} onChange={onTarget} options={Object.entries(TARGETS).map(([k, v]) => [k, v.label])} /></div>
        <div className="field"><span className="field__l">Plot</span><Segmented label="Plot" value={pair.id} onChange={setPair} options={pairs.map((p) => [p.id, p.short])} /></div>
        <div className="field field--w"><span className="field__l">Your own surface</span><ColorField label="Your own surface" value={custom} onChange={setCustom} /></div>
      </div>
      <div className="cols">
        <StepChart {...shared} title={'WCAG 2 ratio, ' + pair.short.toLowerCase()} unit="x:1" values={results.map((r) => r[at].ratio)} domain={[0, 21]} ticks={[1, 7, 14, 21]} thresholds={ratioLines} format={(v) => fmtRatio(v) + ':1'} />
        <StepChart {...shared} title={'APCA, ' + pair.short.toLowerCase()} unit="|Lc|" values={results.map((r) => Math.abs(r[at].lc))} domain={[0, 108]} ticks={[0, 30, 60, 90]} thresholds={[[t.lc, 'Lc ' + t.lc]]} format={(v) => 'Lc ' + fmtLc(v)} />
      </div>
      <div className="scroll-x">
        <table className="table table--data">
          <thead>
            <tr><th rowSpan="2">Step</th><th rowSpan="2">OKLCH | sRGB</th>{pairs.map((p) => <th key={p.id} colSpan="2" className="num">{p.short}</th>)}</tr>
            <tr>{pairs.map((p) => <React.Fragment key={p.id}><th className="num">WCAG 2</th><th className="num">APCA Lc</th></React.Fragment>)}</tr>
          </thead>
          <tbody onMouseLeave={() => onActive(null)}>
            {steps.map((s, i) => (
              <tr key={i} className={selected === i ? 'is-selected' : active === i ? 'is-active' : ''} onMouseEnter={() => onActive(i)} onClick={() => onSelect(i)}>
                <td className="mono">{i + 1}</td>
                <td><span className="pair"><span className="duo duo--s"><span style={{ background: paint(s) }} /><span style={{ background: s.hex }} /></span><span className="mono" title={oklchCss(s.lab)}>{s.hex}</span></span></td>
                {results[i].map((r, k) => (
                  <React.Fragment key={k}>
                    <td className="num"><Mark ok={r.wcagPass}>{fmtRatio(r.ratio)}</Mark><span className="cap">{r.level}</span></td>
                    <td className="num"><Mark ok={r.apcaPass}>{fmtLc(r.lc)}</Mark><span className="cap">{r.tier}</span></td>
                  </React.Fragment>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th colSpan="2">Steps that pass</th>{pairs.map((p, k) => (
              <React.Fragment key={p.id}>
                <td className="num mono">{results.filter((r) => r[k].wcagPass).length}/{steps.length}</td>
                <td className="num mono">{results.filter((r) => r[k].apcaPass).length}/{steps.length}</td>
              </React.Fragment>
            ))}</tr>
          </tfoot>
        </table>
      </div>
      <p className="cap">A negative Lc means light on dark. WCAG 2 is the conformance standard; APCA is the perceptual check and leads in the Flood audit. Meet both where you can.</p>
    </section>
  );
}
