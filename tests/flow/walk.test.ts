import { describe, expect, it } from 'vitest';
import { TRAINING } from '../../src/levels/training';
import { buildLevel } from '../../src/levels/builder';
import { punktAn } from '../../src/levels/lib/bruecken';
import { loadLevelDef } from '../../src/levels/registry';
import { beutezug } from '../../src/levels/weit/beute';
import { footLine } from './fuss';
import { E, N, Rider, S, W } from './harness';

const v = (x: number, y: number, z: number) => ({ x, y, z });
const ride = (seed = 1) => new Rider(TRAINING, seed);
/** Steht zu Fuß an p, Blick nach d. */
const foot = (p: { x: number; y: number; z: number }, d = N, speed = 0) => {
  const r = ride().at(p, d, speed);
  r.tap('walk');
  return r;
};

describe('Absteigen', () => {
  it('nimmt das Brett in die Hand und läuft in Blickrichtung der Kamera', () => {
    const r = foot(v(55, 0, 130));
    expect(r.k.state).toBe('Walk');
    expect(r.k.pose).toBe('walk');
    r.dir = 'U';
    r.run(1);
    expect(r.k.speed).toBeGreaterThan(6.2);
    expect(r.k.speed).toBeLessThan(7);
    expect(r.k.pos.z).toBeLessThan(125);
    expect(r.ev('foot').length).toBeGreaterThan(2);
    r.dir = 'N';
    r.run(0.5);
    expect(r.k.speed).toBe(0);
  });

  it('rechts gedrückt läuft er sofort nach rechts, die Kamera schwenkt nach', () => {
    const r = foot(v(55, 0, 130));
    r.dir = 'R';
    r.run(0.2);
    expect(r.k.vel.x).toBeGreaterThan(5);
    expect(r.s.camera.heading.z).toBeLessThan(-0.85);
    r.run(0.8);
    expect(r.s.camera.heading.x).toBeGreaterThan(0.6);
  });

  it('Ausrichten dreht die Kamera hinter die Figur, ohne den Laufweg zu ändern', () => {
    // Auf die Kamera zu gelaufen bleibt sie stehen und zeigt sein Gesicht.
    const r = foot(v(55, 0, 120));
    r.dir = 'D';
    r.run(0.6);
    expect(r.s.camera.heading.z).toBeLessThan(-0.9);
    r.press('nollie').run(0.5);
    expect(r.s.camera.heading.z).toBeGreaterThan(0.95);
    // Dieselbe gehaltene Taste führt weiter geradeaus, neu gedrückt gilt die neue Sicht.
    expect(r.k.vel.z).toBeGreaterThan(6);
    r.release('nollie').run(0.3);
    expect(r.k.vel.z).toBeGreaterThan(6);
    r.dir = 'N';
    r.run(0.3);
    r.dir = 'U';
    r.run(0.4);
    expect(r.k.vel.z).toBeGreaterThan(6);
  });

  it('behält den Schwung vom Brett und läuft ihn aus', () => {
    const r = ride().at(v(55, 0, 130), N, 14);
    r.dir = 'U';
    r.tap('walk');
    expect(r.k.speed).toBeGreaterThan(12.5);
    r.run(1);
    expect(r.k.speed).toBeLessThan(7);
  });

  it('steigt im Rollen wieder auf und fährt weiter', () => {
    const r = foot(v(55, 0, 130));
    r.dir = 'U';
    r.run(0.6).tap('walk');
    expect(['Grounded', 'Crouch']).toContain(r.k.state);
    expect(r.k.speed).toBeGreaterThan(6);
    expect(r.s.onFoot).toBeNull();
  });

  it('mitten im Flip geht es nicht', () => {
    const r = ride().at(v(55, 0, 130), N, 11);
    r.ollie(0.2).run(0.1);
    r.dir = 'L';
    r.tap('flip', 0.03).tap('walk', 0.03);
    expect(r.k.state).toBe('Air');
  });

  it('jeder Zustand lässt sich verlassen: Manual, Rail, Luft, Vert', () => {
    const a = ride().at(v(30.05, 0, 122), N, 12);
    a.run(0.25).ollie(0.1).press('grind');
    expect(a.until((x) => x.k.state === 'Grind', 1)).toBe(true);
    a.release('grind').tap('walk');
    expect(a.k.state).toBe('WalkAir');
    expect(a.s.balance).toBeNull();
    a.run(0.8);
    expect(a.k.state).toBe('Walk');
    const b = ride().at(v(30, 0, 20), N, 15);
    b.press('ollie');
    expect(b.until((x) => x.dbg.vert, 3)).toBe(true);
    b.release('ollie').tap('walk');
    b.run(2.5);
    expect(b.k.state).toBe('Walk');
    expect(b.ev('bail').length).toBe(0);
  });
});

describe('Springen und Klettern', () => {
  it('springt gut 1,3 m hoch, kurz getippt niedriger', () => {
    const top = (hold: number) => {
      const r = foot(v(55, 0, 130));
      let y = 0;
      const see = (q: Rider) => { y = Math.max(y, q.k.pos.y); };
      r.press('ollie').run(hold, see).release('ollie').run(1, see);
      expect(r.k.state).toBe('Walk');
      return y;
    };
    expect(top(0.5)).toBeGreaterThan(1.25);
    expect(top(0.5)).toBeLessThan(1.5);
    expect(top(0.05)).toBeLessThan(0.9);
  });

  it('nimmt eine 20-cm-Stufe im Lauf', () => {
    const r = foot(v(6, 0, 80), E);
    r.dir = 'U';
    r.run(0.6);
    expect(r.k.state).toBe('Walk');
    expect(r.k.pos.y).toBeCloseTo(0.2, 2);
  });

  it('klettert im Sprung auf eine 3 m hohe Kante', () => {
    const r = foot(v(57, 0, 85), E);
    r.dir = 'U';
    r.run(0.25).press('ollie').run(0.4).release('ollie');
    expect(r.until((x) => x.k.state === 'Climb', 1)).toBe(true);
    expect(r.until((x) => x.k.state === 'Walk', 1)).toBe(true);
    expect(r.k.pos.y).toBeCloseTo(3, 2);
    expect(r.k.pos.x).toBeGreaterThan(60);
  });

  it('kommt an einer 6 m hohen Wand nicht hoch und nicht hindurch', () => {
    const r = foot(v(41, 0, 85), E);
    r.dir = 'U';
    for (let i = 0; i < 4; i++) r.run(0.4).tap('ollie', 0.3);
    expect(r.k.pos.x).toBeLessThan(43.8);
    expect(r.k.pos.y).toBeLessThan(2);
  });

  it('läuft über eine Kante und fällt, rutscht in der Quarterpipe wieder hinunter', () => {
    const r = foot(v(66, 3, 85), W);
    r.dir = 'U';
    r.run(1.6);
    expect(r.k.pos.y).toBe(0);
    const q = foot(v(30, 0, 9), N);
    q.dir = 'U';
    q.run(2);
    q.dir = 'N';
    q.run(2);
    expect(q.k.pos.y).toBeLessThan(1.2);
    expect(q.k.state).toBe('Walk');
  });
});

describe('Doppelsprung', () => {
  const twice = (dir: 'N' | 'U' = 'N') => {
    const r = foot(v(55, 0, 130));
    r.dir = dir;
    r.press('ollie').run(0.25).release('ollie').run(0.03).press('ollie');
    return r;
  };

  it('bringt höher und zählt als Trick, aber nur einmal je Flug', () => {
    const r = twice();
    let y = 0;
    const see = (q: Rider) => { y = Math.max(y, q.k.pos.y); };
    r.run(0.1, see);
    expect(r.k.poseVariant).toBe('back_tuck');
    r.run(0.2, see).release('ollie').run(0.03, see).press('ollie').run(0.2, see).release('ollie').run(1, see);
    expect(y).toBeGreaterThan(2.2);
    expect(y).toBeLessThan(2.8);
    expect(r.names()).toEqual(['Back Tuck']);
    expect(r.k.state).toBe('Walk');
    // Nach der Landung geht er wieder.
    r.press('ollie').run(0.25).release('ollie').run(0.03).tap('ollie', 0.2);
    expect(r.names()).toEqual(['Back Tuck', 'Back Tuck']);
  });

  it('führt direkt aufs Board und in den Flip', () => {
    const r = twice('U').run(0.15).release('ollie');
    r.dir = 'L';
    r.tap('flip', 0.03);
    expect(r.k.state).toBe('Air');
    expect(r.names()).toEqual(['Front Tuck', 'Caveman', 'Kickflip']);
    r.dir = 'N';
    r.run(1.2);
    expect(r.ev('bail').length).toBe(0);
    expect(r.ev('comboBanked').length).toBe(1);
  });

  it('kurz vor dem Boden gilt der Druck dem nächsten Absprung', () => {
    const r = foot(v(55, 0, 130));
    r.press('ollie').run(0.3).release('ollie');
    expect(r.until((x) => x.k.vel.y < -5 && x.k.pos.y < 0.3, 1)).toBe(true);
    r.press('ollie').run(0.2);
    expect(r.names()).toEqual([]);
    expect(r.k.state).toBe('WalkAir');
  });
});

describe('Klettern mit Strg', () => {
  /** Vor der 6 m hohen Wand (Fläche bei x = 44), Blick auf sie. */
  const vorWand = () => foot(v(42.6, 0, 85), E);

  it('läuft mit Strg eine hohe Wand hinauf und kommt ohne Kante wieder herunter', () => {
    const r = vorWand();
    r.dir = 'U';
    r.press('nollie').run(0.35);
    expect(r.dbg.mode).toBe('wand');
    expect(r.k.pose).toBe('walk');
    expect(r.k.up.x).toBeLessThan(-0.3);
    let y = 0;
    r.run(1.6, (q) => { y = Math.max(y, q.k.pos.y); });
    expect(y).toBeGreaterThan(1.9);
    expect(y).toBeLessThan(3);
    expect(r.k.pos.x).toBeLessThan(43.8);
  });

  it('Springen im Wandlauf ist der Wallflip: rückwärts weg von der Wand, auf die Füße', () => {
    const r = vorWand();
    r.dir = 'U';
    r.press('nollie').run(0.35).press('ollie').run(0.1);
    expect(r.k.poseVariant).toBe('wallflip');
    expect(r.names()).toEqual(['Wallflip']);
    expect(r.k.vel.x).toBeLessThan(-4);
    // Der Blick bleibt an der Wand, auch wenn Hoch noch gehalten wird.
    expect(r.k.forward.x).toBeGreaterThan(0.9);
    r.release('ollie').release('nollie');
    r.dir = 'N';
    expect(r.until((q) => q.k.state === 'Walk', 2)).toBe(true);
    expect(r.k.pos.x).toBeLessThan(41.5);
    expect(r.ev('bail').length).toBe(0);
  });

  it('kommt nicht endlos zwischen Wandläufen höher', () => {
    const r = vorWand();
    let y = 0;
    for (let i = 0; i < 12; i++) {
      r.dir = 'U';
      r.press('nollie').run(0.3, (q) => { y = Math.max(y, q.k.pos.y); }).tap('ollie', 0.1).release('nollie').run(0.05);
    }
    expect(y).toBeLessThan(9);
  });

  /** An der 3 m hohen Kante bei x = 60. */
  const anKante = () => {
    const r = foot(v(58.4, 0, 85), E);
    r.dir = 'U';
    r.press('nollie');
    expect(r.until((q) => q.dbg.mode === 'hang', 1)).toBe(true);
    r.dir = 'N';
    r.release('nollie').run(0.4);
    return r;
  };

  it('hängt sich an die Kante und bleibt dort', () => {
    const r = anKante();
    expect(r.k.pose).toBe('kante');
    expect(r.k.pos.y).toBeCloseTo(1.1, 1);
  });

  it('hangelt sich seitlich, Hoch zieht ihn hinauf', () => {
    const r = anKante(), z = r.k.pos.z;
    r.dir = 'R';
    r.run(0.8);
    expect(r.k.pos.z).toBeGreaterThan(z + 1);
    expect(r.k.pos.y).toBeCloseTo(1.1, 1);
    r.dir = 'U';
    r.run(1.2);
    expect(r.k.pos.y).toBeCloseTo(3, 1);
    expect(r.k.state).toBe('Walk');
  });

  it('mit gehaltenem Hoch geht es ohne Halt vom Boden bis obendrauf', () => {
    const r = foot(v(57, 0, 85), E);
    r.dir = 'U';
    r.press('nollie');
    expect(r.until((q) => q.k.pos.y > 2.95 && q.k.state === 'Walk', 1.8)).toBe(true);
  });

  it('noch einmal Strg oder Runter lässt los', () => {
    const a = anKante().tap('nollie').run(1);
    expect(a.k.state).toBe('Walk');
    expect(a.k.pos.y).toBeCloseTo(0, 1);
    const b = anKante();
    b.dir = 'D';
    b.run(1);
    expect(b.k.pos.y).toBeCloseTo(0, 1);
  });
});

describe('Kombo zu Fuß', () => {
  const kickflipThenFoot = () => {
    const r = ride().at(v(55, 0, 135), N, 11);
    r.ollie(0.2);
    r.dir = 'L';
    r.tap('flip');
    r.dir = 'N';
    r.run(0.32).tap('walk');
    return r;
  };

  it('läuft fünf Sekunden weiter und wird dann gutgeschrieben', () => {
    const r = kickflipThenFoot();
    expect(r.k.state).toMatch(/Walk/);
    expect(r.s.combo?.names.length).toBe(1);
    r.run(2);
    expect(r.s.onFoot?.combo).toBeGreaterThan(0.5);
    expect(r.s.onFoot?.combo).toBeLessThan(0.7);
    r.run(3.2);
    expect(r.ev('comboBanked').length).toBe(1);
    expect(r.s.onFoot?.combo).toBeNull();
  });

  it('Aufspringen zählt als Caveman und führt direkt in den Grind', () => {
    const r = ride().at(v(30, 0, 122), N, 0);
    r.tap('walk');
    r.dir = 'U';
    r.run(0.9).press('ollie').run(0.18);
    r.press('grind').run(0.5);
    expect(r.names()).toContain('Caveman');
    expect(r.ev('grindStart').length).toBe(1);
  });

  it('Ab- und Aufsteigen im selben Sprung bringt nichts', () => {
    const r = ride().at(v(66, 3, 74), S, 12);
    r.ollie(0.2).run(0.03).tap('walk').run(0.2).tap('walk');
    expect(r.k.state).toBe('Air');
    expect(r.names()).toEqual([]);
  });

  it('trägt eine Linie über die Klippe von Uluwatu: hoch, aufspringen, Geländer', async () => {
    const { rider, ok } = footLine(await loadLevelDef('uluwatu'));
    expect(ok).toBe(true);
    const banked = rider.ev('comboBanked');
    expect(banked.length).toBe(1);
    expect(banked[0]).toMatchObject({ multiplier: 3 });
  });

  it('gleiche Eingaben, gleicher Weg', () => {
    const go = () => {
      const r = ride(7).at(v(57, 0, 88), E, 9);
      r.dir = 'UR';
      r.tap('walk').run(0.2).tap('ollie', 0.3).run(0.7).tap('walk').run(0.5);
      return r.k.pos;
    };
    expect(go()).toEqual(go());
  });
});

describe('Festhalten an Rails', async () => {
  const koh = await loadLevelDef('kohPhangan');
  /** Steht unter der Lichterkette über der Marktgasse (3,5 m hoch), Kamera nach Norden. */
  const unterKette = () => { const r = new Rider(koh, 1).at(v(84, 0, 27.3), N, 0); r.tap('walk'); r.run(0.3); return r; };
  const haengt = () => { const r = unterKette(); r.press('nollie').press('ollie').run(0.5).release('ollie').release('nollie').run(0.3); return r; };

  it('Strg im Sprung greift zu, ohne Strg nicht', () => {
    const r = haengt();
    expect(r.k.pose).toBe('hang');
    expect(r.k.pos.y).toBeCloseTo(3.5 - 2.02, 1);
    r.run(1.5);
    expect(r.k.pose).toBe('hang');
    const ohne = unterKette().press('ollie').run(0.5).release('ollie').run(1);
    expect(ohne.k.pose).toBe('walk');
  });

  it('hangelt sich seitlich weiter und bleibt am Ende hängen', () => {
    const r = haengt(), x = r.k.pos.x;
    r.dir = 'R';
    r.run(1.5);
    expect(r.k.pos.x).toBeGreaterThan(x + 2);
    r.run(8);
    expect(r.k.pose).toBe('hang');
    expect(r.k.pos.x).toBeLessThan(94);
  });

  it('Springen zieht ihn hoch, oben grindet er sofort und behält die Kombo', () => {
    const r = haengt();
    r.dir = 'R';
    r.run(0.4).tap('ollie', 0.05);
    r.run(0.6);
    expect(r.k.state).toBe('Grind');
    expect(r.k.grind?.railId).toBe('K-LICHT');
    expect(r.k.vel.x).toBeGreaterThan(7);
    expect(r.ev('bail').length).toBe(0);
    expect(r.names()[0]).toBe('Caveman');
  });

  it('noch einmal Strg lässt los, und er fällt auf die Füße', () => {
    const r = haengt();
    r.tap('nollie', 0.05).run(1);
    expect(r.k.pose).toBe('walk');
    expect(r.k.pos.y).toBeCloseTo(0, 1);
  });

  it('an niedrigen Rails stützt er sich gleich hoch und grindet', () => {
    const r = foot(v(30.5, 0, 106));
    r.press('nollie');
    expect(r.until((q) => q.k.state === 'Grind', 1)).toBe(true);
    expect(r.k.speed).toBeGreaterThan(7);
  });

  it('an jedem Fernseil gleitet er bis zum Ende, zieht sich vor dem Dach hoch und kommt grindend an', async () => {
    for (const id of ['arroyo', 'kohPhangan', 'sriThanu', 'laternenbucht', 'canggu', 'ubud', 'uluwatu', 'regenbogen'] as const) {
      const d = await loadLevelDef(id), b = buildLevel(d);
      for (const seil of b.rails.filter((q) => q.zug !== undefined && q.kind === 'rail' && q.length > 30)) {
        const a = punktAn(seil, seil.length * 0.35), r = new Rider(d, 1).at({ x: a.x, y: a.y - 0.6, z: a.z }, E, 0);
        r.tap('walk').press('nollie').run(0.4).release('nollie');
        r.until((q) => q.k.state === 'Grind' || q.ev('bail').length + q.ev('draussen').length > 0, 20);
        expect(`${seil.id} ${r.k.state}`).toBe(`${seil.id} Grind`);
      }
    }
  });
});

describe('Mit dem Brett zuschlagen', () => {
  it('Grab zu Fuß schlägt zu, er läuft weiter und behält das Brett in der Hand', () => {
    const r = foot(v(55, 0, 130));
    r.dir = 'U';
    r.run(0.5);
    r.tap('grab');
    expect(r.k.schlag).toBeGreaterThan(0);
    r.run(0.6);
    expect(r.k.speed).toBeGreaterThan(6.2);
    expect(r.ev('schlag')).toMatchObject([{ teil: 'schwung' }, { teil: 'treffer', was: 'luft' }]);
    r.run(1);
    expect(r.k.schlag).toBeUndefined();
    expect(r.k.state).toBe('Walk');
  });

  it('gedrückt gehalten bleibt es ein Schlag, im Sprung führt Grab weiter aufs Brett', () => {
    const r = foot(v(55, 0, 130));
    r.press('grab').run(1.7);
    expect(r.ev('schlag').length).toBe(2);
    r.release('grab').run(0.2);
    r.tap('ollie', 0.03);
    r.run(0.2);
    r.tap('grab');
    expect(r.k.state).toBe('Air');
    expect(r.k.schlag).toBeUndefined();
  });

  it('auf dem Brett schlägt er nicht', () => {
    const r = ride().at(v(55, 0, 130), N, 8);
    r.tap('grab');
    r.run(0.5);
    expect(r.ev('schlag')).toEqual([]);
  });

  it('Krempel vor ihm fliegt davon und zählt, hinter ihm bleibt er stehen', async () => {
    const def = await loadLevelDef('arroyo'), b = buildLevel(def), ding = beutezug(b).stuecke.map((s, i) => ({ s, i })).filter((e) => e.s.art === 'krempel');
    let getroffen = 0;
    for (const { s, i } of ding.slice(0, 6)) for (const [d, soll] of [[N, true], [S, false]] as const) {
      const r = new Rider(def).at({ x: s.pos.x, y: s.pos.y, z: s.pos.z + 1.45 }, d, 0);
      r.tap('walk');
      // Nur wo er wirklich frei davor steht.
      if (r.k.state !== 'Walk' || Math.hypot(r.k.pos.x - s.pos.x, r.k.pos.z - s.pos.z - 1.45) > 0.2) continue;
      r.tap('grab');
      r.run(0.7);
      const weg = r.events.some((e) => e.type === 'beute' && e.index === i);
      expect(weg, `${i} ${soll}`).toBe(soll);
      if (weg) { getroffen += 1; expect(r.ev('schlag')[1]).toMatchObject({ was: 'krempel' }); }
    }
    expect(getroffen).toBeGreaterThan(0);
  });
});

describe('Neues Brett', () => {
  it('Flip zu Fuß wirft das Brett weg, er läuft weiter und fängt ein neues', () => {
    const r = foot(v(55, 0, 130));
    r.dir = 'U';
    r.run(0.5);
    expect(r.k.brettNr).toBeUndefined();
    r.tap('flip');
    expect(r.k.wurf).toBeGreaterThan(0);
    expect(r.k.brettNr).toBe(1);
    r.run(2.25);
    expect(r.k.speed).toBeGreaterThan(6.2);
    expect(r.ev('wurf')).toMatchObject([{ teil: 'weg', nr: 1 }, { teil: 'fang', nr: 1 }]);
    expect(r.k.wurf).toBeUndefined();
    expect(r.k.state).toBe('Walk');
    r.tap('flip');
    r.run(2.25);
    expect(r.k.brettNr).toBe(2);
  });

  it('ohne Brett in der Hand schlägt er nicht, und Dauerdrücken wirft nur einmal', () => {
    const r = foot(v(55, 0, 130));
    r.press('flip').run(0.2);
    r.tap('grab');
    r.run(2);
    expect(r.ev('schlag')).toEqual([]);
    expect(r.ev('wurf').length).toBe(2);
  });

  it('mitten im Wurf aufgestiegen ist das neue Brett sofort da und bleibt es beim Fahren', () => {
    const r = foot(v(55, 0, 130));
    r.run(0.5);
    r.tap('flip');
    r.run(0.15);
    r.tap('walk');
    r.run(0.3);
    expect(r.ev('wurf')).toMatchObject([{ teil: 'weg' }, { teil: 'fang' }]);
    expect(r.k.state).toBe('Grounded');
    expect(r.k.wurf).toBeUndefined();
    expect(r.k.brettNr).toBe(1);
  });

  it('auf dem Brett wirft Flip nichts weg', () => {
    const r = ride().at(v(55, 0, 130), N, 8);
    r.tap('flip');
    r.run(0.5);
    expect(r.ev('wurf')).toEqual([]);
  });
});
