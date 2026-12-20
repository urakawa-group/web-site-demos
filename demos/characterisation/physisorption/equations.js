/**
 * Equation boxes and sources the physisorption pages share, so the same equation reads the same on both. x = p/p° everywhere.
 */
import { callout, frac } from '../../../assets/formulas.js';

export const SOURCES = {
  iupac: { key: 'Thommes.PhysisorptionGasesSpecial.2015' },
  lowell: { key: 'Lowell.CharacterizationPorousSolids.2010' },
  bet: { key: 'Brunauer.AdsorptionGasesMultimolecular.1938' },
  rouquerol: { key: 'Rouquerol.BetEquationApplicable.2007' },
  lippens: { key: 'Lippens.StudiesPoreSystems.1965' },
  bjh: { key: 'Barrett.DeterminationPoreVolume.1951' },
  cohan: { key: 'Cohan.SorptionHysteresisVapor.1938' },
};

export const EQ_FILM = callout({
  title: 'Film on a Wall',
  math: `<i>t</i> = (${frac('13.99', '0.034 − log<sub>10</sub> <i>x</i>')})<sup>½</sup> Å, &emsp; <i>x</i> = <i>p</i>/<i>p</i>°`,
  text: 'The statistical thickness of the adsorbed film on a flat, non-porous surface, in the form an instrument report calls Harkins and Jura [@lowell, Eq. 9.2]. A strongly adsorbing surface of this page carries this film on every wall. The Halsey curve, <i>t</i> = 3.54 (5/ln(1/<i>x</i>))<sup>⅓</sup> Å, is the other common choice [@lowell, Eq. 8.9].',
  symbols: [['<i>t</i>', 'film thickness'], ['<i>x</i>', 'relative pressure'], ['<i>p</i>°', 'saturation pressure of N₂ at the temperature of the bath']],
});
export const EQ_SURFACE = callout({
  title: 'Other Surfaces',
  math: [`weak: &emsp; <i>t</i> = 0.354 nm · ${frac('<i>C x</i>', '(1 − <i>x</i>)(1 − <i>x</i> + <i>C x</i>)')}`, 'layer by layer: &emsp; <i>t</i> = 0.354 nm · (number of layers complete at <i>x</i>)'],
  text: 'Two films for the isotherm types the Harkins-Jura curve cannot give. On a surface that attracts the adsorbate weakly the film is that of a BET isotherm with a small constant: without a knee, types III and V. On a uniform surface each layer is complete before the next begins, in steps: type VI [@iupac, Sect. 4.2, pp. 1058–1059]. The page holds the weak film at its value of <i>x</i> = 0.95 above that pressure, and sets the steps at <i>x</i> = 0.05, 0.15, 0.3, 0.5 and 0.7.',
  symbols: [['<i>C</i>', 'BET constant of the film, below 2 for a curve without a knee'], ['0.354 nm', 'thickness of one layer of N₂']],
});
export const EQ_KELVIN = callout({
  title: 'Kelvin Radius',
  math: `<i>r</i><sub>K</sub> = ${frac('<i>n</i>', '2')} · ${frac('0.953 nm', 'ln(1/<i>x</i>)')}, &emsp; <i>w</i> = 2 (<i>r</i><sub>K</sub> + <i>t</i>)`,
  text: 'A cylinder holds liquid where its core, the pore less the film, is no wider than the Kelvin radius allows. It empties through a hemispherical meniscus, <i>n</i> = 2. An open cylinder fills from the film on its wall, a cylindrical meniscus, <i>n</i> = 1, and so at a higher pressure [@cohan, Eqs. I and II]. For N₂ at 77 K the hemispherical form is 4.15 Å over log<sub>10</sub>(1/<i>x</i>) [@lowell, Eq. 8.1]; 0.953 nm is the value an instrument report states.',
  symbols: [['<i>r</i><sub>K</sub>', 'radius of the core that fills or empties at <i>x</i>'], ['<i>n</i>', '2 hemispherical meniscus, 1 cylindrical'], ['<i>w</i>', 'width (diameter) of the pore with that core']],
});
export const EQ_CLASSES = callout({
  title: 'Pore Classes by Width',
  math: 'micropores: <i>w</i> &lt; 2 nm, &emsp; mesopores: 2 nm ≤ <i>w</i> ≤ 50 nm, &emsp; macropores: <i>w</i> &gt; 50 nm',
  text: 'The width is the distance between opposite walls, the diameter of a cylinder. The limits follow where the N₂ isotherm at 77 K changes mechanism: micropore filling, capillary condensation, and condensation too close to <i>p</i>° to resolve [@iupac, Sect. 2, p. 1054].',
  symbols: [['<i>w</i>', 'pore width']],
});
export const EQ_SUM = callout({
  title: 'The Isotherm as a Sum',
  math: [`<i>V</i>(<i>x</i>) = 10⁻³ <i>a</i><sub>ext</sub> <i>t</i> + <i>V</i><sub>micro</sub> ${frac('<i>K x</i>', '1 + <i>K x</i>')} + Σ<sub><i>j</i></sub> <i>V</i><sub><i>j</i></sub> <i>θ</i><sub><i>j</i></sub>(<i>x</i>)`, `<i>θ</i><sub><i>j</i></sub> = 1 − (${frac('<i>r</i><sub><i>j</i></sub> − <i>t</i>', '<i>r</i><sub><i>j</i></sub>')})² before the pore fills, 1 after, &emsp; <i>n</i> = ${frac('<i>V</i>', '0.0015468')}`],
  text: 'The solid of this page is made up: an open surface with a film, micropores that fill as a Langmuir term (two terms where there are narrow and wider ones), and cylinders with a log-normal distribution of widths. An unfilled cylinder holds the film on its wall, a filled one its whole volume. The volume of liquid becomes the amount of gas at STP with the factor an instrument report states, 0.0015468 cm³ of liquid per cm³ of gas.',
  symbols: [['<i>V</i>', 'adsorbed volume as liquid, cm³ g⁻¹'], ['<i>n</i>', 'amount adsorbed as gas at STP, cm³ g⁻¹'], ['<i>V</i><sub><i>j</i></sub>, <i>r</i><sub><i>j</i></sub>', 'volume and radius of pore class <i>j</i>'], ['<i>a</i><sub>ext</sub>', 'open surface, m² g⁻¹']],
});
export const EQ_LOOP = callout({
  title: 'Why the Branches Differ',
  math: ['open cylinder: fills at <i>n</i> = 1, empties at <i>n</i> = 2', 'body behind a neck of 5 nm or more: empties when the neck does', 'body behind a narrower neck: empties at <i>x</i> = 0.42'],
  text: 'Three mechanisms make a loop: two menisci in an open cylinder; pore blocking, where a body stays full until its neck empties (with a distribution of necks the branch reports the necks); and cavitation, where the liquid in the body breaks while the neck stays full [@iupac, Sect. 4.3, pp. 1060–1061]. The page lets N₂ cavitate at <i>x</i> = 0.42 [@lowell, p. 48]. Cylinders narrower than about 4 nm fill and empty at one pressure [@iupac, Sect. 4.3, p. 1059].',
  symbols: [['<i>n</i>', 'as in the Kelvin radius']],
});

export const EQ_BET = callout({
  title: 'BET Equation',
  math: `${frac('<i>x</i>', '<i>n</i> (1 − <i>x</i>)')} = ${frac('1', '<i>n</i><sub>m</sub> <i>C</i>')} + ${frac('<i>C</i> − 1', '<i>n</i><sub>m</sub> <i>C</i>')} <i>x</i>, &emsp; <i>n</i><sub>m</sub> = ${frac('1', '<i>s</i> + <i>i</i>')}, &emsp; <i>C</i> = ${frac('<i>s</i>', '<i>i</i>')} + 1, &emsp; <i>a</i><sub>BET</sub> = <i>n</i><sub>m</sub> <i>N</i><sub>A</sub> <i>σ</i><sub>m</sub>`,
  text: 'Adsorption in many layers: the first binds with its own energy, every further one like the liquid [@bet]. A line through the points of the chosen range gives the monolayer capacity and <i>C</i>; with 0.162 nm² per N₂ [@iupac, pp. 1062–1063] one cm³ of gas at STP covers 4.3526 m². The linear range usually lies within <i>x</i> = 0.05 to 0.30 for solids without micropores [@iupac, p. 1062].',
  symbols: [['<i>n</i><sub>m</sub>', 'monolayer capacity'], ['<i>C</i>', 'BET constant, set by the energy of the first layer'], ['<i>s</i>, <i>i</i>', 'slope and intercept of the line'], ['<i>σ</i><sub>m</sub>', 'area of one molecule in the monolayer']],
});
export const EQ_LANGMUIR = callout({
  title: 'Langmuir Equation',
  math: `${frac('<i>p</i>', '<i>n</i>')} = ${frac('1', '<i>b n</i><sub>m</sub>')} + ${frac('<i>p</i>', '<i>n</i><sub>m</sub>')}, &emsp; <i>n</i><sub>m</sub> = ${frac('1', '<i>s</i>')}, &emsp; <i>b</i> = ${frac('<i>s</i>', '<i>i</i>')}, &emsp; <i>a</i><sub>L</sub> = <i>n</i><sub>m</sub> <i>N</i><sub>A</sub> <i>σ</i><sub>m</sub>`,
  text: 'One layer on identical, independent sites, and nothing on top of it. A line through <i>p</i>/<i>n</i> over the pressure gives the capacity of that layer. The form is the one an instrument report computes, with the pressure in mmHg; the page takes <i>p</i>° = 760 mmHg. Nitrogen at 77 K adsorbs in several layers and fills pores, so the capacity counts more than a monolayer.',
  symbols: [['<i>p</i>', 'pressure, <i>x p</i>°'], ['<i>b</i>', 'Langmuir constant, mmHg⁻¹'], ['<i>a</i><sub>L</sub>', 'Langmuir surface area']],
});
export const EQ_FREUNDLICH = callout({
  title: 'Freundlich Equation',
  math: `<i>n</i> = <i>n</i><sub>m</sub><i>C</i> · <i>p</i><sup>1/<i>m</i></sup>, &emsp; log <i>n</i> = log(<i>n</i><sub>m</sub><i>C</i>) + ${frac('1', '<i>m</i>')} log <i>p</i>`,
  text: 'An empirical power law: a line of log <i>n</i> over log <i>p</i>, in the form an instrument report computes, with base-10 logarithms and the pressure in mmHg. It has no saturation and gives no surface area; the report prints the product <i>n</i><sub>m</sub><i>C</i> and <i>m</i>.',
  symbols: [['<i>n</i><sub>m</sub><i>C</i>', 'amount adsorbed at 1 mmHg, by the line'], ['<i>m</i>', 'inverse slope of the line']],
});
export const EQ_TEMKIN = callout({
  title: 'Temkin Equation',
  math: `<i>n</i> = ${frac('<i>R T</i>', '<i>q α</i>/<i>n</i><sub>m</sub>')} ln(<i>A p</i>), &emsp; ${frac('<i>q α</i>', '<i>n</i><sub>m</sub>')} = ${frac('<i>R T</i>', '<i>s</i>')}, &emsp; <i>A</i> = e<sup><i>i</i>/<i>s</i></sup>`,
  text: 'A heat of adsorption that falls linearly with coverage: a line of <i>n</i> over ln <i>p</i>, in the form an instrument report computes, with <i>T</i> = 77.35 K and the pressure in mmHg. It gives no surface area either; the report prints <i>qα</i>/<i>n</i><sub>m</sub> and <i>A</i>.',
  symbols: [['<i>q α</i>/<i>n</i><sub>m</sub>', 'fall of the heat of adsorption per amount adsorbed'], ['<i>A</i>', 'Temkin constant, mmHg⁻¹']],
});
export const EQ_ROUQUEROL = callout({
  title: 'Rouquerol Criteria',
  math: ['1 &emsp; <i>C</i> &gt; 0', '2 &emsp; <i>n</i> (1 − <i>x</i>) rises over the whole range', `a &emsp; <i>n</i><sub>m</sub> is reached inside the range`, `b &emsp; <i>x</i><sub>m</sub> = ${frac('1', '√<i>C</i> + 1')} within 10 % of where it is reached`],
  text: 'With micropores the BET plot looks linear over several ranges that give different areas. Two criteria pick the range and two checks test the result [@rouquerol, pp. 50–56]. The area is then an apparent one: micropore filling counts into the monolayer.',
  symbols: [['<i>x</i><sub>m</sub>', 'relative pressure of the monolayer, from <i>C</i>']],
});
export const EQ_TPLOT = callout({
  title: 't-Plot',
  math: '<i>n</i> = <i>s t</i>(<i>x</i>) + <i>i</i>, &emsp; <i>a</i><sub>ext</sub> = 10³ · 0.0015468 <i>s</i>, &emsp; <i>V</i><sub>micro</sub> = 0.0015468 <i>i</i>',
  text: 'The amount adsorbed against the film thickness of a flat surface at the same pressure [@lippens]. Where the solid adsorbs like a flat surface the points lie on a line: its slope is the area that still carries a film, its intercept what was filled before, the micropores. <i>t</i> in nm, <i>n</i> in cm³ g⁻¹ at STP.',
  symbols: [['<i>a</i><sub>ext</sub>', 'area outside the micropores, m² g⁻¹'], ['<i>V</i><sub>micro</sub>', 'micropore volume, cm³ g⁻¹']],
});
export const EQ_TOTAL = callout({
  title: 'Total Pore Volume and Mean Width',
  math: `<i>V</i><sub>p</sub> = 0.0015468 <i>n</i><sub>top</sub>, &emsp; <i>w</i> = ${frac('4 <i>V</i><sub>p</sub>', '<i>a</i><sub>BET</sub>')}`,
  text: 'Everything adsorbed at the highest point is taken as liquid that fills the pores. The mean width is that of cylinders with this volume and the BET area. Both are single numbers: the film on the open surface counts as pore volume, and pores that fill above the highest point are missed.',
  symbols: [['<i>n</i><sub>top</sub>', 'amount adsorbed at the highest point of the measurement, <i>x</i><sub>top</sub>']],
});
export const EQ_BJH = callout({
  title: 'BJH, Step by Step',
  math: `<i>V</i><sub><i>i</i></sub> = ${frac('<i>r̄</i><sub><i>i</i></sub>²', '(<i>r̄</i><sub><i>i</i></sub> − <i>t</i><sub><i>i</i></sub>)²')} (Δ<i>V</i><sub><i>i</i></sub> − Σ<sub><i>j</i> &lt; <i>i</i></sub> Δ<i>V</i><sub>film,<i>j</i></sub>), &emsp; <i>r̄</i><sub><i>i</i></sub> from <i>r</i><sub>K</sub> + <i>t</i> at the two points`,
  text: 'The isotherm is walked down from the highest point. Between two points the pores of one width class empty: what leaves is their cores, plus the thinning of the film in every class emptied before [@bjh, Eq. 8]. Each class then counts as d<i>V</i>/dlog <i>w</i>. The method assumes cylinders that empty independently; below about 10 nm the Kelvin equation reads real pores 20 to 30 % too narrow [@iupac, p. 1067], which this page, built on the same equation, cannot show.',
  symbols: [['Δ<i>V</i><sub><i>i</i></sub>', 'liquid volume lost in step <i>i</i>'], ['<i>r̄</i><sub><i>i</i></sub>, <i>t</i><sub><i>i</i></sub>', 'mean radius of class <i>i</i>, film left on its wall']],
});

/** A number for a table: d decimals, an en dash where there is none. */
export const f = (v, d = 2) => (v == null || !Number.isFinite(v) ? '–' : v.toFixed(d));
