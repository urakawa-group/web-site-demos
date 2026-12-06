/**
 * Equation boxes the PC-SAFT pages share, so the same equation reads the same everywhere.
 */
import { callout, frac } from '../../../assets/formulas.js';
import { TERM_COLOR } from './draw.js';

/** A part of an equation (or a label) in the colour of its term, as in every panel. */
export const T_ = (t, html) => `<span style="color: ${TERM_COLOR[t]}">${html}</span>`;

/**
 * The values on the right, one box per kind of value, so a row of the table can name the equation it comes from.
 * No panel draws them. VALUE_BOXES lists them in the order a page shows them.
 */
const d = (top, bot) => frac(top, bot);
export const CRITICAL = callout({
  title: 'Critical Point and Boiling Temperature',
  math: `(${d('∂<i>p</i>', '∂<i>ρ</i>')})<sub><i>T</i></sub> = 0, &emsp; (${d('∂²<i>p</i>', '∂<i>ρ</i>²')})<sub><i>T</i></sub> = 0; &emsp; <i>p</i><sup>sat</sup>(<i>T</i><sub>b</sub>) = 1.01325 bar`,
  text: 'The critical point is where the loop of the isotherm has shrunk to one point: the slope of the pressure over density and its curvature vanish together. Below it, vapour and liquid coexist at the vapour pressure; the boiling temperature is where that pressure reaches one atmosphere. The page finds both from the model\'s pressure; none of it is fitted.',
  symbols: [['<i>T</i><sub>c</sub>, <i>p</i><sub>c</sub>, <i>ρ</i><sub>c</sub>', 'critical temperature, pressure and density'], ['<i>T</i><sub>b</sub>', 'boiling temperature at 1.01325 bar']],
});
export const STATE_AT = callout({
  title: 'The Fluid at T and p',
  math: `<i>Z</i> = 1 + <i>ρ</i> ${d('∂<i>ã</i><sup>res</sup>', '∂<i>ρ</i>')}, &emsp; <i>p</i> = <i>Z kT ρ</i>, &emsp; ln <i>φ</i> = <i>ã</i><sup>res</sup> + <i>Z</i> − 1 − ln <i>Z</i>, &emsp; <i>f</i> = <i>φ p</i>`,
  text: 'At <i>T</i> and <i>p</i> the page finds every density with that pressure [@gs2001, Eq. A.22, p. 1257] and keeps the one with the lower fugacity, the stable phase [@gs2001, Eqs. A.32 and A.33, p. 1258]. Its density, <i>Z</i>, <i>φ</i> and <i>f</i> are the rows under the fluid at <i>T</i> and <i>p</i>.',
  symbols: [['<i>Z</i>', 'compressibility factor, <i>p</i>/(<i>ρkT</i>)'], ['<i>φ</i>, <i>f</i>', 'fugacity coefficient and fugacity']],
});
export const PROPERTIES = callout({
  title: 'Residual Enthalpy and Entropy',
  math: `${frac('<i>h</i><sup>res</sup>', '<i>RT</i>')} = −<i>T</i> (∂<i>ã</i><sup>res</sup>/∂<i>T</i>)<sub><i>ρ</i></sub> + <i>Z</i> − 1, &emsp; ${frac('<i>s</i><sup>res</sup>', '<i>R</i>')} = −<i>T</i> (∂<i>ã</i><sup>res</sup>/∂<i>T</i>)<sub><i>ρ</i></sub> − <i>ã</i><sup>res</sup> + ln <i>Z</i>, &emsp; Δ<i>h</i><sub>vap</sub> = <i>h</i><sup>res,V</sup> − <i>h</i><sup>res,L</sup>`,
  text: 'The residual enthalpy and entropy, measured from the ideal gas at the same <i>T</i> and <i>p</i>, follow from the temperature slope of the Helmholtz energy [@gs2001, Eqs. A.46 to A.48, p. 1258]. Vapour and liquid share <i>T</i>, so their ideal-gas parts cancel in the enthalpy of vaporisation.',
  symbols: [['res', 'residual: the real fluid minus the ideal gas'], ['Δ<i>h</i><sub>vap</sub>', 'enthalpy of vaporisation at <i>T</i>']],
});
export const RESPONSES = callout({
  title: 'Responses of the Pressure',
  math: `<i>B</i> = lim<sub><i>ρ</i>→0</sub> (${d('∂<i>Z</i>', '∂<i>ρ</i>')})<sub><i>T</i></sub>, &emsp; <i>κ</i><sub><i>T</i></sub> = ${d('1', '<i>ρ</i> (∂<i>p</i>/∂<i>ρ</i>)<sub><i>T</i></sub>')}, &emsp; <i>α</i><sub><i>p</i></sub> = <i>κ</i><sub><i>T</i></sub> (${d('∂<i>p</i>', '∂<i>T</i>')})<sub><i>ρ</i></sub>`,
  text: 'Three definitions, applied to the model\'s pressure: the second virial coefficient is the slope of <i>Z</i> at zero density, the first correction to the ideal gas; the isothermal compressibility says how much the volume gives under pressure, the thermal expansion how much it grows with temperature. None needs the ideal gas.',
  symbols: [['<i>B</i>', 'second virial coefficient, <i>Z</i> = 1 + <i>Bρ</i> + …'], ['<i>κ</i><sub><i>T</i></sub>, <i>α</i><sub><i>p</i></sub>', '−(1/<i>v</i>)(∂<i>v</i>/∂<i>p</i>)<sub><i>T</i></sub> and (1/<i>v</i>)(∂<i>v</i>/∂<i>T</i>)<sub><i>p</i></sub>']],
});
export const VALUE_BOXES = [CRITICAL, STATE_AT, PROPERTIES, RESPONSES];

/** What the isotherm and the envelope show and what can be read from them; panel names where they are drawn. */
export const READING = panel => callout({
  title: 'Reading the Isotherm and the Envelope', panel,
  math: '<i>p</i><sup>sat</sup>(<i>T</i>), &emsp; <i>ρ</i><sup>V</sup>(<i>T</i>), <i>ρ</i><sup>L</sup>(<i>T</i>), &emsp; <i>T</i><sub>c</sub>, <i>p</i><sub>c</sub>, <i>ρ</i><sub>c</sub>, &emsp; <i>T</i> at a given <i>p</i>',
  text: 'An isotherm is the pressure over density at one temperature. Below the critical temperature the model draws a loop; the fluid instead splits into vapour and liquid at the pressure where both have the same fugacity [@gs2001, Eqs. A.32 and A.33, p. 1258], the green tie line. Done at every temperature, the two densities trace the phase envelope, and where they meet is the critical point. Read off: the vapour pressure, the densities of the coexisting vapour and liquid, the critical point, and the boiling temperature at a pressure (the table on the right).',
  symbols: [['V, L', 'vapour, liquid'], ['c', 'critical point']],
});
