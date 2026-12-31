/** Beweis der geplanten Linien auf den vier Orten: gleiche Regeln wie für Arroyo (lines.test.ts). Eine Karte je Testlauf: KARTE=canggu. */
import { describe, expect, it } from 'vitest';
import { createFlowCamera } from '../../src/flow/camera';
import { cameraRaycast } from '../../src/flow/cameraRay';
import { buildLevel } from '../../src/levels/builder';
import { CANGGU } from '../../src/levels/canggu';
import { KOH_PHANGAN } from '../../src/levels/kohPhangan';
import type { LevelDef } from '../../src/levels/types';
import { LATERNENBUCHT } from '../../src/levels/laternenbucht';
import { REGENBOGEN } from '../../src/levels/regenbogen';
import { SRI_THANU } from '../../src/levels/sriThanu';
import { UBUD } from '../../src/levels/ubud';
import { ULUWATU } from '../../src/levels/uluwatu';
import { validateLevel } from '../../src/levels/validate';
import { grindHops, rideRoute, type Route, type RouteResult } from './route';
import { CANGGU_ROUTES } from './routes/canggu';
import { KOH_PHANGAN_ROUTES } from './routes/kohPhangan';
import { LATERNENBUCHT_ROUTES } from './routes/laternenbucht';
import { REGENBOGEN_ROUTES } from './routes/regenbogen';
import { SRI_THANU_ROUTES } from './routes/sriThanu';
import { UBUD_ROUTES } from './routes/ubud';
import { ULUWATU_ROUTES } from './routes/uluwatu';

const MAPS: readonly (readonly [LevelDef, readonly Route[]])[] = [[CANGGU, CANGGU_ROUTES], [KOH_PHANGAN, KOH_PHANGAN_ROUTES], [SRI_THANU, SRI_THANU_ROUTES], [UBUD, UBUD_ROUTES], [ULUWATU, ULUWATU_ROUTES], [REGENBOGEN, REGENBOGEN_ROUTES], [LATERNENBUCHT, LATERNENBUCHT_ROUTES]];
const only = process.env.KARTE;

const spread = (i: number, k: number): number => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
const MIN_SPEED = 9;
const tell = (name: string, runs: readonly RouteResult[], good: readonly RouteResult[]): void => {
  console.log(`${name}: ${good.length}/${runs.length}, Tempo am Tor ab ${Math.min(...good.map((r) => r.minGate)).toFixed(1)} m/s, Runde ${(good[0]?.timeS ?? 0).toFixed(1)} s`,
    runs.filter((r) => !good.includes(r)).slice(0, 4).map((r) => `${r.why.slice(0, 100)} | ${r.minGate.toFixed(1)} m/s @ ${r.log.slice(-3).join(' / ')}`));
};
/** Gestandene Tricks der Art: begonnen und mit derselben Id sauber beendet. */
const landed = (r: RouteResult, kind: 'flip' | 'grab'): number => {
  const open: string[] = [];
  let n = 0;
  for (const e of r.rider.events) {
    if (e.type === 'trickStart' && e.category === kind) open.push(e.trickId);
    if (e.type === 'trickLand') {
      const at = open.indexOf(e.trickId);
      if (at >= 0) { open.splice(at, 1); n += 1; }
    }
  }
  return n;
};

for (const [def, routes] of MAPS) {
  if (only && only !== def.id) continue;
  describe(def.name, () => {
    const built = buildLevel(def);
    it('ist gültig: Kanten, Schienen, Flächen', () => {
      expect(validateLevel(def, built).map((x) => x.message)).toEqual([]);
    });
    it('hat mindestens 25 benannte Gaps mit eindeutigen Ids und mindestens fünfzehn Ziele', () => {
      expect(def.gaps.length).toBeGreaterThanOrEqual(25);
      expect(new Set(def.gaps.map((g) => g.id)).size).toBe(def.gaps.length);
      expect(def.goals.map((g) => g.index)).toEqual(def.goals.map((_, i) => i + 1));
      expect(new Set(def.goals.map((g) => g.id)).size).toBe(def.goals.length);
      expect(def.goals.length).toBeGreaterThanOrEqual(15);
      for (const g of def.goals) if (g.condition.kind === 'gapsInCombo') for (const id of g.condition.gapIds) expect(def.gaps.some((x) => x.id === id), `${g.id} ${id}`).toBe(true);
    });
    for (const l of routes) {
      it(`${l.name}: zwei Runden am Stück in einer Kombo, 20 gestreute Läufe`, () => {
        const runs = Array.from({ length: 20 }, (_, i) => rideRoute(def, l, { dz: 0.25 * spread(i, 1), jitterMs: 33, seed: i + 1, laps: 2 }));
        const good = runs.filter((r) => r.ok && r.minGate >= MIN_SPEED);
        tell(l.name, runs, good);
        expect(good.length).toBeGreaterThanOrEqual(16);
      });

      for (const trick of ['flip', 'grab'] as const) {
        it(`${l.name}: mit ${trick} auf jedem freien Sprung`, () => {
          const runs = Array.from({ length: 10 }, (_, i) => rideRoute(def, l, { jitterMs: 20, seed: i + 1, trick }));
          const good = runs.filter((r) => r.ok && r.minGate >= MIN_SPEED && landed(r, trick) >= r.tricksPlanned);
          tell(`${l.name} ${trick}`, runs, good);
          expect(runs[0]!.tricksPlanned).toBeGreaterThan(0);
          expect(good.length).toBeGreaterThanOrEqual(8);
        });
      }

      it(`${l.name}: jede verpasste Schiene kostet die Kombo, nicht die Runde`, () => {
        for (let miss = 0; miss < grindHops(l); miss++) {
          const runs = Array.from({ length: 7 }, (_, i) => rideRoute(def, l, { seed: i + 1, dz: 0.25 * spread(i, 2), miss }));
          expect(runs.every((r) => r.missed || !r.ok), `Anfahrt ${miss} wirklich verpasst`).toBe(true);
          const good = runs.filter((r) => r.ok && r.missed && r.minGate >= MIN_SPEED);
          tell(`${l.name} ohne Schiene ${miss} (Kombo riss ${runs.filter((r) => r.broken > 0).length}x)`, runs, good);
          expect(good.length, `Anfahrt ${miss}`).toBeGreaterThanOrEqual(6);
        }
      });

      it(`${l.name}: Kamera hält den Fahrer sichtbar, kommt nie zu nah und springt nicht`, () => {
        const { rider } = rideRoute(def, l);
        const ray = cameraRaycast(built);
        const rig = createFlowCamera(ray);
        let last = rig.camera.quaternion.clone();
        const f: { dist: number; hidden: boolean; turn: number; vert: boolean; at: string }[] = [];
        rider.log.forEach((s, n) => {
          if (n % 2) return;
          rig.update(s, { stick: { x: 0, y: 0 }, mouseDeltaPx: { x: 0, y: 0 } }, 1 / 60);
          const c = rig.camera.position, p = s.skater.pos, u = s.skater.up;
          const v = { x: p.x + u.x * 0.4 - c.x, y: p.y + u.y * 0.4 - c.y, z: p.z + u.z * 0.4 - c.z }, len = Math.hypot(v.x, v.y, v.z);
          f.push({ dist: len, hidden: ray({ x: c.x, y: c.y, z: c.z }, v, len - 0.1) !== null, turn: (rig.camera.quaternion.angleTo(last) * 180) / Math.PI, vert: s.camera.vertAir, at: `x${p.x.toFixed(1)} z${p.z.toFixed(1)} y${p.y.toFixed(1)}` });
          last = rig.camera.quaternion.clone();
        });
        const g = f.slice(30);
        let run = 0, longest = 0, where = '';
        for (const x of g) if ((run = x.hidden ? run + 1 : 0) > longest) { longest = run; where = x.at; }
        const zoom = g.slice(3).reduce((m, x, k) => { const a = g[k]!.dist / x.dist, q = Math.max(a, 1 / a); return q > m.q ? { q, at: x.at } : m; }, { q: 1, at: '' });
        const near = g.filter((x) => x.dist < 1.9), jump = g.filter((x) => x.turn > 7);
        console.log(`${l.name} Kamera: Maßstab ${zoom.q.toFixed(2)} (${zoom.at}), verdeckt ${longest} (${where}), nah ${near.length}, Sprung ${jump.length} (${jump[0]?.at ?? ''}, vert ${jump.filter((x) => x.vert).length})`);
        expect(longest, `am Stück verdeckt bei ${where}`).toBeLessThanOrEqual(6);
        expect(near.length, 'zu nah').toBe(0);
        if (!l.vert) {
          expect(zoom.q, `Maßstab bei ${zoom.at}`).toBeLessThan(1.2);
          expect(jump.length, 'Sprung').toBe(0);
        }
      });
    }
  });
}
