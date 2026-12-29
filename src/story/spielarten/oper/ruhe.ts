import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from './raum';

export const beckenOrt = { x: 119, y: 7.1, z: 31 };
export const schlaefer = [124, 109, 96, 86, 79, 56].flatMap((z, i) =>
  [63, 86, 102, 122, 140, 158].map((x) => ({ x: x + (i % 2 ? 1 : -1), z, y: 5 })),
);
export const ruhe = () => ({ wach: [] as number[], husten: false, landung: 0, graben: false, schiene: false, einsatz: 0, gesehen: 0 });
export function wache(i: number, t: number) {
  const a = t * 0.66 + i * 2.7;
  const x = 112 + Math.sin(a) * (i ? 24 : 19),
    z = i ? 72 : 113;
  return { x, z, dx: Math.sin(a * 1.6) * 0.86, dz: Math.cos(a * 1.6) * 0.86 + 0.36 };
}
export function teppich(z: number) {
  return z > 86 ? 112 : z > 81 ? 112 - (86 - z) * 6.4 : 80;
}
export function schleichen(l: Stand, t: Takt): Ergebnis {
  const a = l.ruhe,
    k = t.bild.skater,
    p = l.pos;
  const luft = k.state === 'Air',
    samt =
      p.z >= 57 &&
      p.z <= 158 &&
      Math.abs(p.y - 5) < 0.2 &&
      (Math.abs(p.x - teppich(p.z)) < 4.2 || (p.z >= 78 && p.z <= 128 && [62, 112, 162].some((x) => Math.abs(p.x - x) < 3.5)));
  if (l.flug && !luft) a.landung = Math.min(9, Math.abs(l.fall) * 0.63);
  if (!a.schiene && k.state === 'Grind' && p.y > 10 && p.z > 64 && p.z < 120) {
    a.schiene = l.weg = true;
    l.bonus = 4;
    l.treffer = t.zeit;
  }
  if (!a.graben && p.y < 4 && p.z < 78) {
    a.graben = l.weg = true;
    l.bonus = 3;
    l.treffer = t.zeit;
  }
  a.husten = t.zeit % 7.5 > 5.45 || l.bonus > 0;
  a.landung = Math.max(0, a.landung - t.dt * 7);
  const radius = luft
    ? 0.55
    : 1 +
      (0.064 * k.speed * k.speed * (k.state === 'Grind' ? 1.3 : samt || k.state === 'Manual' ? 0.18 : 1) + a.landung) *
        T.OP_KRACH;
  l.laut = (a.husten ? 0.8 : radius / t.fang) / 14;
  for (const [i, s] of schlaefer.entries()) {
    if (a.wach.includes(i) || Math.hypot(s.x - p.x, s.z - p.z, s.y - p.y) > l.laut * 14) continue;
    a.wach.push(i);
  }
  let sicht = false;
  for (let i = 0; i < 2; i++) {
    const w = wache(i, t.zeit),
      dx = p.x - w.x,
      dz = p.z - w.z;
    const laenge = Math.hypot(w.dx, w.dz),
      vor = (dx * w.dx + dz * w.dz) / laenge;
    if (!a.husten && p.y < 8 && vor > 0 && vor < 12 && Math.abs(dx * w.dz - dz * w.dx) / laenge < (vor * 0.29) / t.fang) sicht = true;
  }
  // Kurz durchs Licht huschen ist erlaubt.
  a.gesehen = Math.max(0, a.gesehen + (sicht ? t.dt : -t.dt));
  if (a.gesehen > 0.45 * t.fang) return weil('Eine Wache hat dich gesehen! Bleib aus dem gelben Licht.');
  if (a.wach.length >= T.OP_WACH) return weil('Zu laut! Bremse mit ↓ oder bleib auf dem roten Teppich.');
  // Die drei Entfernungsstufen dienen nur als Sicherung. Kein Weg ist vorgeschrieben.
  const n = p.z < 51 ? 3 : p.z < 84 ? 2 : p.z < 121 ? 1 : 0;
  if (n > l.n) {
    l.n = n;
    l.treffer = t.zeit;
    if (n === 3) a.einsatz = t.zeit;
  }
  if (n === 3) {
    l.schlag = Math.floor((t.zeit - a.einsatz) / T.OP_TAKT);
    if (abstand(p, beckenOrt) < 4.2 * t.fang && p.y > 5.5 && luft) {
      l.n = 4;
      return 'ziel';
    }
  }
  return 'weiter';
}
