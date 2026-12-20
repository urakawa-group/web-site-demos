/**
 * N₂ Physisorption | From Pores to Isotherm, without the page: the settings, the cases with their texts, and
 * solve(). No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings: the material (material.js) plus
 *   x        the relative pressure of the ruler
 *   branch   'ads' | 'des': the branch the pores and the parts are shown on
 *   logx     the pressure axis of panels 3 and 4 on a log scale
 *   view4    panel 4 with each part as its own line ('each'), or the parts stacked as filled areas ('summed')
 */
import { clone } from '../../../../assets/util.js';
import { MATERIALS, simulate } from '../material.js';
import { kelvin, widthAt, fillWidth } from '../sorption.js';

const cs = (id, o = {}) => ({ ...clone(MATERIALS[id]), x: 0.6, branch: 'ads', logx: false, view4: 'each', ...o });
export const DISPLAY_ONLY = ['x', 'branch', 'logx', 'view4'];

export const CASES = [
  {
    id: 'flat', title: 'Type II: A Non-Porous Powder', s: cs('flat', { x: 0.3 }),
    text: `<p>100 m² g⁻¹ of open surface and no pores. The nitrogen forms a film that thickens with pressure: 0.50 nm at <i>x</i> = 0.3, 1.32 nm at 0.9. The knee at low pressure is the first layer. Both branches are the same curve.</p><p>Change the open surface: the whole isotherm scales with it.</p>`,
  },
  {
    id: 'weak', title: 'Type III: A Weakly Adsorbing Surface', s: cs('weak', { x: 0.3 }),
    text: `<p>The same powder with a surface the adsorbate is weakly attracted to: a BET film with a constant of 0.7. There is no knee. At <i>x</i> = 0.3 the film is 0.12 nm, a third of a layer, against 0.50 nm on the strong surface; at 0.9 it is 3.1 nm.</p><p>Raise the BET constant of the film: above 2 the knee appears.</p>`,
  },
  {
    id: 'layers', title: 'Type VI: Layer by Layer', s: cs('layers', { x: 0.2 }),
    text: `<p>A uniform surface on which each layer is complete before the next begins: steps at <i>x</i> = 0.05, 0.15, 0.3, 0.5 and 0.7, each one layer of 0.354 nm. At <i>x</i> = 0.2 two layers are there.</p><p>Real surfaces are rarely this uniform; graphitised carbon is the usual example.</p>`,
  },
  {
    id: 'microNarrow', title: 'Type I(a): Narrow Micropores', s: cs('microNarrow', { x: 0.01, logx: true }),
    text: `<p>0.2 cm³ g⁻¹ of micropores with <i>K</i> = 3000 and almost no open surface. The pores are 97 % full at <i>x</i> = 0.01; after that the isotherm is a plateau. On a linear axis the filling is one vertical rise; the log axis spreads it out.</p><p>Lower <i>K</i>: the rise moves to higher pressure.</p>`,
  },
  {
    id: 'microWide', title: 'Type I(b): Wider Micropores', s: cs('microWide', { x: 0.01, logx: true }),
    text: `<p>The same 0.2 cm³ g⁻¹ in two groups: 0.12 with <i>K</i> = 500 and 0.08 of wider micropores with <i>K</i> = 30. Filling takes a wider range of pressure: 59 % at <i>x</i> = 0.01 and 89 % at 0.1, against 97 % and 99.7 % for the narrow micropores. The knee is rounder.</p>`,
  },
  {
    id: 'h1', title: 'Type IV(a), Loop H1: Uniform Open Cylinders', s: cs('h1', { x: 0.8 }),
    text: `<p>0.5 cm³ g⁻¹ of cylinders around 8 nm, open at both ends, with a narrow distribution. A film first; then the 8 nm pore fills at <i>x</i> = 0.85 and empties at 0.73: two steep, parallel branches. At <i>x</i> = 0.8 it is still empty on adsorption and still full on desorption.</p><p>Switch the branch and watch the pore in panel 2. Then close one end: the loop is gone.</p>`,
  },
  {
    id: 'narrow', title: 'Type IV(b): Narrow Mesopores, No Loop', s: cs('narrow', { x: 0.3 }),
    text: `<p>Cylinders around 3.2 nm, below the 4 nm from which a loop opens. They fill and empty at the same pressure, <i>x</i> = 0.40 for the 3.2 nm pore.</p><p>Widen the pores past 4 nm: the two branches part.</p>`,
  },
  {
    id: 'weakPores', title: 'Type V: Weak Surface with Mesopores', s: cs('weakPores', { x: 0.5 }),
    text: `<p>6 nm cylinders with weakly adsorbing walls, a BET film with a constant of 0.3. Hardly anything adsorbs at first, 1 % of the final amount at <i>x</i> = 0.1; then the pores fill at 0.80 and empty at 0.69. Water on a hydrophobic solid behaves like this.</p><p>Switch the surface to strong: the film comes back and the type is IV(a).</p>`,
  },
  {
    id: 'h2a', title: 'Loop H2(a): Cavitation Behind Narrow Necks', s: cs('h2a', { x: 0.6, branch: 'des' }),
    text: `<p>Bodies around 7 nm, with a broad distribution, that can only empty through 3 nm necks. They fill like open cylinders, the 7 nm body at <i>x</i> = 0.82. On desorption the necks stay full and hold the liquid until it cavitates at <i>x</i> = 0.42: a sloping adsorption branch and one steep step down that says nothing about body or neck.</p><p>Change the width of the bodies: the step at 0.42 stays.</p>`,
  },
  {
    id: 'blocking', title: 'Loop H2(b): Pore Blocking by Wider Necks', s: cs('blocking', { x: 0.8, branch: 'des' }),
    text: `<p>12 nm bodies behind necks around 7.5 nm, wider than the 5 nm below which the liquid cavitates. A body empties when its neck does: behind a 7.5 nm neck at <i>x</i> = 0.72, where alone it would empty at 0.82. The necks have a distribution, so the desorption branch slopes: it reports the necks, not the bodies.</p><p>Narrow the necks below 5 nm: the step jumps to 0.42.</p>`,
  },
  {
    id: 'h3', title: 'Loop H3: No Plateau', s: cs('h3', { x: 0.6, branch: 'des' }),
    text: `<p>A very broad distribution around 25 nm, reaching into the macropores, behind narrow necks, on 80 m² g⁻¹ of open surface. The isotherm has no plateau: from <i>x</i> = 0.9 to 0.995 the amount rises 2.5-fold. The desorption branch closes at the cavitation pressure, 0.42. Aggregates of plate-like particles give such loops.</p>`,
  },
  {
    id: 'h4', title: 'Loop H4: Micropores with Some Mesopores', s: cs('h4', { x: 0.6, branch: 'des' }),
    text: `<p>0.15 cm³ g⁻¹ of micropores and 0.12 cm³ g⁻¹ of broadly distributed mesopores behind narrow necks. More than half of the final amount is adsorbed at <i>x</i> = 0.1, a type I start; above it a flat loop that closes at 0.42. Aggregated zeolite crystals and some carbons give such isotherms.</p>`,
  },
  {
    id: 'h5', title: 'Loop H5: Open and Blocked Pores', s: cs('h5', { x: 0.5, branch: 'des' }),
    text: `<p>Two populations of 5 nm cylinders, each 0.25 cm³ g⁻¹: A open, B behind 3 nm necks. Both fill at <i>x</i> = 0.74. On desorption A empties at 0.585 and B at 0.42: two steps. At <i>x</i> = 0.5 A is empty and B still full.</p><p>Switch B off: the loop is H1.</p>`,
  },
  {
    id: 'bimodal', title: 'A Bimodal Distribution', s: cs('bimodal', { x: 0.85 }),
    text: `<p>Cylinders around 6 nm and around 25 nm. Two steps on each branch: the 6 nm pore fills at <i>x</i> = 0.79 and empties at 0.65, the 25 nm pore at 0.96 and 0.92. At <i>x</i> = 0.85 on adsorption the narrow pores are full and the wide ones hold a film.</p><p>Move the two widths together until the steps merge.</p>`,
  },
  {
    id: 'trimodal', title: 'Micro-, Meso- and Macropores', s: cs('trimodal', { x: 0.85 }),
    text: `<p>A hierarchical solid: 0.1 cm³ g⁻¹ of micropores, 0.3 of 6 nm mesopores and 0.4 of pores around 80 nm, which are macropores but for 0.004 cm³ g⁻¹ below 50 nm. Each class has its own range of pressure: the micropores below <i>x</i> = 0.01, the mesopores at 0.79, the macropores at 0.988.</p><p>Panel 4 shows which part holds what.</p>`,
  },
  {
    id: 'macro', title: 'Macropores: Too Close to Saturation', s: cs('macro', { x: 0.95 }),
    text: `<p>0.5 cm³ g⁻¹ of pores around 80 nm. The 80 nm pore fills at <i>x</i> = 0.988 and empties at 0.975, between the last points of a measurement. At the last one, <i>x</i> = 0.995, 0.454 cm³ g⁻¹ is adsorbed, less than the pores hold. Up to <i>x</i> = 0.95 the isotherm is close to that of a film on the 35.5 m² g⁻¹ of walls and open surface.</p><p>Widen the pores: less and less of their volume is seen.</p>`,
  },
];

/** The isotherm of the settings and the state at the ruler: film, Kelvin radius, the widths that empty and fill there. */
export function solve(s, seed = 1) {
  const S = simulate(s, seed);
  return { S, now: S.at(s.x), t: S.film(s.x), rK: kelvin(s.x), wEmpty: widthAt(s.x, 2, S.film), wFill: fillWidth(s.x, S.film) };
}
