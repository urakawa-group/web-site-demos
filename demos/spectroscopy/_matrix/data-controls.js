/**
 * The controls of the mock data, the same on every page of the matrix topics:
 * species cards, kinetics, measurement; and the data carried from one page to
 * the next in the address (?data=).
 */
import { clamp, $, speciesCards } from '../../../assets/workbench.js';
import { AXES, spanOf, mapSpecies, sourceOf, BASE_SHAPE, BASE_TIME } from './mixture.js';
import { clone, shapedLike } from '../../../assets/util.js';
import { COLOR, DATA_KEYS, nameOf, schemeOf, DATA_BASE } from './data.js';

/* ---------------------------------------------------------------------------
   Controls of the data: species cards, kinetics, measurement
   --------------------------------------------------------------------------- */
const kFromR = r => (r <= 0 ? 0 : 0.005 * Math.pow(200, (r - 1) / 99));
const rFromK = k => (k <= 0 ? 0 : clamp(Math.round(1 + 99 * Math.log(k / 0.005) / Math.log(200)), 1, 100));
/** The scale of a value control: lin, the slider is the value; log, 40 slider steps between lo and hi. Spread into a binding. */
export const lin = (min, max, step, d) => ({ min, max, step, toR: v => v, fromR: r => r, fmt: v => (+v).toFixed(d) });
export const log = (lo, hi, digits = 2) => {
  const a = Math.log10(lo), span = Math.log10(hi) - a;
  return { min: 0, max: 40, step: 1, toR: v => Math.round(40 * (Math.log10(clamp(v, lo, hi)) - a) / span), fromR: r => 10 ** (a + span * r / 40), fmt: v => (+v).toPrecision(digits) };
};

/**
 * The data controls of a page. state.s holds the settings, caseS() the
 * case's. Returns { bind(key), caseSp(i), slotChanged(i), renderSpecies(),
 * summaries(), onAxis(to) }; the page calls attach(controls, hooks) once its
 * value controls exist.
 */
export function dataControls(state, caseS) {
  const st = () => state.s;
  const caseSp = i => (st().axis === caseS().axis ? caseS().species[i] : mapSpecies(caseS().species[i], caseS().axis, st().axis));
  const slotChanged = i => JSON.stringify(st().species[i]) !== JSON.stringify(caseSp(i));
  function spBind(f, i) {
    const sp = () => st().species[i], a = AXES[st().axis], span = spanOf(st().axis);
    const lo = Math.min(a.from, a.to), hi = Math.max(a.from, a.to), d = span >= 100 ? 0 : 1, unit = st().axis === 'ir' ? 'cm⁻¹' : st().axis === 'xas' ? 'eV' : '';
    const g = {
      c: { label: 'centre', unit, ...lin(lo, hi, span / 240, d), def: (lo + hi) / 2 },
      w: { label: 'width', unit, ...lin(span / 120, span / 2, span / 240, d), def: span / 12 },
      h: { label: st().axis === 'xas' ? 'white line' : 'height', unit: '', ...lin(0, 1.5, 0.01, 2), def: 0.5 },
      shift: { label: 'shift at full', unit, ...lin(-span / 15, span / 15, span / 240, d), def: 0 },
      k: { label: 'forms at <i>k</i>', unit: 'min⁻¹', min: 0, max: 100, step: 1, toR: rFromK, fromR: kFromR, fmt: v => (+v).toFixed(3), def: 0.05 },
      c0: { label: 'at the start', unit: '', ...lin(0, 1, 0.01, 2), def: 1 },
    }[f];
    const kind = () => sourceOf(st(), i).kind;
    const off = f === 'k' ? () => kind() !== 'from' : f === 'c0' ? () => kind() !== 'start' && kind() !== 'from' : () => !sp().on;
    return { ...g, get: () => sp()[f] ?? g.def, set: v => { sp()[f] = clamp(v, g.min, f === 'k' ? 1 : g.max); }, caseV: () => caseSp(i)[f] ?? g.def, off, redraw: 'update' };
  }
  function bind(key) {
    if (key.includes(':')) { const [f, i] = key.split(':'); return spBind(f, +i); }
    if (key === 'q') return { label: 'spectra <i>q</i>', unit: '', ...lin(10, 120, 1, 0), get: () => st().q, set: v => { st().q = clamp(Math.round(v), 10, 120); }, caseV: () => caseS().q, def: 60, redraw: 'update' };
    if (key === 'noise') return {
      label: 'noise <i>ε</i>', unit: '', min: 0, max: 40, step: 1,
      get: () => st().noise, set: v => { st().noise = clamp(v, 0, 0.05); }, toR: v => Math.round(v / 0.0005), fromR: r => r * 0.0005,
      fmt: v => v.toFixed(4), caseV: () => caseS().noise, def: 0, redraw: 'update',
    };
    if (key === 'drift') return { label: 'baseline, amount', unit: '', ...lin(0, 0.3, 0.01, 2), get: () => st().drift, set: v => { st().drift = clamp(v, 0, 0.5); }, caseV: () => caseS().drift, def: 0, redraw: 'update' };
    return null;
  }

  /* The cards: workbench.js draws them; here is what a species of the mixture is called, where it can come from,
     and its own controls. The name is its letter (or what the reader typed) plus where it comes from. */
  const tailOf = i => nameOf(st(), i).slice(st().species[i].label.length);
  const body = i => ['c', 'w', 'h', 'shift', 'k', 'c0'].map(f => `<div class="ctl vctl wide" data-k="${f}:${i}"></div>`).join('');
  let controls = null, hooks = null;
  const cards = speciesCards({
    host: $('species'), items: () => st().species,
    describe: (sp, i) => {
      const above = st().species.slice(0, i);
      return {
        label: sp.label, tail: tailOf(i), color: COLOR[sp.key], on: sp.on, changed: slotChanged(i), body: body(i),
        switchTitle: sp.on ? 'adds to the spectra: click to make it invisible (it still takes part in the kinetics)' : 'invisible: it takes part in the kinetics but adds nothing to the spectra. Click to show it',
        source: {
          word: 'comes from', value: sp.src ?? 'start',
          title: 'Where this species comes from: there at the start, formed from a species above it (first order, at its own k), growing linearly over the run, or with exactly the profile of a species above it',
          options: [['start', 'there at the start'], ...above.map(o => [`from:${o.key}`, `forms from ${o.key}`]), ['ramp', 'grows over the run'], ...above.map(o => [`as:${o.key}`, `exactly as ${o.key}`])],
        },
      };
    },
    act: {
      toggle: (i, on) => { st().species[i].on = on; cards.render(); hooks.update(); },
      rename: (i, text) => { st().species[i].label = text; hooks.labels(); },
      source: (i, v) => { const sp = st().species[i]; sp.src = v; if (v === 'start' && !(sp.c0 > 0)) sp.c0 = 1; cards.render(); hooks.update(); },
      reset: i => { st().species[i] = clone(caseSp(i)); cards.render(); hooks.update(); },
    },
    drawn: () => controls?.fill($('species')),
  });
  const renderSpecies = () => cards.render();
  function attach(c, h) {
    controls = c; hooks = h;
    $('axis').innerHTML = Object.entries(AXES).map(([k, a]) => `<option value="${k}">${a.name}</option>`).join('');
    $('axis').addEventListener('change', e => {
      const to = e.target.value;
      st().species = st().species.map(sp => mapSpecies(sp, st().axis, to));
      st().axis = to;
      renderSpecies(); hooks.relimit();
    });
    // the baseline: its shape over the spectral axis and its course over the measurement
    for (const [id, opts] of [['driftShape', BASE_SHAPE], ['driftTime', BASE_TIME]]) {
      $(id).innerHTML = Object.entries(opts).map(([k, [name]]) => `<option value="${k}">${name}</option>`).join('');
      $(id).addEventListener('change', e => { st()[id] = e.target.value; hooks.relimit(); });
    }
    $('reseed').addEventListener('click', () => { state.seed += 1; hooks.update(); });
  }
  /** After every refresh: the axis select, the off state and names of the cards, and each card's ↺. */
  function refresh() { $('axis').value = st().axis; $('driftShape').value = st().driftShape ?? 'tilt'; $('driftTime').value = st().driftTime ?? 'grows'; cards.refresh(); }
  const summaries = () => ({
    species: schemeOf(st()),
    measurement: `${st().axis === 'generic' ? 'generic' : st().axis.toUpperCase()} · <i>q</i> ${st().q} · <i>ε</i> ${st().noise.toFixed(4)} · baseline ${st().drift.toFixed(2)}`,
  });
  return { bind, caseSp, slotChanged, renderSpecies, attach, refresh, summaries };
}

/** Data carried over from a sibling page, if the address has any. */
export function carriedData() {
  const raw = new URLSearchParams(location.search).get('data');
  if (!raw) return null;
  try {
    // the address is written by whoever made the link: only what has the shape of the default data gets in
    const d = JSON.parse(decodeURIComponent(escape(atob(raw))));
    return Object.fromEntries(DATA_KEYS.filter(k => k in d).map(k => [k, shapedLike(DATA_BASE[k], d[k])]));
  } catch { return null; }
}
