/**
 * Drawing for the physisorption pages: the pore size distribution, the pores to scale, the isotherm and what it
 * is made of, the BET plot and the t-plot. No engine in here: a page hands over what material.js and methods.js
 * computed and gets the plot back (for dragging its rulers).
 */
import { C, CHART } from '../../../assets/tokens.js';
import { plot, ticks, rgba, richText } from '../../../assets/plot.js';
import { grip } from '../../../assets/workbench.js';
import { FILMS, STP_TO_LIQ, widthAt } from './sorption.js';

/** One colour per part of the solid on every page; green is the ruler. */
export const COLOR = { A: C['data-a'], B: C['data-b'], C: C['data-c'], micro: C['data-d'], ext: C['ink-500'] };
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
const density = (q, w) => q.V * Math.LN10 / (q.s * Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * (Math.log(w / q.w) / q.s) ** 2);

/**
 * The pore size distribution over the width on a log axis, with the IUPAC classes behind it. Each population in
 * its colour, their sum black where there is more than one; the micropore volume written in its class (the
 * model gives micropores no width). ruler: { x, n } draws the width that fills (n = 1) or empties (n = 2) at x.
 * found: BJH classes, drawn as a stepped line over the populations.
 */
export function drawPsd(cv, { s, ruler: r = null, found = null }, sc) {
  const on = s.modes.filter(q => q.on && q.V > 0), ws = Array.from({ length: 360 }, (_, i) => W_RANGE[0] * (W_RANGE[1] / W_RANGE[0]) ** (i / 359));
  const each = on.map(q => ws.map(w => density(q, w))), sum = ws.map((_, i) => each.reduce((a, e) => a + e[i], 0));
  const top = Math.max(...sum, ...(found ? found.map(c => c.dens) : [0]), 0.1) * 1.18, y = [0, top], x = W_RANGE.map(L);
  const p = plot(cv, { x, y, xlabel: 'pore width *w* / nm', ylabel: 'd*V*/dlog *w* / cm³ g⁻¹', xticks: W_TICKS, yticks: ticks(0, top, 5, v => lab(v, top < 1 ? 2 : 1)), scale: sc });
  p.shadeX(x[0], L(2), rgba(COLOR.micro, 0.1)); p.shadeX(L(50), x[1], rgba(C['ink-500'], 0.1));
  for (const [name, a, b] of [['micropores', 0.5, 2], ['mesopores', 2, 50], ['macropores', 50, 300]]) p.text(name, (L(a) + L(b)) / 2, 0.93 * top, C['ink-500'], 'center', ...no);
  if (s.vmic > 0) p.text(`${lab(s.vmic, 3)} cm³ g⁻¹`, (L(0.5) + L(2)) / 2, 0.5 * top, COLOR.micro, 'center', p.font('annotation', 600), false);
  on.forEach((q, k) => p.line(ws.map(L), each[k], COLOR[q.key], found ? CHART.lineThin : CHART.lineData));
  if (on.length > 1 && !found) p.line(ws.map(L), sum, TOTAL, CHART.lineThin, CHART.dash);
  if (found?.length) {
    const xs = [], ys = [];
    for (const c of found) { xs.push(L(c.wHi), L(c.wLo)); ys.push(c.dens, c.dens); }
    p.line(xs, ys, TOTAL, CHART.lineData);
  }
  if (r) {
    const w = widthAt(r.x, r.n);
    if (w > W_RANGE[0] && w < W_RANGE[1]) {
      p.shadeX(x[0], L(w), rgba(NOW, 0.08));
      ruler(p, L(w), y);
      p.text(`*w* = ${lab(w, w < 10 ? 2 : 1)} nm`, L(w), 0.8 * top, NOW, L(w) > 1.6 ? 'right' : 'left', ...no);
    }
    p.rulerAt = w > W_RANGE[0] && w < W_RANGE[1] ? p.X(L(w)) : null;
  }
  p.axes();
  if (r && p.rulerAt != null) grip(p, p.rulerAt, NOW);
  p.xRange = x;
  return p;
}

/**
 * The open surface and one pore of each population, cut across and to one scale, at x on one branch: the wall
 * grey, the liquid in the colour of the population. A pore that has not filled shows its film and an empty core.
 */
export function drawPores(cv, { s, S, x, branch }, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p;
  const t = FILMS.hj(x), pops = S.pops, cells = pops.length + 1, cw = W / cells, wide = Math.max(4, ...pops.map(q => q.mode.w));
  const wall = 0.07 * wide, px = Math.min(0.78 * cw, 0.58 * H) / (wide + 2 * wall), cy = 0.44 * H, font = p.font('annotation'), bold = p.font('annotation', 600);
  const WALL = rgba(C['ink-500'], 0.55);
  const under = (cx, lines, colour) => lines.forEach((txt, k) => { ctx.fillStyle = k ? C['ink-700'] : colour; richText(ctx, txt, cx, 0.86 * H + k * 17 * sc, k ? font : bold, 'center'); });
  // the open surface: a slab with its film on top
  { const cx = cw / 2, half = 0.3 * cw, base = cy + 0.5 * wide * px * 0.5;
    ctx.fillStyle = WALL; ctx.fillRect(cx - half, base, 2 * half, wall * px);
    ctx.fillStyle = rgba(COLOR.ext, 0.4); ctx.fillRect(cx - half, base - t * px, 2 * half, t * px);
    under(cx, ['open surface', `film *t* = ${lab(t)} nm`], COLOR.ext); }
  pops.forEach((q, k) => {
    const cx = (k + 1.5) * cw, R = q.mode.w / 2, mid = q.cls.w.length >> 1, full = x >= q.fill[branch][mid], col = COLOR[q.key];
    ctx.strokeStyle = WALL; ctx.lineWidth = wall * px; ctx.beginPath(); ctx.arc(cx, cy, (R + wall / 2) * px, 0, 2 * Math.PI); ctx.stroke();
    ctx.fillStyle = rgba(col, 0.5); ctx.beginPath(); ctx.arc(cx, cy, R * px, 0, 2 * Math.PI); ctx.fill();
    if (!full && R > t) { ctx.fillStyle = C.surface; ctx.beginPath(); ctx.arc(cx, cy, (R - t) * px, 0, 2 * Math.PI); ctx.fill(); }
    under(cx, [`${q.key} · ${lab(q.mode.w, 1)} nm`, full || R <= t ? 'full' : `core 2*r* = ${lab(2 * (R - t))} nm`], col);
  });
  ctx.fillStyle = C['ink-500'];
  richText(ctx, `*p*/*p*° = ${lab(x, 3)}, ${branch === 'ads' ? 'adsorption' : 'desorption'}`, W / 2, 0.08 * H, font, 'center');
  return p;
}

/**
 * The isotherm over p/p° (logx: on a log axis). lines: [{ ys, color, w, dash }] in liquid volume over S.x;
 * points: [{ x, n, color }] in cm³ STP; bands: [[lo, hi]] shaded ranges; rulers: x values with a grip; dot: [x, V].
 */
export function drawIsotherm(cv, { S, lines, points = [], bands = [], rulers = [], dot = null, logx = false }, sc) {
  const X = v => (logx ? L(Math.max(v, 1e-4)) : v), x = logx ? X_LOG : [0, 1];
  const top = Math.max(...S.ads, ...points.flatMap(q => q.n.map(v => v * STP_TO_LIQ)), 1e-3), y = [0, gas(top) * 1.08];
  const p = plot(cv, { x, y, xlabel: P_LABEL, ylabel: N_LABEL, xticks: logx ? X_LOG_TICKS : ticks(0, 1, 5, v => lab(v, 1)), yticks: ticks(0, y[1], 5, v => lab(v, y[1] < 5 ? 1 : 0)), scale: sc });
  for (const [lo, hi] of bands) p.shadeX(X(lo), X(hi), rgba(NOW, 0.1));
  const xs = S.x.map(X);
  for (const l of lines) p.line(xs, l.ys.map(gas), l.color, l.w ?? CHART.lineData, l.dash ?? []);
  for (const q of points) q.x.forEach((v, k) => p.dot(X(v), q.n[k], q.color, 2.6));
  for (const r of rulers) ruler(p, X(r), y);
  if (dot) p.dot(X(dot[0]), gas(dot[1]), NOW);
  p.axes();
  for (const r of rulers) grip(p, p.X(X(r)), NOW);
  p.xRange = x; p.logx = logx;
  /** The p/p° under a pixel position of this plot. */
  p.valueAt = px => { const v = x[0] + Math.min(1, Math.max(0, (px - p.inner.l) / (p.inner.r - p.inner.l))) * (x[1] - x[0]); return logx ? 10 ** v : v; };
  return p;
}

/**
 * The BET plot, x/[n(1 − x)] over x, or Rouquerol's transform n(1 − x): the fitted points filled, the others
 * small and grey, the line of the fit, the two ends of the range as rulers. B: bet() of methods.js.
 */
export function drawBet(cv, { B, x, lo, hi, view, logx }, sc) {
  const X = v => (logx ? L(Math.max(v, 1e-4)) : v), xr = logx ? [-3.2, L(0.5)] : [0, 0.5], shown = x.map((v, k) => k).filter(k => x[k] <= 0.5);
  const ys = view === 'bet' ? B.y : B.rouq, vals = shown.map(k => ys[k]), lowest = Math.min(0, ...vals), top = Math.max(...vals) * 1.12, y = [lowest * 1.1, top];
  const d = top < 0.02 ? 4 : top < 0.2 ? 3 : top < 20 ? 1 : 0;
  const p = plot(cv, { x: xr, y, xlabel: P_LABEL, ylabel: view === 'bet' ? '*x*/[*n*(1 − *x*)] / g cm⁻³' : '*n*(1 − *x*) / cm³ g⁻¹', xticks: logx ? X_LOG_TICKS.filter(q => q[0] >= -3) : ticks(0, 0.5, 5, v => lab(v, 1)), yticks: ticks(y[0], top, 5, v => lab(v, d)), scale: sc });
  p.shadeX(X(lo), X(hi), rgba(NOW, 0.1));
  if (lowest < 0) p.hline(0);
  if (view === 'bet' && B.ok) { const xs = Array.from({ length: 60 }, (_, i) => (logx ? 10 ** (xr[0] + (xr[1] - xr[0]) * i / 59) : 0.5 * i / 59)); p.line(xs.map(X), xs.map(v => B.s * v + B.i), TOTAL, CHART.lineThin); }
  const inFit = new Set(B.idx);
  for (const k of shown) p.dot(X(x[k]), ys[k], inFit.has(k) ? COLOR.A : C['ink-300'], inFit.has(k) ? 3.4 : 2.4);
  if (view === 'rouquerol' && B.ok) { const k = shown.reduce((a, b) => (ys[b] > ys[a] ? b : a), shown[0]); p.text(`maximum at ${lab(x[k], 3)}`, X(x[k]), ys[k] + 0.05 * (top - y[0]), C['ink-700'], x[k] > 0.3 ? 'right' : 'left', ...no); }
  for (const r of [lo, hi]) ruler(p, X(r), y);
  p.axes();
  for (const r of [lo, hi]) grip(p, p.X(X(r)), NOW);
  p.valueAt = px => { const v = xr[0] + Math.min(1, Math.max(0, (px - p.inner.l) / (p.inner.r - p.inner.l))) * (xr[1] - xr[0]); return logx ? 10 ** v : v; };
  p.at = v => p.X(X(v));
  return p;
}

/** The t-plot: n over the film thickness t of a flat surface, the fitted points filled, the line drawn back to t = 0. */
export function drawTPlot(cv, { T, n, tLo, tHi }, sc) {
  const xr = [0, 1.2], shown = T.t.map((v, k) => k).filter(k => T.t[k] <= xr[1]), top = Math.max(...shown.map(k => n[k]), 1) * 1.12;
  const low = T.ok ? Math.min(0, T.i * 1.3) : 0, y = [low, top];
  const p = plot(cv, { x: xr, y, xlabel: 'film thickness *t* / nm', ylabel: N_LABEL, xticks: ticks(0, 1.2, 6, v => lab(v, 1)), yticks: ticks(low, top, 5, v => lab(v, top < 5 ? 1 : 0)), scale: sc });
  p.shadeX(tLo, tHi, rgba(NOW, 0.1));
  if (low < 0) p.hline(0);
  if (T.ok) { p.line(xr, xr.map(v => T.s * v + T.i), TOTAL, CHART.lineThin); p.dot(0, T.i, TOTAL, 3.4); }
  const inFit = new Set(T.idx);
  for (const k of shown) p.dot(T.t[k], n[k], inFit.has(k) ? COLOR.A : C['ink-300'], inFit.has(k) ? 3.4 : 2.4);
  for (const r of [tLo, tHi]) ruler(p, r, y);
  p.axes();
  for (const r of [tLo, tHi]) grip(p, p.X(r), NOW);
  p.valueAt = px => xr[0] + Math.min(1, Math.max(0, (px - p.inner.l) / (p.inner.r - p.inner.l))) * (xr[1] - xr[0]);
  p.at = v => p.X(v);
  return p;
}
