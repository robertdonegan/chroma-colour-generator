// Shared plumbing for the interface examples. Each example keeps one state and draws it twice,
// so using the dark one moves the light one too and the two can be compared in any state.
import React, { useReducer } from 'react';

const isUndo = (e) => (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z';

export function Pair({ title, className = '', say = '', onUndo, children }) {
  const key = (e) => {
    // ⌘Z inside an example undoes the example, not the palette. Text fields keep their own undo.
    if (onUndo && isUndo(e) && !e.target.closest('input')) {
      e.preventDefault();
      e.stopPropagation();
      onUndo();
    }
  };
  return (
    <>
      <div className="cols cols--ex">
        {['dark', 'light'].map((theme) => (
          <figure key={theme} className="pv" data-theme={theme} aria-label={title + ', ' + theme} onKeyDown={key}>
            <figcaption>{theme === 'dark' ? 'Dark' : 'Light'}</figcaption>
            <div className={'pv__in ' + className}>{children(theme)}</div>
          </figure>
        ))}
      </div>
      <p className="sr" role="status">{say}</p>
    </>
  );
}

/** State with undo. set() takes a value or an updater. */
export function useHistory(first) {
  const [h, dispatch] = useReducer((s, a) => {
    if (a.undo) return s.past.length ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1] } : s;
    const now = typeof a.next === 'function' ? a.next(s.now) : a.next;
    return now === s.now ? s : { past: [...s.past, s.now].slice(-50), now };
  }, { past: [], now: first });
  return { now: h.now, depth: h.past.length, set: (next) => dispatch({ next }), undo: () => dispatch({ undo: true }) };
}

/** Arrow keys, Home and End move focus between the matching items inside the element. */
export function rove(e, selector = 'button:not(:disabled)', [back, on] = ['ArrowUp', 'ArrowDown']) {
  const list = [...e.currentTarget.querySelectorAll(selector)];
  const at = list.indexOf(e.target.closest(selector));
  const to = { [back]: at - 1, [on]: at + 1, Home: 0, End: list.length - 1 }[e.key];
  if (at < 0 || to == null) return;
  e.preventDefault();
  list[(to + list.length) % list.length].focus();
}

/** Handles a key here and keeps it from the app's own shortcuts. */
export const take = (e) => {
  e.preventDefault();
  e.stopPropagation();
};

export const Switch = ({ on, label, onChange }) => (
  <button type="button" role="switch" className="ex-sw" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />
);
