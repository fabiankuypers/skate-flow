import type { Vec3 } from '../../../core/types';
import { TUNING as T } from '../../../core/tuning';
import { weil, type Ergebnis, type Takt } from '../baukasten';
import type { Stand } from './regel';
import { abstand } from '../oper/raum';
export const wasser = () => ({
  x: 40,
  z: 24,
  y: 0.13,
  vx: 0,
  vz: 0,
  oben: false,
  drin: false,
  rand: false,
  stoss: -10,
  seit: 0,
});
/** So lange treibt die Matratze nach einem Stoß, bevor der nächste zählt. Der gelbe Ring zeigt, wann es so weit ist. */
export const SPERRE = 1.5;
export function flut(p: Vec3, rutsche: boolean) {
  if (rutsche && p.y > 0.2 && p.z > 8 && p.z < 21 && Math.abs(p.x - 40) < 3.2)
    return { y: 9.7 - (9.57 * (p.z - 8)) / 13, id: 'Rutschwasser' };
  if (p.x >= 24 && p.x <= 56 && p.z >= 14 && p.z <= 38) return { y: 0.13, id: 'Kaiserbad' };
  return null;
}
export function planschen(l: Stand, t: Takt): Ergebnis {
  const b = l.bad,
    p = l.pos,
    k = t.bild.skater,
    dt = t.dt;
  if (l.pop === t.zeit && p.y > 9) b.oben = true;
  if (!b.drin && p.y < 2 && p.z > 17) {
    b.drin = true;
    b.seit = t.zeit;
    if (b.oben && abstand(b, p) < 6) {
      l.weg = true;
      l.n = 2;
      l.treffer = t.zeit;
    }
  }
  if (!b.drin) return p.y < -0.3 ? weil('Neben dem Becken gelandet! Rutsch geradeaus hinein.') : 'weiter';
  if (p.x < 22 || p.x > 58 || p.z < 14 || p.z > 40 || p.y < -0.4) return weil('Du bist aus dem Becken gefahren! Bleib im Wasser.');
  const zeit = t.zeit - b.stoss;
  const d = abstand(b, p);
  if (zeit > SPERRE && d < 3 * t.fang && k.speed > 3.1) {
    const a = Math.atan2(k.vel.z, k.vel.x);
    b.vx = Math.cos(a) * T.UNTEN_SCHUB;
    b.vz = Math.sin(a) * T.UNTEN_SCHUB;
    b.stoss = l.treffer = t.zeit;
    l.n++;
  }
  // Das Wasser reflektiert den Stoß an den Wänden. Wenn Luft fehlt, bleibt die Matte am Rand.
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  if (b.x < 26 || b.x > 54 || b.z < 16 || b.z > 36) {
    if (l.n >= 6) {
      b.rand = true;
      l.n = 7;
      return 'ziel';
    }
    if (b.x < 26 || b.x > 54) b.vx *= -0.87;
    if (b.z < 16 || b.z > 36) b.vz *= -0.87;
    b.x = Math.min(54, Math.max(26, b.x));
    b.z = Math.min(36, Math.max(16, b.z));
  }
  if (!b.rand && l.n < 6) {
    b.vx += dt * (-0.88 * b.vx + 0.17 * (40 - b.x) + 1.4 * Math.cos(l.zeit * 1.6));
    b.vz += dt * (-0.88 * b.vz + 0.17 * (26 - b.z) + 1.2 * Math.sin(l.zeit * 1.2));
  }
  return 'weiter';
}
