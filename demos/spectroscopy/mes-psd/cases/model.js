/**
 * MES-PSD · Cases, without the page: the settings, the cases with their
 * texts, and solve(), which turns settings into the experiment and its
 * demodulation. No drawing and no document in here, so tests/claims.mjs can
 * run every case and check what its text says.
 */
/* ---------------------------------------------------------------------------
   Settings. Everything the engine reads is one object:

   { unit, T, axis, noise, cycles, shape, k, phi, allPhi, species: [5 slots] }

     unit     'T' (time in periods, T = 1) or 'min' (T in minutes)
     axis     'generic' (spectral position 0 to 60) or 'ir' (wavenumber)
     noise    slider value 0 to 100
     duty     on fraction of the period, for the on/off stimulus (½ by default)
     kUpTo    figure 3 shows every harmonic up to k, not k alone
     allPhi   figure 3 phase-resolved: the spectra at φ = 0, 10, …, 170°
     absSpec  with allPhi, also the amplitude spectrum |A_k| = √(I² + Q²)
     species  always five slots, s1 to s5, in drive order. Each one:
       on     whether it is in the sample; a slot that is off keeps its values
       key, label, color ('data-a' | 'data-b' | 'data-c'; static and bandless
              species draw in their own colour whatever is stored here)
       band   [centre, fwhm, height] or null (a signal without a band, e.g.
              the gas in the cell)
       drive  'stim', 'static' or the key of an earlier slot; an earlier slot
              that is off or static counts as the stimulus
       tau    time constant, in the unit of the settings
       tauOff time constant while the species falls, or null for the same
              as tau; a different one makes the step non-linear
       invert antiphase: falls while the stimulus is on
       base   part of the band that never leaves, 0 to 0.95

   A case is { id, title, eq, text, s }: a title, a text for the tooltip and
   the values. Slots a case does not use are switched off at their defaults.
   --------------------------------------------------------------------------- */
export const AXES = {
  generic: { from: 0, to: 60, step: 0.5, label: 'spectral position / –', name: 'generic, 0 to 60', ticks: [0, 10, 20, 30, 40, 50, 60].map(v => [v, String(v)]) },
  ir: { from: 1800, to: 950, step: -5, label: 'wavenumber / cm⁻¹', name: 'IR, 1800 to 950 cm⁻¹', ticks: [1800, 1600, 1400, 1200, 1000].map(v => [v, String(v)]) },
};
export const DYN_COLORS = ['data-a', 'data-b', 'data-c', 'data-d', 'data-e'];
export const SLOTS = 5;          // always there; the reader can add more below them
export const MAX_SPECIES = 8;

export const sp = (label, color, band, drive, tau, extra = {}) => ({ label, color, band, drive, tau, tauOff: null, invert: false, base: 0, ...extra });
/** The slots in the generic axis, as a case that does not use them leaves them. */
export const DEFAULT_SLOTS = [
  sp('A', 'data-a', [20, 10, 1], 'stim', 0.04),
  sp('B', 'data-b', [38, 10, 0.4], 'stim', 0.04),
  sp('C', 'data-c', [50, 8, 0.3], 's2', 0.1),
  sp('D, static', 'data-a', [10, 6, 0.5], 'static', 0),
  sp('E, static', 'data-a', [56, 5, 0.3], 'static', 0),
];
export const mapAxis = (band, from, to) => {
  if (!band) return band;
  const a = AXES[from], b = AXES[to];
  const c = b.from + (band[0] - a.from) / (a.to - a.from) * (b.to - b.from);
  return [Math.round(c / Math.abs(b.step)) * Math.abs(b.step), band[1] * Math.abs((b.to - b.from) / (a.to - a.from)), band[2]];
};
/** Five slots: the case's species first, switched on; the rest off at their defaults. */
export function slots(list, axis) {
  return Array.from({ length: SLOTS }, (_, i) => {
    const key = `s${i + 1}`;
    if (list[i]) return { key, on: true, ...list[i] };
    const d = DEFAULT_SLOTS[i];
    return { key, on: false, ...d, band: axis === 'generic' ? d.band : mapAxis(d.band, 'generic', axis) };
  });
}
export const base = { unit: 'T', T: 1, axis: 'generic', noise: 0, cycles: 4, shape: 'square', duty: 0.5, k: 1, kUpTo: false, phi: 0, allPhi: true, absSpec: true };
const settings = (extra, list) => ({ ...base, ...extra, species: slots(list, extra.axis ?? 'generic') });

export const CASES = [
  {
    id: 'instant', title: 'One Band, No Delay',
    s: settings({}, [sp('A', 'data-a', [30, 10, 1], 'stim', 0)]),
    text: `<p>The simplest response there is: one band that follows the stimulus at once. Phase-sensitive detection multiplies the averaged period by a sine of harmonic <i>k</i>, shifted by the phase angle <i>φ</i>, and integrates over one period [@handbook, Fig. 42.1, p. 969]. Anything constant over the period meets the sine with zero area and drops out, so the mean height of the band is gone and only its swing is left.</p>
      <p>An on/off square wave of height 1 is ½ plus odd sines, so at <i>k</i> = 1 the band comes out with amplitude 2/π ≈ 0.64, largest at <i>φ</i> = 0: no delay, <i>t</i><sub>con</sub> = 0. Try <i>k</i> = 3: amplitude 2/(3π) ≈ 0.21, still at <i>φ</i> = 0. Try <i>k</i> = 2: nothing, a square wave has no even harmonics [@handbook, Eq. 42.1, p. 970].</p>`,
  },
  {
    id: 'lag', title: 'One Band, First-Order Delay',
    s: settings({}, [sp('A', 'data-a', [30, 10, 1], 'stim', 0.08)]),
    text: `<p>Now the band follows through one first-order step, d<i>y</i>/d<i>t</i> = (<i>u</i> − <i>y</i>)/<i>τ</i>. For a linear step like this the fundamental lags the stimulus by <i>δ</i> = arctan(<i>ωτ</i>) and shrinks by 1/√(1 + (<i>ωτ</i>)²), with <i>ω</i> = 2π/<i>T</i>. In the phase domain the maximum moves from 0 to <i>φ</i><sub>max</sub> = 360° − <i>δ</i>, and the time value reads that delay back as a time [@weyel, Eq. 2].</p>
      <p>Move <i>τ</i>. The time value is close to <i>τ</i> only while <i>ωτ</i> ≪ 1, and for one step it never passes <i>T</i>/4, however slow the species, while the amplitude keeps falling. So a period near 2π<i>τ</i> to 10<i>τ</i> suits the steps of interest.</p>`,
  },
  {
    id: 'static', title: 'Static Band and Noise',
    s: settings({ noise: 48 }, [
      sp('A, static', 'data-a', [20, 10, 1], 'static', 0),
      sp('B', 'data-b', [38, 10, 0.08], 'stim', 0.05),
    ]),
    text: `<p>What a measured spectrum looks like: a large band A that does not follow the stimulus (support, spectators), a small band B that does, and noise. In the time domain A dominates and B hides in the noise.</p>
      <p>Folding <i>N</i> cycles into one period cuts the noise by about √<i>N</i>. PSD then removes A exactly, because a constant integrates to zero against a sine, and keeps only what oscillates at <i>kω</i> [@handbook, Fig. 42.1, p. 969]. That is the sensitivity gain of MES: a band too small to see in the raw spectra stands out after PSD [@urakawa2008]. Raise the noise, then the number of cycles.</p>`,
  },
  {
    id: 'synchronous', title: 'Two Bands, Same Kinetics',
    s: settings({ allPhi: true }, [
      sp('A', 'data-a', [20, 10, 1], 'stim', 0.04),
      sp('B', 'data-b', [38, 10, 0.4], 'stim', 0.04),
    ]),
    text: `<p>Two bands with the same kinetics. Every phase-resolved spectrum shows both with the same sign and the same ratio, and both curves in the phase domain cross zero and peak at the same angles [@handbook, Figs. 42.2 and 42.3, pp. 971–972].</p>
      <p>PSD cannot separate them: they are one species with two bands, or two species that happen to share their kinetics. Change one <i>τ</i> and the two maxima part.</p>`,
  },
  {
    id: 'retarded', title: 'Two Bands, A Retarded',
    s: settings({ allPhi: true }, [
      sp('A', 'data-a', [20, 10, 1], 'stim', 0.15),
      sp('B', 'data-b', [38, 10, 0.4], 'stim', 0.03),
    ]),
    text: `<p>A slow band A and a fast band B. Their phase-domain curves peak at different angles, so the phase-resolved spectra change shape with <i>φ</i>: at the angle where one band crosses zero, the spectrum contains only the other [@handbook, Figs. 42.2 and 42.3, pp. 971–972].</p>
      <p>Hover the rings in the phase domain: at one A is gone and B is still there, at the other the reverse. B has the smaller time value: it responds first.</p>`,
  },
  {
    id: 'opposite', title: 'Two Bands in Antiphase: A Turns into B',
    s: settings({ allPhi: true }, [
      sp('A', 'data-a', [20, 10, 1], 'stim', 0.04, { invert: true }),
      sp('B', 'data-b', [38, 10, 0.4], 'stim', 0.04),
    ]),
    text: `<p>When the stimulus switches on, A falls while B grows, and back in the second half: one species turning into the other and back [@handbook, Figs. 42.2 and 42.3, pp. 971–972]. Every phase-resolved spectrum shows the two bands as lobes of opposite sign, and their phase-domain curves are mirror images, 180° apart.</p>
      <p>A band in antiphase therefore reads a time value later by <i>T</i>/2 at <i>k</i> = 1. Read the sign before reading the time.</p>`,
  },
  {
    id: 'harmonics', eq: ['square'], title: 'Square-Wave Harmonics',
    s: settings({ k: 3, allPhi: true }, [
      sp('A', 'data-a', [20, 10, 1], 'stim', 0.15),
      sp('B', 'data-b', [38, 10, 0.4], 'stim', 0.03),
    ]),
    text: `<p>A square wave is a sum of odd sines, (4/π) Σ sin[(2<i>n</i> − 1)<i>ωt</i>]/(2<i>n</i> − 1), so one square-wave experiment drives the sample at <i>ω</i>, 3<i>ω</i> and 5<i>ω</i> at once [@handbook, Eq. 42.1, p. 970]. Demodulating at <i>k</i> = 3 or 5 gives the response to a 3 or 5 times faster modulation, and the amplitude times <i>k</i> puts it on the scale of the fundamental. This holds exactly only while the response is linear [@handbook, p. 970].</p>
      <p>Compare <i>k</i> = 1 and 3: at the faster frequency the slow band A falls further behind and loses more amplitude. <i>k</i> = 2 shows nothing. Switch the stimulus to sine and only <i>k</i> = 1 is left [@urakawa2008].</p>`,
  },
  {
    id: 'even', title: 'Even Harmonics: Fast Up, Slow Down',
    s: settings({ k: 2 }, [sp('A', 'data-a', [30, 10, 1], 'stim', 0.02, { tauOff: 0.2 })]),
    text: `<p>A linear response to an on/off wave of half-period on time has no even harmonics: what builds up in the on half decays the same way in the off half, so the response repeats with the opposite sign every <i>T</i>/2 [@handbook, Eq. 42.1, p. 970]. Here A rises fast while the stimulus is on and falls slowly when it is off, as for fast adsorption and slow desorption. Rise and fall differ, the response is no longer linear in the stimulus, and <i>k</i> = 2 shows a band.</p>
      <p>Set the falling <i>τ</i> back to the rising one and the band at <i>k</i> = 2 goes. A stimulus that is on for less or more than half the period gives even harmonics even with a linear response: try the on fraction.</p>`,
  },
  {
    id: 'sequence', title: 'A Sequence with a Spectator',
    s: settings({ unit: 'min', T: 60, axis: 'ir', noise: 35 }, [
      sp('A, gas in the cell', 'data-a', null, 'stim', 3.5),
      sp('B, fast species', 'data-b', [1600, 70, 1.0], 's1', 1.1),
      sp('C, slow species', 'data-c', [1060, 60, 0.7], 's2', 17.6, { base: 0.35 }),
      sp('D, spectator', 'data-a', [1430, 90, 0.9], 'static', 0),
    ]),
    text: `<p>A catalyst bed switched between CO₂ + H₂ and H₂ every 30 min (<i>T</i> = 60 min). The gas in the cell (A) follows the valve with its own lag, a fast surface species (B) follows the gas, a slow one (C) is fed by the fast one and keeps a part that never leaves, and a spectator (D) sits there. The band positions and every number are illustrative.</p>
      <p>Delays in series add, so the slow species can come out later than <i>T</i>/4 although no single step can. The spectator is the largest band in the spectrum and vanishes after PSD. Time values read as an order: an intermediate responds after the reactant and before the product, and a signal later than the product is suspect [@weyel].</p>`,
  },
];

/** The text under the plots: the same for every case; a case's own text is its tooltip. */

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
export const M = 360;     // samples per period
export const WARM = 2;    // cycles discarded before averaging
export const SIG_MAX = 0.06;


export const sigmaFromSlider = v => SIG_MAX * Math.pow(v / 100, 1.5);

export const isStatic = s => s.drive === 'static';
/** The species of st that are in the sample. */
export const liveOf = st => st.species.filter(s => s.on);
export const isDyn = s => s.on && s.band && !isStatic(s);
/** The slot a species follows: an earlier slot that is on and not static, else the stimulus. */
export function driverOf(st, s) {
  if (s.drive === 'stim' || isStatic(s)) return null;
  const sl = st.species, i = sl.indexOf(s), j = sl.findIndex(o => o.key === s.drive);
  return j >= 0 && j < i && sl[j].on && !isStatic(sl[j]) ? sl[j] : null;
}

function rng(seed) {
  let s = seed >>> 0;
  const u = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return () => Math.sqrt(-2 * Math.log(u() || 1e-12)) * Math.cos(2 * Math.PI * u());
}

/**
 * dy/dt = (u - y) / tau, exact for an input held constant over each sample
 * interval. `points` is the input at the sample times (what tau = 0 returns);
 * `held[i]` the value it holds over [t_i, t_i+1]. Without `held`, the mean of
 * the two neighbouring points is used (a chain of steps).
 */
function firstOrder(points, tau, dt, held = null, tauOff = null) {
  const off = tauOff ?? tau;
  if (!(tau > 0) && !(off > 0)) return Float64Array.from(points);
  // rising toward the input with tau, falling with tauOff: one step, two rates
  const eOn = tau > 0 ? Math.exp(-dt / tau) : 0, eOff = off > 0 ? Math.exp(-dt / off) : 0;
  const y = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++) {
    const h = held ? held[i - 1] : 0.5 * (points[i - 1] + points[i]);
    y[i] = h + (y[i - 1] - h) * (h >= y[i - 1] ? eOn : eOff);
  }
  return y;
}

/**
 * The stimulus at the fraction f of the period: on/off, a triangle rising for
 * the fraction duty and falling for the rest, a sawtooth rising over the whole
 * period and dropping at once, or a sine.
 */
export const SHAPE_NAME = { square: 'on / off', triangle: 'triangle', saw: 'sawtooth', sine: 'sine' };
export function uAt(st, f) {
  const { shape, duty: d } = st;
  if (shape === 'square') return f < d ? 1 : 0;
  if (shape === 'triangle') return f < d ? f / d : (1 - f) / (1 - d);
  if (shape === 'saw') return f;
  return 0.5 + 0.5 * Math.sin(2 * Math.PI * f);
}

export const gauss = (x, c, w) => Math.exp(-4 * Math.LN2 * ((x - c) / w) ** 2);

/**
 * The experiment of the settings st, with noise from seed: the stimulus, every species' concentration and band
 * height over the cycles, the spectra folded into one period, their demodulation at harmonic k (and below, for
 * "k ≤"), and one row per signal with its amplitude, phase of the maximum, lag and time value.
 */
export function solve(st, seed = 1) {
  const T = st.T, dt = T / M, ax = AXES[st.axis];
  const n = (WARM + st.cycles) * M;
  // the stimulus at the sample times (a jump that falls on a sample counts ½, as
  // the trapezoid rule wants) and the value it holds over each interval
  const stim = new Float64Array(n), held = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const j = i % M;
    if (st.shape === 'square') {
      const nOn = Math.round(st.duty * M);
      stim[i] = j === 0 || j === nOn ? (i === 0 ? 0 : 0.5) : (j < nOn ? 1 : 0);
      held[i] = j < nOn ? 1 : 0;
    } else {
      // ramps and the sine: the value at the sample, held as the value halfway
      // through the interval (the mean, exact for straight pieces); the
      // sawtooth's drop counts ½ at the sample it falls on
      stim[i] = st.shape === 'saw' && j === 0 ? (i === 0 ? 0 : 0.5) : uAt(st, j / M);
      held[i] = uAt(st, (j + 0.5) / M);
    }
  }
  // concentrations, then band heights
  const conc = { stim }, height = {}, on = liveOf(st);
  for (const s of on) {
    const d = driverOf(st, s);
    conc[s.key] = isStatic(s) ? new Float64Array(n).fill(1) : firstOrder(d ? conc[d.key] : stim, s.tau, dt, d ? null : held, s.tauOff);
    if (!s.band) continue;
    const b0 = s.base ?? 0, c = conc[s.key], h = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const v = isStatic(s) ? 1 : (s.invert ? 1 - c[i] : c[i]);
      h[i] = s.band[2] * (b0 + (1 - b0) * v);
    }
    height[s.key] = h;
  }
  // spectra over time, folded over the kept cycles
  const xs = [];
  for (let x = ax.from; ax.step > 0 ? x <= ax.to + 1e-9 : x >= ax.to - 1e-9; x += ax.step) xs.push(x);
  const nx = xs.length;
  const banded = on.filter(s => s.band);
  const shapes = Object.fromEntries(banded.map(s => [s.key, xs.map(x => gauss(x, s.band[0], s.band[1]))]));
  const centre = Object.fromEntries(banded.map(s => [s.key, xs.reduce((b, x, i) => (Math.abs(x - s.band[0]) < Math.abs(xs[b] - s.band[0]) ? i : b), 0)]));
  const sigma = sigmaFromSlider(st.noise), g = rng(seed);
  const fold = Array.from({ length: M }, () => new Float64Array(nx));
  const raw = Object.fromEntries(banded.map(s => [s.key, new Float64Array(n)]));
  for (let i = 0; i < n; i++) {
    for (const s of banded) raw[s.key][i] = height[s.key][i] + sigma * g();
    if (i < WARM * M) continue;
    const row = fold[i % M];
    for (let x = 0; x < nx; x++) {
      let a = sigma * g();
      for (const s of banded) a += height[s.key][i] * shapes[s.key][x];
      row[x] += a / st.cycles;
    }
  }
  // PSD per spectral point: in-phase and quadrature parts, at k and, for
  // figure 3 in "k ≤" mode, at every harmonic below it
  const k = st.k;
  const demod = h => {
    const I_ = new Float64Array(nx), Q_ = new Float64Array(nx);
    for (let j = 0; j < M; j++) {
      const wt = 2 * Math.PI * h * j / M, sn = Math.sin(wt), cs_ = Math.cos(wt);
      for (let x = 0; x < nx; x++) { I_[x] += 2 / M * fold[j][x] * sn; Q_[x] += 2 / M * fold[j][x] * cs_; }
    }
    return { I: I_, Q: Q_ };
  };
  const harm = {};
  for (const h of st.kUpTo ? Array.from({ length: k }, (_, i) => i + 1) : [k]) harm[h] = demod(h);
  const { I, Q } = harm[k];
  const phaseOf = (i, q) => {
    const amp = Math.hypot(i, q);
    // round to 1e-6° first, so a maximum a hair past 0° does not read as a lag of a whole period
    const phiMax = (Math.round(((Math.atan2(q, i) * 180 / Math.PI) + 360) * 1e6) / 1e6) % 360;
    const delta = (360 - phiMax) % 360;
    return { I: i, Q: q, amp, phiMax, delta, tcon: delta / 360 * T / k };
  };
  // a signal without a band (stimulus, gas): PSD of its own folded trace
  const psdTrace = c => {
    let i_ = 0, q_ = 0;
    for (let j = 0; j < M; j++) {
      let v = 0;
      for (let c0 = WARM; c0 < WARM + st.cycles; c0++) v += c[c0 * M + j] / st.cycles;
      const wt = 2 * Math.PI * k * j / M;
      i_ += 2 / M * v * Math.sin(wt); q_ += 2 / M * v * Math.cos(wt);
    }
    return phaseOf(i_, q_);
  };
  const sl = stimLag(st, k);
  const rows = [{ key: 'stim', label: 'stimulus', ...psdTrace(stim), theory: sl == null ? null : sl / (2 * Math.PI) * T / k }];
  for (const s of on) {
    const r = s.band ? phaseOf(I[centre[s.key]], Q[centre[s.key]]) : psdTrace(conc[s.key]);
    rows.push({ key: s.key, label: s.label, static: isStatic(s), sp: s, ...r, theory: theoryTcon(st, s, k) });
  }
  return { st, T, dt, n, stim, held, conc, raw, height, xs, fold, I, Q, harm, centre, banded, rows, sigma, k };
}

/** One-step (or chain) first-order time value at harmonic k: phases of steps in series add. */
/**
 * The stimulus' own lag at harmonic k, in rad. An on/off wave on for a
 * fraction d of the period has its k-th harmonic at φ = 90° − 180°·frac(kd),
 * so it lags by 180°·frac(kd) − 90°; null where that harmonic is absent.
 * Zero for d = ½ at every odd k, and for the sine.
 */
export function stimLag(st, k) {
  if (st.shape === 'sine') return k === 1 ? 0 : null;
  if (st.shape !== 'square') {
    // read off the stimulus' own harmonic k: φ = atan2(Q, I), so it lags by −φ
    let I = 0, Q = 0;
    for (let j = 0; j < 4 * M; j++) { const f = (j + 0.5) / (4 * M), u = uAt(st, f), w = 2 * Math.PI * k * f; I += u * Math.sin(w); Q += u * Math.cos(w); }
    if (Math.hypot(I, Q) / (4 * M) < 1e-6) return null;
    const lag = -Math.atan2(Q, I);
    return ((lag % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  }
  const f = (k * st.duty) % 1;
  if (f < 1e-9 || f > 1 - 1e-9) return null;
  const lag = (180 * f - 90) * Math.PI / 180;
  return ((lag % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
}

/**
 * First-order time value at harmonic k: the stimulus' own lag plus the lags of
 * the steps in series. Only for linear steps: a step that falls with its own
 * τ has no single lag, and the formula gives none.
 */
export function theoryTcon(st, s0, k) {
  if (isStatic(s0)) return null;
  const T = st.T, w = 2 * Math.PI * k / T, sl = stimLag(st, k);
  if (sl == null) return null;
  let phase = sl, s = s0;
  while (s) {
    if (s.tauOff != null && s.tauOff !== s.tau) return null;
    phase += Math.atan(w * s.tau); s = driverOf(st, s);
  }
  if (s0.invert) phase += Math.PI;
  const period = T / k;
  return (((phase / (2 * Math.PI)) * period) % period + period) % period;
}
