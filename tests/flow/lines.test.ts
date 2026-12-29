import { describe, expect, it } from 'vitest';
import { ARROYO } from '../../src/levels/arroyo';
import { buildLevel } from '../../src/levels/builder';
import { validateLevel } from '../../src/levels/validate';
import { grindHops, LINES, type LineResult, rideLine } from './lines';

/** Reproduzierbare Streuung: Startversatz ±0,25 m, jeder Absprung für sich ±33 ms, andere Balance je Lauf. */
const spread = (i: number, k: number): number => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};
const MIN_SPEED = 9;
const tell = (name: string, runs: readonly LineResult[], good: readonly LineResult[]): void => {
  const speeds = good.map((r) => r.minGate);
  console.log(`${name}: ${good.length}/${runs.length}, Tempo am Tor ab ${Math.min(...speeds).toFixed(1)} m/s`,
    runs.filter((r) => !good.includes(r)).map((r) => `${r.why.slice(0, 120)} | ${r.minGate.toFixed(1)} m/s @ ${r.log.at(-1)}`));
};

/** Gestandene Tricks der Art: begonnen und mit derselben Id sauber beendet. */
const landed = (r: LineResult, kind: 'flip' | 'grab'): number => {
  const open: string[] = [];
  let n = 0;
  for (const e of r.rider.events) {
    if (e.type === 'trickStart' && e.category === kind) open.push(e.trickId);
    if (e.type === 'trickLand') {
      const at = open.indexOf(e.trickId);
      if (at >= 0) {
        open.splice(at, 1);
        n += 1;
      }
    }
  }
  return n;
};

describe('Arroyo', () => {
  it('ist gültig: Kanten, Schienen, Flächen', () => {
    expect(validateLevel(ARROYO, buildLevel(ARROYO)).map((x) => x.message)).toEqual([]);
  });

  it('hat mindestens 25 benannte Gaps mit eindeutigen Ids', () => {
    expect(ARROYO.gaps.length).toBeGreaterThanOrEqual(25);
    expect(new Set(ARROYO.gaps.map((g) => g.id)).size).toBe(ARROYO.gaps.length);
  });

  for (const l of LINES) {
    it(`${l.name}: zwei Runden am Stück in einer Kombo, 20 gestreute Läufe`, () => {
      const runs = Array.from({ length: 20 }, (_, i) => rideLine(l, { dz: 0.25 * spread(i, 1), jitterMs: 33, seed: i + 1, laps: 2 }));
      const good = runs.filter((r) => r.ok && Math.abs(r.gateDeg) <= 8 && r.minGate >= MIN_SPEED);
      tell(l.name, runs, good);
      expect(good.length).toBeGreaterThanOrEqual(16);
    });

    for (const trick of ['flip', 'grab'] as const) {
      it(`${l.name}: mit ${trick} auf jedem freien Sprung`, () => {
        const runs = Array.from({ length: 10 }, (_, i) => rideLine(l, { jitterMs: 20, seed: i + 1, trick }));
        const good = runs.filter((r) => r.ok && r.minGate >= MIN_SPEED && landed(r, trick) === r.tricksPlanned);
        tell(`${l.name} ${trick}`, runs, good);
        expect(runs[0]!.tricksPlanned).toBeGreaterThan(0);
        expect(good.length).toBeGreaterThanOrEqual(8);
      });
    }

    it(`${l.name}: jede verpasste Schiene kostet die Kombo, nicht die Runde`, () => {
      for (let miss = 0; miss < grindHops(l); miss++) {
        const runs = Array.from({ length: 7 }, (_, i) => rideLine(l, { seed: i + 1, dz: 0.25 * spread(i, 2), miss }));
        expect(runs.every((r) => r.missed || !r.ok), `Anfahrt ${miss} wirklich verpasst`).toBe(true);
        const good = runs.filter((r) => r.ok && r.missed && r.minGate >= MIN_SPEED);
        tell(`${l.name} ohne Schiene ${miss} (Kombo riss ${runs.filter((r) => r.broken > 0).length}x)`, runs, good);
        expect(good.length, `Anfahrt ${miss}`).toBeGreaterThanOrEqual(6);
      }
    });
  }

  it('Gegenprobe: ohne Trick-Taste zählt keine Trickfahrt', () => {
    const r = rideLine(LINES[0]!, { trick: 'flip', mute: true });
    expect(r.ok).toBe(true);
    expect(landed(r, 'flip')).toBeLessThan(r.tricksPlanned);
  });

  // Vom Nordbogen (z 46) sind Galerie und Flussteiler je 4 m entfernt, vom Südbogen (z 54) Flussteiler und Drähte.
  for (const l of LINES.filter((x) => x.back !== (x.up === 'N' ? 'D' : 'G'))) {
    it(`${l.name} über die Dachgeländer: ganze Runde in einer Kombo`, () => {
      const runs = Array.from({ length: 10 }, (_, i) => rideLine(l, { jitterMs: 33, seed: i + 1, roof: true }));
      const good = runs.filter((r) => r.ok && r.minGate >= MIN_SPEED && r.names.some((x) => x.startsWith('DACHSPRUNG')));
      tell(`${l.name} Dachgeländer`, runs, good);
      expect(good.length).toBeGreaterThanOrEqual(8);
    });
  }
});
