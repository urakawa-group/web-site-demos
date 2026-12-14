/**
 * The density functional of PC-SAFT · Confinement off the main thread: one state of the pore per message.
 * In: { key, st, p, start } (a setting, a pressure in bar, 'empty' or 'filled'). Out: { key, at }, at as describe()
 * in model.js gives it, or null where there is no state. The page stops this worker when a setting changes and
 * starts a new one, so a job never runs for settings that are gone.
 */
import { stateAt } from './model.js';

self.onmessage = ({ data: { key, st, p, start } }) => {
  let at = null;
  try { at = stateAt(st, p, start); } catch { at = null; }
  self.postMessage({ key, at });
};
