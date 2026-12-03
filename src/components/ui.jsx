import React from 'react';
import { p3Css } from '../lib/color.js';

/* ---------- Flood Icons (mono, 16×16), vendored from robertdonegan/Flood-Icons ---------- */
const files = import.meta.glob('../icons/*.svg', { query: '?raw', import: 'default', eager: true });
const ICONS = Object.fromEntries(
  Object.entries(files).map(([path, svg]) => [
    path.match(/([^/]+)\.svg$/)[1],
    svg.replace(/(fill|stroke)="(?:black|#000(?:000)?)"/gi, '$1="currentColor"'),
  ])
);
export const Icon = ({ name, small }) => (
  <span className={small ? 'icon icon--12' : 'icon'} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />
);

export function Segmented({ label, value, options, onChange, full }) {
  return (
    <div className={full ? 'seg seg--full' : 'seg'} role="group" aria-label={label}>
      {options.map(([v, text, title]) => (
        <button key={v} type="button" className="seg__b" aria-pressed={v === value} title={title} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export function Select({ value, onChange, options, ...rest }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

const STATUS = { pass: ['check', 'Pass'], warn: ['warning', 'Close'], fail: ['cancel', 'Fail'] };
export const Status = ({ result, text }) => (
  <span className={'st st--' + result}><Icon name={STATUS[result][0]} small />{text ?? STATUS[result][1]}</span>
);

/** Compact mark and value for table cells. The word is there for screen readers. */
export const Mark = ({ ok, children }) => (
  <span className={ok ? 'st st--pass' : 'st st--fail'}>
    <Icon name={ok ? 'check' : 'cancel'} small />
    <span className="sr">{ok ? 'Pass' : 'Fail'}</span>
    <span className="st__v">{children}</span>
  </span>
);

/* ---------- colour → CSS ---------- */
const canP3 = typeof CSS !== 'undefined' && !!CSS.supports?.('color', 'color(display-p3 0 0 0)');

/** Wide value where the browser and the colour need it, otherwise the exact sRGB hex. */
export const paint = (step) => (step.isWide && canP3 ? p3Css(step.lab) : step.hex);

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard permission, or an insecure origin: fall back to a selection copy.
    const t = document.createElement('textarea');
    t.value = text;
    t.className = 'sr';
    document.body.append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}
