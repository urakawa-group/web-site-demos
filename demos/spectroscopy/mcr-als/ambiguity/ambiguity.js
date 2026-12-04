/**
 * MCR-ALS · Ambiguity: two species, their true profiles and spectra, and a
 * matrix T that mixes them without changing the fit. The plane of (a, b)
 * with the area non-negativity allows, the rotated profiles and spectra with
 * the band each can lie in, and the operation as blocks. See the comment
 * block in index.html; the maths is in ../rotate.js.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { renderCitations } from '../../../../assets/cite.js';
import { svd } from '../../../../assets/linalg.js';
import {
  fitWorkbench, initWorkbench, valueControls, foldingGroups, caseSelector,
  setSeg, rail, grip, localIn, onJump, clamp, reserveLegends,
} from '../../../../assets/workbench.js';
import { T_END, build } from '../../rank/mixture.js';
import {
  $, clone, M, SOURCES as COMMON_SOURCES, DATA_BASE, caseOf, XAS_SPECIES, COLOR,
  fmtPct, SC, T_TICKS, XLAB_T, legend, legendHtml, lin, axOf, xRangeOf,
  dataLimits, drawData, dataLegends, drawBlocks, BLOCK_LEGEND, BLOCK_LEGEND_STATIC, dataControls, carriedData, nameOf,
  callout, frac, EQ_BILINEAR,
} from '../../rank/common.js';
import { R_MAX, rotate, bounds, negativity, lackOfFit, envelope } from '../rotate.js';

initShell({ page: 'demo', views: true });

const SOURCES = {
  ...COMMON_SOURCES,
  lawton: { key: 'Lawton.SelfModelingCurve.1971' },
};

/* ---------------------------------------------------------------------------
   Settings: the data (rank/common.js) plus
     a, b   the off-diagonal elements of T = [1 a; b 1]
     d      the scale of the first species (profile × d, spectrum / d)
     nnC    concentrations must not be negative
     nnS    spectra must not be negative
     tol    a curve may go below zero by tol × its maximum
     view1  'spectra' | 'map' | 'truth';  view2 'plane' | 'blocks' | 'numbers'
   The page has two species slots, A and B: T is 2 × 2, and its two free
   elements are the plane of panel 2. Data carried over from a Rank page keep
   their first two slots.
   --------------------------------------------------------------------------- */
const TWO = data => (data.species ? { ...data, species: data.species.slice(0, 2) } : data);
const base = { ...TWO(clone(DATA_BASE)), a: 0, b: 0, d: 1, nnC: true, nnS: true, tol: 0, view1: 'spectra', view2: 'plane' };
const DISPLAY_ONLY = ['view1', 'view2'];
const cs = (o, f) => caseOf(base, o, f);
const INSIDE = { A: { c: 1600, w: 120 }, B: { c: 1600, w: 40 } };

const CASES = [
  {
    id: 'apart', title: 'Two Species, Bands Apart', s: cs(),
    text: `<p>A turns into B, each with a band of its own. The page starts from the true profiles and spectra and mixes them with a matrix <b>T</b>: <i>a</i> adds A's profile to B's and takes B's band out of A's spectrum, <i>b</i> does the reverse. The product <b>C S</b><sup>T</sup>, and with it the fit, never changes [@dejuan].</p>
      <p>Drag the green point in panel 2. Almost any step away from zero makes something negative: a profile, because at the start there is A and no B, or a spectrum, because each band stands where the other species has none. The green area is nearly a point; <i>b</i> keeps a little room because A is not quite used up at the end.</p>`,
  },
  {
    id: 'scale', title: 'Scale Is Free', s: cs({ d: 2 }),
    text: `<p>A's profile doubled, A's spectrum halved: the same data. No constraint on the sign can tell the two apart. The scale of each species stays open [@dejuan] until something fixes it: a known concentration, a mass balance that closes, or a spectrum set to a fixed height.</p>
      <p>Move <i>d</i> and watch the lack of fit on the right: it does not move. Whatever a resolved profile says about how much of a species there is, it says only in relative terms, unless the scale came from somewhere else.</p>`,
  },
  {
    id: 'free', title: 'No Constraints', s: cs({ a: 0.3, b: -0.3, nnC: false, nnS: false }),
    text: `<p>Both constraints off. Every <b>T</b> that can be inverted gives the same fit: profiles that go below zero, spectra with negative bands, all equally good by the numbers. This is the rotational ambiguity [@dejuan] [@golshan]: the data fix the plane the profiles lie in, not the profiles.</p>
      <p>A lack of fit says how well two components describe the data, never whether they are the right two. Switch the constraints on one at a time and see which limits each one draws in panel 2.</p>`,
  },
  {
    id: 'inside', title: 'A Band Inside a Band', s: cs({ noise: 0.004 }, INSIDE),
    text: `<p>B's narrow band sits inside A's broad one. Now <i>a</i> is free upwards: taking B's band out of A's spectrum leaves a dip, not a negative value, and B's profile then starts above zero. Both are allowed. The data cannot say whether the narrow feature in the first spectrum belongs to A or to some B that was already there.</p>
      <p><i>b</i> stays near zero, because A's band reaches where B has nothing. The shaded bands in panels 3 and 4 are everything non-negativity allows. A species is pinned where it has a region to itself, in time or in the spectrum, and free where it has none.</p>`,
  },
  {
    id: 'incomplete', title: 'Incomplete Conversion', s: cs({ noise: 0.004 }, { B: { k: 0.01 } }),
    text: `<p>The bands are apart again, but the reaction is slow: at the end more than half of A is left. Now <i>b</i> is free downwards. A's profile may fall faster than it really does, if B's spectrum takes over a share of A's band.</p>
      <p>With A never gone, no spectrum shows B alone, so the data cannot say whether B absorbs where A does. A reference spectrum of B, or a run to full conversion analysed together with this one, would settle it.</p>`,
  },
  {
    id: 'both', title: 'Both at Once', s: cs({ noise: 0.004 }, { A: INSIDE.A, B: { ...INSIDE.B, k: 0.01 } }),
    text: `<p>The band inside a band and the slow reaction together: <i>a</i> and <i>b</i> are both free, and the green area is a rectangle with room in it. Every point of it fits the data equally and breaks no constraint, so an alternating least-squares run can stop anywhere in it; where, depends on its initial guess.</p>
      <p>The bands in panels 3 and 4 are the honest result for these data: a range for every profile and spectrum [@lawton], not one curve.</p>`,
  },
  {
    id: 'overlap', title: 'Overlapping Bands, Within the Noise', s: cs({ noise: 0.004, tol: 0.01 }, { B: { c: 1620, w: 50 } }),
    text: `<p>Two overlapping bands of the same width, with noise. Taken exactly, a Gaussian band never reaches zero, so each species keeps a far wing to itself, and with the tolerance at zero the answer is nearly unique. No measurement sees that wing.</p>
      <p>Here a curve may go below zero by 1 % of its maximum, about what noise does to it, and the area opens. Move the tolerance: the more has to be forgiven, the more answers there are.</p>`,
  },
  {
    id: 'xas', title: 'XAS: Edges a Few eV Apart', s: cs({ axis: 'xas', noise: 0.002 }, { A: XAS_SPECIES.A, B: XAS_SPECIES.B }),
    text: `<p>Two absorption edges 3 eV apart. A's edge rises first, so between the edges A absorbs and B does not: that pins <i>b</i>. But wherever B absorbs, A does too, so <i>a</i> is free: B's spectrum can be taken out of A's without anything going negative, and B's profile then holds a share of A's.</p>
      <p>For spectra that are positive nearly everywhere, non-negativity does little. Such data need more: closure, windows where a species is absent, a known spectrum.</p>`,
  },
];

const EQUATIONS = [
  EQ_BILINEAR,
  callout({
    title: 'The Same Fit, Mixed',
    math: '<b>X</b> = <b>C</b> <b>S</b><sup>T</sup> = (<b>C</b> <b>T</b>) (<b>T</b><sup>−1</sup> <b>S</b><sup>T</sup>)',
    text: 'Any matrix <b>T</b> that can be inverted may be put between the profiles and the spectra together with its inverse: the product, and so the fit, is the same [@dejuan]. If <b>T</b> mixes the columns it is the rotational ambiguity, if it only scales them the intensity ambiguity, and if it swaps them the order of the species, which the data do not fix either.',
    symbols: [['<b>T</b>', '<i>N</i> × <i>N</i>, here 2 × 2'], ['<b>C</b> <b>T</b>', 'the new profiles: each a mixture of the old ones'], ['<b>T</b><sup>−1</sup> <b>S</b><sup>T</sup>', 'the new spectra, mixed the opposite way']],
  }),
  callout({
    title: 'Two Species',
    math: `<b>T</b> = [ 1 &ensp; <i>a</i> ; <i>b</i> &ensp; 1 ], &emsp; det <b>T</b> = 1 − <i>a</i> <i>b</i><br>
      <b>c</b><sub>A</sub>′ = <b>c</b><sub>A</sub> + <i>b</i> <b>c</b><sub>B</sub>, &emsp; <b>s</b><sub>A</sub>′ = ${frac('<b>s</b><sub>A</sub> − <i>a</i> <b>s</b><sub>B</sub>', 'det <b>T</b>')}<br>
      <b>c</b><sub>B</sub>′ = <b>c</b><sub>B</sub> + <i>a</i> <b>c</b><sub>A</sub>, &emsp; <b>s</b><sub>B</sub>′ = ${frac('<b>s</b><sub>B</sub> − <i>b</i> <b>s</b><sub>A</sub>', 'det <b>T</b>')}`,
    text: 'The line above written out for two species, with the diagonal of <b>T</b> set to 1 (the semicolon separates its rows). What <i>a</i> adds to B\'s profile it takes out of A\'s spectrum, and <i>b</i> the other way round. The scale <i>d</i> then multiplies <b>c</b><sub>A</sub>′ and divides <b>s</b><sub>A</sub>′. Worked out on this page from the equation above.',
    symbols: [['<i>a</i>, <i>b</i>', 'the two sliders, each from −0.5 to 0.5, so that det <b>T</b> stays at or above 0.75'], ['′', 'after mixing; without it, the truth']],
  }),
  callout({
    title: 'Where Nothing Is Negative',
    math: `− min<sub><i>t</i></sub> ${frac('<i>c</i><sub>B</sub>', '<i>c</i><sub>A</sub>')} ≤ <i>a</i> ≤ min<sub><i>ν</i></sub> ${frac('<i>s</i><sub>A</sub>', '<i>s</i><sub>B</sub>')}, &emsp; − min<sub><i>t</i></sub> ${frac('<i>c</i><sub>A</sub>', '<i>c</i><sub>B</sub>')} ≤ <i>b</i> ≤ min<sub><i>ν</i></sub> ${frac('<i>s</i><sub>B</sub>', '<i>s</i><sub>A</sub>')}`,
    text: 'Asking each of the four curves above to stay at or above zero gives one limit each: the profiles limit <i>a</i> and <i>b</i> from below, the spectra from above. A limit is zero, and that side is pinned, when there is a time with one species and not the other, or a point of the spectrum where one absorbs and the other does not. That non-negativity leaves a band of answers for two components goes back to Lawton and Sylvestre [@lawton]. With a tolerance <i>τ</i> the page asks for min ≥ −<i>τ</i> · max of each curve and finds the limits numerically.',
    symbols: [['min<sub><i>t</i></sub>, min<sub><i>ν</i></sub>', 'the smallest value over the run, and over the spectrum']],
  }),
  callout({
    title: 'Lack of Fit',
    math: `LoF (%) = 100 √(${frac('Σ <i>e<sub>ij</sub></i>²', 'Σ <i>x<sub>ij</sub></i>²')}), &emsp; <b>E</b> = <b>X</b> − <b>C</b>′ <b>S</b>′<sup>T</sup>`,
    text: 'The fit measure reported for MCR-ALS [@ch29, Eq. 29.2, p. 627], computed here from the mixed profiles and spectra at every move. It stays where it is, and it is never below what the first two components of the SVD leave, the best any two components can do.',
    symbols: [['<i>e<sub>ij</sub></i>, <i>x<sub>ij</sub></i>', 'an element of the residual and of the data']],
  }),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>MCR-ALS writes a series of spectra as profiles times pure spectra. The trouble is that many pairs of profiles and spectra give the same product. This page shows that with two species and no algorithm at all: it takes the true profiles and spectra and mixes them with a matrix <b>T</b>, which the fit cannot see [@dejuan].</p>
  <p>Panel 1 is the data, which never change. Panel 2 is the mixing: the plane of <i>a</i> and <i>b</i>, with the truth at the centre and in green the area where no profile and no spectrum is negative; or the same as a matrix operation. Panels 3 and 4 are the mixed profiles and spectra (solid) over the true ones (dashed), with the band each can lie in while the constraints hold [@lawton]. Where a curve goes below zero it is filled blue.</p>
  <p>The limits are found on the true, noise-free curves, which a measurement does not have: it is what this page can show and a lab cannot. A real analysis only knows that it sits somewhere in the green area.</p>
  <h2>Using the Plots</h2>
  <p>Drag the green point in panel 2, or one of its two lines to move <i>a</i> or <i>b</i> alone; a double-click moves the point there, and a click on the ring at the centre puts it back on the truth. Switch the constraints on the left and watch the area. Every setting is on the left and stays there; a case only sets values, hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1 };
let D = null, R = null, LIM = null;
const rgba = (hex, al) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${al})`;
const CUT = C['data-highlight'], REGION = rgba(CUT, 0.22), NEG = rgba(C['map-neg'], 0.55), TRUE = C['ink-500'], BAND = rgba(C['ink-700'], 0.16);

/** The data: X, its two-component floor, and the two species. */
function compute() {
  const st = state.s, B = build(st, state.seed), on = st.species.filter(sp => sp.on);
  const s = svd(B.X).s, tot = s.reduce((a, x) => a + x * x, 0);
  D = {
    B, pair: on,
    pca2: tot > 0 ? 100 * Math.sqrt(s.slice(2).reduce((a, x) => a + x * x, 0) / tot) : 0,
    truth: on.length === 2 ? { cA: B.prof[on[0].key], cB: B.prof[on[1].key], sA: B.pure[on[0].key], sB: B.pure[on[1].key] } : null,
  };
}
/** The mixing: limits of a and b, the mixed curves, their bands and the fit. */
function rot() {
  const st = state.s;
  if (!D.truth) { R = null; return; }
  const bd = bounds(D.truth, st), cur = rotate(D.truth, st.a, st.b, st.d), any = st.nnC || st.nnS;
  const env = (f, r) => (any ? envelope(f, r.lo, r.hi) : null);
  R = {
    bd, cur,
    neg: { cA: negativity(cur.cA), cB: negativity(cur.cB), sA: negativity(cur.sA), sB: negativity(cur.sB) },
    band: {
      cA: env(t => rotate(D.truth, st.a, t, st.d).cA, bd.b), cB: env(t => rotate(D.truth, t, st.b, st.d).cB, bd.a),
      sA: env(t => rotate(D.truth, t, st.b, st.d).sA, bd.a), sB: env(t => rotate(D.truth, st.a, t, st.d).sB, bd.b),
    },
    lof: lackOfFit(D.B.X, cur),
    inA: st.a >= bd.a.lo - 1e-9 && st.a <= bd.a.hi + 1e-9, inB: st.b >= bd.b.lo - 1e-9 && st.b <= bd.b.hi + 1e-9,
  };
}
/** Plot limits, fixed per case: what the curves can reach over the whole plane at the case's scale. */
function limits() {
  const L = dataLimits(D.B.X, D.B.pure), d0 = CASES[state.idx].s.d;
  let c = [0, 1], s = [0, L.pure];
  if (D.truth) {
    c = [0, 0]; s = [0, 0];
    for (const a of [-R_MAX, 0, R_MAX]) for (const b of [-R_MAX, 0, R_MAX]) {
      const r = rotate(D.truth, a, b, d0);
      for (const v of [r.cA, r.cB]) for (const x of v) { if (x < c[0]) c[0] = x; if (x > c[1]) c[1] = x; }
      for (const v of [r.sA, r.sB]) for (const x of v) { if (x < s[0]) s[0] = x; if (x > s[1]) s[1] = x; }
    }
  }
  const pad = ([lo, hi]) => { const p = 0.06 * (hi - lo || 1); return [lo - p, hi + p]; };
  LIM = { ...L, c: pad(c), s: pad(s) };
}
const keyA = () => D.pair[0]?.key ?? 'A', keyB = () => D.pair[1]?.key ?? 'B';

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
function drawDataPanel() {
  const st = state.s, o = drawData($('cData'), { st, B: D.B, Xp: D.B.X, lim: LIM, view: st.view1, ylabel: 'signal / –' });
  $('subData').textContent = `${o.sub.slice(0, -1)}: the same for every T.`; legend($('legData'), o.leg);
}

function message(cv, text) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], scale: SC() });
  p.text(text, 0.5, 0.5, C['ink-500']);
  p.axes();
}
const NEED_TWO = 'switch both species on';

let PP = null;
const planeLegend = () => [['nothing negative', REGION, 'bar'], ['limit from <b>C</b>', TRUE, ''], ['limit from <b>S</b>', TRUE, 'dashed'], ['the truth', C['ink-900'], 'ring'], ['<b>T</b>', CUT, 'dot']];
/** A grip for a horizontal ruler: a small triangle on the left edge, pointing right. */
function gripLeft(p, py, color) {
  const g = 6, { ctx, inner } = p;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(inner.l, py - g); ctx.lineTo(inner.l, py + g); ctx.lineTo(inner.l + g * 1.4, py); ctx.closePath(); ctx.fill();
}
function drawPlane() {
  const st = state.s, cv = $('cRot'), sc = SC(), rg = [-R_MAX, R_MAX];
  const tk = ticks(-R_MAX, R_MAX, 4, v => v.toFixed(2));
  const p = plot(cv, { x: rg, y: rg, xlabel: '*a* / –', ylabel: '*b* / –', xticks: tk.filter(([v]) => v < R_MAX), yticks: tk, scale: sc });
  const { ctx } = p, { a: ba, b: bb } = R.bd;
  if (st.nnC || st.nnS) {
    // the area both constraints allow; a pinned side is still drawn a few px wide
    const x0 = p.X(ba.lo), x1 = p.X(ba.hi), y0 = p.Y(bb.hi), y1 = p.Y(bb.lo), w = Math.max(x1 - x0, 5), h = Math.max(y1 - y0, 5);
    ctx.fillStyle = REGION;
    ctx.fillRect(clamp((x0 + x1) / 2 - w / 2, p.inner.l, p.inner.r - w), clamp((y0 + y1) / 2 - h / 2, p.inner.t, p.inner.b - h), w, h);
  }
  const inside = v => Math.abs(v) < R_MAX - 1e-9;
  const lim = (r, vertical) => {
    for (const [iv, dash] of [[r.c, []], [r.s, CHART.dash]]) for (const v of iv) {
      if (!inside(v)) continue;
      if (vertical) p.line([v, v], rg, TRUE, CHART.lineThin, dash); else p.line(rg, [v, v], TRUE, CHART.lineThin, dash);
    }
  };
  if (st.nnC || st.nnS) { lim(ba, true); lim(bb, false); }
  // the truth, a ring at the centre
  ctx.strokeStyle = C['ink-900']; ctx.lineWidth = 2; ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(p.X(0), p.Y(0), 9, 0, 2 * Math.PI); ctx.stroke();
  // T: two rulers and the point where they cross
  p.line([st.a, st.a], rg, CUT, CHART.lineData, CHART.dash);
  p.line(rg, [st.b, st.b], CUT, CHART.lineData, CHART.dash);
  grip(p, p.X(st.a), CUT); gripLeft(p, p.Y(st.b), CUT);
  p.dot(st.a, st.b, CUT, 6);
  p.axes();
  PP = p;
  const ok = R.inA && R.inB;
  $('subRot').innerHTML = !(st.nnC || st.nnS) ? 'No constraint: every point of the plane is allowed.' : ok ? 'In the green area: no profile and no spectrum is negative.' : 'Outside the green area: a profile or a spectrum is negative.';
  legend($('legRot'), planeLegend());
}
function drawOperation() {
  const st = state.s, X = D.B.X, q = X.length, t = D.truth, cur = R.cur, det = cur.det;
  const T = [[st.d, st.a], [st.b * st.d, 1]], Ti = [[1 / (det * st.d), -st.a / (det * st.d)], [-st.b / det, 1 / det]];
  const cols = (cA, cB) => (r, c) => (c ? cB[r] : cA[r]), rows = (sA, sB) => (r, c) => (r ? sB[c] : sA[c]);
  drawBlocks($('cRot'), [
    { label: 'X', role: 'data', rows: q, cols: M, h: 'q', w: 'm', at: (r, c) => X[r][c], max: LIM.map },
    '=',
    { label: 'C', role: 'score', rows: q, cols: 2, h: 'q', w: 'n', at: cols(t.cA, t.cB) }, ' ',
    { label: 'T', role: 'data', rows: 2, cols: 2, h: 'n', w: 'n', at: (r, c) => T[r][c] }, ' ',
    { label: 'T^−1^', role: 'data', rows: 2, cols: 2, h: 'n', w: 'n', at: (r, c) => Ti[r][c] }, ' ',
    { label: 'S^T^', role: 'load', rows: 2, cols: M, h: 'n', w: 'm', at: rows(t.sA, t.sB) },
    '=',
    { label: 'C′', role: 'score', rows: q, cols: 2, h: 'q', w: 'n', at: cols(cur.cA, cur.cB) }, ' ',
    { label: 'S′^T^', role: 'load', rows: 2, cols: M, h: 'n', w: 'm', at: rows(cur.sA, cur.sB) },
  ], { mode: st.view2 });
  $('subRot').innerHTML = '<b>T</b> and its inverse between the true profiles and spectra: the product is the same.';
  legend($('legRot'), st.view2 === 'blocks' ? BLOCK_LEGEND_STATIC : BLOCK_LEGEND.slice(0, 2));
  PP = null;
}
function drawRot() {
  if (!R) { PP = null; message($('cRot'), NEED_TWO); $('subRot').textContent = ''; legend($('legRot'), []); return; }
  if (state.s.view2 === 'plane') drawPlane(); else drawOperation();
}

/** Fill between two curves, inside the frame. */
function fillBetween(p, xs, lo, hi, color) {
  const { ctx, inner } = p, n = xs.length;
  ctx.save();
  ctx.beginPath(); ctx.rect(inner.l, inner.t, inner.r - inner.l, inner.b - inner.t); ctx.clip();
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, p.X(xs[i]), p.Y(hi[i]));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(p.X(xs[i]), p.Y(lo[i]));
  ctx.closePath(); ctx.fill(); ctx.restore();
}
const curveLegend = () => [
  ...D.pair.map(sp => [`${nameOf(state.s, state.s.species.indexOf(sp))}, mixed`, COLOR[sp.key], '']),
  ['true', TRUE, 'dashed'], ['where it can lie', BAND, 'bar'], ['below zero', NEG, 'bar'],
];
/** Panels 3 and 4: the mixed curves over the true ones, with their bands. */
function drawCurves(cv, opts, xs, items) {
  const p = plot(cv, { ...opts, scale: SC() });
  p.hline(0);
  for (const it of items) if (it.band) fillBetween(p, xs, it.band.min, it.band.max, rgba(it.color, 0.16));
  for (const it of items) fillBetween(p, xs, it.cur.map(v => Math.min(v, 0)), xs.map(() => 0), NEG);
  for (const it of items) p.line(xs, it.tru, it.color, CHART.lineThin, CHART.dash);
  for (const it of items) p.line(xs, it.cur, it.color, CHART.lineData);
  p.axes();
}
function drawC() {
  if (!R) { message($('cC'), NEED_TWO); $('subC').textContent = ''; legend($('legC'), []); return; }
  const A = keyA(), B = keyB(), t = D.truth;
  drawCurves($('cC'), { x: [0, T_END], y: LIM.c, xlabel: XLAB_T, ylabel: 'concentration / –', xticks: T_TICKS, yticks: ticks(LIM.c[0], LIM.c[1], 4) }, D.B.ts, [
    { cur: R.cur.cA, tru: t.cA, band: R.band.cA, color: COLOR[A] }, { cur: R.cur.cB, tru: t.cB, band: R.band.cB, color: COLOR[B] },
  ]);
  $('subC').innerHTML = `<i>c</i><sub>${A}</sub>′ = <i>d</i> (<i>c</i><sub>${A}</sub> + <i>b</i> <i>c</i><sub>${B}</sub>), &ensp; <i>c</i><sub>${B}</sub>′ = <i>c</i><sub>${B}</sub> + <i>a</i> <i>c</i><sub>${A}</sub>.`;
  legend($('legC'), curveLegend());
}
function drawS() {
  if (!R) { message($('cS'), NEED_TWO); $('subS').textContent = ''; legend($('legS'), []); return; }
  const st = state.s, A = keyA(), B = keyB(), t = D.truth, ax = axOf(st);
  drawCurves($('cS'), { x: xRangeOf(st), y: LIM.s, xlabel: ax.label, ylabel: 'pure spectrum / –', xticks: ax.ticks, yticks: ticks(LIM.s[0], LIM.s[1], 4) }, D.B.grid, [
    { cur: R.cur.sA, tru: t.sA, band: R.band.sA, color: COLOR[A] }, { cur: R.cur.sB, tru: t.sB, band: R.band.sB, color: COLOR[B] },
  ]);
  $('subS').innerHTML = `<i>s</i><sub>${A}</sub>′ = ${frac(`<i>s</i><sub>${A}</sub> − <i>a</i> <i>s</i><sub>${B}</sub>`, '<i>d</i> det <b>T</b>')}, &ensp; <i>s</i><sub>${B}</sub>′ = ${frac(`<i>s</i><sub>${B}</sub> − <i>b</i> <i>s</i><sub>${A}</sub>`, 'det <b>T</b>')}.`;
  legend($('legS'), curveLegend());
}

function drawTable() {
  const st = state.s;
  if (!R) { $('readout').innerHTML = ''; $('sideNote').textContent = 'There is nothing to mix with one species: switch both on.'; return; }
  const A = keyA(), B = keyB(), pc = v => (Number.isFinite(v) ? (100 * v).toFixed(1) : 'all'), f3 = v => v.toFixed(3);
  const by = { C: 'C', S: 'S', '': 'edge' };
  const rng = r => `${f3(r.lo)} … ${f3(r.hi)}`, who = r => `${by[r.loBy]} · ${by[r.hiBy]}`;
  const mark = ok => (ok ? '' : ` style="color:${C['map-neg-strong']}"`);
  $('readout').innerHTML = `<tr><th>&lt; 0, % of max</th><th style="color:${COLOR[A]}">${A}</th><th style="color:${COLOR[B]}">${B}</th></tr>
    <tr><td>profile</td><td>${pc(R.neg.cA)}</td><td>${pc(R.neg.cB)}</td></tr>
    <tr><td>spectrum</td><td>${pc(R.neg.sA)}</td><td>${pc(R.neg.sB)}</td></tr>
    <tr><th></th><th>now</th><th>allowed</th></tr>
    <tr><td><i>a</i></td><td${mark(R.inA)}>${f3(st.a)}</td><td>${rng(R.bd.a)}</td></tr>
    <tr><td>set by</td><td></td><td>${who(R.bd.a)}</td></tr>
    <tr><td><i>b</i></td><td${mark(R.inB)}>${f3(st.b)}</td><td>${rng(R.bd.b)}</td></tr>
    <tr><td>set by</td><td></td><td>${who(R.bd.b)}</td></tr>
    <tr><td><i>d</i></td><td>${st.d.toFixed(2)}</td><td>any</td></tr>
    <tr><td>det <b>T</b></td><td>${R.cur.det.toFixed(3)}</td><td></td></tr>
    <tr><th></th><th>mixed</th><th>SVD, 2</th></tr>
    <tr><td>LoF / %</td><td>${fmtPct(R.lof)}</td><td>${fmtPct(D.pca2)}</td></tr>`;
  $('sideNote').innerHTML = `"&lt; 0" is how far a curve goes below zero, in % of its own maximum. "allowed" is where neither profile nor spectrum does so by more than the tolerance; "set by" names what gives the lower and the upper limit, <b>C</b>, <b>S</b> or the edge of the slider. "SVD, 2" is the lack of fit of the first two components, the least two components can leave.`;
}

function draw() {
  const st = state.s;
  rot();
  reserveLegends([...dataLegends(st, LIM), legendHtml(planeLegend()), legendHtml(BLOCK_LEGEND), legendHtml(BLOCK_LEGEND_STATIC), ...(D.pair.length === 2 ? [legendHtml(curveLegend())] : [])]);
  drawDataPanel(); drawRot(); drawC(); drawS(); drawTable();
  sums(); controls.refresh();
}
function update() { compute(); draw(); markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const snap = s => JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k]) => !DISPLAY_ONLY.includes(k))));
const caseS = () => CASES[state.idx].s;
const data = dataControls(state, caseS);
function markChanged() { selector.changed(snap(state.s) !== snap(caseS())); data.refresh(); renderRail(); }
const onOff = v => (v ? 'on' : 'off');
const sums = foldingGroups(() => ({
  case: `${state.idx + 1} · ${CASES[state.idx].title}`,
  rotation: `<i>a</i> ${state.s.a.toFixed(2)} · <i>b</i> ${state.s.b.toFixed(2)} · <i>d</i> ${state.s.d.toFixed(2)}`,
  constraints: `<b>C</b> ${onOff(state.s.nnC)} · <b>S</b> ${onOff(state.s.nnS)} · ${(100 * state.s.tol).toFixed(1)} %`,
  ...data.summaries(),
}));
const STEP = 0.005, snapT = v => clamp(Math.round(v / STEP) * STEP, -R_MAX, R_MAX);
function bindOf(key) {
  const b = data.bind(key);
  if (b) return b;
  const st = () => state.s;
  if (key === 'a') return { label: '<i>a</i>', unit: '', ...lin(-R_MAX, R_MAX, STEP, 3), get: () => st().a, set: v => { st().a = snapT(v); }, caseV: () => caseS().a, def: 0, redraw: 'draw' };
  if (key === 'b') return { label: '<i>b</i>', unit: '', ...lin(-R_MAX, R_MAX, STEP, 3), get: () => st().b, set: v => { st().b = snapT(v); }, caseV: () => caseS().b, def: 0, redraw: 'draw' };
  if (key === 'd') return { label: 'scale <i>d</i>', unit: '', ...lin(0.25, 3, 0.05, 2), get: () => st().d, set: v => { st().d = clamp(v, 0.25, 3); }, caseV: () => caseS().d, def: 1, redraw: 'draw' };
  if (key === 'tol') return { label: 'tolerance <i>τ</i>', unit: 'of max', ...lin(0, 0.1, 0.005, 3), get: () => st().tol, set: v => { st().tol = clamp(v, 0, 0.2); }, caseV: () => caseS().tol, def: 0, off: () => !st().nnC && !st().nnS, redraw: 'draw' };
  throw new Error(`no control ${key}`);
}
const redraw = () => { draw(); markChanged(); };
const controls = valueControls({
  bindOf, update, draw: redraw,
  after: () => {
    if (!state.s) return;
    setSeg($('nnC'), state.s.nnC ? 1 : 0); setSeg($('nnS'), state.s.nnS ? 1 : 0);
    for (const k of ['view1', 'view2']) setSeg($(k), state.s[k]);
    data.refresh();
  },
});
data.attach(controls, { update, changed: markChanged, labels: () => { drawDataPanel(); drawC(); drawS(); }, relimit: () => { compute(); limits(); draw(); markChanged(); } });

const segClick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); });
segClick('nnC', v => { state.s.nnC = v === '1'; redraw(); });
segClick('nnS', v => { state.s.nnS = v === '1'; redraw(); });
for (const k of ['view1', 'view2']) segClick(k, x => { state.s[k] = x; draw(); });
$('resetCase').addEventListener('click', () => selectCase(state.idx, false));

/* panel 2, the plane: the point moves a and b, a line moves one of them, a click on the ring of the truth puts both back to zero */
{
  const cv = $('cRot');
  let mode = null;
  const hit = e => {
    if (!PP || state.s.view2 !== 'plane') return null;
    const { x, y } = localIn(cv, e), { inner } = PP, px = PP.X(state.s.a), py = PP.Y(state.s.b);
    if (x < inner.l - 8 || x > inner.r + 8 || y < inner.t - 8 || y > inner.b + 8) return null;
    if (Math.hypot(x - px, y - py) <= 14) return 'ab';
    if (Math.hypot(x - PP.X(0), y - PP.Y(0)) <= 14) return 'centre';   // the ring of the truth: a click puts T back on it
    if (Math.abs(x - px) <= 10) return 'a';
    if (Math.abs(y - py) <= 10) return 'b';
    return null;
  };
  const setAt = (e, m) => {
    const { x, y } = localIn(cv, e), { inner } = PP;
    if (m !== 'b') state.s.a = snapT(-R_MAX + (x - inner.l) / (inner.r - inner.l) * 2 * R_MAX);
    if (m !== 'a') state.s.b = snapT(R_MAX - (y - inner.t) / (inner.b - inner.t) * 2 * R_MAX);
    redraw();
  };
  cv.addEventListener('pointermove', e => {
    if (mode) { setAt(e, mode); return; }
    const h = hit(e);
    cv.style.cursor = h === 'ab' ? 'move' : h === 'centre' ? 'pointer' : h === 'a' ? 'ew-resize' : h === 'b' ? 'ns-resize' : 'default';
  });
  cv.addEventListener('pointerdown', e => {
    const h = hit(e); if (!h) return;
    if (h === 'centre') { state.s.a = 0; state.s.b = 0; redraw(); return; }
    mode = h; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointerup', e => { mode = null; try { cv.releasePointerCapture(e.pointerId); } catch { /* released */ } });
  onJump(cv, e => {
    if (!PP || state.s.view2 !== 'plane') return null;
    const { x, y } = localIn(cv, e), { inner } = PP;
    return x < inner.l || x > inner.r || y < inner.t || y > inner.b ? null : 0;
  }, e => setAt(e, 'ab'));
}

/* ---------------------------------------------------------------------------
   Panels and the rail
   --------------------------------------------------------------------------- */
function renderRail() {
  if (panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const st = state.s, changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.btn('truth', '0', 'Back to the truth: a = 0, b = 0, d = 1', { text: true }),
    rail.btn('nnC', 'C', `Non-negative concentrations: ${onOff(st.nnC)}. Click to switch`, { text: true, on: st.nnC }),
    rail.btn('nnS', 'S', `Non-negative spectra: ${onOff(st.nnS)}. Click to switch`, { text: true, on: st.nnS }), rail.rule,
    ...st.species.map((sp, i) => rail.btn(`sp${i}`, sp.key, `${nameOf(st, i)}: ${sp.on ? 'on. Click to switch off' : 'off. Click to switch on'}`, { text: true, on: sp.on, style: `--c:${COLOR[sp.key]}` })),
    rail.rule, rail.btn('reseed', '⟳', 'New noise', { text: true }),
  ].join('');
}
$('rail').addEventListener('click', e => {
  const b = e.target.closest('[data-r]');
  if (!b) return;
  const r = b.dataset.r;
  rail.open = null;
  if (r === 'open') { panels.left = true; panels.set(); return; }
  if (r === 'case') { selectCase(+b.dataset.v); return; }
  if (r === 'reset') { selectCase(state.idx, false); return; }
  if (r === 'truth') { Object.assign(state.s, { a: 0, b: 0, d: 1 }); redraw(); return; }
  if (r === 'nnC' || r === 'nnS') { state.s[r] = !state.s[r]; redraw(); return; }
  if (r === 'reseed') { state.seed += 1; update(); return; }
  if (r.startsWith('sp')) { const sp = state.s.species[+r.slice(2)]; sp.on = !sp.on; data.renderSpecies(); update(); }
});

const panels = initWorkbench({ redraw: draw, renderRail });
const selector = caseSelector({ list: CASES, onSelect: i => selectCase(i) });

function selectCase(idx, push = true, carried = null) {
  state.idx = idx;
  state.s = { ...clone(CASES[idx].s), ...(carried ? TWO(clone(carried)) : {}) };
  selector.mark(idx);
  data.renderSpecies();
  compute(); limits();
  if (push) { try { const u = new URL(location.href); u.searchParams.set('case', CASES[idx].id); u.searchParams.delete('data'); history.replaceState(null, '', u); } catch { /* not essential */ } }
  draw(); markChanged();
}

$('general').innerHTML = GENERAL;
$('equations').innerHTML = `<h2>Equations</h2>${EQUATIONS.join('')}`;
$('caseTexts').innerHTML = CASES.map(c => `<div>${c.text}</div>`).join('');
state.s = clone(CASES[state.idx].s);
controls.fill(document);
const wanted = new URLSearchParams(location.search).get('case');
const start = CASES.findIndex(c => c.id === wanted);
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  fitWorkbench();
  selectCase(start < 0 ? state.idx : start, false, carriedData());
  renderCitations([$('general'), $('equations'), $('caseTexts')], $('refs'), SOURCES);
});
