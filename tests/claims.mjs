/**
 * What the case texts of MCR-ALS · Cases say, checked against the engine.
 * Every case is run as the page runs it (mcr-als/cases/model.js) and the
 * statements of its text that are numbers in disguise ("at the noise level",
 * "several times", "changes nothing") are asserted. A failure names the case:
 * then either the engine changed or the text has to.
 *
 *   node tests/claims.mjs        (add -v for the numbers behind each check)
 */
import assert from 'node:assert/strict';
import { CASES, solve } from '../demos/spectroscopy/mcr-als/cases/model.js';
import { congruence } from '../demos/spectroscopy/mcr-als/als.js';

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

assert.equal(failed, 0, `${failed} statement(s) of the case texts no longer hold`);
console.log('claims: all case texts hold');
