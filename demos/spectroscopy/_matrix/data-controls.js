/**
 * The controls of the mock data, the same on every page of the matrix topics:
 * species cards, kinetics, measurement; and the data carried from one page to
 * the next in the address (?data=).
 */
import { clamp, $ } from '../../../assets/workbench.js';
import { AXES, spanOf, mapSpecies, sourceOf } from './mixture.js';
import { clone } from '../../../assets/util.js';
import { COLOR, DATA_KEYS, nameOf, schemeOf } from './data.js';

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
    if (key === 'drift') return { label: 'baseline drift', unit: '', ...lin(0, 0.3, 0.01, 2), get: () => st().drift, set: v => { st().drift = clamp(v, 0, 0.5); }, caseV: () => caseS().drift, def: 0, redraw: 'update' };
    return null;
  }

  const folded = new Set(['A', 'B', 'C', 'D']);
  const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function slotCard(sp, i) {
    const f = folded.has(sp.key);
    const above = st().species.slice(0, i), opt = (v, t) => `<option value="${v}"${(sp.src ?? 'start') === v ? ' selected' : ''}>${t}</option>`;
    const prof = `<label class="ctl wide" title="Where this species comes from: there at the start, formed from a species above it (first order, at its own k), growing linearly over the run, or with exactly the profile of a species above it"><span>comes from</span><select data-f="src">
        ${opt('start', 'there at the start')}${above.map(o => opt(`from:${o.key}`, `forms from ${o.key}`)).join('')}${opt('ramp', 'grows over the run')}${above.map(o => opt(`as:${o.key}`, `exactly as ${o.key}`)).join('')}</select></label>`;
    return `<div class="sp-card${sp.on ? '' : ' off'}${f ? ' folded' : ''}" data-i="${i}" style="--c:${COLOR[sp.key]}">
      <div class="sp-top">
        <label class="switch" title="${sp.on ? 'adds to the spectra: click to make it invisible (it still takes part in the kinetics)' : 'invisible: it takes part in the kinetics but adds nothing to the spectra. Click to show it'}"><input type="checkbox" data-f="on"${sp.on ? ' checked' : ''}><span></span></label>
        <span class="sp-swatch"></span>
        ${f ? `<span class="sp-label">${esc(nameOf(st(), i))}</span>` : `<input type="text" data-f="label" value="${esc(sp.label)}" aria-label="name" title="The name; where it comes from is added from the card">`}
        <button type="button" class="sp-fold" data-f="fold" aria-expanded="${!f}" title="${f ? 'Show the settings of this species' : 'Fold this species to its name'}">${f ? '▸' : '▾'}</button>
        <button type="button" class="rst" data-f="resetSlot" title="this species back to the case"${slotChanged(i) ? '' : ' hidden'}>↺</button>
      </div>
      <div class="sp-body">
        ${prof}
        <div class="ctl vctl wide" data-k="c:${i}"></div>
        <div class="ctl vctl wide" data-k="w:${i}"></div>
        <div class="ctl vctl wide" data-k="h:${i}"></div>
        <div class="ctl vctl wide" data-k="shift:${i}"></div>
        <div class="ctl vctl wide" data-k="k:${i}"></div>
        <div class="ctl vctl wide" data-k="c0:${i}"></div>
      </div>
    </div>`;
  }
  let controls = null, hooks = null;
  function renderSpecies() { $('species').innerHTML = st().species.map(slotCard).join(''); controls?.fill($('species')); }
  function attach(c, h) {
    controls = c; hooks = h;
    $('species').addEventListener('input', e => {
      const t = e.target, card = t.closest('.sp-card');
      if (!card || t.dataset.f !== 'label') return;
      st().species[+card.dataset.i].label = t.value;
      hooks.labels();
    });
    $('species').addEventListener('change', e => {
      const t = e.target, f = t.dataset.f, card = t.closest('.sp-card');
      if (!card) return;
      const sp = st().species[+card.dataset.i];
      if (f === 'on') sp.on = t.checked;
      else if (f === 'src') { sp.src = t.value; if (t.value === 'start' && !(sp.c0 > 0)) sp.c0 = 1; }
      else return;
      renderSpecies(); hooks.update();
    });
    $('species').addEventListener('click', e => {
      const t = e.target.closest('[data-f]'), card = e.target.closest('.sp-card');
      if (!card) return;
      const i = +card.dataset.i, key = st().species[i].key;
      if (t?.dataset.f === 'fold') { if (folded.has(key)) folded.delete(key); else folded.add(key); renderSpecies(); hooks.changed(); return; }
      if (t?.dataset.f === 'resetSlot') {
        st().species[i] = clone(caseSp(i));
        renderSpecies(); hooks.update(); return;
      }
      if (card.classList.contains('folded') && !e.target.closest('.switch')) { folded.delete(key); renderSpecies(); hooks.changed(); }
    });
    $('axis').innerHTML = Object.entries(AXES).map(([k, a]) => `<option value="${k}">${a.name}</option>`).join('');
    $('axis').addEventListener('change', e => {
      const to = e.target.value;
      st().species = st().species.map(sp => mapSpecies(sp, st().axis, to));
      st().axis = to;
      renderSpecies(); hooks.relimit();
    });
    $('reseed').addEventListener('click', () => { state.seed += 1; hooks.update(); });
  }
  /** After every refresh: the axis select, the off state and names of the cards, and each card's ↺. */
  function refresh() {
    $('axis').value = st().axis;
    document.querySelectorAll('.sp-card').forEach((card, i) => {
      const sp = st().species[i];
      card.classList.toggle('off', !sp.on);
      const lab = card.querySelector('.sp-label'); if (lab) lab.textContent = nameOf(st(), i);
      const rst = card.querySelector('[data-f="resetSlot"]'); if (rst) rst.hidden = !slotChanged(i);
    });
  }
  const summaries = () => ({
    species: schemeOf(st()),
    measurement: `${st().axis === 'generic' ? 'generic' : st().axis.toUpperCase()} · <i>q</i> ${st().q} · <i>ε</i> ${st().noise.toFixed(4)} · drift ${st().drift.toFixed(2)}`,
  });
  return { bind, caseSp, slotChanged, renderSpecies, attach, refresh, summaries };
}

/** Data carried over from a sibling page, if the address has any. */
export function carriedData() {
  const raw = new URLSearchParams(location.search).get('data');
  if (!raw) return null;
  try {
    const d = JSON.parse(decodeURIComponent(escape(atob(raw))));
    return Object.fromEntries(DATA_KEYS.filter(k => k in d).map(k => [k, d[k]]));
  } catch { return null; }
}
