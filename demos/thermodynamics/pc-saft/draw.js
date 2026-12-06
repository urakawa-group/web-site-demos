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

/** One colour per term of the model, the same in every panel, legend, switch and equation, on both pages. */
export const TERM_COLOR = { hs: C['data-static'], chain: C['data-b'], disp: C['data-e'], assoc: C['data-a'], quad: C['data-c'], dip: C['data-d'] };
export const TOTAL = C['ink-900'];
export const NOW = C['data-highlight'];   // the state at the chosen temperature
const SEG_FILL = rgba(C['ink-300'], 0.45), BACK_SEG = rgba(C['ink-300'], 0.28), SEG_EDGE = C['ink-700'];
const fmt = (v, d = 2) => (+v).toFixed(d);
const share = (v, top) => Math.max(0, Math.min(1, v / top));   // how strong a parameter is, 0 to 1, for shades and sizes

/** Temperature in kelvin, as the engine has it; a page may show it in another unit ({ u, to, from }). */
export const KELVIN = { u: 'K', to: v => v, from: v => v };
/** Ticks for a temperature range held in K, at round values of the unit shown. */
const tTicks = (r, tu) => ticks(tu.to(r[0]), tu.to(r[1]), 5, v => v.toFixed(0)).map(([v, s]) => [tu.from(v), s]);

/** An arrow from (x0, y0) to (x1, y1), its head at the end. */
function arrow(ctx, x0, y0, x1, y1, col, w, head) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - 0.8 * head * Math.cos(a), y1 - 0.8 * head * Math.sin(a)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(a - 0.45), y1 - head * Math.sin(a - 0.45));
  ctx.lineTo(x1 - head * Math.cos(a + 0.45), y1 - head * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
}

/**
 * Panel "The Molecule": m segments of diameter σ, the last one paler the less of it there is; with dispersion a halo
 * round the chain, deeper the larger ε; hydrogen bonds as a donor (filled) and an acceptor (ring) site; the
 * quadrupole as three charges and the dipole as an arrow, both larger and deeper the stronger they are. The scale is
 * fixed (px per Å from the panel), so σ and m can be compared between cases.
 */
export function drawMolecule(cv, sub, terms, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc });
  const { ctx, W, H } = p;
  // the parameters as text, top left, each in the colour of its term
  const lines = [[`*m* = ${fmt(sub.m, 3)} segments`, TERM_COLOR.chain], [`*σ* = ${fmt(sub.sigma)} Å`, C['ink-700']]];
  if (terms.disp) lines.push([`*ε*/*k* = ${fmt(sub.eps, 1)} K`, TERM_COLOR.disp]);
  if (terms.assoc && sub.kappa > 0) lines.push([`*κ*^AB^ = ${fmt(sub.kappa, 4)}, *ε*^AB^/*k* = ${fmt(sub.epsAB, 0)} K`, TERM_COLOR.assoc]);
  if (terms.quad && sub.Q > 0) lines.push([`|*Q*| = ${fmt(sub.Q, 2)} DÅ`, TERM_COLOR.quad]);
  if (terms.dip && sub.mu > 0) lines.push([`*μ* = ${fmt(sub.mu, 2)} D`, TERM_COLOR.dip]);
  lines.forEach(([s, col], i) => p.text(s, 0.03, 0.93 - i * 0.085, col, 'left', undefined, false));
  const textEnd = H * (0.1 + lines.length * 0.085);

  const whole = Math.floor(sub.m + 1e-9), part = sub.m - whole, n = whole + (part > 0.02 ? 1 : 0) || 1;
  const pxA = Math.min(W / 13, H / 11, 0.8 * W / ((n + 0.9) * sub.sigma)), r = sub.sigma * pxA / 2;
  const step = 2 * r, tilt = n > 2 ? 0.35 * r : 0, len = (n - 1) * step, halo = 1.42 * r, reach = halo + tilt;
  // centred under the text where it fits there, otherwise to the right of it
  const below = (textEnd + H) / 2 - reach > textEnd + 4;
  const cx = below ? W / 2 : Math.max(W * 0.5, W - len / 2 - halo - 10), cy = below ? (textEnd + H) / 2 : H * 0.56;
  const centres = Array.from({ length: n }, (_, i) => [cx - len / 2 + i * step, cy + (i % 2 ? tilt : -tilt)]);
  const cut = part > 0.02 || sub.m < 1, frac = sub.m < 1 ? sub.m : part;
  const circle = ([x, y], rad) => { ctx.beginPath(); ctx.arc(x, y, rad, 0, 2 * Math.PI); };
  const union = rad => { ctx.beginPath(); for (const [x, y] of centres) { ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 2 * Math.PI); } };
  ctx.lineWidth = 1.5 * sc;
  if (terms.disp && sub.eps > 0) {
    // the halo: every circle stroked dashed, then their union filled once, so the outline is the outer edge and the
    // shade is even where two halos overlap; deeper the larger ε
    ctx.strokeStyle = TERM_COLOR.disp; ctx.setLineDash([5 * sc, 4 * sc]);
    for (const c of centres) { circle(c, halo); ctx.stroke(); }
    ctx.setLineDash([]);
    union(halo - 1.5 * sc); ctx.fillStyle = C.surface; ctx.fill();
    union(halo - 1.5 * sc); ctx.fillStyle = rgba(TERM_COLOR.disp, 0.08 + 0.32 * share(sub.eps - 50, 450)); ctx.fill();
  }
  centres.forEach((c, i) => {
    const last = cut && i === n - 1;
    ctx.fillStyle = last ? rgba(C['ink-300'], 0.45 * Math.max(0.15, frac)) : SEG_FILL; circle(c, r); ctx.fill();
    ctx.strokeStyle = SEG_EDGE; ctx.lineWidth = 1.5 * sc; ctx.setLineDash(last ? [4 * sc, 3 * sc] : []); circle(c, r); ctx.stroke(); ctx.setLineDash([]);
  });
  // the radius, from the centre of the first segment outward, away from its neighbour
  {
    // up and to the left: the bond, the dipole and the sites are all to the right or below
    const [x, y] = centres[0], a = 1.22 * Math.PI, ex = x + r * Math.cos(a), ey = y + r * Math.sin(a);
    arrow(ctx, x, y, ex, ey, C['ink-700'], 1.2 * sc, 6 * sc);
    ctx.fillStyle = C['ink-700']; circle([x, y], 1.8 * sc); ctx.fill();
    // the label beside the middle of the arrow, on its upper right
    const lx = x + 0.5 * r * Math.cos(a) + 0.3 * r * Math.cos(a + Math.PI / 2), ly = y + 0.5 * r * Math.sin(a) + 0.3 * r * Math.sin(a + Math.PI / 2);
    p.text('*σ*/2', lx / W, 1 - (ly + 5 * sc) / H, C['ink-700'], 'left', undefined, false);
  }
  const end = centres[n - 1];
  const dot = (q, fill, edge, rad) => { circle(q, rad); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1.5 * sc; ctx.stroke(); };
  if (terms.assoc && sub.kappa > 0) {
    dot([end[0] + r * Math.cos(-0.9), end[1] + r * Math.sin(-0.9)], TERM_COLOR.assoc, SEG_EDGE, 0.2 * r);   // donor
    dot([end[0] + r * Math.cos(0.9), end[1] + r * Math.sin(0.9)], C.surface, TERM_COLOR.assoc, 0.2 * r);    // acceptor
  }
  if (terms.quad && sub.Q > 0) {
    const f = share(sub.Q, 8), a = centres[0], mid = [(a[0] + end[0]) / 2, (a[1] + end[1]) / 2];
    for (const q of [[a[0] - 0.55 * r, a[1]], mid, [end[0] + 0.55 * r, end[1]]]) dot(q, rgba(TERM_COLOR.quad, 0.35 + 0.65 * f), SEG_EDGE, (0.08 + 0.14 * f) * r);
  }
  if (terms.dip && sub.mu > 0) {
    // along the first bond (or across the one segment)
    const f = share(sub.mu, 4), a = centres[0], b = centres[Math.min(1, n - 1)], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const ang = n > 1 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : 0, L = (0.5 + 0.8 * f) * r;
    arrow(ctx, mx - L * Math.cos(ang), my - L * Math.sin(ang), mx + L * Math.cos(ang), my + L * Math.sin(ang), rgba(TERM_COLOR.dip, 0.4 + 0.6 * f), (1.5 + 3 * f) * sc, (7 + 6 * f) * sc);
  }
  return p;
}

/**
 * Panel "Pair Potential": u(r)/k of two segments (Gross and Sadowski 2001, eq 1): a hard core to σ − s1 = 0.88σ, a
 * soft step of 3ε to σ, the well of depth ε beyond. The hard-sphere term replaces core and step by one hard sphere of
 * diameter d(T) (eq 3). The width λσ of the well is not a parameter of PC-SAFT, so the well is drawn fading out.
 */
export function drawPotential(cv, sub, T, terms, sc) {
  const s = sub.sigma, e = sub.eps, d = diameter(sub, T);
  const x = [0.5 * s, 2 * s], y = [-2.1 * e, 4 * e];
  const p = plot(cv, { x, y, xlabel: '*r* / Å', ylabel: '*u*(*r*)/*k* / K', xticks: ticks(x[0], x[1], 5, v => v.toFixed(1)), yticks: ticks(y[0], y[1], 5, v => v.toFixed(0)), scale: sc });
  const wall = 0.88 * s, { ctx, X, inner } = p, ink = C['ink-700'];
  // the background as in panel 1: grey up to d(T), the hard sphere the model uses; paler to σ, where the pair
  // still repels; sky blue where the dispersion well reaches
  p.shadeX(x[0], d, BACK_SEG);
  p.shadeX(d, s, rgba(C['ink-300'], 0.1));
  if (terms.disp) {
    const g = ctx.createLinearGradient(X(s), 0, X(1.6 * s), 0);
    g.addColorStop(0, rgba(TERM_COLOR.disp, 0.22)); g.addColorStop(0.55, rgba(TERM_COLOR.disp, 0.22)); g.addColorStop(1, rgba(TERM_COLOR.disp, 0));
    ctx.fillStyle = g; ctx.fillRect(X(s), inner.t, X(1.6 * s) - X(s), inner.b - inner.t);
  }
  p.text('segment', (x[0] + wall) / 2, 1.5 * e, ink, 'center', undefined, false);
  if (terms.disp) p.text('attraction', 1.42 * s, 0.45 * e, TERM_COLOR.disp, 'center', undefined, false);
  p.hline(0);
  // the hard core and the soft step of eq 1
  p.line([wall, wall, s, s], [y[1], 3 * e, 3 * e, terms.disp ? -e : 0], TOTAL, CHART.lineData);
  if (terms.disp) {
    // the well: solid to 1.25σ, then dashed, then gone; its end λσ is not fixed
    p.line([s, 1.25 * s], [-e, -e], TERM_COLOR.disp, CHART.lineData);
    p.line([1.25 * s, 1.6 * s], [-e, -e], TERM_COLOR.disp, CHART.lineData, CHART.dash);
    p.text('−*ε*, to *λσ*', 1.3 * s, -0.72 * e, TERM_COLOR.disp, 'left', undefined, false);
  } else p.line([s, x[1]], [0, 0], TOTAL, CHART.lineData);
  p.vline(d, NOW, 1.5, [4, 3]);
  p.text(`*d*(*T*) = ${fmt(d, 3)} Å`, 1.06 * s, 2 * e, NOW, 'left', undefined, false);
  p.text('3*ε*', 1.02 * s, 3.25 * e, ink, 'left', undefined, false);
  // where the step begins and ends, marked on the r axis
  ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
  for (const r of [wall, s]) { ctx.beginPath(); ctx.moveTo(X(r), inner.b); ctx.lineTo(X(r), inner.b - 7); ctx.stroke(); }
  const yb = y[0] + 0.04 * (y[1] - y[0]);
  p.text('0.88*σ*', wall - 0.02 * s, yb, ink, 'right', undefined, false);
  p.text('*σ*', s + 0.02 * s, yb, ink, 'left', undefined, false);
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
export function drawEnvelope(cv, env, ghost, T, sat, Tr, sc, tu = KELVIN) {
  const all = [env, ghost].filter(Boolean);
  const rmax = Math.max(5, ...all.flatMap(e => e.pts.map(q => molL(q.rhoL)))) * 1.1;
  const y = Tr, x = [0, rmax];
  const p = plot(cv, { x, y, xlabel: 'density / mol L⁻¹', ylabel: `*T* / ${tu.u}`, xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: tTicks(y, tu), scale: sc });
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
  if (env) critLabel(p, molL(env.crit.rho), env.crit.T, y);
  p.axes();
  grip(p, p.Y(T), NOW, 'y');
  p.yRange = y;   // for dragging T
  p.crit = env ? { x: p.X(molL(env.crit.rho)), y: p.Y(env.crit.T), T: env.crit.T } : null;   // a click on it sets T there
  return p;
}

/**
 * "critical point" beside its dot: above it, below it where the frame is too close, or (side = true) to its right,
 * cx then already moved off the dot. Data units from pixels.
 */
function critLabel(p, cx, cy, yr, side = false) {
  const perPx = (yr[1] - yr[0]) / (p.inner.b - p.inner.t), up = p.Y(cy) - p.inner.t > 30;
  if (side) { p.text('critical point', cx, cy - 5 * perPx, C['ink-700'], 'left', undefined, false); return; }
  p.text('critical point', cx, cy + (up ? 9 : -22) * perPx, C['ink-700'], 'center', undefined, false);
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
  if (Y(c.T) - inner.t > 24 && clear(sc)) p.text('supercritical', Math.min(molL(c.rho) + 0.42 * (x[1] - x[0]), 0.84 * x[1]), sc - 5 * (y[1] - y[0]) / (inner.b - inner.t), col);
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
    // each name in the middle of its own part of the plot: vapour up left, the two phases under the tie line,
    // liquid right of its branch
    p.text('vapour', a + 0.03 * (x[1] - x[0]), Math.min(ps + 0.3 * span, y[1] - 0.08 * span), col, 'left');
    p.text('vapour + liquid', (a + b) / 2, Math.max(ps - 0.3 * span, y[0] + 0.08 * span), col);
    p.text('liquid', b + 0.5 * (x[1] - b), ps + 0.5 * (y[1] - ps), col);
  } else if (label) p.text(label, 0.5 * x[1], y[0] + 0.8 * span, col);
  p.axes();
  return p;
}

/** Panel "Vapour Pressure": log p over T up to the critical point, the published fit dashed, one atmosphere and T marked. */
export function drawVapour(cv, env, ghost, T, sat, sc, tu = KELVIN) {
  const all = [env, ghost].filter(Boolean), lg = p => Math.log10(bar(p));
  // room right of the critical point for its name
  const t0 = Math.min(...all.map(e => e.pts[0].T)), t1 = Math.max(...all.map(e => e.crit.T)) + 0.5 * (Math.max(...all.map(e => e.crit.T)) - t0);
  const lo = Math.floor(Math.min(...all.map(e => lg(e.pts[0].p)), -1)), hi = Math.ceil(Math.max(...all.map(e => lg(e.crit.p))) + 0.2);
  const x = [Math.min(t0, T) * 0.97, Math.max(t1, T * 1.03)], y = [lo, hi];
  const sup = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const step = hi - lo > 6 ? 2 : 1, yticks = [];
  for (let k = lo; k <= hi; k += step) yticks.push([k, k === 0 ? '1' : k === 1 ? '10' : '10' + String(k).split('').map(c => sup[c]).join('')]);
  const p = plot(cv, { x, y, xlabel: `*T* / ${tu.u}`, ylabel: '*p*^sat^ / bar', xticks: tTicks(x, tu), yticks, scale: sc });
  p.hline(Math.log10(1.01325));
  const curve = (e, col, w, dash) => { p.line(e.pts.map(q => q.T), e.pts.map(q => lg(q.p)), col, w, dash); p.dot(e.crit.T, lg(e.crit.p), col, dash.length ? 4 : CHART.marker); };
  if (ghost) curve(ghost, C['ink-300'], CHART.lineData, CHART.dash);
  if (env) curve(env, TOTAL, CHART.lineData, []);
  p.line([T, T], y, NOW, 1.2, [4, 3]);
  if (sat) p.dot(T, lg(sat.p), NOW);
  p.text('1 atm', x[1] - 0.02 * (x[1] - x[0]), Math.log10(1.01325) - 0.07 * (hi - lo), C['ink-500'], 'right');
  p.text('liquid', x[0] + 0.12 * (x[1] - x[0]), y[1] - 0.12 * (y[1] - y[0]), C['ink-500']);
  p.text('vapour', x[1] - 0.12 * (x[1] - x[0]), y[0] + 0.12 * (y[1] - y[0]), C['ink-500']);
  if (env) critLabel(p, env.crit.T + 9 * (x[1] - x[0]) / (p.inner.r - p.inner.l), lg(env.crit.p), y, true);
  p.axes();
  grip(p, p.X(T), NOW);
  p.xRange = x;   // for dragging T
  p.crit = env ? { x: p.X(env.crit.T), y: p.Y(lg(env.crit.p)), T: env.crit.T } : null;
  return p;
}
