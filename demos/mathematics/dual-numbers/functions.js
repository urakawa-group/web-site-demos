/**
 * Functions of one variable, each written once against the operations of an algebra (numbers.js): the same code
 * gives the value for a real, the complex step for a complex number, and the exact derivative for a dual number.
 * Each has its derivative in closed form, d(x), which the pages use only to measure the error. No page in here.
 *
 *   f(O, x)   the function, with O the operations (or a recorder of them, see trace) and x a number of that algebra
 */
import { algebra, RELATIONS } from './numbers.js';

export const FUNCTIONS = {
  cubic: {
    html: '<i>x</i>³ − 2<i>x</i>', x0: 1.5,
    f: (O, x) => O.sub(O.fn('pow', x, 3), O.scale(x, 2)),
    d: x => 3 * x * x - 2,
  },
  product: {
    html: '<i>x</i> sin <i>x</i>', x0: 1.2,
    f: (O, x) => O.mul(x, O.fn('sin', x)),
    d: x => Math.sin(x) + x * Math.cos(x),
  },
  // the example of Martins et al. 2003, Eq. 12, evaluated there at x = 1.5
  martins: {
    html: 'e<sup><i>x</i></sup> / √(sin³<i>x</i> + cos³<i>x</i>)', x0: 1.5,
    f: (O, x) => O.div(O.fn('exp', x), O.fn('pow', O.add(O.fn('pow', O.fn('sin', x), 3), O.fn('pow', O.fn('cos', x), 3)), 0.5)),
    d: x => { const s = Math.sin(x), c = Math.cos(x), g = s ** 3 + c ** 3; return Math.exp(x) * (g - 1.5 * s * c * (s - c)) / g ** 1.5; },
  },
  nested: {
    html: 'exp(sin <i>x</i>) · ln <i>x</i>', x0: 2,
    f: (O, x) => O.mul(O.fn('exp', O.fn('sin', x)), O.fn('log', x)),
    d: x => Math.exp(Math.sin(x)) * (Math.cos(x) * Math.log(x) + 1 / x),
  },
  // a function that is not analytic: |x| as a program for reals computes it
  abs: {
    html: '|<i>x</i>| sin <i>x</i>', x0: -1.2,
    f: (O, x) => O.mul(O.fn('abs', x), O.fn('sin', x)),
    d: x => Math.sign(x) * Math.sin(x) + Math.abs(x) * Math.cos(x),
  },
  absAnalytic: {
    html: '|<i>x</i>| sin <i>x</i>, with the analytic |<i>x</i>|', x0: -1.2,
    f: (O, x) => O.mul(O.fn('absAnalytic', x), O.fn('sin', x)),
    d: x => Math.sign(x) * Math.sin(x) + Math.abs(x) * Math.cos(x),
  },
};

const CX = algebra(RELATIONS.complex), DU = algebra(RELATIONS.dual);
const real = (F, x) => F.f(DU, [x, 0])[0];
/**
 * The derivative of a function at x by four ways, for a step h:
 *   forward   [f(x + h) − f(x)] / h           central   [f(x + h) − f(x − h)] / (2h)
 *   complex   Im f(x + i h) / h               dual      the ε part of f(x + ε), which has no step
 */
export function derivatives(F, x, h) {
  return {
    forward: (real(F, x + h) - real(F, x)) / h, central: (real(F, x + h) - real(F, x - h)) / (2 * h),
    complex: F.f(CX, [x, h])[1] / h, dual: F.f(DU, [x, 1])[1], exact: F.d(x), value: real(F, x),
  };
}
/** The error of each way relative to the closed form; 0 where they agree to the last digit. */
export function errors(F, x, h) {
  const D = derivatives(F, x, h), rel = v => Math.abs(v - D.exact) / Math.abs(D.exact);
  return { forward: rel(D.forward), central: rel(D.central), complex: rel(D.complex), dual: rel(D.dual) };
}

const NAMES = { add: '+', sub: '−', mul: '×', div: '÷', scale: '×' };
/**
 * A function evaluated with every operation written down: the list of steps
 *   { op, name, args: [indices of earlier steps], par, out: [a, b] }
 * from the input (step 0) to the result (the last step). O: the operations of the algebra, x: the input number.
 */
export function trace(F, O, x) {
  const steps = [{ op: 'input', name: 'x', args: [], out: x }], id = new Map([[x, 0]]);
  const put = (op, name, args, par, out) => { steps.push({ op, name, args: args.map(a => id.get(a)), par, out }); id.set(out, steps.length - 1); return out; };
  const rec = { of: O.of };
  for (const op of ['add', 'sub', 'mul', 'div']) rec[op] = (z, w) => put(op, NAMES[op], [z, w], null, O[op](z, w));
  rec.scale = (z, k) => put('scale', NAMES.scale, [z], k, O.scale(z, k));
  rec.fn = (name, z, n) => put('fn', name, [z], n ?? null, O.fn(name, z, n));
  F.f(rec, x);
  return steps;
}
