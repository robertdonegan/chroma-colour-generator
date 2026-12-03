// The finalised Flood colour steps, read from the design skill's own tokens.css.
// Nothing is retyped here: replace src/styles/tokens.css and every view follows.
import css from '../styles/tokens.css?raw';
import { parseFlood } from './flood-parse.js';

export const FLOOD = parseFlood(css);
