import { describe, expect, it } from 'vitest';
import { ARROYO } from '../../src/levels/arroyo';
import { TUNING } from '../../src/core/tuning';
import { Rider } from './harness';

describe('Rollen ohne Sprung', () => {
  /** Oben auf der Terrasse im Kanal, kurz vor der Stufe bei x 81, mit gehaltenem Links. */
  const stufe = (tempo: number) => {
    const r = new Rider(ARROYO, 1).at({ x: 85, y: 4.5, z: 16 }, { x: -1, y: 0, z: 0 }, tempo);
    r.run(0.25);
    r.dir = 'L';
    r.run(1);
    return r;
  };
  it('stürzt nicht, wenn man beim Lenken über eine Stufe rollt', () => {
    const luft = [5, 7, 9].map((v) => {
      const r = stufe(v);
      expect(r.ev('bail')).toEqual([]);
      return r.log.some((s) => s.skater.state === 'Air');
    });
    expect(luft).toContain(true);
  });
  it('bleibt nicht vor einem Hydranten stehen', () => {
    const p = ARROYO.posts![0]!.pos;
    for (const seite of [0, 0.05, -0.05, 0.3, -0.3]) {
      const r = new Rider(ARROYO, 1).at({ x: p.x + seite, y: p.y, z: p.z - 4 }, { x: 0, y: 0, z: 1 }, 7);
      r.dir = 'U';
      r.run(2);
      expect(r.ev('bail')).toEqual([]);
      expect(Math.hypot(r.k.pos.x - p.x, r.k.pos.z - p.z)).toBeGreaterThan(2);
      expect(r.k.speed).toBeGreaterThan(2);
    }
  });
  it('lässt einen schiefen Sprung weiter stürzen', () => {
    expect(TUNING.F_ROLL_LAND_MS).toBeLessThan(1000);
    const r = new Rider(ARROYO, 1).at({ x: 85, y: 4.5, z: 16 }, { x: -1, y: 0, z: 0 }, 9);
    r.press('ollie').run(0.3);
    r.release('ollie');
    r.dir = 'L';
    r.run(1.2);
    expect(r.ev('bail').length).toBeGreaterThan(0);
  });
});
