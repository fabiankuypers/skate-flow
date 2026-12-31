/** Rand-Portale, verrückte Flüge und der Sprung über den Verkehr: Die Kombo läuft weiter. */
import { describe, expect, it } from 'vitest';
import { loadLevelDef } from '../../src/levels/registry';
import { endeVon, reiseBahn } from '../../src/levels/reisen';
import type { LevelDef } from '../../src/levels/types';
import { railPointAt } from '../../src/sim/rails';
import { gebaut, Rider } from './harness';

const karte = async (id: string): Promise<LevelDef> => loadLevelDef(id as never);
const balanciere = (r: Rider): void => { const n = r.s.balance?.needle ?? 0; r.dir = n > 0.05 ? 'L' : n < -0.05 ? 'R' : 'N'; };

describe('Rand-Portale', () => {
  for (const id of ['canggu', 'kohPhangan']) {
    it(`${id}: Jedes Portal führt den Grind in beide Richtungen weiter`, async () => {
      const def = await karte(id), rails = gebaut(def).rails, fehler: string[] = [];
      expect(def.randtore?.length).toBeGreaterThan(2);
      for (const t of def.randtore!) for (const [von, nach] of [[t.a, t.b], [t.b, t.a]] as const) {
        const e = endeVon(rails, von)!, s = e.dir === 1 ? e.rail.length - 9 : 9, p = railPointAt(e.rail, s), r = new Rider(def, 2);
        r.press('grind');
        r.at({ x: p.point.x, y: p.point.y + 0.6, z: p.point.z }, { x: p.tangent.x * e.dir, y: 0, z: p.tangent.z * e.dir }, 13);
        let drin = false, drueben = false;
        for (let i = 0; i < 240 && !drueben; i++) { balanciere(r); r.tick(); drin ||= r.dbg.railId === von.rail; drueben = drin && r.dbg.railId === nach.rail && r.k.state === 'Grind'; }
        if (!drueben || r.ev('bail').length || !r.s.combo) fehler.push(`${t.id} ${von.rail} -> ${nach.rail}: ${r.k.state} ${r.dbg.railId} Stürze ${r.ev('bail').length} Kombo ${r.s.combo?.elements.length}`);
      }
      expect(fehler).toEqual([]);
    });
    it(`${id}: Zwischen den Rampenkanten läuft der Grind ohne Lücke weiter`, async () => {
      const def = await karte(id), rails = gebaut(def).rails, kanten = rails.filter((q) => q.tags?.includes('kante')), fehler: string[] = [];
      expect(kanten.length).toBeGreaterThan(3);
      for (const k of kanten) for (const vor of [true, false]) {
        const l = k.length, a = railPointAt(k, vor ? 0 : l).point, nah = (q: typeof k): boolean => [0, q.length].some((s) => { const p = railPointAt(q, s).point; return Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) < 1.2; });
        const e = rails.find((q) => q.kind === 'coping' && nah(q));
        if (!e) { fehler.push(`${k.id}: keine Kante davor`); continue; }
        const p0 = railPointAt(e, 0).point, ende = Math.hypot(p0.x - a.x, p0.z - a.z) > 1.2, p = railPointAt(e, ende ? e.length - 6 : 6), dir = ende ? 1 : -1, r = new Rider(def, 2), weg: string[] = [];
        r.press('grind');
        r.at({ x: p.point.x, y: p.point.y + 0.6, z: p.point.z }, { x: p.tangent.x * dir, y: 0, z: p.tangent.z * dir }, 13);
        for (let i = 0; i < 120 * 6 && !(weg.length > 2 || r.ev('bail').length); i++) { balanciere(r); r.tick(); const j = r.dbg.railId; if (j && weg.at(-1) !== j) weg.push(j); }
        const i = weg.indexOf(k.id);
        if (i < 0 || !weg[i + 1] || r.ev('bail').length) fehler.push(`${k.id} ${vor ? 'hin' : 'zurück'}: ${weg.join(' > ')} ${r.k.state}`);
      }
      expect(fehler).toEqual([]);
    });
  }
});

describe('Verrückte Flüge', () => {
  it('jede Bahn kommt genau auf ihrer Leine an und springt nirgends', async () => {
    for (const id of ['canggu', 'kohPhangan', 'uluwatu', 'northside']) {
      const def = await karte(id), rails = gebaut(def).rails;
      for (const d of def.reisen ?? []) {
        const z = railPointAt(rails.find((e) => e.id === d.ziel.rail)!, d.ziel.s), [x, zz, y] = d.weg[0]!, b = reiseBahn(d, { x, y, z: zz }, z.point, z.tangent);
        const e = b.ort(b.dauer);
        expect(Math.hypot(e.x - z.point.x, e.y - z.point.y, e.z - z.point.z), d.id).toBeLessThan(0.01);
        let alt = b.ort(0);
        for (let t = 1 / 120; t < b.dauer; t += 1 / 120) { const p = b.ort(t); expect(Math.hypot(p.x - alt.x, p.y - alt.y, p.z - alt.z), `${d.id} bei ${t.toFixed(2)} s`).toBeLessThan(1); alt = p; }
      }
    }
  });

  const flieg = async (id: string, reise: string, ziel: string, pos: [number, number, number], dir: [number, number], art: 'sprung' | 'grind'): Promise<void> => {
    const r = new Rider(await karte(id), 3);
    if (art === 'grind') r.press('grind');
    r.at({ x: pos[0], y: pos[1], z: pos[2] }, { x: dir[0], y: 0, z: dir[1] }, 12);
    let an = false, da = false;
    for (let i = 0; i < 120 * 14 && !da; i++) { balanciere(r); if (art === 'sprung') r.held.ollie = i < 14; r.tick(); an ||= r.s.reise?.id === reise; da = an && !r.s.reise; }
    expect(an, 'fliegt los').toBe(true);
    expect(r.dbg.railId).toBe(ziel);
    expect(r.k.state).toBe('Grind');
    const teile = r.s.combo?.elements.length ?? 0;
    expect(teile).toBeGreaterThan(1);
    // Nach der Ankunft bleibt Zeit, sich zu fangen.
    for (let i = 0; i < 90; i++) { r.dir = 'N'; r.tick(); }
    expect(r.k.state).toBe('Grind');
    expect(r.ev('bail')).toHaveLength(0);
  };
  it('Canggu: Sprung an den Gong', () => flieg('canggu', 'C-GONG', 'C-DRACHEN', [170, 1.6, 47.6], [-1, 0], 'sprung'));
  it('Koh Phangan: Sprung an den Gong', () => flieg('kohPhangan', 'K-GONG', 'K-MONDSEIL', [100.6, 0.1, 87], [0, -1], 'sprung'));
  it('Canggu: Wellenende, der Wal', () => flieg('canggu', 'C-WAL', 'C-BAMBUSSEIL', [190, 5.15, 141.45], [1, 0], 'grind'));
  it('Uluwatu: Wellenende, die Padel-Krabben', () => flieg('uluwatu', 'U-PADEL', 'U-WELLENSEIL', [125, 6.65, 204.4], [1, 0], 'grind'));
  it('Northside: durchs Tor in die Entenrutsche, egal auf welcher Seite des Durchgangs', async () => {
    for (const x of [36.4, 40, 43.8]) await flieg('northside', 'N-ENTENRUTSCHE', 'N-HAUS0', [x, 0, 58], [0, 1], 'grind');
    await flieg('northside', 'N-ENTENRUTSCHE', 'N-HAUS0', [40, 0, 63], [0, 1], 'sprung');
  });
  it('Northside: vom Becken geradeaus und auf der Schiene vom Becken-Portal kommt er ins Tor', async () => {
    const def = await karte('northside');
    for (const x of [39.9, 40.5, 41.5, 42.5]) { const r = new Rider(def, 3).at({ x, y: 0, z: 46 }, { x: 0, y: 0, z: 1 }, 12); expect(r.until((q) => q.s.reise !== undefined, 3), `von x ${x}`).toBe(true); }
    const r = new Rider(def, 3).press('grind').at({ x: 28.79, y: 1.1, z: 57.2 }, { x: 1, y: 0, z: -0.3 }, 12);
    let drauf = false;
    for (let i = 0; i < 480 && !r.s.reise; i++) { balanciere(r); r.tick(); drauf ||= r.dbg.railId === 'X-N-TTURMR'; if (drauf && r.dbg.railId === null) r.dir = 'N'; }
    expect(drauf).toBe(true);
    expect(r.s.reise?.id).toBe('N-ENTENRUTSCHE');
  });
  it('Northside: Wer aus dem Tor herausfährt oder oben übers Dach grindet, rutscht nicht', async () => {
    const def = await karte('northside'), raus = new Rider(def, 3).at({ x: 40, y: 0, z: 70 }, { x: 0, y: 0, z: -1 }, 8);
    raus.run(1.5);
    expect(raus.log.some((q) => q.reise)).toBe(false);
    const dach = new Rider(def, 3).at({ x: 40, y: 4.6, z: 65 }, { x: 0, y: 0, z: 1 }, 8);
    dach.run(0.5);
    expect(dach.log.some((q) => q.reise)).toBe(false);
  });
  it('Northside: In der Rinne kippt er nie schneller als eine Kopfdrehung im Looping', async () => {
    const def = await karte('northside'), r = new Rider(def, 3).at({ x: 40, y: 0, z: 60 }, { x: 0, y: 0, z: 1 }, 10);
    let kopf = 0, vor: { x: number; y: number; z: number } | null = null, unten = 0;
    r.run(13, (q) => { const u = q.k.up; if (q.s.reise && q.s.reise.t < 10) { if (vor) kopf = Math.max(kopf, Math.acos(Math.min(1, u.x * vor.x + u.y * vor.y + u.z * vor.z)) * 120 * 57.3); if (u.y < -0.9) unten++; } vor = { ...u }; });
    expect(kopf).toBeLessThan(700);
    expect(unten, 'steht im Looping kopfüber').toBeGreaterThan(20);
  });
});

describe('Canggu: über den Verkehr aufs Dach', () => {
  const sprung = async (x: number, z: number, dx: number, dz: number, v: number, bone: boolean): Promise<Rider> => {
    const r = new Rider(await karte('canggu'), 1).at({ x, y: 1.52, z }, { x: dx, y: 0, z: dz }, v);
    let tipp = 0, oben = false;
    for (let i = 0; i < 120 * 4; i++) {
      const m = (dx ? r.k.pos.x : r.k.pos.z) - 3;
      oben ||= r.k.state === 'Air' || r.k.pos.y > 4.1;
      r.held.ollie = m < 12 && !oben;
      r.dir = bone && m < 7 && !oben && tipp++ % 16 < 8 ? 'U' : 'N';
      if (m < 1.2 && r.k.pos.y > 3) r.dir = 'U';
      r.tick();
      if (oben && (r.k.state === 'Grounded' || r.k.state === 'LandWindow') && r.k.pos.y > 8) return r;
      if (r.ev('bail').length && r.k.state === 'Grounded') return r;
    }
    return r;
  };
  const STELLEN = [[24, 33, -1, 0], [30, 26, 0, -1], [150, 26, 0, -1]] as const;
  it('mit Boneless landet er auf dem Dach', async () => {
    for (const [x, z, dx, dz] of STELLEN) for (const v of [8, 14]) { const r = await sprung(x, z, dx, dz, v, true); expect(r.ev('bail'), `${x}/${z} mit ${v}`).toHaveLength(0); expect(r.k.pos.y).toBeCloseTo(9, 0); }
  });
  it('ohne Boneless stürzt er in den Verkehr und steht danach wieder im Park', async () => {
    for (const [x, z, dx, dz] of STELLEN) { const r = await sprung(x, z, dx, dz, 11, false); expect(r.ev('bail').length, `${x}/${z}`).toBeGreaterThan(0); expect(r.k.pos.x).toBeGreaterThan(4); expect(r.k.pos.z).toBeGreaterThan(4); expect(Math.hypot(r.k.pos.x - x, r.k.pos.z - z)).toBeLessThan(35); }
  });
});

it('in Aufträgen gibt es weder Portale noch Flüge', async () => {
  const def = await karte('canggu'), r = new Rider(def, 3, 'free', { zaehlt: () => true, wasser: () => null } as never);
  r.at({ x: 170, y: 1.6, z: 47.6 }, { x: -1, y: 0, z: 0 }, 12);
  for (let i = 0; i < 360; i++) { r.held.ollie = i < 14; r.tick(); expect(r.s.reise).toBeUndefined(); }
});

it('Koh Phangan: Nach Portal und Sturz auf der Rampe steht er in der Nähe wieder auf', async () => {
  const r = new Rider(await karte('kohPhangan'), 3).press('grind');
  r.at({ x: 82, y: 3.9, z: 126.5 }, { x: 1, y: 0, z: 0 }, 14);
  expect(r.until((q) => q.k.state === 'Bail', 6)).toBe(true);
  const p = { ...r.k.pos };
  expect(r.until((q) => q.k.state === 'GetUp', 4)).toBe(true);
  expect(Math.hypot(r.k.pos.x - p.x, r.k.pos.z - p.z)).toBeLessThan(25);
});
