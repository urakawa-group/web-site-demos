/**
 * Drawing the lineshape pages share: colours by role, a log axis, names on lines, and the sweep that play runs.
 * The numbers come from the models; this module only draws and times.
 */
import { C, CHART } from '../../../assets/tokens.js';
import { plot } from '../../../assets/plot.js';

/** One look per kind of line on every page of the topic. */
export const LOOK = {
  line: C['data-a'], a: C['data-a'], b: C['data-b'], sum: C['ink-900'], data: C['ink-500'],
  family: C['data-faint'], reference: C['ink-300'], now: C['data-highlight'],
  gaussianDash: CHART.dash, lorentzianDash: [1.5, 3],
};
export const REF_NAMES = { gaussian: 'Gaussian', lorentzian: 'Lorentzian' };

/** Ticks of a log₁₀ axis at whole decades between a and b (exponents), written 10⁻ⁿ. */
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const decade = v => (v === 0 ? '1' : `10${[...String(v)].map(c => SUP[c]).join('')}`);
export function logTicks(a, b, every = 1) {
  const out = [];
  for (let v = Math.ceil(a); v <= Math.floor(b); v += every) out.push([v, decade(v)]);
  return out;
}
/** log₁₀ of a value, held at floor below it, so a curve that falls to zero runs along the bottom. */
export const lg = (v, floor) => (v > 10 ** floor ? Math.log10(v) : floor);

/**
 * Names on the lines: each at the given x on its curve, nudged up or down to keep clear of the names already set.
 * items: [{ xs, ys, at, text, color, align, below }].
 */
export function nameLines(p, items) {
  const placed = [], font = p.font('annotation'), row = 16 * p.scale;
  for (const it of items) {
    let i = 0;
    while (i < it.xs.length - 1 && it.xs[i] < it.at) i++;
    const y = it.ys[i];
    if (!Number.isFinite(y)) continue;
    // above the line, or below it with below: true; moved on by a row while it would sit on a name already set
    let py = it.below ? p.Y(y) + 18 * p.scale : p.Y(y) - 6 * p.scale;
    for (let k = 0; k < 6 && placed.some(q => Math.abs(q - py) < row); k++) py += it.below ? row : -row;
    placed.push(py);
    p.text(it.text, it.at, p.yAt(py), it.color, it.align ?? 'center', font);
  }
}

/** A small plot for an overview tile: no labels, a frame and the lines only. */
export const miniPlot = (cv, x, y) => plot(cv, { x, y, margin: { l: 8, r: 8, t: 8, b: 8 }, xticks: [], yticks: [] });

/**
 * A sweep for play: back and forth over [lo, hi], once across in seconds(tempo) seconds; step(value) on every frame.
 * Returns { running(), toggle(), stop() }.
 */
export function sweeper({ range, value, step, seconds, onStop = () => {} }) {
  let frame = null, last = 0, dir = 1;
  const tick = t => {
    const [lo, hi] = range(), dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    let v = value() + dir * (hi - lo) * dt / seconds();
    if (v >= hi) { v = hi; dir = -1; } else if (v <= lo) { v = lo; dir = 1; }
    step(v);
    frame = requestAnimationFrame(tick);
  };
  const stop = () => { if (frame) cancelAnimationFrame(frame); frame = null; last = 0; onStop(); };
  return {
    running: () => frame != null,
    toggle() { if (frame) { stop(); return; } const [lo, hi] = range(); dir = value() >= hi ? -1 : 1; if (value() <= lo) dir = 1; frame = requestAnimationFrame(tick); },
    stop,
  };
}
export const TEMPO = { slow: 8, normal: 3 };   // seconds once across
