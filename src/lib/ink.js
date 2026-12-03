import { apca, wcag } from './contrast.js';

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

/** Class name for text inside a swatch. One ink alone meets WCAG AA: use it. Both do: APCA decides. */
export function inkFor(rgb) {
  if (wcag(WHITE, rgb) < 4.5) return 'on-light';
  if (wcag(BLACK, rgb) < 4.5) return 'on-dark';
  return Math.abs(apca(WHITE, rgb)) >= Math.abs(apca(BLACK, rgb)) ? 'on-dark' : 'on-light';
}
