/**
 * Lineshapes: the shape of a line or a distribution along one axis, the one home of every such shape on this site.
 * A spectral band, an XRD reflection, a chromatographic peak, a pore or particle size distribution all use these.
 * The JavaScript twin of lab_data_parser.kernels: the same shapes, the same parameters, the same conventions,
 * checked against it in tests/engines.mjs.
 *
 *   height-scaled, f(x, center, fwhm, height):  gaussian, lorentzian, pseudoVoigt, fraserSuzuki (+ asymmetry)
 *   area-scaled:                                voigt, gaussianLorentzianSum (SGL), gaussianLorentzianProduct (GL),
 *                                               exponentiallyModifiedGaussian, logNormal
 *   area-scaled, over a whole axis at once:     lorentzianAsymmetric (LA, a convolution)
 *
 * Every fwhm is the full width at half maximum of the curve itself; every area is the integral over all x, exact.
 * The Lorentzian fraction eta weighs the two parts at equal height unless fraction is 'area'.
 * No page and no document in here.
 */

export const FOUR_LN2 = 4 * Math.LN2;
/** Area of exp(−4 ln2 u²): unit height, unit FWHM. */
export const GAUSSIAN_UNIT_AREA = Math.sqrt(Math.PI / FOUR_LN2);
/** Area of 1 / (1 + 4 u²): unit height, unit FWHM. */
export const LORENTZIAN_UNIT_AREA = Math.PI / 2;
/** The Gaussian width index n of LA per unit of Lorentzian width, as in lab_data_parser (CasaXPS does not publish its own). */
export const DEFAULT_GAUSSIAN_WIDTH_SCALE = 500;

/** Gaussian line of full width at half maximum fwhm and height height (1 by default). */
export const gaussian = (x, center, fwhm, height = 1) => height * Math.exp(-FOUR_LN2 * ((x - center) / fwhm) ** 2);

/** Lorentzian line of full width at half maximum fwhm and height height (1 by default). */
export const lorentzian = (x, center, fwhm, height = 1) => height / (1 + 4 * ((x - center) / fwhm) ** 2);

/** A Lorentzian fraction weighted at equal height, as the share of the area that is Lorentzian. */
export function etaToAreaFraction(eta) {
  const l = eta * LORENTZIAN_UNIT_AREA, g = (1 - eta) * GAUSSIAN_UNIT_AREA;
  return l + g === 0 ? 0 : l / (l + g);
}

/** The inverse of etaToAreaFraction: a share of the area as the fraction weighted at equal height. */
export function etaToHeightFraction(etaArea) {
  const l = etaArea / LORENTZIAN_UNIT_AREA, g = (1 - etaArea) / GAUSSIAN_UNIT_AREA;
  return l + g === 0 ? 0 : l / (l + g);
}

const checkFraction = eta => {
  if (!(eta >= 0 && eta <= 1)) throw new RangeError(`a Lorentzian fraction lies between 0 and 1, got ${eta}`);
  return eta;
};
const heightEta = (eta, fraction) => {
  if (fraction === 'height') return checkFraction(eta);
  if (fraction === 'area') return etaToHeightFraction(checkFraction(eta));
  throw new RangeError(`fraction is 'height' or 'area', got ${fraction}`);
};

/** Pseudo-Voigt: a Lorentzian and a Gaussian of one width and one height, weighed by eta. */
export function pseudoVoigt(x, center, fwhm, height, eta = 0.5, fraction = 'height') {
  const w = heightEta(eta, fraction);
  return w * lorentzian(x, center, fwhm, height) + (1 - w) * gaussian(x, center, fwhm, height);
}

/** Area of a pseudo-Voigt of this width, height and fraction. */
export const pseudoVoigtArea = (fwhm, height, eta, fraction = 'height') => {
  const w = heightEta(eta, fraction);
  return height * fwhm * (w * LORENTZIAN_UNIT_AREA + (1 - w) * GAUSSIAN_UNIT_AREA);
};

/**
 * erfc(x) · exp(x²) for x ≥ 0, the scaled complementary error function, which neither overflows nor underflows.
 * The Chebyshev fit of Numerical Recipes (erfcc), fractional error below 1.2 · 10⁻⁷ everywhere.
 */
export function erfcx(x) {
  if (x < 0) throw new RangeError(`erfcx is written for x ≥ 0, got ${x}`);
  const t = 1 / (1 + 0.5 * x);
  return t * Math.exp(-1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807
    + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
}

/** The complementary error function, from erfcx; fractional error below 1.2 · 10⁻⁷. */
export const erfc = x => (x >= 0 ? erfcx(x) * Math.exp(-x * x) : 2 - erfcx(-x) * Math.exp(-x * x));

/** The error function. */
export const erf = x => 1 - erfc(x);

/*
 * The Faddeeva function w(z) = exp(−z²) erfc(−iz) for Im z ≥ 0, by the rational expansion of Weideman (1994) with
 * 32 terms. Its real part over the real axis is the Voigt profile. The coefficients come from a discrete Fourier
 * transform, computed once when the module loads.
 */
const WEIDEMAN = (() => {
  const N = 32, M = 2 * N, M2 = 2 * M, L = Math.sqrt(N / Math.SQRT2);
  // the sampled function after fftshift: index n holds k = n for n < M and k = n − M2 above, k = −M set to zero
  const g = new Float64Array(M2);
  for (let n = 0; n < M2; n++) {
    const k = n < M ? n : n - M2;
    if (k === -M) continue;
    const t = L * Math.tan(k * Math.PI / M / 2);
    g[n] = Math.exp(-t * t) * (L * L + t * t);
  }
  // real part of the transform at the first N frequencies, divided by the number of samples
  const a = new Float64Array(N);
  for (let m = 1; m <= N; m++) {
    let re = 0;
    for (let n = 0; n < M2; n++) re += g[n] * Math.cos(2 * Math.PI * m * n / M2);
    a[m - 1] = re / M2;
  }
  return { L, a };
})();

/** Real part of w(x + iy) for y > 0. */
function faddeevaReal(x, y) {
  const { L, a } = WEIDEMAN;
  // d = L − i z = (L + y) − i x; Z = (L + i z) / (L − i z)
  const dr = L + y, di = -x, nr = L - y, ni = x, dd = dr * dr + di * di;
  const Zr = (nr * dr + ni * di) / dd, Zi = (ni * dr - nr * di) / dd;
  // p = Σ a_m Z^(m−1), by Horner from the highest power
  let pr = 0, pi = 0;
  for (let m = a.length - 1; m >= 0; m--) { const r = pr * Zr - pi * Zi + a[m]; pi = pr * Zi + pi * Zr; pr = r; }
  // w = 2 p / d² + 1 / (√π d)
  const d2r = dr * dr - di * di, d2i = 2 * dr * di, d2 = d2r * d2r + d2i * d2i;
  return 2 * (pr * d2r + pi * d2i) / d2 + (dr / dd) / Math.sqrt(Math.PI);
}

/**
 * Voigt profile: a Gaussian of width gaussianFwhm convolved with a Lorentzian of width lorentzianFwhm, area area.
 * Either width may be zero (then it is the other line); both zero is an error.
 */
export function voigt(x, center, gaussianFwhm, lorentzianFwhm, area = 1) {
  if (!(gaussianFwhm >= 0 && lorentzianFwhm >= 0 && gaussianFwhm + lorentzianFwhm > 0)) throw new RangeError(`Voigt widths must be ≥ 0 and not both zero, got ${gaussianFwhm}, ${lorentzianFwhm}`);
  if (gaussianFwhm === 0) return area * lorentzian(x, center, lorentzianFwhm) / (LORENTZIAN_UNIT_AREA * lorentzianFwhm);
  if (lorentzianFwhm === 0) return area * gaussian(x, center, gaussianFwhm) / (GAUSSIAN_UNIT_AREA * gaussianFwhm);
  const sigma = gaussianFwhm / Math.sqrt(2 * FOUR_LN2), gamma = lorentzianFwhm / 2, s2 = sigma * Math.SQRT2;
  return area * faddeevaReal((x - center) / s2, gamma / s2) / (sigma * Math.sqrt(2 * Math.PI));
}

/** FWHM of a Voigt profile from its two widths (Olivero and Longbothum 1977), to about 0.02 %. */
export const voigtFwhm = (gaussianFwhm, lorentzianFwhm) => 0.5346 * lorentzianFwhm + Math.sqrt(0.2166 * lorentzianFwhm ** 2 + gaussianFwhm ** 2);

/**
 * The pseudo-Voigt that approximates a Voigt of these two widths (Thompson, Cox and Hastings 1987): { fwhm, eta },
 * eta in the convention of fraction.
 */
export function voigtToPseudoVoigt(gaussianFwhm, lorentzianFwhm, fraction = 'height') {
  const g = gaussianFwhm, l = lorentzianFwhm;
  const fwhm = (g ** 5 + 2.69269 * g ** 4 * l + 2.42843 * g ** 3 * l ** 2 + 4.47163 * g ** 2 * l ** 3 + 0.07842 * g * l ** 4 + l ** 5) ** 0.2;
  const q = l / fwhm, etaArea = Math.min(Math.max(1.36603 * q - 0.47719 * q ** 2 + 0.11116 * q ** 3, 0), 1);
  if (fraction === 'area') return { fwhm, eta: etaArea };
  if (fraction === 'height') return { fwhm, eta: etaToHeightFraction(etaArea) };
  throw new RangeError(`fraction is 'height' or 'area', got ${fraction}`);
}

/** CasaXPS SGL(m): the pseudo-Voigt, scaled by its area; m as a fraction 0 to 1. */
export function gaussianLorentzianSum(x, center, fwhm, area, lorentzianFraction, fraction = 'height') {
  const w = heightEta(lorentzianFraction, fraction), u = (x - center) / fwhm;
  const shape = (1 - w) * Math.exp(-FOUR_LN2 * u * u) + w / (1 + 4 * u * u);
  return area / (fwhm * ((1 - w) * GAUSSIAN_UNIT_AREA + w * LORENTZIAN_UNIT_AREA)) * shape;
}

/** Area of exp(−4 ln2 (1 − m) u²) / (1 + 4 m u²): π / √b · erfcx(√(a / b)) with a = 4 ln2 (1 − m), b = 4 m. */
function productUnitArea(m) {
  if (m <= 0) return GAUSSIAN_UNIT_AREA;
  const a = FOUR_LN2 * (1 - m), b = 4 * m;
  return Math.PI / Math.sqrt(b) * erfcx(Math.sqrt(a / b));
}
const PRODUCT_WIDTH = new Map();
/** True FWHM of GL(m) in units of its shape parameter F, by bisection on the half maximum; 1 at m = 0 and m = 1. */
function productWidthFactor(m) {
  if (!PRODUCT_WIDTH.has(m)) {
    const f = u => Math.exp(-FOUR_LN2 * (1 - m) * u * u) / (1 + 4 * m * u * u) - 0.5;
    let lo = 0, hi = 1;
    for (let i = 0; i < 60; i++) { const mid = 0.5 * (lo + hi); if (f(mid) > 0) lo = mid; else hi = mid; }
    if (PRODUCT_WIDTH.size > 512) PRODUCT_WIDTH.clear();
    PRODUCT_WIDTH.set(m, lo + hi);
  }
  return PRODUCT_WIDTH.get(m);
}

/**
 * CasaXPS GL(m), its default: the product of a Gaussian and a Lorentzian, exp(−4 ln2 (1 − m) u²) / (1 + 4 m u²) with
 * u = (x − center) / F. fwhm is the true width of the curve; F is derived from it. m as a fraction 0 to 1.
 */
export function gaussianLorentzianProduct(x, center, fwhm, area, lorentzianFraction) {
  const m = checkFraction(lorentzianFraction), F = fwhm / productWidthFactor(m), u = (x - center) / F;
  return area / (F * productUnitArea(m)) * Math.exp(-FOUR_LN2 * (1 - m) * u * u) / (1 + 4 * m * u * u);
}

/** The width parameter w of a Fraser-Suzuki line of true width fwhm: fwhm · A / sinh A. */
const fraserSuzukiWidth = (fwhm, asymmetry) => (asymmetry === 0 ? fwhm : fwhm * asymmetry / Math.sinh(asymmetry));

/**
 * Fraser-Suzuki line: a Gaussian made asymmetric by a logarithm, h · exp{−ln 2 / A² · [ln(1 + 2A (x − center)/w)]²}
 * where the logarithm is defined, zero beyond. A = 0 is the Gaussian; A > 0 tails to high x. center is the
 * maximum and fwhm the true width; w = fwhm · A / sinh A. The usual line for TPR and thermal-analysis peaks.
 */
export function fraserSuzuki(x, center, fwhm, height, asymmetry) {
  if (!(fwhm > 0)) throw new RangeError(`fwhm must be positive, got ${fwhm}`);
  if (asymmetry === 0) return gaussian(x, center, fwhm, height);
  const argument = 1 + 2 * asymmetry * (x - center) / fraserSuzukiWidth(fwhm, asymmetry);
  return argument > 0 ? height * Math.exp(-Math.LN2 / asymmetry ** 2 * Math.log(argument) ** 2) : 0;
}
/** Area of a Fraser-Suzuki line: h · w · √(π / ln 2) / 2 · exp(A² / (4 ln 2)), exact. */
export const fraserSuzukiArea = (fwhm, height, asymmetry) => height * fraserSuzukiWidth(fwhm, asymmetry) * 0.5 * Math.sqrt(Math.PI / Math.LN2) * Math.exp(asymmetry ** 2 / (4 * Math.LN2));

/**
 * Exponentially modified Gaussian: a Gaussian of width gaussianFwhm centred at center, convolved with an exponential
 * decay of time constant tau (> 0 tails to high x, < 0 to low x, 0 is the Gaussian). Mean center + tau.
 */
export function exponentiallyModifiedGaussian(x, center, gaussianFwhm, tau, area = 1) {
  if (!(gaussianFwhm > 0)) throw new RangeError(`gaussianFwhm must be positive, got ${gaussianFwhm}`);
  const sigma = gaussianFwhm / Math.sqrt(2 * FOUR_LN2);
  if (tau === 0) return area * Math.exp(-0.5 * ((x - center) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI));
  if (tau < 0) return exponentiallyModifiedGaussian(2 * center - x, center, gaussianFwhm, -tau, area);
  const shifted = (x - center) / sigma, z = (sigma / tau - shifted) / Math.SQRT2;
  // left of the tail erfc is moderate and the scaled form is safe; deep in the tail the exponent is negative
  const core = z >= 0 ? Math.exp(-0.5 * shifted * shifted) * erfcx(z) : Math.exp(0.5 * (sigma / tau) ** 2 - shifted * sigma / tau) * erfc(z);
  return area / (2 * tau) * core;
}

/**
 * Log-normal distribution of x > 0: ln x normal with median ln(median) and standard deviation sigmaLn.
 * Mode median · exp(−sigmaLn²), mean median · exp(sigmaLn² / 2); zero for x ≤ 0.
 */
export function logNormal(x, median, sigmaLn, area = 1) {
  if (!(median > 0 && sigmaLn > 0)) throw new RangeError(`log-normal needs median > 0 and sigmaLn > 0, got ${median}, ${sigmaLn}`);
  if (x <= 0) return 0;
  return area / (x * sigmaLn * Math.sqrt(2 * Math.PI)) * Math.exp(-((Math.log(x) - Math.log(median)) ** 2) / (2 * sigmaLn * sigmaLn));
}

/** ln Γ(x) for x > 0 (Lanczos, g = 7). */
function lnGamma(x) {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1;
  let s = c[0];
  for (let i = 1; i < 9; i++) s += c[i] / (x + i);
  const t = x + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(s);
}
/** ∫₀^∞ (1 + 4u²)^−a du = √π Γ(a − ½) / (4 Γ(a)), finite for a > ½. */
const halfAreaOfPower = a => {
  if (!(a > 0.5)) throw new RangeError(`an LA exponent must exceed 0.5 for a finite area, got ${a}`);
  return Math.sqrt(Math.PI) / 4 * Math.exp(lnGamma(a - 0.5) - lnGamma(a));
};

/**
 * Unit-area LA shape on a uniform grid u (step du, through 0): (1 + 4u²)^−alpha for u > 0, ^−beta for u ≤ 0,
 * convolved with a unit-area Gaussian of FWHM gaussianFwhm (in units of the Lorentzian width).
 */
function asymmetricOnGrid(u, du, alpha, beta, gaussianFwhm) {
  const total = halfAreaOfPower(alpha) + halfAreaOfPower(beta), n = u.length;
  const base = Float64Array.from(u, v => (1 + 4 * v * v) ** -(v > 0 ? alpha : beta) / total);
  if (gaussianFwhm <= 0) return base;
  const sigma = gaussianFwhm / Math.sqrt(2 * FOUR_LN2), half = Math.ceil(6 * sigma / du);
  const kernel = Float64Array.from({ length: 2 * half + 1 }, (_, j) => Math.exp(-0.5 * (((j - half) * du) / sigma) ** 2));
  const ksum = kernel.reduce((s, v) => s + v, 0);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    const j0 = Math.max(0, half - i), j1 = Math.min(2 * half, half + n - 1 - i);
    for (let j = j0; j <= j1; j++) s += kernel[j] * base[i + j - half];
    out[i] = s / ksum;
  }
  return out;
}

/** FWHM of a sampled single peak, the half-maximum crossings linearly interpolated; NaN if it does not fall to half on both sides. */
export function fwhmOf(xs, ys) {
  let im = 0;
  for (let i = 1; i < ys.length; i++) if (ys[i] > ys[im]) im = i;
  const half = ys[im] / 2;
  let i = im; while (i > 0 && ys[i] >= half) i--;
  let j = im; while (j < ys.length - 1 && ys[j] >= half) j++;
  if (ys[i] >= half || ys[j] >= half) return NaN;
  const left = xs[i] + (half - ys[i]) * (xs[i + 1] - xs[i]) / (ys[i + 1] - ys[i]);
  const right = xs[j - 1] + (half - ys[j - 1]) * (xs[j] - xs[j - 1]) / (ys[j] - ys[j - 1]);
  return right - left;
}

const ASYM = new Map();
/** The unit-width LA on its grid, with its true FWHM; cached per (alpha, beta, Gaussian width). */
function asymmetricUnit(alpha, beta, gaussianFwhm) {
  const key = `${alpha}/${beta}/${gaussianFwhm}`;
  if (!ASYM.has(key)) {
    // the grid resolves the Gaussian in 60 steps but holds at most 20000 points: a narrower Gaussian is hardly a
    // convolution at all. Without it nothing is convolved, and lorentzianAsymmetric evaluates the power directly
    const R = 25, du = Math.max(Math.min(1, gaussianFwhm > 0 ? gaussianFwhm : 1) / 60, 2 * R / 20000), first = Math.floor(-R / du), last = Math.ceil(R / du);
    const u = Float64Array.from({ length: last - first + 1 }, (_, i) => (first + i) * du);
    const y = asymmetricOnGrid(u, du, alpha, beta, gaussianFwhm);
    if (ASYM.size > 64) ASYM.clear();
    const half = a => 0.5 * Math.sqrt(2 ** (1 / a) - 1);   // where (1 + 4u²)^−a is ½
    ASYM.set(key, { u, du, y, width: gaussianFwhm > 0 ? fwhmOf(u, y) : half(alpha) + half(beta) });
  }
  return ASYM.get(key);
}

/**
 * CasaXPS LA(alpha, beta, n): a Lorentzian raised to alpha above center and to beta below it, convolved with a
 * Gaussian of FWHM w · n / scale (w the Lorentzian width). fwhm is the width of the result; center the Lorentzian
 * centre. Returns the curve at every x of xs, scaled to area area. A smaller exponent is a longer tail.
 */
export function lorentzianAsymmetric(xs, center, fwhm, area, alpha, beta, gaussianWidthIndex, gaussianWidthScale = DEFAULT_GAUSSIAN_WIDTH_SCALE) {
  const U = asymmetricUnit(alpha, beta, gaussianWidthIndex / gaussianWidthScale), w = fwhm / U.width, n = U.u.length;
  return Float64Array.from(xs, x => {
    const r = (x - center) / w, k = (r - U.u[0]) / U.du, i = Math.floor(k);
    // outside the grid, and everywhere when nothing is convolved, the power itself
    if (i < 0 || i >= n - 1 || gaussianWidthIndex <= 0) return area / w * ((1 + 4 * r * r) ** -(r > 0 ? alpha : beta)) / (halfAreaOfPower(alpha) + halfAreaOfPower(beta));
    return area / w * (U.y[i] + (k - i) * (U.y[i + 1] - U.y[i]));
  });
}
