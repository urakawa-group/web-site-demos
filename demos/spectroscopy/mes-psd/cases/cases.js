/**
 * MES-PSD cases: one engine, every setting on a control and always on
 * screen. A case is a stored set of values for those settings: picking it
 * changes the values, it never adds or removes a control. See the comment
 * block in index.html for the model and the sources.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks, richText } from '../../../../assets/plot.js';
import { frac, integral, sum, callout } from '../../../../assets/formulas.js';
import {
  AXES, DYN_COLORS, SLOTS, MAX_SPECIES, DEFAULT_SLOTS, mapAxis, CASES, M, WARM, SIG_MAX, sigmaFromSlider, isStatic, liveOf, isDyn,
  SHAPE_NAME, solve,
} from './model.js';
import { valueControls, foldingGroups, tooltip, setSeg, rail, clamp, layout, casePage } from '../../../../assets/workbench.js';

initShell({ page: 'demo', views: true });
layout();

/* ---------------------------------------------------------------------------
   Sources. Locators were read from the PDFs: handbook Ch. 42 runs pp. 967–978,
   Fig. 42.1 is on p. 969, Eq. 42.1 and the higher-harmonic rule on p. 970,
   Figs. 42.2 and 42.3 are discussed on pp. 971–972.
   --------------------------------------------------------------------------- */
const SOURCES = {
  handbook: {
    key: 'Wachs.SpringerHandbookAdvanced.2023',
    chapter: 'A. Urakawa, D. Ferri and R. J. G. Nuguid, “Modulation Excitation Spectroscopy (MES)”, Ch. 42, pp. 967–978',
    short: 'Urakawa et al., Springer Handbook of Advanced Catalyst Characterization 2023, Ch. 42',
  },
  urakawa2008: { key: 'Urakawa.SensitivityEnhancementDynamic.2008', journal: 'Chem. Eng. Sci.' },
  weyel: { key: 'Weyel.ModulationExcitationSpectroscopy.2024', lead: 'Hess' },
};

const GENERAL = `<h2>What This Page Shows</h2>
  <p>A modulation excitation experiment in four steps, from left to right and top to bottom: the spectra over time while a stimulus is switched on and off, the cycles folded into one averaged period, the spectra after phase-sensitive detection, and the phase domain, where each band becomes one cosine in <i>φ</i> [@handbook, Fig. 42.1, p. 969]. The values on the right read the phase domain back as the lag <i>δ</i> and the time value <i>t</i><sub>con</sub> [@weyel, Eq. 2], and compare them with the first-order formula.</p>
  <p>Every setting is on the left and stays there. A case only sets their values, from one band without delay to a sequence of species with a spectator; hover a case for what it shows. Each species slot is on or off, follows the stimulus or an earlier species through one first-order step, set by its time constant <i>τ</i> or by the lag <i>δ</i> = arctan(<i>ωτ</i>) that step gives at the fundamental, in phase (rises while the stimulus is on) or in antiphase (falls). Every value can be typed; ↺ puts the case's value back, a double-click on a slider the default. Both side panels collapse: the left one to a rail of quick switches.</p>
  <h2>Using the Phase Domain</h2>
  <p>Each dot marks <i>φ</i><sub>max</sub> of a band, labelled with its lag <i>δ</i> = 360° − <i>φ</i><sub>max</sub>. Each ring marks a <i>φ</i> where that band is gone, 90° from its maximum. Hover a dot or a ring and panel 3 shows the phase-resolved spectrum there, with a note on what each band does at that angle; click to keep it. Grab the dashed green ruler by its triangle or line to set <i>φ</i> by hand.</p>`;

const EQ = {
  psd: callout({
    title: 'Phase-Sensitive Detection',
    math: `<i>A<sub>k</sub></i>(<i>φ</i>) = ${frac('2', '<i>T</i>')} ${integral('0', '<i>T</i>')} <i>A</i>(<i>t</i>) sin(<i>kωt</i> + <i>φ</i>) d<i>t</i>, &emsp; <i>ω</i> = ${frac('2π', '<i>T</i>')}`,
    text: 'Multiplies the averaged period by a sine of the <i>k</i>-th harmonic, shifted by <i>φ</i>, and integrates over one period. Whatever is constant over the period integrates to zero and drops out [@handbook, Fig. 42.1, p. 969] [@weyel, Eq. 1].',
    symbols: [
      ['<i>A<sub>k</sub></i>(<i>φ</i>)', 'phase-resolved absorbance at harmonic <i>k</i> and phase angle <i>φ</i>, in the units of <i>A</i>'],
      ['<i>A</i>(<i>t</i>)', 'absorbance of the averaged period at time <i>t</i>, at one spectral position'],
      ['<i>T</i>', 'period of the stimulus'],
      ['<i>t</i>', 'time within the period, 0 at switch-on'],
      ['<i>k</i>', 'demodulation index, the harmonic: 1, 2, 3, …'],
      ['<i>φ</i>', 'phase angle of the demodulation, in °; <i>φ</i><sup>PSD</sup> in the handbook'],
      ['<i>ω</i>', 'angular frequency of the stimulus'],
    ],
  }),
  tcon: callout({
    title: 'Time Value',
    math: `<i>t</i><sub>con</sub> = ${frac('360° − <i>φ</i><sub>max</sub>', '360°')} · ${frac('<i>T</i>', '<i>k</i>')}`,
    text: 'Reads the phase angle of the maximum back as a delay after the stimulus [@weyel, Eq. 2]. At harmonic <i>k</i> the period is <i>T</i>/<i>k</i>, so this page divides by <i>k</i>; at <i>k</i> = 1 it is the equation as published [@handbook, p. 970].',
    symbols: [
      ['<i>t</i><sub>con</sub>', 'time value: how late the signal responds, between 0 and <i>T</i>/<i>k</i>'],
      ['<i>φ</i><sub>max</sub>', 'phase angle at which <i>A<sub>k</sub></i>(<i>φ</i>) is largest, in °'],
      ['<i>T</i>, <i>k</i>', 'period and harmonic, as above'],
    ],
  }),
  lag: callout({
    title: 'One First-Order Step',
    math: `<i>δ</i> = arctan(<i>ωτ</i>), &emsp; ${frac('|<i>A</i><sub>1</sub>|', '|<i>A</i><sub>1</sub>|<sub><i>τ</i> = 0</sub>')} = ${frac('1', '√(1 + (<i>ωτ</i>)²)')}`,
    text: 'A linear step d<i>y</i>/d<i>t</i> = (<i>u</i> − <i>y</i>)/<i>τ</i> driven at <i>ω</i> lags its input by <i>δ</i> and loses amplitude. The standard frequency response of a linear first-order system, not from the cited sources; the table checks it against the simulation.',
    symbols: [
      ['<i>δ</i>', 'phase lag of the response behind the stimulus, in °, as in the table'],
      ['<i>τ</i>', 'time constant of the step'],
      ['<i>u</i>, <i>y</i>', 'input and response of the step'],
      ['|<i>A</i><sub>1</sub>|<sub><i>τ</i> = 0</sub>', 'amplitude of a response without delay (2/π for an on/off square wave of height 1)'],
    ],
  }),
  square: callout({
    title: 'A Square Wave as a Sum of Sines',
    math: `SW(<i>t</i>) = ${frac('4', 'π')} <i>A</i><sub>SW</sub> ${sum('<i>n</i> = 1', '∞')} ${frac('sin[(2<i>n</i> − 1)<i>ωt</i>]', '2<i>n</i> − 1')}`,
    text: 'An on/off stimulus contains the fundamental and every odd harmonic, each smaller by its order, and no even one [@handbook, Eq. 42.1, p. 970]. The on/off wave of this page is ½ + ½ SW(<i>t</i>) with <i>A</i><sub>SW</sub> = 1.',
    symbols: [
      ['SW(<i>t</i>)', 'square wave between −<i>A</i><sub>SW</sub> and +<i>A</i><sub>SW</sub>'],
      ['<i>A</i><sub>SW</sub>', 'its amplitude'],
      ['<i>n</i>', 'index of the term; term <i>n</i> is harmonic 2<i>n</i> − 1'],
      ['<i>ω</i>', 'angular frequency of the stimulus, 2π/<i>T</i>'],
    ],
  }),
};

/* ---------------------------------------------------------------------------
   State, and what a control or a colour makes of a setting (the engine: model.js)
   --------------------------------------------------------------------------- */
const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
/** state.s is the settings object; idx says which case it came from; preview is a hovered φ. */
const state = { idx: 0, s: null, seed: 1, speed: 80, preview: null };
const tauFromSlider = (v, T) => (v <= 0 ? 0 : T * 0.003 * Math.pow(200, (v - 1) / 99));
const sliderFromTau = (tau, T) => (tau <= 0 ? 0 : Math.max(1, Math.min(100, Math.round(1 + 99 * Math.log(tau / T / 0.003) / Math.log(200)))));
const colorKey = s => (!s.band ? 'data-stimulus' : isStatic(s) ? 'data-static' : s.color);
const colorOf = s => C[colorKey(s)];
const live = () => liveOf(state.s);
/** The experiment of the current settings; a row takes the colour of its species. */
function compute() {
  const R = solve(state.s, state.seed);
  for (const r of R.rows) r.color = r.sp ? colorOf(r.sp) : C['data-stimulus'];
  return R;
}

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
let S = null;

/** End of the stimulus-on (rising) part of the period: on fraction or rising fraction, all of it for the sawtooth, half for the sine. */
const onTime = () => ({ square: state.s.duty, triangle: state.s.duty, saw: 1, sine: 0.5 }[state.s.shape]) * state.s.T;
const fmtT = v => (state.s.unit === 'T' ? `${v.toFixed(3)} T` : `${v.toFixed(1)} min`);
const timeLabel = () => (state.s.unit === 'T' ? 'time / *T*' : 'time / min');
/**
 * Fixed y limits. They depend on the bands (centre, width, height, the part
 * that stays), and the PSD axes on the harmonic, never on τ, noise, cycles or
 * φ, so nothing rescales while those change or while φ is swept. A trace
 * that leaves them (heavy noise) is clipped.
 *   hAll:  tallest band, static ones included (time, fold, spectra)
 *   hResp: tallest band that follows the stimulus (PSD can reach 2/π of it)
 */
function limits() {
  const st = state.s, banded = live().filter(s => s.band);
  const hAll = Math.max(1, ...banded.map(s => s.band[2]));
  const resp = banded.filter(s => !isStatic(s)).map(s => s.band[2] * (1 - (s.base ?? 0)));
  const hResp = Math.max(0.05 * hAll, ...resp);
  // harmonic k of an on/off wave carries 1/k of the fundamental's swing, so the
  // PSD axes follow k (a sine has no harmonics above 1: its axes stay at k = 1)
  // (on/off and sawtooth 1/k, triangle 1/k², the sine none above 1: its axes stay at k = 1)
  const fall = { square: st.k, saw: st.k, triangle: st.k * st.k, sine: 1 }[st.shape];
  const psd = 0.75 * hResp / (st.kUpTo ? 1 : fall);
  return {
    time: [-0.12 * hAll, 1.16 * hAll],
    spec: st.allPhi ? [-psd, psd] : [-psd, 1.12 * hAll],
    phase: [-0.75 * hResp / fall, 0.75 * hResp / fall],
  };
}

/**
 * Time domain in quasi-steady state: the engine runs WARM cycles first so the
 * response no longer depends on where it started, and only the cycles after
 * them are shown (and folded); time counts from the first of those.
 */
function drawTime() {
  const { st, T, dt, held, stim, raw, conc } = S;
  const cyc = Math.min(st.cycles, 3), a = WARM * M, b = a + cyc * M;
  const ts = Array.from({ length: b - a }, (_, i) => i * dt);
  const cut = arr => Array.from(arr.subarray(a, b));
  const yr = limits().time;
  const p = plot($('cTime'), { scale: SC(),
    x: [0, cyc * T], y: yr, xlabel: timeLabel(), ylabel: 'signal / –',
    xticks: ticks(0, cyc * T, 5, v => String(+v.toFixed(2))), yticks: ticks(yr[0], yr[1], 4),
  });
  const tOn = onTime();
  for (let c = 0; c < cyc; c++) { p.shadeX(c * T, c * T + tOn, C['shade-on']); p.shadeX(c * T + tOn, (c + 1) * T, C['shade-off']); }
  if (st.shape === 'square') p.steps(ts, cut(held), C['data-stimulus']);
  else p.line(ts, cut(stim), C['data-stimulus'], CHART.lineThin, CHART.dash);
  for (const s of live().filter(s => !s.band)) p.line(ts, cut(conc[s.key]), colorOf(s), CHART.lineThin, CHART.dash);
  for (const s of S.banded) p.line(ts, cut(raw[s.key]), colorOf(s), CHART.lineThin);
  p.axes();
}

function drawFold() {
  const { st, T, dt, held, stim, conc } = S;
  const tp = Array.from({ length: M }, (_, j) => j * dt);
  const yr = limits().time;
  const tk = st.unit === 'T' ? [[0, '0'], [0.25, 'T/4'], [0.5, 'T/2'], [0.75, '3T/4'], [1, 'T']] : ticks(0, T, 4);
  const p = plot($('cFold'), { scale: SC(), x: [0, T], y: yr, xlabel: st.unit === 'T' ? 'time in the period / *T*' : 'time in the period / min', ylabel: 'signal / –', xticks: tk, yticks: ticks(yr[0], yr[1], 4) });
  p.shadeX(0, onTime(), C['shade-on']); p.shadeX(onTime(), T, C['shade-off']);
  if (st.shape === 'square') p.steps(tp, Array.from(held.subarray(0, M)), C['data-stimulus']);
  else p.line([...tp, T], [...Array.from(stim.subarray(M, 2 * M)), stim[M]], C['data-stimulus'], CHART.lineThin, CHART.dash);
  for (const s of live().filter(s => !s.band)) {
    const c = conc[s.key], avg = tp.map((_, j) => { let v = 0; for (let q = WARM; q < WARM + st.cycles; q++) v += c[q * M + j]; return v / st.cycles; });
    p.line(tp, avg, colorOf(s), CHART.lineThin, CHART.dash);
  }
  for (const s of S.banded) { const ci = S.centre[s.key]; p.line(tp, S.fold.map(r => r[ci]), colorOf(s)); }
  p.axes();
  // the chosen φ in the time domain: the delay it reads, t = (360° − φ)/360° · T/k.
  // The reference repeats every T/k, so at harmonic k the same delay sits k
  // times in the period: all k copies are drawn, each with a grip, and they
  // move together. The first, the time value itself, is drawn a little bolder
  const per = T / st.k;
  const at = phi => Array.from({ length: st.k }, (_, j) => ((360 - phi) % 360) / 360 * per + j * per);
  if (state.preview) for (const t of at(state.preview.phi)) p.vline(t, C['data-highlight'], 1, [1, 3]);
  at(st.phi).forEach((t, j) => p.vline(t, C['data-highlight'], j ? 1 : 1.5, [4, 3]));
  // a grip on top of each line, to grab the ruler by
  const g = 6, xs = at(st.phi).map(t => p.X(t));
  p.ctx.fillStyle = C['data-highlight'];
  for (const x of xs) { p.ctx.beginPath(); p.ctx.moveTo(x - g, p.inner.t); p.ctx.lineTo(x + g, p.inner.t); p.ctx.lineTo(x, p.inner.t + g * 1.4); p.ctx.closePath(); p.ctx.fill(); }
  FD = { p, xs, T, k: st.k };
  p.axes();
  $('subFold').innerHTML = `${st.cycles} cycle${st.cycles > 1 ? 's' : ''} folded and averaged: the noise drops by about √${st.cycles}.`;
}

const psdAt = phi => {
  const r = phi * Math.PI / 180;
  return Array.from(S.I, (v, x) => v * Math.cos(r) + S.Q[x] * Math.sin(r));
};
const shownPhi = () => (state.preview ? state.preview.phi : state.s.phi);
/** Text scale of the centre: CHART.workbenchScale on a wide screen, where the plots fill the window. */
const SC = () => (document.documentElement.dataset.w === 'wide' ? CHART.workbenchScale : 1);

/**
 * Figure 3. Averaged spectra through the period (grey) or, phase-resolved, the
 * spectra for φ = 0, 10, …, 170° (grey); in both the one at the chosen φ
 * (green). "Exactly k" shows A_k(φ). "Summed up to k" adds the harmonics
 * 1 … k, each at the phase that matches the same moment: φ at the fundamental
 * is the time t = (90° − φ)/360° · T, where harmonic h has the phase
 * φ_h = 90° − h (90° − φ). The sum is the averaged spectrum at t without its
 * mean, rebuilt from k harmonics; at k = 1 it is A₁(φ), and with more
 * harmonics it comes closer to the shape of the original. "Amplitude" adds
 * the envelope no φ exceeds: |A_k| = √(I² + Q²), or for the sum its largest
 * value over the period.
 */
function drawSpec() {
  const { st, xs } = S, ax = AXES[st.axis], phi = shownPhi();
  const hs = st.kUpTo ? Array.from({ length: st.k }, (_, i) => i + 1) : [st.k];
  const one = (h, ph) => { const r = ph * Math.PI / 180, { I: I_, Q: Q_ } = S.harm[h]; return Array.from(I_, (v, x) => v * Math.cos(r) + Q_[x] * Math.sin(r)); };
  // the mean of the period, added back to the sum when the grey lines are the
  // averaged spectra themselves (not phase-resolved), so the two compare directly
  const mean = xs.map((_, x) => S.fold.reduce((a_, r_) => a_ + r_[x], 0) / M);
  const spec = (ph, withMean = false) => {
    if (!st.kUpTo) return one(st.k, ph);
    const out = withMean ? mean.slice() : new Array(xs.length).fill(0);
    for (const h of hs) one(h, 90 - h * (90 - ph)).forEach((v, x) => { out[x] += v; });
    return out;
  };
  const env = () => {
    if (!st.kUpTo) return Array.from(S.harm[st.k].I, (v, x) => Math.hypot(v, S.harm[st.k].Q[x]));
    const out = new Array(xs.length).fill(0);
    for (let ph = 0; ph < 360; ph += 5) spec(ph).forEach((v, x) => { out[x] = Math.max(out[x], Math.abs(v)); });
    return out;
  };
  const set = st.allPhi ? Array.from({ length: 18 }, (_, i) => spec(i * 10)) : [];
  const avg = st.allPhi ? [] : Array.from({ length: 12 }, (_, i) => Array.from(S.fold[i * (M / 12)]));
  const yr = limits().spec;
  const ylabel = !st.allPhi ? 'signal / –' : st.kUpTo ? `Σ *A*_*k*_ , *k* ≤ ${st.k} / –` : `*A*_${st.k}_(*φ*) / –`;
  const p = plot($('cSpec'), { scale: SC(), x: [ax.from, ax.to], y: yr, xlabel: ax.label, ylabel, xticks: ax.ticks, yticks: ticks(yr[0], yr[1], 4) });
  p.hline(0);
  for (const s_ of avg) p.line(xs, s_, C['data-faint'], CHART.lineFaint);
  for (const s_ of set) p.line(xs, s_, C['data-faint'], CHART.lineFaint);
  if (st.allPhi && st.absSpec) p.line(xs, env(), C['ink-700'], CHART.lineData, [6, 3]);
  p.line(xs, spec(phi, st.kUpTo && !st.allPhi), C['data-highlight'], CHART.lineHighlight);
  for (const s_ of S.banded) p.text(s_.label.split(',')[0], s_.band[0], yr[1] - (yr[1] - yr[0]) * 0.07, colorOf(s_));
  p.axes();
}

/* phase domain: the points of interest, kept for hover and click; figure 2: its ruler */
let PH = null, FD = null;

function drawPhase() {
  const ph = Array.from({ length: 73 }, (_, i) => i * 5);
  const rows = S.rows.filter(r => r.sp && r.sp.band);
  const yr = limits().phase, amp = yr[1];
  const p = plot($('cPhase'), { scale: SC(),
    x: [0, 360], y: yr, xlabel: 'phase angle *φ* / °', ylabel: '*A*_*k*_(*φ*) / –',
    xticks: [0, 90, 180, 270, 360].map(v => [v, String(v)]), yticks: ticks(yr[0], yr[1], 4),
  });
  p.hline(0);
  if (state.preview) p.vline(state.preview.phi, C['data-highlight'], 1, [1, 3]);
  p.vline(state.s.phi, C['data-highlight'], 1.5, [4, 3]);
  const pois = [];
  for (const r of rows) {
    p.line(ph, ph.map(f => r.I * Math.cos(f * Math.PI / 180) + r.Q * Math.sin(f * Math.PI / 180)), r.color);
    if (r.static || r.amp < 0.01 * amp) continue;
    pois.push({ kind: 'max', row: r, phi: r.phiMax, y: r.amp });
    for (const z of [90, 270]) pois.push({ kind: 'zero', row: r, phi: (r.phiMax + z) % 360, y: 0 });
  }
  const { ctx, X, Y } = p;
  for (const q of pois) {
    if (q.kind === 'max') p.dot(q.phi, q.y, q.row.color);
    else {
      ctx.strokeStyle = q.row.color; ctx.lineWidth = 1.8; ctx.fillStyle = C.surface;
      ctx.beginPath(); ctx.arc(X(q.phi), Y(0), CHART.marker, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    }
    q.px = X(q.phi); q.py = Y(q.y);
  }
  // each maximum read off in the plot: a drop line to the φ axis and a line to
  // the right edge (360°), whose length is the lag δ = 360° − φmax. The angle
  // sits above the dot, δ on its line halfway to the edge, or left of the dot
  // where the line is too short. Where two labels would touch, a δ moves up
  // or down a little and an angle sideways.
  const maxima = pois.filter(q => q.kind === 'max').sort((u, v) => u.phi - v.phi);
  const font = p.font('annotation'), sc = p.scale, placed = [];
  const boxOf = (txt, x, y, align) => {
    const w = richText(ctx, txt, 0, 0, font, 'left', false), h = 15 * sc;
    const l = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    return { l: l - 3, r: l + w + 3, t: y - 12 * sc, b: y - 12 * sc + h, w };
  };
  const hits = bx => placed.some(o => bx.l < o.r && bx.r > o.l && bx.t < o.b && bx.b > o.t);
  const put = (txt, x, y, align, color, nudge) => {
    let bx = boxOf(txt, x, y, align), k = 0;
    while (hits(bx) && k < 6) {
      k += 1;
      const step = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      if (nudge === 'y') { y += step * (bx.b - bx.t + 2); } else { x += step * (bx.w + 6); }
      bx = boxOf(txt, x, y, align);
    }
    placed.push(bx);
    ctx.fillStyle = C.surface; ctx.globalAlpha = 0.85; ctx.fillRect(bx.l, bx.t, bx.r - bx.l, bx.b - bx.t); ctx.globalAlpha = 1;
    ctx.fillStyle = color; richText(ctx, txt, x, y, font, align);
  };
  for (const q of maxima) {
    const c = q.row.color;
    p.line([q.phi, q.phi], [q.y, yr[0]], c, 1, [3, 3]);
    if (q.row.delta >= 0.5) p.line([q.phi, 360], [q.y, q.y], c, 1, [3, 3]);   // δ = 0: nothing to draw, 360° is 0°
    placed.push({ l: X(q.phi) - 6, r: X(q.phi) + 6, t: Y(q.y) - 6, b: Y(q.y) + 6 });   // the dot itself
  }
  // φmax on its drop line near the φ axis, turned to read upwards. Every label
  // ends at the same height, so units, tens and hundreds of all of them line up
  ctx.font = font;
  const lineH = 15 * sc, endAt = richText(ctx, '360°', 0, 0, font, 'left', false) + 6;
  for (const q of maxima) {
    // on the drop line, but kept inside the frame where φmax is close to 0° or 360°
    const txt = `${q.phi.toFixed(0)}°`, w = richText(ctx, txt, 0, 0, font, 'left', false), y0 = p.inner.b - 4;
    const x = Math.min(p.inner.r - lineH / 2 - 2, Math.max(p.inner.l + lineH / 2 + 2, X(q.phi)));
    ctx.save(); ctx.translate(x, y0); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = C.surface; ctx.globalAlpha = 0.85; ctx.fillRect(endAt - w - 3, -lineH / 2, w + 6, lineH); ctx.globalAlpha = 1;
    ctx.fillStyle = q.row.color; richText(ctx, txt, endAt, 4 * sc, font, 'right');
    ctx.restore();
    placed.push({ l: x - lineH / 2, r: x + lineH / 2, t: y0 - endAt - 3, b: y0 });
  }
  // δ: the first free spot of: on its line halfway to the right edge (where
  // the line is long enough), left of its dot, then one row up or down of each
  for (const q of maxima) {
    const txt = `*δ* = ${q.row.delta.toFixed(0)}°`, w = richText(ctx, txt, 0, 0, font, 'left', false);
    const row = 17 * sc, xd = X(q.phi), yd = Y(q.y), room = X(360) - xd - 10;
    const on = [(xd + X(360)) / 2, yd - 4 * sc, 'center'], left = [xd - 9, yd + 5 * sc, 'right'];
    const right = [xd + 9, yd + 5 * sc, 'left'];
    const firsts = q.row.delta < 0.5 ? [right, left] : room >= w + 6 ? [on, left] : [left];
    const cands = [];
    for (const dy of [0, -row, row, -2 * row, 2 * row]) for (const [x, y, al] of firsts) cands.push([x, y + dy, al]);
    const inFrame = bx => bx.t >= p.inner.t && bx.b <= p.inner.b && bx.l >= p.inner.l;
    const pick = cands.find(([x, y, al]) => { const bx = boxOf(txt, x, y, al); return inFrame(bx) && !hits(bx); }) ?? cands[0];
    const bx = boxOf(txt, ...pick);
    placed.push(bx);
    ctx.fillStyle = C.surface; ctx.globalAlpha = 0.85; ctx.fillRect(bx.l, bx.t, bx.r - bx.l, bx.b - bx.t); ctx.globalAlpha = 1;
    ctx.fillStyle = q.row.color; richText(ctx, txt, pick[0], pick[1], font, pick[2]);
  }
  // the ruler's grip: a small triangle on top of the dashed line, to grab it by
  const rx = X(state.s.phi), g = 6;
  ctx.fillStyle = C['data-highlight'];
  ctx.beginPath(); ctx.moveTo(rx - g, p.inner.t); ctx.lineTo(rx + g, p.inner.t); ctx.lineTo(rx, p.inner.t + g * 1.4); ctx.closePath(); ctx.fill();
  p.axes();
  PH = { p, pois, rx };
}

/** A legend under a plot: [label, colour, class] per entry ('dashed', 'bar', 'outline', 'dot', 'ring', …); falsy entries are skipped. */
function legend(el, items) {
  el.innerHTML = items.filter(Boolean).map(([label, color, cls]) => `<span class="${cls === true ? 'dashed' : cls || ''}" style="--c:${color}">${label}</span>`).join('');
}

/**
 * Right panel: the table of values, one row per signal. τ is not repeated
 * here, it is on its slot; the k-scaled amplitude appears for a square wave
 * above k = 1, where the handbook reads it.
 */
function drawValues() {
  const { k, rows, st } = S;
  const scaled = st.shape === 'square' && k > 1;
  const strong = Math.max(...rows.filter(r => r.key !== 'stim').map(r => r.amp), 1e-9);
  $('vK').textContent = k;
  const unit = st.unit === 'T' ? 'T' : 'min';
  const t = v => (st.unit === 'T' ? v.toFixed(3) : v.toFixed(1));
  const head = `<tr><th></th><th><i>φ</i><sub>max</sub></th><th><i>δ</i></th><th><i>t</i><sub>con</sub><br><span class="th-sub">sim. / ${unit}</span></th><th><i>t</i><sub>con</sub><br><span class="th-sub">1st ord.</span></th><th>|<i>A</i><sub>${k}</sub>|</th>${scaled ? `<th>${k}|<i>A</i><sub>${k}</sub>|</th>` : ''}</tr>`;
  const body = rows.map(r => {
    const flat = r.static || r.amp < 1e-4 || r.amp < 0.01 * Math.max(strong, rows[0].amp);
    return `<tr><td style="color:${r.color}" title="${r.label}">${r.key === 'stim' ? 'stim.' : r.label.split(',')[0]}</td>
      <td>${flat ? '–' : r.phiMax.toFixed(0) + '°'}</td><td>${flat ? '–' : r.delta.toFixed(0) + '°'}</td>
      <td>${flat ? '–' : t(r.tcon)}</td><td>${r.theory == null || flat ? '–' : t(r.theory)}</td>
      <td>${r.amp.toFixed(3)}</td>${scaled ? `<td>${(k * r.amp).toFixed(3)}</td>` : ''}</tr>`;
  }).join('');
  $('readout').innerHTML = head + body;
}

function draw() {
  if (!S) return;
  drawTime(); drawFold(); drawSpec(); drawPhase(); drawValues(); controls.refresh(); legends();
}

/** Recompute and redraw after any setting changed. */
function update() { S = compute(); draw(); page.markChanged(); }

/* φ is the reading, not the experiment, so sweeping it does not count as a change (displayOnly below). */

/* The rail: the case, its reset, the stimulus, k, all φ, the sweep, the
   noise, and one switch per species slot. A button says what it is on hover;
   the case, k and noise open a small menu. */
function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const st = state.s, ci = state.idx, changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }),
    '<hr class="rail-rule">',
    rail.fly('case', rail.btn('caseFly', String(ci + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === ci)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }),
    '<hr class="rail-rule">',
    rail.fly('shape', rail.btn('shFly', { square: '⊓', triangle: '⋀', saw: '◿', sine: '∿' }[st.shape], 'Stimulus shape', { text: true }),
      `<div class="fly-title">Stimulus</div>${Object.entries(SHAPE_NAME).map(([v, n]) => rail.item('shape', v, n, v === st.shape)).join('')}`),
    rail.fly('k', rail.btn('kFly', `k${st.k}`, 'Harmonic k', { text: true }),
      `<div class="fly-title">Harmonic <i>k</i></div>${[1, 2, 3, 4, 5, 10, 30].map(k => rail.item('k', k, `k = ${k}`, k === st.k)).join('')}`),
    rail.btn('allPhi', '∥', st.allPhi ? 'Phase-resolved spectra shown. Click for the averaged period' : 'The averaged period shown. Click for the phase-resolved spectra', { on: st.allPhi, text: true }),
    rail.btn('play', playing ? '❚❚' : '▶', playing ? 'Pause the sweep' : 'Sweep φ', { on: playing, text: true }),
    rail.fly('noise', rail.btn('noiseFly', 'σ', 'Noise', { text: true, on: st.noise > 0 }),
      `<div class="fly-title">Noise, <i>σ</i> = ${sigmaFromSlider(st.noise).toFixed(3)}</div>${rail.item('noise', 'new', 'new noise')}${rail.item('noise', 'off', 'no noise', st.noise === 0)}${rail.item('noise', 'case', 'the case’s noise', st.noise === caseS().noise)}`),
    '<hr class="rail-rule">',
    ...st.species.map((s, i) => rail.btn(`sp:${i}`, s.label.split(',')[0].slice(0, 2), `${s.label}: ${s.on ? 'in the sample. Click to take it out' : 'not in the sample. Click to add it'}`, { text: true, on: s.on, style: `--c:${colorOf(s)}` })),
  ].join('');
}
function onRail(r, b) {
  const st = state.s;
  if (r === 'shape') { st.shape = b.dataset.v; syncControls(); }
  else if (r === 'k') { st.k = +b.dataset.v; syncControls(); }
  else if (r === 'allPhi') { st.allPhi = !st.allPhi; syncControls(); }
  else if (r === 'play') { $('play').click(); return; }
  else if (r === 'noise') {
    if (b.dataset.v === 'new') state.seed += 1;
    else st.noise = b.dataset.v === 'off' ? 0 : caseS().noise;
   
  } else if (r.startsWith('sp:')) {
    const s = st.species[+r.slice(3)], before = s.on;
    s.on = !s.on;
    if (!claimColor(s)) { s.on = before; b.classList.add('refused'); setTimeout(() => b.classList.remove('refused'), 900); return; }
    renderSpecies();
  } else return;
  update();
}

/* ---------------------------------------------------------------------------
   Controls: measurement and demodulation
   --------------------------------------------------------------------------- */
/** Write every measurement control from state.s. */
function syncControls() {
  const st = state.s;
  $('allPhi').checked = st.allPhi;
  $('absSpec').checked = st.absSpec; $('absSpec').disabled = !st.allPhi;
  setSeg($('kMode'), st.kUpTo ? 'le' : 'eq');
  setSeg($('shape'), st.shape); setSeg($('harm'), st.k); setSeg($('unit'), st.unit);
  $('period').value = st.T; $('period').disabled = st.unit === 'T';
  $('axis').value = st.axis;
  $('subSpecFold').hidden = st.allPhi; $('subSpecAll').hidden = !st.allPhi;
}

function setPhi(v) {
  state.s.phi = ((Math.round(v) % 360) + 360) % 360;
  draw();
}

/* ---------------------------------------------------------------------------
   Controls: the species slots. Always five, in drive order: a slot can only
   follow the stimulus or a slot above it. Off keeps the values.
   --------------------------------------------------------------------------- */
/** Species cards folded to their name row: all of them when the page opens, then the reader's choice. */
const folded = new Set();
let foldedInit = false;

const freeColor = (except = null) => DYN_COLORS.find(c => !state.s.species.some(s => s !== except && isDyn(s) && s.color === c));
const num = (v, d = 3) => String(+(+v).toFixed(d));

function slotCard(s, i) {
  const st = state.s, ax = AXES[st.axis], lo = Math.min(ax.from, ax.to), hi = Math.max(ax.from, ax.to);
  const opts = [['stim', 'the stimulus'], ...st.species.slice(0, i).map(o => [o.key, `${o.label}${o.on ? '' : ' (off)'}`])]
    .map(([v, t]) => `<option value="${v}"${s.drive === v ? ' selected' : ''}>${t}</option>`).join('')
    + `<option value="static"${isStatic(s) ? ' selected' : ''}${!s.band ? ' disabled' : ''}>nothing (static)</option>`;
  const dis = on => (on ? ' disabled' : '');
  return `<div class="sp-card${s.on ? '' : ' off'}${folded.has(s.key) ? ' folded' : ''}" data-i="${i}" style="--c:${colorOf(s)}">
    <div class="sp-top">
      <label class="switch" title="${s.on ? 'in the sample: click to take it out' : 'not in the sample: click to add it'}"><input type="checkbox" data-f="on"${s.on ? ' checked' : ''}><span></span></label>
      <span class="sp-swatch${s.band ? '' : ' dashed'}"></span>
      ${folded.has(s.key) ? `<span class="sp-label">${s.label}</span>` : `<input type="text" data-f="label" value="${s.label}" aria-label="name">`}
      <button type="button" class="sp-fold" data-f="fold" aria-expanded="${!folded.has(s.key)}" title="${folded.has(s.key) ? 'Show the settings of this species' : 'Fold this species to its name'}">${folded.has(s.key) ? '▸' : '▾'}</button>
      ${i < SLOTS ? `<button type="button" class="rst" data-f="resetSlot" title="this slot back to the case"${slotChanged(i) ? '' : ' hidden'}>↺</button>`
        : '<button type="button" class="sp-x" data-f="remove" title="remove this added species">×</button>'}
    </div>
    <div class="sp-body">
      <label class="ctl wide"><span>follows</span><select data-f="drive">${opts}</select></label>
      <div class="ctl vctl wide" data-k="tau:${i}"></div>
      <div class="ctl vctl wide" data-k="lag:${i}"></div>
      <label class="ctl check wide" title="The species builds up with one time constant while the stimulus is on, and decays with another once it is off, e.g. fast adsorption and slow desorption. The off half is then no longer the mirror image of the on half, and that is what puts signal into the even harmonics (k = 2)."><input type="checkbox" data-f="asym"${s.tauOff != null ? ' checked' : ''}${dis(isStatic(s))}><span>decays at a different rate than it builds up</span></label>
      <div class="ctl vctl wide" data-k="tauOff:${i}"></div>
      <div class="ctl wide"><span>response</span><span class="seg" data-f="invert"><button type="button" data-v="0"${dis(isStatic(s))} aria-pressed="${!s.invert}" title="rises while the stimulus is on">in phase</button><button type="button" data-v="1"${dis(isStatic(s))} aria-pressed="${!!s.invert}" title="falls while the stimulus is on">antiphase</button></span></div>
      ${s.band ? '' : '<p class="sp-note wide">a signal without a band, e.g. the gas in the cell: it drives what follows it and is drawn dashed</p>'}
      <label class="ctl num"><span>centre</span><input type="number" data-f="c" min="${lo}" max="${hi}" step="${Math.abs(ax.step)}" value="${s.band ? num(s.band[0], 1) : ''}"${dis(!s.band)}></label>
      <label class="ctl num"><span>width</span><input type="number" data-f="w" min="${Math.abs(ax.step)}" max="${(hi - lo) / 2}" step="${Math.abs(ax.step)}" value="${s.band ? num(s.band[1], 1) : ''}"${dis(!s.band)}></label>
      <label class="ctl num"><span>height</span><input type="number" data-f="h" min="0.01" step="0.01" value="${s.band ? num(s.band[2], 3) : ''}"${dis(!s.band)}></label>
      <label class="ctl num"><span>stays</span><input type="number" data-f="base" min="0" max="0.95" step="0.05" value="${num(s.base ?? 0, 2)}"${dis(!s.band || isStatic(s))}></label>
    </div>
  </div>`;
}

function renderSpecies() {
  if (!foldedInit) { state.s.species.forEach(s => folded.add(s.key)); foldedInit = true; }
  $('species').innerHTML = state.s.species.map(slotCard).join('');
  $('addSpecies').disabled = state.s.species.length >= MAX_SPECIES;
  controls.fill($('species'));
  legends();
}

/** Turning a slot into a coloured band needs a free colour: A, B and C are the three there are. */
function claimColor(s) {
  if (!isDyn(s)) return true;
  if (!state.s.species.some(o => o !== s && isDyn(o) && o.color === s.color)) return true;
  const c = freeColor(s);
  if (!c) return false;
  s.color = c;
  return true;
}
function refuse(card) {
  card.classList.add('refused');
  card.title = 'Three species already follow the stimulus with a band: A, B and C are the colours there are. Switch one off first.';
  setTimeout(() => card.classList.remove('refused'), 900);
}

$('species').addEventListener('input', e => {
  const t = e.target, f = t.dataset.f, card = t.closest('.sp-card');
  if (!f || !card || f === 'on' || f === 'asym' || f === 'hasBand' || t.closest('.vctl')) return;
  const st = state.s, s = st.species[+card.dataset.i];
  const v = parseFloat(t.value);
  if (f === 'label') { s.label = t.value; legends(); update(); return; }
  if (!Number.isFinite(v)) return;
  const ax = AXES[st.axis], lo = Math.min(ax.from, ax.to), hi = Math.max(ax.from, ax.to);
  if (f === 'c') s.band[0] = Math.min(hi, Math.max(lo, v));
  else if (f === 'w') s.band[1] = Math.max(Math.abs(ax.step), v);
  else if (f === 'h') s.band[2] = Math.max(0.01, v);
  else if (f === 'base') s.base = Math.max(0, Math.min(0.95, v));
  else return;
  update();
});

$('species').addEventListener('change', e => {
  const t = e.target, f = t.dataset.f, card = t.closest('.sp-card');
  if (!f || !card) return;
  const st = state.s, s = st.species[+card.dataset.i];
  const before = clone(s);
  if (f === 'asym') { s.tauOff = t.checked ? s.tau : null; renderSpecies(); update(); return; }
  if (f === 'on') s.on = t.checked;
  else if (f === 'drive') { s.drive = t.value; if (isStatic(s)) s.invert = false; }
  else if (f === 'hasBand') {
    const ax = AXES[st.axis];
    s.band = t.checked ? [(ax.from + ax.to) / 2, Math.abs(ax.to - ax.from) / 6, 0.5] : null;
  } else return;
  if (!claimColor(s)) { Object.assign(s, before); renderSpecies(); refuse($('species').children[+card.dataset.i]); return; }
  renderSpecies();
  update();
});

$('species').addEventListener('click', e => {
  const fb = e.target.closest('[data-f="fold"]');
  if (fb) {
    const key = state.s.species[+fb.closest('.sp-card').dataset.i].key;
    if (folded.has(key)) folded.delete(key); else folded.add(key);
    renderSpecies();
    return;
  }
  // a folded card opens on a click anywhere but its switch and buttons
  const card = e.target.closest('.sp-card.folded');
  if (card && !e.target.closest('.switch, button')) {
    folded.delete(state.s.species[+card.dataset.i].key);
    renderSpecies();
    return;
  }
  const x = e.target.closest('[data-f="remove"]');
  if (x) {
    state.s.species.splice(+x.closest('.sp-card').dataset.i, 1);
    renderSpecies(); update();
    return;
  }
  const r = e.target.closest('[data-f="resetSlot"]');
  if (r) {
    const i = +r.closest('.sp-card').dataset.i;
    state.s.species[i] = caseSlot(i);
    renderSpecies(); update();
    return;
  }
  const b = e.target.closest('[data-f="invert"] button');
  if (!b) return;
  const s = state.s.species[+b.closest('.sp-card').dataset.i];
  s.invert = b.dataset.v === '1';
  setSeg(b.parentElement, b.dataset.v);
  update();
});

/* Adding a species: below the five slots that are always there. An added one
   follows the stimulus with a free colour, or is static when none is left;
   its card has a × to remove it again. */
$('addSpecies').addEventListener('click', () => {
  const st = state.s, ax = AXES[st.axis];
  let n = st.species.length + 1;
  while (st.species.some(s => s.key === `s${n}`)) n++;
  const c = freeColor(), letter = String.fromCharCode(64 + st.species.length + 1);
  const band = [ax.from + (ax.to - ax.from) * 0.75, Math.abs(ax.to - ax.from) / 8, 0.5];
  st.species.push({ key: `s${n}`, on: true, ...sp(letter, c ?? 'data-a', band, c ? 'stim' : 'static', c ? 0.05 * st.T : 0) });
  renderSpecies(); update();
  $('species').lastElementChild?.scrollIntoView({ block: 'nearest' });
});

/* ---------------------------------------------------------------------------
   Legends, case texts as tooltips, case switching
   --------------------------------------------------------------------------- */
/**
 * The legends, one look per kind of line on every page: stimulus grey dashed,
 * a species solid in its colour (a species without a band dashed), the chosen φ
 * and its ruler green dashed, the spectrum at φ green, the other spectra faint
 * grey, summed harmonics and the amplitude ink dashed; on and off as the
 * red and blue background.
 */
function legends() {
  if (!state.s) return;
  const on = live(), st = state.s;
  const mix = c => `color-mix(in srgb, ${c} 30%, white)`;
  const ramp = st.shape === 'triangle' || st.shape === 'saw';
  const onOff = [[ramp ? 'rising' : 'on', mix(C['map-pos']), 'bar'], st.shape !== 'saw' && [ramp ? 'falling' : 'off', mix(C['map-neg']), 'bar']];
  const sp = [['stimulus', C['data-stimulus'], 'dashed'],
    ...on.filter(s => !s.band).map(s => [s.label, colorOf(s), 'dashed']),
    ...on.filter(s => s.band).map(s => [s.label, colorOf(s), ''])];
  legend($('legTime'), [...sp, ...onOff]);
  legend($('legFold'), [...sp, ['delay at <i>φ</i>', C['data-highlight'], 'dashed'], ...onOff]);
  const at = st.kUpTo ? `Σ <i>k</i> ≤ ${st.k} at <i>φ</i>` : `<i>A<sub>${st.k}</sub></i> at <i>φ</i>`;
  legend($('legSpec'), [
    [st.allPhi ? '<i>φ</i> = 0, 10, …, 170°' : 'averaged, through the period', C['data-faint'], ''],
    [at, C['data-highlight'], ''],
    st.allPhi && st.absSpec && ['amplitude', C['ink-700'], 'dashed'],
  ]);
  legend($('legPhase'), [...on.filter(s => s.band).map(s => [s.label, colorOf(s), '']),
    ['chosen <i>φ</i>', C['data-highlight'], 'dashed'], ['<i>φ</i><sub>max</sub>', C['ink-700'], 'dot'], ['zero', C['ink-700'], 'ring']]);
}

/* ---------------------------------------------------------------------------
   Phase domain: hover a point to preview the spectrum there, click to keep
   it, drag anywhere to set φ by hand.
   --------------------------------------------------------------------------- */
const pct = v => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(100 * v))} %`;
function poiText(q) {
  const r = q.row, others = S.rows.filter(o => o.sp && o.sp.band && !o.static && o !== r && o.amp > 1e-3);
  const at = o => Math.cos((q.phi - o.phiMax) * Math.PI / 180);
  const name = o => `<b style="color:${o.color}">${o.label.split(',')[0]}</b>`;
  const rest = others.map(o => {
    const v = at(o);
    return Math.abs(v) < 0.05 ? `${name(o)} is gone here too: its maximum lies within a few degrees of this one (or opposite), so at this <i>φ</i> PSD cannot tell the two apart`
      : `${name(o)} is at ${pct(v)} of its amplitude`;
  });
  const lagNote = `The lag <i>δ</i> = 360° − <i>φ</i><sub>max</sub> = ${r.delta.toFixed(0)}° reads as <i>t</i><sub>con</sub> = ${fmtT(r.tcon)}.`;
  if (q.kind === 'max') {
    const sign = r.sp.invert ? ' It falls while the stimulus is on (antiphase), so this maximum lies about 180° from where a rising band of the same <i>τ</i> would peak.' : '';
    return `<div class="tip-title">${name(r)} at its maximum, <i>φ</i> = ${q.phi.toFixed(0)}°</div>
      <p>The reference is in step with ${name(r)}, so the spectrum shows it at full size, |<i>A</i><sub>${S.k}</sub>| = ${r.amp.toFixed(3)}. ${lagNote}${sign}</p>
      ${rest.length ? `<p>${rest.join('; ')}.</p>` : ''}<p class="tip-hint">click to keep this <i>φ</i></p>`;
  }
  return `<div class="tip-title">${name(r)} is gone, <i>φ</i> = ${q.phi.toFixed(0)}°</div>
    <p>90° from its maximum the reference is a quarter period out of step with ${name(r)}: its product integrates to zero. What the spectrum shows here is only what responds at another time.</p>
    ${rest.length ? `<p>${rest.join('; ')}.</p>` : '<p>No other band follows the stimulus, so the phase-resolved spectrum is flat.</p>'}<p class="tip-hint">click to keep this <i>φ</i></p>`;
}

const cPhase = $('cPhase');
function local(e) {
  const r = cPhase.getBoundingClientRect(), f = cPhase.clientWidth / r.width;
  return { x: (e.clientX - r.left) * f, y: (e.clientY - r.top) * f };
}
function hit(e) {
  if (!PH) return null;
  const { x, y } = local(e);
  let best = null, bd = 11;
  for (const q of PH.pois) { const d = Math.hypot(q.px - x, q.py - y); if (d < bd) { bd = d; best = q; } }
  return best;
}
function phiAt(e) {
  const { x } = local(e), { inner } = PH.p;
  return Math.max(0, Math.min(359, (x - inner.l) / (inner.r - inner.l) * 360));
}
/** Near the ruler: within a few px of the dashed line, inside the plot. */
function onRuler(e) {
  if (!PH) return false;
  const { x, y } = local(e), { inner } = PH.p;
  return Math.abs(x - PH.rx) <= 10 && y >= inner.t - 4 && y <= inner.b;
}
let dragging = false;
cPhase.addEventListener('pointermove', e => {
  if (dragging) { setPhi(phiAt(e)); return; }
  const q = hit(e);
  cPhase.style.cursor = q ? 'pointer' : onRuler(e) ? 'ew-resize' : 'default';
  const prev = state.preview?.poi;
  if (q !== prev) {
    state.preview = q ? { phi: q.phi, poi: q } : null;
    draw();
  }
  if (q) tooltip.show(poiText(q), e.clientX, e.clientY, 'cursor'); else tooltip.hide();
});
cPhase.addEventListener('pointerleave', () => { if (dragging) return; state.preview = null; tooltip.hide(); draw(); });
/* figure 2: drag the delay ruler; φ = 360° − 360°·k·t/T, read in whichever of the k periods it is */
const cFold = $('cFold');
const localIn = (cv, e) => { const r = cv.getBoundingClientRect(), f = cv.clientWidth / r.width; return { x: (e.clientX - r.left) * f, y: (e.clientY - r.top) * f }; };
const onFoldRuler = e => {
  if (!FD) return false;
  const { x, y } = localIn(cFold, e), { inner } = FD.p;
  return y >= inner.t - 4 && y <= inner.b && FD.xs.some(rx => Math.abs(x - rx) <= 10);
};
const phiFromFold = e => {
  const { x } = localIn(cFold, e), { inner } = FD.p;
  const t = Math.max(0, Math.min(FD.T, (x - inner.l) / (inner.r - inner.l) * FD.T)), per = FD.T / FD.k;
  return (360 - 360 * ((t % per) / per) + 360) % 360;
};
let foldDrag = false;
cFold.addEventListener('pointermove', e => {
  if (foldDrag) { setPhi(phiFromFold(e)); return; }
  cFold.style.cursor = onFoldRuler(e) ? 'ew-resize' : 'default';
});
cFold.addEventListener('pointerdown', e => {
  if (!onFoldRuler(e)) return;
  foldDrag = true; cFold.setPointerCapture(e.pointerId);
});
cFold.addEventListener('pointerup', e => { foldDrag = false; try { cFold.releasePointerCapture(e.pointerId); } catch { /* already released */ } });

/* a double-click in either plot moves the ruler there */
const inPlot = (cv, P, e) => { if (!P) return false; const { x, y } = localIn(cv, e), { inner } = P.p; return x >= inner.l && x <= inner.r && y >= inner.t && y <= inner.b; };
cFold.addEventListener('dblclick', e => { if (inPlot(cFold, FD, e)) setPhi(phiFromFold(e)); });
cPhase.addEventListener('dblclick', e => { if (inPlot(cPhase, PH, e)) setPhi(phiAt(e)); });

/* the ruler moves only when grabbed, or when a marked point is clicked; a click elsewhere does nothing */
cPhase.addEventListener('pointerdown', e => {
  const q = hit(e);
  if (q) { state.preview = null; tooltip.hide(); setPhi(q.phi); return; }
  if (!onRuler(e)) return;
  dragging = true; cPhase.setPointerCapture(e.pointerId); tooltip.hide(); state.preview = null;
});
cPhase.addEventListener('pointerup', e => { dragging = false; try { cPhase.releasePointerCapture(e.pointerId); } catch { /* already released */ } });

/* ---------------------------------------------------------------------------
   Value controls: a slider, the number it stands for (type to set it), a ↺
   that appears when the value differs from the case and puts the case's
   value back, and a double-click on the slider for the page default.
   One table describes every one of them; `tau:<i>` is the τ of slot i.
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
/** A case's τ in the time unit on screen (a case in periods, the page in minutes, or the reverse). */
const caseTau = i => (caseS().species[i] ? caseS().species[i].tau * state.s.T / caseS().T : state.s.species[i].tau);
/** A slot as the case has it, in the time unit and on the axis on screen. */
function caseSlot(i) {
  if (!caseS().species[i]) return null;   // a slot the reader added
  const c = clone(caseS().species[i]);
  c.tau *= state.s.T / caseS().T;
  c.band = mapAxis(c.band, caseS().axis, state.s.axis);
  return c;
}
const slotChanged = i => { const c = caseSlot(i); return !!c && JSON.stringify(state.s.species[i]) !== JSON.stringify(c); };

const BIND = {
  noise: {
    label: 'noise <i>σ</i>', unit: '', min: 0, max: 100, step: 1, redraw: 'update',
    get: () => sigmaFromSlider(state.s.noise), set: v => { state.s.noise = 100 * Math.pow(clamp(v, 0, SIG_MAX) / SIG_MAX, 2 / 3); },
    toR: v => 100 * Math.pow(v / SIG_MAX, 2 / 3), fromR: r => sigmaFromSlider(r), fmt: v => v.toFixed(3),
    caseV: () => sigmaFromSlider(caseS().noise), def: 0,
  },
  duty: {
    label: 'on (or rising) fraction of the period', unit: '', min: 0.1, max: 0.9, step: 0.05, redraw: 'update',
    get: () => state.s.duty, set: v => { state.s.duty = Math.round(clamp(v, 0.05, 0.95) * 20) / 20; },
    toR: v => v, fromR: r => +r, fmt: v => v.toFixed(2), caseV: () => caseS().duty ?? 0.5, def: 0.5,
    off: () => state.s.shape !== 'square' && state.s.shape !== 'triangle',
  },
  cycles: {
    label: 'cycles averaged', unit: '', min: 1, max: 12, step: 1, redraw: 'update',
    get: () => state.s.cycles, set: v => { state.s.cycles = Math.round(clamp(v, 1, 12)); },
    toR: v => v, fromR: r => r, fmt: v => String(v), caseV: () => caseS().cycles, def: 4,
  },
  phi: {
    label: 'phase angle <i>φ</i>', unit: '°', min: 0, max: 359, step: 1, redraw: 'draw',
    get: () => state.s.phi, set: v => { state.s.phi = ((Math.round(v) % 360) + 360) % 360; },
    toR: v => v, fromR: r => r, fmt: v => String(v), caseV: () => caseS().phi, def: 0,
  },
  speed: {
    label: 'sweep speed', unit: '° s⁻¹', min: 10, max: 240, step: 10, redraw: 'none',
    get: () => state.speed, set: v => { state.speed = Math.round(clamp(v, 1, 720)); },
    toR: v => v, fromR: r => r, fmt: v => String(v), caseV: () => 80, def: 80,
  },
};
/** The lag of one first-order step at the fundamental, δ = arctan(ωτ), in degrees. */
const lagOf = tau => Math.atan(2 * Math.PI * tau / state.s.T) * 180 / Math.PI;
const tauOfLag = d => Math.tan(clamp(d, 0, 89.5) * Math.PI / 180) * state.s.T / (2 * Math.PI);
function bindOf(key) {
  if (BIND[key]) return BIND[key];
  const i = +key.split(':')[1];
  // the time constant while the species falls, when it has one of its own
  if (key.startsWith('tauOff:')) return {
    label: '<i>τ</i>, decaying', unit: state.s.unit === 'T' ? 'T' : 'min', min: 0, max: 100, step: 1, redraw: 'update',
    get: () => state.s.species[i].tauOff ?? state.s.species[i].tau,
    set: v => { state.s.species[i].tauOff = clamp(v, 0, 2 * state.s.T); },
    toR: v => sliderFromTau(v, state.s.T), fromR: r => tauFromSlider(r, state.s.T),
    fmt: v => (state.s.unit === 'T' ? v.toFixed(3) : v.toFixed(1)),
    caseV: () => { const c = caseS().species[i]; return c ? (c.tauOff ?? c.tau) * state.s.T / caseS().T : state.s.species[i].tau; },
    def: state.s.species[i].tau, off: () => isStatic(state.s.species[i]) || state.s.species[i].tauOff == null,
  };
  // the same step set by its lag: δ of this one step at k = 1, so τ = tan(δ) T / 2π
  if (key.startsWith('lag:')) return {
    label: 'or its lag <i>δ</i> at <i>k</i> = 1', unit: '°', min: 0, max: 89, step: 1, redraw: 'update',
    get: () => lagOf(state.s.species[i].tau), set: v => { state.s.species[i].tau = tauOfLag(v); },
    toR: v => Math.round(v), fromR: r => r, fmt: v => v.toFixed(1),
    caseV: () => lagOf(caseTau(i)), def: lagOf((DEFAULT_SLOTS[i]?.tau ?? 0.05) * state.s.T),
    off: () => isStatic(state.s.species[i]),
  };
  return {
    label: state.s.species[i].tauOff != null ? '<i>τ</i>, building up' : '<i>τ</i>', unit: state.s.unit === 'T' ? 'T' : 'min', min: 0, max: 100, step: 1, redraw: 'update',
    get: () => state.s.species[i].tau, set: v => { state.s.species[i].tau = clamp(v, 0, 2 * state.s.T); },
    toR: v => sliderFromTau(v, state.s.T), fromR: r => tauFromSlider(r, state.s.T),
    fmt: v => (state.s.unit === 'T' ? v.toFixed(3) : v.toFixed(1)), caseV: () => caseTau(i),
    def: (DEFAULT_SLOTS[i]?.tau ?? 0.05) * state.s.T, off: () => isStatic(state.s.species[i]),
  };
}
/** What each folded group is set to, at the right of its heading. */
const sums = foldingGroups(() => {
  const st = state.s;
  return {
    case: `${state.idx + 1} · ${CASES[state.idx].title}`,
    measurement: `${SHAPE_NAME[st.shape]}${(st.shape === 'square' || st.shape === 'triangle') && st.duty !== 0.5 ? ` ${st.duty.toFixed(2)}` : ''} · <i>σ</i> ${sigmaFromSlider(st.noise).toFixed(3)} · ${st.cycles} cycles`,
    demodulation: `<i>k</i> ${st.kUpTo ? '≤' : '='} ${st.k} · <i>φ</i> = ${st.phi}°${st.allPhi ? ' · resolved' : ''}`,
    species: live().map(sp => sp.label.split(',')[0]).join(' ') || 'none on',
  };
});
const controls = valueControls({
  bindOf, update, draw,
  /* what is not a value control: the summaries, φ above panel 1, and ↺ of a species slot */
  after: () => {
    if (!state.s) return;
    sums();
    const pf = $('phiField'), shown = state.preview ? state.preview.phi : state.s.phi;
    if (document.activeElement !== pf) pf.value = Math.round(shown);
    pf.classList.toggle('preview', !!state.preview);
    $('kField').innerHTML = `<i>k</i> ${state.s.kUpTo ? '≤' : '='} ${state.s.k}, `;
    document.querySelectorAll('.sp-card').forEach(c => {
      const r = c.querySelector('[data-f="resetSlot"]');
      if (r) r.hidden = !slotChanged(+c.dataset.i);
    });
  },
});
$('phiField').addEventListener('change', e => {
  const v = parseFloat(String(e.target.value).replace(',', '.'));
  if (Number.isFinite(v)) controls.apply('phi', v);
  e.target.blur(); controls.refresh();
});
$('phiField').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.dispatchEvent(new Event('change')); });

/* ---------------------------------------------------------------------------
   Measurement and demodulation controls
   --------------------------------------------------------------------------- */
$('allPhi').addEventListener('change', e => { state.s.allPhi = e.target.checked; syncControls(); update(); });
$('absSpec').addEventListener('change', e => { state.s.absSpec = e.target.checked; syncControls(); update(); });
$('kMode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.s.kUpTo = b.dataset.v === 'le'; syncControls(); update(); });
$('shape').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.s.shape = b.dataset.v; setSeg($('shape'), state.s.shape); update(); controls.refresh(); });
$('harm').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.s.k = +b.dataset.v; setSeg($('harm'), state.s.k); update(); });
$('reseed').addEventListener('click', () => { state.seed += 1; update(); });

/** Time unit: τ keeps its ratio to T, so the response does not change, only the numbers on the axis. */
$('unit').addEventListener('click', e => {
  const b = e.target.closest('button'), st = state.s;
  if (!b || b.dataset.v === st.unit) return;
  const T = b.dataset.v === 'T' ? 1 : 60;
  for (const s of st.species) { s.tau *= T / st.T; if (s.tauOff != null) s.tauOff *= T / st.T; }
  st.unit = b.dataset.v; st.T = T;
  syncControls(); renderSpecies(); update();
});
$('period').addEventListener('change', e => {
  const st = state.s, v = parseFloat(e.target.value);
  if (!(v > 0) || st.unit === 'T') { e.target.value = st.T; return; }
  st.T = Math.min(600, Math.max(1, v));
  e.target.value = st.T;
  renderSpecies(); update();
});
/** Spectral axis: bands keep their place relative to the axis, in every slot. */
$('axis').addEventListener('change', e => {
  const st = state.s;
  for (const s of st.species) s.band = mapAxis(s.band, st.axis, e.target.value);
  st.axis = e.target.value;
  renderSpecies(); update();
});

/* sweep φ at the chosen speed, in degrees per second */
let playing = false, raf = 0, acc = 0, last = 0;
$('play').addEventListener('click', () => {
  playing = !playing;
  $('play').textContent = playing ? '❚❚ pause' : '▶ sweep φ';
  renderRail();
  last = 0; acc = state.s.phi;
  const stepFn = t => {
    if (!playing) return;
    if (last) {
      acc = (acc + state.speed * (t - last) / 1000) % 360;
      if (Math.round(acc) % 360 !== state.s.phi) setPhi(acc);
    }
    last = t;
    raf = requestAnimationFrame(stepFn);
  };
  if (playing) raf = requestAnimationFrame(stepFn); else cancelAnimationFrame(raf);
});

/* ---------------------------------------------------------------------------
   Start: texts once (their citation markers are numbered once), then a case
   --------------------------------------------------------------------------- */
$('axis').innerHTML = Object.entries(AXES).map(([k, a]) => `<option value="${k}">${a.name}</option>`).join('');
/** state.s is new: a case picked or reset. */
function apply() { state.preview = null; syncControls(); renderSpecies(); S = compute(); }
const page = casePage({
  state, cases: CASES, displayOnly: ['phi'], apply, draw, renderRail, onRail,
  general: GENERAL, equations: [EQ.psd, EQ.tcon, EQ.lag, EQ.square], cite: [$('subSpecFold'), $('subSpecAll'), $('subPhase')], sources: SOURCES,
});
controls.fill(document);
page.start();
