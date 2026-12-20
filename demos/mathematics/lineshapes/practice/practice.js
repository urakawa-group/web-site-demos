/**
 * Lineshapes | In Practice: the page. State, controls, drawing and play; the numbers come from model.js. See the
 * comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { CHART } from '../../../../assets/tokens.js';
import { eqNumber, onPanel } from '../../../../assets/formulas.js';
import { plot, ticks, fillBetween, rgba } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, layout, casePage, segClick, SC, $, lin, log, clamp, rail, tipRow, tableHead as head, tableGroup, speciesCards } from '../../../../assets/workbench.js';
import { SHAPES, KINDS, paramOf, shortName, lineOf } from '../lines.js';
import { SOURCES, EQ_OF, EQ_LEAST_SQUARES, EQ_SCHERRER, num } from '../equations.js';
import { LOOK, cornerNames, sweeper, playSwitch, TEMPO } from '../draw.js';
import { CASES, DISPLAY_ONLY, TECHNIQUES, FIT_KINDS, limitsOf, solve } from './model.js';

initShell({ page: 'demo' });
layout();

const LSQ = 'Least Squares';
const EQUATIONS = [onPanel(EQ_LEAST_SQUARES, [2, 3, 4]), EQ_SCHERRER, ...KINDS.map(k => EQ_OF[k])];
const GENERAL = `<h2>What This Page Shows</h2>
  <p>One or two lines on the axis of a technique, measured with noise, or for particles counted one by one into bins. The lines have a true shape; the fit is told another, or the same. Panel 1 is the measurement with the true lines under it; panel 2 the lines the fit finds; panel 3 what the fit leaves, against the noise; panel 4 how far each fitted position, width and area is from the truth.</p>
  <p>A fit with the wrong shape still converges, and its residual can be small. What gives it away is a residual with a pattern instead of noise: wings left over where the true line has longer tails, a dip at the top where it is narrower. The areas are what suffer most, and a ratio of two areas fitted with the same wrong shape suffers less than each area alone.</p>
  <h2>Using the Plots</h2>
  <p>Pick the technique, the true shape and the shape of the fit on the left. Play moves line B across the axis while the fit follows. The fit starts close to the true lines, so it finds the best lines of its shape, not another minimum somewhere else. A case only sets values; hover it for what it shows.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
let R = null, LIM = null;
function compute() { LIM = limitsOf(state.s.technique); R = solve(state.s); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
const T = () => TECHNIQUES[state.s.technique];
const xRange = () => (T().reversed ? [...T().range].reverse() : T().range);
const span = () => T().range[1] - T().range[0];
const digits = () => (span() >= 100 ? 0 : span() >= 10 ? 1 : 2);
const xlabel = () => `${T().axis} / ${T().unit}`;
/** The y range of panels 1 and 2: fixed by the true lines, so noise and the fit do not rescale it. */
const yTop = () => 1.55 * Math.max(...R.truth, 1e-12);   // room above the lines for the names in the corner
const frame = (cv, sc, y, ylabel, yfmt) => plot(cv, { x: xRange(), y, xlabel: xlabel(), ylabel, xticks: ticks(...T().range, 6, v => String(+v.toFixed(digits()))), yticks: ticks(y[0], y[1], 4, yfmt), scale: sc });
const fmtY = top => v => (top >= 100 ? String(Math.round(v)) : String(+v.toPrecision(2)));
const LINE = { a: LOOK.a, b: LOOK.b };
/** What a line is called: its letter, or what the reader typed on its card. */
const nameOf = key => state.s[`name${key.toUpperCase()}`] || key.toUpperCase();
/** The name of each line above its maximum, in its colour: A and B with what they are. */
function namePeaks(p, parts) {
  R.compare.forEach((q, j) => {
    const y = parts[j], i = y.indexOf(Math.max(...y));
    p.text(nameOf(q.key), R.xs[i], y[i] + 0.05 * (p.yAt(p.inner.t) - p.yAt(p.inner.b)), LINE[q.key], 'center', undefined, false);
  });
}
const fitName = () => (state.s.fitKind === 'same' ? shortName(state.s.kind) : FIT_KINDS[state.s.fitKind]);

/** The data: bars for counted particles, a thin line for a measured curve. */
function drawData(p, faint = false) {
  const color = faint ? rgba(LOOK.data, 0.45) : LOOK.data;
  if (T().bins) {
    const half = R.step / 2, { ctx } = p;
    ctx.fillStyle = rgba(LOOK.data, faint ? 0.15 : 0.3);
    R.xs.forEach((x, i) => { const l = p.X(x - half), r = p.X(x + half), t = p.Y(R.data[i]), b = p.Y(0); ctx.fillRect(Math.min(l, r), t, Math.abs(r - l) - 1, b - t); });
  } else p.line(R.xs, R.data, color, CHART.lineThin);
}

function drawMeasurement(cv, sc) {
  const top = yTop(), p = frame(cv, sc, [Math.min(0, -0.1 * top * (state.s.noise > 0.05 ? 1 : 0.3)), top], T().signal, fmtY(top));
  drawData(p);
  R.parts.forEach((y, j) => p.line(R.xs, y, LINE[R.compare[j].key], CHART.lineThin, CHART.dash));
  namePeaks(p, R.parts);
  cornerNames(p, [[T().bins ? `${state.s.count} particles counted` : 'measured', LOOK.data], [`true lines: ${shortName(state.s.kind)}, dashed`, LOOK.data]], T().reversed ? 'right' : 'left');
  p.axes();
}
function drawFit(cv, sc) {
  const top = yTop(), p = frame(cv, sc, [Math.min(0, -0.1 * top * (state.s.noise > 0.05 ? 1 : 0.3)), top], T().signal, fmtY(top));
  drawData(p, true);
  R.fittedParts.forEach((y, j) => p.line(R.xs, y, LINE[R.compare[j].key], CHART.lineData));
  p.line(R.xs, R.model, LOOK.sum, CHART.lineData * 1.2);
  namePeaks(p, R.fittedParts);
  cornerNames(p, [[`fit: ${fitName()}${R.eta != null ? `, ${state.s.fitKind === 'fraserSuzuki' ? '*A*' : '*η*'} = ${R.eta.toFixed(2)}` : ''}`, LOOK.sum], !R.fit.isConverged && ['the fit did not converge', LOOK.data]], T().reversed ? 'right' : 'left');
  p.axes();
}
/** Panel 3: the residual, with the band of one standard deviation of the noise (of the counts, for particles). */
function drawResidual(cv, sc) {
  const band = T().bins ? R.model.map(v => Math.sqrt(Math.max(v, 1))) : R.xs.map(() => R.noiseLevel);
  const top = 1.7 * Math.max(...R.residual.map(Math.abs), ...band, 1e-12);
  const p = frame(cv, sc, [-top, top], `residual / ${T().signal.split(' / ')[1]}`, fmtY(top));
  fillBetween(p, R.xs, band.map(v => -v), band, LOOK.family);
  p.hline(0, LOOK.reference);
  p.line(R.xs, R.residual, LOOK.sum, CHART.lineThin);
  cornerNames(p, [['residual', LOOK.sum], [`grey: ±1 standard deviation of the ${T().bins ? 'counts' : 'noise'}`, LOOK.data]], T().reversed ? 'right' : 'left');
  p.axes();
}
/** Panel 4: fitted against true, per line: position (in widths), width and area, in percent. */
function drawCompare(cv, sc) {
  const lim = 50, groups = [['position', 'errorPosition'], ['width', 'errorFwhm'], ['area', 'errorArea']];
  const p = plot(cv, { x: [0, 3], y: [-lim, lim], xlabel: '', ylabel: 'fit − true / %', xticks: groups.map((g, i) => [i + 0.5, g[0]]), yticks: ticks(-lim, lim, 4, v => String(v)), scale: sc });
  p.hline(0, LOOK.reference);
  const n = R.compare.length, bw = 0.6 / n, { ctx } = p;
  groups.forEach(([, key], i) => R.compare.forEach((q, j) => {
    const v = 100 * q[key], x0 = i + 0.2 + j * bw, shown = clamp(v, -lim, lim);
    ctx.fillStyle = LINE[q.key];
    const y0 = p.Y(0), y1 = p.Y(shown);
    ctx.fillRect(p.X(x0) + 2, Math.min(y0, y1), p.X(x0 + bw) - p.X(x0) - 4, Math.abs(y1 - y0) || 1);
    p.text(`${v >= 0 ? '+' : '−'}${num(Math.abs(v), Math.abs(v) < 10 ? 1 : 0)}`, x0 + bw / 2, shown >= 0 ? shown + 0.06 * lim : shown - 0.2 * lim, LINE[q.key], 'center', undefined, false);
  }));
  cornerNames(p, R.compare.map(q => [nameOf(q.key), LINE[q.key]]));
  p.axes();
}

function drawPanels() {
  const sc = SC();
  drawMeasurement($('cData'), sc); drawFit($('cFit'), sc); drawResidual($('cRes'), sc); drawCompare($('cCmp'), sc);
  $('subData').innerHTML = T().bins ? `${state.s.count} particles drawn from the true distribution, counted in bins; dashed: the true lines, as expected counts.` : `${T().name}: the true ${shortName(state.s.kind)} lines (dashed) and what is measured, with noise.`;
  $('subFit').innerHTML = `The lines a least-squares fit with the ${fitName()} finds, and their sum.`;
  $('subRes').innerHTML = `Data minus fit. The band: ±1 standard deviation of the ${T().bins ? 'counts' : 'noise'}. A pattern beyond it is the wrong shape.`;
  $('subCmp').innerHTML = 'Fitted minus true, per line: the position in widths, the width and the area, in percent.';
  $('technique').value = state.s.technique; $('kind').value = state.s.kind; $('fitKind').value = state.s.fitKind;
  lineCards.refresh();
  playState();
}

function drawTable() {
  const eq = t => eqNumber(EQUATIONS, t), u = T().unit, d = digits() + 1;
  let r = head('the fit', LOOK.sum);
  r += tipRow('shape', state.s.fitKind === 'same' ? shortName(state.s.kind) : FIT_KINDS[state.s.fitKind], 'The shape the fit is told the lines have.', LSQ, eq);
  if (R.eta != null) r += state.s.fitKind === 'fraserSuzuki' ? tipRow('<i>A</i>, fitted', num(R.eta, 2), 'Asymmetry the Fraser-Suzuki fit finds, shared by the lines.', LSQ, eq) : tipRow('<i>η</i>, fitted', num(R.eta, 2), 'Lorentzian fraction the pseudo-Voigt fit finds, shared by the lines.', LSQ, eq);
  r += tipRow('converged', R.fit.isConverged ? `yes, ${R.fit.iterations} steps` : 'no', 'Whether the sum of squares stopped falling before the steps ran out.', LSQ, eq);
  r += tipRow(T().bins ? 'rms residual' : 'rms / noise', T().bins ? num(R.fit.rms, 2) : num(R.fit.rms / R.noiseLevel, 2), T().bins ? 'Root mean square of the residual, in particles per bin.' : 'Root mean square of the residual over the standard deviation of the noise: 1 means the fit leaves only noise.', LSQ, eq);
  r = tableGroup(r, LOOK.sum);
  for (const q of R.compare) {
    let g = head(`${nameOf(q.key)}, true | fitted`, LINE[q.key]);
    g += tipRow('position', `${num(q.true.position, d)} | ${num(q.fit.position, d)} ${u}`, 'The maximum of the line.');
    g += tipRow('width', `${num(q.true.fwhm, d)} | ${num(q.fit.fwhm, d)} ${u}`, 'Full width at half maximum.');
    g += tipRow('area', `${num(q.true.area, 3)} | ${num(q.fit.area, 3)}`, T().bins ? 'Share of the particles.' : state.s.technique === 'tpr' ? 'Integrated area of the line: with a constant heating rate proportional to the H₂ it consumed.' : 'Integrated area of the line.');
    r += tableGroup(g, LINE[q.key]);
  }
  const Rd = R.reading;
  let h = head('what is read off');
  if (state.s.technique === 'gc') R.compare.forEach((q, j) => { h += tipRow(`${nameOf(q.key)}, max | mean`, `${num(q.true.position, 3)} | ${num(Rd.retentionMean[j], 3)} min`, 'Retention time at the maximum of the true peak, and its mean: for a tailing peak they differ.'); });
  if (Rd.scherrer) h += tipRow('Scherrer size, true | fit', `${num(Rd.scherrer.true, 1)} | ${num(Rd.scherrer.fit, 1)} nm`, 'Crystallite size from the width, with K = 0.9 and Cu Kα₁, no instrumental width.', 'Scherrer', eq);
  if (Rd.meanCounted != null) h += tipRow('mean: true | counted | fit', `${num(Rd.meanTrue, 1)} | ${num(Rd.meanCounted, 1)} | ${num(Rd.meanFit, 1)} nm`, 'Mean diameter of the true distribution, of the counted particles, and of the fitted line.');
  if (Rd.ratioTrue != null) h += tipRow(`${nameOf('b')} / ${nameOf('a')}, true | fit`, `${num(Rd.ratioTrue, 3)} | ${num(Rd.ratioFit, 3)}`, 'Ratio of the two areas, as for a quantification by ratio.');
  r += tableGroup(h);
  $('readout').innerHTML = r;
  $('sideNote').innerHTML = `Hover a row for what it is. Positions and widths in ${T().unit}${T().areaUnit ? `, areas in ${T().areaUnit}` : ''}. The numbers are illustrative.`;
}

function draw() { if (!R) return; drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); draw(); page.markChanged(); }

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const ownKeys = () => SHAPES[state.s.kind].params.map(q => q.key);
const step = () => 10 ** (Math.floor(Math.log10(span())) - 3);
const LINES = {
  positionA: ['position', 'Where line A has its maximum.'], fwhmA: ['width', 'Full width at half maximum of A.'], areaA: ['area', 'Area of A.'],
  positionB: ['position', 'Where line B has its maximum. Play moves it.'], fwhmB: ['width', 'Full width at half maximum of B.'], areaB: ['area', 'Area of B.'],
};
const controls = valueControls({
  bindOf: key => {
    const set = v => { state.s[key] = clamp(['n', 'count', 'seed'].includes(key) ? Math.round(v) : v, ...(LIM ?? limitsOf(state.s?.technique ?? 'gc'))[key]); };
    const base = { get: () => state.s[key], set, caseV: () => caseS()[key], redraw: 'update' };
    const L = LIM ?? limitsOf(state.s?.technique ?? 'gc');
    if (key.startsWith('height')) {
      const k = key.slice(-1), what = `Height of line ${k} at its maximum, in the units of the signal. Its area follows from height and width.`;
      return { label: 'height', unit: heightUnit(), ...log(...heightRange(), 3), get: () => heightOf(k), set: v => setHeight(k, v), caseV: () => heightOf(k, caseS()),
        def: heightOf(k, caseS()), redraw: 'update', off: () => !isOn(k.toLowerCase()), info: `<div class="tip-title">height</div><p>${what}</p>` };
    }
    if (key.startsWith('fwhm')) {
      // a new width keeps the height, as on the species cards of MCR-ALS: the area follows
      const k = key.slice(-1), [lo, hi] = L[key];
      return { ...base, label: 'width', unit: T().unit, ...lin(lo, hi, step(), digits() + 1), def: caseS()[key], off: () => !isOn(k.toLowerCase()),
        set: v => { const h = heightOf(k); state.s[key] = clamp(v, lo, hi); if (!T().bins) setHeight(k, h); },
        info: `<div class="tip-title">width</div><p>${LINES[key][1]} A new width keeps the height; the area follows.</p>` };
    }
    if (LINES[key]) {
      const isArea = key.startsWith('area'), [, hi] = L[key];
      return { ...base, label: LINES[key][0], unit: isArea ? T().areaUnit : T().unit, ...(isArea ? log(1e-3, hi) : lin(...L[key], step(), digits() + 1)), def: caseS()[key], off: () => !isOn(key.slice(-1).toLowerCase()), info: `<div class="tip-title">${LINES[key][0]}</div><p>${LINES[key][1]}</p>` };
    }
    if (key === 'noise') return { ...base, label: 'noise', unit: '', ...lin(...L.noise, 0.001, 3), def: 0.01, off: () => !!T().bins, info: '<div class="tip-title">Noise</div><p>Standard deviation of the noise, as a fraction of the highest point of the true curve. Counted particles have no added noise: theirs is that of counting.</p>' };
    if (key === 'count') return { ...base, label: 'particles counted', unit: '', ...log(...L.count, 3), def: 200, off: () => !T().bins, info: '<div class="tip-title">Particles Counted</div><p>How many diameters are drawn from the true distribution and counted. Only for the particle count.</p>' };
    const q = paramOf(key);
    return { ...base, label: q.html, unit: '', ...lin(...L[key], key === 'n' ? 1 : 0.01, q.d), def: q.def, info: `<div class="tip-title">${q.html}, ${SHAPES[KINDS.find(k => SHAPES[k].params.includes(q))].name}</div><p>${q.what}.</p>` };
  },
  update, draw,
});
const sums = foldingGroups(() => ({
  technique: T().name,
  truth: `${shortName(state.s.kind)}${ownKeys().map(k => `, ${paramOf(k).html} ${state.s[k].toFixed(paramOf(k).d)}`).join('')}`,
  fit: fitName(),
  play: play.running() ? state.s.tempo : 'off',
  lines: ['a', 'b'].filter(isOn).map(nameOf).join(' and '),
  measurement: T().bins ? `${state.s.count} particles` : `noise ${state.s.noise}`,
}));
$('technique').innerHTML = Object.entries(TECHNIQUES).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('');
$('kind').innerHTML = KINDS.map(k => `<option value="${k}">${SHAPES[k].name}</option>`).join('');
$('fitKind').innerHTML = Object.entries(FIT_KINDS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
// another technique: its axis, and the lines of the first case that uses it, so they lie on the axis
$('technique').addEventListener('change', e => {
  const t = e.target.value; if (!(t in TECHNIQUES)) return;
  play.stop();
  const ref = CASES.find(c => c.s.technique === t).s;
  for (const k of ['technique', 'positionA', 'fwhmA', 'areaA', 'positionB', 'fwhmB', 'areaB']) state.s[k] = ref[k];
  compute(); placeControls(); lineCards.render(); draw(); page.markChanged();
});
$('kind').addEventListener('change', e => { const kind = e.target.value; if (kind in SHAPES) { state.s.kind = kind; placeControls(); update(); } });
$('fitKind').addEventListener('change', e => { const kind = e.target.value; if (kind in FIT_KINDS) { state.s.fitKind = kind; update(); } });
/* The two lines as cards, like the species of the MCR-ALS and MES pages: a switch, a name the reader can type,
   ↺ back to the case, and the line's own position, width and area. One line always stays on. */
const LINE_KEYS = ['a', 'b'], FIELDS = ['position', 'fwhm', 'area'];
/* Height and area of a line: area = height · width / h₁, with h₁ the height of the area-1 line of width 1. */
const unitHeight = (s = state.s) => lineOf(s.kind, s).height;
const heightOf = (k, s = state.s) => s[`area${k}`] * unitHeight(s) / s[`fwhm${k}`];
const setHeight = (k, h) => { state.s[`area${k}`] = clamp(h, 0, Infinity) * state.s[`fwhm${k}`] / unitHeight(); };
const heightUnit = () => T().signal.split(' / ')[1] ?? '';
/** From a thousandth of the case's highest line to twenty times it. */
const heightRange = () => { const top = Math.max(heightOf('A', caseS()), caseS().onB ? heightOf('B', caseS()) : 0, 1e-12); return [top / 1000, 20 * top]; };
/** Sliders of a card: position, height and width; counted particles keep their share of the count instead of a height. */
const sliderKeys = key => (T().bins ? ['position', 'fwhm', 'area'] : ['position', 'height', 'fwhm']).map(f => `${f}${key.toUpperCase()}`);
const isOn = key => (key === 'a' ? state.s.onA !== false || !state.s.onB : !!state.s.onB);
const fieldsOf = key => FIELDS.map(f => `${f}${key.toUpperCase()}`);
const lineChanged = key => fieldsOf(key).some(k => state.s[k] !== caseS()[k]) || isOn(key) !== (key === 'a' ? true : !!caseS().onB);
const lineCards = speciesCards({
  host: $('lines'), items: () => LINE_KEYS.map(key => ({ key })), startFolded: false,
  describe: ({ key }) => ({
    label: nameOf(key), color: LINE[key], on: isOn(key), changed: lineChanged(key), source: null,
    switchTitle: isOn(key) ? 'in the measurement: click to take this line out (one line always stays)' : 'not in the measurement: click to add it',
    body: sliderKeys(key).map(k => `<div class="ctl vctl wide" data-k="${k}"></div>`).join(''),
  }),
  act: {
    toggle: (i, on) => {
      const key = LINE_KEYS[i], other = LINE_KEYS[1 - i];
      if (on || isOn(other)) { if (key === 'a') state.s.onA = on; else state.s.onB = on; }
      if (!state.s.onB) play.stop();
      lineCards.render(); update();
    },
    rename: (i, text) => { state.s[`name${LINE_KEYS[i].toUpperCase()}`] = text; draw(); },
    reset: i => {
      const key = LINE_KEYS[i];
      for (const k of fieldsOf(key)) state.s[k] = caseS()[k];
      if (key === 'a') state.s.onA = true; else state.s.onB = caseS().onB;
      lineCards.render(); update();
    },
  },
  drawn: () => controls.fill($('lines')),
});
$('newNoise').addEventListener('click', () => { state.s.seed = state.s.seed % 999 + 1; update(); });
const play = sweeper({
  range: () => { const [a, b] = T().range; return [Math.max(a, state.s.positionA - 3 * state.s.fwhmA), Math.min(b, state.s.positionA + 4 * state.s.fwhmA)]; },
  value: () => state.s.positionB, seconds: () => TEMPO[state.s.tempo] ?? TEMPO.slow, step: v => { state.s.positionB = v; update(); }, onStop: () => draw(),
});
const playState = playSwitch($('playSeg'), { sweep: play, tempo: () => state.s.tempo, setTempo: v => { state.s.tempo = v; }, enabled: () => state.s.onB, after: draw });
/** Only the parameters of the true shape on the left, then the rest. */
function placeControls() {
  $('params').innerHTML = SHAPES[state.s.kind].params.map(q => `<div class="ctl vctl" data-k="${q.key}"></div>`).join('') || '<p class="side-note">No parameter of its own: its shape is fixed.</p>';
  controls.fill(document);
}

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.btn('play', play.running() ? '❚❚' : '►', play.running() ? 'Pause' : 'Move B across the axis', { disabled: !state.s.onB }),
    rail.btn('noise', '⟳', 'New noise', { text: true }),
  ].join('');
}
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY,
  apply: () => { play.stop(); compute(); placeControls(); lineCards.render(); }, draw, renderRail, general: GENERAL, equations: EQUATIONS, sources: SOURCES,
  onRail: r => { if (r === 'play' && state.s.onB) { play.toggle(); draw(); } else if (r === 'noise') { state.s.seed = state.s.seed % 999 + 1; update(); } },
});
rowTips($('readout'));
page.start();
