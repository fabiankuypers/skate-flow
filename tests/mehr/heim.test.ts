/** Zwei bis vier an einem Bildschirm: Regeln der Runde, Einteilung des Bildes, wer mitfährt und womit, und Startplätze auf allen Karten. */
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/core/events';
import type { GamepadLike } from '../../src/input/types';
import { MAPS } from '../../src/data/maps';
import { createLevelRaycaster } from '../../src/levels/lib/bvh';
import { loadLevelDef } from '../../src/levels/registry';
import { neben } from '../../src/mehr/aufstellung';
import { Beitritt, Geraete } from '../../src/mehr/geraete';
import { teile } from '../../src/mehr/heimanzeige';
import { HeimPartie, sieger, type HeimMeldung } from '../../src/mehr/heimpartie';
import { M, REGEL } from '../../src/mehr/werte';
import { gebaut, Rider } from '../flow/harness';
import { EBENE, TestFahrt } from './hilfe';

const HZ = 120;
class Runde {
  readonly f: TestFahrt[];
  readonly p: HeimPartie;
  readonly m: HeimMeldung[] = [];
  ereignisse: SimEvent[][];
  constructor(n: number) {
    this.f = Array.from({ length: n }, () => new TestFahrt());
    this.ereignisse = this.f.map(() => []);
    this.p = new HeimPartie(this.f, EBENE, { pos: { x: 50, y: 0, z: 50 }, dir: { x: 0, y: 0, z: -1 } });
  }
  /** Wie die Fahrt: Im Countdown steht der Fahrkern. */
  lauf(s: number): this {
    for (let i = 0; i < Math.round(s * HZ); i++) { this.p.bild(1 / HZ); if (!this.p.steht) { this.f.forEach((f) => f.schritt()); this.p.nachTick(this.ereignisse); } this.m.push(...this.p.meldungen.splice(0)); }
    return this;
  }
  los(): this { this.p.starte(); return this.lauf(M.VORLAUF_S + 0.05); }
  stelle(i: number, z: number, x = 50): void { this.f[i]!.figur({ pos: { x, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 } }); }
  /** Ein echter Flip in der Luft löst aus: 1 = nach vorn, -1 = nach hinten. */
  feuer(i: number, hin: 1 | -1): void {
    const id = hin > 0 ? 'impossible' : 'pop_shove_it';
    this.f[i]!.figur({ state: 'Air', flipId: id, flipPhase: 0 } as never); this.lauf(1 / HZ);
    this.f[i]!.figur({ flipPhase: 0.1 } as never); this.lauf(1 / HZ);
    this.f[i]!.figur({ state: 'Grounded', flipId: null, flipPhase: 0 } as never);
  }
  von<A extends HeimMeldung['art']>(art: A): Extract<HeimMeldung, { art: A }>[] { return this.m.filter((e) => e.art === art) as never; }
}

describe('Turnier an einem Bildschirm', () => {
  for (const n of [2, 3, 4]) it(`${n} Spieler: Countdown, zwei Minuten, der Beste gewinnt, danach Revanche bei null`, () => {
    const r = new Runde(n);
    expect(r.p.starte()).toBe(true);
    expect(r.p.steht).toBe(true);
    expect(r.p.starte()).toBe(false);
    const orte = r.f.map((f) => f.s.skater.pos.x);
    expect(new Set(orte.map((x) => x.toFixed(2))).size).toBe(n);
    r.lauf(M.VORLAUF_S + 0.05);
    expect(r.von('zaehlt').map((e) => e.n)).toEqual([3, 2, 1, 0]);
    r.f.forEach((f, i) => f.setzePunkte(1000 * (i + 1)));
    r.lauf(M.RUNDE_S + 0.1);
    expect(r.von('ergebnis')).toEqual([{ art: 'ergebnis', punkte: r.f.map((_, i) => 1000 * (i + 1)), sieger: [n - 1] }]);
    expect(r.p.starte()).toBe(true);
    expect(r.f.map((_, i) => r.p.punkte(i))).toEqual(r.f.map(() => 0));
  });
  it('Gleichstand nennt alle Besten', () => { expect(sieger([5, 9, 9, 1])).toEqual([1, 2]); expect(sieger([0, 0])).toEqual([0, 1]); });
  it('In der Pause steht die Uhr: Ohne Schritte des Fahrkerns vergeht keine Zeit', () => {
    const r = new Runde(2).los().lauf(10), rest = r.p.restS;
    for (let i = 0; i < 600; i++) r.p.bild(1 / 60);
    expect(r.p.restS).toBe(rest);
  });
  it('Wer am Ende noch in der Kombo ist, darf sie landen, aber nicht ewig', () => {
    const r = new Runde(2).los();
    r.f[0]!.setzePunkte(500); r.f[1]!.setzePunkte(900); r.f[0]!.kombo(4000);
    r.lauf(M.RUNDE_S);
    expect(r.p.phase).toBe('schluss');
    expect(r.von('ergebnis')).toEqual([]);
    r.f[1]!.setzePunkte(99999);
    r.lauf(M.NACHSPIEL_S + 0.1);
    expect(r.von('ergebnis')[0]).toMatchObject({ punkte: [4500, 900], sieger: [0] });
  });
  it('Abbrechen: kein Sieger, freies Fahren, sofort neu startbar', () => {
    const r = new Runde(2).los().lauf(5);
    r.p.brichAb(); r.lauf(1);
    expect([r.p.phase, r.p.restS, r.von('ergebnis').length]).toEqual(['frei', null, 0]);
    expect(r.p.starte()).toBe(true);
  });
});

describe('Feuer an einem Bildschirm', () => {
  it('trifft den Gegner vorn, nie den Schützen, und zieht begrenzt ab', () => {
    const r = new Runde(2).los();
    r.stelle(0, 60); r.stelle(1, 50); r.f[0]!.setzePunkte(3000); r.f[1]!.setzePunkte(3000);
    r.feuer(0, 1); r.lauf(1.5);
    const t = r.von('treffer');
    expect(r.von('schuss').length).toBe(1);
    expect(t.length).toBe(1);
    expect(t[0]).toMatchObject({ wen: 1, von: 0 });
    expect(t[0]!.verlust).toBeGreaterThan(0);
    expect(t[0]!.verlust).toBeLessThanOrEqual(3000 * M.SCHADEN_ANTEIL);
    expect(r.f[0]!.s.run.score).toBe(3000);
    expect(r.f[1]!.s.run.score).toBe(3000 - t[0]!.verlust);
  });
  it('nach hinten trifft den Verfolger; danach ist er kurz geschützt', () => {
    const r = new Runde(3).los();
    r.stelle(0, 50); r.stelle(1, 58); r.stelle(2, 50, 90); r.f[1]!.setzePunkte(9000);
    r.feuer(0, -1); r.lauf(1);
    expect(r.von('treffer').map((t) => t.wen)).toEqual([1]);
    expect(r.p.geschuetzt(1)).toBe(true);
    r.feuer(0, -1); r.lauf(1);
    expect(r.von('treffer').length).toBe(1);
    r.lauf(M.SCHUTZ_S);
    expect(r.p.geschuetzt(1)).toBe(false);
  });
  it('gelenkt wird auf den Gegner vorn, auch wenn ein anderer näher an der Seite steht', () => {
    // Spieler 3 steht 16 m vorn und leicht versetzt, Spieler 2 näher, aber außerhalb des Lenkkegels.
    const r = new Runde(3).los();
    r.stelle(0, 60); r.stelle(1, 50, 56.5); r.stelle(2, 44, 52.5);
    r.feuer(0, 1); r.lauf(1.6);
    expect(r.von('treffer').map((t) => t.wen)).toEqual([2]);
  });
  it('ein Treffer kurz vor 0:00 steht im Ergebnis genau so, wie er angezeigt wurde', () => {
    let getroffen = 0;
    for (let ticks = 0; ticks < 60; ticks++) {
      const r = new Runde(2).los();
      r.lauf(M.RUNDE_S - 1.05 + ticks / HZ);
      r.stelle(0, 60); r.stelle(1, 50); r.f[1]!.setzePunkte(5000);
      r.feuer(0, 1); r.lauf(1.5);
      const verlust = r.von('treffer').filter((t) => t.verlust > 0).reduce((n, t) => n + t.verlust, 0);
      if (verlust) getroffen++;
      expect(r.von('ergebnis')[0]!.punkte[1]).toBe(5000 - verlust);
    }
    expect(getroffen).toBeGreaterThan(2);
  });
  it('große Kombo wirft um, kleine nicht', () => {
    for (const [kombo, um] of [[1000, 0], [M.VOLL_KOMBO, 1]] as const) {
      const r = new Runde(2).los();
      r.stelle(0, 60); r.stelle(1, 50); r.f[1]!.setzePunkte(5000); r.f[0]!.kombo(kombo);
      r.feuer(0, 1); r.lauf(1.5);
      expect(r.f[1]!.umgeworfen).toBe(um);
    }
  });
  it('nach 0:00 fliegt nichts mehr', () => {
    const r = new Runde(2).los();
    r.f[0]!.kombo(100); r.lauf(M.RUNDE_S);
    r.stelle(0, 60); r.stelle(1, 50); r.feuer(0, 1); r.lauf(1);
    expect(r.von('treffer')).toEqual([]);
  });
  it('nach dem Ergebnis trifft Feuer noch, kostet aber nichts mehr: Die Punkte im Bild bleiben die vom Ergebnis', () => {
    const r = new Runde(2).los();
    r.lauf(M.RUNDE_S + 1); expect(r.p.phase).toBe('ergebnis');
    r.f[1]!.setzePunkte(3000); r.stelle(0, 60); r.stelle(1, 50); r.feuer(0, 1); r.lauf(1);
    expect(r.von('treffer')).toMatchObject([{ wen: 1, verlust: 0 }]);
    expect(r.f[1]!.s.run.score).toBe(3000);
  });
});

describe('Einteilung und Mitmachen', () => {
  it('Fenster füllen das Bild ohne Überlappung', () => {
    expect(teile(2, 1920, 1080)).toEqual([{ x: 0, y: 0, b: 1920, h: 540 }, { x: 0, y: 540, b: 1920, h: 540 }]);
    expect(teile(2, 1920, 1080, true)).toEqual([{ x: 0, y: 0, b: 960, h: 1080 }, { x: 960, y: 0, b: 960, h: 1080 }]);
    expect(teile(2, 800, 1200, true)).toEqual(teile(2, 800, 1200));
    expect(teile(4, 1920, 1080, true)).toEqual(teile(4, 1920, 1080));
    expect(teile(2, 800, 1200)).toEqual([{ x: 0, y: 0, b: 800, h: 600 }, { x: 0, y: 600, b: 800, h: 600 }]);
    expect(teile(4, 1921, 1081).map((f) => [f.x, f.y, f.b, f.h])).toEqual([[0, 0, 960, 540], [960, 0, 960, 540], [0, 540, 960, 540], [960, 540, 960, 540]]);
    expect(teile(3, 1920, 1080).length).toBe(3);
  });
  it('erst dabei, dann bereit; los geht es ab zwei, höchstens vier', () => {
    const b = new Beitritt<string>();
    b.druck('a'); b.druck('a');
    expect(b.los).toBe(false);
    for (const g of ['b', 'c', 'd', 'e']) b.druck(g);
    expect(b.plaetze.map((p) => p.geraet)).toEqual(['a', 'b', 'c', 'd']);
    expect(b.los).toBe(false);
    for (const g of ['b', 'c', 'd']) b.druck(g);
    expect(b.los).toBe(true);
    expect([b.zurueck('d'), b.plaetze.length, b.los]).toEqual([true, 4, false]);
    expect([b.zurueck('d'), b.plaetze.length, b.los]).toEqual([true, 3, true]);
    expect(b.zurueck('d')).toBe(false);
  });
  it('Jeder hört nur sein Gerät; ein Controller, der unter anderer Nummer wiederkommt, bleibt beim selben Spieler', () => {
    const pad = (index: number, id: string): GamepadLike & { an: boolean } => { const p = { index, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], an: false, get buttons() { return Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0 && p.an, value: i === 0 && p.an ? 1 : 0 })); } }; return p; };
    const p0 = pad(0, 'Pad A'), p1 = pad(1, 'Pad B'); let da: (GamepadLike | null)[] = [p0, p1];
    const g = new Geraete(() => da, null);
    g.suche(); g.suche();
    expect(g.controller).toBe(2);
    const [, a, b] = g.alle, lies = (): boolean[] => [a!, b!].map((e) => { e.eingabe.sample(performance.now()); return e.eingabe.nextTick().held.ollie; });
    lies(); p1.an = true;
    expect(lies()).toEqual([false, true]);
    // Batterie leer, neu verbunden: jetzt Nummer 2.
    da = [p0, null]; expect(lies()).toEqual([false, false]);
    const neu = pad(2, 'Pad B'); neu.an = true; da = [p0, null, neu];
    expect(lies()).toEqual([false, true]);
  });
});

describe('Startplätze', () => {
  for (const { id } of MAPS) it(`${id}: alle Plätze haben Boden und sind frei`, async () => {
    const def = await loadLevelDef(id), ray = createLevelRaycaster(gebaut(def).collider), k = new Rider(def, 1, 'free', REGEL).k, start = { pos: k.pos, dir: k.forward };
    for (const s of [-2.4, -M.START_SEIT_M, -0.8, 0.8, M.START_SEIT_M, 2.4]) {
      const ort = neben(ray, start, s), r = new Rider(def, 1, 'free', REGEL).at(ort, start.dir, 7);
      expect(Math.hypot(ort.x - start.pos.x, ort.z - start.pos.z), `Platz ${s}`).toBeGreaterThan(0.3);
      r.run(0.6);
      expect(['Bail', 'GetUp'], `Platz ${s}: ${r.k.state}`).not.toContain(r.k.state);
      expect(r.k.pos.y, `Platz ${s}`).toBeGreaterThan(start.pos.y - 3);
    }
  });
});
