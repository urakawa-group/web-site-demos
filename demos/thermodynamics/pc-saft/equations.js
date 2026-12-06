/**
 * Equation boxes the PC-SAFT pages share, so the same equation reads the same everywhere.
 */
import { callout, frac } from '../../../assets/formulas.js';
import { TERM_COLOR } from './draw.js';

/** A part of an equation (or a label) in the colour of its term, as in every panel. */
export const T_ = (t, html) => `<span style="color: ${TERM_COLOR[t]}">${html}</span>`;

/** What the values on the right are and where they come from; no panel draws them. */
export const PROPERTIES = callout({
  title: 'The Values on the Right',
  math: `${frac('<i>h</i><sup>res</sup>', '<i>RT</i>')} = −<i>T</i> (∂<i>ã</i><sup>res</sup>/∂<i>T</i>)<sub><i>ρ</i></sub> + <i>Z</i> − 1, &emsp; ${frac('<i>s</i><sup>res</sup>', '<i>R</i>')} = −<i>T</i> (∂<i>ã</i><sup>res</sup>/∂<i>T</i>)<sub><i>ρ</i></sub> − <i>ã</i><sup>res</sup> + ln <i>Z</i>, &emsp; Δ<i>h</i><sub>vap</sub> = <i>h</i><sup>res,V</sup> − <i>h</i><sup>res,L</sup>`,
  text: 'At <i>T</i> and <i>p</i> the page finds every density with that pressure and keeps the one with the lower fugacity, the stable phase [@gs2001, Eqs. A.32 and A.33, p. 1258]. <i>Z</i> follows from the slope of <i>ã</i><sup>res</sup> over density [@gs2001, Eq. A.22, p. 1257], the fugacity <i>f</i> = <i>φp</i>, and the residual enthalpy and entropy, measured from the ideal gas at the same <i>T</i> and <i>p</i>, from its slope over temperature [@gs2001, Eqs. A.46 to A.48, p. 1258]. Vapour and liquid share <i>T</i>, so their ideal-gas parts cancel in the enthalpy of vaporisation. The second virial coefficient is the slope of <i>Z</i> at zero density, <i>κ</i><sub><i>T</i></sub> and <i>α</i><sub><i>p</i></sub> follow from the slopes of the pressure; none needs the ideal gas.',
  symbols: [['<i>φ</i>', 'fugacity coefficient'], ['res', 'residual: the real fluid minus the ideal gas'], ['<i>B</i>', 'second virial coefficient, <i>Z</i> = 1 + <i>Bρ</i> + …'], ['<i>κ</i><sub><i>T</i></sub>, <i>α</i><sub><i>p</i></sub>', 'isothermal compressibility −(1/<i>v</i>)(∂<i>v</i>/∂<i>p</i>)<sub><i>T</i></sub>, thermal expansion (1/<i>v</i>)(∂<i>v</i>/∂<i>T</i>)<sub><i>p</i></sub>']],
});

/** What the isotherm and the envelope show and what can be read from them; panel names where they are drawn. */
export const READING = panel => callout({
  title: 'Reading the Isotherm and the Envelope', panel,
  math: '<i>p</i><sup>sat</sup>(<i>T</i>), &emsp; <i>ρ</i><sup>V</sup>(<i>T</i>), <i>ρ</i><sup>L</sup>(<i>T</i>), &emsp; <i>T</i><sub>c</sub>, <i>p</i><sub>c</sub>, <i>ρ</i><sub>c</sub>, &emsp; <i>T</i> at a given <i>p</i>',
  text: 'An isotherm is the pressure over density at one temperature. Below the critical temperature the model draws a loop; the fluid instead splits into vapour and liquid at the pressure where both have the same fugacity [@gs2001, Eqs. A.32 and A.33, p. 1258], the green tie line. Done at every temperature, the two densities trace the phase envelope, and where they meet is the critical point. Read off: the vapour pressure, the densities of the coexisting vapour and liquid, the critical point, and the boiling temperature at a pressure (the table on the right).',
  symbols: [['V, L', 'vapour, liquid'], ['c', 'critical point']],
});
