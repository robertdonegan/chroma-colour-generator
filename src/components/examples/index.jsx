// Working pieces of suite interface, drawn with the live tokens of each theme.
// Specs and behaviour follow the design skill (components.md and SKILL.md).
import React, { useState } from 'react';
import Dialog from './Dialog.jsx';
import Form from './Form.jsx';
import Hydrograph from './Hydrograph.jsx';
import Picker from './Picker.jsx';
import Shell from './Shell.jsx';
import Table from './Table.jsx';

const EXAMPLES = [
  ['Shell', 'Pick rows and units, switch the active simulation, add a unit, show and hide layers.', Shell],
  ['Network table', 'Sort, select several rows, fold the reach. Point at NO DATA to see why.', Table],
  ['Form controls', 'Fields are checked when you leave them. Orange marks what is not saved.', Form],
  ['Menu, legend and tooltip', 'Search and add a unit. Point at the water, or pick a class to isolate it.', Picker],
  ['Confirm dialog', 'Says what will be lost first, and can be undone after.', Dialog],
  ['Hydrograph', 'Move across the chart or use the arrow keys. Series names show and hide.', Hydrograph],
];

function Example({ title, note, Body }) {
  const [run, setRun] = useState(0);
  return (
    <div className="ramp">
      <header><h3>{title}</h3><span className="cap">{note}</span><span className="grow" /><button type="button" className="btn btn--s" aria-label={'Reset ' + title} onClick={() => setRun(run + 1)}>Reset</button></header>
      <Body key={run} title={title} />
    </div>
  );
}

export default function Examples() {
  return EXAMPLES.map(([title, note, Body]) => <Example key={title} title={title} note={note} Body={Body} />);
}
