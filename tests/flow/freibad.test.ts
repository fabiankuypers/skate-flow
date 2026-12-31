import { describe, it, expect } from 'vitest';
import { buildLevel } from '../../src/levels/builder';
import { validateLevel } from '../../src/levels/validate';
import { createLevelRaycaster } from '../../src/levels/lib/bvh';
import { NORTHSIDE_POOL as bad } from '../../src/levels/northside';
import { Rider } from './harness';
import { BAD, badRunde } from './routes/northside';

describe('Northside Pool', () => {
  const b = buildLevel(bad);
  it('hat geschlossene Fahrflächen und eindeutige Ziele', () => {
    expect(validateLevel(bad, b)).toEqual([]);
    expect(b.rails.length).toBeGreaterThanOrEqual(40);
    expect(b.rails.reduce((total, rail)=>total+rail.length,0)).toBeGreaterThanOrEqual(1000);
    expect(new Set(bad.gaps.map((g) => g.id)).size).toBe(37);
    expect(bad.goals).toHaveLength(15);
  });
  // Am Dach-Portal vorbei: Durch dessen Ring ginge es auf die Himmelsinsel.
  it('erreicht das Eingangsdach von beiden Seiten und überquert das Tor',()=>{
    for(const [x,y,z,dx,dz,ende] of [[3,0,28,0,1,65],[77.4,2.2,24,0,1,65],[4,4.6,65.1,1,0,76]] as const){
      const r=new Rider(bad).at({x,y,z},{x:dx,y:0,z:dz},12);
      r.press('ollie');
      expect(r.until(f=>(dx?f.k.pos.x:f.k.pos.z)>ende)).toBe(true);
      expect(r.k.pos.y).toBeCloseTo(4.6,1);
      expect(r.ev('bail')).toHaveLength(0);
    }
  });
  for (const route of BAD)
    it(
      route.name + ' mit versetzten Starts, Sprüngen und Kurven',
      () => {
        const fehler: string[] = [];
        for (let i = 1; i <= 20; i++) {
          const l = badRunde(route, { seed: i, dz: 0.25 * Math.sin(i), jitterMs: 33, laps: 2, trick: i % 2 ? 'flip' : 'grab' });
          if (!l.ok || !l.rider.ev('comboBanked').length) fehler.push(i + ' ' + l.why);
          if (route === BAD[0]) expect(Math.min(...l.rider.log.map((s) => s.skater.pos.y))).toBeGreaterThan(-0.15);
        }
        expect(fehler).toEqual([]);
      },
      30000,
    );
  it('rollt auch aus beiden Becken, Ecken und von den Rängen wieder weg', () => {
    const ray = createLevelRaycaster(b.collider),
      fehler: string[] = [];
    const r = new Rider(bad);
    for (let x = 2; x < 80; x += 4)
      for (let z = 1; z < 72; z += 4) {
        const hit = ray.raycast({ x, y: 17, z }, { x: 0, y: -1, z: 0 }, 24);
        if (!hit) {
          fehler.push('Loch ' + x + '/' + z);
          continue;
        }
        const a = x * 13 + z * 11;
        r.at({ ...hit.point, y: hit.point.y + 0.05 }, { x: Math.cos(a), y: 0, z: Math.sin(a) }, 10);
        r.log = [];
        r.events = [];
        r.inputs = [];
        r.release('ollie');
        r.dir = 'N';
        r.run(2.5, (f) => {
          if (f.log.length > 160) f.dir = 'L';
        });
        if (
          !r.log.every((s) => {
            const p = s.skater.pos;
            // Die Entenrutsche fliegt absichtlich weit hinaus.
            return s.reise || p.y >= -3.1 && p.x >= -0.1 && p.z >= -0.1 && p.x <= 80.1 && p.z <= 72.1;
          }) ||
          !r.log.slice(90).some((s) => Math.hypot(s.skater.pos.x - x, s.skater.pos.z - z) > 2)
        )
          fehler.push(x + '/' + z);
      }
    expect(fehler).toEqual([]);
  }, 45000);
});
