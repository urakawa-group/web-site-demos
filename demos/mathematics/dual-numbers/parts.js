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
 * The largest of the fonts f(size) for size from full down to 0.6 · full in which every text fits the width w.
 * f: size in px → a canvas font string; texts: strings with the marks of plot.js.
 */
/** The size in px of a canvas font string ("600 13px 'Source Sans 3'"), and a function giving that font at another size. */
/**
 * A fixed y range for curves over the whole x range of a page: the 5 % and 95 % quantiles of their finite values,
 * padded, so a pole does not flatten the curve and nothing rescales while x is dragged. curves: arrays of values.
 */
export function yRangeOf(curves) {
  const v = curves.flat().filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return [-1, 1];
  const q = f => v[Math.min(v.length - 1, Math.floor(f * (v.length - 1)))], lo = q(0.05), hi = q(0.95), pad = 0.25 * (hi - lo || 1);
  return [lo - pad, hi + pad];
}

/**
 * The two regions of an error plot over the step, named at the ends of the line of the x label: a step size too small
 * loses digits in a subtraction (rounding), one too large cuts the Taylor series off (truncation).
 */
export function regions(p, color) {
  const { ctx, H, inner } = p, f = p.font('annotation');
  ctx.fillStyle = color;
  richText(ctx, '← rounding', inner.l, H - 5, f, 'left');
  richText(ctx, 'truncation →', inner.r, H - 5, f, 'right');
}

export const sizeOf = f => parseFloat(f.match(/(\d+(?:\.\d+)?)px/)[1]);
export const resized = f => s => f.replace(/\d+(?:\.\d+)?px/, `${s}px`);
export function fitFont(ctx, f, full, texts, w) {
  for (let size = full; size > 0.6 * full; size -= 0.5) if (texts.every(s => mathText(ctx, s, 0, 0, f(size), 'left', false) <= w)) return f(size);
  return f(0.6 * full);
}

/**
 * Names for the lines of a plot, written in the plot beside each line where it stands furthest from the other
 * lines and from the names already placed, so no legend is needed. lines: [{ xs, ys, text, color }] in data
 * coordinates, xs ascending; a point that is not finite is skipped. taken: texts already in the plot, as
 * [{ x, y, text, align }] in data coordinates, which the names keep clear of; rulers: x of vertical rulers, the same.
 */
export function labelLines(p, lines, font, taken = [], rulers = []) {
  const yAt = (l, x) => { const i = l.xs.findIndex(v => v >= x); if (i <= 0) return NaN; const t = (x - l.xs[i - 1]) / (l.xs[i] - l.xs[i - 1]); return l.ys[i - 1] + t * (l.ys[i] - l.ys[i - 1]); };
  const { inner } = p, x0 = p.xAt(inner.l), x1 = p.xAt(inner.r);
  const placed = taken.map(q => { const w = richText(p.ctx, q.text, 0, 0, font, 'left', false); return { px: p.X(q.x) + (q.align === 'left' ? w / 2 : q.align === 'right' ? -w / 2 : 0), ly: p.Y(q.y), half: w / 2 + 4 }; });
  for (const l of lines) {
    const w = richText(p.ctx, l.text, 0, 0, font, 'left', false), half = w / 2 + 4;
    let best = null;
    for (let k = 1; k <= 39; k++) {
      const px = inner.l + (inner.r - inner.l) * k / 40;
      if (px - half < inner.l + 2 || px + half > inner.r - 2) continue;   // the whole name inside the frame
      if (rulers.some(r => Math.abs(p.X(r) - px) < half + 6)) continue;   // and clear of a ruler (x in data units)
      const y = yAt(l, p.xAt(px));
      if (!Number.isFinite(y)) continue;
      const py = p.Y(y);
      if (py < inner.t - 1 || py > inner.b + 1) continue;
      // above the line, or below it where there is no room above
      const ly = py - 13 < inner.t + 10 ? py + 18 : py - 11;
      if (ly > inner.b - 4) continue;
      // the room around the name: to the other lines across its width, and to names already placed
      let gap = 40;
      for (const o of lines) if (o !== l) for (const dx of [-half, 0, half]) { const yo = yAt(o, p.xAt(px + dx)); if (Number.isFinite(yo)) gap = Math.min(gap, Math.abs(p.Y(yo) - (ly - 4))); }
      for (const dx of [-half, half]) { const yo = yAt(l, p.xAt(px + dx)); if (Number.isFinite(yo)) gap = Math.min(gap, Math.abs(p.Y(yo) - (ly - 4)) + 2); }
      for (const q of placed) if (Math.abs(q.px - px) < q.half + half) gap = Math.min(gap, Math.abs(q.ly - ly) - 6);
      if (!best || gap > best.gap) best = { px, ly, half, gap };
    }
    if (!best) continue;
    p.text(l.text, p.xAt(best.px), p.yAt(best.ly), l.color, 'center', font, false);
    placed.push(best);
  }
}

/**
 * Text with stacked fractions in it. m: a text (with the *…*, _…_, ^…^ marks of plot.js), a fraction { n, d } (with
 * an optional pre, written before it), or a list of both, set one after the other. A fraction in a list is set at
 * 0.85 of the size, one on its own at the full size; its bar sits on the middle of the line. Returns the width; with draw false only measures.
 */
export function mathText(ctx, m, x, y, font, align = 'left', draw = true) {
  if (typeof m === 'string') return richText(ctx, m, x, y, font, align, draw);
  const parts = Array.isArray(m) ? m : [...(m.pre ? [m.pre + ' '] : []), { n: m.n, d: m.d }];
  // a fraction on its own keeps the full size; one inside a line of text is set smaller
  const size = sizeOf(font), small = resized(font)((Array.isArray(m) ? 0.85 : 1) * size);
  const widthOf = q => (typeof q === 'string' ? richText(ctx, q, 0, 0, font, 'left', false) : Math.max(richText(ctx, q.n, 0, 0, small, 'left', false), richText(ctx, q.d, 0, 0, small, 'left', false)) + 0.3 * size);
  const ws = parts.map(widthOf), w = ws.reduce((a, b) => a + b, 0);
  if (!draw) return w;
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const bar = y - 0.3 * size;
  parts.forEach((q, i) => {
    if (typeof q === 'string') richText(ctx, q, cx, y, font, 'left');
    else {
      const wn = richText(ctx, q.n, 0, 0, small, 'left', false), wd = richText(ctx, q.d, 0, 0, small, 'left', false);
      richText(ctx, q.n, cx + (ws[i] - wn) / 2, bar - 0.22 * size, small, 'left');
      richText(ctx, q.d, cx + (ws[i] - wd) / 2, bar + 0.82 * size, small, 'left');
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1, size / 14);
      ctx.beginPath(); ctx.moveTo(cx + 0.1 * size, bar); ctx.lineTo(cx + ws[i] - 0.1 * size, bar); ctx.stroke();
    }
    cx += ws[i];
  });
  return w;
}
/** Whether a math text holds a fraction, so its line needs room above and below. */
const tall = m => typeof m !== 'string';

/**
 * cells: four of [what, value, note, colour], each text a math text (mathText); title: the line above them, or
 * none; marked: indices of the cells drawn with a heavy frame. The texts shrink to fit their box, in width and,
 * with fractions, in height.
 */
export function drawParts(cv, sc, title, cells, marked = []) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p, font = p.font('annotation');
  // between the boxes less room up and down than across, so the texts keep their size in a low panel
  const m = 0.04 * W, mv = 0.5 * m, top0 = title ? 27 * sc : mv, bw = (W - 3 * m) / 2, bh = (H - top0 - 2 * mv) / 2;
  if (title) { ctx.fillStyle = C['ink-900']; mathText(ctx, title, m, 18 * sc, p.font('annotation', 600), 'left'); }
  const vbig = p.font('axis', 600);
  // the line heights in units of the font size: a line with a fraction takes about twice the room
  const rows = k => cells.map(c => [c[0], c[1], c[2]][k]), lh = k => (rows(k).some(tall) ? 1.85 : 1.2);
  let fit = font, vfit = vbig;
  for (let f = 1; f > 0.5; f -= 0.03) {
    fit = resized(font)(f * sizeOf(font)); vfit = resized(vbig)(f * sizeOf(vbig));
    const wide = cells.every(c => mathText(ctx, c[0], 0, 0, fit, 'left', false) <= bw - 20 && mathText(ctx, c[2], 0, 0, fit, 'left', false) <= bw - 20 && mathText(ctx, c[1], 0, 0, vfit, 'left', false) <= bw - 20);
    const high = (lh(0) + lh(2)) * sizeOf(fit) + lh(1) * sizeOf(vfit) <= bh - 8;
    if (wide && high) break;
  }
  const hs = [lh(0) * sizeOf(fit), lh(1) * sizeOf(vfit), lh(2) * sizeOf(fit)], gap = (bh - hs[0] - hs[1] - hs[2]) / 4;
  // the baseline of each line: below its room's top by its ascent (more with a fraction above the bar)
  const base = (k, s) => { let y = gap; for (let i = 0; i < k; i++) y += hs[i] + gap; return y + (lh(k) > 1.5 ? 1.1 : 0.9) * s; };
  cells.forEach(([what, value, note, col], k) => {
    const x0 = m + (k % 2) * (bw + m), top = top0 + Math.floor(k / 2) * (bh + mv), heavy = marked.includes(k);
    ctx.fillStyle = rgba(col, heavy ? 0.14 : 0.06); ctx.fillRect(x0, top, bw, bh);
    ctx.strokeStyle = rgba(col, heavy ? 1 : 0.5); ctx.lineWidth = heavy ? 2 : 1; ctx.strokeRect(x0 + 0.5, top + 0.5, bw - 1, bh - 1);
    ctx.fillStyle = col; mathText(ctx, what, x0 + 10, top + base(0, sizeOf(fit)), fit);
    ctx.fillStyle = C['ink-900']; mathText(ctx, value, x0 + 10, top + base(1, sizeOf(vfit)), vfit);
    ctx.fillStyle = C['ink-500']; mathText(ctx, note, x0 + 10, top + base(2, sizeOf(fit)), fit);
  });
}
