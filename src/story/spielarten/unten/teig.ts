import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from '../oper/raum';

// Jede Gruppe hat mehr Beute als nötig. Auch der Rückweg bleibt befahrbar.
const plaetze = [
  [
    [32, 62],
    [49, 68],
    [65, 62],
    [82, 68],
    [27, 44],
    [48, 34],
    [82, 30],
    [99, 50],
  ],
  [
    [101, 55],
    [97, 32],
    [72, 28],
    [45, 31],
    [25, 51],
    [58, 68],
    [104, 71],
  ],
  [
    [22, 42],
    [34, 68],
    [70, 66],
    [94, 48],
    [76, 37],
    [50, 29],
    [46, 55],
  ],
  [[64, 39]],
];
export const dinge = plaetze.flatMap((gruppe, art) => gruppe.map(([x, z], i) => ({ x, z, y: 0, art, i })));
export const saeulen = [
  { x: 38, z: 50 },
  { x: 81, z: 35 },
  { x: 54, z: 60 },
  { x: 79, z: 55 },
];
export const backstube = { x: 24, z: 13, y: 4 };
export const teig = () => ({
  beute: [] as number[],
  winkel: 0,
  x: 20,
  y: 0,
  z: 62,
  rampe: false,
  backzeit: -10,
});
export function radius(n: number) {
  return 0.54 + Math.min(n, 12) * 0.08;
}
export function essbar(l: Stand, i: number) {
  return dinge[i].art === Math.floor(l.n / 4) && !l.teig.beute.includes(i);
}
export function teigZiel(l: Stand) {
  return dinge.filter((_, i) => essbar(l, i)).sort((a, b) => abstand(a, l.pos) - abstand(b, l.pos))[0];
}
export function rollen(l: Stand, t: Takt): Ergebnis {
  const a = l.teig,
    p = l.pos,
    k = t.bild.skater,
    r = radius(l.n),
    v = l.blick;
  a.x = p.x + v.x * (r + 0.74);
  a.z = p.z + v.z * (r + 0.74);
  a.y = p.y;
  a.winkel += (k.speed * t.dt) / r;
  if (k.speed < 0.3 && l.zeit - l.treffer > 5) return weil('Du bist stehen geblieben! Halte ↑, um weiterzufahren.');
  if (saeulen.some((s) => abstand(a, s) < (r + 0.72) / t.fang && p.y < 3)) return weil('Du klebst an der Säule! Lenk um die Säulen herum.');
  if (!l.weg && l.n >= 4 && l.n < 12 && p.y >= 3.8 && abstand(backstube, p) < 8) a.rampe = true;
  if (a.rampe && p.z > 19 && p.y < 1 && l.zeit - l.pop < 1.6) {
    a.rampe = false;
    a.backzeit = l.zeit;
    l.n = Math.min(12, l.n + 3);
    l.weg = true;
    l.treffer = l.zeit;
  }
  for (const [i, d] of dinge.entries()) {
    if (!essbar(l, i) || abstand(a, d) > (r + T.UNTEN_KLEBT) * t.fang) continue;
    if (p.y > 2.6) continue;
    a.beute.push(i);
    l.n++;
    l.treffer = l.zeit;
    if (l.n === 13) return 'ziel';
  }
  return 'weiter';
}
