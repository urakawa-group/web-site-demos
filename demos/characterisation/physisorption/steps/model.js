/**
 * N₂ Physisorption | How the Numbers Are Made, without the page: the settings, the cases with their texts, and
 * solve(), which takes one method of a report apart into its steps and writes each step out with its numbers.
 * No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings: the solid and its measurement (../material.js), the analysis (../analysis/model.js: fit, ranges, film,
 * tLo, tHi, bjhBranch, meniscus, bjhTop), and
 *   method   'bet' | 'langmuir' | 'freundlich' | 'temkin' | 'tplot' | 'volume' | 'bjh'
 *   k        the point of the range (isotherm equations, t-plot) or the class of BJH the steps are written for
 *   step     the step of the method the page stands at
 *   tempo    how fast the run plays: 'slow' | 'normal'
 */
import { clone } from '../../../../assets/util.js';
import { MATERIALS, simulate } from '../material.js';
import { FILMS, STP_TO_LIQ, AREA_PER_STP, A_KELVIN } from '../sorption.js';
import { FITS, fit, bet, singlePoint, tPlot, bjh, meanWidth, P0, RT } from '../methods.js';
import { ANALYSIS_BASE } from '../analysis/model.js';

export const METHODS = { bet: 'BET', langmuir: 'Langmuir', freundlich: 'Freundlich', temkin: 'Temkin', tplot: 't-plot', volume: 'pore volume', bjh: 'BJH' };
export const DISPLAY_ONLY = ['k', 'step', 'tempo'];
export const TEMPO = { slow: 2200, normal: 800 };   // ms per step

/** A number with sig significant digits, as text; a negative one keeps its minus sign (U+2212). */
export const g = (v, sig = 4) => (v == null || !Number.isFinite(v) ? '–' : (v < 0 ? '−' : '') + String(+Math.abs(v).toPrecision(sig)));
/** A number in brackets when it is negative, for use inside a product. */
const gb = (v, sig = 4) => (v < 0 ? `(${g(v, sig)})` : g(v, sig));

/**
 * One step: its title, the text under the stepper (html, with the numbers of this step) and the lines of the
 * working panel. A line is { lhs, rhs, rule }: lhs and rule are rich text (*italic*, _sub_, ^sup^), rhs a list of
 * parts, each rich text or a fraction { n, d }. Lines without lhs continue the one above, from its equals sign.
 */
const step = (title, text, lines = []) => ({ title, text, lines });
const fr = (n, d) => ({ n, d });

/** The isotherm equations: what each one plots, and how its point in turn is written in those coordinates. */
const LINE_OF = {
  bet: (x, n, Y) => ({ X: '*x*', Ylab: '*x*/[*n*(1 − *x*)]', unit: 'g cm^−3^', rows: [{ lhs: '*Y*', rhs: [fr('*x*', '*n* (1 − *x*)')], rule: 'BET' }, { rhs: [fr(g(x), `${g(n)} · (1 − ${g(x)})`)] }, { rhs: [`${g(Y)} g cm^−3^`] }] }),
  langmuir: (x, n, Y) => ({ X: '*p*', Ylab: '*p*/*n*', unit: 'mmHg g cm^−3^', rows: [{ lhs: '*p*', rhs: [`*x* · ${P0} mmHg = ${g(x * P0)} mmHg`] }, { lhs: '*Y*', rhs: [fr('*p*', '*n*')], rule: 'Langmuir' }, { rhs: [fr(g(x * P0), g(n)), ` = ${g(Y)} mmHg g cm^−3^`] }] }),
  freundlich: (x, n, Y) => ({ X: 'log *p*', Ylab: 'log *n*', unit: '', rows: [{ lhs: '*X*', rhs: [`log (${g(x * P0)}) = ${g(Math.log10(x * P0))}`], rule: '*p* in mmHg' }, { lhs: '*Y*', rhs: [`log (${g(n)}) = ${g(Y)}`], rule: '*n* in cm^3^ g^−1^' }] }),
  temkin: (x, n, Y) => ({ X: 'ln *p*', Ylab: '*n*', unit: 'cm^3^ g^−1^', rows: [{ lhs: '*X*', rhs: [`ln (${g(x * P0)}) = ${g(Math.log(x * P0))}`], rule: '*p* in mmHg' }, { lhs: '*Y*', rhs: [`*n* = ${g(Y)} cm^3^ g^−1^`] }] }),
};

/** What the line of each isotherm equation gives, step 3. */
function constantsOf(kind, F) {
  const { s, i } = F;
  if (kind === 'bet') return step('What the Line Gives',
    `The monolayer capacity is the inverse of slope plus intercept: <i>n</i><sub>m</sub> = ${g(F.nm)} cm³ g⁻¹. The constant <i>C</i> = ${g(F.C)}. Each cm³ of gas at STP covers 4.3526 m² as a monolayer (0.162 nm² per N₂), so the area is ${g(F.area)} m² g⁻¹.`,
    [{ lhs: '*n*_m_', rhs: [fr('1', '*s* + *i*')], rule: 'BET' }, { rhs: [fr('1', `${g(s)} + ${gb(i)}`), ` = ${g(F.nm)} cm^3^ g^−1^`] },
      { lhs: '*C*', rhs: [fr('*s*', '*i*'), ' + 1'] }, { rhs: [fr(g(s), g(i)), ` + 1 = ${g(F.C)}`] },
      { lhs: '*a*_BET_', rhs: [`*n*_m_ · 4.3526 m^2^ cm^−3^`], rule: '0.162 nm^2^ per N_2_' }, { rhs: [`${g(F.nm)} · 4.3526 = ${g(F.area)} m^2^ g^−1^`] }]);
  if (kind === 'langmuir') return step('What the Line Gives',
    `The capacity of the one layer is the inverse slope, <i>n</i><sub>m</sub> = ${g(F.nm)} cm³ g⁻¹; the constant <i>b</i> = slope over intercept = ${g(F.b)} mmHg⁻¹. As one layer of N₂ that covers ${g(F.area)} m² g⁻¹.`,
    [{ lhs: '*n*_m_', rhs: [fr('1', '*s*'), ' = ', fr('1', g(s)), ` = ${g(F.nm)} cm^3^ g^−1^`] }, { lhs: '*b*', rhs: [fr('*s*', '*i*'), ' = ', fr(g(s), g(i)), ` = ${g(F.b)} mmHg^−1^`] },
      { lhs: '*a*_L_', rhs: [`${g(F.nm)} · 4.3526 = ${g(F.area)} m^2^ g^−1^`], rule: 'as one layer' }]);
  if (kind === 'freundlich') return step('What the Line Gives',
    `The exponent <i>m</i> is the inverse slope, ${g(F.m)}; ten to the intercept, ${g(F.qc)} cm³ g⁻¹, is the amount the equation gives at 1 mmHg. No monolayer, so no area.`,
    [{ lhs: '*m*', rhs: [fr('1', '*s*'), ' = ', fr('1', g(s)), ` = ${g(F.m)}`] }, { lhs: '*n*_m_*C*', rhs: [`10^*i*^ = 10^${g(i)}^ = ${g(F.qc)} cm^3^ g^−1^`] }]);
  return step('What the Line Gives',
    `<i>RT</i> over the slope gives <i>qα</i>/<i>n</i><sub>m</sub> = ${g(F.qa)} kJ mol⁻¹ g cm⁻³, with <i>T</i> = 77.35 K; e to the intercept over the slope gives <i>A</i> = ${g(F.A)} mmHg⁻¹. No monolayer, so no area.`,
    [{ lhs: '*qα*/*n*_m_', rhs: [fr('*RT*', '*s*'), ' = ', fr(g(RT), g(s)), ` = ${g(F.qa)} kJ mol^−1^ g cm^−3^`] }, { lhs: '*A*', rhs: [`e^*i*/*s*^ = e^${g(i / s)}^ = ${g(F.A)} mmHg^−1^`] }]);
}

/** An isotherm equation in five steps (BET) or four (the others), written for point k of the range. */
function equationSteps(kind, s, P) {
  const { x, n } = P.ads, [lo, hi] = s.ranges[kind], F = kind === 'bet' ? bet(x, n, lo, hi) : fit(kind, x, n, lo, hi), def = FITS[kind];
  const k = Math.min(Math.max(s.k, 0), Math.max(F.idx.length - 1, 0)), j = F.idx[k], name = def.name;
  const steps = [];
  if (j == null) return { F, k, j, steps: [step('The Points in the Range', `No point of the adsorption branch lies between <i>x</i> = ${g(lo)} and ${g(hi)}.`)] };
  steps.push(step('The Points in the Range',
    `${F.idx.length} points of the adsorption branch lie between <i>x</i> = ${g(lo)} and ${g(hi)}. The steps are written for point ${k + 1} of them: <i>x</i> = ${g(x[j])}, where the solid holds <i>n</i> = ${g(n[j])} cm³ g⁻¹ of gas at STP.`,
    [{ lhs: '*x*', rhs: [g(x[j])], rule: `point ${k + 1} of ${F.idx.length}` }, { lhs: '*n*', rhs: [`${g(n[j])} cm^3^ g^−1^`], rule: 'gas at STP' }]));
  const L = LINE_OF[kind](x[j], n[j], F.Y[j]);
  steps.push(step('Into the Coordinates of the Line',
    `Each point is moved into the coordinates in which the ${name} equation is a straight line: ${L.Ylab.replace(/\*([^*]+)\*/g, '<i>$1</i>')} over ${L.X.replace(/\*([^*]+)\*/g, '<i>$1</i>')}. Point ${k + 1} lands at ${g(F.X[j])} | ${g(F.Y[j])}.`, L.rows));
  if (!F.ok) {
    steps.push(step('A Straight Line through Them', `A line needs at least three points; the range holds ${F.idx.length}. Widen it.`));
    return { F, k, j, steps };
  }
  steps.push(step('A Straight Line through Them',
    `A least-squares line through the ${F.idx.length} points: slope <i>s</i> = ${g(F.s)}, intercept <i>i</i> = ${g(F.i)}, correlation ${g(F.r, 6)}. A correlation close to 1 says the points lie on a line, not that the range is the right one.`,
    [{ lhs: '*Y*', rhs: ['*s* *X* + *i*'], rule: 'least squares' }, { lhs: '*s*', rhs: [g(F.s)] }, { lhs: '*i*', rhs: [g(F.i)] }, { lhs: '*r*', rhs: [g(F.r, 6)], rule: 'correlation' }]));
  steps.push(constantsOf(kind, F));
  if (kind === 'bet') {
    const c = F.criteria, yes = v => (v ? 'yes' : 'no');
    steps.push(step('Is the Range Allowed?',
      `Rouquerol's criteria: <i>C</i> positive (${yes(c.positive)}); <i>n</i>(1 − <i>x</i>) rising over the whole range (${yes(c.rising)}), its maximum is at <i>x</i> = ${g(F.xPeak, 3)}; the isotherm reaches <i>n</i><sub>m</sub> inside the range (${yes(c.inside)}); and <i>x</i><sub>m</sub> = 1/(√<i>C</i> + 1) = ${g(F.xm, 3)} within 10 % of where it does (${yes(c.agrees)}).`,
      [{ lhs: '1.', rhs: [`*C* = ${g(F.C)} > 0`], rule: yes(c.positive) }, { lhs: '2.', rhs: [`*n*(1 − *x*) rises up to *x* = ${g(x[F.idx.at(-1)], 3)}`], rule: yes(c.rising) },
        { lhs: 'a.', rhs: [`*n* = *n*_m_ at *x* = ${g(F.xnm, 3)}`], rule: yes(c.inside) }, { lhs: 'b.', rhs: [`*x*_m_ = `, fr('1', '√*C* + 1'), ` = ${g(F.xm, 3)}`], rule: yes(c.agrees) }]));
    // the single-point BET of supplier certificates: one point near x = 0.3, the line forced through the origin
    const SP = singlePoint(x, n), ratio = SP.area / F.area, expect = F.C > 0 ? 1 / (1 + (1 - SP.x) / (F.C * SP.x)) : NaN;
    F.sp = SP;
    steps.push(step('One Point Instead of a Line',
      `Many certificates quote a single-point BET: the point nearest <i>x</i> = 0.3, here ${g(SP.x, 3)}, and a line from the origin through it, as if <i>C</i> were infinite. Then <i>n</i><sub>m</sub> = <i>n</i>(1 − <i>x</i>) = ${g(SP.nm)} cm³ g⁻¹ and the area ${g(SP.area)} m² g⁻¹, ${g(100 * (1 - ratio), 2)} % below the ${g(F.area)} of the line through ${F.idx.length} points. ${F.C > 0 ? `From <i>C</i> = ${g(F.C)} alone the BET equation predicts the factor ${g(expect, 3)}, the lower the smaller <i>C</i>. The rest, ${g(ratio, 3)} instead, is the isotherm at ${g(SP.x, 3)} lying ${ratio < expect ? 'below' : 'above'} the BET curve fitted between ${g(lo)} and ${g(hi)}.` : 'With a negative <i>C</i> the line itself is not valid, so there is nothing to compare with.'}`,
      [{ lhs: '*n*_m,1_', rhs: ['*n* (1 − *x*)'], rule: 'single point' }, { rhs: [`${g(SP.n)} · (1 − ${g(SP.x, 3)}) = ${g(SP.nm)} cm^3^ g^−1^`] },
        { lhs: '*a*_1_', rhs: [`${g(SP.nm)} · 4.3526 = ${g(SP.area)} m^2^ g^−1^`], rule: '0.162 nm^2^ per N_2_' },
        { lhs: fr('*a*_1_', '*a*_BET_'), rhs: [fr('1', '1 + (1 − *x*)/(*C x*)')], rule: 'from the BET equation' }, { rhs: [`${g(ratio, 4)}`], rule: F.C > 0 ? `measured; the equation alone: ${g(expect, 4)}` : 'measured' }]));
  }
  return { F, k, j, steps };
}

/** The t-plot in four steps, written for point k of its range. */
function tplotSteps(s, P) {
  const { x, n } = P.ads, film = FILMS[s.film] ?? FILMS.hj, T = tPlot(x, n, s.tLo, s.tHi, film);
  const k = Math.min(Math.max(s.k, 0), Math.max(T.idx.length - 1, 0)), j = T.idx[k], steps = [];
  if (j == null) return { T, k, j, steps: [step('The Film on a Flat Surface', `No point has a film between ${g(s.tLo)} and ${g(s.tHi)} nm.`)] };
  const hj = s.film !== 'halsey';
  steps.push(step('The Film on a Flat Surface',
    `Every point gets the thickness <i>t</i> of the film a flat, non-porous surface would carry at its pressure (${hj ? 'Harkins-Jura' : 'Halsey'}). For point ${k + 1} of the range, <i>x</i> = ${g(x[j])}: <i>t</i> = ${g(T.t[j])} nm.`,
    hj ? [{ lhs: '*t*', rhs: ['(', fr('13.99', '0.034 − log *x*'), ')^½^ Å'], rule: 'Harkins-Jura' }, { rhs: ['(', fr('13.99', `0.034 − log ${g(x[j])}`), `)^½^ Å = ${g(T.t[j])} nm`] }]
      : [{ lhs: '*t*', rhs: ['0.354 nm · (', fr('5', 'ln (1/*x*)'), ')^⅓^'], rule: 'Halsey' }, { rhs: ['0.354 nm · (', fr('5', `ln (1/${g(x[j])})`), `)^⅓^ = ${g(T.t[j])} nm`] }]));
  steps.push(step('The Points over the Film',
    `The amount adsorbed is plotted over <i>t</i> instead of <i>x</i>. On a flat surface the points would lie on a line through zero; micropores filled early lift it, pores that fill by condensation bend it upwards. Point ${k + 1}: ${g(T.t[j])} nm | ${g(n[j])} cm³ g⁻¹.`,
    [{ lhs: '*X*', rhs: [`*t* = ${g(T.t[j])} nm`] }, { lhs: '*Y*', rhs: [`*n* = ${g(n[j])} cm^3^ g^−1^`] }]));
  if (!T.ok) { steps.push(step('A Line in the Range', `A line needs at least three points; the range of <i>t</i> holds ${T.idx.length}.`)); return { T, k, j, steps }; }
  steps.push(step('A Line in the Range',
    `A least-squares line through the ${T.idx.length} points with <i>t</i> from ${g(s.tLo)} to ${g(s.tHi)} nm: slope ${g(T.s)} cm³ g⁻¹ nm⁻¹, intercept ${g(T.i)} cm³ g⁻¹, correlation ${g(T.r, 6)}.`,
    [{ lhs: '*n*', rhs: ['*s* *t* + *i*'], rule: 'least squares' }, { lhs: '*s*', rhs: [`${g(T.s)} cm^3^ g^−1^ nm^−1^`] }, { lhs: '*i*', rhs: [`${g(T.i)} cm^3^ g^−1^`] }, { lhs: '*r*', rhs: [g(T.r, 6)], rule: 'correlation' }]));
  steps.push(step('Slope and Intercept',
    `The slope is the area that carries the film: as liquid, 1 m² under 1 nm of film is 10⁻³ cm³, so <i>a</i><sub>ext</sub> = ${g(T.aExt)} m² g⁻¹. The intercept is gas that was already held before the film began, the micropores: <i>V</i><sub>micro</sub> = ${g(T.vMicro)} cm³ g⁻¹ as liquid.`,
    [{ lhs: '*a*_ext_', rhs: [`10^3^ · 0.0015468 · *s*`], rule: 'liquid per gas at STP' }, { rhs: [`10^3^ · 0.0015468 · ${g(T.s)} = ${g(T.aExt)} m^2^ g^−1^`] },
      { lhs: '*V*_micro_', rhs: [`0.0015468 · *i*`] }, { rhs: [`0.0015468 · ${gb(T.i)} = ${g(T.vMicro)} cm^3^ g^−1^`] }]));
  return { T, k, j, steps };
}

/** The total pore volume and the mean width in three steps. */
function volumeSteps(s, P) {
  const { x, n } = P.ads, top = n.indexOf(Math.max(...n)), V = n[top] * STP_TO_LIQ, B = bet(x, n, ...s.ranges.bet), w = B.ok && B.area > 0 ? meanWidth(V, B.area) : NaN;
  return {
    top, V, B, w, steps: [
      step('The Highest Point', `The adsorption branch ends at <i>x</i> = ${g(x[top])}, where the solid holds ${g(n[top])} cm³ g⁻¹ of gas at STP. Pores that fill above this pressure hold no liquid here.`,
        [{ lhs: '*x*_top_', rhs: [g(x[top])] }, { lhs: '*n*_top_', rhs: [`${g(n[top])} cm^3^ g^−1^`], rule: 'gas at STP' }]),
      step('Taken as Liquid', `All of it is counted as liquid N₂ filling pores, the film on the open surface included: ${g(n[top])} cm³ of gas at STP is ${g(V)} cm³ of liquid.`,
        [{ lhs: '*V*_p_', rhs: ['0.0015468 · *n*_top_'], rule: '34.65/22414' }, { rhs: [`0.0015468 · ${g(n[top])} = ${g(V)} cm^3^ g^−1^`] }]),
      step('A Mean Width', B.ok ? `Cylinders with this volume and the BET area of the range ${g(s.ranges.bet[0])} to ${g(s.ranges.bet[1])}, ${g(B.area)} m² g⁻¹, have the width 4<i>V</i>/<i>a</i> = ${g(w)} nm. One number for all pores.` : 'The BET range gives no area, so there is no mean width.',
        B.ok ? [{ lhs: '*w*', rhs: [fr('4 *V*_p_', '*a*_BET_')], rule: 'cylinders' }, { rhs: [fr(`4 · ${g(V)} cm^3^ g^−1^`, `${g(B.area)} m^2^ g^−1^`), ` = ${g(w)} nm`] }] : []),
    ],
  };
}

/** BJH for class k of the walk down the branch, in five steps. */
function bjhSteps(s, P) {
  const film = FILMS[s.film] ?? FILMS.hj, branch = P[s.bjhBranch] ?? P.des, keep = branch.x.map((_, i) => i).filter(i => branch.x[i] <= s.bjhTop + 1e-9);
  const meniscus = s.bjhBranch === 'ads' && s.meniscus === 'cyl' ? 1 : 2, J = bjh(keep.map(i => branch.x[i]), keep.map(i => branch.n[i]), { meniscus, film });
  const k = Math.min(Math.max(s.k, 0), Math.max(J.classes.length - 1, 0)), c = J.classes[k];
  if (!c) return { J, k, c, steps: [step('Two Neighbouring Points', 'No class: the branch has fewer than two points above the narrowest width.')] };
  const before = J.classes.slice(0, k), name = meniscus === 2 ? 'hemispherical' : 'cylindrical', thinPct = c.dV > 0 ? 100 * c.thin / c.dV : 0;
  return {
    J, k, c, meniscus, steps: [
      step('Two Neighbouring Points', `BJH walks the ${s.bjhBranch === 'ads' ? 'adsorption' : 'desorption'} branch down from its highest point, one pair of points at a time. Class ${k + 1} of ${J.classes.length} lies between <i>x</i> = ${g(c.x0)} and ${g(c.x1)}; between them the solid gives off ${g(c.dV)} cm³ g⁻¹ of liquid.`,
        [{ lhs: 'Δ*V*', rhs: ['0.0015468 (*n*_0_ − *n*_1_)'], rule: `*x* from ${g(c.x0)} to ${g(c.x1)}` }, { rhs: [`${g(c.dV)} cm^3^ g^−1^`], rule: 'liquid' }]),
      step('Which Pores Empty', `A pore empties when its core, the pore less its film, is the Kelvin radius (${name} meniscus). At the two pressures that is ${g(c.rK0)} and ${g(c.rK1)} nm, with films of ${g(c.t0)} and ${g(c.t1)} nm: the pores of this class are ${g(c.wLo)} to ${g(c.wHi)} nm wide.`,
        [{ lhs: '*r*_K_', rhs: [fr(`${meniscus === 2 ? '' : '½ · '}${A_KELVIN} nm`, 'ln (1/*x*)')], rule: `${name} meniscus` }, { rhs: [`${g(c.rK0)} nm and ${g(c.rK1)} nm`] },
          { lhs: '*w*', rhs: [`2 (*r*_K_ + *t*) = ${g(c.wHi)} to ${g(c.wLo)} nm`] }]),
      step('The Film Thins in Wider Pores', k ? `Part of the liquid is not from this class: the ${before.length} wider classes, already empty, keep a film on their walls that thins from ${g(c.t0)} to ${g(c.t1)} nm. That gives ${g(c.thin)} cm³ g⁻¹, ${g(thinPct, 2)} % of what left.` : 'The first class: no wider pore is empty yet, so all the liquid that left is from this class.',
        [{ lhs: 'Δ*V*_film_', rhs: ['Σ *V*_*j*_ ', fr('(*r*_*j*_ − *t*_1_)^2^ − (*r*_*j*_ − *t*_0_)^2^', '*r*_*j*_^2^')], rule: 'every class *j* emptied before' }, { rhs: [`${g(c.thin)} cm^3^ g^−1^`] }]),
      step('The Volume of the Class', `What is left came from the cores of this class. The pores themselves are wider than their cores by the film still on their walls, so the volume is scaled up by (<i>r</i>/(<i>r</i> − <i>t</i>))²: ${g(c.V)} cm³ g⁻¹ of pores around ${g(c.w)} nm.`,
        [{ lhs: '*V*', rhs: ['(Δ*V* − Δ*V*_film_) ', fr('*r*^2^', '(*r* − *t*_1_)^2^')], rule: `*r* = ${g(c.r)} nm, mean radius` }, { rhs: [`(${g(c.dV)} − ${g(c.thin)}) · `, fr(`${g(c.r)}^2^`, `(${g(c.r)} − ${g(c.t1)})^2^`)] }, { rhs: [`${g(c.V)} cm^3^ g^−1^`] }]),
      step('Onto the Distribution', `The class is drawn as its volume per width of the class on a log scale, so classes of different width compare: ${g(c.dens)} cm³ g⁻¹ between ${g(c.wLo)} and ${g(c.wHi)} nm. Then the next pair of points.`,
        [{ lhs: fr('d*V*', 'dlog *w*'), rhs: [fr('*V*', `log (${g(c.wHi)}/${g(c.wLo)})`)] }, { rhs: [`${g(c.dens)} cm^3^ g^−1^`] }]),
    ],
  };
}

/**
 * Settings to steps. Returns { S, P, method, steps, at, ...what the method computed } with at the step the page
 * stands at (clamped to the steps there are) and kMax the last point or class there is to pick.
 */
export function solve(s, seed = 1) {
  const S = simulate(s, seed), P = S.points, m = s.method in METHODS ? s.method : 'bet';
  const R = m === 'tplot' ? tplotSteps(s, P) : m === 'volume' ? volumeSteps(s, P) : m === 'bjh' ? bjhSteps(s, P) : equationSteps(m, s, P);
  const kMax = m === 'tplot' ? R.T.idx.length - 1 : m === 'bjh' ? R.J.classes.length - 1 : m === 'volume' ? 0 : R.F.idx.length - 1;
  return { S, P, method: m, ...R, kMax: Math.max(kMax, 0), at: Math.min(Math.max(s.step, 0), R.steps.length - 1), truth: S.truth };
}

/** A case: a stored material, the analysis of the other page, and the method with its point and step. */
function cs(id, o = {}) {
  const s = { ...clone(MATERIALS[id]), ...clone(ANALYSIS_BASE), method: 'bet', k: 0, step: 0, tempo: 'slow' };
  for (const [key, v] of Object.entries(o)) if (key in FITS && Array.isArray(v)) s.ranges[key] = v; else s[key] = v;
  if (s.method in FITS) s.fit = s.method;
  return s;
}
const TEXT = {
  bet: `<p>The open cylinders around 8 nm, BET over <i>x</i> = 0.05 to 0.20. Seven points lie in the range. Moved into BET coordinates they fall on a line with slope 0.0164 and intercept 0.000149 g cm⁻³. From these follow the monolayer capacity, 60.3 cm³ g⁻¹, <i>C</i> = 111 and the area, 263 m² g⁻¹. All four checks of Rouquerol pass.</p><p>Step through with the arrow keys; pick another point of the range with the point slider.</p>`,
  betmicro: `<p>The microporous solid, BET over <i>x</i> = 0.05 to 0.20. The points still lie close to a line, correlation 0.9995, but its intercept is negative: <i>C</i> = −139, and an area of 665 m² g⁻¹ that means nothing. The last step shows why: <i>n</i>(1 − <i>x</i>) has its maximum at 0.040, before the range starts.</p><p>Move the range below 0.04.</p>`,
  betpoint: `<p>The open cylinders again, last step of BET: the single-point area that many certificates quote. The point nearest <i>x</i> = 0.3 is at 0.308 with 83.6 cm³ g⁻¹; <i>n</i>(1 − <i>x</i>) = 57.9 cm³ g⁻¹ gives 252 m² g⁻¹, 4 % below the 263 of the line through seven points. With <i>C</i> = 111 the BET equation alone would put the single point only 2 % low (factor 0.980); the other 2 % come from the isotherm at 0.308 lying below the BET curve fitted between 0.05 and 0.20.</p><p>Set the surface to weak: <i>C</i> falls below 1, and the single point gives a quarter of the area of the line.</p>`,
  langmuir: `<p>The non-porous powder with 100 m² g⁻¹, Langmuir over <i>x</i> = 0.05 to 0.30. Twelve points; <i>p</i>/<i>n</i> over <i>p</i> gives a slope of 0.0277 g cm⁻³ and an intercept of 1.05 mmHg g cm⁻³. The capacity of the one layer, 36.1 cm³ g⁻¹, covers 157 m² g⁻¹: more than the solid has, because the film already holds more than one layer.</p>`,
  freundlich: `<p>The open cylinders, Freundlich over <i>x</i> = 0.05 to 0.30. As log <i>n</i> over log <i>p</i> the twelve points give a slope of 0.230 and an intercept of 1.36: <i>m</i> = 4.35, and 23.1 cm³ g⁻¹ at 1 mmHg. The equation has no monolayer, so it gives no area.</p><p>Switch the method to Temkin: <i>n</i> over ln <i>p</i>.</p>`,
  tplot: `<p>Micropores, 8 nm cylinders and an open surface. Each point gets the film of a flat surface at its pressure (Harkins-Jura); ten points have a film between 0.35 and 0.50 nm. Their line has a slope of 180 cm³ g⁻¹ nm⁻¹ and an intercept of 62.2 cm³ g⁻¹: 279 m² g⁻¹ outside the micropores, and 0.096 cm³ g⁻¹ of micropores.</p><p>Switch the thickness curve to Halsey and follow the intercept.</p>`,
  volume: `<p>The open cylinders around 8 nm, 0.5 cm³ g⁻¹. At the highest point, <i>x</i> = 0.995, the solid holds 349 cm³ g⁻¹ of gas, 0.539 cm³ g⁻¹ as liquid: the pores and the film on the open surface. With the BET area, 263 m² g⁻¹, cylinders of that volume are 8.2 nm wide.</p><p>Lower the highest pressure in the measurement group.</p>`,
  bjh: `<p>The open cylinders on the desorption branch, at class 13 of 42, between <i>x</i> = 0.751 and 0.731. 0.0772 cm³ g⁻¹ of liquid leaves there. Kelvin radius and film put the pores that empty at 7.9 to 8.5 nm. 2.4 % of the liquid is film thinning in the wider pores, already empty. The rest, scaled from cores to pores, gives 0.124 cm³ g⁻¹, the highest class of the distribution.</p><p>Move the class with its slider, or press play.</p>`,
  bjhcav: `<p>7 nm bodies behind 3 nm necks. Between <i>x</i> = 0.425 and 0.405 the desorption branch drops by 0.271 cm³ g⁻¹: the bodies empty there because their liquid cavitates. BJH cannot know that. It takes the drop for pores whose core is the Kelvin radius, 3.3 to 3.4 nm wide, and books 0.624 cm³ g⁻¹ into them. No pore of that width exists.</p><p>Switch BJH to the adsorption branch.</p>`,
};
const c = (id, title, s) => ({ id, title, s, text: TEXT[id] });
export const CASES = [
  c('bet', 'BET, Step by Step', cs('open', { method: 'bet', k: 3 })),
  c('betpoint', 'BET from a Single Point', cs('open', { method: 'bet', k: 3, step: 5 })),
  c('betmicro', 'BET on Micropores', cs('micro', { method: 'bet', k: 3, step: 4 })),
  c('langmuir', 'Langmuir: One Layer', cs('flat', { method: 'langmuir', k: 4 })),
  c('freundlich', 'Freundlich: A Line Without an Area', cs('open', { method: 'freundlich', k: 4 })),
  c('tplot', 't-Plot: Micropores and the Rest', cs('hierarchical', { method: 'tplot', k: 3 })),
  c('volume', 'Pore Volume and Mean Width', cs('open', { method: 'volume' })),
  c('bjh', 'BJH, Class by Class', cs('open', { method: 'bjh', k: 12 })),
  c('bjhcav', 'BJH Reads Cavitation as Pores', cs('cavitation', { method: 'bjh', k: 28 })),
];
