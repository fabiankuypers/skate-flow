// tests/saveCareer.test.ts: was nach einem Lauf im Spielstand landet.
import { describe, expect, it } from 'vitest';
import type { EventOf } from '../src/core/events';
import { applyRunEnd } from '../src/save/career';
import { DEFAULT_SAVE } from '../src/save/types';

function runEnd(patch: Partial<EventOf<'runEnd'>> = {}): EventOf<'runEnd'> {
  return { type: 'runEnd', tick: 14400, levelId: 'arroyo', mode: 'career', score: 12000, bestCombo: 3000, goalsCompleted: [], letters: [], macguffin: false, ...patch };
}

describe('applyRunEnd', () => {
  it('sammelt Ziele ohne Doppelte und behält beste Punkte und beste Kombo', () => {
    let save = applyRunEnd(DEFAULT_SAVE, runEnd({ goalsCompleted: ['A-Z01', 'A-Z05'], score: 20000, bestCombo: 4000 }));
    expect(save.career.goals.arroyo).toEqual(['A-Z01', 'A-Z05']);
    save = applyRunEnd(save, runEnd({ goalsCompleted: ['A-Z05', 'A-Z07'], score: 15000, bestCombo: 9000 }));
    expect(save.career.goals.arroyo).toEqual(['A-Z01', 'A-Z05', 'A-Z07']);
    expect(save.career.bestScores.arroyo).toBe(20000);
    expect(save.career.bestCombos.arroyo).toBe(9000);
    expect(save.career.goals.ubud).toEqual([]);
  });

  it('freies Fahren behält Bestwerte, zählt aber keine Ziele', () => {
    const save = applyRunEnd(DEFAULT_SAVE, runEnd({ mode: 'free', goalsCompleted: ['A-Z01'], score: 5000 }));
    expect(save.career.goals.arroyo).toEqual([]);
    expect(save.career.bestScores.arroyo).toBe(5000);
  });

  it('ein Lauf auf dem Übungsplatz ändert nichts', () => {
    expect(applyRunEnd(DEFAULT_SAVE, runEnd({ levelId: 'training', score: 99999, goalsCompleted: ['x'] }))).toBe(DEFAULT_SAVE);
  });
});
