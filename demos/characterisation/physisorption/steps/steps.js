/**
 * N₂ Physisorption | How the Numbers Are Made: the page. State, controls and drawing; the steps and their numbers
 * come from model.js. See the comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, legend, richText, rgba } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, clamp, dragRuler, rail, tipRow, tableHead as head } from '../../../../assets/workbench.js';
import { FILM_NAME, STP_TO_LIQ } from '../sorption.js';
import { FITS, P0 } from '../methods.js';
import { drawPsd, drawIsotherm, drawFit, fitAxis, T_AXIS, COLOR, LIQUID, TOTAL, NOW, FITTED } from '../draw.js';
import { materialControls, analysisControls } from '../controls.js';
import { SOURCES, EQ_BET, EQ_ROUQUEROL, EQ_LANGMUIR, EQ_FREUNDLICH, EQ_TEMKIN, EQ_TPLOT, EQ_TOTAL, EQ_BJH, EQ_FILM, EQ_KELVIN } from '../equations.js';
import { CASES, DISPLAY_ONLY, METHODS, TEMPO, solve, g } from './model.js';

initShell({ page: 'demo' });
layout();

const EQUATIONS = [onPanel(EQ_BET, [2, 4]), onPanel(EQ_ROUQUEROL, 2), onPanel(EQ_LANGMUIR, [2, 4]), onPanel(EQ_FREUNDLICH, [2, 4]), onPanel(EQ_TEMKIN, [2, 4]), onPanel(EQ_FILM, 3), onPanel(EQ_TPLOT, [2, 4]), onPanel(EQ_TOTAL, 4), onPanel(EQ_KELVIN, [3, 4]), onPanel(EQ_BJH, [2, 4])];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>Every number of a report comes from a short chain of steps. This page takes one method at a time apart: BET, Langmuir, Freundlich and Temkin as straight lines, the t-plot, the total pore volume with the mean width, and BJH. The steps are the blocks on the right; the text under them gives each step with its numbers, and panel 4 writes it out as equations, the numbers put in.</p>
  <p>Panel 1 is the isotherm with the points the step uses in green and the point in turn ringed. Panel 2 is the plot the method works in: the coordinates of the line, the film thickness of the t-plot, or the pore size distribution BJH builds up class by class. Panel 3 draws what the step means for the solid: the film on a flat surface, or the pore of the class that empties.</p>
  <h2>Using the Plots</h2>
  <p>Pick the method on the left. Step through with the buttons, the arrow keys or the blocks on the right; play runs the steps, and for BJH goes on to the next class. The point slider picks which point of the range, or which class of BJH, the steps are written for. The ranges of the fits, the thickness curve and the settings of BJH are those of the page From Isotherm to Pores, and so is the solid. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1 };
let R = null;
function compute() { R = solve(state.s, state.seed); state.s.step = R.at; state.s.k = clamp(state.s.k, 0, R.kMax); }
const isEq = m => m in FITS;

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
let P1 = null, P2 = null;
const PALE = c => rgba(c, 0.3), WALL = C['ink-500'];
const lab = (v, d = 2) => String(+v.toFixed(d));

/** Panel 1: the isotherm, the points the step uses green, the point in turn ringed; for BJH the pair of the class. */
function drawPanel1(sc) {
  const s = state.s, { S, P, method: m } = R, grey = C['ink-300'];
  let used = { x: [], n: [] }, ring = null, bands = [], rulers = [], branch = P.ads;
  if (isEq(m) || m === 'tplot') {
    const idx = isEq(m) ? R.F.idx : R.T.idx; used = { x: idx.map(i => P.ads.x[i]), n: idx.map(i => P.ads.n[i]) };
    if (R.j != null) ring = [P.ads.x[R.j], S.at(P.ads.x[R.j]).ads];
    const sp = m === 'bet' && R.at === 5 && R.F.sp?.ok ? R.F.sp : null;
    if (sp) { used = { x: [sp.x], n: [sp.n] }; ring = [sp.x, sp.n]; }
    if (isEq(m)) { bands = [s.ranges[m]]; rulers = s.ranges[m]; }
  } else if (m === 'volume') { used = { x: [P.ads.x[R.top]], n: [P.ads.n[R.top]] }; ring = [P.ads.x[R.top], P.ads.n[R.top] * STP_TO_LIQ]; } else if (R.c) {
    branch = P[s.bjhBranch] ?? P.des; bands = [[R.c.x1, R.c.x0]];
    used = { x: [R.c.x0, R.c.x1], n: [R.c.x0, R.c.x1].map(x => branch.n[branch.x.indexOf(x)]) };
  }
  P1 = drawIsotherm($('c1'), {
    S, lines: [{ ys: S.des, color: grey, w: 1 }, { ys: S.ads, color: grey, w: 1 }], logx: s.logx && isEq(m),
    points: [{ ...P.des, color: C['ink-500'] }, { ...P.ads, color: TOTAL }, { ...used, color: FITTED }], bands, rulers, dot: ring,
  }, sc);
  $('sub1').innerHTML = m === 'bjh' ? 'The branch BJH walks down; green, the two points of the class in turn.' : m === 'volume' ? 'The adsorption branch; green, its highest point.' : `The adsorption points; green, the ones the ${METHODS[m]} line goes through, ringed the point the steps are written for.`;
  legend($('leg1'), [['adsorption', TOTAL, 'dot'], ['desorption', C['ink-500'], 'dot'], ['used', FITTED, 'dot'], isEq(m) && ['range', NOW, 'dashed']]);
}

/** Panel 2: the plot the method works in. */
function drawPanel2(sc) {
  const s = state.s, { P, method: m, at } = R;
  if (isEq(m)) {
    const F = R.F, x = P.ads.x, crit = m === 'bet' && at === 4, single = m === 'bet' && at === 5 && F.sp?.ok, def = FITS[crit ? 'bet' : m], [lo, hi] = s.ranges[m];
    const shown = x.map((_, k) => k).filter(k => x[k] <= 0.5);
    P2 = drawFit($('c2'), { ...fitAxis(crit ? 'rouquerol' : m, s.logx, P0), X: crit ? x : F.X, Y: crit ? x.map((v, k) => P.ads.n[k] * (1 - v)) : F.Y, shown, fitted: at >= 1 ? F.idx : [], ends: [def.X(lo), def.X(hi)], line: !crit && at >= 2 && F.ok ? F : null, second: single ? F.sp : null,
      note: crit ? { k: x.indexOf(F.xPeak), text: `maximum at ${g(F.xPeak, 3)}` } : single ? { k: F.sp.k, text: 'single point' } : R.j != null && at >= 1 ? { k: R.j, text: `point ${R.k + 1}` } : null }, sc);
    $('sub2').innerHTML = crit ? '<i>n</i>(1 − <i>x</i>): the range has to end before its maximum.' : single ? 'The line through the range, and dashed the line from the origin through the single point near <i>x</i> = 0.3.' : `The points in the coordinates of the ${FITS[m].name} line, from step 2 on; the line from step 3.`;
    legend($('leg2'), [['in the range', FITTED, 'dot'], ['outside it', C['ink-300'], 'dot'], !crit && ['line', TOTAL, ''], single && ['single point', NOW, 'dashed'], ['range', NOW, 'dashed']]);
  } else if (m === 'tplot') {
    const T = R.T, shown = T.t.map((_, k) => k).filter(k => T.t[k] <= T_AXIS.xr[1]);
    P2 = drawFit($('c2'), { ...T_AXIS, X: T.t, Y: P.ads.n, shown, fitted: at >= 1 ? T.idx : [], ends: [s.tLo, s.tHi], line: at >= 2 && T.ok ? T : null, origin: at >= 3, note: R.j != null ? { k: R.j, text: `point ${R.k + 1}` } : null }, sc);
    $('sub2').innerHTML = `The adsorption points over the film thickness of a flat surface (${FILM_NAME[s.film]}); the line from step 3, its intercept from step 4.`;
    legend($('leg2'), [['in the range', FITTED, 'dot'], ['outside it', C['ink-300'], 'dot'], ['line', TOTAL, ''], ['range', NOW, 'dashed']]);
  } else {
    // the pores of the solid; BJH builds its distribution up to the class in turn, the volume step marks its mean width
    const J = m === 'bjh' ? R.J : null, found = J ? J.classes.slice(0, R.k + 1) : null;
    const p = drawPsd($('c2'), { s, found, ruler: null }, sc);
    if (J && R.c) {
      const c = R.c, L = Math.log10, x0 = p.X(L(c.wLo)), x1 = p.X(L(c.wHi));
      p.ctx.fillStyle = rgba(NOW, 0.35); p.ctx.fillRect(Math.min(x0, x1), p.Y(c.dens), Math.abs(x1 - x0), p.Y(0) - p.Y(c.dens));
    }
    if (m === 'volume' && at >= 2 && Number.isFinite(R.w)) { const L = Math.log10; p.line([L(R.w), L(R.w)], [p.yAt(p.inner.b), p.yAt(p.inner.t)], NOW, 1.2, [4, 3]); p.text(`4*V*/*a* = ${lab(R.w, 1)} nm`, L(R.w), p.yAt(p.inner.t + 0.3 * (p.inner.b - p.inner.t)), NOW, 'left', p.font('annotation'), false); }
    P2 = null;
    $('sub2').innerHTML = m === 'bjh' ? `The distribution as BJH has built it up to class ${R.k + 1}, the class in turn green, over the pores the solid has.` : 'The pores the solid has; from step 3, the one width the pore volume and the BET area give.';
    legend($('leg2'), [m === 'bjh' && ['BJH so far', TOTAL, ''], m === 'bjh' && ['class in turn', NOW, 'bar'], m === 'volume' && ['4V/a', NOW, 'dashed']]);
  }
}

/**
 * Panel 3: what the step means for the solid. A flat surface with the film at the point in turn (isotherm
 * equations, t-plot), the pores full of liquid (pore volume), or the pore of the BJH class at the lower pressure of
 * its pair: wall, the film left on it, the core emptied, with the Kelvin radius. Each phase a pale fill; a line
 * only where two meet, dashed where liquid meets gas.
 */
function drawPanel3(sc) {
  const p = plot($('c3'), { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, m = R.method, s = state.s;
  const font = p.font('annotation'), bold = p.font('annotation', 600), DASH = [5 * sc, 3 * sc], ink = C['ink-700'];
  const edge = (x0, y0, x1, y1, col, dash = []) => { ctx.strokeStyle = col; ctx.lineWidth = 1.5 * sc; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); };
  const say = (t, x, y, col = ink, f = font, align = 'center') => { ctx.fillStyle = col; richText(ctx, t, x, y, f, align); };
  if (m === 'bjh') {
    if (!R.c) return;
    const c = R.c, r = c.w / 2, cx = 0.5 * W, cy = 0.45 * H, px = Math.min(0.34 * H, 0.3 * W) / (r * 1.15), wall = 0.15 * r;
    ctx.fillStyle = PALE(WALL); ctx.beginPath(); ctx.arc(cx, cy, (r + wall) * px, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = C.surface; ctx.beginPath(); ctx.arc(cx, cy, r * px, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = PALE(LIQUID); ctx.beginPath(); ctx.arc(cx, cy, r * px, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = C.surface; ctx.beginPath(); ctx.arc(cx, cy, (r - c.t1) * px, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = WALL; ctx.lineWidth = 1.5 * sc; ctx.beginPath(); ctx.arc(cx, cy, r * px, 0, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = LIQUID; ctx.setLineDash(DASH); ctx.beginPath(); ctx.arc(cx, cy, (r - c.t1) * px, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
    // the three lengths of the step: the core (Kelvin), the film, the pore
    edge(cx, cy, cx + (r - c.t1) * px, cy, NOW); say(`*r*_K_ = ${lab(c.rK1)} nm`, cx + 0.5 * (r - c.t1) * px, cy - 8 * sc, NOW, bold);
    edge(cx - r * px, cy + (r + wall) * px + 14 * sc, cx + r * px, cy + (r + wall) * px + 14 * sc, ink);
    say(`*w* = ${lab(c.w)} nm, ${g(c.wLo, 3)} to ${g(c.wHi, 3)} nm in the class`, cx, cy + (r + wall) * px + 34 * sc);
    say(`film *t* = ${lab(c.t1)} nm`, cx - (r + wall) * px - 12 * sc, cy + 5 * sc, LIQUID, bold, 'right');
    say(`*x* = ${g(c.x1)}: the core is empty, the film stays`, 0.5 * W, 0.08 * H);
    return;
  }
  if (m === 'volume') {
    // pores full of liquid and the open surface with its film: all of it counted as pore volume
    const n = 3, r = 0.11 * Math.min(W, 1.6 * H);
    for (let i = 0; i < n; i++) {
      const cx = (0.2 + 0.25 * i) * W, cy = 0.45 * H;
      ctx.fillStyle = PALE(WALL); ctx.beginPath(); ctx.arc(cx, cy, 1.2 * r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = C.surface; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = PALE(LIQUID); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = WALL; ctx.lineWidth = 1.5 * sc; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.stroke();
    }
    say(`*x* = ${g(R.P.ads.x[R.top])}: every pore that has filled is full of liquid`, 0.5 * W, 0.1 * H);
    say(`${g(R.P.ads.n[R.top])} cm³ g⁻¹ of gas · 0.0015468 = ${g(R.V)} cm³ g⁻¹ of liquid`, 0.5 * W, 0.82 * H, NOW, bold);
    say('the film on the open surface is counted with it', 0.5 * W, 0.9 * H);
    return;
  }
  // a flat surface with its film at the point in turn, to scale in nm
  if (R.j == null) return;
  const x = R.P.ads.x[R.j], n = R.P.ads.n[R.j], t = m === 'tplot' ? R.T.t[R.j] : R.S.film(x), base = 0.78 * H, nm = 0.42 * H / Math.max(1.2, t * 1.3), x0 = 0.12 * W, x1 = 0.88 * W;
  ctx.fillStyle = PALE(WALL); ctx.fillRect(x0, base, x1 - x0, 0.1 * H);
  ctx.fillStyle = PALE(LIQUID); ctx.fillRect(x0, base - t * nm, x1 - x0, t * nm);
  edge(x0, base, x1, base, WALL); edge(x0, base - t * nm, x1, base - t * nm, LIQUID, DASH);
  say(`film *t* = ${lab(t)} nm`, x1, base - t * nm - 8 * sc, LIQUID, bold, 'right');
  // one layer of N₂ is 0.354 nm: its lines show how many layers the film holds
  for (let l = 1; l * 0.354 < t; l++) edge(x0, base - l * 0.354 * nm, x0 + 0.18 * (x1 - x0), base - l * 0.354 * nm, rgba(LIQUID, 0.8), [2 * sc, 3 * sc]);
  say('layers of 0.354 nm', x0, base - t * nm - 8 * sc, ink, font, 'left');
  const mono = (m === 'bet' || m === 'langmuir') && R.at >= 3 && R.F.ok ? R.F.nm : null;
  say(`*x* = ${g(x)} | *n* = ${g(n)} cm³ g⁻¹${mono ? ` = ${lab(n / mono, 2)} · *n*_m_` : ''}`, 0.5 * W, 0.1 * H);
  say(m === 'tplot' ? 'the film a flat surface carries at this pressure' : mono ? `${lab(n / mono, 2)} monolayers, if all of it lay on a flat surface` : 'the amount at this point, as a film on a flat surface', 0.5 * W, 0.94 * H);
}

/**
 * Panel 4: the step written out. Lines aligned at their equals sign; right of a line, after a bar, the rule or
 * where its number comes from. A fraction is stacked.
 */
function drawPanel4(sc) {
  const p = plot($('c4'), { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, lines = R.steps[R.at].lines ?? [];
  if (!lines.length) return;
  const measure = (parts, f, small) => parts.reduce((a, q) => a + (typeof q === 'string' ? richText(ctx, q, 0, 0, f, 'left', false) : Math.max(richText(ctx, q.n, 0, 0, small, 'left', false), richText(ctx, q.d, 0, 0, small, 'left', false)) + 6), 0);
  let size = 1;
  const fonts = k => [p.font('axis').replace(/(\d+(?:\.\d+)?)px/, (_, v) => `${v * k}px`), p.font('annotation').replace(/(\d+(?:\.\d+)?)px/, (_, v) => `${v * k}px`)];
  // shrink until the widest line fits
  for (; size > 0.5; size -= 0.05) {
    const [f, small] = fonts(size), lhsW = Math.max(0, ...lines.map(l => (l.lhs ? richText(ctx, typeof l.lhs === 'string' ? l.lhs : 'XX', 0, 0, f, 'left', false) : 0))), eqW = richText(ctx, ' = ', 0, 0, f, 'left', false);
    const rhsW = Math.max(...lines.map(l => measure(l.rhs ?? [], f, small))), ruleW = Math.max(0, ...lines.map(l => (l.rule ? richText(ctx, `  |  ${l.rule}`, 0, 0, small, 'left', false) : 0)));
    if (lhsW + eqW + rhsW + ruleW < 0.94 * W) break;
  }
  const [f, small] = fonts(size), hasFrac = l => (l.rhs ?? []).some(q => typeof q !== 'string') || (l.lhs && typeof l.lhs !== 'string');
  const lhsW = Math.max(0, ...lines.map(l => (l.lhs && typeof l.lhs === 'string' ? richText(ctx, l.lhs, 0, 0, f, 'left', false) : 0))), eqW = richText(ctx, ' = ', 0, 0, f, 'left', false);
  const rhsW = Math.max(...lines.map(l => measure(l.rhs ?? [], f, small))), lh = parseFloat(f.match(/(\d+(?:\.\d+)?)px/)[1]);
  const rowH = lines.map(l => (hasFrac(l) ? 2.6 : 1.7) * lh), total = rowH.reduce((a, b) => a + b, 0);
  const left = Math.max(0.03 * W, (W - (lhsW + eqW + rhsW + 120 * size * sc)) / 2), eqX = left + lhsW;
  let y = Math.max(0.06 * H, (H - total) / 2);
  const part = (q, x, yy, col) => {
    ctx.fillStyle = col;
    if (typeof q === 'string') return x + richText(ctx, q, x, yy, f, 'left');
    const wn = richText(ctx, q.n, 0, 0, small, 'left', false), wd = richText(ctx, q.d, 0, 0, small, 'left', false), w = Math.max(wn, wd) + 6;
    richText(ctx, q.n, x + w / 2, yy - 0.55 * lh, small, 'center'); richText(ctx, q.d, x + w / 2, yy + 0.75 * lh, small, 'center');
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 2, yy - 0.28 * lh); ctx.lineTo(x + w - 2, yy - 0.28 * lh); ctx.stroke();
    return x + w;
  };
  lines.forEach((l, i) => {
    const yy = y + rowH[i] / 2 + 0.35 * lh, last = i === lines.length - 1, col = last ? NOW : C['ink-900'];
    if (l.lhs != null) { if (typeof l.lhs === 'string') { ctx.fillStyle = C['ink-900']; richText(ctx, l.lhs, eqX, yy, f, 'right'); } else part(l.lhs, eqX - measure([l.lhs], f, small), yy, C['ink-900']); }
    ctx.fillStyle = C['ink-700']; richText(ctx, ' = ', eqX, yy, f, 'left');
    let x = eqX + eqW;
    for (const q of l.rhs ?? []) x = part(q, x, yy, col);
    if (l.rule) { ctx.fillStyle = C['ink-500']; richText(ctx, `  |  ${l.rule}`, Math.max(x, eqX + eqW + rhsW) + 4, yy, small, 'left'); }
    y += rowH[i];
  });
}

function drawStepper() {
  $('stepper').innerHTML = R.steps.map((st, i) => `<button type="button" class="st slim${i === R.at ? ' on' : ''}" data-s="${i}" title="Go to this step"><span class="st-n">${i + 1}</span><span class="st-t">${st.title}</span></button>`).join('');
  $('stepText').innerHTML = R.steps[R.at].text;
  $('vStep').textContent = `${METHODS[R.method]}, ${R.at + 1} of ${R.steps.length}`;
  document.querySelectorAll('.wb-center > .panel').forEach((el, k) => el.classList.toggle('acting', k === 3));
}

function drawPanels() {
  const sc = SC(), s = state.s;
  drawPanel1(sc); drawPanel2(sc); drawPanel3(sc); drawPanel4(sc);
  $('sub3').innerHTML = R.method === 'bjh' ? 'The pore of the class in turn at the lower pressure of its pair, to scale.' : R.method === 'volume' ? 'What the pore volume assumes.' : 'The amount at the point in turn as a film on a flat surface, to scale.';
  $('sub4').innerHTML = 'The step in turn as equations, with its numbers. The last line is its result.';
  setSeg($('method'), R.method); setSeg($('tempoSeg'), s.tempo); setSeg($('film'), s.film); setSeg($('bjhBranch'), s.bjhBranch); setSeg($('meniscus'), s.meniscus); setSeg($('xview'), s.logx ? 'log' : 'lin');
  $('meniscus').querySelectorAll('button').forEach(b => { b.disabled = R.method !== 'bjh' || s.bjhBranch !== 'ads'; });
  $('bjhBranch').querySelectorAll('button').forEach(b => { b.disabled = R.method !== 'bjh'; });
  $('film').querySelectorAll('button').forEach(b => { b.disabled = R.method !== 'tplot' && R.method !== 'bjh'; });
  $('xview').querySelectorAll('button').forEach(b => { b.disabled = !isEq(R.method); });
  $('stPlay').textContent = timer ? 'pause' : 'play';
}

function drawTable() {
  const eq = t => eqNumber(EQUATIONS, t), m = R.method, row = (l, v, what, title) => tipRow(l, v, what, title, eq);
  let r = '';
  if (isEq(m)) {
    const F = R.F, T = { bet: 'BET Equation', langmuir: 'Langmuir Equation', freundlich: 'Freundlich Equation', temkin: 'Temkin Equation' }[m];
    r += head(`${FITS[m].name}, <i>x</i> = ${g(state.s.ranges[m][0], 3)} to ${g(state.s.ranges[m][1], 3)}`);
    r += row('points', F.idx.length, 'Points of the adsorption branch in the range.', T);
    r += row('slope <i>s</i>', g(F.s), 'Slope of the line.', T); r += row('intercept <i>i</i>', g(F.i), 'Intercept of the line.', T); r += row('correlation', g(F.r, 6), 'Correlation coefficient of the line.', T);
    if (m === 'bet') { r += row('<i>n</i><sub>m</sub> / cm³ g⁻¹', g(F.nm), 'Monolayer capacity.', T); r += row('<i>C</i> / –', g(F.C), 'BET constant.', T); r += row('<i>a</i><sub>BET</sub> / m² g⁻¹', g(F.area), 'BET surface area, from the line through the range.', T); if (F.sp?.ok) r += row(`<i>a</i><sub>1</sub> / m² g⁻¹`, g(F.sp.area), `Single-point BET at <i>x</i> = ${g(F.sp.x, 3)}, as many certificates quote it.`, T); }
    if (m === 'langmuir') { r += row('<i>n</i><sub>m</sub> / cm³ g⁻¹', g(F.nm), 'Capacity of the one layer.', T); r += row('<i>b</i> / mmHg⁻¹', g(F.b), 'Langmuir constant.', T); r += row('<i>a</i><sub>L</sub> / m² g⁻¹', g(F.area), 'Langmuir surface area.', T); }
    if (m === 'freundlich') { r += row('<i>m</i> / –', g(F.m), 'Inverse slope.', T); r += row('<i>n</i><sub>m</sub><i>C</i> / cm³ g⁻¹', g(F.qc), 'The amount at 1 mmHg.', T); }
    if (m === 'temkin') { r += row('<i>qα</i>/<i>n</i><sub>m</sub>', g(F.qa), 'kJ mol⁻¹ g cm⁻³.', T); r += row('<i>A</i> / mmHg⁻¹', g(F.A), 'Temkin constant.', T); }
  } else if (m === 'tplot') {
    const T = R.T; r += head(`t-plot, ${FILM_NAME[state.s.film]}, <i>t</i> = ${g(state.s.tLo)} to ${g(state.s.tHi)} nm`);
    r += row('points', T.idx.length, 'Points with a film in the range.', 't-Plot'); r += row('<i>a</i><sub>ext</sub> / m² g⁻¹', g(T.aExt), 'Area outside the micropores.', 't-Plot'); r += row('<i>V</i><sub>micro</sub> / cm³ g⁻¹', g(T.vMicro), 'Micropore volume.', 't-Plot');
  } else if (m === 'volume') {
    const TOT = 'Total Pore Volume and Mean Width'; r += head('from the highest point');
    r += row('<i>x</i><sub>top</sub>', g(R.P.ads.x[R.top]), 'Highest point of the adsorption branch.', TOT); r += row('<i>V</i><sub>p</sub> / cm³ g⁻¹', g(R.V), 'Total pore volume, as liquid.', TOT); r += row('4<i>V</i>/<i>a</i> / nm', g(R.w), 'Mean width with the BET area.', TOT);
  } else {
    const J = R.J, BJ = 'BJH, Step by Step'; r += head(`BJH, ${state.s.bjhBranch === 'ads' ? 'adsorption' : 'desorption'}`);
    r += row('classes', J.classes.length, 'Pairs of points BJH walks through.', BJ); r += row('<i>V</i> / cm³ g⁻¹', g(J.volume), 'Sum over all classes.', BJ); r += row('mode / nm', g(J.mode), 'Class with the highest dV/dlog w.', BJ);
    if (R.c) { r += head(`class ${R.k + 1}`); r += row('<i>x</i>', `${g(R.c.x0)} to ${g(R.c.x1)}`, 'The pair of points.', BJ); r += row('<i>w</i> / nm', `${g(R.c.wLo)} to ${g(R.c.wHi)}`, 'Widths of the pores that empty between them.', 'Kelvin Radius'); r += row('<i>V</i> / cm³ g⁻¹', g(R.c.V), 'Volume of the class.', BJ); }
  }
  r += head('the solid, as built');
  r += tipRow('<i>a</i> outside micropores / m² g⁻¹', g(R.truth.aOut), 'Open surface plus the walls of all cylinders.');
  r += tipRow('<i>V</i><sub>p</sub> / cm³ g⁻¹', g(R.truth.vPore), 'Pore volume: micropores and all cylinders.');
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = 'Hover a row for what it is and the equation behind it. Volumes of gas are at STP; pressures in mmHg take <i>p</i>° = 760 mmHg.';
}

function draw() { drawStepper(); drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const solid = materialControls(state, caseS, update);
const ends = analysisControls(state, caseS);
const OWN = {
  step: { label: 'step', unit: '', min: 1, max: 5, step: 1, toR: v => v, fromR: r => r, fmt: v => String(Math.round(v)), def: 1, redraw: 'draw', info: '<div class="tip-title">The Step</div><p>Where in the method the page stands. The arrow keys move it too.</p>' },
  k: { label: 'point', unit: '', min: 1, max: 60, step: 1, toR: v => v, fromR: r => r, fmt: v => String(Math.round(v)), def: 1, redraw: 'update', info: '<div class="tip-title">The Point or the Class</div><p>Which point of the range the steps of an isotherm equation or the t-plot are written for, or which class of BJH, counted from the highest pressure.</p>' },
};
/** Which method a setting of the analysis belongs to; off for the others. */
const OFF = { lo: () => !isEq(state.s.method) && state.s.method !== 'volume', hi: () => !isEq(state.s.method) && state.s.method !== 'volume', tLo: () => state.s.method !== 'tplot', tHi: () => state.s.method !== 'tplot', bjhTop: () => state.s.method !== 'bjh' };
const controls = valueControls({
  bindOf: key => {
    // the page counts steps and points from 1, the settings from 0
    if (OWN[key]) return { ...OWN[key], get: () => state.s[key] + 1, set: v => { state.s[key] = clamp(Math.round(v) - 1, 0, key === 'step' ? R.steps.length - 1 : R.kMax); if (key === 'step') R.at = state.s.step; }, caseV: () => caseS()[key] + 1, off: key === 'k' ? () => state.s.method === 'volume' : undefined };
    const b = ends.bind(key);
    return b ? { ...b, off: OFF[key] } : solid.bind(key);
  },
  update, draw, after: () => { solid.refresh(); if (!R) return; const el = document.querySelector('.vctl[data-k="k"] input[type=range]'); if (el) el.max = R.kMax + 1; const st = document.querySelector('.vctl[data-k="step"] input[type=range]'); if (st) st.max = R.steps.length; },
});
solid.attach(controls);
const sums = foldingGroups(() => ({
  run: `step ${R.at + 1} of ${R.steps.length}${R.method === 'volume' ? '' : ` | ${R.method === 'bjh' ? 'class' : 'point'} ${state.s.k + 1}`} | ${state.s.tempo}`,
  method: METHODS[R.method], fit: isEq(R.method) || R.method === 'volume' ? ends.fitSummary() : 'not used',
  tplot: R.method === 'tplot' ? `${FILM_NAME[state.s.film]} | <i>t</i> ${g(state.s.tLo)} to ${g(state.s.tHi)} nm` : 'not used',
  bjh: R.method === 'bjh' ? `${state.s.bjhBranch === 'ads' ? 'adsorption' : 'desorption'} | from <i>x</i> ≤ ${g(state.s.bjhTop, 3)}` : 'not used', ...solid.summaries(),
}));
segClick('method', v => {
  if (!(v in METHODS)) return;
  stop(); state.s.method = v; state.s.fit = v in FITS ? v : 'bet'; state.s.step = 0; state.s.k = 0; update();
});
for (const key of ['film', 'bjhBranch', 'meniscus']) segClick(key, v => { state.s[key] = v; update(); });
segClick('xview', v => { state.s.logx = v === 'log'; draw(); });
segClick('tempoSeg', v => { state.s.tempo = v in TEMPO ? v : 'slow'; if (timer) { stop(); play(); } else draw(); });

/* stepping: one step back or on, to the first, to the last, or playing; play goes on to the next point or class */
let timer = null;
function stop() { if (timer) { clearInterval(timer); timer = null; } }
function goto(step) { state.s.step = R.at = clamp(step, 0, R.steps.length - 1); draw(); }
function advance() {
  if (R.at < R.steps.length - 1) { goto(R.at + 1); return; }
  if (R.method === 'bjh' && state.s.k < R.kMax) { state.s.k += 1; state.s.step = 0; compute(); draw(); return; }
  stop(); draw();
}
function play() { if (timer) { stop(); draw(); return; } if (R.at >= R.steps.length - 1 && !(R.method === 'bjh' && state.s.k < R.kMax)) goto(0); timer = setInterval(advance, TEMPO[state.s.tempo]); draw(); }
$('stFirst').addEventListener('click', () => { stop(); goto(0); });
$('stPrev').addEventListener('click', () => { stop(); goto(R.at - 1); });
$('stNext').addEventListener('click', () => { stop(); goto(R.at + 1); });
$('stLast').addEventListener('click', () => { stop(); goto(R.steps.length - 1); });
$('stPlay').addEventListener('click', play);
$('stepper').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { stop(); goto(+b.dataset.s); } });
document.addEventListener('keydown', e => {
  if (e.target.closest?.('input, select, textarea')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); stop(); goto(R.at + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); goto(R.at - 1); }
});

/** The two ends of a range as rulers in a plot: the one grabbed is the nearer one. */
function range(cv, plotOf, a, b, toPlot, toValue, active) {
  let held = null;
  const at = key => plotOf().at(toPlot(ends.get(key)));
  for (const ev of ['pointerdown', 'pointerup']) cv.addEventListener(ev, () => { held = null; });
  dragRuler(cv, { plotOf: () => (active() ? plotOf() : null), rulerXs: () => (active() && plotOf() ? [at(a), at(b)] : []), onDrag: px => { held ??= Math.abs(px - at(a)) <= Math.abs(px - at(b)) ? a : b; ends.set(held, toValue(plotOf().coordAt(px))); update(); } });
}
range($('c1'), () => P1, 'lo', 'hi', v => v, v => v, () => isEq(state.s.method));
range($('c2'), () => P2, 'lo', 'hi', v => FITS[state.s.fit].X(v), X => FITS[state.s.fit].x(X), () => isEq(state.s.method) && !(state.s.method === 'bet' && R.at === 4));
range($('c2'), () => P2, 'tLo', 'tHi', v => v, v => v, () => state.s.method === 'tplot');

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.btn('prev', '◀', 'One step back'), rail.btn('next', '▶', 'One step on'),
  ].join('');
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, apply: () => { stop(); compute(); solid.render(); }, draw, renderRail,
  onRail: r => { if (r === 'prev' || r === 'next') { stop(); goto(R.at + (r === 'next' ? 1 : -1)); } },
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
rowTips($('readout'));
page.start();
// the controls read the steps, so they are filled once the first case is computed
controls.fill(document);
