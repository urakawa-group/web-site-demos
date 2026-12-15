/**
 * The controls of the mock solid, the same on both physisorption pages: the open surface and the micropores,
 * the three pore populations as cards, the noise of the measurement; and the rail of the collapsed left panel.
 */
import { clamp, $, speciesCards, lin, log, rail } from '../../../assets/workbench.js';
import { clone } from '../../../assets/util.js';
import { SHAPES, modeName } from './material.js';
import { COLOR } from './draw.js';

const POP = {
  V: { label: 'pore volume <i>V</i>', unit: 'cm³ g⁻¹', ...lin(0.02, 1.5, 0.01, 2), lo: 0.02, hi: 1.5, def: 0.3 },
  w: { label: 'median width <i>w</i>', unit: 'nm', ...log(2, 200, 3), lo: 2, hi: 200, def: 8 },
  s: { label: 'spread in ln <i>w</i>', unit: '', ...lin(0.02, 0.6, 0.01, 2), lo: 0.02, hi: 0.6, def: 0.12 },
  neck: { label: 'neck width', unit: 'nm', ...log(1.5, 50, 3), lo: 1.5, hi: 50, def: 3 },
};
const SOLID = {
  ext: { label: 'open surface <i>a</i><sub>ext</sub>', unit: 'm² g⁻¹', ...lin(0, 500, 1, 0), lo: 0, hi: 500, def: 20, info: '<div class="tip-title">Open surface</div><p>The surface outside every pore: of the particles, and of pores too wide to fill. It carries a film and nothing else.</p>' },
  vmic: { label: 'micropores <i>V</i><sub>micro</sub>', unit: 'cm³ g⁻¹', ...lin(0, 0.5, 0.001, 3), lo: 0, hi: 0.5, def: 0, info: '<div class="tip-title">Micropore volume</div><p>Pores narrower than 2 nm. They fill at very low pressure, before the first layer on the open surface is complete. The model gives them a volume and no width.</p>' },
  K: { label: 'filling constant <i>K</i>', unit: '', ...log(10, 1e5, 2), lo: 10, hi: 1e5, def: 1000, info: '<div class="tip-title">Langmuir constant of the micropores</div><p>How early the micropores fill: half full at <i>x</i> = 1/<i>K</i>.</p>' },
  noise: { label: 'noise, relative', unit: '', ...lin(0, 0.02, 0.001, 3), lo: 0, hi: 0.02, def: 0 },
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
      return { ...g, get: () => q()[f], set: v => { q()[f] = clamp(v, g.lo, g.hi); }, caseV: () => caseS().modes[+i][f], off: () => !q().on || (f === 'neck' && q().shape !== 'necks'), redraw: 'update' };
    }
    const g = SOLID[key];
    return g ? { ...g, get: () => st()[key], set: v => { st()[key] = clamp(v, g.lo, g.hi); }, caseV: () => caseS()[key], off: key === 'K' ? () => !(st().vmic > 0) : undefined, redraw: 'update' } : null;
  }
  let controls = null;
  const changed = i => JSON.stringify(st().modes[i]) !== JSON.stringify(caseS().modes[i]);
  const cards = speciesCards({
    host: $('species'), items: () => st().modes,
    describe: (q, i) => ({
      label: q.label, tail: modeName(q).slice(q.label.length), color: COLOR[q.key], on: q.on, changed: changed(i),
      switchTitle: q.on ? 'part of the solid: click to take these pores out' : 'not in the solid: click to add these pores',
      source: { word: 'ends', value: q.shape, options: Object.entries(SHAPES), title: 'How a pore meets the outside: open at both ends (fills with a cylindrical meniscus, empties with a hemispherical one), closed at one end (both hemispherical, no loop), or a body that can only empty through a narrower neck' },
      body: ['V', 'w', 's', 'neck'].map(f => `<div class="ctl vctl wide" data-k="${f}:${i}"></div>`).join(''),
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
    attach(c) { controls = c; $('reseed').addEventListener('click', () => { state.seed += 1; update(); }); },
    render: () => cards.render(),
    refresh: () => cards.refresh(),
    summaries: () => ({
      solid: `<i>a</i><sub>ext</sub> ${st().ext.toFixed(0)} m² g⁻¹${st().vmic > 0 ? ` · micropores ${st().vmic.toFixed(3)} cm³ g⁻¹` : ''}`,
      pores: st().modes.filter(q => q.on).map(q => `${q.key} ${+q.w.toPrecision(3)} nm`).join(' · ') || 'none',
      measurement: `noise ${st().noise.toFixed(3)}`,
    }),
    /** The quick switches: open, the case, its reset, one switch per population. */
    railHtml(page, cases) {
      const changedCase = $('caseSelect').classList.contains('changed');
      return [
        rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
        rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }), `<div class="fly-title">Case</div>${cases.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
        rail.btn('reset', '↺', changedCase ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changedCase }), rail.rule,
        ...st().modes.map((q, i) => rail.btn('pop', q.key, `${modeName(q)}: ${q.on ? 'in the solid' : 'not in the solid'}`, { text: true, on: q.on, style: `--c:${COLOR[q.key]}` }).replace('data-r="pop"', `data-r="pop" data-v="${i}"`)),
      ].join('');
    },
    onRail(r, b) { if (r === 'pop') { const q = st().modes[+b.dataset.v]; q.on = !q.on; cards.render(); update(); } },
  };
}
