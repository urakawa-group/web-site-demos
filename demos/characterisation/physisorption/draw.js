/**
 * Drawing for the physisorption pages: the pore size distribution, the pores to scale, the isotherm and what it
 * is made of, and the plot of a line fit (BET, Langmuir, Freundlich, Temkin, t-plot). No engine in here: a page hands over what material.js and methods.js
 * computed and gets the plot back (for dragging its rulers).
 */
import { C, CHART } from '../../../assets/tokens.js';
import { plot, ticks, rgba, richText } from '../../../assets/plot.js';
import { grip } from '../../../assets/workbench.js';
import { logNormal } from '../../../assets/lineshapes.js';
import { STP_TO_LIQ, W_HYST, widthAt, fillWidth, fillPressure } from './sorption.js';

/**
 * One colour per part of the solid on every page; green is the ruler. Blue is kept for the adsorbed nitrogen
 * (LIQUID) and the micropores, so no population of cylinders is blue.
 */
export const COLOR = { A: C['data-a'], B: C['data-c'], C: C['data-d'], micro: C['data-b'], ext: C['ink-500'] };
export const LIQUID = C['data-e'];
/**
 * What a fit marks is never in the colour of a species: the points inside the chosen range are green, like the
 * range itself, and the fitted equation is a dark dashed line.
 */
export const FITTED = C['data-highlight'], MODEL = C['ink-700'];
export const TOTAL = C['ink-900'];
export const NOW = C['data-highlight'];
const L = Math.log10, lab = (v, d = 2) => String(+v.toFixed(d)), no = [undefined, false];
const W_RANGE = [0.5, 300];   // nm, the width axis
const W_TICKS = [0.5, 1, 2, 5, 10, 20, 50, 100, 300].map(v => [L(v), String(v)]);
const X_LOG = [-4, 0], X_LOG_TICKS = [[-4, '0.0001'], [-3, '0.001'], [-2, '0.01'], [-1, '0.1'], [0, '1']];
const P_LABEL = 'relative pressure *x* = *p*/*p*° / –', N_LABEL = 'N₂ adsorbed / cm³ g⁻¹';
const gas = v => v / STP_TO_LIQ;
/** A vertical ruler with its grip at a position on the x axis of plot p. */
function ruler(p, at, y) { p.line([at, at], y, NOW, 1.2, [4, 3]); }

/** dV/dlog₁₀w of a log-normal population at width w. */
const density = (q, w) => Math.LN10 * w * logNormal(w, q.w, q.s, q.V);   // dV/dlog₁₀w = ln 10 · w · dV/dw

/**
 * The pore size distribution over the width on a log axis, with the IUPAC classes behind it. Each population in
 * its colour, their sum black where there is more than one; the micropore volume written in its class (the
 * model gives micropores no width). ruler: { x, n, film } draws the width of the open cylinder that fills (n = 1)
 * or empties (n = 2) at x under the film t(x) of the solid. filled: { pops, x, branch } paints under each
 * population the part of its pores that is full at x on that branch, class by class as the isotherm counts them,
 * so pores closed at one end or behind a neck show as the solid has them and not as the ruler would.
 * found: BJH classes, drawn as a stepped line over the populations.
 */
export function drawPsd(cv, { s, ruler: r = null, found = null, filled = null, stacked = false }, sc) {
  const on = s.modes.filter(q => q.on && q.V > 0), ws = Array.from({ length: 360 }, (_, i) => W_RANGE[0] * (W_RANGE[1] / W_RANGE[0]) ** (i / 359));
  const each = on.map(q => ws.map(w => density(q, w))), sum = ws.map((_, i) => each.reduce((a, e) => a + e[i], 0));
  const top = Math.max(...sum, ...(found ? found.map(c => c.dens) : [0]), 0.1) * 1.35,   // head room for the two rows of labels
  y = [0, top], x = W_RANGE.map(L);
  const p = plot(cv, { x, y, xlabel: 'pore width *w* / nm', ylabel: 'd*V*/dlog *w* / cm³ g⁻¹', xticks: W_TICKS, yticks: ticks(0, top, 5, v => lab(v, top < 1 ? 2 : 1)), scale: sc });
  p.shadeX(x[0], L(2), rgba(COLOR.micro, 0.1)); p.shadeX(L(50), x[1], rgba(C['ink-500'], 0.1));
  for (const [name, a, b] of [['micropores', 0.5, 2], ['mesopores', 2, 50], ['macropores', 50, 300]]) p.text(name, (L(a) + L(b)) / 2, 0.9 * top, C['ink-500'], 'center', ...no);
  if (s.vmic + s.vmic2 > 0) p.text(`${lab(s.vmic + s.vmic2, 3)} cm³ g⁻¹`, (L(0.5) + L(2)) / 2, 0.5 * top, COLOR.micro, 'center', p.font('annotation', 600), false);
  if (filled) for (const pop of filled.pops) {
    const k = on.indexOf(pop.mode), c = pop.cls, at = filled.branch === 'ads' ? pop.fill.ads : pop.fill.des; if (k < 0) continue;
    // the full share of the pore volume at each width of the population (several neck classes can share a width)
    const share = new Map();
    for (let i = 0; i < c.w.length; i++) { const e = share.get(c.w[i]) ?? [0, 0]; e[0] += c.v[i]; if (filled.x >= at[i]) e[1] += c.v[i]; share.set(c.w[i], e); }
    const cw = [...share.keys()], cf = cw.map(w => share.get(w)[1] / share.get(w)[0]);
    const full = w => { if (w < cw[0] || w > cw[cw.length - 1]) return 0; let j = 0; while (j < cw.length - 1 && Math.abs(L(cw[j + 1]) - L(w)) < Math.abs(L(cw[j]) - L(w))) j++; return cf[j]; };
    const { ctx } = p;
    ctx.fillStyle = rgba(LIQUID, 0.4); ctx.beginPath(); ctx.moveTo(p.X(L(ws[0])), p.Y(0));
    ws.forEach((w, i) => ctx.lineTo(p.X(L(w)), p.Y(each[k][i] * full(w))));
    ctx.lineTo(p.X(L(ws[ws.length - 1])), p.Y(0)); ctx.closePath(); ctx.fill();
  }
  if (stacked) {
    // each population a pale area on top of the ones before, its own colour on its upper edge; the top is the sum
    const { ctx } = p, below = ws.map(() => 0);
    on.forEach((q, k) => {
      const above = below.map((b, i) => b + each[k][i]);
      ctx.fillStyle = rgba(COLOR[q.key], 0.3); ctx.beginPath();
      ws.forEach((w, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, p.X(L(w)), p.Y(above[i])));
      for (let i = ws.length - 1; i >= 0; i--) ctx.lineTo(p.X(L(ws[i])), p.Y(below[i]));
      ctx.closePath(); ctx.fill();
      p.line(ws.map(L), above, COLOR[q.key], CHART.lineThin);
      above.forEach((v, i) => { below[i] = v; });
    });
  } else {
    on.forEach((q, k) => p.line(ws.map(L), each[k], COLOR[q.key], found ? CHART.lineThin : CHART.lineData));
    if (on.length > 1 && !found) p.line(ws.map(L), sum, TOTAL, CHART.lineThin, CHART.dash);
  }
  // each population named on its peak, in its colour, instead of in a legend
  { const below = ws.map(() => 0);
    on.forEach((q, k) => {
      const i = each[k].reduce((a, v, j) => (v > each[k][a] ? j : a), 0), y = (stacked ? below[i] : 0) + each[k][i];
      if (stacked) each[k].forEach((v, j) => { below[j] += v; });
      p.text(q.label, L(ws[i]), Math.min(y + 0.05 * top, 0.84 * top), COLOR[q.key], 'center', p.font('annotation', 600), false);
    }); }
  if (found?.length) {
    const xs = [], ys = [];
    for (const c of found) { xs.push(L(c.wHi), L(c.wLo)); ys.push(c.dens, c.dens); }
    p.line(xs, ys, TOTAL, CHART.lineData);
  }
  if (r) {
    const w = r.n === 1 ? fillWidth(r.x, r.film) : widthAt(r.x, 2, r.film);
    if (w > W_RANGE[0] && w < W_RANGE[1]) {
      ruler(p, L(w), y);
      // the label goes to the side away from the nearest peak, below the row of the class names
      const near = on.reduce((a, q) => (a == null || Math.abs(L(q.w) - L(w)) < Math.abs(L(a.w) - L(w)) ? q : a), null);
      const side = near ? (near.w >= w ? 'right' : 'left') : L(w) > 1.6 ? 'right' : 'left', gap = 0.012 * (x[1] - x[0]);
      // between the two pressures of a W_HYST cylinder no pore of this model fills: the ruler waits there, and says until when
      const waits = r.n === 1 && w === W_HYST && widthAt(r.x, 2, r.film) > W_HYST;
      p.waitsUntil = waits ? fillPressure(W_HYST * 1.0001, r.film) : null;   // for the page to say so under the title
      p.text(`*w* = ${lab(w, w < 10 ? 2 : 1)} nm`, L(w) + (side === 'left' ? gap : -gap), 0.76 * top, NOW, side, ...no);
    }
    p.rulerAt = w > W_RANGE[0] && w < W_RANGE[1] ? p.X(L(w)) : null;
  }
  p.axes();
  if (r && p.rulerAt != null) grip(p, p.rulerAt, NOW);
  /** The width under a pixel position of this plot, in nm. */
  p.widthAt = px => 10 ** p.xAt(px);
  return p;
}

/**
 * The open surface and one pore of each population, cut across and to one scale, at x on one branch: the wall of
 * a pore in the colour of its population, the adsorbed nitrogen blue. A pore that has not filled shows its film
 * and an empty core.
 */
export function drawPores(cv, { s, S, x, branch }, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p;
  const t = S.film(x), pops = S.pops, cells = pops.length + 1, cw = W / cells, wide = Math.max(4, ...pops.map(q => q.mode.w));
  const wall = 0.07 * wide, px = Math.min(0.78 * cw, 0.58 * H) / (wide + 2 * wall), cy = 0.43 * H, font = p.font('annotation'), bold = p.font('annotation', 600);
  // a phase is a pale fill; a line is drawn only where two phases meet: solid where a wall ends, dashed where
  // liquid meets gas. Where the sketch only cuts through a phase (the sides of the slab, the outside of a wall)
  // there is no line.
  const SOLID = C['ink-500'], fillOf = col => rgba(col, 0.3), ring = (cx, r, col, dash = []) => { ctx.strokeStyle = col; ctx.lineWidth = 1.5 * sc; ctx.setLineDash(dash); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]); };
  const edge = (x0, x1, y, col, dash = []) => { ctx.strokeStyle = col; ctx.lineWidth = 1.5 * sc; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]); };
  const DASH = [5 * sc, 3 * sc];
  const under = (cx, lines, colour) => lines.forEach((txt, k) => { ctx.fillStyle = k ? C['ink-700'] : colour; richText(ctx, txt, cx, 0.82 * H + k * 16 * sc, k ? font : bold, 'center'); });
  // the open surface: a slab with its film on top
  { const cx = cw / 2, half = 0.3 * cw, base = cy + 0.5 * wide * px * 0.5;
    ctx.fillStyle = fillOf(SOLID); ctx.fillRect(cx - half, base, 2 * half, wall * px);
    ctx.fillStyle = fillOf(LIQUID); ctx.fillRect(cx - half, base - t * px, 2 * half, t * px);
    edge(cx - half, cx + half, base, SOLID); edge(cx - half, cx + half, base - t * px, LIQUID, DASH);
    under(cx, ['open surface', `film *t* = ${lab(t)} nm`, `area ${lab(S.truth.aExt, 0)} m² g⁻¹`], COLOR.ext); }
  pops.forEach((q, k) => {
    const cx = (k + 1.5) * cw, R = q.mode.w / 2, full = x >= (branch === 'ads' ? q.fillsAt : q.emptiesAt) || R <= t, col = COLOR[q.key];
    // the wall as a pale ring (its outside is where the sketch ends), the liquid inside it, the gas in the core
    ctx.fillStyle = fillOf(col); ctx.beginPath(); ctx.arc(cx, cy, (R + wall) * px, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = C.surface; ctx.beginPath(); ctx.arc(cx, cy, R * px, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = fillOf(LIQUID); ctx.beginPath(); ctx.arc(cx, cy, R * px, 0, 2 * Math.PI); ctx.fill();
    if (!full) { ctx.fillStyle = C.surface; ctx.beginPath(); ctx.arc(cx, cy, (R - t) * px, 0, 2 * Math.PI); ctx.fill(); ring(cx, (R - t) * px, LIQUID, DASH); }
    ring(cx, R * px, col);
    under(cx, [`${q.key} | ${lab(q.mode.w, 1)} nm`, full ? 'full' : `core 2*r* = ${lab(2 * (R - t))} nm`, `walls ${lab(S.truth.aOf[q.key] ?? 0, 0)} m² g⁻¹`], col);
  });
  ctx.fillStyle = C['ink-500'];
  richText(ctx, `*p*/*p*° = ${lab(x, 3)}, ${branch === 'ads' ? 'adsorption' : 'desorption'} | surface outside micropores ${lab(S.truth.aOut, 0)} m² g⁻¹`, W / 2, 0.08 * H, font, 'center');
  return p;
}

/**
 * The isotherm over p/p° (logx: on a log axis). lines: [{ ys, color, w, dash }] in liquid volume over S.x;
 * points: [{ x, n, color }] in cm³ STP; bands: [[lo, hi]] shaded ranges; rulers: x values with a grip; dot: [x, V];
 * model: n(x) in cm³ STP of a fitted equation, drawn dashed over the whole axis. stack: [{ ys, color }] in liquid
 * volume over S.x, drawn as filled areas one on top of the other, each with its upper edge in its colour: the top
 * of the last is their sum.
 */
export function drawIsotherm(cv, { S, lines, points = [], bands = [], rulers = [], dot = null, logx = false, model = null, stack = null }, sc) {
  const X = v => (logx ? L(Math.max(v, 1e-4)) : v), x = logx ? X_LOG : [0, 1];
  const top = Math.max(...S.ads, ...points.flatMap(q => q.n.map(v => v * STP_TO_LIQ)), 1e-3), y = [0, gas(top) * 1.08];
  const p = plot(cv, { x, y, xlabel: P_LABEL, ylabel: N_LABEL, xticks: logx ? X_LOG_TICKS : ticks(0, 1, 5, v => lab(v, 1)), yticks: ticks(0, y[1], 5, v => lab(v, y[1] < 5 ? 1 : 0)), scale: sc });
  for (const [lo, hi] of bands) p.shadeX(X(lo), X(hi), rgba(NOW, 0.1));
  const xs = S.x.map(X);
  if (stack) {
    const { ctx } = p, below = S.x.map(() => 0);
    for (const part of stack) {
      const above = below.map((b, i) => b + part.ys[i]);
      ctx.fillStyle = rgba(part.color, 0.3); ctx.beginPath();
      xs.forEach((v, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, p.X(v), p.Y(gas(above[i]))));
      for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(p.X(xs[i]), p.Y(gas(below[i])));
      ctx.closePath(); ctx.fill();
      p.line(xs, above.map(gas), part.color, CHART.lineThin);
      above.forEach((v, i) => { below[i] = v; });
    }
  }
  for (const l of lines) p.line(xs, l.ys.map(gas), l.color, l.w ?? CHART.lineData, l.dash ?? []);
  if (model) { const ok = S.x.map((v, k) => [xs[k], model(v)]).filter(q => Number.isFinite(q[1])); p.line(ok.map(q => q[0]), ok.map(q => q[1]), MODEL, CHART.lineThin, CHART.dash); }
  for (const q of points) q.x.forEach((v, k) => p.dot(X(v), q.n[k], q.color, 2.6));
  for (const r of rulers) ruler(p, X(r), y);
  if (dot) p.dot(X(dot[0]), gas(dot[1]), NOW);
  p.axes();
  for (const r of rulers) grip(p, p.X(X(r)), NOW);
  p.logx = logx;
  /** The p/p° under a pixel position of this plot, and the pixel of a p/p° (the names drawFit uses too). */
  p.valueAt = px => (logx ? 10 ** p.xAt(px) : p.xAt(px));
  p.coordAt = p.valueAt; p.at = v => p.X(X(v));
  return p;
}

/**
 * Points with a line through some of them, and the two ends of the fitted range as rulers: the BET plot, the
 * Langmuir, Freundlich and Temkin plots, Rouquerol's transform and the t-plot are all this.
 *   X, Y      the coordinates of every point; shown: the indices drawn; fitted: the indices the line is through
 *   line      { s, i } of Y = s X + i, or null for none; origin: also mark its intercept at X = 0
 *   xr        the range of the x axis; to: the plot position of a coordinate (log₁₀ for a log axis), from: its inverse
 *   ends      the two ends of the range, as coordinates X; labels: [x label, y label]; xticks: ticks, or made here
 *   note      { k, text }: a text at point k
 *   second    { s, i }: a second line, dashed, to compare with the first (the single-point BET line)
 * Returns the plot with at(X), the pixel of a coordinate, and coordAt(px), the coordinate under a pixel.
 */
export function drawFit(cv, { X, Y, shown, fitted, line = null, origin = false, xr, to = v => v, from = v => v, ends, labels, xticks = null, note = null, second = null }, sc) {
  const vals = shown.map(k => Y[k]).filter(Number.isFinite), at0 = origin && line ? line.i : 0;
  const lowest = Math.min(0, at0, ...vals), top = Math.max(...vals, 1e-9), span = top - lowest, y = [lowest - (lowest < 0 ? 0.08 * span : 0), top + 0.12 * span];
  const d = span < 0.02 ? 4 : span < 0.2 ? 3 : span < 2 ? 2 : span < 20 ? 1 : 0;
  const p = plot(cv, { x: xr, y, xlabel: labels[0], ylabel: labels[1], xticks: xticks ?? ticks(xr[0], xr[1], 5, v => lab(v, 2)), yticks: ticks(y[0], y[1], 5, v => lab(v, d)), scale: sc });
  p.shadeX(to(ends[0]), to(ends[1]), rgba(NOW, 0.1));
  if (lowest < 0) p.hline(0);
  if (line) {
    // sampled along the axis, so the line of a fit is drawn as the curve it is on a log axis
    const xs = Array.from({ length: 80 }, (_, k) => xr[0] + (xr[1] - xr[0]) * k / 79);
    p.line(xs, xs.map(v => line.s * from(v) + line.i), TOTAL, CHART.lineThin);
    if (origin) p.dot(to(0), line.i, TOTAL, 3.4);
  }
  if (second) {
    const xs = Array.from({ length: 80 }, (_, k) => xr[0] + (xr[1] - xr[0]) * k / 79);
    p.line(xs, xs.map(v => second.s * from(v) + second.i), NOW, CHART.lineThin, [5, 3]);
  }
  const inFit = new Set(fitted);
  for (const k of shown) if (Number.isFinite(Y[k])) p.dot(to(X[k]), Y[k], inFit.has(k) ? FITTED : C['ink-300'], inFit.has(k) ? 3.4 : 2.4);
  if (note) p.text(note.text, to(X[note.k]), Y[note.k] + 0.06 * span, C['ink-700'], to(X[note.k]) > (xr[0] + xr[1]) / 2 ? 'right' : 'left', ...no);
  for (const e of ends) ruler(p, to(e), y);
  p.axes();
  for (const e of ends) grip(p, p.X(to(e)), NOW);
  p.at = v => p.X(to(v));
  p.coordAt = px => from(p.xAt(px));
  return p;
}

const P_MMHG = 'pressure *p* / mmHg';
/**
 * The axis of the plot in which a fit is a line: the range of pressure shown is x = 0.001 to 0.5 for every kind.
 * p0: the saturation pressure in mmHg. Returns { xr, to, from, xticks, labels } for drawFit.
 */
export function fitAxis(kind, logx, p0) {
  if (kind === 'langmuir') return { xr: [0, 0.5 * p0], labels: [P_MMHG, '*p*/*n* / mmHg g cm⁻³'], xticks: ticks(0, 0.5 * p0, 5, v => lab(v, 0)) };
  if (kind === 'freundlich') return { xr: [L(0.001 * p0), L(0.5 * p0)], labels: ['log (*p* / mmHg) / –', 'log (*n* / cm³ g⁻¹) / –'] };
  if (kind === 'temkin') return { xr: [Math.log(0.001 * p0), Math.log(0.5 * p0)], labels: ['ln (*p* / mmHg) / –', N_LABEL] };
  const y = kind === 'rouquerol' ? '*n*(1 − *x*) / cm³ g⁻¹' : '*x*/[*n*(1 − *x*)] / g cm⁻³';
  return logx ? { xr: [-3.2, L(0.5)], to: L, from: v => 10 ** v, xticks: X_LOG_TICKS.filter(q => q[0] >= -3), labels: [P_LABEL, y] } : { xr: [0, 0.5], labels: [P_LABEL, y], xticks: ticks(0, 0.5, 5, v => lab(v, 1)) };
}
/** The axis of the t-plot. */
export const T_AXIS = { xr: [0, 1.2], labels: ['film thickness *t* / nm', N_LABEL], xticks: ticks(0, 1.2, 6, v => lab(v, 1)) };
