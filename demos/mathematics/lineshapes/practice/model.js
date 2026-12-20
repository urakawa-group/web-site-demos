/**
 * Lineshapes | In Practice, without the page: the settings, the cases with their texts, and solve(). No drawing and
 * no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * One or two lines of one shape on the axis of a technique, measured with noise (or counted, for particles), then
 * fitted by least squares with a shape that may be another. Positions are maxima, widths full widths at half
 * maximum, amounts areas, all in the units of the technique's axis. The numbers are illustrative.
 *
 * Settings:
 *   technique    the axis: 'gc' | 'ir' | 'xps' | 'xrd' | 'tpr' | 'particles' | 'pores' (TECHNIQUES)
 *   kind, eta, logRatio, m, tauOverSigma, sigmaLn, alpha, beta, n    the true shape, as on The Shapes
 *   fitKind      the shape of the fit: 'same' (the true one) | 'gaussian' | 'lorentzian' | 'pseudoVoigt' (η free) |
 *                'fraserSuzuki' (A free) | 'product' (GL(30))
 *   positionA, fwhmA, areaA            line A
 *   onB, positionB, fwhmB, areaB       line B, and whether it is there
 *   onA                                whether line A is there (one line always stays)
 *   nameA, nameB                       what the reader calls the lines (display only)
 *   noise        standard deviation of the noise, as a fraction of the highest point (not for counted particles)
 *   count        particles counted (particles only)
 *   seed         of the noise
 *   tempo        'slow' | 'fast', how fast play moves B (display only)
 */
import { rng } from '../../../../assets/linalg.js';
import { PARAM_DEFAULTS, lineOf, placed, cdfOf, paramOf } from '../lines.js';
import { fitLeastSquares } from '../fit.js';

export const DISPLAY_ONLY = ['tempo', 'nameA', 'nameB'];

/**
 * The techniques: the axis (label, unit, range, direction), what the signal is called, how many points, and for
 * particles that the data are counts in bins. reading: what the page reads off the fitted lines.
 */
export const TECHNIQUES = {
  gc: { name: 'GC', axis: 'retention time', unit: 'min', range: [3.0, 3.9], reversed: false, signal: 'signal / pA', areaUnit: 'pA min', points: 361, reading: 'retention' },
  ir: { name: 'DRIFTS', axis: 'wavenumber', unit: 'cm⁻¹', range: [1500, 1680], reversed: true, signal: 'absorbance / –', areaUnit: 'cm⁻¹', points: 361, reading: 'ratio' },
  xps: { name: 'XPS', axis: 'binding energy', unit: 'eV', range: [452, 470], reversed: true, signal: 'intensity / counts s⁻¹', areaUnit: 'counts s⁻¹ eV', points: 361, reading: 'ratio' },
  xrd: { name: 'XRD', axis: '2*θ*', unit: '°', range: [23, 27.5], reversed: false, signal: 'intensity / counts', areaUnit: 'counts °', points: 361, reading: 'scherrer' },
  tpr: { name: 'H₂-TPR', axis: 'temperature', unit: '°C', range: [150, 750], reversed: false, signal: 'TCD signal / mV', areaUnit: 'mV °C', points: 361, reading: 'ratio' },
  particles: { name: 'particle count', axis: 'diameter', unit: 'nm', range: [0, 30], reversed: false, signal: 'particles / –', areaUnit: '', bins: 40, reading: 'mean' },
  pores: { name: 'pore size distribution', axis: 'pore width', unit: 'nm', range: [1, 21], reversed: false, signal: 'd*V*/d*w* / cm³ g⁻¹ nm⁻¹', areaUnit: 'cm³ g⁻¹', points: 301, reading: 'ratio' },
};
export const FIT_KINDS = { same: 'the true shape', gaussian: 'Gaussian', lorentzian: 'Lorentzian', pseudoVoigt: 'pseudo-Voigt, η free', fraserSuzuki: 'Fraser-Suzuki, A free', product: 'GL(30)' };
/** Fit shapes with one shape parameter the fit finds too, shared by the lines: its key, start and bounds. */
const FREE = { pseudoVoigt: { key: 'eta', start: 0.5, lower: 0, upper: 1 }, fraserSuzuki: { key: 'asymmetry', start: 0.2, lower: -1.2, upper: 1.2 } };

/** Limits of the settings that are lengths on the axis follow the technique; the rest are fixed. */
export function limitsOf(technique) {
  const [a, b] = TECHNIQUES[technique].range, span = b - a;
  return {
    ...Object.fromEntries(Object.keys(PARAM_DEFAULTS).map(k => [k, [paramOf(k).min, paramOf(k).max]])),
    positionA: [a, b], positionB: [a, b], fwhmA: [span / 200, span / 2], fwhmB: [span / 200, span / 2],
    areaA: [0, 1e4], areaB: [0, 1e4], noise: [0, 0.2], count: [20, 5000], seed: [1, 999],
  };
}

const cs = (technique, kind, o = {}) => ({ technique, kind, ...PARAM_DEFAULTS, fitKind: 'gaussian', onB: true, noise: 0.01, count: 200, seed: 1, tempo: 'slow', ...o });
export const CASES = [
  {
    id: 'gc', title: 'GC: Two Tailing Peaks', s: cs('gc', 'emg', { tauOverSigma: 1.5, positionA: 3.3, fwhmA: 0.08, areaA: 10, positionB: 3.45, fwhmB: 0.1, areaB: 6 }),
    text: `<p>Two chromatographic peaks with a tail, fitted with Gaussians. A Gaussian has no tail, so the tail of the first peak goes to the second: the first comes out with 14 % too little area, the second 30 % too wide and with 22 % too much. The retention time read at the maximum lies 0.015 min before the mean of the first peak.</p><p>Set the fit to the true shape.</p>`,
  },
  {
    id: 'ir', title: 'DRIFTS: Two Formate Bands', s: cs('ir', 'voigt', { positionA: 1595, fwhmA: 22, areaA: 1.2, positionB: 1565, fwhmB: 22, areaB: 0.8 }),
    text: `<p>Two Voigt bands 30 cm⁻¹ apart, as two formates on two sites can be. Fitted with Gaussians, the residual shows the missing wings and both areas come out low, by 15 % and 10 %, so their ratio is 0.71 instead of 0.67. A pseudo-Voigt with a free <i>η</i> finds 0.58 and leaves a residual at the noise.</p>`,
  },
  {
    id: 'xps', title: 'XPS: Ti 2p with GL(30)', s: cs('xps', 'asymmetric', { fitKind: 'product', positionA: 458.8, fwhmA: 1.0, areaA: 1000, positionB: 464.5, fwhmB: 1.9, areaB: 500, noise: 0.005 }),
    text: `<p>A Ti 2p doublet made with LA(1.53, 243): 2p₃/₂ at 458.8 eV, 2p₁/₂ 5.7 eV higher, twice as wide and half the area. Fitted with GL(30), the default of CasaXPS, the tails are missing: the widths come out 8 % and 10 % too large and the areas 7 % and 6 % too small. Their ratio, 0.51, hardly moves, so a quantification from ratios survives a wrong shape better than one from areas.</p>`,
  },
  {
    id: 'xrd', title: 'XRD: One Reflection and Its Scherrer Size', s: cs('xrd', 'pseudoVoigt', { eta: 0.6, onB: false, positionA: 25.28, fwhmA: 0.8, areaA: 100, positionB: 26, fwhmB: 0.5, areaB: 0 }),
    text: `<p>The anatase (101) reflection at 25.28°, a pseudo-Voigt of width 0.80°: 10.2 nm by Scherrer. A Gaussian fitted to it finds a width of 0.90°, 12.5 % too wide, and 9.0 nm; the area comes out 17 % too small. A pseudo-Voigt with a free <i>η</i> finds 0.60 and 10.2 nm.</p>`,
  },
  {
    id: 'tpr', title: 'H₂-TPR: Two Reduction Peaks', s: cs('tpr', 'fraserSuzuki', { asymmetry: 0.5, positionA: 400, fwhmA: 70, areaA: 60, positionB: 520, fwhmB: 110, areaB: 90, noise: 0.01 }),
    text: `<p>Two reduction peaks of a supported oxide under a constant heating rate, each a Fraser-Suzuki line with <i>A</i> = 0.5: a tail to high temperature. Each area is proportional to the H₂ consumed; absolute amounts need a calibration. Fitted with Gaussians, the tail of the first peak goes to the second: the first loses 36 % of its area, the second gains 20 %, and their ratio comes out at 2.82 instead of 1.50.</p><p>Set the fit to Fraser-Suzuki: it finds <i>A</i> = 0.51 and leaves a residual at the noise.</p>`,
  },
  {
    id: 'particles', title: 'Counted Particles: 200 from a Log-Normal', s: cs('particles', 'logNormal', { sigmaLn: 0.35, onB: false, positionA: 8, fwhmA: 6, areaA: 1, positionB: 20, fwhmB: 5, areaB: 0 }),
    text: `<p>200 particle diameters drawn at random from a log-normal distribution with its maximum at 8 nm, as from a TEM image, counted in bins of 0.75 nm. Their mean is 9.3 nm against 9.4 nm for the distribution; a Gaussian through the counts misses the tail to large sizes and gives 8.7 nm. Count more particles and the bars come closer to the line.</p>`,
  },
  {
    id: 'pores', title: 'Two Pore Populations', s: cs('pores', 'logNormal', { sigmaLn: 0.25, positionA: 4, fwhmA: 2, areaA: 0.3, positionB: 9, fwhmB: 5, areaB: 0.4, noise: 0.01 }),
    text: `<p>A pore size distribution with two populations, each log-normal, at 4 and 9 nm. Fitted with Gaussians, the tail of the narrow population goes to the broad one: the narrow one loses 17 % of its pore volume, the broad one gains 12 %.</p>`,
  },
];

/** The points of the axis, and for particles the edges of the bins. */
function axisOf(t) {
  const T = TECHNIQUES[t], [a, b] = T.range;
  if (T.bins) { const step = (b - a) / T.bins; return { xs: Array.from({ length: T.bins }, (_, i) => a + (i + 0.5) * step), step }; }
  return { xs: Array.from({ length: T.points }, (_, i) => a + (b - a) * i / (T.points - 1)), step: (b - a) / (T.points - 1) };
}
/** The lines of the settings that are there: [{ key, position, fwhm, area }]. */
const linesOf = s => [
  ...(s.onA !== false || !s.onB ? [{ key: 'a', position: s.positionA, fwhm: s.fwhmA, area: s.areaA }] : []),
  ...(s.onB ? [{ key: 'b', position: s.positionB, fwhm: s.fwhmB, area: s.areaB }] : []),
];

/**
 * Particles drawn at random from the true lines (an inverse cumulative area per line, the line picked in
 * proportion to its area), counted in bins; returns the counts.
 */
function counted(line, lines, s, xs, step) {
  // uniform numbers in (0, 1) from a linear congruential generator, the same series for the same seed
  let state = (s.seed * 2654435761) >>> 0;
  const uniform = () => ((state = (state * 1664525 + 1013904223) >>> 0) + 0.5) / 4294967296;
  const cdf = cdfOf(line), total = lines.reduce((t, q) => t + q.area, 0);
  const counts = new Float64Array(xs.length), lo = xs[0] - step / 2;
  const invert = p => { let a = -50, b = 50; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (cdf(m) < p) a = m; else b = m; } return (a + b) / 2; };
  for (let k = 0; k < s.count; k++) {
    let pick = uniform() * total, q = lines[0];
    for (const c of lines) { if (pick < c.area) { q = c; break; } pick -= c.area; }
    const x = q.position + invert(uniform()) * q.fwhm, i = Math.floor((x - lo) / step);
    if (i >= 0 && i < counts.length) counts[i] += 1;
  }
  return counts;
}

/** The fit: the parameters per line, and how a vector of them gives the model at xs. */
function fitPlan(s, line, lines, xs, toCounts) {
  const kind = s.fitKind === 'same' ? null : s.fitKind, free = FREE[kind] ?? null;
  const shapeOf = v => (kind == null ? line : lineOf(kind, { m: 0.3, ...(free ? { [free.key]: v } : {}) }));
  const withEta = !!free, nLine = 3, fixed = kind ? null : line;
  const model = p => {
    const L = fixed ?? shapeOf(withEta ? p[p.length - 1] : 0), y = new Float64Array(xs.length);
    lines.forEach((_, j) => { const v = placed(L, xs, p[nLine * j], p[nLine * j + 1], p[nLine * j + 2], 'area'); for (let i = 0; i < y.length; i++) y[i] += v[i] * toCounts; });
    return y;
  };
  const [a, b] = TECHNIQUES[s.technique].range, span = b - a;
  // started near the true lines: the fit is to find the best lines of its own shape, not to search the axis
  const start = lines.flatMap(q => [q.position + 0.02 * q.fwhm, q.fwhm * 1.05, q.area * 0.95]).concat(free ? [free.start] : []);
  const lower = lines.flatMap(() => [a, span / 1000, 0]).concat(free ? [free.lower] : []);
  const upper = lines.flatMap(q => [b, span, 20 * Math.max(q.area, 1e-9)]).concat(free ? [free.upper] : []);
  return { model, start, lower, upper, shapeOf, withEta, nLine, fixed };
}

const CDF_SHIFT = new Map();
/** Mean of a line in units of its width from its maximum, from its cumulative area (for the retention time). */
function meanOffset(line) {
  const key = JSON.stringify([line.kind, line.p]);
  if (!CDF_SHIFT.has(key)) {
    const us = Array.from({ length: 8001 }, (_, i) => -20 + i / 200), y = line.at(us);
    let m0 = 0, m1 = 0;
    for (let i = 0; i < us.length; i++) { m0 += y[i]; m1 += y[i] * us[i]; }
    if (CDF_SHIFT.size > 64) CDF_SHIFT.clear();
    CDF_SHIFT.set(key, m1 / m0);
  }
  return CDF_SHIFT.get(key);
}

/** Crystallite size by Scherrer: K = 0.9, Cu Kα₁, width and angle in degrees of 2θ; nm. */
export const scherrerSize = (fwhmDeg, twoThetaDeg) => 0.9 * 0.15406 / (fwhmDeg * Math.PI / 180 * Math.cos(twoThetaDeg / 2 * Math.PI / 180));

/**
 * The measurement, the true lines, the fit with its lines and residual, and true against fitted per line.
 * Throws nothing on a fit that does not converge: fit.isConverged says so, and the page shows it.
 */
export function solve(s) {
  const T = TECHNIQUES[s.technique], line = lineOf(s.kind, s), lines = linesOf(s), { xs, step } = axisOf(s.technique);
  const truthOf = q => placed(line, xs, q.position, q.fwhm, q.area, 'area');
  const parts = lines.map(truthOf), truth = xs.map((_, i) => parts.reduce((t, p) => t + p[i], 0));
  // counted particles: counts per bin, the model in particles per bin; otherwise the true curve plus noise
  const toCounts = T.bins ? s.count * step / lines.reduce((t, q) => t + q.area, 0) : 1;
  let data;
  if (T.bins) data = Array.from(counted(line, lines, s, xs, step));
  else { const g = rng(s.seed), top = Math.max(...truth); data = truth.map(v => v + s.noise * top * g()); }
  const plan = fitPlan(s, line, lines, xs, toCounts), fit = fitLeastSquares({ ys: data, model: plan.model, start: plan.start, lower: plan.lower, upper: plan.upper });
  const eta = plan.withEta ? fit.params[fit.params.length - 1] : null, L = plan.fixed ?? plan.shapeOf(eta ?? 0);
  const fitted = lines.map((q, j) => ({ key: q.key, position: fit.params[3 * j], fwhm: fit.params[3 * j + 1], area: fit.params[3 * j + 2] }));
  const fittedParts = fitted.map(q => placed(L, xs, q.position, q.fwhm, q.area, 'area').map(v => v * toCounts));
  const model = plan.model(fit.params);
  const compare = lines.map((q, j) => ({
    key: q.key, true: q, fit: fitted[j],
    errorPosition: (fitted[j].position - q.position) / q.fwhm, errorFwhm: fitted[j].fwhm / q.fwhm - 1, errorArea: fitted[j].area / q.area - 1,
  }));
  // what the technique reads off: retention time at the maximum against the mean; Scherrer size; mean size; ratio B/A
  const reading = {
    retentionMean: lines.map(q => q.position + meanOffset(line) * q.fwhm),
    scherrer: s.technique === 'xrd' ? { true: scherrerSize(s.fwhmA, s.positionA), fit: scherrerSize(fitted[0].fwhm, fitted[0].position) } : null,
    meanTrue: lines.reduce((t, q) => t + q.area * (q.position + meanOffset(line) * q.fwhm), 0) / lines.reduce((t, q) => t + q.area, 0),
    meanCounted: T.bins ? data.reduce((t, c, i) => t + c * xs[i], 0) / Math.max(1, data.reduce((t, c) => t + c, 0)) : null,
    meanFit: fitted.reduce((t, q) => t + q.area * (q.position + meanOffset(L) * q.fwhm), 0) / fitted.reduce((t, q) => t + q.area, 0),
    ratioTrue: lines.length > 1 ? lines[1].area / lines[0].area : null, ratioFit: fitted.length > 1 ? fitted[1].area / fitted[0].area : null,
  };
  const noiseLevel = T.bins ? null : s.noise * Math.max(...truth);
  return { T, line, fitLine: L, xs, step, data, truth: truth.map(v => v * toCounts), parts: parts.map(p => p.map(v => v * toCounts)), fit, eta, fitted, fittedParts, model, residual: Array.from(fit.residuals), compare, reading, noiseLevel };
}
