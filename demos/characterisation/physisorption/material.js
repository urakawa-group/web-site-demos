/**
 * The mock solid of the physisorption pages and its isotherm, without a page: what the solid is made of (an open
 * surface, micropores, up to three populations of cylinders), the stored materials the cases use, and simulate().
 * All numbers are illustrative: the solid is made up so that its pores are known.
 *
 * Settings of a material:
 *   ext        open (external) surface, m² g⁻¹: carries a film only
 *   surface    how every wall adsorbs: 'hj' a film by the Harkins-Jura curve, 'weak' a BET film with the small
 *              constant cw (types III and V), 'layers' one layer after the other (type VI)
 *   vmic, K    micropore volume, cm³ g⁻¹, and the Langmuir constant of their filling
 *   vmic2, K2  a second group of micropores, for wider ones that fill later (type I(b))
 *   modes[3]   pore populations A, B, C: { on, shape, V, w, s, neck }
 *                V     pore volume, cm³ g⁻¹         w   median width, nm        s   width of the log-normal in ln w
 *                shape 'open' | 'closed' | 'necks'  neck  median width of the necks, nm (used with 'necks')
 *                ns    spread of the necks in ln w; 0: one neck width
 *   noise      relative noise on every point of the measurement
 *   npts       points of each branch above x = 0.05; the adsorption branch has 0.4 times as many more below it
 *   xTop       the highest relative pressure measured: the adsorption branch ends there, the desorption branch starts there
 */
import { rng } from '../../../assets/linalg.js';
import { clamp, clone, shapedLike } from '../../../assets/util.js';
import { FILMS, STP_TO_LIQ, weakFilm, layerFilm, population, uptake, externalFilm, langmuir, pressureGrid } from './sorption.js';

export const SHAPES = { open: 'open at both ends', closed: 'closed at one end', necks: 'behind a neck' };
export const SURFACES = { hj: 'strong', weak: 'weak', layers: 'layer by layer' };
/** The film every wall of a material carries, t(x) in nm. */
export const filmOf = m => (m.surface === 'weak' ? weakFilm(m.cw) : m.surface === 'layers' ? layerFilm : FILMS.hj);
const mode = (key, o = {}) => ({ key, label: key, on: false, shape: 'open', V: 0.3, w: 8, s: 0.12, neck: 3, ns: 0, ...o });
export const MATERIAL_BASE = { ext: 20, surface: 'hj', cw: 0.7, vmic: 0, K: 1000, vmic2: 0, K2: 30, modes: [mode('A', { on: true, V: 0.5 }), mode('B', { w: 20 }), mode('C', { w: 80, s: 0.2 })], noise: 0, npts: 45, xTop: 0.995 };
export const MATERIAL_KEYS = Object.keys(MATERIAL_BASE);
/** What a value of a material may be, [least, most]: the controls take their ends from here, and so does limited(). */
export const LIMITS = { ext: [0, 500], cw: [0.1, 5], vmic: [0, 0.5], K: [10, 1e5], vmic2: [0, 0.5], K2: [10, 1e5], noise: [0, 0.02], npts: [8, 120], xTop: [0.9, 0.995], V: [0.02, 1.5], w: [2, 200], s: [0.02, 0.8], neck: [1.5, 50], ns: [0, 0.5] };
const within = (o, keys) => { for (const k of keys) if (k in o) o[k] = clamp(o[k], ...LIMITS[k]); return o; };
/** A material with every value inside its limits, every population under its own key and with a known shape. */
export function limited(m) {
  within(m, ['ext', 'cw', 'vmic', 'K', 'vmic2', 'K2', 'noise', 'npts', 'xTop']);
  if ('npts' in m) m.npts = Math.round(m.npts);
  if ('surface' in m && !(m.surface in SURFACES)) m.surface = 'hj';
  if (m.modes) m.modes = m.modes.map((q, i) => within({ ...q, key: MATERIAL_BASE.modes[i].key, shape: q.shape in SHAPES ? q.shape : 'open' }, ['V', 'w', 's', 'neck', 'ns']));
  return m;
}
/** A material: the base with changes, and per population the changes in `modes` ({ A: {...} }). */
export function material(o = {}, modes = {}) {
  const m = { ...clone(MATERIAL_BASE), ...o };
  m.modes = m.modes.map(q => ({ ...q, ...(modes[q.key] ?? {}) }));
  return m;
}
/**
 * The stored materials: both pages take their cases from here. The isotherm types and the loops H1 to H5 are
 * built as in the tutorial notebooks they come from (runs_tutorials/sorption, notebooks 01 and 02).
 */
export const MATERIALS = {
  flat: material({ ext: 100 }, { A: { on: false } }),
  weak: material({ ext: 100, surface: 'weak', cw: 0.7 }, { A: { on: false } }),
  layers: material({ ext: 100, surface: 'layers' }, { A: { on: false } }),
  microNarrow: material({ ext: 5, vmic: 0.2, K: 3000 }, { A: { on: false } }),
  microWide: material({ ext: 5, vmic: 0.12, K: 500, vmic2: 0.08, K2: 30 }, { A: { on: false } }),
  open: material(),
  narrow: material({}, { A: { w: 3.2, s: 0.06, V: 0.4 } }),
  weakPores: material({ ext: 0, surface: 'weak', cw: 0.3 }, { A: { w: 6, s: 0.1 } }),
  h1: material({}, { A: { s: 0.06 } }),
  cavitation: material({}, { A: { shape: 'necks', w: 7, neck: 3 } }),
  h2a: material({}, { A: { shape: 'necks', w: 7, s: 0.25, neck: 3 } }),
  blocking: material({}, { A: { shape: 'necks', w: 12, s: 0.06, neck: 7.5, ns: 0.15 } }),
  h3: material({ ext: 80 }, { A: { shape: 'necks', w: 25, s: 0.7, neck: 3 } }),
  h4: material({ vmic: 0.15, K: 2000 }, { A: { shape: 'necks', w: 15, s: 0.6, V: 0.12, neck: 3 } }),
  h5: material({}, { A: { w: 5, s: 0.06, V: 0.25 }, B: { on: true, shape: 'necks', w: 5, s: 0.06, V: 0.25, neck: 3 } }),
  micro: material({ ext: 150, vmic: 0.232 }, { A: { on: false } }),
  hierarchical: material({ ext: 50, vmic: 0.093 }),
  bimodal: material({}, { A: { w: 6, V: 0.3 }, B: { on: true, w: 25, s: 0.15, V: 0.4 } }),
  trimodal: material({ ext: 10, vmic: 0.1 }, { A: { w: 6, V: 0.3 }, C: { on: true, w: 80, s: 0.2, V: 0.4 } }),
  macro: material({ ext: 10 }, { A: { on: false }, C: { on: true, V: 0.5 } }),
  wide: material({ ext: 10 }, { A: { w: 40, s: 0.12, V: 1 } }),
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
 *   film               the film of its walls, t(x) in nm
 *   pops               per population on: { key, mode, cls, fill, fillsAt, emptiesAt }: the classes, where each fills
 *                      and empties, and the two pressures of the median pore
 *   truth              what the solid really holds (truthOf)
 *   at(x)              liquid volume on both branches at one x, per component
 */
let last = { key: '', S: null };   // the isotherm of the material simulated last
export function simulate(m, seed = 1) {
  const key = JSON.stringify([MATERIAL_KEYS.map(k => m[k]), seed]);
  if (key === last.key) return last.S;
  const film = filmOf(m);
  // desorption starts at the highest point measured: a class that has not filled by then stays on its adsorption
  // pressure on the way down, so it holds only its film (a scanning curve from xTop)
  const pops = m.modes.filter(q => q.on && q.V > 0).map(q => {
    const c = population(q, film), des = c.des.map((xd, k) => (c.ads[k] <= m.xTop ? xd : c.ads[k]));
    return { key: q.key, mode: q, cls: c, fill: { ads: c.ads, des }, fillsAt: c.fillsAt, emptiesAt: c.fillsAt <= m.xTop ? c.emptiesAt : c.fillsAt };
  });
  const at = x => {
    const ext = externalFilm(x, m.ext, film), micro = langmuir(x, m.vmic, m.K) + langmuir(x, m.vmic2, m.K2), out = { ext, micro, ads: ext + micro, des: ext + micro };
    for (const p of pops) { const a = uptake(x, p.cls, p.fill.ads, film), d = uptake(x, p.cls, p.fill.des, film); out[p.key] = { ads: a, des: d }; out.ads += a; out.des += d; }
    return out;
  };
  const rows = fineX.map(at);
  const parts = { ext: rows.map(r => r.ext), micro: rows.map(r => r.micro) };
  for (const p of pops) parts[p.key] = { ads: rows.map(r => r[p.key].ads), des: rows.map(r => r[p.key].des) };
  const grid = pressureGrid(Math.round(0.4 * m.npts), m.npts, m.npts, 0.001, m.xTop), g = rng(seed);
  const measure = (xs, br) => ({ x: xs, n: xs.map(x => at(x)[br] / STP_TO_LIQ * (1 + m.noise * g())) });
  last = { key, S: { film, x: fineX, ads: rows.map(r => r.ads), des: rows.map(r => r.des), parts, pops, at, points: { ads: measure(grid.ads, 'ads'), des: measure(grid.des, 'des') }, truth: truthOf(m, pops) } };
  return last.S;
}

/** What the solid holds: volumes by IUPAC class of width, the wall area of its cylinders, the area outside micropores. aOf: the wall area of each population by its key. */
export function truthOf(m, pops) {
  let small = 0, meso = 0, macro = 0, aPore = 0;
  const aOf = {};   // wall area per population, m² g⁻¹
  for (const { key, cls } of pops) for (let i = 0; i < cls.w.length; i++) {
    if (cls.w[i] < 2) small += cls.v[i]; else if (cls.w[i] <= 50) meso += cls.v[i]; else macro += cls.v[i];
    aPore += 4e3 * cls.v[i] / cls.w[i]; aOf[key] = (aOf[key] ?? 0) + 4e3 * cls.v[i] / cls.w[i];
  }
  const micro = m.vmic + m.vmic2 + small;
  return { vMicro: micro, vMeso: meso, vMacro: macro, vPore: micro + meso + macro, aPore, aOf, aExt: m.ext, aOut: m.ext + aPore };
}

/** A material carried in the address (?data=), fitted to the shape of the base; null without one. */
export function carriedMaterial(search) {
  const raw = new URLSearchParams(search).get('data');
  if (!raw) return null;
  // the address is written by whoever made the link: only what has the shape of the base gets in, inside its limits
  try { const d = JSON.parse(decodeURIComponent(escape(atob(raw)))); return limited(Object.fromEntries(MATERIAL_KEYS.filter(k => k in d).map(k => [k, shapedLike(MATERIAL_BASE[k], d[k])])));} catch { return null; }
}
/** The link to a sibling page with this material in the address. */
export const carryLink = (href, s) => `${href}?data=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(Object.fromEntries(MATERIAL_KEYS.map(k => [k, s[k]])))))))}`;
