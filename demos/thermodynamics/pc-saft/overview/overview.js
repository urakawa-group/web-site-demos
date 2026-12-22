/**
 * PC-SAFT | The Substances at a Glance: every substance of the topic as the model sees it, in four sections by what
 * the molecule carries. The picture is panel 1 of Pure Substances, the molecule with the parameters the model reads;
 * under it stands what the model makes of them, solved by pure/model.js. Nothing to set here; a click opens the case.
 *
 * Solving one substance costs about 0.1 s, so the cards are laid out first and then solved and drawn one per frame:
 * the page is there at once and fills in. A resize redraws the molecules from the results that are already in.
 */
import { initShell } from '../../../../assets/shell.js';
import { drawMolecule } from '../draw.js';
import { bar, termsOf, TERMS } from '../fluid.js';
import { CASES, solve } from '../pure/model.js';

initShell({ page: 'demos' });

/** The sections of the page: the id of its grid and the cases in it, in the order of the parameter tables. */
const SECTIONS = [
  ['plain', ['argon', 'methane', 'hydrogen']],
  ['quad', ['nitrogen', 'co2']],
  ['assoc', ['water', 'methanol']],
  ['dip', ['acetone', 'dme']],
];
const fmt = (v, d) => v.toFixed(d);

const ALL = termsOf(TERMS.length);
/** A value that must not break over two lines: the symbol, its equals sign, the number and its unit stay together. */
const val = s => `<span class="nb">${s}</span>`;

/** What the model makes of the molecule above it: the critical point and where it boils under one atmosphere. */
function resultLine(R) {
  const c = R.env.crit;
  const parts = [`<i>T</i><sub>c</sub> = ${fmt(c.T, 0)}\u00a0K`, `<i>p</i><sub>c</sub> = ${fmt(bar(c.p), 0)}\u00a0bar`,
    R.env.boil ? `boils at ${fmt(R.env.boil, 0)}\u00a0K` : null].filter(Boolean);
  return parts.map((s, i) => val(i < parts.length - 1 ? `${s} |` : s)).join(' ');
}

/**
 * The picture of a card: the molecule as the model sees it, the same drawing as panel 1 of Pure Substances, with
 * the parameters it reads written into it. No state and no temperature: the card is the substance alone.
 */
const drawMini = (cv, R) => drawMolecule(cv, R.sub, ALL, 1);

const card = c => `<a class="mini" href="../pure/index.html?case=${c.id}" title="Open this case on Pure Substances"><span class="mini-title">${c.title}</span><canvas data-id="${c.id}"></canvas><span class="mini-desc" data-id="${c.id}"></span></a>`;
const cases = ids => ids.map(id => CASES.find(c => c.id === id));
for (const [id, ids] of SECTIONS) document.getElementById(id).innerHTML = cases(ids).map(card).join('');

const solved = new Map(), cache = new Map();
const canvasOf = id => document.querySelector(`canvas[data-id="${id}"]`);
/** Solve and draw one card per frame, so the page stays answerable while the envelopes come in. */
function fill(queue) {
  const c = queue.shift();
  if (!c) return;
  const R = solve(structuredClone(c.s), cache);
  solved.set(c.id, R);
  drawMini(canvasOf(c.id), R);
  document.querySelector(`.mini-desc[data-id="${c.id}"]`).innerHTML = resultLine(R);
  if (queue.length) requestAnimationFrame(() => fill(queue));
}
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => fill(SECTIONS.flatMap(([, ids]) => cases(ids))));
window.addEventListener('resize', () => solved.forEach((R, id) => drawMini(canvasOf(id), R)));
