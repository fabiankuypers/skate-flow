// tests/lookOrte.test.ts: Canggu und Koh Phangan. Dekor hält jede Spur der bewiesenen Runden, jede Schiene und Kante frei.
import { describe, expect, it } from 'vitest';
import { buildLevel } from '../src/levels/builder';
import { CANGGU } from '../src/levels/canggu';
import { KOH_PHANGAN } from '../src/levels/kohPhangan';
import { SRI_THANU } from '../src/levels/sriThanu';
import { REGENBOGEN } from '../src/levels/regenbogen';
import { LATERNENBUCHT } from '../src/levels/laternenbucht';
import type { LevelDef } from '../src/levels/types';
import { ankleiden } from '../src/look/ankleiden';
import { Kit } from '../src/look/kit';
import { lookIdFor } from '../src/look/scene';
import { lookThemeFor } from '../src/look/theme';
import { Vector3 } from 'three';
import { FLY_SAMPLES, FLY_TOURS, flythroughPath } from '../src/render/menuFlythrough';
import { bankHeightAt } from './fixtures/look';
import { buildWay, type Route } from './flow/route';
import { CANGGU_ROUTES } from './flow/routes/canggu';
import { KOH_PHANGAN_ROUTES } from './flow/routes/kohPhangan';
import { SRI_THANU_ROUTES } from './flow/routes/sriThanu';
import { REGENBOGEN_ROUTES } from './flow/routes/regenbogen';
import { LATERNENBUCHT_ROUTES } from './flow/routes/laternenbucht';

/** Halbe Breite der freien Spur und freie Höhe darüber. */
const HALF = 1.6, HEAD = 5;

/** Oberste Fahrfläche; null auf Rampen mit runder Fläche, dort zählt nur die Schienenprüfung. */
function floorAt(def: LevelDef, x: number, z: number): number | null {
  let top = -99;
  for (const p of def.primitives) {
    if (p.kind === 'quarterPipe') {
      const v = p.facing === 'east' || p.facing === 'west' ? x : z, u = p.facing === 'east' || p.facing === 'west' ? z : x, s = p.copingLine > p.footLine ? 1 : -1;
      if ((v - p.footLine) * s > -0.05 && (v - p.copingLine) * s < 3.2 && u > p.span[0] && u < p.span[1]) return null;
      continue;
    }
    if (p.kind === 'spine') {
      const v = p.axis === 'z' ? x : z, u = p.axis === 'z' ? z : x;
      if (Math.abs(v - p.centre) < p.radius + p.gapWidth && u > p.span[0] && u < p.span[1]) return null;
      continue;
    }
    if (!('rect' in p)) continue;
    const r = p.rect;
    if (x < r.x0 - 0.02 || x > r.x1 + 0.02 || z < r.z0 - 0.02 || z > r.z1 + 0.02) continue;
    if (p.kind === 'ground') top = Math.max(top, p.y);
    else if (p.kind === 'box' || p.kind === 'building') top = Math.max(top, (p.y0 ?? 0) + p.height);
    else if (p.kind === 'bank') top = Math.max(top, bankHeightAt(p, x, z));
    else return null;
  }
  return top;
}

function lanePoints(routes: readonly Route[]): Map<string, [number, number][]> {
  const grid = new Map<string, [number, number][]>();
  for (const r of routes) for (const leg of [r, ...(r.more ?? [])]) {
    const pts = buildWay(leg.way, leg === r ? !r.vert : false);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!, b = pts[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5));
      for (let j = 0; j < n; j++) {
        const x = a.x + ((b.x - a.x) * j) / n, z = a.z + ((b.z - a.z) * j) / n;
        for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
          const key = `${Math.floor(x) + dx},${Math.floor(z) + dz}`, l = grid.get(key);
          if (l) l.push([x, z]);
          else grid.set(key, [[x, z]]);
        }
      }
    }
  }
  return grid;
}

/** Fundstellen auf halbe Meter gerundet, damit die Meldung lesbar bleibt. */
const spot = (m: string, x: number, y: number, z: number): string => `${m} (${Math.round(x * 2) / 2}, ${Math.round(y * 2) / 2}, ${Math.round(z * 2) / 2})`;

describe.each([['canggu', CANGGU, CANGGU_ROUTES], ['kohPhangan', KOH_PHANGAN, KOH_PHANGAN_ROUTES], ['sriThanu', SRI_THANU, SRI_THANU_ROUTES], ['regenbogen', REGENBOGEN, REGENBOGEN_ROUTES], ['laternenbucht', LATERNENBUCHT, LATERNENBUCHT_ROUTES]] as const)('Bildwelt %s', (id, def, routes) => {
  const built = buildLevel(def), theme = lookThemeFor(def.environment)!, kit = new Kit();
  ankleiden(kit, built, theme);
  // Auf der Regenbogenkarte gehören die bunten Rohre zur Bildwelt. Was die Schiene selbst ist, steht ihr nicht im Weg.
  const rohre = new Map<string, [number, number, number][]>();
  if (id === 'regenbogen' || id === 'laternenbucht') for (const r of built.rails) if (id === 'regenbogen' || r.id === 'V-DRACHE') for (let i = 0; i + 1 < r.points.length; i++) {
    const a = r.points[i]!, b = r.points[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.1));
    for (let j = 0; j <= n; j++) {
      const p: [number, number, number] = [a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n, a.z + ((b.z - a.z) * j) / n], key = `${Math.floor(p[0])},${Math.floor(p[2])}`;
      if (!rohre.has(key)) rohre.set(key, []);
      rohre.get(key)!.push(p);
    }
  }
  const istSchiene = (x: number, y: number, z: number): boolean => { for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) for (const p of rohre.get(`${Math.floor(x) + dx},${Math.floor(z) + dz}`) ?? []) if (Math.hypot(p[0] - x, p[1] - y, p[2] - z) < 0.3) return true; return false; };

  it('hat eine eigene Bildwelt und kennt jedes Material', () => {
    expect(def.environment).toBe(id);
    expect(theme.id).toBe(id);
    for (const p of built.parts) if (p.material !== 'boundary') expect(lookIdFor(theme, p)).toBeTruthy();
  });

  it('hält alle Fahrspuren bis 5 m über der Fahrfläche frei', () => {
    const grid = lanePoints(routes), bad = new Set<string>();
    let n = 0;
    kit.eachVertex((mat, x, y, z) => {
      if (mat === 'halo') return;
      const l = grid.get(`${Math.floor(x)},${Math.floor(z)}`);
      if (!l?.some((p) => Math.hypot(p[0] - x, p[1] - z) < HALF)) return;
      n++;
      // An Wänden zählt die Kante darüber, unter der Lichterkette hängen ihre eigenen Birnen.
      const f = Math.max(...[-0.15, 0, 0.15].flatMap((e) => [floorAt(def, x + e, z), floorAt(def, x, z + e)]).map((v) => v ?? 999));
      if (f < 900 && mat === 'glow' && id === 'kohPhangan' && Math.abs(z - 27) < 0.2 && y > 3.3) return;
      // Über Reisfeld und Garten der Laternenbucht führt die Runde auf der Schiene: Halme und Büsche unter Hüfthöhe bleiben.
      if (id === 'laternenbucht' && y - f < 1.2 && /^(leaf|leafT|grass|dirt|paddy)$/.test(mat)) return;
      // Gebälk und Laternen der Dachbrücke hängen mindestens 3,5 m über den Bohlen. Der Drache ist selbst die Schiene, sein Bauch hängt einen halben Meter darunter, ebenso die Mähne am Ende und die Essstäbchen an der Suppe.
      // Straßenlaternen hängen ab 3,4 m Höhe, dorthin kommt aus dem Stand niemand.
      if (id === 'laternenbucht' && ((y - f > 3.4 && /^(glow|lack|cloth|wire)$/.test(mat)) || (mat === 'cloth' && y < 1 && Math.hypot(x - 93, z - 90) < 1.2) || (y > 5.3 && x > 60 && x < 84 && z > 58 && z < 74) || (mat === 'lack' && y < 0.6 && f < 0.1) || (mat === 'lack' && [...rohre.values()].some((l) => l.some((p) => Math.hypot(p[0] - x, p[1] - 0.35 - y, p[2] - z) < 0.85))))) return;
      if (f < 900 && y - f > 0.05 && y - f < HEAD && !istSchiene(x, y, z)) bad.add(spot(mat, x, y, z));
    });
    expect(n).toBeGreaterThan(100);
    expect([...bad].slice(0, 60)).toEqual([]);
  });

  it('hält jede Schiene und Kante frei', () => {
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
      if (mat === 'leaf' || mat === 'leafT' || mat === 'halo' || mat === 'woge') return;
      for (const p of grid.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) if (y > p[1] + 0.12 && y < p[1] + 1.9 && Math.hypot(p[0] - x, p[2] - z) < 0.7 && !istSchiene(x, y, z)) bad.add(spot(mat, x, y, z));
    });
    expect([...bad].slice(0, 60)).toEqual([]);
  });

  it('fliegt im Menü 6 bis 8 Stationen an, ohne durch etwas Festes zu fliegen', () => {
    const path = flythroughPath(built), n = FLY_TOURS[id]!.length, p = new Vector3(), pts: Vector3[] = [];
    expect(path.authored).toBe(true);
    expect(n).toBeGreaterThanOrEqual(6);
    expect(n).toBeLessThanOrEqual(8);
    for (let i = 0; i < FLY_SAMPLES; i++) pts.push(path.camera.getPoint(i / FLY_SAMPLES, p).clone());
    for (const q of pts) expect(q.y).toBeLessThan(20);
    const bad = new Set<string>();
    kit.eachVertex((mat, x, y, z) => {
      if (y < 5 || ['wire', 'glow', 'halo', 'cloth'].includes(mat)) return;
      for (const q of pts) if (Math.abs(q.x - x) < 0.8 && Math.abs(q.y - y) < 0.8 && Math.abs(q.z - z) < 0.8) return void bad.add(spot(mat, x, y, z));
    });
    expect([...bad].slice(0, 30)).toEqual([]);
  });

  it('besteht aus gültigen Punkten und bleibt im Dreiecksbudget', () => {
    let bad = 0;
    kit.eachVertex((_m, x, y, z) => {
      if (!Number.isFinite(x + y + z)) bad++;
    });
    expect(bad).toBe(0);
    expect(kit.triangles).toBeLessThan(900_000);
  });
});
