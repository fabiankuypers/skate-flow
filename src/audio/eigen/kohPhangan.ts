/** Sprühstrahl und die nasse Plane. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

export const KOHPHANGAN_KLAENGE: Readonly<Record<string, Klangbau>> = {
  kohPhanganStrahl: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT), b = filter(ctx, 'bandpass', 1250, 1.3);
    b.frequency.setValueAtTime(1250, t); b.frequency.exponentialRampToValueAtTime(4100, t + 0.23);
    perc(g.gain, t, 0.41 * k, 0.046, 0.23); b.connect(g).connect(out); noise(ctx, t, 0.3, b);
    return 0.31;
  },
  kohPhanganKlecks: ({ ctx, out, t: jetzt }, stark) => {
    // Etwas hinter dem Aufprall des Bretts, damit der nasse Klecks nicht darunter verschwindet
    const t = jetzt + 0.1, k = stark * 1.7;
    const g = gain(ctx, SILENT), b = filter(ctx, 'lowpass', 1600);
    perc(g.gain, t, 0.81 * k, 0.006, 0.18); b.connect(g).connect(out); noise(ctx, t, 0.2, b);
    for (let i = 0; i < 5; i++) {
      const a = t + i * 0.055, h = gain(ctx, SILENT);
      perc(h.gain, a, k * 0.34 / (1 + i), 0.003, 0.095); h.connect(out);
      tone(ctx, 'sine', 154 + i * 92, a, 0.13, h).frequency.exponentialRampToValueAtTime(i ? 1200 : 55, a + 0.08);
    }
    return 0.52;
  },
};
