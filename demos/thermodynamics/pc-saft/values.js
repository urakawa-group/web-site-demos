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

/**
 * The rows of the values table. E: the envelope (or null), boil: T at 1.013 bar, sat: the coexistence at T,
 * state: stateAt(...) at T and p, dhvap in J/mol, T in K, p in bar, tu and pu the units shown, siteRow: an extra
 * row for the coexistence (hydrogen bonds), title: the heading, B: the second virial coefficient at T in cm³/mol.
 */
export function valueRows({ title, E, boil, sat, state, dhvap, T, p, tu, pu, siteRow = '', B = null }) {
  const tv = v => (v == null ? v : tu.to(v)), pv = v => (v == null ? v : pu.to(v));
  let r = `<tr><th colspan="2">${title}</th></tr>`;
  r += `<tr><td><i>T</i><sub>c</sub> / ${tu.u}</td><td>${sig(tv(E?.crit.T))}</td></tr>`;
  r += `<tr><td><i>p</i><sub>c</sub> / ${pu.u}</td><td>${sig(E && pv(bar(E.crit.p)))}</td></tr>`;
  r += `<tr><td><i>ρ</i><sub>c</sub> / mol L⁻¹</td><td>${sig(E && molL(E.crit.rho))}</td></tr>`;
  r += `<tr><td><i>T</i> at 1.013 bar / ${tu.u}</td><td>${sig(tv(boil))}</td></tr>`;
  r += `<tr><th colspan="2">at ${tStr(T, tu)}: coexistence</th></tr>`;
  r += `<tr><td><i>p</i><sup>sat</sup> / ${pu.u}</td><td>${sat ? sig(pv(bar(sat.p))) : '–'}</td></tr>`;
  r += `<tr><td><i>ρ</i><sup>V</sup> / mol L⁻¹</td><td>${sat ? sig(molL(sat.rhoV)) : '–'}</td></tr>`;
  r += `<tr><td><i>ρ</i><sup>L</sup> / mol L⁻¹</td><td>${sig(sat && molL(sat.rhoL))}</td></tr>`;
  r += `<tr><td>Δ<i>h</i><sub>vap</sub> / kJ mol⁻¹</td><td>${sig(dhvap == null ? null : dhvap / 1000)}</td></tr>`;
  r += siteRow;
  r += `<tr><td><i>B</i>(<i>T</i>) / cm³ mol⁻¹</td><td>${sig(B)}</td></tr>`;
  r += `<tr><th colspan="2">fluid at ${tStr(T, tu)}, ${pStr(p, pu)}</th></tr>`;
  r += `<tr><td>phase</td><td>${state?.phase ?? '–'}</td></tr>`;
  r += `<tr><td><i>ρ</i> / mol L⁻¹</td><td>${state ? sig(molL(state.rho)) : '–'}</td></tr>`;
  r += `<tr><td><i>Z</i> / –</td><td>${f(state?.Z, 3)}</td></tr>`;
  r += `<tr><td><i>φ</i> / –</td><td>${f(state?.phi, 3)}</td></tr>`;
  r += `<tr><td><i>f</i> / ${pu.u}</td><td>${state ? sig(pv(state.f)) : '–'}</td></tr>`;
  r += `<tr><td><i>h</i><sup>res</sup> / kJ mol⁻¹</td><td>${sig(state && state.h / 1000)}</td></tr>`;
  r += `<tr><td><i>s</i><sup>res</sup> / J mol⁻¹ K⁻¹</td><td>${sig(state?.s)}</td></tr>`;
  r += `<tr><td><i>κ</i><sub><i>T</i></sub> / MPa⁻¹</td><td>${sig(state && state.kappaT * 1e6)}</td></tr>`;
  r += `<tr><td><i>α</i><sub><i>p</i></sub> / K⁻¹</td><td>${sig(state?.alphaP)}</td></tr>`;
  return r;
}
