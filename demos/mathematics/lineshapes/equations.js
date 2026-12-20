/**
 * Equation boxes and sources the lineshape pages share, so the same equation reads the same on each.
 * The shapes follow lab_data_parser.kernels and assets/lineshapes.js; u = (x − x₀)/w throughout.
 */
import { callout, frac, integral } from '../../../assets/formulas.js';

/** Citation aliases. The keys are those the entries get when they are pasted from Zotero into references.bib. */
export const SOURCES = {
  olivero: { key: 'Olivero.EmpiricalFitsVoigt.1977' },
  tch: { key: 'Thompson.RietveldRefinementDebye.1987' },
  grushka: { key: 'Grushka.CharacterizationExponentiallyModified.1972' },   // not in references.bib yet
  fraser: { key: 'Fraser.ResolutionOverlappingAbsorption.1969' },   // not in references.bib yet
  limpert: { key: 'Limpert.LognormalDistributionsSciences.2001' },
  weideman: { key: 'Weideman.ComputationComplexError.1994' },
  langford: { key: 'Langford.ScherrerSixtyYears.1978' },
};

const u = '<i>u</i>', h = '<i>h</i>', w = '<i>w</i>';
export const EQ_GAUSSIAN = callout({
  title: 'Gaussian',
  math: [`<i>G</i>(<i>x</i>) = ${h} exp(−4 ln 2 ${u}²), &emsp; ${u} = ${frac('<i>x</i> − <i>x</i>₀', w)}`, `<i>A</i> = ${h} ${w} ${frac('√π', '2 √(ln 2)')} = 1.064 ${h} ${w}`],
  text: 'The normal distribution of statistics written with its full width at half maximum. It is what many small independent shifts add up to (the central limit theorem): random errors, diffusion, a spread of local environments, an instrument response. Its tails fall faster than any power of <i>u</i>.',
  symbols: [['<i>x</i>₀', 'position of the maximum'], [w, 'full width at half maximum'], [h, 'height'], ['<i>A</i>', 'area'], ['<i>σ</i>', 'standard deviation, 0.4247 <i>w</i>']],
});
export const EQ_LORENTZIAN = callout({
  title: 'Lorentzian',
  math: [`<i>L</i>(<i>x</i>) = ${frac(h, `1 + 4 ${u}²`)}`, `<i>A</i> = ${frac('π', '2')} ${h} ${w} = 1.571 ${h} ${w}`],
  text: 'The Cauchy distribution of statistics. It is the Fourier transform of an exponential decay, so every damped oscillator and every state with a finite lifetime gives it. Its tails fall as 1/<i>u</i>²: it has no mean and no variance, and 15.6 % of its area lies farther than 2 <i>w</i> from the maximum.',
  symbols: [[w, 'full width at half maximum; for a lifetime <i>τ</i>, <i>w</i> = ħ/<i>τ</i> in energy units']],
});
export const EQ_PSEUDO_VOIGT = callout({
  title: 'Pseudo-Voigt',
  math: [`<i>P</i>(<i>x</i>) = ${h} [<i>η</i> <i>L</i>₁(<i>x</i>) + (1 − <i>η</i>) <i>G</i>₁(<i>x</i>)]`, `<i>η</i><sub>area</sub> = ${frac('1.571 <i>η</i>', '1.571 <i>η</i> + 1.064 (1 − <i>η</i>)')}`],
  text: 'A Gaussian and a Lorentzian of one width and unit height, added. On this site and in CasaXPS (SGL) <i>η</i> weighs the two at equal height; most diffraction papers give the share of the area instead, the second line. The same curve, two numbers: 0.57 by height is 0.66 by area [@tch].',
  symbols: [['<i>L</i>₁, <i>G</i>₁', 'Lorentzian and Gaussian of height 1, same <i>x</i>₀ and <i>w</i>'], ['<i>η</i>', 'Lorentzian fraction, 0 to 1']],
});
export const EQ_VOIGT = callout({
  title: 'Voigt',
  math: [`<i>V</i>(<i>x</i>) = ${integral('−∞', '∞')} <i>G</i>(<i>x</i>′) <i>L</i>(<i>x</i> − <i>x</i>′) d<i>x</i>′`, `<i>w</i><sub>V</sub> ≈ 0.5346 <i>w</i><sub>L</sub> + √(0.2166 <i>w</i><sub>L²</sub> + <i>w</i><sub>G²</sub>)`],
  text: 'A Gaussian and a Lorentzian broadening at once convolve, as the density of the sum of two independent random numbers is the convolution of their densities. The integral has no closed form; it is the real part of the Faddeeva function, computed here by the expansion of Weideman [@weideman]. The width in the second line is accurate to about 0.02 % [@olivero]. Widths do not add: for <i>w</i><sub>L</sub> = <i>w</i><sub>G</sub> the Voigt is 1.64 <i>w</i><sub>G</sub> wide.',
  symbols: [['<i>G</i>, <i>L</i>', 'Gaussian and Lorentzian of area 1, widths <i>w</i><sub>G</sub> and <i>w</i><sub>L</sub>'], ['<i>w</i><sub>V</sub>', 'width of the Voigt']],
});
export const EQ_PRODUCT = callout({
  title: 'Gaussian-Lorentzian Product, GL(<i>m</i>)',
  math: [`GL(<i>x</i>) = ${frac('exp[−4 ln 2 (1 − <i>m</i>) <i>v</i>²]', '1 + 4 <i>m v</i>²')}, &emsp; <i>v</i> = ${frac('<i>x</i> − <i>x</i>₀', '<i>F</i>')}`],
  text: 'The default line of CasaXPS. <i>m</i> sits inside the exponent and the denominator, so it is no weight, and GL(50) is not the 50 % pseudo-Voigt. Its parameter <i>F</i> is not the width of the curve except at <i>m</i> = 0 and 1; this site takes the true width <i>w</i> and derives <i>F</i> from it.',
  symbols: [['<i>m</i>', 'Lorentzian share, 0 to 1; CasaXPS writes it in percent'], ['<i>F</i>', 'shape parameter, 1.04 <i>w</i> for GL(30)']],
});
export const EQ_EMG = callout({
  title: 'Exponentially Modified Gaussian',
  math: [`EMG(<i>x</i>) = ${frac('<i>A</i>', '2<i>τ</i>')} exp(${frac('<i>σ</i>²', '2<i>τ</i>²')} − ${frac('<i>x</i> − <i>μ</i>', '<i>τ</i>')}) erfc(${frac('<i>σ</i>/<i>τ</i> − (<i>x</i> − <i>μ</i>)/<i>σ</i>', '√2')})`],
  text: 'A Gaussian convolved with an exponential decay: a band spread by diffusion that also leaves slowly, from a column, a dead volume or a detector [@grushka]. Its mean is <i>μ</i> + <i>τ</i>, but its maximum moves less, so a retention time read at the maximum is not the mean.',
  symbols: [['<i>μ</i>, <i>σ</i>', 'centre and standard deviation of the Gaussian'], ['<i>τ</i>', 'time constant of the exponential'], ['<i>A</i>', 'area']],
});
export const EQ_FRASER_SUZUKI = callout({
  title: 'Fraser-Suzuki',
  math: [`FS(<i>x</i>) = ${h} exp{−${frac('ln 2', '<i>A</i>²')} [ln(1 + 2<i>A</i> ${frac('<i>x</i> − <i>x</i>₀', '<i>w</i>′')})]²}`, `<i>w</i>′ = <i>w</i> ${frac('<i>A</i>', 'sinh <i>A</i>')}`, `area = ${h} <i>w</i>′ ${frac('√(π/ln 2)', '2')} exp(${frac('<i>A</i>²', '4 ln 2')})`],
  text: 'A Gaussian whose argument is put through a logarithm: one parameter <i>A</i> makes it asymmetric, with a tail on one side and a sharp end on the other where the logarithm is no longer defined. At <i>A</i> = 0 it is the Gaussian. It is the usual line for deconvolving TPR and thermal-analysis peaks, whose reduction or desorption fronts are asymmetric [@fraser].',
  symbols: [['<i>A</i>', 'asymmetry; above 0 the tail is to high <i>x</i>'], ['<i>w</i>', 'full width at half maximum'], ['<i>w</i>′', 'width parameter of the formula']],
});
export const EQ_LOG_NORMAL = callout({
  title: 'Log-Normal',
  math: [`LN(<i>x</i>) = ${frac('<i>A</i>', '<i>x s</i> √(2π)')} exp[−${frac('(ln <i>x</i> − ln <i>x</i><sub>m</sub>)²', '2 <i>s</i>²')}]`, `mode = <i>x</i><sub>m</sub> e<sup>−<i>s</i>²</sup>`, `mean = <i>x</i><sub>m</sub> e<sup><i>s</i>²/2</sup>`],
  text: 'A quantity whose logarithm is normal: what growth in proportion to the size already reached gives, the usual distribution of particle, crystallite and pore sizes [@limpert]. On a logarithmic axis it is a Gaussian. Mode, median and mean fall apart as <i>s</i> grows, always in that order.',
  symbols: [['<i>x</i><sub>m</sub>', 'median'], ['<i>s</i>', 'standard deviation of ln <i>x</i>']],
});
export const EQ_ASYMMETRIC = callout({
  title: 'Asymmetric Lorentzian, LA(<i>α</i>, <i>β</i>, <i>n</i>)',
  math: [`LA(<i>x</i>) = [${frac('1', `1 + 4 ${u}²`)}]<sup><i>α</i></sup> &emsp; for ${u} &gt; 0`, `LA(<i>x</i>) = [${frac('1', `1 + 4 ${u}²`)}]<sup><i>β</i></sup> &emsp; for ${u} ≤ 0`, `then convolved with a Gaussian of width <i>w</i> <i>n</i>/500`],
  text: 'The CasaXPS line for XPS peaks with a tail, as in metals and in Ti 2p. Exponents above 1 shorten the tails of the Lorentzian, below 1 lengthen them; each side has its own. CasaXPS does not publish how its index <i>n</i> becomes a width; n/500 of the Lorentzian width is the choice of lab_data_parser. LA(1.53, 243) is LA(1.53, 1.53, 243).',
  symbols: [['<i>α</i>, <i>β</i>', 'exponents above and below the centre, each above 0.5'], ['<i>n</i>', 'Gaussian width index, 0 to 499']],
});

export const EQ_TWO_LINES = callout({
  title: 'Two Lines and Their Sum',
  math: [`<i>y</i>(<i>x</i>) = <i>a</i> <i>f</i>(<i>x</i>) + <i>b</i> <i>f</i>(${frac('<i>x</i> − <i>d</i>', '<i>r</i>')})`],
  text: 'Two lines of one shape, the second at a distance <i>d</i> and <i>r</i> times as wide. What is measured is only the sum. It has two maxima once <i>d</i> passes a value set by the shape: 0.849 <i>w</i> for two equal Gaussians, 0.577 <i>w</i> for two equal Lorentzians.',
  symbols: [['<i>f</i>', 'the line, maximum at 0, width 1'], ['<i>d</i>', 'distance of the two maxima, in widths of the first'], ['<i>a</i>, <i>b</i>', 'heights or areas']],
});
export const EQ_DROP_LINE = callout({
  title: 'Drop Line',
  math: [`<i>A</i><sub>1</sub> ≈ ${integral('−∞', '<i>x</i><sub>v</sub>')} <i>y</i> d<i>x</i>`, `<i>A</i><sub>2</sub> ≈ ${integral('<i>x</i><sub>v</sub>', '∞')} <i>y</i> d<i>x</i>`],
  text: 'The split of a chromatographic integrator: a vertical line at the valley between two maxima, the area on each side given to the line on that side. It is exact only where the two do not overlap; otherwise the larger line takes area from the smaller, and a tail gives its area to its neighbour.',
  symbols: [['<i>x</i><sub>v</sub>', 'position of the valley']],
});
export const EQ_LEAST_SQUARES = callout({
  title: 'Least Squares',
  math: [`min Σ<sub><i>i</i></sub> [<i>y</i><sub><i>i</i></sub> − <i>f</i>(<i>x</i><sub><i>i</i></sub>; <i>p</i>)]²`],
  text: 'The fit finds the positions, widths and areas of the lines that leave the smallest sum of squared residuals (Levenberg-Marquardt). It takes the shape it is given as true: with the wrong shape it still finds a minimum, and the residual shows the difference as a pattern, not as noise.',
  symbols: [['<i>y</i><sub><i>i</i></sub>', 'the measured points'], ['<i>p</i>', 'positions, widths and areas of the lines, and <i>η</i> for a pseudo-Voigt']],
});
export const EQ_SCHERRER = callout({
  title: 'Scherrer',
  math: [`<i>D</i> = ${frac('<i>K λ</i>', '<i>β</i> cos <i>θ</i>')}`],
  text: 'Crystallite size from the width of a reflection, with the width in radians of 2<i>θ</i> and no instrumental part [@langford]. Every error in the width goes straight into the size.',
  symbols: [['<i>K</i>', 'shape factor, 0.9 here'], ['<i>λ</i>', 'wavelength, 0.15406 nm for Cu Kα₁'], ['<i>β</i>', 'full width at half maximum'], ['<i>θ</i>', 'half the angle of the reflection']],
});

/** The box of each shape. */
export const EQ_OF = { gaussian: EQ_GAUSSIAN, lorentzian: EQ_LORENTZIAN, pseudoVoigt: EQ_PSEUDO_VOIGT, voigt: EQ_VOIGT, product: EQ_PRODUCT, emg: EQ_EMG, fraserSuzuki: EQ_FRASER_SUZUKI, logNormal: EQ_LOG_NORMAL, asymmetric: EQ_ASYMMETRIC };

/** A number with d decimals, without a trailing minus zero. */
export const num = (v, d = 3) => (Number.isFinite(v) ? (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−') : '–');
