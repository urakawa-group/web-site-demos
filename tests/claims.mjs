/**
 * What the case texts of MCR-ALS · Cases and MES-PSD · Cases and the input
 * texts of MES-PSD · Transformation say, checked against the engines. Every case is run as its page runs it (the model.js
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

const verbose = process.argv.includes('-v');
const caseS = id => structuredClone(CASES.find(c => c.id === id).s);
const run = (id, change = {}) => solve({ ...caseS(id), ...change });
/** How like the truth the resolved profile (what = 'c') or spectrum ('s') of every component is; the worst one. */
const worst = (D, what) => Math.min(...D.of.map((t, i) => (t ? congruence(what === 'c' ? D.fin.C[i] : D.fin.S[i], t[what]) : 0)));
const likeOf = (D, key, what) => { const i = D.of.findIndex(t => t?.sp.key === key); return i < 0 ? 0 : congruence(what === 'c' ? D.fin.C[i] : D.fin.S[i], D.of[i][what]); };
const atFloor = D => D.fin.lof / D.floor;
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
  check('three', 'and gains a little (lack of fit)', L.fin.lof, L.fin.lof < D.fin.lof); }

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

{ const D = run('shift'), four = run('shift', { n: 4 }), plain = run('three');
  check('shift', 'three components: further above the SVD level than without a shift', atFloor(D), atFloor(D) > atFloor(plain));
  check('shift', 'four components fit better', four.fin.lof, four.fin.lof < D.fin.lof); }

{ const D = run('few'), three = run('three');
  check('few', 'lack of fit several times the noise level (ratio to three components)', D.fin.lof / three.fin.lof, D.fin.lof / three.fin.lof > 3);
  check('few', 'content after a few rounds', D.rounds, D.rounds <= 8); }

{ const D = run('many'), three = run('three');
  check('many', 'hardly better than three components (ratio)', D.fin.lof / three.fin.lof, D.fin.lof / three.fin.lof > 0.95 && D.fin.lof <= three.fin.lof); }

{ const D = run('coevolve');
  check('coevolve', 'three components fit four species to the noise (ratio)', atFloor(D), atFloor(D) < 1.05); }

{ const D = run('parallel'), two = run('parallel', { n: 2 });
  check('parallel', 'stops after a few rounds', D.rounds, D.rounds <= 8);
  check('parallel', 'two components fit as well (ratio)', two.fin.lof / D.fin.lof, two.fin.lof / D.fin.lof < 1.05); }

{ const D = run('closure'), off = run('closure', { closure: false });
  check('closure', 'forced closure: several times what two components can reach', atFloor(D), atFloor(D) > 3);
  check('closure', 'off: the run recovers', atFloor(off), atFloor(off) < 1.1); }

{ const D = run('known'), a = run('known', { known: ['A'] });
  check('known', 'B known: lands on the truth (worst likeness of a spectrum)', worst(D, 's'), worst(D, 's') > 0.99);
  check('known', "A known instead: B's spectrum still wrong", likeOf(a, 'B', 's'), likeOf(a, 'B', 's') < 0.99); }

{ const D = run('windows'), off = run('windows', { windows: false });
  check('windows', 'the windows cost fit (ratio to windows off)', D.fin.lof / off.fin.lof, D.fin.lof / off.fin.lof > 1.02); }

{ const D = run('hard'), off = run('hard', { hard: false });
  const err = Math.max(...D.fin.ks.map((k, i) => Math.abs(k / D.trueK[i] - 1)));
  check('hard', 'rate constants close to the true ones (largest relative error)', err, err < 0.15);
  check('hard', "without the model B's profile is further off", likeOf(off, 'B', 'c'), likeOf(off, 'B', 'c') < likeOf(D, 'B', 'c')); }

{ const D = run('wrong'), off = run('wrong', { hard: false });
  check('wrong', 'lack of fit almost as without the model (ratio)', D.fin.lof / off.fin.lof, D.fin.lof / off.fin.lof < 1.05);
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
  check('static', 'A is the large band in the raw spectra (ratio of heights)', c.slot('A').band[2] / c.slot('B').band[2], c.slot('A').band[2] > 3 * c.slot('B').band[2]);
  check('static', 'PSD removes A and keeps B (ratio of amplitudes)', A.amp / B.amp, A.amp < 0.1 * B.amp);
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

assert.equal(failed, 0, `${failed} statement(s) of the case texts no longer hold`);
console.log('claims: all case texts hold');
