/** Sri Thanu: Beim ruhigen Manual singt eine Klangschale Stufe um Stufe höher. Unten macht es am Ende Plopp. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

const LEITER = [0, 2, 4, 7, 9, 12, 14, 16];
export const SRITHANU_KLAENGE: Readonly<Record<string, Klangbau>> = {
  sriHebt: ({ ctx, out, t }, k, ton) => {
    const f = 261.6 * 2 ** (LEITER[ton % 8]! / 12);
    for (const [m, p, d] of [[1, 0.2, 1.7], [2.74, 0.06, 1.0], [5.2, 0.022, 0.5]] as const) { const g = gain(ctx, SILENT); perc(g.gain, t, p * k, 0.05, d); g.connect(out); tone(ctx, 'sine', f * m, t, d + 0.1, g); tone(ctx, 'sine', f * m * 1.004, t, d + 0.1, g); }
    return 1.8;
  },
  sriSetzt: ({ ctx, out, t }, k, ton) => {
    const g = gain(ctx, SILENT); perc(g.gain, t, 0.55 * k, 0.006, 0.12); g.connect(out);
    tone(ctx, 'sine', 120 + ton * 6, t, 0.16, g).frequency.exponentialRampToValueAtTime(64, t + 0.12);
    return 0.18;
  },
  sriKracht: ({ ctx, out, t }, k, ton) => {
    const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 420 + ton * 24, 1.4), z = gain(ctx, SILENT);
    perc(g.gain, t, 0.9 * k, 0.002, 0.13); f.connect(g).connect(out); noise(ctx, t, 0.16, f, ton * 0.05);
    perc(z.gain, t, 0.6 * k, 0.002, 0.14); z.connect(out); tone(ctx, 'triangle', 170, t, 0.17, z).frequency.exponentialRampToValueAtTime(60, t + 0.12);
    return 0.2;
  },
  sriPlopp: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT); perc(g.gain, t, 0.95 * k, 0.004, 0.13); g.connect(out);
    tone(ctx, 'sine', 210, t, 0.17, g).frequency.exponentialRampToValueAtTime(760, t + 0.09);
    const h = gain(ctx, SILENT); perc(h.gain, t, 0.4 * k, 0.001, 0.05); h.connect(out); tone(ctx, 'triangle', 480, t, 0.07, h);
    return 0.2;
  },
  sriHuch: ({ ctx, out, t }, k, ton) => {
    // Der Schläfer schreckt hoch: kurzes „Huh?“, die Stimme springt nach oben
    const a = t + 0.2, g = gain(ctx, SILENT), f1 = filter(ctx, 'bandpass', 480, 5), f2 = filter(ctx, 'bandpass', 1050, 7), grund = 118 + ton * 9;
    perc(g.gain, a, 2.3 * k, 0.03, 0.26); f1.connect(g); f2.connect(g); g.connect(out);
    for (const f of [f1, f2]) { const o = tone(ctx, 'sawtooth', grund, a, 0.32, f); o.frequency.setValueAtTime(grund, a + 0.05); o.frequency.exponentialRampToValueAtTime(grund * 1.75, a + 0.24); }
    return 0.56;
  },
};
