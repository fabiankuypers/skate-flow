/** Verrückte Flüge (look/weit/reisenBild.ts): Gong, Aufpusten, Luftballon mit Loch, Wal, Padel-Krabben und Hupen. */
import { SILENT, filter, gain, noise, perc, tone } from '../synth';
import type { Dest } from '../synth';
import type { Klangbau } from './index';

const blas = ({ ctx, out, t }: Dest, k: number, f0: number, f1: number, dauer: number, guete = 0.8, art: BiquadFilterType = 'bandpass'): void => {
  const g = gain(ctx, SILENT), f = filter(ctx, art, f0, guete);
  g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(k, t + dauer * 0.25); g.gain.exponentialRampToValueAtTime(SILENT, t + dauer);
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dauer * 0.8);
  f.connect(g).connect(out); noise(ctx, t, dauer, f, t * 3);
};
/** Lippen, Ballonhals, Rülpser: Sägezahn, dessen Lautstärke schnell flattert. */
const flatter = ({ ctx, out, t }: Dest, k: number, f0: number, f1: number, dauer: number, hz: number, offen: number): void => {
  const g = gain(ctx, SILENT), z = gain(ctx, 0.55), f = filter(ctx, 'lowpass', offen, 1.6);
  g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(k, t + 0.02); g.gain.setValueAtTime(k, t + dauer * 0.75); g.gain.exponentialRampToValueAtTime(SILENT, t + dauer);
  const lfo = gain(ctx, 0.45); lfo.connect(z.gain); tone(ctx, 'square', hz, t, dauer, lfo).frequency.linearRampToValueAtTime(hz * (f1 < f0 ? 0.7 : 1.3), t + dauer);
  f.connect(z).connect(g).connect(out);
  const o = tone(ctx, 'sawtooth', f0, t, dauer, f).frequency; o.exponentialRampToValueAtTime(f1, t + dauer);
};
const ton = ({ ctx, out, t }: Dest, art: OscillatorType, k: number, f0: number, f1: number, dauer: number): void => { const g = gain(ctx, SILENT); perc(g.gain, t, k, 0.006, dauer); g.connect(out); tone(ctx, art, f0, t, dauer * 1.1, g).frequency.exponentialRampToValueAtTime(f1, t + dauer * 0.8); };

export const REISEN_KLAENGE: Readonly<Record<string, Klangbau>> = {
  // Tiefer Schlag mit schwebenden Obertönen, dazu ein kurzer Scheppern-Anfang.
  reiseGong: (d, k) => {
    for (const [m, a, l] of [[1, 0.6, 4.2], [1.006, 0.4, 4], [1.51, 0.34, 3.2], [2.03, 0.3, 2.6], [2.74, 0.24, 2], [3.76, 0.16, 1.4], [5.1, 0.1, 0.9]] as const) { const g = gain(d.ctx, SILENT); perc(g.gain, d.t, a * k, 0.008, l); g.connect(d.out); tone(d.ctx, 'sine', 74 * m, d.t, l * 1.05, g); }
    blas(d, 0.5 * k, 2600, 500, 0.5);
    return 4.4;
  },
  // Pusten und quietschendes Gummi, je Stoß höher.
  reisePust: (d, k, n) => { blas(d, 0.6 * k, 700, 1700, 0.24); ton({ ...d, t: d.t + 0.05 }, 'triangle', 0.4 * k, 340 * 1.32 ** n, 620 * 1.32 ** n, 0.2); return 0.3; },
  // Luft entweicht: flatternder Ballonhals, die Höhe eiert.
  reiseFurz: (d, k, n) => { const f = 150 * 2 ** (n / 12); flatter(d, 0.42 * k, f * 1.12, f * 0.88, 0.34, 34 + n, 2200); blas(d, 0.2 * k, 3000, 2200, 0.34); return 0.36; },
  reiseSchnarch: (d, k) => { flatter(d, 0.3 * k, 62, 86, 1.1, 21, 520); blas({ ...d, t: d.t + 1.4 }, 0.16 * k, 1500, 600, 1.1); return 2.6; },
  reiseSchluck: (d, k) => { blas(d, 0.7 * k, 1500, 160, 0.3); ton({ ...d, t: d.t + 0.12 }, 'sine', 0.9 * k, 420, 90, 0.3); ton({ ...d, t: d.t + 0.36 }, 'sine', 0.8 * k, 130, 260, 0.2); return 0.7; },
  reiseBlubb: (d, k) => { for (let i = 0; i < 5; i++) ton({ ...d, t: d.t + i * 0.09 }, 'sine', 0.4 * k, 130 + 50 * Math.sin(i * 3), 330 + 90 * Math.sin(i * 5), 0.12); return 0.6; },
  reiseFontaene: (d, k) => { blas(d, 1 * k, 420, 3600, 1.5); ton(d, 'sine', 0.8 * k, 90, 540, 0.4); return 1.6; },
  reiseRuelps: (d, k) => { flatter(d, 0.75 * k, 96, 58, 0.85, 27, 900); return 0.9; },
  reisePlopp: (d, k) => { ton(d, 'triangle', 0.8 * k, 620, 210, 0.13); ton(d, 'square', 0.16 * k, 1250, 640, 0.05); blas(d, 0.5 * k, 2400, 900, 0.09); return 0.2; },
  // Quietscheente: zwei nasale Silben, die zweite tiefer; n = Halbtöne.
  reiseQuak: (d, k, n) => {
    for (const [a, l, m] of [[0, 0.13, 1.12], [0.15, 0.26, 1]] as const) {
      const t = d.t + a, f0 = 330 * m * 2 ** (n / 12), g = gain(d.ctx, SILENT), form = filter(d.ctx, 'bandpass', 1150, 2.4), nase = filter(d.ctx, 'bandpass', 2500, 3);
      g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(0.8 * k, t + 0.018); g.gain.exponentialRampToValueAtTime(SILENT, t + l);
      form.connect(g); nase.connect(g); g.connect(d.out);
      const o = tone(d.ctx, 'sawtooth', f0, t, l + 0.02, form); o.connect(nase); o.frequency.linearRampToValueAtTime(f0 * 1.18, t + l * 0.3); o.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + l);
    }
    return 0.45;
  },
  // Wasser schießt durch die Rinne.
  reiseRausch: (d, k) => { blas(d, 0.42 * k, 900, 1900, 0.75, 0.5); blas({ ...d, t: d.t + 0.1 }, 0.2 * k, 3600, 2400, 0.6); return 0.8; },
  // Ein ganzer Strand macht „Uuuh“.
  reiseUuh: (d, k) => {
    for (const [i, f] of [175, 208, 233, 262, 311].entries()) {
      const a = d.t + i * 0.03, g = gain(d.ctx, SILENT), form = filter(d.ctx, 'bandpass', 480 + i * 40, 2.2);
      g.gain.setValueAtTime(SILENT, a); g.gain.linearRampToValueAtTime(0.4 * k, a + 0.22); g.gain.exponentialRampToValueAtTime(SILENT, a + 1.3);
      form.connect(g).connect(d.out);
      const o = tone(d.ctx, 'sawtooth', f * 0.92, a, 1.35, form).frequency; o.linearRampToValueAtTime(f * 1.12, a + 0.4); o.linearRampToValueAtTime(f * 0.8, a + 1.3);
    }
    return 1.5;
  },
  reiseHupe: (d, k) => { for (const a of [0, 0.22, 0.5]) for (const f of [440, 554]) { const g = gain(d.ctx, SILENT), t = d.t + a; g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(0.2 * k, t + 0.012); g.gain.setValueAtTime(0.2 * k, t + (a === 0.5 ? 0.42 : 0.12)); g.gain.exponentialRampToValueAtTime(SILENT, t + (a === 0.5 ? 0.5 : 0.17)); g.connect(d.out); tone(d.ctx, 'square', f, t, 0.55, g); } return 1.1; },
};
