/**
 * The engines behind the matrix demos, checked on what must always hold:
 * the linear algebra, the mock data, the mixing of the Ambiguity page, and
 * the four solvers of MCR-ALS with their constraints. No page and no
 * browser; run by hand after a change to an engine.
 *
 *   node tests/engines.mjs
 */
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { SITE } from '../assets/sitemap.js';
import { svd, sumSq, rng } from '../assets/linalg.js';
import { shapedLike } from '../assets/util.js';
import { build } from '../demos/spectroscopy/_matrix/mixture.js';
import { DATA_BASE, caseOf } from '../demos/spectroscopy/_matrix/data.js';
import { efa } from '../demos/spectroscopy/_matrix/efa.js';
import { rotate, relativeError as relErrTwo } from '../demos/spectroscopy/mcr-als/rotate.js';
import { run, lsC, lsS, relativeError, unimodalFit, chain, congruence, match } from '../demos/spectroscopy/mcr-als/als.js';
import { bandTest } from '../demos/spectroscopy/mcr-als/bands.js';
import { readFileSync } from 'node:fs';
import { poreAt, wallPotential, sphereShell, sphereBall, sphereNormal, cylinderMatrix } from '../demos/thermodynamics/pc-saft/pore.js';
import { K_B } from '../demos/thermodynamics/pc-saft/pcsaft.js';
import { saturation, critical, pressure, densityTP, residual, lnPhi, secondVirial, responses, helmholtz, bonding, SCHEMES, schemeName, pairedSites, N_A } from '../demos/thermodynamics/pc-saft/pcsaft.js';
import { interfaceAt } from '../demos/thermodynamics/pc-saft/dft.js';
import { pressureMix, lnPhiMix, densityMix, bubblePoint, pxy, tieLine, leverRule } from '../demos/thermodynamics/pc-saft/mixture.js';
import { FILMS, kelvin, widthAt, transition, lognormal, population, weakFilm, layerFilm, X_CAV, STP_TO_LIQ, AREA_PER_STP } from '../demos/characterisation/physisorption/sorption.js';
import { material, simulate, limited, LIMITS } from '../demos/characterisation/physisorption/material.js';
import { algebra, hyperdual, RELATIONS, kindOf, unitPoint } from '../demos/mathematics/dual-numbers/numbers.js';
import { solve as systemsSolve, unitOf } from '../demos/mathematics/dual-numbers/systems/model.js';
import { FUNCTIONS, FUNCTIONS2, derivatives, seconds, trace } from '../demos/mathematics/dual-numbers/functions.js';
import { PROPANE, parameters, properties as prProperties, closed as prClosed, residual as prResidual, R as R_GAS } from '../demos/mathematics/dual-numbers/eos.js';
import { bet as betFit, fit as lineFit, FITS, P0, RT, tPlot, bjh } from '../demos/characterisation/physisorption/methods.js';
import * as LS from '../assets/lineshapes.js';
import { KINDS as LS_KINDS, PARAM_DEFAULTS as LS_DEFAULTS, lineOf, curveOf, cdfOf, tailBeyond } from '../demos/mathematics/lineshapes/lines.js';
import { fitLeastSquares } from '../demos/mathematics/lineshapes/fit.js';
import { solve as practiceSolve, CASES as PRACTICE_CASES } from '../demos/mathematics/lineshapes/practice/model.js';

const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
const test = (name, fn) => { fn(); console.log(`ok   ${name}`); };
const st = (o = {}, f = {}) => caseOf({ ...structuredClone(DATA_BASE), noise: 0.004 }, o, f);
const floorOf = (X, n) => { const s = svd(X).s; return 100 * Math.sqrt(s.slice(n).reduce((a, x) => a + x * x, 0) / s.reduce((a, x) => a + x * x, 0)); };
const SOLVERS = ['clip', 'nnls', 'pg', 'minvol'];

test('svd: singular values fall and carry all of the data', () => {
  const X = build(st(), 1).X, s = svd(X).s;
  for (let i = 1; i < s.length; i++) assert.ok(s[i] <= s[i - 1] + 1e-12);
  close(s.reduce((a, x) => a + x * x, 0) / sumSq(X), 1, 1e-9, 'Σs² / ΣX²');
});

test('mock data: bilinear without noise and drift, the same for the same seed', () => {
  const B = build(st({ noise: 0 }), 1), keys = Object.keys(B.pure);
  const i = 7, j = 100, sum = keys.reduce((a, k) => a + B.prof[k][i] * B.pure[k][j], 0);
  close(B.X[i][j], sum, 1e-12, 'x = Σ c s');
  assert.deepEqual(build(st(), 3).X[5], build(st(), 3).X[5]);
  assert.notDeepEqual(build(st(), 3).X[5], build(st(), 4).X[5]);
});

test('efa: three species in three windows', () => {
  const s = st(), r = efa(build(s, 1).X, { n: 3, thr: 2, noise: s.noise });
  assert.equal(r.profiles.filter(Boolean).length, 3);
});

test('ambiguity: mixing by T leaves the fit untouched', () => {
  const s = st({ noise: 0 }, { C: { on: false } }), B = build(s, 1);
  const two = { cA: B.prof.A, cB: B.prof.B, sA: B.pure.A, sB: B.pure.B };
  close(relErrTwo(B.X, two), 0, 1e-9, 'the truth fits');
  close(relErrTwo(B.X, rotate(two, 0.3, -0.2, 1.7)), 0, 1e-9, 'the mixed answer fits as well');
});

test('least squares: the true spectra give back the true profiles, and the other way round', () => {
  const s = st({ noise: 0 }), B = build(s, 1), keys = ['A', 'B', 'C'];
  const C = lsC(B.X, keys.map(k => B.pure[k])), S = lsS(B.X, keys.map(k => B.prof[k]));
  keys.forEach((k, i) => { close(congruence(C[i], B.prof[k]), 1, 1e-9, `profile ${k}`); close(congruence(S[i], B.pure[k]), 1, 1e-9, `spectrum ${k}`); });
});

for (const solver of SOLVERS) test(`${solver}: never below the SVD level, nothing negative, spectra at a maximum of 1`, () => {
  const X = build(st(), 1).X, tr = run(X, { n: 3, init: 'data', seed: 1, solver, lambda: 0.01, iters: 60 }), fin = tr[tr.length - 1];
  assert.ok(fin.relErr >= floorOf(X, 3) - 1e-9, `residual error ${fin.relErr}`);
  close(fin.relErr, relativeError(X, fin.C, fin.S), 1e-9, 'the reported residual error is that of the answer');
  for (const v of [...fin.C, ...fin.S]) assert.ok(Math.min(...v) >= -1e-12);
  for (const sp of fin.S) close(Math.max(...sp), 1, 1e-9, 'maximum of a spectrum');
});

test('nnls: the residual error never rises from round to round', () => {
  const X = build(st(), 1).X, relErrs = run(X, { n: 3, init: 'data', seed: 1, solver: 'nnls', norm: false, iters: 40 }).filter(t => t.kind === 'conS').map(t => t.relErr);
  for (let i = 1; i < relErrs.length; i++) assert.ok(relErrs[i] <= relErrs[i - 1] + 1e-9, `round ${i}: ${relErrs[i - 1]} to ${relErrs[i]}`);
});

test('stop: by the tolerance before the most rounds, by the most rounds without one', () => {
  const X = build(st(), 1).X;
  const a = run(X, { n: 3, init: 'data', seed: 1, iters: 200, tol: 0.1 }), b = run(X, { n: 3, init: 'data', seed: 1, iters: 12 });
  assert.equal(a.stopped, 'tol'); assert.ok(a.rounds < 200);
  assert.equal(b.stopped, 'max'); assert.equal(b.rounds, 12);
});

test('random guess: the same seed gives the same run', () => {
  const X = build(st(), 1).X, o = { n: 3, init: 'random', iters: 10 };
  assert.equal(run(X, { ...o, seed: 2 }).at(-1).relErr, run(X, { ...o, seed: 2 }).at(-1).relErr);
  assert.notEqual(run(X, { ...o, seed: 2 }).at(-1).relErr, run(X, { ...o, seed: 3 }).at(-1).relErr);
});

test('closure: the concentrations of every spectrum add up to 1', () => {
  const C = run(build(st(), 1).X, { n: 3, init: 'data', seed: 1, closure: true, iters: 30 }).at(-1).C;
  for (let i = 0; i < C[0].length; i++) close(C.reduce((a, c) => a + c[i], 0), 1, 1e-9, `spectrum ${i}`);
});

test('unimodality: one maximum, and a curve that has one is left alone', () => {
  const y = [0, 2, 1, 3, 5, 4, 4.5, 2, 0], u = unimodalFit(y), top = u.indexOf(Math.max(...u));
  for (let i = 1; i <= top; i++) assert.ok(u[i] >= u[i - 1] - 1e-12);
  for (let i = top + 1; i < u.length; i++) assert.ok(u[i] <= u[i - 1] + 1e-12);
  const ok = [0, 1, 3, 2, 1];
  unimodalFit(ok).forEach((v, i) => close(v, ok[i], 1e-12, 'unchanged'));
});

test('kinetic model: mass is kept and the first species decays as exp(−k t)', () => {
  const ts = [0, 5, 20, 60], c = chain([0.08, 0.04], 3, ts);
  ts.forEach((t, i) => { close(c[0][i] + c[1][i] + c[2][i], 1, 1e-6, 'sum'); close(c[0][i], Math.exp(-0.08 * t), 1e-6, 'c₁'); });
});

test('band test: one band is one shape, two fixed bands a line, a band that moves a bent path', () => {
  // 40 spectra of 81 points, noise 0.001; the "resolved spectrum" that marks the region is the sum of what is there
  const g = rng(3), xs = Array.from({ length: 81 }, (_, j) => j), band = (c, w) => xs.map(x => Math.exp(-0.5 * ((x - c) / w) ** 2));
  const noisy = rows => rows.map(r => r.map(v => v + 0.001 * g()));
  const one = noisy(Array.from({ length: 40 }, (_, i) => band(40, 8).map(v => v * (0.3 + 0.7 * i / 39))));
  const two = noisy(Array.from({ length: 40 }, (_, i) => band(36, 8).map((v, j) => v * (1 - i / 39) + band(44, 8)[j] * i / 39)));
  const moving = noisy(Array.from({ length: 40 }, (_, i) => band(30 + 20 * i / 39, 8)));
  const where = band(40, 14), of = X => bandTest(X, [where], 0.001)[0];
  assert.ok(of(one).s[0] < 2 * of(one).level && !of(one).moves);
  assert.ok(of(two).s[0] > 2 * of(two).level && !of(two).moves);
  assert.ok(of(moving).moves);
});
test('likeness: 1 for the same shape at any scale, and components find their species', () => {
  const a = [1, 2, 3], b = [3, 1, 0];
  close(congruence(a, a.map(x => 5 * x)), 1, 1e-12, 'scale');
  assert.deepEqual(match([b, a], [a, b]), [1, 0]);
});

test('data from an address: numbers, switches and plain names get in, nothing else', () => {
  const base = { q: 60, on: true, name: 'A', list: [{ c: 1, label: 'A' }] };
  const got = shapedLike(base, { q: '99', on: 'yes', name: '<img src=x onerror=alert(1)>', list: [{ c: 7, label: 'B', more: 1 }, { c: 2 }], extra: 1 });
  assert.deepEqual(got, { q: 60, on: true, name: 'img src=x onerror=alert(1)', list: [{ c: 7, label: 'B' }] });
  assert.deepEqual(shapedLike(DATA_BASE, DATA_BASE), DATA_BASE);
});

test('PC-SAFT: critical point, saturation and pressure match FeOs', () => {
  // reference values in tests/pcsaft-feos.json; the quadrupole and the dipole use the papers' k (1.380658e-23, 1.3807e-23), FeOs a newer one
  const { fluids } = JSON.parse(readFileSync(new URL('./pcsaft-feos.json', import.meta.url), 'utf8'));
  const toA3 = molm3 => molm3 * N_A * 1e-30;
  for (const [name, r] of Object.entries(fluids)) {
    const [m, sigma, eps, kappa, epsAB, Q, mu] = r.par, sub = { m, sigma, eps, kappa, epsAB, Q, mu, scheme: r.scheme }, tol = Q || mu ? 1e-4 : 1e-5;
    const c = critical(sub);
    close(c.T / r.Tc, 1, tol, `${name} Tc`); close(c.p / r.pc, 1, tol, `${name} pc`); if (r.rhoc) close(c.rho / toA3(r.rhoc), 1, 1e-3, `${name} ρc`);
    for (const [T, p, rv, rl] of r.sat) {
      const s = saturation(sub, T);
      close(s.p / p, 1, tol, `${name} psat ${T}`); close(s.rhoV / toA3(rv), 1, tol, `${name} ρV`); close(s.rhoL / toA3(rl), 1, tol, `${name} ρL`);
    }
    if (!r.state) continue;
    const [T, rho, p] = r.state;
    close(pressure(sub, T, toA3(rho)) / p, 1, tol, `${name} p(T, ρ)`);
  }
});

test('PC-SAFT association: any number of donor, acceptor and like-bonding sites matches FeOs and Huang and Radosz', () => {
  const { sites } = JSON.parse(readFileSync(new URL('./pcsaft-feos.json', import.meta.url), 'utf8'));
  const toA3 = molm3 => molm3 * N_A * 1e-30;
  for (const [name, d, a, s, T, rho, aRef, pRef] of sites.rows) {
    const [m, sigma, eps, kappa, epsAB] = sites.par[name], sub = { m, sigma, eps, kappa, epsAB, sites: { d, a, s } };
    close(helmholtz(sub, T, toA3(rho)).res / aRef, 1, 1e-8, `${name} ${d} ${a} ${s} ã`);
    close(pressure(sub, T, toA3(rho)) / pRef, 1, 1e-4, `${name} ${d} ${a} ${s} p`);
  }
  // the monomer fractions of Huang and Radosz 1990, Table VII, written as they print them
  const root = Math.sqrt, HR = {
    '1A': q => (-1 + root(1 + 4 * q)) / (2 * q), '2A': q => (-1 + root(1 + 8 * q)) / (4 * q), '3A': q => (-1 + root(1 + 12 * q)) / (6 * q), '4A': q => (-1 + root(1 + 16 * q)) / (8 * q),
    '2B': q => (-1 + root(1 + 4 * q)) / (2 * q), '4C': q => (-1 + root(1 + 8 * q)) / (4 * q),
    '3B': q => (-(1 - q) + root((1 + q) ** 2 + 4 * q)) / (4 * q), '4B': q => (-(1 - 2 * q) + root((1 + 2 * q) ** 2 + 4 * q)) / (6 * q),
  };
  for (const [type, X] of Object.entries(HR)) for (const q of [0.01, 0.7, 30]) {
    const t = SCHEMES[type], B = bonding(t, q), many = t.s ? B.X.s : t.d > t.a ? B.X.d : B.X.a, few = t.d > t.a ? B.X.a : B.X.d;
    close(many, X(q), 1e-12, `${type} X at ρΔ ${q}`);
    // 3B: X of the single site is 2 X − 1; 4B: 3 X − 2
    if (type === '3B') close(few, 2 * X(q) - 1, 1e-12, '3B, the single site');
    if (type === '4B') close(few, 3 * X(q) - 2, 1e-12, '4B, the single site');
    assert.equal(schemeName(t), type);
  }
  // the sites the mixture and the density functional cannot take are refused, not taken as 2B
  assert.throws(() => pairedSites({ scheme: '3B' }));
  assert.equal(pairedSites({ scheme: '4C' }), 2);
});

test('PC-SAFT: density from T and p picks the stable root; residual enthalpy and entropy match FeOs', () => {
  const { states } = JSON.parse(readFileSync(new URL('./pcsaft-feos.json', import.meta.url), 'utf8'));
  const toA3 = molm3 => molm3 * N_A * 1e-30, R = 8.314462618;
  for (const r of states.rows) {
    const [m, sigma, eps, kappa, epsAB, Q, mu] = r.par, sub = { m, sigma, eps, kappa, epsAB, Q, mu }, what = `${m}/${r.T} K/${r.p / 1e5} bar/${r.init}`;
    const d = densityTP(sub, r.T, r.p), rho = toA3(r.rho);
    // the root FeOs started on is one of ours, and of the two the stable one has the lower ln φ
    const near = [d.rho, ...d.roots.map(e => 6 / Math.PI * e / (m * (sigma * (1 - 0.12 * Math.exp(-3 * eps / r.T))) ** 3))].reduce((a, b) => (Math.abs(b - rho) < Math.abs(a - rho) ? b : a));
    close(near / rho, 1, 1e-4, `${what} ρ`);
    assert.ok(lnPhi(sub, r.T, d.rho) <= lnPhi(sub, r.T, near) + 1e-9, `${what}: the stable root`);
    const res = residual(sub, r.T, near);
    close(res.h * R * r.T / r.h, 1, 1e-4, `${what} h`);
    close((res.s - Math.log(res.Z)) * R / r.s, 1, 1e-4, `${what} s`);
  }
});

test('PC-SAFT: compressibility, thermal expansion and second virial coefficient match FeOs', () => {
  const { responses: R } = JSON.parse(readFileSync(new URL('./pcsaft-feos.json', import.meta.url), 'utf8'));
  const [m, sigma, eps, kappa, epsAB, Q] = R.par, sub = { m, sigma, eps, kappa, epsAB, Q };
  for (const [T, p, rho, kT, aP, B] of R.rows) {
    const r = responses(sub, T, rho * N_A * 1e-30);
    close(r.kappaT / kT, 1, 1e-4, `κT ${T} K`); close(r.alphaP / aP, 1, 1e-4, `αp ${T} K`);
    close(secondVirial(sub, T) * N_A * 1e-30 / B, 1, 1e-4, `B ${T} K`);
  }
});


test('PC-SAFT mixtures: pressure, fugacity coefficients and bubble points match FeOs', () => {
  // CO₂ + methanol (quadrupole with association, k_ij 0 and 0.05), methanol + water (cross-association, 2B with 2B and with 4C), CO₂ + N₂ (two quadrupoles)
  const { binaries } = JSON.parse(readFileSync(new URL('./pcsaft-feos.json', import.meta.url), 'utf8'));
  const sub = (p, scheme = '2B') => ({ m: p[0], sigma: p[1], eps: p[2], kappa: p[3], epsAB: p[4], Q: p[5], mu: p[6], scheme }), n = r => r * N_A * 1e-30;
  for (const r of binaries.rows) {
    const c = [sub(r.pa), sub(r.pb, r.sb)], k = [[0, r.kij], [r.kij, 0]], name = `${r.a} + ${r.b} at ${r.T} K, k_ij ${r.kij}`;
    for (const s of r.states) {
      close(pressureMix(c, s.x, r.T, n(s.rho), k) / s.p, 1, 2e-5, `${name}: p`);
      lnPhiMix(c, s.x, r.T, n(s.rho), k).forEach((v, i) => close(v, s.lnphi[i], 2e-5, `${name}: ln φ${i + 1}`));
    }
    for (const b of r.bubble) {
      const g = bubblePoint(c, [b.x, 1 - b.x], r.T, k, { p: b.p * 1.2, y: [b.y, 1 - b.y] });
      assert.ok(g, `${name}: bubble point at x ${b.x}`);
      close(g.p / b.p, 1, 3e-5, `${name}: bubble p at x ${b.x}`);
      close(g.y[0], b.y, 1e-5, `${name}: y at x ${b.x}`);
      if (b.rhoL) close(g.rhoL / n(b.rhoL), 1, 1e-5, `${name}: ρL at x ${b.x}`);
    }
  }
  for (const t of binaries.ties) {
    const c = [sub(t.pa), sub(t.pb)], k = [[0, 0], [0, 0]], name = `${t.a} + ${t.b} at ${t.T} K, ${t.p / 1e5} bar`;
    const tie = tieLine(c, t.T, t.p, k, pxy(c, t.T, k));
    assert.ok(tie, `${name}: tie line`);
    close(tie.x, t.x, 1e-5, `${name}: x`); close(tie.y, t.y, 1e-5, `${name}: y`); close(leverRule(t.z[0], tie), t.beta, 1e-5, `${name}: β`);
    const rho = densityMix(c, t.hp.x, t.T, t.hp.p, k), lp = lnPhiMix(c, t.hp.x, t.T, rho, k);
    close(rho / n(t.hp.rho), 1, 1e-5, `${name}: ρ at 200 bar`);
    lp.forEach((v, i) => close(v, t.hp.lnphi[i], 2e-5, `${name}: ln φ${i + 1} at 200 bar`));
  }
});

test('PC-SAFT mixtures: CO₂ with H₂ and Ar match the published bubble points of Raju et al.', () => {
  // their SI data files, computed with FeOs at their fitted k_ij: CO₂ + H₂ at 250 and 273.1 K, CO₂ + Ar at 273.26 K
  const { raju } = JSON.parse(readFileSync(new URL('./pcsaft-feos.json', import.meta.url), 'utf8'));
  const sub = p => ({ m: p[0], sigma: p[1], eps: p[2], kappa: p[3], epsAB: p[4], Q: p[5], mu: p[6] });
  for (const r of raju.rows) {
    const c = [sub(r.pa), sub(r.pb)], k = [[0, r.kij], [r.kij, 0]], name = `${r.a} + ${r.b} at ${r.T} K, k_ij ${r.kij}`;
    for (const b of r.bubble) {
      const g = bubblePoint(c, [b.x, 1 - b.x], r.T, k, { p: b.p * 1.2, y: [b.y, 1 - b.y] });
      assert.ok(g, `${name}: bubble point at x ${b.x}`);
      close(g.p / b.p, 1, 1e-4, `${name}: bubble p at x ${b.x}`);
      close(g.y[0], b.y, 1e-4, `${name}: y at x ${b.x}`);
    }
  }
});

test('PC-SAFT interfaces: the surface tension from the density functional matches FeOs', () => {
  // argon, CO₂ with and without its quadrupole, N₂, acetone (dipole), methanol and water (2B and 4C, Yu and Wu association)
  const { interfaces } = JSON.parse(readFileSync(new URL('./pcsaft-feos.json', import.meta.url), 'utf8'));
  for (const r of interfaces.rows) {
    const I = interfaceAt({ m: r.m, sigma: r.sigma, eps: r.eps, Q: r.Q ?? 0, mu: r.mu ?? 0, kappa: r.kappa ?? 0, epsAB: r.epsAB ?? 0, scheme: r.scheme }, r.T);
    close(I.gamma / r.gamma, 1, 2e-4, `${r.name} at ${r.T} K: γ`);
  }
});

test('PC-SAFT in a pore: kernels, wall potentials and profiles; a slit matches FeOs', () => {
  // the curved kernels on profiles whose averages are known: level, and ρ = r²
  const n = 120, dr = 0.1, R = 1.7, V = 4 / 3 * Math.PI * R ** 3, A = 4 * Math.PI * R * R;
  const row = (M, i, f) => { let s = 0; for (let j = 0; j < n; j++) s += M[i * n + j] * f((j + 0.5) * dr); return s; };
  const sq = x => x * x, one = () => 1;
  const S = { shell: sphereShell(n, dr, R), ball: sphereBall(n, dr, R), normal: sphereNormal(n, dr, R) };
  const Cy = { shell: cylinderMatrix(n, dr, R, 'shell'), ball: cylinderMatrix(n, dr, R, 'ball'), normal: cylinderMatrix(n, dr, R, 'normal') };
  for (const i of [0, 5, 30, 60]) {
    const r = (i + 0.5) * dr;
    for (const [name, K] of [['sphere', S], ['cylinder', Cy]]) {
      close(row(K.shell, i, one) / A, 1, 1e-9, `${name}: a level density over the shell`);
      close(row(K.ball, i, one) / V, 1, 1e-9, `${name}: a level density over the ball`);
      close(row(K.normal, i, one), 0, 1e-9, `${name}: a level density has no normal part`);
    }
    // ρ = r²: over the ball V (r² + 3R²/5) in a sphere and V (r² + 2R²/5) in a cylinder; the normal part is −2 r V in both
    close(row(S.ball, i, sq) / (V * (r * r + 0.6 * R * R)), 1, 1e-3, 'sphere: r² over the ball');
    close(row(S.shell, i, sq) / (A * (r * r + R * R)), 1, 2e-3, 'sphere: r² over the shell');
    close(row(Cy.ball, i, sq) / (V * (r * r + 0.4 * R * R)), 1, 3e-3, 'cylinder: r² over the ball');
    close(row(Cy.shell, i, sq) / (A * (r * r + 2 / 3 * R * R)), 1, 3e-3, 'cylinder: r² over the shell');
    if (i >= 30) { close(row(S.normal, i, sq) / (-2 * r * V), 1, 2e-3, 'sphere: the normal part of r²'); close(row(Cy.normal, i, sq) / (-2 * r * V), 1, 2e-3, 'cylinder: the normal part of r²'); }
  }
  // reference values in tests/pore-feos.json: every wall potential in every geometry, then the profiles
  const ref = JSON.parse(readFileSync(new URL('./pore-feos.json', import.meta.url), 'utf8'));
  const at = (xs, ys, x) => { let i = 0; while (i < xs.length - 2 && xs[i + 1] < x) i++; return ys[i] + (ys[i + 1] - ys[i]) * (x - xs[i]) / (xs[i + 1] - xs[i]); };
  for (const c of ref.cases) {
    const [m, sigma, eps] = c.par, sub = { m, sigma, eps }, pore = { geo: c.geo, size: c.size, wall: { kind: c.pot, ...ref.wall } }, name = `${c.fluid}, ${c.geo}, ${c.pot}, ${(c.p / 1e5).toFixed(2)} bar`;
    c.r.forEach((r, k) => { if (c.V[k] < 30) close(wallPotential(c.geo, c.size, pore.wall, sub, r) / c.T, c.V[k], 2e-4 * (1 + Math.abs(c.V[k])), `${name}: V at ${r}`); });
    // FeOs holds half of a slit; its curved grids end at the wall, where the two codes part for a strongly
    // adsorbing wall (up to 15 % in the amount), so a curved pore is compared for the hard wall only
    const soft = c.pot !== 'hard';
    if (c.geo !== 'slit' && soft) continue;
    const P = poreAt(sub, c.T, c.p, pore), half = c.geo === 'slit' ? 2 : 1;
    assert.ok(P.converged, `${name}: converged`);
    const tol = c.geo === 'slit' && soft ? 5e-4 : 1.2e-2;   // a hard wall sits on a grid point: 0.1 Å here, another grid in FeOs
    close(P.amount / N_A / c.moles / half, 1, tol, `${name}: amount`);
    close(P.omega * K_B * c.T / c.omega / half, 1, tol, `${name}: grand potential`);
    if (c.geo === 'slit' && soft) { const top = Math.max(...c.rho); c.r.forEach((r, k) => close(at(Array.from(P.x), Array.from(P.rho), r) / (N_A * 1e-30) / top, c.rho[k] / top, 5e-2, `${name}: ρ at ${r}`)); }
  }
  // a state is a stationary point of the grand potential in every geometry: dΩ/d ln ρ vanishes at each point
  { const sub = { m: 2.0729, sigma: 2.7852, eps: 169.21 }, wall = { kind: 'lj93', ...ref.wall };
    for (const geo of ['slit', 'cylinder', 'sphere']) {
      const pore = { geo, size: geo === 'slit' ? 30 : 15, wall }, P = poreAt(sub, 250, 365500, pore), h = 1e-4;
      const om = x => poreAt(sub, 250, 365500, pore, { start: x, maxIter: 1 }).omega;
      for (const f of [0.3, 0.8, 0.95]) {
        const k = Math.floor(f * P.lnRho.length), a = Float64Array.from(P.lnRho), b = Float64Array.from(P.lnRho);
        a[k] += h; b[k] -= h;
        const w = geo === 'slit' ? 0.1 : geo === 'cylinder' ? 2 * Math.PI * P.x[k] * 0.1 : 4 * Math.PI * P.x[k] ** 2 * 0.1;
        close((om(a) - om(b)) / (2 * h) / (w * P.rho[k]), 0, 1e-6, `${geo}: stationary at point ${k}`);
      }
    } }
});

test('physisorption: films, the Kelvin radius and where a cylinder fills and empties', () => {
  close(FILMS.hj(0.42), 0.5836, 1e-4, 'Harkins-Jura film at 0.42 / nm');
  close(FILMS.halsey(Math.exp(-5)), 0.354, 1e-12, 'Halsey: one layer where ln(1/x) = 5');
  close(kelvin(Math.exp(-1)), 0.953, 1e-12, 'Kelvin radius at ln(1/x) = 1');
  close(kelvin(0.5, 1), kelvin(0.5) / 2, 1e-12, 'cylindrical meniscus: half the radius');
  close(AREA_PER_STP, 4.3526, 1e-4, 'm² per cm³ STP');
  for (const w of [3, 8, 30, 100]) for (const n of [1, 2]) close(widthAt(transition(w / 2, n), n), w, 1e-6, `a ${w} nm cylinder, n = ${n}`);
  assert.ok(transition(4, 1) > transition(4, 2), 'an open cylinder fills above where it empties');
  const cls = lognormal(8, 0.12, 0.5);
  close(cls.v.reduce((a, b) => a + b, 0), 0.5, 1e-12, 'the classes hold the pore volume');
  // bodies behind necks: with a distribution of necks every body class comes with every neck class, and none
  // empties above its own pressure; behind necks below 5 nm all empty at the cavitation pressure or below
  const q = { w: 12, s: 0.06, V: 0.5, shape: 'necks', neck: 7.5, ns: 0.15 }, P = population(q);
  assert.equal(P.w.length, 1600); close(P.v.reduce((a, b) => a + b, 0), 0.5, 1e-9, 'bodies times necks hold the pore volume');
  assert.ok(P.des.every((x, k) => x <= transition(P.w[k] / 2) + 1e-12), 'no body empties above its own pressure');
  assert.ok(population({ ...q, neck: 3, ns: 0 }).des.every(x => x <= X_CAV), 'narrow necks: cavitation');
  close(weakFilm(1)(0.5), 0.354, 1e-12, 'a BET film with C = 1 at 0.5: one layer'); close(layerFilm(0.99) / 0.354, 5, 1e-2, 'five layers at the end');
});

test('physisorption: the analyses give back a solid they describe exactly', () => {
  // a film on an open surface and nothing else: the t-plot with the same thickness curve returns the area
  const flat = simulate(material({ ext: 80 }, { A: { on: false } })), F = flat.points.ads, T = tPlot(F.x, F.n, 0.35, 0.5);
  close(T.aExt, 80, 1e-6, 't-plot area'); close(T.vMicro, 0, 1e-9, 't-plot intercept');
  // a BET isotherm: the fit returns its n_m and C
  const x = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3], nm = 20, Cb = 120, B = betFit(x, x.map(v => nm * Cb * v / ((1 - v) * (1 - v + Cb * v))), 0.05, 0.3);
  close(B.nm, nm, 1e-9, 'n_m'); close(B.C, Cb, 1e-6, 'C'); close(B.area, nm * AREA_PER_STP, 1e-6, 'area');
  // each isotherm equation gives back the constants of an isotherm that follows it, and maps X back to x
  const p = x.map(v => v * P0), same = (kind, n, want) => { const F = lineFit(kind, x, n, 0, 1); for (const [k, v] of Object.entries(want)) close(F[k], v, 1e-6 * Math.abs(v), `${kind}: ${k}`); close(F.r, 1, 1e-9, `${kind}: a line`); x.forEach(v => close(FITS[kind].x(FITS[kind].X(v)), v, 1e-12, `${kind}: x of X`)); x.forEach((v, k) => close(FITS[kind].curve(v, F), n[k], 1e-6 * n[k], `${kind}: curve`)); };
  same('langmuir', p.map(q => 50 * 0.01 * q / (1 + 0.01 * q)), { nm: 50, b: 0.01, area: 50 * AREA_PER_STP });
  same('freundlich', p.map(q => 3 * q ** (1 / 2.5)), { qc: 3, m: 2.5 });
  same('temkin', p.map(q => RT / 0.02 * Math.log(2 * q)), { qa: 0.02, A: 2 });
  // the numbers of a TriStar report (2026-N-211, Langmuir): slope and intercept give its Qm, b and area
  { const o = FITS.langmuir.of({ s: 0.019698803285294674, i: 1.7260670698405205 }); close(o.nm, 50.7645, 1e-4, 'Qm'); close(o.b, 0.011413, 1e-6, 'b'); close(o.area, 220.9565, 2e-3, 'Langmuir area'); }
  // a material from outside is held inside its limits, under its own keys
  { const m = limited(material({ ext: -5, vmic: 9 }, { A: { w: 0, s: 0, V: -1, shape: 'x', key: 'ads' } }));
    assert.deepEqual([m.ext, m.vmic, m.modes[0].w, m.modes[0].s, m.modes[0].V, m.modes[0].shape, m.modes[0].key], [0, LIMITS.vmic[1], LIMITS.w[0], LIMITS.s[0], LIMITS.V[0], 'open', 'A']);
    assert.ok(simulate(m).ads.every(Number.isFinite), 'and its isotherm is finite'); }
  // open cylinders, no open surface: BJH on the desorption branch returns their volume and median width
  const S = simulate(material({ ext: 0 })), D = S.points.des, J = bjh(D.x, D.n);
  close(J.volume, 0.5, 0.01, 'BJH volume / cm³ g⁻¹'); close(J.mode, 8, 0.4, 'BJH mode / nm'); close(J.area, S.truth.aPore, 0.03 * S.truth.aPore, 'BJH area');
  // the same measurement for the same seed, another for another
  const noisy = material({ noise: 0.01 });
  assert.deepEqual(simulate(noisy, 3).points.ads.n, simulate(noisy, 3).points.ads.n);
  assert.notDeepEqual(simulate(noisy, 3).points.ads.n, simulate(noisy, 4).points.ads.n);
  close(S.points.ads.n.at(-1) * STP_TO_LIQ, S.ads.at(-1), 1e-12, 'points and curve agree at the top');
});

test('dual numbers: every relation gives an algebra with its one rule, a norm that multiplies, and exp and log that undo each other', () => {
  const z = [1.3, 0.4], w = [0.6, -0.9], v = [-0.2, 0.7];
  for (const rel of [RELATIONS.complex, RELATIONS.dual, RELATIONS.split, { p: -1, q: 2 }, { p: 1, q: 1 }, { p: -2, q: 1 }]) {
    const A = algebra(rel), x = [0, 1], x2 = A.mul(x, x), name = `x² = ${rel.q}x + ${rel.p}`, same = (a, b, what) => a.forEach((c, k) => close(c, b[k], 1e-12, `${name}: ${what}`));
    same(x2, [rel.p, rel.q], 'the square of the unit');
    same(A.mul(z, A.mul(w, v)), A.mul(A.mul(z, w), v), 'associative'); same(A.mul(z, w), A.mul(w, z), 'commutative');
    same(A.mul(z, A.add(w, v)), A.add(A.mul(z, w), A.mul(z, v)), 'distributive');
    close(A.norm(A.mul(z, w)), A.norm(z) * A.norm(w), 1e-12, `${name}: the norm of a product`);
    same(A.mul(z, A.inv(z)), [1, 0], 'z times its inverse'); same(A.fn('exp', A.fn('log', z)), z, 'exp of log');
    same(A.fn('exp', A.add(z, w)), A.mul(A.fn('exp', z), A.fn('exp', w)), 'exp of a sum');
    close(A.norm(unitPoint(A, 0.7)), Math.exp(rel.q * 0.7), 1e-12, `${name}: norm of e^(xθ)`);
  }
  assert.deepEqual([{ p: -1, q: 2 }, { p: 1, q: 1 }, { p: -2, q: 1 }].map(r => kindOf(r)), ['dual', 'split', 'complex']);
  const [c, s] = unitPoint(algebra(RELATIONS.complex), 0.7), [ch, sh] = unitPoint(algebra(RELATIONS.split), 0.7);
  close(c, Math.cos(0.7), 1e-14, 'cos'); close(s, Math.sin(0.7), 1e-14, 'sin'); close(ch, Math.cosh(0.7), 1e-14, 'cosh'); close(sh, Math.sinh(0.7), 1e-14, 'sinh');
  assert.deepEqual(unitPoint(algebra(RELATIONS.dual), 0.7), [1, 0.7]);
  assert.deepEqual(algebra(RELATIONS.split).mul([1, 1], [1, -1]), [0, 0]);
});

test('three number systems: the quotient of panel 4 times z₂ gives z₁ back, the sum is the same in every system, and the unit has its letter', () => {
  for (const rel of [RELATIONS.complex, RELATIONS.dual, RELATIONS.split, { p: -1, q: 2 }, { p: 1, q: 1 }]) {
    const R = systemsSolve({ ...rel, theta: 0.5, a: 1, b: 2, c: 3, d: -1, map: 'mul', op: 'div' }), back = R.A.mul(R.quot.value, R.w);
    back.forEach((v, k) => close(v, R.z[k], 1e-12, `x² = ${rel.q}x + ${rel.p}: (z₁ / z₂) z₂ = z₁`));
    assert.deepEqual(R.sum, [4, 1]);
  }
  // split-complex: 1 + j has no inverse, so there is no quotient by it
  assert.equal(systemsSolve({ ...RELATIONS.split, theta: 0, a: 1, b: 0, c: 1, d: 1, map: 'inv', op: 'div' }).quot.value, null);
  assert.deepEqual([RELATIONS.complex, RELATIONS.dual, RELATIONS.split, { p: -1, q: 2 }].map(unitOf), ['i', 'ε', 'j', 'x']);
});

test('dual numbers: a dual number carries the derivative of every function; the trace repeats the evaluation', () => {
  for (const [id, F] of Object.entries(FUNCTIONS)) {
    const D = derivatives(F, F.x0, 1e-20);
    close(D.dual, D.exact, 1e-13 * Math.abs(D.exact), `${id}: dual against the closed form`);
    close(derivatives(F, F.x0, 1e-5).central, D.exact, 1e-8 * Math.abs(D.exact), `${id}: the closed form against a central difference`);
    if (id !== 'abs') close(D.complex, D.exact, 1e-13 * Math.abs(D.exact), `${id}: complex step at 1e-20`);
    const A = algebra(RELATIONS.dual), steps = trace(F, A, [F.x0, 1]);
    assert.deepEqual(Array.from(steps.at(-1).out), Array.from(F.f(A, [F.x0, 1])), `${id}: the last step is the result`);
    assert.ok(steps.every((st, i) => st.args.every(k => k < i)), `${id}: a step uses earlier steps only`);
  }
});

test('hyper-dual numbers: the second derivative of every function, the mixed one of two variables, and the units that square to zero', () => {
  const H = hyperdual(), e1 = [0, 1, 0, 0], e2 = [0, 0, 1, 0];
  assert.deepEqual([H.mul(e1, e1), H.mul(e2, e2), H.mul(e1, e2), H.mul(H.mul(e1, e2), H.mul(e1, e2))], [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0]]);
  const z = [1.3, 0.4, -0.7, 2], w = [-0.6, 1.1, 0.2, 0.5], one = H.mul(z, H.inv(z));
  one.forEach((v, i) => close(v, i ? 0 : 1, 1e-14, 'a number times its inverse is 1'));
  H.sub(H.fn('log', H.fn('exp', z)), z).forEach(v => close(v, 0, 1e-14, 'log undoes exp'));
  H.sub(H.mul(z, w), H.mul(w, z)).forEach(v => close(v, 0, 1e-15, 'the product commutes'));
  for (const [id, F] of Object.entries(FUNCTIONS).filter(([, F]) => F.d2)) {
    const D = seconds(F, F.x0, 0, 1e-4), h = 1e-5, numeric = (F.d(F.x0 + h) - F.d(F.x0 - h)) / (2 * h);
    close(D.hyper, D.exact, 1e-13 * Math.abs(D.exact), `${id}: hyper-dual against the closed form`);
    close(D.exact, numeric, 1e-7 * Math.abs(numeric), `${id}: the closed form of the second derivative against a difference of the first`);
    close(D.parts[1], F.d(F.x0), 1e-13 * Math.abs(F.d(F.x0)), `${id}: the first derivative comes along`);
    assert.equal(D.parts[1], D.parts[2], `${id}: both units carry the same first derivative`);
  }
  for (const [id, F] of Object.entries(FUNCTIONS2)) {
    const D = seconds(F, F.x0, F.y0, 1e-4), h = 1e-5, numeric = (F.dx(F.x0, F.y0 + h) - F.dx(F.x0, F.y0 - h)) / (2 * h);
    close(D.hyper, D.exact, 1e-13 * Math.abs(D.exact), `${id}: the mixed derivative`);
    close(D.exact, numeric, 1e-7 * Math.abs(numeric), `${id}: its closed form against a difference of ∂f/∂x`);
    close(D.parts[1], D.first[0], 1e-13 * Math.abs(D.first[0]), `${id}: ∂f/∂x`); close(D.parts[2], D.first[1], 1e-13 * Math.abs(D.first[1]), `${id}: ∂f/∂y`);
    assert.equal(D.complex, null, `${id}: no complex step for a mixed derivative`);
  }
});

test('Peng-Robinson with hyper-dual numbers: the derivatives taken by hand, the pressure FeOs prints, and the ideal gas at low density', () => {
  const P = parameters(PROPANE);
  for (const [T, v] of [[300, 0.0245], [400, 3e-4], [300, 2e-4], [600, 1e-3], [250, 8e-5]]) {
    const a = prProperties(P, T, v), c = prClosed(P, T, v);
    for (const k of ['p', 'pv', 'pT', 'sRes', 'cvRes']) close(a[k], c[k], 1e-11 * Math.abs(c[k]), `${k} at ${T} K, ${v} m³/mol`);
    assert.equal(a.stable, c.pv < 0);
  }
  // the state of the FeOs example notebook on dual numbers: 300 K, 40744 Å³ per molecule; it prints 100.00005278190896 kPa
  close(prProperties(P, 300, 40744e-30 * 6.02214076e23).p, 100000.05278190896, 1e-3, 'the pressure of the FeOs example');
  // a real number gives the energy alone, and far from the liquid the fluid is an ideal gas
  const real = algebra(RELATIONS.dual), thin = prProperties(P, 400, 10);
  close(prResidual(P, real, [400, 0], [3e-4, 0])[0], prProperties(P, 400, 3e-4).A, 1e-9, 'the energy with real numbers');
  close(thin.p * 10 / (R_GAS * 400), 1, 1e-4, 'Z = 1'); close(thin.kappaT * thin.p, 1, 1e-3, 'compressibility 1/p'); close(thin.alpha * 400, 1, 1e-3, 'expansion 1/T');
  // the critical point of the equation: both volume derivatives of the pressure vanish at Tc and Zc = 0.3074
  const vc = 0.3074 * R_GAS * PROPANE.Tc / PROPANE.pc, crit = prProperties(P, PROPANE.Tc, vc);
  close(crit.p, PROPANE.pc, 2e-3 * PROPANE.pc, 'pc at Tc and vc'); assert.ok(Math.abs(crit.pv) < 1e-3 * R_GAS * PROPANE.Tc / (vc * vc), `∂p/∂v at the critical point: ${crit.pv}`);
});

test('site tree: every page folder under demos/ is in sitemap.js, and every entry of it exists', () => {
  const root = new URL('../', import.meta.url), listed = SITE.flatMap(f => f.topics.flatMap(t => [t.href, ...t.pages.map(q => q.href)]));
  for (const href of listed) assert.ok(existsSync(new URL(href, root)), `${href} is in sitemap.js but not on disk`);
  const dirs = p => readdirSync(new URL(p, root), { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('_')).map(d => d.name);
  for (const field of dirs('demos/')) for (const topic of dirs(`demos/${field}/`)) {
    const pages = [`demos/${field}/${topic}/index.html`, ...dirs(`demos/${field}/${topic}/`).map(p => `demos/${field}/${topic}/${p}/index.html`)].filter(h => existsSync(new URL(h, root)));
    for (const h of pages) assert.ok(listed.includes(h), `${h} is missing from assets/sitemap.js`);
  }
});

test('lineshapes: the same values as lab_data_parser.kernels (scipy), to 10⁻⁶ (LA 10⁻³, both convolve numerically)', () => {
  // reference values computed on 2026-12-20 with lab_data_parser.kernels and scipy.special
  const rel = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${what}: ${a} against ${b}`);
  for (const [x, v] of [[-2, 1.9953222650189528], [2.5, 0.00040695201744495886], [6, 2.1519736712498913e-17]]) rel(LS.erfc(x), v, 2e-7, `erfc(${x})`);
  for (const [x, v] of [[-1.2, 0.0736786987361237], [0, 0.778513840071453], [2, 0.04179520115435759]]) rel(LS.voigt(x, 0.2, 0.8, 0.6, 1.3), v, 1e-9, `voigt(${x})`);
  for (const [x, v] of [[-0.4, 0.9351838142082489], [0.3, 1.3256176462796723]]) rel(LS.gaussianLorentzianProduct(x, 0.1, 1.3, 2, 0.3), v, 1e-6, `GL(${x})`);
  for (const [x, v] of [[0, 0.6427893110447416], [20, 2.9979624360846613e-11], [60, 5.782319592799806e-33]]) rel(LS.exponentiallyModifiedGaussian(x, 0, 1, 0.8, 1.5), v, 1e-6, `EMG(${x})`);
  rel(LS.exponentiallyModifiedGaussian(-0.4, 0, 1, -0.5, 1), 0.6920218439725577, 1e-6, 'EMG fronting');
  for (const [x, v] of [[0.5, 0.2765021033856517], [2, 0.9973557010035818]]) rel(LS.logNormal(x, 2, 0.6, 3), v, 1e-12, `log-normal(${x})`);
  const la = LS.lorentzianAsymmetric([0, 0.3, 2], 0, 1.2, 2, 1.53, 243, 243);
  [1.0735925618236355, 1.3916274994157825, 0.14496357042080657].forEach((v, i) => rel(la[i], v, 1e-3, `LA ${i}`));
  rel(LS.etaToAreaFraction(0.57), 0.6617180041692872, 1e-12, 'η 0.57 by height as area share');
  // Fraser-Suzuki against lab_data_parser.kernels.fraser_suzuki (centre 1, fwhm 2, height 3, A 0.6)
  [0, 1.1304581618437082, 2.975108279856947, 3.0, 2.3095796165797697, 0.5233779544853041, 0.01173675624934594].forEach((v, i) =>
    close(LS.fraserSuzuki([-1, 0.2, 0.9, 1, 1.7, 3.5, 8][i], 1, 2, 3, 0.6), v, 1e-12 * Math.max(v, 1), `Fraser-Suzuki ${i}`));
  rel(LS.fraserSuzukiArea(2, 3, 0.6), 6.853642208370582, 1e-12, 'Fraser-Suzuki area');
});

test('lineshapes: every shape on its footing has its maximum at 0, width 1 and area 1', () => {
  for (const kind of LS_KINDS) {
    const L = lineOf(kind, LS_DEFAULTS), y = curveOf(L, [-1e-3, 0, 1e-3], 'height'), F = cdfOf(L);
    close(y[1], 1, 1e-9, `${kind} height`); assert.ok(y[0] <= 1 && y[2] <= 1, `${kind} maximum at 0`);
    close(F(1e9) - F(-1e9), 1, 1e-6, `${kind} area`);
    close(1 - tailBeyond(L, 50) , 1, kind === 'gaussian' || kind === 'product' ? 1e-9 : 0.02, `${kind} area inside ±50 w`);
  }
  // the half maximum of the symmetric shapes is at ±½
  for (const kind of ['gaussian', 'lorentzian', 'pseudoVoigt', 'voigt', 'product', 'asymmetric']) close(curveOf(lineOf(kind, LS_DEFAULTS), [0.5], 'height')[0], 0.5, 1e-4, `${kind} at ½`);
});

test('lineshapes: least squares returns the true lines from data without noise, and says when it converged', () => {
  const xs = Array.from({ length: 201 }, (_, i) => -5 + i / 20), truth = p => xs.map(x => LS.gaussian(x, p[0], p[1], p[2]) + LS.gaussian(x, p[3], p[4], p[5]));
  const ys = truth([-1, 1.2, 2, 1.5, 0.8, 1]);
  const f = fitLeastSquares({ ys, model: truth, start: [-0.8, 1, 1.8, 1.3, 1, 1.1], lower: [-5, 0.1, 0, -5, 0.1, 0], upper: [5, 5, 10, 5, 5, 10] });
  assert.ok(f.isConverged, 'converged'); [-1, 1.2, 2, 1.5, 0.8, 1].forEach((v, i) => close(f.params[i], v, 1e-5, `parameter ${i}`));
  for (const c of PRACTICE_CASES) { const R = practiceSolve({ ...structuredClone(c.s), fitKind: 'same', noise: 0 }); if (!c.s.technique.startsWith('particles')) R.compare.forEach(q => close(q.errorArea, 0, 1e-3, `${c.id} ${q.key} area with the true shape and no noise`)); }
});

console.log('engines: all checks hold');
