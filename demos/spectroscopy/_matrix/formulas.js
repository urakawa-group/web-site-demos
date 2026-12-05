/**
 * Formula boxes: fractions, matrices, sums and the callout, with the two
 * equations every matrix page shows.
 */
import { C } from '../../../assets/tokens.js';

/* ---------------------------------------------------------------------------
   Formula boxes
   --------------------------------------------------------------------------- */
export const frac = (num, den) => `<span class="frac"><span class="num">${num}</span><span class="den">${den}</span></span>`;
/** A matrix written out, rows of cells between square brackets: mat([['1', '<i>a</i>'], ['<i>b</i>', '1']]). */
export const mat = rows => `<span class="mat" style="--cols:${rows[0].length}">${rows.flat().map(c => `<span>${c}</span>`).join('')}</span>`;
export const sum = (lo, hi) => `<span class="int">Σ<span class="lims"><span>${hi}</span><span>${lo}</span></span></span>`;
export const callout = ({ title, math, text, symbols }) => `<div class="eq-callout">
  <div class="eq-head">${title}</div>
  <div class="eq-math">${math}</div>
  <p class="eq-text">${text}</p>
  <dl class="eq-symbols">${symbols.map(([sym, what]) => `<dt>${sym}</dt><dd>${what}</dd>`).join('')}</dl>
</div>`;
/** The bilinear model, the same box on every page. */
export const EQ_BILINEAR = callout({
  title: 'The Bilinear Model',
  math: '<b>X</b> = <b>C</b> <b>S</b><sup>T</sup> + <b>E</b>',
  text: 'Each spectrum is the sum of the pure spectra, each weighted by its concentration [@ch29, Eq. 29.1, p. 626] [@dejuan, Eq. 3, p. 4964]. Both sources write the data as <b>D</b>; these pages write <b>X</b>. It holds wherever the signal is linear in concentration, as absorbance is under the Beer–Lambert law.',
  symbols: [
    ['<b>X</b>', 'the data, <i>q</i> × <i>m</i>: one row per spectrum, one column per point of the spectrum'],
    ['<b>C</b>', 'concentrations, <i>q</i> × <i>N</i>, one column per species'],
    ['<b>S</b>', 'pure spectra, <i>m</i> × <i>N</i>, one column per species'],
    ['<b>E</b>', 'what the model does not explain: ideally the noise alone'],
  ],
});
export const EQ_NOISE = callout({
  title: 'The Noise Level',
  math: '<i>σ</i><sub>noise</sub> ≈ <i>ε</i> (√<i>q</i> + √<i>m</i>)',
  text: 'The largest singular value of a <i>q</i> × <i>m</i> matrix of independent Gaussian noise with standard deviation <i>ε</i>, for large <i>q</i> and <i>m</i>: a standard result of random-matrix theory, not from the chapter. It holds for independent noise only, and not after autoscaling, which weights the noise differently at every point.',
  symbols: [['<i>q</i>, <i>m</i>', 'number of spectra (set under measurement) and of points per spectrum (here 241)']],
});
