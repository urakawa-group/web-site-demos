/**
 * The mock solid of the physisorption pages and its isotherm, without a page: what the solid is made of (an open
 * surface, micropores, up to three populations of cylinders), the stored materials the cases use, and simulate().
 * All numbers are illustrative: the solid is made up so that its pores are known.
 *
 * Settings of a material:
 *   ext        open (external) surface, m² g⁻¹: carries a film only
 *   vmic, K    micropore volume, cm³ g⁻¹, and the Langmuir constant of their filling
 *   modes[3]   pore populations A, B, C: { on, shape, V, w, s, neck }
 *                V     pore volume, cm³ g⁻¹         w   median width, nm        s   width of the log-normal in ln w
 *                shape 'open' | 'closed' | 'necks'  neck  width of the neck, nm (used with 'necks')
 *   noise      relative noise on every point of the measurement
 */
import { rng } from '../../../assets/linalg.js';
import { clone, shapedLike } from '../../../assets/util.js';
import { FILMS, STP_TO_LIQ, lognormal, fillPressures, uptake, externalFilm, langmuir, pressureGrid } from './sorption.js';

export const SHAPES = { open: 'open at both ends', closed: 'closed at one end', necks: 'behind a neck' };
const mode = (key, o = {}) => ({ key, label: key, on: false, shape: 'open', V: 0.3, w: 8, s: 0.12, neck: 3, ...o });
export const MATERIAL_BASE = { ext: 20, vmic: 0, K: 1000, modes: [mode('A', { on: true, V: 0.5 }), mode('B', { w: 20 }), mode('C', { w: 80, s: 0.2 })], noise: 0 };
export const MATERIAL_KEYS = Object.keys(MATERIAL_BASE);
/** A material: the base with changes, and per population the changes in `modes` ({ A: {...} }). */
export function material(o = {}, modes = {}) {
  const m = { ...clone(MATERIAL_BASE), ...o };
  m.modes = m.modes.map(q => ({ ...q, ...(modes[q.key] ?? {}) }));
  return m;
}
/** The stored materials, from the simplest: both pages take their cases from here. */
export const MATERIALS = {
  flat: material({ ext: 100 }, { A: { on: false } }),
  open: material(),
  narrow: material({}, { A: { w: 3.2, s: 0.06, V: 0.4 } }),
  cavitation: material({}, { A: { shape: 'necks', w: 7, neck: 3 } }),
  blocking: material({}, { A: { shape: 'necks', w: 12, s: 0.15, neck: 7.5 } }),
  micro: material({ ext: 150, vmic: 0.232 }, { A: { on: false } }),
  hierarchical: material({ ext: 50, vmic: 0.093 }),
  bimodal: material({}, { A: { w: 6, V: 0.3 }, B: { on: true, w: 25, s: 0.15, V: 0.4 } }),
  macro: material({ ext: 10 }, { A: { on: false }, C: { on: true, V: 0.5 } }),
};

/** The name of a population for a tooltip: "A, 8 nm cylinders" or "A, 7 nm behind 3 nm necks". */
export const modeName = q => `${q.label}, ${+q.w.toPrecision(3)} nm ${q.shape === 'necks' ? `behind ${+q.neck.toPrecision(3)} nm necks` : q.shape === 'closed' ? 'cylinders, one end closed' : 'cylinders'}`;

const FINE = 400;   // points of the drawn curves between X_LO and X_HI
export const X_LO = 1e-4, X_HI = 0.995;
/** The x of the drawn curves: half of them spread in log x below 0.05, where micropores fill, the rest linear. */
const fineX = Array.from({ length: FINE }, (_, i) => (i < 100 ? X_LO * (0.05 / X_LO) ** (i / 100) : 0.05 + (X_HI - 0.05) * (i - 100) / (FINE - 101)));

/**
 * The isotherm of a material. Returns
 *   x, ads, des        the curves, liquid volume in cm³ g⁻¹ over fine x
 *   parts              the same per component: { ext, micro, A: { ads, des }, … } (only populations that are on)
 *   points             the measurement: { ads: { x, n }, des: { x, n } }, n in cm³ g⁻¹ STP, with noise
 *   pops               per population on: { key, cls, fill }, the classes and where each fills and empties
 *   truth              what the solid really holds (truthOf)
 *   at(x)              liquid volume on both branches at one x, per component
 */
export function simulate(m, seed = 1) {
  const film = FILMS.hj;
  const pops = m.modes.filter(q => q.on && q.V > 0).map(q => { const cls = lognormal(q.w, q.s, q.V); return { key: q.key, mode: q, cls, fill: fillPressures(cls, q.shape, q.neck, film) }; });
  const at = x => {
    const ext = externalFilm(x, m.ext, film), micro = langmuir(x, m.vmic, m.K), out = { ext, micro, ads: ext + micro, des: ext + micro };
    for (const p of pops) { const a = uptake(x, p.cls, p.fill.ads, film), d = uptake(x, p.cls, p.fill.des, film); out[p.key] = { ads: a, des: d }; out.ads += a; out.des += d; }
    return out;
  };
  const rows = fineX.map(at);
  const parts = { ext: rows.map(r => r.ext), micro: rows.map(r => r.micro) };
  for (const p of pops) parts[p.key] = { ads: rows.map(r => r[p.key].ads), des: rows.map(r => r[p.key].des) };
  const grid = pressureGrid(), g = rng(seed);
  const measure = (xs, br) => ({ x: xs, n: xs.map(x => at(x)[br] / STP_TO_LIQ * (1 + m.noise * g())) });
  return { x: fineX, ads: rows.map(r => r.ads), des: rows.map(r => r.des), parts, pops, at, points: { ads: measure(grid.ads, 'ads'), des: measure(grid.des, 'des') }, truth: truthOf(m, pops) };
}

/** What the solid holds: volumes by IUPAC class of width, the wall area of its cylinders, the area outside micropores. */
export function truthOf(m, pops) {
  let small = 0, meso = 0, macro = 0, aPore = 0;
  for (const { cls } of pops) for (let i = 0; i < cls.w.length; i++) {
    if (cls.w[i] < 2) small += cls.v[i]; else if (cls.w[i] <= 50) meso += cls.v[i]; else macro += cls.v[i];
    aPore += 4e3 * cls.v[i] / cls.w[i];
  }
  return { vMicro: m.vmic + small, vMeso: meso, vMacro: macro, vPore: m.vmic + small + meso + macro, aPore, aExt: m.ext, aOut: m.ext + aPore };
}

/** A material carried in the address (?data=), fitted to the shape of the base; null without one. */
export function carriedMaterial(search) {
  const raw = new URLSearchParams(search).get('data');
  if (!raw) return null;
  try {
    // the address is written by whoever made the link: only what has the shape of the base gets in, and a
    // population keeps its own key and one of the known shapes
    const d = JSON.parse(decodeURIComponent(escape(atob(raw)))), m = Object.fromEntries(MATERIAL_KEYS.filter(k => k in d).map(k => [k, shapedLike(MATERIAL_BASE[k], d[k])]));
    m.modes = m.modes?.map((q, i) => ({ ...q, key: MATERIAL_BASE.modes[i].key, shape: q.shape in SHAPES ? q.shape : 'open' }));
    if (!m.modes) delete m.modes;
    return m;
  } catch { return null; }
}
/** The link to a sibling page with this material in the address. */
export const carryLink = (href, s) => `${href}?data=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(Object.fromEntries(MATERIAL_KEYS.map(k => [k, s[k]])))))))}`;
