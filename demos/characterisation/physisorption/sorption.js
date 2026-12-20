/**
 * N₂ physisorption at 77 K in the classical (Kelvin) picture: a film on every wall, and capillary condensation
 * in cylinders where the core left by the film equals the Kelvin radius. The engine of the physisorption pages;
 * no page and no document in here.
 *
 *   film thickness (Harkins-Jura form)   t = [13.99 / (0.034 − log₁₀ x)]^½ Å
 *   film thickness (Halsey)              t = 3.54 [5 / ln(1/x)]^⅓ Å
 *   Kelvin radius                        r_K = (n/2) · 0.953 nm / ln(1/x)     n = 2 hemispherical, 1 cylindrical
 *   a cylinder fills or empties where    r_p − t(x) = r_K(x)
 *
 * with x = p/p°. Lengths in nm, pore volumes as liquid in cm³ g⁻¹, areas in m² g⁻¹. The constants are those of
 * the Micromeritics TriStar report, so the analyses (methods.js) return the numbers such a report prints.
 */
import { logNormal } from '../../../assets/lineshapes.js';
export const A_KELVIN = 0.953;         // nm, 2γV_m/(RT) of N₂ at 77 K
export const STP_TO_LIQ = 0.0015468;   // cm³ of liquid N₂ per cm³ of gas at STP
export const SIGMA_N2 = 0.162;         // nm², area of one N₂ in the monolayer
export const AREA_PER_STP = 6.02214076e23 * SIGMA_N2 * 1e-18 / 22414;   // m² covered by a monolayer of 1 cm³ STP: 4.3526
export const X_CAV = 0.42;             // p/p° at which liquid N₂ cavitates at 77 K
export const W_CAV = 5;                // nm, necks narrower than this let the body cavitate instead of blocking it
export const W_HYST = 4;               // nm, cylinders narrower than this fill and empty at one pressure
export const SMOOTH = 0.004;           // width in p/p° of every transition: the pores of one class are not identical

/** The thickness curves, t(x) in nm. */
export const FILMS = {
  hj: x => Math.sqrt(13.99 / (0.034 - Math.log10(x))) / 10,
  halsey: x => 0.354 * Math.cbrt(5 / Math.log(1 / x)),
};
export const FILM_NAME = { hj: 'Harkins-Jura', halsey: 'Halsey' };

/** Kelvin radius in nm; n = 2 for a hemispherical meniscus (emptying), 1 for a cylindrical one (filling an open cylinder). */
export const kelvin = (x, n = 2) => (n / 2) * A_KELVIN / Math.log(1 / x);
/** The width 2(r_K + t) of the cylinders that empty (n = 2) or fill (n = 1) at x. */
export const widthAt = (x, n = 2, film = FILMS.hj) => 2 * (kelvin(x, n) + film(x));

/**
 * The width of the open cylinders that fill at x on the adsorption branch, as the solid of this model fills them:
 * wider than W_HYST behind a cylindrical meniscus (n = 1), narrower ones at the hemispherical pressure (n = 2), at
 * which they also empty. Between the two pressures of a W_HYST cylinder nothing fills, and the width stays there.
 */
export function fillWidth(x, film = FILMS.hj) {
  const w = widthAt(x, 1, film);
  return w > W_HYST ? w : Math.min(W_HYST, widthAt(x, 2, film));
}
/** The pressure at which an open cylinder of width w fills: the inverse of fillWidth. */
export const fillPressure = (w, film = FILMS.hj) => transition(w / 2, w > W_HYST ? 1 : 2, film);

/** p/p° at which a cylinder of radius r fills or empties: r − t(x) = r_K(x), by bisection in ln(1/x). */
export function transition(r, n = 2, film = FILMS.hj) {
  const f = u => r - film(Math.exp(-u)) - (n / 2) * A_KELVIN / u;   // rises with u = ln(1/x)
  let lo = 1e-12, hi = Math.log(1e8);
  if (f(hi) < 0) return 1e-8;   // narrower than the film itself: full from the start
  for (let i = 0; i < 70; i++) { const mid = Math.sqrt(lo * hi); if (f(mid) < 0) lo = mid; else hi = mid; }
  return Math.exp(-Math.sqrt(lo * hi));
}

/**
 * Pore classes of a log-normal volume distribution in the width: n classes over ± 4 s around the median.
 * Returns { w, v, dens }: widths, pore volume per class, and dV/dlog₁₀w on the same grid.
 */
export function lognormal(median, s, volume, n = 120) {
  const w = new Float64Array(n), v = new Float64Array(n), dens = new Float64Array(n), a = Math.log(median) - 4 * s, d = 8 * s / (n - 1);
  let sum = 0;
  for (let i = 0; i < n; i++) { const lw = a + i * d; w[i] = Math.exp(lw); v[i] = w[i] * logNormal(w[i], median, s); sum += v[i]; }   // volume per step in ln w: w · dV/dw
  for (let i = 0; i < n; i++) { v[i] *= volume / sum; dens[i] = v[i] / (d / Math.LN10); }
  return { w, v, dens };
}

const sigmoid = z => 0.5 * (1 + Math.tanh(0.5 * z));
/**
 * The film of a surface that attracts the adsorbate weakly: 0.354 nm per layer of a BET isotherm with a small
 * constant C (below 2 it has no knee: isotherm types III and V). Held at its value of x = 0.95 above that.
 */
export const weakFilm = C => x => { const v = Math.min(x, 0.95);   // a BET film diverges towards x = 1
  return 0.354 * C * v / ((1 - v) * (1 - v + C * v)); };
const LAYERS = [0.05, 0.15, 0.3, 0.5, 0.7].map(Math.log);
/** The film of a uniform surface that is covered layer by layer, one layer of 0.354 nm per step (isotherm type VI). */
export const layerFilm = x => 0.354 * LAYERS.reduce((a, l) => a + sigmoid((Math.log(x) - l) / 0.05), 0);

/**
 * A population of cylinders, q = { w, s, V, shape, neck, ns }, as classes with the pressure at which each fills
 * (ads) and empties (des).
 *   shape 'open'    open at both ends: fills with the cylindrical meniscus, empties with the hemispherical one;
 *                   narrower than W_HYST it does both at the hemispherical pressure
 *   shape 'closed'  one end closed: both at the hemispherical pressure, no loop
 *   shape 'necks'   bodies that empty only through a neck: when the neck does (pore blocking), or at X_CAV when
 *                   the neck is narrower than W_CAV (cavitation); they fill like open cylinders. The necks have
 *                   the median width `neck` and, with ns > 0, a log-normal spread of their own: every body
 *                   class then comes with every neck class
 * Returns { w, v, ads, des, body, fillsAt, emptiesAt }: body is the distribution of the bodies alone,
 * fillsAt and emptiesAt the two pressures of the median pore behind the median neck.
 */
export function population(q, film = FILMS.hj) {
  const necks = q.shape === 'necks', spread = necks && q.ns > 0, body = lognormal(q.w, q.s, q.V, spread ? 40 : 120);
  const own = w => transition(w / 2, 2, film), fills = w => (q.shape !== 'closed' ? fillPressure(w, film) : own(w));
  // a body behind a narrower neck stays full below its own pressure: until the neck empties, or the liquid cavitates
  const behind = (w, xOwn, neck, xNeck) => (neck < w ? Math.min(xOwn, neck < W_CAV ? X_CAV : xNeck) : xOwn);
  const neckCls = spread ? lognormal(q.neck, q.ns, 1, 40) : { w: [q.neck], v: [1] }, xNecks = necks ? Array.from(neckCls.w, own) : [0];
  const n = body.w.length * neckCls.w.length, out = { w: new Float64Array(n), v: new Float64Array(n), ads: new Float64Array(n), des: new Float64Array(n) };
  for (let i = 0, k = 0; i < body.w.length; i++) {
    const w = body.w[i], xOwn = own(w), xFill = fills(w);
    for (let j = 0; j < neckCls.w.length; j++, k++) { out.w[k] = w; out.v[k] = body.v[i] * neckCls.v[j]; out.ads[k] = xFill; out.des[k] = necks ? behind(w, xOwn, neckCls.w[j], xNecks[j]) : xOwn; }
  }
  return { ...out, body, fillsAt: fills(q.w), emptiesAt: necks ? behind(q.w, own(q.w), q.neck, own(q.neck)) : own(q.w) };
}

/** Liquid volume held at x by cylinder classes that are full above xFill: the film below it, the whole pore above. */
export function uptake(x, { w, v }, xFill, film = FILMS.hj) {
  const t = film(x);
  let sum = 0;
  for (let i = 0; i < w.length; i++) {
    const r = w[i] / 2, core = Math.max(r - t, 0) / r, filmed = v[i] * (1 - core * core);
    sum += filmed + sigmoid((x - xFill[i]) / SMOOTH) * (v[i] - filmed);
  }
  return sum;
}
/** Liquid volume of the film on an open surface of `area` m² g⁻¹: 1 m² · 1 nm = 10⁻³ cm³. */
export const externalFilm = (x, area, film = FILMS.hj) => area * film(x) * 1e-3;
/** Micropores as a Langmuir term: full long before the first layer on the open surface is complete. */
export const langmuir = (x, volume, K) => volume * K * x / (1 + K * x);

/** The points of a measurement: adsorption rising (dense at low pressure, as an instrument table), desorption falling. */
export function pressureGrid(nLow = 18, nAds = 45, nDes = 45, xMin = 0.001, xTop = 0.995) {
  const ads = [];
  for (let i = 0; i < nLow; i++) ads.push(xMin * (0.05 / xMin) ** (i / nLow));
  for (let i = 0; i < nAds; i++) ads.push(0.05 + (xTop - 0.05) * i / (nAds - 1));
  const des = Array.from({ length: nDes }, (_, i) => xTop - (xTop - 0.1) * i / (nDes - 1));
  return { ads, des };
}
