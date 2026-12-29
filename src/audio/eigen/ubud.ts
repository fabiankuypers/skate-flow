/** Ubud: Klangsteine spielen nur, solange jemand fliegt. Beim Aufsetzen bricht der Takt mit einem trockenen Steinschlag ab. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

/** Eigene kleine Figur in Fünftonreihe, 16 Schläge. */
const REIHE = [0, 7, 3, 10, 7, 15, 12, 10, 0, 5, 3, 12, 10, 7, 5, 3];
export const UBUD_KLAENGE: Readonly<Record<string, Klangbau>> = {
  ubudTakt: ({ ctx, out, t }, k, ton) => {
    const f = 392 * 2 ** (REIHE[ton % 16]! / 12), g = gain(ctx, SILENT), o = gain(ctx, SILENT);
    perc(g.gain, t, 0.34 * k, 0.002, 0.32); g.connect(out); tone(ctx, 'sine', f, t, 0.36, g); tone(ctx, 'sine', f * 1.006, t, 0.36, g);
    perc(o.gain, t, 0.12 * k, 0.001, 0.07); o.connect(out); tone(ctx, 'triangle', f * 2.76, t, 0.09, o);
    if (ton % 4 === 0) { const b = gain(ctx, SILENT); perc(b.gain, t, 0.5 * k, 0.003, 0.14); b.connect(out); tone(ctx, 'sine', 150, t, 0.18, b).frequency.exponentialRampToValueAtTime(72, t + 0.1); }
    return 0.4;
  },
  ubudStarr: ({ ctx, out, t }, k) => {
    for (const [i, f] of [1180, 760, 940].entries()) { const g = gain(ctx, SILENT), b = filter(ctx, 'bandpass', f, 5), a = t + i * 0.022; perc(g.gain, a, 1.1 * k, 0.001, 0.05); b.connect(g).connect(out); noise(ctx, a, 0.07, b, i * 0.3); }
    const g = gain(ctx, SILENT); perc(g.gain, t, 0.55 * k, 0.001, 0.09); g.connect(out); tone(ctx, 'triangle', 240, t, 0.12, g).frequency.exponentialRampToValueAtTime(130, t + 0.08);
    return 0.2;
  },
  ubudPlumps: ({ ctx, out, t }, k, ton) => {
    const g = gain(ctx, SILENT), z = gain(ctx, SILENT), f = filter(ctx, 'lowpass', 620);
    perc(g.gain, t, 0.9 * k, 0.002, 0.16); g.connect(out); tone(ctx, 'sine', 105 + 6 * ton, t, 0.2, g).frequency.exponentialRampToValueAtTime(48, t + 0.12);
    perc(z.gain, t, 0.6 * k, 0.002, 0.13); f.connect(z).connect(out); noise(ctx, t, 0.16, f, ton * 0.2); return 0.25;
  },
  ubudUps: ({ ctx, out, t }) => {
    // Der Letzte merkt es: zwei Klangsteine rutschen verlegen nach unten, dann der Steinschlag
    for (const [i, f] of [523, 392].entries()) { const g = gain(ctx, SILENT), a = t + i * 0.13; perc(g.gain, a, 0.4, 0.004, 0.2); g.connect(out); tone(ctx, 'sine', f, a, 0.24, g).frequency.exponentialRampToValueAtTime(f * 0.78, a + 0.2); }
    const g = gain(ctx, SILENT), b = filter(ctx, 'bandpass', 850, 4); perc(g.gain, t + 0.3, 1, 0.001, 0.06); b.connect(g).connect(out); noise(ctx, t + 0.3, 0.08, b, 0.5); return 0.45;
  },
};
