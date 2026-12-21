/**
 * N₂ Physisorption | From Isotherm to Pores, without the page: the settings, the cases with their texts, and
 * solve(). No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings: the material with its measurement (material.js: npts points per branch, noise) plus
 *   fit           'bet' | 'langmuir' | 'freundlich' | 'temkin': the isotherm equation of panels 1 and 2
 *   ranges        per equation, [lo, hi]: the range of its fit in x = p/p°
 *   film          'hj' | 'halsey': the thickness curve of the t-plot and of BJH (the solid itself carries Harkins-Jura)
 *   tLo, tHi      the range of the t-plot fit in nm
 *   bjhBranch     'des' | 'ads': the branch BJH walks down
 *   meniscus      'hemi' | 'cyl': the meniscus BJH assumes on the adsorption branch
 *   bjhTop        BJH starts at the highest point of the branch at or below this x (1: the whole branch); an
 *                 instrument report can start well below the highest point measured
 *   view2, logx   panel 2 as BET plot or n(1 − x); the pressure axis of panels 1 and 2 on a log scale
 *   view4         panel 4 with each population as a line, or the populations stacked as filled areas
 */
import { clone } from '../../../../assets/util.js';
import { MATERIALS, simulate } from '../material.js';
import { FILMS } from '../sorption.js';
import { FITS, fit, bet, singlePoint, tPlot, bjh, totalVolume, meanWidth, stepAndLoop } from '../methods.js';

export const ANALYSIS_BASE = { fit: 'bet', ranges: { bet: [0.05, 0.2], langmuir: [0.05, 0.3], freundlich: [0.05, 0.3], temkin: [0.05, 0.3] }, film: 'hj', tLo: 0.35, tHi: 0.5, bjhBranch: 'des', meniscus: 'hemi', bjhTop: 1, view2: 'fit', logx: false, view4: 'lines' };
/** A case: a stored material with the base of the analysis; o.bet (or another equation) sets the range of that fit. */
function cs(id, o = {}) {
  const s = { ...clone(MATERIALS[id]), ...clone(ANALYSIS_BASE) };
  for (const [k, v] of Object.entries(o)) if (k in FITS) s.ranges[k] = v; else s[k] = v;
  return s;
}
export const DISPLAY_ONLY = ['view2', 'logx', 'view4'];

const TEXT = {
  flat: `<p>100 m² g⁻¹ of open surface and no pores. BET over <i>x</i> = 0.05 to 0.20 returns 102 m² g⁻¹ with <i>C</i> = 98; the t-plot returns 100 m² g⁻¹ and no micropores. BJH still reports 0.19 cm³ g⁻¹ of pores and the highest point 0.20 cm³ g⁻¹: both take the film on the open surface for liquid in pores.</p><p>Extend the BET range to 0.30: the area stays at 102 m² g⁻¹, but <i>n</i>(1 − <i>x</i>) has its maximum at 0.265, so criterion 2 fails.</p>`,
  open: `<p>0.5 cm³ g⁻¹ of open cylinders around 8 nm; walls and open surface add up to 272 m² g⁻¹. BET returns 263 m² g⁻¹. The t-plot returns 244 m² g⁻¹, 10 % low: a film inside a cylinder holds less liquid than the same film on a flat surface.</p><p>BJH on the desorption branch puts the mode at 8.2 nm and finds 0.54 cm³ g⁻¹: the pores, plus the film on the open surface.</p>`,
  meniscus: `<p>The same cylinders, analysed on the adsorption branch. With the hemispherical meniscus, which an instrument report assumes on both branches, BJH puts the mode at 12.8 nm: 60 % too wide, because an open cylinder fills with a cylindrical meniscus.</p><p>Switch the meniscus to cylindrical: the mode moves to 7.5 nm.</p>`,
  cavitation: `<p>7 nm bodies behind 3 nm necks. The desorption branch falls at <i>x</i> = 0.42, where the liquid cavitates. BJH reads that step as pores of 3.3 nm holding 0.82 cm³ g⁻¹, more than the 0.5 cm³ g⁻¹ of the solid. No pore of that width exists.</p><p>Switch BJH to the adsorption branch with the cylindrical meniscus: 6.7 nm and 0.54 cm³ g⁻¹.</p>`,
  micro: `<p>0.232 cm³ g⁻¹ of micropores and 150 m² g⁻¹ of open surface. Over <i>x</i> = 0.05 to 0.20 the BET line has a negative intercept, <i>C</i> = −139: no valid area. <i>n</i>(1 − <i>x</i>) has its maximum at 0.040, so the whole range lies beyond it. The t-plot works: 0.225 cm³ g⁻¹ of micropores and 162 m² g⁻¹ outside them.</p><p>Move the BET range below 0.04 and watch the four rows of the criteria.</p>`,
  rouquerol: `<p>The same solid with the BET range at <i>x</i> = 0.005 to 0.04, below the maximum of <i>n</i>(1 − <i>x</i>). Both criteria and both checks pass, with <i>C</i> = 1171 and 756 m² g⁻¹, on a solid with 150 m² g⁻¹ of open surface. The area is an apparent one: of the monolayer capacity, 174 cm³ g⁻¹, 150 cm³ g⁻¹ is the gas that fills the micropores.</p><p>Move the upper end past 0.04: criterion 2 fails.</p>`,
  hierarchical: `<p>0.093 cm³ g⁻¹ of micropores, 8 nm cylinders and 50 m² g⁻¹ of open surface. The t-plot separates them: 0.096 cm³ g⁻¹ of micropores, and 279 m² g⁻¹ outside them against 302 m² g⁻¹ as built. BJH finds the cylinders at 8.2 nm. BET over 0.05 to 0.20 fails with a negative <i>C</i>.</p><p>Set the BET range to 0.01 to 0.08: both criteria and both checks pass, 511 m² g⁻¹.</p>`,
  halsey: `<p>The solid of the case before, analysed with the Halsey thickness curve. Its film follows the Harkins-Jura curve, so the t-plot now reads 0.019 cm³ g⁻¹ of micropores instead of 0.096, and 392 m² g⁻¹ outside them instead of 279. The thickness curve has to be that of the surface.</p><p>BJH is less sensitive: its mode stays at 8.2 nm.</p>`,
  loop: `<p>The open cylinders around 8 nm, read off the isotherm before any model is fitted. The adsorption points rise most steeply at <i>x</i> = 0.86, where the cylinders fill. The two branches differ by more than 1 % of the highest amount from 0.67 to 0.87, by up to 49 %. Both readings belong to the pores: wider pores move them to higher <i>x</i>.</p><p>Put the pores behind a 3 nm neck: the loop now closes at 0.41, where the liquid cavitates.</p>`,
  saturation: `<p>1.0 cm³ g⁻¹ of cylinders around 40 nm, which fill at <i>x</i> = 0.974. The measurement stops at <i>x</i><sub>top</sub> = 0.97, before most of them are full. The highest point gives 0.42 cm³ g⁻¹ and 4<i>V</i>/<i>a</i> = 15 nm. BET is not affected: 112 m² g⁻¹.</p><p>Raise the highest pressure to 0.995 in the measurement group: 1.01 cm³ g⁻¹ and 36 nm.</p>`,
  reporttop: `<p>Cylinders around 6 and 25 nm, 0.3 and 0.4 cm³ g⁻¹. BJH starts at the highest desorption point at or below <i>x</i> = 0.90, as an instrument report can. Its widest class then ends at 19.5 nm, and the 25 nm pores are missing: BJH finds 0.42 cm³ g⁻¹ with a mean width of 6.1 nm, while the highest point still gives 0.74 cm³ g⁻¹.</p><p>Set BJH to start at 1: 0.74 cm³ g⁻¹ and 10.4 nm.</p>`,
  macro: `<p>0.5 cm³ g⁻¹ of pores around 80 nm. BET and t-plot agree: 36 and 35 m² g⁻¹. The highest point, <i>x</i> = 0.995, gives 0.45 cm³ g⁻¹: part of the pore volume is missed. BJH puts the mode at 61 nm: this close to saturation the measured points lie too far apart in width to resolve the distribution.</p><p>Narrow the pores to 30 nm: the highest point gives 0.52 cm³ g⁻¹ and BJH a mode at 27 nm.</p>`,
  langmuir: `<p>The non-porous powder with 100 m² g⁻¹, fitted by the Langmuir equation over <i>x</i> = 0.05 to 0.30. The points lie close to a line, correlation 0.9955, and the line gives 157 m² g⁻¹: the equation allows one layer, so it counts the second and third layer of the film into its monolayer. BET over 0.05 to 0.20 gives 102 m² g⁻¹.</p><p>The dashed curve in panel 1 is the fitted equation: it levels off where the film keeps growing.</p>`,
  langmuirmicro: `<p>The microporous solid, where BET over 0.05 to 0.20 has no valid range. The Langmuir line over <i>x</i> = 0.05 to 0.30 fits with a correlation of 0.9998 and gives 878 m² g⁻¹ from a capacity of 202 cm³ g⁻¹. Of that, 150 cm³ g⁻¹ fill the micropores; the solid has 150 m² g⁻¹ of open surface.</p><p>A good line is no proof of a monolayer: here it is mostly pore filling.</p>`,
  empirical: `<p>The open cylinders, fitted by the Freundlich equation over <i>x</i> = 0.05 to 0.30: <i>m</i> = 4.35 and <i>n</i><sub>m</sub><i>C</i> = 23.1 cm³ g⁻¹, correlation 0.993. Switch to Temkin: <i>qα</i>/<i>n</i><sub>m</sub> = 0.042 and <i>A</i> = 0.78 mmHg⁻¹, correlation 0.985. Neither gives a surface area.</p><p>Both describe the points only inside the fitted range: follow the dashed curve in panel 1 beyond it.</p>`,
  noise: `<p>Cylinders around 6 and 25 nm, measured with 0.5 % noise on every point. BET and the t-plot fit a line through several points: over eight sets of noise the BET area stays within 1 % and the t-plot area within 3 % of the values without noise. BJH takes differences between neighbouring points, so the noise shows in the distribution.</p><p>Press new noise in the measurement group.</p>`,
  few: `<p>The open cylinders around 8 nm, measured with 12 points per branch instead of 45. Only two of them lie in the BET range and two in that of the t-plot: no line is fitted through two points, and neither area is reported. BJH has 10 steps left and puts the mode at 7.5 nm instead of 8.2 nm; its pore volume, 0.54 cm³ g⁻¹, hardly moves.</p><p>Raise the points per branch in the measurement group until both areas return.</p>`,
};
const c = (id, title, s) => ({ id, title, s, text: TEXT[id] });
export const CASES = [
  c('flat', 'A Non-Porous Powder', cs('flat')),
  c('open', 'Open Cylinders', cs('open')),
  c('loop', 'Reading the Step and the Loop', cs('open')),
  c('meniscus', 'The Adsorption Branch and Its Meniscus', cs('open', { bjhBranch: 'ads' })),
  c('cavitation', 'Cavitation: A Peak That Is No Pore', cs('cavitation')),
  c('micro', 'Micropores: Where BET Fails', cs('micro', { logx: true })),
  c('rouquerol', 'Micropores: A Range by the Criteria', cs('micro', { bet: [0.005, 0.04], logx: true, view2: 'rouquerol' })),
  c('hierarchical', 'Micropores and Mesopores Together', cs('hierarchical')),
  c('halsey', 'Another Thickness Curve', cs('hierarchical', { film: 'halsey' })),
  c('macro', 'Macropores: Volume That Is Missed', cs('macro')),
  c('saturation', 'Not Measured to Saturation', cs('wide', { xTop: 0.97 })),
  c('reporttop', 'A Report That Starts at 0.90', cs('bimodal', { bjhTop: 0.9 })),
  c('langmuir', 'Langmuir: One Layer Assumed', cs('flat', { fit: 'langmuir' })),
  c('langmuirmicro', 'Langmuir on Micropores', cs('micro', { fit: 'langmuir' })),
  c('empirical', 'Freundlich and Temkin: Lines Without an Area', cs('open', { fit: 'freundlich' })),
  c('noise', 'A Measurement with Noise', cs('bimodal', { noise: 0.005 })),
  c('few', 'A Measurement with Few Points', cs('open', { npts: 12 })),
];

/** The measurement of the settings and everything a report computes from it; truth is what the solid holds. */
export function solve(s, seed = 1) {
  const S = simulate(s, seed), P = S.points, film = FILMS[s.film] ?? FILMS.hj, { x, n } = P.ads;
  const fits = Object.fromEntries(Object.keys(FITS).map(k => [k, k === 'bet' ? bet(x, n, ...s.ranges.bet) : fit(k, x, n, ...s.ranges[k])]));
  const B = fits.bet, T = tPlot(x, n, s.tLo, s.tHi, film), vTotal = totalVolume(n);
  // BJH walks the branch down from its highest point at or below bjhTop; the points above it are not used
  const branch = P[s.bjhBranch] ?? P.des, keep = branch.x.map((_, k) => k).filter(k => branch.x[k] <= s.bjhTop + 1e-9);
  const pts = { x: keep.map(k => branch.x[k]), n: keep.map(k => branch.n[k]) };
  const J = bjh(pts.x, pts.n, { meniscus: s.bjhBranch === 'ads' && s.meniscus === 'cyl' ? 1 : 2, film });
  // the single-point BET of supplier certificates, next to the line through the range
  const SP = singlePoint(x, n);
  return { S, P, fits, B, SP, T, J, bjhFrom: pts.x.length ? Math.max(...pts.x) : NaN, L: stepAndLoop(P.ads, P.des), vTotal, wMean: B.ok && B.area > 0 ? meanWidth(vTotal, B.area) : NaN, truth: S.truth };
}
