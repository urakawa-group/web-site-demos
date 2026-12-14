/**
 * The plots of PC-SAFT · Interfaces: the density across the interface, the
 * grand potential density whose area is the surface tension, the profiles at
 * other temperatures, and the surface tension over temperature. Numbers come
 * from model.js; nothing a case text states is computed here.
 */
import { C, CHART } from '../../../../assets/tokens.js';
import { plot, ticks, rgba } from '../../../../assets/plot.js';
import { grip } from '../../../../assets/workbench.js';
import { TERM_COLOR, TOTAL, NOW, TWO_PHASE } from '../draw.js';
import { molL } from '../fluid.js';

const lab = (v, d = 2) => String(+v.toFixed(d));
const no = [undefined, false];
/** The z range of the panels: the interface with room on both sides, at least ±12 Å. */
export const zRange = at => { const w = Math.max(at?.width ?? 6, 3); return [-Math.max(12, 2.2 * w), Math.max(12, 2.2 * w)]; };
const clipZ = (at, x) => at.z.map((v, i) => [v, i]).filter(([v]) => v >= x[0] && v <= x[1]).map(([, i]) => i);

/** "computing …" in an empty frame, while the worker runs. */
export function drawWaiting(cv, text, sc, xlabel = '', ylabel = '') {
  const p = plot(cv, { x: [0, 1], y: [0, 1], xlabel, ylabel, xticks: [], yticks: [], scale: sc });
  p.text(text, 0.5, 0.5, C['ink-500'], 'center', ...no);
  p.axes();
  return p;
}

/**
 * Panel 1: the density across the interface, the equimolar surface at z = 0, the bulk densities dashed, the
 * 10 to 90 % width shaded. For an associating substance also the fraction X of non-bonded sites, on a scale of
 * its own from 0 to 1, ticked at the right edge.
 */
export function drawDensity(cv, { at }, sc) {
  const x = zRange(at), rL = molL(at.sat.rhoL), rV = molL(at.sat.rhoV), y = [0, 1.18 * rL];
  const p = plot(cv, { x, y, xlabel: '*z* / Å', ylabel: '*ρ* / mol L^−1^', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: ticks(0, y[1], 5, v => lab(v, 1)), scale: sc });
  const idx = clipZ(at, x), zs = idx.map(i => at.z[i]);
  // the width from 10 to 90 %
  const f = v => rV + v * (rL - rV), cross = t => { for (const i of idx.slice(1)) { const a = molL(at.rho[i - 1]), b = molL(at.rho[i]); if ((a - t) * (b - t) <= 0) return at.z[i - 1] + (at.z[i] - at.z[i - 1]) * (t - a) / (b - a); } return null; };
  const z10 = cross(f(0.1)), z90 = cross(f(0.9));
  if (z10 != null && z90 != null) { p.shadeX(z10, z90, TWO_PHASE); p.text(`10–90 %: ${at.width.toFixed(1)} Å`, (z10 + z90) / 2, 1.04 * rL, C['ink-500'], 'center', ...no); }
  p.line(x, [rL, rL], C['ink-300'], CHART.lineThin, CHART.dash);
  p.line(x, [rV, rV], C['ink-300'], CHART.lineThin, CHART.dash);
  p.line([0, 0], y, C['ink-300'], CHART.lineThin, [2, 3]);
  if (at.X) {
    const sx = v => v * 1.1 * rL;   // X from 0 to 1 on a scale of its own: 1 a little above the liquid, inside the frame
    p.line(zs, idx.map(i => sx(at.X[i])), TERM_COLOR.assoc, CHART.lineData, CHART.dash);
    // its scale at the right edge, in its colour: a tick and its value at X = 0.5 and 1
    const dx = x[1] - x[0];
    for (const v of [0.5, 1]) {
      p.line([x[1] - 0.025 * dx, x[1]], [sx(v), sx(v)], TERM_COLOR.assoc, CHART.lineData);
      p.text(`*X* = ${v}`, x[1] - 0.035 * dx, sx(v) - 0.02 * y[1], TERM_COLOR.assoc, 'right', ...no);
    }
  }
  p.line(zs, idx.map(i => molL(at.rho[i])), TOTAL, CHART.lineData);
  p.text('vapour', x[0] + 0.03 * (x[1] - x[0]), rV + 0.05 * y[1], C['ink-500'], 'left', ...no);
  p.text('liquid', x[1] - 0.03 * (x[1] - x[0]), rL - 0.07 * y[1], C['ink-500'], 'right', ...no);
  p.axes();
  return p;
}

/** Panel 2: ω(z) + p, the grand potential density above the bulk; its area is the surface tension. */
export function drawOmega(cv, { at }, sc) {
  const x = zRange(at), idx = clipZ(at, x), zs = idx.map(i => at.z[i]), ws = idx.map(i => at.omega[i]);
  const top = Math.max(...ws, 1e-9), bot = Math.min(...ws, 0), y = [bot - 0.08 * (top - bot), top * 1.25];
  const p = plot(cv, { x, y, xlabel: '*z* / Å', ylabel: '*ω* + *p* / MPa', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: ticks(y[0], y[1], 5, v => lab(v, top < 10 ? 1 : 0)), scale: sc });
  // the area, shaded under the curve
  const { ctx, X, Y } = p;
  ctx.save(); ctx.fillStyle = rgba(NOW, 0.18); ctx.beginPath(); ctx.moveTo(X(zs[0]), Y(0));
  zs.forEach((z, k) => ctx.lineTo(X(z), Y(ws[k]))); ctx.lineTo(X(zs.at(-1)), Y(0)); ctx.closePath(); ctx.fill(); ctx.restore();
  p.hline(0);
  p.line(zs, ws, TOTAL, CHART.lineData);
  p.text(`area = *γ* = ${at.gamma.toFixed(1)} mN/m`, 0, top * 1.12, NOW, 'center', ...no);
  p.axes();
  return p;
}

/**
 * Panel 3: the profiles at the temperatures of panel 4, scaled from vapour (0) to liquid (1) and centred on the
 * equimolar surface: the colder the darker. The profile at T in green.
 */
export function drawProfiles(cv, { curve, at }, sc) {
  const x = [-25, 25], y = [-0.05, 1.05];
  const p = plot(cv, { x, y, xlabel: '*z* / Å', ylabel: '(*ρ* − *ρ*^V^)/(*ρ*^L^ − *ρ*^V^) / –', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: ticks(0, 1, 5, v => lab(v)), scale: sc });
  const scaled = a => { const idx = clipZ(a, x); return [idx.map(i => a.z[i]), idx.map(i => (a.rho[i] - a.sat.rhoV) / (a.sat.rhoL - a.sat.rhoV))]; };
  const done = curve.filter(c => c.at);
  done.forEach((c, k) => p.line(...scaled(c.at), rgba(C['ink-900'], 0.25 + 0.6 * (1 - k / Math.max(done.length - 1, 1))), CHART.lineThin));
  if (at) p.line(...scaled(at), NOW, CHART.lineData);
  p.axes();
  return p;
}

/** Panel 4: the surface tension over temperature, to zero at the critical point; T as the green line to drag. */
export function drawGamma(cv, { curve, Tc, T, at, tu }, sc) {
  const x = [tu.to(Math.min(0.48 * Tc, 0.95 * T)), tu.to(Tc * 1.02)], pts = curve.filter(c => c.at).map(c => [tu.to(c.T), c.at.gamma]);
  const top = Math.max(...pts.map(q => q[1]), at?.gamma ?? 0, 1e-3) * 1.15, y = [0, top];
  const p = plot(cv, { x, y, xlabel: `*T* / ${tu.u}`, ylabel: '*γ* / mN m^−1^', xticks: ticks(x[0], x[1], 5, v => v.toFixed(0)), yticks: ticks(0, top, 5, v => lab(v, top < 5 ? 1 : 0)), scale: sc });
  const line = [...pts, [tu.to(Tc), 0]].sort((a, b) => a[0] - b[0]);
  if (line.length > 1) p.line(line.map(q => q[0]), line.map(q => q[1]), TOTAL, CHART.lineData);
  for (const q of pts) p.dot(q[0], q[1], TOTAL, 3);
  p.dot(tu.to(Tc), 0, TOTAL, 4);
  p.text('*T*_c_', tu.to(Tc), 0.07 * top, C['ink-500'], 'center', ...no);
  if (pts.length < curve.length) p.text(`computing ${pts.length} of ${curve.length} …`, (x[0] + x[1]) / 2, 0.92 * top, C['ink-500'], 'center', ...no);
  if (at) p.dot(tu.to(T), at.gamma, NOW);
  p.line([tu.to(T), tu.to(T)], y, NOW, 1.2, [4, 3]);
  p.axes();
  grip(p, p.X(tu.to(T)), NOW);
  p.xRange = x;
  return p;
}
