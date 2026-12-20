/**
 * Lineshapes | The Shapes, without the page: the settings, the cases with their texts, and solve(). No drawing and
 * no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   kind      the shape (lines.js SHAPES)
 *   eta, logRatio, m, tauOverSigma, sigmaLn, alpha, beta, n    the parameters, one per key; each shape reads its own
 *   scale     'height': the lines have the same height | 'area': the same area
 *   axis      'normalised': x as u = (x − x₀)/w, maximum at 0, width 1, amount 1 | 'absolute': x itself, with
 *   position, width, amount    x₀, w and the height or area (as scale says), used on the absolute axis
 *   yscale    'linear' | 'log', the y axis of panel 1 (display only)
 *   order     1 | 2, the derivative panel 2 shows (display only)
 *   sweep     the parameter that play sweeps and panel 4 runs over, or '' (display only)
 *   tempo     'slow' | 'fast', how fast play sweeps (display only)
 */
import { SHAPES, PARAM_DEFAULTS, lineOf, curveOf, tailBeyond, centresOf, spread, paramOf } from '../lines.js';

export const DISPLAY_ONLY = ['sweep', 'tempo', 'yscale', 'order'];
/** Position, width and amount: the parameters every shape has on the absolute axis. */
export const PLACE = [
  { key: 'position', sym: '*x*_0_', html: '<i>x</i>₀', min: -3, max: 3, def: 0, d: 2, what: 'where the maximum is' },
  { key: 'width', sym: '*w*', html: '<i>w</i>', min: 0.2, max: 3, def: 1, d: 2, what: 'full width at half maximum' },
  { key: 'amount', sym: '*a*', html: '<i>a</i>', min: 0.1, max: 3, def: 1, d: 2, what: 'height or area, as the scale says' },
];
export const LIMITS = { ...Object.fromEntries(Object.keys(PARAM_DEFAULTS).map(k => [k, [paramOf(k).min, paramOf(k).max]])), ...Object.fromEntries(PLACE.map(q => [q.key, [q.min, q.max]])) };
/** What play can sweep: the parameters of the shape, and on the absolute axis also position, width and amount. */
export const sweepable = s => [...SHAPES[s.kind].params, ...(s.axis === 'absolute' ? PLACE : [])];
const cs = (kind, o = {}) => ({ kind, ...PARAM_DEFAULTS, scale: 'height', axis: 'normalised', position: 0, width: 1, amount: 1, yscale: 'linear', order: 2, sweep: SHAPES[kind].params[0]?.key ?? '', tempo: 'slow', ...o });

export const CASES = [
  {
    id: 'gaussian', title: 'The Gaussian', s: cs('gaussian', { axis: 'absolute', scale: 'area', sweep: 'width' }),
    text: `<p>The bell curve on an absolute axis, with area 1. At 2 <i>w</i> from the maximum it has fallen to 1.5 · 10⁻⁵ of its height, and practically none of its area lies beyond: the tails are short.</p><p>Press play to run the width from 0.2 to 3: at the same area the top falls as 1/<i>w</i>, and panel 4 shows that the shape itself does not change.</p>`,
  },
  {
    id: 'lorentzian', title: 'The Lorentzian: Long Tails', s: cs('lorentzian', { axis: 'absolute', sweep: 'position', yscale: 'log' }),
    text: `<p>The same height and width, a different shape. At 2 <i>w</i> the Lorentzian still stands at 5.9 % of its height, 3855 times the Gaussian, and 15.6 % of its area lies farther out. Panel 1 is on its log axis here, and the difference is plain.</p><p>Press play to move the line along the axis.</p>`,
  },
  {
    id: 'pseudoVoigt', title: 'Pseudo-Voigt: From Gaussian to Lorentzian', s: cs('pseudoVoigt'),
    text: `<p>The pseudo-Voigt at <i>η</i> = 0.5, weighed at equal height. Press play: <i>η</i> runs from 0 to 1, and at equal height and width only the tails move. The height at area 1 falls from 0.939 to 0.637.</p>`,
  },
  {
    id: 'pseudoVoigtArea', title: 'The Same Sweep at Equal Area', s: cs('pseudoVoigt', { scale: 'area' }),
    text: `<p>The pseudo-Voigt again, now every line with area 1. More Lorentzian means more area in the tails, so the top comes down: at <i>η</i> = 1 it is 0.637, a third lower than the Gaussian. Fitting a band with the wrong fraction moves area between its top and its tails.</p>`,
  },
  {
    id: 'voigt', title: 'Voigt: Two Broadenings at Once', s: cs('voigt'),
    text: `<p>A Gaussian and a Lorentzian convolved, at equal widths <i>w</i><sub>L</sub> = <i>w</i><sub>G</sub> (log ratio 0). The result is 1.64 times as wide as either, not twice. Press play to run the ratio from 1/30 to 30: the shape goes from Gaussian to Lorentzian, as the pseudo-Voigt does, but by another path.</p>`,
  },
  {
    id: 'product', title: 'GL Product, the XPS Default', s: cs('product'),
    text: `<p>GL(30), the line CasaXPS fits by default. A product keeps the Gaussian tails much longer than a sum would: only 0.003 % of its area lies beyond 2 <i>w</i>. Press play to run <i>m</i> from 0 to 1; the tails stay short until <i>m</i> comes close to 1.</p>`,
  },
  {
    id: 'emg', title: 'EMG: A Tail to One Side', s: cs('emg'),
    text: `<p>A Gaussian convolved with an exponential of time constant <i>τ</i> = <i>σ</i>. The maximum stays at 0 here by construction; the mean lies 0.10 <i>w</i> behind it, on the side of the tail. Press play to run <i>τ</i>/<i>σ</i> from 0 to 3.</p>`,
  },
  {
    id: 'logNormal', title: 'Log-Normal: Sizes', s: cs('logNormal'),
    text: `<p>A size distribution with <i>s</i> = 0.5. Nothing is smaller than zero, and the tail runs to large sizes: the median lies 0.23 <i>w</i> above the maximum, the mean 0.36 <i>w</i>. Press play to run <i>s</i> from 0.05, almost a Gaussian, to 1.2.</p>`,
  },
  {
    id: 'asymmetric', title: 'LA(1.53, 243) of Ti 2p', s: cs('asymmetric', { sweep: 'alpha' }),
    text: `<p>The line fitted to Ti 2p in the MoO₃/TiO₂ series: a Lorentzian to the power 1.53 on both sides, convolved with a Gaussian of index 243. Its tails lie between the Gaussian and the Lorentzian: 3.0 % of its area beyond 2 <i>w</i>. Press play to run <i>α</i>, the exponent of the high side, from 0.6 to 5, and the line turns asymmetric.</p>`,
  },
];

const US = Array.from({ length: 601 }, (_, i) => -3 + i / 100), WIDE = Array.from({ length: 801 }, (_, i) => -8 + i / 50);
const XS = Array.from({ length: 601 }, (_, i) => -6 + i / 50), XS_WIDE = Array.from({ length: 801 }, (_, i) => -15 + i * 30 / 800);
const DS = Array.from({ length: 121 }, (_, i) => i / 20);
/** First and second derivative of a sampled curve on an even grid, by central differences (ends copied). */
function derivativesOf(xs, ys) {
  const h = xs[1] - xs[0], n = ys.length, d1 = new Float64Array(n), d2 = new Float64Array(n);
  for (let i = 1; i < n - 1; i++) { d1[i] = (ys[i + 1] - ys[i - 1]) / (2 * h); d2[i] = (ys[i + 1] - 2 * ys[i] + ys[i - 1]) / (h * h); }
  d1[0] = d1[1]; d1[n - 1] = d1[n - 2]; d2[0] = d2[1]; d2[n - 1] = d2[n - 2];
  return { d1, d2 };
}
const peakOf = ys => ys.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** Share of the area beyond ±d for every d of DS, from one fine grid: the curve folded onto u ≥ 0 and summed. */
function tailsOf(line) {
  const step = 0.0025, n = 6 / step, us = Array.from({ length: n + 1 }, (_, i) => i * step);
  const right = line.at(us), left = line.at(us.map(v => -v)), inside = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) inside[i] = inside[i - 1] + 0.5 * step * (right[i - 1] + left[i - 1] + right[i] + left[i]);
  return DS.map(d => Math.max(0, 1 - inside[Math.round(d / step)]));
}

const REF = { gaussian: lineOf('gaussian', {}), lorentzian: lineOf('lorentzian', {}) };
const REF_TAILS = { gaussian: tailsOf(REF.gaussian), lorentzian: tailsOf(REF.lorentzian) };

/**
 * A line drawn on the axis of the settings: over u (normalised) or over x (absolute, with position, width and
 * amount). Returns the values at xs.
 */
function drawn(line, s, xs) {
  if (s.axis !== 'absolute') return curveOf(line, xs, s.scale);
  const k = s.scale === 'height' ? s.amount : s.amount / s.width;
  return curveOf(line, xs.map(x => (x - s.position) / s.width), s.scale).map(v => v * k);
}
/** The height of the top of a line as drawn: 1 or the amount at the same height, its height at that area else. */
const topOf = (line, s) => {
  const area = s.axis === 'absolute' ? s.amount / s.width : 1;
  return s.scale === 'height' ? (s.axis === 'absolute' ? s.amount : 1) : line.height * area;
};

/**
 * The line of the settings on the axis and on a wider stretch of it (panel 1, linear and log), its derivatives (panel 2), the two references at
 * the same position, width and amount, its tails, and over the swept parameter the highest top (so the plots do
 * not rescale while play runs) and the unit-area height and tail share at 21 values. cache: a Map kept between
 * calls for what does not depend on the swept value.
 */
export function solve(s, cache = new Map()) {
  const line = lineOf(s.kind, s), q = sweepable(s).find(p => p.key === s.sweep) ?? null;
  const key = JSON.stringify({ ...s, [s.sweep]: 0, tempo: 0 });
  if (!cache.has(key)) {
    if (cache.size > 40) cache.clear();
    const values = q ? spread(q, 21) : [], own = q && !PLACE.includes(q);
    const lines = values.map(v => ({ v, L: own ? lineOf(s.kind, { ...s, [q.key]: v }) : line, s: { ...s, [q.key]: v } }));
    const across = lines.map(({ v, L }) => ({ v, height: L.height, tail: tailBeyond(L, 2) }));
    const top = Math.max(topOf(line, s), ...lines.map(o => topOf(o.L, o.s)), ...Object.values(REF).map(L => topOf(L, s)));
    // the largest first and second derivative over the sweep and of the references, so panel 2 does not rescale
    const xs = s.axis === 'absolute' ? XS : US, slopes = [...lines.map(o => drawn(o.L, o.s, xs)), drawn(line, s, xs), ...Object.values(REF).map(L => drawn(L, s, xs))].map(y => derivativesOf(xs, y));
    cache.set(key, { across, top, steepest: { 1: Math.max(...slopes.map(d => peakOf(d.d1))), 2: Math.max(...slopes.map(d => peakOf(d.d2))) } });
  }
  const { across, top, steepest } = cache.get(key), abs = s.axis === 'absolute';
  const near = abs ? XS : US, wide = abs ? XS_WIDE : WIDE;
  const refs = Object.fromEntries(Object.entries(REF).map(([k, L]) => { const y = drawn(L, s, near); return [k, { near: y, wide: drawn(L, s, wide), tails: REF_TAILS[k], ...derivativesOf(near, y) }]; }));
  const curve = drawn(line, s, near);
  const atTwo = curveOf(line, [-2, 2], 'height');
  return {
    line, sweep: q, us: near, wide, ds: DS, near: curve, far: drawn(line, s, wide), tails: tailsOf(line), ...derivativesOf(near, curve), steepest,
    refs, across, top: Math.max(top, topOf(line, s)), centres: centresOf(line),
    table: { height: line.height, areaAtHeight: 1 / line.height, below: atTwo[0], above: atTwo[1], tail1: tailBeyond(line, 1), tail2: tailBeyond(line, 2), tail3: tailBeyond(line, 3) },
  };
}
