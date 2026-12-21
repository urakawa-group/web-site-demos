/**
 * What an instrument report computes from an N₂ isotherm, written out: the isotherm equations it fits as a line
 * (BET with the Rouquerol criteria, Langmuir, Freundlich, Temkin), the t-plot, the total pore volume, and the BJH
 * pore size distribution. No page and no document in here.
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

export const P0 = 760;                        // mmHg, the saturation pressure the page takes: turns x into a pressure
export const RT = 8.314462618e-3 * 77.35;     // kJ mol⁻¹ at the temperature of the bath, 77.35 K

/**
 * The isotherm equations a report fits as a line, each in the form a TriStar report computes it (checked against
 * two such reports: slope, intercept and every value below agree to the printed digits). p = x P0 in mmHg.
 *   X, Y    the coordinates in which the equation is a line Y = s X + i
 *   x       the relative pressure of a coordinate X (the inverse of X)
 *   of      what the line gives
 *   curve   the amount adsorbed the fitted equation predicts at x
 */
export const FITS = {
  bet: {
    name: 'BET', X: x => x, Y: (x, n) => x / (n * (1 - x)), x: X => X,
    of: ({ s, i }) => ({ nm: 1 / (s + i), C: s / i + 1, area: AREA_PER_STP / (s + i) }),
    curve: (x, r) => r.nm * r.C * x / ((1 - x) * (1 - x + r.C * x)),
  },
  langmuir: {
    name: 'Langmuir', X: x => x * P0, Y: (x, n) => x * P0 / n, x: X => X / P0,
    of: ({ s, i }) => ({ nm: 1 / s, b: s / i, area: AREA_PER_STP / s }),
    curve: (x, r) => r.nm * r.b * x * P0 / (1 + r.b * x * P0),
  },
  freundlich: {
    name: 'Freundlich', X: x => Math.log10(x * P0), Y: (x, n) => Math.log10(n), x: X => 10 ** X / P0,
    of: ({ s, i }) => ({ m: 1 / s, qc: 10 ** i }),
    curve: (x, r) => r.qc * (x * P0) ** (1 / r.m),
  },
  temkin: {
    name: 'Temkin', X: x => Math.log(x * P0), Y: (x, n) => n, x: X => Math.exp(X) / P0,
    of: ({ s, i }) => ({ qa: RT / s, A: Math.exp(i / s) }),
    curve: (x, r) => RT / r.qa * Math.log(r.A * x * P0),
  },
};

/**
 * One of FITS over the points with lo ≤ x ≤ hi. Returns the coordinates X, Y of every point, the indices idx of
 * the fitted ones, the line (s, i, r) and what it gives; ok: false with fewer than three points.
 */
export function fit(kind, x, n, lo, hi) {
  const def = FITS[kind], idx = x.map((_, k) => k).filter(k => x[k] >= lo - 1e-9 && x[k] <= hi + 1e-9);
  const X = x.map(def.X), Y = x.map((v, k) => def.Y(v, n[k]));
  if (idx.length < 3) return { kind, idx, X, Y, ok: false };
  const l = line(idx.map(k => X[k]), idx.map(k => Y[k]));
  return { kind, idx, X, Y, ok: true, ...l, ...def.of(l) };
}

/**
 * BET with the transform n(1 − x) of every point and the two criteria and two checks of Rouquerol et al.
 *   y = x / [n (1 − x)] = 1/(n_m C) + (C − 1)/(n_m C) · x,   n_m = 1/(s + i),   C = s/i + 1,   a = n_m N_A σ
 */
export function bet(x, n, lo, hi) {
  const B = fit('bet', x, n, lo, hi), rouq = x.map((v, k) => n[k] * (1 - v));
  if (!B.ok) return { ...B, rouq };
  const { idx, nm, C } = B, xm = C > 0 ? 1 / (Math.sqrt(C) + 1) : null, xnm = reach(x, n, nm);
  const rising = idx.slice(1).every((k, j) => rouq[k] > rouq[idx[j]]);
  return {
    ...B, rouq, xm, xnm, xPeak: x[rouq.indexOf(Math.max(...rouq))],
    criteria: { positive: C > 0, rising, inside: xnm != null && xnm >= x[idx[0]] && xnm <= x[idx.at(-1)], agrees: xm != null && xnm != null && Math.abs(xm / xnm - 1) <= 0.1 },
  };
}

/**
 * Single-point BET: the BET line forced through the origin (C taken as infinite) and the one measured point nearest
 * x = at, so n_m = n (1 − x). Many supplier certificates quote this area. Against the line through many points it
 * reads low by the factor 1/[1 + (1 − x)/(C x)], with the C of that line.
 */
export function singlePoint(x, n, at = 0.3) {
  if (!x.length) return { ok: false };
  const k = x.reduce((b, v, j) => (Math.abs(v - at) < Math.abs(x[b] - at) ? j : b), 0), nm = n[k] * (1 - x[k]);
  return { ok: true, k, x: x[k], n: n[k], nm, area: nm * AREA_PER_STP, s: 1 / nm, i: 0 };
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

/**
 * The isotherm read by eye, as numbers: the condensation step, the steepest rise of the adsorption points between
 * x = 0.1 and 0.95, and the loop, where the desorption points lie more than `open` (a share of the highest amount)
 * above the adsorption branch at the same x. Returns { step, loopLo, loopHi, gap }: gap is the widest
 * difference as that share; loopLo and loopHi are null when the loop is closed everywhere.
 */
export function stepAndLoop(ads, des, open = 0.01) {
  const k = ads.x.map((_, i) => i).filter(i => ads.x[i] > 0.1 && ads.x[i] < 0.95);
  let step = null, best = -Infinity;
  for (let j = 1; j < k.length; j++) { const a = k[j - 1], b = k[j], slope = (ads.n[b] - ads.n[a]) / (ads.x[b] - ads.x[a]); if (slope > best) { best = slope; step = (ads.x[a] + ads.x[b]) / 2; } }
  const top = Math.max(...ads.n), xa = ads.x, na = ads.n;
  // the adsorption branch at a pressure of the desorption branch, linear between its points
  const adsAt = x => { for (let i = 1; i < xa.length; i++) if (x <= xa[i]) return na[i - 1] + (na[i] - na[i - 1]) * (x - xa[i - 1]) / (xa[i] - xa[i - 1]); return na.at(-1); };
  const inside = des.x.map((x, i) => [x, (des.n[i] - adsAt(x)) / top]).filter(([x]) => x > xa[0] && x < xa.at(-1));
  const opened = inside.filter(([, g]) => g > open).map(([x]) => x);
  return { step, loopLo: opened.length ? Math.min(...opened) : null, loopHi: opened.length ? Math.max(...opened) : null, gap: Math.max(0, ...inside.map(([, g]) => g)) };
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
 * Each class also keeps the numbers of its step, for a page that walks through them: the two pressures x0 > x1,
 * the Kelvin radii rK0, rK1 and films t0, t1 there, the liquid that left between them (dV) and the part of it that
 * is film thinning in the classes emptied before (thin).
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
    cls.push({ r, w: 2 * r, wLo: 2 * R[i], wHi: 2 * R[i - 1], V: Vi, A: 2e3 * Vi / r, dens: Vi / Math.log10(R[i - 1] / R[i]),
      x0: xs[i - 1], x1: xs[i], rK0: R[i - 1] - t[i - 1], rK1: R[i] - t[i], t0: t[i - 1], t1: t[i], dV: V[i - 1] - V[i], thin });
  }
  const kept = cls.filter(c => c.w <= wMax), volume = kept.reduce((a, c) => a + c.V, 0), area = kept.reduce((a, c) => a + c.A, 0);
  const top = kept.reduce((a, c) => (c.dens > a.dens ? c : a), { dens: 0, w: NaN });
  return { classes: kept, volume, area, mode: top.w, mean: area > 0 ? meanWidth(volume, area) : NaN };
}
