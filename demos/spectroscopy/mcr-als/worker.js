/**
 * MCR-ALS off the main thread (run through assets/background.js): solve() of one page's model.js per message, and on Solvers Compared the
 * runs of panel 4 after it. In: { page, s, seed, gseed, spread }. Out: { D }, then { spread } if asked,
 * or { error } if the run throws.
 */
// a fixed list, so a message can only ever load these three models
const MODELS = {
  solving: () => import('./solving/model.js'),
  cases: () => import('./cases/model.js'),
  compare: () => import('./compare/model.js'),
};

self.onmessage = async ({ data: { page, s, seed, gseed, spread } }) => {
  try {
    const { solve, spreadOf } = await MODELS[page]();
    const D = solve(s, seed, gseed);
    self.postMessage({ D });
    if (spread) self.postMessage({ spread: spreadOf(D, s) });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
