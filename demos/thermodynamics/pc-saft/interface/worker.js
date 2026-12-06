/**
 * The density functional of PC-SAFT · Interfaces off the main thread: one interface per message.
 * In: { key, sub, T, Tc }. Out: { key, at } with at as describe() in model.js gives it, or null above Tc.
 */
import { interfaceAt } from '../dft.js';
import { describe } from './model.js';

self.onmessage = ({ data: { key, sub, T, Tc } }) => {
  let at = null;
  try { at = describe(interfaceAt(sub, T, { Tc }), T); } catch { at = null; }
  self.postMessage({ key, at });
};
