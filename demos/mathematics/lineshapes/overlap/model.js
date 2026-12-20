/**
 * Lineshapes | When Lines Overlap, without the page: the settings, the cases with their texts, and solve(). No
 * drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Two lines of one shape: A with its maximum at 0 and width 1, B at distance d and r times as wide. Lengths in
 * widths of A.
 *
 * Settings:
 *   kind, eta, logRatio, m, tauOverSigma, sigmaLn, alpha, beta, n    the shape, as on The Shapes
 *   scale        'height': ratio is the height of B over that of A | 'area': the area
 *   separation   d, where B has its maximum, measured from the maximum of A in widths of A: negative puts B on
 *                the left of A, which matters for the shapes that lean to one side
 *   ratio        amount of B over amount of A
 *   widthRatio   r, width of B over width of A
 *   view         'sum' | 'first' | 'second': panel 1 shows the lines, or their first or second derivative (display only)
 *   tempo        'slow' | 'fast', how fast play runs d (display only)
 */
import { PARAM_DEFAULTS, lineOf, placed, areaOf, cdfOf, extremaOf, paramOf } from '../lines.js';

export const DISPLAY_ONLY = ['tempo', 'view'];
export const LIMITS = { ...Object.fromEntries(Object.keys(PARAM_DEFAULTS).map(k => [k, [paramOf(k).min, paramOf(k).max]])), separation: [-3, 3], ratio: [0.05, 1], widthRatio: [0.5, 2] };
export const X_RANGE = [-6, 6];
const cs = (kind, o = {}) => ({ kind, ...PARAM_DEFAULTS, scale: 'height', separation: 1, ratio: 1, widthRatio: 1, view: 'sum', tempo: 'slow', ...o });

export const CASES = [
  {
    id: 'gaussians', title: 'Two Gaussians: When the Dip Appears', s: cs('gaussian', { separation: 1 }),
    text: `<p>Two equal Gaussians one width apart. Their sum has two maxima, but the dip between them is shallow: 7 % of the lower maximum. Below 0.849 widths the dip is gone and the sum is one line. Press play to move B from −3 to 3.</p>`,
  },
  {
    id: 'lorentzians', title: 'Two Lorentzians: Resolved Sooner, Separated Later', s: cs('lorentzian', { separation: 1 }),
    text: `<p>The same, with Lorentzians. A Lorentzian is narrower at the top, so the sum has two maxima from 0.577 widths on, sooner than with Gaussians, and the dip at one width is deeper. But the long tails stay: three widths apart, each line still has 10 % of its area on the far side of the valley.</p>`,
  },
  {
    id: 'shoulder', title: 'A Small Line Beside a Large One', s: cs('gaussian', { separation: 1, ratio: 0.25 }),
    text: `<p>B a quarter as high as A and one width away. The sum has a single maximum and B is only a shoulder: nothing in the curve says there are two lines. It takes 1.27 widths of distance before B shows a maximum of its own.</p><p>Switch panel 1 to the second derivative: it has two dips already here, one for each line.</p>`,
  },
  {
    id: 'pulled', title: 'Maxima Pulled Together', s: cs('voigt', { separation: 1.2 }),
    text: `<p>Two Voigt lines 1.2 widths apart. The maxima of the sum lie closer together than the lines: read off the curve, the distance is 1.14 widths, 5 % too small. Panel 3 shows the two maxima of the sum over the distance, against where the lines really are.</p>`,
  },
  {
    id: 'tailing', title: 'A Tailing Peak and Its Neighbour', s: cs('emg', { tauOverSigma: 2, separation: 1.5, ratio: 0.5, scale: 'area' }),
    text: `<p>Two tailing chromatographic peaks, the second with half the area. A drop line at the valley gives the first only 87 % of its area and the second 126 %: the tail of the first runs on under the second. Panel 4 shows the two shares over the distance.</p>`,
  },
  {
    id: 'unequalWidth', title: 'A Narrow Line on a Broad One', s: cs('pseudoVoigt', { separation: 0.8, ratio: 0.3, widthRatio: 0.4 }),
    text: `<p>A pseudo-Voigt line 0.3 as high and 0.4 as wide as its neighbour, 0.8 widths from it. Being narrow, it keeps a maximum of its own from 0.74 widths on. Set the width ratio to 1 and it needs 1.20 widths.</p>`,
  },
];

const XS = Array.from({ length: 1201 }, (_, i) => X_RANGE[0] + i / 100), XS_SWEEP = XS.filter((_, i) => i % 2 === 0);
const SEPARATIONS = Array.from({ length: 241 }, (_, i) => -3 + i / 40);

/** First and second derivative of a sampled curve on an even grid, by central differences (ends copied). */
function derivativesOf(xs, ys) {
  const h = xs[1] - xs[0], n = ys.length, d1 = new Float64Array(n), d2 = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) { d1[i] = (ys[i + 1] - ys[i - 1]) / (2 * h); d2[i] = (ys[i + 1] - 2 * ys[i] + ys[i - 1]) / (h * h); }
  d1[0] = d1[1]; d1[n - 1] = d1[n - 2]; d2[0] = d2[1]; d2[n - 1] = d2[n - 2];
  return { first: d1, second: d2 };
}
/** The sum of the two lines at the separation d, on xs, with A and B. */
function pair(line, s, d, xs = XS) {
  const A = placed(line, xs, 0, 1, 1, s.scale), B = placed(line, xs, d, s.widthRatio, s.ratio, s.scale);
  return { A, B, sum: A.map((v, i) => v + B[i]) };
}
/** Position and value of the extremum at index i, from the parabola through it and its two neighbours. */
function vertex(xs, ys, i) {
  const a = ys[i - 1], b = ys[i], c = ys[i + 1], den = a - 2 * b + c, h = xs[i + 1] - xs[i];
  if (!den) return { x: xs[i], y: b };
  const k = 0.5 * (a - c) / den;
  return { x: xs[i] + k * h, y: b - 0.25 * (a - c) * k };
}
/** The maxima of a sum (positions) and its valley: the lowest point between the first two maxima. */
function readOff(xs, ys) {
  const { max } = extremaOf(ys), peaks = max.map(i => vertex(xs, ys, i));
  if (max.length < 2) return { maxima: peaks.map(q => q.x), valley: null, dip: 0 };
  let v = max[0];
  for (let i = max[0]; i <= max[1]; i++) if (ys[i] < ys[v]) v = i;
  const low = vertex(xs, ys, v);
  return { maxima: peaks.map(q => q.x), valley: low.x, dip: 1 - low.y / Math.min(peaks[0].y, peaks[1].y) };
}
/**
 * The separation of smallest size at which the sum has two maxima, on the side of A that side (+1 or −1) gives,
 * by bisection on a fine grid; signed like the separation, NaN if none up to 3 widths.
 */
function resolvedFrom(line, s, side = 1) {
  const two = m => {
    const d = side * m, from = Math.min(0, d) - 1.5 * Math.max(1, s.widthRatio), to = Math.max(0, d) + 1.5 * Math.max(1, s.widthRatio);
    const xs = Array.from({ length: 1001 }, (_, i) => from + (to - from) * i / 1000);
    return extremaOf(pair(line, s, d, xs).sum).max.length >= 2;
  };
  let hi = SEPARATIONS.find(m => m > 0 && two(m));
  if (hi === undefined) return NaN;
  let lo = hi - 0.025;
  for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (two(mid)) hi = mid; else lo = mid; }
  return side * (lo + hi) / 2;
}
/** What a drop line at the valley gives each line, as a share of its true area: the left part to the left line. */
function dropLine(line, s, cdf, valley, d) {
  const areaA = areaOf(line, 1, 1, s.scale), areaB = areaOf(line, s.widthRatio, s.ratio, s.scale);
  const left = areaA * cdf(valley) + areaB * cdf((valley - d) / s.widthRatio), right = areaA + areaB - left;
  return d >= 0 ? { a: left / areaA, b: right / areaB } : { a: right / areaA, b: left / areaB };
}

/**
 * The two lines and their sum at the separation of the settings; over every separation from −3 to 3 the dip, the
 * maxima of the sum and the drop-line shares, for the shape and for a Gaussian and a Lorentzian pair of the
 * same ratios. cache: a Map kept between calls for what does not depend on the separation.
 */
export function solve(s, cache = new Map()) {
  const line = lineOf(s.kind, s), cdf = cdfOf(line), key = JSON.stringify({ ...s, separation: Math.sign(s.separation) || 1, tempo: 0 });
  if (!cache.has(key)) {
    if (cache.size > 40) cache.clear();
    const refs = Object.fromEntries(['gaussian', 'lorentzian'].map(k => [k, lineOf(k, {})]));
    const over = L => SEPARATIONS.map(d => readOff(XS_SWEEP, pair(L, s, d, XS_SWEEP).sum));
    const sweep = over(line);
    cache.set(key, {
      sweep, dips: { line: sweep.map(q => q.dip), gaussian: over(refs.gaussian).map(q => q.dip), lorentzian: over(refs.lorentzian).map(q => q.dip) },
      split: SEPARATIONS.map((d, i) => (sweep[i].valley == null ? null : dropLine(line, s, cdf, sweep[i].valley, d))),
      resolved: Object.fromEntries([['line', line], ['gaussian', refs.gaussian], ['lorentzian', refs.lorentzian]].map(([k, L]) => [k, resolvedFrom(L, s, Math.sign(s.separation) || 1)])),
    });
  }
  const C = cache.get(key), d = s.separation, P = pair(line, s, d), now = readOff(XS, P.sum);
  // the derivatives of A, B and the sum, and the minima of the second: where lines hide under the sum
  const slopes = { A: derivativesOf(XS, P.A), B: derivativesOf(XS, P.B), sum: derivativesOf(XS, P.sum) };
  const dips = extremaOf(Array.from(slopes.sum.second)).min.filter(i => slopes.sum.second[i] < 0).map(i => XS[i]);
  return {
    line, xs: XS, ...P, now, slopes, hidden: dips, separations: SEPARATIONS, ...C,
    split: C.split, splitNow: now.valley == null ? null : dropLine(line, s, cdf, now.valley, d),
    readSeparation: now.maxima.length >= 2 ? now.maxima[1] - now.maxima[0] : NaN,
    areas: { a: areaOf(line, 1, 1, s.scale), b: areaOf(line, s.widthRatio, s.ratio, s.scale) },
    farSide: d >= 0 ? { a: 1 - cdf(d / 2), b: cdf(-d / 2 / s.widthRatio) } : { a: cdf(d / 2), b: 1 - cdf(-d / 2 / s.widthRatio) },
  };
}
