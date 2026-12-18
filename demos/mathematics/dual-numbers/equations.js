/**
 * Equation boxes and sources the dual-number pages share, so the same equation reads the same on each.
 */
import { callout, frac, mat } from '../../../assets/formulas.js';

export const SOURCES = {
  martins: { key: 'Martins.ComplexstepDerivativeApproximation.2003' },
  rehner: { key: 'Rehner.ApplicationGeneralizedHyper.2021' },
  griewank: { key: 'Griewank.EvaluatingDerivativesPrinciples.2008' },
  fike: { key: 'Fike.DevelopmentHyperDualNumbers.2011' },
};

export const EQ_RELATION = callout({
  title: 'One Unit, One Relation',
  math: '<i>z</i> = <i>a</i> + <i>b x</i>, &emsp; <i>x</i>² = <i>q x</i> + <i>p</i>, &emsp; <i>D</i> = <i>q</i>² + 4<i>p</i>',
  text: 'A new element <i>x</i> beside the real numbers, fixed by one quadratic relation. A shift and a scaling of <i>x</i> turn every choice of <i>p</i> and <i>q</i> into one of three: <i>x</i>² = −1 for <i>D</i> &lt; 0, the complex numbers; <i>x</i>² = 0 for <i>D</i> = 0, the dual numbers; <i>x</i>² = +1 for <i>D</i> &gt; 0, the split-complex numbers. The sign of <i>D</i> alone decides.',
  symbols: [['<i>a</i>, <i>b</i>', 'the real part and the part with the unit'], ['<i>D</i>', 'discriminant of the relation']],
});
export const EQ_PRODUCT = callout({
  title: 'The Product',
  math: ['(<i>a</i> + <i>b x</i>)(<i>c</i> + <i>d x</i>) = <i>ac</i> + (<i>ad</i> + <i>bc</i>) <i>x</i> + <i>bd x</i>² &emsp; | <i>x</i>² = <i>q x</i> + <i>p</i>', '&& = (<i>ac</i> + <i>p bd</i>) + (<i>ad</i> + <i>bc</i> + <i>q bd</i>) <i>x</i>'],
  text: 'Multiplied out like any two brackets; the relation then says where the term with <i>x</i>² goes. For dual numbers it vanishes, which is the product rule of a derivative [@rehner, Eq. 2]. For complex numbers it returns to the real part with a minus sign.',
  symbols: [['<i>bd x</i>²', 'the one term in which the three number systems differ']],
});
export const EQ_NORM = callout({
  title: 'Norm and Inverse',
  math: `<i>N</i>(<i>z</i>) = <i>z z̄</i> = <i>a</i>² + <i>q ab</i> − <i>p b</i>², &emsp; <i>z̄</i> = (<i>a</i> + <i>q b</i>) − <i>b x</i>, &emsp; <i>z</i>⁻¹ = ${frac('<i>z̄</i>', '<i>N</i>(<i>z</i>)')}`,
  text: 'The product of a number with its conjugate is real. Where it is zero the number has no inverse: for complex numbers only at 0, for dual numbers on the whole axis of the unit, for split-complex numbers on the two lines <i>a</i> = ± <i>b</i>. The norm of a product is the product of the norms, so multiplying by a number of norm 1 keeps every curve <i>N</i> = constant: a circle, two parallel lines, or a hyperbola.',
  symbols: [['<i>z̄</i>', 'conjugate of <i>z</i>'], ['<i>N</i>', 'norm, a real number']],
});
export const EQ_EXP = callout({
  title: 'The Exponential of the Unit',
  math: ['<i>x</i>² = −1: &emsp; e<sup><i>xθ</i></sup> = cos <i>θ</i> + <i>x</i> sin <i>θ</i>', '<i>x</i>² = 0: &emsp; e<sup><i>xθ</i></sup> = 1 + <i>x θ</i>', '<i>x</i>² = +1: &emsp; e<sup><i>xθ</i></sup> = cosh <i>θ</i> + <i>x</i> sinh <i>θ</i>'],
  text: 'The power series of the exponential, with the relation applied to every power of <i>x</i>. Multiplying by it is a rotation, a shear, or a hyperbolic rotation of the plane. For dual numbers the series stops after the second term.',
  symbols: [['<i>θ</i>', 'a real parameter']],
});

export const EQ_TAYLOR = callout({
  title: 'A Step Along the Unit',
  math: [`<i>f</i>(<i>x</i> + <i>h E</i>) = <i>f</i> + <i>h f</i>′ <i>E</i> + ${frac('<i>h</i>²', '2')} <i>f</i>″ <i>E</i>² + ${frac('<i>h</i>³', '6')} <i>f</i>‴ <i>E</i>³ + …`, `<i>E</i>² = −1: &emsp; <i>f</i>(<i>x</i> + i<i>h</i>) = (<i>f</i> − ${frac('<i>h</i>²', '2')} <i>f</i>″ + …) + i (<i>h f</i>′ − ${frac('<i>h</i>³', '6')} <i>f</i>‴ + …)`, '<i>E</i>² = 0: &emsp; <i>f</i>(<i>x</i> + <i>h</i>ε) = <i>f</i> + <i>h f</i>′ ε'],
  text: 'The Taylor series of an analytic function for a step along a unit <i>E</i>. With the imaginary unit the higher terms fall back into the real and the imaginary part in turn [@martins, Eq. 7]. With the dual unit every term from the third on is zero: the series ends by itself, and the part with ε is the derivative, for any <i>h</i> [@rehner, Eq. 4].',
  symbols: [['<i>E</i>', 'the unit: i or ε'], ['<i>h</i>', 'step, a real number']],
});
export const EQ_FOUR = callout({
  title: 'Four Ways to a Derivative',
  math: [`forward: && ${frac('<i>f</i>(<i>x</i> + <i>h</i>) − <i>f</i>(<i>x</i>)', '<i>h</i>')}`, `central: && ${frac('<i>f</i>(<i>x</i> + <i>h</i>) − <i>f</i>(<i>x</i> − <i>h</i>)', '2<i>h</i>')}`, `complex step: && ${frac('Im <i>f</i>(<i>x</i> + i<i>h</i>)', '<i>h</i>')}`, 'dual number: && the ε part of <i>f</i>(<i>x</i> + ε)'],
  text: 'The two differences subtract nearly equal numbers: below a certain step the digits that carry the derivative are lost, and the error grows again. The complex step has no difference in it [@martins, Eq. 6], so the step can be made as small as the number format allows, and its error of order <i>h</i>² disappears. The dual number has no step at all [@rehner, Eq. 4].',
  symbols: [['Im', 'imaginary part']],
});
export const EQ_ABS = callout({
  title: 'A Function That Is Not Analytic',
  math: ['abs(<i>x</i> + i<i>y</i>) = −<i>x</i> − i<i>y</i> &emsp; for <i>x</i> &lt; 0', '&& = +<i>x</i> + i<i>y</i> &emsp; for <i>x</i> &gt; 0'],
  text: 'The complex step assumes an analytic function. The absolute value of a complex number, its modulus, is real: the imaginary part, and with it the derivative, is gone. The step works again with an absolute value that takes its sign from the real part [@martins, Eq. 14]. A dual number carries the derivative rule of each function with it and needs no such repair.',
  symbols: [['<i>y</i>', 'imaginary part of the argument, here the step <i>h</i>']],
});

export const EQ_RULES = callout({
  title: 'The Rules a Dual Number Carries',
  math: ['(<i>a</i> + <i>a</i>′ε) + (<i>b</i> + <i>b</i>′ε) = (<i>a</i> + <i>b</i>) + (<i>a</i>′ + <i>b</i>′) ε', '(<i>a</i> + <i>a</i>′ε)(<i>b</i> + <i>b</i>′ε) = <i>ab</i> + (<i>ab</i>′ + <i>a</i>′<i>b</i>) ε', `${frac('<i>a</i> + <i>a</i>′ε', '<i>b</i> + <i>b</i>′ε')} = ${frac('<i>a</i>', '<i>b</i>')} + ${frac('<i>a</i>′<i>b</i> − <i>ab</i>′', '<i>b</i>²')} ε`, '<i>g</i>(<i>a</i> + <i>a</i>′ε) = <i>g</i>(<i>a</i>) + <i>g</i>′(<i>a</i>) <i>a</i>′ ε'],
  text: 'Sum rule, product rule, quotient rule and chain rule, each as the arithmetic of the number itself [@rehner, Eqs. 2, 3 and 5]. A program is a sequence of such operations, so a dual number sent through it arrives with the derivative of the whole: forward-mode automatic differentiation [@griewank].',
  symbols: [['<i>a</i>′', 'the part with ε: the derivative of <i>a</i> with respect to the input'], ['<i>g</i>', 'an elementary function: exp, ln, sin, a power']],
});
export const EQ_MATRIX = callout({
  title: 'The Same Number as a Matrix',
  math: `<i>a</i> + <i>b</i>ε = ${mat([['<i>a</i>', '<i>b</i>'], ['0', '<i>a</i>']])}, &emsp; <i>a</i> + <i>b</i>i = ${mat([['<i>a</i>', '−<i>b</i>'], ['<i>b</i>', '<i>a</i>']])}`,
  text: 'Sums and products of these matrices are the sums and products of the numbers. The matrix of ε has a zero square, the matrix of i squares to minus the unit matrix.',
  symbols: [['ε', 'dual unit'], ['i', 'imaginary unit']],
});

export const EQ_HYPER = callout({
  title: 'Two Units That Square to Zero',
  math: ['<i>z</i> = <i>z</i><sub>0</sub> + <i>z</i><sub>1</sub> ε<sub>1</sub> + <i>z</i><sub>2</sub> ε<sub>2</sub> + <i>z</i><sub>12</sub> ε<sub>1</sub>ε<sub>2</sub>, &emsp; ε<sub>1</sub>² = ε<sub>2</sub>² = (ε<sub>1</sub>ε<sub>2</sub>)² = 0', '<i>f</i>(<i>x</i> + ε<sub>1</sub> + ε<sub>2</sub>) = <i>f</i> + <i>f</i>′ ε<sub>1</sub> + <i>f</i>′ ε<sub>2</sub> + <i>f</i>″ ε<sub>1</sub>ε<sub>2</sub>'],
  text: 'A hyper-dual number has two dual units whose product is not zero [@rehner, Eq. 8]. In the Taylor series of a step along both, every term beyond the second derivative holds a unit twice and vanishes: the series ends by itself, and the part with ε<sub>1</sub>ε<sub>2</sub> is the second derivative [@fike, Eq. 18].',
  symbols: [['ε<sub>1</sub>, ε<sub>2</sub>', 'two dual units'], ['<i>z</i><sub>12</sub>', 'the part that carries the second derivative']],
});
export const EQ_HRULES = callout({
  title: 'Product and Chain Rule, Twice',
  math: ['(<i>a b</i>)<sub>12</sub> = <i>a</i><sub>0</sub> <i>b</i><sub>12</sub> + <i>a</i><sub>1</sub> <i>b</i><sub>2</sub> + <i>a</i><sub>2</sub> <i>b</i><sub>1</sub> + <i>a</i><sub>12</sub> <i>b</i><sub>0</sub>', '<i>g</i>(<i>a</i>)<sub>12</sub> = <i>g</i>″(<i>a</i><sub>0</sub>) <i>a</i><sub>1</sub> <i>a</i><sub>2</sub> + <i>g</i>′(<i>a</i><sub>0</sub>) <i>a</i><sub>12</sub>'],
  text: 'The part with ε<sub>1</sub>ε<sub>2</sub> of a product and of an elementary function [@rehner, Eqs. 10 and 11]. The parts with one unit follow the rules of a dual number. An elementary function now has to bring its second derivative along.',
  symbols: [['<i>a</i><sub>0</sub>', 'the real part'], ['<i>a</i><sub>1</sub>, <i>a</i><sub>2</sub>', 'the parts with one unit'], ['<i>g</i>', 'an elementary function: exp, ln, sin, a power']],
});
export const EQ_SECOND = callout({
  title: 'Three Ways to a Second Derivative',
  math: [`central: && ${frac('<i>f</i>(<i>x</i> + <i>h</i>) − 2<i>f</i>(<i>x</i>) + <i>f</i>(<i>x</i> − <i>h</i>)', '<i>h</i>²')}`, `complex step: && ${frac('2 [<i>f</i>(<i>x</i>) − Re <i>f</i>(<i>x</i> + i<i>h</i>)]', '<i>h</i>²')}`, 'hyper-dual number: && the ε<sub>1</sub>ε<sub>2</sub> part of <i>f</i>(<i>x</i> + ε<sub>1</sub> + ε<sub>2</sub>)'],
  text: 'The complex step finds the second derivative in the real part, under the value of the function itself, and has to subtract to reach it [@fike, Eq. 7]. It then loses digits to cancellation like a difference, and faster than for a first derivative, because the step enters squared. The hyper-dual number has no step.',
  symbols: [['Re', 'real part'], ['<i>h</i>', 'step, a real number']],
});
export const EQ_CROSS = callout({
  title: 'Two Variables: The Mixed Derivative',
  math: [`<i>f</i>(<i>x</i> + ε<sub>1</sub>, <i>y</i> + ε<sub>2</sub>) = <i>f</i> + ${frac('∂<i>f</i>', '∂<i>x</i>')} ε<sub>1</sub> + ${frac('∂<i>f</i>', '∂<i>y</i>')} ε<sub>2</sub> + ${frac('∂²<i>f</i>', '∂<i>x</i> ∂<i>y</i>')} ε<sub>1</sub>ε<sub>2</sub>`, `central: &emsp; ${frac('<i>f</i>(<i>x</i> + <i>h</i>, <i>y</i> + <i>h</i>) − <i>f</i>(<i>x</i> + <i>h</i>, <i>y</i> − <i>h</i>) − <i>f</i>(<i>x</i> − <i>h</i>, <i>y</i> + <i>h</i>) + <i>f</i>(<i>x</i> − <i>h</i>, <i>y</i> − <i>h</i>)', '4<i>h</i>²')}`],
  text: 'One unit on each variable: the function, both first derivatives and the mixed second derivative from one evaluation [@rehner, Eq. 9]. A complex step has one imaginary unit for both variables and cannot keep the two directions apart [@fike, Eq. 8].',
  symbols: [['ε<sub>1</sub>', 'the unit on <i>x</i>'], ['ε<sub>2</sub>', 'the unit on <i>y</i>']],
});

export const EQ_PR = callout({
  title: 'The Residual Helmholtz Energy',
  math: [`<i>A</i><sup>res</sup> = −<i>R T</i> ln(1 − ${frac('<i>b</i>', '<i>v</i>')}) − ${frac('<i>a α</i>(<i>T</i>)', '2√2 <i>b</i>')} ln ${frac('<i>v</i> + (1 + √2) <i>b</i>', '<i>v</i> + (1 − √2) <i>b</i>')}`, '<i>α</i>(<i>T</i>) = [1 + <i>κ</i> (1 − √(<i>T</i>/<i>T</i><sub>c</sub>))]²'],
  text: 'The Peng-Robinson equation of state for one mole, as the Helmholtz energy beyond that of the ideal gas. This one function is all the page evaluates. <i>a</i> = 0.45724 <i>R</i>²<i>T</i><sub>c</sub>²/<i>p</i><sub>c</sub>, <i>b</i> = 0.07780 <i>R T</i><sub>c</sub>/<i>p</i><sub>c</sub> and <i>κ</i> = 0.37464 + 1.54226 <i>ω</i> − 0.26992 <i>ω</i>², with the propane parameters of the example that comes with the dual numbers of FeOs [@rehner, Sect. 4].',
  symbols: [['<i>v</i>', 'molar volume'], ['<i>T</i><sub>c</sub>, <i>p</i><sub>c</sub>, <i>ω</i>', 'critical temperature, critical pressure, acentric factor'], ['<i>R</i>', 'gas constant']],
});
export const EQ_FIRST = callout({
  title: 'First Derivatives: Entropy and Pressure',
  math: `<i>S</i> = −(${frac('∂<i>A</i>', '∂<i>T</i>')})<sub><i>v</i></sub>, &emsp; <i>p</i> = −(${frac('∂<i>A</i>', '∂<i>v</i>')})<sub><i>T</i></sub> = ${frac('<i>R T</i>', '<i>v</i>')} − (${frac('∂<i>A</i><sup>res</sup>', '∂<i>v</i>')})<sub><i>T</i></sub>`,
  text: 'Every property of a fluid is a derivative of its Helmholtz energy [@rehner, Eq. 29]. The ideal gas adds <i>R T</i>/<i>v</i> to the pressure; its part of the entropy needs the heat capacity of the molecule and is left out here, so entropy and heat capacity on this page are the residual ones.',
  symbols: [['<i>A</i>', 'Helmholtz energy of one mole'], ['<i>S</i>', 'entropy']],
});
export const EQ_SEEDS = callout({
  title: 'Second Derivatives: Where the Units Sit',
  math: [`<i>A</i>(<i>T</i> + ε<sub>1</sub>, <i>v</i> + ε<sub>2</sub>) = <i>A</i> − <i>S</i> ε<sub>1</sub> − <i>p</i> ε<sub>2</sub> − (${frac('∂<i>p</i>', '∂<i>T</i>')})<sub><i>v</i></sub> ε<sub>1</sub>ε<sub>2</sub>`, `<i>A</i>(<i>T</i>, <i>v</i> + ε<sub>1</sub> + ε<sub>2</sub>) = <i>A</i> − <i>p</i> ε<sub>1</sub> − <i>p</i> ε<sub>2</sub> − (${frac('∂<i>p</i>', '∂<i>v</i>')})<sub><i>T</i></sub> ε<sub>1</sub>ε<sub>2</sub>`, `<i>A</i>(<i>T</i> + ε<sub>1</sub> + ε<sub>2</sub>, <i>v</i>) = <i>A</i> − <i>S</i> ε<sub>1</sub> − <i>S</i> ε<sub>2</sub> − (${frac('∂<i>S</i>', '∂<i>T</i>')})<sub><i>v</i></sub> ε<sub>1</sub>ε<sub>2</sub>`],
  text: 'The same function, three evaluations with hyper-dual numbers, each with the two units on other variables [@rehner, Eqs. 33 to 35]. The first derivatives come along every time. FeOs uses a second-order dual number where both units sit on the same variable, which saves the repeated first derivative [@rehner, Eqs. 36 and 37].',
  symbols: [['ε<sub>1</sub>, ε<sub>2</sub>', 'two dual units']],
});
export const EQ_PROPS = callout({
  title: 'Properties from the Derivatives',
  math: [`<i>κ</i><sub><i>T</i></sub> = −${frac('1', '<i>v</i> (∂<i>p</i>/∂<i>v</i>)<sub><i>T</i></sub>')}, &emsp; <i>α</i> = −${frac('(∂<i>p</i>/∂<i>T</i>)<sub><i>v</i></sub>', '<i>v</i> (∂<i>p</i>/∂<i>v</i>)<sub><i>T</i></sub>')}, &emsp; <i>c</i><sub><i>v</i></sub><sup>res</sup> = −<i>T</i> (${frac('∂²<i>A</i><sup>res</sup>', '∂<i>T</i>²')})<sub><i>v</i></sub>`, `(${frac('∂<i>H</i>', '∂<i>p</i>')})<sub><i>T</i></sub> = <i>v</i> (1 − <i>T α</i>) = −<i>μ</i><sub>JT</sub> <i>c</i><sub><i>p</i></sub>`],
  text: 'Isothermal compressibility, thermal expansion and the residual heat capacity. The Joule-Thomson coefficient itself needs the full heat capacity <i>c</i><sub><i>p</i></sub>, and with it the ideal gas; its sign does not: a gas cools on expansion where <i>T α</i> &gt; 1 and warms where <i>T α</i> &lt; 1. A state with (∂<i>p</i>/∂<i>v</i>)<sub><i>T</i></sub> &gt; 0 is not stable, and these properties mean nothing there.',
  symbols: [['<i>κ</i><sub><i>T</i></sub>', 'isothermal compressibility'], ['<i>α</i>', 'thermal expansion coefficient'], ['<i>μ</i><sub>JT</sub>', 'Joule-Thomson coefficient'], ['<i>H</i>', 'enthalpy']],
});

/** A number for a table or a label: as many digits as tell, an en dash where there is none. */
export const num = (v, digits = 6) => (v == null || !Number.isFinite(v) ? '–' : Math.abs(v) >= 1e5 || (v !== 0 && Math.abs(v) < 1e-4) ? v.toExponential(2).replace(/^-/, '−').replace('e+', 'e').replace('e', ' · 10^').replace('^-', '^−').replace(/\^(−?\d+)/, (_, e) => [...e].map(c => ({ '−': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }[c])).join('')) : String(+v.toPrecision(digits)).replace('-', '−'));
