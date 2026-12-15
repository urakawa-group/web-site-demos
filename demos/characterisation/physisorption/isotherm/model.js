/**
 * N₂ Physisorption · From Pores to Isotherm, without the page: the settings, the cases with their texts, and
 * solve(). No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings: the material (material.js) plus
 *   x        the relative pressure of the ruler
 *   branch   'ads' | 'des': the branch the pores and the parts are shown on
 *   logx     the pressure axis of panels 3 and 4 on a log scale
 */
import { clone } from '../../../../assets/util.js';
import { MATERIALS, simulate } from '../material.js';
import { FILMS, kelvin, widthAt } from '../sorption.js';

const cs = (id, o = {}) => ({ ...clone(MATERIALS[id]), x: 0.6, branch: 'ads', logx: false, ...o });
export const DISPLAY_ONLY = ['x', 'branch', 'logx'];

export const CASES = [
  {
    id: 'flat', title: 'A Non-Porous Powder', s: cs('flat', { x: 0.3 }),
    text: `<p>100 m² g⁻¹ of open surface and no pores. The nitrogen forms a film that thickens with pressure: 0.50 nm at <i>x</i> = 0.3, 1.32 nm at 0.9. Both branches are the same curve.</p><p>Change the open surface: the whole isotherm scales with it.</p>`,
  },
  {
    id: 'open', title: 'Open Cylinders: Two Menisci', s: cs('open', { x: 0.8 }),
    text: `<p>0.5 cm³ g⁻¹ of cylinders around 8 nm, open at both ends. A film first; then the 8 nm pore fills at <i>x</i> = 0.85 and empties at 0.74. At <i>x</i> = 0.8 it is still empty on adsorption and still full on desorption.</p><p>Switch the branch and watch the pore in panel 2. Then close one end: the loop is gone.</p>`,
  },
  {
    id: 'narrow', title: 'Narrow Mesopores: No Loop', s: cs('narrow', { x: 0.3 }),
    text: `<p>Cylinders around 3.2 nm, below the 4 nm from which a loop opens. They fill and empty at the same pressure, <i>x</i> = 0.40 for the 3.2 nm pore.</p><p>Widen the pores past 4 nm: the two branches part.</p>`,
  },
  {
    id: 'cavitation', title: 'Bodies Behind Narrow Necks: Cavitation', s: cs('cavitation', { x: 0.6, branch: 'des' }),
    text: `<p>7 nm bodies that can only empty through 3 nm necks. They fill at <i>x</i> = 0.82 like open cylinders. On desorption the necks stay full and hold the liquid in the bodies until it cavitates at <i>x</i> = 0.42: one steep step that says nothing about the size of body or neck.</p><p>Change the width of the bodies: the adsorption branch moves, the step at 0.42 stays.</p>`,
  },
  {
    id: 'blocking', title: 'Bodies Behind Wide Necks: Pore Blocking', s: cs('blocking', { x: 0.8, branch: 'des' }),
    text: `<p>12 nm bodies behind 7.5 nm necks, wider than the 5 nm below which the liquid cavitates. A body now empties when its neck does, at <i>x</i> = 0.72; alone, a 12 nm pore would empty at 0.82. The desorption branch reports the neck.</p><p>Narrow the neck below 5 nm: the step jumps to 0.42.</p>`,
  },
  {
    id: 'micro', title: 'Micropores: Full Before the Monolayer', s: cs('micro', { x: 0.01, logx: true }),
    text: `<p>0.232 cm³ g⁻¹ of micropores and 150 m² g⁻¹ of open surface. The micropores are half full at <i>x</i> = 0.001 and 91 % full at 0.01, where the film on the open surface is still thinner than one layer. On a linear axis all of this is the first steep rise; the log axis spreads it out.</p><p>Lower <i>K</i>: the rise moves to higher pressure.</p>`,
  },
  {
    id: 'hierarchical', title: 'Micropores and Mesopores Together', s: cs('hierarchical', { x: 0.5 }),
    text: `<p>0.093 cm³ g⁻¹ of micropores, 0.5 cm³ g⁻¹ of 8 nm cylinders and 50 m² g⁻¹ of open surface. Panel 4 takes the isotherm apart: at <i>x</i> = 0.5 the micropores hold 60 cm³ g⁻¹, the film in the cylinders 96 and the film on the open surface 21.</p><p>Switch a part off and see what the isotherm loses.</p>`,
  },
  {
    id: 'bimodal', title: 'Two Pore Sizes', s: cs('bimodal', { x: 0.85 }),
    text: `<p>Cylinders around 6 nm and around 25 nm. Two steps on each branch: the 6 nm pore fills at <i>x</i> = 0.79 and empties at 0.65, the 25 nm pore at 0.96 and 0.92. At <i>x</i> = 0.85 on adsorption the narrow pores are full and the wide ones hold a film.</p><p>Move the two widths together until the steps merge.</p>`,
  },
  {
    id: 'macro', title: 'Macropores: Too Close to Saturation', s: cs('macro', { x: 0.95 }),
    text: `<p>0.5 cm³ g⁻¹ of pores around 80 nm. The 80 nm pore fills at <i>x</i> = 0.988 and empties at 0.976, between the last points of a measurement. At the last one, <i>x</i> = 0.995, 0.454 cm³ g⁻¹ is adsorbed, less than the pores hold. Up to <i>x</i> = 0.95 the isotherm is close to that of a film on the 35.5 m² g⁻¹ of walls and open surface.</p><p>Widen the pores: less and less of their volume is seen.</p>`,
  },
];

/** The isotherm of the settings and the state at the ruler: film, Kelvin radius, the widths that empty and fill there. */
export function solve(s, seed = 1) {
  const S = simulate(s, seed);
  return { S, now: S.at(s.x), t: FILMS.hj(s.x), rK: kelvin(s.x), wEmpty: widthAt(s.x, 2), wFill: widthAt(s.x, 1) };
}
