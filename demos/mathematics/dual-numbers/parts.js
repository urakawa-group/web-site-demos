/**
 * What the dual-number pages share in drawing: the colour of each number system, and the four parts of a
 * hyper-dual number as four boxes, two by two, each with what the part is, its value and a note. Needs a canvas;
 * no numbers are computed in here.
 */
import { C } from '../../../assets/tokens.js';
import { plot, richText, rgba } from '../../../assets/plot.js';

/**
 * One colour per number system on every page of the topic, as in the tutorial figure of the three systems: complex
 * red, split-complex blue. Dual numbers are green there; green is the ruler on this site, so they are purple here,
 * and with them every number built from dual units.
 */
export const KIND = { complex: C['data-a'], dual: C['data-c'], split: C['data-b'] };

/**
 * cells: four of [what, value, note, colour]; title: the line above them; marked: indices of the cells drawn with
 * a heavy frame. Text takes the *…*, _…_ and ^…^ marks of plot.js.
 */
export function drawParts(cv, sc, title, cells, marked = []) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, font = p.font('annotation');
  const m = 0.04 * W, top0 = 30 * sc, bw = (W - 3 * m) / 2, bh = (H - top0 - 2.5 * m) / 2;
  ctx.fillStyle = C['ink-900']; richText(ctx, title, m, 19 * sc, p.font('annotation', 600), 'left');
  cells.forEach(([what, value, note, col], k) => {
    const x0 = m + (k % 2) * (bw + m), top = top0 + Math.floor(k / 2) * (bh + m), heavy = marked.includes(k);
    ctx.fillStyle = rgba(col, heavy ? 0.14 : 0.06); ctx.fillRect(x0, top, bw, bh);
    ctx.strokeStyle = rgba(col, heavy ? 1 : 0.5); ctx.lineWidth = heavy ? 2 : 1; ctx.strokeRect(x0 + 0.5, top + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = col; richText(ctx, what, x0 + 10, top + 0.24 * bh, font, 'left');
    ctx.fillStyle = C['ink-900']; richText(ctx, value, x0 + 10, top + 0.55 * bh, p.font('axis', 600), 'left');
    ctx.fillStyle = C['ink-500']; richText(ctx, note, x0 + 10, top + 0.84 * bh, font, 'left');
  });
}
