/**
 * MCR-ALS · Cases, without the page: the settings, the fifteen cases with
 * their texts, and solve(), which turns settings into the data, the run and
 * its comparison with the truth. No drawing and no document in here, so
 * tests/claims.mjs can run every case and check what its text says.
 */
import { svd } from '../../../../assets/linalg.js';
import { AXES, T_END, build, sourceOf } from '../../_matrix/mixture.js';
import { clone, DATA_BASE, caseOf, XAS_SPECIES } from '../../_matrix/data.js';
import { run, match } from '../als.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* ---------------------------------------------------------------------------
   Settings: the data (_matrix/data.js) plus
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
export const NMAX = 4;
const base = {
  ...clone(DATA_BASE), noise: 0.004, n: 3, init: 'data', solver: 'nnls', lambda: 0.01, tol: 0.1, maxit: 200,
  nnC: true, nnS: true, norm: true, closure: false, unimodal: false, windows: false, hard: false, known: [], base: 'none', spread: false,
  view1: 'spectra', view2: 'fit',
};
const cs = (o, f) => caseOf(base, o, f);
const NO_C = { C: { on: false, k: 0 } };
const SLOW = { B: { k: 0.15 }, C: { k: 0.03 } };

export const CASES = [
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
 * fallback, windows, trueK, lofs }: floor is what n components of the SVD leave, lofs the lack of fit per round.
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
  // the baseline as the data have it: a slope over the spectral range times its growth in time
  const ax = AXES[st.axis], slope = B.grid.map(x => (x - ax.from) / (ax.to - ax.from));
  const baseTruth = { sp: { key: 'baseline' }, base: true, c: B.ts.map(t => st.drift * t / T_END), s: slope };
  if (st.base === 'component') truth.push(baseTruth);
  const known = [...(st.base === 'component' ? [baseTruth] : []), ...st.known.map(k => truth.find(t => t.sp.key === k)).filter(Boolean)];
  const opts = {
    n, init: st.init, seed: gseed, noise: st.noise, thr: 2, solver: st.solver, lambda: st.lambda,
    nnC: st.nnC, nnS: st.nnS, norm: st.norm, closure: st.closure, unimodal: st.unimodal, windows: windowsOn(st), hard: st.hard, ts: B.ts,
    known: known.map(t => t.s), iters: clamp(Math.round(st.maxit), 2, 500), tol: st.tol,
  };
  const tr = run(X, opts);
  const fin = tr[tr.length - 1], pick = match(fin.S, truth.map(t => t.s));
  // the true rate constants, if the species that are on form the chain the kinetic model assumes
  const on = st.species.map((sp, i) => ({ sp, i })).filter(o => o.sp.on);
  const isChain = on.length >= 2 && on.every((o, p) => (p === 0 ? sourceOf(st, o.i).kind === 'start' : sourceOf(st, o.i).kind === 'from' && sourceOf(st, o.i).of === on[p - 1].i));
  return {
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
