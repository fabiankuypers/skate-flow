/** Kronenjagd: Regeln an einem Bildschirm und online, auch über schlechte Leitungen, nach dem Neuladen und mit einem feindlichen Gegenüber. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../src/core/rng';
import type { SkaterSnapshot, Vec3 } from '../../src/core/types';
import { MAPS } from '../../src/data/maps';
import { createLevelRaycaster } from '../../src/levels/lib/bvh';
import { loadLevelDef } from '../../src/levels/registry';
import { HeimPartie, type HeimMeldung } from '../../src/mehr/heimpartie';
import { kronenplatz, NIEMAND } from '../../src/mehr/krone';
import { Partie, type Meldung } from '../../src/mehr/partie';
import { Art, schreib } from '../../src/mehr/protokoll';
import { M, REGEL } from '../../src/mehr/werte';
import { gebaut, Rider } from '../flow/harness';
import { EBENE, TestFahrt, TestLeitung } from './hilfe';

const HZ = 120, ab = (p: Vec3, dx: number, dz = 0): Vec3 => ({ x: p.x + dx, y: p.y, z: p.z + dz });

class Heim {
  readonly f: TestFahrt[];
  readonly p: HeimPartie;
  readonly m: HeimMeldung[] = [];
  constructor(n: number) { this.f = Array.from({ length: n }, () => new TestFahrt()); this.p = new HeimPartie(this.f, EBENE, { pos: { x: 50, y: 0, z: 50 }, dir: { x: 0, y: 0, z: -1 } }); }
  lauf(s: number): this { for (let i = 0; i < Math.round(s * HZ); i++) { this.p.bild(1 / HZ); if (!this.p.steht) { this.f.forEach((f) => f.schritt()); this.p.nachTick(this.f.map(() => [])); } this.m.push(...this.p.meldungen.splice(0)); } return this; }
  los(): this { this.p.starte('krone'); return this.lauf(M.VORLAUF_S + 0.05); }
  figur(i: number, p: Partial<SkaterSnapshot>): this { this.f[i]!.figur(p); return this; }
  feuer(i: number): void { this.figur(i, { state: 'Air', flipId: 'impossible', flipPhase: 0.1 }).lauf(1 / HZ); this.figur(i, { state: 'Grounded', flipId: null, flipPhase: 0 }); }
}

describe('Kronenjagd an einem Bildschirm', () => {
  it('Krone holen, klauen, kurz sicher sein; gezählt wird die Zeit mit Krone, Tricks zählen nicht', () => {
    const r = new Heim(3).los(), k = r.p.krone;
    expect([k.wer, k.ort.z]).toEqual([NIEMAND, 34]);
    r.f[2]!.setzePunkte(99_999);
    r.figur(0, { pos: ab(k.ort, 1) }).lauf(10);
    expect(k.wer).toBe(0);
    expect(r.p.punkte(0)).toBeGreaterThanOrEqual(99);
    // Der zweite fährt ihn an: Die Krone wechselt, und der erste holt sie nicht im selben Augenblick zurück.
    r.figur(1, { pos: ab(k.ort, 2) }).lauf(0.1);
    expect(k.wer).toBe(1);
    r.lauf(M.KRONE_SCHUTZ_S - 0.2); expect(k.wer).toBe(1);
    r.lauf(0.3); expect(k.wer).toBe(0);
    r.figur(1, { pos: ab(k.ort, 40) }).lauf(M.RUNDE_S);
    const e = r.m.find((m) => m.art === 'ergebnis') as Extract<HeimMeldung, { art: 'ergebnis' }>;
    expect(e.sieger).toEqual([0]);
    expect(e.punkte[2]).toBe(0);
    expect(e.punkte.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(M.RUNDE_S * 10);
    expect(e.punkte.reduce((a, b) => a + b, 0)).toBeGreaterThan(M.RUNDE_S * 10 - 5);
    expect(e.punkte.map((_, i) => r.p.punkte(i))).toEqual(e.punkte);
  });
  it('nur der Träger fährt langsamer, am Ende niemand', () => {
    const r = new Heim(2).los();
    r.figur(0, { pos: r.p.krone.ort }).figur(1, { pos: ab(r.p.krone.ort, 30) }).lauf(0.1);
    expect(r.f.map((f) => f.tempo_)).toEqual([M.KRONE_TEMPO, 1]);
    r.figur(1, { pos: r.p.krone.ort }).lauf(M.KRONE_SCHUTZ_S + 0.1);
    expect(r.f.map((f) => f.tempo_)).toEqual([1, M.KRONE_TEMPO]);
    r.lauf(M.RUNDE_S);
    expect(r.f.map((f) => f.tempo_)).toEqual([1, 1]);
  });
  it('Sturz: Die Krone bleibt dort, wo zuletzt Boden war; der Gestürzte muss warten, die anderen nicht', () => {
    const r = new Heim(2).los(), k = r.p.krone, ort = { ...k.ort };
    r.figur(1, { pos: ab(ort, 20) }).figur(0, { pos: ort }).lauf(3);
    r.figur(0, { state: 'Air', pos: ab(ort, 5, 5) }).lauf(0.1);
    r.figur(0, { state: 'Bail' }).lauf(0.1);
    expect([k.wer, k.ort]).toEqual([NIEMAND, ort]);
    r.figur(0, { state: 'Grounded', pos: ort }).lauf(M.KRONE_SPERRE_S - 0.3);
    expect(k.wer).toBe(NIEMAND);
    r.lauf(0.4); expect(k.wer).toBe(0);
    r.figur(0, { state: 'Bail' }).lauf(0.05);
    r.figur(1, { pos: ort }).lauf(0.05);
    expect(k.wer).toBe(1);
  });
  it('Feuerball schlägt sie vom Kopf und wirft auch ohne Kombo um, kostet aber keine Punkte', () => {
    const r = new Heim(2).los(), k = r.p.krone;
    r.figur(1, { pos: { x: 50, y: 0, z: 34 } }).lauf(M.KRONE_SCHUTZ_S + 0.2);
    r.f[1]!.setzePunkte(5000);
    r.figur(0, { pos: { x: 50, y: 0, z: 46 } }).feuer(0); r.lauf(1.5);
    expect(r.m.filter((m) => m.art === 'treffer')).toMatchObject([{ wen: 1, von: 0, verlust: 0, sturz: true }]);
    expect([k.wer, k.von, r.f[1]!.umgeworfen, r.f[1]!.s.run.score]).toEqual([NIEMAND, 1, 1, 5000]);
  });
  it('liegt sie zu lange herum, kommt sie an den Anfang zurück; danach geht wieder ein Punkteturnier', () => {
    const r = new Heim(2).los(), k = r.p.krone, heim = { ...k.ort };
    r.figur(0, { pos: heim }).lauf(0.1);
    r.figur(0, { pos: ab(heim, 60) }).lauf(0.1); r.figur(0, { state: 'Bail' }).lauf(0.1);
    expect(k.ort.x).toBe(heim.x + 60);
    r.figur(0, { state: 'Grounded', pos: ab(heim, 99) }).lauf(M.KRONE_HEIM_S);
    expect([k.wer, k.ort]).toEqual([NIEMAND, heim]);
    r.p.brichAb(); r.p.starte('punkte'); r.lauf(M.VORLAUF_S + 1); r.f[0]!.setzePunkte(700);
    expect([r.p.punkte(0), r.p.umKrone]).toEqual([700, false]);
  });
});

describe('Startplatz der Krone', () => {
  for (const { id } of MAPS) it(`${id}: Boden unter ihr, vom Start aus zu erreichen`, async () => {
    const def = await loadLevelDef(id), ray = createLevelRaycaster(gebaut(def).collider), k = new Rider(def, 1, 'free', REGEL).k, o = kronenplatz(ray, { pos: k.pos, dir: k.forward });
    expect(Math.hypot(o.x - k.pos.x, o.z - k.pos.z)).toBeGreaterThan(3.5);
    const r = new Rider(def, 1, 'free', REGEL).at(o, k.forward, 5); r.run(0.4);
    expect(['Bail', 'GetUp']).not.toContain(r.k.state);
    expect(Math.abs(r.k.pos.y - o.y)).toBeLessThan(2.5);
  });
});

interface Seite { p: Partie; f: TestFahrt; l: TestLeitung; m: Meldung[] }
const VERSATZ = 987_654;
let uhr = 1000, wer = 0;
beforeEach(() => { uhr = 1000; wer = 0; vi.spyOn(performance, 'now').mockImplementation(() => uhr + (wer === 1 ? VERSATZ : 0)); });
afterEach(() => vi.restoreAllMocks());
const als = <T>(n: number, tu: () => T): T => { const alt = wer; wer = n; try { return tu(); } finally { wer = alt; } };
function seite(n: 0 | 1, l: TestLeitung, sitzung: number): Seite { const p = new Partie(n, l, sitzung), f = new TestFahrt(); als(n, () => { p.setze(f); p.leitung('direkt'); }); return { p, f, l, m: [] }; }
function verbinde(a: Seite, b: Seite): void { a.l.an = (v) => als(1, () => b.p.paket(v)); b.l.an = (v) => als(0, () => a.p.paket(v)); }
function lauf(s: readonly Seite[], sek: number): void {
  for (let t = 0; t < sek * 1000; t += 1000 / 60) { uhr += 1000 / 60; s.forEach((x) => als(x.p.platz, () => { x.l.trage(); x.p.bild(performance.now(), 1 / 60, 0); x.f.schritt(); x.p.nachTick([], x.f.s, performance.now()); x.m.push(...x.p.meldungen.splice(0)); })); }
}
function paar(ms = 40, schwank = 0, verlust = 0): [Seite, Seite] {
  const rng = createRng(5), l = (): TestLeitung => new TestLeitung(ms, schwank, verlust, () => rng.next()), a = seite(0, l(), 11), b = seite(1, l(), 22);
  verbinde(a, b); lauf([a, b], 3);
  return [a, b];
}
const beide = (a: Seite, b: Seite): void => { als(0, () => a.p.bereit(true)); als(1, () => b.p.bereit(true)); };
/** Beide wollen die Krone und fahren los. */
function jagd(a: Seite, b: Seite): void { als(1, () => b.p.waehleSpiel('krone')); lauf([a, b], 1); beide(a, b); lauf([a, b], M.VORLAUF_S + 0.6); }
const ergebnis = (s: Seite): Extract<Meldung, { art: 'ergebnis' }> | undefined => s.m.find((m) => m.art === 'ergebnis') as never;
const zeiten = (s: Seite): number[] => als(s.p.platz, () => (s.p.platz === 0 ? [s.p.meine, s.p.seine] : [s.p.seine, s.p.meine]));

describe('Kronenjagd online', () => {
  it('Wer das Spiel wechselt, fragt beide neu; ein altes „Bereit“ gilt nicht für das andere Spiel', () => {
    const [a, b] = paar();
    als(1, () => b.p.bereit(true)); lauf([a, b], 0.5);
    als(0, () => a.p.waehleSpiel('krone')); lauf([a, b], 0.5);
    expect([a.p.wahl, b.p.wahl, b.p.runde.ichBereit, a.p.runde.erBereit]).toEqual(['krone', 'krone', false, false]);
    als(0, () => a.p.bereit(true)); lauf([a, b], 1);
    expect(a.p.runde.phase).toBe('frei');
    // Beide drücken zugleich verschiedene Wünsche: Am Ende steht bei beiden dasselbe.
    als(0, () => a.p.waehleSpiel('punkte')); als(1, () => b.p.waehleSpiel('punkte')); lauf([a, b], 2);
    expect(a.p.wahl).toBe(b.p.wahl);
  });
  for (const [name, ms, schwank, verlust] of [['gute Leitung', 20, 0, 0], ['lange Leitung mit Verlust', 120, 60, 0.1]] as const) it(`${name}: Beide sehen dieselbe Krone und denselben Sieger`, () => {
    const [a, b] = paar(ms, schwank, verlust);
    jagd(a, b);
    const ort = { ...a.p.krone.ort };
    expect([a.p.spiel, b.p.spiel, b.p.krone.ort]).toEqual(['krone', 'krone', ort]);
    als(1, () => b.f.figur({ pos: ort })); lauf([a, b], 1.5);
    expect([a.p.krone.wer, b.p.krone.wer]).toEqual([1, 1]);
    expect(b.f.tempo_).toBe(M.KRONE_TEMPO);
    lauf([a, b], 20);
    // Nun hin und her: Immer wieder fährt der eine den anderen an.
    for (let i = 0; i < 6; i++) {
      const [jaeger, traeger] = i % 2 ? [b, a] : [a, b];
      jaeger.f.figur({ pos: ab(traeger.f.s.skater.pos, 1) }); lauf([a, b], 1.2);
      expect([a.p.krone.wer, b.p.krone.wer], `Wechsel ${i}`).toEqual([jaeger.p.platz, jaeger.p.platz]);
      traeger.f.figur({ pos: ab(ort, 40 + i * 9) }); lauf([a, b], M.KRONE_SCHUTZ_S + 1);
      const [x, y] = [zeiten(a), zeiten(b)];
      for (const n of [0, 1]) expect(Math.abs(x[n]! - y[n]!), 'gleiche Zeiten').toBeLessThanOrEqual(1);
    }
    lauf([a, b], M.RUNDE_S);
    const ea = ergebnis(a)!, eb = ergebnis(b)!;
    expect([ea.ich, ea.er]).toEqual([eb.er, eb.ich]);
    expect([ea.wie, eb.wie].sort()).toEqual(['niederlage', 'sieg']);
    expect(ea.ich + ea.er).toBeLessThanOrEqual(M.RUNDE_S * 10 + 3);
  });
  it('Sturz und Feuerball schlagen sie auch bei Platz 1 vom Kopf, und beide sehen sie an derselben Stelle', () => {
    const [a, b] = paar(80); jagd(a, b);
    b.f.figur({ pos: { ...a.p.krone.ort } }); lauf([a, b], M.KRONE_SCHUTZ_S + 1);
    b.f.figur({ state: 'Bail' }); lauf([a, b], 0.5);
    expect([a.p.krone.wer, b.p.krone.wer, b.p.krone.von]).toEqual([NIEMAND, NIEMAND, 1]);
    b.f.figur({ state: 'Grounded' }); lauf([a, b], M.KRONE_SPERRE_S + 1);
    expect(a.p.krone.wer).toBe(1);
    lauf([a, b], M.KRONE_SCHUTZ_S);
    a.f.figur({ pos: ab(b.f.s.skater.pos, 0, 14), vel: { x: 0, y: 0, z: -8 } }); lauf([a, b], 0.3);
    a.f.figur({ state: 'Air', flipId: 'impossible', flipPhase: 0.1 }); lauf([a, b], 1.6);
    expect(b.m.filter((m) => m.art === 'treffer')).toMatchObject([{ ich: true, verlust: 0, sturz: true }]);
    expect(b.f.umgeworfen).toBe(1);
    expect(b.m.filter((m) => m.art === 'krone').map((m) => m.art === 'krone' && [m.wer, m.meins])).toEqual([['ich', false], ['frei', true], ['ich', false], ['frei', true]]);
  });
  it('Pause schützt den Träger nicht vor dem Klauen', () => {
    const [a, b] = paar(); jagd(a, b);
    a.f.figur({ pos: { ...a.p.krone.ort } }); lauf([a, b], 1);
    als(0, () => { a.p.pause = true; }); lauf([a, b], 5);
    b.f.figur({ pos: ab(a.f.s.skater.pos, 1) }); lauf([a, b], 1);
    expect(a.p.krone.wer).toBe(1);
  });
  for (const neu of [0, 1] as const) it(`Platz ${neu} lädt neu: Zeiten und Krone kommen zurück, sie liegt frei`, () => {
    const [a, b] = paar(); jagd(a, b);
    a.f.figur({ pos: { ...a.p.krone.ort } }); lauf([a, b], 11);
    b.f.figur({ pos: ab(a.f.s.skater.pos, 1) }); lauf([a, b], 7);
    a.f.figur({ pos: ab(a.f.s.skater.pos, 50) }); lauf([a, b], 3);
    const alt = neu ? b : a, rest = neu ? a : b, vorher = zeiten(rest);
    a.l.weg = b.l.weg = null; als(rest.p.platz, () => rest.p.leitung(null));
    lauf([rest], 5);
    expect(rest.p.krone.wer).toBe(NIEMAND);
    // Stünde der Träger noch unter ihr, hätte er sie nach der Rückkehr gleich wieder.
    rest.f.figur({ pos: ab(rest.f.s.skater.pos, 0, 60) });
    rest.l.weg = 'direkt';
    const c = seite(neu, new TestLeitung(40), 33); c.p.zurueck = true;
    if (neu) verbinde(rest, c); else verbinde(c, rest);
    als(rest.p.platz, () => rest.p.leitung('direkt'));
    c.f.figur({ pos: ab(alt.f.s.skater.pos, 200) });
    lauf([rest, c], 2);
    expect([c.p.runde.phase, c.p.spiel, c.p.krone.wer]).toEqual(['laeuft', 'krone', NIEMAND]);
    for (const s of [rest, c]) zeiten(s).forEach((z, i) => expect(Math.abs(z - vorher[i]!), `Zeit ${i}`).toBeLessThanOrEqual(12));
    // Danach wechselt sie wieder ganz normal.
    c.f.figur({ pos: { ...rest.p.krone.ort } }); lauf([rest, c], M.KRONE_SPERRE_S + 1);
    expect([rest.p.krone.wer, c.p.krone.wer]).toEqual([neu, neu]);
    lauf([rest, c], M.RUNDE_S);
    expect([ergebnis(rest)!.ich, ergebnis(rest)!.er]).toEqual([ergebnis(c)!.er, ergebnis(c)!.ich]);
  });
  it('nach der Krone wieder um Punkte', () => {
    const [a, b] = paar(); jagd(a, b); lauf([a, b], M.RUNDE_S + 2);
    expect(ergebnis(a)?.wie).toBe('gleich');
    als(0, () => a.p.waehleSpiel('punkte')); lauf([a, b], 0.5); beide(a, b); lauf([a, b], M.VORLAUF_S + 2);
    a.f.setzePunkte(1234); lauf([a, b], 0.5);
    expect([a.p.meine, b.p.seine, b.p.spiel]).toEqual([1234, 1234, 'punkte']);
  });
});

describe('Kronenjagd gegen ein feindliches Gegenüber', () => {
  const roh = (s: Seite, b: Uint8Array): void => als(s.p.platz, () => { const k = b.slice(); s.p.paket(new DataView(k.buffer)); });
  it('Platz 0 glaubt keinem Griff aus der Ferne, zu alten Ständen, aus der falschen Runde oder während der Sicherheit', () => {
    const [a, b] = paar(); jagd(a, b);
    a.f.figur({ pos: ab(a.p.krone.ort, 0) }); b.f.figur({ pos: ab(a.p.krone.ort, 90) }); lauf([a, b], 4);
    const g = (p: object): Uint8Array => schreib({ art: Art.Griff, runde: a.p.runde.nr, nr: a.p.krone.nr, verloren: false, ...ab(b.f.s.skater.pos, 0), zeit: uhr + VERSATZ, ...p } as never);
    roh(a, g({})); // zu weit weg
    roh(a, g({ ...a.f.s.skater.pos })); // behauptet, woanders zu sein als seine Figur
    roh(a, g({ verloren: true })); // verliert, was er nicht hat
    expect(a.p.krone.wer).toBe(0);
    b.f.figur({ pos: ab(a.f.s.skater.pos, 5.5) }); lauf([a, b], 0.6);
    roh(a, g({ ...b.f.s.skater.pos, runde: 77 })); roh(a, g({ ...b.f.s.skater.pos, nr: a.p.krone.nr - 1 }));
    expect(a.p.krone.wer).toBe(0);
    // Ein gültiger Griff mit uralter Zeit bringt höchstens den kleinen Nachlass.
    const vor = zeiten(a);
    roh(a, g({ ...b.f.s.skater.pos, zeit: 0 }));
    expect(a.p.krone.wer).toBe(1);
    expect(zeiten(a)[1]! - vor[1]!).toBeLessThanOrEqual(16);
    // Eben geklaut und gleich noch einmal: geht nicht.
    const nr = a.p.krone.nr; for (let i = 0; i < 50; i++) roh(a, g({ ...b.f.s.skater.pos, nr }));
    expect(a.p.krone.nr).toBe(nr);
  });
  it('Platz 0 nimmt keinen fremden Stand der Krone an, Platz 1 keinen unmöglichen', () => {
    const [a, b] = paar(); jagd(a, b); lauf([a, b], 5);
    const k = (p: object): Uint8Array => schreib({ art: Art.Krone, runde: a.p.runde.nr, nr: 50, wer: 1, x: 0, y: 0, z: 0, um: uhr, z0: 0, z1: 1000, ...p } as never);
    roh(a, k({ um: uhr + VERSATZ })); expect([a.p.krone.wer, a.p.krone.nr]).toEqual([NIEMAND, 1]);
    for (const p of [{ z0: 3_000_000 }, { um: uhr + 60_000 }, { um: 5 }, { runde: 9 }]) { roh(b, k(p)); expect(b.p.krone.nr).toBe(1); }
  });
  it('Mehr Zeit mit Krone, als die Runde hergibt, zählt nicht', () => {
    const [a, b] = paar(); jagd(a, b);
    a.f.figur({ pos: { ...a.p.krone.ort } }); lauf([a, b], 100);
    b.l.weg = null; lauf([a], M.RUNDE_S - 99);
    roh(a, schreib({ art: Art.Ende, runde: a.p.runde.nr, punkte: 1200, kampflos: false, krone: true }));
    expect(['offen', null]).toContain(a.p.runde.ergebnis);
    expect(ergebnis(a)?.wie).not.toBe('niederlage');
  });
  it('Wer dauernd das Spiel wechselt, startet damit nie eine Runde, der ich nicht zugestimmt habe', () => {
    const [a, b] = paar();
    als(0, () => a.p.bereit(true));
    roh(a, schreib({ art: Art.Wahl, krone: true })); roh(a, schreib({ art: Art.Bereit, runde: 1, an: true, krone: true })); lauf([a, b], 0.3);
    expect(a.p.runde.phase).toBe('frei');
  });
});
