/**
 * N₂ Physisorption · Types and Loops at a Glance: every isotherm type and hysteresis loop of the IUPAC
 * classification as one small plot, each computed from the stored material the workbench page uses for that
 * case (material.js). Nothing to set here; a click on a plot opens the case on From Pores to Isotherm.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { plot } from '../../../../assets/plot.js';
import { MATERIALS, simulate } from '../material.js';
import { STP_TO_LIQ } from '../sorption.js';

initShell({ page: 'demos' });

/** [case of the workbench page, name, what the solid is]; the six types first, then the five loops. */
const TYPES = [
  ['microNarrow', 'I(a)', 'narrow micropores'], ['microWide', 'I(b)', 'wider micropores'], ['flat', 'II', 'non-porous, strong surface'], ['weak', 'III', 'non-porous, weak surface'],
  ['h1', 'IV(a)', 'mesopores, with a loop'], ['narrow', 'IV(b)', 'narrow mesopores, no loop'], ['weakPores', 'V', 'mesopores, weak surface'], ['layers', 'VI', 'layer by layer'],
];
const LOOPS = [
  ['h1', 'H1', 'uniform open cylinders'], ['h2a', 'H2(a)', 'cavitation behind narrow necks'], ['blocking', 'H2(b)', 'blocking by wider necks'],
  ['h3', 'H3', 'no plateau: plates, wide pores'], ['h4', 'H4', 'micropores with some mesopores'], ['h5', 'H5', 'open and blocked pores'],
];

function draw(cv, id) {
  const S = simulate(MATERIALS[id]), gas = ys => ys.map(v => v / STP_TO_LIQ), ads = gas(S.ads), des = gas(S.des), top = 1.08 * Math.max(...ads, ...des);
  const p = plot(cv, { x: [0, 1], y: [0, top], xlabel: '*p*/*p*°', ylabel: '*n*', xticks: [[0, '0'], [1, '1']], yticks: [[0, '0']] });
  p.line(S.x, des, C['ink-500'], CHART.lineThin, CHART.dash);
  p.line(S.x, ads, C['ink-900'], CHART.lineData);
  p.axes();
}
const tile = ([id, name, what], word) => `<a class="mini" href="../isotherm/index.html?case=${id}" title="Open this case on From Pores to Isotherm"><span class="mini-title">${word} ${name}</span><canvas data-id="${id}"></canvas><span class="mini-desc">${what}</span></a>`;
document.getElementById('types').innerHTML = TYPES.map(t => tile(t, 'Type')).join('');
document.getElementById('loops').innerHTML = LOOPS.map(t => tile(t, 'Loop')).join('');
const all = () => document.querySelectorAll('.mini canvas').forEach(cv => draw(cv, cv.dataset.id));
all();
window.addEventListener('resize', all);
