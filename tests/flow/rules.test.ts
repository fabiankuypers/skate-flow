/** Regeln aus dem Review von Meilenstein 1: Eingabe, Kombo, Lippen, Wand, Transfer. */
import { describe, expect, it } from 'vitest';
import { Balance } from '../../src/flow/balance';
import { setMeter } from '../../src/flow/world';
import type { SimEvent } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { TUNING as T } from '../../src/core/tuning';
import { FLAT_FLIP, POST_DOPPELT, TRICKS } from '../../src/data/tricks';
import { ARROYO } from '../../src/levels/arroyo';
import { TRAINING } from '../../src/levels/training';
import { E, N, Rider } from './harness';

const v = (x: number, y: number, z: number) => ({ x, y, z });
const ride = (seed = 1) => new Rider(TRAINING, seed);

/** Flip springen und landen; danach steht die Kombo im Landefenster. */
const flipLand = () => {
  const r = ride().at(v(55, 0, 130), N, 13);
  r.press('ollie').run(0.2).release('ollie').run(0.03);
  r.dir = 'L';
  r.tap('flip');
  r.dir = 'N';
  return r;
};

describe('Kombo', () => {
  for (const ms of [25, 50, 90]) {
    it(`Sprung ${ms} ms nach der Landung trägt die Kombo nicht weiter`, () => {
      const r = flipLand();
      r.press('ollie');
      r.until((x) => x.dbg.mode === 'ground', 2);
      r.run(ms / 1000).release('ollie').run(0.05);
      expect(r.dbg.mode).toBe('air');
      expect(r.ev('comboBanked').length).toBe(1);
      expect(r.s.combo).toBeNull();
    });
  }

  it('Sprung 150 ms nach dem Revert ohne Manual trägt sie auch nicht weiter', () => {
    const r = ride().at(v(25, 0, 25), N, 15).press('ollie');
    r.until((x) => x.k.pos.y > 2.5, 3);
    r.release('ollie').until((x) => x.dbg.vert, 3);
    r.dir = 'R';
    r.press('grab').run(0.1);
    r.dir = 'N';
    r.run(0.3).release('grab');
    r.press('ollie').until((x) => x.dbg.mode === 'ground', 3);
    r.tap('revert', 0.03);
    expect(r.names().at(-1)).toBe('Revert');
    r.run(0.15).release('ollie').run(0.03);
    expect(r.ev('comboBanked').length).toBe(1);
  });

  it('fünf Sekunden Balancieren mit Hoch und Runter bringen keinen Multiplikator', () => {
    const r = ride().at(v(55, 0, 130), N, 13);
    r.press('ollie').run(0.05);
    r.dir = 'U';
    r.run(0.06);
    r.dir = 'D';
    r.run(0.06);
    expect(r.k.state).toBe('Manual');
    let n = 0;
    r.run(5, (x) => {
      const needle = x.s.balance?.needle ?? 0;
      n += 1;
      // Schnelles Gegenhalten im Wechsel, im Mittel auf der richtigen Seite.
      x.dir = needle > 0.05 ? (n % 16 < 12 ? 'U' : 'D') : needle < -0.05 ? (n % 16 < 12 ? 'D' : 'U') : n % 16 < 8 ? 'U' : 'D';
    });
    expect(r.ev('manualStart').length).toBe(1);
  });

  it('Flip-Taste wechselt den Manual, aber nicht im Dauerfeuer', () => {
    const r = ride().at(v(55, 0, 130), N, 13);
    r.dir = 'U';
    r.run(0.06);
    r.dir = 'D';
    r.run(0.06);
    r.dir = 'N';
    r.run(0.1).tap('flip', 0.03);
    expect(r.names().length).toBe(1);
    r.run(0.3).tap('flip', 0.03);
    expect(r.names().length).toBe(2);
  });
});

describe('Balance', () => {
  it('Strafe für den Neustart klingt je Art in ihrer eigenen Zeit ab', () => {
    const left = (kind: 'manual' | 'grind' | 'lip', frames: number): number => {
      const b = new Balance(createRng(3));
      b.start(kind, 1);
      const m = (b as unknown as { mem: Record<string, { cheese: number }> }).mem[kind]!;
      for (let i = 0; i < frames; i++) b.frame(0);
      return m.cheese;
    };
    expect(left('manual', 101)).toBe(0);
    expect(left('manual', 50)).toBeGreaterThan(300);
    expect(left('grind', 31)).toBe(0);
    expect(left('grind', 15)).toBeGreaterThan(1000);
    expect(left('lip', 181)).toBe(0);
    expect(left('lip', 90)).toBeGreaterThan(900);
  });
});

describe('Schief gelandet', () => {
  const quer = (deg: number) => {
    const r = ride().at(v(55, 0, 130), N, 11);
    r.ollie(0.25).run(0.03);
    r.dir = 'L';
    r.until((x) => x.k.airYawDeg >= deg || x.dbg.mode === 'ground', 1);
    r.dir = 'N';
    r.run(0.8);
    return r.ev('bail').length;
  };
  it('quer aufgekommen endet im Sturz, fast gerade nicht', () => {
    expect(quer(90)).toBe(1);
    expect(quer(60)).toBe(1);
    expect(quer(20)).toBe(0);
    expect(quer(170)).toBe(0);
  });
});

describe('Lippe', () => {
  /** Gerade hoch, Taste gehalten: Lip Trick an der Kante. */
  const stall = () => {
    const r = ride().at(v(25, 0, 25), N, 15).press('ollie');
    r.until((x) => x.k.pos.y > 2.5, 3);
    r.release('ollie').press('grind').run(0.03);
    r.until((x) => x.dbg.mode === 'lip' || x.dbg.mode === 'ground', 3);
    return r;
  };
  it('steht und lässt sich seitlich mit Schwung verlassen', () => {
    const r = stall();
    expect(r.dbg.mode).toBe('lip');
    r.release('grind').press('ollie').run(0.2);
    r.dir = 'R';
    r.release('ollie').run(0.02);
    expect(r.dbg.mode).toBe('air');
    expect(Math.abs(r.k.vel.x)).toBeGreaterThan(4.8);
    r.dir = 'N';
    r.until((x) => x.dbg.mode === 'ground', 3);
    expect(r.ev('bail').length).toBe(0);
  });

  it('Vert-Ebene endet kurz hinter dem Rampenende', () => {
    // Nischenrampe in Arroyo ist nur 7 m breit und endet an der Brücke.
    const r = new Rider(ARROYO).at(v(20, 0, 25), { x: 0.75, y: 0, z: -0.66 }, 15).press('ollie');
    r.until((x) => x.k.pos.y > 2.4, 3);
    r.release('ollie');
    r.until((x) => x.dbg.vert, 1);
    r.run(3, (x) => {
      if (x.dbg.vert) expect(x.k.pos.x).toBeLessThan(41);
    });
  });
});

describe('Rail', () => {
  it('macht aus Fallhöhe nur zum Teil Vorwärtstempo', () => {
    const enter = (h: number): number => {
      const r = ride().at(v(30, h, 110 + 10 * Math.sqrt((2 * (h - 0.6)) / 34.3)), N, 10);
      r.press('grind');
      r.until((x) => x.k.state === 'Grind', 2);
      return r.k.state === 'Grind' ? r.k.speed : 0;
    };
    const low = enter(1.2), high = enter(4);
    expect(low).toBeGreaterThan(13);
    expect(high).toBeGreaterThan(low);
    // Aus 3,4 m Fall wären es bei voller Umwandlung über 22 m/s.
    expect(high).toBeLessThan(18.5);
  });
});

describe('Transfer', () => {
  it('Acid Drop kommt an der Lippe an, auch mit viel Steigtempo', () => {
    for (const charge of [0.02, 0.1, 0.25]) {
      const r = ride().at(v(66, 3, 85), N, 12);
      r.until((x) => x.k.pos.z < 67.9, 3);
      r.press('ollie').run(charge).release('ollie').run(0.02);
      r.press('revert').run(0.03).release('revert');
      if (!r.names().includes('Acid Drop')) continue;
      r.until((x) => !x.dbg.transfer, 3);
      const lip = r.world.snapshot.camera.rampNormal;
      expect(lip).not.toBeNull();
      r.until((x) => x.dbg.mode === 'ground', 3);
      expect(r.ev('bail').length).toBe(0);
    }
  });

  it('meldet der Kamera den Flug bis zur Landung', () => {
    const r = ride().at(v(30, 0, 62), N, 15).press('ollie');
    r.until((x) => x.k.pos.y > 2.5, 3);
    r.release('ollie').until((x) => x.dbg.vert, 3);
    r.press('revert').run(0.05).release('revert');
    let last = -1;
    r.until((x) => {
      if (x.dbg.mode === 'ground') return true;
      const t = x.s.camera.transfer;
      expect(t).toBeTruthy();
      expect(x.s.camera.vertAir).toBe(false);
      expect(t!.phase).toBeGreaterThanOrEqual(last);
      last = t!.phase;
      return false;
    }, 3);
    expect(last).toBe(1);
    expect(r.s.camera.transfer).toBeNull();
  });
});

describe('Ausrichten', () => {
  it('richtet sich nach einer Drehung wieder an der eigenen Rampe aus', () => {
    const go = (align: boolean) => {
      const r = ride().at(v(30, 0, 20), N, 15).press('ollie');
      r.until((x) => x.k.pos.y > 2.5, 3);
      r.release('ollie').until((x) => x.dbg.vert, 3);
      r.press('spinL').run(0.28).release('spinL');
      if (align) r.tap('nollie', 0.03);
      r.until((x) => x.dbg.mode === 'ground' || x.dbg.mode === 'bail', 4);
      return r;
    };
    const r = go(true);
    expect(r.ev('bail').length).toBe(0);
    const land = r.ev('land')[0] as Extract<SimEvent, { type: 'land' }>;
    expect(land.vert).toBe(true);
    expect(land.offAxisDeg).toBeLessThan(20);
  });

  it('gehalten gilt die Taste bei jeder Spine von Neuem', () => {
    const r = ride().at(v(30, 0, 62), N, 15).press('ollie').press('nollie');
    r.until((x) => x.k.pos.y > 2.5, 3);
    r.release('ollie');
    expect(r.until((x) => x.dbg.transfer, 3)).toBe(true);
    r.until((x) => x.dbg.mode === 'ground', 3);
    expect(r.names()).toContain('Spine Transfer');
    expect(r.ev('bail').length).toBe(0);
  });

  it('lenkt schräg über der Kante in die Rampe daneben', () => {
    for (const a of [-40, -25, 25, 40]) {
      const d = { x: Math.sin((a * Math.PI) / 180), y: 0, z: -Math.cos((a * Math.PI) / 180) };
      const r = ride().at(v(66, 3, 75), d, 9);
      r.until((x) => x.k.pos.z < 68.5, 3);
      r.ollie(0.05).tap('nollie', 0.03);
      expect(r.names(), String(a)).toContain('Acid Drop');
      r.until((x) => x.dbg.mode === 'ground', 3);
      expect(r.ev('bail').length, String(a)).toBe(0);
    }
  });

  it('rettet eine quere Landung auf dem Flachen', () => {
    const go = (align: boolean) => {
      const r = ride().at(v(55, 0, 135), N, 12).ollie(0.4);
      r.press('spinL').run(0.13).release('spinL');
      if (align) r.tap('nollie', 0.03);
      r.run(1);
      return r.ev('bail').length;
    };
    expect(go(false)).toBe(1);
    expect(go(true)).toBe(0);
  });
});

describe('Wallride', () => {
  for (const speed of [15, 25]) {
    it(`geht mit ${speed} m/s weder durch Boden noch durch Querwände`, () => {
      const r = ride().at(v(38, 0, 105), { x: 0.5, y: 0, z: -0.87 }, speed);
      r.run(speed > 20 ? 0.2 : 0.4).ollie(0.1);
      r.press('grind');
      let rode = false;
      r.run(2.5, (x) => {
        if (x.k.state === 'Wallride') rode = true;
        expect(x.k.pos.y).toBeGreaterThan(-0.05);
      });
      expect(rode).toBe(true);
    });
  }
});

describe('Kombo verloren', () => {
  it('der Sturz meldet die ganze Kombo mit Multiplikator, nicht nur die Grundpunkte', () => {
    const r = ride().at({ x: 55, y: 0, z: 135 }, N, 11);
    r.ollie(0.2);
    r.dir = 'L';
    r.tap('flip').run(0.38);
    r.dir = 'R';
    r.tap('flip');
    let vorher = r.s.combo;
    expect(r.until((q) => { vorher = q.s.combo ?? vorher; return q.ev('comboLost').length > 0; }, 2)).toBe(true);
    expect(vorher!.multiplier).toBeGreaterThan(1);
    expect(r.ev('comboLost')[0]).toMatchObject({ final: vorher!.final, base: vorher!.base });
  });
});

describe('Special', () => {
  it('schiebt geduckt schneller an und dreht schneller', () => {
    const r = ride().at(v(55, 0, 135), N, 10);
    r.press('ollie');
    r.run(1.5, (x) => setMeter(x.world, T.F_METER_FULL));
    expect(r.k.speed).toBeGreaterThan(16.1);
    expect(r.k.speed).toBeLessThan(16.6);
  });

  /** Zwei Richtungen, dann die Taste. */
  const seq = (r: Rider, first: 'U' | 'D' | 'L' | 'R', second: 'U' | 'D' | 'L' | 'R', b: 'flip' | 'grab' | 'grind', hold = 0.05) => {
    r.dir = first;
    r.run(0.05);
    r.dir = second;
    r.run(0.05);
    r.press(b).run(hold);
    r.dir = 'N';
  };
  const full = (r: Rider) => setMeter(r.world, T.F_METER_FULL);
  const used = (r: Rider) => r.ev('specialUsed').map((e) => (e.type === 'specialUsed' ? e.specialId : ''));

  for (const [first, second, id, name] of [['L', 'R', 'clown_pogo', 'Clown Pogo'], ['R', 'L', 'coffin', 'Coffin']] as const) {
    it(`${name} im Manual: läuft, zählt und endet mit dem Absprung`, () => {
      const r = ride().at(v(30, 0, 128), N, 11);
      full(r);
      r.dir = 'U';
      r.run(0.05);
      r.dir = 'D';
      r.run(0.05);
      r.dir = 'N';
      r.run(0.1);
      expect(r.k.state).toBe('Manual');
      seq(r, first, second, 'grab');
      r.release('grab').run(0.3);
      expect(used(r)).toEqual([id]);
      expect(r.k.pose).toBe('manual');
      expect(r.k.poseVariant).toBe(id);
      expect(r.s.special.activeId).toBe(id);
      expect(r.names()).toEqual(['Manual', name]);
      r.ollie(0.1).run(0.05);
      expect(r.k.state).toBe('Air');
      expect(r.s.special.activeId).toBeNull();
    });
  }
  describe('Tricks mitten im Manual', () => {
    const imManual = (nose = false) => {
      const r = ride().at(v(30, 0, 128), N, 11);
      for (const d of nose ? ['D', 'U'] as const : ['U', 'D'] as const) { r.dir = d; r.run(0.05); }
      r.dir = 'N';
      r.run(0.1);
      expect(r.k.state).toBe('Manual');
      return r;
    };
    /** Vorausschauend gegenhalten, wie ein Spieler, der die Nadel wandern sieht. */
    const halter = (): ((x: Rider) => void) => {
      const q: number[] = [];
      return (x) => {
        const nadel = x.s.balance?.needle ?? 0;
        q.push(nadel);
        const bald = nadel + (nadel - (q[q.length - 7] ?? nadel)) * 4;
        x.dir = bald > 0.15 ? 'U' : bald < -0.15 ? 'D' : 'N';
      };
    };
    const tippe = (r: Rider, ...tasten: ('flip' | 'grab' | 'grind')[]) => { for (const b of tasten) { r.press(b).run(0.05); r.release(b).run(0.05); } return r; };
    for (const [a, b, id] of [
      ['grab', 'grab', 'flat_handstand'], ['grab', 'flip', 'flat_rail'], ['grab', 'grind', 'flat_onefoot'], ['flip', 'flip', 'flat_fingerflip'], ['flip', 'grab', 'flat_anti_casper'],
      ['flip', 'grind', 'flat_casper'], ['grind', 'grind', 'flat_pogo'], ['grind', 'flip', 'flat_truckstand'], ['grind', 'grab', 'flat_switch_pogo'],
    ] as const) {
      it(`${a}, ${b} gibt ${id}, und die Kombo läuft weiter`, () => {
        const r = tippe(imManual(), a, b);
        expect(r.k.poseVariant).toBe(id);
        expect(r.names()).toEqual(['Manual', TRICKS[id].name]);
        r.ollie(0.1).run(0.05);
        expect(r.k.state).toBe('Air');
        expect(r.names().slice(0, 2)).toEqual(['Manual', TRICKS[id].name]);
      });
    }
    it('dieselbe Folge zeigt danach den zweiten Trick, im Nose Manual heißen sie anders', () => {
      const r = tippe(imManual(), 'grab', 'grab');
      r.run(0.3);
      expect(tippe(r, 'grab', 'grab').k.poseVariant).toBe('flat_onefoot');
      expect(tippe(imManual(true), 'grab', 'grind').k.poseVariant).toBe('flat_onefoot_nose');
      expect(tippe(imManual(true), 'flip', 'flip').k.poseVariant).toBe('flat_halfcab');
    });
    it('Pogo bremst bis zum Stand, hüpft im Takt weiter, und Flip allein bringt ihn wieder ins Rollen', () => {
      const r = tippe(imManual(), 'grind', 'grind');
      const halte = halter();
      r.run(2.6, halte);
      expect(r.k.state).toBe('Manual');
      expect(r.k.speed).toBeLessThan(0.5);
      expect(r.ev('flatHop').length).toBeGreaterThan(3);
      r.press('flip').run(0.05, halte).release('flip').run(0.4, halte);
      expect(r.k.poseVariant).toBe('manual');
      expect(r.k.speed).toBeGreaterThan(1.5);
    });
    it.each([
      ['Handstand', ['grab', 'grab']], ['To Rail', ['grab', 'flip']], ['One Foot Manual', ['grab', 'grind']], ['Anti Casper', ['flip', 'grab']], ['Casper', ['flip', 'grind']],
      ['Pogo', ['grind', 'grind']], ['Truckstand', ['grind', 'flip']], ['Switch Foot Pogo', ['grind', 'grab']],
    ] as const)('zweimal Flip im %s dreht nur das Brett, die Haltung bleibt', (name, folge) => {
      const r = tippe(imManual(), ...folge), halte = halter(), haltung = r.k.poseVariant!, eigen = FLAT_FLIP[haltung]!;
      r.run(0.5, halte);
      for (let mal = 1; mal <= 2; mal++) {
        for (let i = 0; i < 2; i++) { r.press('flip').run(0.05, halte).release('flip').run(0.05, halte); }
        expect(r.k.flipId).toBe(eigen.brett);
        const phasen: number[] = [];
        while (r.k.flipId !== null && phasen.length < 200) { phasen.push(r.k.flipPhase); expect(r.k.poseVariant).toBe(haltung); r.run(1 / 120, halte); }
        expect(phasen.at(-1)!).toBeGreaterThan(0.97);
        r.run(0.5, halte);
        expect(r.k.poseVariant).toBe(haltung);
        expect(r.k.state).toBe('Manual');
        expect(r.names()).toEqual(['Manual', name, ...Array(mal).fill(TRICKS[eigen.id].name)]);
      }
    });
    it('schnell hintereinander: Der Handstand kommt erst hoch, dann dreht sich das Brett; Flip allein bringt ihn danach zurück', () => {
      const r = tippe(tippe(imManual(), 'grab', 'grab'), 'flip', 'flip'), halte = halter();
      expect([r.k.poseVariant, r.k.flipId]).toEqual(['flat_handstand', null]);
      r.run(0.4, halte);
      expect([r.k.poseVariant, r.k.flipId]).toEqual(['flat_handstand', 'kickflip']);
      r.run(0.6, halte);
      r.press('flip').run(0.05, halte).release('flip').run(0.4, halte);
      expect(r.k.poseVariant).toBe('manual');
    });
    it('nach Pogo und Wrap Around steht er weiter auf dem Brett, die Kombo bleibt offen', () => {
      const r = tippe(imManual(), 'grind', 'grind'), halte = halter();
      r.run(2.6, halte);
      expect(r.k.speed).toBeLessThan(0.1);
      for (let i = 0; i < 2; i++) { r.press('flip').run(0.05, halte).release('flip').run(0.05, halte); }
      expect([r.k.poseVariant, r.k.flipId]).toEqual(['flat_pogo', 'kickflip']);
      r.run(1.5, halte);
      expect(r.k.state).toBe('Manual');
      expect(r.ev('comboBanked')).toEqual([]);
      r.ollie(0.1).run(0.05);
      expect(r.names().slice(0, 3)).toEqual(['Manual', 'Pogo', 'Wrap Around']);
    });
    it('beliebig viele Trickwechsel beenden den Manual nie von allein, auch nicht im Stand', () => {
      const tasten = ['flip', 'grab', 'grind'] as const;
      let wechsel = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const rng = createRng(seed), halte = halter(), r = ride(seed).at(v(30, 0, 128), N, 11);
        for (const d of ['U', 'D'] as const) { r.dir = d; r.run(0.05); }
        for (let i = 0; i < 24 && r.k.state === 'Manual'; i++) {
          for (let n = 0; n < 2; n++) { const b = tasten[rng.int(3)]!; r.press(b).run(0.05, halte).release(b).run(0.05, halte); }
          r.run(0.1 + rng.next() * 0.9, halte);
        }
        wechsel += r.ev('flatStart').length;
        // Er darf umkippen, aber nicht einfach aufhören.
        expect(r.ev('manualEnd').filter((e) => e.type === 'manualEnd' && e.reason !== 'bail' && e.reason !== 'swap'), `Startzahl ${seed}`).toEqual([]);
      }
      expect(wechsel).toBeGreaterThan(60);
    });
    it('der Fingerflip läuft einmal ab, danach rollt er im Manual weiter; eine Folge währenddessen kommt gleich danach', () => {
      const r = tippe(imManual(), 'flip', 'flip');
      expect(r.k.flipId).toBe('fingerflip');
      r.run(0.65);
      expect(r.k.poseVariant).toBe('manual');
      expect(r.k.flipId).toBeNull();
      const w = tippe(tippe(imManual(), 'flip', 'flip'), 'grab', 'grab');
      expect(w.k.poseVariant).toBe('flat_fingerflip');
      w.run(0.55);
      expect(w.k.poseVariant).toBe('flat_handstand');
    });
    it('Flip allein wechselt weiter zwischen Manual und Nose Manual', () => {
      const r = imManual();
      r.run(0.35);
      expect(tippe(r, 'flip').run(0.35).k.poseVariant).toBe('nose_manual');
    });
    it('links, rechts, Flip gibt den Spacewalk, auch ohne volle Leiste', () => {
      const r = imManual();
      seq(r, 'L', 'R', 'flip');
      expect(r.k.poseVariant).toBe('flat_spacewalk');
    });
  });
  it('ohne volle Leiste gibt es keinen Clown', () => {
    const r = ride().at(v(30, 0, 128), N, 11);
    r.dir = 'U';
    r.run(0.05);
    r.dir = 'D';
    r.run(0.05);
    seq(r, 'L', 'R', 'grab');
    expect(r.k.state).toBe('Manual');
    expect(used(r)).toEqual([]);
  });

  for (const [first, second, id] of [['D', 'U', 'handstand_grind'], ['L', 'R', 'coffin_grind'], ['U', 'D', 'gpu_slide']] as const) {
    it(`${id} schon beim Aufsprung und mitten auf der Schiene`, () => {
      const jump = () => {
        const r = ride().at(v(30, 0, 118), N, 11);
        full(r);
        return r.ollie(0.1).run(0.03);
      };
      const a = jump();
      seq(a, first, second, 'grind', 0.02);
      expect(a.until((x) => x.k.grind !== null, 1)).toBe(true);
      expect(a.k.grind?.type).toBe(id);
      expect(used(a)).toEqual([id]);
      const b = jump();
      b.press('grind');
      expect(b.until((x) => x.k.grind !== null, 1)).toBe(true);
      b.release('grind').run(0.1);
      seq(b, first, second, 'grind');
      expect(b.k.grind?.type).toBe(id);
      expect(used(b)).toEqual([id]);
    });
  }

  it('ein gehaltenes Special sammelt schneller als derselbe Grind ohne', () => {
    const sekunde = (special: boolean): number => {
      const r = ride().at(v(30, 0, 118), N, 11);
      full(r);
      r.ollie(0.1).run(0.03);
      if (special) seq(r, 'D', 'U', 'grind', 0.02);
      else r.press('grind');
      expect(r.until((x) => x.k.grind !== null, 1)).toBe(true);
      const da = (): number => r.s.combo!.elements.at(-1)!.accrual, vor = da();
      r.run(0.4);
      return (da() - vor) / 0.4;
    };
    const normal = sekunde(false);
    expect(normal).toBeGreaterThan(100);
    expect(sekunde(true) / normal).toBeCloseTo(3, 0);
  });

  for (const [first, second, button, id] of [['L', 'R', 'grab', 'superman'], ['D', 'U', 'flip', 'backflip'], ['U', 'D', 'grab', 'kernel_panic'], ['D', 'U', 'grab', 'inference_900ms']] as const) {
    it(`${id} dreht zu Ende und wird gelandet, zu tief ist es ein Sturz`, () => {
      const high = ride().at(v(30, 13, 128), N, 6);
      full(high);
      high.run(0.02);
      seq(high, first, second, button);
      high.release(button).until((x) => x.dbg.mode === 'ground' || x.dbg.mode === 'bail', 4);
      expect(used(high)).toEqual([id]);
      expect(high.dbg.mode, JSON.stringify([high.ev('bail'), high.s.tick])).toBe('ground');
      const low = ride().at(v(30, 0, 128), N, 9);
      full(low);
      low.ollie(0.05).run(0.1);
      seq(low, first, second, button);
      low.release(button).until((x) => x.dbg.mode === 'ground' || x.dbg.mode === 'bail', 4);
      expect(low.dbg.mode).toBe('bail');
    });
  }
  describe('Specials in der Luft halten', () => {
    const start = (first: 'L' | 'U' | 'D', second: 'R' | 'D' | 'U') => {
      const r = ride().at(v(30, 60, 128), N, 6);
      full(r);
      r.run(0.02);
      seq(r, first, second, 'grab');
      return r;
    };
    for (const [first, second, id] of [['L', 'R', 'superman'], ['U', 'D', 'kernel_panic'], ['D', 'U', 'inference_900ms']] as const) {
      it(`${id}: bleibt mit gehaltener Taste stehen, zählt dabei weiter und ist nach dem Loslassen landbar`, () => {
        const r = start(first, second);
        r.run(0.9);
        expect(r.k.poseVariant).toBe(id);
        // Der Körper hat fertig gedreht, der Griff hält.
        expect(r.k.posePhase).toBe(1);
        expect(r.k.griffPhase).toBeCloseTo(0.7);
        const vorher = r.s.combo!.base;
        r.run(0.2);
        expect(r.k.griffPhase).toBeCloseTo(0.7);
        expect(r.s.combo!.base).toBeGreaterThan(vorher);
        r.release('grab').run(0.3);
        expect(r.k.poseVariant).not.toBe(id);
        expect(r.until((x) => x.dbg.mode === 'ground' || x.dbg.mode === 'bail', 4)).toBe(true);
        expect(r.dbg.mode).toBe('ground');
      });
      it(`${id}: bis zum Boden gehalten ist es ein Sturz, kurz getippt läuft er wie immer ab`, () => {
        const r = start(first, second);
        r.until((x) => x.dbg.mode === 'ground' || x.dbg.mode === 'bail', 4);
        expect(r.dbg.mode).toBe('bail');
        const kurz = start(first, second);
        kurz.release('grab').run(0.4);
        expect(kurz.k.griffPhase).toBeCloseTo(kurz.k.posePhase);
        expect(kurz.k.poseVariant).toBe(id);
        kurz.run(0.4);
        expect(kurz.k.poseVariant).not.toBe(id);
      });
    }
  });
});

void E;

describe('Neue Wege in Arroyo', () => {
  /** Vom Boden aus auf ein Rail springen und mit guter Balance bis ans Ende fahren. */
  const ride2 = (from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, speed: number, first: string, popAt: (r: Rider) => boolean, second: string | null, full = true) => {
    const r = new Rider(ARROYO).at(from, dir, speed);
    r.press('ollie').run(0.2).release('ollie').run(0.02).press('grind');
    expect(r.until((x) => x.k.grind?.railId === first, 1.5), first).toBe(true);
    r.release('grind');
    if (full) r.press('ollie');
    r.until((x) => {
      const n = x.s.balance?.needle ?? 0;
      x.dir = n > 0.2 ? 'L' : n < -0.2 ? 'R' : 'N';
      return x.dbg.mode !== 'rail' || popAt(x);
    }, 4);
    r.dir = 'N';
    if (!full) r.press('ollie').run(0.02);
    r.release('ollie').run(0.03);
    if (second === null) return r;
    r.press('grind');
    r.until((x) => x.k.grind?.railId === second || x.dbg.mode === 'ground', 1.5);
    expect(r.k.grind?.railId ?? null, second).toBe(second);
    return r;
  };

  for (const south of [false, true]) for (const full of [false, true]) for (const speed of [10, 13, 16]) for (const at of [36.9, 37.7]) {
    it(`Dachkurve ${south ? 'Süd' : 'Nord'}: ${full ? 'voller' : 'kurzer'} Sprung bei Tempo ${speed}, z ${at}, erreicht den zweiten Teil`, () => {
      const m = (z: number): number => (south ? 100 - z : z);
      const a = (-58 * Math.PI) / 180;
      const p = v(122 + 14 * Math.cos(a), 6, m(32 + 14 * Math.sin(a)));
      const d = v(-Math.sin(a), 0, south ? -Math.cos(a) : Math.cos(a));
      const [one, two] = south ? ['A-KS1', 'A-KS2'] : ['A-KN1', 'A-KN2'];
      const r = ride2(p, d, speed, one!, (x) => m(x.k.pos.z) > at, two!, full);
      r.run(0.1);
      expect(r.names()).toContain(south ? 'DACHSPRUNG SÜD' : 'DACHSPRUNG NORD');
    });
  }

  it('Schräges Geländer trägt über die Nische auf die Brücke', () => {
    const d = { x: 0.7857, y: 0, z: 0.6186 };
    const r = ride2(v(68 - d.x * 5, 3, 20.2 - d.z * 5), d, 14, 'A-SCHRAEG', (x) => x.k.pos.x > 75.4, null);
    r.until((x) => x.dbg.mode === 'ground', 2);
    expect(r.ev('bail').length).toBe(0);
    expect(r.dbg.surfaceId).toBe('A-BRUECKE');
    expect(r.names()).toContain('ÜBER DIE NISCHE');
  });
});

describe('Layback Slide', () => {
  it('wendet am Boden viel schneller als Lenken und zählt als Trick', () => {
    const turn = (key: boolean) => {
      const r = ride().at(v(55, 0, 130), N, 14);
      if (key) r.press('nollie');
      r.dir = 'L';
      r.run(0.45);
      return r;
    };
    const slow = turn(false), fast = turn(true);
    const deg = (r: Rider) => Math.abs((Math.atan2(r.k.vel.x, -r.k.vel.z) * 180) / Math.PI);
    expect(deg(slow)).toBeLessThan(60);
    expect(deg(fast)).toBeGreaterThan(130);
    expect(fast.names()).toEqual(['Layback Slide']);
    expect(fast.k.poseVariant).toBe('layback_slide');
    expect(fast.k.speed).toBeGreaterThan(8);
  });
});

describe('Pfosten', () => {
  const jumpOn = (spin: boolean) => {
    const p = ARROYO.posts![0]!;
    const r = new Rider(ARROYO, 1).at({ x: p.pos.x - 7, y: p.pos.y, z: p.pos.z }, E, 10);
    if (spin) r.press('nollie');
    r.run(0.3).ollie(0.1).press('grind');
    expect(r.until((x) => x.k.state === 'Lip', 1.5)).toBe(true);
    return { r, p };
  };

  it('mit der Grind-Taste bleibt er oben stehen und springt wieder ab', () => {
    const { r, p } = jumpOn(false);
    expect(r.names().at(-1)).toBe('Post Stall');
    r.run(0.25);
    expect(r.k.pos.y).toBeCloseTo(p.pos.y + p.h, 1);
    r.release('grind').run(0.5).ollie(0.1).run(0.05);
    expect(r.k.state).toBe('Air');
    expect(r.k.vel.x).toBeGreaterThan(8);
    r.run(1.2);
    expect(r.ev('bail').length).toBe(0);
    expect(r.ev('comboBanked').length).toBe(1);
  });

  it('mit Ausrichten dreht er sich mehrmals im Kreis', () => {
    const { r } = jumpOn(true);
    expect(r.names().at(-1)).toBe('Natas Spin');
    let turned = 0, last = r.k.rot;
    r.run(1, (x) => {
      const q = x.k.rot;
      turned += 2 * Math.acos(Math.min(1, Math.abs(q.x * last.x + q.y * last.y + q.z * last.z + q.w * last.w)));
      last = q;
    });
    expect(turned).toBeGreaterThan(4 * Math.PI * 0.8);
  });

  /** Fährt weiter und hält dabei mit links und rechts das Gleichgewicht. */
  const halten = (r: Rider, s: number) => r.run(s, (x) => { const v = x.s.balance?.needle ?? 0; x.dir = v > 0.05 ? 'L' : v < -0.05 ? 'R' : 'N'; });
  const doppelt = (r: Rider, b: 'grab' | 'flip' | 'grind', pause = 0.1) => {
    halten(r, 0.3).press(b);
    halten(r, 0.05).release(b);
    halten(r, pause).press(b);
    halten(r, 0.05).release(b);
    return halten(r, 0.05);
  };

  it('BB, CC und VV geben Handstand, One Foot und L Spin, dieselbe Taste führt zurück', () => {
    for (const [b, name] of [['grab', 'Handstand Spin'], ['flip', 'One Foot Spin'], ['grind', 'L Spin']] as const) {
      const { r } = jumpOn(true);
      r.release('grind').release('nollie');
      doppelt(r, b);
      expect(r.names().at(-1)).toBe(name);
      expect(r.k.poseVariant).toBe(POST_DOPPELT[b]);
      doppelt(r, b);
      expect(r.names().at(-1)).toBe('Natas Spin');
      expect(r.k.state).toBe('Lip');
    }
  });

  it('wechselt direkt von einer Variante in die nächste und springt ohne Sturz ab', () => {
    const { r } = jumpOn(true);
    r.release('grind').release('nollie');
    for (const b of ['grab', 'grind', 'flip'] as const) doppelt(r, b);
    expect(r.names().slice(-4)).toEqual(['Natas Spin', 'Handstand Spin', 'L Spin', 'One Foot Spin']);
    r.dir = 'N';
    r.ollie(0.1).run(1.5);
    expect(r.ev('bail').length).toBe(0);
    expect(r.ev('comboBanked').length).toBe(1);
  });

  it('zwei einzelne, langsame Tastendrücke sind kein Doppeltipp', () => {
    const { r } = jumpOn(true);
    r.release('grind').release('nollie');
    doppelt(r, 'grab', 0.5);
    expect(r.names().at(-1)).toBe('Natas Spin');
  });
});

describe('SKATE-Rausch', () => {
  it('gibt den Bonus, hält die Special-Leiste voll, verdoppelt Punkte und bringt die Buchstaben zurück', () => {
    const r = new Rider(ARROYO, 1);
    for (const l of ARROYO.letters) r.at(l.pos, E, 0).run(0.02);
    expect(r.ev('skateComplete').length).toBe(1);
    // Neben den Buchstaben liegt Beute, die zählt für sich.
    expect(r.s.run.score - r.events.reduce((n, e) => n + (e.type === 'beute' ? e.punkte : 0), 0)).toBe(T.F_RUSH_BONUS);
    expect(r.s.rush).toBeGreaterThan(0.98);
    expect(r.s.special.glowing).toBe(true);
    r.at(v(27, 0, 18), E, 12).run(0.3).ollie(0.3);
    r.dir = 'L';
    r.tap('flip');
    r.dir = 'N';
    r.run(1.4);
    const b = r.ev('comboBanked')[0] as Extract<SimEvent, { type: 'comboBanked' }>;
    expect(b.final).toBe(Math.round(b.base * b.multiplier * 2));
    r.run(T.F_RUSH_S);
    expect(r.s.rush).toBeUndefined();
    expect(r.ev('rushEnd').length).toBe(1);
    expect(Object.values(r.s.run.letters).some(Boolean)).toBe(false);
  });
});
