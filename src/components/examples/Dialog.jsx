import React, { useLayoutEffect, useRef, useState } from 'react';
import { Pair, take } from './common.jsx';

const EDITS = [['M016', '0.040', '0.035'], ['M018', '0.042', '0.035']];

// Contained in its frame, so unlike a real modal it does not trap Tab: the page around it must stay reachable.
export default function Dialog({ title }) {
  const [open, setOpen] = useState(true);
  const [reverted, setReverted] = useState(false);
  const opener = useRef({});
  const cancel = useRef({});
  const undoer = useRef({});
  const move = useRef(null);
  useLayoutEffect(() => { move.current?.()?.focus(); move.current = null; });

  const show = (theme) => { setOpen(true); move.current = () => cancel.current[theme]; };
  const close = (theme) => { setOpen(false); move.current = () => opener.current[theme]; };
  const confirm = (theme) => { setReverted(true); setOpen(false); move.current = () => undoer.current[theme]; };
  const undo = () => setReverted(false);

  return (
    <Pair title={title} className="ex-stage" onUndo={undo} say={reverted ? 'Two units reverted to the start of run 14' : ''}>
      {(theme) => (
        <>
          <div className="ex-under" inert={open ? '' : undefined}>
            <strong>Edits since run 14</strong>
            {reverted ? (
              <p className="pv__2">None. Reverted by you, just now. <button type="button" ref={(el) => { undoer.current[theme] = el; }} className="link" onClick={() => { undo(); move.current = () => opener.current[theme]; }}>Undo</button></p>
            ) : (
              <dl className="ex-diff ex-diff--flat mono">{EDITS.map(([id, now, was]) => <React.Fragment key={id}><dt><i className="ex-mark" />{id} n</dt><dd>{was} → {now}</dd></React.Fragment>)}</dl>
            )}
            <button type="button" ref={(el) => { opener.current[theme] = el; }} className="btn btn--s" disabled={reverted} onClick={() => show(theme)}>Revert to start…</button>
          </div>
          {open && (
            <div className="ex-scrim" onClick={(e) => e.target === e.currentTarget && close(theme)}>
              <div className="ex-dlg" role="dialog" aria-labelledby={'ex-dlg-' + theme} onKeyDown={(e) => { if (e.key === 'Escape') { take(e); close(theme); } }}>
                <strong id={'ex-dlg-' + theme}>Revert to start of run 14</strong>
                <p>Two units lose their edits. The run results stay.</p>
                <dl className="ex-diff mono">{EDITS.map(([id, now, was]) => <React.Fragment key={id}><dt>{id} n</dt><dd>{now} → {was}</dd></React.Fragment>)}</dl>
                <div className="ex-btns ex-btns--end">
                  <button type="button" ref={(el) => { cancel.current[theme] = el; }} className="btn" onClick={() => close(theme)}>Cancel</button>
                  <button type="button" className="btn ex-danger" onClick={() => confirm(theme)}>Revert to start</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </Pair>
  );
}
