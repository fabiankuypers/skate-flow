/** Fließende Schlacke und die schweren Backen der Form. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

export const STAHLWERK_KLAENGE: Readonly<Record<string, Klangbau>> = {
  stahlwerkRinne: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 470, 0.82);
    perc(g.gain, t, 0.56 * k, 0.24, 0.44); f.connect(g).connect(out);
    f.frequency.setValueAtTime(470, t); f.frequency.exponentialRampToValueAtTime(2700, t + 0.57); noise(ctx, t, 0.71, f);
    return 0.74;
  },
  stahlwerkForm: ({ ctx, out, t }, k) => {
    for (let i = 0; i < 2; i++) {
      const a = t + i * 0.135, g = gain(ctx, SILENT), f = filter(ctx, 'lowpass', 2700);
      perc(g.gain, a, 0.52 * k, 0.003, i ? 0.6 : 0.32); f.connect(g).connect(out);
      noise(ctx, a, 0.1, f, i); tone(ctx, 'triangle', 153 - i * 26, a, i ? 0.6 : 0.32, g).frequency.exponentialRampToValueAtTime(59, a + 0.14);
    }
    const h = gain(ctx, SILENT); perc(h.gain, t, 0.135 * k, 0.003, 0.65); h.connect(out);
    for (const f of [449, 973, 1671]) tone(ctx, 'sine', f, t, 0.68, h);
    return 0.8;
  },
};
