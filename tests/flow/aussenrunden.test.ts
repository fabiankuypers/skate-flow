import { describe, expect, it } from 'vitest';
import { loadLevelDef } from '../../src/levels/registry';
import { buildLevel } from '../../src/levels/builder';
import { railPointAt } from '../../src/sim/rails';
import { Rider } from './harness';
import { rideRoute } from './route';
import { AUSSEN as bad } from './routes/northside';
import { AUSSEN as mall } from './routes/galleria';
import { AUSSEN as werk } from './routes/stahlwerk';
import { AUSSEN as hof } from './routes/westside';
import { AUSSEN as saal } from './routes/oper';
import { AUSSEN as dach } from './routes/arroyo';

// Zwei Runden ohne Komboabriss. Die Schienen belegen, dass die Fahrt wirklich über die neuen Anschlüsse führt.
const runden = [
  ['northside', bad, ['N-WEST', 'N-NORD', 'N-NORD2', 'N-OST', 'N-SÜD2']],
  ['galleria', mall, ['G-PASS-11', 'G-N1', 'G-N2', 'G-PASS11', 'G-FUGE']],
  ['stahlwerk', werk, ['H-WEICHE52100', 'H-ROHR19', 'H-WEICHE6851', 'H-ROHR-19']],
  ['westside', hof, ['W-P13true', 'W-P23true', 'W-P20true', 'W-P10true']],
  ['oper', saal, ['O-R18', 'O-R14', 'O-R53', 'O-R57']],
  ['arroyo', dach, ['A-DG1', 'A-DOLLY', 'A-SEILKAMERA', 'A-STUDIOSEIL', 'A-RUECKLAUF', 'A-WERKSEIL']],
] as const;

describe('Außenrunden', () => {
  for (const [karte, routen, schienen] of runden) for (const route of routen) {
    it(route.name, async () => {
      const def = await loadLevelDef(karte);
      for (let i = 0; i < 6; i++) {
        const fahrt = rideRoute(def, route, { seed: i + 1, dz: 0.25 * Math.sin(i * 7), jitterMs: 33, laps: 2 });
        expect(fahrt.ok, fahrt.why).toBe(true);
        const gefahren = new Set(fahrt.rider.log.map((s) => s.skater.grind?.railId));
        for (const id of schienen) expect(gefahren, `${karte}, Lauf ${i + 1}`).toContain(id);
      }
    }, 60000);
  }
});

describe('Abzweige', () => {
  const weichen = [
    ['westside', 'W-0-2', 17, 'L', 'W-0-3'],
    ['westside', 'W-0-2', 17, 'R', 'W-RINNE0'],
    ['arroyo', 'A-DOLLY', 8, 'R', 'A-SCHWENK'],
    ['arroyo', 'A-DOLLY', 17, 'R', 'A-WAESCHE'],
  ] as const;
  for (const [karte, von, meter, seite, ziel] of weichen) {
    it(`Von ${von} auf ${ziel}`, async () => {
      const def = await loadLevelDef(karte);
      const rail = buildLevel(def).rails.find((r) => r.id === von)!;
      const { point, tangent } = railPointAt(rail, meter);
      const r = new Rider(def).at({ ...point, y: point.y + 0.95 }, tangent, 14);
      r.press('grind').until((w) => w.dbg.railId !== null, 0.4);
      expect(r.dbg.railId).toBe(von);
      r.dir = seite;
      r.release('grind').press('ollie').run(0.24).release('ollie').tick();
      expect(r.k.state).toBe('Air');
      r.dir = 'N';
      r.run(0.12).press('grind').until((w) => w.k.state !== 'Air', 1.3);
      expect(r.dbg.railId).toBe(ziel);
    });
  }
});
