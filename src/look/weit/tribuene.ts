/** src/look/weit/tribuene.ts: Stahltribünen mit Zeltdach, außen an die Startebene der Regenbogendruckerei geschraubt. Nur Bild, keine Kollision. */
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { coconut } from '../tropenFlora';
import { gittermast } from './bau';

const ALU = '#aeb3ba', DUNKEL = '#23242b', HOLZ = '#7b6148', LICHT = '#ffd2a0';
const STUFE = 0.46, TIEF = 0.92, GANG = 1.5, REIHEN = 6;

interface Tribuene { readonly o: P3; readonly n: P3; readonly halb: number; readonly farben: readonly [Tint, Tint] }
/** Schräg an den beiden vorderen Ecken der Startebene, mit Blick auf den Startplatz. Einzugsband, frische Bahn und der Sprung zur ersten Dose bleiben frei. */
const TRIBUENEN: readonly Tribuene[] = [
  { o: [37.4, 44, -75.4], n: [0.8, 0, -0.6], halb: 14, farben: ['#8e2f3c', '#d9b184'] },
  { o: [112, 44, -67], n: [-0.5, 0, -0.866], halb: 12, farben: ['#27596b', '#d9b184'] },
];
/** Treppengänge: Dort steht niemand. */
const gaenge = (halb: number): readonly number[] => [-halb / 3, halb / 3];

/** Plätze im Format von MENGE_ORTE: x, y, z, Blick, Dekor, Gruppe. */
export function tribuenenPlaetze(): number[][] {
  const out: number[][] = [], r = rng(811);
  TRIBUENEN.forEach(({ o, n, halb }, t) => {
    const f = new Frame(o, n), blick = Math.atan2(n[0], n[2]);
    for (let i = 0; i < REIHEN; i++) for (let a = -halb + 0.8; a < halb - 0.6; a += 0.72) {
      if (gaenge(halb).some((g) => Math.abs(g - a) < 0.95) || r() > 0.26) continue;
      const p = f.p(a + (r() - 0.5) * 0.25, STUFE * (i + 1), -GANG - TIEF * i - 0.36);
      out.push([p[0], p[1], p[2], blick, 1, 400 + t * 100 + i * 12 + Math.floor((a + halb) / 3.5)]);
    }
  });
  return out;
}

function bauen(k: Kit, { o, n, halb, farben }: Tribuene, unten: number): void {
  const f = new Frame(o, n), hinten = -GANG - TIEF * REIHEN, oben = STUFE * REIHEN, r = rng(Math.round(o[0]));
  // Laufgang aus Gitterrost, davor ein Geländer mit bespanntem Banner
  k.box('galv', f, -halb, halb, -0.1, -0.02, -GANG, -0.02, '#7d828a');
  for (let i = 0, m = Math.round(halb * 2 / 2.4); i < m; i++) {
    const a = -halb + (i * 2 * halb) / m, b = a + (2 * halb) / m;
    k.tube('galv', [f.p(a, 0, -0.3), f.p(a, 1.12, -0.3)], 0.028, 8, ALU);
    k.box('cloth', f, a + 0.05, b - 0.05, 0.16, 0.98, -0.31, -0.29, scale(farben[i % 2]!, i % 2 ? 0.8 : 1));
    // Kabelbinder an den Ecken halten das Tuch
    for (const y of [0.18, 0.96]) k.box('guss', f, a - 0.03, a + 0.07, y - 0.012, y + 0.012, -0.32, -0.28, '#17181c');
  }
  k.tube('galv', [f.p(halb, 0, -0.3), f.p(halb, 1.12, -0.3)], 0.028, 8, ALU);
  for (const y of [0.1, 1.12]) k.tube('galv', [f.p(-halb, y, -0.3), f.p(halb, y, -0.3)], 0.026, 8, ALU);
  // Sitzreihen: Holzbohlen auf dunklen Setzstufen, dazwischen Treppen mit gelber Kante
  for (let i = 0; i < REIHEN; i++) {
    const y = STUFE * (i + 1), d = -GANG - TIEF * i;
    k.box('lack', f, -halb, halb, y - STUFE, y - 0.05, d - 0.04, d, DUNKEL);
    k.box('teak', f, -halb, halb, y - 0.05, y, d - TIEF, d, scale(HOLZ, 0.86 + 0.24 * r()));
    k.box('galv', f, -halb, halb, y - 0.055, y + 0.006, d, d + 0.02, ALU);
    const nah = gaenge(halb);
    for (const [a, b] of [[-halb + 0.15, nah[0]! - 0.6], [nah[0]! + 0.6, nah[1]! - 0.6], [nah[1]! + 0.6, halb - 0.15]] as const) {
      k.box('teak', f, a, b, y + 0.38, y + 0.43, d - TIEF + 0.02, d - TIEF + 0.3, scale(HOLZ, 1.15));
      for (let q = a + 0.3; q < b; q += 1.8) k.box('galv', f, q - 0.02, q + 0.02, y, y + 0.38, d - TIEF + 0.1, d - TIEF + 0.2, '#6d727a');
    }
    for (const g of nah) { k.box('teak', f, g - 0.55, g + 0.55, y - STUFE, y - STUFE / 2, d, d + 0.34, scale(HOLZ, 0.7)); k.box('paint', f, g - 0.55, g + 0.55, y - STUFE / 2 - 0.03, y - STUFE / 2 + 0.004, d + 0.31, d + 0.345, '#d8a72e'); }
  }
  // Seiten und Rückseite: Handläufe, Füllstäbe, Plane
  for (const s of [-1, 1]) {
    for (const h of [0.55, 1.1]) k.tube('galv', [f.p(s * halb, h, -0.3), f.p(s * halb, h, -GANG), f.p(s * halb, oben + h, hinten + TIEF * 0.5), f.p(s * halb, oben + h, hinten)], 0.026, 8, ALU);
    for (let i = 0; i <= REIHEN; i++) k.tube('galv', [f.p(s * halb, STUFE * i, -GANG - TIEF * i + 0.1), f.p(s * halb, STUFE * i + 1.05, -GANG - TIEF * i + 0.1)], 0.02, 6, ALU);
  }
  k.box('cloth', f, -halb, halb, oben, oben + 1.3, hinten - 0.05, hinten, scale(farben[0], 0.55));
  // Unterbau: Fachwerk mit Diagonalen auf vier Gittermasten, die in den Wolken stehen
  for (let i = 0, m = 6; i <= m; i++) {
    const a = -halb + (i * 2 * halb) / m;
    k.tube('steel', [f.p(a, -0.1, -0.05), f.p(a, -0.1, hinten)], 0.09, 6, '#6f747c');
    k.tube('steel', [f.p(a, -0.1, hinten), f.p(a, oben, hinten)], 0.07, 6, '#6f747c');
    k.tube('steel', [f.p(a, -2.2, -0.05), f.p(a, -2.2, hinten)], 0.09, 6, '#5b6068');
    k.tube('wire', [f.p(a, -0.1, -0.05), f.p(a, -2.2, hinten / 2), f.p(a, -0.1, hinten)], 0.05, 5, '#5b6068');
    if (i < m) k.tube('wire', [f.p(a, -0.1, hinten), f.p(a + (2 * halb) / m, oben, hinten)], 0.03, 5, '#6f747c');
  }
  // Grüne Flügel: Kragpodest neben der Tribüne mit Holztrog, Palmen und dichtem Unterwuchs, hinten entlang der Plane eine Hecke
  for (const s of [-1, 1]) {
    const a0 = s * (halb + 1.6), a1 = s * (halb + 6.4), lo = Math.min(a0, a1), hi = Math.max(a0, a1), mitte = (a0 + a1) / 2;
    k.box('galv', f, lo, hi, -0.14, -0.02, -6.2, -0.4, '#7d828a');
    for (const d of [-0.6, -6]) k.tube('steel', [f.p(a0, -2.2, d), f.p(a1, -0.2, d)], 0.07, 6, '#5b6068');
    k.box('teak', f, lo + 0.3, hi - 0.3, -0.02, 0.78, -5.6, -1, scale(HOLZ, 0.8));
    k.box('teak', f, lo + 0.22, hi - 0.22, 0.78, 0.84, -5.68, -0.92, scale(HOLZ, 1.1));
    k.box('dirt', f, lo + 0.4, hi - 0.4, 0.8, 0.85, -5.5, -1.1, '#4a3a2b');
    for (const [da, d, h] of [[-1.3, -3.9, 7.4], [1.2, -2.6, 5.6], [0.3, -4.6, 9]] as const) { const p = f.p(mitte + da, 0.7, d); coconut(k, p[0], p[1], p[2], h, Math.round(p[0] * 7 + h * 10)); }
    for (let i = 0; i < 11; i++) {
      const p = f.p(lo + 0.7 + (i % 6) * 0.68 + (r() - 0.5) * 0.3, 0.8, i < 6 ? -1.5 - r() * 0.3 : -2.6 - r() * 2.4);
      k.fundus((['calathea_a', 'busch_d', 'farn_b', 'pachira_b', 'bodendecker_a', 'busch_a'] as const)[i % 6]!, p, { dreh: r() * 360, mass: [1.7, 0.95, 1.4, 1.1, 0.9, 0.8][i % 6]! * (0.85 + r() * 0.35) });
    }
    const q = f.p(mitte, 0.95, -0.95); k.lamp([q[0], q[1] + 0.6, q[2]], LICHT, 30, 8);
  }
  for (let a = -halb + 0.9; a < halb; a += 1.9) k.fundus('hecke', f.p(a, oben + 0.02, hinten + 0.5), { dreh: (Math.atan2(n[0], n[2]) * 180) / Math.PI, mass: [1.5, 1.05, 0.9] });
  // Zeltdach zwischen zwei Gittermasten: Bahnen hängen leicht durch, vorn laufen Traverse und Lampen
  const H = 7.4, vorn = -0.9, h2 = hinten - 0.9, m = 14, y = (t: number): number => H - 1.5 * t - 0.5 * Math.sin(t * Math.PI);
  for (const s of [-1, 1]) for (const d of [vorn, h2]) { const p = f.p(s * (halb + 0.9), 0, d); gittermast(k, p[0], p[2], unten, o[1] + (d === vorn ? H + 0.5 : H - 1), 0.7, ALU); }
  for (let i = 0; i < m; i++) for (let j = 0; j < 5; j++) {
    const a = -halb - 0.9 + (i * (2 * halb + 1.8)) / m, b = a + (2 * halb + 1.8) / m, P = (q: number, t: number): P3 => f.p(q, y(t), vorn + (h2 - vorn) * t), c = farben[i % 2]!;
    k.quad('cloth', [P(a, j / 5), P(b, j / 5), P(b, (j + 1) / 5), P(a, (j + 1) / 5)], c);
    k.quad('cloth', [P(a, (j + 1) / 5), P(b, (j + 1) / 5), P(b, j / 5), P(a, j / 5)], scale(c, 0.7));
    if (j === 0) { const Q = (q: number, h: number): P3 => f.p(q, H - h, vorn + 0.04), z = (a + b) / 2; k.poly('cloth', [Q(a, 0.6), Q(z, 0.95), Q(b, 0.6), Q(b, -0.05), Q(a, -0.05)], [[0, 0.4], [0.5, 0], [1, 0.4], [1, 1], [0, 1]], c); }
  }
  const L = halb + 0.9, N = 40;
  for (const [h, d] of [[0.12, 0.3], [0.12, 0.75], [0.6, 0.5]] as const) k.tube('steel', [f.p(-L, H + h, vorn + d), f.p(L, H + h, vorn + d)], 0.05, 6, ALU);
  for (let i = 0; i < N; i++) { const a = -L + (i * 2 * L) / N, b = a + (2 * L) / N, e = i % 2; k.tube('wire', [f.p(a, H + 0.12, vorn + (e ? 0.3 : 0.75)), f.p((a + b) / 2, H + 0.6, vorn + 0.5), f.p(b, H + 0.12, vorn + (e ? 0.75 : 0.3))], 0.024, 4, ALU, { cap: false }); }
  for (let i = 0; i < 8; i++) {
    const a = -halb + ((i + 0.5) * 2 * halb) / 8, von = f.p(a, H - 0.2, vorn + 0.55), vor = f.p(a, H - 0.62, vorn + 0.95), ende = f.p(a, H - 0.64, vorn + 0.97);
    k.tube('lack', [von, vor], [0.13, 0.22], 12, '#17181c');
    k.tube('glow', [vor, ende], 0.19, 12, scale(LICHT, 2.6), { shadow: false });
    k.halo(ende, 0.8, LICHT, 0.45);
  }
  for (const a of [-halb * 0.66, 0, halb * 0.66]) { k.lamp(f.p(a, 5, 2.6), LICHT, 44, 13); k.lamp(f.p(a, 4.6, -3.4), LICHT, 20, 9); }
}

export function tribuenen(k: Kit, unten: number): void { for (const t of TRIBUENEN) k.requisit(() => bauen(k, t, unten)); }
