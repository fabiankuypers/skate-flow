import { abstand } from './raum';
import { TUNING as T } from '../../../core/tuning';
import type { Vec3 } from '../../../core/types';
import { bodenOper } from '../../../levels/oper';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';

export const brunnen = { x: 112, z: 240, y: 0.66 };
export const buffet = { x: 84, z: 140 };
const nester = [
  [115, 141],
  [54, 137],
  [69, 185],
  [54, 234],
  [169, 140],
  [167, 229],
  [112, 240],
];
export function brut() {
  return {
    frei: nester.map(([x, z]) => ({ x, z, y: bodenOper(z) })),
    reihe: [] as number[],
    pfad: [] as (Vec3 & { meter: number })[],
    meter: 0,
    gaeste: [] as Vec3[],
  };
}
export function entenZiel(l: Stand) {
  const b = l.brut;
  if (b.reihe.length === 7) return brunnen;
  return b.frei.reduce<Vec3 | undefined>((best, k, i) => {
    if (b.reihe.includes(i)) return best;
    return !best || abstand(l.pos, k) < abstand(l.pos, best) ? k : best;
  }, undefined)!;
}
// Nach Bogenlänge abtasten. Bei einem Stopp holt die Reihe nicht auf.
// Auch Sprungbahnen werden mitsamt der Höhe gespeichert.
export function folger(b: ReturnType<typeof brut>, i: number): Vec3 {
  const meter = b.meter - (i + 1) * T.OP_ABSTAND;
  const j = b.pfad.findIndex((p) => p.meter >= meter);
  if (j <= 0) return b.pfad[0] ?? b.frei[b.reihe[i]];
  const a = b.pfad[j - 1],
    p = b.pfad[j],
    u = (meter - a.meter) / (p.meter - a.meter);
  return { x: a.x + (p.x - a.x) * u, y: a.y + (p.y - a.y) * u, z: a.z + (p.z - a.z) * u };
}
export function parade(l: Stand, t: Takt): Ergebnis {
  const b = l.brut,
    p = l.pos,
    k = t.bild.skater,
    zeit = t.zeit;
  const alt = b.pfad.at(-1),
    d = alt ? abstand(alt, p) : 0;
  if (!alt || d >= 0.105) {
    b.meter += d;
    b.pfad.push({ ...p, meter: b.meter });
    while (b.pfad.length > 2 && b.meter - b.pfad[1].meter > 8 * T.OP_ABSTAND) b.pfad.shift();
  }
  b.gaeste.length = 0;
  for (let i = 0; i < (l.n >= 5 ? 6 : 3); i++) {
    const z = [148, 179, 219, 232, 248, 213][i],
      x = [66, 135, 81, 143, 97, 163][i] + 12 * Math.sin(zeit * 0.68 + i);
    b.gaeste.push({ x, y: bodenOper(z), z });
    if (Math.hypot(p.x - x, p.z - z) < 1.18 / t.fang && p.y < bodenOper(z) + 1.4) return weil('Du bist in einen Gast gefahren! Mach einen Bogen um die Gäste.');
  }
  if (Math.abs(p.x - buffet.x) < 2.2 && Math.abs(p.z - buffet.z) < 5.4) {
    if (k.state !== 'Crouch') return weil('Du bist ins Buffet gefahren! Fahr außen herum.');
    if (!l.weg) {
      l.weg = true;
      l.bonus = 4;
      l.treffer = zeit;
    }
  }
  for (const [i, a] of b.frei.entries()) {
    if (b.reihe.includes(i)) continue;
    const [x, z] = nester[i];
    if (i === 6) {
      const phi = zeit * T.OP_FLUCHT,
        r = 17 + 3.4 * Math.sin(phi * 4);
      a.x = x + Math.cos(phi) * r;
      a.z = z + Math.sin(phi) * r;
    } else {
      const nah = Math.max(0, 1 - abstand(p, a) / 10);
      const flucht = l.bonus ? -5 * nah : (i % 2 ? 1.7 : 0) * nah;
      const dx = x + 3.6 * Math.sin(zeit * 0.72 + 2 * i) + flucht * Math.sign(a.x - p.x) - a.x;
      const dz = z + 2.7 * Math.sin(zeit * 1.14 + i) + flucht * Math.sign(a.z - p.z) - a.z;
      const u = Math.min(1, (t.dt * 4) / Math.max(0.01, Math.hypot(dx, dz)));
      a.x += dx * u;
      a.z += dz * u;
      a.y = bodenOper(a.z);
    }
    if (abstand(p, a) < (T.OP_KUEKEN + (l.bonus ? 1.7 : 0)) * t.fang && Math.abs(p.y - a.y) < 2.1) {
      b.reihe.push(i);
      l.n++;
      l.enten = l.n;
      l.treffer = zeit;
    }
  }
  if (l.n === 7 && abstand(p, brunnen) < 4.46 && k.state === 'Air' && zeit - l.pop < 0.8 && p.y > 0.69) {
    l.n++;
    return 'ziel';
  }
  return 'weiter';
}
