import React, { useState } from 'react';
import section from '../../icons/units/cross-section-node.svg';
import { Icon } from '../ui.jsx';
import { Pair, rove, Switch, take, useHistory } from './common.jsx';

const TREE = [
  { id: 'Upton_003', sim: true }, { id: 'Upton_002', sim: true },
  { id: 'River sections' }, { id: 'Boundaries' }, { id: 'Initial conditions' },
];
// Positions are percentages of the canvas. Bed levels are invented.
const UNITS = [
  { id: 'M014', x: 34, y: 12, bed: '12.61' }, { id: 'M015', x: 46, y: 30, bed: '12.52' },
  { id: 'M016', x: 62, y: 44, bed: '12.40' }, { id: 'M017', x: 56, y: 62, bed: '12.33' },
];
const LAYERS = [['units', 'Units'], ['links', 'Links'], ['labels', 'Labels']];

export default function Shell({ title }) {
  const [tab, setTab] = useState('Model');
  const [query, setQuery] = useState('');
  const [row, setRow] = useState('Upton_003');
  const [active, setActive] = useState('Upton_003');
  const [shown, setShown] = useState({ units: true, links: true, labels: true });
  const [tool, setTool] = useState('select');
  const [picked, setPicked] = useState(['M016']);
  const [say, setSay] = useState('');
  const added = useHistory([]);
  const units = [...UNITS, ...added.now];
  const selected = picked.filter((id) => units.some((u) => u.id === id));
  const found = TREE.filter((t) => t.id.toLowerCase().includes(query.trim().toLowerCase()));
  const one = selected.length === 1 ? units.find((u) => u.id === selected[0]) : null;

  const pick = (id, e) => {
    const many = e.shiftKey || e.metaKey || e.ctrlKey;
    if (e.altKey) setPicked(selected.filter((x) => x !== id));
    else if (many) setPicked(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    else setPicked([id]);
  };
  const place = (x, y) => {
    const id = 'M' + String(18 + added.now.length).padStart(3, '0');
    added.set([...added.now, { id, x, y, bed: null, unsaved: true }]);
    setPicked([id]);
    setTool('select');
    setSay(id + ' added, not saved');
  };
  const undo = () => {
    if (!added.depth) return;
    added.undo();
    setSay('Added unit removed');
  };
  const onCanvas = (e) => {
    if (e.target !== e.currentTarget) return;
    if (tool !== 'add') { setPicked([]); return; }
    const r = e.currentTarget.getBoundingClientRect();
    place(Math.max(26, Math.min(88, ((e.clientX - r.left) / r.width) * 100)), Math.max(8, Math.min(70, ((e.clientY - r.top) / r.height) * 100)));
  };
  const keys = (e) => {
    const k = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === 'escape') { take(e); if (tool === 'add') setTool('select'); else setPicked([]); }
    if (k === 'v') { take(e); setTool('select'); }
    if (k === 'a') { take(e); setTool('add'); }
    if (k === 'l') { take(e); setShown({ ...shown, labels: !shown.labels }); }
    if (k === 'enter' && e.target === e.currentTarget && tool === 'add') { take(e); place(80, 24 + added.now.length * 12); }
  };

  return (
    <Pair title={title} say={say} onUndo={undo}>
      {(theme) => (
        <>
          <div className="pv__top"><strong>Upton 1D</strong><span className="pv__2">{active || 'No active simulation'}</span><span className="grow" /><span className="pv__3 mono">11:42 GMT</span></div>
          <div className="pv__body">
            <div className="pv__panel">
              <div className="pv__tabs" role="tablist" aria-label="Panel" onKeyDown={(e) => rove(e, '[role=tab]', ['ArrowLeft', 'ArrowRight'])}>
                {['Model', 'Layers'].map((t) => (
                  <button key={t} type="button" role="tab" className="pv__tab" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)} onFocus={() => setTab(t)}>{t}</button>
                ))}
              </div>
              {tab === 'Model' ? (
                <>
                  <span className="ex-search"><Icon name="search" small /><input className="input" aria-label="Search model" placeholder="Search model" value={query} onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Escape' && query) { take(e); setQuery(''); } }} /></span>
                  <div className="ex-tree" onKeyDown={(e) => rove(e, '.pv__row > button:first-child')}>
                    {found.map((t) => (
                      <div key={t.id} className={'pv__row' + (row === t.id ? ' is-sel' : '')}>
                        <button type="button" aria-pressed={row === t.id} onClick={() => setRow(t.id)}><Icon name="layers" /><span className="cut">{t.id}</span></button>
                        {t.sim && <Switch on={active === t.id} label={t.id + ' active'} onChange={(on) => { setActive(on ? t.id : null); setSay(on ? t.id + ' is the active simulation' : 'No active simulation'); }} />}
                      </div>
                    ))}
                    {!found.length && <p className="ex-none">Nothing matches “{query}”. <button type="button" className="link" onClick={() => setQuery('')}>Clear search</button></p>}
                  </div>
                </>
              ) : LAYERS.map(([id, name]) => (
                <label key={id} className="ex-check"><input type="checkbox" checked={shown[id]} onChange={(e) => setShown({ ...shown, [id]: e.target.checked })} />{name}</label>
              ))}
            </div>

            <div className={'pv__canvas' + (tool === 'add' ? ' is-add' : '')} role="group" tabIndex={0} aria-label={'Network canvas, ' + theme + '. V select, A add, L labels, Escape clears'} onClick={onCanvas} onKeyDown={keys}>
              {shown.links && <svg className="ex-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={UNITS.map((u) => u.x + ',' + u.y).join(' ')} /></svg>}
              {shown.units && units.map((u) => (
                <span key={u.id} className="ex-u" style={{ left: u.x + '%', top: u.y + '%' }}>
                  <button type="button" className={u.unsaved ? 'is-unsaved' : ''} aria-label={'River Section ' + u.id + (u.unsaved ? ', not saved' : '')} aria-pressed={selected.includes(u.id)} onClick={(e) => pick(u.id, e)}><img src={section} alt="" width="16" height="16" /></button>
                  {shown.labels && <span className="mono">{u.id}</span>}
                </span>
              ))}
              <div className="pv__tools" role="toolbar" aria-label="Map tools" onKeyDown={(e) => rove(e)}>
                <button type="button" aria-pressed={tool === 'select'} aria-label="Select" data-tip="Select  V" onClick={() => setTool('select')}><Icon name="cursor-select" /></button>
                <button type="button" aria-pressed={tool === 'add'} aria-label="Add a unit" data-tip="Add a unit  A" onClick={() => setTool('add')}><Icon name="add" /></button>
                <button type="button" aria-label="Undo added unit" data-tip="Undo  ⌘Z" disabled={!added.depth} onClick={undo}><Icon name="undo" /></button>
              </div>
              <div className="pv__float">
                {tool === 'add' ? <><strong>Add a unit</strong><span className="pv__2">Click the canvas, or press Enter on it.</span><span className="pv__3">Escape cancels</span></>
                  : one ? <><strong>Section <span className="mono">{one.id}</span></strong><span className="pv__2">Bed <span className="mono">{one.bed ? one.bed + ' mAOD' : 'not set'}</span></span>{one.unsaved ? <span className="ex-dirty">Not saved</span> : <span className="pv__3">Modelled, run 14</span>}</>
                    : <><strong>{selected.length ? selected.length + ' units selected' : 'Nothing selected'}</strong><span className="pv__3">{selected.length ? 'Escape clears' : 'Click a unit. Shift adds more.'}</span></>}
              </div>
            </div>
          </div>
        </>
      )}
    </Pair>
  );
}
