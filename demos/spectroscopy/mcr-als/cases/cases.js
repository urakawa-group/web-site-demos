/**
 * MCR-ALS · Cases: the method run to its stop on realistic data, with every
 * setting on a control: number of components, initial guess, solver, the
 * constraints and the stop criterion. The result against the truth, the
 * lack of fit over the run, the residual. See the comment block in
 * index.html; the engine is ../als.js.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks } from '../../../../assets/plot.js';
import { renderCitations } from '../../../../assets/cite.js';
import { svd } from '../../../../assets/linalg.js';
import {
  fitWorkbench, initWorkbench, valueControls, foldingGroups, caseSelector,
  setSeg, rail, clamp, reserveLegends,
} from '../../../../assets/workbench.js';
import { AXES, T_END, build, sourceOf } from '../../rank/mixture.js';
import {
  $, clone, M, SOURCES as COMMON_SOURCES, DATA_BASE, caseOf, XAS_SPECIES, COLOR, DROPPED, LEVEL,
  fmtPct, fmtS, SC, T_TICKS, XLAB_T, LOG_TICKS, legend, legendHtml, lin, axOf, xRangeOf,
  dataLimits, drawData, dataLegends, drawBlocks, heatmap, MAP_LEGEND, BLOCK_LEGEND, dataControls, carriedData, nameOf,
  callout, frac, EQ_BILINEAR,
} from '../../rank/common.js';
import { run, match, congruence } from '../als.js';

initShell({ page: 'demo', views: true });

/* Locators read from the PDFs: Tauler 1995, p. 139 (the constraints:
   non-negativity, selectivity and zero-concentration windows, unimodality,
   closure) and p. 141 (the run ends when the lack of fit changes by less
   than 0.1 % between iterations, footnote of the table). */
const SOURCES = {
  ...COMMON_SOURCES,
  tauler: { key: 'Tauler.MultivariateCurveResolution.1995', journal: 'Chemom. Intell. Lab. Syst.' },
  bro: { key: 'Bro.FastNonnegativityconstrainedLeast.1997', journal: 'J. Chemom.' },
  unimodal: { key: 'Bro.LeastSquaresAlgorithms.1998', journal: 'J. Chemom.' },
  hardsoft: { key: 'deJuan.CombiningHardSoftmodelling.2000', lead: 'Tauler', journal: 'Chemom. Intell. Lab. Syst.' },
};

/* ---------------------------------------------------------------------------
   Settings: the data (rank/common.js) plus
     n        number of components
     init     'data' | 'efa' | 'svd' | 'random'
     solver   'nnls' | 'clip' | 'minvol';  lambda: the weight of the volume term
     tol      the run stops when a round changes the lack of fit by less than tol % of its value
     maxit    the most rounds
     nnC, nnS non-negative concentrations, spectra
     norm     each spectrum scaled to a maximum of 1 (not under closure)
     closure  the concentrations of every spectrum add up to 1
     unimodal each profile has one maximum
     windows  concentrations are zero outside the EFA windows (needs the EFA guess and no known spectrum)
     hard     the profiles follow consecutive first-order steps, rate constants fitted
     known    keys of the species whose spectrum is known and held
     base     the baseline: 'none' | 'subtract' (a straight line through both ends of every spectrum is
              taken off before the run) | 'component' (a straight line is held as the spectrum of one more component)
     spread   also run from eight initial guesses and draw the range of the answers (display only)
     view1    'spectra' | 'map' | 'truth';  view2 'fit' | 'residual' | 'matrices'
   --------------------------------------------------------------------------- */
const NMAX = 4;
const base = {
  ...clone(DATA_BASE), noise: 0.004, n: 3, init: 'data', solver: 'nnls', lambda: 0.01, tol: 0.1, maxit: 200,
  nnC: true, nnS: true, norm: true, closure: false, unimodal: false, windows: false, hard: false, known: [], base: 'none', spread: false,
  view1: 'spectra', view2: 'fit',
};
const DISPLAY_ONLY = ['view1', 'view2', 'spread'];
const cs = (o, f) => caseOf(base, o, f);
const NO_C = { C: { on: false, k: 0 } };
const SLOW = { B: { k: 0.15 }, C: { k: 0.03 } };

const CASES = [
  {
    id: 'three', title: 'Three Species, Run to a Stop', s: cs(),
    text: `<p>A turns into B and B into C, with noise. The run starts from three measured spectra, keeps concentrations and spectra non-negative, and ends by itself when a round changes the lack of fit by less than 0.1 % of its value [@tauler, p. 141]. That takes about twenty rounds.</p>
      <p>The fit ends just above what three components of the SVD leave, and the profiles are close to the true ones (dashed). B is the least well resolved: it is never alone. Lower the stop tolerance on the left and the run goes on for longer and gains a little; where a run stops is part of its result.</p>`,
  },
  {
    id: 'noise', title: 'A Noisy Measurement', s: cs({ noise: 0.03, unimodal: true }, { B: { c: 1610, w: 80 } }),
    text: `<p>Noise at a twentieth of the band heights, and B's band overlapping A's. The lack of fit is now mostly noise, which is fine: it sits just above the SVD level. What suffers are the profiles. Non-negativity cannot tell a real change from a noisy one, so they ripple.</p>
      <p>Here each profile is also asked to have one maximum only, which irons the ripples out and brings A's profile a little closer to the truth; switch it off to compare. It is a mild constraint that most reactions obey. It does not remove the overlap problem: for that, switch the kinetic model on.</p>`,
  },
  {
    id: 'formates', title: 'Two Similar Species, Slow Conversion', s: cs({ n: 2, spread: true }, { A: { c: 1595, w: 30 }, B: { c: 1580, w: 30, k: 0.01 }, ...NO_C }),
    text: `<p>Two species with almost the same band, 15 cm⁻¹ apart, as two formates on different sites might have, and a conversion that is only half done when the run ends. Every initial guess gives a fit at the noise level, but not the same answer: the shaded range in panels 3 and 4 is what eight different guesses returned.</p>
      <p>A is never gone, so no spectrum shows B alone, and B's resolved spectrum can carry part of A's band. This is the common situation on a working catalyst. Run the reaction longer, add a reference spectrum, or accept the range as the result.</p>`,
  },
  {
    id: 'drift', title: 'A Drifting Baseline', s: cs({ drift: 0.15, base: 'subtract' }),
    text: `<p>A baseline that tilts more and more over the run, as it does when a sample heats up or settles. Here it is caught before the analysis: a straight line through the two ends of every spectrum, where no species absorbs, is taken off. The three species come out as if there had been no drift.</p>
      <p>Set the baseline to "none" and the tilt leaks into the spectra of B and C. Set it to "one more component" with four components: the run is given the straight line as a known spectrum, yet C's spectrum stays tilted, because a baseline that grows like a product can be traded against it. Removing a baseline first is safer than asking the method to resolve it.</p>`,
  },
  {
    id: 'shift', title: 'A Band That Moves', s: cs({}, { B: { shift: 20 } }),
    text: `<p>The band of B shifts by 20 cm⁻¹ as B builds up, as bands do with coverage. A shifting band is not one spectrum times an amount, so the model no longer holds exactly. With three components the fit stays a little above the SVD level and B's spectrum is a compromise.</p>
      <p>Set the number of components to 4: the fit improves, and the extra component is not a species. It is what the shift leaves over. More components always fit better; that does not make them chemistry.</p>`,
  },
  {
    id: 'few', title: 'Too Few Components', s: cs({ n: 2 }),
    text: `<p>The same data resolved with two components. The run is content after a few rounds, but the lack of fit is several times the noise, and the residual in panel 2 is not noise: it has bands and a course in time. That is a third species asking to be let in.</p>
      <p>The two components found are mixtures of the three real ones. Deciding the number is the job of the Rank pages; here a wrong number shows as structure in what is left over.</p>`,
  },
  {
    id: 'many', title: 'Too Many Components', s: cs({ n: 4 }),
    text: `<p>Four components for three species. The lack of fit hardly improves over three, because there is nothing left to explain but noise. The extra component has to come from somewhere, and it takes a share of the real species: two resolved spectra now carry the same bands, and the profiles turn jagged, because the run can move signal between the two freely.</p>
      <p>Nothing in the fit warns of this. The sign is resolved spectra that look alike, and profiles that only make sense added together.</p>`,
  },
  {
    id: 'coevolve', title: 'Two Species, One Profile', s: cs({}, { D: { on: true } }),
    text: `<p>D forms together with C and has exactly its profile. Three components fit the four species to the noise: the third carries the bands of C and D in one spectrum, because nothing in this run ever changes one without the other.</p>
      <p>No constraint on this page separates them. It takes a second experiment in which C and D behave differently, analysed together with this one, or a reference spectrum of one of them.</p>`,
  },
  {
    id: 'parallel', title: 'Two Products in Parallel', s: cs({}, { C: { src: 'from:A' } }),
    text: `<p>A now turns into B and into C side by side. Both products grow with the same shape in time, only at different amounts, so the data hold two independent profiles, not three. The run stops after a few rounds with a fit at the noise, and the spectra of B and C come out mixed.</p>
      <p>Set the number of components to 2: the fit is as good. Three species are there, two can be resolved, and one of them is the sum of both products.</p>`,
  },
  {
    id: 'closure', title: 'Closure with a Species Out of Sight', s: cs({ n: 2, closure: true }, { C: { on: false } }),
    text: `<p>Closure says that the concentrations of every spectrum add up to 1: nothing is lost. It fixes the scale, which no other constraint here does, and so gives concentrations in real units. But it is only true if every species is seen.</p>
      <p>Here C forms from B and has no band. A and B no longer add up to 1, and forcing them to ruins the fit: the lack of fit is several times what two components can reach. Switch closure off and the run recovers. A constraint that is wrong shows in the fit, if the fit is compared with what the SVD leaves.</p>`,
  },
  {
    id: 'known', title: 'A Known Spectrum', s: cs({ n: 2, known: ['B'] }, { A: { c: 1600, w: 120 }, B: { c: 1600, w: 40, k: 0.01 }, ...NO_C }),
    text: `<p>The hard case of the Ambiguity page: a narrow band inside a broad one and a reaction that stops halfway, so that a whole area of answers fits. Here the spectrum of B is given and held, as from a reference measurement, and the run lands on the truth.</p>
      <p>Switch the known spectrum from B to A: A's spectrum was never in doubt in this run, so knowing it changes nothing and B's spectrum is still wrong. A reference helps where the ambiguity is, not anywhere.</p>`,
  },
  {
    id: 'windows', title: 'Windows from EFA', s: cs({ init: 'efa', windows: true }, SLOW),
    text: `<p>A fast first and a slow second step. The run starts from evolving factor analysis and also keeps its windows: outside the window of a species its concentration is set to zero [@tauler, p. 139]. Where a species really is absent, that removes ambiguity.</p>
      <p>Here it costs fit instead. An EFA window is where a species can be detected above the noise, and it closes while the species is still there. Compare the lack of fit with the windows switched off. A window from a blank or a known time before dosing is safe; one read off the noise level is a guess.</p>`,
  },
  {
    id: 'hard', title: 'Kinetics as a Constraint', s: cs({ hard: true }, { B: { c: 1610, w: 80 } }),
    text: `<p>B's band overlaps A's. Without help, non-negativity leaves B's spectrum and profile slightly off. Here the run is also told how the reaction goes: A turns into B and B into C, each step first order [@hardsoft]. In every round it takes the profiles it has just found, fits the two rate constants that describe them best, and replaces the profiles by those smooth model curves.</p>
      <p>That is good when the mechanism is right, as here: the profiles can no longer be anything but the model's shape, so the ambiguity is gone, and the result is two rate constants (in the values table, beside the true ones). It is bad when the mechanism is wrong; see the next case.</p>`,
  },
  {
    id: 'wrong', title: 'The Wrong Kinetic Model', s: cs({ hard: true }, { C: { src: 'from:A' } }),
    text: `<p>The two products in parallel, analysed with the model of consecutive steps. The lack of fit is almost the same as without the model, and the run returns two rate constants without complaint. They mean nothing: there is no second step.</p>
      <p>The data hold only two independent profiles, and the wrong model can describe them. A kinetic constraint is as good as the mechanism behind it, and the fit alone cannot tell a right mechanism from a wrong one that is flexible enough.</p>`,
  },
  {
    id: 'xas', title: 'XAS with a Kinetic Model', s: cs({ axis: 'xas', noise: 0.002, hard: true }, { A: XAS_SPECIES.A, B: { ...XAS_SPECIES.B, k: 0.15 }, C: { ...XAS_SPECIES.C, k: 0.03 } }),
    text: `<p>Three absorption edges 3 eV apart, a fast first and a slow second step. The spectra overlap everywhere above the edge and differ mostly in where they rise, which is hard on a method that looks for differences.</p>
      <p>With the kinetic model the three edges and both rate constants come out close to the truth. Switch the model off: non-negativity alone still does well on these data, because the first species is alone at the start and the last nearly alone at the end.</p>`,
  },
];

const EQUATIONS = [
  EQ_BILINEAR,
  callout({
    title: 'When the Run Stops',
    math: `${frac('| LoF<sub><i>r</i> − 1</sub> − LoF<sub><i>r</i></sub> |', 'LoF<sub><i>r</i> − 1</sub>')} · 100 &lt; tolerance`,
    text: 'After every round the lack of fit is compared with the one before. The run ends when it changes by less than the tolerance, 0.1 % in the original method [@tauler, p. 141], or at the largest number of rounds. A flat stretch is not the end of the road: a run can crawl for a long time and still be moving.',
    symbols: [['LoF<sub><i>r</i></sub>', 'the lack of fit after round <i>r</i>, in %']],
  }),
  callout({
    title: 'Closure',
    math: `<i>c<sub>ki</sub></i> ← ${frac('<i>c<sub>ki</sub></i>', 'Σ<sub><i>i</i></sub> <i>c<sub>ki</sub></i>')}`,
    text: 'The concentrations of every spectrum are divided by their sum, so that they add up to 1 [@tauler, p. 139]. This is a mass balance, and the only constraint here that fixes the scale. Under closure the spectra are not scaled to a maximum of 1; they come out in units of signal per unit concentration.',
    symbols: [['<i>c<sub>ki</sub></i>', 'concentration of species <i>i</i> in spectrum <i>k</i>']],
  }),
  callout({
    title: 'Unimodality and Windows',
    math: '<b>c</b><sub><i>i</i></sub> ← the closest curve with one maximum; &emsp; <i>c<sub>ki</sub></i> ← 0 outside the window of species <i>i</i>',
    text: 'Unimodality replaces each profile by the nearest one that rises to a single maximum and falls again, found by fitting a rising and a falling curve on either side of every possible peak position [@unimodal]. Windows set a concentration to zero where the species is known to be absent; here the windows are those of evolving factor analysis [@tauler, p. 139].',
    symbols: [],
  }),
  callout({
    title: 'The Kinetic Model',
    math: `${frac('d<i>c</i><sub>1</sub>', 'd<i>t</i>')} = −<i>k</i><sub>1</sub> <i>c</i><sub>1</sub>, &emsp; ${frac('d<i>c</i><sub>2</sub>', 'd<i>t</i>')} = <i>k</i><sub>1</sub> <i>c</i><sub>1</sub> − <i>k</i><sub>2</sub> <i>c</i><sub>2</sub>, &emsp; …`,
    text: 'Consecutive first-order steps 1 → 2 → … → <i>N</i>. In every round the components are put in the order in which they peak, the rate constants are fitted to their profiles, and the profiles are replaced by the model, each times its own scale [@hardsoft]. The page offers this one mechanism; a real analysis has to choose its own.',
    symbols: [['<i>k</i><sub>1</sub>, <i>k</i><sub>2</sub>', 'rate constants, fitted between 0.001 and 2 min⁻¹']],
  }),
  callout({
    title: 'Lack of Fit',
    math: `LoF (%) = 100 √(${frac('Σ <i>e<sub>ij</sub></i>²', 'Σ <i>x<sub>ij</sub></i>²')}), &emsp; <b>E</b> = <b>X</b> − <b>C</b> <b>S</b><sup>T</sup>`,
    text: 'The size of what the model leaves over, as a percentage of the size of the data [@ch29, Eq. 29.2, p. 627]. It cannot fall below what the first <i>N</i> components of the SVD leave. Close to that level, the constraints cost nothing; well above it, a constraint or the number of components is at odds with the data.',
    symbols: [['<i>e<sub>ij</sub></i>, <i>x<sub>ij</sub></i>', 'an element of the residual and of the data']],
  }),
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>The Solving page takes the method apart step by step. This page runs it to its stop, as it is used, and puts every choice an analysis makes on a control: the number of components, the initial guess, the solver, the constraints [@tauler, p. 139] and the stop criterion.</p>
  <p>Panel 1 is the data. Panel 2 is the run: the lack of fit after every round against the level the SVD leaves, or the residual as a map, or the model as matrices. Panels 3 and 4 are the resolved profiles and spectra (solid) over the true ones (dashed). A component has the colour of the true species its spectrum is closest to; one without a partner is grey.</p>
  <p>Two numbers on the right are worth watching in every case: the lack of fit against the SVD level, which says whether the constraints agree with the data, and how like the truth each profile and spectrum is, which a measurement can never show. Several cases have a good first number and a bad second one.</p>
  <h2>Using the Plots</h2>
  <p>Every setting is on the left and stays there; a case only sets values, hover it for what it shows. Most case texts end with something to change.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null, seed: 1, gseed: 1 };
let D = null, LIM = null;
const rgba = (hex, al) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${al})`;
const NEG = rgba(C['map-neg'], 0.55), STOP = C['data-highlight'];
const windowsOn = st => st.windows && st.init === 'efa' && !st.known.length && st.base !== 'component';
/** A straight line through the two ends of every spectrum (the mean of the first and of the last eight points), taken off. */
function detrend(X) {
  const e = 8;
  return X.map(row => {
    const m = row.length; let a = 0, b = 0;
    for (let j = 0; j < e; j++) { a += row[j] / e; b += row[m - 1 - j] / e; }
    const x0 = (e - 1) / 2, x1 = m - 1 - (e - 1) / 2;
    return Float64Array.from(row, (v, j) => v - (a + (b - a) * (j - x0) / (x1 - x0)));
  });
}
/** The initial guesses of the spread: the three fixed ones and five random ones. */
const GUESSES = [['data', 1], ['efa', 1], ['svd', 1], ['random', 1], ['random', 2], ['random', 3], ['random', 4], ['random', 5]];

/** The data, the run to its stop, and which true species each component is. */
function compute() {
  const st = state.s, B = build(st, state.seed), n = clamp(st.n, 1, NMAX);
  const X = st.base === 'subtract' ? detrend(B.X) : B.X;   // what the run sees
  const s = svd(X).s, tot = s.reduce((a, x) => a + x * x, 0);
  // the truth in the scale of the run: as it is under closure, else spectra at a maximum of 1
  const truth = st.species.filter(sp => sp.on).map(sp => {
    const mx = st.closure ? 1 : Math.max(...B.pure[sp.key]) || 1;
    return { sp, c: B.prof[sp.key].map(x => x * mx), s: B.pure[sp.key].map(x => x / mx) };
  });
  // the baseline as the data have it: a slope over the spectral range times its growth in time
  const ax = AXES[st.axis], slope = B.grid.map(x => (x - ax.from) / (ax.to - ax.from));
  const baseTruth = { sp: { key: 'baseline' }, base: true, c: B.ts.map(t => st.drift * t / T_END), s: slope };
  if (st.base === 'component') truth.push(baseTruth);
  const known = [...(st.base === 'component' ? [baseTruth] : []), ...st.known.map(k => truth.find(t => t.sp.key === k)).filter(Boolean)];
  const opts = {
    n, init: st.init, seed: state.gseed, noise: st.noise, thr: 2, solver: st.solver, lambda: st.lambda,
    nnC: st.nnC, nnS: st.nnS, norm: st.norm, closure: st.closure, unimodal: st.unimodal, windows: windowsOn(st), hard: st.hard, ts: B.ts,
    known: known.map(t => t.s), iters: clamp(Math.round(st.maxit), 2, 500), tol: st.tol,
  };
  const tr = run(X, opts);
  const fin = tr[tr.length - 1], pick = match(fin.S, truth.map(t => t.s));
  // the true rate constants, if the species that are on form the chain the kinetic model assumes
  const on = st.species.map((sp, i) => ({ sp, i })).filter(o => o.sp.on);
  const isChain = on.length >= 2 && on.every((o, p) => (p === 0 ? sourceOf(st, o.i).kind === 'start' : sourceOf(st, o.i).kind === 'from' && sourceOf(st, o.i).of === on[p - 1].i));
  D = {
    B, X, n, tr, fin, truth, of: pick.map(j => (j < 0 ? null : truth[j])), spread: st.spread ? spreadOf(X, opts, truth) : null,
    floor: tot > 0 ? 100 * Math.sqrt(s.slice(n).reduce((a, x) => a + x * x, 0) / tot) : 0,
    rounds: tr.rounds, stopped: tr.stopped, fallback: tr[0].fallback, windows: tr[0].windows,
    trueK: isChain ? on.slice(1).map(o => o.sp.k) : null,
    lofs: tr.filter(t => t.kind === 'conS').map(t => t.lof),
  };
}
/**
 * The same run from eight initial guesses: for every true species, the lowest and highest value its resolved
 * profile and spectrum take over the runs, and the range of the lack of fit. A component is given to the
 * species its spectrum is most like, as in the main run.
 */
function spreadOf(X, opts, truth) {
  const band = truth.map(() => ({ c: null, s: null })), lofs = [];
  const widen = (b, v) => (b ? { min: b.min.map((x, i) => Math.min(x, v[i])), max: b.max.map((x, i) => Math.max(x, v[i])) } : { min: Array.from(v), max: Array.from(v) });
  for (const [init, seed] of GUESSES) {
    const tr = run(X, { ...opts, init, seed, windows: opts.windows && init === 'efa' }), fin = tr[tr.length - 1];
    lofs.push(fin.lof);
    match(fin.S, truth.map(t => t.s)).forEach((j, i) => { if (j >= 0) { band[j].c = widen(band[j].c, fin.C[i]); band[j].s = widen(band[j].s, fin.S[i]); } });
  }
  return { band, lo: Math.min(...lofs), hi: Math.max(...lofs) };
}
function limits() {
  const st = state.s, L = dataLimits(D.B.X, D.B.pure);
  const cm = st.closure ? 1 : Math.max(0.1, ...D.truth.map(t => Math.max(...t.c)));
  const sm = st.closure ? Math.max(0.1, ...D.truth.map(t => Math.max(...t.s))) : 1;
  const lo = clamp(Math.floor(Math.log10(Math.max(D.floor, 1e-12))), -4, 0);
  LIM = { ...L, c: [-0.3 * cm, 1.5 * cm], s: [-0.3 * sm, 1.3 * sm], lof: [lo, 2.5], rounds: Math.max(60, clamp(Math.round(st.maxit), 2, 500) <= 60 ? 60 : 0) };
}
const colourFor = t => (t.base ? C['ink-300'] : COLOR[t.sp.key]);
const colourOf = i => (D.of[i] ? colourFor(D.of[i]) : DROPPED);
const compName = i => (D.of[i] ? D.of[i].sp.key : `${i + 1}`);
const residual = () => D.X.map((row, i) => { const e = Float64Array.from(row); for (let a = 0; a < D.n; a++) { const w = D.fin.C[a][i], s = D.fin.S[a]; for (let j = 0; j < M; j++) e[j] -= w * s[j]; } return e; });

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
function drawDataPanel() {
  const st = state.s, o = drawData($('cData'), { st, B: D.B, Xp: D.X, lim: LIM, view: st.view1, ylabel: 'signal / –' });
  $('subData').textContent = st.base === 'subtract' && st.view1 !== 'truth' ? `${o.sub.slice(0, -1)}, after a straight line through both ends of each spectrum was taken off.` : o.sub; legend($('legData'), o.leg);
}

const fitLegend = () => [['lack of fit', C['ink-700'], ''], [`the first ${D.n} of the SVD`, LEVEL, 'dashed'], ['where the run stopped', STOP, 'dot']];
function drawFit() {
  const cv = $('cRun'), L = LIM.lof, xmax = Math.max(60, D.rounds), lofs = D.lofs;
  const lg = v => clamp(Math.log10(Math.max(v, 1e-300)), L[0], L[1]);
  const p = plot(cv, { x: [0, xmax], y: L, xlabel: 'round / –', ylabel: 'lack of fit / %', xticks: ticks(0, xmax, 6, v => v.toFixed(0)).filter(([v]) => v < xmax), yticks: LOG_TICKS.filter(([v]) => v >= L[0] && v <= L[1]), scale: SC() });
  p.line([0, xmax], [lg(D.floor), lg(D.floor)], LEVEL, CHART.lineThin, CHART.dash);
  p.line(lofs.map((_, i) => i + 1), lofs.map(lg), C['ink-700'], CHART.lineData);
  p.dot(lofs.length, lg(lofs[lofs.length - 1]), STOP, 5);
  p.text(`${D.rounds} rounds`, Math.min(lofs.length + 0.03 * xmax, 0.8 * xmax), lg(lofs[lofs.length - 1]) + 0.12 * (L[1] - L[0]), STOP, 'left');
  p.axes();
  $('subRun').textContent = D.stopped === 'tol' ? `Lack of fit after every round, log scale. Stopped by the tolerance after ${D.rounds} rounds.` : `Lack of fit after every round, log scale. Not settled after ${D.rounds} rounds, the most allowed.`;
  legend($('legRun'), fitLegend());
}
function drawResidual() {
  const st = state.s, ax = axOf(st), E = residual(), q = E.length;
  let mx = 0; for (const row of E) for (const x of row) mx = Math.max(mx, Math.abs(x));
  heatmap($('cRun'), { x: xRangeOf(st), y: [0, T_END], xlabel: ax.label, ylabel: XLAB_T, xticks: ax.ticks, yticks: T_TICKS, scale: SC() }, q, M, (i, j) => E[i][j], mx || 1);
  $('subRun').innerHTML = 'What the model leaves over, <b>E</b>, time upwards. Noise has no pattern; bands or stripes mean something is missing.';
  legend($('legRun'), MAP_LEGEND(mx || 1));
}
function drawMatrices() {
  const X = D.X, q = X.length, c = D.fin, n = D.n, E = residual();
  drawBlocks($('cRun'), [
    { label: 'X', role: 'data', rows: q, cols: M, h: 'q', w: 'm', at: (r, j) => X[r][j], max: LIM.map }, '≈',
    { label: 'C', role: 'score', rows: q, cols: n, h: 'q', w: 'n', at: (r, a) => c.C[a][r] }, ' ',
    { label: 'S^T^', role: 'load', rows: n, cols: M, h: 'n', w: 'm', at: (r, j) => c.S[r][j] }, '+',
    { label: 'E', role: 'data', rows: q, cols: M, h: 'q', w: 'm', at: (r, j) => E[r][j], max: LIM.map },
  ], { mode: 'numbers' });
  $('subRun').innerHTML = 'The data, the model <b>C</b> <b>S</b><sup>T</sup> at the end of the run and what it leaves over, on the colour scale of the data.';
  legend($('legRun'), BLOCK_LEGEND.slice(0, 2));
}
function drawRun() {
  const v = state.s.view2;
  if (v === 'residual') drawResidual(); else if (v === 'matrices') drawMatrices(); else drawFit();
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
  ...Array.from({ length: D.n }, (_, i) => [D.of[i] ? (D.of[i].base ? 'baseline' : nameOf(state.s, state.s.species.indexOf(D.of[i].sp))) : `component ${i + 1}, no partner`, colourOf(i), '']),
  ['true', C['ink-500'], 'dashed'], ['below zero', NEG, 'bar'], ...(state.s.spread ? [['range over 8 initial guesses', rgba(C['ink-700'], 0.16), 'bar']] : []),
];
/** Panels 3 and 4: the resolved curves over the true ones. Every true species is drawn, resolved or not. */
function drawCurves(cv, opts, xs, now, tru) {
  const p = plot(cv, { ...opts, scale: SC() });
  p.hline(0);
  for (let i = 0; i < D.n; i++) fillBetween(p, xs, now[i].map(v => Math.min(v, 0)), xs.map(() => 0), NEG);
  if (D.spread) D.truth.forEach((t, j) => { const b = D.spread.band[j][tru]; if (b) fillBetween(p, xs, b.min, b.max, rgba(colourFor(t), 0.16)); });
  for (const t of D.truth) p.line(xs, t[tru], colourFor(t), CHART.lineThin, CHART.dash);
  for (let i = 0; i < D.n; i++) p.line(xs, now[i], colourOf(i), CHART.lineData);
  p.axes();
}
function drawC() {
  drawCurves($('cC'), { x: [0, T_END], y: LIM.c, xlabel: XLAB_T, ylabel: 'concentration / –', xticks: T_TICKS, yticks: ticks(LIM.c[0], LIM.c[1], 4) }, D.B.ts, D.fin.C, 'c');
  $('subC').textContent = state.s.closure ? 'The profiles at the end of the run; under closure they add up to 1.' : 'The profiles at the end of the run.';
  legend($('legC'), curveLegend());
}
function drawS() {
  const st = state.s, ax = axOf(st);
  drawCurves($('cS'), { x: xRangeOf(st), y: LIM.s, xlabel: ax.label, ylabel: 'pure spectrum / –', xticks: ax.ticks, yticks: ticks(LIM.s[0], LIM.s[1], 4) }, D.B.grid, D.fin.S, 's');
  $('subS').textContent = st.known.length ? `The pure spectra at the end of the run; that of ${st.known.join(' and ')} was given.` : 'The pure spectra at the end of the run.';
  legend($('legS'), curveLegend());
}

function drawTable() {
  const st = state.s, c = D.fin, f3 = v => v.toFixed(3), f4 = v => v.toFixed(4);
  let rows = `<tr><th>the run</th><th>rounds</th><th>stopped by</th></tr>
    <tr><td></td><td>${D.rounds}</td><td>${D.stopped === 'tol' ? 'tolerance' : 'the limit'}</td></tr>
    <tr><th>lack of fit / %</th><th>at the end</th><th>SVD, ${D.n}</th></tr>
    <tr><td></td><td>${fmtPct(c.lof)}</td><td>${fmtPct(D.floor)}</td></tr>
    <tr><td>8 guesses</td><td colspan="2">${D.spread ? `${fmtPct(D.spread.lo)} … ${fmtPct(D.spread.hi)}` : '–'}</td></tr>
    <tr><th>like the truth</th><th>profile</th><th>spectrum</th></tr>`;
  for (let i = 0; i < D.n; i++) {
    const t = D.of[i];
    rows += `<tr><td style="color:${colourOf(i)}">${t && t.base ? 'base' : compName(i)}</td><td>${t ? f3(congruence(c.C[i], t.c)) : '–'}</td><td>${t ? f3(congruence(c.S[i], t.s)) : '–'}</td></tr>`;
  }
  rows += '<tr><th><i>k</i> / min⁻¹</th><th>fitted</th><th>true</th></tr>';
  for (let i = 0; i < NMAX - 1; i++) {
    const k = st.hard && c.ks ? c.ks[i] : null, t = D.trueK ? D.trueK[i] : null;
    rows += `<tr><td><i>k</i><sub>${i + 1}</sub></td><td>${k != null ? f4(k) : '–'}</td><td>${st.hard && k != null ? (t != null ? f4(t) : 'no such step') : '–'}</td></tr>`;
  }
  $('readout').innerHTML = rows;
  const notes = [];
  if (D.fallback) notes.push('Evolving factor analysis found no window for every species, so the run started from spectra taken from the data.');
  if (st.windows && !D.windows) notes.push('The windows are not applied: they need the EFA initial guess, a window for every species and no known spectrum.');
  if (st.base === 'component' && st.closure) notes.push('Closure counts the baseline as a species here, which it is not.');
  if (st.closure && st.norm) notes.push('Under closure the spectra are not scaled to a maximum of 1.');
  $('sideNote').innerHTML = `${notes.length ? `<b>${notes.join(' ')}</b> ` : ''}The lack of fit is the size of what the model leaves over, as a percentage of the size of the data; "SVD, ${D.n}" is the least ${D.n === 1 ? 'one component' : `${D.n} components`} can leave. "like the truth" is the cosine of the angle between a curve and the true one: 1 for the same shape, whatever the scale. "8 guesses" is the range of the lack of fit when the same run starts from eight different initial guesses (data, EFA, SVD and five random ones); the shaded ranges in panels 3 and 4 are what those runs returned. A true rate constant is shown where the species that are switched on form the consecutive steps the model assumes.`;
}

function draw() {
  const st = state.s;
  reserveLegends([...dataLegends(st, LIM), legendHtml(fitLegend()), legendHtml(MAP_LEGEND(1)), legendHtml(BLOCK_LEGEND.slice(0, 2)), legendHtml(curveLegend())]);
  drawDataPanel(); drawRun(); drawC(); drawS(); drawTable();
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
const SOLVER_NAME = { nnls: 'ALS with NNLS', clip: 'ALS, negatives set to zero', minvol: 'ALS with NNLS and minimum volume' };
const BOOLS = ['nnC', 'nnS', 'norm', 'closure', 'unimodal', 'windows', 'hard'];
const sums = foldingGroups(() => {
  const st = state.s, on = [st.nnC && 'C ≥ 0', st.nnS && 'S ≥ 0', st.closure && 'closure', st.unimodal && 'one maximum', windowsOn(st) && 'windows', st.hard && 'kinetics', st.known.length && `known ${st.known.join(', ')}`, st.base !== 'none' && `baseline ${st.base === 'subtract' ? 'subtracted' : 'component'}`].filter(Boolean);
  return {
    case: `${state.idx + 1} · ${CASES[state.idx].title}`,
    run: `<i>N</i> = ${st.n} · guess: ${{ data: 'data', efa: 'EFA', svd: 'SVD', random: 'random' }[st.init]} · ${st.tol.toPrecision(1)} %`,
    constraints: on.join(' · ') || 'none',
    ...data.summaries(),
  };
});
const logBind = (key, label, unit, lo, hi, def, digits) => {
  const a = Math.log10(lo), span = Math.log10(hi) - a;
  return { label, unit, min: 0, max: 40, step: 1, toR: v => Math.round(40 * (Math.log10(clamp(v, lo, hi)) - a) / span), fromR: r => 10 ** (a + span * r / 40), fmt: v => (+v).toPrecision(digits), get: () => state.s[key], set: v => { state.s[key] = clamp(v, lo, hi); }, caseV: () => caseS()[key], def, redraw: 'update' };
};
function bindOf(key) {
  const b = data.bind(key);
  if (b) return b;
  if (key === 'tol') return logBind('tol', 'stop tolerance', '%', 0.001, 1, 0.1, 2);
  if (key === 'lambda') return { ...logBind('lambda', 'volume weight <i>λ</i>', '', 1e-4, 0.1, 0.01, 2), off: () => state.s.solver !== 'minvol' };
  if (key === 'maxit') return { label: 'most rounds', unit: '', ...lin(10, 500, 10, 0), get: () => state.s.maxit, set: v => { state.s.maxit = clamp(Math.round(v), 2, 500); }, caseV: () => caseS().maxit, def: 200, redraw: 'update' };
  throw new Error(`no control ${key}`);
}
const controls = valueControls({
  bindOf, update, draw,
  after: () => {
    if (!state.s) return;
    const st = state.s;
    setSeg($('nSeg'), st.n); setSeg($('initSeg'), st.init); $('solver').value = st.solver;
    for (const k of BOOLS) setSeg($(k), st[k] ? 1 : 0);
    setSeg($('baseSeg'), st.base); setSeg($('spread'), st.spread ? 1 : 0);
    for (const k of ['view1', 'view2']) setSeg($(k), st[k]);
    $('reguess').disabled = st.init !== 'random';
    // what cannot act at the moment is greyed, with the reason on hover; its value stays
    const winOk = st.init === 'efa' && !st.known.length && st.base !== 'component';
    $('windows').querySelectorAll('button').forEach(b => { b.disabled = !winOk; });
    $('windows').title = winOk ? '' : 'Windows come from evolving factor analysis: they need the EFA initial guess and no known spectrum or baseline component';
    $('norm').querySelectorAll('button').forEach(b => { b.disabled = st.closure; });
    $('norm').title = st.closure ? 'Closure sets the scale itself' : '';
    $('knownSeg').querySelectorAll('button').forEach(b => {
      const sp = st.species.find(x => x.key === b.dataset.v);
      b.setAttribute('aria-pressed', String(st.known.includes(b.dataset.v)));
      b.disabled = !sp.on;
    });
    data.refresh();
  },
});
data.attach(controls, { update, changed: markChanged, labels: () => { drawDataPanel(); drawC(); drawS(); }, relimit: () => { compute(); limits(); draw(); markChanged(); } });

const segClick = (id, fn) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) fn(b.dataset.v); });
segClick('nSeg', v => { state.s.n = clamp(+v, 1, NMAX); update(); });
segClick('initSeg', v => { state.s.init = v; update(); });
for (const k of BOOLS) segClick(k, v => { state.s[k] = v === '1'; if (k === 'closure') { compute(); limits(); draw(); markChanged(); } else update(); });
segClick('baseSeg', v => { state.s.base = v; compute(); limits(); draw(); markChanged(); });
segClick('spread', v => { state.s.spread = v === '1'; compute(); draw(); });
segClick('knownSeg', v => { const i = state.s.known.indexOf(v); if (i < 0) state.s.known.push(v); else state.s.known.splice(i, 1); state.s.known.sort(); update(); });
for (const k of ['view1', 'view2']) segClick(k, x => { state.s[k] = x; draw(); });
$('solver').innerHTML = Object.entries(SOLVER_NAME).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('solver').addEventListener('change', e => { state.s.solver = e.target.value; update(); });
$('reguess').addEventListener('click', () => { state.gseed += 1; update(); });
$('resetCase').addEventListener('click', () => selectCase(state.idx, false));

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
    rail.fly('n', rail.btn('nFly', `N${st.n}`, 'Components', { text: true }),
      `<div class="fly-title">Components <i>N</i></div>${Array.from({ length: NMAX }, (_, i) => rail.item('n', i + 1, `N = ${i + 1}`, i + 1 === st.n)).join('')}`),
    rail.btn('closure', 'Σ', `Closure: ${st.closure ? 'on' : 'off'}. Click to switch`, { text: true, on: st.closure }),
    rail.btn('hard', 'k', `Kinetic model: ${st.hard ? 'on' : 'off'}. Click to switch`, { text: true, on: st.hard }), rail.rule,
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
  if (r === 'n') { state.s.n = +b.dataset.v; update(); return; }
  if (r === 'closure') { state.s.closure = !state.s.closure; compute(); limits(); draw(); markChanged(); return; }
  if (r === 'hard') { state.s.hard = !state.s.hard; update(); return; }
  if (r === 'reseed') { state.seed += 1; update(); return; }
  if (r.startsWith('sp')) { const sp = state.s.species[+r.slice(2)]; sp.on = !sp.on; data.renderSpecies(); update(); }
});

const panels = initWorkbench({ redraw: draw, renderRail });
const selector = caseSelector({ list: CASES, onSelect: i => selectCase(i) });

function selectCase(idx, push = true, carried = null) {
  state.idx = idx;
  state.s = { ...clone(CASES[idx].s), ...(carried ? clone(carried) : {}) };
  selector.mark(idx);
  data.renderSpecies();
  compute(); limits();
  if (push) { try { const u = new URL(location.href); u.searchParams.set('case', CASES[idx].id); u.searchParams.delete('data'); u.searchParams.delete('n'); history.replaceState(null, '', u); } catch { /* not essential */ } }
  draw(); markChanged();
}

$('general').innerHTML = GENERAL;
$('equations').innerHTML = `<h2>Equations</h2>${EQUATIONS.join('')}`;
$('caseTexts').innerHTML = CASES.map(c => `<div>${c.text}</div>`).join('');
$('knownSeg').innerHTML = DATA_BASE.species.map(sp => `<button type="button" data-v="${sp.key}" title="The spectrum of ${sp.key} is known and held">${sp.key}</button>`).join('');
state.s = clone(CASES[state.idx].s);
controls.fill(document);
const wanted = new URLSearchParams(location.search).get('case');
const start = CASES.findIndex(c => c.id === wanted);
const carried = carriedData(), nCarried = parseInt(new URLSearchParams(location.search).get('n'), 10);
if (carried) carried.n = clamp(nCarried >= 1 ? nCarried : (carried.species ?? []).filter(sp => sp.on).length || 1, 1, NMAX);
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  fitWorkbench();
  selectCase(start < 0 ? state.idx : start, false, carried);
  renderCitations([$('general'), $('equations'), $('caseTexts')], $('refs'), SOURCES);
});
