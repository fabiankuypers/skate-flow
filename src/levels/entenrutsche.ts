/**
 * src/levels/entenrutsche.ts: Bahn der Entenrutsche im Northside Pool. Wer unter dem Tor durchfährt, landet in einer Riesenrutsche, die
 * sich direkt vor ihm zusammensetzt: Looping vor dem Tor zurück über das Dach, durchs leere Becken, um den Hals des Flamingos, an der
 * Tribüne vorbei, Looping über der Terrasse und im Bogen aufs Dach. Dort grindet er über genau das Tor, durch das er hineinfuhr.
 */
import type { ReiseDef, ReisePunkt } from './reisen';

type P = readonly [x: number, z: number, y: number];

/** Ab dieser Linie im Durchgang (z) zieht ihn die Rutsche hinein; x-Grenzen und größte Höhe. */
export const RUTSCHTOR = { x0: 35, x1: 45, z: 66, y1: 3.4 } as const;
/** Mitte des Rutschenmauls. */
export const RUTSCHMAUL: P = [40, 71.4, 0];
const FAHRT_MS = 41, ANLAUF_MS = 15, ENDE_MS = 19, SCHRITT_M = 3;
/** So viele Sekunden vor der Ankunft hört die Rutsche auf und er schießt wie ein Korken heraus. */
const FREIFLUG_S = 0.95;

const TAU = Math.PI * 2;
/** Senkrechter Looping: Fuß, Halbmesser, Fahrtrichtung (dx, dz), von/bis in Umdrehungen, seitlicher Versatz über den ganzen Kreis. */
const looping = ([x, z, y]: P, r: number, dx: number, dz: number, bis: number, seit = 0): P[] =>
  Array.from({ length: Math.round(bis * 16) + 1 }, (_, i): P => { const a = (i / 16) * TAU, v = Math.sin(a) * r, s = (seit * i) / (bis * 16); return [x + dx * v - dz * s, z + dz * v + dx * s, y + r * (1 - Math.cos(a))]; });
/** Schraube um eine senkrechte Achse gegen den Uhrzeigersinn von oben gesehen: a in Umdrehungen, 0 = Osten, dann Norden (kleines z). */
const schraube = (x: number, z: number, r: number, y0: number, y1: number, a1: number): P[] =>
  Array.from({ length: Math.round(a1 * 16) + 1 }, (_, i): P => { const a = (i / 16) * TAU; return [x + Math.cos(a) * r, z - Math.sin(a) * r, y0 + ((y1 - y0) * i) / (a1 * 16)]; });

const WEG: readonly P[] = [
  [40, 66, 0], [40, 71.5, 0.1], [40, 75, 0.3],
  ...looping([40, 78.5, 0.6], 9.4, 0, 1, 0.5),
  [40, 71, 19], [40, 62, 17], [40, 53, 11.5], [40, 45, 4.6], [40.4, 37.5, 0], [41.5, 30, -2.3], [43, 23, -2.1], [44.6, 17.2, 0.4], [46, 12.6, 5.2], [47.3, 8.4, 10.6], [49.2, 1.5, 13.6],
  ...schraube(40.4, -8, 9.6, 14.8, 18.6, 1.75),
  [49, 2.6, 18.2], [57, 5.4, 16], [63.5, 11, 13], [67.8, 19, 10.4], [69.5, 28, 8.8], [67.5, 38, 6.8], [61.5, 46, 4.2], [54, 51.4, 1.9],
  ...looping([44.5, 54, 1], 7, -1, 0, 1, 3.2).map(([x, z, y]): P => [x, z, y]),
  [36, 50.6, 1.6], [27, 50, 3.6], [17, 50.4, 6.6], [7, 51, 9.6], [-1.5, 53, 11.4], [-6.4, 57, 11], [-6.6, 61, 9.4], [-2.6, 63.6, 7],
];
const ZIEL: P = [6, 64.12, 4.65];

/** Verteilt die Punkte gleichmäßig und legt das Tempo darauf. */
function takte(): { weg: ReisePunkt[]; dauer: number } {
  const K = [...WEG, ZIEL], fein: P[] = [];
  for (let i = 0; i + 1 < K.length; i++) for (let j = 0; j < 24; j++) {
    const u = j / 24, q = [K[Math.max(0, i - 1)]!, K[i]!, K[i + 1]!, K[Math.min(K.length - 1, i + 2)]!];
    // Sehnenlängen als Knotenabstand: keine Schlaufen zwischen ungleich weiten Punkten
    const l = [0, 1, 2].map((n) => Math.max(1e-3, Math.sqrt(Math.hypot(...([0, 1, 2] as const).map((k) => q[n + 1]![k] - q[n]![k]))))) as [number, number, number];
    const w = (k: 0 | 1 | 2): number => {
      const [a, b, c, d] = [q[0]![k], q[1]![k], q[2]![k], q[3]![k]], h = l[1];
      const m0 = i === 0 ? c - b : (h * ((b - a) / l[0] - (c - a) / (l[0] + h) + (c - b) / h)), m1 = i + 2 === K.length ? c - b : (h * ((c - b) / h - (d - b) / (h + l[2]) + (d - c) / l[2]));
      return b + u * (m0 + u * (3 * (c - b) - 2 * m0 - m1 + u * (2 * (b - c) + m0 + m1)));
    };
    fein.push([w(0), w(1), w(2)]);
  }
  fein.push(ZIEL);
  const s = [0];
  for (let i = 1; i < fein.length; i++) s.push(s[i - 1]! + Math.hypot(fein[i]![0] - fein[i - 1]![0], fein[i]![1] - fein[i - 1]![1], fein[i]![2] - fein[i - 1]![2]));
  const ganz = s[s.length - 1]!, n = Math.round(ganz / SCHRITT_M), weg: ReisePunkt[] = [];
  const tempo = (m: number): number => { const a = Math.min(1, m / 26), e = Math.min(1, (ganz - m) / 34); return Math.min(ANLAUF_MS + (FAHRT_MS - ANLAUF_MS) * a, ENDE_MS + (FAHRT_MS - ENDE_MS) * e); };
  let t = 0, i = 0;
  for (let k = 1; k <= n; k++) {
    const m = (ganz * k) / n;
    t += ganz / n / tempo(m - ganz / n / 2);
    if (k === n) break;
    while (s[i + 1]! < m) i++;
    const u = (m - s[i]!) / (s[i + 1]! - s[i]!), a = fein[i]!, b = fein[i + 1]!;
    // Die ersten Meter bleiben frei: Er kommt irgendwo im Durchgang an und wird erst vor dem Maul in die Mitte gezogen.
    if (m > 7) weg.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, t]);
  }
  return { weg, dauer: t };
}
const { weg, dauer } = takte();

export const ENTENRUTSCHE: ReiseDef = {
  id: 'N-ENTENRUTSCHE', name: 'Entenrutsche', art: 'rutsche', start: { tor: RUTSCHTOR, dir: 1 }, weg,
  ziel: { rail: 'N-HAUS0', s: 5, dir: 1, tempo: ENDE_MS, t: dauer },
  rutsche: [0.42, dauer - FREIFLUG_S],
  kamera: [
    // Erst schluckt ihn die Ente, dann sieht man von draußen, wo er wieder herauskommt.
    { von: 0.3, bis: 2.15, ort: [13, 67.5, 10.5], mitte: [40, 77, 10] },
    { von: 3.3, bis: 4.45, ort: [65, 12, 12], mitte: [40, -8, 17] },
    { von: 7.85, bis: 9.25, ort: [31, 34, 4], mitte: [43, 53, 7.5] },
  ],
};
