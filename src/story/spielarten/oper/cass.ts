import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from './raum';
export const tore = [
  { x: 79, y: 30, z: 35 },
  { x: 140, y: 30, z: 35 },
  { x: 194, y: 29, z: 58 },
  { x: 193, y: 21.1, z: 110 },
  { x: 174, y: 20, z: 116 },
  { x: 154, y: 5, z: 131 },
  { x: 120, y: 5, z: 146 },
  { x: 98, y: 2.6, z: 184 },
  { x: 112, y: 0, z: 226 },
];
export const rutsche = { x: 194, y: 15.55, z: 140 };
// Hinter dem Trichter nimmt Cass das Geländer. Von der Rutsche springt er in
// den obersten Rang und fährt über dessen offene Stirnseite ins Parkett.
const lauf = [
  [0, 45, 30, 35],
  [3, 86, 30, 35],
  [7, 143, 30, 35],
  [10, 184, 30, 40],
  [10.6, 186.5, 30, 48],
  [12.5, 186.5, 27.55, 78],
  [14.5, 186.5, 22.19, 107],
  [15.4, 174, 20, 116],
  [16, 166, 19, 122],
  [17, 154, 5, 131],
  [19.4, 120, 5, 146],
  [22, 104, 3.8, 172],
  [24.4, 98, 1.3, 197],
  [26, 107, 0, 218],
  [27, 113, 0, 227],
  [28, 120, 0, 243],
];
const durchfahrt = [2.6, 6.8, 11.1, 14.4, 15.4, 17, 19.4, 23.1, 27];
export function cassOrt(t: number) {
  const i = lauf.findIndex((v) => v[0] > t);
  if (i === -1) return { x: 120, y: 0, z: 243 };
  const [u, x, y, z] = lauf[i - 1],
    [v, a, b, c] = lauf[i],
    f = (t - u) / (v - u);
  return { x: x + f * (a - x), y: y + f * (b - y) + (i === 7 || i === 9 ? 5 * f * (1 - f) : 0), z: z + f * (c - z) };
}
/** Womit er gerade fährt: Von der Rampe und in die Ränge springt er, dazwischen liegt das Brett auf dem Geländer. */
export function cassBahn(t: number): 'luft' | 'schiene' | undefined {
  return (t > 14.5 && t < 15.4) || (t > 16 && t < 17) ? 'luft' : t > 10.6 && t <= 14.5 ? 'schiene' : undefined;
}
export function rennen(l: Stand, t: Takt): Ergebnis {
  const p = l.pos,
    z = tore[l.n];
  if (z && abstand(p, z) < 9.5 * t.fang && Math.abs(z.y - p.y) < 5) {
    l.treffer = t.zeit;
    l.n++;
  }
  // Vor der Abfahrt (z 48) liegt der Weg auf 30 Metern, sie selbst fällt bis zum vierten Tor auf 21 Meter.
  const weg = p.x > 160 && p.z > 48 ? Math.max(20, 30 - (p.z - 48) * 0.15) : 30;
  if (l.n <= 3 && p.y < weg - 3.5 && t.bild.skater.state !== 'Air') return weil('Vom Dach gefallen! Folge dem Pfeil von Tor zu Tor.');
  // Auf der Rutsche ersetzt das goldene Tor den Sprung über die Logen.
  if (l.n === 4 && abstand(p, rutsche) < 9 && Math.abs(p.y - rutsche.y) < 4) {
    l.weg = true;
    l.treffer = t.zeit;
    l.n = 7;
  }
  // Nach jedem Tor kann Cass auf die nächste Kurve beschleunigen.
  // Er bleibt auf seiner eigenen Linie. Vor dem Ausrollen dreht er sich um.
  const rest = abstand(p, tore[8]);
  const warten = l.cass >= 26 && l.cass < 26.1 && rest > 18 && t.zeit < T.OP_CASS - 1.6;
  const voraus = (durchfahrt[l.n - 1] ?? 0) + 1.4 - l.cass;
  if (warten) l.warte += t.dt;
  else l.cass += t.dt * (1 + Math.min(0.64, Math.max(0, voraus * 0.38)));
  if (rest < 9 && p.y < 3) l.zielzeit = t.zeit;
  if (t.zeit >= T.OP_CASS || (t.zeit >= 25.2 && l.cass >= 27 && l.zielzeit > 0)) return 'ziel';
  return 'weiter';
}
