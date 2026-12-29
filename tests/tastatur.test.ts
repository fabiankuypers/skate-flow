/** Fn am Mac: Chrome meldet nur, dass aus einer Pfeiltaste Bild auf, Bild ab, Pos1 oder Ende wird. */
import { describe, expect, it } from 'vitest';
import { createKeyboardMouseDevice } from '../src/input/devices';

function keyboard() {
  const on = new Map<string, (e: unknown) => void>();
  const target = { document: {}, addEventListener: (n: string, f: (e: unknown) => void) => void on.set(n, f), removeEventListener: () => undefined };
  const dev = createKeyboardMouseDevice(target as unknown as Window);
  const send = (type: 'keydown' | 'keyup', code: string, repeat = false, key = ''): void => on.get(type)?.({ code, key, repeat, timeStamp: 1, target: null, preventDefault: () => undefined });
  return { send, look: () => dev.poll(0) };
}

describe('Fn und Pfeiltaste', () => {
  it('zählt als Richtung und Ausrichten zugleich', () => {
    const k = keyboard();
    k.send('keydown', 'Home');
    let s = k.look();
    expect([s.dpad, s.held.nollie]).toEqual(['L', true]);
    k.send('keyup', 'Home');
    s = k.look();
    expect([s.dpad, s.held.nollie]).toEqual(['N', false]);
  });

  it('Fn mitten im Halten: kein Pfeil bleibt hängen, egal unter welchem Namen er losgelassen wird', () => {
    for (const up of ['PageUp', 'ArrowUp']) {
      const k = keyboard();
      k.send('keydown', 'ArrowUp');
      k.send('keydown', 'PageUp', true);
      let s = k.look();
      expect([s.dpad, s.held.nollie]).toEqual(['U', true]);
      k.send('keyup', up);
      s = k.look();
      expect([s.dpad, s.held.nollie]).toEqual(['N', false]);
    }
  });

  it('Strg, Y und ein gemeldetes Fn richten aus', () => {
    for (const [code, key] of [['ControlLeft', 'Control'], ['KeyZ', 'y'], ['', 'Fn']] as const) {
      const k = keyboard();
      k.send('keydown', code, false, key);
      expect(k.look().held.nollie).toBe(true);
      k.send('keyup', code, false, key);
      expect(k.look().held.nollie).toBe(false);
    }
  });
});
