/** Aufzeichnung: Ein aufgezeichneter Lauf lässt sich Tick für Tick genau nachspielen, auch mit Stick und in Häppchen. */
import { describe, expect, it } from 'vitest';
import { gerundet, Spur, type SpurKopf, type SpurStueck } from '../src/app/spur';
import { spieleNach } from '../src/app/spurNach';
import { createRng } from '../src/core/rng';
import { BUTTONS, type Button, type DirOrNeutral } from '../src/core/types';
import { createWorld } from '../src/flow/world';
import { createFrameBuilder } from '../src/input/frameBuilder';
import type { RawTickInput } from '../src/input/types';
import { buildLevel } from '../src/levels/builder';
import { loadLevelDef } from '../src/levels/registry';

const RICHTUNG: readonly DirOrNeutral[] = ['N', 'N', 'U', 'U', 'L', 'R', 'D', 'UL', 'UR'];

describe('Aufzeichnung', () => {
  for (const [karte, stick, crazy] of [['ubud', false, false], ['canggu', true, true]] as const) it(`${karte}: 75 Sekunden wildes Spiel ergeben beim Nachspielen denselben Weg`, async () => {
    const built = buildLevel(await loadLevelDef(karte)), kopf: SpurKopf = { v: 1, lauf: 'x', geraet: 'x', stand: 'x', start: '', karte, art: 'free', crazy, krone: false, seed: 4711 };
    const stuecke: SpurStueck[] = [], spur = new Spur(kopf, (s) => stuecke.push(JSON.parse(JSON.stringify(s)) as SpurStueck)), rng = createRng(5), fb = createFrameBuilder();
    const world = createWorld({ level: built, mode: 'free', seed: kopf.seed, crazy, krone: false, runLengthS: 1e6 });
    let held = Object.fromEntries(BUTTONS.map((b) => [b, false])) as Record<Button, boolean>, dpad: DirOrNeutral = 'U', x = 0, y = 0;
    for (let i = 0; i < 75 * 120; i++) {
      const pressed: Button[] = [], released: Button[] = [];
      if (rng.next() < 0.03) {
        const b = BUTTONS[rng.int(BUTTONS.length)]!;
        held = { ...held, [b]: !held[b] };
        (held[b] ? pressed : released).push(b);
      }
      if (rng.next() < 0.02) dpad = stick ? 'N' : RICHTUNG[rng.int(RICHTUNG.length)]!;
      if (stick && rng.next() < 0.3) { x = rng.next() * 2 - 1; y = rng.next() * 1.4 - 0.4; }
      const raw: RawTickInput = gerundet({ held, dpad, stick: { x, y }, look: { x: 0, y: 0 }, lookDelta: { x: 0, y: 0 }, pressed, released, source: 'keyboard' }), tick = world.tick;
      spur.eingabe(tick, raw);
      const r = world.step(fb.next(raw, tick));
      for (const e of r.events) spur.ereignis(e);
      spur.danach(tick, r.snapshot);
    }
    spur.raus(true);
    expect(stuecke.length).toBe(3);
    expect(stuecke.map((s) => s.kopf !== undefined)).toEqual([true, false, false]);
    expect(stuecke.flatMap((s) => s.ereignisse).length).toBeGreaterThan(5);
    const letzter = world.snapshot;
    let ende = letzter;
    const n = spieleNach(built, kopf, stuecke, 1e6, (s) => { ende = s; });
    expect(n.ab).toBeNull();
    expect(ende.skater.pos).toEqual(letzter.skater.pos);
    expect(ende.run.score).toBe(letzter.run.score);
    // Klein genug zum Senden
    for (const s of stuecke) expect(JSON.stringify(s).length).toBeLessThan(300_000);
  });

  it('merkt sich jede Sekunde und jeden Hänger mit Ort und Grund', () => {
    const stuecke: SpurStueck[] = [], spur = new Spur({ v: 1, lauf: 'x', geraet: 'x', stand: 'x', start: '', karte: 'ubud', art: 'free', crazy: false, krone: false, seed: 1 }, (s) => stuecke.push(s));
    const da = (tick: number, x: number): void => spur.danach(tick, { onFoot: false, run: { score: 5 }, skater: { state: 'Grind', pos: { x, y: 2, z: 3 } } } as never), stand = (p: number, t: number) => ({ programs: { length: p }, memory: { textures: t, geometries: 9 } });
    da(0, 1);
    for (let i = 0; i < 100; i++) spur.bild(10, 4, 1.5, 1505, stand(20, 30));
    da(240, 7.5);
    spur.bild(180, 12, 1.5, 1505, stand(22, 31));
    // Ein verdeckter Tab ist kein Hänger
    spur.bild(9000, 3, 1.5, 1505, stand(22, 31));
    for (let i = 0; i < 100; i++) spur.bild(10, 2, 1.5, 1505, stand(22, 31), i >= 50);
    spur.raus(true);
    expect(stuecke).toHaveLength(1);
    expect(stuecke[0]!.takt?.[0]).toEqual([100, 40]);
    expect(stuecke[0]!.takt?.some((t) => (t[2] ?? 0) > 40)).toBe(true);
    expect(stuecke[0]!.ruck).toEqual([[240, 180, 12, 750, 200, 300, 2, 1, 0]]);
    expect(stuecke[0]!.bild.slice(0, 2)).toEqual([92, 180]);
  });

  it('schickt nichts, bevor etwas passiert ist, und nichts doppelt', () => {
    const stuecke: SpurStueck[] = [], spur = new Spur({ v: 1, lauf: 'x', geraet: 'x', stand: 'x', start: '', karte: 'ubud', art: 'free', crazy: false, krone: false, seed: 1 }, (s) => stuecke.push(s));
    spur.raus(true);
    spur.raus(true);
    expect(stuecke).toEqual([]);
  });
});
