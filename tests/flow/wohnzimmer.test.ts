import { describe, expect, it } from 'vitest';
import { loadLevelDef } from '../../src/levels/registry';
import { beutezug } from '../../src/levels/weit/beute';
import { MOEBEL, WOHNUNG as H } from '../../src/levels/weit/canggu';
import { gebaut, Rider } from './harness';

/** Canggu: Die Drachenleine führt durchs Wohnzimmer des Strandhauses. */
const def = await loadLevelDef('canggu'), b = gebaut(def);

interface Fahrt { schienen: Set<string>; echt: number; sim: number; langsamst: number; sturz: boolean; gaps: string[]; drinnen: number }
function fahre(von: readonly [number, number, number], dir: readonly [number, number], tempo: number, sekunden: number, taste?: (r: Rider) => void): Fahrt {
  const r = new Rider(def, 3), l = Math.hypot(...dir), o: Fahrt = { schienen: new Set(), echt: 0, sim: 0, langsamst: 1, sturz: false, gaps: [], drinnen: 0 };
  r.press('grind').at({ x: von[0], y: von[1], z: von[2] }, { x: dir[0] / l, y: 0, z: dir[1] / l }, tempo);
  for (let t = 0; t < sekunden * 120; t++) {
    const n = r.s.balance?.needle ?? 0;
    r.dir = n > 0.1 ? 'L' : n < -0.1 ? 'R' : 'N';
    taste?.(r);
    r.tick();
    const p = r.k.pos;
    if (p.x > H.x0 && p.x < H.x1 && p.y > H.boden) {
      o.drinnen++;
      o.sturz ||= r.k.state === 'Bail';
      if (r.dbg.railId) o.schienen.add(r.dbg.railId);
      o.sim += 1 / 120; o.echt += 1 / 120 / r.s.timeScale; o.langsamst = Math.min(o.langsamst, r.s.timeScale);
    }
  }
  o.gaps = r.ev('gap').map((e) => (e as { gapId: string }).gapId);
  return o;
}

describe('Canggu: durchs Wohnzimmer', () => {
  for (const [name, von, dir, tempo] of [['aus der Gasse', [169, 2.7, 25.5], [0, 1], 14], ['vom Meer', [112, 15.9, 52], [1, -0.4], 18]] as const) {
    it(`${name}: eine einzige Schiene, kein Sturz, Zeitlupe zwischen 1,5 und 4 Sekunden`, () => {
      const f = fahre(von, dir, tempo, 4.5);
      expect(f.drinnen).toBeGreaterThan(30);
      expect([...f.schienen]).toEqual(['C-DRACHEN']);
      expect(f.sturz).toBe(false);
      expect(f.langsamst).toBeLessThan(0.45);
      expect(f.echt).toBeGreaterThan(1.5);
      expect(f.echt).toBeLessThan(4);
      expect(f.gaps).toContain('C-W19');
    });
  }

  it('je schneller, desto stärker die Zeitlupe, zu Fußgängertempo keine', () => {
    const tempo = (v: number): number => { const r = new Rider(def, 1).at({ x: 149, y: H.boden + 0.05, z: 43.8 }, { x: 1, y: 0, z: 0 }, v); r.tick(); return r.s.timeScale; };
    expect(tempo(4)).toBe(1);
    expect(tempo(24)).toBeLessThan(tempo(14));
    expect(tempo(14)).toBeLessThan(1);
  });

  it('die Zeitlupe setzt weich ein', () => {
    const r = new Rider(def, 1).press('grind').at({ x: 112, y: 15.9, z: 52 }, { x: 0.93, y: 0, z: -0.37 }, 18);
    let alt = 1, sprung = 0;
    for (let t = 0; t < 420; t++) { r.dir = (r.s.balance?.needle ?? 0) > 0.1 ? 'L' : (r.s.balance?.needle ?? 0) < -0.1 ? 'R' : 'N'; r.tick(); sprung = Math.max(sprung, Math.abs(r.s.timeScale - alt)); alt = r.s.timeScale; }
    expect(sprung).toBeLessThan(0.16);
  });

  it('Wände stehen neben den Fenstern, die Durchfahrt ist frei von Möbeln und Beute', () => {
    for (const m of Object.values(MOEBEL)) expect(m[1] > H.rail + 2.2 || m[3] < H.rail - 2.2).toBe(true);
    for (const crazy of [true, false]) expect(beutezug(b, crazy).stuecke.filter((s) => s.pos.x > H.x0 && s.pos.x < H.x1 && s.pos.z > H.n && s.pos.z < H.s && s.pos.y > H.boden)).toEqual([]);
    const r = new Rider(def, 1).at({ x: 150, y: H.boden + 0.05, z: 43 }, { x: 0, y: 0, z: -1 }, 8);
    r.run(2);
    expect(r.k.pos.z).toBeGreaterThan(H.n);
  });
});
