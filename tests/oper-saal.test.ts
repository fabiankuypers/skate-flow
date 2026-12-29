import { describe, expect, it } from 'vitest';
import { frameWith, neutralFrame, restSnapshot } from '../src/core/mock';
import type { SkaterSnapshot } from '../src/core/types';
import { TUNING } from '../src/core/tuning';
import { Oper } from '../src/story/spielarten/oper/regel';
import { folger, brunnen } from '../src/story/spielarten/oper/enten';
import { haken, kron, winden } from '../src/story/spielarten/oper/pendel';

const basis = restSnapshot('oper');
function tick(w: Oper, k: Partial<SkaterSnapshot>) {
  return w.schritt({
    zeit: w.l.zeit + 1 / TUNING.SIM_HZ,
    dt: 1 / TUNING.SIM_HZ,
    fang: 1,
    events: [],
    bild: { ...basis, skater: { ...basis.skater, ...k } },
  });
}
describe('Freie Fahrt auf dem Opernplatz', () => {
  it('lässt Tempo und Richtung bis zum Kontakt mit dem Leuchter unverändert', () => {
    for (const art of ['enten', 'licht'] as const) {
      const w = new Oper(art);
      for (const pos of [w.start.pos, { x: 112, y: 5, z: 94 }, { x: 75, y: 0, z: 249 }]) {
        const dir = { x: 0.8, y: 0, z: 0.6 };
        expect(w.boden(pos)).toBeNull();
        expect(w.tragen(neutralFrame(0))).toBeNull();
        expect(w.zug(pos, dir, 19, neutralFrame(0))).toEqual({ dir, tempo: 19 });
        expect(w.schienen).toBeUndefined();
      }
    }
  });
});
describe('Entenparade', () => {
  it('sammelt in beliebiger Reihenfolge und stellt die echten Spurpunkte wieder her', () => {
    for (const ids of [
      [1, 0, 4, 2],
      [4, 2, 1, 0],
    ]) {
      const w = new Oper('enten');
      for (const i of ids) {
        const pos = { ...w.l.brut.frei[i] };
        expect(w.boden(pos)).toBeNull();
        expect(tick(w, { pos })).toBe('weiter');
      }
      expect(w.l.brut.reihe).toEqual(ids);
      const stand = structuredClone(w.l.brut);
      w.l.brut.reihe.pop();
      w.l.brut.pfad.pop();
      w.reset(false);
      expect(w.l.brut).toEqual(stand);
      w.reset(true);
      expect(w.l.brut.reihe).toEqual([]);
      expect(w.punktZeit).toBe(0);
    }
  });
  it('bildet eine Kurve mit Höhe ab und lässt die Reihe bei Stillstand stehen', () => {
    const w = new Oper('enten'),
      b = w.l.brut;
    const pos = { x: 100, z: 128, y: 5 };
    b.pfad = [
      { ...pos, z: 123, meter: 0 },
      { ...pos, y: 6, z: 127, meter: 4 },
      { ...pos, x: 101, z: 127, meter: 5 },
    ];
    b.meter = 5;
    const a = folger(b, 0);
    expect(a.x).toBe(100);
    expect(a.z).toBeCloseTo(128 - TUNING.OP_ABSTAND);
    expect(a.y).toBeGreaterThan(5);
    for (let i = 0; i < 120; i++) tick(w, { pos: b.pfad.at(-1)! });
    expect(folger(b, 0)).toEqual(a);
  });
  it('lässt durch die eigene Reihe fahren und prüft nur die Gäste', () => {
    const w = new Oper('enten'),
      b = w.l.brut;
    const pos = { x: 103, y: 5, z: 132 };
    b.reihe = [0, 1, 2, 3];
    w.l.n = 4;
    b.meter = 4 * TUNING.OP_ABSTAND;
    b.pfad = [
      { ...pos, meter: 0 },
      { ...pos, x: 107, meter: 4 },
      { ...pos, meter: b.meter },
    ];
    expect(tick(w, { pos })).toBe('weiter');
    w.reset(true);
    tick(w, { pos });
    expect(tick(w, { pos: w.l.brut.gaeste[0] })).toBe('daneben');
  });
  it('verlangt einen eigenen Sprung ins Wasser', () => {
    const w = new Oper('enten');
    w.l.brut.reihe = [0, 1, 2, 3, 4, 5, 6];
    w.l.n = 7;
    const pos = { ...brunnen, y: 1.6 };
    expect(tick(w, { pos })).toBe('weiter');
    expect(tick(w, { pos, state: 'Air' })).toBe('weiter');
    w.l.pop = w.l.zeit;
    expect(tick(w, { pos, state: 'Air' })).toBe('ziel');
  });
});
describe('Winden und Pendel', () => {
  it('dreht jede Winde beim Vorbeifahren und merkt sich das', () => {
    const w = new Oper('licht');
    tick(w, { pos: winden[1] });
    tick(w, { pos: winden[1] });
    expect(w.l.pendel.offen).toEqual([1]);
    tick(w, { pos: winden[3] });
    expect(w.l.pendel.offen).toEqual([1, 3]);
    w.reset(false);
    expect(w.l.pendel.offen).toEqual([1, 3]);
    w.reset(true);
    expect(w.l.pendel.offen).toEqual([]);
  });
  it('ersetzt nur die kreisförmige Auflage des abgesenkten Leuchters', () => {
    const w = new Oper('licht');
    expect(w.boden(haken)).toBeNull();
    w.l.n = 4;
    w.l.zeit = 3;
    expect(w.boden(haken)?.y).toBeCloseTo(6.1);
    expect(w.boden({ ...haken, z: haken.z + 4 })).toBeNull();
  });
  it('holt von selbst Schwung, egal was der Spieler drückt', () => {
    const versuch = (art: 'halten' | 'wechsel' | 'nichts') => {
      const w = new Oper('licht');
      w.l.n = 5;
      w.l.pendel.omega = 0.58;
      let hoch = 0;
      for (let i = 0; i < 1200; i++) {
        const dir = art === 'nichts' ? 'N' : art === 'wechsel' && w.l.pendel.omega < 0 ? 'L' : 'R';
        const griff = w.tragen(frameWith(i, { dir }));
        expect(griff?.sprung).toBe(false);
        tick(w, { pos: kron(w.l) });
        hoch = Math.max(hoch, w.l.pendel.winkel);
      }
      return hoch;
    };
    for (const art of ['nichts', 'halten', 'wechsel'] as const) expect(versuch(art)).toBeGreaterThan(1.11);
  });
  it('bestraft einen zu frühen Absprung und gibt die normale Fahrt wieder frei', () => {
    const w = new Oper('licht');
    w.l.n = 5;
    const ab = w.tragen(frameWith(0, { released: ['ollie'] }));
    expect(ab?.sprung).toBe(true);
    expect(w.tragen(frameWith(1, {}))).toBeNull();
    expect(tick(w, { state: 'Air', pos: kron(w.l) })).toBe('daneben');
  });
});
