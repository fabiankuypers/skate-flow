import { describe, expect, it } from 'vitest';
import type { LevelId } from '../../src/core/types';
import { loadLevelDef } from '../../src/levels/registry';
import { torRinge } from '../../src/levels/tore';
import { Rider } from './harness';

/** Jedes Portal führt aus beiden Ringen, von vorn und von hinten, mit Brett und zu Fuß an den anderen Ort, ohne Sturz und ohne Pendeln. */
describe('Portale', () => {
  for (const id of ['northside', 'galleria', 'stahlwerk', 'westside', 'oper', 'kronenturm'] as LevelId[]) it(id, async () => {
    const d = await loadLevelDef(id), schlecht: string[] = [];
    for (const t of d.tore ?? []) torRinge(t).forEach((e, nr) => {
      for (const s of [1, -1]) for (const fuss of [false, true]) {
        const r = new Rider(d, 1), v = { x: e.hinein.x * s, y: 0, z: e.hinein.z * s }, wie = `${t.id} Ring ${nr + 1} ${s > 0 ? 'vorn' : 'hinten'} ${fuss ? 'zu Fuß' : 'Brett'}`;
        r.at({ x: e.an.x - v.x * 1.4, y: e.an.y + 0.02, z: e.an.z - v.z * 1.4 }, v, fuss ? 3 : 7);
        if (fuss) { r.tap('walk'); r.dir = 'U'; }
        if (!r.until((q) => q.ev('schleuder').length > 0, 1.5)) { schlecht.push(`${wie}: nicht durch, ${r.k.state}`); continue; }
        if (Math.hypot(r.k.pos.x - e.zu.x, r.k.pos.z - e.zu.z) > 2) schlecht.push(`${wie}: falscher Ort`);
        r.dir = 'N'; r.run(1.2);
        if (r.ev('schleuder').filter((q) => (q as { id?: string }).id === t.id).length > 1) schlecht.push(`${wie}: pendelt`);
        if (r.ev('bail').length || r.ev('draussen').length) schlecht.push(`${wie}: Sturz`);
      }
    });
    expect(schlecht).toEqual([]);
  });
});
