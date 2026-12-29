/** Regenbogen: Schere durch Papier, das Ausschneiden, und kleine Stimmen der Papierkerle. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

export const REGENBOGEN_KLAENGE: Readonly<Record<string, Klangbau>> = {
  regenSchnipp: ({ ctx, out, t }, k, ton) => {
    // Eine Klinge gleitet, dann schließt die Schere
    const f = filter(ctx, 'bandpass', ton ? 3300 : 2800, 1.6), g = gain(ctx, SILENT), z = gain(ctx, SILENT);
    perc(g.gain, t, 0.3 * k, 0.03, 0.06); f.connect(g).connect(out); noise(ctx, t, 0.1, f, ton * 0.13);
    perc(z.gain, t + 0.055, 0.12 * k, 0.001, 0.03); z.connect(out); tone(ctx, 'triangle', ton ? 2350 : 2050, t + 0.05, 0.05, z);
    return 0.11;
  },
  regenRatsch: ({ ctx, out, t }, k) => {
    const f = filter(ctx, 'bandpass', 1300, 0.9), g = gain(ctx, SILENT);
    f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(4200, t + 0.26);
    perc(g.gain, t, 0.85 * k, 0.12, 0.2); f.connect(g).connect(out); noise(ctx, t, 0.34, f, 0.4);
    // Kräftiges Papier: Es reißt in kleinen Rucken, mit etwas Körper darunter
    for (let i = 0; i < 7; i++) { const r = gain(ctx, SILENT), b = filter(ctx, 'bandpass', 620 + i * 260, 1.1); perc(r.gain, t + 0.02 + i * 0.036, 0.6 * k, 0.002, 0.03); b.connect(r).connect(out); noise(ctx, t + 0.02 + i * 0.036, 0.04, b, i * 0.31); }
    return 0.36;
  },
  regenPlopp: ({ ctx, out, t }, k, ton) => {
    const a = t + 0.3, g = gain(ctx, SILENT); perc(g.gain, a, 0.7 * k, 0.004, 0.12); g.connect(out);
    tone(ctx, 'sine', 260, a, 0.15, g).frequency.exponentialRampToValueAtTime(900, a + 0.08);
    // „Juhu!“: zwei quietschende Silben
    for (const [i, h] of [1, 1.5].entries()) { const s = a + 0.14 + i * 0.15, v = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 1150 + i * 350, 3), n = 330 * h * 2 ** (ton / 12); perc(v.gain, s, 1.15 * k, 0.02, 0.15); f.connect(v).connect(out); const o = tone(ctx, 'sawtooth', n, s, 0.2, f); o.frequency.setValueAtTime(n, s); o.frequency.exponentialRampToValueAtTime(n * 1.22, s + 0.13); }
    return 0.85;
  },
  regenHui: ({ ctx, out, t }, k, ton) => {
    const v = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 1300, 2.5), n = 420 * 2 ** (ton / 12);
    perc(v.gain, t, 0.9 * k, 0.05, 0.5); f.connect(v).connect(out);
    const o = tone(ctx, 'sawtooth', n, t, 0.6, f); o.frequency.setValueAtTime(n, t); o.frequency.exponentialRampToValueAtTime(n * 1.9, t + 0.28); o.frequency.exponentialRampToValueAtTime(n * 0.9, t + 0.56);
    return 0.62;
  },
};
