/** Linie mit Fußweg in Uluwatu: Kickflip, absteigen, 3 m Klippe hoch, im Sprung aufs Brett und direkt ins Geländer. */
import { DIR8, type Vec3 } from '../../src/core/types';
import type { LevelDef } from '../../src/levels/types';
import { Rider } from './harness';

/** Läuft auf p zu: die Richtungstaste, die von der Kamera aus am besten passt. */
export function towards(r: Rider, p: { x: number; z: number }): void {
  const c = r.s.camera.heading, k = r.k.pos;
  const dx = p.x - k.x, dz = p.z - k.z;
  // Winkel im Uhrzeigersinn von der Blickrichtung aus.
  const a = Math.atan2(dx * -c.z + dz * c.x, dx * c.x + dz * c.z);
  r.dir = DIR8[(Math.round(a / (Math.PI / 4)) + 8) % 8]!;
}

export interface FootLine { readonly rider: Rider; readonly ok: boolean; readonly start: { readonly pos: Vec3; readonly dir: Vec3 } }

export function footLine(def: LevelDef): FootLine {
  const start = { pos: { x: 56, y: 6, z: 58 }, dir: { x: 0, y: 0, z: -1 } };
  const r = new Rider(def).at(start.pos, start.dir, 15);
  const near = (p: { x: number; z: number }, d: number) => (q: Rider) => Math.hypot(q.k.pos.x - p.x, q.k.pos.z - p.z) < d;
  const run = (p: { x: number; z: number }, d: number, maxS = 4): boolean => {
    for (let i = 0; i < maxS * 120; i++) {
      if (near(p, d)(r)) return true;
      towards(r, p);
      r.tick();
    }
    return false;
  };
  r.run(0.25).ollie(0.2).run(0.03);
  r.dir = 'L';
  r.tap('flip');
  r.dir = 'N';
  r.run(0.38).tap('walk');
  const cliff = { x: 55, z: 30 };
  let ok = run(cliff, 9.6);
  r.press('ollie');
  ok = r.until((q) => q.k.state === 'Climb', 1) && ok;
  r.release('ollie');
  ok = r.until((q) => q.k.state === 'Walk', 1) && r.k.pos.y > 8.9 && ok;
  ok = run({ x: 53, z: 17 }, 4) && ok;
  ok = run({ x: 48.5, z: 16 }, 0.9) && ok;
  towards(r, { x: 40, z: 16 });
  r.press('ollie').run(0.16);
  r.press('grind').release('ollie');
  ok = r.until((q) => q.k.state === 'Grind', 1) && ok;
  r.dir = 'N';
  r.run(0.5).release('grind');
  r.ollie(0.2).run(1.6);
  return { rider: r, ok, start };
}
