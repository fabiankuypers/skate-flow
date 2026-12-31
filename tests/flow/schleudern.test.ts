/** Die Riesenschleudern der Storykarten: aus jeder Richtung und von jedem Rand des Feldes trägt der Wurf sicher ans Ziel, alle Flugringe klingen. */
import { describe, expect, it } from 'vitest';
import type { LevelId } from '../../src/core/types';
import { loadLevelDef } from '../../src/levels/registry';
import { flugpunkt, ringAnteil, SCHLEUDERN } from '../../src/levels/schleudern';
import { Rider } from './harness';

describe.each(Object.keys(SCHLEUDERN) as (keyof typeof SCHLEUDERN)[])('Riesenschleudern %s', (id) => {
  it('tragen sicher ans Ziel und durch alle Ringe', async () => {
    const def = await loadLevelDef(id), bad: string[] = [];
    for (const l of def.launchers ?? []) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (const tempo of [6, 18]) {
      const w = `${l.id} ${dx}/${dz} ${tempo}`, r = new Rider(def, 1).at({ x: (l.rect.x0 + l.rect.x1) / 2, y: l.y, z: (l.rect.z0 + l.rect.z1) / 2 }, { x: dx, y: 0, z: dz }, tempo);
      if (!r.until((x) => x.ev('schleuder').length > 0, 0.6)) { bad.push(`${w}: startet nicht`); continue; }
      r.until((x) => x.k.state !== 'Air', 9);
      const p = r.k.pos, wo = `${p.x.toFixed(1)}/${p.y.toFixed(1)}/${p.z.toFixed(1)}`;
      if (Math.hypot(p.x - l.to.x, p.z - l.to.z) > 3 || Math.abs(p.y - l.to.y) > 1.5) bad.push(`${w}: landet ${wo}`);
      if (r.ev('flugring').length !== (l.ringe ?? 0)) bad.push(`${w}: ${r.ev('flugring').length} Ringe`);
      for (const e of r.ev('flugring')) if (e.type === 'flugring') { const q = flugpunkt(l, ringAnteil(e.nr, e.von)); if (Math.hypot(q.x - e.pos.x, q.y - e.pos.y, q.z - e.pos.z) > 2.4) bad.push(`${w}: neben Ring ${e.nr}`); }
      r.run(0.8);
      if (r.ev('bail').length || r.ev('draussen').length) bad.push(`${w}: Sturz nach der Landung ${wo}`);
    }
    expect(bad).toEqual([]);
  }, 60000);
});

/** Wer mit dem Brett in der Hand auf eine Schleuder läuft, fliegt ans selbe Ziel und steht schon im Flug auf dem Brett. */
describe('Schleudern zu Fuß', () => {
  for (const id of ['northside', 'galleria', 'stahlwerk', 'westside', 'oper', 'kronenturm', 'sriThanu', 'laternenbucht', 'kohPhangan', 'ubud', 'canggu', 'uluwatu', 'arroyo', 'regenbogen'] as LevelId[]) it(id, async () => {
    const def = await loadLevelDef(id), bad: string[] = [];
    for (const l of def.launchers ?? []) {
      const m = { x: (l.rect.x0 + l.rect.x1) / 2, z: (l.rect.z0 + l.rect.z1) / 2 }, meer = l.meer !== undefined;
      let hin = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const weg = meer ? 0 : (dx ? l.rect.x1 - l.rect.x0 : l.rect.z1 - l.rect.z0) / 2 + 1.2, w = `${l.id} ${dx}/${dz}`;
        const r = new Rider(def, 1).at({ x: m.x - dx * weg, y: l.y + (meer ? 6 : 0.02), z: m.z - dz * weg }, { x: dx, y: 0, z: dz }, 1);
        r.tap('walk');
        if (!r.k.state.startsWith('Walk')) continue;
        r.dir = 'U';
        // Von manchen Seiten steht etwas im Weg.
        if (!r.until((q) => q.ev('schleuder').some((e) => (e as { id?: string }).id === l.id), 3)) continue;
        r.dir = 'N';
        hin++;
        if (r.k.state !== 'Air' || r.ev('walk').length !== 2) bad.push(`${w}: nicht auf dem Brett, ${r.k.state}`);
        // Aus Gewohnheit noch aufsteigen darf das Brett nicht kosten.
        r.run(0.1).tap('walk');
        if (r.k.state !== 'Air') bad.push(`${w}: Brett wieder weg, ${r.k.state}`);
        // Die Hüpfwolke wirft gleich weiter: Es zählt, dass er am Ziel ankommt.
        const da = r.until((q) => Math.hypot(q.k.pos.x - l.to.x, q.k.pos.z - l.to.z) < 4 && Math.abs(q.k.pos.y - l.to.y) < 1.5, 12), p = r.k.pos;
        if (!da) bad.push(`${w}: kommt nicht an, ${p.x.toFixed(1)}/${p.y.toFixed(1)}/${p.z.toFixed(1)}`);
        r.run(0.5);
        if (r.ev('bail').length || r.ev('draussen').length) bad.push(`${w}: Sturz`);
      }
      if (!hin) bad.push(`${l.id}: von keiner Seite zu Fuß erreicht`);
    }
    expect(bad).toEqual([]);
  }, 60000);
});
