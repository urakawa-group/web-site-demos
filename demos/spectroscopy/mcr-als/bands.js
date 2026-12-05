/**
 * Does a band move, or do fixed bands trade places? A test on the data, with
 * no document in it.
 *
 * Two fixed bands whose amounts change give spectra that are mixtures of two
 * shapes. Scaled to the same area, every such spectrum is α s₁ + (1 − α) s₂:
 * the spectra lie on a straight line, and after taking off their mean one
 * component describes them. A band that moves has no such two shapes: its
 * scaled spectra follow a bent path, and a second component stands above the
 * noise. The test needs a region with no more than two species in it; three
 * fixed bands fill a plane and read as a moving one.
 *
 * bandTest(X, S, noise, { skip, thr }) → one entry per region, a region being
 * where the resolved spectra S have their bands (above 30 % of their maximum;
 * overlapping regions are one). Each entry:
 *   from, to     the region, as indices of the spectral grid
 *   comps        the components of S that have their band in it
 *   rows         the spectra used: those with enough signal in the region
 *   s            singular values of the scaled, centred spectra
 *   level        what noise alone gives as the largest of them
 *   bend         s[1] / s[0]: how far the path is from a straight line
 *   moves        s[1] stands above thr × level
 *   scores       [t₁, t₂] of every spectrum used: a line, or an arc
 */
import { svd } from '../../../assets/linalg.js';

export function bandTest(X, S, noise, { skip = [], thr = 2 } = {}) {
  const m = X[0].length, spans = [];
  S.forEach((s, k) => {
    if (skip.includes(k)) return;
    let top = 0; for (let j = 1; j < m; j++) if (s[j] > s[top]) top = j;
    if (!(s[top] > 0)) return;
    let a = top, b = top;
    while (a > 0 && s[a - 1] >= 0.3 * s[top]) a -= 1;
    while (b < m - 1 && s[b + 1] >= 0.3 * s[top]) b += 1;
    spans.push({ from: a, to: b, comps: [k] });
  });
  spans.sort((p, q) => p.from - q.from);
  const regions = [];
  for (const sp of spans) {
    const last = regions[regions.length - 1];
    if (last && sp.from <= last.to) { last.to = Math.max(last.to, sp.to); last.comps.push(...sp.comps); } else regions.push({ ...sp, comps: [...sp.comps] });
  }
  return regions.map(r => {
    const w = r.to - r.from + 1, cut = X.map(row => Array.from(row.slice(r.from, r.to + 1)));
    const area = cut.map(row => row.reduce((a, x) => a + x, 0)), most = Math.max(...area);
    const rows = area.map((a, i) => i).filter(i => area[i] > 0.2 * most && area[i] > 0);
    if (rows.length < 5 || w < 5) return { ...r, rows, s: [], level: 0, bend: 0, moves: false, scores: [] };
    const Y = rows.map(i => cut[i].map(x => x / area[i]));
    const mean = Array.from({ length: w }, (_, j) => Y.reduce((a, y) => a + y[j], 0) / Y.length);
    const f = svd(Y.map(y => y.map((x, j) => x - mean[j])));
    // the noise of a scaled spectrum is ε over its area: the level is that of independent noise of this size
    const eps = noise * Math.sqrt(rows.reduce((a, i) => a + 1 / (area[i] * area[i]), 0) / rows.length);
    const level = eps * (Math.sqrt(rows.length) + Math.sqrt(w));
    return {
      ...r, rows, s: Array.from(f.s.slice(0, 4)), level, bend: f.s[0] > 0 ? f.s[1] / f.s[0] : 0, moves: f.s[1] > thr * level,
      scores: rows.map((_, i) => [f.u[0][i] * f.s[0], f.u[1][i] * f.s[1]]),
    };
  });
}
