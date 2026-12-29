import { describe, it, expect } from 'vitest';
import { buildLevel } from '../../src/levels/builder';
import { validateLevel } from '../../src/levels/validate';
import { createLevelRaycaster } from '../../src/levels/lib/bvh';
import { OPER as werk } from '../../src/levels/oper';
import { Rider } from './harness';
import { setMeter } from '../../src/flow/world';
import { TUNING } from '../../src/core/tuning';
import { OPERN_RUNDEN as WERK } from './routes/oper';
import { werkRunde } from './routes/stahlwerk';

describe('Opernplatz', () => {
  const b = buildLevel(werk);
  it('entfernt beim Leeren des Spezialbalkens auch den Tempobonus', () => {
    const r = new Rider(werk);
    const start = () => r.at({ x: 98, y: 5.05, z: 34 }, { x: 1, y: 0, z: 0 }, TUNING.STORY_TEMPO);
    setMeter(r.world, TUNING.F_METER_FULL);
    start();
    expect(r.s.special.glowing).toBe(true);
    setMeter(r.world, 0);
    start();
    expect(r.s.special.glowing).toBe(false);
    expect(r.s.special.meter).toBe(0);
  });
  it('hat geschlossene Fahrflächen und eindeutige Ziele', () => {
    expect(validateLevel(werk, b)).toEqual([]);
    expect(b.rails.length).toBeGreaterThanOrEqual(70);
    expect(b.rails.reduce((total, rail) => total + rail.length, 0)).toBeGreaterThanOrEqual(2500);
    expect(new Set(werk.gaps.map((g) => g.id)).size).toBe(19);
    expect(werk.goals).toHaveLength(15);
  });
  for (const route of WERK)
    it(
      route.name + ' mit versetzten Starts, Sprüngen und Kurven',
      () => {
        const fehler: string[] = [];
        for (let i = 1; i <= 12; i++) {
          const l = werkRunde(route, { seed: i, dz: 0.25 * Math.sin(i), jitterMs: 33, laps: 2, trick: i % 2 ? 'flip' : 'grab' }, werk);
          if (!l.ok || !l.rider.ev('comboBanked').length) fehler.push(i + ' ' + l.why);
          if (route === WERK[0]) expect(Math.min(...l.rider.log.map((s) => s.skater.pos.y))).toBeGreaterThan(-0.15);
        }
        expect(fehler).toEqual([]);
      },
      30000,
    );
  it('rollt auch aus allen Ecken und von den Galerien wieder weg', () => {
    const ray = createLevelRaycaster(b.collider),
      fehler: string[] = [];
    const r = new Rider(werk);
    for (let x = 2; x < 224; x += 6)
      for (let z = 1; z < 264; z += 6) {
        const hit = ray.raycast({ x, y: 40, z }, { x: 0, y: -1, z: 0 }, 44);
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
            return p.y >= -0.1 && p.x >= -0.1 && p.z >= -0.1 && p.x <= 224.1 && p.z <= 264.1;
          }) ||
          !r.log.slice(90).some((s) => Math.hypot(s.skater.pos.x - x, s.skater.pos.z - z) > 2)
        )
          fehler.push(
            x +
              '/' +
              z +
              ' ' +
              JSON.stringify(hit.point) +
              ' ' +
              JSON.stringify(r.k.pos) +
              ' ' +
              r.k.state +
              ' min ' +
              Math.min(...r.log.map((s) => s.skater.pos.y)),
          );
      }
    expect(fehler).toEqual([]);
  }, 90000);
});
