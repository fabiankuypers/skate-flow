import { describe, expect, it } from 'vitest';
import { ARROYO } from '../../src/levels/arroyo';
import { TRAINING } from '../../src/levels/training';
import { LIP_BY_DIR, LIP_FOLGE, trickName } from '../../src/data/tricks';
import type { Button, Dir8 } from '../../src/core/types';
import { N, Rider } from './harness';

const v = (x: number, y: number, z: number) => ({ x, y, z });
/** Aus der Trainingsrampe senkrecht hoch. */
const vert = () => {
  const r = new Rider(TRAINING).at(v(25, 0, 25), N, 15).press('ollie');
  r.until((x) => x.k.pos.y > 2.5, 3);
  r.release('ollie');
  expect(r.until((x) => x.dbg.vert, 1)).toBe(true);
  return r;
};
const zweimal = (r: Rider, d: Dir8, s = 0.05): Rider => {
  for (let i = 0; i < 2; i++) {
    r.dir = d;
    r.run(s);
    if (i === 0) {
      r.dir = 'N';
      r.run(s);
    }
  }
  return r;
};

describe('Salto mit Grab', () => {
  it.each([['U', 'Frontflip', 'Nosegrab'], ['D', 'Backflip', 'Tailgrab'], ['L', 'FS Roll', 'Melon'], ['R', 'BS Roll', 'Indy']] as const)('zweimal %s und Grab: %s mit %s', (d, salto, griff) => {
    const r = zweimal(vert(), d).press('grab');
    r.run(0.05);
    expect(r.names()).toEqual(expect.arrayContaining([salto, griff]));
    expect(r.k.salto?.id).toBeTruthy();
    r.dir = 'N';
    r.run(0.55).release('grab');
    expect(r.k.salto ?? null).toBeNull();
    r.until((x) => x.dbg.mode === 'ground', 3);
    expect(r.ev('bail').length).toBe(0);
  });

  it('geht auch, während der Griff schon gehalten wird', () => {
    const r = vert();
    r.dir = 'R';
    r.press('grab').run(0.12);
    r.dir = 'N';
    r.run(0.04);
    zweimal(r, 'D').run(0.03);
    expect(r.names()).toEqual(expect.arrayContaining(['Indy', 'Backflip']));
  });

  it('einmal drücken gibt nur den Grab', () => {
    const r = vert();
    r.dir = 'U';
    r.press('grab').run(0.3);
    expect(r.names()).toContain('Nosegrab');
    expect(r.names()).not.toContain('Frontflip');
  });

  it('wer kopfüber landet, stürzt', () => {
    const r = vert();
    r.until((x) => x.k.vel.y < -3, 3);
    zweimal(r, 'U', 0.034).press('grab').run(0.03);
    expect(r.names()).toContain('Frontflip');
    r.dir = 'N';
    r.run(1);
    expect(r.ev('bail').length).toBe(1);
  });
});

describe('Fliptricks mit mehrfachem Druck', () => {
  it('drei schnelle Drücke machen den Kickflip dreifach', () => {
    const r = vert();
    r.dir = 'L';
    for (let i = 0; i < 3; i++) r.tap('flip', 0.03).run(0.04);
    expect(r.names().at(-1)).toBe('Triple Kickflip');
    expect(r.names().length).toBe(1);
  });

  it('zweimal dieselbe Richtung und Flip gibt einen eigenen Trick', () => {
    for (const [d, name] of [['U', 'Sal Flip'], ['D', 'Ollie North']] as const) expect(zweimal(vert(), d).tap('flip', 0.03).names().at(-1)).toBe(name);
  });
});

describe('Von Rampe zu Rampe', () => {
  /** Hoch an der mittleren Rampe der Südreihe von Arroyo, schräg auf eine Nachbarrampe zu. */
  const los = (x: number, quer: number, tempo = 19) => {
    const l = Math.hypot(quer, 1), r = new Rider(ARROYO).at(v(x, 12.5, 122), { x: quer / l, y: 0, z: 1 / l }, tempo).press('ollie');
    r.until((k) => k.k.pos.y > 14.7, 3);
    r.release('ollie');
    expect(r.until((k) => k.dbg.vert, 1), 'kommt hoch').toBe(true);
    return r;
  };
  it.each([['rechts', 48, 40, 0.45, 79], ['links', 42, 50, -0.45, 11]] as const)('fliegt %s über die Lücke in die nächste Rampe', (_n, amEnde, mitte, quer, kante) => {
    for (const taste of [false, true]) {
      // Über das Ende der Kante hinaus geht es von allein, aus der Mitte der Rampe mit Ausrichten.
      const r = los(taste ? mitte : amEnde, quer);
      if (taste) r.press('revert').run(0.05).release('revert');
      r.until((k) => k.dbg.mode === 'ground', 5);
      const p = r.k.pos;
      expect(quer > 0 ? p.x : -p.x, taste ? 'mit Taste' : 'von allein').toBeGreaterThan(quer > 0 ? kante : -kante);
      expect(r.names()).toContain('Ramp Transfer');
      r.run(0.5);
      expect(r.ev('bail').length).toBe(0);
      expect(r.k.vel.z).toBeLessThan(-4);
    }
  });

  it('gerade hoch landet er weiter in der eigenen Rampe', () => {
    const r = los(45, 0);
    r.until((k) => k.dbg.mode === 'ground', 5);
    expect(Math.abs(r.k.pos.x - 45)).toBeLessThan(1);
    expect(r.names()).not.toContain('Ramp Transfer');
  });
});

describe('Transfer zu Fuß', () => {
  it('nach dem Doppelsprung führt Ausrichten sofort aufs Brett und in die Rampe', () => {
    for (const taste of ['revert', 'nollie'] as const) {
      const r = new Rider(TRAINING).at(v(66, 3, 78), N, 4);
      r.tap('walk');
      r.dir = 'U';
      r.until((k) => k.k.pos.z < 69, 4);
      r.press('ollie').run(0.2).release('ollie').run(0.03).press('ollie').run(0.1).release('ollie');
      r.press(taste).run(0.1).release(taste);
      r.dir = 'N';
      expect(r.k.state, taste).toBe('Air');
      expect(r.names()).toEqual(expect.arrayContaining([expect.stringMatching(/Tuck$/), 'Acid Drop']));
      r.until((k) => k.dbg.mode === 'ground', 3);
      r.run(0.3);
      expect(r.ev('bail').length).toBe(0);
      expect(r.k.speed).toBeGreaterThan(5);
    }
  });

  it('ohne Rampe in der Nähe bleibt er zu Fuß', () => {
    const r = new Rider(TRAINING).at(v(55, 0, 130), N, 0);
    r.tap('walk').press('ollie').run(0.2).press('revert').run(0.1);
    expect(r.k.state).toMatch(/^Walk/);
  });
});

describe('Liptricks', () => {
  const hoch = (d: Dir8 | 'N') => {
    // Wie im Spiel: Taste und Richtung auf dem Weg nach oben, kurz vor der Kante.
    const r = new Rider(TRAINING).at(v(25, 0, 25), N, 13);
    r.until((x) => x.k.pos.y > 2, 3);
    r.dir = d;
    r.press('grind');
    expect(r.until((x) => x.k.state === 'Lip', 2), `Liptrick mit ${d}`).toBe(true);
    r.release('grind');
    r.dir = 'N';
    return r.run(0.25);
  };
  it('die Richtung beim Ansetzen bestimmt den Trick', () => {
    for (const d of ['N', 'U', 'D', 'L', 'R', 'UL', 'UR', 'DL', 'DR'] as const) {
      const r = hoch(d);
      expect(r.names().at(-1)).toBe(trickName(LIP_BY_DIR[d]));
      expect(r.k.poseVariant).toBe(LIP_BY_DIR[d]);
    }
  });
  it('auch wenn der Schwung knapp nicht bis zur Kante reicht', () => {
    const r = new Rider(ARROYO).at(v(38, 12.5, 127), { x: 0, y: 0, z: 1 }, 13);
    r.until((x) => x.k.pos.y > 14.5, 3);
    r.press('grind');
    expect(r.until((x) => x.k.state === 'Lip', 1)).toBe(true);
    expect(r.run(0.3).k.pos.y).toBeCloseTo(15.5, 1);
  });

  it('zweimal dieselbe Taste wechselt, dieselbe Folge wechselt noch einmal', () => {
    for (const b of ['grab', 'grind', 'flip'] as const satisfies readonly Button[]) {
      const r = hoch('R'), [a, z] = LIP_FOLGE[b][b];
      r.tap(b, 0.04).run(0.05).tap(b, 0.04);
      expect(r.k.poseVariant, b).toBe(a);
      r.run(0.3).tap(b, 0.04).run(0.05).tap(b, 0.04);
      expect(r.k.poseVariant, `${b} noch einmal`).toBe(z);
      expect(r.k.state).toBe('Lip');
    }
  });
  it('Richtung und Grind wechselt im Trick sofort', () => {
    const r = hoch('N');
    r.dir = 'DL';
    r.tap('grind', 0.04);
    expect(r.k.poseVariant).toBe('gymnast_plant');
    r.run(0.3);
    r.dir = 'UR';
    r.tap('grind', 0.04);
    expect(r.k.poseVariant).toBe('switcheroo');
  });
  it('aus jedem Liptrick kommt er ohne Sturz wieder in die Rampe', () => {
    for (const d of ['N', 'D', 'L', 'UR'] as const) {
      const r = hoch(d);
      r.ollie(0.1);
      r.until((x) => x.dbg.mode === 'ground', 3);
      r.run(0.5);
      expect(r.ev('bail').length, d).toBe(0);
      expect(r.k.pos.z).toBeGreaterThan(4);
    }
  });
});
