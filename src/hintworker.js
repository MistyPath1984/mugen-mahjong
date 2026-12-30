import { findLine, deadly } from './hint.js';
onmessage = ({ data: { id, g, goal, answer, known, ms } }) => {
postMessage({ id, line: null, bad: deadly(g, goal) });
if (!known) postMessage({ id, line: findLine(g, goal, answer, ms) });
};
