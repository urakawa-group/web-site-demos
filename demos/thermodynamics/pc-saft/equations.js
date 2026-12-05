/**
 * Equation boxes the PC-SAFT pages share, so the same equation reads the same everywhere.
 */
import { callout } from '../../../assets/formulas.js';

/** What the isotherm and the envelope show and what can be read from them; panel names where they are drawn. */
export const READING = panel => callout({
  title: 'Reading the Isotherm and the Envelope', panel,
  math: '<i>p</i><sup>sat</sup>(<i>T</i>), &emsp; <i>ρ</i><sup>V</sup>(<i>T</i>), <i>ρ</i><sup>L</sup>(<i>T</i>), &emsp; <i>T</i><sub>c</sub>, <i>p</i><sub>c</sub>, <i>ρ</i><sub>c</sub>, &emsp; <i>T</i> at a given <i>p</i>',
  text: 'An isotherm is the pressure over density at one temperature. Below the critical temperature the model draws a loop; the fluid instead splits into vapour and liquid at the pressure where both have the same fugacity [@gs2001, Eqs. A.32 and A.33, p. 1258], the green tie line. Done at every temperature, the two densities trace the phase envelope, and where they meet is the critical point. Read off: the vapour pressure, the densities of the coexisting vapour and liquid, the critical point, and the boiling temperature at a pressure (the table on the right).',
  symbols: [['V, L', 'vapour, liquid'], ['c', 'critical point']],
});
