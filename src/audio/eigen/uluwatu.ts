/** Geschirr, ein Schluck und ein kleiner Papierschirm. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

export const ULUWATU_KLAENGE: Readonly<Record<string, Klangbau>> = {
  uluwatuPorzellan: ({ ctx, out, t }, k, n) => {
    const g = gain(ctx, SILENT); g.connect(out);
    perc(g.gain, t + 0.19, 0.22 * k, 0.002, 0.26);
    for (const f of [1160, 2420, 3170]) tone(ctx, 'sine', f, t + 0.19, 0.31, g);
    if (n === 2) {
      const z = gain(ctx, SILENT); z.connect(out); perc(z.gain, t + 0.22, 0.42, 0.023, 0.16);
      tone(ctx, 'sine', 210, t + 0.22, 0.21, z).frequency.exponentialRampToValueAtTime(670, t + 0.36);
    }
    return 0.52;
  },
  uluwatuSchirm: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT), f = filter(ctx, 'highpass', 1450);
    perc(g.gain, t + 0.1, 0.49 * k, 0.05, 0.15); f.connect(g).connect(out); noise(ctx, t + 0.1, 0.23, f);
    // Stoff raschelt auf, dann rastet der Schirm ein
    for (let i = 0; i < 5; i++) { const r = gain(ctx, SILENT), b = filter(ctx, 'bandpass', 900 + i * 330, 1.2); perc(r.gain, t + 0.08 + i * 0.03, 0.4 * k, 0.006, 0.035); b.connect(r).connect(out); noise(ctx, t + 0.08 + i * 0.03, 0.05, b, i * 0.23); }
    const z = gain(ctx, SILENT); perc(z.gain, t + 0.27, 0.3 * k, 0.001, 0.05); z.connect(out); tone(ctx, 'triangle', 310, t + 0.27, 0.07, z).frequency.exponentialRampToValueAtTime(140, t + 0.32);
    return 0.4;
  },
};
