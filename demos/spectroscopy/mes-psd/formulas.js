/**
 * The two equations both MES-PSD pages show, the same box on each: the
 * demodulation and the time value read from it.
 */
import { frac, integral, callout } from '../../../assets/formulas.js';

export const EQ_PSD = callout({
  title: 'Phase-Sensitive Detection',
  math: `<i>A<sub>k</sub></i>(<i>φ</i>) = ${frac('2', '<i>T</i>')} ${integral('0', '<i>T</i>')} <i>A</i>(<i>t</i>) sin(<i>kωt</i> + <i>φ</i>) d<i>t</i>, &emsp; <i>ω</i> = ${frac('2π', '<i>T</i>')}`,
  text: 'Multiplies the averaged period by a sine of the <i>k</i>-th harmonic, shifted by <i>φ</i>, and integrates over one period. Whatever is constant over the period integrates to zero and drops out [@handbook, Fig. 42.1, p. 969] [@weyel, Eq. 1].',
  symbols: [
    ['<i>A<sub>k</sub></i>(<i>φ</i>)', 'phase-resolved absorbance at harmonic <i>k</i> and phase angle <i>φ</i>, in the units of <i>A</i>'],
    ['<i>A</i>(<i>t</i>)', 'absorbance of the averaged period at time <i>t</i>, at one spectral position'],
    ['<i>T</i>', 'period of the stimulus'],
    ['<i>t</i>', 'time within the period, 0 at switch-on'],
    ['<i>k</i>', 'demodulation index, the harmonic: 1, 2, 3, …'],
    ['<i>φ</i>', 'phase angle of the demodulation, in °; <i>φ</i><sup>PSD</sup> in the handbook'],
    ['<i>ω</i>', 'angular frequency of the stimulus'],
  ],
});
export const EQ_TCON = callout({
  title: 'Time Value',
  math: `<i>t</i><sub>con</sub> = ${frac('360° − <i>φ</i><sub>max</sub>', '360°')} · ${frac('<i>T</i>', '<i>k</i>')}`,
  text: 'Reads the phase angle of the maximum back as a delay after the stimulus [@weyel, Eq. 2]. At harmonic <i>k</i> the period is <i>T</i>/<i>k</i>, so it is divided by <i>k</i> here; at <i>k</i> = 1 it is the equation as published [@handbook, p. 970].',
  symbols: [
    ['<i>t</i><sub>con</sub>', 'time value: how late the signal responds, between 0 and <i>T</i>/<i>k</i>'],
    ['<i>φ</i><sub>max</sub>', 'phase angle at which <i>A<sub>k</sub></i>(<i>φ</i>) is largest, in °'],
    ['<i>T</i>, <i>k</i>', 'period and harmonic, as above'],
  ],
});
