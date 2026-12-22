/**
 * PC-SAFT | The Substances at a Glance: every substance of the topic as one small phase envelope, computed by the
 * model of Pure Substances (pure/model.js) with the published parameters of its case, in four sections by what the
 * molecule carries. Under each plot stand the parameters the model reads, the term beyond spheres and dispersion
 * in its own colour. Nothing to set here; a click on a plot opens the case on Pure Substances.
 *
 * One envelope costs about 0.1 s, so the cards are laid out first and then solved and drawn one per frame: the
 * page is there at once and fills in. A resize redraws from the results that are already in, without solving again.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { TOTAL, TERM_COLOR, domeOf } from '../draw.js';
import { molL, bar } from '../fluid.js';
import { substance } from '../parameters.js';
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

/**
 * The parameters under a plot: m, σ and ε/k, then what the molecule carries beyond them, in the colour that term
 * has in every panel of the topic. The set is the one the case opens with.
 */
function parameterLine(c) {
  const x = substance(c.s.sub, c.s.set);
  const main = [`<i>m</i> = ${fmt(x.m, 3)}`, `<i>σ</i> = ${fmt(x.sigma, 2)} Å`, `<i>ε</i>/<i>k</i> = ${fmt(x.eps, 1)} K`];
  const extra = x.kappa ? [`<i>ε</i><sup>AB</sup>/<i>k</i> = ${fmt(x.epsAB, 0)} K, ${x.scheme ?? '2B'}`, TERM_COLOR.assoc]
    : x.Q ? [`|<i>Q</i>| = ${fmt(x.Q, 2)} DÅ`, TERM_COLOR.quad]
      : x.mu ? [`<i>μ</i> = ${fmt(x.mu, 2)} D`, TERM_COLOR.dip] : null;
  return [...main, extra && `<span style="color:${extra[1]}">${extra[0]}</span>`].filter(Boolean).join(' | ');
}

/**
 * One card: the envelope of the case's own set solid, its other published sets dotted, the critical point as a dot
 * with its temperature and pressure beside it. No state and no temperature line: the card is the substance alone.
 */
function drawMini(cv, R) {
  const all = [R.env, ...R.others.map(o => o.env)].filter(Boolean);
  const x = [0, 1.1 * Math.max(...all.flatMap(e => e.pts.map(q => molL(q.rhoL))))];
  const y = [Math.min(...all.map(e => e.pts[0].T)), 1.14 * Math.max(...all.map(e => e.crit.T))];
  const p = plot(cv, {
    x, y, xlabel: 'density / mol L⁻¹', ylabel: '*T* / K',
    xticks: ticks(x[0], x[1], 3, v => fmt(v, 0)), yticks: ticks(y[0], y[1], 3, v => fmt(v, 0)),
  });
  for (const o of R.others) p.line(...domeOf(o.env), C['ink-300'], CHART.lineThin, [1.5, 3]);
  p.line(...domeOf(R.env), TOTAL, CHART.lineData);
  const c = R.env.crit;
  p.dot(molL(c.rho), c.T, TOTAL);
  p.text(`${fmt(c.T, 0)} K, ${fmt(bar(c.p), 0)} bar`, molL(c.rho), c.T + 0.07 * (y[1] - y[0]), C['ink-700']);
  p.axes();
}

const card = c => `<a class="mini" href="../pure/index.html?case=${c.id}" title="Open this case on Pure Substances"><span class="mini-title">${c.title}</span><canvas data-id="${c.id}"></canvas><span class="mini-desc">${parameterLine(c)}</span></a>`;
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
  if (queue.length) requestAnimationFrame(() => fill(queue));
}
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => fill(SECTIONS.flatMap(([, ids]) => cases(ids))));
window.addEventListener('resize', () => solved.forEach((R, id) => drawMini(canvasOf(id), R)));
