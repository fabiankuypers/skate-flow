/** Kronenturm: Aufzugglocke je Stockwerk, die Krone im Anflug, Bürostühle und das große Lichtaus. */
import { SILENT, ahr, filter, gain, mtof, noise, perc, tone, type Dest } from '../synth';
import type { Klangbau } from './index';

/** Glocke aus drei unreinen Teiltönen. */
function glocke({ ctx, out, t }: Dest, ab: number, f: number, k: number, lang: number): void {
  for (const [m, l, d] of [[1, 1, 1], [2.76, 0.42, 0.5], [5.4, 0.16, 0.22]] as const) { const g = gain(ctx, SILENT); perc(g.gain, t + ab, k * l, 0.003, lang * d); g.connect(out); tone(ctx, 'sine', f * m, t + ab, lang * d + 0.05, g); }
}
const STUFEN = [0, 2, 4, 7, 9];
export const KRONENTURM_KLAENGE: Readonly<Record<string, Klangbau>> = {
  turmSeil: ({ ctx, t, out }, k) => {
    const b = filter(ctx, 'bandpass', 400, 6), g = gain(ctx, SILENT);
    b.frequency.setValueAtTime(410, t); b.frequency.exponentialRampToValueAtTime(3600, t + 0.49);
    g.gain.linearRampToValueAtTime(0.42 * k, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    b.connect(g).connect(out); noise(ctx, t, 0.6, b);
    return 0.6;
  },
  /** ton = Reihe 1 bis 15: steigt über drei Oktaven, dazu das Schalterrelais. */
  turmReihe: (d, k, ton) => {
    const n = Math.max(0, ton - 1), f = mtof(57 + 12 * Math.floor(n / 5) + STUFEN[n % 5]!);
    const g = gain(d.ctx, SILENT), b = filter(d.ctx, 'bandpass', 1900, 1.4);
    perc(g.gain, d.t, 0.5 * k, 0.001, 0.035); b.connect(g).connect(d.out); noise(d.ctx, d.t, 0.05, b, n * 0.1);
    glocke(d, 0.03, f, 0.3 * k * (1 - n * 0.025), 0.9);
    return 1;
  },
  /** Die Krone reißt sich los und kommt näher. */
  turmKrone: (d, k) => {
    const { ctx, out, t } = d, g = gain(ctx, SILENT), b = filter(ctx, 'bandpass', 260, 1.8);
    b.frequency.setValueAtTime(240, t); b.frequency.exponentialRampToValueAtTime(2300, t + 1.75);
    ahr(g.gain, t, 0.5 * k, 1.3, 0.4, 0.2); b.connect(g).connect(out); noise(ctx, t, 1.95, b);
    for (const [i, m] of [50, 57, 62, 66, 69, 74].entries()) { const h = gain(ctx, SILENT), l = filter(ctx, 'lowpass', 1500); ahr(h.gain, t + i * 0.22, 0.09 * k, 0.12, 1.7 - i * 0.22, 0.25); l.connect(h).connect(out); tone(ctx, 'sawtooth', mtof(m), t + i * 0.22, 2.2 - i * 0.22, l, i % 2 ? 6 : -6); }
    return 2.2;
  },
  /** Sie sitzt: heller Akkord mit Glocken. */
  turmSitzt: (d, k) => {
    const { ctx, out, t } = d;
    for (const [i, m] of [50, 62, 66, 69, 74, 78].entries()) { const h = gain(ctx, SILENT), l = filter(ctx, 'lowpass', 2600); ahr(h.gain, t, 0.12 * k, 0.015, 0.45, 0.8); l.connect(h).connect(out); tone(ctx, 'sawtooth', mtof(m), t, 1.4, l, i % 2 ? 7 : -7); }
    for (const [i, m] of [86, 90, 93, 98].entries()) glocke(d, i * 0.075, mtof(m), 0.16 * k, 0.8);
    return 1.4;
  },
  /** Rollen quietschen kurz, dann klackt die Lehne. ton 0 bis 2 = Stuhl. */
  turmStuhl: ({ ctx, out, t }, k, ton) => {
    const g = gain(ctx, SILENT), o = tone(ctx, 'triangle', 900 + ton * 140, t, 0.32, g);
    o.frequency.linearRampToValueAtTime(1350 + ton * 160, t + 0.1); o.frequency.linearRampToValueAtTime(980, t + 0.3);
    perc(g.gain, t, 0.13 * k, 0.05, 0.25); g.connect(out);
    const h = gain(ctx, SILENT), b = filter(ctx, 'bandpass', 420, 1.2); perc(h.gain, t, 0.5 * k, 0.12, 0.3); b.connect(h).connect(out); noise(ctx, t, 0.45, b, ton * 0.3);
    const c = gain(ctx, SILENT); perc(c.gain, t + 0.42, 0.55 * k, 0.002, 0.06); c.connect(out); tone(ctx, 'triangle', 240, t + 0.42, 0.08, c);
    return 0.52;
  },
  /** Goldreif schlägt auf und kreiselt. ton = der wievielte Aufschlag. */
  turmRollt: (d, k, ton) => { glocke(d, 0, 640 + ton * 45, 0.34 * k, 0.7); glocke(d, 0.05, 1010 + ton * 60, 0.18 * k, 0.5); return 0.8; },
  /** Der Strom fällt weg: tiefer Ton sackt ab, die Relais fallen nacheinander. */
  turmAus: ({ ctx, out, t }, k) => {
    const g = gain(ctx, SILENT), l = filter(ctx, 'lowpass', 900), o = tone(ctx, 'sawtooth', 190, t, 1.6, l);
    o.frequency.exponentialRampToValueAtTime(34, t + 1.5); ahr(g.gain, t, 0.26 * k, 0.02, 0.5, 1); l.connect(g).connect(out);
    for (let i = 0; i < 8; i++) { const c = gain(ctx, SILENT), b = filter(ctx, 'bandpass', 1700 - i * 130, 1.4); perc(c.gain, t + 0.1 + i * 0.15, 0.4 * k, 0.001, 0.05); b.connect(c).connect(out); noise(ctx, t + 0.1 + i * 0.15, 0.07, b, i * 0.2); }
    return 1.7;
  },
};
