/**
 * Drawing shared by the matrix topics: the data panel (spectra, map, species)
 * with its draggable spectrum, heat maps, legends, axes, and the matrix
 * operation drawn as blocks.
 */
import { C, CHART, typeFont } from '../../../assets/tokens.js';
import { plot, ticks, richText } from '../../../assets/plot.js';
import { clamp, grip, localIn, onJump } from '../../../assets/workbench.js';
import { AXES, T_END } from './mixture.js';
import { COLOR, FIRST_LAST, M, fmtS, nameOf } from './data.js';

/* ---------------------------------------------------------------------------
   Drawing helpers
   --------------------------------------------------------------------------- */
export const SC = () => (document.documentElement.dataset.w === 'wide' ? CHART.workbenchScale : 1);
export const T_TICKS = ticks(0, T_END, 6, v => v.toFixed(0)).filter(([v]) => v < T_END);   // no label at the right edge, where it would be cut
export const XLAB_T = 'time / min';
export const axOf = st => AXES[st.axis];
export const xRangeOf = st => [AXES[st.axis].from, AXES[st.axis].to];
export const LOG_TICKS = [[-4, '10⁻⁴'], [-3, '10⁻³'], [-2, '0.01'], [-1, '0.1'], [0, '1'], [1, '10'], [2, '100'], [3, '10³']];

/** The HTML of a legend; legend() writes it, the legend reserve measures it. */
export const legendHtml = items => items.filter(Boolean).map(([label, color, cls]) => `<span class="${cls}" style="--c:${color}">${label}</span>`).join('');
export const legend = (el, items) => { el.innerHTML = legendHtml(items); };

const hexRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (c1, c2, f) => hexRgb(c1).map((x, i) => x + (hexRgb(c2)[i] - x) * f);
/** Diverging blue, white, red (cmocean balance), full at ±max. */
export function colourOf(v, max) {
  const t = clamp(v / (max || 1), -1, 1), a = Math.abs(t);
  const [mid, end] = t >= 0 ? [C['map-pos'], C['map-pos-strong']] : [C['map-neg'], C['map-neg-strong']];
  return a <= 0.5 ? mix(C.surface, mid, a * 2) : mix(mid, end, (a - 0.5) * 2);
}
/** Paint rows × cols values into a rectangle of a canvas context. */
export function paintMap(ctx, x, y, w, h, rows, cols, valueAt, max, smooth = true) {
  const off = document.createElement('canvas'); off.width = cols; off.height = rows;
  const octx = off.getContext('2d'), img = octx.createImageData(cols, rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [R, G, B] = colourOf(valueAt(r, c), max), o = 4 * (r * cols + c);
    img.data[o] = R; img.data[o + 1] = G; img.data[o + 2] = B; img.data[o + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(off, x, y, w, h);
}
/** A heat map in a plot: rows upwards (the first row at the bottom). */
export function heatmap(canvas, opts, rows, cols, valueAt, max) {
  const p = plot(canvas, opts);
  paintMap(p.ctx, p.inner.l, p.inner.t, p.inner.r - p.inner.l, p.inner.b - p.inner.t, rows, cols, (r, c) => valueAt(rows - 1 - r, c), max);
  p.axes();
  return p;
}
export const MAP_LEGEND = max => [[`positive, full red at ${fmtS(max)}`, C['map-pos'], 'bar'], [`negative, full blue at −${fmtS(max)}`, C['map-neg'], 'bar']];

/**
 * Limits of the data panel and the maps: from the data when a case is
 * picked or the axis or preprocessing changes, never from a slider.
 */
export function dataLimits(Xp, pure) {
  let lo = 0, hi = 0, ab = 0, pmax = 0;
  for (const row of Xp) for (const x of row) { lo = Math.min(lo, x); hi = Math.max(hi, x); ab = Math.max(ab, Math.abs(x)); }
  for (const p of Object.values(pure)) for (const x of p) pmax = Math.max(pmax, x);
  const pad = 0.08 * (hi - lo || 1);
  return { y: [lo - pad, hi + pad], map: ab || 1, pure: 1.15 * Math.max(pmax, 0.1) };
}

/**
 * Panel 1 on every page: the data as the decomposition sees it, as spectra
 * or a map, or the species that made them. Returns the plot (spectra view)
 * so a page can draw on top, and fills the subtitle and legend.
 */
export function drawData(cv, { st, B, Xp, lim, view, ylabel, what = '', after, k = null }) {
  const sc = SC(), ax = axOf(st), { grid, ts, prof, pure } = B, q = Xp.length;
  const kk = k == null ? null : clamp(Math.round(k), 0, q - 1);
  DR.delete(cv);
  if (view === 'map') {
    const p = heatmap(cv, { x: xRangeOf(st), y: [0, T_END], xlabel: ax.label, ylabel: XLAB_T, xticks: ax.ticks, yticks: T_TICKS, scale: sc }, q, M, (i, j) => Xp[i][j], lim.map);
    if (kk != null) {
      // spectrum k as a row of the map: a horizontal ruler, its grip on the left
      const y = (kk + 0.5) * T_END / q, py = p.Y(y), x0 = p.inner.l, x1 = p.inner.r;
      p.ctx.save(); p.ctx.strokeStyle = SPEC_K; p.ctx.lineWidth = CHART.lineData; p.ctx.setLineDash(CHART.dash);
      p.ctx.beginPath(); p.ctx.moveTo(x0, py); p.ctx.lineTo(x1, py); p.ctx.stroke(); p.ctx.restore();
      gripLeft(p, py, SPEC_K);
      DR.set(cv, { p, dir: 'h', at: py, toK: (x, yy) => Math.floor((p.inner.b - yy) / (p.inner.b - p.inner.t) * q) });
    }
    after?.(p, [0, T_END]);
    return { p: null, sub: `As a map${what}, time upwards.`, leg: kk == null ? MAP_LEGEND(lim.map) : [...MAP_LEGEND(lim.map), ['spectrum <i>k</i>', SPEC_K, 'dashed']] };
  }
  if (view === 'truth') {
    const W = cv.clientWidth, on = st.species.filter(sp => sp.on);
    const p = plot(cv, { x: [0, T_END], y: [0, 1.08], margin: { r: W / 2 + 8 }, xlabel: XLAB_T, ylabel: 'concentration / –', xticks: ticks(0, T_END, 3, v => v.toFixed(0)).filter(([v]) => v < T_END), yticks: ticks(0, 1, 4), scale: sc });
    for (const sp of on) p.line(ts, prof[sp.key], COLOR[sp.key]);
    if (kk != null) {
      // spectrum k in time: a vertical ruler on the concentrations
      p.line([ts[kk], ts[kk]], [0, 1.08], SPEC_K, CHART.lineData, CHART.dash);
      grip(p, p.X(ts[kk]), SPEC_K);
      DR.set(cv, { p, dir: 'v', at: p.X(ts[kk]), toK: x => Math.round((x - p.inner.l) / (p.inner.r - p.inner.l) * (q - 1)) });
    }
    p.axes();
    const p2 = plot(cv, { keep: true, x: xRangeOf(st), y: [0, lim.pure], margin: { l: W / 2 + 46 * sc }, xlabel: ax.label, xticks: ax.ticks.filter((_, i) => i % 2 === 0), yticks: ticks(0, lim.pure, 3), scale: sc });
    for (const sp of on) p2.line(grid, pure[sp.key], COLOR[sp.key]);
    after?.(p2, [0, lim.pure]);
    p2.axes();
    const legT = on.map(sp => [nameOf(st, st.species.indexOf(sp)), COLOR[sp.key], '']);
    return { p: null, sub: 'Concentrations and pure spectra.', leg: kk == null ? legT : [...legT, ['spectrum <i>k</i>', SPEC_K, 'dashed']] };
  }
  const p = plot(cv, { x: xRangeOf(st), y: lim.y, xlabel: ax.label, ylabel, xticks: ax.ticks, yticks: ticks(lim.y[0], lim.y[1], 4), scale: sc });
  p.hline(0);
  // at most ten spectra, evenly through the run, so the panel stays readable
  const shown = q <= SHOWN ? Xp : Array.from({ length: SHOWN }, (_, j) => Xp[Math.round(j * (q - 1) / (SHOWN - 1))]);
  for (const row of shown) p.line(grid, row, C['data-faint'], CHART.lineFaint);
  // the first and the last spectrum in ink, the last a little thicker with
  // long dashes; spectrum k, the one the rulers point at, solid green
  p.line(grid, Xp[0], FIRST_LAST, CHART.lineHighlight);
  p.line(grid, Xp[Xp.length - 1], FIRST_LAST, CHART.lineHighlight + 0.5, [9, 4]);
  if (kk != null) p.line(grid, Xp[kk], SPEC_K, CHART.lineHighlight);
  after?.(p, lim.y);
  p.axes();
  const leg = [[q <= SHOWN ? 'one spectrum' : `${SHOWN} of the ${q}`, C['data-faint'], ''], ['the first', FIRST_LAST, ''], ['the last', FIRST_LAST, 'dashed']];
  return { p, sub: `${st.q} spectra, ${T_END} min${what}.`, leg: kk == null ? leg : [...leg, ['spectrum <i>k</i>', SPEC_K, '']] };
}

/* Spectrum k in panel 1: drawData leaves a ruler per canvas in the map
   (horizontal, time upwards) and in the species view (vertical, on the
   concentrations); dragDataK makes it grabbable. The spectra view has no
   time axis, so there spectrum k is drawn as a green spectrum. */
const SPEC_K = C['data-highlight'];
const SHOWN = 10;
const DR = new Map();
/** A grip for a horizontal ruler: a small triangle on the left edge, pointing right. */
function gripLeft(p, py, color) {
  const g = 6, { ctx, inner } = p;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(inner.l, py - g); ctx.lineTo(inner.l, py + g); ctx.lineTo(inner.l + g * 1.4, py); ctx.closePath(); ctx.fill();
}
/** Drag spectrum k in panel 1 by its ruler; setK(k) gets the new index. */
export function dragDataK(cv, setK) {
  let dragging = false, mine = false;
  const near = e => {
    const r = DR.get(cv); if (!r) return false;
    const { x, y } = localIn(cv, e), { inner } = r.p;
    return r.dir === 'h'
      ? Math.abs(y - r.at) <= 10 && x >= inner.l - 2 && x <= inner.r
      : Math.abs(x - r.at) <= 10 && y >= inner.t - 4 && y <= inner.b;
  };
  cv.addEventListener('pointermove', e => {
    const r = DR.get(cv);
    if (dragging && r) { const { x, y } = localIn(cv, e); setK(r.toK(x, y)); return; }
    // only touch the cursor for this ruler, so a second handler on the same
    // canvas (PCA's a and b) keeps its own; register this one after it
    if (near(e)) { cv.style.cursor = DR.get(cv).dir === 'h' ? 'ns-resize' : 'ew-resize'; mine = true; } else if (mine) { cv.style.cursor = 'default'; mine = false; }
  });
  cv.addEventListener('pointerdown', e => { if (!near(e)) return; dragging = true; cv.setPointerCapture(e.pointerId); });
  // a double-click in the plot moves spectrum k there
  onJump(cv, e => {
    const r = DR.get(cv); if (!r) return null;
    const { x, y } = localIn(cv, e), { inner } = r.p;
    if (x < inner.l || x > inner.r || y < inner.t || y > inner.b) return null;
    return r.dir === 'h' ? Math.abs(y - r.at) : Math.abs(x - r.at);
  }, e => { const r = DR.get(cv), { x, y } = localIn(cv, e); setK(r.toK(x, y)); });
  cv.addEventListener('pointerup', e => { dragging = false; try { cv.releasePointerCapture(e.pointerId); } catch { /* released */ } });
}
/** Every legend panel 1 can show, for the legend reserve. */
export const dataLegends = (st, lim) => [
  legendHtml([['one spectrum', C['data-faint'], ''], ['the first', FIRST_LAST, ''], ['the last', FIRST_LAST, 'dashed'], ['spectrum <i>k</i>', SPEC_K, '']]),
  legendHtml([...MAP_LEGEND(lim.map), ['spectrum <i>k</i>', SPEC_K, 'dashed']]),
  legendHtml([...st.species.filter(sp => sp.on).map(sp => [nameOf(st, st.species.indexOf(sp)), COLOR[sp.key], '']), ['spectrum <i>k</i>', SPEC_K, 'dashed']]),
];

/* ---------------------------------------------------------------------------
   The matrix operation, drawn live: every block holds its actual numbers as
   a colour map, the long sides drawn to the number of spectra and points,
   the short ones (components) a fixed size per component.

   terms: an array of
     { label, sub?, rows, cols, at(r, c), max?, scale?, h, w, fade? }
       h: 'q' (spectra) | 'n' (components) | '1'; w: 'm' (points) | 'n' | '1'
       rows, cols: the true size, written under the block
       at(r, c): the value; max: the colour scale (else the block's own largest |value|)
       scale: 'log' for a diagonal of singular values (shade by log σ)
       fade: { fromCol, fromRow, rows: [a, b] }: what is dropped or outside, drawn pale
       mark: a colour: a second, thicker frame in it around the block (the one a step acts on)
       role: 'data' | 'score' | 'load' | 'diag': the fill of the static view (mode 'blocks'),
         where the name sits inside the block
     or a string: an operator ('=', '−', '+', '≈', '→') or ' ' for a gap
   --------------------------------------------------------------------------- */
export function drawBlocks(cv, terms, { title = '', note = '', mode = 'numbers' } = {}) {
  const W = cv.clientWidth, H = cv.clientHeight, zoom = parseFloat(document.body.style.zoom) || 1, d = (window.devicePixelRatio || 1) * zoom;
  cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
  const sc = SC(), opW = 26 * sc, gapW = 18 * sc, padL = 8, padR = 8, top = 30 * sc, bottom = 26 * sc;
  const blocks = terms.filter(t => typeof t === 'object');
  const opsW = terms.reduce((a, t) => a + (typeof t === 'string' ? (t === ' ' ? gapW : opW) : 0), 0);
  const mUnits = blocks.filter(b => b.w === 'm').length;
  const nCols = blocks.reduce((a, b) => a + (b.w === 'n' ? b.cols : b.w === '1' ? 1 : 0), 0);
  // a component is a small fixed width, but never so wide that a block of m points is less than ten of them
  const cell = Math.max(3, Math.min(13 * sc, (W - padL - padR - opsW) / (10 * mUnits + nCols)));
  const fixedW = opsW + nCols * cell;
  const sx = Math.max(10, (W - padL - padR - fixedW) / Math.max(mUnits, 1));   // the width of one block of m points
  const sy = Math.max(20, H - top - bottom);                                       // the height of one block of q spectra
  const font = w => typeFont('annotation').font.replace(/^(italic )?\d+/, `$1${w}`).replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${+n * sc}px`);
  const tick = typeFont('tick').font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${+n * sc}px`);
  let x = padL;
  for (const t of terms) {
    if (typeof t === 'string') {
      if (t !== ' ') { ctx.fillStyle = C['ink-500']; ctx.font = font(400).replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${+n * 1.5}px`); ctx.textAlign = 'center'; ctx.fillText(t, x + opW / 2, top + sy / 2 + 6 * sc); }
      x += t === ' ' ? gapW : opW;
      continue;
    }
    const w = t.w === 'm' ? sx : (t.w === 'n' ? t.cols : 1) * cell;
    const h = t.h === 'q' ? sy : (t.h === 'n' ? t.rows : 1) * cell;
    let max = t.max;
    if (max == null) { max = 0; for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) max = Math.max(max, Math.abs(t.at(r, c))); }
    const static_ = mode === 'blocks', fill = C[`block-${t.role ?? 'data'}`], edge = C[`block-${t.role ?? 'data'}-edge`];
    if (static_) {
      ctx.fillStyle = fill; ctx.fillRect(x, top, w, h);
      if (t.role === 'diag') {   // a diagonal: only the diagonal cells filled
        ctx.fillStyle = C.surface; ctx.fillRect(x, top, w, h);
        ctx.fillStyle = fill;
        for (let k = 0; k < t.rows; k++) ctx.fillRect(x + w * k / t.cols, top + h * k / t.rows, w / t.cols, h / t.rows);
      }
    } else if (t.scale === 'log') {
      const lo = Math.log10(Math.max(t.floor ?? max * 1e-4, 1e-300)), hi = Math.log10(max || 1);
      paintMap(ctx, x, top, w, h, t.rows, t.cols, (r, c) => (r === c ? clamp((Math.log10(Math.max(t.at(r, c), 1e-300)) - lo) / (hi - lo || 1), 0.04, 1) : 0), 1, false);
    } else {
      paintMap(ctx, x, top, w, h, t.rows, t.cols, t.at, max, t.w === 'm' || t.h === 'q');
    }
    if (t.fade) {
      ctx.fillStyle = C.surface; ctx.globalAlpha = 0.72;
      const { fromCol, fromRow, rows } = t.fade;
      if (fromCol != null && fromCol < t.cols) { const fx = x + w * fromCol / t.cols; ctx.fillRect(fx, top, x + w - fx, h); }
      if (fromRow != null && fromRow < t.rows) { const fy = top + h * fromRow / t.rows; ctx.fillRect(x, fy, w, top + h - fy); }
      if (rows) { const [a, b] = rows; ctx.fillRect(x, top, w, h * a / t.rows); ctx.fillRect(x, top + h * b / t.rows, w, h * (t.rows - b) / t.rows); }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = static_ ? edge : C['ink-700']; ctx.lineWidth = static_ ? 1.5 : CHART.lineFrame; ctx.setLineDash([]);
    ctx.strokeRect(x + 0.5, top + 0.5, w - 1, h - 1);
    if (t.mark) { ctx.strokeStyle = t.mark; ctx.lineWidth = 3; ctx.strokeRect(x - 2.5, top - 2.5, w + 5, h + 5); }   // the block a step acts on
    ctx.fillStyle = static_ ? edge : C['ink-900'];
    const inside = static_ && w > richText(ctx, t.label, 0, 0, font(700), 'left', false) + 8 && h > 18 * sc;
    richText(ctx, t.label, x + w / 2, inside ? top + h / 2 + 5 * sc : top - 8 * sc, font(700), 'center');
    ctx.fillStyle = C['ink-300'];
    richText(ctx, t.dim ?? `${t.rows} × ${t.cols}`, x + w / 2, top + h + 16 * sc, tick, 'center');
    if (t.sub) { ctx.fillStyle = C['ink-500']; richText(ctx, t.sub, x + w / 2, top + h + 30 * sc, tick, 'center'); }
    x += w;
  }
  if (title) { ctx.fillStyle = C['ink-500']; richText(ctx, title, padL, H - 6, font(400), 'left'); }
  if (note) { ctx.fillStyle = C['ink-500']; richText(ctx, note, W - padR, H - 6, font(400), 'right'); }
}
export const BLOCK_LEGEND = [['positive', C['map-pos'], 'bar'], ['negative', C['map-neg'], 'bar'], ['pale: dropped', C['line'], 'bar']];
export const BLOCK_LEGEND_STATIC = [['data', C['block-data'], 'bar'], ['scores', C['block-score'], 'bar'], ['loadings', C['block-load'], 'bar'], ['sizes', C['block-diag'], 'bar']];
