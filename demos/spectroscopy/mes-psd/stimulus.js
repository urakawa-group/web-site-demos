/**
 * The stimulus of a modulation experiment, shared by both MES-PSD pages: its
 * shapes and its value through one period.
 */
export const SHAPE_NAME = { square: 'on / off', triangle: 'triangle', saw: 'sawtooth', sine: 'sine' };

/**
 * The stimulus at the fraction f of the period (0 to 1), for st = { shape, duty }:
 * on/off, on for the fraction duty; a triangle rising for the fraction duty
 * and falling for the rest; a sawtooth rising over the whole period and
 * dropping at once; or a sine.
 */
export function uAt(st, f) {
  const { shape, duty: d } = st;
  if (shape === 'square') return f < d ? 1 : 0;
  if (shape === 'triangle') return f < d ? f / d : (1 - f) / (1 - d);
  if (shape === 'saw') return f;
  return 0.5 + 0.5 * Math.sin(2 * Math.PI * f);
}
