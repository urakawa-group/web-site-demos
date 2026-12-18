/**
 * PC-SAFT · Mixtures off the main thread: solve() of model.js per message.
 * In: the settings of the page. Out: { S } as solve() gives it, or { error } if it throws.
 */
import { solve } from './model.js';

// kept between messages: a change of p or z alone reuses the diagram and is quick
const cache = new Map();

self.onmessage = ({ data: s }) => {
  try {
    self.postMessage({ S: solve(s, cache) });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
