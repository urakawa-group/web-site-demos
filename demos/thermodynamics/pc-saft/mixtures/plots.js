/**
 * The plots of PC-SAFT · Mixtures: the three pair potentials, the p-x-y
 * diagram with its tie line, the fugacity coefficients of the feed over
 * pressure, and the y-x diagram. The numbers come from model.js; nothing is
 * computed here that a case text states.
 */
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { grip } from '../../../../assets/workbench.js';
import { TOTAL, NOW, TWO_PHASE, stateMark } from '../draw.js';
import { SUP } from '../values.js';

/** One colour per component, on every panel and in the table; the cross pair in the colour of the model. */
export const COMP = [C['data-a'], C['data-b']];
export const CROSS = TOTAL;
const GHOST = C['ink-300'];
const lab = (v, d = 2) => String(+v.toFixed(d));
/** Ticks for a range that may be small (methanol and water stay below 1 bar). */
const autoTicks = (a, b) => ticks(a, b, 5, v => lab(v, b - a < 2 ? 2 : b - a < 20 ? 1 : 0));

/**
 * Panel 1: the pair potential of eq 1 for 1-1, 2-2 and the cross pair 1-2: a step of 3ε from 0.88σ to σ, then the
 * well of depth ε. The cross pair takes σ₁₂ = (σ₁ + σ₂)/2 and ε₁₂ = √(ε₁ε₂)(1 − k₁₂); with k₁₂ ≠ 0 the mean
 * itself stays as a dashed line.
 */
export function drawPairs(cv, { comps, cross, names, kij }, sc) {
  const [a, b] = comps, emax = Math.max(a.eps, b.eps), smin = Math.min(a.sigma, b.sigma), smax = Math.max(a.sigma, b.sigma);
  const x = [0.7 * smin, 1.75 * smax], y = [-1.35 * emax, 3.6 * emax];
  const p = plot(cv, { x, y, xlabel: '*r* / Å', ylabel: '*u*(*r*)/*k* / K', xticks: ticks(x[0], x[1], 5, v => v.toFixed(1)), yticks: ticks(y[0], y[1], 5, v => v.toFixed(0)), scale: sc });
  p.hline(0);
  const well = (s, e, col, w, dash = []) => {
    p.line([0.88 * s, 0.88 * s, s, s, 1.5 * s, 1.5 * s, x[1]], [y[1], 3 * e, 3 * e, -e, -e, 0, 0], col, w, dash);
  };
  if (kij !== 0) well(cross.sigma, Math.sqrt(a.eps * b.eps), GHOST, CHART.lineThin, CHART.dash);
  well(a.sigma, a.eps, COMP[0], CHART.lineData);
  well(b.sigma, b.eps, COMP[1], CHART.lineData);
  well(cross.sigma, cross.eps, CROSS, CHART.lineData);
  // the well depths, read off where they are drawn
  const no = [undefined, false], at = 1.04 * smax;
  const rows = [[names[0], a.eps, COMP[0]], [names[1], b.eps, COMP[1]], [`${names[0]}–${names[1]}`, cross.eps, CROSS]].sort((u, v) => v[1] - u[1]);
  rows.forEach(([n, e, col], i) => p.text(`${n}: *ε*/*k* = ${e.toFixed(0)} K`, at, (2.4 - 0.42 * i) * emax, col, 'left', ...no));
  p.axes();
  return p;
}

/** The two-phase region between the bubble and the dew curve of a branch, shaded. */
function shade(p, b) {
  const { ctx, X, Y, inner } = p;
  ctx.save(); ctx.beginPath(); ctx.rect(inner.l, inner.t, inner.r - inner.l, inner.b - inner.t); ctx.clip();
  ctx.fillStyle = TWO_PHASE; ctx.beginPath();
  b.forEach((q, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(q.x), Y(q.p / 1e5)));
  for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(X(b[i].y), Y(b[i].p / 1e5));
  ctx.closePath(); ctx.fill(); ctx.restore();
}

/** The pressure range of panel 2: the curves and p, with room above. */
export function pRange(branches, pBar) {
  const top = Math.max(pBar, ...branches.flat().map(q => q.p / 1e5), 1e-3);
  return [0, Math.min(top * 1.12, 400)];
}

/**
 * Panel 2: the p-x-y diagram at T. The bubble curve (the liquid, x₁) solid, the dew curve (the vapour, y₁) dashed,
 * the region between shaded. The tie line at p in green, the feed z at p as the ring. p is a ruler to drag.
 */
export function drawPxy(cv, { branches, tie, pBar, z, names }, sc) {
  const x = [0, 1], y = pRange(branches, pBar);
  const p = plot(cv, { x, y, xlabel: '*x*_1_, *y*_1_ / –', ylabel: '*p* / bar', xticks: ticks(0, 1, 5, v => lab(v)), yticks: autoTicks(y[0], y[1]), scale: sc });
  for (const b of branches) shade(p, b);
  for (const b of branches) {
    p.line(b.map(q => q.x), b.map(q => q.p / 1e5), TOTAL, CHART.lineData);
    p.line(b.map(q => q.y), b.map(q => q.p / 1e5), TOTAL, CHART.lineData, CHART.dash);
  }
  const no = [undefined, false], dy = 0.05 * (y[1] - y[0]);
  // the mixture critical point where a branch was closed there, otherwise the last step before it
  for (const b of branches) {
    const c = b.find(q => q.crit), top = c ?? (b[0].x > 0 ? b[0] : b[b.length - 1].x < 1 ? b[b.length - 1] : null);
    if (!top || top.p / 1e5 >= y[1]) continue;
    p.dot(top.x, top.p / 1e5, TOTAL, 4);
    p.text(c ? 'critical point' : 'steps end here', Math.min(Math.max(top.x, 0.2), 0.8), top.p / 1e5 + (top.p / 1e5 + 2.4 * dy < y[1] ? 1.2 : -2) * dy, C['ink-500'], 'center', ...no);   // above the dot, or below where the frame is close
  }
  if (!branches.length) p.text('one phase at every composition', 0.5, (y[0] + y[1]) / 2, C['ink-500'], 'center', ...no);
  p.text(`pure ${names[1]}`, 0.02, y[1] - 1.4 * dy, C['ink-500'], 'left', ...no);
  p.text(`pure ${names[0]}`, 0.98, y[1] - 1.4 * dy, C['ink-500'], 'right', ...no);
  p.line([0, 1], [pBar, pBar], NOW, 1.2, [4, 3]);
  if (tie) { p.line([tie.x, tie.y], [pBar, pBar], NOW, 2.5); p.dot(tie.x, pBar, NOW); p.dot(tie.y, pBar, NOW); }
  stateMark(p, z, pBar);
  p.axes();
  grip(p, p.Y(pBar), NOW, 'y');
  p.yRange = y;   // for dragging p
  return p;
}

/**
 * Panel 3: the fugacity coefficients of both components in the feed over pressure, both on log scales, with the
 * ideal gas at 1. Where the feed splits into two phases (between its dew and bubble pressure) the curves are the
 * one-phase feed, which does not exist there: dashed, the range shaded.
 */
export function drawPhi(cv, { curve, pBar, bubble, dew, names, phases }, sc) {
  const all = curve.flatMap(q => q.phi).filter(v => v > 0), lg = Math.log10;
  const lo = Math.floor(lg(Math.min(0.5, ...all))), hi = Math.ceil(lg(Math.max(2, ...all)));
  const x = [-1, lg(300)], y = [lo, hi];
  const pow = k => (k === 0 ? '1' : k === 1 ? '10' : k === 2 ? '100' : k === -1 ? '0.1' : k === -2 ? '0.01' : '10' + String(k).split('').map(c => SUP[c]).join(''));
  const yticks = [], xticks = [[-1, '0.1'], [0, '1'], [1, '10'], [2, '100'], [lg(300), '300']];
  for (let k = lo; k <= hi; k++) yticks.push([k, pow(k)]);
  const p = plot(cv, { x, y, xlabel: '*p* / bar', ylabel: '*φ*_i_ / –', xticks, yticks, scale: sc });
  const split = dew.length || bubble.length ? [dew.length ? Math.min(...dew) / 1e5 : 0.1, bubble.length ? Math.max(...bubble) / 1e5 : 300] : null;
  if (split) p.shadeX(lg(split[0]), lg(split[1]), TWO_PHASE);
  p.hline(0, C['ink-300']);
  p.text('ideal gas', 0.5, 0.04 * (hi - lo), C['ink-500'], 'center', undefined, false);
  const inside = q => split && q.p > split[0] && q.p < split[1];
  for (const i of [0, 1]) {
    // solid outside the two-phase range, dashed inside it
    let run = [], state = null;
    const flush = () => { if (run.length > 1) p.line(run.map(q => lg(q.p)), run.map(q => lg(q.phi[i])), COMP[i], CHART.lineData, state ? CHART.dash : []); };
    for (const q of curve) {
      const s = inside(q);
      if (state !== null && s !== state) { run.push(q); flush(); run = [run.at(-1)]; }
      else run.push(q);
      state = s;
    }
    flush();
  }
  // the names beside the ends of their curves, on the side away from the ideal gas, inside the frame and apart
  const r = hi - lo, ends = curve.length ? [0, 1].map(i => lg(curve.at(-1).phi[i])) : [];
  const at = ends.map(v => Math.min(Math.max(v + (v >= 0 ? 0.05 : -0.09) * r, lo + 0.04 * r), hi - 0.08 * r));
  if (at.length && Math.abs(at[0] - at[1]) < 0.09 * r) { const up = at[0] > at[1] ? 0 : 1; at[up] = at[1 - up] + 0.09 * r; }
  at.forEach((v, i) => p.text(names[i], x[1] - 0.03, v, COMP[i], 'right', undefined, false));
  // the phases at p: their coefficients as dots on the ruler
  for (const ph of phases) for (const i of [0, 1]) if (ph.phi[i] > 0) p.dot(lg(pBar), lg(ph.phi[i]), COMP[i], ph.name === 'liquid' ? CHART.marker : 4);
  p.vline(lg(pBar), NOW, 1.2, [4, 3]);
  p.axes();
  grip(p, p.X(lg(pBar)), NOW);
  p.xRange = x;
  return p;
}

/** Panel 4: the y-x diagram, the vapour over the liquid it is in equilibrium with, along the bubble curve; the tie line at p as the green point. */
export function drawYx(cv, { branches, tie }, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], xlabel: '*x*_1_ / –', ylabel: '*y*_1_ / –', xticks: ticks(0, 1, 5, v => lab(v)), yticks: ticks(0, 1, 5, v => lab(v)), scale: sc });
  p.line([0, 1], [0, 1], C['ink-300'], CHART.lineThin, [2, 3]);
  p.text('*y*_1_ = *x*_1_', 0.66, 0.56, C['ink-500'], 'left', undefined, false);
  for (const b of branches) p.line(b.map(q => q.x), b.map(q => q.y), TOTAL, CHART.lineData);
  if (!branches.length) p.text('one phase at every composition', 0.5, 0.25, C['ink-500'], 'center', undefined, false);
  if (tie) p.dot(tie.x, tie.y, NOW);
  p.axes();
  return p;
}
