/** Die Riesenschleudern der Storykarten: aus jeder Richtung und von jedem Rand des Feldes trägt der Wurf sicher ans Ziel, alle Flugringe klingen. */
import { describe, expect, it } from 'vitest';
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
