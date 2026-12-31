/** tests/schulter.test.ts: R1 am Controller. Echter Fahrkern, nachgebauter Controller, dieselbe Kette wie in der Fahrt. */
import { describe, expect, it } from 'vitest';
import { gerundet } from '../src/app/spur';
import { createWorld } from '../src/flow/world';
import { createFrameBuilder } from '../src/input/frameBuilder';
import { createSchulter } from '../src/input/schulter';
import { createInputSystem } from '../src/input/system';
import type { GamepadLike } from '../src/input/types';
import { loadLevelDef } from '../src/levels/registry';
import type { SkaterStateName } from '../src/core/types';
import { gebaut } from './flow/harness';

const def = await loadLevelDef('arroyo');
const X = 0, KREIS = 1, L1 = 4, R1 = 5;

for (const id of ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'Xbox 360 Controller (XInput STANDARD GAMEPAD)']) {
  function fahrt() {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const pad: GamepadLike = { id, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
    const sys = createInputSystem({ getGamepads: () => [pad] }), fb = createFrameBuilder(), schulter = createSchulter();
    const w = createWorld({ level: gebaut(def), mode: 'free', seed: 1, runLengthS: 1000 });
    let ms = 0;
    const wechsel: string[] = [];
    const lauf = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        ms += 1000 / 120;
        sys.sample(ms);
        const r = w.step(fb.next(schulter(gerundet(sys.nextTick()), w.snapshot.skater.state), w.tick));
        for (const e of r.events) if (e.type === 'walk') wechsel.push(e.on);
      }
    };
    const taste = (b: number, an: boolean): void => { buttons[b] = { pressed: an, value: an ? 1 : 0 }; };
    const tipp = (b: number): void => { taste(b, true); lauf(8); taste(b, false); lauf(30); };
    lauf(60);
    return { w, lauf, taste, tipp, wechsel, get state(): SkaterStateName { return w.snapshot.skater.state; } };
  }

  describe(`R1 mit ${id.split(' (')[0]}`, () => {
    it('nimmt am Boden das Brett in die Hand und setzt es wieder ab', () => {
      const f = fahrt();
      f.tipp(R1);
      expect(f.state).toBe('Walk');
      f.tipp(R1);
      expect(f.wechsel).toHaveLength(2);
      expect(f.wechsel[0]).toBe('foot');
      expect(f.wechsel[1]).not.toBe('foot');
    });
    it('schaltet auch gehalten nur einmal', () => {
      const f = fahrt();
      f.taste(R1, true); f.lauf(200);
      expect(f.wechsel).toEqual(['foot']);
    });
    it('dreht in der Luft und steigt dabei nicht ab', () => {
      const f = fahrt();
      f.taste(X, true); f.lauf(50); f.taste(X, false); f.lauf(4);
      expect(f.state).toBe('Air');
      const vor = f.w.snapshot.skater.rot;
      f.taste(R1, true); f.lauf(20); f.taste(R1, false); f.lauf(4);
      expect(f.wechsel).toEqual([]);
      const nach = f.w.snapshot.skater.rot;
      expect(Math.abs(vor.x * nach.x + vor.y * nach.y + vor.z * nach.z + vor.w * nach.w)).toBeLessThan(0.9);
    });
    it('bleibt beim Ansetzen zum Sprung das Drehen', () => {
      const f = fahrt();
      f.taste(X, true); f.lauf(20); f.taste(R1, true); f.lauf(20); f.taste(X, false); f.lauf(4);
      expect(f.state).toBe('Air');
      expect(f.wechsel).toEqual([]);
    });
    it('beide Schultertasten zählen einmal, egal welche zuerst kommt', () => {
      for (const [a, b] of [[L1, R1], [R1, L1]] as const) for (const abstand of [0, 1, 5, 30]) {
        const f = fahrt();
        f.taste(a, true); f.lauf(abstand); f.taste(b, true); f.lauf(40); f.taste(a, false); f.taste(b, false); f.lauf(40);
        expect(f.wechsel, `${a} vor ${b}, ${abstand} Ticks`).toEqual(['foot']);
      }
    });
    it('L1 allein und die Tricktasten lassen ihn auf dem Brett', () => {
      const f = fahrt();
      f.tipp(L1); f.tipp(KREIS);
      expect(f.wechsel).toEqual([]);
    });
    it('steigt zu Fuß im Sprung auf, ohne sich dabei zu drehen', () => {
      const f = fahrt();
      f.tipp(R1); f.lauf(40); f.taste(X, true); f.lauf(3); f.taste(X, false); f.lauf(20);
      expect(f.state).toBe('WalkAir');
      const vor = f.w.snapshot.skater.rot;
      f.taste(R1, true); f.lauf(8);
      expect(f.wechsel).toHaveLength(2);
      const nach = f.w.snapshot.skater.rot;
      expect(Math.abs(vor.x * nach.x + vor.y * nach.y + vor.z * nach.z + vor.w * nach.w)).toBeGreaterThan(0.95);
    });
  });
}
