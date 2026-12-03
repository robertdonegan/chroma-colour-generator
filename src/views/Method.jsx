import React from 'react';
import { TARGETS } from '../lib/contrast.js';
import { DISTINCT, OPPOSITE } from '../lib/palette.js';

const STEPS = [
  ['Start from the brand P colours', 'Four colours per hue are not enough classes for data, and neighbours are too alike. They become the input colours.', 'build'],
  ['Take the winding path', 'Tints run straight to white and fade out. A Bézier curve through P4, P1, P2, P3 changes hue and temperature on the way, so more steps stay usable.', 'build'],
  ['Even out the lightness', 'Steps are placed by equal OKLCH lightness, so each class looks one step away from the next.', 'build'],
  ['Check neighbours and colour vision', 'Every step is compared with the next one under nine types of colour vision.', 'vision'],
  ['Check contrast', 'WCAG 2 for conformance and APCA for perception, on white, black, light and dark.', 'contrast'],
  ['Count the usable stops', 'Compare how many stops pass before and after, for your palette and every Flood ramp.', 'stops'],
  ['See it on real marks', 'Maps, bars and cells, with a 20% darker stroke to hold the edge of pale steps.', 'use'],
  ['Adjust by eye', 'It is not an exact science. Nudge any step, see what breaks, undo freely.', 'build'],
  ['Mirror between themes', 'A finalised ramp reverses in dark mode, so a stop keeps the same contrast role.', 'flood'],
];

export default function Method({ onMode }) {
  return (
    <section className="block prose">
      <header><h2>Method</h2></header>
      <p>This follows the process in the Jacobs “Creating data vis colour palettes” presentation (December 2022), in one tool and in OKLCH instead of HSL and CIE Lab.</p>
      <ol className="method">
        {STEPS.map(([t, d, mode]) => <li key={t}><div><strong>{t}</strong><p>{d}</p></div><button className="btn btn--s" onClick={() => onMode(mode)}>Open</button></li>)}
      </ol>
      <h3>Targets</h3>
      <table className="table">
        <thead><tr><th>Use</th><th className="num">WCAG 2</th><th className="num">APCA |Lc|</th><th>Rule</th></tr></thead>
        <tbody>
          {Object.values(TARGETS).map((t) => <tr key={t.label}><td>{t.label}</td><td className="num mono">{t.ratio}{t.aaa ? ' AA, ' + t.aaa + ' AAA' : ''}</td><td className="num mono">{t.lc}</td><td>{t.rule}</td></tr>)}
        </tbody>
      </table>
      <p>WCAG 2.0 covers text only. The 3:1 rule for graphics arrived in WCAG 2.1, so it is labelled separately. APCA is not part of any published WCAG version.</p>
      <p>Neighbouring steps pass at OKLab ΔE <span className="mono">{DISTINCT.pass}</span> and fail below <span className="mono">{DISTINCT.warn}</span>, roughly the smallest difference people can see. The outer steps of a diverging palette’s two arms pass at <span className="mono">{OPPOSITE.pass}</span>, the suite’s categorical threshold.</p>
      <h3>OKLCH and the sRGB fallback</h3>
      <p>Each step is generated in OKLCH. If it falls outside the chosen gamut, chroma is reduced while lightness and hue stay put. The sRGB fallback is made the same way, and its shift from the OKLCH value is shown under the palette. All contrast and colour-vision checks use the fallback.</p>
    </section>
  );
}
