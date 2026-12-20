/**
 * Lineshapes: the shapes of the topic and what is measured on them. Every shape is brought to one footing: its
 * maximum at u = 0 and its full width at half maximum 1, so shapes are compared at the same position and width,
 * scaled to the same height or to the same area. The shapes themselves are in assets/lineshapes.js.
 * No page and no document in here.
 *
 *   SHAPES                 the shapes, their parameters and what each is used for
 *   lineOf(kind, p)        a shape with its parameters: mode, width, and its curve over u
 *   curveOf(line, us, scale)    the curve at u, scaled to area 1 or height 1
 *   placed(line, xs, position, fwhm, amount, scale)    the same line at a position and width on any axis
 *   tailBeyond(line, d)    share of the area farther than d widths from the maximum
 */
import {
  gaussian, lorentzian, gaussianLorentzianSum, voigt, gaussianLorentzianProduct, exponentiallyModifiedGaussian,
  logNormal, lorentzianAsymmetric, fraserSuzuki, fraserSuzukiArea, GAUSSIAN_UNIT_AREA, LORENTZIAN_UNIT_AREA, FOUR_LN2,
} from '../../../assets/lineshapes.js';

const SIGMA_PER_FWHM = 1 / Math.sqrt(2 * FOUR_LN2);   // σ of a Gaussian of unit FWHM, 0.4247

/**
 * The shapes. params: [{ key, sym (plot text), html, min, max, def, d (decimals), what }]. raw(xs, p) is the
 * area-1 curve on its own axis; mode and fwhm say where its maximum is and how wide it is there (closed forms
 * where they exist, null where lineOf finds them numerically).
 */
export const SHAPES = {
  gaussian: {
    name: 'Gaussian', what: 'many small independent shifts added up: random errors, diffusion, a spread of environments',
    params: [], raw: xs => Float64Array.from(xs, x => gaussian(x, 0, 1) / GAUSSIAN_UNIT_AREA), mode: () => 0, fwhm: () => 1,
  },
  lorentzian: {
    name: 'Lorentzian', what: 'an exponential decay seen on the conjugate axis: the resonance of a damped oscillator, a finite lifetime',
    params: [], raw: xs => Float64Array.from(xs, x => lorentzian(x, 0, 1) / LORENTZIAN_UNIT_AREA), mode: () => 0, fwhm: () => 1,
  },
  pseudoVoigt: {
    name: 'pseudo-Voigt', what: 'a Gaussian and a Lorentzian of one width added: XRD reflections, the usual generic fit (CasaXPS SGL)',
    params: [{ key: 'eta', sym: '*η*', html: '<i>η</i>', min: 0, max: 1, def: 0.5, d: 2, what: 'Lorentzian fraction, the two parts weighed at equal height' }],
    raw: (xs, p) => Float64Array.from(xs, x => gaussianLorentzianSum(x, 0, 1, 1, p.eta)), mode: () => 0, fwhm: () => 1,
  },
  voigt: {
    name: 'Voigt', what: 'a Gaussian convolved with a Lorentzian: both broadenings at once, the physical shape of most bands',
    params: [{ key: 'logRatio', sym: 'log₁₀ *w*_L_/*w*_G_', html: 'log₁₀ <i>w</i><sub>L</sub>/<i>w</i><sub>G</sub>', min: -1.5, max: 1.5, def: 0, d: 2, what: 'how wide the Lorentzian is against the Gaussian, as a power of ten: −1.5 almost a Gaussian, +1.5 almost a Lorentzian' }],
    raw: (xs, p) => { const r = 10 ** p.logRatio, wG = 1 / (1 + r); return Float64Array.from(xs, x => voigt(x, 0, wG, r * wG)); },
    mode: () => 0, fwhm: null,
  },
  product: {
    name: 'Gaussian-Lorentzian product', short: 'GL product', what: 'a Gaussian times a Lorentzian: the default line of CasaXPS for XPS, GL(m)',
    params: [{ key: 'm', sym: '*m*', html: '<i>m</i>', min: 0, max: 1, def: 0.3, d: 2, what: 'Lorentzian share of the product; CasaXPS writes it in percent, GL(30) is 0.3' }],
    raw: (xs, p) => Float64Array.from(xs, x => gaussianLorentzianProduct(x, 0, 1, 1, p.m)), mode: () => 0, fwhm: () => 1,
  },
  emg: {
    name: 'exponentially modified Gaussian', short: 'EMG', what: 'a Gaussian convolved with an exponential decay: tailing chromatographic peaks, residence times',
    params: [{ key: 'tauOverSigma', sym: '*τ*/*σ*', html: '<i>τ</i>/<i>σ</i>', min: 0, max: 3, def: 1, d: 2, what: 'time constant of the exponential against the standard deviation of the Gaussian' }],
    raw: (xs, p) => Float64Array.from(xs, x => exponentiallyModifiedGaussian(x, 0, 1, p.tauOverSigma * SIGMA_PER_FWHM)), mode: null, fwhm: null,
  },
  fraserSuzuki: {
    name: 'Fraser-Suzuki', what: 'a Gaussian made asymmetric by a logarithm: TPR and thermal-analysis peaks',
    params: [{ key: 'asymmetry', sym: '*A*', html: '<i>A</i>', min: -1.2, max: 1.2, def: 0.5, d: 2, what: 'asymmetry; 0 is the Gaussian, above 0 a tail to high x and a sharp end below the maximum' }],
    raw: (xs, p) => { const a = fraserSuzukiArea(1, 1, p.asymmetry); return Float64Array.from(xs, x => fraserSuzuki(x, 0, 1, 1, p.asymmetry) / a); },
    mode: () => 0, fwhm: () => 1,
  },
  logNormal: {
    name: 'log-normal', what: 'a quantity whose logarithm is normal, from growth in proportion to size: particle and pore sizes',
    params: [{ key: 'sigmaLn', sym: '*s*', html: '<i>s</i>', min: 0.05, max: 1.2, def: 0.5, d: 2, what: 'standard deviation of ln x' }],
    raw: (xs, p) => Float64Array.from(xs, x => logNormal(x, 1, p.sigmaLn)),
    // ln x normal: maximum at exp(−s²), half of it at exp(−s² ± s √(2 ln 2))
    mode: p => Math.exp(-(p.sigmaLn ** 2)), fwhm: p => 2 * Math.exp(-(p.sigmaLn ** 2)) * Math.sinh(p.sigmaLn * Math.sqrt(2 * Math.LN2)),
  },
  asymmetric: {
    name: 'asymmetric Lorentzian', short: 'LA', what: 'a Lorentzian raised to one power on each side, convolved with a Gaussian: XPS lines with a tail, LA(α, β, n) in CasaXPS',
    params: [
      { key: 'alpha', sym: '*α*', html: '<i>α</i>', min: 0.6, max: 5, def: 1.53, d: 2, what: 'exponent on the high side; smaller is a longer tail' },
      { key: 'beta', sym: '*β*', html: '<i>β</i>', min: 0.6, max: 5, def: 1.53, d: 2, what: 'exponent on the low side' },
      { key: 'n', sym: '*n*', html: '<i>n</i>', min: 0, max: 499, def: 243, d: 0, what: 'width of the Gaussian, as CasaXPS gives it: n/500 of the Lorentzian width' },
    ],
    raw: (xs, p) => lorentzianAsymmetric(xs, 0, 1, 1, p.alpha, p.beta, Math.round(p.n)), mode: null, fwhm: () => 1,
  },
};
export const KINDS = Object.keys(SHAPES);
/** Every parameter key of every shape, with its default: the settings a page stores, one value per key. */
export const PARAM_DEFAULTS = Object.fromEntries(KINDS.flatMap(k => SHAPES[k].params.map(q => [q.key, q.def])));
export const paramOf = key => KINDS.flatMap(k => SHAPES[k].params).find(q => q.key === key);
export const shortName = kind => SHAPES[kind].short ?? SHAPES[kind].name;

/** The value of the raw curve at one x. */
const at = (shape, p, x) => shape.raw([x], p)[0];

/** Maximum of the raw curve by golden-section search on [a, b], where it has one maximum. */
function maximumOn(f, a, b) {
  const g = (Math.sqrt(5) - 1) / 2;
  let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
  for (let i = 0; i < 80 && b - a > 1e-11; i++) {
    if (fc > fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
  }
  return (a + b) / 2;
}
/** Where f falls to level, by bisection between x0 (above it) and x1 (below it). */
function crossing(f, x0, x1, level) {
  for (let i = 0; i < 70; i++) { const m = (x0 + x1) / 2; if (f(m) > level) x0 = m; else x1 = m; }
  return (x0 + x1) / 2;
}

/**
 * A shape with its parameters (p holds the values of its keys; others are ignored). Returns { kind, p, mode,
 * fwhm, height, at(us) }: mode and fwhm on the raw axis, height the maximum of the area-1 curve in units of u,
 * and at(us) the area-1 curve over u = (x − mode) / fwhm.
 */
export function lineOf(kind, p) {
  const shape = SHAPES[kind];
  if (!shape) throw new RangeError(`unknown lineshape ${kind}`);
  const own = Object.fromEntries(shape.params.map(q => [q.key, p[q.key] ?? q.def]));
  const f = x => at(shape, own, x);
  // the maximum: closed form, or searched near 0 where every raw curve has it
  const mode = shape.mode ? shape.mode(own) : maximumOn(f, -1.5, 1.5);
  const top = f(mode);
  let fwhm = shape.fwhm ? shape.fwhm(own) : NaN;
  if (!shape.fwhm) {
    // half maximum on each side: step outwards until below, then bisect
    const side = dir => { let x = mode, step = 0.05; while (f(x + dir * step) > top / 2 && step < 1e3) step *= 1.6; return crossing(f, mode, mode + dir * step, top / 2); };
    fwhm = side(1) - side(-1);
  }
  return {
    kind, p: own, mode, fwhm, height: top * fwhm,
    at: us => { const y = shape.raw(Array.from(us, u => mode + u * fwhm), own); return y.map(v => v * fwhm); },
  };
}

/** The curve of a line at u, scaled to area 1 ('area') or to height 1 ('height'). */
export const curveOf = (line, us, scale = 'height') => {
  const y = line.at(us);
  return scale === 'height' ? y.map(v => v / line.height) : y;
};

/**
 * The line on an axis x: maximum at position, full width fwhm, and amount its area (scale 'area') or its height
 * ('height'). The same shape for every position and width.
 */
export function placed(line, xs, position, fwhm, amount, scale = 'height') {
  const us = Array.from(xs, x => (x - position) / fwhm), y = line.at(us);
  const k = scale === 'height' ? amount / line.height : amount / fwhm;
  return y.map(v => v * k);
}
/** Area of a placed line from its amount. */
export const areaOf = (line, fwhm, amount, scale) => (scale === 'area' ? amount : amount * fwhm / line.height);

/** ∫ f over [a, b] by Simpson's rule on n (even) intervals. */
function simpson(f, a, b, n = 2000) {
  const h = (b - a) / n, us = Array.from({ length: n + 1 }, (_, i) => a + i * h), y = f(us);
  let s = y[0] + y[n];
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * y[i];
  return s * h / 3;
}
/** Share of the area farther than d widths from the maximum, on either side. */
export const tailBeyond = (line, d) => Math.max(0, 1 - simpson(line.at, -d, d));

/** Mean and median of the shapes that have them in closed form, in units of u (EMG and log-normal); null else. */
export function centresOf(line) {
  const u = x => (x - line.mode) / line.fwhm;
  if (line.kind === 'emg') {
    const tau = line.p.tauOverSigma * SIGMA_PER_FWHM;
    return { mean: u(tau), median: null };
  }
  if (line.kind === 'logNormal') return { mean: u(Math.exp(line.p.sigmaLn ** 2 / 2)), median: u(1) };
  if (line.kind === 'gaussian') return { mean: 0, median: 0 };
  return null;
}

/** The sum of placed lines, and its local maxima and minima as indices into xs. */
export function extremaOf(ys) {
  const max = [], min = [];
  for (let i = 1; i < ys.length - 1; i++) {
    if (ys[i] > ys[i - 1] && ys[i] >= ys[i + 1]) max.push(i);
    else if (ys[i] < ys[i - 1] && ys[i] <= ys[i + 1]) min.push(i);
  }
  return { max, min };
}

/** n values evenly spread over a parameter's range. */
export const spread = (q, n) => Array.from({ length: n }, (_, i) => q.min + (q.max - q.min) * i / (n - 1));

/**
 * Cumulative area of a line from −∞ to u, as a function of u. Integrated over t with u = tan t, so tails that fall
 * as 1/u² (Lorentzian, Voigt, pseudo-Voigt) are taken to infinity, not cut off; scaled so the whole area is 1.
 */
export function cdfOf(line) {
  const n = 6000, ts = Array.from({ length: n + 1 }, (_, i) => -Math.PI / 2 + Math.PI * (i + 0.5) / (n + 1));
  const us = ts.map(Math.tan), y = line.at(us), dt = Math.PI / (n + 1);
  const cum = new Float64Array(n + 1);
  // the integrand f(tan t) / cos² t, midpoints of n + 1 equal steps in t
  for (let i = 0; i <= n; i++) cum[i] = (i ? cum[i - 1] : 0) + y[i] / Math.cos(ts[i]) ** 2 * dt;
  const total = cum[n];
  return u => {
    // cum[i] is the area up to the right edge of step i, at t = −π/2 + (i + 1) dt
    const t = Math.atan(u), k = (t + Math.PI / 2) / dt - 1;
    if (k <= 0) return cum[0] / total * Math.max(0, k + 1);
    if (k >= n) return 1;
    const i = Math.floor(k);
    return (cum[i] + (k - i) * (cum[i + 1] - cum[i])) / total;
  };
}
