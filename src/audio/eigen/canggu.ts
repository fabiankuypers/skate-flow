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
};
