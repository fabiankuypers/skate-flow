import { describe, expect, it } from 'vitest';
import { AuftragLauf } from '../src/story/auftrag';
import { AUFTRAEGE } from '../src/story/kapitel';
import { restSnapshot } from '../src/core/mock';

/** Ziele hoch über dem Start: Wer am Start steht, ist nicht „zu weit weg“ (sonst beginnt der Vorlauf endlos von vorn). */
describe('Aufträge beginnen nicht sofort von vorn', () => {
  AUFTRAEGE.forEach((a, nr) => it(a.id, () => {
    const lauf = new AuftragLauf(nr), { pos, dir } = lauf.start;
    const bild = restSnapshot();
    for (const dy of [0, -0.05, -0.1]) {
      const ort = { ...pos, y: pos.y + dy };
      const s = {
        ...bild,
        skater: {
          ...bild.skater, pos: ort, contactPoint: ort, forward: dir,
          speed: 4, vel: { x: dir.x * 4, y: 0, z: dir.z * 4 },
        },
      };
      expect(lauf.schritt([], s).filter((m) => m.art === 'daneben')).toEqual([]);
    }
  }));
});
