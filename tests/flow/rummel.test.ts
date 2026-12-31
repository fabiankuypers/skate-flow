/** Beute, Kisten, Wahnsinn und die Runde: liegt alles dort, wo es Sinn ergibt, und löst die Runde das Großereignis aus? */
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { TUNING as T } from '../../src/core/tuning';
import type { Score } from '../../src/flow/score';
import { Rummelplatz } from '../../src/flow/rummel';
import { createLevelRaycaster } from '../../src/levels/lib/bvh';
import { Rider } from './harness';
import { buildLevel } from '../../src/levels/builder';
import { loadLevelDef } from '../../src/levels/registry';
import { beutezug, imWeg } from '../../src/levels/weit/beute';
import { stationsOrt, weltOf } from '../../src/levels/weit/runde';

const FERN = { x: 9999, y: 0, z: 9999 }, HZ = 120;
const karten = (await Promise.all((['arroyo', 'kohPhangan', 'sriThanu', 'laternenbucht', 'canggu', 'ubud', 'uluwatu', 'regenbogen', 'kronenturm', 'oper', 'westside', 'stahlwerk', 'galleria', 'northside'] as const).map(loadLevelDef))).map((d) => buildLevel(d));

for (const b of karten) describe(`Rummel ${b.def.name}`, () => {
  const welt = weltOf(b.def.id)!, ids = welt.stationen.map((s) => s.id);
  const neu = (): { p: Rummelplatz; ev: SimEvent[]; punkte: () => number } => {
    const ev: SimEvent[] = [];
    let n = 0;
    return { p: new Rummelplatz(b, { extra: (q: number) => { n += q; }, bonus: () => undefined } as unknown as Score, createRng(1), (e) => ev.push(e)), ev, punkte: () => n };
  };

  it('jede Station gibt es wirklich auf der Karte', () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(3);
    for (const s of welt.stationen) {
      expect(b.def.gaps.some((g) => g.id === s.id) || b.def.launchers?.some((l) => l.id === s.id) || b.def.tore?.some((t) => t.id === s.id), s.id).toBe(true);
      if (s.rail) expect(b.rails.some((r) => r.id === s.rail), s.rail).toBe(true);
      expect(stationsOrt(b, s), s.id).not.toBe(b.spawn.pos);
    }
  });

  it('Kisten liegen erreichbar, trocken und nie im Anlauf eines Sprungs', () => {
    const z = beutezug(b);
    expect(z.kisten.length).toBe(6);
    for (const k of z.kisten) { expect(imWeg(b, k), JSON.stringify(k)).toBe(false); expect(k.y).toBeGreaterThan(-0.5); }
    for (const s of z.stuecke) if (s.art === 'krempel') expect(s.pos.y).toBeGreaterThan(-0.5);
    expect(z.stuecke.length).toBeGreaterThan(b.def.id === 'northside' ? 200 : 300);
  });

  it('die volle Runde in einer Kombo zählt vierfach und weckt den Ort sofort', () => {
    const { p, ev, punkte } = neu();
    p.station(ids[0]!, 0, FERN);
    ids.forEach((id, i) => p.station(id, i, FERN));
    expect(ev.filter((e) => e.type === 'station').length).toBe(ids.length);
    expect(ev.find((e) => e.type === 'runde')).toMatchObject({ nr: 1, amStueck: true });
    expect(punkte()).toBe(ids.length * T.F_STATION_PUNKTE + T.F_RUNDE_PUNKTE * T.F_RUNDE_AMSTUECK);
    p.step(10, HZ, FERN, 0, true);
    expect(ev.some((e) => e.type === 'wahnStart')).toBe(true);
    expect(p.view(10, HZ).runde).toMatchObject({ nr: 1, maske: 0 });
  });

  it('mit Pausen zählt die Runde einfach, in jeder Reihenfolge', () => {
    const { p, ev } = neu();
    [...ids].reverse().forEach((id, i) => { p.station(id, i, FERN); p.komboEnde(); });
    expect(ev.find((e) => e.type === 'runde')).toMatchObject({ amStueck: false, punkte: T.F_RUNDE_PUNKTE });
  });

  it('nach einer Runde mitten im Großereignis kommt gleich das nächste', () => {
    const { p, ev } = neu();
    p.voll(); p.step(1, HZ, FERN, 0, true);
    for (const id of ids) p.station(id, 2, FERN);
    for (let t = 3; t < 8; t++) p.step(t, HZ, FERN, 0, true);
    expect(ev.filter((e) => e.type === 'wahnStart').map((e) => (e as { nr: number }).nr)).toEqual(b.def.id === 'ubud' ? [1, 1] : b.def.id === 'sriThanu' || b.def.id === 'laternenbucht' ? [0, 0] : [0, 1]);
  });
});

describe('Normaler Modus', () => {
  for (const b of karten) it(`${b.def.name}: keine Kisten, wenig Krempel, keine Wahnsinn-Leiste, die Runde bleibt`, () => {
    const ev: SimEvent[] = [], z = beutezug(b, false), p = new Rummelplatz(b, { extra: () => undefined, bonus: () => undefined } as unknown as Score, createRng(1), (e) => ev.push(e), false);
    expect(z.kisten.length).toBe(0);
    expect(z.stuecke.filter((s) => s.art === 'krempel').length).toBeLessThanOrEqual(40);
    expect(z.stuecke.length).toBeLessThan(beutezug(b).stuecke.length);
    for (const s of weltOf(b.def.id)!.stationen) p.station(s.id, 1, FERN);
    p.fuelle(5); p.voll();
    for (let t = 2; t < 600; t++) p.step(t, HZ, FERN, 5, true);
    expect(ev.some((e) => e.type === 'runde')).toBe(true);
    expect(ev.some((e) => e.type === 'wahnStart')).toBe(false);
    expect(p.view(600, HZ).wahn).toBeUndefined();
    expect(p.faktor).toBe(1);
  });
});

describe('Jagd auf die Krone (Ubud)', () => {
  const ubud = karten.find((k) => k.def.id === 'ubud')!;
  for (const crazy of [false, true]) describe(crazy ? 'Crazy' : 'Normal', () => {
    const neu = (): { p: Rummelplatz; ev: SimEvent[]; bonus: () => number } => {
      const ev: SimEvent[] = [];
      let n = 0;
      return { p: new Rummelplatz(ubud, { extra: () => undefined, bonus: (q: number) => { n += q; } } as unknown as Score, createRng(1), (e) => ev.push(e), crazy), ev, bonus: () => n };
    };
    const staende = (ev: readonly SimEvent[]): string[] => ev.flatMap((e) => (e.type === 'koenig' ? [e.stand] : []));

    it('40 Bananen holen den König, Kombos kosten ihn die Krone', () => {
      const { p, ev, bonus } = neu(), stuecke = beutezug(ubud, crazy).stuecke.filter((s) => s.art === 'stueck');
      let tick = 0;
      expect(stuecke.length).toBeGreaterThan(T.F_KOENIG_BANANEN * 2);
      for (const s of stuecke) if ((p.view(tick, HZ).koenig?.laeuft ?? false) === false) p.step(++tick, HZ, { ...s.pos, y: s.pos.y - 0.9 }, 8, true);
      expect(ev.filter((e) => e.type === 'wahnStart').map((e) => [e.type === 'wahnStart' && e.nr, e.type === 'wahnStart' && e.dauerS])).toEqual([[0, T.F_KOENIG_S]]);
      expect(p.view(tick, HZ).koenig).toMatchObject({ laeuft: true, krone: false });
      p.beeindrucke(T.F_KOENIG_PUNKTE * 0.6, tick, FERN, HZ);
      expect(staende(ev)).toEqual(['halb']);
      p.beeindrucke(T.F_KOENIG_PUNKTE * 0.5, tick, FERN, HZ);
      expect(staende(ev)).toEqual(['halb', 'sieg']);
      expect(bonus()).toBe(T.F_KOENIG_BONUS);
      // Er bleibt noch kurz, dann ist er weg, und die Krone bleibt.
      for (let i = 0; i < (T.F_KOENIG_ABGANG_S + 0.1) * HZ; i++) p.step(++tick, HZ, FERN, 0, true);
      expect(ev.some((e) => e.type === 'wahnEnde')).toBe(true);
      expect(p.view(tick, HZ).koenig).toMatchObject({ laeuft: false, bananen: 0, ziel: T.F_KOENIG_BANANEN, krone: true });
      expect(staende(ev)).toEqual(['halb', 'sieg']);
    });

    it('wer es nicht schafft, braucht beim nächsten Mal weniger Bananen und weniger Punkte', () => {
      const { p, ev } = neu();
      let tick = 0;
      p.voll(true);
      for (let i = 0; i < (T.F_KOENIG_S + 0.1) * HZ; i++) p.step(++tick, HZ, FERN, 0, true);
      expect(staende(ev)).toEqual(['weg']);
      expect(p.view(tick, HZ).koenig).toMatchObject({ laeuft: false, ziel: T.F_KOENIG_NOCHMAL, krone: false });
      p.voll(true); p.step(++tick, HZ, FERN, 0, true);
      p.beeindrucke(T.F_KOENIG_PUNKTE * T.F_KOENIG_LEICHTER + 1, tick, FERN, HZ);
      expect(staende(ev).at(-1)).toBe('sieg');
    });
  });
});

describe('Sturz ins Leere', () => {
  for (const b of karten) it(`${b.def.name}: wer vom Start geradeaus rollt, hängt nicht in einer Sturzschleife an der Kante`, () => {
    const d = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[b.def.spawn.facing as 'north']!;
    const r = new Rider(b.def, 1).at(b.def.spawn.pos, { x: d[0]!, y: 0, z: d[1]! }, 15);
    r.until((q) => q.ev('draussen').length > 0, 14);
    if (!r.ev('draussen').length) return;
    r.run(0.1);
    const p = { ...r.k.pos }, f = r.k.forward, ray = createLevelRaycaster(b.collider);
    for (const m of [2, 5, 8]) expect(ray.raycast({ x: p.x + f.x * m, y: p.y + 1, z: p.z + f.z * m }, { x: 0, y: -1, z: 0 }, 3), `${m} m vor ${JSON.stringify(p)}`).not.toBeNull();
  });

  for (const b of karten) it(`${b.def.name}: wer nach dem Sturz nur weiterrollt, fällt nicht gleich wieder`, () => {
    const g = b.def.size, zuKurz: string[] = [];
    for (const [x, z, dx, dz] of [[g.x * 0.5, g.z * 0.5, 1, 0], [g.x * 0.5, g.z * 0.5, -1, 0], [g.x * 0.5, g.z * 0.5, 0, 1], [g.x * 0.5, g.z * 0.5, 0, -1], [6, g.z * 0.45, -1, 0], [g.x - 6, g.z * 0.55, 1, 0]] as const) {
      const r = new Rider(b.def, 1).at({ x, y: 30, z }, { x: dx, y: 0, z: dz }, 16);
      if (!r.until((q) => q.ev('draussen').length > 0, 10)) continue;
      const t = r.world.tick;
      if (r.until((q) => q.ev('draussen').length > 1, 4)) zuKurz.push(`${x.toFixed(0)},${z.toFixed(0)} Richtung ${dx},${dz}: nach ${((r.world.tick - t) / 120).toFixed(1)} s wieder draußen`);
    }
    expect(zuKurz).toEqual([]);
  });
});
