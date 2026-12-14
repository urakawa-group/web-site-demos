/**
 * PC-SAFT · Building the Model: the equation of state put together one term at
 * a time, from the ideal gas to hard spheres, chains, dispersion, hydrogen
 * bonds and a quadrupole, with what each term does to the molecule, to the
 * pair potential, to the Helmholtz energy and to the phase envelope. See the
 * comment block in index.html.
 */
import { initShell } from '../../../../assets/shell.js';
import { C, CHART } from '../../../../assets/tokens.js';
import { callout, frac, sum, integral, eqNumber, eqLine } from '../../../../assets/formulas.js';
import { legend } from '../../../../assets/plot.js';
import { valueControls, rowTips, foldingGroups, setSeg, rail, layout, casePage, segClick, SC, $, lin, clamp, tooltip, dragRuler, localIn, log } from '../../../../assets/workbench.js';
import { TERMS, TERM_NAME, NEEDS, switchTerm, modelName, molL, bar } from '../fluid.js';
import { SOURCES } from '../parameters.js';
import { drawMolecule, SITE_LIKE, drawPotential, POT_LINE, drawNoPotential, drawDiameter, drawTerms, drawEnvelope, drawIsotherm, isoRange, TERM_COLOR, TOTAL, NOW, STATE } from '../draw.js';
import { helmholtz, SCHEMES, sitesOf, schemeName } from '../pcsaft.js';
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
const EQ_DINT = `<i>d</i>(<i>T</i>) = ${integral('0', '<i>σ</i>')} [1 − exp(−<i>u</i>(<i>r</i>)/<i>kT</i>)] d<i>r</i>`;
const EQ_LJ = '<i>u</i><sub>LJ</sub>(<i>r</i>) = 4<i>ε</i> [(<i>σ</i>/<i>r</i>)¹² − (<i>σ</i>/<i>r</i>)⁶]';
const EQ_ARES = `<i>ã</i><sup>res</sup> = ${T_('hs', '<i>m ã</i><sup>hs</sup>')} + ${T_('chain', '<i>ã</i><sup>chain</sup>')} + ${T_('disp', '<i>ã</i><sup>disp</sup>')} + ${T_('assoc', '<i>ã</i><sup>assoc</sup>')} + ${T_('quad', '<i>ã</i><sup>QQ</sup>')} + ${T_('dip', '<i>ã</i><sup>DD</sup>')}`;
/* the titles of the boxes the subtitles link to */
const BOX_SEG = 'The Segment and Its Diameter', BOX_LJ = 'The Lennard-Jones Potential', BOX_RES = 'The Residual Helmholtz Energy', BOX_COEX = 'Pressure and Coexistence';
const EQUATIONS = [
  callout({
    title: 'The Residual Helmholtz Energy', panel: 3,
    math: EQ_ARES,
    text: 'Everything the ideal gas does not describe, in units of <i>kT</i> per molecule, as a sum of terms that each stand for one kind of interaction. PC-SAFT has the hard chain and dispersion [@gs2001, Eq. A.3, p. 1256]; hydrogen bonds [@gs2002], the quadrupole [@gross2005, Eq. A4, p. 2567] and the dipole [@gv2006, Eq. 4, p. 1195] are added to it. Each term has its colour, here and in every panel.',
    symbols: [['<i>ã</i>', 'Helmholtz energy over <i>NkT</i>'], [`${T_('hs', '<i>m ã</i><sup>hs</sup>')} + ${T_('chain', '<i>ã</i><sup>chain</sup>')}`, 'the hard chain <i>ã</i><sup>hc</sup> [@gs2001, Eq. A.4, p. 1256]']],
  }),
  callout({
    title: 'The Segment and Its Diameter', panel: 2,
    math: [EQ_U, `${T_('hs', EQ_DINT)}, &emsp; ${T_('hs', EQ_D)}`],
    text: 'Two segments attract in a well of depth <i>ε</i>, and within <i>s</i><sub>1</sub> = 0.12<i>σ</i> of contact they repel by a step of 3<i>ε</i> [@gs2001, Eq. 1, p. 1245]. The step is part of the model, not a rough drawing: it stands for soft repulsion, since molecules meet at <i>σ</i> only when they collide infinitely slowly [@gs2001, p. 1245]. The hard-sphere term replaces it by a sphere of diameter <i>d</i>, the integral of 1 − exp(−<i>u</i>/<i>kT</i>) up to <i>σ</i> [@gs2001, Eq. 2, p. 1245], smaller the hotter the fluid [@gs2001, Eq. 3, p. 1245]. The well ends at <i>λσ</i>, but <i>λ</i> is given no value and is not a parameter [@gs2001, Eq. 1, p. 1245]. To fit the dispersion integrals, the authors assumed a Lennard-Jones potential instead [@gs2001, p. 1247].',
    symbols: [['<i>σ</i>', 'segment diameter'], ['<i>s</i><sub>1</sub>', 'width of the step, 0.12<i>σ</i>: it starts at 0.88<i>σ</i>'], ['<i>ε</i>', 'depth of the well, given as <i>ε</i>/<i>k</i> in K'], ['<i>d</i>', 'the temperature-dependent hard-sphere diameter']],
    }),
    callout({
      title: 'The Lennard-Jones Potential', panel: 2,
      math: EQ_LJ,
      text: 'The potential assumed when the dispersion integrals of PC-SAFT were fitted [@gs2001, p. 1247], with the <i>σ</i> and <i>ε</i> of the segment. It is zero at <i>r</i> = <i>σ</i> and has its minimum, −<i>ε</i>, at <i>r</i> = 2<sup>1/6</sup><i>σ</i> ≈ 1.12<i>σ</i>. Panel 2 draws it as step 1, for comparison with <i>u</i>(<i>r</i>).',
      symbols: [['<i>σ</i>, <i>ε</i>', 'segment diameter and depth of the well']],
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
    text: 'Wertheim\'s theory for sites that bond one to one, in the form of SAFT [@chapman, Eqs. 2, 3 and 6, pp. 32–33], with <i>σ</i>³ in place of <i>d</i>³ as in PC-SAFT. Which sites bond is the bonding type [@hr1990, Table VII, p. 2291]: a donor bonds with an acceptor only, and in the types named A every site bonds with its like. Methanol has one donor and one acceptor here, 2B [@gs2002, p. 5511]; water is also modelled with two of each, 4C. <i>X</i><sup>A</sup> is the fraction of sites A not bonded.',
    symbols: [['<i>M</i>', 'sites per molecule'], ['<i>κ</i><sup>AB</sup>, <i>ε</i><sup>AB</sup>', 'volume and energy of one bond']],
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
  assoc: ['Association', 'Hydrogen bonds between association sites: a donor bonds with an acceptor. The bonding type sets how many of each a molecule has. A bond forms only where two sites meet, so the term depends on density and temperature.', 'uses <i>κ</i><sup>AB</sup>, <i>ε</i><sup>AB</sup>/<i>k</i> and the sites'],
  quad: ['Quadrupole', 'The electrostatic attraction between molecules with a quadrupole moment, such as CO₂ and N₂. <i>Q</i> is measured, not fitted.', 'uses |<i>Q</i>|'],
  dip: ['Dipole', 'The electrostatic attraction between molecules with a dipole moment, such as acetone or dimethyl ether. <i>μ</i> is taken from the literature, not fitted.', 'uses <i>μ</i>'],
};
/** The name on a switch where it says more than the term's name: the hard sphere stands in for a soft repulsion. */
const SWITCH_NAME = { hs: 'hard sphere, <i>d</i>(<i>T</i>)' };
/** What a bonding type is, for the tooltip of its button. */
const schemeTitle = k => { const { d, a, s } = SCHEMES[k]; return s ? `${s} site${s > 1 ? 's' : ''}, each bonding with its like` : `${d} donor and ${a} acceptor site${a > 1 ? 's' : ''}`; };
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
  const st = state.s, sc = SC(), T = S.terms, tu = controls.unit('T'), eqOf = (title, math) => eqLine(EQUATIONS, title, math);
  const sites = sitesOf(S.sub), bonds = T.assoc && S.sub.kappa > 0;
  // sites and charges: panel 1 draws them at places the model does not define
  const placed = bonds || (T.quad && S.sub.Q > 0) || (T.dip && S.sub.mu > 0);
  drawMolecule($('cMol'), S.sub, S.terms, sc, st.T);
  $('subMol').innerHTML = !T.hs ? 'Ideal gas: point particles without volume or interaction.'
    : !T.chain ? 'One hard sphere per molecule. Dashed green: the effective diameter <i>d</i>(<i>T</i>), inside <i>σ</i>.'
    : `A chain of <i>m</i> tangent segments of diameter <i>σ</i>, to scale.${T.disp ? ' Halo: the range of dispersion, to <i>λσ</i>.' : ''}${placed ? ' Positions of sites and charges are illustrative.' : ''}`;
  legend($('legMol'), [
    T.hs && ['segment', C['ink-500'], 'dot'], T.hs && ['<i>d</i>(<i>T</i>)', NOW, 'dashed'],
    S.terms.disp && ['dispersion', TERM_COLOR.disp, 'dashed'],
    bonds && sites.d > 0 && ['donor site', TERM_COLOR.assoc, 'dot'], bonds && sites.a > 0 && ['acceptor site', TERM_COLOR.assoc, 'ring'], bonds && sites.s > 0 && ['site bonding its like', SITE_LIKE, 'dot'],
    S.terms.quad && S.sub.Q > 0 && ['quadrupole', TERM_COLOR.quad, 'dot'],
    S.terms.dip && S.sub.mu > 0 && ['dipole', TERM_COLOR.dip, ''],
  ]);

  if (!S.terms.hs) {
    // the ideal gas: no potential to draw, in either view
    drawNoPotential($('cPot'), S.sub, sc);
    $('subPot').innerHTML = 'Ideal gas: the molecules do not interact, so there is no pair potential.';
    legend($('legPot'), [['<i>u</i>(<i>r</i>) = 0', TOTAL, '']]);
  } else if (st.view2 === 'd') {
    drawDiameter($('cPot'), S.sub, st.T, sc, tu);
    $('subPot').innerHTML = `The integrand of <i>d</i>(<i>T</i>) at ${tStr(st.T)}; the shaded area is <i>d</i>(<i>T</i>). Dashed: the integrand at <i>T</i>/2 and 2<i>T</i>.${eqOf(BOX_SEG, EQ_DINT)}`;
    legend($('legPot'), [['at <i>T</i>', TOTAL, ''], ['at <i>T</i>/2 and 2<i>T</i>', C['ink-300'], 'dashed'], ['<i>d</i>(<i>T</i>)', NOW, 'dashed']]);
  } else {
    const stage = st.view2, at = { lj: 1, eq1: 2, u: 3 }[stage] ?? 3, D = S.terms.disp;
    drawPotential($('cPot'), S.sub, st.T, S.terms, sc, stage);
    const step = [
      `Step 1: the Lennard-Jones potential with the same <i>σ</i> and <i>ε</i>, the form used to fit the dispersion integrals.${D ? ' Blue: the attractive range.' : ''}${eqOf(BOX_LJ, EQ_LJ)}`,
      `Step 2: the modified square-well potential of a segment. A hard core to 0.88<i>σ</i>, a repulsive step of 3<i>ε</i> to <i>σ</i>${D ? ', a well of depth <i>ε</i> to <i>λσ</i>. PC-SAFT gives <i>λ</i> no value; drawn to 1.5<i>σ</i>.' : '.'}${eqOf(BOX_SEG, EQ_U)}`,
      `Step 3: PC-SAFT at ${tStr(st.T)}. Core and step become one hard sphere of diameter <i>d</i>(<i>T</i>), green.${D ? ' Blue: the well, treated as a perturbation.' : ' No well without dispersion.'}${eqOf(BOX_SEG, EQ_D)}`,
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
  const inZ = st.view3 === 'Z';
  const how = st.add3 === 'sum' ? 'Cumulative: each band is one term, the top line the total.' : inZ ? 'Each line: 1, the ideal gas, plus one term. Dashed: <i>Z</i>.' : 'One line per term. Dashed: their sum.';
  $('subTerms').innerHTML = `${inZ ? 'Contribution of each term to the compressibility factor' : 'The terms of the residual Helmholtz energy, in <i>kT</i> per molecule'}, at ${tStr(st.T)}. ${how}${S.con.off.some(Boolean) ? ' Hatched: the polar term is outside its valid range.' : ''}${inZ ? eqOf(BOX_COEX, EQ_Z) : eqOf(BOX_RES, EQ_ARES)}`;
  legend($('legTerms'), termLegend(S.terms, st.view3));

  const before = S.newest === 'hs' ? 'ideal gas' : `without ${S.without.map(t => TERM_NAME[t]).join(' and ')}`;
  P4 = null;
  if (st.view4 === 'isotherm') {
    drawIsotherm($('cPhase'), { iso: S.iso, ghost: S.ghostIso, env: S.env, state: S.state, pBar: st.p, pr: isoRange(S.iso, S.env, st.p), label: !S.env ? 'gas at every density' : st.T > S.env.crit.T ? 'above the critical point: one phase' : '' }, sc);
    $('subPhase').innerHTML = `Isotherm at ${tStr(st.T)}.${S.sat ? ' Dashed: the van der Waals loop. Green: the tie line at <i>p</i><sup>sat</sup> and the coexisting densities.' : ' One phase at every density.'}${S.env ? ' Shaded: the two-phase region.' : ''}${S.state ? ` Ring: the state at ${pStr(st.p)}.` : ''}${S.sat ? eqOf(BOX_COEX, EQ_COEX) : eqOf(BOX_COEX, EQ_P)}`;
    legend($('legPhase'), [['model', TOTAL, ''], S.ghostIso && [before, C['ink-300'], 'dashed'], S.sat && ['coexistence', NOW, ''], S.state && ['state', STATE, 'ring']]);
  } else {
    const Ts = [S.env, S.ghost].filter(Boolean).map(e => e.crit.T), top = Math.max(st.T, ...Ts, 100) * 1.18;
    // from where the lowest curve starts, so every curve runs into the frame
    const Tr = [Math.min(st.T * 0.95, ...[S.env, S.ghost].filter(Boolean).map(e => e.pts[0].T)), top];
    P4 = drawEnvelope($('cPhase'), { env: S.env, ghost: S.ghost, T: st.T, sat: S.sat, state: S.state, Tr, tu }, sc);
    $('subPhase').innerHTML = S.env ? `The coexisting vapour and liquid densities up to the critical point. Shaded: the two-phase region. Green: <i>T</i>, drag it.${S.state ? ` Ring: the state at ${pStr(st.p)}.` : ''}${eqOf(BOX_COEX, EQ_COEX)}` : 'No vapour-liquid coexistence with these terms and parameters. Green: <i>T</i>, drag it.';
    legend($('legPhase'), [S.env && ['model', TOTAL, ''], S.ghost && [before, C['ink-300'], 'dashed'], ['<i>T</i>', NOW, 'dashed'], S.state && ['state', STATE, 'ring']]);
  }
}

function drawTable() {
  const st = state.s, s = S.sat;
  const eq = t => eqNumber(EQUATIONS, t);
  const pct = (k, ph) => `${(100 * (k ? S.X[ph].Xs[k] : S.X[ph].X)).toFixed(0)} %`, sites = sitesOf(S.sub);
  const freeRow = (name, k) => tipRow(`free ${name}, L / V`, `${pct(k, 'L')} / ${pct(k, 'V')}`, `Fraction of the ${name} not hydrogen-bonded, in the coexisting liquid and vapour: <i>X</i><sup>A</sup>.`, 'Association', eq);
  // one row where every site has the same fraction (as many donors as acceptors, or one kind only), else one per kind
  const KINDS = [['d', 'donors'], ['a', 'acceptors'], ['s', 'like sites']].filter(([k]) => sites[k] > 0);
  const siteRow = !(S.terms.assoc && S.sub.kappa > 0 && s && S.X.L.Xs) ? '' : KINDS.length === 1 || (KINDS.length === 2 && sites.d === sites.a && !sites.s) ? freeRow('sites', null) : KINDS.map(([k, name]) => freeRow(name, k)).join('');
  $('readout').innerHTML = valueRows({ title: `model: ${modelName(S.terms)}`, E: S.env, boil: S.boil, sat: s, state: S.state, dhvap: S.dhvap, B: S.B, T: st.T, p: st.p, tu: controls.unit('T'), pu: controls.unit('p'), eq, coex: 'Pressure and Coexistence', siteRow });
  $('sideNote').innerHTML = 'All values are the model\'s, for the parameters on the left; hover a row for what it is and the equation behind it. The model knows no solid: below the triple point its liquid is still a liquid. Click the unit of <i>T</i> or <i>p</i> for another.';
}

function draw() { drawPanels(); drawTable(); sums(); controls.refresh(); }
function update() { compute(); free(); draw(); page.markChanged(); }
/** The association in the coexisting phases, for the table: X over all sites and Xs per kind (pcsaft.js). */
function free() {
  const s = S.sat;
  S.X = s ? { V: helmholtz(S.sub, state.s.T, s.rhoV, S.terms), L: helmholtz(S.sub, state.s.T, s.rhoL, S.terms) } : null;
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
  nD: { label: T_('assoc', 'donor sites'), unit: '', ...lin(0, 4, 1, 0), whole: true, info: PARAM_INFO.nD, def: 1 },
  nA: { label: T_('assoc', 'acceptor sites'), unit: '', ...lin(0, 4, 1, 0), whole: true, info: PARAM_INFO.nA, def: 1 },
  nS: { label: T_('assoc', 'sites bonding their like'), unit: '', ...lin(0, 4, 1, 0), whole: true, info: PARAM_INFO.nS, def: 0 },
  Q: { label: T_('quad', '|<i>Q</i>|'), unit: 'DÅ', ...lin(0, 8, 0.01, 2), info: PARAM_INFO.Q, def: 0 },
  mu: { label: T_('dip', '<i>μ</i>'), unit: 'D', ...lin(0, 4, 0.01, 2), info: PARAM_INFO.mu, def: 0 },
  T: { label: '<i>T</i>', unit: 'K', units: T_UNITS, unitStart: 1, ...lin(40, 1500, 1, 0), def: 300 },
  p: { label: '<i>p</i>', unit: 'bar', units: P_UNITS, ...log(0.001, 10000, 3), lo: 0.001, hi: 10000, def: 1 },
};
const controls = valueControls({
  bindOf: key => {
    const b = BIND[key];
    const st = () => state.s, off = () => (['kappa', 'epsAB', 'nD', 'nA', 'nS'].includes(key) ? !st().assoc : key === 'Q' ? !st().quad : key === 'mu' ? !st().dip : key === 'm' ? !st().chain : key === 'T' || key === 'p' ? false : !st().hs);   // m only with the chain: before it one sphere
    return { ...b, get: () => state.s[key], set: v => { state.s[key] = clamp(b.whole ? Math.round(v) : v, b.lo ?? b.min, b.hi ?? b.max); }, caseV: () => caseS()[key], off, redraw: 'update' };
  },
  update, draw, onUnit: () => draw(),
  after: () => { if (!state.s) return; markTerms(); setSeg($('scheme'), schemeName(siteCounts())); setSeg($('view2'), state.s.view2); setSeg($('view3'), state.s.view3); setSeg($('add3'), state.s.add3); setSeg($('view4'), state.s.view4); },
});
/** The sites as the settings hold them, in the engine's form. */
const siteCounts = () => ({ d: state.s.nD, a: state.s.nA, s: state.s.nS });
const sums = foldingGroups(() => ({
  model: modelName(S.terms),
  molecule: `<i>m</i> ${state.s.m.toFixed(2)} · <i>σ</i> ${state.s.sigma.toFixed(2)} Å · <i>ε</i>/<i>k</i> ${state.s.eps.toFixed(0)} K${state.s.assoc ? ` · ${schemeName(siteCounts())}` : ''}`,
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
// the controls of one term stand together: each set takes the colour of its term
for (const set of document.querySelectorAll('.ctl-set')) set.style.setProperty('--set', TERM_COLOR[set.dataset.t]);
// a bonding type sets the three numbers of sites; they can then be changed one by one
$('scheme').innerHTML = Object.keys(SCHEMES).map(k => `<button type="button" data-v="${k}" title="${schemeTitle(k)}">${k}</button>`).join('');
segClick('scheme', k => { const t = SCHEMES[k]; Object.assign(state.s, { nD: t.d, nA: t.a, nS: t.s }); update(); });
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
