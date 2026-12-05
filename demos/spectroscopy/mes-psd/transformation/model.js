/**
 * MES-PSD · Transformation, without the page: the settings, the inputs with
 * their texts, and solve(), which turns settings into one averaged period and
 * its demodulation at every harmonic. No drawing and no document in here, so
 * tests/claims.mjs can run every input and check what its text says.
 */
import { rng } from '../../../../assets/linalg.js';
import { uAt } from '../stimulus.js';

/* ---------------------------------------------------------------------------
   Settings. Everything the engine reads is one object; an input is a copy of
   it with a title and a text (the tooltip of the input selector).

   { shape, duty, tau, tauOff, tau2, invert, offset, drift, noise,
     k, phi, clean, kUpTo, view4 }

     shape   'square' (on/off, on for a fraction duty of the period),
             'triangle' (rising for a fraction duty, then falling),
             'saw' (rising over the whole period, then back at once), 'sine'
     tau     time constant of the first step, in T; 0 = no delay
     tauOff  its time constant while decaying, or null for the same as tau
     tau2    time constant of a second step in series, or null for none
     invert  antiphase: the signal falls while the stimulus rises
     offset, drift, noise   what a measurement adds: a constant, a ramp of
             drift over one period, Gaussian noise (slider 0 to 100)
     clean   draw the clean signal beside the disturbed one
     kUpTo   harmonics 1 … k summed instead of k alone: the period rebuilt
             in panel 1, the sum in the phase domain and in the map in φ
     view4   'bars' | 'mapT' | 'mapP'
   --------------------------------------------------------------------------- */
export const base = {
  shape: 'square', duty: 0.5, tau: 0, tauOff: null, tau2: null, invert: false,
  offset: 0, drift: 0, noise: 0, k: 1, phi: 0, clean: false, kUpTo: false, view4: 'bars',
};

export const INPUTS = [
  {
    id: 'square', title: 'Square Wave, No Delay', s: { ...base },
    text: `<p>The stimulus itself: 1 in the first half-period, 0 in the second. It is ½ plus odd sines [@handbook, Eq. 42.1, p. 970], so the product with the reference has more red than blue area at <i>k</i> = 1, <i>φ</i> = 0, and the integral ends at 2/π ≈ 0.64.</p>
      <p>Drag the reference a quarter period: red and blue balance and the integral ends at zero. At <i>k</i> = 2 every lobe of the reference meets as much red as blue, so the amplitude is zero at every <i>φ</i>: no even harmonics.</p>`,
  },
  {
    id: 'lag', title: 'Square Wave, First-Order Delay', s: { ...base, tau: 0.08 },
    text: `<p>The signal follows through one first-order step. The period is a rounded square, and its fundamental is shifted later by <i>δ</i> = arctan(<i>ωτ</i>). On the phasor that is a clockwise turn of the arrow, so <i>φ</i><sub>max</sub> = 360° − <i>δ</i> and the time value reads the delay back [@weyel, Eq. 2].</p>
      <p>Raise <i>τ</i>: the arrow turns and shrinks. The higher harmonics shrink much faster than the fundamental, because the step smooths the corners, and the rebuilt period needs fewer of them.</p>`,
  },
  {
    id: 'falling', title: 'Square Wave, Antiphase', s: { ...base, tau: 0.08, invert: true },
    text: `<p>A signal that falls when the stimulus switches on, through the same step: 1 − <i>y</i>(<i>t</i>). The constant 1 drops out in the integral, so only −<i>y</i> is left, and the arrow points the other way: <i>φ</i><sub>max</sub> moves by 180° and the time value by <i>T</i>/2 at <i>k</i> = 1.</p>
      <p>In the phase-resolved spectra this band is a lobe of the opposite sign. Compare with the in-phase signal of the same <i>τ</i>: same length of arrow, opposite direction.</p>`,
  },
  {
    id: 'chain', title: 'Two Steps in Series', s: { ...base, tau: 0.05, tau2: 0.12 },
    text: `<p>A species fed by another one: the stimulus drives the first step, the first step drives the second. The phase lags of steps in series add, arctan(<i>ωτ</i>₁) + arctan(<i>ωτ</i>₂), so the arrow can turn past 90° and the time value past <i>T</i>/4, which one step alone never does.</p>
      <p>The amplitudes multiply, so a late signal is also a small one. Watch the red and blue areas shift as the period turns into an S-shaped rise.</p>`,
  },
  {
    id: 'asym', title: 'Fast Up, Slow Down', s: { ...base, tau: 0.02, tauOff: 0.2, k: 2 },
    text: `<p>A signal that builds up fast while the stimulus is on and decays slowly when it is off, as for fast adsorption and slow desorption. The off half is no longer the mirror image of the on half, so the response is not linear in the stimulus, and <i>k</i> = 2 is not empty: the bars show it.</p>
      <p>Reading <i>k</i> = 3 or 5 as the response to a faster modulation needs a linear response [@handbook, p. 970], so with this input that reading fails, and the first-order formula gives nothing. Untick "decays at a different rate" and the even bars vanish.</p>`,
  },
  {
    id: 'sine', title: 'Sine Stimulus, First-Order Delay', s: { ...base, shape: 'sine', tau: 0.08 },
    text: `<p>The stimulus is ½ + ½ sin(<i>ωt</i>). A linear step turns a sine into a sine of the same frequency, smaller and later, so the period holds only the fundamental: every bar but <i>k</i> = 1 is zero, and one harmonic rebuilds the period exactly.</p>
      <p>Its amplitude is ½ for no delay, against 2/π for the square wave, because the square wave puts more of its swing into the fundamental [@handbook, Eq. 42.1, p. 970].</p>`,
  },
  {
    id: 'ramp', title: 'Ramping the Feed', s: { ...base, shape: 'saw', tau: 0.05 },
    text: `<p>Instead of switching between two feeds, a flow is ramped up slowly over the period and set back at once: a sawtooth. Every harmonic is in it, the even ones too, each smaller by its order, so <i>k</i> = 2 carries signal although the response is linear. The outlined bars are the stimulus; the filled ones the signal.</p>
      <p>Switch to the triangle (up, then down) and the even harmonics go again, because a symmetric triangle mirrors itself every half period. The first-order formula holds for every shape: it reads the stimulus' own phase first, then adds the lags of the steps.</p>`,
  },
];

/* ---------------------------------------------------------------------------
   Engine: one period on M samples, T = 1
   --------------------------------------------------------------------------- */
export const T = 1, NOISE_MAX = 0.25;
const WARM = 12;   // periods run before the one that is kept, so the response is periodic
export const noiseSigma = v => NOISE_MAX * Math.pow(v / 100, 1.5);
export const disturbed = st => st.offset !== 0 || st.drift !== 0 || st.noise !== 0;
/** A_k(φ) from its in-phase and quadrature parts. */
export const at = (p, phi) => p.I * Math.cos(phi * Math.PI / 180) + p.Q * Math.sin(phi * Math.PI / 180);

/**
 * One period of the settings st, with noise from seed, and its demodulation.
 * Samples per period: 720, more for a high harmonic so that the reference
 * keeps at least 72 samples per oscillation (2160 at k = 30); NH harmonics
 * are worked out, 15 or up to k.
 *
 * Returns { M, dt, ts, NH, stim, y, d, A, harm, harmClean, harmStim, p, pc, ps, pd, th, mean, held, trap, theory }:
 *   stim, y, d, A   the stimulus, the clean response, what a measurement adds, and their sum, at the M + 1 times ts
 *   harm, harmClean, harmStim   per harmonic 1 … NH: { I, Q, amp, phiMax, delta, tcon } of A, y and the stimulus
 *   p, pc, ps, pd   those of A, y, the stimulus and d at the chosen k;  th: the first-order prediction, or null
 *   held(j)         the stimulus held over sample interval j;  trap(f): ∫ f dt over the period, f(j) at sample j
 *   theory(ps, k)   the first-order prediction at harmonic k from the stimulus' own harmonic ps
 */
export function solve(st, seed = 1) {
  const M = 720 * Math.max(1, Math.ceil(st.k / 10)), dt = T / M, NH = Math.max(15, st.k);
  const ts = Array.from({ length: M + 1 }, (_, j) => j * dt);

  /** Its value held over sample interval j: the mean over the interval (exact for the straight pieces). */
  const held = j => (st.shape === 'square' ? (j < Math.round(st.duty * M) ? 1 : 0) : uAt(st, (j + 0.5) / M));
  /** Its value at sample j; at a jump the mean of the two sides, as the trapezoid rule wants. */
  function pointAt(j) {
    // the sample at t = T is the one at t = 0 again: half-way up the jump, like every jump
    if (st.shape === 'square') { const nOn = Math.round(st.duty * M), i = j % M; return i === 0 || i === nOn ? 0.5 : i < nOn ? 1 : 0; }
    if (st.shape === 'saw' && j % M === 0) return 0.5;
    return uAt(st, (j % M) / M);
  }
  /**
   * One first-order step run to the periodic steady state: rising towards its
   * input with tau, falling with tauOff (the same unless given). Returns the
   * response at the M + 1 sample times of one period.
   */
  function step(input, tau, tauOff = null) {
    const off = tauOff ?? tau;
    const eOn = tau > 0 ? Math.exp(-dt / tau) : 0, eOff = off > 0 ? Math.exp(-dt / off) : 0;
    let y = 0;
    const out = new Float64Array(M + 1);
    for (let c = 0; c <= WARM; c++) {
      for (let j = 0; j < M; j++) {
        if (c === WARM) out[j] = y;
        const u = input(j);
        y = u + (y - u) * (u >= y ? eOn : eOff);
      }
    }
    out[M] = out[0];
    return out;
  }
  const trap = f => { let s = 0; for (let j = 0; j < M; j++) s += 0.5 * (f(j) + f(j + 1)); return s * dt; };
  function parts(A, k) {
    const w = 2 * Math.PI * k / T;
    const I = 2 / T * trap(j => A[j] * Math.sin(w * ts[j]));
    const Q = 2 / T * trap(j => A[j] * Math.cos(w * ts[j]));
    const amp = Math.hypot(I, Q);
    const phiMax = (Math.round((Math.atan2(Q, I) * 180 / Math.PI + 360) * 1e6) / 1e6) % 360;
    const delta = (360 - phiMax) % 360;
    return { I, Q, amp, phiMax, delta, tcon: delta / 360 * T / k };
  }
  /**
   * First-order prediction at harmonic k, for linear steps only: the stimulus'
   * own harmonic (read numerically, so it holds for every shape), turned by the
   * lag of each step and scaled by its amplitude ratio; antiphase adds 180°.
   */
  function theory(ps, k) {
    if (st.tauOff != null && st.tauOff !== st.tau) return null;
    if (ps.amp < 1e-6) return { amp: 0 };
    const w = 2 * Math.PI * k / T;
    let lag = 0, amp = ps.amp;
    for (const tau of [st.tau, st.tau2 ?? 0]) { lag += Math.atan(w * tau); amp /= Math.sqrt(1 + (w * tau) ** 2); }
    let phiMax = ps.phiMax - lag * 180 / Math.PI + (st.invert ? 180 : 0);
    phiMax = ((phiMax % 360) + 360) % 360;
    const delta = (360 - phiMax) % 360;
    return { amp, phiMax, delta, tcon: delta / 360 * T / k };
  }

  // the response
  const stim = Float64Array.from(ts, (_, j) => pointAt(j));
  const y1 = st.tau > 0 || (st.tauOff ?? 0) > 0 ? step(held, st.tau, st.tauOff) : stim;
  const y2 = st.tau2 > 0 ? step(j => 0.5 * (y1[j] + y1[j + 1]), st.tau2) : y1;
  const y = st.invert ? Float64Array.from(y2, v => 1 - v) : y2;
  // offset, drift (a ramp centred on the period) and noise; at t = T the ramp has reached its end, the noise repeats
  const g = rng(seed), sig = noiseSigma(st.noise);
  const d = Float64Array.from(ts, t => st.offset + st.drift * (t / T - 0.5) + sig * g());
  d[M] = st.offset + st.drift * 0.5 + (d[0] - st.offset + st.drift * 0.5);

  const A = Float64Array.from(y, (v, j) => v + d[j]);
  const harm = Array.from({ length: NH }, (_, i) => parts(A, i + 1));
  const harmClean = Array.from({ length: NH }, (_, i) => parts(y, i + 1));
  const harmStim = Array.from({ length: NH }, (_, i) => parts(stim, i + 1));
  const k = st.k, ps = harmStim[k - 1];
  return {
    M, dt, ts, NH, stim, y, d, A, harm, harmClean, harmStim,
    p: harm[k - 1], pc: harmClean[k - 1], ps, pd: parts(d, k), th: theory(ps, k),
    mean: trap(j => A[j]) / T, held, trap, theory,
  };
}
