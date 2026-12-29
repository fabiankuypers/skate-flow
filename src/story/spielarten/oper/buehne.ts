import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from './raum';

export const mitte = { x: 112, z: 34 };
export const krater = [
  { x: 101, z: 33 },
  { x: 119, z: 43 },
  { x: 119, z: 25 },
];
export const buehne = () => ({ seit: 0 });
/** Jedes der vier Bühnenbilder hat zwei Sterne. */
export const akt = (l: Stand) => Math.min(3, Math.floor(l.n / 2));
export function woge(l: Stand, x: number, z: number) {
  const b = l.buehne;
  const phase = akt(l) === 0 ? (x - 112) * 0.42 + Math.sin(l.zeit * 1.6) + z * 0.09 : z * 0.56 + 3 * (l.zeit - b.seit);
  const hoehe = akt(l) === 0 ? 1.24 : 1.75;
  return hoehe * (0.5 + 0.5 * Math.cos(phase)) * Math.max(0, Math.min(1, (20 - Math.hypot(x - 112, z - 34)) * 0.23));
}
/** Der Stern wandert langsam im Kreis und liegt nach jedem Fang auf der anderen Seite. */
export function sternOrt(l: Stand) {
  const a = (l.zeit - l.buehne.seit) * (0.12 + 0.03 * l.n) + l.n * 2.6 + 0.9;
  return { x: 112 + 11 * Math.cos(a), z: 34 + 9.5 * Math.sin(a), y: 7.4 };
}
export function kulissen(l: Stand, t: Takt): Ergebnis {
  const p = l.pos;
  if (p.y < 3.6 || abstand(p, mitte) > 34 || p.z < 4) return weil('Von der Bühne gefallen! Bleib auf den Brettern.');
  if (t.bild.skater.state === 'Air' && abstand(p, sternOrt(l)) < T.OP_STERN * t.fang && p.y > 5.55) {
    l.n++;
    l.treffer = l.buehne.seit = t.zeit;
    if (l.n === 8) return 'ziel';
  }
  return 'weiter';
}
