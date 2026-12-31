// tests/lookBali.test.ts: Ubud und Uluwatu. Dekor hält Spuren, Schienen und Kanten frei, alle Punkte sind gültig.
import { describe, expect, it } from 'vitest';
import { buildLevel } from '../src/levels/builder';
import type { LevelDef, Primitive } from '../src/levels/types';
import { UBUD } from '../src/levels/ubud';
import { ULUWATU } from '../src/levels/uluwatu';
import { ankleiden } from '../src/look/ankleiden';
import { Kit } from '../src/look/kit';
import { laneField, rund, strecke, type Lane } from '../src/look/ortBauBali';
import { lookIdFor } from '../src/look/scene';
import { lookThemeFor } from '../src/look/theme';
import { bankHeightAt } from './fixtures/look';

/** Fahrlinien der bewiesenen Routen (tests/flow/routes), halbe Breite 2 m wie im Arroyo-Test. */
const UBUD_LINIEN: Lane[] = [
  rund([[80, 112], [26, 112], [26, 12], [80, 12]], 10, 2), rund([[80, 112], [134, 112], [134, 12], [80, 12]], 10, 2),
  rund([[80, 112], [26, 112], [26, 59.4], [134, 59.4], [134, 12], [80, 12]], 10, 2), rund([[80, 112], [134, 112], [134, 52.6], [26, 52.6], [26, 12], [80, 12]], 10, 2),
  rund([[80, 98], [58, 98], [58, 26], [80, 26]], 10, 2), strecke(10, 59.4, 150, 59.4, 2), strecke(10, 52.6, 150, 52.6, 2),
];
const ULU_LINIEN: Lane[] = [
  rund([[104, 16], [104, 62], [16, 62], [16, 16]], 11, 2), rund([[104, 62], [104, 108], [16, 108], [16, 62]], 11, 2), rund([[104, 108], [104, 154], [16, 154], [16, 108]], 11, 2),
  rund([[104, 16], [104, 62], [30, 62], [30, 108], [104, 108], [104, 154], [16, 154], [16, 16]], 11, 2), rund([[66, 16], [66, 154], [16, 154], [16, 16]], 10, 2), rund([[108, 24], [66, 24], [66, 154]], 10, 2, false), strecke(92, 16, 110, 17.8, 2),
];

/** Flächen, auf denen man an (x, z) stehen kann. */
function ebenen(def: LevelDef, x: number, z: number): number[] {
  const out = [0];
  for (const p of def.primitives as readonly Primitive[]) {
    if (!('rect' in p)) continue;
    const r = p.rect;
    if (x < r.x0 - 0.02 || x > r.x1 + 0.02 || z < r.z0 - 0.02 || z > r.z1 + 0.02) continue;
    if (p.kind === 'box' || p.kind === 'building') out.push((p.y0 ?? 0) + p.height);
    else if (p.kind === 'bank') out.push(bankHeightAt(p, x, z));
  }
  return out.sort((a, b) => a - b);
}

for (const [def, linien] of [[UBUD, UBUD_LINIEN], [ULUWATU, ULU_LINIEN]] as const) {
  const theme = lookThemeFor(def.environment)!;
  describe(`Bildwelt ${def.name}`, () => {
    const built = buildLevel(def), kit = new Kit();
    ankleiden(kit, built, theme);

    it('hat eine eigene Bildwelt und ein Material für jedes Teil', () => {
      expect(theme.id).toBe(def.id);
      for (const p of built.parts) if (p.material !== 'boundary') expect(lookIdFor(theme, p)).toBeTruthy();
    });

    it('liefert nur gültige Punkte und bleibt im Dreiecksbudget', () => {
      let bad = 0;
      kit.eachVertex((_m, x, y, z) => { if (!Number.isFinite(x + y + z)) bad++; });
      expect(bad).toBe(0);
      expect(kit.triangles).toBeLessThan(900_000);
    });

    it('hält die Spuren bis 5 m über der Fahrfläche frei', () => {
      const f = laneField(linien), tal = laneField([strecke(80, 40, 80, 70, 2), strecke(58, 40, 58, 70, 2)]), bad = new Set<string>();
      kit.eachVertex((mat, x, y, z) => {
        // Farbe liegt auf der Fläche, auch auf Rampen
        if (mat === 'dunst' || mat === 'halo' || mat === 'decal' || mat === 'coat' || mat === 'maleB') return;
        // An der Ubud-Brücke liegen zwei Ebenen: unten kreuzen Tal- und Flussweg (3 m Luft), oben läuft das Deck auf 4 m.
        if (def.id === 'ubud' && x > 50 && x < 110 && z > 49 && z < 63) {
          const unten = tal(x, z) < 0 && y > 0.09 && y < 3, oben = z > 50.6 && z < 61.4 && y > 4.09 && y < 9;
          if (unten || oben) bad.add(`${mat} (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
          return;
        }
        if (f(x, z) > 0) return;
        const e = ebenen(def, x, z), top = e[e.length - 1]!;
        if (y > top + 0.09 && y < top + 5) bad.add(`${mat} (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
      });
      expect([...bad].filter((_, i, l) => i % Math.ceil(l.length / 40) === 0)).toEqual([]);
    }, 120_000);

    it('hält jede Schiene und Kante frei, über die ein Fahrer grindet', () => {
      const grid = new Map<string, [number, number, number][]>();
      for (const r of built.rails) {
        if (r.kind === 'coping') continue;
        for (let i = 0; i + 1 < r.points.length; i++) {
          const a = r.points[i]!, b = r.points[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4));
          for (let j = 0; j <= n; j++) {
            const p: [number, number, number] = [a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n, a.z + ((b.z - a.z) * j) / n];
            for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
              const key = `${Math.floor(p[0]) + dx},${Math.floor(p[2]) + dz}`;
              grid.set(key, [...(grid.get(key) ?? []), p]);
            }
          }
        }
      }
      const bad = new Set<string>();
      kit.eachVertex((mat, x, y, z) => {
        if (mat === 'leaf' || mat === 'dunst') return;
        for (const p of grid.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) {
          if (y > p[1] + 0.12 && y < p[1] + 1.9 && Math.hypot(p[0] - x, p[2] - z) < 0.7) bad.add(`${mat} (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
        }
      });
      expect([...bad].slice(0, 40)).toEqual([]);
    });
  });
}
