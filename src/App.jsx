import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import Boundary from './components/Boundary.jsx';
import Controls from './components/Controls.jsx';
import Hero from './components/Hero.jsx';
import Inspector from './components/Inspector.jsx';
import { copyText, Icon, Segmented } from './components/ui.jsx';
import { makeStep, checkVision, generate } from './lib/palette.js';
import { DEFAULTS, fromHash, sanitize, toHash } from './lib/state.js';
import Build from './views/Build.jsx';
import Contrast from './views/Contrast.jsx';
import Flood from './views/Flood.jsx';
import InUse from './views/InUse.jsx';
import Method from './views/Method.jsx';
import Neutrals from './views/Neutrals.jsx';
import Stops from './views/Stops.jsx';
import Vision from './views/Vision.jsx';

const MODES = [
  ['build', 'Build', 'fill-gradient'],
  ['contrast', 'Contrast', 'invert-selection'],
  ['stops', 'Usable stops', 'analytics'],
  ['vision', 'Colour vision', 'visible'],
  ['use', 'In use', '2d-flood-map-mono'],
  ['flood', 'Flood steps', 'timesteps'],
  ['neutrals', 'Neutrals', 'refh-mono'],
  ['method', 'Method', 'information'],
];

/* ---------- state with undo; rapid edits to one control collapse into one entry ---------- */
const LIMIT = 100;
function reducer(h, a) {
  if (a.type === 'undo' && h.past.length) return { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future], key: null };
  if (a.type === 'redo' && h.future.length) return { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), key: null };
  if (a.type !== 'set') return h;
  const now = sanitize({ ...h.now, ...a.patch });
  if (toHash(now) === toHash(h.now)) return h;
  const merge = a.key && a.key === h.key && a.at - h.at < 800;
  return { past: merge ? h.past : [...h.past, h.now].slice(-LIMIT), now, future: [], key: a.key || null, at: a.at };
}
// A link may name a view, alone ("#view=neutrals") or after a palette.
const viewIn = (hash) => {
  const v = new URLSearchParams(String(hash).replace(/^#/, '')).get('view');
  return MODES.some((m) => m[0] === v) ? v : null;
};
const onlyView = (hash) => !!viewIn(hash) && !new URLSearchParams(String(hash).replace(/^#/, '')).has('a');
const start = () => ({ past: [], now: fromHash(window.location.hash) || DEFAULTS, future: [], key: null, at: 0 });

const theme0 = () => document.documentElement.dataset.theme || 'light';
const mq = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;

/** Drag handle for a docked panel: 180–520px, double-click or Home resets. */
function Handle({ side, width, onWidth }) {
  const set = (w) => onWidth(Math.max(180, Math.min(520, Math.round(w))));
  const down = (e) => {
    const x0 = e.clientX;
    const move = (ev) => set(width + (side === 'left' ? ev.clientX - x0 : x0 - ev.clientX));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    e.preventDefault();
  };
  const key = (e) => {
    const d = { ArrowLeft: -16, ArrowRight: 16 }[e.key];
    if (d) set(width + (side === 'left' ? d : -d));
    if (e.key === 'Home') set(288);
  };
  return <div className={'handle handle--' + side} role="separator" aria-orientation="vertical" aria-label={'Resize ' + side + ' panel'} aria-valuenow={width} aria-valuemin={180} aria-valuemax={520} tabIndex={0} onPointerDown={down} onDoubleClick={() => set(288)} onKeyDown={key} />;
}

export default function App() {
  const [h, dispatch] = useReducer(reducer, null, start);
  const state = h.now;
  const [mode, setMode] = useState(() => viewIn(window.location.hash) || 'build');
  const [selected, setSelected] = useState(0);
  const [floodPick, setFloodPick] = useState(null);
  const [active, setActive] = useState(null);
  const [tab, setTab] = useState('checks');
  const [target, setTarget] = useState('body');
  const [vision, setVision] = useState('normal');
  const [compare, setCompare] = useState('ramp:blue');
  const [theme, setTheme] = useState(theme0);
  const [toast, setToast] = useState(null);
  const [badLink, setBadLink] = useState(() => window.location.hash.length > 2 && !fromHash(window.location.hash) && !onlyView(window.location.hash));
  const [left, setLeft] = useState(() => !mq('(max-width: 1023px)'));
  const [right, setRight] = useState(() => !mq('(max-width: 1279px)'));
  const [lw, setLw] = useState(288);
  const [rw, setRw] = useState(288);
  const canvas = useRef(null);

  const update = useCallback((patch, key) => {
    setBadLink(false);
    dispatch({ type: 'set', patch, key, at: Date.now() });
  }, []);
  const result = useMemo(() => generate(state), [state]);
  const { steps, fellBack } = result;
  const seen = useMemo(() => checkVision(steps, state.type), [steps, state.type]);
  const sel = Math.min(selected, steps.length - 1);
  const act = active != null && active < steps.length ? active : null;
  const floodSel = useMemo(
    () => (['flood', 'stops', 'neutrals'].includes(mode) && floodPick ? { ...makeStep(floodPick.lab, 'srgb', -1), name: floodPick.name } : null),
    [mode, floodPick]
  );

  const go = useCallback((m) => {
    setMode(m);
    setActive(null);
    canvas.current?.scrollTo?.(0, 0);
    if (mq('(max-width: 1023px)')) { setLeft(false); setRight(false); }
  }, []);
  const select = useCallback((i) => { setSelected(i); setFloodPick(null); setTab('step'); }, []);
  const copy = useCallback(async (text) => setToast((await copyText(text)) ? 'Copied' : 'The browser blocked copying. Select the text instead.'), []);

  // Browsers throttle history writes and some throw past the limit, so write once things settle.
  useEffect(() => {
    const t = setTimeout(() => {
      try { window.history.replaceState(null, '', toHash(state) + (mode === 'build' ? '' : '&view=' + mode)); } catch { /* the link is a convenience */ }
    }, 300);
    return () => clearTimeout(t);
  }, [state, mode]);

  useEffect(() => {
    const onHash = () => {
      const next = fromHash(window.location.hash);
      const view = viewIn(window.location.hash);
      setBadLink(!next && !view && window.location.hash.length > 2);
      if (next) update(next);
      if (view) setMode(view);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [update]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  // Saved only when chosen, so the light default stays a default.
  const chooseTheme = (t) => {
    setTheme(t);
    try { localStorage.setItem('flood-colour-theme', t); } catch { /* private mode */ }
  };

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = e.target.closest?.('input:not([type=range]):not([type=checkbox]), select, textarea');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
      } else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && MODES[Number(e.key) - 1]) {
        go(MODES[Number(e.key) - 1][0]);
      } else if (e.key === 'Escape' && mq('(max-width: 1279px)')) {
        setRight(false);
        if (mq('(max-width: 1023px)')) setLeft(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const share = () => copy(window.location.href.split('#')[0] + toHash(state));
  const shared = { steps, active: act, onActive: setActive, onSelect: select };
  const views = {
    build: () => <Build {...shared} state={state} result={result} update={update} compare={compare} onCompare={setCompare} />,
    contrast: () => <Contrast {...shared} selected={sel} target={target} onTarget={setTarget} />,
    stops: () => <Stops state={state} result={result} picked={floodPick?.name} onPick={(s) => { setFloodPick(s); setTab('step'); }} onSelect={select} />,
    vision: () => <Vision vision={seen} type={state.type} active={act} onActive={setActive} onSelect={select} />,
    use: () => <InUse steps={steps} type={state.type} vision={vision} />,
    flood: () => <Flood target={target} onTarget={setTarget} picked={floodPick?.name} onPick={(s) => { setFloodPick(s); setTab('step'); }} onOpen={(p) => { update(p); setFloodPick(null); setSelected(0); go('build'); }} />,
    neutrals: () => <Neutrals picked={floodPick?.name} onPick={(s) => { setFloodPick(s); setTab('step'); }} onOpen={(p) => { update(p); setFloodPick(null); setSelected(0); go('build'); }} />,
    method: () => <Method onMode={go} />,
  };
  const modeName = MODES.find((m) => m[0] === mode)[1];
  const key = toHash(state) + mode;

  return (
    <div className="shell" style={{ '--lw': left ? lw + 'px' : '0px', '--rw': right ? rw + 'px' : '0px', '--lw-open': lw + 'px', '--rw-open': rw + 'px' }}>
      <header className="top">
        <button className="top__mark" title="Colour generator" aria-label="Colour generator, go to Build" onClick={() => go('build')}><Icon name="color-lens" /></button>
        <span className="top__crumb"><span>Flood Intelligence</span><span aria-hidden="true">›</span><strong>Colour generator</strong></span>
        <button className="ib" title="Show or hide the inputs panel" aria-label="Inputs panel" aria-expanded={left} onClick={() => setLeft(!left)}><Icon name="settings-outline" /></button>
        <span className="grow" />
        <button className="ib" title="Undo (⌘Z)" aria-label="Undo" disabled={!h.past.length} onClick={() => dispatch({ type: 'undo' })}><Icon name="undo" /></button>
        <button className="ib" title="Redo (⇧⌘Z)" aria-label="Redo" disabled={!h.future.length} onClick={() => dispatch({ type: 'redo' })}><Icon name="redo" /></button>
        <button className="btn" onClick={share}><Icon name="share" /><span className="hide-s">Copy link</span></button>
        <Segmented label="Theme" value={theme} onChange={chooseTheme} options={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]} />
        <button className="ib" title="Show or hide the details panel" aria-label="Details panel" aria-expanded={right} onClick={() => setRight(!right)}><Icon name="datatable" /></button>
      </header>

      <nav className="rail" aria-label="Views">
        {MODES.map(([id, label, icon], i) => (
          <button key={id} className="rail__b" aria-label={label} aria-current={mode === id ? 'page' : undefined} data-tip={label + '  ' + (i + 1)} onClick={() => go(id)}><Icon name={icon} /></button>
        ))}
      </nav>

      {left && (
        <aside className="panel panel--left" aria-label="Inputs">
          <Boundary name="The inputs" resetKey={key}><Controls state={state} update={update} fellBack={fellBack} /></Boundary>
          <Handle side="left" width={lw} onWidth={setLw} />
        </aside>
      )}

      <main className="canvas" ref={canvas} aria-label={modeName}>
        {badLink && <p className="notice notice--warn" role="alert"><Icon name="warning" small /><span>That link has no readable palette, so it was ignored.</span><button className="link" onClick={() => setBadLink(false)}>Dismiss</button></p>}
        {mode !== 'method' && mode !== 'neutrals' && (
          <Boundary name="The palette" resetKey={key}>
            <Hero {...shared} state={state} selected={floodSel ? null : sel} vision={vision} onVision={setVision} />
          </Boundary>
        )}
        <Boundary name={modeName} resetKey={key}>{React.createElement(React.Fragment, { key: mode }, views[mode]())}</Boundary>
      </main>

      {right && (
        <aside className="panel panel--right" aria-label="Details">
          <Boundary name="The details" resetKey={key + tab}>
            <Inspector tab={tab} onTab={setTab} steps={steps} selected={sel} floodSel={floodSel} state={state} update={update} vision={seen} onMode={go} onCopy={copy} />
          </Boundary>
          <Handle side="right" width={rw} onWidth={setRw} />
        </aside>
      )}

      <footer className="foot">
        <span className="mono">{mq('(color-gamut: p3)') ? 'This screen shows Display P3' : 'This screen is sRGB: the browser clips OKLCH swatches that are beyond it'}</span>
        <span className="grow" />
        <span className="hide-s"><kbd>←</kbd> <kbd>→</kbd> step, <kbd>1</kbd>–<kbd>8</kbd> view, <kbd>⌘Z</kbd> undo</span>
      </footer>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
