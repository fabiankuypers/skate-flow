/** src/mehr/klang.ts: Feuer zu zweit: Abschuss, Einschlag und die Bestätigung für den, der getroffen hat. Alles erzeugt, keine Dateien. */
import { filter, gain, noise, perc, SILENT, tone, type Dest } from '../audio/synth';
import type { Klangbau } from '../audio/eigen';

const zisch = ({ ctx, out, t }: Dest, k: number, ab: number, bis: number, dauer: number, anlauf: number): void => {
  const g = gain(ctx, SILENT), f = filter(ctx, 'bandpass', ab, 0.7);
  g.gain.setValueAtTime(SILENT, t); g.gain.linearRampToValueAtTime(k, t + anlauf); g.gain.exponentialRampToValueAtTime(SILENT, t + dauer);
  f.frequency.setValueAtTime(ab, t); f.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  f.connect(g).connect(out); noise(ctx, t, dauer, f, t * 3);
};
const schlag = ({ ctx, out, t }: Dest, art: OscillatorType, k: number, ab: number, bis: number, dauer: number): void => { const g = gain(ctx, SILENT); perc(g.gain, t, k, 0.005, dauer); g.connect(out); tone(ctx, art, ab, t, dauer * 1.1, g).frequency.exponentialRampToValueAtTime(bis, t + dauer * 0.8); };

export const MEHR_KLAENGE: Readonly<Record<string, Klangbau>> = {
  // ton = 1 bis 3: Jeder Ball einer Salve klingt etwas höher.
  mehrSchuss: (d, k, n) => { const h = 1.12 ** n; zisch(d, 0.55 + 0.4 * k, 420 * h, 2600 * h, 0.42, 0.03); schlag(d, 'sawtooth', 0.16 + 0.12 * k, 210 * h, 70, 0.22); schlag(d, 'sine', 0.5 + 0.4 * k, 150, 48, 0.3); return 0.45; },
  mehrKnall: (d, k) => { zisch(d, 0.8 + 0.4 * k, 1800, 160, 0.55 + 0.3 * k, 0.008); schlag(d, 'sine', 0.9 + 0.5 * k, 130, 34, 0.5 + 0.3 * k); schlag(d, 'triangle', 0.3, 320, 90, 0.16); return 0.9; },
  mehrPuff: (d, k) => { zisch(d, 0.3 + 0.2 * k, 1200, 300, 0.2, 0.01); return 0.22; },
  // Krone: Fanfare für den neuen Träger, drei fallende Töne, wenn sie ein anderer hat, ein Scheppern, wenn sie vom Kopf fliegt.
  kroneDa: (d, k) => { [523, 659, 784, 1047].forEach((f, i) => { const s = { ...d, t: d.t + i * 0.075 }; schlag(s, 'sawtooth', 0.16 * k, f, f, i === 3 ? 0.5 : 0.13); schlag(s, 'triangle', 0.5 * k, f, f, i === 3 ? 0.6 : 0.15); }); return 0.9; },
  kroneWeg: (d, k) => { [784, 622, 415].forEach((f, i) => schlag({ ...d, t: d.t + i * 0.11 }, 'triangle', 0.55 * k, f, f * 0.97, i === 2 ? 0.45 : 0.16)); return 0.75; },
  kroneFaellt: (d, k) => { [2093, 2637, 1760, 2349].forEach((f, i) => schlag({ ...d, t: d.t + [0, 0.05, 0.17, 0.26][i]! }, 'triangle', (0.42 - i * 0.07) * k, f, f * 0.99, 0.34)); return 0.65; },
  // Zwei helle Töne nach oben: Dein Ball hat gesessen.
  mehrSitzt: (d) => { schlag(d, 'triangle', 0.55, 880, 880, 0.14); schlag({ ...d, t: d.t + 0.09 }, 'triangle', 0.6, 1320, 1320, 0.26); return 0.4; },
};
