import { describe, expect, it } from 'vitest';
import { TRAINING } from '../../src/levels/training';
import { N, Rider } from './harness';

/** Flip `vorS` Sekunden vor dem Loslassen der Leertaste drücken. */
const flips = (vorS: number) => {
  const r = new Rider(TRAINING, 1).at({ x: 55, y: 0, z: 130 }, N, 8);
  r.press('ollie').run(0.4);
  r.dir = 'L';
  r.press('flip').run(0.02);
  r.release('flip');
  r.dir = 'N';
  r.run(Math.max(0, vorS - 0.02));
  r.release('ollie').run(1.2);
  return r.ev('trickStart').length;
};

describe('Trick-Vorpuffer', () => {
  it('nimmt einen Flip an, der kurz vor dem Absprung gedrückt wird', () => {
    expect(flips(0.02)).toBe(1);
    expect(flips(0.1)).toBe(1);
  });
  it('vergisst einen Druck, der lange vor dem Absprung kam', () => {
    expect(flips(0.4)).toBe(0);
  });
});
