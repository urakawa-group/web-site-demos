/**
 * A small canvas plot with the site's chart conventions built in: a closed
 * frame, ticks outside, axis labels as "quantity / unit", fonts and colours
 * from the type roles and colour tokens. Lengths are CSS px of the canvas.
 *
 *   const p = plot(canvas, { x: [0, 1], y: [-0.2, 1.2], xlabel: 'time / T', ... });
 *   p.line(xs, ys, C['data-a']);
 *
 * `scale` (default 1) multiplies every text size and the margins that hold
 * text, e.g. CHART.workbenchScale for the plots of a workbench page.
 * `keep: true` draws into what is already on the canvas instead of clearing
 * it, so two plots can share one canvas side by side (each with its own
 * margins; `margin.l` / `margin.r` in px place it).
 * p.font(role, weight) is a type role's font at that scale, for text a page
 * draws itself. p.xAt(px) and p.yAt(py) give the value under a pixel.
 *
 * Axis labels and p.text() take *…* for italic, the way quantities are set
 * in text, _…_ for a subscript and ^…^ for a superscript: 'phase angle *φ* / °', '*φ*_max_'. In
 * Source Sans 3 the italic φ is the looped form (varphi); the upright one is
 * the stroked form.
 */
import { C, CHART, typeFont } from './tokens.js';

/**
 * Draw text with *…* runs in italic, _…_ as a subscript and ^…^ as a superscript (smaller,
 * lowered; *…* works inside it): '*φ*_max_ = 317°', '*A*_*k*_(*φ*)'. align
 * as canvas textAlign; the runs are laid out from one measured start point,
 * so mixed text centres correctly. With draw = false it only measures.
 */
export function richText(ctx, s, x, y, font, align = 'left', draw = true) {
  const size = parseFloat(font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? 12);
  const base = font.replace(/^italic /, '');
  // *…* italic, _…_ subscript, ^…^ superscript; they nest (*t* inside ^…^)
  const runs = [];
  let it = false, sub = false, sup = false;
  for (const tok of String(s).split(/([*_^])/)) {
    if (tok === '*') { it = !it; continue; }
    if (tok === '_') { sub = !sub; continue; }
    if (tok === '^') { sup = !sup; continue; }
    if (!tok) continue;
    let f = sub || sup ? base.replace(/(\d+(?:\.\d+)?)px/, `${(size * 0.72).toFixed(2)}px`) : base;
    if (it) f = `italic ${f}`;
    runs.push({ t: tok, f, dy: sub ? size * 0.28 : sup ? -size * 0.38 : 0 });
  }
  let w = 0;
  for (const r of runs) { ctx.font = r.f; r.w = ctx.measureText(r.t).width; w += r.w; }
  if (!draw) return w;
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.textAlign = 'left';
  for (const r of runs) { ctx.font = r.f; ctx.fillText(r.t, cx, y + r.dy); cx += r.w; }
  return w;
}

export function plot(canvas, o) {
  const W = canvas.clientWidth, H = canvas.clientHeight;
  // backing store at device pixels, including presentation zoom, so lines stay sharp
  const zoom = parseFloat(document.body.style.zoom) || 1;
  const d = (window.devicePixelRatio || 1) * zoom;
  const ctx = canvas.getContext('2d');
  if (!o.keep) {
    canvas.width = Math.round(W * d);
    canvas.height = Math.round(H * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);
  }

  const sc = o.scale ?? 1;
  const base = { ...CHART.margin, ...(o.margin ?? {}) };
  const m = { l: o.margin?.l != null ? base.l : base.l * sc, r: base.r, t: base.t, b: base.b * sc };
  const [x0, x1] = o.x, [y0, y1] = o.y;
  const X = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r);
  const Y = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
  const inner = { l: m.l, r: W - m.r, t: m.t, b: H - m.b };
  const part = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

  const scaled = (role, weight) => {
    const f = typeFont(role);
    let font = f.font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${+n * sc}px`);
    if (weight) font = font.replace(/^(italic )?\d+/, `$1${weight}`);
    return { ...f, font };
  };
  const tick = scaled('tick'), axis = scaled('axis'), note = scaled('annotation');

  const api = {
    ctx, X, Y, W, H, inner, scale: sc,
    /** The x (y) value under a pixel position, held inside the frame: the inverse of X (Y), for dragging a ruler. */
    xAt: px => x0 + part(px, inner.l, inner.r) * (x1 - x0),
    yAt: py => y0 + part(py, inner.b, inner.t) * (y1 - y0),
    /** A type role's font at this plot's scale, optionally at another weight. */
    font: (role, weight) => scaled(role, weight).font,
    /** Fill the background between two x values, e.g. a half-period. */
    shadeX(xa, xb, color) {
      const a = Math.max(X(xa), inner.l), b = Math.min(X(xb), inner.r);
      if (b <= a) return;
      ctx.fillStyle = color;
      ctx.fillRect(a, inner.t, b - a, inner.b - inner.t);
    },
    hline(y, color = C['line-zero'], w = 1) {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(inner.l, Y(y)); ctx.lineTo(inner.r, Y(y)); ctx.stroke();
    },
    vline(x, color = C['ink-700'], w = 1, dash = [3, 3]) {
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash);
      ctx.beginPath(); ctx.moveTo(X(x), inner.t); ctx.lineTo(X(x), inner.b); ctx.stroke(); ctx.setLineDash([]);
    },
    line(xs, ys, color, w = CHART.lineData, dash = []) {
      ctx.save();
      ctx.beginPath(); ctx.rect(inner.l, inner.t, inner.r - inner.l, inner.b - inner.t); ctx.clip();
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(xs[i]), Y(ys[i]));
      ctx.stroke();
      ctx.restore();
    },
    /** A step trace (drawstyle steps-post), for an on/off stimulus. */
    steps(xs, ys, color, w = CHART.lineThin, dash = CHART.dash) {
      const sx = [], sy = [];
      for (let i = 0; i < xs.length; i++) {
        if (i) { sx.push(xs[i]); sy.push(ys[i - 1]); }
        sx.push(xs[i]); sy.push(ys[i]);
      }
      api.line(sx, sy, color, w, dash);
    },
    dot(x, y, color, r = CHART.marker) {
      ctx.fillStyle = color; ctx.strokeStyle = C.surface; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(X(x), Y(y), r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    },
    /** A label on the data, on a surface-coloured box so a trace under it does not cut it (box = false: no box). */
    text(s, x, y, color = note.color, align = 'center', font = note.font, box = true) {
      const px = X(x), py = Y(y);
      if (box) {
        const w = richText(ctx, s, 0, 0, font, 'left', false);
        const left = align === 'center' ? px - w / 2 : align === 'right' ? px - w : px;
        ctx.fillStyle = C.surface; ctx.globalAlpha = 0.85;
        ctx.fillRect(left - 3, py - 12 * sc, w + 6, 16 * sc);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = color;
      richText(ctx, s, px, py, font, align);
    },
    /** Frame, ticks and labels. Call last, so the frame sits on top. */
    axes() {
      ctx.setLineDash([]);
      ctx.strokeStyle = C['ink-700']; ctx.lineWidth = CHART.lineFrame;
      ctx.strokeRect(inner.l + 0.5, inner.t + 0.5, inner.r - inner.l - 1, inner.b - inner.t - 1);
      ctx.font = tick.font; ctx.fillStyle = tick.color;
      ctx.textAlign = 'center';
      for (const [v, s] of o.xticks ?? []) {
        const px = X(v);
        ctx.beginPath(); ctx.moveTo(px, inner.b); ctx.lineTo(px, inner.b + 4); ctx.stroke();
        ctx.fillText(s, px, inner.b + 17 * sc);
      }
      ctx.textAlign = 'right';
      for (const [v, s] of o.yticks ?? []) {
        const py = Y(v);
        ctx.beginPath(); ctx.moveTo(inner.l - 4, py); ctx.lineTo(inner.l, py); ctx.stroke();
        ctx.fillText(s, inner.l - 7, py + 4 * sc);
      }
      ctx.font = axis.font; ctx.fillStyle = axis.color; ctx.textAlign = 'center';
      if (o.xlabel) richText(ctx, o.xlabel, (inner.l + inner.r) / 2, H - 5, axis.font, 'center');
      if (o.ylabel) {
        // ylabelX: where the y label sits, for a second plot beside the first on one canvas
        ctx.save(); ctx.translate(o.ylabelX ?? 13 * sc, (inner.t + inner.b) / 2); ctx.rotate(-Math.PI / 2);
        richText(ctx, o.ylabel, 0, 0, axis.font, 'center'); ctx.restore();
      }
    },
  };
  return api;
}

/** Evenly spaced ticks with tidy labels. */
export function ticks(a, b, n = 5, fmt = v => String(+v.toFixed(3))) {
  const span = Math.abs(b - a), raw = span / n;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const s = [1, 2, 2.5, 5, 10].map(f => f * p).find(f => f >= raw) ?? 10 * p;
  const lo = Math.ceil(Math.min(a, b) / s) * s, out = [];
  for (let v = lo; v <= Math.max(a, b) + 1e-9; v += s) out.push([v, fmt(Math.abs(v) < 1e-12 ? 0 : v)]);
  return out;
}

const hexRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/** A hex colour with an alpha: rgba('#rrggbb', 0.5). */
export const rgba = (hex, al) => `rgba(${hexRgb(hex).join(',')},${al})`;

/** Fill between two curves lo and hi over xs, inside the frame of plot p. */
export function fillBetween(p, xs, lo, hi, color) {
  const { ctx, inner } = p, n = xs.length;
  ctx.save();
  ctx.beginPath(); ctx.rect(inner.l, inner.t, inner.r - inner.l, inner.b - inner.t); ctx.clip();
  ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, p.X(xs[i]), p.Y(hi[i]));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(p.X(xs[i]), p.Y(lo[i]));
  ctx.closePath(); ctx.fill(); ctx.restore();
}

/* ---------------------------------------------------------------------------
   Legends and heat maps
   --------------------------------------------------------------------------- */
/** The legend above a plot: items are [label, colour, class, tooltip] ('' solid, 'dashed', 'bar', 'dot', …); a falsy item is left out. */
export const legendHtml = items => items.filter(Boolean).map(([label, color, cls, tip]) => `<span class="${cls}" style="--c:${color}"${tip ? ` title="${String(tip).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"` : ''}>${label}</span>`).join('');
export const legend = (el, items) => { el.innerHTML = legendHtml(items); };

const mix = (c1, c2, f) => hexRgb(c1).map((x, i) => x + (hexRgb(c2)[i] - x) * f);
/** Diverging blue, white, red (cmocean balance), full at ±max. */
function mapColour(v, max) {
  const t = Math.max(-1, Math.min(1, v / (max || 1))), a = Math.abs(t);
  const [mid, end] = t >= 0 ? [C['map-pos'], C['map-pos-strong']] : [C['map-neg'], C['map-neg-strong']];
  return a <= 0.5 ? mix(C.surface, mid, a * 2) : mix(mid, end, (a - 0.5) * 2);
}
/** Paint rows × cols signed values into a rectangle of a canvas context. */
export function paintMap(ctx, x, y, w, h, rows, cols, valueAt, max, smooth = true) {
  const off = document.createElement('canvas'); off.width = cols; off.height = rows;
  const octx = off.getContext('2d'), img = octx.createImageData(cols, rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [R, G, B] = mapColour(valueAt(r, c), max), o = 4 * (r * cols + c);
    img.data[o] = R; img.data[o + 1] = G; img.data[o + 2] = B; img.data[o + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(off, x, y, w, h);
}
/** A heat map in a plot: rows upwards (the first row at the bottom). after(p) draws on the map, under the axes. */
export function heatmap(canvas, opts, rows, cols, valueAt, max, after) {
  const p = plot(canvas, opts);
  paintMap(p.ctx, p.inner.l, p.inner.t, p.inner.r - p.inner.l, p.inner.b - p.inner.t, rows, cols, (r, c) => valueAt(rows - 1 - r, c), max);
  after?.(p);
  p.axes();
  return p;
}
