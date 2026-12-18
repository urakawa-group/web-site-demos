/**
 * Generalized Complex Numbers | Arithmetic, Step by Step, without the page: the settings, the cases with their texts, and
 * solve(). No drawing and no document in here, so tests/claims.mjs can run every case and check its text.
 *
 * Settings:
 *   fn      the function (functions.js)
 *   x       where it is evaluated
 *   kind    'dual': x enters as x + ε;  'complex': as x + ih, the complex step
 *   lh      log₁₀ of the step h of the complex number
 *   step    the operation the page stands at, 0 (the input) to the last
 *   tempo   how fast the run plays: 'slow' | 'normal' (display only, as step)
 */
import { FUNCTIONS, trace } from '../functions.js';
import { algebra, RELATIONS } from '../numbers.js';
import { num } from '../equations.js';

export const LIMITS = { x: [0.2, 3], lh: [-300, 0] };
export const DISPLAY_ONLY = ['step', 'tempo'];
export const TEMPO = { slow: 1800, normal: 600 };   // ms per step
const cs = (fn, o = {}) => ({ fn, x: FUNCTIONS[fn].x0, kind: 'dual', lh: -20, step: 0, tempo: 'slow', ...o });

export const CASES = [
  {
    id: 'product', title: 'A Product: The Product Rule', s: cs('product'),
    text: `<p><i>x</i> sin <i>x</i> at <i>x</i> = 1.2 in three steps: the input, its sine, their product. The input enters as 1.2 + 1ε. The sine carries cos(1.2) = 0.3624 in its part with ε; the product then holds 1.2 · 0.3624 + 1 · 0.9320 = 1.3669 there: the product rule, done by the multiplication itself.</p><p>Press play, or go through the steps with the arrow keys.</p>`,
  },
  {
    id: 'cubic', title: 'A Power and a Difference', s: cs('cubic'),
    text: `<p><i>x</i>³ − 2<i>x</i> at <i>x</i> = 1.5 in four steps. The power carries 3 · 1.5² = 6.75, the multiple 2, and their difference 4.75: sums and differences act on each part by itself.</p>`,
  },
  {
    id: 'nested', title: 'A Function of a Function: The Chain Rule', s: cs('nested'),
    text: `<p>exp(sin <i>x</i>) · ln <i>x</i> at <i>x</i> = 2 in five steps. Each elementary function multiplies the part with ε it receives by its own derivative: the sine passes on cos(2) = −0.4161, the exponential multiplies that by exp(sin 2) = 2.4826. At the end the part with ε is 0.5252, the derivative of the whole.</p><p>Panel 2 shows each intermediate as a function of <i>x</i>: the part with ε is its slope.</p>`,
  },
  {
    id: 'martins', title: 'Nine Operations', s: cs('martins'),
    text: `<p>e<sup><i>x</i></sup>/√(sin³<i>x</i> + cos³<i>x</i>) at <i>x</i> = 1.5 [@martins, Eq. 12] in nine steps, each with a rule no harder than the product rule. The result carries 4.0534. However long a program is, the derivative costs one pass with numbers of two parts.</p>`,
  },
  {
    id: 'complexstep', title: 'The Same Program with a Complex Number', s: cs('nested', { kind: 'complex' }),
    text: `<p>The function of the chain-rule case, fed with 2 + 10⁻²⁰ i instead of 2 + ε. Not a line of it changes. The imaginary part over <i>h</i> follows the same values through every step, to the 0.5252 at the end: for so small a step the terms a complex number adds to those of a dual number are far below the last digit.</p><p>Raise <i>h</i> to 0.1: the two part ways, and the result is 0.5232.</p>`,
  },
];

const SUB = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'], v = i => `<i>v</i>${[...String(i)].map(c => SUB[c]).join('')}`;
/** How a step is written, as html: v₃ = v₁ · v₂. */
export function labelOf(st, i) {
  if (st.op === 'input') return `${v(0)} = <i>x</i>`;
  const [a, b] = st.args.map(v);
  if (st.op === 'fn') return `${v(i)} = ${st.name === 'pow' ? (st.par === 0.5 ? `√${a}` : `${a}<sup>${st.par}</sup>`) : st.name === 'log' ? `ln ${a}` : st.name.startsWith('abs') ? `|${a}|` : `${st.name} ${a}`}`;
  return `${v(i)} = ${st.op === 'scale' ? `${st.par} · ${a}` : `${a} ${st.name} ${b}`}`;
}
/** What the rule of a step does to the part with the unit, in words and with the numbers of this step. */
export function ruleOf(steps, i, scale, kind) {
  const st = steps[i], d = k => steps[k].out[1] / scale, a = k => steps[k].out[0], n = x => (x < 0 ? `(${num(x, 5)})` : num(x, 5)), [p, q] = st.args, own = num(st.out[1] / scale, 5);   // a negative number in brackets
  const unit = kind === 'dual' ? 'the part with ε' : 'the imaginary part over <i>h</i>';
  if (st.op === 'input') return kind === 'dual' ? `The input enters as <i>x</i> + 1ε: its derivative with respect to itself is 1.` : `The input enters as <i>x</i> + i<i>h</i>. The imaginary part over <i>h</i> is 1.`;
  if (st.op === 'add' || st.op === 'sub') return `Sum rule: the parts ${st.op === 'add' ? 'add' : 'subtract'} one by one. In ${unit}: ${n(d(p))} ${st.name} ${n(d(q))} = ${own}.`;
  if (st.op === 'scale') return `A real factor multiplies both parts: ${st.par} · ${n(d(p))} = ${own} in ${unit}.`;
  if (st.op === 'mul') return `Product rule: <i>ab</i>′ + <i>a</i>′<i>b</i> = ${n(a(p))} · ${n(d(q))} + ${n(d(p))} · ${n(a(q))} = ${own} in ${unit}.`;
  if (st.op === 'div') return `Quotient rule: (<i>a</i>′<i>b</i> − <i>ab</i>′)/<i>b</i>² = (${n(d(p))} · ${n(a(q))} − ${n(a(p))} · ${n(d(q))}) / ${n(a(q))}² = ${own} in ${unit}.`;
  return `Chain rule: the function's own derivative at ${n(a(p))} times what arrives, ${n(d(p))}, gives ${own} in ${unit}.`;
}

/**
 * The function taken apart at x: the steps with their numbers, the scale of the part with the unit (1 for a
 * dual number, h for a complex one), the derivative carried at the end and the one in closed form.
 * intermediate(k, xs): step k as a function of x over the points xs.
 */
export function solve(s) {
  const F = FUNCTIONS[s.fn], A = algebra(RELATIONS[s.kind]), scale = s.kind === 'dual' ? 1 : 10 ** s.lh, steps = trace(F, A, [s.x, scale]);
  return {
    F, steps, scale, at: Math.min(s.step, steps.length - 1), carried: steps.at(-1).out[1] / scale, exact: F.d(s.x),
    intermediate: (k, xs) => xs.map(x => trace(F, A, [x, 0])[k].out[0]),
  };
}
