/**
 * Drawing for PC-SAFT · Confinement: the pore to scale, the wall potential over the distance from the wall, the
 * density across the pore, and the mean density over the pressure outside. No engine in here: the page hands
 * over what model.js and the worker computed.
 */
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks, rgba, richText } from '../../../../assets/plot.js';
import { grip } from '../../../../assets/workbench.js';
import { TOTAL, NOW } from '../draw.js';
import { molL } from '../fluid.js';
import { wallPotential, GEOMETRIES, V_MAX } from '../pore.js';

const lab = (v, d = 2) => String(+v.toFixed(d));
const no = [undefined, false];
/** The wall in every panel: one grey. */
// a sketch has a pale fill per phase and a line only where phases meet (AGENTS.md): the wall is pale, its surface a line
export const WALL = rgba(C['ink-500'], 0.3), WALL_LINE = C['ink-500'];
const SHADE = C['ink-700'];
export const GEO_NAME = { slit: 'slit', cylinder: 'cylinder', sphere: 'sphere' };

/** Axes only, with a line of text: nothing to show yet, or no state at all. */
export function drawWaiting(cv, text, sc, xlabel = '', ylabel = '') {
  const p = plot(cv, { x: [0, 1], y: [0, 1], xlabel, ylabel, xticks: [], yticks: [], scale: sc });
  p.text(text, 0.5, 0.5, C['ink-500'], 'center', ...no);
  p.axes();
  return p;
}

/**
 * Panel 1: the pore cut across, to scale. The wall grey; the fluid as a shade that follows the density of the
 * state, the darker the denser; under it the width from wall to wall. A slit is drawn between two slabs, a
 * cylinder (seen along its axis) and a sphere (cut through its centre) as a ring. at may be missing: then the
 * pore is empty.
 */
export function drawPore(cv, { geo, width, at, text }, sc) {
  const p = plot(cv, { x: [0, 1], y: [0, 1], margin: { l: 0, r: 0, t: 0, b: 0 }, scale: sc }), { ctx, W, H } = p;
  const thick = 5, span = width + 2 * thick, flat = geo === 'slit';   // the wall is drawn 5 Å thick
  const s = Math.min(0.8 * W / span, 0.62 * H / (flat ? 0.6 * span : span)), cx = W / 2, cy = 0.46 * H;
  const top = at ? Math.max(...at.rho) : 1, dz = at ? at.dz * s : 0;
  if (flat) {
    const h = Math.min(0.62 * H, 0.6 * span * s), y0 = cy - h / 2, half = width / 2 * s;
    if (at) at.x.forEach((x, i) => { ctx.fillStyle = rgba(SHADE, 0.85 * at.rho[i] / top); ctx.fillRect(cx + x * s - dz / 2, y0, dz + 0.5, h); });
    ctx.fillStyle = WALL; ctx.fillRect(cx - half - thick * s, y0, thick * s, h); ctx.fillRect(cx + half, y0, thick * s, h);
    // the two surfaces that face the fluid; top, bottom and the outsides are where the sketch ends
    ctx.strokeStyle = WALL_LINE; ctx.lineWidth = 1.5 * sc; ctx.beginPath(); for (const x of [cx - half, cx + half]) { ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h); } ctx.stroke();
  } else {
    const R = width / 2 * s;
    if (at) { ctx.lineWidth = dz + 0.5; at.x.forEach((x, i) => { ctx.strokeStyle = rgba(SHADE, 0.85 * at.rho[i] / top); ctx.beginPath(); ctx.arc(cx, cy, Math.max(x * s, 0.1), 0, 2 * Math.PI); ctx.stroke(); }); }
    ctx.strokeStyle = WALL; ctx.lineWidth = thick * s; ctx.beginPath(); ctx.arc(cx, cy, R + thick * s / 2, 0, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = WALL_LINE; ctx.lineWidth = 1.5 * sc; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();   // the surface that faces the fluid
  }
  // the width, as a line with ends under the pore
  const half = width / 2 * s, yd = cy + (flat ? Math.min(0.62 * H, 0.6 * span * s) / 2 : half + thick * s) + 14 * sc;
  ctx.strokeStyle = C['ink-700']; ctx.lineWidth = 1.2 * sc; ctx.beginPath();
  ctx.moveTo(cx - half, yd); ctx.lineTo(cx + half, yd); ctx.moveTo(cx - half, yd - 4 * sc); ctx.lineTo(cx - half, yd + 4 * sc); ctx.moveTo(cx + half, yd - 4 * sc); ctx.lineTo(cx + half, yd + 4 * sc); ctx.stroke();
  ctx.fillStyle = C['ink-700'];
  richText(ctx, `${flat ? '*H*' : '2*R*'} = ${lab(width, 1)} Å`, cx, yd + 18 * sc, p.font('annotation'), 'center');
  if (text) { ctx.fillStyle = C['ink-500']; richText(ctx, text, cx, 0.09 * H, p.font('annotation'), 'center'); }
  return p;
}

/**
 * Panel 2: the wall potential on one molecule over its distance from the wall, in kT. The geometry of the page
 * black, the same wall in the other two dashed; where it is above V_MAX the wall is closed (shaded). A hard wall
 * has no well: closed within σ_sf, nothing beyond.
 */
export function drawWall(cv, { pore, sub, T, width }, sc) {
  const far = Math.min(width / 2, 12), n = 240, ds = Array.from({ length: n }, (_, i) => (i + 0.5) * far / n);
  const of = geo => ds.map(dist => wallPotential(geo, geo === 'slit' ? width : width / 2, pore.wall, sub, width / 2 - dist) / T);
  const mine = of(pore.geo), low = Math.min(...mine.filter(Number.isFinite), 0), y = low < -0.05 ? [1.3 * low, -0.9 * low] : [-1, 1];
  const p = plot(cv, { x: [0, far], y, xlabel: 'distance from the wall / Å', ylabel: '*V*^ext^/*kT* / –', xticks: ticks(0, far, 5, v => lab(v, 0)), yticks: ticks(y[0], y[1], 5, v => lab(v, Math.abs(low) < 3 ? 1 : 0)), scale: sc });
  const shut = ds.find((_, i) => mine[i] < V_MAX) ?? 0;
  p.shadeX(0, shut, WALL);
  p.hline(0);
  const curve = (v, col, w, dash) => { const k = v.map((u, i) => [ds[i], u]).filter(q => q[1] < y[1] * 1.5); p.line(k.map(q => q[0]), k.map(q => Math.min(q[1], y[1] * 1.5)), col, w, dash); };
  if (pore.wall.kind !== 'hard') for (const g of GEOMETRIES) if (g !== pore.geo) curve(of(g), C['ink-300'], CHART.lineThin, CHART.dash);
  curve(mine, TOTAL, CHART.lineData, []);
  if (low < -0.05) { const i = mine.indexOf(low); p.dot(ds[i], low, TOTAL, 3); p.text(`${lab(low, 1)} *kT*`, ds[i] + 0.03 * far, low + 0.1 * low, C['ink-700'], 'left', ...no); }
  p.text('wall', shut / 2, y[0] + 0.88 * (y[1] - y[0]), C['ink-700'], 'center', ...no);
  p.axes();
  return p;
}

/**
 * Panel 3: the density across the pore, from wall to wall in a slit and from the centre to the wall in a cylinder
 * or sphere. The stable state solid, the other one dashed where there are two; the bulk outside and the liquid at
 * T as thin lines; the wall grey.
 */
export function drawProfile(cv, { geo, width, stable, other, liquid }, sc) {
  const flat = geo === 'slit', half = width / 2, edge = 2, x = flat ? [-half - edge, half + edge] : [0, half + edge];
  const top = Math.max(...stable.rho, ...(other ? other.rho : [0]), liquid ?? 0), y = [0, 1.12 * molL(top)];
  const p = plot(cv, { x, y, xlabel: flat ? '*z* / Å' : '*r* / Å', ylabel: '*ρ* / mol L^−1^', xticks: ticks(x[0], x[1], 5, v => lab(v, 0)), yticks: ticks(0, y[1], 5, v => lab(v, y[1] < 5 ? 1 : 0)), scale: sc });
  if (flat) p.shadeX(x[0], -half, WALL);
  p.shadeX(half, x[1], WALL);
  const b = molL(stable.bulk);
  p.line(x, [b, b], C['ink-300'], CHART.lineThin, CHART.dash);
  if (liquid) { const l = molL(liquid); p.line(x, [l, l], C['ink-300'], CHART.lineThin, [2, 3]); p.text('liquid at *T*', (flat ? 0 : 0.5 * half), l + 0.03 * y[1], C['ink-500'], 'center', ...no); }
  if (other) p.line(other.x, other.rho.map(molL), C['ink-500'], CHART.lineThin, CHART.dash);
  p.line(stable.x, stable.rho.map(molL), TOTAL, CHART.lineData);
  p.axes();
  return p;
}

/**
 * Panel 4: the mean density in the pore over the pressure outside. Filling (each pressure from the empty pore)
 * solid, emptying (from the full pore) dashed; the vapour pressure marked; p as the green line to drag, with the
 * stable state on it. iso: [{ p, empty, filled }] with the mean densities, or null where not computed yet.
 */
export function drawIsotherm(cv, { iso, p: pNow, psat, now, pu }, sc) {
  const pmax = pu.to(Math.max(psat ?? 0, ...iso.map(q => q.p), pNow)) * 1.04, x = [0, pmax];
  const all = iso.flatMap(q => [q.empty, q.filled]).filter(v => v != null), top = Math.max(...all, now ?? 0, 1e-9) * 1.15, y = [0, molL(top)];
  const p = plot(cv, { x, y, xlabel: `*p* / ${pu.u}`, ylabel: 'mean density / mol L^−1^', xticks: ticks(0, pmax, 5, v => lab(v, pmax < 5 ? 2 : pmax < 50 ? 1 : 0)), yticks: ticks(0, y[1], 5, v => lab(v, y[1] < 5 ? 1 : 0)), scale: sc });
  if (psat) { p.vline(pu.to(psat), C['ink-300'], 1, [2, 3]); p.text('*p*^sat^', pu.to(psat), 0.06 * y[1], C['ink-500'], 'right', ...no); }
  const branch = (k, col, w, dash) => { const q = iso.filter(v => v[k] != null); if (q.length > 1) p.line(q.map(v => pu.to(v.p)), q.map(v => molL(v[k])), col, w, dash); for (const v of q) p.dot(pu.to(v.p), molL(v[k]), col, 2.5); };
  branch('filled', C['ink-500'], CHART.lineThin, CHART.dash);
  branch('empty', TOTAL, CHART.lineData, []);
  p.line([pu.to(pNow), pu.to(pNow)], y, NOW, 1.2, [4, 3]);
  if (now != null) p.dot(pu.to(pNow), molL(now), NOW);
  p.axes();
  grip(p, p.X(pu.to(pNow)), NOW);
  p.xRange = x;   // for dragging p
  return p;
}
