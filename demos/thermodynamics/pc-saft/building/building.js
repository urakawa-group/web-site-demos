/**
 * PC-SAFT · Building the Model: the equation of state put together one term at
 * a time, from the ideal gas to hard spheres, chains, dispersion, hydrogen
 * bonds and a quadrupole, with what each term does to the molecule, to the
 * pair potential, to the Helmholtz energy and to the phase envelope. See the
 * comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { callout, frac, sum, eqNumber } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, clamp, tooltip, dragRuler, localIn, log } from '../../../../assets/workbench.js';
import { TERMS, TERM_NAME, NEEDS, switchTerm, modelName, molL, bar } from '../fluid.js';
import { SOURCES } from '../parameters.js';
import { drawMolecule, drawPotential, POT_LINE, drawNoPotential, drawDiameter, drawTerms, drawEnvelope, drawIsotherm, isoRange, TERM_COLOR, TOTAL, NOW, STATE } from '../draw.js';
import { helmholtz } from '../pcsaft.js';
import { CASES, solve } from './model.js';
import { READING, VALUE_BOXES, T_, PARAM_INFO } from '../equations.js';
import { T_UNITS, P_UNITS, tipRow, valueRows, tStr as tText, pStr as pText } from '../values.js';

initShell({ page: 'demo', views: true });
layout();

const DISPLAY_ONLY = ['view2', 'view3', 'add3', 'view4'];
const tStr = T => tText(T, controls.unit('T')), pStr = p => pText(p, controls.unit('p'));
/* equations that a callout and a panel subtitle both show: written once, so they read the same in both */
const EQ_U = '<i>u</i>(<i>r</i>) = ∞, 3<i>ε</i>, −<i>ε</i>, 0 &emsp; for <i>r</i> &lt; <i>σ</i> − <i>s</i><sub>1</sub>, &lt; <i>σ</i>, &lt; <i>λσ</i>, beyond';
const EQ_D = '<i>d</i>(<i>T</i>) = <i>σ</i> [1 − 0.12 exp(−3<i>ε</i>/<i>kT</i>)]';
const EQ_ETA = `<i>η</i> = ${frac('π', '6')} <i>ρ m d</i>³`;
const EQ_Z = `<i>Z</i> = 1 + <i>ρ</i> ${frac('∂<i>ã</i><sup>res</sup>', '∂<i>ρ</i>')}`;
const EQ_P = '<i>p</i> = <i>Z k T ρ</i>';
const EQ_COEX = '<i>p</i><sup>V</sup> = <i>p</i><sup>L</sup>, ln <i>φ</i><sup>V</sup> = ln <i>φ</i><sup>L</sup>';
/** An equation on one line of running text: without the break marks of a callout. */
const inline = eq => eq.replace(/\s*&emsp;\s*/g, ' ');
const EQUATIONS = [
  callout({
    title: 'The Residual Helmholtz Energy', panel: 3,
    math: `<i>ã</i><sup>res</sup> = ${T_('hs', '<i>m ã</i><sup>hs</sup>')} + ${T_('chain', '<i>ã</i><sup>chain</sup>')} + ${T_('disp', '<i>ã</i><sup>disp</sup>')} + ${T_('assoc', '<i>ã</i><sup>assoc</sup>')} + ${T_('quad', '<i>ã</i><sup>QQ</sup>')} + ${T_('dip', '<i>ã</i><sup>DD</sup>')}`,
    text: 'Everything the ideal gas does not describe, in units of <i>kT</i> per molecule, as a sum of terms that each stand for one kind of interaction. PC-SAFT has the hard chain and dispersion [@gs2001, Eq. A.3, p. 1256]; hydrogen bonds [@gs2002], the quadrupole [@gross2005, Eq. A4, p. 2567] and the dipole [@gv2006, Eq. 4, p. 1195] are added to it. Each term has its colour, here and in every panel.',
    symbols: [['<i>ã</i>', 'Helmholtz energy over <i>NkT</i>'], [`${T_('hs', '<i>m ã</i><sup>hs</sup>')} + ${T_('chain', '<i>ã</i><sup>chain</sup>')}`, 'the hard chain <i>ã</i><sup>hc</sup> [@gs2001, Eq. A.4, p. 1256]']],
  }),
  callout({
    title: 'The Segment and Its Diameter', panel: 2,
    math: `${EQ_U}; &emsp; ${T_('hs', EQ_D)}`,
    text: 'Two segments attract in a well of depth <i>ε</i>, and within <i>s</i><sub>1</sub> = 0.12<i>σ</i> of contact they repel by a step of 3<i>ε</i> [@gs2001, Eq. 1, p. 1245]. The step is part of the model, not a rough drawing: it stands for soft repulsion, since molecules meet at <i>σ</i> only when they collide infinitely slowly [@gs2001, p. 1245]. The hard-sphere term replaces it by a sphere of diameter <i>d</i>, smaller the hotter the fluid [@gs2001, Eq. 3, p. 1245]. The well ends at <i>λσ</i>, but <i>λ</i> is given no value and is not a parameter [@gs2001, Eq. 1, p. 1245]. To fit the dispersion integrals, the authors assumed a Lennard-Jones potential instead [@gs2001, p. 1247].',
    symbols: [['<i>σ</i>', 'segment diameter'], ['<i>s</i><sub>1</sub>', 'width of the step, 0.12<i>σ</i>: it starts at 0.88<i>σ</i>'], ['<i>ε</i>', 'depth of the well, given as <i>ε</i>/<i>k</i> in K'], ['<i>d</i>', 'the temperature-dependent hard-sphere diameter']],
  }),
  callout({
    title: 'The Packing Fraction', panel: 3,
    math: EQ_ETA,
    text: 'The share of space the segments fill: the number density of molecules times the volume of their <i>m</i> hard spheres [@gs2001, Eq. 9, p. 1245], a reduced segment density; with the hard-sphere term alone the page takes <i>m</i> = 1, one sphere per molecule. It runs from 0 for an ideal gas to 0.74 for the closest packing of spheres [@gs2001, p. 1246]. Panel 3 uses it as its axis, so molecules of any size can be compared.',
    symbols: [['<i>ρ</i>', 'number density of molecules'], ['<i>d</i>', 'the hard-sphere diameter at <i>T</i>']],
  }),
  callout({
    title: 'Hard Chains', panel: 3,
    math: `<i>ã</i><sup>hc</sup> = ${T_('hs', '<i>m ã</i><sup>hs</sup>')} ${T_('chain', '− (<i>m</i> − 1) ln <i>g</i><sup>hs</sup>(<i>d</i>)')}`,
    text: '<i>m</i> hard spheres per molecule, minus what the bonds between them take away: one bond fewer than segments, each weighted by the contact value of the hard-sphere pair correlation [@gs2001, Eq. A.4, p. 1256]. <i>m</i> is a fitted number, not a count of atoms, and need not be whole.',
    symbols: [['<i>ã</i><sup>hs</sup>', 'hard-sphere Helmholtz energy per segment [@gs2001, Eq. A.6, p. 1256]'], ['<i>g</i><sup>hs</sup>(<i>d</i>)', 'pair correlation of the hard spheres at contact [@gs2001, Eq. A.7, p. 1256]']],
  }),
  callout({
    title: 'Dispersion', panel: 3,
    math: `${T_('disp', '<i>ã</i><sup>disp</sup>')} = −2π<i>ρ</i> <i>I</i><sub>1</sub> <i>m</i>²${frac('<i>ε</i>', '<i>kT</i>')}<i>σ</i>³ − π<i>ρ</i> <i>m</i> <i>C</i><sub>1</sub> <i>I</i><sub>2</sub> <i>m</i>²${frac('<i>ε</i>²', '(<i>kT</i>)²')}<i>σ</i>³`,
    text: 'Second-order perturbation theory around the hard chain. The two integrals <i>I</i><sub>1</sub>, <i>I</i><sub>2</sub> are power series in the packing fraction with universal constants, adjusted to real substances [@gs2001, Eq. A.10, p. 1256; Table 1, p. 1247]. It is the only attraction in PC-SAFT itself, and the term that makes a liquid.',
    symbols: [['<i>ρ</i>', 'number density of molecules'], ['<i>I</i><sub>1</sub>, <i>I</i><sub>2</sub>', 'the integrals [@gs2001, Eqs. A.16 and A.17, p. 1257]'], ['<i>C</i><sub>1</sub>', 'compressibility of the hard chain [@gs2001, Eq. A.11, p. 1257]']],
  }),
  callout({
    title: 'Association', panel: 3,
    math: `${T_('assoc', '<i>ã</i><sup>assoc</sup>')} = ${sum('A', '')} (ln <i>X</i><sup>A</sup> − ${frac('<i>X</i><sup>A</sup>', '2')}) + ${frac('<i>M</i>', '2')}, &emsp; <i>X</i><sup>A</sup> = [1 + <i>ρ</i> ${sum('B', '')} <i>X</i><sup>B</sup> Δ<sup>AB</sup>]<sup>−1</sup>, &emsp; Δ<sup>AB</sup> = <i>σ</i>³ <i>g</i><sup>hs</sup>(<i>d</i>) <i>κ</i><sup>AB</sup> [exp(<i>ε</i><sup>AB</sup>/<i>kT</i>) − 1]`,
    text: 'Wertheim\'s theory for sites that bond one to one, in the form of SAFT [@chapman, Eqs. 2, 3 and 6, pp. 32–33], with <i>σ</i>³ in place of <i>d</i>³ as in PC-SAFT. Methanol and water get one donor and one acceptor, the 2B scheme [@gs2002, p. 5511]. <i>X</i> is the share of sites not bonded.',
    symbols: [['<i>M</i>', 'sites per molecule, here 2'], ['<i>κ</i><sup>AB</sup>, <i>ε</i><sup>AB</sup>', 'volume and energy of one bond']],
  }),
  callout({
    title: 'The Quadrupole', panel: 3,
    math: `${T_('quad', '<i>ã</i><sup>QQ</sup>')} = ${frac('<i>ã</i><sub>2</sub>', '1 − <i>ã</i><sub>3</sub>/<i>ã</i><sub>2</sub>')}, &emsp; <i>Q</i>*² = ${frac('<i>Q</i>²', '<i>m ε σ</i>⁵')}`,
    text: 'A third-order perturbation theory summed by a Padé approximation; <i>ã</i><sub>2</sub> and <i>ã</i><sub>3</sub> carry the reduced moment to the fourth and sixth power, with integrals fitted to simulations of two-centre Lennard-Jones molecules [@gross2005, Eqs. 8–10, p. 2559; Table 2, p. 2561; Eq. A14, p. 2568]. <i>Q</i> is not fitted: CO₂ and N₂ keep their measured moments.',
    symbols: [['<i>Q</i>', 'quadrupole moment, in DÅ'], ['<i>ã</i><sub>2</sub>, <i>ã</i><sub>3</sub>', 'second- and third-order terms']],
  }),
  callout({
    title: 'The Dipole', panel: 3,
    math: `${T_('dip', '<i>ã</i><sup>DD</sup>')} = ${frac('<i>ã</i><sub>2</sub>', '1 − <i>ã</i><sub>3</sub>/<i>ã</i><sub>2</sub>')}, &emsp; <i>μ</i>*² = ${frac('<i>μ</i>²', '<i>m ε σ</i>³')}`,
    text: 'The same form as the quadrupole, with <i>ã</i><sub>2</sub> carrying the reduced moment to the fourth and <i>ã</i><sub>3</sub> to the sixth power, and integrals fitted to simulations of two-centre Lennard-Jones molecules with a point dipole [@gv2006, Eqs. 7–11 and Table 1, p. 1196]. The dipole stretches over two segments at most, so <i>m</i> is capped at 2 inside this term [@gv2006, Eqs. 15 and 16, p. 1196]. <i>μ</i> is taken from the literature, not fitted [@gv2006, Table 2, p. 1200].',
    symbols: [['<i>μ</i>', 'dipole moment, in D'], ['<i>ã</i><sub>2</sub>, <i>ã</i><sub>3</sub>', 'second- and third-order terms']],
  }),
  callout({
    title: 'Pressure and Coexistence', panel: 4,
    math: `${EQ_Z}, &emsp; ${EQ_P}; &emsp; ${EQ_COEX}, &emsp; ln <i>φ</i> = <i>ã</i><sup>res</sup> + <i>Z</i> − 1 − ln <i>Z</i>`,
    text: 'Pressure is the slope of the Helmholtz energy over density [@gs2001, Eqs. A.22 and A.23, p. 1257]. Vapour and liquid coexist where both have the same pressure and the same fugacity [@gs2001, Eqs. A.32 and A.33, p. 1258]. The critical point is where the isotherm\'s loop has shrunk to a point of zero slope.',
    symbols: [['<i>Z</i>', 'compressibility factor'], ['<i>φ</i>', 'fugacity coefficient']],
  }),
  READING(4),
  ...VALUE_BOXES,
];

const GENERAL = `<h2>What This Page Shows</h2>
  <p>PC-SAFT describes a molecule as a chain of spheres and adds up what those spheres do to each other: they cannot overlap, they are bonded, they attract, and some form hydrogen bonds or carry a quadrupole. Each of these is one term of the Helmholtz energy [@gs2001], and every property follows from their sum. This page adds the terms one at a time.</p>
  <p>Panel 1 is the molecule as the model sees it. Panel 2 is the potential between two segments and the diameter the hard-sphere term uses. Panel 3 draws every term over density, the newest one thick. Panel 4 is what the model then predicts: the phase envelope, or one isotherm, with the step before as a dashed line.</p>
  <h2>Using the Plots</h2>
  <p>Switch the terms on and off, change the molecule and the temperature on the left; a term takes what it needs along, and the i beside it says what it does. Drag the green line of the envelope to change the temperature. A case only sets values; hover it for what it shows. The Pure Substances page uses the same model with published parameters.</p>`;

/** What each term does, for its "i": the parameters it uses and what it needs. */
const TERM_INFO = {
  hs: ['Hard Spheres, <i>d</i>(<i>T</i>)', 'Repulsion. The repulsion of <i>u</i>(<i>r</i>) is soft, a hard core with a soft shell; the model replaces it by a hard sphere of diameter <i>d</i>(<i>T</i>), smaller the hotter. Hard spheres cannot overlap: the pressure climbs steeply as they fill space. On its own a molecule is one sphere; the number of segments <i>m</i> comes with the chain.', 'uses <i>σ</i>, and <i>ε</i>/<i>k</i> through <i>d</i>(<i>T</i>)'],
  chain: ['Chain', 'The <i>m</i> segments bonded into one molecule. A chain has fewer free particles than loose spheres, so the pressure is lower.', 'uses <i>m</i> and <i>d</i>(<i>T</i>)'],
  disp: ['Dispersion', 'Attraction between segments, a well of depth <i>ε</i>, as a perturbation around the hard chain. The term that makes a liquid.', 'uses <i>m</i>, <i>σ</i>, <i>ε</i>/<i>k</i>'],
  assoc: ['Association', 'Hydrogen bonds between a donor and an acceptor site on each molecule (2B). A bond forms only where two sites meet, so its share depends on density and temperature.', 'uses <i>κ</i><sup>AB</sup>, <i>ε</i><sup>AB</sup>/<i>k</i>'],
  quad: ['Quadrupole', 'The electrostatic attraction between molecules with a quadrupole moment, such as CO₂ and N₂. <i>Q</i> is measured, not fitted.', 'uses |<i>Q</i>|'],
  dip: ['Dipole', 'The electrostatic attraction between molecules with a dipole moment, such as acetone or dimethyl ether. <i>μ</i> is taken from the literature, not fitted.', 'uses <i>μ</i>'],
};
/** The name on a switch where it says more than the term's name: the hard sphere stands in for a soft repulsion. */
const SWITCH_NAME = { hs: 'hard sphere, <i>d</i>(<i>T</i>)' };
const NEEDED_BY = Object.fromEntries(TERMS.map(t => [t, TERMS.filter(u => NEEDS[u].includes(t))]));
const names = ts => ts.map(t => TERM_NAME[t]).join(', ');
function termTip(t) {
  const [title, what, uses] = TERM_INFO[t];
  const needs = NEEDS[t].length ? `Needs ${names(NEEDS[t])}: switched on with it.` : 'Needs nothing below it.';
  const by = NEEDED_BY[t].length ? ` Switched off, it takes ${names(NEEDED_BY[t])} with it.` : '';
  return `<div class="tip-title">${title}</div><p>${what}</p><p class="tip-hint">${uses}. ${needs}${by}</p>`;
}
const MODEL_TIP = `<div class="tip-title">The Model, Term by Term</div><p>The residual Helmholtz energy is a sum of terms, one for each thing the segments do. With all off, the fluid is an ideal gas. Each term builds on the ones above it: hard spheres, then the chain, then dispersion (PC-SAFT itself), and on top of that hydrogen bonds, a quadrupole or a dipole. Each term keeps its colour on the whole page.</p><p class="tip-hint">Panel 3 draws every term that is on; panel 4 dashes the model without the newest one.</p>`;

/* ---------------------------------------------------------------------------
   Engine
   --------------------------------------------------------------------------- */
const state = { idx: 0, s: null };
const cache = new Map();
let S = null;
function compute() { S = solve(state.s, cache); }

/* ---------------------------------------------------------------------------
   Drawing
   --------------------------------------------------------------------------- */
const termLegend = (terms, what) => [
  // the names themselves in the colours of their lines
  ...TERMS.filter(t => terms[t]).map(t => [TERM_NAME[t], TERM_COLOR[t], 'label']),
  TERMS.some(t => terms[t]) ? [what === 'Z' ? '<i>Z</i>, dashed' : 'total, dashed', TOTAL, 'label'] : [what === 'Z' ? 'ideal gas: <i>Z</i> = 1' : 'ideal gas: <i>ã</i> = 0', TOTAL, 'label'],
  S.sat && ['coexisting at <i>T</i>', NOW, 'label'],
];
function drawPanels() {
  const st = state.s, sc = SC(), T = S.terms, tu = controls.unit('T'), eq = t => eqNumber(EQUATIONS, t);
  // what panel 1 draws at a place the model does not define
  const placed = [T.assoc && S.sub.kappa > 0 && 'association sites', T.quad && S.sub.Q > 0 && 'quadrupole charges', T.dip && S.sub.mu > 0 && 'dipole charges'].filter(Boolean);
  drawMolecule($('cMol'), S.sub, S.terms, sc, st.T);
  $('subMol').innerHTML = `${modelName(T)}: ${!T.hs ? 'point particles without volume or interaction; the circle only marks the position of a molecule' : !T.chain ? 'one hard sphere per molecule (<i>m</i> = 1) with the effective diameter <i>d</i>(<i>T</i>), dashed green, inside the segment diameter <i>σ</i>' : 'a chain of <i>m</i> tangent spherical segments of diameter <i>σ</i> at a fixed scale; the fractional part of <i>m</i> is the paler last segment'}.${T.disp ? ' The halo is the range of the dispersion attraction, to <i>λσ</i> as in panel 2.' : ''}${placed.length ? ` The positions of the ${placed.join(', ')} are illustrative: the model assigns them none.` : ''}`;
  legend($('legMol'), [
    T.hs && ['segment', C['ink-500'], 'dot'], T.hs && ['<i>d</i>(<i>T</i>)', NOW, 'dashed'],
    S.terms.disp && ['dispersion', TERM_COLOR.disp, 'dashed'],
    S.terms.assoc && S.sub.kappa > 0 && ['donor site', TERM_COLOR.assoc, 'dot'], S.terms.assoc && S.sub.kappa > 0 && ['acceptor site', TERM_COLOR.assoc, 'ring'],
    S.terms.quad && S.sub.Q > 0 && ['quadrupole', TERM_COLOR.quad, 'dot'],
    S.terms.dip && S.sub.mu > 0 && ['dipole', TERM_COLOR.dip, ''],
  ]);

  if (!S.terms.hs) {
    // the ideal gas: no potential to draw, in either view
    drawNoPotential($('cPot'), S.sub, sc);
    $('subPot').innerHTML = 'Ideal gas: <i>u</i>(<i>r</i>) = 0 at every distance. There is no segment diameter and no <i>d</i>(<i>T</i>) until the hard-sphere term is on.';
    legend($('legPot'), [['<i>u</i>(<i>r</i>) = 0', TOTAL, '']]);
  } else if (st.view2 === 'd') {
    drawDiameter($('cPot'), S.sub, st.T, sc, tu);
    $('subPot').innerHTML = `The integrand of the effective hard-sphere diameter at ${tStr(st.T)}, <i>d</i>(<i>T</i>) = ∫<sub>0</sub><sup><i>σ</i></sup> [1 − exp(−<i>u</i>(<i>r</i>)/<i>kT</i>)] d<i>r</i>. It is 1 in the hard core (<i>r</i> &lt; 0.88<i>σ</i>), 1 − exp(−3<i>ε</i>/<i>kT</i>) on the step and 0 from <i>σ</i> on, so the shaded area is ${EQ_D} (Eq. ${eq('The Segment and Its Diameter')}). Dashed: the integrand at <i>T</i>/2 and 2<i>T</i>.`;
    legend($('legPot'), [['at <i>T</i>', TOTAL, ''], ['at <i>T</i>/2 and 2<i>T</i>', C['ink-300'], 'dashed'], ['<i>d</i>(<i>T</i>)', NOW, 'dashed']]);
  } else {
    const stage = st.view2, at = { lj: 1, eq1: 2, u: 3 }[stage] ?? 3, D = S.terms.disp, eq1 = eq('The Segment and Its Diameter');
    drawPotential($('cPot'), S.sub, st.T, S.terms, sc, stage);
    const step = [
      `Step 1, the Lennard-Jones potential with the same <i>σ</i> and <i>ε</i>: <i>u</i>(<i>r</i>) = 4<i>ε</i> [(<i>σ</i>/<i>r</i>)¹² − (<i>σ</i>/<i>r</i>)⁶]. It is zero at <i>r</i> = <i>σ</i> and has its minimum, −<i>ε</i>, at <i>r</i> = 2<sup>1/6</sup><i>σ</i> ≈ 1.12<i>σ</i>. The dispersion integrals of PC-SAFT were fitted with this form; the equation of state itself starts from <i>u</i>(<i>r</i>) of step 2.${D ? ' Shaded blue: the attractive range, <i>u</i> &lt; 0 for <i>r</i> &gt; <i>σ</i>.' : ''}`,
      `Step 2, the modified square-well potential of a segment (Eq. ${eq1}): ${inline(EQ_U)}, with <i>s</i><sub>1</sub> = 0.12<i>σ</i>. A hard core to 0.88<i>σ</i> and a repulsive step of 3<i>ε</i> (the soft shell) to <i>σ</i>.${D ? ' The well of depth <i>ε</i> runs to <i>λσ</i>; PC-SAFT assigns <i>λ</i> no value, and the well is drawn to 1.5<i>σ</i>.' : ' The dispersion term is off, so no well is drawn.'}`,
      `Step 3, the reference fluid of PCP-SAFT at ${tStr(st.T)}: the hard core and the soft shell of <i>u</i>(<i>r</i>) are replaced by one hard sphere with the effective diameter ${EQ_D} (Eq. ${eq1}), the green line; 0.88<i>σ</i> &lt; <i>d</i>(<i>T</i>) &lt; <i>σ</i>, and <i>d</i> decreases with <i>T</i>.${D ? ' Shaded blue: the attractive well, treated as a perturbation of this reference, to <i>λσ</i>.' : ' The dispersion term is off, so no well is drawn; <i>ε</i> enters only through <i>d</i>(<i>T</i>).'}`,
    ][at - 1];
    $('subPot').innerHTML = step;
    legend($('legPot'), [
      ['Lennard-Jones', at === 1 ? POT_LINE.now : POT_LINE.before, at === 1 ? '' : 'dashed'],
      at >= 2 && ['<i>u</i>(<i>r</i>)', at === 2 ? POT_LINE.now : POT_LINE.before, ''],
      D && at >= 2 && ['<i>λσ</i>', TERM_COLOR.disp, 'dashed'],
      at >= 3 && ['<i>d</i>(<i>T</i>)', NOW, ''],
    ]);
  }

  const marks = S.sat ? [S.sat.etaV, S.sat.etaL] : [];
  drawTerms($('cTerms'), S.con, S.terms, st.view3, st.add3, S.newest, marks, sc);
  const what = st.view3 === 'Z'
    ? `The contributions to the compressibility factor, ${EQ_Z} = <i>p</i>/(<i>ρkT</i>) (Eq. ${eq('Pressure and Coexistence')})`
    : `The terms of the residual Helmholtz energy <i>ã</i><sup>res</sup> (Eq. ${eq('The Residual Helmholtz Energy')}), in units of <i>kT</i> per molecule`;
  const how = st.add3 === 'sum' ? 'Cumulative, in the order of the list on the left: each band is the contribution of one term, the uppermost line the total.'
    : st.view3 === 'Z' ? 'Each line is 1, the ideal gas, plus the contribution of one term; dashed, <i>Z</i> with all terms.' : 'Each line is one term; dashed, their sum.';
  $('subTerms').innerHTML = `${what}, at ${tStr(st.T)}. ${how} The axis is the packing fraction ${EQ_ETA} (Eq. ${eq('The Packing Fraction')}), from 0, the ideal gas, to 0.74, the closest packing of equal spheres.${S.con.off.some(Boolean) ? ' Hatched: at this temperature the fitted integral of the polar term is negative and its Padé approximant passes through a pole; the term is outside its range of validity there.' : ''}`;
  legend($('legTerms'), termLegend(S.terms, st.view3));

  const before = S.newest === 'hs' ? 'ideal gas' : `without ${S.without.map(t => TERM_NAME[t]).join(' and ')}`;
  P4 = null;
  if (st.view4 === 'isotherm') {
    drawIsotherm($('cPhase'), { iso: S.iso, ghost: S.ghostIso, env: S.env, state: S.state, pBar: st.p, pr: isoRange(S.iso, S.env, st.p), label: !S.env ? 'gas at every density' : st.T > S.env.crit.T ? 'above the critical point: one phase' : '' }, sc);
    $('subPhase').innerHTML = `The isotherm ${EQ_P} over density at ${tStr(st.T)} (Eq. ${eq('Pressure and Coexistence')}). Below <i>T</i><sub>c</sub> the equation of state has a van der Waals loop, dashed; at equilibrium the fluid splits along the green tie line at <i>p</i><sup>sat</sup>, where ${EQ_COEX}, and the two coexisting densities are dropped to the axis. Shaded: the two-phase region at all temperatures, with its critical point. Ring: the stable state at ${pStr(st.p)}.`;
    legend($('legPhase'), [['model', TOTAL, ''], S.ghostIso && [before, C['ink-300'], 'dashed'], S.sat && ['coexistence', NOW, ''], S.state && ['state', STATE, 'ring']]);
  } else {
    const Ts = [S.env, S.ghost].filter(Boolean).map(e => e.crit.T), top = Math.max(st.T, ...Ts, 100) * 1.18;
    // from where the lowest curve starts, so every curve runs into the frame
    const Tr = [Math.min(st.T * 0.95, ...[S.env, S.ghost].filter(Boolean).map(e => e.pts[0].T)), top];
    P4 = drawEnvelope($('cPhase'), { env: S.env, ghost: S.ghost, T: st.T, sat: S.sat, state: S.state, Tr, tu }, sc);
    $('subPhase').innerHTML = S.env ? `The phase envelope: the coexisting vapour and liquid densities <i>ρ</i><sup>V</sup>(<i>T</i>) and <i>ρ</i><sup>L</sup>(<i>T</i>), from ${EQ_COEX} (Eq. ${eq('Pressure and Coexistence')}), which meet at the critical point; shaded, the two-phase region. Green line: <i>T</i>, which can be dragged; a click on the critical point sets <i>T</i> = <i>T</i><sub>c</sub>. Ring: the stable state at ${pStr(st.p)}.` : 'No vapour-liquid coexistence is found with these terms and parameters. Green line: <i>T</i>, which can be dragged.';
    legend($('legPhase'), [S.env && ['model', TOTAL, ''], S.ghost && [before, C['ink-300'], 'dashed'], ['<i>T</i>', NOW, 'dashed'], S.state && ['state', STATE, 'ring']]);
  }
}

function drawTable() {
  const st = state.s, s = S.sat;
  const eq = t => eqNumber(EQUATIONS, t);
  const siteRow = S.terms.assoc && S.sub.kappa > 0 && s ? tipRow('free sites, L / V', `${(100 * S.X.L).toFixed(0)} % / ${(100 * S.X.V).toFixed(0)} %`, 'Share of the sites not hydrogen-bonded, in the coexisting liquid and vapour: <i>X</i><sup>A</sup>.', 'Association', eq) : '';
  $('readout').innerHTML = valueRows({ title: `model: ${modelName(S.terms)}`, E: S.env, boil: S.boil, sat: s, state: S.state, dhvap: S.dhvap, B: S.B, T: st.T, p: st.p, tu: controls.unit('T'), pu: controls.unit('p'), eq, coex: 'Pressure and Coexistence', siteRow });
  $('sideNote').innerHTML = 'All values are the model\'s, for the parameters on the left; hover a row for what it is and the equation behind it. The model knows no solid: below the triple point its liquid is still a liquid. Click the unit of <i>T</i> or <i>p</i> for another.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); free(); draw(); page.markChanged(); }
/** The share of sites not bonded in the coexisting phases, for the table. */
function free() {
  const s = S.sat;
  S.X = s ? { V: helmholtz(S.sub, state.s.T, s.rhoV, S.terms).X, L: helmholtz(S.sub, state.s.T, s.rhoL, S.terms).X } : null;
}

/* ---------------------------------------------------------------------------
   Controls
   --------------------------------------------------------------------------- */
const caseS = () => CASES[state.idx].s;
const BIND = {
  m: { label: T_('chain', '<i>m</i>, segments'), unit: '', ...lin(0.8, 6, 0.01, 3), info: PARAM_INFO.m, def: 1.5 },
  sigma: { label: '<i>σ</i>', unit: 'Å', ...lin(2.5, 4.5, 0.01, 3), info: PARAM_INFO.sigma, def: 3.5 },
  eps: { label: T_('disp', '<i>ε</i>/<i>k</i>'), unit: 'K', ...lin(50, 500, 1, 1), info: PARAM_INFO.eps, def: 200 },
  kappa: { label: T_('assoc', '<i>κ</i><sup>AB</sup>'), unit: '', ...lin(0, 0.1, 0.001, 4), info: PARAM_INFO.kappa, def: 0.035 },
  epsAB: { label: T_('assoc', '<i>ε</i><sup>AB</sup>/<i>k</i>'), unit: 'K', ...lin(0, 4000, 10, 0), info: PARAM_INFO.epsAB, def: 2500 },
  Q: { label: T_('quad', '|<i>Q</i>|'), unit: 'DÅ', ...lin(0, 8, 0.01, 2), info: PARAM_INFO.Q, def: 0 },
  mu: { label: T_('dip', '<i>μ</i>'), unit: 'D', ...lin(0, 4, 0.01, 2), info: PARAM_INFO.mu, def: 0 },
  T: { label: '<i>T</i>', unit: 'K', units: T_UNITS, unitStart: 1, ...lin(40, 1500, 1, 0), def: 300 },
  p: { label: '<i>p</i>', unit: 'bar', units: P_UNITS, ...log(0.001, 10000, 3), lo: 0.001, hi: 10000, def: 1 },
};
const controls = valueControls({
  bindOf: key => {
    const b = BIND[key];
    const st = () => state.s, off = () => (key === 'kappa' || key === 'epsAB' ? !st().assoc : key === 'Q' ? !st().quad : key === 'mu' ? !st().dip : key === 'm' ? !st().chain : key === 'T' || key === 'p' ? false : !st().hs);   // m only with the chain: before it one sphere
    return { ...b, get: () => state.s[key], set: v => { state.s[key] = clamp(v, b.lo ?? b.min, b.hi ?? b.max); }, caseV: () => caseS()[key], off, redraw: 'update' };
  },
  update, draw, onUnit: () => draw(),
  after: () => { if (!state.s) return; markTerms(); setSeg($('view2'), state.s.view2); setSeg($('view3'), state.s.view3); setSeg($('add3'), state.s.add3); setSeg($('view4'), state.s.view4); },
});
const sums = foldingGroups(() => ({
  model: modelName(S.terms),
  molecule: `<i>m</i> ${state.s.m.toFixed(2)} · <i>σ</i> ${state.s.sigma.toFixed(2)} Å · <i>ε</i>/<i>k</i> ${state.s.eps.toFixed(0)} K`,
  state: `${tStr(state.s.T)}, ${pStr(state.s.p)}`,
}));

/* the terms: one switch each, with its colour and an "i" */
$('termList').innerHTML = TERMS.map(t => `<label class="term-row" data-t="${t}"><span class="switch"><input type="checkbox" data-t="${t}"><span></span></span><span class="term-name" style="color: ${TERM_COLOR[t]}">${SWITCH_NAME[t] ?? TERM_NAME[t]}</span><button type="button" class="term-i" data-tip="${t}" aria-label="about ${TERM_NAME[t]}">i</button></label>`).join('');
function markTerms() {
  for (const row of $('termList').children) { const on = !!state.s[row.dataset.t]; row.classList.toggle('on', on); row.querySelector('input').checked = on; }
}
$('termList').addEventListener('change', e => { const t = e.target.dataset.t; if (t) { switchTerm(state.s, t, e.target.checked); update(); } });
$('termList').addEventListener('click', e => { if (e.target.closest('.term-i')) e.preventDefault(); });   // the "i" informs, it does not switch
const tipOn = (el, html) => {
  el.addEventListener('mouseenter', e => tooltip.show(html(), e.clientX, e.clientY));
  el.addEventListener('mousemove', e => tooltip.show(html(), e.clientX, e.clientY));
  el.addEventListener('mouseleave', () => tooltip.hide());
};
for (const b of $('termList').querySelectorAll('.term-i')) tipOn(b, () => termTip(b.dataset.tip));
tipOn($('modelInfo'), () => MODEL_TIP);
segClick('view2', v => { state.s.view2 = v; draw(); });
segClick('view3', v => { state.s.view3 = v; draw(); });
segClick('add3', v => { state.s.add3 = v; draw(); });
segClick('view4', v => { state.s.view4 = v; draw(); });

function renderRail() {
  if (page.panels.left || !state.s) { $('rail').innerHTML = ''; return; }
  const changed = $('caseSelect').classList.contains('changed');
  $('rail').innerHTML = [
    rail.btn('open', '▶', 'Open the settings', { text: true }), rail.rule,
    rail.fly('case', rail.btn('caseFly', String(state.idx + 1), 'Case', { text: true, on: true }),
      `<div class="fly-title">Case</div>${CASES.map((c, i) => rail.item('case', i, `${i + 1} · ${c.title}`, i === state.idx)).join('')}`),
    rail.btn('reset', '↺', changed ? 'Reset to the case' : 'Nothing changed from the case', { disabled: !changed }), rail.rule,
    rail.fly('term', rail.btn('termFly', String(TERMS.filter(t => state.s[t]).length), 'Terms on', { text: true }),
      `<div class="fly-title">Terms</div>${TERMS.map(t => rail.item('term', t, `${state.s[t] ? '✓' : '·'} ${TERM_NAME[t]}`, state.s[t])).join('')}`),
  ].join('');
}
function onRail(r, b) { if (r === 'term') { const t = b.dataset.v; switchTerm(state.s, t, !state.s[t]); update(); } }

function apply() { compute(); free(); }

/* panel 4, envelope: drag the green line to change T */
let P4 = null;
const onCrit = (P, e) => { if (!P?.crit) return false; const { x, y } = localIn($('cPhase'), e); return Math.hypot(x - P.crit.x, y - P.crit.y) < 10; };
dragRuler($('cPhase'), {
  axis: 'y', plotOf: () => P4, rulerXs: () => (P4 ? [P4.Y(state.s.T)] : []),
  // the critical point: a click sets T there
  hover: e => onCrit(P4, e), down: e => { if (!onCrit(P4, e)) return false; state.s.T = P4.crit.T; update(); return true; },
  onDrag: y => {
    const { inner } = P4, frac = (inner.b - clamp(y, inner.t, inner.b)) / (inner.b - inner.t), [lo, hi] = P4.yRange;
    const b = BIND.T; state.s.T = clamp(Math.round(lo + frac * (hi - lo)), b.min, b.max); update();
  },
});
const page = casePage({
  state, cases: CASES, displayOnly: DISPLAY_ONLY, apply, draw, renderRail, onRail,
  general: GENERAL, equations: EQUATIONS, sources: SOURCES,
});
controls.fill(document);
rowTips($('readout'));
page.start();
