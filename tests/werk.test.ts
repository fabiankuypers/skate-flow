import { describe, expect, it } from 'vitest';
import { Werk, kran } from '../src/flow/werk';
import { buildLevel } from '../src/levels/builder';
import { STAHLWERK } from '../src/levels/stahlwerk';
import { createCollisionWorld } from '../src/sim/collision';
import { TUNING as T } from '../src/core/tuning';

describe('Umsetzen per Brückenkran', () => {
  it('kündigt beide Wechsel an und gibt Grün erst nach dem Einrasten frei', () => {
    for (const [plan, d] of [
      ['eins', 20],
      ['zwei', 15],
    ] as const) {
      expect(kran(plan, d - 3.1).warnung).toBe(false);
      expect(kran(plan, d - 3)).toMatchObject({ warnung: true, feld: 49, ziel: 71 });
      expect(kran(plan, d + 1)).toMatchObject({ feld: null, ziel: 71 });
      expect(kran(plan, d + 2)).toMatchObject({ feld: 71, warnung: false });
      expect(kran(plan, 2 * d - 1)).toMatchObject({ warnung: true, feld: 71, ziel: 49 });
    }
  });
  it('lässt die Fläche auch im Sprung bestehen und setzt die Rampe nie unter einen Fahrer', () => {
    const b = buildLevel(STAHLWERK).collider,
      flach = createCollisionWorld(b),
      w = new Werk('eins', b, flach);
    const frei = { x: 90, y: 0, z: 60 },
      nord = { ...frei, z: 49, y: 3 },
      sued = { ...frei, z: 71 };
    const ab = 20 * T.SIM_HZ;
    expect(w.schritt(ab, nord)).toBe(w.nord);
    expect(w.schritt(ab + 1, frei)).toBe(flach);
    const ende = ab + 1 + 2 * T.SIM_HZ;
    expect(w.schritt(ende, sued)).toBe(flach);
    expect(w.schritt(ende + 1, frei)).toBe(w.sued);
    w.reset(ende + 2);
    expect(w.schritt(ende + 2, frei)).toBe(w.nord);
  });
});
