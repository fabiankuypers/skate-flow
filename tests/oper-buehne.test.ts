import { holeGrund } from '../src/story/spielarten/baukasten';
import { describe, it, expect } from 'vitest';
import { neutralFrame, restSnapshot } from '../src/core/mock';
import type { SkaterSnapshot, Vec3 } from '../src/core/types';
import { Oper } from '../src/story/spielarten/oper/regel';
import { daten } from '../src/story/spielarten/oper/partitur';
import { melodie, tasteX, vorgabe } from '../src/story/spielarten/oper/klavier';
import { schlaefer } from '../src/story/spielarten/oper/ruhe';
import { sternOrt } from '../src/story/spielarten/oper/buehne';
import { cassOrt, rutsche, tore } from '../src/story/spielarten/oper/cass';
import { TUNING as T } from '../src/core/tuning';
const basis = restSnapshot('oper');
function tick(w: Oper, pos: Vec3, k: Partial<SkaterSnapshot> = {}, zeit = w.l.zeit + 1 / 120) {
  return w.schritt({
    zeit,
    dt: 1 / 120,
    fang: 1,
    events: [],
    bild: { ...basis, skater: { ...basis.skater, state: 'Grounded', pos, ...k } },
  });
}
describe('Die Karte trägt das Kapitel', () => {
  it('gibt auch bei hohem Tempo weder Richtung noch Geschwindigkeit vor', () => {
    for (const [, art] of daten) {
      const w = new Oper(art);
      for (const pos of [
        { x: 84, y: 2, z: 190 },
        { x: 112, y: 2.4, z: 68 },
        { x: 43, y: 10, z: 105 },
      ]) {
        const dir = { x: -0.6, y: 0, z: 0.8 };
        const { dir: neu, tempo } = w.zug(pos, dir, 18, neutralFrame(1));
        expect(neu).toEqual(dir);
        // Tasten und Bühne sind klein, dort rollt das Brett langsamer.
        if (art !== 'piano' && art !== 'szene') expect(tempo).toBe(18);
        expect(w.boden(pos)).toBeNull();
        expect(w.schienen).toBeUndefined();
      }
    }
  });
  it('spielt die ganze Phrase vor, verzeiht zwei falsche Töne und überhört Sprünge', () => {
    const w = new Oper('piano'),
      taste = (i: number) => ({ x: tasteX(i), y: 2, z: 190 });
    tick(w, taste(4), {}, 0.14);
    expect(vorgabe(w.l)).toBe(melodie[0]);
    expect(w.l.n).toBe(0);
    tick(w, taste(4), { state: 'Air' }, 2);
    expect(w.l.n).toBe(0);
    // Auf der Taste stand er schon beim Zuhören, sie zählt erst nach dem Verlassen.
    expect(tick(w, taste(4))).toBe('weiter');
    expect(w.l.piano.falsch).toBe(0);
    for (const [i, soll] of [[5, 'weiter'], [4, 'weiter'], [5, 'daneben']] as const) expect(tick(w, taste(i))).toBe(soll);
    w.reset(true);
    for (const i of melodie.slice(0, 3)) expect(tick(w, taste(i), {}, w.l.zeit + 0.13 + 3 * T.OP_TASTE)).toBe('weiter');
    expect(w.l.n).toBe(3);
    w.l.n = 7;
    w.reset(false);
    expect(w.l.n).toBe(3);
    expect(vorgabe(w.l)).toBe(-2);
  });
  it('weckt Gäste einzeln und zählt denselben Gast nie zweimal', () => {
    const w = new Oper('leise'),
      p = schlaefer[0];
    tick(w, p);
    tick(w, p);
    expect(w.l.ruhe.wach).toEqual([0]);
    const q = { ...p, x: p.x + 4 };
    tick(w, q, { speed: 14 }, 6);
    expect(w.l.laut).toBeLessThan(0.1);
    tick(w, q, { speed: 14 }, 8);
    expect(w.l.laut).toBeGreaterThan(0.6);
    expect(w.l.ruhe.wach.filter((i) => i === 0)).toHaveLength(1);
  });
  it('endet mit dem Sprung ins große Becken, ohne dass der Takt zählt', () => {
    const w = new Oper('leise'),
      pos = { x: 119, y: 6.5, z: 31 };
    expect(tick(w, { x: 112, y: 5, z: 48 }, {}, 12.32)).toBe('weiter');
    expect(tick(w, pos, { state: 'Air' }, 12.51)).toBe('ziel');
  });
  it('zählt auf der großen Bühne nur den Sprung durch den Stern', () => {
    const w = new Oper('szene');
    w.l.zeit = 1;
    const stern = sternOrt(w.l);
    tick(w, { ...stern, y: 5 }, {}, 1);
    expect(w.l.n).toBe(0);
    w.l.pop = 1;
    tick(w, { ...sternOrt(w.l), y: 6.5 }, { state: 'Air' }, 1.1);
    expect(w.l.n).toBe(1);
  });
  it('lässt das Programm auch fern der Startposition abschließen', () => {
    const w = new Oper('probe');
    w.l.punkte = T.OP_PROBE + 1;
    expect(tick(w, { x: 185, y: 10, z: 78 }, {}, T.OP_RUNDE)).toBe('ziel');
  });
  it('zählt am Graben jede Rampe, auch nach einem verpassten Flip und vom Speicherpunkt aus', () => {
    const w = new Oper('finale');
    w.l.punkte = T.OP_MAESTRO + 1;
    expect(tick(w, w.start.pos, {}, T.OP_SOLO)).toBe('wechsel');
    for (const flip of ['kickflip', 'heelflip', 'kickflip', 'grab', 'grab', 'grab']) {
      const p = { x: 112, y: 5, z: 68 + w.l.dirigent.seite * 9 };
      w.l.aktion = w.l.zeit;
      w.l.flip = flip;
      tick(w, p, { state: 'Air' });
      tick(w, { x: 112, y: 2.4, z: 68 });
    }
    expect(w.l.n).toBe(6);
    w.reset(false);
    expect(w.l.n).toBe(3);
    expect(w.l.rolle).toBe('takt');
    const rampe = (seite: number, flip: boolean) => {
      w.l.aktion = flip ? w.l.zeit : -10;
      tick(w, { x: 112, y: 5, z: 68 + seite * 9 }, { state: 'Air' });
      return tick(w, { x: 112, y: 2.4, z: 68 });
    };
    // Vom Speicherpunkt aus zählt schon die erste Rampe, nach einem Fehler die gegenüber.
    w.l.aktion = -10;
    rampe(-1, true);
    expect(w.l.n).toBe(4);
    rampe(1, false);
    rampe(-1, false);
    rampe(1, true);
    expect(w.l.n).toBe(5);
    rampe(-1, false);
    rampe(1, false);
    expect(rampe(-1, false)).toBe('daneben');
    expect(holeGrund()).toContain('Dreimal ohne Flip');
  });
  it('erkennt die Abkürzung nur oben auf der Rutsche und nach dem Dach', () => {
    const w = new Oper('cass');
    tick(w, rutsche);
    expect(w.l.weg).toBe(false);
    for (const tor of tore.slice(0, 4)) tick(w, tor);
    tick(w, { ...rutsche, y: 5 });
    expect(w.l.n).toBe(4);
    tick(w, rutsche);
    expect(w.l.weg).toBe(true);
    expect(w.ziel).toEqual(tore[7]);
  });
  it('wartet mit Cass auch auf verirrte Spieler und beendet das Rennen ehrlich', () => {
    const w = new Oper('cass'),
      p = w.start.pos;
    w.l.cass = 26;
    tick(w, p, {}, 27);
    expect(w.l.warte).toBeGreaterThan(0);
    expect(cassOrt(w.l.cass).z).toBe(218);
    expect(tick(w, p, {}, T.OP_CASS)).toBe('ziel');
  });
});
