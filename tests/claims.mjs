/**
 * What the case and input texts of every page say, checked against the
 * engines. Every case is run as its page runs it (the model.js
 * beside the page) and the statements of its text that are numbers in
 * disguise ("at the noise level", "several times", "2/π", "nothing at k = 2")
 * are asserted. A failure names the case: then either the engine changed or
 * the text has to.
 *
 *   node tests/claims.mjs        (add -v for the numbers behind each check)
 */
import assert from 'node:assert/strict';
import { CASES, solve } from '../demos/spectroscopy/mcr-als/cases/model.js';
import { congruence } from '../demos/spectroscopy/mcr-als/als.js';
import { CASES as MES_CASES, solve as mesSolve } from '../demos/spectroscopy/mes-psd/cases/model.js';
import { INPUTS, solve as psd, at } from '../demos/spectroscopy/mes-psd/transformation/model.js';
import { CASES as STEP_CASES, solve as stepSolve } from '../demos/spectroscopy/mcr-als/solving/model.js';
import { CASES as CMP_CASES, solve as cmpSolve, spreadOf } from '../demos/spectroscopy/mcr-als/compare/model.js';
import { CASES as AMB_CASES, solve as ambSolve, mix } from '../demos/spectroscopy/mcr-als/ambiguity/model.js';
import { CASES as SVD_CASES, solve as svdSolve } from '../demos/spectroscopy/rank/svd/model.js';
import { CASES as PCA_CASES, solve as pcaSolve } from '../demos/spectroscopy/rank/pca/model.js';
import { CASES as EFA_CASES, solve as efaSolve } from '../demos/spectroscopy/rank/efa/model.js';
import { CASES as PC_CASES, solve as pcSolve } from '../demos/thermodynamics/pc-saft/building/model.js';
import { CASES as PURE_CASES, solve as pureSolve } from '../demos/thermodynamics/pc-saft/pure/model.js';
import { CASES as MIX_CASES, solve as mixSolve, ends as mixEnds } from '../demos/thermodynamics/pc-saft/mixtures/model.js';
import { critical as pcCritical, diameter } from '../demos/thermodynamics/pc-saft/pcsaft.js';
import { bubblePoint } from '../demos/thermodynamics/pc-saft/mixture.js';
import { CASES as IF_CASES, solve as ifSolve } from '../demos/thermodynamics/pc-saft/interface/model.js';
import { CASES as PORE_CASES, solve as poreSolve, poreOf, moleculeOf } from '../demos/thermodynamics/pc-saft/confinement/model.js';
import { wallPotential } from '../demos/thermodynamics/pc-saft/pore.js';
import { substance } from '../demos/thermodynamics/pc-saft/parameters.js';
import { molL, bar, termsOf, compressibility, helmholtz, densityAt } from '../demos/thermodynamics/pc-saft/fluid.js';
import { CASES as SYS_CASES, solve as sysSolve, MOVE } from '../demos/mathematics/dual-numbers/systems/model.js';
import { CASES as DER_CASES, solve as derSolve } from '../demos/mathematics/dual-numbers/derivative/model.js';
import { CASES as STP_CASES, solve as stpSolve } from '../demos/mathematics/dual-numbers/steps/model.js';
import { errors as derErrors, FUNCTIONS as DN_FUNCTIONS } from '../demos/mathematics/dual-numbers/functions.js';
import { CASES as SEC_CASES, solve as secSolve } from '../demos/mathematics/dual-numbers/second/model.js';
import { CASES as EOS_CASES, solve as eosSolve } from '../demos/mathematics/dual-numbers/state/model.js';
import { CASES as ISO_CASES, solve as isoSolve } from '../demos/characterisation/physisorption/isotherm/model.js';
import { CASES as ANA_CASES, solve as anaSolve } from '../demos/characterisation/physisorption/analysis/model.js';
import { CASES as HOW_CASES, solve as howSolve } from '../demos/characterisation/physisorption/steps/model.js';
import { FILMS, STP_TO_LIQ, transition } from '../demos/characterisation/physisorption/sorption.js';
import { CASES as LS_SHAPE_CASES, solve as lsShapeSolve } from '../demos/mathematics/lineshapes/shapes/model.js';
import { CASES as LS_PAIR_CASES, solve as lsPairSolve } from '../demos/mathematics/lineshapes/overlap/model.js';
import { CASES as LS_PRACTICE_CASES, solve as lsPracticeSolve } from '../demos/mathematics/lineshapes/practice/model.js';
import { lineOf as lsLineOf } from '../demos/mathematics/lineshapes/lines.js';

const verbose = process.argv.includes('-v');
const caseS = id => structuredClone(CASES.find(c => c.id === id).s);
const run = (id, change = {}) => solve({ ...caseS(id), ...change });
/** How like the truth the resolved profile (what = 'c') or spectrum ('s') of every component is; the worst one. */
const worst = (D, what) => Math.min(...D.of.map((t, i) => (t ? congruence(what === 'c' ? D.fin.C[i] : D.fin.S[i], t[what]) : 0)));
const likeOf = (D, key, what) => { const i = D.of.findIndex(t => t?.sp.key === key); return i < 0 ? 0 : congruence(what === 'c' ? D.fin.C[i] : D.fin.S[i], D.of[i][what]); };
const atFloor = D => D.fin.relErr / D.floor;
let failed = 0;
function check(id, what, value, ok) {
  if (verbose || !ok) console.log(`${ok ? 'ok  ' : 'FAIL'} ${id.padEnd(9)} ${what}: ${typeof value === 'number' ? value.toPrecision(4) : value}`);
  if (!ok) failed += 1;
}

{ const D = run('three');
  check('three', 'ends by the stop tolerance', D.stopped, D.stopped === 'tol');
  check('three', 'about twenty rounds', D.rounds, D.rounds >= 15 && D.rounds <= 30);
  check('three', 'fit just above the SVD level (ratio)', atFloor(D), atFloor(D) < 1.05);
  check('three', 'profiles close to the truth (worst likeness)', worst(D, 'c'), worst(D, 'c') > 0.95);
  check('three', 'B is the least well resolved', likeOf(D, 'B', 'c'), likeOf(D, 'B', 'c') === worst(D, 'c'));
  const L = run('three', { tol: 0.001 });
  check('three', 'a lower tolerance runs longer (rounds)', L.rounds, L.rounds > D.rounds);
  check('three', 'and gains a little (residual error)', L.fin.relErr, L.fin.relErr < D.fin.relErr); }

{ const D = run('noise'), off = run('noise', { unimodal: false });
  check('noise', 'fit just above the SVD level (ratio)', atFloor(D), atFloor(D) < 1.05);
  check('noise', "one maximum brings A's profile closer", likeOf(D, 'A', 'c') - likeOf(off, 'A', 'c'), likeOf(D, 'A', 'c') > likeOf(off, 'A', 'c')); }

{ const D = run('formates');
  check('formates', 'every guess fits at the noise level (worst ratio)', D.spread.hi / D.floor, D.spread.hi / D.floor < 1.05);
  const width = Math.max(...D.spread.band.filter(b => b.s).map(b => Math.max(...b.s.max.map((x, i) => x - b.s.min[i]))));
  check('formates', 'but not the same answer (widest range of a spectrum)', width, width > 0.1); }

{ const D = run('drift'), none = run('drift', { base: 'none' }), comp = run('drift', { base: 'component', n: 4 }), calm = run('three');
  check('drift', 'subtracted: spectra as without drift (difference in worst likeness)', Math.abs(worst(D, 's') - worst(calm, 's')), Math.abs(worst(D, 's') - worst(calm, 's')) < 0.005);
  check('drift', 'none: the tilt leaks into the spectra (worst likeness)', worst(none, 's'), worst(none, 's') < worst(D, 's') - 0.01);
  check('drift', "one more component: C's spectrum stays worse than subtracted", likeOf(comp, 'C', 's'), likeOf(comp, 'C', 's') < likeOf(D, 'C', 's')); }

{ const D = run('jumps'), line = run('jumps', { base: 'subtract', n: 3 }), grows = run('jumps', { driftTime: 'grows' });
  check('jumps', 'the baseline is resolved, spectrum and amount (the lower likeness)', Math.min(likeOf(D, 'baseline', 's'), likeOf(D, 'baseline', 'c')), Math.min(likeOf(D, 'baseline', 's'), likeOf(D, 'baseline', 'c')) > 0.98);
  check('jumps', 'subtracted: the fit stays well above the SVD level', atFloor(line), atFloor(line) > 1.15);
  check('jumps', 'growing: the spectrum of the baseline is no longer found (likeness)', likeOf(grows, 'baseline', 's'), likeOf(grows, 'baseline', 's') < 0.95); }

{ const D = run('offset'), sub = run('offset', { base: 'subtract' }), comp = run('offset', { base: 'component', n: 4 });
  const total = D.B.ts.map((_, i) => D.B.prof.A[i] + D.B.prof.B[i] + D.B.prof.C[i]);
  check('offset', 'three components fit down to the SVD level', atFloor(D), atFloor(D) < 1.05);
  check('offset', 'but the spectra are wrong (worst likeness)', worst(D, 's'), worst(D, 's') < 0.9);
  check('offset', 'the species add up to the same total in every spectrum (spread of the sum)', Math.max(...total) - Math.min(...total), Math.max(...total) - Math.min(...total) < 1e-9);
  check('offset', 'subtracted: the spectra come out right (worst likeness)', worst(sub, 's'), worst(sub, 's') > 0.95);
  check('offset', 'one more component does not help (worst likeness of a species)', Math.min(...['A', 'B', 'C'].map(k => likeOf(comp, k, 's'))), Math.min(...['A', 'B', 'C'].map(k => likeOf(comp, k, 's'))) < 0.9); }

{ const D = run('shift'), four = run('shift', { n: 4 }), plain = run('three');
  check('shift', 'three components: further above the SVD level than without a shift', atFloor(D), atFloor(D) > atFloor(plain));
  check('shift', 'four components fit better', four.fin.relErr, four.fin.relErr < D.fin.relErr);
  const B = D.bands.find(r => D.B.grid[r.from] > 1500 && D.B.grid[r.to] < 1500), calm = plain.bands.find(r => plain.B.grid[r.from] > 1500 && plain.B.grid[r.to] < 1500);
  check('shift', 'bands: the region of B holds more than one shape (first singular value over the noise)', B.s[0] / B.level, B.s[0] > 2 * B.level && calm.s[0] < 2 * calm.level);
  check('shift', 'bands: but the path is not bent, as for two fixed bands (second singular value over the noise)', B.s[1] / B.level, !B.moves); }

{ const D = run('few'), three = run('three');
  check('few', 'residual error several times the noise level (ratio to three components)', D.fin.relErr / three.fin.relErr, D.fin.relErr / three.fin.relErr > 3);
  check('few', 'content after a few rounds', D.rounds, D.rounds <= 8); }

{ const D = run('many'), three = run('three');
  check('many', 'hardly better than three components (ratio)', D.fin.relErr / three.fin.relErr, D.fin.relErr / three.fin.relErr > 0.95 && D.fin.relErr <= three.fin.relErr); }

{ const D = run('coevolve');
  check('coevolve', 'three components fit four species to the noise (ratio)', atFloor(D), atFloor(D) < 1.05); }

{ const D = run('parallel'), two = run('parallel', { n: 2 });
  check('parallel', 'stops after a few rounds', D.rounds, D.rounds <= 8);
  check('parallel', 'two components fit as well (ratio)', two.fin.relErr / D.fin.relErr, two.fin.relErr / D.fin.relErr < 1.05); }

{ const D = run('closure'), off = run('closure', { closure: false });
  check('closure', 'forced closure: several times what two components can reach', atFloor(D), atFloor(D) > 3);
  check('closure', 'off: the run recovers', atFloor(off), atFloor(off) < 1.1); }

{ const D = run('known'), a = run('known', { known: ['A'] });
  check('known', 'B known: lands on the truth (worst likeness of a spectrum)', worst(D, 's'), worst(D, 's') > 0.99);
  check('known', "A known instead: B's spectrum still wrong", likeOf(a, 'B', 's'), likeOf(a, 'B', 's') < 0.99); }

{ const D = run('windows'), off = run('windows', { windows: false });
  check('windows', 'the windows cost fit (ratio to windows off)', D.fin.relErr / off.fin.relErr, D.fin.relErr / off.fin.relErr > 1.02); }

{ const D = run('hard'), off = run('hard', { hard: false });
  const err = Math.max(...D.fin.ks.map((k, i) => Math.abs(k / D.trueK[i] - 1)));
  check('hard', 'rate constants close to the true ones (largest relative error)', err, err < 0.15);
  check('hard', "without the model B's profile is further off", likeOf(off, 'B', 'c'), likeOf(off, 'B', 'c') < likeOf(D, 'B', 'c')); }

{ const D = run('wrong'), off = run('wrong', { hard: false });
  check('wrong', 'residual error almost as without the model (ratio)', D.fin.relErr / off.fin.relErr, D.fin.relErr / off.fin.relErr < 1.05);
  check('wrong', 'two rate constants returned all the same', D.fin.ks.length, D.fin.ks.length === 2 && D.trueK === null); }

{ const D = run('xas'), off = run('xas', { hard: false });
  const err = Math.max(...D.fin.ks.map((k, i) => Math.abs(k / D.trueK[i] - 1)));
  check('xas', 'both rate constants close to the truth (largest relative error)', err, err < 0.15);
  check('xas', 'non-negativity alone still does well (worst likeness of a spectrum)', worst(off, 's'), worst(off, 's') > 0.99); }

/* ---------------------------------------------------------------------------
   MES-PSD · Cases
   --------------------------------------------------------------------------- */
/** A case of MES-PSD with settings changed (change) and species changed by their letter (sp: { A: { tau: … } }). */
function mes(id, change = {}, sp = {}) {
  const st = { ...structuredClone(MES_CASES.find(c => c.id === id).s), ...change };
  for (const [letter, o] of Object.entries(sp)) Object.assign(st.species.find(x => x.on && x.label.startsWith(letter)), o);
  const D = mesSolve(st);
  return { st, D, row: letter => D.rows.find(r => r.label.startsWith(letter)), slot: letter => st.species.find(x => x.label.startsWith(letter)) };
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const angle = (a, b) => Math.abs(((a - b + 540) % 360) - 180);   // distance of two angles in °

{ const a = mes('instant').row('A'), k3 = mes('instant', { k: 3 }).row('A'), k2 = mes('instant', { k: 2 }).row('A');
  check('instant', 'amplitude 2/π at k = 1', a.amp, near(a.amp, 2 / Math.PI, 1e-3));
  check('instant', 'largest at φ = 0, time value 0', a.phiMax, angle(a.phiMax, 0) < 0.01 && a.tcon < 1e-6);
  check('instant', 'k = 3: amplitude 2/(3π), still at φ = 0', k3.amp, near(k3.amp, 2 / (3 * Math.PI), 1e-3) && angle(k3.phiMax, 0) < 0.01);
  check('instant', 'k = 2: nothing', k2.amp, k2.amp < 1e-6); }

{ const c = mes('lag'), a = c.row('A'), wt = 2 * Math.PI * c.slot('A').tau / c.st.T, flat = mes('lag', {}, { A: { tau: 0 } }).row('A');
  check('lag', 'lag δ = arctan(ωτ) (difference in °)', a.delta - Math.atan(wt) * 180 / Math.PI, near(a.delta, Math.atan(wt) * 180 / Math.PI, 0.1));
  check('lag', 'amplitude shrinks by 1/√(1 + (ωτ)²) (ratio)', a.amp / flat.amp, near(a.amp / flat.amp, 1 / Math.sqrt(1 + wt * wt), 0.005));
  const slow = mes('lag', {}, { A: { tau: 2 * c.st.T } }).row('A');   // the slowest step that can be typed
  check('lag', 'however slow, the time value stays below T/4', slow.tcon / c.st.T, slow.tcon < c.st.T / 4);
  check('lag', 'while the amplitude keeps falling', slow.amp, slow.amp < a.amp / 5); }

{ const c = mes('static'), A = c.row('A'), B = c.row('B');
  check('static', 'B is the large band in the raw spectra (ratio of heights)', c.slot('B').band[2] / c.slot('A').band[2], c.slot('B').band[2] > 3 * c.slot('A').band[2]);
  check('static', 'PSD removes B and keeps A (ratio of amplitudes)', B.amp / A.amp, B.amp < 0.1 * A.amp);
  const noiseOf = cycles => { const n = mes('static', { cycles }).D.fold, q = mes('static', { cycles, noise: 0 }).D.fold; let t = 0, m = 0; n.forEach((row, j) => row.forEach((v, x) => { t += (v - q[j][x]) ** 2; m += 1; })); return Math.sqrt(t / m); };
  const gain = noiseOf(4) / noiseOf(16);
  check('static', 'four times the cycles halve the noise (ratio)', gain, gain > 1.7 && gain < 2.3); }

{ const c = mes('synchronous'), other = mes('synchronous', {}, { B: { tau: 3 * c.slot('B').tau } });
  check('synchronous', 'both bands peak at the same angle (difference in °)', angle(c.row('A').phiMax, c.row('B').phiMax), angle(c.row('A').phiMax, c.row('B').phiMax) < 0.01);
  check('synchronous', 'another τ and the maxima part (difference in °)', angle(other.row('A').phiMax, other.row('B').phiMax), angle(other.row('A').phiMax, other.row('B').phiMax) > 5); }

{ const c = mes('retarded');
  check('retarded', 'the maxima are at different angles (difference in °)', angle(c.row('A').phiMax, c.row('B').phiMax), angle(c.row('A').phiMax, c.row('B').phiMax) > 10);
  check('retarded', 'B has the smaller time value (ratio)', c.row('B').tcon / c.row('A').tcon, c.row('B').tcon < c.row('A').tcon); }

{ const c = mes('opposite'), d = angle(c.row('A').phiMax, c.row('B').phiMax);
  check('opposite', 'the two curves are 180° apart', d, near(d, 180, 0.01));
  check('opposite', 'antiphase reads T/2 later at k = 1', (c.row('A').tcon - c.row('B').tcon) / c.st.T, near(c.row('A').tcon - c.row('B').tcon, c.st.T / 2, 1e-4 * c.st.T)); }

{ const k1 = mes('harmonics', { k: 1 }), k3 = mes('harmonics'), k2 = mes('harmonics', { k: 2 }), sine = mes('harmonics', { shape: 'sine' });
  const kept = l => 3 * k3.row(l).amp / k1.row(l).amp;
  check('harmonics', 'the case opens at k = 3', k3.st.k, k3.st.k === 3);
  check('harmonics', 'at 3ω the slow band A falls further behind (lag in °, k = 3 over k = 1)', k3.row('A').delta / k1.row('A').delta, k3.row('A').delta > k1.row('A').delta);
  check('harmonics', 'and loses more amplitude than B (amplitude × k kept, A over B)', kept('A') / kept('B'), kept('A') < kept('B'));
  check('harmonics', 'k = 2 shows nothing', k2.row('A').amp, k2.row('A').amp < 1e-6 && k2.row('B').amp < 1e-6);
  check('harmonics', 'a sine stimulus leaves only k = 1', sine.row('A').amp, sine.row('A').amp < 1e-6 && mes('harmonics', { shape: 'sine', k: 1 }).row('A').amp > 0.1); }

{ const c = mes('even'), same = mes('even', {}, { A: { tauOff: null } }), duty = mes('even', { duty: 0.3 }, { A: { tauOff: null } });
  check('even', 'fast up, slow down: a band at k = 2', c.row('A').amp, c.st.k === 2 && c.row('A').amp > 0.05);
  check('even', 'the same τ both ways: gone', same.row('A').amp, same.row('A').amp < 1e-6);
  check('even', 'on for 0.3 of the period: even harmonics from a linear response', duty.row('A').amp, duty.row('A').amp > 0.05); }

{ const c = mes('sequence'), [A, B, C, D] = ['A', 'B', 'C', 'D'].map(c.row), dyn = [A, B, C];
  check('sequence', 'time values in the order gas, fast, slow', `${A.tcon.toFixed(1)} < ${B.tcon.toFixed(1)} < ${C.tcon.toFixed(1)} min`, A.tcon < B.tcon && B.tcon < C.tcon);
  const mean = l => { const h = c.D.height[c.slot(l).key]; return h.reduce((x, y) => x + y, 0) / h.length; };
  check('sequence', 'the spectator is the largest band of the averaged spectrum (over the next largest)', mean('D') / Math.max(mean('B'), mean('C')), mean('D') > mean('B') && mean('D') > mean('C'));
  check('sequence', 'and vanishes after PSD (amplitude over the smallest that follows)', D.amp / Math.min(...dyn.map(r => r.amp)), D.amp < 0.05 * Math.min(...dyn.map(r => r.amp)));
  check('sequence', 'delays in series: C comes out later than T/4 (time value / T)', C.tcon / c.st.T, C.tcon > c.st.T / 4);
  check('sequence', 'although no single step of it can (its own step alone, time value / T)', Math.atan(2 * Math.PI * c.slot('C').tau / c.st.T) / (2 * Math.PI), Math.atan(2 * Math.PI * c.slot('C').tau / c.st.T) / (2 * Math.PI) < 0.25); }

/* ---------------------------------------------------------------------------
   MES-PSD · Transformation (T = 1)
   --------------------------------------------------------------------------- */
const input = (id, change = {}) => { const st = { ...structuredClone(INPUTS.find(c => c.id === id).s), ...change }; return { st, ...psd(st) }; };
const deg = x => x * 180 / Math.PI, lagOf = tau => deg(Math.atan(2 * Math.PI * tau));

{ const a = input('square'), k2 = input('square', { k: 2 });
  check('square', 'the integral ends at 2/π at k = 1, φ = 0', at(a.p, 0), near(at(a.p, 0), 2 / Math.PI, 1e-3));
  check('square', 'a quarter period on: it ends at zero', at(a.p, 90), Math.abs(at(a.p, 90)) < 1e-3);
  check('square', 'k = 2: zero at every φ', k2.p.amp, k2.p.amp < 1e-6); }

{ const a = input('lag'), kept = h => a.harm[h - 1].amp / a.harmStim[h - 1].amp;
  check('lag (T)', 'the fundamental is later by δ = arctan(ωτ) (difference in °)', a.p.delta - lagOf(a.st.tau), near(a.p.delta, lagOf(a.st.tau), 0.1));
  check('lag (T)', 'higher harmonics shrink much faster (kept at k = 5 over kept at k = 1)', kept(5) / kept(1), kept(5) < 0.6 * kept(1)); }

{ const a = input('falling'), b = input('falling', { invert: false });
  check('falling', 'φ_max moves by 180°', angle(a.p.phiMax, b.p.phiMax), near(angle(a.p.phiMax, b.p.phiMax), 180, 0.01));
  check('falling', 'the time value by T/2', a.p.tcon - b.p.tcon, near(Math.abs(a.p.tcon - b.p.tcon), 0.5, 1e-4));
  check('falling', 'same length of arrow', a.p.amp / b.p.amp, near(a.p.amp / b.p.amp, 1, 1e-6)); }

{ const a = input('chain'), w1 = 2 * Math.PI * a.st.tau, w2 = 2 * Math.PI * a.st.tau2, late = input('chain', { tau: 0.3, tau2: 0.3 });
  check('chain', 'the lags add (difference in °)', a.p.delta - lagOf(a.st.tau) - lagOf(a.st.tau2), near(a.p.delta, lagOf(a.st.tau) + lagOf(a.st.tau2), 0.1));
  check('chain', 'the amplitudes multiply (ratio to the product)', a.p.amp / (a.ps.amp / Math.sqrt((1 + w1 * w1) * (1 + w2 * w2))), near(a.p.amp, a.ps.amp / Math.sqrt((1 + w1 * w1) * (1 + w2 * w2)), 0.005));
  check('chain', 'two slow steps turn the arrow past 90°, the time value past T/4', late.p.tcon, late.p.delta > 90 && late.p.tcon > 0.25); }

{ const a = input('asym'), same = input('asym', { tauOff: null });
  check('asym', 'k = 2 is not empty', a.p.amp, a.st.k === 2 && a.p.amp > 0.01);
  check('asym', 'the first-order formula gives nothing', String(a.th), a.th === null);
  check('asym', 'the same rate both ways: the even bars vanish', same.p.amp, same.p.amp < 1e-6); }

{ const a = input('sine'), flat = input('sine', { tau: 0 }), others = Math.max(...a.harm.slice(1).map(h => h.amp));
  check('sine', 'every bar but k = 1 is zero (largest of the others)', others, others < 1e-6 && a.p.amp > 0.1);
  check('sine', 'amplitude ½ for no delay', flat.p.amp, near(flat.p.amp, 0.5, 1e-3)); }

{ const a = input('ramp', { k: 2 }), tri = input('ramp', { k: 2, shape: 'triangle' });
  check('ramp', 'the sawtooth carries signal at k = 2 with a linear response', a.p.amp, a.p.amp > 0.05);
  check('ramp', 'each harmonic of the stimulus smaller by its order (|A₁| over 2 |A₂|)', a.harmStim[0].amp / (2 * a.harmStim[1].amp), near(a.harmStim[0].amp / (2 * a.harmStim[1].amp), 1, 0.01));
  check('ramp', 'the triangle has no even harmonics', tri.p.amp, tri.p.amp < 1e-6);
  check('ramp', 'the first-order formula holds for the sawtooth (amplitude, signal over formula)', a.p.amp / a.th.amp, near(a.p.amp / a.th.amp, 1, 0.01) && angle(a.p.phiMax, a.th.phiMax) < 0.5); }

/* ---------------------------------------------------------------------------
   MCR-ALS · Solving
   --------------------------------------------------------------------------- */
/** An input of the Solving page: the run, its end, the residual error after every round, and how like the truth the end is. */
function step(id, change = {}, gseed = 1) {
  const st = { ...structuredClone(STEP_CASES.find(c => c.id === id).s), ...change }, D = stepSolve(st, 1, gseed), fin = D.tr.at(-1);
  const like = what => D.of.map((t, i) => (t ? congruence(what === 'c' ? fin.C[i] : fin.S[i], t[what]) : 0));
  return { st, D, fin, relErrs: D.tr.filter(t => t.kind === 'conS').map(t => t.relErr), like, likeOf: (key, what) => like(what)[D.of.findIndex(t => t?.sp.key === key)] };
}
const least = v => Math.min(...v.flat());

{ const a = step('one');
  check('one', 'after one round the fit is exact', a.relErrs[0], a.relErrs[0] < 1e-6);
  check('one', 'and the profile is the true decay', a.like('c')[0], a.like('c')[0] > 0.9999); }

{ const a = step('two'), first = a.D.tr.find(t => t.kind === 'lsS');
  check('two', 'the first spectra are partly negative', least(first.S), least(first.S) < 0);
  check('two', 'bands apart: the run finds the one answer (worst likeness)', Math.min(...a.like('s'), ...a.like('c')), Math.min(...a.like('s'), ...a.like('c')) > 0.999); }

{ const a = step('free');
  check('free', 'after one round the fit is as good as it can be', a.relErrs[0] - a.D.floor, a.relErrs[0] < a.D.floor + 1e-6);
  check('free', 'the spectra have a negative band', least(a.fin.S), least(a.fin.S) < -0.1);
  check('free', 'the profiles are not the true ones (worst likeness)', Math.min(...a.like('c')), Math.min(...a.like('c')) < 0.9); }

{ const a = step('overlap'), f = a.D.floor;
  check('overlap', 'a fast drop in the first rounds (round 1 over round 5)', a.relErrs[0] / a.relErrs[4], a.relErrs[0] > 3 * a.relErrs[4]);
  check('overlap', 'then a slow tail: round 5 still well above the SVD level', a.relErrs[4] / f, a.relErrs[4] > 1.2 * f);
  check('overlap', 'which the run nearly reaches', a.relErrs.at(-1) / f, a.relErrs.at(-1) < 1.02 * f); }

{ const a = step('three'), b = a.likeOf('B', 's');
  check('three (S)', 'the guess from the data is worst for B', b, b === Math.min(...a.like('s')));
  check('three (S)', 'after 30 rounds a little of A and C is still in it', b, b < 0.99 && b > 0.9); }

{ const a = step('clip'), nnls = step('three');
  check('clip', 'ends with a worse fit than NNLS (ratio)', a.relErrs.at(-1) / nnls.relErrs.at(-1), a.relErrs.at(-1) > 1.05 * nnls.relErrs.at(-1));
  check('clip', 'its residual error can rise from one step to the next', a.D.tr.some((t, i) => i > 1 && t.relErr > a.D.tr[i - 1].relErr + 1e-9), a.D.tr.some((t, i) => i > 1 && t.relErr > a.D.tr[i - 1].relErr + 1e-9)); }

{ const a = step('guess'), r = step('guess', { init: 'random' }), v = step('guess', { init: 'svd' });
  const relErr = [a, r, v].map(x => x.relErrs.at(-1)), b = [a, r, v].map(x => x.likeOf('B', 's'));
  check('guess', 'the residual error is nearly the same from data, random and SVD (largest over smallest)', Math.max(...relErr) / Math.min(...relErr), Math.max(...relErr) < 1.02 * Math.min(...relErr));
  check('guess', "the spectra are not (range of the likeness of B's spectrum)", Math.max(...b) - Math.min(...b), Math.max(...b) - Math.min(...b) > 0.02); }

{ const a = step('gradient'), f = a.D.floor;
  check('gradient', 'the run is 300 rounds', a.relErrs.length, a.relErrs.length === 300);
  check('gradient', 'after 30 of them it is far from done (over the SVD level)', a.relErrs[29] / f, a.relErrs[29] > 1.5 * f);
  check('gradient', 'the same floor is reached', a.relErrs.at(-1) / f, a.relErrs.at(-1) < 1.02 * f); }

{ const runs = [step('minvol'), step('minvol', { init: 'data' }), step('minvol', { init: 'svd' }), step('minvol', {}, 2)], nnls = step('guess');
  const relErr = runs.map(x => x.relErrs.at(-1)), b = runs.map(x => x.likeOf('B', 's'));
  check('minvol', 'the same place from every guess (range of the residual error, in %)', Math.max(...relErr) - Math.min(...relErr), Math.max(...relErr) - Math.min(...relErr) < 0.02);
  check('minvol', "and the same spectrum of B (range of its likeness)", Math.max(...b) - Math.min(...b), Math.max(...b) - Math.min(...b) < 0.01);
  check('minvol', 'a residual error a little above ALS with NNLS (ratio)', relErr[0] / nnls.relErrs.at(-1), relErr[0] > nnls.relErrs.at(-1) && relErr[0] < 1.25 * nnls.relErrs.at(-1));
  check('minvol', 'it is not the true answer', b[0], b[0] < 0.95); }

/* ---------------------------------------------------------------------------
   MCR-ALS · Solvers Compared (runs in the order zero, NNLS, gradient, minimum volume)
   --------------------------------------------------------------------------- */
const cmp = (id, change = {}) => { const st = { ...structuredClone(CMP_CASES.find(c => c.id === id).s), ...change }, D = cmpSolve(st); return { st, D, r: Object.fromEntries(D.runs.map(x => [x.solver, x])) }; };

{ const { r } = cmp('overlap');
  check('overlap (C)', 'the two forms of ALS end in almost the same place (ratio of residual error)', r.clip.fin.relErr / r.nnls.fin.relErr, near(r.clip.fin.relErr / r.nnls.fin.relErr, 1, 0.01));
  check('overlap (C)', 'projected gradient is still on its way after 100 rounds', r.pg.fin.relErr / r.nnls.fin.relErr, r.pg.fin.relErr > 1.01 * r.nnls.fin.relErr && r.pg.relErrs[9] > 3 * r.nnls.relErrs[9]);
  check('overlap (C)', 'minimum volume fits a little worse', r.minvol.fin.relErr / r.nnls.fin.relErr, r.minvol.fin.relErr > 1.05 * r.nnls.fin.relErr && r.minvol.fin.relErr < 1.5 * r.nnls.fin.relErr); }

{ const { r } = cmp('three'), long = cmp('three', { rounds: 500 }).r;
  check('three (C)', 'setting to zero ends with a visibly worse fit than NNLS', r.clip.fin.relErr / r.nnls.fin.relErr, r.clip.fin.relErr > 1.1 * r.nnls.fin.relErr);
  check('three (C)', 'and a poorer worst spectrum', r.clip.worst - r.nnls.worst, r.clip.worst < r.nnls.worst - 0.02);
  check('three (C)', 'projected gradient, given 500 rounds, ends close to NNLS (ratio of residual error)', long.pg.fin.relErr / long.nnls.fin.relErr, near(long.pg.fin.relErr / long.nnls.fin.relErr, 1, 0.02)); }

{ const { st, D, r } = cmp('ambiguous'), sp = spreadOf(D, st), mv = sp[3].map(x => x.like);
  check('ambiguous', 'the two forms of ALS land in one place (difference in worst likeness)', Math.abs(r.clip.worst - r.nnls.worst), Math.abs(r.clip.worst - r.nnls.worst) < 0.01);
  check('ambiguous', 'projected gradient in another', r.pg.worst - r.nnls.worst, Math.abs(r.pg.worst - r.nnls.worst) > 0.05);
  check('ambiguous', 'minimum volume in one fixed place from five guesses (range of likeness)', Math.max(...mv) - Math.min(...mv), Math.max(...mv) - Math.min(...mv) < 0.01);
  check('ambiguous', 'which is not the truth', mv[0], mv[0] < 0.95); }

{ const { D, r } = cmp('stop');
  check('stop', 'ALS is done after about twenty-five rounds', `${r.clip.rounds}, ${r.nnls.rounds}`, [r.clip.rounds, r.nnls.rounds].every(n => n >= 20 && n <= 30));
  check('stop', 'projected gradient needs about four times as many', r.pg.rounds / r.nnls.rounds, r.pg.rounds > 3 * r.nnls.rounds && r.pg.rounds < 5.5 * r.nnls.rounds);
  check('stop', 'and stops a little further from the SVD level', (r.pg.fin.relErr - r.nnls.fin.relErr) / D.floor, r.pg.fin.relErr > r.nnls.fin.relErr); }

/* ---------------------------------------------------------------------------
   MCR-ALS · Ambiguity (a and b run from −0.5 to 0.5)
   --------------------------------------------------------------------------- */
const amb = (id, change = {}) => { const st = { ...structuredClone(AMB_CASES.find(c => c.id === id).s), ...change }, D = ambSolve(st); return { st, D, R: mix(D, st) }; };
const room = r => r.hi - r.lo;

{ const { R } = amb('apart');
  check('apart', 'the green area is nearly a point (room of a, of b)', `${room(R.bd.a).toFixed(3)}, ${room(R.bd.b).toFixed(3)}`, room(R.bd.a) < 0.001 && room(R.bd.b) < 0.02);
  check('apart', 'b keeps a little room', room(R.bd.b), room(R.bd.b) > 0.001); }

{ const one = amb('scale', { d: 1 }).R.relErr, two = amb('scale').R.relErr, five = amb('scale', { d: 5 }).R.relErr;
  check('scale', 'the residual error does not move with d', Math.max(one, two, five), Math.max(one, two, five) < 1e-9); }

{ const { R } = amb('free');
  check('free (A)', 'the same fit, with a profile and a spectrum below zero', R.relErr, R.relErr < 1e-9 && R.neg.cA > 0.1 && R.neg.sA > 0.1);
  check('free (A)', 'nothing limits a or b', room(R.bd.a) + room(R.bd.b), near(room(R.bd.a), 1, 1e-9) && near(room(R.bd.b), 1, 1e-9)); }

{ const { R } = amb('inside');
  check('inside', 'a is free upwards', R.bd.a.hi, R.bd.a.hi > 0.4 && Math.abs(R.bd.a.lo) < 0.001);
  check('inside', 'b stays near zero', room(R.bd.b), room(R.bd.b) < 0.02); }

{ const { st, D, R } = amb('incomplete'), left = D.truth.cA.at(-1) / D.truth.cA[0];
  check('incomplete', 'at the end more than half of A is left', left, left > 0.5);
  check('incomplete', 'b is free downwards, a is not free', R.bd.b.lo, R.bd.b.lo < -0.4 && Math.abs(R.bd.b.hi) < 0.001 && room(R.bd.a) < 0.001); }

{ const { R } = amb('both'), far = amb('both', { a: 0.4, b: -0.4 }).R;
  check('both', 'a and b are both free', `${room(R.bd.a).toFixed(2)}, ${room(R.bd.b).toFixed(2)}`, room(R.bd.a) > 0.4 && room(R.bd.b) > 0.4);
  check('both', 'a point far inside fits equally and breaks no constraint', far.relErr - R.relErr, near(far.relErr, R.relErr, 1e-9) && far.inA && far.inB && Math.max(...Object.values(far.neg)) < 1e-9); }

{ const { R } = amb('overlap'), exact = amb('overlap', { tol: 0 }).R, more = amb('overlap', { tol: 0.03 }).R, area = r => room(r.bd.a) * room(r.bd.b);
  check('overlap (A)', 'tolerance zero: nearly unique (room of a, of b)', `${room(exact.bd.a).toFixed(3)}, ${room(exact.bd.b).toFixed(3)}`, room(exact.bd.a) < 0.02 && room(exact.bd.b) < 0.02);
  check('overlap (A)', '1 % forgiven: the area opens', area(R) / Math.max(area(exact), 1e-12), area(R) > 10 * area(exact));
  check('overlap (A)', 'the more is forgiven, the more answers', area(more) / area(R), area(more) > area(R)); }

{ const { R } = amb('xas');
  check('xas (A)', 'b is pinned', room(R.bd.b), room(R.bd.b) < 0.03);
  check('xas (A)', 'a is free', room(R.bd.a), room(R.bd.a) > 0.4); }

/* ---------------------------------------------------------------------------
   Rank · SVD, PCA, EFA. "Above the noise": a singular value above the level the pages draw, σ_noise (√q + √m).
   --------------------------------------------------------------------------- */
const from = (CASES, solveIt) => (id, change = {}, sp = {}) => {
  const st = { ...structuredClone(CASES.find(c => c.id === id).s), ...change };
  for (const [key, o] of Object.entries(sp)) Object.assign(st.species.find(x => x.key === key), o);
  return { st, ...solveIt(st) };
};
const sv = from(SVD_CASES, svdSolve), pc = from(PCA_CASES, pcaSolve), ef = from(EFA_CASES, efaSolve);
const above = (s, level) => s.filter(x => x > level).length;

{ const a = sv('one'); check('one (SVD)', 'the second singular value is rounding, the fit at n = 1 exact', a.r.s[1] / a.r.s[0], a.r.s[1] < 1e-6 * a.r.s[0] && a.relErr[0] < 1e-4); }
{ const a = sv('two'); check('two (SVD)', 'two singular values, then rounding', a.r.s[2] / a.r.s[0], a.r.s[1] > 0.1 * a.r.s[0] && a.r.s[2] < 1e-6 * a.r.s[0]); }
{ const a = sv('three'); check('three (SVD)', 'three components above the noise, the fourth in it', above(a.r.s, a.level), above(a.r.s, a.level) === 3); }
{ const a = sv('weak'), top = Math.max(...a.B.prof.B);
  check('weak', 'B reaches at most about 16 %', top, top > 0.13 && top < 0.19);
  check('weak', 'its singular value sits just above the flat tail (σ₃ over σ₄)', a.r.s[2] / a.r.s[3], a.r.s[2] > a.level && a.r.s[2] < 2.5 * a.r.s[3]);
  check('weak', 'the residual error hardly changes from n = 2 to 3', a.relErr[2] / a.relErr[1], a.relErr[2] > 0.9 * a.relErr[1]); }
{ const a = sv('ftest'), calm = sv('ftest', { noise: 0.004 });
  check('ftest', 'component 3 at about 11 %', a.sl[2], a.sl[2] > 10 && a.sl[2] < 12.5);
  check('ftest', 'so the test says 2', a.n5, a.n5 === 2 && a.n10 === 2);
  check('ftest', 'less noise moves it below 5 %', calm.sl[2], calm.sl[2] < 5); }
{ const a = sv('opals');
  check('opals', 'the third congruence is still close to 1: OPALS counts 3', a.cong[2], a.cong[2] > 0.9 && a.nOp === 3);
  check('opals', 'where the F-test counted 2', a.n5, a.n5 === 2); }
{ const a = sv('overlap'), apart = sv('overlap', {}, { C: { c: 1350 } });
  check('overlap (SVD)', 'σ₃ comes down towards the noise (over the level)', a.r.s[2] / a.level, a.r.s[2] > a.level && a.r.s[2] < 3 * a.level);
  check('overlap (SVD)', 'C at 1350 cm⁻¹: σ₃ climbs out of it (over the level)', apart.r.s[2] / apart.level, apart.r.s[2] > 2 * a.r.s[2] && apart.r.s[2] > 4 * apart.level); }
{ const a = sv('coevolve'); check('coevolve (SVD)', 'four species, three components', above(a.r.s, a.level), a.st.species.filter(x => x.on).length === 4 && above(a.r.s, a.level) === 3); }
{ const a = sv('parallel'); check('parallel (SVD)', 'three species, rank 2', above(a.r.s, a.level), a.st.species.filter(x => x.on).length === 3 && above(a.r.s, a.level) === 2); }
{ const a = sv('shift'), still = sv('shift', {}, { C: { shift: 0 } });
  check('shift (SVD)', 'four components above the noise for three species', above(a.r.s, a.level), above(a.r.s, a.level) === 4);
  check('shift (SVD)', 'without the shift the fourth sinks into it', above(still.r.s, still.level), above(still.r.s, still.level) === 3); }
{ const a = sv('drift');
  check('drift (SVD)', 'four components above the noise: the fourth is the baseline', above(a.r.s, a.level), above(a.r.s, a.level) === 4);
  check('drift (SVD)', 'keep 4 and the tilt is gone from the residual (residual error, n = 4 over n = 3)', a.relErr[3] / a.relErr[2], a.relErr[3] < 0.9 * a.relErr[2] && a.relErr[3] < a.noiseRelErr); }
{ const a = sv('xas'); check('xas (SVD)', 'the first component is large, three stand above the noise', a.r.s[0] / a.r.s[1], a.r.s[0] > 5 * a.r.s[1] && above(a.r.s, a.level) === 3); }

{ const a = pc('cloud'); check('cloud', 'centred, the data vary along one line (share of p₁ in %)', a.ways.centre.share[0], a.ways.centre.share[0] > 99); }
{ const a = pc('closure');
  check('closure (PCA)', 'three components above the noise raw, two centred', `${above(a.ways.raw.r.s, a.level)}, ${above(a.ways.centre.r.s, a.level)}`, above(a.ways.raw.r.s, a.level) === 3 && above(a.ways.centre.r.s, a.level) === 2); }
{ const a = pc('auto'), tail = w => a.ways[w].r.s[3] / a.ways[w].r.s[2];
  check('auto', 'autoscaled, the flat tail rises to the level of the third component (σ₄ over σ₃)', tail('auto'), tail('auto') > 0.9);
  check('auto', 'raw and centred keep the noise far below the signal (σ₄ over σ₃, raw)', tail('raw'), tail('raw') < 0.1 && a.ways.centre.r.s[2] < 0.1 * a.ways.centre.r.s[1]); }
{ const a = pc('xas');
  check('xas (PCA)', 'raw, the common step carries nearly all of the sum of squares (%)', a.ways.raw.share[0], a.ways.raw.share[0] > 95);
  check('xas (PCA)', 'centred rank 2, raw rank 3', `${above(a.ways.centre.r.s, a.level)}, ${above(a.ways.raw.r.s, a.level)}`, above(a.ways.centre.r.s, a.level) === 2 && above(a.ways.raw.r.s, a.level) === 3); }

const win = a => a.present.map(p => [p.indexOf(true), p.lastIndexOf(true)]);
{ const a = ef('three'), w = win(a), q = a.st.q;
  check('three (EFA)', 'three species found, A and B there from the first spectra, C later', w.map(x => x[0]).join(', '), a.n === 3 && w[0][0] <= 1 && w[1][0] <= 1 && w[2][0] >= 5);
  check('three (EFA)', 'backward, the first to appear is the first to go', w.map(x => x[1]).join(', '), w[0][1] < w[1][1] && w[1][1] < w[2][1] && w[2][1] === q - 1); }
{ const a = ef('clean'), w = win(a), q = a.st.q; check('clean', 'without noise every window spans the whole run (shortest, in spectra)', Math.min(...w.map(x => x[1] - x[0] + 1)), w.every(x => x[1] - x[0] + 1 >= q - 3)); }
{ const a = ef('noisy'), w = win(a), calm = win(ef('three'));
  check('noisy', "three times the noise: A's window closes earlier, C's opens later", `${w[0][1]} < ${calm[0][1]}, ${w[2][0]} > ${calm[2][0]}`, w[0][1] < calm[0][1] && w[2][0] > calm[2][0]); }
{ const a = ef('slow'), w = win(a);
  check('slow', "A's window closes early, C's opens late, B's overlaps both", w.map(x => x.join('–')).join(', '), w[0][1] < 20 && w[2][0] >= 5 && w[1][0] < w[0][1] && w[1][1] > w[2][0]); }
{ const a = ef('help'); check('help', 'the last part of the run has local rank 1: C alone', a.nw.at(-1), a.nw.at(-1) === 1 && Math.max(...a.nw.filter(x => x != null)) >= 2); }
{ const a = ef('coevolve'); check('coevolve (EFA)', 'four species, EFA finds three', a.n, a.st.species.filter(x => x.on).length === 4 && a.n === 3 && a.nf.at(-1) === 3); }
{ const a = ef('xas'); check('xas (EFA)', 'the lines of the three edges still rise and fall: three found', a.n, a.n === 3 && a.nf.at(-1) === 3 && a.nb[0] === 3); }

// PC-SAFT · Building the Model
{ const pcs = id => structuredClone(PC_CASES.find(c => c.id === id).s), cache = new Map(), pc = id => pcSolve(pcs(id), cache);
  const Zat = (id, eta) => { const st = pcs(id), D = pc(id); return compressibility(D.sub, st.T, densityAt(D.sub, st.T, eta), D.terms); };
  const near = (x, v, digits) => Math.abs(x - v) <= 0.5 * 10 ** -digits;
  { const z = Zat('ideal', 0.3); check('ideal', 'Z = 1, no envelope', z, near(z, 1, 9) && !pc('ideal').env); }
  { const z = Zat('spheres', 0.3), D = pc('spheres'); check('spheres', 'one sphere (m 1), Z 4.0 at η 0.3, no envelope', `${D.sub.m}, ${z}`, D.sub.m === 1 && near(z, 4.0, 1) && !D.env); }
  { const D = pc('spheres'), T = pcs('spheres').T, d = t => diameter(D.sub, t); check('spheres', 'd(T) below σ and shrinks with T', `${d(T)}, ${d(2 * T)}, ${D.sub.sigma}`, d(T) < D.sub.sigma && d(2 * T) < d(T) && d(T / 2) > d(T)); }
  { const z = Zat('chains', 0.3), D = pc('chains'), st = pcs('chains'), free = compressibility(D.sub, st.T, densityAt(D.sub, st.T, 0.3), { hs: true });
    check('chains', 'm 1.53; Z 5.0 at η 0.3, 5.5 unbonded, no envelope', `${D.sub.m}, ${z}, ${free}`, D.sub.m.toFixed(2) === '1.53' && near(z, 5.0, 1) && near(free, 5.5, 1) && !D.env); }
  { const t = pc('dispersion').env?.crit?.T; check('dispersion', 'Tc 297 K', t, near(t, 297, 0)); }
  { const D = pc('water'), st = pcs('water'), X = helmholtz(D.sub, st.T, D.sat.rhoL, D.terms).X, B = pcSolve({ ...st, nD: 1, nA: 1 }, cache);
    check('water (building)', '4C: boils at 373 K, critical 702 K, 7 % of the sites free in the liquid at 300 K', `${D.boil}, ${D.env.crit.T}, ${X}`, Math.round(D.boil) === 373 && near(D.env.crit.T, 702, 0) && st.T === 300 && Math.round(100 * X) === 7);
    check('water (building)', '2B with the same parameters: critical 458 K, boils at 261 K', `${B.env.crit.T}, ${B.boil}`, near(B.env.crit.T, 458, 0) && Math.round(B.boil) === 261); }
  { const D = pc('association'), st = pcs('association'), X = rho => helmholtz(D.sub, st.T, rho, D.terms).X;
    check('association', 'Tc 297 K before, 532 K now', `${D.ghost.crit.T}, ${D.env.crit.T}`, near(D.ghost.crit.T, 297, 0) && near(D.env.crit.T, 532, 0));
    check('association', 'boils at 338 K', D.boil.toFixed(3), Math.round(D.boil) === 338);
    const xl = 100 * X(D.sat.rhoL), xv = 100 * X(D.sat.rhoV);
    check('association', 'free sites 3 % liquid, 92 % vapour', `${xl}, ${xv}`, near(xl, 3, 0) && near(xv, 92, 0)); }
  { const D = pc('dipole'), r0 = Math.round, st = pcs('dipole');
    check('dipole', 'Tc 487 K without, 522 K with, boils at 329 K', `${D.ghost.crit.T}, ${D.env.crit.T}, ${D.boil}`, r0(D.ghost.crit.T) === 487 && r0(D.env.crit.T) === 522 && r0(D.boil) === 329);
    const dme = pcSolve({ ...st, ...substance('dme'), kappa: 0, epsAB: 0, Q: 0 }, cache), gain = dme.env.crit.T - dme.ghost.crit.T;
    check('dipole', 'dimethyl ether gains 5 K', gain, r0(gain) === 5); }
  { const D = pc('quadrupole'); check('quadrupole', 'Tc 256 K without, 305 K with', `${D.ghost.crit.T}, ${D.env.crit.T}`, near(D.ghost.crit.T, 256, 0) && near(D.env.crit.T, 305, 0)); } }

// PC-SAFT · Pure Substances
{ const cache = new Map(), pu = (id, change = {}) => pureSolve({ ...structuredClone(PURE_CASES.find(c => c.id === id).s), ...change }, cache);
  const r0 = v => Math.round(v), crit = D => [D.env.crit.T, bar(D.env.crit.p)];
  const cp = (id, T, p) => { const [t, q] = crit(pu(id)); check(id, `critical point ${T} K, ${p} bar`, `${t.toFixed(2)}, ${q.toFixed(2)}`, r0(t) === T && r0(q) === p); };
  cp('argon', 151, 49); cp('nitrogen', 127, 35); cp('co2', 305, 75); cp('methane', 191, 47);
  { const M = pu('methane'), A = pu('argon');
    check('methane', 'm 1.000, boils at 112 K, critical at 191 K against argon at 151 K', `${M.sub.m}, ${M.env.boil}, ${M.env.crit.T}, ${A.env.crit.T}`, M.sub.m.toFixed(3) === '1.000' && r0(M.env.boil) === 112 && r0(M.env.crit.T) === 191 && r0(A.env.crit.T) === 151);
    check('methane', 'σ 3.70 against 3.48 Å, ε/k 150 against 122 K', `${M.sub.sigma}, ${A.sub.sigma}, ${M.sub.eps}, ${A.sub.eps}`, M.sub.sigma.toFixed(2) === '3.70' && A.sub.sigma.toFixed(2) === '3.48' && r0(M.sub.eps) === 150 && r0(A.sub.eps) === 122); }
  { const H = pu('hydrogen'), [t, q] = crit(H), eps = PURE_CASES.map(c => pu(c.id).sub.eps);
    check('hydrogen', 'ε/k 51.3 K, the shallowest well of the cases; critical 65.5 K and 30 bar; boils at 40 K', `${H.sub.eps}, ${Math.min(...eps)}, ${t}, ${q}, ${H.env.boil}`, H.sub.eps.toFixed(1) === '51.3' && Math.min(...eps) === H.sub.eps && t.toFixed(1) === '65.5' && r0(q) === 30 && r0(H.env.boil) === 40); }
  { const tc = PURE_CASES.map(c => [c.id, pu(c.id).env.crit.T]), lo = tc.reduce((a, b) => (b[1] < a[1] ? b : a)), hi = tc.reduce((a, b) => (b[1] > a[1] ? b : a));
    check('at a glance', "critical points between hydrogen's 65.5 K and water's 697 K", `${lo}, ${hi}`, lo[0] === 'hydrogen' && lo[1].toFixed(1) === '65.5' && hi[0] === 'water' && r0(hi[1]) === 697);
    check('at a glance', 'nine cases, one per substance', PURE_CASES.length, PURE_CASES.length === 9); }
  { const tc = set => r0(pu('co2', { set }).env.crit.T), D = pu('co2', { set: 'gs2001' }), Q = pu('co2');
    check('co2', 'Tc 310 and 309 K without Q, 305 and 303 K with', ['gs2001', 'esper', 'gross2005', 'gross2005q'].map(tc).join(', '), tc('gs2001') === 310 && tc('esper') === 309 && tc('gross2005') === 305 && tc('gross2005q') === 303);
    check('co2', 'm 2.07 against 1.51, σ 2.79 against 3.19 Å', `${D.sub.m}, ${Q.sub.m}, ${D.sub.sigma}, ${Q.sub.sigma}`, D.sub.m.toFixed(2) === '2.07' && Q.sub.m.toFixed(2) === '1.51' && D.sub.sigma.toFixed(2) === '2.79' && Q.sub.sigma.toFixed(2) === '3.19');
    const ph = ['gs2001', 'esper', 'gross2005', 'gross2005q'].map(set => pu('co2', { set }).state.phase);
    check('co2', 'liquid at 280 K and 50 bar for every set', ph.join(', '), ph.every(x => x === 'liquid')); }
  { const W = pu('water', { set: 'tsochantaris' }); check('water', '4C boils at 373 K, critical 702 K', `${W.env.boil}, ${W.env.crit.T}`, r0(W.env.boil) === 373 && r0(W.env.crit.T) === 702); }
  { const M = pu('methanol', { set: 'marshall' }); check('methanol', "Marshall's set boils at 311 K", M.env.boil, r0(M.env.boil) === 311); }
  { const a = pu('dme', { set: 'gs2001' }).env.crit.T, b = pu('dme').env.crit.T; check('dme', 'without μ critical at 408 K, with it 407 K', `${a}, ${b}`, r0(a) === 408 && r0(b) === 407); }
  { const D = pu('acetone'), [t, q] = crit(D); check('acetone', 'm 2.74, boils at 329 K, critical 522 K and 57 bar', `${D.sub.m}, ${D.env.boil}, ${t}, ${q}`, D.sub.m.toFixed(2) === '2.74' && r0(D.env.boil) === 329 && r0(t) === 522 && r0(q) === 57); }
  { const D = pu('dme'), [t, q] = crit(D); check('dme', 'boils at 248 K, critical 407 K and 59 bar, μ less than half of acetone', `${D.env.boil}, ${t}, ${q}`, r0(D.env.boil) === 248 && r0(t) === 407 && r0(q) === 59 && D.sub.mu < 0.5 * pu('acetone').sub.mu); }
  { const b = pu('nitrogen').env.boil; check('nitrogen', 'boils at 77 K', b, r0(b) === 77); }
  { const D = pu('water'); check('water', 'boils at 373 K, critical 697 K', `${D.env.boil}, ${D.env.crit.T}`, r0(D.env.boil) === 373 && r0(D.env.crit.T) === 697);
    check('water', 'εAB seven times ε', D.sub.epsAB / D.sub.eps, r0(D.sub.epsAB / D.sub.eps) === 7); }
  { const D = pu('methanol'), w = pu('water').sub; check('methanol', 'boils at 338 K, critical 532 K', `${D.env.boil}, ${D.env.crit.T}`, r0(D.env.boil) === 338 && r0(D.env.crit.T) === 532);
    check('methanol', 'ε about half of water, εAB a little stronger', D.sub.eps / w.eps, D.sub.eps / w.eps > 0.45 && D.sub.eps / w.eps < 0.55 && D.sub.epsAB > w.epsAB && D.sub.epsAB < 1.25 * w.epsAB); } }

{ const cache = new Map(), mx = (id, change = {}) => mixSolve({ ...structuredClone(MIX_CASES.find(c => c.id === id).s), ...change }, cache);
  const pct = v => Math.round(100 * v), b1 = v => (v / 1e5).toFixed(1), at = (S, x) => S.branches.flat().find(q => Math.abs(q.x - x) < 1e-9);
  const C = T => (T - 273.15).toFixed(0);
  { const S = mx('co2-meoh'), E = mixEnds(S.branches), tc = pcCritical(S.comps[0]).T;
    check('co2-meoh', '40 °C; CO₂ above its critical temperature; diagram starts at methanol, 0.34 bar', `${C(S.T ?? 313.15)}, ${tc}, ${E.pure}`, C(MIX_CASES[0].s.T) === '40' && tc < MIX_CASES[0].s.T && E.pure[0] == null && (E.pure[1] / 1e5).toFixed(2) === '0.34');
    check('co2-meoh', 'curves meet near 150 bar', b1(E.top.p), E.top.p > 145e5 && E.top.p < 160e5 && S.branches.flat().some(q => q.crit));
    check('co2-meoh', 'at 60 bar liquid 25 % CO₂, vapour 99 %', `${S.tie.x}, ${S.tie.y}`, pct(S.tie.x) === 25 && pct(S.tie.y) === 99);
    const K = mx('co2-meoh', { kij: 0.05 }), a = at(K, 0.1), b = at(S, 0.1), hi = K.branches.flat().filter(q => q.p > 300e5);
    check('co2-meoh', 'k12 0.05: 10 % CO₂ boils at 47 bar instead of 30 bar', `${b1(a.p)}, ${b1(b.p)}`, Math.round(a.p / 1e5) === 47 && Math.round(b.p / 1e5) === 30);
    check('co2-meoh', 'k12 0.05: past 300 bar near 24 % CO₂', hi.map(q => q.x.toFixed(3)).join(', '), hi.length > 0 && hi.every(q => pct(q.x) === 24)); }
  { const S = mx('meoh-water'), E = mixEnds(S.branches), pts = S.branches.flat().filter(q => q.x > 0 && q.x < 1);
    check('meoh-water', '60 °C; water 0.20 bar, methanol 0.82 bar', E.pure.map(v => v / 1e5).join(', '), C(MIX_CASES[1].s.T) === '60' && (E.pure[1] / 1e5).toFixed(2) === '0.20' && (E.pure[0] / 1e5).toFixed(2) === '0.82');
    check('meoh-water', 'no azeotrope: y above x everywhere', Math.min(...pts.map(q => q.y - q.x)), pts.every(q => q.y > q.x));
    check('meoh-water', 'at 0.6 bar liquid 26 % methanol, vapour 71 %', `${S.tie.x}, ${S.tie.y}`, pct(S.tie.x) === 26 && pct(S.tie.y) === 71); }
  { const S = mx('co2-n2'), E = mixEnds(S.branches), tc = S.comps.map(c => pcCritical(c).T), T = MIX_CASES[2].s.T;
    check('co2-n2', 'N₂ above its critical temperature; starts at CO₂, 20 bar; meet near 240 bar', `${tc}, ${E.pure}, ${b1(E.top.p)}`, tc[1] < T && E.pure[1] == null && Math.round(E.pure[0] / 1e5) === 20 && Math.abs(E.top.p / 1e5 - 240) < 3 && S.branches.flat().some(q => q.crit));
    check('co2-n2', 'at 50 bar liquid 96 % CO₂, vapour 51 %', `${S.tie.x}, ${S.tie.y}`, pct(S.tie.x) === 96 && pct(S.tie.y) === 51);
    check('co2-n2', 'CO₂ critical near 32 °C; above it no split', `${tc[0] - 273.15}`, C(tc[0]) === '32' && mx('co2-n2', { T: tc[0] + 1.5 }).branches.length === 0); }
  // Raju et al. 2026: Tc of H₂ 33.145 K (SI Table S8, p. S6), a bubble point 101.33 bar at x_CO₂ 0.9546 and 273.10 K (SI Table S20, p. S33)
  const top = S => { const q = S.branches.flat().find(q => q.crit); return q ? q.p / 1e5 : NaN; }, vol = s => s.m * s.sigma ** 3;
  { const S = mx('co2-h2'), E = mixEnds(S.branches), [c, h] = S.comps, tc = pcCritical(h).T, st = MIX_CASES.find(c => c.id === 'co2-h2').s;
    check('co2-h2', 'H₂ ε/k 51 K against 153 K for CO₂', `${h.eps}, ${c.eps}`, Math.round(h.eps) === 51 && Math.round(c.eps) === 153);
    check('co2-h2', 'model Tc 65 K, twice the measured 33 K', tc, Math.round(tc) === 65 && Math.abs(tc / 33.145 - 2) < 0.05);
    check('co2-h2', '0 °C; starts at CO₂, 35 bar; meet near 500 bar', `${E.pure}, ${top(S)}`, C(st.T) === '0' && E.pure[1] == null && Math.round(E.pure[0] / 1e5) === 35 && Math.abs(top(S) - 500) < 5);
    check('co2-h2', 'at 100 bar liquid 5 % H₂, vapour 48 %', `${S.tie.x}, ${S.tie.y}`, st.p === 100 && pct(1 - S.tie.x) === 5 && pct(1 - S.tie.y) === 48);
    const k = [[0, st.kij], [st.kij, 0]], g = bubblePoint(S.comps, [0.9546, 0.0454], st.T, k, { p: 100e5, y: [0.5, 0.5] });
    check('co2-h2', 'k12 0.0538; 4.5 % H₂ boils at 94 bar, measured 101 bar', `${st.kij}, ${g.p / 1e5}`, st.kij === 0.0538 && Math.round(g.p / 1e5) === 94 && Math.round(101.33) === 101);
    check('co2-h2', 'k12 0: meet at 375 bar', top(mx('co2-h2', { kij: 0 })), Math.abs(top(mx('co2-h2', { kij: 0 })) - 375) <= 1); }   // 374.5 or 374.3 by the node version: within 1 bar
  { const S = mx('co2-ar'), E = mixEnds(S.branches), [c, a] = S.comps, tc = pcCritical(a).T, st = MIX_CASES.find(c => c.id === 'co2-ar').s, h = mx('co2-h2').comps[1];
    check('co2-ar', 'argon Tc 150 K in the model, below 0 °C', tc, Math.round(tc) === 150 && tc < st.T);
    check('co2-ar', '0 °C; starts at CO₂, 35 bar; meet near 131 bar, lower than with H₂', `${E.pure}, ${top(S)}`, C(st.T) === '0' && Math.round(E.pure[0] / 1e5) === 35 && Math.round(top(S)) === 131 && top(S) < top(mx('co2-h2')));
    check('co2-ar', 'argon closer to CO₂ than H₂ in size (m σ³) and ε', `${vol(a)}, ${vol(h)}, ${vol(c)}`, Math.abs(vol(a) - vol(c)) < Math.abs(vol(h) - vol(c)) && Math.abs(a.eps - c.eps) < Math.abs(h.eps - c.eps));
    check('co2-ar', 'at 60 bar liquid 7 % argon, vapour 31 %', `${S.tie.x}, ${S.tie.y}`, st.p === 60 && pct(1 - S.tie.x) === 7 && pct(1 - S.tie.y) === 31);
    check('co2-ar', 'k12 0.0240; with 0 meet at 125 bar', `${st.kij}, ${top(mx('co2-ar', { kij: 0 }))}`, st.kij === 0.024 && Math.round(top(mx('co2-ar', { kij: 0 }))) === 125); } }

{ const cache = new Map(), at = (id, change = {}) => ifSolve({ ...structuredClone(IF_CASES.find(c => c.id === id).s), ...change }, cache).at;
  const C = T => (T - 273.15).toFixed(0), g1 = a => a.gamma.toFixed(1);
  { const a = at('argon'); check('if-argon', '−183 °C; width about 7 Å, two diameters; 12.8 mN/m', `${C(a.T)}, ${a.width}, ${a.gamma}`, C(a.T) === '-183' && Math.round(a.width) === 7 && Math.abs(a.width / 3.4784 - 2) < 0.2 && g1(a) === '12.8'); }
  { const g = set => at('co2', { set }).gamma.toFixed(1), q = g('gross2005'), qf = g('gross2005q'), n1 = g('gs2001'), n2 = g('esper');
    check('if-co2', '−20 °C: 9.9 with Q, 8.9 fitted Q, 8.2 for both without', `${q}, ${qf}, ${n1}, ${n2}`, C(IF_CASES[1].s.T) === '-20' && q === '9.9' && qf === '8.9' && n1 === '8.2' && n2 === '8.2'); }
  { const a = at('water'), b = at('water', { set: 'tsochantaris' });
    check('if-water', '25 °C: 92 (2B) and 70 (4C) mN/m; X 4 % in the liquid, nearly all in the vapour', `${a.gamma}, ${b.gamma}, ${a.X.at(-1)}, ${a.X[0]}`, C(a.T) === '25' && Math.round(a.gamma) === 92 && Math.round(b.gamma) === 70 && Math.round(100 * a.X.at(-1)) === 4 && a.X[0] > 0.99); }
  { const a = at('methanol'), w = at('water'), M = ifSolve(IF_CASES.find(c => c.id === 'methanol').s, cache).sub, W = ifSolve(IF_CASES.find(c => c.id === 'water').s, cache).sub;
    check('if-methanol', '25 °C: 26.5 against 92; stronger bond; m 1.53; eps 189 against 367 K, about half', `${a.gamma}, ${w.gamma}, ${M.epsAB} > ${W.epsAB}, ${M.m}, ${M.eps}, ${W.eps}`, g1(a) === '26.5' && Math.round(w.gamma) === 92 && M.epsAB > W.epsAB && M.m.toFixed(2) === '1.53' && Math.round(M.eps) === 189 && Math.round(W.eps) === 367 && Math.abs(M.eps / W.eps - 0.5) < 0.05); } }

// PC-SAFT · Confinement
{ const cache = new Map(), cs = id => structuredClone(PORE_CASES.find(c => c.id === id).s), at = (id, change = {}) => poreSolve({ ...cs(id), ...change }, cache);
  const mol = v => v * 1e30 / 6.02214076e23 / 1000, r1 = v => mol(v).toFixed(1), near = (a, b, tol) => Math.abs(a / b - 1) <= tol;
  { const s = cs('liquid'), D = at('liquid'), a = D.stable, pkT = s.p * 1e5 / (1.380649e-23 * s.T) * 1e-30, wallAt = 1.5 * a.rho[0] - 0.5 * a.rho[1];
    check('pore-liquid', '−183 °C, σ_sf 3.24 Å; 34 mol/L in the middle; at the wall about p/kT = 2.7 mol/L', `${D.sub.sigma}, ${mol(a.rho[a.rho.length >> 1])}, ${mol(wallAt)}, ${mol(pkT)}`,
      (s.T - 273.15).toFixed(0) === '-183' && ((D.sub.sigma + s.sigmaS) / 2).toFixed(2) === '3.24' && Math.round(mol(a.rho[a.rho.length >> 1])) === 34 && r1(pkT) === '2.7' && near(wallAt, pkT, 0.05));
    const H = at('liquid', { p: 1000 }).stable; check('pore-liquid', 'at 1000 bar the liquid stands in layers', mol(Math.max(...H.rho)), Math.max(...H.rho) > 2 * H.bulk); }
  { const s = cs('film'), D = at('film');
    check('pore-film', '0.3 bar is 22 % of p_sat; 0.040 mol/L outside; film 5.9, full 28.7 mol/L; the film is stable', `${s.p / D.psat}, ${mol(D.stable.bulk)}, ${mol(D.stable.mean)}, ${mol(D.other?.mean)}`,
      Math.round(100 * s.p / D.psat) === 22 && mol(D.stable.bulk).toFixed(3) === '0.040' && r1(D.stable.mean) === '5.9' && D.other && r1(D.other.mean) === '28.7' && D.full === false); }
  { const s = cs('condense'), D = at('condense'), two = f => !!at('condense', { p: +(f * D.psat).toPrecision(4) }).other;
    check('pore-condense', '0.8 bar is 60 % of p_sat; 0.11 mol/L outside; full 31.4, film 9.1 mol/L; full is stable', `${s.p / D.psat}, ${mol(D.stable.bulk)}, ${mol(D.stable.mean)}, ${mol(D.other?.mean)}`,
      Math.round(100 * s.p / D.psat) === 60 && mol(D.stable.bulk).toFixed(2) === '0.11' && r1(D.stable.mean) === '31.4' && D.other && r1(D.other.mean) === '9.1' && D.full === true);
    check('pore-condense', 'two states from 20 to 60 % of p_sat, one at 15 and at 65 %', [0.15, 0.2, 0.6, 0.65].map(two).join(', '), !two(0.15) && two(0.2) && two(0.6) && !two(0.65)); }
  { const C = at('cylinder'), Sl = at('film'), Sp = at('sphere'), deep = id => { const s = cs(id), P = poreOf(s), u = moleculeOf(s).sub; let lo = 0; for (let x = 0.01; x < 15; x += 0.01) lo = Math.min(lo, wallPotential(P.geo, P.size, P.wall, u, x) / s.T); return lo; };
    check('pore-cylinder', 'same width and pressure as the film: cylinder full at 28.2, slit 5.9 mol/L; wells −8.4 and −6.9 kT', `${mol(C.stable.mean)}, ${mol(Sl.stable.mean)}, ${deep('cylinder')}, ${deep('film')}`,
      !C.other && r1(C.stable.mean) === '28.2' && r1(Sl.stable.mean) === '5.9' && deep('cylinder').toFixed(1) === '-8.4' && deep('film').toFixed(1) === '-6.9' && cs('cylinder').width === cs('film').width && cs('cylinder').p === cs('film').p);
    check('pore-sphere', '26.6 mol/L; the deepest well of the three; sphere and cylinder full, slit a film', `${mol(Sp.stable.mean)}, ${deep('sphere')}`,
      r1(Sp.stable.mean) === '26.6' && deep('sphere') < deep('cylinder') && deep('cylinder') < deep('film') && Sp.stable.mean > 4 * Sl.stable.mean && C.stable.mean > 4 * Sl.stable.mean); }
  { const s = cs('graphite'), D = at('graphite');
    check('pore-graphite', '7 °C, 20 bar about half of p_sat; graphite 3.40 Å, 28.0 K, 0.114 Å⁻³; 0.99 outside, 9.3 mol/L in the pore, nine times', `${s.p / D.psat}, ${mol(D.stable.bulk)}, ${mol(D.stable.mean)}`,
      (s.T - 273.15).toFixed(0) === '7' && Math.abs(s.p / D.psat - 0.5) < 0.05 && s.sigmaS === 3.4 && s.epsS === 28 && s.rhoS === 0.114 && mol(D.stable.bulk).toFixed(2) === '0.99' && r1(D.stable.mean) === '9.3' && Math.round(D.stable.mean / D.stable.bulk) === 9); }
  { const s = cs('supercritical'), D = at('supercritical');
    check('pore-supercritical', '47 °C above Tc 305 K; one state; 17.3 against 10.0 mol/L', `${D.Tc}, ${mol(D.stable.mean)}, ${mol(D.stable.bulk)}`,
      (s.T - 273.15).toFixed(0) === '47' && Math.round(D.Tc) === 305 && s.T > D.Tc && !D.psat && !D.other && r1(D.stable.mean) === '17.3' && r1(D.stable.bulk) === '10.0'); }
}

// N₂ Physisorption · From Pores to Isotherm
{ const cs = id => structuredClone(ISO_CASES.find(c => c.id === id).s), at = (id, change = {}) => isoSolve({ ...cs(id), ...change });
  const gas = v => v / STP_TO_LIQ, is = (v, said, tol = 0.006) => Math.abs(v - said) <= tol, pc = v => Math.round(100 * v);
  const fills = (D, k = 0) => D.S.pops[k].fillsAt, empties = (D, k = 0) => D.S.pops[k].emptiesAt, noLoop = D => D.S.des.every((v, i) => Math.abs(v - D.S.ads[i]) < 1e-12);
  { const D = at('flat'); check('iso-flat', 'film 0.50 nm at 0.3 and 1.32 nm at 0.9; one curve for both branches', `${FILMS.hj(0.3)}, ${FILMS.hj(0.9)}`, is(FILMS.hj(0.3), 0.5) && is(FILMS.hj(0.9), 1.32) && noLoop(D));
    const twice = isoSolve({ ...cs('flat'), ext: 200 }); check('iso-flat', 'the isotherm scales with the open surface', twice.now.ads / D.now.ads, is(twice.now.ads / D.now.ads, 2, 1e-9)); }
  { const D = at('weak'), f = D.S.film, knee = S => { const a = S.at(0.02).ads, b = S.at(0.04).ads, c = S.at(0.06).ads; return b - a > c - b; };
    check('iso-weak', 'BET constant 0.7; film 0.12 nm at 0.3, a third of a layer, against 0.50; 3.1 nm at 0.9; no knee, one with a constant above 2', `${f(0.3)}, ${f(0.9)}`, cs('weak').cw === 0.7 && is(f(0.3), 0.12) && pc(f(0.3) / 0.354) === 33 && is(f(0.9), 3.1, 0.06) && !knee(D.S) && knee(at('weak', { cw: 3 }).S)); }
  { const D = at('layers'), f = D.S.film; check('iso-layers', 'steps at 0.05, 0.15, 0.3, 0.5, 0.7, one layer each; two layers at 0.2', [0.1, 0.2, 0.4, 0.6, 0.9].map(x => f(x) / 0.354).join(', '), [0.1, 0.2, 0.4, 0.6, 0.9].every((x, k) => is(f(x) / 0.354, k + 1, 0.03)) && cs('layers').x === 0.2); }
  { const s = cs('microNarrow'), D = at('microNarrow'); check('iso-microNarrow', '0.2 cm³ g⁻¹, K 3000; 97 % full at 0.01', D.now.micro / 0.2, s.vmic === 0.2 && s.K === 3000 && s.x === 0.01 && pc(D.now.micro / 0.2) === 97);
    const m = id => x => at(id, { x }).now.micro / 0.2, w = m('microWide'), n = m('microNarrow'), sw = cs('microWide');
    check('iso-microWide', '0.12 with K 500 and 0.08 with K 30; 59 % and 89 % against 97 % and 99.7 %', `${w(0.01)}, ${w(0.1)}, ${n(0.01)}, ${n(0.1)}`, sw.vmic === 0.12 && sw.K === 500 && sw.vmic2 === 0.08 && sw.K2 === 30 && pc(w(0.01)) === 59 && pc(w(0.1)) === 89 && pc(n(0.01)) === 97 && Math.round(1000 * n(0.1)) === 997); }
  { const D = at('h1'), q = D.S.pops[0];
    check('iso-h1', 'the 8 nm pore fills at 0.85 and empties at 0.73; at 0.8 empty on adsorption, full on desorption', `${fills(D)}, ${empties(D)}`, is(fills(D), 0.85) && is(empties(D), 0.73) && cs('h1').x === 0.8 && D.now.A.ads < 0.5 * q.mode.V && D.now.A.des > 0.95 * q.mode.V);
    const s = cs('h1'); s.modes[0].shape = 'closed'; check('iso-h1', 'one end closed: no loop', '', noLoop(isoSolve(s))); }
  { const D = at('narrow'); check('iso-narrow', '3.2 nm fills and empties at 0.40', `${fills(D)}, ${empties(D)}`, is(fills(D), 0.4) && fills(D) === empties(D));
    const s = cs('narrow'); s.modes[0].w = 5; const E = isoSolve(s); check('iso-narrow', 'wider than 4 nm the branches part', fills(E) - empties(E), fills(E) > empties(E) + 0.05); }
  { const D = at('weakPores'), top = D.S.ads.at(-1), E = at('weakPores', { surface: 'hj' });
    check('iso-weakPores', 'constant 0.3; 1 % of the final amount at 0.1; fills at 0.80, empties at 0.69; strong surface: a film again', `${D.S.at(0.1).ads / top}, ${fills(D)}, ${empties(D)}, ${E.S.at(0.1).ads / E.S.ads.at(-1)}`, cs('weakPores').cw === 0.3 && pc(D.S.at(0.1).ads / top) === 1 && is(fills(D), 0.8) && is(empties(D), 0.69) && E.S.at(0.1).ads / E.S.ads.at(-1) > 0.15); }
  { const D = at('h2a'); check('iso-h2a', 'the 7 nm body fills at 0.82 and empties at 0.42', `${fills(D)}, ${empties(D)}`, is(fills(D), 0.82) && empties(D) === 0.42);
    const s = cs('h2a'); s.modes[0].w = 10; const E = isoSolve(s); check('iso-h2a', 'wider bodies: the step stays', `${fills(E)}, ${empties(E)}`, fills(E) > fills(D) + 0.03 && empties(E) === 0.42); }
  { const D = at('blocking'), A = D.S.parts.A, x = D.S.x, falls = x.filter((v, i) => A.des[i] > 0.3 && A.des[i] < 0.45);
    check('iso-blocking', 'behind a 7.5 nm neck at 0.72; alone a 12 nm pore at 0.82; the branch slopes over the necks', `${empties(D)}, ${transition(6)}, ${falls[0]} to ${falls.at(-1)}`, is(empties(D), 0.72) && is(transition(6), 0.82) && cs('blocking').modes[0].ns > 0 && falls.at(-1) - falls[0] > 0.01 && falls.at(-1) < transition(6));
    const s = cs('blocking'); s.modes[0].neck = 4; s.modes[0].ns = 0; check('iso-blocking', 'necks below 5 nm: the step at 0.42', empties(isoSolve(s)), empties(isoSolve(s)) === 0.42); }
  { const D = at('h3'), S = D.S, gap = x => Math.abs(S.at(x).des - S.at(x).ads) / S.ads.at(-1);
    check('iso-h3', '80 m² g⁻¹; 2.5-fold from 0.9 to 0.995; into the macropores; closes at 0.42', `${S.ads.at(-1) / S.at(0.9).ads}, ${S.truth.vMacro}, ${gap(0.45)}, ${gap(0.39)}`, cs('h3').ext === 80 && is(S.ads.at(-1) / S.at(0.9).ads, 2.5, 0.05) && S.truth.vMacro > 0.05 && gap(0.45) > 0.02 && gap(0.39) < 0.01); }
  { const D = at('h4'), S = D.S, s = cs('h4'), gap = x => Math.abs(S.at(x).des - S.at(x).ads) / S.ads.at(-1);
    check('iso-h4', '0.15 and 0.12 cm³ g⁻¹; more than half at 0.1; closes at 0.42', `${S.at(0.1).ads / S.ads.at(-1)}, ${gap(0.45)}, ${gap(0.39)}`, s.vmic === 0.15 && s.modes[0].V === 0.12 && S.at(0.1).ads / S.ads.at(-1) > 0.5 && gap(0.45) > 0.01 && gap(0.39) < 0.005); }
  { const D = at('h5'), q = cs('h5').modes;
    check('iso-h5', 'both fill at 0.74; A empties at 0.585, B at 0.42; at 0.5 A empty, B full', `${fills(D, 0)}, ${fills(D, 1)}, ${empties(D, 0)}, ${empties(D, 1)}`, q[0].V === 0.25 && q[1].V === 0.25 && is(fills(D, 0), 0.74) && fills(D, 0) === fills(D, 1) && is(empties(D, 0), 0.585, 6e-4) && empties(D, 1) === 0.42 && D.now.A.des < 0.5 * 0.25 && D.now.B.des > 0.95 * 0.25); }
  { const D = at('bimodal'); check('iso-bimodal', '6 nm: 0.79 and 0.65; 25 nm: 0.96 and 0.92; at 0.85 A full, B a film', `${fills(D, 0)}, ${empties(D, 0)}, ${fills(D, 1)}, ${empties(D, 1)}`, is(fills(D, 0), 0.79) && is(empties(D, 0), 0.65) && is(fills(D, 1), 0.96) && is(empties(D, 1), 0.92) && D.now.A.ads > 0.95 * 0.3 && D.now.B.ads < 0.3 * 0.4); }
  { const D = at('trimodal'), t = D.S.truth; check('iso-trimodal', '0.1 micro, 0.3 at 6 nm, 0.4 around 80 nm of which 0.004 below 50 nm; 0.79 and 0.988', `${t.vMicro}, ${t.vMeso}, ${t.vMacro}, ${fills(D, 0)}, ${fills(D, 1)}`, is(t.vMicro, 0.1, 1e-9) && is(t.vMeso - 0.3, 0.004, 6e-4) && is(t.vMacro, 0.396, 6e-4) && is(fills(D, 0), 0.79) && is(fills(D, 1), 0.988, 6e-4) && D.S.at(0.01).micro / 0.1 > 0.9); }
  { const D = at('macro'), top = D.S.ads.at(-1), flat = 35.5 * FILMS.hj(0.95) * 1e-3;
    check('iso-macro', '80 nm: 0.988 and 0.975; 0.454 cm³ g⁻¹ at 0.995, less than the pores hold; at 0.95 close to a film on 35.5 m² g⁻¹', `${fills(D)}, ${empties(D)}, ${top}, ${D.now.ads / flat}`, is(fills(D), 0.988, 6e-4) && is(empties(D), 0.975, 6e-4) && is(top, 0.454, 6e-4) && top < D.S.truth.vPore && is(D.S.truth.aOut, 35.5, 0.05) && is(D.now.ads / flat, 1, 0.03)); } }

// N₂ Physisorption · From Isotherm to Pores
{ const cs = id => structuredClone(ANA_CASES.find(c => c.id === id).s);
  // change: settings to replace; a key that names an isotherm equation (bet: [lo, hi]) sets the range of its fit
  const at = (id, change = {}, seed = 1) => { const s = cs(id); for (const [k, v] of Object.entries(change)) if (k in s.ranges) s.ranges[k] = v; else s[k] = v; return anaSolve(s, seed); };
  const r = (v, d = 0) => +v.toFixed(d), all = k => k.positive && k.rising && k.inside && k.agrees;
  { const D = at('flat'), W = at('flat', { bet: [0.05, 0.3] });
    check('ana-flat', 'BET 102 with C 98; t-plot 100 and no micropores; BJH 0.19 and the top point 0.20 cm³ g⁻¹ on a solid without pores', `${D.B.area}, ${D.B.C}, ${D.T.aExt}, ${D.T.vMicro}, ${D.J.volume}, ${D.vTotal}`, r(D.B.area) === 102 && r(D.B.C) === 98 && r(D.T.aExt) === 100 && Math.abs(D.T.vMicro) < 5e-4 && r(D.J.volume, 2) === 0.19 && r(D.vTotal, 2) === 0.2 && D.truth.vPore === 0 && all(D.B.criteria));
    check('ana-flat', 'to 0.30: still 102, the maximum at 0.265, criterion 2 fails', `${W.B.area}, ${W.B.xPeak}`, r(W.B.area) === 102 && r(W.B.xPeak, 3) === 0.265 && !W.B.criteria.rising && W.B.criteria.positive); }
  { const D = at('open'); check('ana-open', '272 as built; BET 263; t-plot 244, 10 % low; BJH 8.2 nm and 0.54 cm³ g⁻¹', `${D.truth.aOut}, ${D.B.area}, ${D.T.aExt}, ${D.J.mode}, ${D.J.volume}`, r(D.truth.aOut) === 272 && r(D.B.area) === 263 && r(D.T.aExt) === 244 && r(100 * (1 - D.T.aExt / D.truth.aOut)) === 10 && r(D.J.mode, 1) === 8.2 && r(D.J.volume, 2) === 0.54); }
  { const D = at('loop'), s = cs('loop'); s.modes[0].w = 12; const W = anaSolve(s), n = cs('loop'); n.modes[0].shape = 'necks'; const N = anaSolve(n);
    check('ana-loop', '8 nm: step at 0.86, loop 0.67 to 0.87, up to 49 %; wider pores move both up; behind a 3 nm neck the loop closes at 0.41', `${D.L.step}, ${D.L.loopLo}, ${D.L.loopHi}, ${D.L.gap}, ${W.L.step}, ${W.L.loopLo}, ${N.L.loopLo}`, r(D.L.step, 2) === 0.86 && r(D.L.loopLo, 2) === 0.67 && r(D.L.loopHi, 2) === 0.87 && r(100 * D.L.gap) === 49 && W.L.step > D.L.step && W.L.loopLo > D.L.loopLo && W.L.loopHi > D.L.loopHi && r(N.L.loopLo, 2) === 0.41 && n.modes[0].neck === 3); }
  { const D = at('meniscus'), E = at('meniscus', { meniscus: 'cyl' }); check('ana-meniscus', 'hemispherical 12.8 nm, 60 % too wide; cylindrical 7.5 nm', `${D.J.mode}, ${E.J.mode}`, r(D.J.mode, 1) === 12.8 && r(100 * (D.J.mode / 8 - 1)) === 60 && r(E.J.mode, 1) === 7.5); }
  { const D = at('cavitation'), E = at('cavitation', { bjhBranch: 'ads', meniscus: 'cyl' }); check('ana-cavitation', 'desorption: 3.3 nm and 0.82 against 0.5 cm³ g⁻¹; adsorption, cylindrical: 6.7 nm and 0.54', `${D.J.mode}, ${D.J.volume}, ${E.J.mode}, ${E.J.volume}`, r(D.J.mode, 1) === 3.3 && r(D.J.volume, 2) === 0.82 && r(D.truth.vPore, 6) === 0.5 && r(E.J.mode, 1) === 6.7 && r(E.J.volume, 2) === 0.54); }
  { const D = at('micro'); check('ana-micro', 'C = −139, maximum at 0.040, t-plot 0.225 cm³ g⁻¹ and 162 m² g⁻¹', `${D.B.C}, ${D.B.xPeak}, ${D.T.vMicro}, ${D.T.aExt}`, r(D.B.C) === -139 && r(D.B.xPeak, 3) === 0.04 && r(D.T.vMicro, 3) === 0.225 && r(D.T.aExt) === 162 && !D.B.criteria.positive); }
  { const D = at('rouquerol'), W = at('rouquerol', { bet: [0.005, 0.05] }), s = cs('rouquerol');
    check('ana-rouquerol', '0.005 to 0.04: all pass, C 1171, 756 m² g⁻¹, n_m 174 of which 150 fill the micropores; past 0.04 criterion 2 fails', `${D.B.C}, ${D.B.area}, ${D.B.nm}, ${s.vmic / STP_TO_LIQ}`, s.ranges.bet[0] === 0.005 && s.ranges.bet[1] === 0.04 && all(D.B.criteria) && r(D.B.C) === 1171 && r(D.B.area) === 756 && r(D.B.nm) === 174 && r(s.vmic / STP_TO_LIQ) === 150 && s.ext === 150 && !W.B.criteria.rising); }
  { const D = at('hierarchical'), E = at('hierarchical', { bet: [0.01, 0.08] }); check('ana-hierarchical', 't-plot 0.096 cm³ g⁻¹ and 279 against 302 m² g⁻¹; BJH 8.2 nm; BET fails, C < 0; 0.01 to 0.08 passes with 511', `${D.T.vMicro}, ${D.T.aExt}, ${D.truth.aOut}, ${D.J.mode}, ${D.B.C}, ${E.B.area}`, r(D.T.vMicro, 3) === 0.096 && r(D.T.aExt) === 279 && r(D.truth.aOut) === 302 && r(D.J.mode, 1) === 8.2 && D.B.C < 0 && all(E.B.criteria) && r(E.B.area) === 511); }
  { const D = at('halsey'), H = at('hierarchical'); check('ana-halsey', 'Halsey: 0.019 instead of 0.096 cm³ g⁻¹, 392 instead of 279 m² g⁻¹; BJH mode stays at 8.2 nm', `${D.T.vMicro}, ${D.T.aExt}, ${D.J.mode}`, r(D.T.vMicro, 3) === 0.019 && r(H.T.vMicro, 3) === 0.096 && r(D.T.aExt) === 392 && r(H.T.aExt) === 279 && r(D.J.mode, 1) === 8.2 && r(H.J.mode, 1) === 8.2); }
  { const D = at('macro'), s = cs('macro'); s.modes[2].w = 30; const E = anaSolve(s);
    check('ana-macro', 'BET 36, t-plot 35; top point 0.45 of 0.5 cm³ g⁻¹; BJH mode 61 nm; at 30 nm: 0.52 cm³ g⁻¹ and 27 nm', `${D.B.area}, ${D.T.aExt}, ${D.vTotal}, ${D.J.mode}, ${E.vTotal}, ${E.J.mode}`, r(D.B.area) === 36 && r(D.T.aExt) === 35 && r(D.vTotal, 2) === 0.45 && r(D.truth.vPore, 6) === 0.5 && r(D.J.mode) === 61 && r(E.vTotal, 2) === 0.52 && r(E.J.mode) === 27); }
  { const D = at('saturation'), E = at('saturation', { xTop: 0.995 }), s = cs('saturation');
    check('ana-saturation', '1.0 cm³ g⁻¹ at 40 nm, fills at 0.974; to 0.97: 0.42 cm³ g⁻¹ and 15 nm, BET 112; to 0.995: 1.01 and 36 nm', `${D.S.pops[0].fillsAt}, ${D.vTotal}, ${D.wMean}, ${D.B.area}, ${E.vTotal}, ${E.wMean}, ${E.B.area}`, s.xTop === 0.97 && s.modes[0].w === 40 && r(D.truth.vPore, 6) === 1 && r(D.S.pops[0].fillsAt, 3) === 0.974 && r(D.vTotal, 2) === 0.42 && r(D.wMean) === 15 && r(D.B.area) === 112 && r(E.B.area) === 112 && r(E.vTotal, 2) === 1.01 && r(E.wMean) === 36); }
  { const D = at('reporttop'), E = at('reporttop', { bjhTop: 1 }), s = cs('reporttop'), widest = X => Math.max(...X.J.classes.map(c => c.wHi));
    check('ana-reporttop', '6 and 25 nm, 0.3 and 0.4; from 0.90: widest class 19.5 nm, 0.42 cm³ g⁻¹, mean 6.1 nm, top point 0.74; from 1: 0.74 and 10.4 nm', `${widest(D)}, ${D.J.volume}, ${D.J.mean}, ${D.vTotal}, ${E.J.volume}, ${E.J.mean}`, s.bjhTop === 0.9 && s.modes[0].w === 6 && s.modes[0].V === 0.3 && s.modes[1].w === 25 && s.modes[1].V === 0.4 && D.bjhFrom <= 0.9 && r(widest(D), 1) === 19.5 && r(D.J.volume, 2) === 0.42 && r(D.J.mean, 1) === 6.1 && r(D.vTotal, 2) === 0.74 && r(E.J.volume, 2) === 0.74 && r(E.J.mean, 1) === 10.4); }
  { const D = at('langmuir'), L = D.fits.langmuir, s = cs('langmuir');
    check('ana-langmuir', '0.05 to 0.30: correlation 0.9955, 157 m² g⁻¹ on 100; BET 102', `${L.r}, ${L.area}, ${D.B.area}`, s.fit === 'langmuir' && s.ranges.langmuir.join() === '0.05,0.3' && r(L.r, 4) === 0.9955 && r(L.area) === 157 && D.truth.aOut === 100 && r(D.B.area) === 102); }
  { const D = at('langmuirmicro'), L = D.fits.langmuir, s = cs('langmuirmicro');
    check('ana-langmuirmicro', 'BET has no valid range; Langmuir correlation 0.9998, 878 m² g⁻¹, capacity 202 of which 150 fill the micropores; 150 m² g⁻¹ open', `${L.r}, ${L.area}, ${L.nm}`, !all(D.B.criteria) && r(L.r, 4) === 0.9998 && r(L.area) === 878 && r(L.nm) === 202 && r(s.vmic / STP_TO_LIQ) === 150 && s.ext === 150); }
  { const D = at('empirical'), F = D.fits.freundlich, T = D.fits.temkin, s = cs('empirical');
    check('ana-empirical', 'Freundlich m 4.35, n_m C 23.1, correlation 0.993; Temkin 0.042, A 0.78, correlation 0.985', `${F.m}, ${F.qc}, ${F.r}, ${T.qa}, ${T.A}, ${T.r}`, s.fit === 'freundlich' && r(F.m, 2) === 4.35 && r(F.qc, 1) === 23.1 && r(F.r, 3) === 0.993 && r(T.qa, 3) === 0.042 && r(T.A, 2) === 0.78 && r(T.r, 3) === 0.985); }
  { const clean = at('noise', { noise: 0 }), runs = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => at('noise', {}, seed)), dev = k => Math.max(...runs.map(D => Math.abs(k(D) / k(clean) - 1)));
    const rough = D => D.J.classes.slice(1).reduce((a, c, i) => a + Math.abs(c.dens - D.J.classes[i].dens), 0);
    check('ana-noise', '0.5 % noise: BET within 1 %, t-plot within 3 % over eight sets; the BJH distribution rougher', `${dev(D => D.B.area)}, ${dev(D => D.T.aExt)}, ${rough(runs[0]) / rough(clean)}`, cs('noise').noise === 0.005 && dev(D => D.B.area) < 0.01 && dev(D => D.T.aExt) < 0.03 && rough(runs[0]) > 1.2 * rough(clean)); }
  { const D = at('few'), full = at('open'), more = at('few', { npts: 20 }); check('ana-few', '12 points per branch: two in the BET range and two in the t-plot range, no area; BJH 10 steps, mode 7.5 instead of 8.2 nm, 0.54 cm³ g⁻¹; more points bring the areas back', `${D.P.des.x.length}, ${D.B.idx.length}, ${D.T.idx.length}, ${D.J.classes.length}, ${D.J.mode}, ${D.J.volume}`, D.P.des.x.length === 12 && full.P.des.x.length === 45 && D.B.idx.length === 2 && !D.B.ok && D.T.idx.length === 2 && !D.T.ok && D.J.classes.length === 10 && r(D.J.mode, 1) === 7.5 && r(full.J.mode, 1) === 8.2 && r(D.J.volume, 2) === 0.54 && more.B.ok && more.T.ok); } }

// N₂ Physisorption · How the Numbers Are Made
{ const cs = id => structuredClone(HOW_CASES.find(c => c.id === id).s), at = (id, change = {}) => howSolve({ ...cs(id), ...change }), r = (v, d = 0) => +v.toFixed(d);
  { const R = at('bet'), F = R.F, c = F.criteria; check('step-bet', 'seven points; slope 0.0164, intercept 0.000149; n_m 60.3, C 111, 263 m² g⁻¹; all four checks pass', `${F.idx.length}, ${F.s}, ${F.i}, ${F.nm}, ${F.C}, ${F.area}`, F.idx.length === 7 && r(F.s, 4) === 0.0164 && +F.i.toPrecision(3) === 0.000149 && r(F.nm, 1) === 60.3 && r(F.C) === 111 && r(F.area) === 263 && c.positive && c.rising && c.inside && c.agrees && R.steps.length === 6); }
  { const R = at('betpoint'), F = R.F, P = F.sp, W = at('betpoint', { surface: 'weak' }).F, e = 1 / (1 + (1 - P.x) / (F.C * P.x));
    check('step-betpoint', 'point at 0.308, 83.6 cm³ g⁻¹, n_m 57.9, 252 against 263 m² g⁻¹, 4 % low; C 111 predicts 0.980; weak surface: C below 1, a quarter', `${P.x}, ${P.n}, ${P.nm}, ${P.area}, ${F.area}, ${e}, ${W.C}, ${W.sp.area / W.area}`, r(P.x, 3) === 0.308 && r(P.n, 1) === 83.6 && r(P.nm, 1) === 57.9 && r(P.area) === 252 && r(F.area) === 263 && r(100 * (1 - P.area / F.area)) === 4 && r(F.C) === 111 && r(e, 3) === 0.98 && r(100 * (e - P.area / F.area)) === 2 && W.C < 1 && r(W.sp.area / W.area, 2) === 0.25 && cs('betpoint').step === 5); }
  { const R = at('betmicro'), F = R.F; check('step-betmicro', 'correlation 0.9995, intercept negative, C −139, 665 m² g⁻¹; maximum of n(1 − x) at 0.040', `${F.r}, ${F.i}, ${F.C}, ${F.area}, ${F.xPeak}`, r(F.r, 4) === 0.9995 && F.i < 0 && r(F.C) === -139 && r(F.area) === 665 && r(F.xPeak, 3) === 0.04 && cs('betmicro').step === 4); }
  { const R = at('langmuir'), F = R.F; check('step-langmuir', 'twelve points; slope 0.0277, intercept 1.05; capacity 36.1, 157 m² g⁻¹ on 100', `${F.idx.length}, ${F.s}, ${F.i}, ${F.nm}, ${F.area}`, F.idx.length === 12 && r(F.s, 4) === 0.0277 && r(F.i, 2) === 1.05 && r(F.nm, 1) === 36.1 && r(F.area) === 157 && R.truth.aOut === 100); }
  { const R = at('freundlich'), F = R.F; check('step-freundlich', 'twelve points; slope 0.230, intercept 1.36; m 4.35, 23.1 at 1 mmHg', `${F.idx.length}, ${F.s}, ${F.i}, ${F.m}, ${F.qc}`, F.idx.length === 12 && r(F.s, 3) === 0.23 && r(F.i, 2) === 1.36 && r(F.m, 2) === 4.35 && r(F.qc, 1) === 23.1); }
  { const R = at('tplot'), T = R.T; check('step-tplot', 'ten points; slope 180, intercept 62.2; 279 m² g⁻¹ and 0.096 cm³ g⁻¹', `${T.idx.length}, ${T.s}, ${T.i}, ${T.aExt}, ${T.vMicro}`, T.idx.length === 10 && r(T.s) === 180 && r(T.i, 1) === 62.2 && r(T.aExt) === 279 && r(T.vMicro, 3) === 0.096); }
  { const R = at('volume'); check('step-volume', 'at 0.995: 349 cm³ g⁻¹ gas, 0.539 liquid; BET 263; 8.2 nm', `${R.P.ads.x[R.top]}, ${R.P.ads.n[R.top]}, ${R.V}, ${R.B.area}, ${R.w}`, r(R.P.ads.x[R.top], 3) === 0.995 && r(R.P.ads.n[R.top]) === 349 && r(R.V, 3) === 0.539 && r(R.B.area) === 263 && r(R.w, 1) === 8.2 && r(R.truth.vPore, 6) === 0.5); }
  { const R = at('bjh'), c = R.c, top = R.J.classes.reduce((a, q, i) => (q.dens > R.J.classes[a].dens ? i : a), 0);
    check('step-bjh', 'class 13 of 42, x 0.751 to 0.731, 0.0772 leaves; 7.9 to 8.5 nm; 2.4 % film; 0.124 cm³ g⁻¹, the highest class', `${R.k}, ${R.J.classes.length}, ${c.x0}, ${c.x1}, ${c.dV}, ${c.wLo}, ${c.wHi}, ${c.thin / c.dV}, ${c.V}`, R.k === 12 && R.J.classes.length === 42 && r(c.x0, 3) === 0.751 && r(c.x1, 3) === 0.731 && r(c.dV, 4) === 0.0772 && r(c.wLo, 1) === 7.9 && r(c.wHi, 1) === 8.5 && r(100 * c.thin / c.dV, 1) === 2.4 && r(c.V, 3) === 0.124 && top === 12); }
  { const R = at('bjhcav'), c = R.c, S = R.S.pops[0].mode; check('step-bjhcav', '7 nm behind 3 nm necks; x 0.425 to 0.405, 0.271 leaves; 3.3 to 3.4 nm; 0.624 booked', `${c.x0}, ${c.x1}, ${c.dV}, ${c.wLo}, ${c.wHi}, ${c.V}`, S.w === 7 && S.neck === 3 && r(c.x0, 3) === 0.425 && r(c.x1, 3) === 0.405 && r(c.dV, 3) === 0.271 && r(c.wLo, 1) === 3.3 && r(c.wHi, 1) === 3.4 && r(c.V, 3) === 0.624); } }

// Generalized Complex Numbers · Three Number Systems
{ const cs = id => structuredClone(SYS_CASES.find(c => c.id === id).s), at = (id, change = {}) => sysSolve({ ...cs(id), ...change }), r3 = v => +v.toFixed(3), pair = z => z.map(r3).join(', ');
  { const R = at('complex'); check('sys-complex', 'product 5 + 5x; e^(xθ) at 0.707 + 0.707x on the unit circle at θ = π/4; a rotation', `${pair(R.zw)}; ${pair(R.u)}; ${R.normU}`, pair(R.zw) === '5, 5' && pair(R.u) === '0.707, 0.707' && Math.abs(R.normU - 1) < 1e-12 && R.kind === 'complex' && MOVE[R.kind] === 'a rotation'); }
  { const R = at('dual'); check('sys-dual', 'product 3 + 5x, 5 = 1 × (−1) + 2 × 3; e^(xθ) = 1 + 0.785x; a shear', `${pair(R.zw)}; ${pair(R.u)}`, pair(R.zw) === '3, 5' && R.terms.cross === 1 * -1 + 2 * 3 && pair(R.u) === '1, 0.785' && R.kind === 'dual' && MOVE[R.kind] === 'a shear'); }
  { const R = at('split'); check('sys-split', 'product 1 + 5x; e^(xθ) at 1.325 + 0.869x on a hyperbola; no inverse on a = ± b', `${pair(R.zw)}; ${pair(R.u)}; ${R.zero}`, pair(R.zw) === '1, 5' && pair(R.u) === '1.325, 0.869' && Math.abs(R.normU - 1) < 1e-12 && R.zero.join() === '1,-1'); }
  { const R = at('disguise'), s = cs('disguise'); check('sys-disguise', 'p = −1, q = 2: D = 0, dual; no inverse on a = −b; a little off the parabola: complex or split-complex', `${R.D}, ${R.kind}, ${R.zero}`, s.p === -1 && s.q === 2 && R.D === 0 && R.kind === 'dual' && R.zero.join() === '-1' && at('disguise', { p: -1.1 }).kind === 'complex' && at('disguise', { p: -0.9 }).kind === 'split'); }
  { const R = at('golden'); check('sys-golden', 'x² = x + 1: D = 5, split-complex; product 1 + 3x', `${R.D}, ${R.kind}, ${pair(R.zw)}`, R.D === 5 && R.kind === 'split' && pair(R.zw) === '1, 3' && R.terms.bd === -2); }
  { const R = at('zero'), D = at('zero', { p: 0, a: 0, b: 1, c: 0, d: 1 }); check('sys-zero', '(1 + x)(1 − x) = 0 with both norms 0 and no inverse; dual: x times x is 0', `${pair(R.zw)}, ${R.normZ}, ${R.normW}; ${pair(D.zw)}`, pair(R.zw) === '0, 0' && R.normZ === 0 && R.normW === 0 && R.inverse === null && pair(D.zw) === '0, 0'); } }

// Generalized Complex Numbers · A Derivative from One Evaluation
{ const cs = id => structuredClone(DER_CASES.find(c => c.id === id).s), at = (id, change = {}) => derSolve({ ...cs(id), ...change }, new Map()), e2 = v => v.toExponential(1), near = (v, said, tol = 0.25) => Math.abs(v / said - 1) <= tol;
  { const R = at('cubic'); check('der-cubic', 'slope 4.75; at 10⁻⁴ forward 9.5 × 10⁻⁵, central and complex 2.1 × 10⁻⁹; dual 4.75', `${R.D.exact}, ${R.E.forward}, ${R.E.central}, ${R.E.complex}, ${R.D.dual}`, R.D.exact === 4.75 && cs('cubic').lh === -4 && near(R.E.forward, 9.5e-5, 0.02) && near(R.E.central, 2.1e-9, 0.1) && near(R.E.complex, 2.1e-9, 0.1) && R.D.dual === 4.75); }
  { const R = at('large'), S = at('large', { lh: -2 }); check('der-large', 'at 0.1: forward 27 %, central 0.37 %, complex 0.39 %; dual exact; smaller step: all fall, forward more slowly', `${R.E.forward}, ${R.E.central}, ${R.E.complex}`, Math.round(100 * R.E.forward) === 27 && near(R.E.central, 0.0037, 0.03) && near(R.E.complex, 0.0039, 0.03) && R.E.dual < 1e-15 && S.E.forward < R.E.forward && S.E.central < R.E.central / 50 && S.E.forward > R.E.forward / 20); }
  { const R = at('cancel'), F = DN_FUNCTIONS.product, at8 = derErrors(F, F.x0, 1e-8), at16 = derErrors(F, F.x0, 1e-16);
    check('der-cancel', 'at 10⁻¹²: both differences about 10⁻⁴, worse than at 10⁻⁸; complex to rounding; at 10⁻¹⁶ a slope of zero', `${R.E.forward}, ${R.E.central}, ${at8.forward}, ${R.E.complex}, ${at16.forward}`, [R.E.forward, R.E.central].every(v => v > 1e-5 && v < 1e-3) && at8.forward < R.E.forward / 100 && at8.central < R.E.central / 100 && R.E.complex < 1e-15 && at16.forward === 1 && at16.central === 1); }
  { const R = at('martins'), far = at('martins', { lh: -300 }); check('der-martins', 'x = 1.5; at 10⁻²⁰ both differences 100 % off; complex 4.0534278938986, also at 10⁻³⁰⁰', `${R.E.forward}, ${R.D.complex}, ${far.D.complex}`, cs('martins').x === 1.5 && R.E.forward === 1 && R.E.central === 1 && R.D.complex.toPrecision(14) === '4.0534278938986' && far.D.complex.toPrecision(14) === '4.0534278938986'); }
  { const R = at('abs'), big = at('abs', { lh: -4 }); check('der-abs', 'slope 1.367; complex step 0.435, 68 % off at every step; dual exact', `${R.D.exact}, ${R.D.complex}, ${R.E.complex}, ${big.E.complex}`, R.D.exact.toFixed(3) === '1.367' && R.D.complex.toFixed(3) === '0.435' && Math.round(100 * R.E.complex) === 68 && Math.round(100 * big.E.complex) === 68 && R.E.dual < 1e-15); }
  { const R = at('absAnalytic'); check('der-absAnalytic', 'complex step exact again: 1.3668683913392', R.D.complex, R.D.complex.toPrecision(14) === '1.3668683913392' && R.E.complex < 1e-15); } }

// Generalized Complex Numbers · Arithmetic, Step by Step
{ const cs = id => structuredClone(STP_CASES.find(c => c.id === id).s), at = (id, change = {}) => stpSolve({ ...cs(id), ...change }), d = (R, k) => R.steps[k].out[1] / R.scale, f4 = v => v.toFixed(4);
  { const R = at('product'); check('stp-product', 'three steps; sine carries 0.3624; product 1.2 × 0.3624 + 1 × 0.9320 = 1.3669', `${R.steps.length}, ${d(R, 1)}, ${R.steps[1].out[0]}, ${R.carried}`, R.steps.length === 3 && f4(d(R, 1)) === '0.3624' && f4(R.steps[1].out[0]) === '0.9320' && f4(R.carried) === '1.3669' && R.steps[2].op === 'mul'); }
  { const R = at('cubic'); check('stp-cubic', 'four steps; power 6.75, multiple 2, difference 4.75', `${R.steps.length}, ${d(R, 1)}, ${d(R, 2)}, ${R.carried}`, R.steps.length === 4 && d(R, 1) === 6.75 && d(R, 2) === 2 && R.carried === 4.75); }
  { const R = at('nested'); check('stp-nested', 'five steps; sine passes on −0.4161; exp(sin 2) = 2.4826; result 0.5252', `${R.steps.length}, ${d(R, 1)}, ${R.steps[2].out[0]}, ${R.carried}`, R.steps.length === 5 && f4(d(R, 1)) === '-0.4161' && f4(R.steps[2].out[0]) === '2.4826' && Math.abs(d(R, 2) - d(R, 1) * R.steps[2].out[0]) < 1e-14 && f4(R.carried) === '0.5252'); }
  { const R = at('martins'); check('stp-martins', 'nine steps at 1.5; carries 4.0534', `${R.steps.length}, ${R.carried}`, R.steps.length === 9 && cs('martins').x === 1.5 && f4(R.carried) === '4.0534'); }
  { const R = at('complexstep'), N = at('nested'), big = at('complexstep', { lh: -1 });
    check('stp-complexstep', '2 + 10⁻²⁰ i: the same second part at every step, 0.5252 at the end; at h = 0.1 the result is 0.5232', `${R.carried}, ${big.carried}`, cs('complexstep').lh === -20 && R.steps.every((_, k) => Math.abs(d(R, k) - d(N, k)) < 1e-14) && f4(R.carried) === '0.5252' && f4(big.carried) === '0.5232'); } }

// Generalized Complex Numbers · Second Derivatives
{ const cs = id => structuredClone(SEC_CASES.find(c => c.id === id).s), at = (id, change = {}) => secSolve({ ...cs(id), ...change }), best = (R, k) => Math.min(...R.curve.map(q => q[k]).filter(Number.isFinite));
  { const R = at('curve'), S = at('curve', { lh: -5 }); check('sec-curve', 'second derivative −0.3937; at 10⁻⁴ central 9.0 × 10⁻⁸, complex 2.2 × 10⁻⁸; ten times smaller: both worse; hyper-dual exact, the slope twice', `${R.D.exact}, ${R.E.central}, ${R.E.complex}, ${S.E.central}, ${S.E.complex}`, R.D.exact.toFixed(4) === '-0.3937' && cs('curve').lh === -4 && near(R.E.central, 9.0e-8, 1e-9) && near(R.E.complex, 2.2e-8, 1e-9) && S.E.central > R.E.central && S.E.complex > R.E.complex && R.E.hyper < 1e-15 && R.D.parts[1] === R.D.parts[2]); }
  { const R = at('large'), S = at('large', { lh: -2 }); check('sec-large', 'at 0.1 both off by 0.32 %; a decade less in the step, two decades less in the error', `${R.E.central}, ${R.E.complex}, ${S.E.central}, ${S.E.complex}`, (100 * R.E.central).toFixed(2) === '0.32' && (100 * R.E.complex).toFixed(2) === '0.32' && near(R.E.central / S.E.central, 100, 2) && near(R.E.complex / S.E.complex, 100, 2)); }
  { const R = at('cancel'), four = at('cancel', { lh: -4 }), five = at('cancel', { lh: -5 }), three = at('cancel', { lh: -3 }); check('sec-cancel', 'at 10⁻⁸ the complex step returns zero, 100 %; central 176 %; best near 10⁻⁴, worse on both sides', `${R.D.complex}, ${R.E.complex}, ${R.E.central}`, R.D.complex === 0 && R.E.complex === 1 && Math.round(100 * R.E.central) === 176 && R.E.hyper < 1e-15 && four.E.complex < five.E.complex && four.E.complex < three.E.complex && four.E.central < five.E.central && four.E.central < three.E.central); }
  { const R = at('martins'); check('sec-martins', '9.4630736816 from the hyper-dual number; at 10⁻³ both off by 8.6 × 10⁻⁷; the complex step never past eight digits', `${R.D.hyper}, ${R.E.central}, ${R.E.complex}, ${best(R, 'complex')}`, R.D.hyper.toFixed(10) === '9.4630736816' && R.E.hyper < 1e-15 && cs('martins').lh === -3 && cs('martins').x === 1.5 && near(R.E.central, 8.6e-7, 1e-8) && near(R.E.complex, 8.6e-7, 1e-8) && best(R, 'complex') > 1e-8); }
  { const R = at('cross'), s = cs('cross'); check('sec-cross', 'x² y³ at (1.5, 2): 18, 24, 27, 36; slope along x 14.7 at y = 1.7 and 36.5 at y = 2.3', `${R.D.parts}, ${R.slices.map(q => `${q.y}: ${q.slope}`)}`, s.x === 1.5 && s.y === 2 && R.D.parts.join() === '18,24,27,36' && R.two && R.slices[0].y.toFixed(1) === '1.7' && R.slices[0].slope.toFixed(1) === '14.7' && R.slices[2].y.toFixed(1) === '2.3' && R.slices[2].slope.toFixed(1) === '36.5'); }
  { const R = at('wave'); check('sec-wave', 'mixed derivative −0.6984; at 10⁻⁸ the central difference returns −2.22, off by 218 %; no complex step', `${R.D.exact}, ${R.D.central}, ${R.E.central}, ${R.D.complex}`, R.D.exact.toFixed(4) === '-0.6984' && cs('wave').lh === -8 && R.D.central.toFixed(2) === '-2.22' && Math.round(100 * R.E.central) === 218 && R.D.complex === null && R.E.hyper < 1e-15); } }

// Generalized Complex Numbers · An Equation of State
{ const cs = id => structuredClone(EOS_CASES.find(c => c.id === id).s), at = (id, change = {}) => eosSolve({ ...cs(id), ...change }), bar = 1e5, cm3 = 1e6;
  { const R = at('gas'), s = cs('gas'); check('eos-gas', '300 K, 24 537 cm³ mol⁻¹: 1.0000 bar (FeOs: 100.00005 kPa); ∂p/∂T 3.43 mbar K⁻¹; hyper-dual and closed forms agree', `${R.v * cm3}, ${R.at.p}, ${R.at.pT}, ${R.off}`, s.T === 300 && Math.round(R.v * cm3) === 24537 && (R.at.p / bar).toFixed(4) === '1.0000' && near(R.at.p, 100000.05, 0.01) && (R.at.pT / 100).toFixed(2) === '3.43' && s.seed === 'TV' && R.off < 1e-12); }
  { const R = at('slope'), s = cs('slope'); check('eos-slope', '400 K above Tc 369.96 K; 316 cm³ mol⁻¹, 54.7 bar; κ_T 0.039 bar⁻¹, about twice the ideal 0.018', `${R.v * cm3}, ${R.at.p / bar}, ${R.at.kappaT * bar}, ${R.ideal.kappaT * bar}`, s.T === 400 && s.seed === 'vv' && Math.round(R.v * cm3) === 316 && (R.at.p / bar).toFixed(1) === '54.7' && (R.at.kappaT * bar).toFixed(3) === '0.039' && (R.ideal.kappaT * bar).toFixed(3) === '0.018' && near(R.at.kappaT / R.ideal.kappaT, 2, 0.2) && R.at.parts.vv[1] === R.at.parts.vv[2]); }
  { const R = at('critical'), s = cs('critical'); check('eos-critical', '380 K, 224 cm³ mol⁻¹: κ_T 0.094 bar⁻¹, T α = 25.8, stable', `${R.v * cm3}, ${R.at.kappaT * bar}, ${s.T * R.at.alpha}`, s.T === 380 && Math.round(R.v * cm3) === 224 && (R.at.kappaT * bar).toFixed(3) === '0.094' && (s.T * R.at.alpha).toFixed(1) === '25.8' && R.at.stable); }
  { const R = at('heat'), c = at('critical'); check('eos-heat', 'the same state, both units on T: residual c_v 4.8 J mol⁻¹ K⁻¹; one part is −S_res', `${R.at.cvRes}, ${R.at.parts.TT[1]}, ${R.at.sRes}`, cs('heat').seed === 'TT' && R.v === c.v && R.at.cvRes.toFixed(1) === '4.8' && R.at.parts.TT[1] === -R.at.sRes && R.at.parts.TT[1] === R.at.parts.TT[2]); }
  { const R = at('unstable'); check('eos-unstable', '300 K, 224 cm³ mol⁻¹: −9.7 bar, pressure rising with volume, negative compressibility, not stable', `${R.at.p / bar}, ${R.at.pv}, ${R.at.kappaT}`, Math.round(R.v * cm3) === 224 && (R.at.p / bar).toFixed(1) === '-9.7' && R.at.pv > 0 && R.at.kappaT < 0 && !R.at.stable && R.off < 1e-12); }
  { const R = at('inversion'), dense = at('inversion', { lv: 2 }); check('eos-inversion', '600 K, 316 cm³ mol⁻¹: T α − 1 = +0.75; sign changes at about 115 cm³ mol⁻¹, warming below', `${R.at.jt}, ${R.zero.map(z => 10 ** z)}, ${dense.at.jt}`, cs('inversion').T === 600 && cs('inversion').prop === 'jt' && Math.round(R.v * cm3) === 316 && R.at.jt.toFixed(2) === '0.75' && R.zero.length === 1 && near(10 ** R.zero[0], 115, 2) && dense.at.jt < 0); } }

// Lineshapes · The Shapes
{ const at = (id, change = {}) => lsShapeSolve({ ...structuredClone(LS_SHAPE_CASES.find(c => c.id === id).s), ...change }), pc = v => (100 * v).toFixed(1);
  { const R = at('gaussian'); check('ls-gaussian', 'at 2w 1.5 · 10⁻⁵ of its height; practically no area beyond', `${R.table.above}, ${R.table.tail2}`, R.table.above.toExponential(1) === '1.5e-5' && R.table.tail2 < 1e-5); }
  { const R = at('lorentzian'), G = at('gaussian'); check('ls-lorentzian', 'at 2w 5.9 % of its height, 3855 times the Gaussian; 15.6 % of the area beyond', `${R.table.above}, ${R.table.above / G.table.above}, ${R.table.tail2}`, pc(R.table.above) === '5.9' && Math.round(R.table.above / G.table.above) === 3855 && pc(R.table.tail2) === '15.6'); }
  { const R = at('pseudoVoigt'); check('ls-pseudoVoigt', 'height at area 1 from 0.939 (η 0) to 0.637 (η 1)', `${R.across[0].height}, ${R.across.at(-1).height}`, R.across[0].v === 0 && R.across.at(-1).v === 1 && R.across[0].height.toFixed(3) === '0.939' && R.across.at(-1).height.toFixed(3) === '0.637'); }
  { const R = at('pseudoVoigtArea'); check('ls-pseudoVoigtArea', 'at η = 1 the top is 0.637, a third lower than the Gaussian', `${R.across.at(-1).height}`, R.across.at(-1).height.toFixed(3) === '0.637' && Math.abs(1 - R.across.at(-1).height / R.across[0].height - 1 / 3) < 0.02); }
  { const L = lsLineOf('voigt', { logRatio: 0 }); check('ls-voigt', 'at equal widths 1.64 times as wide as either; ratio from 1/30 to 30', `${L.fwhm / 0.5}`, (L.fwhm / 0.5).toFixed(2) === '1.64' && Math.abs(10 ** -1.5 - 1 / 30) < 0.002); }
  { const R = at('product'); check('ls-product', 'GL(30): 0.003 % of the area beyond 2w', `${R.table.tail2}`, (100 * R.table.tail2).toFixed(3) === '0.003' && LS_SHAPE_CASES.find(c => c.id === 'product').s.m === 0.3); }
  { const R = at('emg'); check('ls-emg', 'τ = σ: the mean 0.10 w behind the maximum', `${R.centres.mean}`, R.centres.mean.toFixed(2) === '0.10'); }
  { const R = at('logNormal'); check('ls-logNormal', 's = 0.5: median 0.23 w, mean 0.36 w above the maximum', `${R.centres.median}, ${R.centres.mean}`, R.centres.median.toFixed(2) === '0.23' && R.centres.mean.toFixed(2) === '0.36'); }
  { const R = at('asymmetric'); check('ls-asymmetric', 'LA(1.53, 243): 3.0 % of the area beyond 2w', `${R.table.tail2}`, pc(R.table.tail2) === '3.0'); } }

// Lineshapes · When Lines Overlap
{ const at = (id, change = {}) => lsPairSolve({ ...structuredClone(LS_PAIR_CASES.find(c => c.id === id).s), ...change }), w = v => v.toFixed(3);
  { const R = at('gaussians'); check('ls-gaussians', 'one width apart: two maxima, dip 7 %; two maxima from 0.849 widths', `${R.now.maxima.length}, ${R.now.dip}, ${R.resolved.line}`, R.now.maxima.length === 2 && Math.round(100 * R.now.dip) === 7 && w(R.resolved.line) === '0.849'); }
  { const R = at('lorentzians'), G = at('gaussians'), far = at('lorentzians', { separation: 3 }); check('ls-lorentzians', 'two maxima from 0.577; deeper dip than the Gaussians; three widths apart 10 % beyond the valley', `${R.resolved.line}, ${R.now.dip}, ${far.farSide.a}`, w(R.resolved.line) === '0.577' && R.now.dip > G.now.dip && Math.round(100 * far.farSide.a) === 10); }
  { const R = at('shoulder'); check('ls-shoulder', 'one maximum; B shows its own from 1.27 widths; the second derivative has two dips', `${R.now.maxima.length}, ${R.resolved.line}, ${R.hidden.length}`, R.now.maxima.length === 1 && R.resolved.line.toFixed(2) === '1.27' && R.hidden.length === 2); }
  { const R = at('pulled'); check('ls-pulled', '1.2 apart, read off 1.14, 5 % too small', `${R.readSeparation}`, R.readSeparation.toFixed(2) === '1.14' && Math.round(100 * (1 - R.readSeparation / 1.2)) === 5); }
  { const R = at('tailing'); check('ls-tailing', 'drop line: first 87 %, second 126 %', `${R.splitNow.a}, ${R.splitNow.b}`, Math.round(100 * R.splitNow.a) === 87 && Math.round(100 * R.splitNow.b) === 126); }
  { const R = at('unequalWidth'), one = at('unequalWidth', { widthRatio: 1 }); check('ls-unequalWidth', 'two maxima, from 0.74 widths; at width ratio 1 from 1.20', `${R.now.maxima.length}, ${R.resolved.line}, ${one.resolved.line}`, R.now.maxima.length === 2 && R.resolved.line.toFixed(2) === '0.74' && one.resolved.line.toFixed(2) === '1.20'); } }

// Lineshapes · In Practice
{ const at = (id, change = {}) => lsPracticeSolve({ ...structuredClone(LS_PRACTICE_CASES.find(c => c.id === id).s), ...change }), pc = v => Math.round(100 * v), q = (R, k) => R.compare.find(c => c.key === k);
  { const R = at('tpr'), F = at('tpr', { fitKind: 'fraserSuzuki' }); check('ls-tpr', 'Gaussians: A −36 % area, B +20 %, ratio 2.82 for 1.50; Fraser-Suzuki A = 0.51 at the noise', `${q(R, 'a').errorArea}, ${q(R, 'b').errorArea}, ${R.reading.ratioFit}, ${F.eta}, ${F.fit.rms / F.noiseLevel}`, pc(q(R, 'a').errorArea) === -36 && pc(q(R, 'b').errorArea) === 20 && R.reading.ratioFit.toFixed(2) === '2.82' && R.reading.ratioTrue.toFixed(2) === '1.50' && F.eta.toFixed(2) === '0.51' && F.fit.rms / F.noiseLevel < 1.1 && R.fit.isConverged && F.fit.isConverged); }
  { const R = at('gc'); check('ls-gc', 'Gaussians: A area −14 %, B 30 % too wide and +22 % area; mean of A 0.015 min after its maximum', `${q(R, 'a').errorArea}, ${q(R, 'b').errorFwhm}, ${q(R, 'b').errorArea}, ${R.reading.retentionMean[0] - 3.3}`, pc(q(R, 'a').errorArea) === -14 && pc(q(R, 'b').errorFwhm) === 30 && pc(q(R, 'b').errorArea) === 22 && (R.reading.retentionMean[0] - 3.3).toFixed(3) === '0.015' && R.fit.isConverged); }
  { const R = at('ir'), P = at('ir', { fitKind: 'pseudoVoigt' }); check('ls-ir', 'Gaussians: areas −15 % and −10 %, ratio 0.71 for 0.67; pseudo-Voigt η 0.58 at the noise', `${q(R, 'a').errorArea}, ${q(R, 'b').errorArea}, ${R.reading.ratioFit}, ${P.eta}, ${P.fit.rms / P.noiseLevel}`, pc(q(R, 'a').errorArea) === -15 && pc(q(R, 'b').errorArea) === -10 && R.reading.ratioFit.toFixed(2) === '0.71' && R.reading.ratioTrue.toFixed(2) === '0.67' && P.eta.toFixed(2) === '0.58' && P.fit.rms / P.noiseLevel < 1.1); }
  { const R = at('xps'); check('ls-xps', 'GL(30): widths +8 % and +10 %, areas −7 % and −6 %, ratio 0.51', `${q(R, 'a').errorFwhm}, ${q(R, 'b').errorFwhm}, ${q(R, 'a').errorArea}, ${q(R, 'b').errorArea}, ${R.reading.ratioFit}`, pc(q(R, 'a').errorFwhm) === 8 && pc(q(R, 'b').errorFwhm) === 10 && pc(q(R, 'a').errorArea) === -7 && pc(q(R, 'b').errorArea) === -6 && R.reading.ratioFit.toFixed(2) === '0.51'); }
  { const R = at('xrd'), P = at('xrd', { fitKind: 'pseudoVoigt' }); check('ls-xrd', '10.2 nm true; Gaussian 0.90°, 12.5 % wide, 9.0 nm, area −17 %; pseudo-Voigt η 0.60, 10.2 nm', `${R.reading.scherrer.true}, ${q(R, 'a').fit.fwhm}, ${q(R, 'a').errorFwhm}, ${R.reading.scherrer.fit}, ${q(R, 'a').errorArea}, ${P.eta}, ${P.reading.scherrer.fit}`, R.reading.scherrer.true.toFixed(1) === '10.2' && q(R, 'a').fit.fwhm.toFixed(2) === '0.90' && (100 * q(R, 'a').errorFwhm).toFixed(1) === '12.5' && R.reading.scherrer.fit.toFixed(1) === '9.0' && pc(q(R, 'a').errorArea) === -17 && P.eta.toFixed(2) === '0.60' && P.reading.scherrer.fit.toFixed(1) === '10.2'); }
  { const R = at('particles'); check('ls-particles', 'mean 9.3 counted, 9.4 true, 8.7 from a Gaussian; bins of 0.75 nm', `${R.reading.meanCounted}, ${R.reading.meanTrue}, ${R.reading.meanFit}, ${R.step}`, R.reading.meanCounted.toFixed(1) === '9.3' && R.reading.meanTrue.toFixed(1) === '9.4' && R.reading.meanFit.toFixed(1) === '8.7' && R.step === 0.75); }
  { const R = at('pores'); check('ls-pores', 'Gaussians: narrow −17 %, broad +12 % of pore volume', `${q(R, 'a').errorArea}, ${q(R, 'b').errorArea}`, pc(q(R, 'a').errorArea) === -17 && pc(q(R, 'b').errorArea) === 12); } }

assert.equal(failed, 0, `${failed} statement(s) of the case texts no longer hold`);
console.log('claims: all case texts hold');
