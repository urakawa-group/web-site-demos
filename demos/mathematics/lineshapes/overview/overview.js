/**
 * Lineshapes | At a Glance: every case of the three pages as one small plot, in three sections: the shapes, two
 * lines that overlap, and the lines as techniques measure them. Each is computed by the model of its page, so the
 * page is computed, not drawn; a click opens the case there. No settings.
 */
import { initShell } from '../../../../assets/shell.js';
import { CHART } from '../../../../assets/tokens.js';
import { LOOK, miniPlot } from '../draw.js';
import { CASES as SHAPE_CASES, solve as shapeSolve } from '../shapes/model.js';
import { CASES as OVERLAP_CASES, solve as overlapSolve, X_RANGE } from '../overlap/model.js';
import { CASES as PRACTICE_CASES, solve as practiceSolve, TECHNIQUES } from '../practice/model.js';

initShell({ page: 'demos' });

/** A shape at height 1 against the Gaussian of the same height and width. */
function drawShape(cv, c) {
  const R = shapeSolve({ ...structuredClone(c.s), scale: 'height', axis: 'normalised', yscale: 'linear' }), p = miniPlot(cv, [-3, 3], [0, 1.08]);
  p.line(R.us, R.refs.gaussian.near, LOOK.reference, CHART.lineThin, LOOK.gaussianDash);
  p.line(R.us, R.near, LOOK.line, CHART.lineData);
  p.axes();
}
/** Two lines and their sum, with the maxima of the sum. */
function drawOverlap(cv, c) {
  const R = overlapSolve(structuredClone(c.s)), top = 1.08 * Math.max(...R.sum), p = miniPlot(cv, X_RANGE, [0, top]);
  p.line(R.xs, R.A, LOOK.a, CHART.lineThin); p.line(R.xs, R.B, LOOK.b, CHART.lineThin); p.line(R.xs, R.sum, LOOK.sum, CHART.lineData);
  for (const m of R.now.maxima) p.dot(m, R.sum[Math.round((m - X_RANGE[0]) * 100)], LOOK.sum, 3);
  p.axes();
}
/** The measurement and the fit through it. */
function drawPractice(cv, c) {
  const R = practiceSolve(structuredClone(c.s)), T = TECHNIQUES[c.s.technique], top = 1.15 * Math.max(...R.truth);
  const p = miniPlot(cv, T.reversed ? [...T.range].reverse() : T.range, [0, top]);
  p.line(R.xs, R.data, LOOK.data, 1);
  R.fittedParts.forEach((y, j) => p.line(R.xs, y, j ? LOOK.b : LOOK.a, CHART.lineThin));
  p.line(R.xs, R.model, LOOK.sum, CHART.lineData);
  p.axes();
}

const SECTIONS = [
  ['shapes', SHAPE_CASES, '../shapes/index.html', 'The Shapes', drawShape],
  ['overlap', OVERLAP_CASES, '../overlap/index.html', 'When Lines Overlap', drawOverlap],
  ['practice', PRACTICE_CASES, '../practice/index.html', 'In Practice', drawPractice],
];
const blurb = c => c.text.replace(/<[^>]+>/g, '').split(/(?<=\.)\s/)[0];
for (const [id, cases, href, page] of SECTIONS) {
  document.getElementById(id).innerHTML = cases.map(c => `<a class="mini" href="${href}?case=${c.id}" title="Open this case on ${page}"><span class="mini-title">${c.title}</span><canvas data-section="${id}" data-id="${c.id}"></canvas><span class="mini-desc">${blurb(c)}</span></a>`).join('');
}
const all = () => {
  for (const [id, cases, , , drawOne] of SECTIONS) {
    document.querySelectorAll(`canvas[data-section="${id}"]`).forEach(cv => drawOne(cv, cases.find(c => c.id === cv.dataset.id)));
  }
};
(document.fonts ? document.fonts.ready : Promise.resolve()).then(all);
window.addEventListener('resize', all);
