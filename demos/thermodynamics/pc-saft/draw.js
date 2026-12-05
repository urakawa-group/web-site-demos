/**
 * Drawing for the PC-SAFT pages: the molecule as the model sees it, the pair
 * potential of a segment, the terms over density, the phase envelope and an
 * isotherm. The numbers come from fluid.js; nothing is computed here that a
 * case text states.
 */
import { C, CHART } from '../../../assets/tokens.js';
import { plot, ticks, rgba, richText } from '../../../assets/plot.js';
import { grip } from '../../../assets/workbench.js';
import { TERMS, molL, bar } from './fluid.js';
import { diameter } from './pcsaft.js';

/** One colour per term of the model, the same in every panel and on both pages. */
export const TERM_COLOR = { hs: C['data-static'], chain: C['data-b'], disp: C['data-e'], assoc: C['data-a'], quad: C['data-c'] };
export const TOTAL = C['ink-900'];
export const NOW = C['data-highlight'];   // the state at the chosen temperature
const SEG_FILL = rgba(C['ink-300'], 0.45), BACK_SEG = rgba(C['ink-300'], 0.28), SEG_EDGE = C['ink-700'];
const fmt = (v, d = 2) => (+v).toFixed(d);

/**
 * Panel "The Molecule": m segments of diameter σ, the last one cut where m is not whole; with dispersion a halo
 * round the chain, with hydrogen bonds a donor and an acceptor site, with a quadrupole its three charges. The scale
 * is fixed (px per Å from the width), so σ and m can be compared between cases.
 */
export function drawMolecule(cv, sub, terms, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc });
  const { ctx, W, H } = p;
  const whole = Math.floor(sub.m + 1e-9), part = sub.m - whole, n = whole + (part > 0.02 ? 1 : 0) || 1;
  // one scale for all cases, shrunk only when a long chain of big segments would not fit
  const pxA = Math.min(W / 13, H / 11, 0.8 * W / ((n + 0.9) * sub.sigma)), r = sub.sigma * pxA / 2;
  // tangent segments along a gentle zigzag, centred in the panel
  const step = 2 * r, tilt = 0.35 * r, len = (n - 1) * step;
  const cx = Math.max(W * 0.5, Math.min(W * 0.62, W - len / 2 - 1.6 * r));
  const centres = Array.from({ length: n }, (_, i) => [cx - len / 2 + i * step, H * 0.58 + (i % 2 ? tilt : -tilt) * (n > 1 ? 1 : 0)]);
  const lastPart = part > 0.02 || sub.m < 1;
  const circle = ([x, y], rad) => { ctx.beginPath(); ctx.arc(x, y, rad, 0, 2 * Math.PI); };
  ctx.lineWidth = 1.5 * sc;
  if (terms.disp && sub.eps > 0) {
    // the halo: enlarged segments, stroked dashed and then filled, so only the outer edge of the union shows
    const halo = r + 0.42 * r;
    ctx.strokeStyle = TERM_COLOR.disp; ctx.setLineDash([5 * sc, 4 * sc]);
    for (const c of centres) { circle(c, halo); ctx.stroke(); }
    ctx.setLineDash([]); ctx.fillStyle = '#ffffff';
    for (const c of centres) { circle(c, halo - 1.5 * sc); ctx.fill(); }
    ctx.fillStyle = rgba(TERM_COLOR.disp, 0.22);
    for (const c of centres) { circle(c, halo - 1.5 * sc); ctx.fill(); }
  }
  centres.forEach((c, i) => {
    const cut = lastPart && i === n - 1;
    ctx.fillStyle = cut ? rgba(C['ink-300'], 0.2) : SEG_FILL; circle(c, r); ctx.fill();
    ctx.strokeStyle = SEG_EDGE; ctx.setLineDash(cut ? [4 * sc, 3 * sc] : []); circle(c, r); ctx.stroke(); ctx.setLineDash([]);
  });
  const end = centres[n - 1], dot = (x, y, col, rad = 0.2 * r) => { ctx.fillStyle = col; circle([x, y], rad); ctx.fill(); ctx.strokeStyle = SEG_EDGE; ctx.lineWidth = sc; ctx.stroke(); };
  if (terms.assoc && sub.kappa > 0) {
    dot(end[0] + r * Math.cos(-0.9), end[1] + r * Math.sin(-0.9), C['data-b']);
    dot(end[0] + r * Math.cos(0.9), end[1] + r * Math.sin(0.9), C['data-a']);
  }
  if (terms.quad && sub.Q > 0) {
    const a = centres[0], mid = [(a[0] + end[0]) / 2, (a[1] + end[1]) / 2];
    for (const [x, y] of [[a[0] - 0.55 * r, a[1]], mid, [end[0] + 0.55 * r, end[1]]]) dot(x, y, C['data-c'], 0.14 * r);
  }
  // labels: σ under the first segment, then one line per term that is on
  ctx.strokeStyle = C['ink-500']; ctx.lineWidth = sc;
  const yb = Math.min(H * 0.58 + r + tilt + 0.55 * r, H - 28 * sc), x0 = centres[0][0] - r, x1 = centres[0][0] + r;
  ctx.beginPath(); ctx.moveTo(x0, yb); ctx.lineTo(x1, yb); ctx.moveTo(x0, yb - 4 * sc); ctx.lineTo(x0, yb + 4 * sc); ctx.moveTo(x1, yb - 4 * sc); ctx.lineTo(x1, yb + 4 * sc); ctx.stroke();
  p.text(`*σ* = ${fmt(sub.sigma)} Å`, (x0 + x1) / 2 / W, 1 - (yb + 18 * sc) / H, C['ink-700']);
  const lines = [[`*m* = ${fmt(sub.m, 3)} segments`, C['ink-700']]];
  if (terms.disp) lines.push([`*ε*/*k* = ${fmt(sub.eps, 1)} K`, TERM_COLOR.disp]);
  if (terms.assoc && sub.kappa > 0) lines.push([`*κ*^AB^ = ${fmt(sub.kappa, 4)}, *ε*^AB^/*k* = ${fmt(sub.epsAB, 0)} K`, TERM_COLOR.assoc]);
  if (terms.quad && sub.Q > 0) lines.push([`|*Q*| = ${fmt(sub.Q, 2)} DÅ`, TERM_COLOR.quad]);
  lines.forEach(([s, col], i) => p.text(s, 0.03, 0.93 - i * 0.085, col, 'left'));
  return p;
}

/**
 * Panel "Pair Potential": u(r)/k of two segments (Gross and Sadowski 2001, eq 1), and the temperature-dependent
 * diameter d(T) (eq 3) that replaces the soft step by a hard wall. The width λσ of the well is not a parameter of
 * PC-SAFT, so the well is drawn fading out.
 */
export function drawPotential(cv, sub, T, terms, sc) {
  const s = sub.sigma, e = sub.eps, d = diameter(sub, T);
  const x = [0.5 * s, 2 * s], y = [-1.6 * e, 4 * e];
  const p = plot(cv, { x, y, xlabel: '*r* / Å', ylabel: '*u*(*r*)/*k* / K', xticks: ticks(x[0], x[1], 5, v => v.toFixed(1)), yticks: ticks(y[0], y[1], 5, v => v.toFixed(0)), scale: sc });
  const wall = 0.88 * s, { ctx, X, Y, inner } = p;
  // the background as in panel 1: grey where a segment is, sky blue where its dispersion reaches
  p.shadeX(x[0], wall, BACK_SEG);
  p.shadeX(wall, s, rgba(C['ink-300'], 0.12));
  if (terms.disp) {
    const g = ctx.createLinearGradient(X(s), 0, X(1.6 * s), 0);
    g.addColorStop(0, rgba(TERM_COLOR.disp, 0.22)); g.addColorStop(0.55, rgba(TERM_COLOR.disp, 0.22)); g.addColorStop(1, rgba(TERM_COLOR.disp, 0));
    ctx.fillStyle = g; ctx.fillRect(X(s), inner.t, X(1.6 * s) - X(s), inner.b - inner.t);
  }
  p.text('segment', (x[0] + wall) / 2, 1.5 * e, C['ink-700'], 'center', undefined, false);
  if (terms.disp) p.text('attraction', 1.3 * s, -0.5 * e, TERM_COLOR.disp, 'center', undefined, false);
  p.hline(0);
  // the hard core and the soft step of eq 1
  p.line([wall, wall, s, s], [y[1], 3 * e, 3 * e, terms.disp ? -e : 0], TOTAL, CHART.lineData);
  if (terms.disp) {
    // the well: solid to 1.25σ, then dashed, then gone; its end λσ is not fixed
    p.line([s, 1.25 * s], [-e, -e], TERM_COLOR.disp, CHART.lineData);
    p.line([1.25 * s, 1.6 * s], [-e, -e], TERM_COLOR.disp, CHART.lineData, CHART.dash);
    p.text('−*ε*, to *λσ*', 1.45 * s, -1.3 * e, TERM_COLOR.disp);
  } else p.line([s, x[1]], [0, 0], TOTAL, CHART.lineData);
  p.vline(d, NOW, 1.5, [4, 3]);
  p.text(`*d*(*T*) = ${fmt(d, 3)} Å`, 1.08 * s, 1.2 * e, NOW, 'left');
  p.text('3*ε*', 1.05 * s, 3 * e, C['ink-700'], 'left');
  p.axes();
  return p;
}

/** Panel "Terms over Density": ã (or its share of Z) of every term that is on, and their sum. */
export function drawTerms(cv, con, terms, what, newest, mark, sc) {
  const ys = TERMS.filter(t => terms[t]).flatMap(t => con[what][t]);
  const sum = con.eta.map((_, i) => TERMS.reduce((a, t) => a + (terms[t] ? con[what][t][i] : 0), 0) + (what === 'Z' ? 1 : 0));
  let lo = Math.min(0, ...ys, ...sum), hi = Math.max(what === 'Z' ? 2 : 1, ...ys, ...sum);
  // the hard-sphere term runs away at high packing: keep the plot on the part that tells
  hi = Math.min(hi, what === 'Z' ? 20 : 12); lo = Math.max(lo, what === 'Z' ? -20 : -25);
  const pad = 0.06 * (hi - lo), y = [lo - pad, hi + pad], x = [0, con.eta[con.eta.length - 1]];
  const p = plot(cv, { x, y, xlabel: 'packing fraction *η* / –', ylabel: what === 'Z' ? '*Z* / –' : '*ã* / –', xticks: ticks(x[0], x[1], 5, v => v.toFixed(1)), yticks: ticks(y[0], y[1], 5, v => v.toFixed(0)), scale: sc });
  p.hline(what === 'Z' ? 1 : 0);
  for (const t of TERMS) if (terms[t]) p.line(con.eta, con[what][t], TERM_COLOR[t], t === newest ? CHART.lineHighlight : CHART.lineData);
  if (TERMS.some(t => terms[t])) p.line(con.eta, sum, TOTAL, CHART.lineData, CHART.dash);
  for (const e of mark) p.vline(e, NOW, 1.2, [4, 3]);
  p.axes();
  return p;
}

/** Panel "Phase Envelope": temperature over density; the previous step of the model dashed, the chosen T as a line. */
export function drawEnvelope(cv, env, ghost, T, sat, Tr, sc) {
  const all = [env, ghost].filter(Boolean);
  const rmax = Math.max(5, ...all.flatMap(e => e.pts.map(q => molL(q.rhoL)))) * 1.1;
  const y = Tr, x = [0, rmax];
  const p = plot(cv, { x, y, xlabel: 'density / mol L⁻¹', ylabel: '*T* / K', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: ticks(y[0], y[1], 5, v => v.toFixed(0)), scale: sc });
  const curve = (e, col, dash) => {
    const xs = [...e.pts.map(q => molL(q.rhoV)), ...e.pts.slice().reverse().map(q => molL(q.rhoL))], ts = [...e.pts.map(q => q.T), ...e.pts.slice().reverse().map(q => q.T)];
    p.line(xs, ts, col, CHART.lineData, dash);
    p.dot(molL(e.crit.rho), e.crit.T, col, dash.length ? 4 : CHART.marker);
  };
  if (ghost) curve(ghost, C['ink-300'], CHART.dash);
  if (env) curve(env, TOTAL, []);
  p.line(x, [T, T], NOW, 1.2, [4, 3]);
  if (sat) { p.dot(molL(sat.rhoV), T, NOW); p.dot(molL(sat.rhoL), T, NOW); }
  phaseLabels(p, env, x, y, T);
  p.axes();
  grip(p, p.Y(T), NOW, 'y');
  p.yRange = y;   // for dragging T
  return p;
}

/**
 * Names the regions of a temperature-density plot: vapour left of the envelope, liquid right of it, both inside,
 * supercritical above the critical point. A label is set only where it fits between the curve and the frame.
 */
function phaseLabels(p, env, x, y, T) {
  const { ctx, X, Y, inner } = p, col = C['ink-500'], wid = s => richText(ctx, s, 0, 0, p.font('annotation'), 'left', false) + 8;
  const clear = t => Math.abs(Y(t) - Y(T)) > 18;   // keep labels off the line of T
  if (!env) { p.text('gas at every temperature', (x[0] + x[1]) / 2, [0.75, 0.3].map(f => y[0] + f * (y[1] - y[0])).find(clear), col); return; }
  const c = env.crit, pts = env.pts.filter(q => q.T < c.T - 0.03 * (c.T - y[0]) && q.T > y[0] && clear(q.T));
  const mid = [0.68, 0.45, 0.85].map(f => y[0] + f * (c.T - y[0])).find(t => clear(t) && Y(t) < inner.b - 10);
  if (mid != null) p.text('vapour + liquid', molL(c.rho), mid, col);
  const free = pts.filter(q => mid == null || Math.abs(Y(q.T) - Y(mid)) > 20);
  // vapour lives in a thin strip left of its branch: where there is room, in it, otherwise pointed at from the right
  const v = [...free].reverse().find(q => X(molL(q.rhoV)) - inner.l > wid('vapour'));
  if (v) p.text('vapour', molL(v.rhoV) / 2, v.T, col);
  else if (free.length) { const q = free[Math.floor(free.length * 0.2)]; p.text('← vapour', molL(q.rhoV) + 0.015 * (x[1] - x[0]), q.T, col, 'left', undefined, false); }
  const l = free.find(q => inner.r - X(molL(q.rhoL)) > wid('liquid') + 6 && q.T < c.T - 0.05 * (c.T - y[0]));
  if (l) p.text('liquid', (molL(l.rhoL) + x[1]) / 2, l.T, col);
  const sc = (c.T + y[1]) / 2;
  if (Y(c.T) - inner.t > 24 && clear(sc)) p.text('supercritical', Math.min(molL(c.rho) + 0.3 * (x[1] - x[0]), 0.8 * x[1]), sc - 5 * (y[1] - y[0]) / (inner.b - inner.t), col);
}

/** Panel "Isotherm": pressure over density at T, the loop inside the envelope dashed and the coexistence as a tie line. */
export function drawIsotherm(cv, iso, ghost, pr, sc, label = 'one phase at every density') {
  const x = [0, Math.max(...iso.rho.map(molL)) * 1.02], y = pr;
  const p = plot(cv, { x, y, xlabel: 'density / mol L⁻¹', ylabel: '*p* / bar', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: ticks(y[0], y[1], 5, v => (Math.abs(v) >= 100 ? v.toFixed(0) : +v.toPrecision(2) + '')), scale: sc });
  p.hline(0);
  const draw = (it, col, w, faint) => {
    const xs = it.rho.map(molL), ps = it.p.map(bar), s = it.sat;
    if (!s || faint) { p.line(xs, ps, col, w, faint ? CHART.dash : []); return; }
    const a = molL(s.rhoV), b = molL(s.rhoL), inside = xs.map(v => v > a && v < b);
    p.line(xs.filter((_, i) => xs[i] <= a), ps.filter((_, i) => xs[i] <= a), col, w);
    p.line(xs.filter((_, i) => inside[i]), ps.filter((_, i) => inside[i]), col, CHART.lineThin, CHART.dash);
    p.line(xs.filter((_, i) => xs[i] >= b), ps.filter((_, i) => xs[i] >= b), col, w);
    p.line([a, b], [bar(s.p), bar(s.p)], NOW, CHART.lineData);
    p.dot(a, bar(s.p), NOW); p.dot(b, bar(s.p), NOW);
  };
  if (ghost) draw(ghost, C['ink-300'], CHART.lineThin, true);
  draw(iso, TOTAL, CHART.lineData, false);
  const col = C['ink-500'], s = iso.sat, span = y[1] - y[0];
  if (s) {
    const a = molL(s.rhoV), b = molL(s.rhoL), ps = bar(s.p);
    p.text('vapour + liquid', a + 0.6 * (b - a), ps - 0.1 * span, col);
    p.text('vapour', a + 0.01 * (x[1] - x[0]), ps + 0.07 * span, col, 'left');
    p.text('liquid', b + 0.03 * (x[1] - x[0]), y[0] + 0.55 * span, col, 'left');
  } else if (label) p.text(label, 0.5 * x[1], y[0] + 0.8 * span, col);
  p.axes();
  return p;
}

/** Panel "Vapour Pressure": log p over T up to the critical point, the published fit dashed, one atmosphere and T marked. */
export function drawVapour(cv, env, ghost, T, sat, sc) {
  const all = [env, ghost].filter(Boolean), lg = p => Math.log10(bar(p));
  const t0 = Math.min(...all.map(e => e.pts[0].T)), t1 = Math.max(...all.map(e => e.crit.T)) * 1.06;
  const lo = Math.floor(Math.min(...all.map(e => lg(e.pts[0].p)), -1)), hi = Math.ceil(Math.max(...all.map(e => lg(e.crit.p))) + 0.2);
  const x = [Math.min(t0, T) * 0.97, Math.max(t1, T * 1.03)], y = [lo, hi];
  const sup = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const step = hi - lo > 6 ? 2 : 1, yticks = [];
  for (let k = lo; k <= hi; k += step) yticks.push([k, k === 0 ? '1' : k === 1 ? '10' : '10' + String(k).split('').map(c => sup[c]).join('')]);
  const p = plot(cv, { x, y, xlabel: '*T* / K', ylabel: '*p*^sat^ / bar', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks, scale: sc });
  p.hline(Math.log10(1.01325));
  const curve = (e, col, w, dash) => { p.line(e.pts.map(q => q.T), e.pts.map(q => lg(q.p)), col, w, dash); p.dot(e.crit.T, lg(e.crit.p), col, dash.length ? 4 : CHART.marker); };
  if (ghost) curve(ghost, C['ink-300'], CHART.lineData, CHART.dash);
  if (env) curve(env, TOTAL, CHART.lineData, []);
  p.line([T, T], y, NOW, 1.2, [4, 3]);
  if (sat) p.dot(T, lg(sat.p), NOW);
  p.text('1 atm', x[1] - 0.02 * (x[1] - x[0]), Math.log10(1.01325) - 0.07 * (hi - lo), C['ink-500'], 'right');
  p.text('liquid', x[0] + 0.12 * (x[1] - x[0]), y[1] - 0.12 * (y[1] - y[0]), C['ink-500']);
  p.text('vapour', x[1] - 0.12 * (x[1] - x[0]), y[0] + 0.12 * (y[1] - y[0]), C['ink-500']);
  p.axes();
  grip(p, p.X(T), NOW);
  p.xRange = x;   // for dragging T
  return p;
}
