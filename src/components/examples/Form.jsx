import React, { useState } from 'react';
import { Icon } from '../ui.jsx';
import { Pair, useHistory } from './common.jsx';

const between = (lo, hi, text) => (v) => (v.trim() !== '' && Number(v) >= lo && Number(v) <= hi ? null : text);
const FIELDS = [
  { id: 'chain', label: 'Chainage', unit: 'm', check: between(0, 99999, 'Enter 0 m or more.') },
  { id: 'n', label: 'Mannings n', unit: '', check: between(0.01, 0.2, 'Enter 0.010 to 0.200.') },
  { id: 'bank', label: 'Bank level', unit: 'mAOD', check: between(12.4, 20, 'Enter 12.40 (bed) to 20.00 mAOD.') },
  { id: 'step', label: 'Time step', unit: 's', check: between(0.1, 60, 'Enter 0.1 to 60 s.') },
];
const START = { chain: '1240.0', n: '0.035', bank: '14.20', step: '1.0', hand: false };

export default function Form({ title }) {
  const saved = useHistory(START);
  const [draft, setDraft] = useState(START);
  const [errors, setErrors] = useState({});
  const [log, setLog] = useState(null);
  const inUse = (f) => f.id !== 'step' || draft.hand;
  const changed = (f) => draft[f.id] !== saved.now[f.id];
  const dirty = draft.hand !== saved.now.hand || FIELDS.some(changed);
  const bad = FIELDS.some((f) => inUse(f) && errors[f.id]);

  const edit = (f, v) => {
    setDraft({ ...draft, [f.id]: v });
    // An error stays until it is fixed, then goes at once. New errors wait for blur.
    if (errors[f.id]) setErrors({ ...errors, [f.id]: f.check(v) });
  };
  const revert = () => { setDraft(saved.now); setErrors({}); };
  const save = (e) => {
    e.preventDefault();
    const found = Object.fromEntries(FIELDS.filter(inUse).map((f) => [f.id, f.check(draft[f.id])]));
    setErrors(found);
    if (!dirty || Object.values(found).some(Boolean)) return;
    const rows = FIELDS.filter((f) => inUse(f) && changed(f)).map((f) => [f.label, saved.now[f.id] + ' → ' + draft[f.id]]);
    if (draft.hand !== saved.now.hand) rows.push(['Set by hand', draft.hand ? 'off → on' : 'on → off']);
    saved.set(draft);
    setLog({ rows, before: saved.now });
  };
  const undo = () => {
    if (!log) return;
    saved.undo();
    setDraft(log.before);
    setErrors({});
    setLog(null);
  };

  return (
    <Pair title={title} onUndo={undo} say={log ? 'Saved. ' + log.rows.map((r) => r.join(' ')).join(', ') : ''}>
      {(theme) => (
        <form className="ex-form" noValidate onSubmit={save}>
          {FIELDS.map((f) => {
            const id = 'ex-' + theme + '-' + f.id;
            const error = inUse(f) && errors[f.id];
            return (
              <div key={f.id} className="ex-f">
                <label htmlFor={id}>{f.label}{changed(f) && inUse(f) && <i className="ex-mark" title="Not saved"><span className="sr">, not saved</span></i>}</label>
                <span className="ex-i"><input id={id} className="input mono" inputMode="decimal" autoComplete="off" disabled={!inUse(f)} value={draft[f.id]}
                  aria-invalid={!!error} aria-describedby={error ? id + '-e' : undefined} onChange={(e) => edit(f, e.target.value)} onBlur={() => inUse(f) && setErrors({ ...errors, [f.id]: f.check(draft[f.id]) })} />{f.unit && <span className="mono">{f.unit}</span>}</span>
                {error && <span className="ex-err" id={id + '-e'}><Icon name="warning" small />{error}</span>}
              </div>
            );
          })}
          <label className="ex-check"><input type="checkbox" checked={draft.hand} onChange={(e) => setDraft({ ...draft, hand: e.target.checked })} />Set the time step by hand</label>
          <div className="ex-btns">
            <button type="button" className="btn btn--s" disabled={!dirty} onClick={revert}>Revert</button>
            <button type="submit" className="btn btn--s btn--primary" disabled={!dirty || bad}>Save</button>
          </div>
          {log && (
            <div className="ex-log">
              <span className="pv__2">Saved by you, just now</span><button type="button" className="link" onClick={undo}>Undo</button>
              {log.rows.map(([name, v]) => <React.Fragment key={name}><span className="pv__2">{name}</span><span className="mono">{v}</span></React.Fragment>)}
            </div>
          )}
        </form>
      )}
    </Pair>
  );
}
