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

/** The density functional, term by term: the same box on Interfaces and on Confinement. */
export const FUNCTIONAL = callout({
    title: 'The Functional',
    math: `<i>F</i><sup>res</sup> = ${T_('hs', '<i>F</i><sup>hs</sup>')} + ${T_('chain', '<i>F</i><sup>hc</sup>')} + ${T_('disp', '<i>F</i><sup>disp</sup>')} + ${T_('assoc', '<i>F</i><sup>assoc</sup>')}`,
    text: 'The same terms as the equation of state [@sauer2017, Eq. 13, p. 4122], each written for a density that varies in space. Hard spheres by fundamental measure theory in its White Bear form, whose bulk limit is the hard-sphere term of PC-SAFT [@sauer2017, p. 4122]. The chain by the functional of Tripathi and Chapman, written for the ideal gas of whole molecules [@sauer2017, Eq. 14, p. 4122]. In a uniform fluid every term returns the bulk PC-SAFT.',
    symbols: [['hs, hc', 'hard spheres, hard chain']],
  });

/** What the isotherm and the envelope show and what can be read from them; panel names where they are drawn. */
export const READING = panel => callout({
  title: 'Reading the Isotherm and the Envelope', panel,
  math: '<i>p</i><sup>sat</sup>(<i>T</i>), &emsp; <i>ρ</i><sup>V</sup>(<i>T</i>), <i>ρ</i><sup>L</sup>(<i>T</i>), &emsp; <i>T</i><sub>c</sub>, <i>p</i><sub>c</sub>, <i>ρ</i><sub>c</sub>, &emsp; <i>T</i> at a given <i>p</i>',
  text: 'An isotherm is the pressure over density at one temperature. Below the critical temperature the model draws a loop; the fluid instead splits into vapour and liquid at the pressure where both have the same fugacity [@gs2001, Eqs. A.32 and A.33, p. 1258], the green tie line. Done at every temperature, the two densities trace the phase envelope, and where they meet is the critical point. Read off: the vapour pressure, the densities of the coexisting vapour and liquid, the critical point, and the boiling temperature at a pressure (the table on the right).',
  symbols: [['V, L', 'vapour, liquid'], ['c', 'critical point']],
});

/**
 * What each parameter of a molecule is, what it describes and what it changes: the tooltips of the "i" beside a
 * parameter on the left. Plain html for the tooltip.
 */
const info = (title, what, does, when = '') => `<div class="tip-title">${title}</div><p>${what}</p><p>${does}</p>${when ? `<p class="tip-hint">${when}</p>` : ''}`;
export const PARAM_INFO = {
  m: info('<i>m</i>, segments per molecule', 'How many spheres the molecule is made of, as a chain: its size and shape. Fitted, so it need not be a whole number; small round molecules sit near 1, long ones higher.', 'More segments fill space sooner and add attraction per molecule: in general a lower vapour pressure and a higher critical temperature.', 'Used from the chain term on; before it a molecule is one sphere.'),
  sigma: info('<i>σ</i>, segment diameter', 'How big one segment is: the distance at which two segments start to repel.', 'The length scale of every term. A larger <i>σ</i> puts fewer molecules in a litre, so the liquid becomes less dense in mol per litre.', 'Used from the hard sphere on, through <i>d</i>(<i>T</i>).'),
  eps: info('<i>ε</i>/<i>k</i>, well depth', 'How strongly two segments attract: the depth of the well of the pair potential, as a temperature.', 'A deeper well holds the liquid together: a higher critical temperature, a lower vapour pressure, a larger enthalpy of vaporisation.', 'Before dispersion it only sets the height of the step 3<i>ε</i>, and through it <i>d</i>(<i>T</i>).'),
  kappa: info('<i>κ</i><sup>AB</sup>, bonding volume', 'How far apart and how well aligned a donor and an acceptor may be and still form a hydrogen bond, relative to the segment volume.', 'A larger volume gives more bonds at the same bond energy.', 'Used by the association term only.'),
  epsAB: info('<i>ε</i><sup>AB</sup>/<i>k</i>, bond energy', 'How strong one hydrogen bond between a donor and an acceptor is, as a temperature.', 'Stronger bonds hold more molecules together: a much lower vapour pressure and a higher boiling point than the size alone would give.', 'Used by the association term only.'),
  nD: info('Donor sites', 'How many sites of a molecule give a hydrogen bond: the hydrogen atoms that can bond. A donor bonds with an acceptor only.', 'More sites allow more bonds per molecule: a lower vapour pressure and a higher critical temperature at the same bond energy.', 'Used by the association term only. The bonding types above set this number.'),
  nA: info('Acceptor sites', 'How many sites of a molecule take a hydrogen bond: the lone pairs. An acceptor bonds with a donor only.', 'With more acceptors than donors, or the reverse, the scarcer kind is bonded first and the other stays partly free.', 'Used by the association term only. The bonding types above set this number.'),
  nS: info('Sites bonding their like', 'Sites that bond with every site of their own kind, on another molecule: the bonding types 1A to 4A.', 'One such site allows dimers only; two or more allow chains and networks.', 'Used by the association term only. The bonding types above set this number.'),
  Q: info('|<i>Q</i>|, quadrupole moment', 'A charge distribution like − + −, with no net dipole, as in carbon dioxide or nitrogen. In D Å.', 'Adds an attraction that weakens with temperature: it raises the critical temperature more than it changes the hot gas.', 'Used by the quadrupole term only.'),
  mu: info('<i>μ</i>, dipole moment', 'A separation of charge, + and −, along the molecule, as in acetone. In debye.', 'Like the quadrupole, an attraction that weakens with temperature.', 'Used by the dipole term only.'),
};
/** The same for a factor on a published value (Pure Substances): 1 is the published set. */
export const factorInfo = key => PARAM_INFO[key].replace('</div>', ' × a factor</div>') + '<p class="tip-hint">The factor multiplies the published value; at 1 the page uses the set as published, and the dashed lines stay there.</p>';
