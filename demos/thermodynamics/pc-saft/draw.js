/**
 * Drawing for the PC-SAFT pages: the molecule as the model sees it, the pair
 * potential of a segment and how d(T) follows from it, the terms over density,
 * the phase envelope, an isotherm and the vapour pressure. The numbers come
 * from fluid.js; nothing is computed here that a case text states.
 */
import { C, CHART } from '../../../assets/tokens.js';
import { plot, ticks, rgba, richText } from '../../../assets/plot.js';
import { grip } from '../../../assets/workbench.js';
import { TERMS, molL, bar } from './fluid.js';
import { diameter, sitesOf, schemeName } from './pcsaft.js';
import { num, SUP } from './values.js';

/** One colour per term of the model, the same in every panel, legend, switch and equation, on both pages. */
export const TERM_COLOR = { hs: C['data-static'], chain: C['data-b'], disp: C['data-e'], assoc: C['data-a'], quad: C['data-c'], dip: C['data-d'] };
export const TOTAL = C['ink-900'];
export const NOW = C['data-highlight'];   // the state at the chosen temperature
export const STATE = C['ink-900'];        // the state at the chosen temperature and pressure: a ring
const SEG_FILL = rgba(C['ink-300'], 0.45), BACK_SEG = rgba(C['ink-300'], 0.28), SEG_EDGE = C['ink-700'];
export const TWO_PHASE = rgba(C['ink-300'], 0.13);
const GUIDE = [2, 3];
const WELL_END = 1.5;   // λ: eq 1 gives it no value, so the well is drawn to 1.5σ and labelled as not set
const fmt = (v, d = 2) => (+v).toFixed(d);

const share = (v, top) => Math.max(0, Math.min(1, v / top));   // how strong a parameter is, 0 to 1, for shades and sizes

/** Temperature in kelvin, as the engine has it; a page may show it in another unit ({ u, to, from }). */
export const KELVIN = { u: 'K', to: v => v, from: v => v };
/** Ticks for a temperature range held in K, at round values of the unit shown. */
const tTicks = (r, tu) => ticks(tu.to(r[0]), tu.to(r[1]), 5, v => v.toFixed(0)).map(([v, s]) => [tu.from(v), s]);
const tText = (T, tu) => `${tu.to(T).toFixed(0)} ${tu.u}`;

/** An arrow from (x0, y0) to (x1, y1), its head at the end. */
function arrow(ctx, x0, y0, x1, y1, col, w, head) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - 0.8 * head * Math.cos(a), y1 - 0.8 * head * Math.sin(a)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(a - 0.45), y1 - head * Math.sin(a - 0.45));
  ctx.lineTo(x1 - head * Math.cos(a + 0.45), y1 - head * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
}
/** A dotted guide between two points in data units. */
function guide(p, x0, y0, x1, y1, col = C['ink-500']) {
  const { ctx, X, Y } = p;
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash(GUIDE);
  ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.lineTo(X(x1), Y(y1)); ctx.stroke(); ctx.restore();
}
/** Text turned upright along a vertical line at data x, dx px to the side, from the top of the plot down, on a box. */
function upright(p, s, x, dx, col) {
  const { ctx, X, inner } = p, font = p.font('annotation'), w = richText(ctx, s, 0, 0, font, 'left', false);
  ctx.save(); ctx.translate(X(x) + dx, inner.t + 6 + w / 2); ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = C.surface; ctx.globalAlpha = 0.9; ctx.fillRect(-w / 2 - 3, -12 * p.scale, w + 6, 16 * p.scale); ctx.globalAlpha = 1;
  ctx.fillStyle = col; richText(ctx, s, 0, 0, font, 'center'); ctx.restore();
}
/** The state at T and p: a ring, with its name. */
export function stateMark(p, x, y) {
  const { ctx, X, Y, inner } = p, px = X(x), py = Y(y);
  if (!(px >= inner.l && px <= inner.r && py >= inner.t && py <= inner.b)) return;
  ctx.save(); ctx.strokeStyle = STATE; ctx.fillStyle = C.surface; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, 6, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.fillStyle = STATE; ctx.beginPath(); ctx.arc(px, py, 2, 0, 2 * Math.PI); ctx.fill(); ctx.restore();
  ctx.fillStyle = STATE; richText(ctx, 'state', px + (px > inner.r - 60 ? -9 : 9), py + 18, p.font('annotation'), px > inner.r - 60 ? 'right' : 'left');
}

/**
 * Panel "The Molecule": m segments of diameter σ in a straight chain, the last one paler the less of it there is;
 * with dispersion a halo, deeper the larger ε; the hydrogen-bond sites, donors (filled), acceptors (rings) and
 * sites that bond with their like (pale), spread evenly around the outline of the chain; the quadrupole as charges − + − along the chain and the dipole as − and + over the first two
 * segments (it stretches over two at most), both larger and deeper the stronger they are. The model places neither
 * sites nor charges: where they sit is drawing only. With T given, the first segment also shows the hard sphere of
 * diameter d(T), dashed green. The scale is fixed (px per Å), so σ and m compare between cases.
 */
export function drawMolecule(cv, sub, terms, sc, T) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc });
  const { ctx, W, H } = p;
  if (!terms.hs) {
    // the ideal gas: no size and no forces, so one plain sphere stands for a molecule, nothing added
    const r = Math.min(W, H) / 9;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 2 * Math.PI); ctx.fillStyle = SEG_FILL; ctx.fill();
    ctx.strokeStyle = SEG_EDGE; ctx.lineWidth = 1.5 * sc; ctx.stroke();
    return p;
  }
  // the parameters as text, top left, each in the colour of its term
  // σ and d(T) share a line: σ, then d in green after it
  // m only with the chain term: before it the molecule is one sphere, sized by σ and d(T)
  const lines = [terms.chain && [`*m* = ${fmt(sub.m, 3)} segments`, TERM_COLOR.chain], [`*σ* = ${fmt(sub.sigma)} Å${T ? ',' : ''}`, C['ink-700'], T && [` *d*(*T*) = ${fmt(diameter(sub, T), 3)} Å`, NOW]]].filter(Boolean);
  // ε is there before the dispersion: the step of 3ε in the potential softens the wall and so sets d(T)
  if (terms.disp) lines.push([`*ε*/*k* = ${fmt(sub.eps, 1)} K`, TERM_COLOR.disp]);
  else if (terms.hs) lines.push([`*ε*/*k* = ${fmt(sub.eps, 1)} K, only in *d*(*T*)`, C['ink-700']]);
  if (terms.assoc && sub.kappa > 0) lines.push([`*κ*^AB^ = ${fmt(sub.kappa, 4)}, *ε*^AB^/*k* = ${fmt(sub.epsAB, 0)} K, ${schemeName(sitesOf(sub))}`, TERM_COLOR.assoc]);
  if (terms.quad && sub.Q > 0) lines.push([`|*Q*| = ${fmt(sub.Q, 2)} DÅ`, TERM_COLOR.quad]);
  if (terms.dip && sub.mu > 0) lines.push([`*μ* = ${fmt(sub.mu, 2)} D`, TERM_COLOR.dip]);
  // the lines a fixed pitch apart, so they do not run into each other in a low panel
  const pitch = Math.max(0.085 * H, 1.3 * (parseFloat(/([\d.]+)px/.exec(p.font('annotation'))?.[1]) || 14));
  lines.forEach(([s, col, more], i) => {
    p.text(s, 0.03, 0.93 - i * pitch / H, col, 'left', undefined, false);
    if (more) p.text(more[0], 0.03 + (richText(ctx, s, 0, 0, p.font('annotation'), 'left', false) + 4 * sc) / W, 0.93 - i * pitch / H, more[1], 'left', undefined, false);
  });
  const textEnd = 0.1 * H + lines.length * pitch;

  // without the chain term the molecule is one hard sphere (the model then has m = 1)
  const whole = Math.floor(sub.m + 1e-9), part = terms.chain ? sub.m - whole : 0, n = terms.chain ? whole + (part > 0.02 ? 1 : 0) || 1 : 1;
  const pxA = Math.min(W / 13, H / 11, 0.8 * W / ((n + 0.9) * sub.sigma)), r = sub.sigma * pxA / 2;
  const step = 2 * r, len = (n - 1) * step, halo = WELL_END * r;   // the halo ends at λσ, as the well in panel 2
  // centred under the text where it fits there, otherwise to the right of it
  const below = (textEnd + H) / 2 - halo > textEnd + 4;
  const cx = below ? W / 2 : Math.max(W * 0.5, W - len / 2 - halo - 10), cy = below ? (textEnd + H) / 2 : H * 0.6;
  const centres = Array.from({ length: n }, (_, i) => [cx - len / 2 + i * step, cy]);
  const cut = terms.chain && (part > 0.02 || sub.m < 1), frac = sub.m < 1 ? sub.m : part;
  const circle = ([x, y], rad) => { ctx.beginPath(); ctx.arc(x, y, rad, 0, 2 * Math.PI); };
  const union = rad => { ctx.beginPath(); for (const [x, y] of centres) { ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 2 * Math.PI); } };
  ctx.lineWidth = 1.5 * sc;
  if (terms.disp && sub.eps > 0) {
    // every circle stroked dashed, then their union filled once: the outline is the outer edge, the shade even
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
  const a0 = centres[0], end = centres[n - 1];
  if (T) {
    // the hard sphere the model uses at T: diameter d(T), a little inside σ, on the first segment
    ctx.save(); ctx.strokeStyle = NOW; ctx.lineWidth = 1.5 * sc; ctx.setLineDash([4 * sc, 3 * sc]);
    circle(a0, r * diameter(sub, T) / sub.sigma); ctx.stroke(); ctx.restore();
  }
  const dot = (q, fill, edge, rad) => { circle(q, rad); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 1.5 * sc; ctx.stroke(); };
  /** A charge: a dot with its sign, larger and deeper with f. */
  const charge = (q, sign, col, f) => {
    const rad = (0.11 + 0.11 * f) * r;
    dot(q, rgba(col, 0.45 + 0.55 * f), SEG_EDGE, rad);
    ctx.fillStyle = C.surface; ctx.font = `600 ${Math.max(9, 1.5 * rad)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sign, q[0], q[1] + 0.5); ctx.textBaseline = 'alphabetic';
  };
  if (terms.dip && sub.mu > 0) {
    const f = share(sub.mu, 4), b = n > 1 ? centres[1] : null;
    const qm = b ? a0 : [a0[0] - 0.45 * r, a0[1]], qp = b ? b : [a0[0] + 0.45 * r, a0[1]];
    ctx.strokeStyle = rgba(TERM_COLOR.dip, 0.4 + 0.6 * f); ctx.lineWidth = (1 + 2 * f) * sc;
    ctx.beginPath(); ctx.moveTo(...qm); ctx.lineTo(...qp); ctx.stroke();
    charge(qm, '−', TERM_COLOR.dip, f); charge(qp, '+', TERM_COLOR.dip, f);
  }
  if (terms.quad && sub.Q > 0) {
    const f = share(sub.Q, 8), mid = [(a0[0] + end[0]) / 2, a0[1]];
    charge([a0[0] - 0.55 * r, a0[1]], '−', TERM_COLOR.quad, f); charge(mid, '+', TERM_COLOR.quad, f); charge([end[0] + 0.55 * r, end[1]], '−', TERM_COLOR.quad, f);
  }
  if (terms.assoc && sub.kappa > 0) {
    // spread evenly around the outline of the whole chain, donors (filled) and acceptors (rings) in turn, then the
    // sites that bond with their like (pale). The outline is walked as a stadium around the segments, from its left
    // end over the top; each place is then moved onto the segment next to it. One site alone sits below the chain.
    const { d = 0, a = 0, s = 0 } = sitesOf(sub), kinds = [];
    for (let i = 0; i < Math.max(d, a); i++) { if (i < d) kinds.push('d'); if (i < a) kinds.push('a'); }
    for (let i = 0; i < s; i++) kinds.push('s');
    const N = kinds.length, turn = Math.PI * r, around = 2 * turn + 2 * len, rad = 0.16 * r;
    /** The point of the stadium a length w along it, from its left end, over the top first. */
    const onOutline = w => {
      const u = ((w % around) + around) % around;
      if (u < turn / 2) { const g = Math.PI + u / r; return [a0[0] + r * Math.cos(g), a0[1] + r * Math.sin(g)]; }
      if (u < turn / 2 + len) return [a0[0] + (u - turn / 2), a0[1] - r];
      if (u < 1.5 * turn + len) { const g = -Math.PI / 2 + (u - turn / 2 - len) / r; return [end[0] + r * Math.cos(g), end[1] + r * Math.sin(g)]; }
      if (u < 1.5 * turn + 2 * len) return [end[0] - (u - 1.5 * turn - len), end[1] + r];
      const g = Math.PI / 2 + (u - 1.5 * turn - 2 * len) / r; return [a0[0] + r * Math.cos(g), a0[1] + r * Math.sin(g)];
    };
    kinds.forEach((k, i) => {
      const [px, py] = onOutline(N === 1 ? 0.75 * around : (i + 0.5) * around / N);
      const c = centres.reduce((best, q) => (Math.hypot(px - q[0], py - q[1]) < Math.hypot(px - best[0], py - best[1]) ? q : best)), h = Math.hypot(px - c[0], py - c[1]);
      const q = [c[0] + r * (px - c[0]) / h, c[1] + r * (py - c[1]) / h];
      if (k === 'd') dot(q, TERM_COLOR.assoc, SEG_EDGE, rad); else if (k === 'a') dot(q, C.surface, TERM_COLOR.assoc, rad); else dot(q, SITE_LIKE, TERM_COLOR.assoc, rad);
    });
  }
  // the radius: from the centre of the first segment upward, turned 21° to the right, clear of the sites on the left;
  // its name to the right of its middle
  {
    const [x, y] = a0, a = -Math.PI / 2 + 21 * Math.PI / 180, ex = x + r * Math.cos(a), ey = y + r * Math.sin(a);
    arrow(ctx, x, y, ex, ey, C['ink-700'], 1.2 * sc, 6 * sc);
    ctx.fillStyle = C['ink-700']; circle([x, y], 1.8 * sc); ctx.fill();
    p.text('*σ*/2', ((x + ex) / 2 + 6 * sc) / W, 1 - ((y + ey) / 2 + 4 * sc) / H, C['ink-700'], 'left', undefined, false);
  }
  return p;
}

/** A site that bonds with its like (the bonding types 1A to 4A): the colour of the association term, pale. */
export const SITE_LIKE = rgba(TERM_COLOR.assoc, 0.4);

/** Panel 2 in steps: the step shown is drawn solid black and thick, the steps before it thin and grey. */
export const POT_LINE = { now: TOTAL, before: C['ink-500'] };

/**
 * Panel "Pair Potential", built in three steps (stage 'lj', 'eq1', 'u'):
 *   1 a Lennard-Jones potential with the same σ and ε, the shape assumed when the dispersion integrals were fitted
 *     (Gross and Sadowski 2001, p. 1247), not part of the model. Segment up to σ, attraction wherever u < 0;
 *   2 u(r), eq 1: a hard core to σ − s1 = 0.88σ, a soft shell (the step of 3ε) to σ, the well of depth ε to λσ, then 0;
 *   3 PC-SAFT: one hard wall at d(T) (eqs 2 and 3), the segment to its left, the attraction to its right up to λσ.
 *     d(T) is the strongest line. (Strictly the dispersion integrals start at σ, eqs 11 and 12; the shell between d and σ
 *     is at most 0.12σ wide and is drawn as part of the attraction, for one clear boundary.)
 * The background follows the step. λ has no value in eq 1, so the well is drawn to WELL_END·σ, its guide "not set".
 */
export function drawPotential(cv, sub, T, terms, sc, stage = 'u') {
  const s = sub.sigma, e = sub.eps, d = diameter(sub, T), disp = terms.disp;
  const x = [0.5 * s, 2 * s], y = [-2.1 * e, 4 * e];
  const p = plot(cv, { x, y, xlabel: '*r* / Å', ylabel: '*u*(*r*)/*k* / K', xticks: ticks(x[0], x[1], 5, v => v.toFixed(1)), yticks: ticks(y[0], y[1], 5, v => v.toFixed(0)), scale: sc });
  const wall = 0.88 * s, ls = WELL_END * s, ink = C['ink-700'], no = [undefined, false], { ctx, X } = p;
  const at = { lj: 1, eq1: 2, u: 3 }[stage] ?? 3;
  const style = n => (n === at ? [POT_LINE.now, CHART.lineData + 0.5] : [POT_LINE.before, CHART.lineThin]);
  // the background of this step: the segment, a soft shell in step 2, the attraction
  const edge = [s, wall, d][at - 1], aEnd = at === 1 ? x[1] : ls, aStart = at === 3 ? d : s;
  p.shadeX(x[0], edge, BACK_SEG);
  if (at === 2) p.shadeX(wall, s, rgba(C['ink-300'], 0.14));
  if (disp) p.shadeX(aStart, aEnd, rgba(TERM_COLOR.disp, 0.22));
  p.hline(0);
  // the guides, under the curves
  if (at >= 2) { guide(p, wall, 3 * e, wall, y[0]); guide(p, x[0], 3 * e, wall, 3 * e); }
  guide(p, s, disp || at === 1 ? -e : 0, s, y[0]);
  if (disp || at === 1) guide(p, x[0], -e, at === 1 ? 2 ** (1 / 6) * s : s, -e);
  // λσ as the dashed blue line of panel 1, where the attraction halo ends, over the whole height
  if (disp && at >= 2) p.vline(ls, TERM_COLOR.disp, 1.5, [5, 4]);
  // 1: Lennard-Jones, dashed once it is a step behind
  const rs = Array.from({ length: 160 }, (_, i) => 0.9 * s + i * (1.1 * s) / 159), [c1, w1] = style(1);
  p.line(rs, rs.map(r => 4 * e * ((s / r) ** 12 - (s / r) ** 6)), c1, w1, at > 1 ? CHART.dash : []);
  // 2: u(r), eq 1: the core, the step of 3ε, the well to λσ, then 0
  if (at >= 2) {
    const ex = disp ? [wall, wall, s, s, ls, ls, x[1]] : [wall, wall, s, s, x[1]];
    const ey = disp ? [y[1], 3 * e, 3 * e, -e, -e, 0, 0] : [y[1], 3 * e, 3 * e, 0, 0];
    p.line(ex, ey, ...style(2));
  }
  // 3: PC-SAFT, one wall at d(T), the strongest line
  if (at === 3) {
    p.vline(d, NOW, CHART.lineData + 1.5, []);
    p.text(`*d*(*T*) = ${fmt(d, 3)} Å`, 1.06 * s, disp ? 2.6 * e : 2 * e, NOW, 'left', ...no);
  }
  if (disp) p.text('attraction', (aStart + Math.min(aEnd, x[1])) / 2, 1.5 * e, TERM_COLOR.disp, 'center', ...no);
  if (at === 2) {
    // the soft shell is narrow: its name upright, inside it
    ctx.save(); ctx.translate(X((wall + s) / 2), p.Y(1.4 * e)); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = ink; richText(ctx, 'soft shell', 0, 4 * sc, p.font('annotation'), 'center'); ctx.restore();
  }
  if (disp || at === 1) p.text('−*ε*', x[0] + 0.02 * s, -e + 0.12 * e, ink, 'left', ...no);
  if (at >= 2) p.text('3*ε*', x[0] + 0.02 * s, 3.12 * e, ink, 'left', ...no);
  p.text('segment', (x[0] + Math.min(edge, wall)) / 2, 1.5 * e, ink, 'center', ...no);
  const yb = y[0] + 0.04 * (y[1] - y[0]);
  if (at >= 2) p.text('0.88*σ*', wall - 0.02 * s, yb, ink, 'right', ...no);
  p.text('*σ*', s + 0.02 * s, yb, ink, 'left', ...no);
  if (disp && at >= 2) p.text('*λσ*, not set', ls + 0.02 * s, yb, ink, 'left', ...no);
  p.axes();
  return p;
}

/**
 * Panel "Pair Potential" for the ideal gas: the same axes, greyed, and u(r) = 0 at every distance. No segment, no
 * step, no well and no d(T): the molecules are points that never meet.
 */
export function drawNoPotential(cv, sub, sc) {
  const s = sub.sigma, e = sub.eps, x = [0.5 * s, 2 * s], y = [-2.1 * e, 4 * e];
  const p = plot(cv, { x, y, xlabel: '*r* / Å', ylabel: '*u*(*r*)/*k* / K', xticks: ticks(x[0], x[1], 5, v => v.toFixed(1)), yticks: ticks(y[0], y[1], 5, v => v.toFixed(0)), scale: sc });
  p.shadeX(x[0], x[1], rgba(C['ink-300'], 0.1));
  p.line(x, [0, 0], TOTAL, CHART.lineData);
  p.text('no interaction: *u*(*r*) = 0 at every distance', (x[0] + x[1]) / 2, 1.6 * e, C['ink-500'], 'center', undefined, false);
  p.text('ideal gas', (x[0] + x[1]) / 2, 2.4 * e, C['ink-700'], 'center', p.font('annotation', 700), false);
  p.axes();
  return p;
}

/**
 * Panel "Pair Potential", second view: how d(T) comes from u(r) (Gross and Sadowski 2001, eq 2): d is the integral
 * of 1 − exp(−u/kT) from 0 to σ. That is 1 in the hard core, 1 − exp(−3ε/kT) on the step and 0 in the well, so the
 * shaded area is d itself, the width of a box of height 1. Hotter, the step lets more through and d shrinks; the
 * same curve at half and at twice T is drawn faintly.
 */
export function drawDiameter(cv, sub, T, sc, tu = KELVIN) {
  const s = sub.sigma, e = sub.eps, wall = 0.88 * s;
  const x = [0, 1.6 * s], y = [0, 1.18];
  const p = plot(cv, { x, y, xlabel: '*r* / Å', ylabel: '1 − exp(−*u*/*kT*) / –', xticks: ticks(x[0], x[1], 5, v => v.toFixed(1)), yticks: ticks(0, 1, 4, v => v.toFixed(2)), scale: sc });
  const { ctx, X, Y } = p, ink = C['ink-700'];
  const step = t => 1 - Math.exp(-3 * e / t);
  const curve = t => [[x[0], wall, wall, s, s, x[1]], [1, 1, step(t), step(t), 0, 0]];
  // the area under the current curve, which is d
  const [cx, cy] = curve(T);
  ctx.fillStyle = BACK_SEG; ctx.beginPath(); ctx.moveTo(X(x[0]), Y(0));
  for (let i = 0; i < 5; i++) ctx.lineTo(X(cx[i]), Y(cy[i]));
  ctx.lineTo(X(s), Y(0)); ctx.closePath(); ctx.fill();
  for (const [t, name] of [[T / 2, `*T*/2, ${tText(T / 2, tu)}`], [2 * T, `2*T*, ${tText(2 * T, tu)}`]]) {
    const [xs, ys] = curve(t);
    p.line(xs, ys, C['ink-300'], CHART.lineThin, CHART.dash);
    p.text(name, s + 0.03 * s, step(t) - 0.03, C['ink-500'], 'left', undefined, false);
  }
  p.line(cx, cy, TOTAL, CHART.lineData);
  const d = diameter(sub, T);
  // the box of height 1 with the same area
  guide(p, d, 0, d, 1, NOW); guide(p, x[0], 1, d, 1, NOW);
  p.vline(d, NOW, 1.5, [4, 3]);
  p.text(`*d*(*T*) = ${fmt(d, 3)} Å`, d, 1.1, NOW, 'right', undefined, false);
  p.text('shaded area = *d*', 0.45 * s, 0.5, ink, 'center', undefined, false);
  p.text('*T*', s + 0.03 * s, step(T) - 0.03, TOTAL, 'left', undefined, false);
  p.axes();
  return p;
}

/**
 * Panel "Terms over Density": ã (or its share of Z, the pressure over that of an ideal gas at the same density) of
 * every term that is on. mode 'each': each term by itself, with their sum dashed. mode 'sum': the terms added one
 * after the other in the order of the model, each band the step one term adds, so the last line is the sum. The
 * axis runs from no density (ideal gas) to the closest packing of spheres.
 */
export function drawTerms(cv, con, terms, what, mode, newest, mark, sc) {
  const on = TERMS.filter(t => terms[t]), base = what === 'Z' ? 1 : 0;
  const cum = [con.eta.map(() => base)];
  for (const t of on) cum.push(cum[cum.length - 1].map((v, i) => v + con[what][t][i]));
  const sum = cum[cum.length - 1];
  const ys = mode === 'sum' ? cum.flat() : [...on.flatMap(t => con[what][t].map(v => base + v)), ...sum];
  let lo = Math.min(0, ...ys), hi = Math.max(what === 'Z' ? 2 : 1, ...ys);
  // the hard-sphere term runs away towards close packing: keep the plot on the part that tells
  hi = Math.min(hi, what === 'Z' ? 20 : 12); lo = Math.max(lo, what === 'Z' ? -20 : -25);
  const pad = 0.06 * (hi - lo), y = [lo - pad, hi + pad], x = [0, 0.74];
  // for Z the ideal gas, 1, always gets its tick; a tick too close to it makes room
  let yticks = ticks(y[0], y[1], 5, v => String(+v.toFixed(2)));
  if (what === 'Z' && !yticks.some(([v]) => Math.abs(v - 1) < 1e-9)) {
    const step = yticks.length > 1 ? yticks[1][0] - yticks[0][0] : 1;
    yticks = [...yticks.filter(([v]) => Math.abs(v - 1) > 0.4 * step), [1, '1']];
  }
  const p = plot(cv, { x, y, xlabel: 'packing fraction *η* / –', ylabel: what === 'Z' ? '*Z* = *p*/(*ρkT*) / –' : '*ã* / –', xticks: ticks(0, 0.7, 7, v => v.toFixed(1)), yticks, scale: sc });
  const { ctx, X, Y, inner } = p;
  // where a polar term has left the range of its fit: hatched over the curves (below), with a note
  const offRuns = [];
  con.off?.forEach((o, i) => { if (!o) return; const last = offRuns.at(-1); if (last && last[1] === con.eta[i - 1]) last[1] = con.eta[i]; else offRuns.push([con.eta[i], con.eta[i]]); });
  p.hline(base);
  if (mode === 'sum') {
    on.forEach((t, k) => {
      const a = cum[k], b = cum[k + 1];
      ctx.save(); ctx.beginPath(); ctx.rect(inner.l, inner.t, inner.r - inner.l, inner.b - inner.t); ctx.clip();
      ctx.fillStyle = rgba(TERM_COLOR[t], 0.22); ctx.beginPath();
      con.eta.forEach((e, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(e), Y(b[i])));
      for (let i = con.eta.length - 1; i >= 0; i--) ctx.lineTo(X(con.eta[i]), Y(a[i]));
      ctx.closePath(); ctx.fill(); ctx.restore();
      p.line(con.eta, b, TERM_COLOR[t], t === newest ? CHART.lineHighlight : CHART.lineData);
    });
  } else {
    // each term by itself, on top of the ideal gas: for Z that is 1 + its share, so every line starts at the ideal gas
    for (const t of on) p.line(con.eta, con[what][t].map(v => base + v), TERM_COLOR[t], t === newest ? CHART.lineHighlight : CHART.lineData);
  }
  // the sum dashed; with no term on it is the ideal gas itself, a solid horizontal line
  p.line(con.eta, sum, TOTAL, CHART.lineData, on.length ? CHART.dash : []);
  for (const e of mark) p.vline(e, NOW, 1.2, [4, 3]);
  // the two ends of the axis: no density, and spheres packed as close as they go
  upright(p, 'ideal gas', 0, 14, C['ink-500']);
  upright(p, 'closest packing', 0.74, -6, C['ink-500']);
  // over the curves, which mean nothing there
  for (const [a, b] of offRuns) {
    ctx.save(); ctx.beginPath(); ctx.rect(X(a), inner.t, X(b) - X(a), inner.b - inner.t); ctx.clip();
    ctx.fillStyle = rgba(C.surface, 0.6); ctx.fillRect(X(a), inner.t, X(b) - X(a), inner.b - inner.t);
    ctx.strokeStyle = rgba(C['ink-500'], 0.35); ctx.lineWidth = 1;
    for (let k = X(a) - (inner.b - inner.t); k < X(b); k += 7) { ctx.beginPath(); ctx.moveTo(k, inner.b); ctx.lineTo(k + (inner.b - inner.t), inner.t); ctx.stroke(); }
    ctx.restore();
  }
  if (offRuns.length) { const [a, b] = offRuns.reduce((u, v) => (v[1] - v[0] > u[1] - u[0] ? v : u)); p.text('polar term out of range at this T', (a + b) / 2, y[1] - 0.07 * (y[1] - y[0]), C['ink-700'], 'center'); }
  p.axes();
  return p;
}

/** The envelope as a closed curve: up the vapour branch, down the liquid one; xs in mol/L, ys by the given map. */
const domeOf = (e, ys = q => q.T) => [[...e.pts.map(q => molL(q.rhoV)), ...e.pts.slice().reverse().map(q => molL(q.rhoL))], [...e.pts.map(ys), ...e.pts.slice().reverse().map(ys)]];
function fillDome(p, xs, ys) {
  const { ctx, X, Y, inner } = p;
  ctx.save(); ctx.beginPath(); ctx.rect(inner.l, inner.t, inner.r - inner.l, inner.b - inner.t); ctx.clip();
  ctx.fillStyle = TWO_PHASE; ctx.beginPath(); xs.forEach((v, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(v), Y(ys[i]))); ctx.closePath(); ctx.fill(); ctx.restore();
}
/** Dotted lines from the coexisting phases down to the density axis, each named at its foot; one row up where the two would meet. */
function dropLines(p, rv, rl, yv, y0, yr, values = true, col = NOW) {
  guide(p, rv, yv, rv, y0, col); guide(p, rl, yv, rl, y0, col);
  const tv = `*ρ*^V^${values ? ` = ${num(rv)}` : ''}`, tl = `*ρ*^L^${values ? ` = ${num(rl)}` : ''}`;
  const w = t => richText(p.ctx, t, 0, 0, p.font('annotation'), 'left', false);
  // the vapour label goes one row up where the two would meet
  const at = y0 + 0.05 * (yr[1] - yr[0]), close = p.X(rl) - p.X(rv) < w(tv) + w(tl) + 12;
  p.text(tv, rv, close ? at + 0.08 * (yr[1] - yr[0]) : at, col, 'left', undefined, false);
  p.text(tl, rl, at, col, 'right', undefined, false);
}

/**
 * Panel "Phase Envelope": temperature over density. The two-phase region shaded, the reference (the step before, or
 * the published fit) dashed, other parameter sets dotted, T as a line with the coexisting densities dropped to the
 * axis, and the state at T and p as a ring.
 */
export function drawEnvelope(cv, { env, ghost, others = [], T, sat, state, Tr, tu = KELVIN }, sc) {
  const all = [env, ghost, ...others].filter(Boolean);
  const rmax = Math.max(5, ...all.flatMap(e => e.pts.map(q => molL(q.rhoL)))) * 1.1;
  const y = Tr, x = [0, rmax];
  const p = plot(cv, { x, y, xlabel: 'density / mol L⁻¹', ylabel: `*T* / ${tu.u}`, xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: tTicks(y, tu), scale: sc });
  if (env) fillDome(p, ...domeOf(env));
  const mid = twoPhaseLabel(p, env, y);   // under the lines, which run over it
  const curve = (e, col, w, dash, mark) => { p.line(...domeOf(e), col, w, dash); if (mark) p.dot(molL(e.crit.rho), e.crit.T, col, dash.length ? 4 : CHART.marker); };
  for (const o of others) curve(o, C['ink-300'], CHART.lineThin, [1.5, 3], false);
  if (ghost) curve(ghost, C['ink-300'], CHART.lineData, CHART.dash, true);
  if (env) curve(env, TOTAL, CHART.lineData, [], true);
  p.line(x, [T, T], NOW, 1.2, [4, 3]);
  if (sat) {
    dropLines(p, molL(sat.rhoV), molL(sat.rhoL), T, y[0], y);
    p.dot(molL(sat.rhoV), T, NOW); p.dot(molL(sat.rhoL), T, NOW);
  }
  phaseLabels(p, env, x, y, T, mid);
  if (env) critLabel(p, molL(env.crit.rho), env.crit.T, y);
  if (state) stateMark(p, molL(state.rho), T);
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
 * supercritical above the critical point. A label is set only where it fits between the curve and the frame, and
 * away from the line of T and from the density labels at the foot.
 */
/**
 * "vapour + liquid" inside the dome, without a box: drawn before the lines so they run over it. Its place follows
 * the dome only (at the critical density, part way up from the lowest temperature of the envelope), so it stays put
 * while T moves. Its height, or null.
 */
function twoPhaseLabel(p, env, y) {
  if (!env) return null;
  const c = env.crit, lo = Math.max(env.pts[0].T, y[0]), mid = lo + 0.55 * (c.T - lo);
  if (p.Y(lo) - p.Y(c.T) < 40) return null;   // a dome squashed by a wide axis has no room for it
  p.text('vapour + liquid', molL(c.rho), mid, C['ink-500'], 'center', undefined, false);
  return mid;
}
function phaseLabels(p, env, x, y, T, mid) {
  const { ctx, X, Y, inner } = p, col = C['ink-500'], wid = s => richText(ctx, s, 0, 0, p.font('annotation'), 'left', false) + 8;
  const clear = t => Math.abs(Y(t) - Y(T)) > 18;
  if (!env) { p.text('gas at every temperature', (x[0] + x[1]) / 2, [0.75, 0.3].map(f => y[0] + f * (y[1] - y[0])).find(clear), col); return; }
  const c = env.crit, pts = env.pts.filter(q => q.T < c.T - 0.03 * (c.T - y[0]) && q.T > y[0] + 0.12 * (y[1] - y[0]) && clear(q.T));
  const free = pts.filter(q => mid == null || Math.abs(Y(q.T) - Y(mid)) > 20);
  const v = [...free].reverse().find(q => X(molL(q.rhoV)) - inner.l > wid('vapour'));
  if (v) p.text('vapour', molL(v.rhoV) / 2, v.T, col);
  else if (free.length) { const q = free[Math.floor(free.length * 0.2)]; p.text('← vapour', molL(q.rhoV) + 0.015 * (x[1] - x[0]), q.T, col, 'left', undefined, false); }
  const l = free.find(q => inner.r - X(molL(q.rhoL)) > wid('liquid') + 6 && q.T < c.T - 0.05 * (c.T - y[0]));
  if (l) p.text('liquid', (molL(l.rhoL) + x[1]) / 2, l.T, col);
  const sc = (c.T + y[1]) / 2;
  if (Y(c.T) - inner.t > 24 && clear(sc)) p.text('supercritical', Math.min(molL(c.rho) + 0.42 * (x[1] - x[0]), 0.84 * x[1]), sc - 5 * (y[1] - y[0]) / (inner.b - inner.t), col);
}

/** The pressure range of the isotherm, bar: up to 1.5 pc (or above the state), down far enough into the loop to keep p^sat off the axis. */
export function isoRange(iso, env, pBar) {
  const ps = iso.p.map(bar), pos = ps.filter((v, i) => iso.rho[i] > 0 && v > 0);
  const top = Math.max(env ? 1.5 * bar(env.crit.p) : 0.3 * Math.max(...pos), 1.3 * pBar);
  return [iso.sat ? Math.min(0, Math.max(Math.min(...ps), -0.6 * top)) : 0, top];
}

/** Whether two labels on a plot, each [text, x, y, align] in data units, would cover each other (with a small gap). */
function overlaps(p, a, b) {
  const box = ([t, x, y, al]) => {
    const w = richText(p.ctx, t, 0, 0, p.font('annotation'), 'left', false), px = p.X(x), py = p.Y(y);
    const l = al === 'center' ? px - w / 2 : al === 'right' ? px - w : px;
    return { l: l - 4, r: l + w + 4, t: py - 14 * p.scale, b: py + 5 * p.scale };
  };
  const u = box(a), v = box(b);
  return u.l < v.r && v.l < u.r && u.t < v.b && v.t < u.b;
}

/**
 * Panel "Isotherm": pressure over density at T. The whole two-phase region (the envelope in p and ρ) shaded and
 * dashed with its critical point; the isotherm's loop inside it dashed; the coexistence as a tie line at p^sat, its
 * densities dropped to the axis; the state at p as a ring.
 */
export function drawIsotherm(cv, { iso, ghost, env, state, pBar, pr, label = '' }, sc) {
  const x = [0, Math.max(...iso.rho.map(molL)) * 1.02], y = pr;
  const p = plot(cv, { x, y, xlabel: 'density / mol L⁻¹', ylabel: '*p* / bar', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: ticks(y[0], y[1], 5, v => (Math.abs(v) >= 100 ? v.toFixed(0) : +v.toPrecision(2) + '')), scale: sc });
  p.hline(0);
  if (env) {
    const [xs, ys] = domeOf(env, q => bar(q.p));
    fillDome(p, xs, ys);
    p.line(xs, ys, C['ink-500'], CHART.lineThin, CHART.dash);
    p.dot(molL(env.crit.rho), bar(env.crit.p), C['ink-700'], 4);
    critLabel(p, molL(env.crit.rho), bar(env.crit.p), y);
  }
  const draw = (it, col, w, faint) => {
    const xs = it.rho.map(molL), ps = it.p.map(bar), s = it.sat;
    if (!s || faint) { p.line(xs, ps, col, w, faint ? CHART.dash : []); return; }
    // the sampled points of each part, closed with the coexisting densities at p^sat: the liquid branch is steep,
    // so its first sampled point can lie far above the tie line
    const a = molL(s.rhoV), b = molL(s.rhoL), sp = bar(s.p), inside = xs.map(v => v > a && v < b);
    p.line([...xs.filter(v => v <= a), a], [...ps.filter((_, i) => xs[i] <= a), sp], col, w);
    p.line([a, ...xs.filter((_, i) => inside[i]), b], [sp, ...ps.filter((_, i) => inside[i]), sp], col, CHART.lineThin, CHART.dash);
    p.line([b, ...xs.filter(v => v >= b)], [sp, ...ps.filter((_, i) => xs[i] >= b)], col, w);
    p.line([a, b], [bar(s.p), bar(s.p)], NOW, CHART.lineData);
    p.dot(a, bar(s.p), NOW); p.dot(b, bar(s.p), NOW);
  };
  const col = C['ink-500'], s = iso.sat, span = y[1] - y[0];
  // the two-phase label first, without a box, so the isotherm and the tie line run over it; its place follows the
  // dome only (at the critical density, at 0.3 of the critical pressure), not the isotherm
  const two = env && 0.3 * bar(env.crit.p) > y[0] && p.Y(0) - p.Y(bar(env.crit.p)) > 60 ? { x: molL(env.crit.rho), y: 0.3 * bar(env.crit.p), s: 'vapour + liquid' } : null;
  if (two) p.text(two.s, two.x, two.y, col, 'center', undefined, false);
  if (ghost) draw(ghost, C['ink-300'], CHART.lineThin, true);
  draw(iso, TOTAL, CHART.lineData, false);
  if (s) {
    const a = molL(s.rhoV), b = molL(s.rhoL), ps = bar(s.p);
    dropLines(p, a, b, ps, y[0], y, false);
    // p^sat above the tie line at its liquid end, what the tie line is below it, liquid right of its branch;
    // the vapour is named by its density at the foot
    // where that would sit on the two-phase label, below the tie line instead, or else above it at its vapour end
    const sat = `*p*^sat^ = ${num(ps)} bar`, dy = 16 * p.scale * span / (p.inner.b - p.inner.t), dx = 0.01 * (x[1] - x[0]);
    const spots = [[b - dx, ps + 0.04 * span, 'right'], [b - dx, ps - dy, 'right'], [a + dx, ps + 0.04 * span, 'left'], [a + dx, ps - dy, 'left']];
    const spot = spots.find(([sx, sy, al]) => !two || !overlaps(p, [sat, sx, sy, al], [two.s, two.x, two.y, 'center'])) ?? spots[0];
    p.text(sat, spot[0], spot[1], NOW, spot[2], undefined, false);
    p.text('liquid', b + 0.5 * (x[1] - b), ps + 0.5 * (y[1] - ps), col);
  } else if (label) p.text(label, 0.5 * x[1], y[0] + 0.8 * span, col);
  if (state) stateMark(p, molL(state.rho), pBar);
  p.axes();
  return p;
}

/** Panel "Vapour Pressure": log p over T up to the critical point; the reference dashed, other sets dotted, 1 atm and T marked, the state at T and p as a ring. */
export function drawVapour(cv, { env, ghost, others = [], T, sat, state, pBar, tu = KELVIN }, sc) {
  const all = [env, ghost, ...others].filter(Boolean), lg = p => Math.log10(bar(p));
  // room right of the critical point for its name
  const t0 = Math.min(...all.map(e => e.pts[0].T)), tc = Math.max(...all.map(e => e.crit.T)), t1 = tc + 0.5 * (tc - t0);
  const lo = Math.floor(Math.min(...all.map(e => lg(e.pts[0].p)), -1, Math.log10(pBar))), hi = Math.ceil(Math.max(...all.map(e => lg(e.crit.p)), Math.log10(pBar)) + 0.2);
  const x = [Math.min(t0, T) * 0.97, Math.max(t1, T * 1.03)], y = [lo, hi];
  const stepT = hi - lo > 6 ? 2 : 1, yticks = [];
  for (let k = lo; k <= hi; k += stepT) yticks.push([k, k === 0 ? '1' : k === 1 ? '10' : '10' + String(k).split('').map(c => SUP[c]).join('')]);
  const p = plot(cv, { x, y, xlabel: `*T* / ${tu.u}`, ylabel: '*p* / bar', xticks: tTicks(x, tu), yticks, scale: sc });
  p.hline(Math.log10(1.01325));
  const curve = (e, col, w, dash, mark) => { p.line(e.pts.map(q => q.T), e.pts.map(q => lg(q.p)), col, w, dash); if (mark) p.dot(e.crit.T, lg(e.crit.p), col, dash.length ? 4 : CHART.marker); };
  for (const o of others) curve(o, C['ink-300'], CHART.lineThin, [1.5, 3], false);
  if (ghost) curve(ghost, C['ink-300'], CHART.lineData, CHART.dash, true);
  if (env) curve(env, TOTAL, CHART.lineData, [], true);
  p.line([T, T], y, NOW, 1.2, [4, 3]);
  if (sat) p.dot(T, lg(sat.p), NOW);
  p.text('1 atm', x[1] - 0.02 * (x[1] - x[0]), Math.log10(1.01325) - 0.07 * (hi - lo), C['ink-500'], 'right');
  p.text('liquid', x[0] + 0.12 * (x[1] - x[0]), y[1] - 0.12 * (y[1] - y[0]), C['ink-500']);
  p.text('vapour', x[1] - 0.12 * (x[1] - x[0]), y[0] + 0.12 * (y[1] - y[0]), C['ink-500']);
  if (env) critLabel(p, env.crit.T + 9 * (x[1] - x[0]) / (p.inner.r - p.inner.l), lg(env.crit.p), y, true);
  if (state) stateMark(p, T, Math.log10(pBar));
  p.axes();
  grip(p, p.X(T), NOW);
  p.xRange = x;   // for dragging T
  p.crit = env ? { x: p.X(env.crit.T), y: p.Y(lg(env.crit.p)), T: env.crit.T } : null;
  return p;
}
