/**
 * What both PC-SAFT pages show on the right, and in which units: the critical
 * point, the coexistence at T, and the fluid at T and p. No drawing; the rows
 * come back as HTML for the readout table.
 */
import { molL, bar } from './fluid.js';

/** Temperature is held in K and pressure in bar; a click on the unit shows them in another. */
export const T_UNITS = [{ u: 'K', to: v => v, from: v => v }, { u: '°C', to: v => v - 273.15, from: v => v + 273.15 }];
export const P_UNITS = [{ u: 'bar', to: v => v, from: v => v }, { u: 'MPa', to: v => v / 10, from: v => v * 10 }];

export const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
/** A value for a label: at most 2 decimals, and below 0.1 as a × 10ⁿ. */
export function num(v) {
  if (!Number.isFinite(v)) return '–';
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a < 0.1) { const n = Math.floor(Math.log10(a)); return `${(v / 10 ** n).toFixed(1)} × 10${String(n).split('').map(c => SUP[c]).join('')}`; }
  return a < 10 ? v.toFixed(2) : a < 100 ? v.toFixed(1) : v.toFixed(0);
}

const f = (v, d) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
const sig = v => (v == null ? '–' : num(v));
export const tStr = (T, tu) => `${tu.to(T).toFixed(0)} ${tu.u}`;
export const pStr = (pBar, pu) => `${sig(pu.to(pBar))} ${pu.u}`;

/** The box titles the rows point to (equations.js), and the coexistence box, which each page words itself. */
export const BOX = { crit: 'Critical Point and Boiling Temperature', state: 'The Fluid at T and p', res: 'Residual Enthalpy and Entropy', resp: 'Responses of the Pressure' };
const esc = h => h.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
/**
 * One row with a tooltip: what the value is and the equation box it comes from, by its number on the page.
 * eq(title) gives that number (eqNumber over the page's boxes); a box the page does not have is left out.
 */
export function tipRow(label, value, what, title, eq) {
  const n = title && eq ? eq(title) : 0;
  const tip = `<div class="tip-title">${label}</div><p>${what}</p>${n ? `<p class="tip-hint">Eq. ${n}: ${title}</p>` : ''}`;
  return `<tr data-tip="${esc(tip)}"><td><span class="row-i" aria-hidden="true">i</span>${label}</td><td>${value}</td></tr>`;
}

/**
 * The rows of the values table. E: the envelope (or null), boil: T at 1.013 bar, sat: the coexistence at T,
 * state: stateAt(...) at T and p, dhvap in J/mol, T in K, p in bar, tu and pu the units shown, siteRow: an extra
 * row for the coexistence (hydrogen bonds), title: the heading, B: the second virial coefficient at T in cm³/mol,
 * eq: the number of a box on the page by its title, coex: the title of the page's coexistence box.
 */
export function valueRows({ title, E, boil, sat, state, dhvap, T, p, tu, pu, siteRow = '', B = null, eq = null, coex = null }) {
  const tv = v => (v == null ? v : tu.to(v)), pv = v => (v == null ? v : pu.to(v)), row = (l, v, w, b) => tipRow(l, v, w, b, eq);
  let r = `<tr><th colspan="2">${title}</th></tr>`;
  r += row(`<i>T</i><sub>c</sub> / ${tu.u}`, sig(tv(E?.crit.T)), 'Critical temperature: above it no pressure makes a liquid.', BOX.crit);
  r += row(`<i>p</i><sub>c</sub> / ${pu.u}`, sig(E && pv(bar(E.crit.p))), 'Critical pressure: the vapour pressure at the critical temperature.', BOX.crit);
  r += row(`<i>ρ</i><sub>c</sub> / mol L⁻¹`, sig(E && molL(E.crit.rho)), 'Critical density, where vapour and liquid become the same.', BOX.crit);
  r += row(`<i>T</i> at 1.013 bar / ${tu.u}`, sig(tv(boil)), 'Boiling temperature: where the vapour pressure reaches one atmosphere.', BOX.crit);
  r += `<tr><th colspan="2">at ${tStr(T, tu)}: coexistence</th></tr>`;
  r += row(`<i>p</i><sup>sat</sup> / ${pu.u}`, sat ? sig(pv(bar(sat.p))) : '–', 'Vapour pressure: vapour and liquid have the same pressure and the same fugacity.', coex);
  r += row(`<i>ρ</i><sup>V</sup> / mol L⁻¹`, sat ? sig(molL(sat.rhoV)) : '–', 'Density of the vapour that coexists with the liquid.', coex);
  r += row(`<i>ρ</i><sup>L</sup> / mol L⁻¹`, sig(sat && molL(sat.rhoL)), 'Density of the liquid that coexists with the vapour.', coex);
  r += row(`Δ<i>h</i><sub>vap</sub> / kJ mol⁻¹`, sig(dhvap == null ? null : dhvap / 1000), 'Enthalpy of vaporisation: residual enthalpy of the vapour minus that of the liquid.', BOX.res);
  r += siteRow;
  r += row(`<i>B</i>(<i>T</i>) / cm³ mol⁻¹`, sig(B), 'Second virial coefficient: the first correction to the ideal gas, negative where attraction wins.', BOX.resp);
  r += `<tr><th colspan="2">fluid at ${tStr(T, tu)}, ${pStr(p, pu)}</th></tr>`;
  r += row('phase', state?.phase ?? '–', 'The stable phase at <i>T</i> and <i>p</i>: of all densities with that pressure, the one with the lowest fugacity.', BOX.state);
  r += row(`<i>ρ</i> / mol L⁻¹`, state ? sig(molL(state.rho)) : '–', 'Density of the stable phase.', BOX.state);
  r += row(`<i>Z</i> / –`, f(state?.Z, 3), 'Compressibility factor <i>p</i>/(<i>ρkT</i>): 1 for an ideal gas.', BOX.state);
  r += row(`<i>φ</i> / –`, f(state?.phi, 3), 'Fugacity coefficient: below 1 attraction holds the molecules back, above 1 repulsion pushes them.', BOX.state);
  r += row(`<i>f</i> / ${pu.u}`, state ? sig(pv(state.f)) : '–', 'Fugacity <i>φp</i>: the pressure the fluid acts with.', BOX.state);
  r += row(`<i>h</i><sup>res</sup> / kJ mol⁻¹`, sig(state && state.h / 1000), 'Residual enthalpy: the real fluid minus the ideal gas at the same <i>T</i> and <i>p</i>.', BOX.res);
  r += row(`<i>s</i><sup>res</sup> / J mol⁻¹ K⁻¹`, sig(state?.s), 'Residual entropy: the real fluid minus the ideal gas at the same <i>T</i> and <i>p</i>.', BOX.res);
  r += row(`<i>κ</i><sub><i>T</i></sub> / MPa⁻¹`, sig(state && state.kappaT * 1e6), 'Isothermal compressibility: how much the volume gives under pressure.', BOX.resp);
  r += row(`<i>α</i><sub><i>p</i></sub> / K⁻¹`, sig(state?.alphaP), 'Thermal expansion: how much the volume grows with temperature at constant pressure.', BOX.resp);
  return r;
}
