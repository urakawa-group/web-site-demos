/**
 * Functions of one variable, each written once against the operations of an algebra (numbers.js): the same code
 * gives the value for a real, the complex step for a complex number, and the exact derivative for a dual number.
 * Each has its derivative in closed form, d(x), and the analytic ones their second derivative, d2(x), which the
 * pages use only to measure the error. FUNCTIONS2 are functions of two variables, f(O, x, y), with their mixed
 * second derivative dxy(x, y). No page in here.
 *
 *   f(O, x)   the function, with O the operations (or a recorder of them, see trace) and x a number of that algebra
 */
import { algebra, hyperdual, RELATIONS } from './numbers.js';

export const FUNCTIONS = {
  cubic: {
    html: '<i>x</i>³ − 2<i>x</i>', x0: 1.5,
    f: (O, x) => O.sub(O.fn('pow', x, 3), O.scale(x, 2)),
    d: x => 3 * x * x - 2, d2: x => 6 * x,
  },
  product: {
    html: '<i>x</i> sin <i>x</i>', x0: 1.2,
    f: (O, x) => O.mul(x, O.fn('sin', x)),
    d: x => Math.sin(x) + x * Math.cos(x), d2: x => 2 * Math.cos(x) - x * Math.sin(x),
  },
  // the example of Martins et al. 2003, Eq. 12, evaluated there at x = 1.5
  martins: {
    html: 'e<sup><i>x</i></sup> / √(sin³<i>x</i> + cos³<i>x</i>)', x0: 1.5,
    f: (O, x) => O.div(O.fn('exp', x), O.fn('pow', O.add(O.fn('pow', O.fn('sin', x), 3), O.fn('pow', O.fn('cos', x), 3)), 0.5)),
    d: x => { const s = Math.sin(x), c = Math.cos(x), g = s ** 3 + c ** 3; return Math.exp(x) * (g - 1.5 * s * c * (s - c)) / g ** 1.5; },
    // with g = sin³x + cos³x and u = 1 − g′/(2g): f′ = f u and f″ = f (u² + u′)
    d2: x => { const s = Math.sin(x), c = Math.cos(x), g = s ** 3 + c ** 3, g1 = 3 * s * c * (s - c), g2 = 3 * ((c * c - s * s) * (s - c) + s * c * (c + s)), u = 1 - g1 / (2 * g); return Math.exp(x) / Math.sqrt(g) * (u * u - (g2 * g - g1 * g1) / (2 * g * g)); },
  },
  nested: {
    html: 'exp(sin <i>x</i>) · ln <i>x</i>', x0: 2,
    f: (O, x) => O.mul(O.fn('exp', O.fn('sin', x)), O.fn('log', x)),
    d: x => Math.exp(Math.sin(x)) * (Math.cos(x) * Math.log(x) + 1 / x),
    d2: x => Math.exp(Math.sin(x)) * (Math.cos(x) * (Math.cos(x) * Math.log(x) + 1 / x) - Math.sin(x) * Math.log(x) + Math.cos(x) / x - 1 / (x * x)),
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

/** Functions of two variables; dx, dy and dxy are the two first and the mixed second derivative in closed form. */
export const FUNCTIONS2 = {
  power: {
    html: '<i>x</i>² <i>y</i>³', x0: 1.5, y0: 2,
    f: (O, x, y) => O.mul(O.fn('pow', x, 2), O.fn('pow', y, 3)),
    dx: (x, y) => 2 * x * y ** 3, dy: (x, y) => 3 * x * x * y * y, dxy: (x, y) => 6 * x * y * y,
  },
  wave: {
    html: 'sin(<i>x y</i>) + e<sup><i>x</i></sup> ln <i>y</i>', x0: 1.2, y0: 2,
    f: (O, x, y) => O.add(O.fn('sin', O.mul(x, y)), O.mul(O.fn('exp', x), O.fn('log', y))),
    dx: (x, y) => y * Math.cos(x * y) + Math.exp(x) * Math.log(y), dy: (x, y) => x * Math.cos(x * y) + Math.exp(x) / y,
    dxy: (x, y) => Math.cos(x * y) - x * y * Math.sin(x * y) + Math.exp(x) / y,
  },
};

const CX = algebra(RELATIONS.complex), DU = algebra(RELATIONS.dual), HD = hyperdual();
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

/**
 * The second derivative at a step h: for a function of one variable f″(x), for one of two the mixed ∂²f/∂x∂y.
 *   central   one variable [f(x + h) − 2 f(x) + f(x − h)] / h²
 *             two          [f(x + h, y + h) − f(x + h, y − h) − f(x − h, y + h) + f(x − h, y − h)] / (4h²)
 *   complex   2 [f(x) − Re f(x + i h)] / h² (Fike and Alonso 2011, Eq. 7); one variable only, null for two
 *   hyper     the ε₁ε₂ part of one evaluation with hyper-dual numbers, which has no step
 * parts: all four parts of that evaluation; first: the first derivatives in closed form, in the order of the parts.
 */
export function seconds(F, x, y, h) {
  if (F.dxy) {
    const r = (a, b) => F.f(DU, [a, 0], [b, 0])[0], parts = F.f(HD, [x, 1, 0, 0], [y, 0, 1, 0]);
    return { central: (r(x + h, y + h) - r(x + h, y - h) - r(x - h, y + h) + r(x - h, y - h)) / (4 * h * h), complex: null, hyper: parts[3], parts, exact: F.dxy(x, y), first: [F.dx(x, y), F.dy(x, y)], value: r(x, y) };
  }
  const parts = F.f(HD, [x, 1, 1, 0]), f0 = real(F, x);
  return { central: (real(F, x + h) - 2 * f0 + real(F, x - h)) / (h * h), complex: 2 * (f0 - F.f(CX, [x, h])[0]) / (h * h), hyper: parts[3], parts, exact: F.d2(x), first: [F.d(x), F.d(x)], value: f0 };
}
/** The error of each way to a second derivative relative to the closed form; null where the way does not apply. */
export function errors2(F, x, y, h) {
  const D = seconds(F, x, y, h), rel = v => (v == null ? null : Math.abs(v - D.exact) / Math.abs(D.exact));
  return { central: rel(D.central), complex: rel(D.complex), hyper: rel(D.hyper) };
}

const NAMES = { add: '+', sub: '−', mul: '·', div: '÷', scale: '·' };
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
