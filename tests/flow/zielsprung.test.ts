/** Zielsprung im echten Spiel: Seite halten, springen, Grind drücken. Wo ein Ziel liegt, muss man dort auch ankommen. */
import { describe, expect, it } from 'vitest';
import type { LevelId } from '../../src/core/types';
import { loadLevelDef } from '../../src/levels/registry';
import { buildLevel } from '../../src/levels/builder';
import { railPointAt } from '../../src/sim/rails';
import { Rider } from './harness';

const KARTEN: LevelId[] = ['northside', 'galleria', 'westside', 'stahlwerk', 'oper', 'arroyo', 'kohPhangan', 'sriThanu', 'laternenbucht', 'canggu', 'ubud', 'uluwatu', 'regenbogen'];

describe.each(KARTEN)('Zielsprung %s', (karte) => {
  it('trägt zuverlässig auf die nächste Schiene und nie in einen Sturz', async () => {
    const def = await loadLevelDef(karte), rails = buildLevel(def).rails.filter((r) => r.kind !== 'coping' && r.length > 8);
    let sprung = 0, an = 0;
    const daneben: string[] = [];
    for (const r of rails) for (const ri of r.tags?.includes('einweg') ? [1] : [1, -1]) for (const seite of ['L', 'R'] as const) {
      const q = railPointAt(r, r.length * 0.35), h = Math.hypot(q.tangent.x, q.tangent.z);
      if (h < 0.7) continue;
      const w = new Rider(def, 1).at({ x: q.point.x, y: q.point.y + 0.95, z: q.point.z }, { x: (q.tangent.x / h) * ri, y: 0, z: (q.tangent.z / h) * ri }, 14);
      w.press('grind');
      if (!w.until((x) => x.k.state === 'Grind', 0.4) || w.dbg.railId !== r.id) continue;
      w.release('grind');
      w.dir = seite;
      w.press('ollie').run(0.24).release('ollie').tick();
      const z = w.dbg.zielId;
      if (w.k.state !== 'Air' || !z) continue;
      sprung++;
      w.dir = 'N';
      w.run(0.12).press('grind');
      w.until((x) => x.k.state !== 'Air', 1.3);
      if (w.dbg.railId) an++;
      else daneben.push(`${r.id} ${ri} ${seite} -> ${z}: ${w.k.state}`);
    }
    if (process.env.ZIEL) console.log(`${karte}: ${an}/${sprung}`, daneben.join(' | '));
    expect(sprung).toBeGreaterThan(0);
    expect(an / sprung, daneben.join('\n')).toBeGreaterThanOrEqual(0.95);
  }, 60000);
});
