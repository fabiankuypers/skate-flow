import { describe, expect, it } from 'vitest';
import type { LevelId, Vec3 } from '../../src/core/types';
import { TUNING } from '../../src/core/tuning';
import { createLevelRaycaster } from '../../src/levels/lib/bvh';
import type { BuiltRail } from '../../src/levels/types';
import { loadLevelDef } from '../../src/levels/registry';
import { gebaut, Rider } from './harness';

const KARTEN: LevelId[] = ['arroyo', 'canggu', 'kohPhangan', 'sriThanu', 'laternenbucht', 'ubud', 'uluwatu', 'regenbogen', 'northside', 'galleria', 'stahlwerk', 'westside', 'oper', 'kronenturm'];
/** Höhe der Rail über den Füßen, wo der Schritt von a nach b sie kreuzt, sonst -1. */
function quert(l: BuiltRail, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const g of l.segments) {
    const ux = g.b.x - g.a.x, uz = g.b.z - g.a.z, det = dx * uz - dz * ux;
    if (Math.abs(det) < 1e-9) continue;
    const t = ((g.a.x - a.x) * uz - (g.a.z - a.z) * ux) / det, k = ((g.a.x - a.x) * dz - (g.a.z - a.z) * dx) / det;
    if (t >= 0 && t < 1 && k >= 0 && k <= 1) return g.a.y + (g.b.y - g.a.y) * k - (a.y + (b.y - a.y) * t);
  }
  return -1;
}
/** Im Sprung zählen bis 45 cm als darübergesprungen, die Knie sind angezogen. */
/** Keine Rail lässt sich durchfahren: jede Rail und jeder Bogen aller Karten, alle 7 m, von beiden Seiten, quer und schräg, rollend, geduckt und mit Grind. */
describe('Rails sind fest', () => {
  for (const id of KARTEN) it(id, async () => {
    const d = await loadLevelDef(id), b = gebaut(d), ray = createLevelRaycaster(b.collider), durch: string[] = [], r = new Rider(d, 1);
    let proben = 0;
    for (const l of [...b.rails, ...b.bruecken.map((q) => q.rail)]) {
      let bis = 3.5;
      for (const g of l.segments) {
        const len = Math.hypot(g.b.x - g.a.x, g.b.z - g.a.z);
        for (; bis < len; bis += 7) {
          const k = bis / len, m = { x: g.a.x + (g.b.x - g.a.x) * k, y: g.a.y + (g.b.y - g.a.y) * k, z: g.a.z + (g.b.z - g.a.z) * k }, tx = (g.b.x - g.a.x) / len, tz = (g.b.z - g.a.z) / len;
          for (const [seite, schraeg, taste, v] of [[1, 0, '', 12], [-1, 0, 'ollie', 12], [1, 1.2, 'ollie', 16], [-1, 1.2, '', 8], [1, 0.5, 'grind', 12]] as const) {
            const w = Math.hypot(1, schraeg), dir = { x: (-tz * seite + tx * schraeg) / w, y: 0, z: (tx * seite + tz * schraeg) / w }, von = { x: m.x - dir.x * 2.4, y: m.y, z: m.z - dir.z * 2.4 };
            const boden = (p: Vec3): number | null => ray.raycast({ x: p.x, y: m.y + 0.2, z: p.z }, { x: 0, y: -1, z: 0 }, 1.7)?.point.y ?? null, y0 = boden(von), y1 = boden(m);
            // Nur wo sie zwischen Schienbein und Brust über ebenem Boden liegt und der Anlauf frei ist.
            if (y0 === null || y1 === null || Math.abs(y0 - y1) > 0.05 || m.y - y1 < TUNING.F_RAIL_WAND_TIEF + 0.02 || m.y - y1 > TUNING.F_RAIL_WAND_HOCH - 0.02 || ray.raycast({ x: von.x, y: y0 + 0.4, z: von.z }, dir, 3.2)) continue;
            r.at({ x: von.x, y: y0 + 0.02, z: von.z }, dir, v);
            if (taste) r.press(taste);
            proben++;
            for (let t = 0; t < 45; t++) {
              const alt = r.k.pos; r.tick(); const p = r.k.pos;
              if (['Grind', 'Bail', 'GetUp', 'Lip'].includes(r.k.state) || r.ev('schleuder').length) break;
              const h = quert(l, alt, p);
              if (h > (r.k.state === 'Air' ? 0.45 : TUNING.F_RAIL_WAND_TIEF) && h < TUNING.F_RAIL_WAND_HOCH) { durch.push(`${l.id} ${m.x.toFixed(0)},${m.z.toFixed(0)},${m.y.toFixed(1)} ${taste || 'rollend'} schräg ${schraeg}, ${r.k.state} bei ${p.x.toFixed(1)},${p.z.toFixed(1)}, Rail ${h.toFixed(2)} m über den Füßen`); break; }
            }
            if (taste) r.release(taste);
          }
        }
        bis -= len;
      }
    }
    if (process.env.ZAHL) console.log(`${id}: ${proben} Proben, ${durch.length} hindurch`);
    expect(durch).toEqual([]);
  }, 120000);
});
