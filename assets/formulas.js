/**
 * Formula boxes, the same on every page: a stacked fraction, a matrix
 * between brackets, a sum and an integral with their limits, and the callout
 * (title, equation, what it does, its symbols). Running prose keeps the
 * one-line form (2/π). Citation markers go in the text of a callout.
 */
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
export const integral = (lo, hi) => `<span class="int">∫<span class="lims"><span>${hi}</span><span>${lo}</span></span></span>`;
