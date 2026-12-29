/** Freibad: Einschlag, Schwall, Notentafeln, Trillerpfeife, Schwimmtiere. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Klangbau } from './index';

export const NORTHSIDE_KLAENGE: Readonly<Record<string, Klangbau>> = {
  platsch: ({ ctx, out, t }, k) => {
    const w = gain(ctx, SILENT), z = gain(ctx, SILENT), f = filter(ctx, 'lowpass', 5200, 0.6);
    perc(w.gain, t, 0.95 * (0.4 + 0.6 * k), 0.004, 0.24); w.connect(out);
    tone(ctx, 'sine', 128 - 40 * k, t, 0.3, w).frequency.exponentialRampToValueAtTime(38, t + 0.16);
    f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.35 + 0.5 * k);
    perc(z.gain, t + 0.02, 0.5 * (0.35 + 0.65 * k), 0.03, 0.3 + 0.7 * k); f.connect(z).connect(out);
    noise(ctx, t, 0.6 + 0.8 * k, f, t * 3);
    // Tropfen fallen nach
    for (let i = 0; i < 3 + Math.round(5 * k); i++) { const g = gain(ctx, SILENT), a = t + 0.22 + i * 0.075 + ((i * 7) % 5) * 0.012; perc(g.gain, a, 0.09, 0.002, 0.06); g.connect(out); tone(ctx, 'sine', 900 + ((i * 397) % 900), a, 0.08, g).frequency.exponentialRampToValueAtTime(1900 + ((i * 211) % 900), a + 0.05); }
    return 1 + k;
  },
  schwall: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 260, 0.7);
    g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(0.7 * k, t + 0.7); g.gain.exponentialRampToValueAtTime(SILENT, t + 1.7);
    f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(1900, t + 1.2);
    f.connect(g).connect(out); noise(ctx, t, 1.75, f, t); return 1.8;
  },
  tafel: ({ ctx, out, t }, k, ton) => {
    const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', 1500 + 260 * ton, 1.6);
    perc(g.gain, t, 0.75 * k, 0.001, 0.07); f.connect(g).connect(out); noise(ctx, t, 0.09, f, ton * 0.3);
    const h = gain(ctx, SILENT); perc(h.gain, t, 0.28 * k, 0.002, 0.1); h.connect(out); tone(ctx, 'triangle', 330 * 2 ** ((ton * 4) / 12), t, 0.12, h); return 0.15;
  },
  jubel: ({ ctx, out, t }) => {
    [0, 4, 7, 12, 16].forEach((n, i) => { const g = gain(ctx, SILENT), a = t + i * 0.075; perc(g.gain, a, 0.24, 0.006, i === 4 ? 0.9 : 0.28); g.connect(out); tone(ctx, 'triangle', 523.25 * 2 ** (n / 12), a, 1, g); tone(ctx, 'sine', 1046.5 * 2 ** (n / 12), a, 1, g); });
    return 1.4;
  },
  pfiff: ({ ctx, out, t }) => {
    // Trillerpfeife: zwei dichte Töne, die Kugel darin trillert
    const g = gain(ctx, SILENT), tr = gain(ctx, 0.5), l = ctx.createOscillator(), lt = gain(ctx, 0.5);
    g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(0.24, t + 0.02); g.gain.setValueAtTime(0.24, t + 0.42); g.gain.exponentialRampToValueAtTime(SILENT, t + 0.55);
    l.frequency.value = 34; l.connect(lt).connect(tr.gain); l.start(t); l.stop(t + 0.6);
    tr.connect(g).connect(out); tone(ctx, 'sine', 2480, t, 0.6, tr); tone(ctx, 'sine', 2610, t, 0.6, tr); return 0.6;
  },
  schirm: ({ ctx, out, t }) => { const g = gain(ctx, SILENT), f = filter(ctx, 'lowpass', 900); perc(g.gain, t, 0.9, 0.012, 0.13); f.connect(g).connect(out); noise(ctx, t, 0.2, f, 0.4); return 0.2; },
  schnorchel: ({ ctx, out, t }) => { for (let i = 0; i < 6; i++) { const g = gain(ctx, SILENT), a = t + i * 0.085; perc(g.gain, a, 0.3, 0.006, 0.07); g.connect(out); tone(ctx, 'sine', 210 + 40 * (i % 3), a, 0.09, g).frequency.exponentialRampToValueAtTime(480 + 70 * (i % 2), a + 0.07); } return 0.7; },
  quietsch: ({ ctx, out, t }, k, ton) => { const g = gain(ctx, SILENT), f = 720 * 2 ** (ton / 24); perc(g.gain, t, 0.26 * k, 0.008, 0.17); g.connect(filter(ctx, 'bandpass', f * 2, 1.2)).connect(out); const o = tone(ctx, 'sawtooth', f, t, 0.22, g); o.frequency.linearRampToValueAtTime(f * 1.7, t + 0.06); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.2); return 0.25; },
  plopp: ({ ctx, out, t }, k, ton) => { const g = gain(ctx, SILENT); perc(g.gain, t, 0.5 * k, 0.003, 0.12); g.connect(out); tone(ctx, 'sine', 190 * 2 ** (ton / 18), t, 0.15, g).frequency.exponentialRampToValueAtTime(95, t + 0.1); return 0.18; },
};
