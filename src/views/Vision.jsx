import React from 'react';
import { Status } from '../components/ui.jsx';
import { hexOf } from '../lib/color.js';
import { DISTINCT, OPPOSITE } from '../lib/palette.js';

export default function Vision({ vision, type, active, onActive, onSelect }) {
  const div = type === 'diverging';
  return (
    <section className="block">
      <header>
        <h2>Colour vision</h2>
        <span className="cap">Neighbours need ΔE {DISTINCT.pass} to read as separate classes{div && '. Opposite arms need ΔE ' + OPPOSITE.pass}.</span>
      </header>
      <div className="scroll-x">
        <table className="table">
          <thead><tr><th>Type</th><th>Palette as seen</th><th className="num">Min neighbour ΔE</th>{div && <th className="num">Opposite arms ΔE</th>}<th>Result</th></tr></thead>
          <tbody onMouseLeave={() => onActive(null)}>
            {vision.map((v) => (
              <tr key={v.id}>
                <th scope="row">{v.label}</th>
                <td className="cmp">
                  <div className="mini-strip mini-strip--tall">
                    {v.labs.map((c, i) => (
                      <span key={i} className={active === i ? 'is-active' : ''} style={{ background: hexOf(c) }} onMouseEnter={() => onActive(i)} onClick={() => onSelect(i)} />
                    ))}
                  </div>
                </td>
                <td className="num mono">{v.min.toFixed(3)}<span className="cap">{v.at + 1} and {v.at + 2}</span></td>
                {div && <td className="num mono">{v.opposite.toFixed(3)}</td>}
                <td><Status result={v.result} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="cap">Simulated in linear sRGB with Machado, Oliveira and Fernandes (2009): severity 0.6 for anomalies, 1.0 for full dichromacy. Simulations are approximations, so still test with people. Never rely on colour alone.</p>
    </section>
  );
}
