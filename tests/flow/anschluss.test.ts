import { describe, expect, it } from 'vitest';
import type { LevelId } from '../../src/core/types';
import { loadLevelDef } from '../../src/levels/registry';
import { ausfluege, fliege } from './anschluss';

const KARTEN: LevelId[] = ['arroyo', 'canggu', 'kohPhangan', 'sriThanu', 'laternenbucht', 'ubud', 'uluwatu', 'regenbogen', 'northside', 'galleria', 'stahlwerk', 'westside', 'oper', 'kronenturm'];
/** Nach jedem Wurf und jedem Portal, egal wie man hineinfährt: Grind halten, die nächste Rail fängt, und die Kombo läuft dort weiter. */
describe('Anschluss: hinter jedem Wurf und jedem Portal liegt eine Rail', () => {
  for (const id of KARTEN) it(id, async () => {
    const d = await loadLevelDef(id), offen: string[] = [];
    for (const a of ausfluege(d)) for (let k = 0; k < 4; k++) {
      const f = fliege(d, a, k, 9);
      if (!f.zuendet || !f.rails.length || f.nach <= 0.4 || f.ende === 'Bail') offen.push(`${a.id} #${k}: ${f.zuendet ? f.rails.join('>') || 'keine Rail' : 'zündet nicht'}, ${f.nach.toFixed(1)} s, ${f.ende} bei ${f.pos.x.toFixed(0)},${f.pos.z.toFixed(0)},${f.pos.y.toFixed(0)}`);
    }
    expect(offen).toEqual([]);
  });
});
