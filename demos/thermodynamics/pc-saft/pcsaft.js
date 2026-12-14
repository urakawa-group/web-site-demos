/**
 * PC-SAFT for one pure substance, without the page: the residual Helmholtz
 * energy and what follows from it. Every equation is from Appendix A of Gross
 * and Sadowski, Ind. Eng. Chem. Res. 2001, 40, 1244; the numbers after "A."
 * are theirs. The universal constants are their Table 1.
 *
 * A substance is { m, sigma, eps }: the number of segments, their diameter in
 * Å and the depth of the well ε/k in K. One that forms hydrogen bonds also has
 * { kappa, epsAB }: the volume and the energy (as ε/k, in K) of one bond, and
 * its association sites: scheme, a bonding type of Huang and Radosz, Ind. Eng.
 * Chem. Res. 1990, 29, 2284, Table VII ('2B' by default, as Gross and Sadowski,
 * Ind. Eng. Chem. Res. 2002, 41, 5510, use it; '4C' as Tsochantaris et al. use
 * for water), or sites: { d, a, s }, the numbers of donor sites, of acceptor
 * sites and of sites that bond with their like. A state is a temperature T in K and a
 * number density rho of molecules in Å⁻³. `terms` says how much of the model
 * is switched on, which is how the pages build it up step by step:
 *   { hs: false, ... all false }    the ideal gas: no residual part at all
 *   { chain: false, disp: false }   hard spheres (m of them, not bonded)
 *   { chain: true,  disp: false }   the hard chain
 *   { chain: true,  disp: true }    PC-SAFT
 *   { chain: true,  disp: true, assoc: true, quad: true }   with hydrogen bonds and the quadrupole (the
 *                                   default; a term changes nothing for a substance without its parameter)
 * A substance with a quadrupole also has Q, its quadrupole moment in DÅ
 * (PCP-SAFT: Gross, AIChE J. 2005, 51, 2556); { quad: true } switches the
 * term on, and it is in the default. A substance with a dipole has mu, its
 * dipole moment in D (Gross and Vrabec, AIChE J. 2006, 52, 1194); { dip: true }
 * switches that term on.
 *
 *   helmholtz(sub, T, rho, terms)   { hs, chain, disp, assoc, quad, res, X, Xs }: ã per molecule, in units of kT; hs is
 *                                   m ã_hs, chain the bonding term, so hs + chain is the hard chain of A.4; X is the
 *                                   fraction of sites not bonded, over all sites, Xs the same per kind { d, a, s }
 *   bonding(sites, q)               the association of sites { d, a, s } at q = ρΔ: { X: { d, a, s }, a }
 *   compressibility(...)            Z = 1 + ρ ∂ã/∂ρ (A.22)
 *   pressure(...)                   in Pa (A.23)
 *   lnPhi(...)                      ln of the fugacity coefficient (A.32 and A.33 for one substance)
 *   packing(sub, T, rho)            η, the share of space the segments fill
 *   densityAt(sub, T, eta)          the density that gives this packing (A.20)
 *   spinodals(sub, T, terms)        [ηV, ηL] where the isotherm turns, or null above the critical temperature
 *   saturation(sub, T, terms)       { p, rhoV, rhoL, etaV, etaL } where vapour and liquid coexist, or null
 *   critical(sub, terms)            { T, p, rho, eta }, or null where the model has no liquid
 */

const A0 = [0.9105631445, 0.6361281449, 2.6861347891, -26.547362491, 97.759208784, -159.59154087, 91.297774084];
const A1 = [-0.3084016918, 0.1860531159, -2.5030047259, 21.419793629, -65.255885330, 83.318680481, -33.746922930];
const A2 = [-0.0906148351, 0.4527842806, 0.5962700728, -1.7241829131, -4.1302112531, 13.776631870, -8.6728470368];
const B0 = [0.7240946941, 2.2382791861, -4.0025849485, -21.003576815, 26.855641363, 206.55133841, -355.60235612];
const B1 = [-0.5755498075, 0.6995095521, 3.8925673390, -17.215471648, 192.67226447, -161.82646165, -165.20769346];
const B2 = [0.0976883116, -0.2557574982, -9.1558561530, 20.642075974, -38.804430052, 93.626774077, -29.666905585];
// the quadrupole term: Gross, AIChE J. 2005, 51, 2556, Table 2 (index n = 0 … 4)
const QA0 = [1.2378308, 2.4355031, 1.6330905, -1.6118152, 6.9771185];
const QA1 = [1.2854109, -11.465615, 22.086893, 7.4691383, -17.197772];
const QA2 = [1.7942954, 0.7695103, 7.2647923, 94.486699, -77.148458];
const QB0 = [0.4542718, -4.5016264, 3.5858868, 0, 0];
const QB1 = [-0.8137340, 10.064030, -10.876631, 0, 0];
const QB2 = [6.8682675, -5.1732238, -17.240207, 0, 0];
const QC0 = [-0.5000437, 6.5318692, -16.014780, 14.425970, 0];
const QC1 = [2.0002094, -6.7838658, 20.383246, -10.895984, 0];
const QC2 = [3.1358271, 7.2475888, 3.0759478, 0, 0];
// the dipole term: Gross and Vrabec, AIChE J. 2006, 52, 1194, Table 1 (index n = 0 … 4)
const DA0 = [0.3043504, -0.1358588, 1.4493329, 0.3556977, -2.0653308];
const DA1 = [0.9534641, -1.8396383, 2.0131180, -7.3724958, 8.2374135];
const DA2 = [-1.1610080, 4.5258607, 0.9751222, -12.281038, 5.9397575];
const DB0 = [0.2187939, -1.1896431, 1.1626889, 0, 0];
const DB1 = [-0.5873164, 1.2489132, -0.5085280, 0, 0];
const DB2 = [3.4869576, -14.915974, 15.372022, 0, 0];
const DC0 = [-0.0646774, 0.1975882, -0.8087562, 0.6902849, 0];
const DC1 = [-0.9520876, 2.9924258, -2.3802636, -0.2701261, 0];
const DC2 = [-0.6260979, 1.2924686, 1.6542783, -3.4396744, 0];

/** The universal constants, for the mixture module: one set of numbers, not a copy to keep in step. */
export const CONSTANTS = { A0, A1, A2, B0, B1, B2, QA0, QA1, QA2, QB0, QB1, QB2, QC0, QC1, QC2, DA0, DA1, DA2, DB0, DB1, DB2, DC0, DC1, DC2 };
export const K_B = 1.380649e-23;   // J/K
export const N_A = 6.02214076e23;  // 1/mol
const ALL = { hs: true, chain: true, disp: true, assoc: true, quad: true, dip: true };

/**
 * The bonding types of Huang and Radosz 1990, Table VII, as numbers of sites: d donors and a acceptors, which bond
 * donor to acceptor only, and s sites that bond with every site of their kind (the types named A). Their 3B and 4B
 * say two (three) alike and one of the other kind; here the single site is the donor in 3B (an alkanol: one H, two
 * lone pairs) and the acceptor in 4B (ammonia: three H, one lone pair), as in their Table VIII.
 */
export const SCHEMES = {
  '1A': { d: 0, a: 0, s: 1 }, '2A': { d: 0, a: 0, s: 2 }, '3A': { d: 0, a: 0, s: 3 }, '4A': { d: 0, a: 0, s: 4 },
  '2B': { d: 1, a: 1, s: 0 }, '3B': { d: 1, a: 2, s: 0 }, '4B': { d: 3, a: 1, s: 0 }, '4C': { d: 2, a: 2, s: 0 },
};
/** The sites of a substance: its own { d, a, s } where it has them, otherwise those of its scheme (2B by default). */
export const sitesOf = sub => sub.sites ?? SCHEMES[sub.scheme ?? '2B'];
/** The name of a set of sites: the bonding type of Huang and Radosz where it is one, otherwise its counts. */
export function schemeName({ d = 0, a = 0, s = 0 }) {
  const hit = Object.keys(SCHEMES).find(k => { const t = SCHEMES[k]; return t.s === s && ((t.d === d && t.a === a) || (t.d === a && t.a === d)); });
  return hit ?? ([d && `${d} donor`, a && `${a} acceptor`, s && `${s} like`].filter(Boolean).join(', ') || 'no sites');
}
/** For the modules that treat donors and acceptors as one kind (mixtures, the density functional): n of each. */
export function pairedSites(sub) {
  const { d = 0, a = 0, s = 0 } = sitesOf(sub);
  if (d !== a || s) throw new Error(`association with ${schemeName({ d, a, s })} sites is only in pcsaft.js: here donors and acceptors must be equal in number`);
  return d;
}

/**
 * Association of one substance at q = ρΔ: the fraction of sites not bonded for each kind, X: { d, a, s }, and
 * ã^assoc = Σ over sites of (ln X − X/2 + 1/2) (Chapman et al. 1989, eq 2). The mass action of eq 3 there,
 * X_A = 1/(1 + ρ Σ_B X_B Δ), has a closed solution for these sites:
 *   donors and acceptors, n of one kind facing k of the other:  q n X² + (1 + q (k − n)) X − 1 = 0
 *   s sites that bond with their like:                          q s X² + X − 1 = 0
 * which are the X of Huang and Radosz 1990, Table VII. The roots are written so they stay exact for small q.
 */
export function bonding(sites, q) {
  const { d = 0, a = 0, s = 0 } = sites;
  const facing = (n, k) => {
    if (!n || !k) return 1;
    const b = 1 + q * (k - n), r = Math.sqrt(b * b + 4 * q * n);
    return b >= 0 ? 2 / (b + r) : (r - b) / (2 * q * n);
  };
  const X = { d: facing(d, a), a: facing(a, d), s: s ? 2 / (1 + Math.sqrt(1 + 4 * s * q)) : 1 };
  const f = x => Math.log(x) - x / 2 + 0.5;
  return { X, a: d * f(X.d) + a * f(X.a) + s * f(X.s) };
}

/** The segment diameter at a temperature: the soft repulsion makes it a little smaller than σ (A.9). */
export const diameter = (sub, T) => sub.sigma * (1 - 0.12 * Math.exp(-3 * sub.eps / T));
export const packing = (sub, T, rho) => Math.PI / 6 * rho * sub.m * diameter(sub, T) ** 3;
export const densityAt = (sub, T, eta) => 6 / Math.PI * eta / (sub.m * diameter(sub, T) ** 3);

export function helmholtz(sub, T, rho, terms = ALL) {
  const { m, sigma, eps } = sub, d = diameter(sub, T);
  // A.8: for one substance the four ζ differ only in the power of d
  const z = [0, 1, 2, 3].map(n => Math.PI / 6 * rho * m * d ** n), eta = z[3], v = 1 - eta;
  // A.6, the hard sphere, per segment
  const perSeg = rho > 0 ? (3 * z[1] * z[2] / v + z[2] ** 3 / (z[3] * v * v) + (z[2] ** 3 / (z[3] * z[3]) - z[0]) * Math.log(v)) / z[0] : 0;
  const hs = terms.hs === false ? 0 : m * perSeg;
  // A.7 at contact of two segments of the same kind, and the bonding term of A.4
  const g = 1 / v + (d / 2) * 3 * z[2] / (v * v) + (d / 2) ** 2 * 2 * z[2] * z[2] / v ** 3;
  const chain = terms.chain ? -(m - 1) * Math.log(g) : 0;
  let disp = 0;
  if (terms.disp) {
    // A.18 and A.19: the constants of the two integrals for this chain length; A.16 and A.17: the integrals
    const f1 = (m - 1) / m, f2 = f1 * (m - 2) / m;
    let I1 = 0, I2 = 0;
    for (let i = 6; i >= 0; i--) { I1 = I1 * eta + A0[i] + f1 * A1[i] + f2 * A2[i]; I2 = I2 * eta + B0[i] + f1 * B1[i] + f2 * B2[i]; }
    // A.11
    const C1 = 1 / (1 + m * (8 * eta - 2 * eta * eta) / v ** 4 + (1 - m) * (20 * eta - 27 * eta ** 2 + 12 * eta ** 3 - 2 * eta ** 4) / ((1 - eta) * (2 - eta)) ** 2);
    // A.12 and A.13 for one substance, then A.10
    const e = eps / T, m2es3 = m * m * e * sigma ** 3, m2e2s3 = m * m * e * e * sigma ** 3;
    disp = -2 * Math.PI * rho * I1 * m2es3 - Math.PI * rho * m * C1 * I2 * m2e2s3;
  }
  // hydrogen bonds: every bond has the same strength Δ, which takes σ³ (Gross and Sadowski 2002) where Chapman et
  // al. 1989, eq 12, take d³; the sites decide who bonds with whom (bonding)
  let assoc = 0, X = 1, Xs = null;
  const sites = sitesOf(sub), nSites = (sites.d ?? 0) + (sites.a ?? 0) + (sites.s ?? 0);
  if (terms.assoc && sub.kappa > 0 && nSites > 0 && rho > 0) {
    const D = g * sub.kappa * sigma ** 3 * (Math.exp(sub.epsAB / T) - 1), B = bonding(sites, rho * D);
    assoc = B.a; Xs = B.X;
    X = ((sites.d ?? 0) * Xs.d + (sites.a ?? 0) * Xs.a + (sites.s ?? 0) * Xs.s) / nSites;
  }
  // the quadrupole, pure substance (Gross 2005: eqs 8 to 17, J3,ij = 0, n_Q = 1, the reduced moment of A14)
  let quad = 0, polarOff = false;
  if (terms.quad && sub.Q > 0 && rho > 0) {
    const Q2 = sub.Q ** 2 * 1e-69 / (m * eps * 1.380658e-23 * sigma ** 5 * 1e-50), e = eps / T;
    const f1 = (m - 1) / m, f2 = f1 * (m - 2) / m;
    let J2 = 0, J3 = 0;
    for (let n = 4; n >= 0; n--) {
      J2 = J2 * eta + (QA0[n] + f1 * QA1[n] + f2 * QA2[n]) + (QB0[n] + f1 * QB1[n] + f2 * QB2[n]) * e;
      J3 = J3 * eta + QC0[n] + f1 * QC1[n] + f2 * QC2[n];
    }
    const A2 = -Math.PI * 9 / 16 * rho * e * e * sigma ** 3 * Q2 * Q2 * J2;
    const A3 = 4 * Math.PI ** 2 / 3 * 27 / 64 * rho * rho * e ** 3 * sigma ** 6 * Q2 ** 3 * J3;
    quad = A2 / (1 - A3 / A2);
    // both orders and their Padé sum must attract; far below its range J2 turns negative and the sum passes a pole
    if (!(A2 < 0) || !(quad < 0)) polarOff = true;
  }
  // the dipole, pure substance (Gross and Vrabec 2006: eqs 7 to 16, one dipole per molecule, m capped at 2 as in
  // eqs 15 and 16, the reduced moment of the footnote to Table 2)
  let dip = 0;
  if (terms.dip && sub.mu > 0 && rho > 0) {
    const mu2 = sub.mu ** 2 * 1e4 / 1.3807 / (m * eps * sigma ** 3), e = eps / T, mc = Math.min(m, 2);
    const f1 = (mc - 1) / mc, f2 = f1 * (mc - 2) / mc;
    let J2 = 0, J3 = 0;
    for (let n = 4; n >= 0; n--) {
      J2 = J2 * eta + (DA0[n] + f1 * DA1[n] + f2 * DA2[n]) + (DB0[n] + f1 * DB1[n] + f2 * DB2[n]) * e;
      J3 = J3 * eta + DC0[n] + f1 * DC1[n] + f2 * DC2[n];
    }
    const A2 = -Math.PI * rho * e * e * sigma ** 3 * mu2 * mu2 * J2;
    const A3 = -4 * Math.PI ** 2 / 3 * rho * rho * e ** 3 * sigma ** 6 * mu2 ** 3 * J3;
    dip = A2 / (1 - A3 / A2);
    if (!(A2 < 0) || !(dip < 0)) polarOff = true;
  }
  return { hs, chain, disp, assoc, quad, dip, X, Xs, polarOff, res: hs + chain + disp + assoc + quad + dip };
}

/** Z = 1 + ρ ∂ã/∂ρ (A.22). The slope is taken numerically: one formula to trust, not a second set to keep in step. */
export function compressibility(sub, T, rho, terms = ALL) {
  if (!(rho > 0)) return 1;
  const h = rho * 1e-4;
  return 1 + rho * (helmholtz(sub, T, rho + h, terms).res - helmholtz(sub, T, rho - h, terms).res) / (2 * h);
}
/** In Pa (A.23): ρ is in Å⁻³, hence the 10³⁰. */
export const pressure = (sub, T, rho, terms = ALL) => compressibility(sub, T, rho, terms) * K_B * T * rho * 1e30;
/** ln φ = ã + (Z − 1) − ln Z, which is A.32 with A.33 for one substance. */
export function lnPhi(sub, T, rho, terms = ALL) {
  const Z = compressibility(sub, T, rho, terms);
  return helmholtz(sub, T, rho, terms).res + Z - 1 - Math.log(Z);
}

/**
 * Residual enthalpy and entropy per molecule, in units of kT and k: ĥ/RT = −T (∂ã/∂T)ρ + Z − 1 (A.46) and
 * ŝ(p, T)/R = −T (∂ã/∂T)ρ − ã + ln Z (A.47, A.48). The temperature slope is taken numerically.
 */
export function residual(sub, T, rho, terms = ALL) {
  const h = 1e-4 * T, a = helmholtz(sub, T, rho, terms).res, Z = compressibility(sub, T, rho, terms);
  const dadT = (helmholtz(sub, T + h, rho, terms).res - helmholtz(sub, T - h, rho, terms).res) / (2 * h);
  return { h: -T * dadT + Z - 1, s: -T * dadT - a + Math.log(Z), Z };
}

/**
 * Second virial coefficient B(T) in Å³ per molecule: Z = 1 + Bρ + …, so B is the slope of ã at zero density,
 * extrapolated from two small densities (ã/ρ = B + Cρ/2 + …).
 */
export function secondVirial(sub, T, terms = ALL) {
  const h = 1e-7, f = r => helmholtz(sub, T, r, terms).res / r;
  return 2 * f(h) - f(2 * h);
}
/**
 * Isothermal compressibility κT = 1/(ρ ∂p/∂ρ)T in 1/Pa and thermal expansion αp = (∂p/∂T)ρ / (ρ ∂p/∂ρ)T in 1/K:
 * the two follow from the pressure alone. Slopes taken numerically.
 */
export function responses(sub, T, rho, terms = ALL) {
  const hr = 1e-5 * rho, hT = 1e-4 * T;
  const dpdr = (pressure(sub, T, rho + hr, terms) - pressure(sub, T, rho - hr, terms)) / (2 * hr);
  const dpdT = (pressure(sub, T + hT, rho, terms) - pressure(sub, T - hT, rho, terms)) / (2 * hT);
  return { kappaT: 1 / (rho * dpdr), alphaP: dpdT / (rho * dpdr) };
}

const ETA_MAX = 0.7;   // beyond the closest packing of spheres (0.7405) the model means nothing
const pAt = (sub, T, eta, terms) => pressure(sub, T, densityAt(sub, T, eta), terms);
/** The slope of the isotherm, dp/dη, at log packing x. */
const slopeAt = (sub, T, x, terms) => (pAt(sub, T, Math.exp(x + 1e-5), terms) - pAt(sub, T, Math.exp(x - 1e-5), terms)) / (2e-5 * Math.exp(x));
/**
 * The steepest fall of the isotherm: { x, slope } at the log packing x where dp/dη is lowest. A coarse scan on a
 * log scale (at low T the gas side ends at a tiny density), then a golden section around the lowest point.
 */
function steepest(sub, T, terms) {
  const N = 90, lo = Math.log(1e-9), hi = Math.log(ETA_MAX), at = i => lo + (hi - lo) * i / N;
  let best = 0, bv = Infinity;
  for (let i = 0; i <= N; i++) { const v = slopeAt(sub, T, at(i), terms); if (v < bv) { bv = v; best = i; } }
  let a = at(Math.max(0, best - 1)), b = at(Math.min(N, best + 1));
  const G = (Math.sqrt(5) - 1) / 2;
  for (let k = 0; k < 50; k++) { const c = b - G * (b - a), e = a + G * (b - a); if (slopeAt(sub, T, c, terms) < slopeAt(sub, T, e, terms)) b = e; else a = c; }
  const x = (a + b) / 2;
  return { x, slope: slopeAt(sub, T, x, terms) };
}
/** Where the isotherm turns: [η of its maximum on the gas side, η of its minimum on the liquid side], or null above the critical temperature. */
export function spinodals(sub, T, terms = ALL) {
  const st = steepest(sub, T, terms);
  if (!(st.slope < 0)) return null;
  const root = (a, b) => {   // the slope changes sign between a and b: bisection on log η
    const sa = slopeAt(sub, T, a, terms) > 0;
    for (let k = 0; k < 60; k++) { const c = (a + b) / 2; if ((slopeAt(sub, T, c, terms) > 0) === sa) a = c; else b = c; }
    return Math.exp((a + b) / 2);
  };
  return [root(Math.log(1e-15), st.x), root(st.x, Math.log(ETA_MAX))];
}
/** The packing on one branch of the isotherm, between lo and hi, where the pressure is p: Newton, kept in the bracket. */
function etaAt(sub, T, p, lo, hi, start, terms) {
  const f = eta => pAt(sub, T, eta, terms) - p;
  let a = lo, b = hi, fa = f(a), x = Math.min(Math.max(start, a), b);
  for (let k = 0; k < 100; k++) {
    const fx = f(x);
    if (fx === 0) return x;
    if ((fx > 0) === (fa > 0)) { a = x; fa = fx; } else b = x;
    const h = 1e-7 * x, slope = (f(x + h) - f(x - h)) / (2 * h);
    let next = x - fx / slope;
    if (!(next > a && next < b)) next = (a + b) / 2;   // a Newton step out of the bracket: halve instead
    if (Math.abs(next - x) < 1e-14 * x) return next;
    x = next;
  }
  return x;
}

/**
 * The density at T and p (Pa): every root of p(ρ) = p, found on a log grid of the packing and closed by etaAt, and
 * of two the one with the lower fugacity, the stable phase. { rho, eta, roots } or null where none is found.
 */
export function densityTP(sub, T, p, terms = ALL) {
  const N = 160, lo = Math.log(1e-12), hi = Math.log(ETA_MAX), at = i => Math.exp(lo + (hi - lo) * i / N);
  const roots = [];
  let a = at(0), fa = pAt(sub, T, a, terms) - p;
  for (let i = 1; i <= N; i++) {
    const b = at(i), fb = pAt(sub, T, b, terms) - p;
    if ((fa > 0) !== (fb > 0)) roots.push(etaAt(sub, T, p, a, b, Math.sqrt(a * b), terms));
    a = b; fa = fb;
  }
  if (!roots.length) return null;
  const best = roots.map(e => ({ eta: e, rho: densityAt(sub, T, e) })).reduce((x, y) => (lnPhi(sub, T, y.rho, terms) < lnPhi(sub, T, x.rho, terms) ? y : x));
  return { ...best, roots };
}

/** Where vapour and liquid have the same pressure and the same fugacity at T; null where there is one phase only. */
export function saturation(sub, T, terms = ALL) {
  if (!terms.disp) return null;   // without attraction nothing holds a liquid together
  const t = spinodals(sub, T, terms);
  if (!t) return null;
  const pMax = pAt(sub, T, t[0], terms), pMin = pAt(sub, T, t[1], terms);
  // a first guess from a liquid in equilibrium with an ideal gas: p = ρ kT exp(ã + Z − 1), the fugacity of the liquid
  let etaL = etaAt(sub, T, Math.max(pMin, 0), t[1], ETA_MAX, ETA_MAX * 0.9, terms), etaV = t[0] * 0.5;
  const rL = densityAt(sub, T, etaL), h = helmholtz(sub, T, rL, terms);
  let lo = Math.log(Math.max(pMin, pMax * 1e-300, 1e-300)), hi = Math.log(pMax);
  let x = Math.log(rL * 1e30 * K_B * T * Math.exp(h.res + compressibility(sub, T, rL, terms) - 1));
  if (!(x > lo && x < hi)) x = (lo + hi) / 2;
  for (let k = 0; k < 100; k++) {
    const p = Math.exp(x);
    etaV = etaAt(sub, T, p, 1e-15, t[0], etaV, terms); etaL = etaAt(sub, T, p, t[1], ETA_MAX, etaL, terms);
    const rV = densityAt(sub, T, etaV), rhoL = densityAt(sub, T, etaL);
    const f = lnPhi(sub, T, rhoL, terms) - lnPhi(sub, T, rV, terms);
    // too high a pressure favours the liquid: its fugacity is then the lower one
    if (f < 0) hi = x; else lo = x;
    // Newton on ln p: d(ln φL − ln φV)/d ln p = p (vL − vV) / kT
    const slope = p * (1 / rhoL - 1 / rV) * 1e-30 / (K_B * T);
    let next = x - f / slope;
    if (!(next > lo && next < hi)) next = (lo + hi) / 2;
    if (Math.abs(next - x) < 1e-13 || Math.abs(f) < 1e-13) { x = next; break; }
    x = next;
  }
  const p = Math.exp(x);
  return { p, etaV, etaL, rhoV: densityAt(sub, T, etaV), rhoL: densityAt(sub, T, etaL) };
}

/** The critical point: the temperature at which the steepest fall of the isotherm just vanishes (dp/dρ = d²p/dρ² = 0). */
export function critical(sub, terms = ALL) {
  if (!terms.disp) return null;
  let lo = 0.3 * sub.eps, hi = 30 * sub.eps * Math.max(1, sub.m);
  if (!(steepest(sub, lo, terms).slope < 0)) return null;
  for (let k = 0; k < 50; k++) { const T = (lo + hi) / 2; if (steepest(sub, T, terms).slope < 0) lo = T; else hi = T; }
  const T = (lo + hi) / 2, eta = Math.exp(steepest(sub, T, terms).x), rho = densityAt(sub, T, eta);
  return { T, eta, rho, p: pressure(sub, T, rho, terms) };
}
