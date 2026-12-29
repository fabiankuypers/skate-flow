import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from './raum';

export const maestro = { x: 43, y: 10, z: 69 };
export const lift = { x: 43, z: 117 };
export const vorhaenge = [
  { x: 136, z: 24, breite: 16 },
  { x: 68, z: 128, breite: 18 },
  { x: 43, z: 92, breite: 10 },
];
export const kueche = () => ({ schub: 0, fahrt: -1, halb: false, alt: 0, graben: false });
export function kellner(i: number, t: number) {
  const a = t * 1.43 + i;
  return { x: [158, 74, 60, 43][i] + (i === 3 ? 3 : 12) * Math.sin(a), z: [41, 87, 139, 104][i], y: i === 3 ? 10 : 5 };
}
export const tuer = (t: number) => 6 * (0.52 + 0.48 * Math.sin(t * 2.7));
export const liftY = (l: Stand) => 5 + 5 * Math.min(1, Math.max(0, (l.zeit - l.kueche.fahrt) * 0.74));
export function servieren(l: Stand, t: Takt): Ergebnis {
  const b = l.kueche,
    k = t.bild.skater,
    p = l.pos,
    luft = k.state === 'Air';
  const stoss = (w: number) => {
    if (t.zeit - l.schaden < 0.68) return;
    l.stock -= w;
    l.schaden = t.zeit;
    l.kipp *= 0.32;
    b.schub *= 0.25;
  };
  if (b.fahrt < 0 && p.y < 6 && abstand(p, lift) < 4.2) {
    b.fahrt = t.zeit;
    l.weg = true;
  }
  if (!b.graben && p.y < 4 && p.z >= 59 && p.z <= 77) {
    b.graben = l.weg = true;
    l.stock = Math.min(6, l.stock + 1);
    l.treffer = t.zeit;
  }
  const druck = k.speed * l.kurve * 0.21;
  b.schub += druck + (b.alt - k.speed) * 0.06 + (-8 * l.kipp - 2.85 * b.schub) * t.dt;
  b.alt = k.speed;
  if (l.flug && !luft) b.schub += Math.sign(l.kipp || 1) * Math.abs(l.fall) * 0.19;
  l.kipp += b.schub * t.dt;
  if (Math.abs(l.kipp) > T.OP_KIPP * t.fang) stoss(1);
  for (let i = 0; i < 4; i++) {
    const a = kellner(i, t.zeit);
    if (Math.abs(a.y - p.y) < 1.9 && abstand(p, a) < 1.48 / t.fang) stoss(1);
  }
  if (Math.abs(p.z - 80) < 1 && p.y >= 10 && Math.abs(p.x - 43) < 7 && Math.abs(p.x - 43) > tuer(t.zeit) * t.fang) stoss(1);
  if (l.stock < 2) return weil('Die Torte ist zerfallen! Lenk sanfter und weich den Kellnern aus.');
  const d = abstand(p, maestro);
  if (!b.halb && p.x < 102) {
    b.halb = true;
    l.treffer = t.zeit;
    l.n = 1;
  }
  if (l.n < 2 && p.z > 105 && p.x < 82) {
    l.n = 2;
    l.treffer = t.zeit;
  }
  if (p.y >= 9.96 && p.x < 48 && p.z > 61 && p.z < 121 && l.n < 3) {
    l.n = 3;
    l.treffer = t.zeit;
  }
  if (d < 6 * t.fang && p.y >= 9.96) {
    l.n = 5;
    return 'ziel';
  }
  return 'weiter';
}
