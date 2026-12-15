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
/**
 * panel: the number of the panel (or panels, [3, 4]) the equation is drawn in; the workbench links the two.
 * math: one line, or a list of lines. Each equation gets its own line: a comma followed by an &emsp; starts a new
 * one, so only what specifies an equation (a label before it, a condition after it) shares its line, set off by an
 * &emsp; alone. Lines are aligned at their first equals sign after any label, or at a && where the line has one
 * ('&& = …' for a line that continues the one above).
 * A line breaks only where it has an &emsp;, so no equation needs scrolling.
 */
const parts = s => s.split(/\s*&emsp;\s*/).map(part => `<span class="eq-part">${part}</span>`).join(' ');
/** Where a line is aligned: at its && mark, else before its first ' = ' outside every fraction and matrix; −1 if it has none. */
function alignAt(line) {
  const mark = line.indexOf('&&'); if (mark >= 0) return mark;
  const label = line.match(/^.*?:\s*&emsp;/), from = label ? label[0].length - 1 : 0;   // a label ('weak: ') is not searched
  for (let i = line.indexOf(' = ', from); i >= 0; i = line.indexOf(' = ', i + 1)) {
    const before = line.slice(0, i);
    if ((before.match(/<span/g) ?? []).length === (before.match(/<\/span>/g) ?? []).length) return i;
  }
  return -1;
}
function mathLine(line) {
  const i = alignAt(line);
  return i < 0 ? `<div class="eq-full">${parts(line)}</div>` : `<div class="eq-l">${parts(line.slice(0, i))}</div><div class="eq-r">${parts(line.slice(i).replace(/^&&\s*/, ''))}</div>`;
}
export const callout = ({ title, math, text, symbols, panel }) => `<div class="eq-callout"${panel ? ` data-panel="${[].concat(panel).join(' ')}"` : ''}>
  <div class="eq-head">${title}</div>
  <div class="eq-math">${[].concat(math).flatMap(line => line.split(/,\s*&emsp;\s*/)).map(mathLine).join('')}</div>
  <p class="eq-text">${text}</p>
  <dl class="eq-symbols">${symbols.map(([sym, what]) => `<dt>${sym}</dt><dd>${what}</dd>`).join('')}</dl>
</div>`;
/** The number a box gets on its page, (1), (2), …: its place in the page's list of boxes, found by its title. For
 * running text that points to another box as "Eq. n"; an equation from a paper is cited, not numbered. */
export const eqNumber = (boxes, title) => boxes.findIndex(b => b.includes(`<div class="eq-head">${title}</div>`)) + 1;
/**
 * An equation for a panel subtitle: on a line of its own, led by "Eq. n", a link down to its box. math is the string
 * the box itself shows, so the two read the same; the break marks of a callout are dropped.
 */
export const eqLine = (boxes, title, math) => `<span class="sub-eq"><button type="button" class="sub-eq-go" data-eq="${title}" title="Go to this equation">Eq. ${eqNumber(boxes, title)}</button> ${math.replace(/\s*&emsp;\s*/g, ' ').replace(/\s*&&\s*/g, ' ')}</span>`;
export const integral = (lo, hi) => `<span class="int">∫<span class="lims"><span>${hi}</span><span>${lo}</span></span></span>`;
/** A ready-made box (EQ_BILINEAR) tied to a panel of this page. */
export const onPanel = (box, panel) => box.replace('<div class="eq-callout"', `<div class="eq-callout" data-panel="${[].concat(panel).join(' ')}"`);
