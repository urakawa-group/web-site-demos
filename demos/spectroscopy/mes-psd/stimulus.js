/**
 * What both MES-PSD pages simulate: the stimulus (its shapes and its value
 * through one period) and the first-order step that follows it.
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

/**
 * One first-order step, dy/dt = (u − y)/τ, over n sample intervals of length
 * dt, exact for an input that is constant over each interval: held(i) is the
 * input over [t_i, t_i+1]. The step rises towards its input with tau and
 * falls with tauOff (the same unless given); a time constant of 0 follows at
 * once. Returns y at the n + 1 sample times, starting from y0.
 */
export function firstOrder(held, n, dt, tau, tauOff = null, y0 = 0) {
  const off = tauOff ?? tau;
  const eOn = tau > 0 ? Math.exp(-dt / tau) : 0, eOff = off > 0 ? Math.exp(-dt / off) : 0;
  const y = new Float64Array(n + 1);
  y[0] = y0;
  for (let i = 0; i < n; i++) {
    const h = held(i);
    y[i + 1] = h + (y[i] - h) * (h >= y[i] ? eOn : eOff);
  }
  return y;
}
