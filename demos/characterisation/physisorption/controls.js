/**
 * The controls of the mock solid, the same on both physisorption pages: the open surface, how it adsorbs and the micropores,
 * the three pore populations as cards, the noise of the measurement; and the rail of the collapsed left panel.
 */
import { clamp, $, speciesCards, lin, log, rail, setSeg, segClick } from '../../../assets/workbench.js';
import { clone } from '../../../assets/util.js';
import { SHAPES, SURFACES, LIMITS, modeName } from './material.js';
import { COLOR } from './draw.js';
import { FITS } from './methods.js';

const L = LIMITS;
const POP = {
  V: { label: 'pore volume <i>V</i>', unit: 'cm³ g⁻¹', ...lin(...L.V, 0.01, 2), def: 0.3 },
  w: { label: 'median width <i>w</i>', unit: 'nm', ...log(...L.w, 3), def: 8 },
  s: { label: 'spread in ln <i>w</i>', unit: '', ...lin(...L.s, 0.01, 2), def: 0.12 },
  neck: { label: 'neck width', unit: 'nm', ...log(...L.neck, 3), def: 3 },
  ns: { label: 'spread of the necks', unit: '', ...lin(...L.ns, 0.01, 2), def: 0 },
};
const SOLID = {
  ext: { label: 'open surface <i>a</i><sub>ext</sub>', unit: 'm² g⁻¹', ...lin(...L.ext, 1, 0), def: 20, info: '<div class="tip-title">Open surface</div><p>The surface outside every pore: of the particles, and of pores too wide to fill. It carries a film and nothing else.</p>' },
  vmic: { label: 'micropores <i>V</i><sub>micro</sub>', unit: 'cm³ g⁻¹', ...lin(...L.vmic, 0.001, 3), def: 0, info: '<div class="tip-title">Micropore volume</div><p>Pores narrower than 2 nm. They fill at very low pressure, before the first layer on the open surface is complete. The model gives them a volume and no width.</p>' },
  K: { label: 'filling constant <i>K</i>', unit: '', ...log(...L.K, 2), def: 1000, info: '<div class="tip-title">Langmuir constant of the micropores</div><p>How early the micropores fill: half full at <i>x</i> = 1/<i>K</i>.</p>' },
  vmic2: { label: 'wider micropores', unit: 'cm³ g⁻¹', ...lin(...L.vmic2, 0.001, 3), def: 0, info: '<div class="tip-title">A second group of micropores</div><p>Wider micropores fill later and over a wider range of pressure. With both groups the first rise of the isotherm is rounder: type I(b).</p>' },
  K2: { label: 'their constant <i>K</i>', unit: '', ...log(...L.K2, 2), def: 30 },
  cw: { label: 'BET constant of the film', unit: '', ...lin(...L.cw, 0.1, 1), def: 0.7, info: '<div class="tip-title">A weakly adsorbing surface</div><p>The film is 0.354 nm per layer of a BET isotherm with this constant. Below 2 the isotherm has no knee: the adsorbate prefers its own layers to the surface.</p>' },
  noise: { label: 'noise, relative', unit: '', ...lin(...L.noise, 0.001, 3), def: 0 },
  xTop: { label: 'highest pressure <i>x</i><sub>top</sub>', unit: '', ...lin(...L.xTop, 0.001, 3), def: 0.995, info: '<div class="tip-title">Highest pressure of the measurement</div><p>Where the adsorption branch ends and the desorption branch starts. Pores that fill above it hold no liquid in any point, so the total pore volume misses them and BJH never sees them empty.</p>' },
  npts: { label: 'points per branch', unit: '', ...lin(...L.npts, 1, 0), def: 45, info: '<div class="tip-title">Points of the measurement</div><p>Pressures at which each branch is measured between <i>x</i> = 0.05 and the highest pressure, evenly spaced. The adsorption branch has 0.4 times as many more below 0.05, spaced in log <i>x</i>. Every fit and the BJH distribution see only these points.</p>' },
};

/**
 * The material controls of a page. state.s holds the settings, caseS() the case's; update() recomputes and draws.
 * Returns { bind(key), attach(controls), refresh(), summaries(), railHtml(page, cases), onRail(r, b) }.
 */
export function materialControls(state, caseS, update) {
  const st = () => state.s;
  function bind(key) {
    if (key.includes(':')) {
      const [f, i] = key.split(':'), g = POP[f], q = () => st().modes[+i];
      return { ...g, get: () => q()[f], set: v => { q()[f] = clamp(v, ...LIMITS[f]); }, caseV: () => caseS().modes[+i][f], off: () => !q().on || ((f === 'neck' || f === 'ns') && q().shape !== 'necks'), redraw: 'update' };
    }
    const g = SOLID[key];
    return g ? { ...g, get: () => st()[key], set: v => { st()[key] = clamp(key === 'npts' ? Math.round(v) : v, ...LIMITS[key]); }, caseV: () => caseS()[key], off: { K: () => !(st().vmic > 0), K2: () => !(st().vmic2 > 0), cw: () => st().surface !== 'weak' }[key], redraw: 'update' } : null;
  }
  let controls = null;
  const changed = i => JSON.stringify(st().modes[i]) !== JSON.stringify(caseS().modes[i]);
  const cards = speciesCards({
    host: $('species'), items: () => st().modes,
    describe: (q, i) => ({
      label: q.label, tail: modeName(q).slice(q.label.length), color: COLOR[q.key], on: q.on, changed: changed(i),
      switchTitle: q.on ? 'part of the solid: click to take these pores out' : 'not in the solid: click to add these pores',
      source: { word: 'ends', value: q.shape, options: Object.entries(SHAPES), title: 'How a pore meets the outside: open at both ends (fills with a cylindrical meniscus, empties with a hemispherical one), closed at one end (both hemispherical, no loop), or a body that can only empty through a narrower neck' },
      body: ['V', 'w', 's', 'neck', 'ns'].map(f => `<div class="ctl vctl wide" data-k="${f}:${i}"></div>`).join(''),
    }),
    act: {
      toggle: (i, on) => { st().modes[i].on = on; cards.render(); update(); },
      rename: (i, text) => { st().modes[i].label = text || st().modes[i].key; },
      source: (i, v) => { st().modes[i].shape = v in SHAPES ? v : 'open'; cards.render(); update(); },
      reset: i => { st().modes[i] = clone(caseS().modes[i]); cards.render(); update(); },
    },
    drawn: () => controls?.fill($('species')),
  });
  return {
    bind,
    attach(c) { controls = c; segClick('surface', v => { if (v in SURFACES) { st().surface = v; update(); } }); $('reseed').addEventListener('click', () => { state.seed += 1; update(); }); },
    render: () => cards.render(),
    refresh: () => { cards.refresh(); setSeg($('surface'), st().surface); },
    summaries: () => ({
      solid: `<i>a</i><sub>ext</sub> ${st().ext.toFixed(0)} m² g⁻¹ | ${SURFACES[st().surface]}${st().vmic + st().vmic2 > 0 ? ` | micropores ${(st().vmic + st().vmic2).toFixed(3)} cm³ g⁻¹` : ''}`,
      pores: st().modes.filter(q => q.on).map(q => `${q.key} ${+q.w.toPrecision(3)} nm`).join(' | ') || 'none',
      measurement: `${st().npts} points | to ${st().xTop.toFixed(3)} | noise ${st().noise.toFixed(3)}`,
    }),
    /** The quick switches: open, the case, its reset, one switch per population. */
    railHtml(page, cases) {
      const changedCase = $('caseSelect').classList.contains('changed');
      return [
        rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
        rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${cases.map((c, i) => rail.item('case', i, `${i + 1}. ${c.title}`, i === state.idx)).join('')}`),
        rail.btn('reset', '↺', changedCase ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changedCase }), rail.rule,
        ...st().modes.map((q, i) => rail.btn('pop', q.key, `${modeName(q)}: ${q.on ? 'in the solid' : 'not in the solid'}`, { text: true, on: q.on, v: i, style: `--c:${COLOR[q.key]}` })),
      ].join('');
    },
    onRail(r, b) { if (r === 'pop') { const q = st().modes[+b.dataset.v]; q.on = !q.on; cards.render(); update(); } },
  };
}

/**
 * The settings of an analysis that are not the solid, the same on every page that analyses it: the range of the
 * chosen isotherm equation in x (lo, hi; the two keep a factor 1.2 apart), that of the t-plot in nm (tLo, tHi; 0.03
 * nm apart), and the highest point BJH starts from (bjhTop). state.s holds the settings, caseS() the case's.
 * Returns { bind(key) (null for a key it does not own), get(key), set(key, v) }.
 */
export function analysisControls(state, caseS) {
  const X_END = i => ({ get: s => s.ranges[s.fit][i], put: (s, v) => { s.ranges[s.fit][i] = v; } }), OWN = key => ({ get: s => s[key], put: (s, v) => { s[key] = v; } });
  const ENDS = {
    lo: { label: 'from <i>x</i>', unit: '', ...log(0.001, 0.4, 3), lim: [0.001, 0.4], def: 0.05, ...X_END(0), fix: v => Math.min(v, ENDS.hi.get(state.s) / 1.2) },
    hi: { label: 'to <i>x</i>', unit: '', ...log(0.002, 0.5, 3), lim: [0.002, 0.5], def: 0.2, ...X_END(1), fix: v => Math.max(v, ENDS.lo.get(state.s) * 1.2) },
    tLo: { label: 'from <i>t</i>', unit: 'nm', ...lin(0.2, 1, 0.01, 2), lim: [0.2, 1], def: 0.35, ...OWN('tLo'), fix: v => Math.min(v, state.s.tHi - 0.03) },
    tHi: { label: 'to <i>t</i>', unit: 'nm', ...lin(0.25, 1.1, 0.01, 2), lim: [0.25, 1.1], def: 0.5, ...OWN('tHi'), fix: v => Math.max(v, state.s.tLo + 0.03) },
    bjhTop: { label: 'BJH from <i>x</i> at most', unit: '', ...lin(0.8, 1, 0.005, 3), lim: [0.8, 1], def: 1, info: '<div class="tip-title">Where BJH starts</div><p>BJH walks the branch down from its highest point at or below this pressure. At 1 it takes the whole branch. An instrument report can start lower, near <i>x</i> = 0.90, and then leaves out every pore wider than about 20 nm.</p>', ...OWN('bjhTop'), fix: v => v },
  };
  const get = key => ENDS[key].get(state.s);
  /** Set an end: inside its limits and on the right side of the other end. */
  const set = (key, v) => { const b = ENDS[key]; b.put(state.s, +b.fix(clamp(v, ...b.lim)).toPrecision(3)); };
  return {
    get, set,
    bind: key => (ENDS[key] ? { ...ENDS[key], get: () => get(key), set: v => set(key, v), caseV: () => ENDS[key].get({ ...caseS(), fit: state.s.fit }), redraw: 'update' } : null),
    /** The name and range of the isotherm equation, for a summary line. */
    fitSummary: () => `${FITS[state.s.fit].name} | <i>x</i> ${get('lo').toFixed(3)} to ${get('hi').toFixed(3)}`,
  };
}
