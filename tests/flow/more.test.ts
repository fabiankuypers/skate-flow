/** Stürze, Drehungen, Boneless, Buchstaben und Ziele. */
import { describe, expect, it } from 'vitest';
import { TRAINING } from '../../src/levels/training';
import { LINES, rideLine } from './lines';
import { N, Rider } from './harness';

const v = (x: number, y: number, z: number) => ({ x, y, z });
const flat = (speed = 13) => new Rider(TRAINING).at(v(55, 0, 130), N, speed);

describe('Sturz', () => {
  it('wer mitten im Flip landet, stürzt und verliert die Kombo', () => {
    const r = flat().ollie(0.05).run(0.4);
    r.dir = 'L';
    r.tap('flip', 0.03);
    r.dir = 'N';
    r.run(0.6);
    expect(r.ev('bail').length).toBe(1);
    expect(r.s.combo).toBeNull();
    expect(r.s.run.score).toBe(0);
  });

  it('nach dem Sturz geht es zügig weiter', () => {
    const r = flat().ollie(0.05).run(0.4);
    r.dir = 'L';
    r.tap('flip', 0.03);
    r.dir = 'N';
    expect(r.until((x) => x.k.state === 'Bail', 1)).toBe(true);
    const from = r.log.length;
    expect(r.until((x) => x.dbg.mode === 'ground' && x.k.speed > 6, 4)).toBe(true);
    expect((r.log.length - from) / 120).toBeLessThan(2.5);
  });

  for (const [deg, ok] of [[0, true], [90, false], [180, true]] as const) {
    it(`Landung nach ${deg} Grad Drehung bei hohem Tempo ${ok ? 'gelingt' : 'geht schief'}`, () => {
      const r = flat(18).ollie(0.35).run(0.03);
      expect(r.dbg.mode).toBe('air');
      r.dir = deg ? 'L' : 'N';
      r.until((x) => Math.abs(x.k.airYawDeg) >= deg - 1 || x.dbg.mode !== 'air', 1);
      r.dir = 'N';
      r.until((x) => x.dbg.mode !== 'air', 1.5);
      r.run(0.05);
      expect(r.ev('bail').length).toBe(ok ? 0 : 1);
    });
  }
});

describe('Boneless', () => {
  it('springt mit Hoch, Hoch höher als der volle Ollie', () => {
    const top = (bone: boolean): number => {
      const r = flat().press('ollie').run(0.25);
      if (bone) {
        r.dir = 'U';
        r.run(0.05);
        r.dir = 'N';
        r.run(0.05);
        r.dir = 'U';
        r.run(0.05);
      } else r.run(0.15);
      r.release('ollie').run(0.03);
      r.dir = 'N';
      let y = 0;
      r.run(0.9, (x) => { y = Math.max(y, x.k.pos.y); });
      return y;
    };
    expect(top(true)).toBeGreaterThan(top(false) + 0.2);
  });

  it('zählt auch, wenn man nach Hoch, Hoch lange auflädt', () => {
    const r = flat();
    for (const d of ['U', 'N', 'U', 'N'] as const) {
      r.dir = d;
      r.run(0.06);
    }
    r.press('ollie').run(1.2).release('ollie').run(0.05);
    expect(r.names()).toEqual(['Boneless']);
    expect(r.k.poseVariant).toBe('boneless');
  });

  it('ohne Hoch, Hoch bleibt es ein Ollie', () => {
    const r = flat();
    r.dir = 'U';
    r.press('ollie').run(0.4).release('ollie').run(0.05);
    expect(r.names()).toEqual([]);
  });
});

describe('Boned Ollie', () => {
  it('Leertaste in der Luft streckt das Bein und zählt einmal je Sprung', () => {
    const r = flat().ollie(0.4).run(0.15).press('ollie').run(0.2);
    expect(r.names()).toEqual(['Boned Ollie']);
    expect(r.k.poseVariant).toBe('boned_ollie');
    expect(r.k.posePhase).toBe(1);
    r.release('ollie').run(0.02).tap('ollie').run(1.2);
    expect(r.ev('bail').length).toBe(0);
    expect(r.ev('comboBanked').length).toBe(1);
  });

  it('ein Flip löst ihn ab, und die Landung mit gehaltener Taste gelingt', () => {
    const r = flat().ollie(0.4).run(0.1).press('ollie').run(0.14);
    r.dir = 'L';
    r.tap('flip', 0.03);
    r.dir = 'N';
    expect(r.names()).toEqual(['Boned Ollie', 'Kickflip']);
    expect(r.k.pose).toBe('flip');
    expect(r.until((x) => x.dbg.mode === 'ground', 2)).toBe(true);
    expect(r.ev('bail').length).toBe(0);
  });
});

describe('Arroyo: Ziele', () => {
  it('eine Runde über Marktstufen und Brücke erfüllt ihr Ziel, sobald die Kombo sitzt', () => {
    const r = rideLine(LINES.find((l) => l.name === 'Marktbrücke')!, { mode: 'career' }).rider;
    r.dir = 'N';
    for (const b of ['ollie', 'grind', 'grab', 'flip'] as const) r.release(b);
    r.press('ollie').run(0.1).release('ollie').run(2);
    expect(r.s.run.goalsCompleted).toContain('A-Z09');
  });
});
