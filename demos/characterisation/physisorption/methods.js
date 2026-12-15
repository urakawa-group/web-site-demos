/**
 * What an instrument report computes from an N₂ isotherm, written out: BET with the Rouquerol criteria, the
 * t-plot, the total pore volume, and the BJH pore size distribution. No page and no document in here.
 * Amounts n in cm³ g⁻¹ at STP, x = p/p°, lengths in nm.
 */
import { STP_TO_LIQ, AREA_PER_STP, FILMS, kelvin } from './sorption.js';

/** Least squares line y = s x + i with the correlation coefficient r. */
export function line(xs, ys) {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let k = 0; k < n; k++) { sxx += (xs[k] - mx) ** 2; sxy += (xs[k] - mx) * (ys[k] - my); syy += (ys[k] - my) ** 2; }
  const s = sxy / sxx;
  return { s, i: my - s * mx, r: sxy / Math.sqrt(sxx * syy), n };
}
/** x at which a rising series ys first reaches y, between its points; null if it never does. */
const reach = (xs, ys, y) => { for (let k = 1; k < xs.length; k++) if ((ys[k - 1] - y) * (ys[k] - y) <= 0 && ys[k] !== ys[k - 1]) return xs[k - 1] + (xs[k] - xs[k - 1]) * (y - ys[k - 1]) / (ys[k] - ys[k - 1]); return null; };

/**
 * BET over the points with lo ≤ x ≤ hi of the adsorption branch.
 *   y = x / [n (1 − x)] = 1/(n_m C) + (C − 1)/(n_m C) · x,   n_m = 1/(s + i),   C = s/i + 1,   a = n_m N_A σ
 * Returns the fit, the transform n(1 − x) of every point, and the two criteria and two checks of Rouquerol et al.
 */
export function bet(x, n, lo, hi) {
  const idx = x.map((_, k) => k).filter(k => x[k] >= lo - 1e-9 && x[k] <= hi + 1e-9);
  const y = x.map((v, k) => v / (n[k] * (1 - v))), rouq = x.map((v, k) => n[k] * (1 - v));
  if (idx.length < 3) return { idx, y, rouq, ok: false };
  const fit = line(idx.map(k => x[k]), idx.map(k => y[k])), nm = 1 / (fit.s + fit.i), C = fit.s / fit.i + 1;
  const xm = C > 0 ? 1 / (Math.sqrt(C) + 1) : null, xnm = reach(x, n, nm);
  const rising = idx.slice(1).every((k, j) => rouq[k] > rouq[idx[j]]);
  const peak = rouq.indexOf(Math.max(...rouq));
  return {
    idx, y, rouq, ok: true, ...fit, nm, C, area: nm * AREA_PER_STP, xm, xnm, xPeak: x[peak],
    criteria: { positive: C > 0, rising, inside: xnm != null && xnm >= x[idx[0]] && xnm <= x[idx.at(-1)], agrees: xm != null && xnm != null && Math.abs(xm / xnm - 1) <= 0.1 },
  };
}

/**
 * t-plot: n against the film thickness t(x) of a flat surface; a line through the points with tLo ≤ t ≤ tHi.
 *   n = s t + i,   a_ext = 10³ · 0.0015468 · s,   V_micro = 0.0015468 · i
 */
export function tPlot(x, n, tLo, tHi, film = FILMS.hj) {
  const t = x.map(film), idx = t.map((_, k) => k).filter(k => t[k] >= tLo - 1e-9 && t[k] <= tHi + 1e-9);
  if (idx.length < 3) return { t, idx, ok: false };
  const fit = line(idx.map(k => t[k]), idx.map(k => n[k]));
  return { t, idx, ok: true, ...fit, aExt: fit.s * STP_TO_LIQ * 1e3, vMicro: fit.i * STP_TO_LIQ };
}

/** Total pore volume: everything adsorbed at the top point, taken as liquid (Gurvich). */
export const totalVolume = n => Math.max(...n) * STP_TO_LIQ;
/** The width of cylinders with volume V (cm³ g⁻¹) and wall area a (m² g⁻¹): 4V/a, in nm. */
export const meanWidth = (V, a) => 4e3 * V / a;

/**
 * BJH: the isotherm walked down from the top point. Between two points x₀ > x₁ the pores of one width class
 * empty; what leaves is their cores plus the thinning of the film in every class emptied before
 * (Barrett, Joyner and Halenda, Eq. 8, every class tracked by itself).
 *   meniscus  2 hemispherical (desorption; also what a TriStar uses on adsorption), 1 cylindrical
 * Returns the classes { w, wLo, wHi, V, A, dens } with dens = dV/dlog₁₀w, between wMin and wMax, and the sums.
 */
export function bjh(x, n, { meniscus = 2, film = FILMS.hj, wMin = 1.7, wMax = 300 } = {}) {
  const order = x.map((_, k) => k).sort((a, b) => x[b] - x[a]), xs = order.map(k => x[k]), V = order.map(k => n[k] * STP_TO_LIQ);
  const R = xs.map(v => kelvin(v, meniscus) + film(v)), t = xs.map(film), cls = [];
  for (let i = 1; i < xs.length; i++) {
    if (2 * R[i] < wMin) break;
    const r = (R[i - 1] + R[i]) / 2;
    // the film thins from t[i−1] to t[i] in every class already empty: that liquid is not from this class
    let thin = 0;
    for (const c of cls) thin += c.V / (c.r * c.r) * ((c.r - t[i]) ** 2 - (c.r - t[i - 1]) ** 2);
    const Vi = Math.max(0, (V[i - 1] - V[i] - thin) * r * r / ((r - t[i]) ** 2));
    cls.push({ r, w: 2 * r, wLo: 2 * R[i], wHi: 2 * R[i - 1], V: Vi, A: 2e3 * Vi / r, dens: Vi / Math.log10(R[i - 1] / R[i]) });
  }
  const kept = cls.filter(c => c.w <= wMax), volume = kept.reduce((a, c) => a + c.V, 0), area = kept.reduce((a, c) => a + c.A, 0);
  const top = kept.reduce((a, c) => (c.dens > a.dens ? c : a), { dens: 0, w: NaN });
  return { classes: kept, volume, area, mode: top.w, mean: area > 0 ? meanWidth(volume, area) : NaN };
}
