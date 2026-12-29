import { describe, expect, it } from 'vitest';
import { loadLevelDef } from '../../src/levels/registry';
import { TRAINING } from '../../src/levels/training';
import { E, N, Rider } from './harness';

const v = (x: number, y: number, z: number) => ({ x, y, z });
const ride = (seed = 1) => new Rider(TRAINING, seed);

describe('Boden', () => {
  it('schiebt von allein an bis 11,3, geduckt bis 15,3 m/s', () => {
    const r = ride().at(v(55, 0, 130), N, 0);
    r.run(2.5);
    expect(r.k.speed).toBeGreaterThan(10.9);
    expect(r.k.speed).toBeLessThan(11.4);
    r.press('ollie').run(1);
    expect(r.k.speed).toBeGreaterThan(15);
    expect(r.k.speed).toBeLessThan(15.4);
  });

  it('lenkt mit 103 Grad je Sekunde ohne Tempoverlust', () => {
    const r = ride().at(v(60, 0, 125), N, 11);
    r.dir = 'R';
    const yaw0 = Math.atan2(r.k.vel.x, -r.k.vel.z);
    r.run(0.5);
    const yaw = Math.atan2(r.k.vel.x, -r.k.vel.z);
    expect(((yaw - yaw0) * 180) / Math.PI).toBeCloseTo(51.5, 0);
    expect(r.k.speed).toBeGreaterThan(10.8);
  });

  it('bremst mit Runter bis zum Stand', () => {
    const r = ride().at(v(55, 0, 130), N, 11);
    r.dir = 'D';
    r.run(0.7);
    expect(r.k.speed).toBe(0);
  });
});

describe('Ollie', () => {
  const apex = (charge: number) => {
    const r = ride().at(v(55, 0, 130), N, 11);
    r.ollie(charge);
    let top = 0;
    let air = 0;
    r.run(1, (q) => {
      top = Math.max(top, q.k.pos.y);
      if (q.k.state === 'Air') air++;
    });
    return { top, air: air / 120 };
  };
  it('Tipp etwa 1,15 m, voll etwa 1,76 m', () => {
    expect(apex(0.01).top).toBeGreaterThan(1.1);
    expect(apex(0.01).top).toBeLessThan(1.25);
    expect(apex(0.25).top).toBeGreaterThan(1.68);
    expect(apex(0.25).top).toBeLessThan(1.82);
    expect(apex(0.25).air).toBeGreaterThan(0.6);
    expect(apex(0.25).air).toBeLessThan(0.68);
  });
  it('ohne Richtung kein Flip, kurz nach der Taste gilt sie noch', () => {
    const r = ride().at(v(55, 0, 130), N, 11);
    r.ollie(0.2).run(0.05).tap('flip').run(0.8);
    expect(r.ev('trickStart').length).toBe(0);
    r.ollie(0.2).run(0.05).tap('flip', 0.05);
    r.dir = 'R';
    r.run(0.03);
    expect(r.ev('trickStart')).toMatchObject([{ trickId: 'heelflip' }]);
  });
  it('am Boden macht die Flip-Taste nichts', () => {
    const r = ride().at(v(55, 0, 130), N, 11);
    r.dir = 'L';
    r.tap('flip').run(0.3);
    expect(r.ev('trickStart').length).toBe(0);
  });
  it('Flip gelandet zählt und bankt', () => {
    const r = ride().at(v(55, 0, 130), N, 11);
    r.ollie(0.2);
    r.dir = 'L';
    r.tap('flip');
    r.dir = 'N';
    r.run(1);
    expect(r.ev('comboBanked').length).toBe(1);
    expect(r.ev('bail').length).toBe(0);
  });
});

describe('Rail', () => {
  it('fängt nur mit gehaltener Taste, und nur in der Luft', () => {
    const r = ride().at(v(30, 0, 122), N, 12);
    r.run(0.25).ollie(0.1);
    r.run(0.8);
    expect(r.ev('grindStart').length).toBe(0);
    const q = ride().at(v(30.5, 0, 122), N, 12);
    q.run(0.15).ollie(0.2);
    q.press('grind');
    expect(q.until((x) => x.k.state === 'Grind', 1)).toBe(true);
    expect(q.k.speed).toBeGreaterThan(14.5);
  });

  it('Rail zu Rail in einer Kombo über 8 m', () => {
    const r = ride().at(v(30, 0, 122), N, 13);
    r.run(0.1).ollie(0.2);
    r.press('grind');
    expect(r.until((x) => x.k.state === 'Grind', 1)).toBe(true);
    r.release('grind').press('ollie');
    r.until((x) => x.k.pos.z < 100.6, 2);
    r.release('ollie').run(0.1).press('grind');
    expect(r.until((x) => x.k.grind?.railId === 'T-R2', 1)).toBe(true);
    r.release('grind');
    expect(r.names()).toContain('RAIL TO RAIL');
  });
});

describe('Vert', () => {
  it('fliegt in der Ebene hoch und landet in derselben Rampe', () => {
    // Geduckt halten bringt den Schwung, Loslassen an der Lippe die Höhe.
    const r = ride().at(v(25, 0, 25), N, 15).press('ollie');
    r.until((x) => x.k.pos.y > 2.5, 3);
    r.release('ollie');
    expect(r.until((x) => x.dbg.vert, 1)).toBe(true);
    let top = 0;
    let off = 0;
    r.until((x) => {
      top = Math.max(top, x.k.pos.y);
      if (x.dbg.vert) off = Math.max(off, Math.abs(x.k.pos.z - 4.08));
      return x.dbg.mode === 'ground';
    }, 3);
    expect(top).toBeGreaterThan(5);
    expect(off).toBeLessThan(0.25);
    expect(r.ev('bail').length).toBe(0);
    expect(r.dbg.surfaceId).toBe('T-NORTH');
    r.run(0.4);
    expect(r.k.vel.z).toBeGreaterThan(8);
  });

  it('Revert und Manual halten die Kombo', () => {
    const r = ride().at(v(25, 0, 25), N, 15).press('ollie');
    r.until((x) => x.k.pos.y > 2.5, 3);
    r.release('ollie').until((x) => x.dbg.vert, 3);
    r.dir = 'R';
    r.press('grab').run(0.1);
    r.dir = 'N';
    r.run(0.3).release('grab');
    r.until((x) => x.dbg.mode === 'ground', 3);
    r.tap('revert', 0.03);
    expect(r.names().at(-1)).toBe('Revert');
    r.dir = 'U';
    r.run(0.06);
    r.dir = 'D';
    r.run(0.06);
    r.dir = 'N';
    expect(r.k.state).toBe('Manual');
    expect(r.names().length).toBe(3);
  });

  it('Spine Transfer landet auf der anderen Seite und behält Tempo', () => {
    const r = ride().at(v(30, 0, 62), N, 15).press('ollie');
    r.until((x) => x.k.pos.y > 2.5, 3);
    r.release('ollie').until((x) => x.dbg.vert, 3);
    r.press('revert').run(0.05).release('revert');
    expect(r.dbg.transfer).toBe(true);
    r.until((x) => x.dbg.mode === 'ground', 3);
    expect(r.ev('bail').length).toBe(0);
    expect(r.names()).toContain('Spine Transfer');
    r.run(0.5);
    expect(r.k.vel.z).toBeLessThan(-8);
    expect(r.ev('revert').length).toBe(0);
  });

  it('Acid Drop aus der Höhe in die Rampe', () => {
    const r = ride().at(v(66, 3, 85), N, 12);
    r.until((x) => x.k.pos.z < 67.5, 3);
    r.ollie(0.02);
    r.press('revert').run(0.05).release('revert');
    expect(r.names()).toContain('Acid Drop');
    r.until((x) => x.dbg.mode === 'ground', 3);
    expect(r.ev('bail').length).toBe(0);
    r.run(0.3);
    expect(r.k.speed).toBeGreaterThan(11);
  });
});

describe('Wand', () => {
  it('Wallride bei flachem Winkel, Wallplant frontal', () => {
    const r = ride().at(v(38, 0, 105), { x: 0.5, y: 0, z: -0.87 }, 13);
    r.run(0.55).ollie(0.1);
    r.press('grind');
    expect(r.until((x) => x.k.state === 'Wallride', 1.5)).toBe(true);
    r.release('grind').ollie(0.1).run(0.02);
    expect(r.k.state).toBe('Air');
    const q = ride().at(v(38, 0, 85), E, 11);
    q.run(0.02).ollie(0.1);
    q.run(0.12);
    q.press('ollie');
    expect(q.until((x) => x.k.state === 'Wallplant', 1)).toBe(true);
    q.release('ollie').run(0.4);
    expect(q.k.vel.x).toBeLessThan(-4);
  });
});

describe('Wallride direkt an der Wand', () => {
  // Gerade Wand bei x = 44. Winkel positiv = zur Wand hin.
  const neben = (abstand: number, grad: number, tempo: number) => ride().at(v(44 - abstand, 0, 100), { x: Math.sin((grad * Math.PI) / 180), y: 0, z: -Math.cos((grad * Math.PI) / 180) }, tempo);
  for (const abstand of [0.32, 0.6]) for (const grad of [0, 30]) for (const tempo of [0, 7, 16]) {
    it(`greift sofort: ${abstand} m daneben, ${grad} Grad, ${tempo} m/s`, () => {
      const r = neben(abstand, grad, tempo);
      r.run(0.05).ollie(0.15).run(0.25);
      expect(r.k.state).toBe('Air');
      r.press('grind');
      expect(r.until((x) => x.k.state === 'Wallride', 0.05)).toBe(true);
      expect(r.k.speed).toBeGreaterThan(3);
    });
  }
  it('greift nicht ohne Grind-Taste und nicht nach dem Wegfahren', () => {
    const a = neben(0.4, 0, 9);
    a.run(0.05).ollie(0.15);
    expect(a.until((x) => x.k.state === 'Wallride', 0.8)).toBe(false);
    const b = neben(0.6, -45, 9);
    b.run(0.02).press('grind').ollie(0.05);
    expect(b.until((x) => x.k.state === 'Wallride', 0.3)).toBe(false);
  });
  // Ohne Sprung und ohne Richtung: rollen, Grind drücken, fertig.
  for (const abstand of [0.32, 0.7, 1.2]) for (const grad of [0, 25]) for (const tempo of [3, 9, 16]) for (const geduckt of [false, true]) {
    it(`vom Boden: ${abstand} m daneben, ${grad} Grad, ${tempo} m/s${geduckt ? ', geduckt' : ''}`, () => {
      const r = neben(abstand, grad, tempo);
      if (geduckt) r.press('ollie');
      r.run(0.05).press('grind').run(0.02);
      expect(r.k.state).toBe('Wallride');
      let hoch = 0;
      r.run(1.5, (x) => { hoch = Math.max(hoch, x.k.pos.y); });
      expect(hoch).toBeGreaterThan(1);
      expect(r.ev('bail')).toHaveLength(0);
      // Ein Druck, ein Wallride: gehalten geht es nach der Landung nicht von allein wieder hoch.
      expect(r.log.filter((x, i) => x.skater.state === 'Wallride' && r.log[i - 1]?.skater.state !== 'Wallride')).toHaveLength(1);
    });
  }
  it('vom Boden: zweiter Druck gibt den zweiten Wallride, Springen löst ihn von der Wand', () => {
    const r = neben(0.5, 0, 9);
    r.run(0.05).tap('grind').run(1.4);
    expect(r.k.state).not.toBe('Wallride');
    r.tap('grind');
    expect(r.k.state).toBe('Wallride');
    r.run(0.15).ollie(0.05).run(0.02);
    expect(r.k.state).toBe('Air');
    r.run(1.2);
    expect(r.ev('bail')).toHaveLength(0);
  });
  it('an der Wand springt schon der Druck, sofort und spürbar hoch, auch mit gehaltenen Tasten', () => {
    const r = neben(0.5, 0, 9);
    r.run(0.05).press('grind').run(0.2);
    expect(r.k.state).toBe('Wallride');
    const vorher = r.k.pos.y;
    r.press('ollie').run(0.025);
    expect(r.k.state).toBe('Air');
    let hoch = 0;
    r.run(0.3, (x) => { hoch = Math.max(hoch, x.k.pos.y - vorher); });
    expect(hoch).toBeGreaterThan(0.4);
    // Der Druck gehört dem Absprung, er streckt nicht nebenbei das Bein.
    expect(r.k.poseVariant).not.toBe('boned_ollie');
    r.release('ollie').release('grind').run(1);
    expect(r.ev('bail')).toHaveLength(0);
    expect(r.log.filter((x, i) => x.skater.state === 'Wallride' && r.log[i - 1]?.skater.state !== 'Wallride')).toHaveLength(1);
  });
  it('vom Boden: nicht beim Wegfahren, nicht zu weit weg, nicht ohne Taste', () => {
    for (const [abstand, grad, taste] of [[0.6, -40, true], [2, 0, true], [0.4, 0, false]] as const) {
      const r = neben(abstand, grad, 9);
      r.run(0.05);
      if (taste) r.press('grind');
      expect(r.until((x) => x.k.state === 'Wallride', 0.5)).toBe(false);
    }
  });
  it('vom Boden: endet die Wand kurz über dem Boden, steht er trotzdem', async () => {
    const def = await loadLevelDef('arroyo');
    for (let x = 81; x < 88; x += 0.5) {
      const r = new Rider(def).at(v(x, 3, 99), E, 9);
      r.run(0.05).press('grind').run(0.02).release('grind').run(1.2);
      expect(r.ev('bail')).toHaveLength(0);
    }
  });
  for (const dir of ['N', 'U'] as const) it(`landet nach dem Absprung aufrecht (${dir})`, () => {
    const r = neben(0.5, 0, 6);
    r.press('grind').ollie(0.15).until((x) => x.k.state === 'Wallride', 0.5);
    r.release('grind').run(0.2);
    r.dir = dir;
    r.ollie(0.05).run(1.5);
    expect(r.ev('bail')).toHaveLength(0);
  });
});

describe('Determinismus', () => {
  it('gleiche Eingaben, gleicher Lauf', () => {
    const go = () => {
      const r = ride(7).at(v(30, 0, 122), N, 13);
      r.run(0.1).ollie(0.2).press('grind').run(1).release('grind');
      r.dir = 'L';
      r.run(1);
      return JSON.stringify(r.s);
    };
    expect(go()).toBe(go());
  });
});
