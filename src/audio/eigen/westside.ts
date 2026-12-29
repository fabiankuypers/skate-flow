/** Parkhaus: Blech auf Blech, Federung, Hupe, Reifen, Schleifen auf der Leitplanke. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

const LEITER = [0, 3, 5, 7, 10, 12, 15];
export const WESTSIDE_KLAENGE: Readonly<Record<string, Klangbau>> = {
  // Jedes Taxi der Reihe trifft das nächste einen Ton höher.
  westKipp: ({ ctx, out, t }, k, ton) => {
    const f = 118 * 2 ** (LEITER[ton % 7]! / 12), g = gain(ctx, SILENT), z = gain(ctx, SILENT), b = filter(ctx, 'bandpass', f * 9, 2.2);
    perc(g.gain, t, 0.75 * k, 0.002, 0.2); g.connect(out); tone(ctx, 'triangle', f, t, 0.24, g).frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.18); tone(ctx, 'sine', f * 2.41, t, 0.2, g);
    perc(z.gain, t, 0.7 * k, 0.001, 0.09); b.connect(z).connect(out); noise(ctx, t, 0.12, b, ton * 0.21);
    // Blech scheppert kurz nach
    const s = gain(ctx, SILENT), r = filter(ctx, 'bandpass', 1900 + ton * 130, 5); perc(s.gain, t + 0.012, 0.5 * k, 0.002, 0.17); r.connect(s).connect(out); noise(ctx, t + 0.012, 0.2, r, 0.5 + ton * 0.11);
    return 0.3;
  },
  westLand: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT), z = gain(ctx, SILENT), f = filter(ctx, 'lowpass', 1500);
    perc(g.gain, t, 1 * k, 0.002, 0.26); g.connect(out); tone(ctx, 'sine', 95, t, 0.3, g).frequency.exponentialRampToValueAtTime(42, t + 0.2);
    perc(z.gain, t, 0.7 * k, 0.001, 0.16); f.connect(z).connect(out); noise(ctx, t, 0.2, f, 0.7);
    // Die Federung quietscht nach
    for (let i = 0; i < 3; i++) { const h = gain(ctx, SILENT), a = t + 0.14 + i * 0.12; perc(h.gain, a, 0.12 / (i + 1), 0.01, 0.08); h.connect(filter(ctx, 'bandpass', 1500, 3)).connect(out); tone(ctx, 'sawtooth', i % 2 ? 620 : 780, a, 0.1, h).frequency.linearRampToValueAtTime(i % 2 ? 760 : 610, a + 0.08); }
    return 0.6;
  },
  westHup: ({ ctx, out, t }, k, ton) => {
    // ton 0: ein frecher Huper beim Absprung, ton 1: zweimal kleinlautes Piepen beim Einparken
    for (const a of ton ? [0, 0.17] : [0]) { const g = gain(ctx, SILENT), f = filter(ctx, 'lowpass', ton ? 2600 : 1800), l = ton ? 0.09 : 0.2; g.gain.setValueAtTime(SILENT, t + a); g.gain.linearRampToValueAtTime(0.2 * k, t + a + 0.012); g.gain.setValueAtTime(0.2 * k, t + a + l); g.gain.exponentialRampToValueAtTime(SILENT, t + a + l + 0.05); g.connect(f).connect(out); for (const h of ton ? [988] : [392, 494]) tone(ctx, 'square', h, t + a, l + 0.06, g); }
    return 0.45;
  },
  westSchleif: ({ ctx, out, t }, k) => { const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 2300, 3); g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(0.34 * k, t + 0.03); g.gain.linearRampToValueAtTime(SILENT, t + 0.17); f.connect(g).connect(out); noise(ctx, t, 0.18, f, t * 7); const o = gain(ctx, SILENT); perc(o.gain, t, 0.05 * k, 0.02, 0.12); o.connect(out); tone(ctx, 'sawtooth', 410, t, 0.16, o); return 0.19; },
  westKrach: ({ ctx, out, t }, k) => { for (const [i, f] of [900, 2100, 480].entries()) { const g = gain(ctx, SILENT), b = filter(ctx, 'bandpass', f, 1.6), a = t + i * 0.03; perc(g.gain, a, 0.9 * k, 0.001, 0.16 + 0.05 * i); b.connect(g).connect(out); noise(ctx, a, 0.26, b, i * 0.4); } const g = gain(ctx, SILENT); perc(g.gain, t, 0.9 * k, 0.002, 0.2); g.connect(out); tone(ctx, 'sine', 110, t, 0.24, g).frequency.exponentialRampToValueAtTime(45, t + 0.18); return 0.35; },
  // Die Hupe rutscht beim Absturz nach unten weg.
  westWeg: ({ ctx, out, t }) => { const g = gain(ctx, SILENT), f = filter(ctx, 'lowpass', 1700); g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(0.18, t + 0.03); g.gain.setValueAtTime(0.18, t + 0.7); g.gain.exponentialRampToValueAtTime(SILENT, t + 1.3); g.connect(f).connect(out); for (const h of [392, 494]) tone(ctx, 'square', h, t, 1.35, g).frequency.exponentialRampToValueAtTime(h * 0.34, t + 1.25); return 1.35; },
  westQuietsch: ({ ctx, out, t }, k) => { const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 1450, 9); g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(0.8 * k, t + 0.05); g.gain.exponentialRampToValueAtTime(SILENT, t + 0.5); f.frequency.setValueAtTime(1300, t); f.frequency.linearRampToValueAtTime(1750, t + 0.4); f.connect(g).connect(out); noise(ctx, t, 0.52, f, 0.2); return 0.55; },
};
