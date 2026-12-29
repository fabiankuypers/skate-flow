import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from '../oper/raum';
import { TUNING as T } from '../../../core/tuning';
export const gullys = [
  [113, 18, 6],
  [91, 21, 4.5],
  [71, 18.3, 3],
  [53, 20, 1.5],
  [28, 23, 0],
  [32, 35, 0],
  [37, 54, 0],
  [19, 61, 0],
  [31, 78, 0],
  [45, 84, 0],
].map(([x, z, y]) => ({ x, y, z }));
export const heimweg = [
  [88, 16, 4.5],
  [45, 16, 1.5],
  [25, 37, 0],
  [46, 59, 0],
  [14, 75, 0],
  [52, 89, 0],
].map(([x, z, y]) => ({ x, y, z }));
export const brett = () => ({ neigung: 0, nass: 0, rinnen: [] as number[], vor: 0, ab: 0 });
/** So lange hilft das Brett nach jedem Start beim Balancieren. */
const RUHE_S = 1.3;
export function regen(l: Stand, t: Takt): Ergebnis {
  const b = l.brett,
    p = l.pos,
    k = t.bild.skater;
  if (k.state === 'Walk' || k.state === 'WalkAir') return weil('Du bist abgestiegen! Bleib auf dem Brett.');
  if (!l.luft && k.state !== 'Grind' && l.n < 5 && l.zeit - b.ab > RUHE_S) {
    const wind = Math.sin(l.zeit * 1.52 + 0.64) * (0.58 + b.nass * 0.18) + (l.n > 2 ? 0.24 * Math.cos(l.zeit * 4) : 0);
    b.neigung += t.dt * (0.8 * wind + 0.2 * b.neigung + 0.1 + T.UNTEN_BALANCE * b.vor);
    if (Math.abs(b.neigung) > t.fang)
      return weil(b.neigung > 0 ? 'Nach hinten gekippt! Tipp rechtzeitig kurz ↓.' : 'Nach vorn gekippt! Tipp rechtzeitig kurz ↑.');
  }
  for (const [i, g] of gullys.entries()) {
    const d = abstand(g, p);
    if (d < 2.6 && !b.rinnen.includes(i) && Math.abs(g.y - p.y) < 0.3) {
      b.rinnen.push(i);
      b.nass++;
      l.ton = t.zeit;
    }
    if (d < 1.05 / t.fang && p.y < g.y + 0.37 && k.state !== 'Grind') return weil('Du bist in einen Gully gefahren! Lenk an den roten Ringen vorbei.');
  }
  let weiter = false;
  if (l.n < 2) weiter = p.x < heimweg[l.n].x && p.z >= 12 && p.z <= 25;
  else if (l.n === 2) weiter = abstand(p, heimweg[2]) < 6 * t.fang;
  else if (l.n === 3) {
    if (k.state === 'Grind' && k.grind?.railId.startsWith('A-FL')) l.weg = true;
    weiter = l.weg || abstand(p, heimweg[3]) < 5 * t.fang;
  } else if (l.n === 4) weiter = abstand(p, heimweg[4]) < 5 * t.fang;
  else if (l.n === 5) weiter = abstand(p, heimweg[5]) < 3 * t.fang;
  if (weiter) {
    l.treffer = l.zeit;
    l.n++;
    if (l.n === 6) return 'ziel';
  }
  return 'weiter';
}
export function regenZiel(l: Stand) {
  return heimweg[l.n];
}
export function regenTipp(l: Stand) {
  const b = l.brett;
  if (l.n < 5 && Math.abs(b.neigung) > 0.4) return b.neigung > 0 ? 'Tipp kurz ↓ für die Balance.' : 'Tipp kurz ↑ für die Balance.';
  if (l.zeit < 2.4) return 'Hol den Zeiger mit kurzen Tipps auf ↑ oder ↓ in die Mitte zurück.';
  return 'Lenk an den Gullys vorbei zum Pfeil.';
}
