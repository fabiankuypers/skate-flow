/** src/save/career.ts: Spielstand nach einem Lauf fortschreiben (rein, nie während der Simulation). */
import type { EventOf } from '../core/events';
import type { BoardConfig, GameOptions } from '../core/types';
import { isMapId } from '../data/maps';
import type { SaveData } from './types';

/** Ziele sammeln sich über alle Läufe, Bestwerte behalten das Maximum. Übungsplätze ändern nichts. */
export function applyRunEnd(save: SaveData, runEnd: EventOf<'runEnd'>): SaveData {
  const id = runEnd.levelId;
  if (!isMapId(id)) return save;
  const c = save.career;
  const goals = runEnd.mode === 'career' ? [...new Set([...c.goals[id], ...runEnd.goalsCompleted])] : c.goals[id];
  return {
    ...save,
    career: {
      ...c,
      goals: { ...c.goals, [id]: goals },
      bestScores: { ...c.bestScores, [id]: Math.max(c.bestScores[id], runEnd.score) },
      bestCombos: { ...c.bestCombos, [id]: Math.max(c.bestCombos[id], runEnd.bestCombo) },
    },
  };
}

export const withBoard = (save: SaveData, board: BoardConfig): SaveData => ({ ...save, board });
export const withOptions = (save: SaveData, options: GameOptions): SaveData => ({ ...save, options });
