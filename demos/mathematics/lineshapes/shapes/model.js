/**
 * Lineshapes | The Shapes, without the page: the settings, the cases with their texts, and solve(). No drawing and
 * no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   kind      the shape (lines.js SHAPES)
 *   eta, logRatio, m, tauOverSigma, sigmaLn, alpha, beta, n    the parameters, one per key; each shape reads its own
 *   scale     'height': every line height 1 | 'area': every line area 1
 *   sweep     the parameter that play sweeps and panel 4 runs over, or '' (display only)
 *   tempo     'slow' | 'normal', how fast play sweeps (display only)
 */
import { SHAPES, PARAM_DEFAULTS, lineOf, curveOf, tailBeyond, centresOf, spread, paramOf } from '../lines.js';

export const DISPLAY_ONLY = ['sweep', 'tempo'];
export const LIMITS = Object.fromEntries(Object.keys(PARAM_DEFAULTS).map(k => [k, [paramOf(k).min, paramOf(k).max]]));
const cs = (kind, o = {}) => ({ kind, ...PARAM_DEFAULTS, scale: 'height', sweep: SHAPES[kind].params[0]?.key ?? '', tempo: 'slow', ...o });

export const CASES = [
  {
    id: 'gaussian', title: 'The Gaussian', s: cs('gaussian'),
    text: `<p>The bell curve, drawn with its full width at half maximum <i>w</i> = 1. At 2 <i>w</i> from the maximum it has fallen to 1.5 · 10⁻⁵ of its height, and practically none of its area lies beyond: the tails are short.</p><p>The grey lines are the Gaussian and the Lorentzian at the same height and width; here the first lies under the red one.</p>`,
  },
  {
    id: 'lorentzian', title: 'The Lorentzian: Long Tails', s: cs('lorentzian'),
    text: `<p>The same height and width, a different shape. At 2 <i>w</i> the Lorentzian still stands at 5.9 % of its height, 3855 times the Gaussian, and 15.6 % of its area lies farther out. On the log axis of panel 2 the difference is plain.</p>`,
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
const DS = Array.from({ length: 121 }, (_, i) => i / 20);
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
 * The line of the settings on u (panel 1) and on a wider u (panel 2), the two references, its tails, and over the
 * swept parameter a family of nine lines and the unit-area height and tail share at 21 values. cache: a Map kept
 * between calls for what does not depend on the swept value.
 */
export function solve(s, cache = new Map()) {
  const line = lineOf(s.kind, s), q = s.sweep && SHAPES[s.kind].params.some(p => p.key === s.sweep) ? paramOf(s.sweep) : null;
  const key = JSON.stringify({ ...s, [s.sweep]: 0, tempo: 0 });
  if (!cache.has(key)) {
    if (cache.size > 40) cache.clear();
    const family = q ? spread(q, 9).map(v => { const L = lineOf(s.kind, { ...s, [q.key]: v }); return { v, near: curveOf(L, US, s.scale), wide: curveOf(L, WIDE, s.scale) }; }) : [];
    const across = q ? spread(q, 21).map(v => { const L = lineOf(s.kind, { ...s, [q.key]: v }); return { v, height: L.height, tail: tailBeyond(L, 2) }; }) : [];
    cache.set(key, { family, across });
  }
  const { family, across } = cache.get(key);
  const refs = Object.fromEntries(Object.entries(REF).map(([k, L]) => [k, { near: curveOf(L, US, s.scale), wide: curveOf(L, WIDE, s.scale), tails: REF_TAILS[k] }]));
  const atTwo = curveOf(line, [-2, 2], 'height');
  return {
    line, sweep: q, us: US, wide: WIDE, ds: DS, near: curveOf(line, US, s.scale), far: curveOf(line, WIDE, s.scale), tails: tailsOf(line),
    refs, family, across, centres: centresOf(line),
    table: { height: line.height, areaAtHeight: 1 / line.height, below: atTwo[0], above: atTwo[1], tail1: tailBeyond(line, 1), tail2: tailBeyond(line, 2), tail3: tailBeyond(line, 3) },
  };
}
