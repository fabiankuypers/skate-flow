/** Erst die Filmklappe, dann die Bretter. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

export const ARROYO_KLAENGE: Readonly<Record<string, Klangbau>> = {
  arroyoKlappe: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 2400, 0.9);
    perc(g.gain, t, 0.69 * k, 0.002, 0.083); f.connect(g).connect(out);
    noise(ctx, t, 0.09, f); tone(ctx, 'triangle', 720, t, 0.08, g);
    return 0.12;
  },
  arroyoHolz: ({ ctx, out, t }, k) => {
    for (let i = 0; i < 3; i++) {
      const schwer = i === 1, a = t + i * 0.095, g = gain(ctx, SILENT), f = filter(ctx, 'lowpass', schwer ? 620 : 800 + i * 800);
      perc(g.gain, a, (schwer ? 0.85 : 0.54 / (i + 1)) * k, 0.004, schwer ? 0.32 : 0.22); f.connect(g).connect(out);
      noise(ctx, a, 0.26, f, i); tone(ctx, 'triangle', schwer ? 78 : 120 + 95 * i, a, schwer ? 0.3 : 0.18, g);
    }
    return 0.5;
  },
};
