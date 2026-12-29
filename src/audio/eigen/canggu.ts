/** Canggu: Die Begleitwelle rauscht heran, wächst mit einem Tonsprung und bricht. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Dest } from '../synth';
import type { Klangbau } from './index';

const rausch = ({ ctx, out, t }: Dest, kraft: number, von: number, bis: number, dauer: number): void => {
  const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', von, 0.6);
  g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(kraft, t + dauer * 0.35); g.gain.exponentialRampToValueAtTime(SILENT, t + dauer);
  f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(bis, t + dauer * 0.6);
  f.connect(g).connect(out); noise(ctx, t, dauer, f, t * 3);
};
const hopp = ({ ctx, out, t }: Dest, f0: number, f1: number, k: number): void => { const g = gain(ctx, SILENT); perc(g.gain, t, k, 0.006, 0.16); g.connect(out); tone(ctx, 'sine', f0, t, 0.2, g).frequency.exponentialRampToValueAtTime(f1, t + 0.12); };

export const CANGGU_KLAENGE: Readonly<Record<string, Klangbau>> = {
  cangguDa: (d, k) => { rausch(d, 0.55 * k, 300, 1700, 1); hopp({ ...d, t: d.t + 0.3 }, 240, 620, 0.4); hopp({ ...d, t: d.t + 0.42 }, 330, 830, 0.35); return 1; },
  // Jeder neue Mitfahrer bekommt einen Ton mehr.
  cangguMehr: (d, k, ton) => { rausch(d, 0.5 * k, 400, 2300, 0.8); for (let i = 0; i <= ton; i++) { const g = gain(d.ctx, SILENT), a = d.t + 0.08 + i * 0.09, f = 392 * 2 ** ([0, 4, 7, 12][i]! / 12); perc(g.gain, a, 0.3, 0.004, 0.24); g.connect(d.out); tone(d.ctx, 'triangle', f, a, 0.28, g); tone(d.ctx, 'sine', f * 2, a, 0.2, g); } return 0.85; },
  cangguRausch: (d, k) => { rausch(d, 0.5 * k, 400, 2300, 0.8); return 0.8; },
  cangguWeg: (d, k) => { rausch(d, 0.35 * k, 1300, 260, 0.6); return 0.6; },
  cangguBruch: (d, k) => { rausch(d, 0.95 * k, 2400, 260, 1.3); const g = gain(d.ctx, SILENT); perc(g.gain, d.t, 0.8 * k, 0.004, 0.3); g.connect(d.out); tone(d.ctx, 'sine', 120, d.t, 0.34, g).frequency.exponentialRampToValueAtTime(40, d.t + 0.24); return 1.3; },
  cangguPlopp: (d, k, ton) => { hopp(d, 260 * 2 ** (ton / 12), 130 * 2 ** (ton / 12), 0.45 * k); return 0.2; },
  // Wohnzimmer: Alle ziehen gleichzeitig die Luft ein und juchzen auf.
  cangguSchreck: (d, k) => {
    rausch(d, 0.5 * k, 900, 3200, 0.35);
    for (const [i, f] of [330, 415, 540, 690].entries()) {
      const a = d.t + 0.05 + i * 0.035, g = gain(d.ctx, SILENT), form = filter(d.ctx, 'bandpass', 1150 + i * 130, 1.4);
      g.gain.setValueAtTime(SILENT, a); g.gain.linearRampToValueAtTime(0.34 * k, a + 0.05); g.gain.setValueAtTime(0.34 * k, a + 0.3); g.gain.exponentialRampToValueAtTime(SILENT, a + 0.75);
      form.connect(g).connect(d.out);
      const o = tone(d.ctx, 'sawtooth', f, a, 0.8, form).frequency; o.exponentialRampToValueAtTime(f * 1.75, a + 0.16); o.exponentialRampToValueAtTime(f * 1.2, a + 0.72);
    }
    return 1;
  },
  cangguPopcorn: (d, k) => { for (let i = 0; i < 16; i++) hopp({ ...d, t: d.t + i * 0.05 + 0.03 * Math.sin(i * 7.1) }, 900 + 420 * Math.sin(i * 3.7), 420, 0.13 * k); return 1.1; },
  cangguMiau: (d, k) => {
    const g = gain(d.ctx, SILENT), form = filter(d.ctx, 'bandpass', 900, 2.2);
    g.gain.setValueAtTime(SILENT, d.t); g.gain.linearRampToValueAtTime(0.6 * k, d.t + 0.06); g.gain.exponentialRampToValueAtTime(SILENT, d.t + 0.7);
    form.frequency.setValueAtTime(900, d.t); form.frequency.linearRampToValueAtTime(2300, d.t + 0.2); form.frequency.linearRampToValueAtTime(800, d.t + 0.65);
    form.connect(g).connect(d.out);
    const f = tone(d.ctx, 'sawtooth', 520, d.t, 0.72, form).frequency; f.exponentialRampToValueAtTime(980, d.t + 0.18); f.exponentialRampToValueAtTime(430, d.t + 0.68);
    return 0.75;
  },
  cangguTeller: (d, k) => {
    for (let i = 0; i < 9; i++) { const a = d.t + i * 0.055 * (1 + 0.3 * Math.sin(i * 5)), g = gain(d.ctx, SILENT); perc(g.gain, a, 0.22 * k * (1 - i * 0.07), 0.002, 0.16); g.connect(d.out); for (const m of [1, 2.71]) tone(d.ctx, 'triangle', (1700 + 900 * Math.sin(i * 4.3)) * m, a, 0.2, g); }
    const f = filter(d.ctx, 'highpass', 2600, 0.7), g = gain(d.ctx, SILENT); perc(g.gain, d.t, 0.3 * k, 0.002, 0.3); f.connect(g).connect(d.out); noise(d.ctx, d.t, 0.34, f, 1.7);
    return 0.9;
  },
  // Die Zeit wird zäh und läuft danach wieder los.
  cangguLupeAn: (d, k) => { rausch(d, 0.4 * k, 2600, 180, 0.9); const g = gain(d.ctx, SILENT); perc(g.gain, d.t, 0.55 * k, 0.03, 0.9); g.connect(d.out); tone(d.ctx, 'sine', 190, d.t, 1, g).frequency.exponentialRampToValueAtTime(42, d.t + 0.7); return 1; },
  cangguLupeAus: (d, k) => { rausch(d, 0.4 * k, 260, 3000, 0.5); return 0.5; },
};
