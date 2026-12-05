/**
 * MCR-ALS · Cases, without the page: the settings, the seventeen cases with
 * their texts, and solve(), which turns settings into the data, the run and
 * its comparison with the truth. No drawing and no document in here, so
 * tests/claims.mjs can run every case and check what its text says.
 */
import { clamp, clone } from '../../../../assets/util.js';
import { svd } from '../../../../assets/linalg.js';
import { build, sourceOf } from '../../_matrix/mixture.js';
import { DATA_BASE, caseOf, XAS_SPECIES } from '../../_matrix/data.js';
import { run, match } from '../als.js';
import { bandTest } from '../bands.js';

/* ---------------------------------------------------------------------------
   Settings: the data (_matrix/data.js) plus
     n        number of components
     init     'data' | 'efa' | 'svd' | 'random'
     solver   'nnls' | 'clip' | 'minvol';  lambda: the weight of the volume term
     tol      the run stops when a round changes the residual error by less than tol % of its value
     maxit    the most rounds
     nnC, nnS non-negative concentrations, spectra
     norm     each spectrum scaled to a maximum of 1 (not under closure)
     closure  the concentrations of every spectrum add up to 1
     unimodal each profile has one maximum
     windows  concentrations are zero outside the EFA windows (needs the EFA guess and no known spectrum)
     hard     the profiles follow consecutive first-order steps, rate constants fitted
     known    keys of the species whose spectrum is known and held
     base     the baseline: 'none' | 'subtract' (a straight line through both ends of every spectrum is
              taken off before the run) | 'component' (the baseline is one more component, with its true shape)
     baseHeld    the spectrum of that component is held (else its shape is only the first guess)
     baseNNc, baseNNs   the non-negativity of concentrations and of spectra applies to it too
     baseClosure it counts in the closure
     spread   also run from eight initial guesses and draw the range of the answers (display only)
     view1    'spectra' | 'map' | 'truth';  view2 'fit' | 'residual' | 'matrices' | 'bands'
   --------------------------------------------------------------------------- */
export const NMAX = 6;
const base = {
  ...clone(DATA_BASE), noise: 0.004, n: 3, init: 'data', solver: 'nnls', lambda: 0.01, tol: 0.1, maxit: 200,
  nnC: true, nnS: true, norm: true, closure: false, unimodal: false, windows: false, hard: false, known: [], base: 'none', baseHeld: false, baseNNc: true, baseNNs: true, baseClosure: false, spread: false,
  view1: 'spectra', view2: 'fit',
};
const cs = (o, f) => caseOf(base, o, f);
const NO_C = { C: { on: false, k: 0 } };
const SLOW = { B: { k: 0.15 }, C: { k: 0.03 } };

export const CASES = [
  {
    id: 'three', title: 'Three Species, Run to a Stop', s: cs(),
    text: `<p>A → B → C with noise, started from three measured spectra, concentrations and spectra non-negative. The run stops when a round changes the residual error by less than 0.1 % of its value [@tauler, p. 141]: about twenty rounds.</p><p>The fit ends just above the level of three SVD components. The profiles are close to the true ones (dashed); B, which is never alone, is resolved worst. A lower stop tolerance runs longer and gains a little.</p>`,
  },
  {
    id: 'noise', title: 'A Noisy Measurement', s: cs({ noise: 0.03, unimodal: true }, { B: { c: 1610, w: 80 } }),
    text: `<p>Noise at a twentieth of the band heights; B's band overlaps A's. The residual error is mostly noise and sits just above the SVD level. Non-negativity cannot tell a real change from a noisy one, so the profiles ripple.</p><p>Here each profile is also held to one maximum. That removes the ripples and brings A's profile closer to the truth; switch it off to compare. It does not resolve the overlap: for that, switch the kinetic model on.</p>`,
  },
  {
    id: 'formates', title: 'Two Similar Species, Slow Conversion', s: cs({ n: 2, spread: true }, { A: { c: 1595, w: 30 }, B: { c: 1580, w: 30, k: 0.01 }, ...NO_C }),
    text: `<p>Two species with almost the same band, 15 cm⁻¹ apart, as two formates on different sites, and a conversion only half done at the end. Every initial guess fits at the noise level, but the answers differ: the shaded range in panels 3 and 4 is what eight guesses returned.</p><p>A is never gone, so no spectrum shows B alone, and B's resolved spectrum can carry part of A's band. Remedies: a longer run, a reference spectrum, or the range reported as the result.</p>`,
  },
  {
    id: 'drift', title: 'A Drifting Baseline', s: cs({ drift: 0.15, base: 'subtract' }),
    text: `<p>A baseline that tilts more and more over the run. Here a straight line through the two ends of every spectrum is taken off before the analysis, and the three species come out as without drift.</p><p>Baseline "none": the tilt leaks into the spectra of B and C. "One more component" with four components: C's spectrum stays tilted, because a baseline that grows like a product can be traded against it. Remove a baseline first; do not resolve it.</p>`,
  },
  {
    id: 'jumps', title: 'A Baseline That Jumps', s: cs({ drift: 0.15, driftShape: 'curve', driftTime: 'jumps', base: 'component', n: 4 }),
    text: `<p>A curved baseline whose amount jumps from spectrum to spectrum. Here it is one more component, four in all, and it is resolved, spectrum and amount: nothing else in the data changes the way it does.</p><p>Baseline "subtracted" with three components: a straight line cannot take off a curve, and the fit stays well above the SVD level. Baseline over time "growing": it now rises like the product C, and its spectrum is no longer found.</p>`,
  },
  {
    id: 'offset', title: 'A Constant Offset', s: cs({ drift: 0.15, driftShape: 'offset', driftTime: 'constant' }),
    text: `<p>The same flat offset under every spectrum. Three components fit down to the SVD level and nothing looks wrong, but the spectra are: the species add up to the same total in every spectrum, so a constant offset is a mixture of their profiles and is shared out among their spectra.</p><p>Baseline "subtracted" takes it off and the spectra come out right. "One more component" with four components does not help: the run cannot tell a constant from the sum of the species.</p>`,
  },
  {
    id: 'shift', title: 'A Band That Moves', s: cs({}, { B: { shift: 20 } }),
    text: `<p>The band of B shifts by 20 cm⁻¹ as B builds up. A shifting band is not one spectrum times an amount, so the bilinear model no longer holds exactly: with three components the fit stays above the SVD level and B's spectrum is a compromise.</p><p>With four components the fit improves, and the fourth is not a species but what the shift leaves over. Panel 2, "bands": the region of B holds more than one shape, but two fixed bands would look the same. A shift this small cannot be told from them.</p>`,
  },
  {
    id: 'few', title: 'Too Few Components', s: cs({ n: 2 }),
    text: `<p>The same data with two components. The run stops after a few rounds, but the residual error is several times the noise, and the residual in panel 2 has bands and a course in time: a third species is missing.</p><p>The two components found are mixtures of the three real ones. The number of components is the subject of the Rank pages; here a wrong number shows as structure in the residual.</p>`,
  },
  {
    id: 'many', title: 'Too Many Components', s: cs({ n: 4 }),
    text: `<p>Four components for three species. The residual error hardly improves over three: only noise is left to explain. The extra component takes a share of the real species, so two resolved spectra carry the same bands and the profiles turn jagged.</p><p>The fit gives no warning. The signs are resolved spectra that look alike and profiles that only make sense added together.</p>`,
  },
  {
    id: 'coevolve', title: 'Two Species, One Profile', s: cs({}, { D: { on: true } }),
    text: `<p>D forms together with C and has exactly its profile. Three components fit the four species to the noise: the third carries the bands of C and D in one spectrum, because the two never change independently.</p><p>No constraint on this page separates them. That takes a second experiment in which C and D behave differently, analysed together with this one, or a reference spectrum.</p>`,
  },
  {
    id: 'parallel', title: 'Two Products in Parallel', s: cs({}, { C: { src: 'from:A' } }),
    text: `<p>A turns into B and into C side by side. Both products grow with the same shape in time, at different amounts, so the data hold two independent profiles, not three. The run stops after a few rounds at the noise level, with the spectra of B and C mixed.</p><p>Two components fit as well. Three species are present, two can be resolved, and one of the two is the sum of both products.</p>`,
  },
  {
    id: 'closure', title: 'Closure with a Species Out of Sight', s: cs({ n: 2, closure: true }, { C: { on: false } }),
    text: `<p>Closure: the concentrations of every spectrum add up to 1. It is the only constraint here that fixes the scale, and it holds only if every species is seen.</p><p>Here C forms from B and has no band. A and B no longer add up to 1, and forcing them to raises the residual error to several times the level of two SVD components. With closure off the run recovers. A wrong constraint shows in the fit.</p>`,
  },
  {
    id: 'known', title: 'A Known Spectrum', s: cs({ n: 2, known: ['B'] }, { A: { c: 1600, w: 120 }, B: { c: 1600, w: 40, k: 0.01 }, ...NO_C }),
    text: `<p>The hard case of the Ambiguity page: a narrow band inside a broad one and a reaction that stops halfway, so an area of answers fits. Here the spectrum of B is given and held, as from a reference measurement, and the run returns the truth.</p><p>With the known spectrum switched from B to A, nothing changes and B's spectrum is still wrong: A's spectrum was never in doubt. A reference helps only where the ambiguity is.</p>`,
  },
  {
    id: 'windows', title: 'Windows from EFA', s: cs({ init: 'efa', windows: true }, SLOW),
    text: `<p>A fast first and a slow second step. The run starts from evolving factor analysis and keeps its windows: outside the window of a species its concentration is set to zero [@tauler, p. 139].</p><p>Here that costs fit. An EFA window is where a species is detected above the noise, and it closes while the species is still there; compare the residual error with the windows off. A window from a blank or a known time before dosing is safe.</p>`,
  },
  {
    id: 'hard', title: 'Kinetics as a Constraint', s: cs({ hard: true }, { B: { c: 1610, w: 80 } }),
    text: `<p>B's band overlaps A's, and non-negativity alone leaves B slightly off. Here the run also uses a kinetic model, A → B → C, each step first order [@hardsoft]: in every round the rate constants are fitted to the profiles, and the profiles are replaced by the model's.</p><p>With the right mechanism, as here, the ambiguity is gone and the result is two rate constants (values table). With a wrong mechanism it misleads; see the next case.</p>`,
  },
  {
    id: 'wrong', title: 'The Wrong Kinetic Model', s: cs({ hard: true }, { C: { src: 'from:A' } }),
    text: `<p>The two products in parallel, analysed with the model of consecutive steps. The residual error is almost the same as without the model, and the run returns two rate constants. They are meaningless: there is no second step.</p><p>The data hold only two independent profiles, and the wrong model can describe them. The fit cannot tell a right mechanism from a wrong one that is flexible enough.</p>`,
  },
  {
    id: 'xas', title: 'XAS with a Kinetic Model', s: cs({ axis: 'xas', noise: 0.002, hard: true }, { A: XAS_SPECIES.A, B: { ...XAS_SPECIES.B, k: 0.15 }, C: { ...XAS_SPECIES.C, k: 0.03 } }),
    text: `<p>Three absorption edges 3 eV apart, a fast first and a slow second step. The spectra overlap everywhere above the edge and differ mainly in where they rise.</p><p>With the kinetic model the three edges and both rate constants come out close to the truth. Without it, non-negativity alone still does well on these data, because the first species is alone at the start and the last nearly alone at the end.</p>`,
  },
];

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
export const windowsOn = st => st.windows && st.init === 'efa' && !st.known.length && st.base !== 'component';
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

/**
 * The data of the settings st (noise from seed), the run to its stop (a random guess from gseed), and which
 * true species each component is. Returns { B, X, n, tr, fin, truth, of, spread, floor, rounds, stopped,
 * fallback, windows, trueK, relErrs, bands }: floor is what n components of the SVD leave, relErrs the residual error per round.
 */
export function solve(st, seed = 1, gseed = 1) {
  const B = build(st, seed), n = clamp(st.n, 1, NMAX);
  const X = st.base === 'subtract' ? detrend(B.X) : B.X;   // what the run sees
  const s = svd(X).s, tot = s.reduce((a, x) => a + x * x, 0);
  // the truth in the scale of the run: as it is under closure, else spectra at a maximum of 1
  const truth = st.species.filter(sp => sp.on).map(sp => {
    const mx = st.closure ? 1 : Math.max(...B.pure[sp.key]) || 1;
    return { sp, c: B.prof[sp.key].map(x => x * mx), s: B.pure[sp.key].map(x => x / mx) };
  });
  // the baseline as the data have it (mixture.js). As a component its shape is held, or only the first guess;
  // it can be let off the non-negativity and the closure, which are rules for species
  const baseTruth = { sp: { key: 'baseline' }, base: true, c: B.base.c, s: B.base.s };
  const asComp = st.base === 'component';
  if (asComp) truth.push(baseTruth);
  const species = st.known.map(k => truth.find(t => t.sp.key === k)).filter(Boolean);
  const known = [...(asComp && st.baseHeld ? [baseTruth] : []), ...species];
  const at = asComp ? (st.baseHeld ? 0 : species.length) : -1;   // where the run puts the baseline
  // one maximum and the kinetic model are rules for species: the baseline is never held to them
  const loose = asComp ? { nnC: st.baseNNc ? [] : [at], nnS: st.baseNNs ? [] : [at], closure: st.baseClosure ? [] : [at], shape: [at] } : {};
  const opts = {
    n, init: st.init, seed: gseed, noise: st.noise, thr: 2, solver: st.solver, lambda: st.lambda,
    nnC: st.nnC, nnS: st.nnS, norm: st.norm, closure: st.closure, unimodal: st.unimodal, windows: windowsOn(st), hard: st.hard, ts: B.ts,
    known: known.map(t => t.s), start: asComp && !st.baseHeld ? [baseTruth.s] : [], loose, iters: clamp(Math.round(st.maxit), 2, 500), tol: st.tol,
  };
  const tr = run(X, opts);
  const fin = tr[tr.length - 1], pick = match(fin.S, truth.map(t => t.s));
  // fixed bands or a moving one, region by region (bands.js); the baseline is no band
  const bands = bandTest(X, fin.S, st.noise, { skip: pick.map((j, i) => (j >= 0 && truth[j].base ? i : -1)).filter(i => i >= 0) });
  // the true rate constants, if the species that are on form the chain the kinetic model assumes
  const on = st.species.map((sp, i) => ({ sp, i })).filter(o => o.sp.on);
  const isChain = on.length >= 2 && on.every((o, p) => (p === 0 ? sourceOf(st, o.i).kind === 'start' : sourceOf(st, o.i).kind === 'from' && sourceOf(st, o.i).of === on[p - 1].i));
  return {
    B, X, n, tr, fin, truth, bands, of: pick.map(j => (j < 0 ? null : truth[j])), spread: st.spread ? spreadOf(X, opts, truth) : null,
    floor: tot > 0 ? 100 * Math.sqrt(s.slice(n).reduce((a, x) => a + x * x, 0) / tot) : 0,
    rounds: tr.rounds, stopped: tr.stopped, fallback: tr[0].fallback, windows: tr[0].windows,
    trueK: isChain ? on.slice(1).map(o => o.sp.k) : null,
    relErrs: tr.filter(t => t.kind === 'conS').map(t => t.relErr),
  };
}
/**
 * The same run from eight initial guesses: for every true species, the lowest and highest value its resolved
 * profile and spectrum take over the runs, and the range of the residual error. A component is given to the
 * species its spectrum is most like, as in the main run.
 */
function spreadOf(X, opts, truth) {
  const band = truth.map(() => ({ c: null, s: null })), relErrs = [];
  const widen = (b, v) => (b ? { min: b.min.map((x, i) => Math.min(x, v[i])), max: b.max.map((x, i) => Math.max(x, v[i])) } : { min: Array.from(v), max: Array.from(v) });
  for (const [init, seed] of GUESSES) {
    const tr = run(X, { ...opts, init, seed, windows: opts.windows && init === 'efa' }), fin = tr[tr.length - 1];
    relErrs.push(fin.relErr);
    match(fin.S, truth.map(t => t.s)).forEach((j, i) => { if (j >= 0) { band[j].c = widen(band[j].c, fin.C[i]); band[j].s = widen(band[j].s, fin.S[i]); } });
  }
  return { band, lo: Math.min(...relErrs), hi: Math.max(...relErrs) };
}
