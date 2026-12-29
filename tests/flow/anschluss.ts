/**
 * Spieler nach einem Wurf oder Portal: Er drückt im Flug Grind und hält ihn, gleicht die Balance aus und springt nur an freien Enden.
 * Fängt eine Rail, und wie lange hält die Kombo? Test und Planer (dev/anschluss-plan.ts) benutzen denselben Spieler.
 */
import { torRinge } from '../../src/levels/tore';
import type { LevelDef } from '../../src/levels/types';
import type { Vec3 } from '../../src/core/types';
import { gebaut, Rider } from './harness';

export interface Ausflug {
  readonly id: string;
  readonly art: 'wurf' | 'meer' | 'tor';
  /** Landepunkt (Wurf) oder Mitte des Rings, aus dem man kommt, und Flugrichtung dort. */
  readonly ziel: Vec3;
  readonly dir: Vec3;
  start(r: Rider, k: number): void;
}
export interface Folge { readonly zuendet: boolean; readonly rails: readonly string[]; readonly s: number; /** Sekunden vom ersten Grind an. */ readonly nach: number; readonly ende: string; readonly pos: Vec3 }

const flach = (v: Vec3): Vec3 => { const l = Math.hypot(v.x, v.z); return l < 1e-6 ? { x: 1, y: 0, z: 0 } : { x: v.x / l, y: 0, z: v.z / l }; };
export function ausfluege(d: LevelDef): Ausflug[] {
  return [
    ...(d.launchers ?? []).map((l): Ausflug => {
      const x = (l.rect.x0 + l.rect.x1) / 2, z = (l.rect.z0 + l.rect.z1) / 2;
      return {
        id: l.id, art: l.meer !== undefined ? 'meer' : 'wurf', ziel: l.to, dir: flach({ x: l.to.x - x, y: 0, z: l.to.z - z }),
        start: (r, k) => { const a = k * 1.57 + 0.4; r.at({ x: x - Math.cos(a) * 1.2, y: l.y + (l.meer !== undefined ? 3 : 0.02), z: z - Math.sin(a) * 1.2 }, { x: Math.cos(a), y: 0, z: Math.sin(a) }, 9); },
      };
    }),
    // Jeder Ring führt hinaus, gefahren wird von vorn und von hinten.
    ...(d.tore ?? []).flatMap((t) => torRinge(t).map((e, i): Ausflug => ({
      id: `${t.id}${i ? ' zurück' : ''}`, art: 'tor', ziel: e.zu, dir: e.raus,
      start: (r, k) => { const v = k % 2 ? -1 : 1; r.at({ x: e.an.x - e.hinein.x * 1.4 * v, y: e.an.y + 0.02, z: e.an.z - e.hinein.z * 1.4 * v }, { x: e.hinein.x * v, y: 0, z: e.hinein.z * v }, 8 + k * 3); },
    }))),
  ];
}

export function fliege(d: LevelDef, a: Ausflug, k: number, maxS = 20): Folge {
  const r = new Rider(d, k + 1), b = gebaut(d);
  a.start(r, k);
  if (!r.until((q) => q.ev('schleuder').length > 0, 1.2)) return { zuendet: false, rails: [], s: 0, nach: 0, ende: r.k.state, pos: r.k.pos };
  const t0 = r.log.length, rails: string[] = [];
  let ab = -1, nadeln: number[] = [], gelesen = r.events.length;
  r.press('grind');
  for (let t = 0; t < 120 * maxS; t++) {
    const p = r.k.pos, v = r.k.vel, g = r.k.state === 'Grind', w = r.s.balance?.needle ?? 0;
    if (!g) nadeln = [];
    nadeln.push(w);
    const nd = w + (w - (nadeln.at(-7) ?? w)) * 4;
    r.dir = g && Math.abs(nd) > 0.15 ? (nd > 0 ? 'L' : 'R') : 'N';
    const e = g ? b.rails.find((q) => q.id === r.dbg.railId) : undefined;
    const ende = e && !e.closed ? [e.points[0]!, e.points.at(-1)!].find((q) => (q.x - p.x) * v.x + (q.z - p.z) * v.z > 0 && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 6.5) : undefined;
    // Schließt dort nahtlos die nächste Rail an, fährt er einfach weiter.
    const weiter = ende && b.rails.some((q) => q !== e && !q.closed && [q.points[0]!, q.points.at(-1)!].some((x) => Math.hypot(x.x - ende.x, x.y - ende.y, x.z - ende.z) < 0.5));
    // Endet sie vor einem Sprungfeld, rollt er darauf und fliegt weiter.
    const feld = ende && (d.launchers ?? []).some((l) => l.meer === undefined && Math.abs(ende.y - l.y) < 1.2 && ende.x > l.rect.x0 - 3 && ende.x < l.rect.x1 + 3 && ende.z > l.rect.z0 - 3 && ende.z < l.rect.z1 + 3);
    if (ende && !weiter && !feld) { r.press('ollie'); if (Math.hypot(ende.x - p.x, ende.z - p.z) < 0.6) r.release('ollie'); } else r.release('ollie');
    r.tick();
    for (; gelesen < r.events.length; gelesen++) { const q = r.events[gelesen]!; if (q.type === 'grindStart') { rails.push(q.railId); if (ab < 0) ab = r.log.length; } }
    if (r.k.state !== 'Grind' && r.k.state !== 'Air' && r.k.state !== 'Lip') break;
  }
  return { zuendet: true, rails, s: (r.log.length - t0) / 120, nach: ab < 0 ? 0 : (r.log.length - ab) / 120, ende: r.k.state, pos: r.k.pos };
}
