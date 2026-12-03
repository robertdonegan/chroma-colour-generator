import React, { useMemo, useRef } from 'react';
import { hexOf, toLch } from '../lib/color.js';
import { simulate, VISION } from '../lib/cvd.js';
import { inkFor } from '../lib/ink.js';
import { paint, Select } from './ui.jsx';

/** The finished palette: OKLCH on top, its sRGB fallback underneath, meeting edge to edge. */
export default function Hero({ steps, state, selected, onSelect, active, onActive, vision, onVision }) {
  const refs = useRef([]);
  const wide = steps.filter((s) => s.isWide).length;
  const sim = useMemo(() => (vision === 'normal' ? null : steps.map((s) => hexOf(simulate(s.fallback, vision)))), [steps, vision]);
  const dense = steps.length > 12;

  const key = (e, i) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: steps.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    const n = Math.max(0, Math.min(steps.length - 1, to));
    onSelect(n);
    refs.current[n]?.focus();
  };

  return (
    <section className="hero" aria-label="Current palette">
      <header>
        <h1>{state.type === 'diverging' ? 'Diverging palette' : 'Sequential palette'}</h1>
        <span className="cap mono">{steps.length} steps, {wide ? wide + ' beyond sRGB' : 'all inside sRGB'}</span>
        <span className="grow" />
        <label className="inline">Simulate <Select value={vision} onChange={onVision} options={VISION.map((v) => [v.id, v.label])} /></label>
      </header>
      <div className="hero__grid" onMouseLeave={() => onActive(null)}>
        <div className="hero__lab"><span>OKLCH</span><span>sRGB</span></div>
        <div className={dense ? 'strip strip--dense' : 'strip'} role="listbox" aria-label="Steps" aria-orientation="horizontal">
          {steps.map((s, i) => {
            const [L, C, H] = toLch(s.lab);
            return (
              <button key={i} ref={(el) => { refs.current[i] = el; }} role="option" aria-selected={selected === i}
                tabIndex={i === (selected ?? 0) ? 0 : -1}
                className={'sw ' + inkFor(s.rgb) + (active === i ? ' is-active' : '')}
                aria-label={'Step ' + (i + 1) + ', ' + s.hex + (s.edited ? ', edited' : '') + (s.isWide ? ', beyond sRGB' : '')}
                onClick={() => onSelect(i)} onMouseEnter={() => onActive(i)} onKeyDown={(e) => key(e, i)}>
                <span className="sw__ok" style={{ background: sim ? sim[i] : paint(s) }}>
                  <span className="sw__n">{i + 1}{s.edited && <i className="edited" title="Edited by hand" />}</span>
                  {!dense && <span className="sw__v">{(L * 100).toFixed(1)}%<br />{C.toFixed(3)}<br />{Number.isNaN(H) ? '–' : H.toFixed(0) + '°'}</span>}
                </span>
                <span className="sw__rgb" style={{ background: sim ? sim[i] : s.hex }}>
                  {!dense && <span className="sw__v">{s.hex}</span>}
                </span>
              </button>
            );
          })}
        </div>
        <div className="hero__shift-l cap" title="Colour difference (OKLab ΔE) between the OKLCH value and its sRGB fallback">Shift ΔE</div>
        <div className="shift">
          {steps.map((s) => <span key={s.index} className="mono">{s.isWide ? (dense ? s.shift.toFixed(2).slice(1) : s.shift.toFixed(3)) : '0'}</span>)}
        </div>
      </div>
    </section>
  );
}
