/**
 * The substances of the PC-SAFT pages, each with one or more published
 * parameter sets, and where every set comes from. No document in here. Every
 * number is read from the table named in `from`; none is fitted here.
 *
 * A substance: { id, name, formula, M (g/mol), sets }. A set: { id, label
 * (short, for the selector), m, sigma (Å), eps (ε/k, K), and where it has
 * them kappa and epsAB (ε^AB/k, K) with scheme ('2B', the default, or '4C')
 * for hydrogen bonds, Q (DÅ) for a quadrupole, mu (D) for a dipole; from: a
 * citation marker; note: what sets it apart }. The first set is the default.
 */
export const SOURCES = {
  gs2001: { key: 'Gross.PerturbedChainSAFTEquation.2001', lead: 'Sadowski' },
  gs2002: { key: 'Gross.ApplicationPerturbedChainSAFT.2002', lead: 'Sadowski' },
  gross2005: { key: 'Gross.EquationofstateContributionPolar.2005' },
  gv2006: { key: 'Gross.EquationofstateContributionPolar.2006' },
  chapman: { key: 'Chapman.SAFTEquationofstateSolution.1989', lead: 'Gubbins' },
  hr1990: { key: 'Huang.EquationStateSmall.1990', lead: 'Radosz' },
  roosta: { key: 'Roosta.TuningPCPSAFTEquation.2025' },
  sauer2017: { key: 'Sauer.ClassicalDensityFunctional.2017', lead: 'Gross' },
  raju: { key: 'Raju.VaporLiquidInterfacial.2026', lead: 'Vlugt' },
};

/** The name of a source for a tooltip, where the citation markers are not rendered. */
export const SOURCE_NAME = { gs2001: 'Gross and Sadowski 2001', gs2002: 'Gross and Sadowski 2002', gross2005: 'Gross 2005', gv2006: 'Gross and Vrabec 2006', roosta: 'Roosta and Rezaei 2025', raju: 'Raju et al. 2026' };
/** A set's tooltip: what sets it apart and where it is from. */
export const setTitle = x => `${x.note}; ${x.from.replace(/\[@(\w+), (.*)\]/, (_, k, loc) => `${SOURCE_NAME[k]}, ${loc}`)}`;

// Roosta and Rezaei list sets from three other papers in their Table 2: Esper et al. 2023 (their ref. 90),
// Tsochantaris et al. 2020 (ref. 92) and Marshall 2020 (ref. 93). The numbers are read from that table.
const ROOSTA = '[@roosta, Table 2, p. 4]';
// Raju et al. list the sets of their CO₂ mixtures in Table S7 of their supporting information: Esper et al.
// 2023 (their ref. 8) and, for hydrogen, Eller et al. 2022 (ref. 9). The numbers are read from that table.
const RAJU = '[@raju, SI Table S7, p. S5]';

export const SUBSTANCES = [
  { id: 'argon', name: 'argon', formula: 'Ar', M: 39.948, sets: [
    { id: 'gs2001', label: 'Gross 2001', m: 0.9285, sigma: 3.4784, eps: 122.23, from: '[@gs2001, Table 2, p. 1248]', note: 'PC-SAFT' },
    { id: 'esper', label: 'Esper 2023', m: 1.000, sigma: 3.378, eps: 117.8, from: RAJU, note: 'Esper et al. 2023, fitted to large databases' },
  ] },
  { id: 'methane', name: 'methane', formula: 'CH₄', M: 16.043, sets: [
    { id: 'esper', label: 'Esper 2023', m: 1.000, sigma: 3.701, eps: 150.1, from: RAJU, note: 'Esper et al. 2023, fitted to large databases' },
  ] },
  { id: 'hydrogen', name: 'hydrogen', formula: 'H₂', M: 2.016, sets: [
    { id: 'eller', label: 'Eller 2022', m: 1.000, sigma: 3.002, eps: 51.34, from: RAJU, note: 'Eller et al. 2022, made for hydrogen stored underground' },
  ] },
  { id: 'nitrogen', name: 'nitrogen', formula: 'N₂', M: 28.01, sets: [
    { id: 'gross2005', label: 'Gross 2005, Q measured', m: 1.1504, sigma: 3.3848, eps: 91.40, Q: 1.43, from: '[@gross2005, Table A1, p. 2567]', note: 'PCP-SAFT with the quadrupole moment from the literature' },
    { id: 'gross2005q', label: 'Gross 2005, Q fitted', m: 1.1879, sigma: 3.3353, eps: 90.99, Q: 1.1151, from: '[@gross2005, Table A1, p. 2567]', note: 'PCP-SAFT with Q fitted to the pure-component data' },
    { id: 'gs2001', label: 'Gross 2001, no Q', m: 1.2053, sigma: 3.3130, eps: 90.96, from: '[@gs2001, Table 2, p. 1248]', note: 'PC-SAFT without the quadrupole' },
    { id: 'esper', label: 'Esper 2023, no Q', m: 1.2383, sigma: 3.3001, eps: 89.41, from: ROOSTA, note: 'Esper et al. 2023, fitted to large databases, without the quadrupole' },
  ] },
  { id: 'co2', name: 'carbon dioxide', formula: 'CO₂', M: 44.01, sets: [
    { id: 'gross2005', label: 'Gross 2005, Q measured', m: 1.5131, sigma: 3.1869, eps: 163.33, Q: 4.4, from: '[@gross2005, Table A1, p. 2567]', note: 'PCP-SAFT with the quadrupole moment from the literature' },
    { id: 'gross2005q', label: 'Gross 2005, Q fitted', m: 1.6298, sigma: 3.0867, eps: 163.34, Q: 3.9546, from: '[@gross2005, Table A1, p. 2567]', note: 'PCP-SAFT with Q fitted to the pure-component data' },
    { id: 'gs2001', label: 'Gross 2001, no Q', m: 2.0729, sigma: 2.7852, eps: 169.21, from: '[@gs2001, Table 2, p. 1248]', note: 'PC-SAFT without the quadrupole' },
    { id: 'esper', label: 'Esper 2023, no Q', m: 2.531, sigma: 2.5786, eps: 153.32, from: ROOSTA, note: 'Esper et al. 2023, fitted to large databases, without the quadrupole' },
  ] },
  { id: 'water', name: 'water', formula: 'H₂O', M: 18.015, sets: [
    { id: 'gs2002', label: 'Gross 2002, 2B', m: 1.0656, sigma: 3.0007, eps: 366.51, kappa: 0.034868, epsAB: 2500.7, from: '[@gs2002, Table 1, p. 5511]', note: 'one donor and one acceptor site' },
    { id: 'tsochantaris', label: 'Tsochantaris 2020, 4C', m: 1.5000, sigma: 2.6273, eps: 180.30, kappa: 0.0942, epsAB: 1804.22, scheme: '4C', from: ROOSTA, note: 'Tsochantaris et al. 2020: two donor and two acceptor sites' },
  ] },
  { id: 'methanol', name: 'methanol', formula: 'CH₃OH', M: 32.042, sets: [
    { id: 'gs2002', label: 'Gross 2002, 2B', m: 1.5255, sigma: 3.2300, eps: 188.90, kappa: 0.035176, epsAB: 2899.5, from: '[@gs2002, Table 1, p. 5511]', note: 'one donor and one acceptor site' },
    { id: 'marshall', label: 'Marshall 2020, 2B', m: 2.358, sigma: 2.809, eps: 185.30, kappa: 0.043, epsAB: 2226.94, from: ROOSTA, note: 'Marshall 2020, fitted for alcohol and hydrocarbon mixtures' },
  ] },
  { id: 'acetone', name: 'acetone', formula: '(CH₃)₂CO', M: 58.08, sets: [
    { id: 'gv2006', label: 'Gross 2006, μ', m: 2.7447, sigma: 3.2742, eps: 232.99, mu: 2.88, from: '[@gv2006, Table 2, p. 1200]', note: 'PCP-SAFT with the dipole moment from the literature' },
  ] },
  { id: 'dme', name: 'dimethyl ether', formula: '(CH₃)₂O', M: 46.069, sets: [
    { id: 'gv2006', label: 'Gross 2006, μ', m: 2.2634, sigma: 3.2723, eps: 210.29, mu: 1.3, from: '[@gv2006, Table 2, p. 1200]', note: 'PCP-SAFT with the dipole moment from the literature' },
    { id: 'gs2001', label: 'Gross 2001, no μ', m: 2.3071, sigma: 3.2528, eps: 211.06, from: '[@gs2001, Table 2, p. 1249]', note: 'PC-SAFT without the dipole' },
  ] },
];

/** A substance with one of its sets (the first when none is named), flattened: { id, name, formula, M, set, ...the set }. */
export function substance(id, setId) {
  const s = SUBSTANCES.find(x => x.id === id);
  if (!s) return undefined;
  const set = s.sets.find(x => x.id === setId) ?? s.sets[0];
  return { ...set, id: s.id, set: set.id, name: s.name, formula: s.formula, M: s.M };
}
