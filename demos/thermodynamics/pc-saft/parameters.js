/**
 * The substances of the PC-SAFT pages and where their parameters come from.
 * No document in here. Every number is read from the table named in `from`;
 * none is fitted here.
 *
 * A substance: { id, name, formula, M (g/mol), m, sigma (Å), eps (ε/k, K),
 * kappa and epsAB (ε^AB/k, K) for hydrogen bonds (2B), Q (DÅ) for a
 * quadrupole, mu (D) for a dipole, from: a citation marker }.
 */
export const SOURCES = {
  gs2001: { key: 'Gross.PerturbedChainSAFTEquation.2001', lead: 'Sadowski' },
  gs2002: { key: 'Gross.ApplicationPerturbedChainSAFT.2002', lead: 'Sadowski' },
  gross2005: { key: 'Gross.EquationofstateContributionPolar.2005' },
  gv2006: { key: 'Gross.EquationofstateContributionPolar.2006' },
  chapman: { key: 'Chapman.SAFTEquationofstateSolution.1989', lead: 'Gubbins' },
};

export const SUBSTANCES = [
  { id: 'argon', name: 'argon', formula: 'Ar', M: 39.948, m: 0.9285, sigma: 3.4784, eps: 122.23, from: '[@gs2001, Table 2, p. 1248]' },
  { id: 'nitrogen', name: 'nitrogen', formula: 'N₂', M: 28.01, m: 1.1504, sigma: 3.3848, eps: 91.40, Q: 1.43, from: '[@gross2005, Table A1, p. 2567]' },
  { id: 'co2', name: 'carbon dioxide', formula: 'CO₂', M: 44.01, m: 1.5131, sigma: 3.1869, eps: 163.33, Q: 4.4, from: '[@gross2005, Table A1, p. 2567]' },
  { id: 'co2-noq', name: 'carbon dioxide, no quadrupole', formula: 'CO₂', M: 44.01, m: 2.0729, sigma: 2.7852, eps: 169.21, from: '[@gs2001, Table 2, p. 1248]' },
  { id: 'water', name: 'water', formula: 'H₂O', M: 18.015, m: 1.0656, sigma: 3.0007, eps: 366.51, kappa: 0.034868, epsAB: 2500.7, from: '[@gs2002, Table 1, p. 5511]' },
  { id: 'methanol', name: 'methanol', formula: 'CH₃OH', M: 32.042, m: 1.5255, sigma: 3.2300, eps: 188.90, kappa: 0.035176, epsAB: 2899.5, from: '[@gs2002, Table 1, p. 5511]' },
  { id: 'acetone', name: 'acetone', formula: '(CH₃)₂CO', M: 58.08, m: 2.7447, sigma: 3.2742, eps: 232.99, mu: 2.88, from: '[@gv2006, Table 2, p. 1200]' },
  { id: 'dme', name: 'dimethyl ether', formula: '(CH₃)₂O', M: 46.069, m: 2.2634, sigma: 3.2723, eps: 210.29, mu: 1.3, from: '[@gv2006, Table 2, p. 1200]' },
];
export const substance = id => SUBSTANCES.find(s => s.id === id);
