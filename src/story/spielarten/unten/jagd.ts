import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from '../oper/raum';
import { TUNING as T } from '../../../core/tuning';
const nester = [
  [47, 18],
  [19, 49],
  [45, 39],
  [46, 79],
  [19, 68],
];
export const schwarm = () => ({
  frei: nester.map(([x, z], i) => ({ x, z, y: i === 0 ? 4.7 : 3 })),
  fertig: [] as number[],
  dran: -1,
  ab: 0,
  fall: { x: 0, y: 0, z: 0 },
  flug: -10,
});
export function vogelZiel(l: Stand) {
  const a = l.jagd;
  if (a.dran >= 0) return a.fall;
  return a.frei
    .filter((_, i) => !a.fertig.includes(i) && (i < 4 || l.n === 4))
    .sort((x, y) => abstand(l.pos, x) - abstand(l.pos, y))[0];
}
export function jagen(l: Stand, t: Takt): Ergebnis {
  const a = l.jagd,
    p = l.pos;
  for (const [i, v] of a.frei.entries()) {
    if (a.fertig.includes(i)) continue;
    const [x, z] = nester[i],
      u = l.zeit * (i === 2 ? 2.45 : 0.72);
    const dx = x + Math.sin(u + i) * (i === 3 ? 1 : 4.5) - v.x;
    const dz = z + Math.sin(1.47 * u) * (i === 2 ? 4 : 2) - v.z;
    const s = Math.min(1, (t.dt * (i === 2 ? 6 : 3.3)) / Math.max(0.01, Math.hypot(dx, dz)));
    v.x += s * dx;
    v.z += s * dz;
    v.y = (v.x > 42 && v.z < 24 ? 4.35 : 2.86) + 0.26 * Math.sin(3 * u);
    if (
      a.dran < 0 &&
      (i < 4 || l.n === 4) &&
      abstand(v, p) < T.UNTEN_MOEWE * t.fang &&
      l.luft &&
      l.zeit - l.pop < 0.8 &&
      p.y > v.y - 2.15
    ) {
      a.dran = i;
      a.ab = l.zeit;
      l.ton = l.zeit;
      if (i !== l.n) l.weg = true;
      if (i === 4) a.flug = l.zeit;
      const d = l.blick;
      a.fall = { x: p.x + d.x * 6.65, y: p.y + 2.38, z: p.z + d.z * 6.65 };
    }
  }
  if (a.dran >= 0) {
    const u = l.zeit - a.ab;
    a.fall.y -= t.dt * (a.dran === 4 ? 0.56 + u * 1.76 : 1 + u * 2.35);
    if (
      u > 0.3 &&
      abstand(p, a.fall) < (a.dran === 4 ? 5.05 : 3.3) * t.fang &&
      Math.abs(p.y + 1.35 - a.fall.y) < 2.95 * t.fang
    ) {
      a.fertig.push(a.dran);
      a.dran = -1;
      l.n++;
      l.treffer = l.zeit;
      if (l.n === 5) return 'ziel';
    } else if (a.fall.y <= 0.1) return weil('Das Sandwich ist auf den Boden gefallen! Fahr direkt darunter.');
  }
  return 'weiter';
}
