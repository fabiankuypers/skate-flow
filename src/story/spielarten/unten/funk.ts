import type { Vec3 } from '../../../core/types';
import { toBuiltRail } from '../../../levels/lib/rails';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import { abstand } from '../oper/raum';
import type { Stand } from './regel';
export const antennen = [
  { x: 116, y: 6, z: 82 },
  { x: 117, y: 6, z: 17 },
  { x: 137, y: 6, z: 28 },
];
export const sender = { x: 134, y: 6, z: 86 };
export const leitung = toBuiltRail({
  id: 'Mika-Seil',
  name: 'Stromkabel',
  kind: 'rail',
  tags: ['offen'],
  points: [
    { x: 113, y: 6.53, z: 80 },
    { x: 114, y: 8, z: 49 },
    { x: 114, y: 6.53, z: 20 },
  ],
});
export const spule = () => ({
  offen: [] as number[],
  linie: [] as Vec3[],
  knoten: 0,
  kreis: 0,
  alt: 0,
  nah: -1,
  geerdet: false,
});
export function posten(i: number, t: number) {
  return { x: 120 + 8 * Math.sin(t * 0.83 + i), z: 39 + i * 28, y: 6 };
}
export function funkZiel(l: Stand) {
  const a = l.funk;
  if (a.nah >= 0) return antennen[a.nah];
  if (!l.n && l.zeit < 2) return antennen[0];
  return antennen.filter((_, i) => !a.offen.includes(i)).sort((x, y) => abstand(l.pos, x) - abstand(l.pos, y))[0] ?? sender;
}
export function senden(l: Stand, t: Takt): Ergebnis {
  const a = l.funk,
    p = l.pos,
    k = t.bild.skater;
  if (l.n && Math.floor(l.zeit * 1.6) !== Math.floor((l.zeit - t.dt) * 1.6)) l.ton = l.zeit;
  if (k.state === 'Grind') {
    if (k.grind?.railId === 'Mika-Seil') l.weg = true;
    a.geerdet = true;
  }
  if (p.y < 5.55) return weil('Vom Dach gefallen! Bremse mit ↓ vor der Kante.');
  const ende = a.linie.at(-1);
  if (!ende || abstand(ende, p) > 0.66) {
    a.linie.push({ ...p });
  }
  for (let i = 0; i < l.n && i < 2; i++) if (abstand(p, posten(i, l.zeit)) < 1.85 / t.fang && p.y < 6.56) return weil('Eine Wache hat dich erwischt! Weich den Wachen aus.');
  if (l.n === 3) {
    if (abstand(p, sender) < 3.3 * t.fang && l.luft && p.y > 6.6) {
      l.n++;
      return 'ziel';
    }
    return 'weiter';
  }
  const j = antennen.findIndex((o, i) => !a.offen.includes(i) && abstand(o, p) < 9 * t.fang);
  if (j < 0) {
    a.nah = -1;
    a.kreis = 0;
    return 'weiter';
  }
  const o = antennen[j],
    winkel = Math.atan2(p.z - o.z, p.x - o.x);
  if (a.nah !== j) {
    a.kreis = 0;
    a.nah = j;
    a.alt = winkel;
    l.ton = l.zeit;
  }
  const diff = winkel - a.alt;
  if (abstand(p, o) > 1.5 && l.griff) a.kreis += Math.atan2(Math.sin(diff), Math.cos(diff));
  a.alt = winkel;
  if (Math.abs(a.kreis) >= (a.geerdet ? 1.57 : 3.05) / t.fang) {
    a.offen.push(j);
    a.knoten = a.linie.length;
    a.kreis = 0;
    a.nah = -1;
    l.n++;
    l.treffer = l.zeit;
    a.geerdet = false;
  }
  return 'weiter';
}
