/** Kehren: Wer auf einer Schiene zum Abgrund rutscht, kommt im selben Grind auf ihr zurück. */
import { describe, expect, it } from 'vitest';
import { buildLevel } from '../../src/levels/builder';
import { punktAn } from '../../src/levels/lib/bruecken';
import { loadLevelDef } from '../../src/levels/registry';
import { MAP_IDS } from '../../src/data/maps';
import { Rider } from './harness';

describe('Kehren', () => {
  for (const id of ['arroyo', 'kohPhangan', 'canggu'] as const) it(id, async () => {
    const def = await loadLevelDef(id), b = buildLevel(def), kehren = b.bruecken.filter((e) => e.art === 'kehre');
    expect(kehren.length, 'jedes Tag ergibt eine Kehre').toBe(def.rails.flatMap((r) => r.tags?.filter((t) => t.startsWith('kehre')) ?? []).length);
    for (const e of kehren) {
      const r = b.rails.find((x) => x.id === e.a.rail)!, dir = e.a.dir, seg = r.segments[0]!, t = { x: seg.tangent.x * dir, y: 0, z: seg.tangent.z * dir };
      const p = punktAn(r, Math.max(0.6, Math.min(r.length - 0.6, e.b.s - dir * 1.2))), x = new Rider(def, 2).at({ x: p.x - t.x * 0.5, y: p.y + 0.4, z: p.z - t.z * 0.5 }, t, 12);
      x.held.grind = true;
      expect(x.until((q) => q.dbg.mode === 'rail', 1), `${e.rail.id}: steht auf der Schiene`).toBe(true);
      let zurueck = false;
      for (let i = 0; i < 480 && !zurueck; i++) {
        const v = x.s.balance?.needle ?? 0;
        x.dir = v > 0.05 ? 'L' : v < -0.05 ? 'R' : 'N';
        x.tick();
        expect(x.dbg.mode, `${e.rail.id} nach ${i} Ticks`).toBe('rail');
        zurueck = x.s.skater.grind?.railId === r.id && x.k.vel.x * t.x + x.k.vel.z * t.z < -5;
      }
      expect(zurueck, `${e.rail.id}: kommt zurück`).toBe(true);
    }
  });
});

describe('Verbindungsstücke', () => {
  it('haben auf jeder Karte eigene Ids, sonst springt der Fahrer am Ende auf das falsche Rail', async () => {
    for (const id of MAP_IDS) {
      const ids = buildLevel(await loadLevelDef(id)).bruecken.map((b) => b.rail.id);
      expect(new Set(ids).size, id).toBe(ids.length);
    }
  });
});
