import { describe, expect, it } from 'vitest';
import { uhrSchlag } from '../src/core/uhr';

describe('Stoppuhr zu Fuß', () => {
  const schlaege = (von: number, bis: number): number => uhrSchlag(bis, 5) - uhrSchlag(von, 5);
  it('tickt erst ruhig, dann doppelt und zuletzt viermal so schnell', () => {
    expect(schlaege(5, 2)).toBe(6);
    expect(schlaege(2, 1)).toBe(4);
    expect(schlaege(1, 0)).toBe(8);
  });
  it('zählt nur vorwärts, je Schritt höchstens einen Schlag', () => {
    let alt = uhrSchlag(5, 5);
    for (let i = 1; i <= 600; i++) {
      const n = uhrSchlag(5 - i / 120, 5);
      expect(n - alt === 0 || n - alt === 1).toBe(true);
      alt = n;
    }
  });
});
