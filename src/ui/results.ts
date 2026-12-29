/** src/ui/results.ts: aus dem Ende eines Laufs die Ergebniskarte bauen (rein, getestet). */
import { t } from '../core/sprache';
import { LETTERS } from '../core/types';
import { isMapId } from '../data/maps';
import { formatScore } from './format';
import type { BuildRunResults } from './types';

export const buildRunResults: BuildRunResults = (e, before, after, goals) => {
  const id = isMapId(e.levelId) ? e.levelId : null;
  const done = new Set(id ? after.career.goals[id] : []);
  const open = e.mode === 'career' ? [...goals].sort((a, b) => a.index - b.index).find((g) => !done.has(g.id)) : undefined;
  let distance = '';
  if (open) {
    const c = open.condition;
    if (c.kind === 'runScore') distance = t('Dir haben {n} Punkte gefehlt.', { n: formatScore(c.points - e.score) });
    else if (c.kind === 'comboScore') distance = t('Deiner besten Kombo haben {n} Punkte gefehlt.', { n: formatScore(c.points - e.bestCombo) });
    else if (c.kind === 'letters') distance = t('Dir fehlen noch: {liste}.', { liste: LETTERS.filter((l) => !e.letters.includes(l)).join(', ') });
  }
  return {
    levelId: e.levelId,
    mode: e.mode,
    score: e.score,
    bestCombo: e.bestCombo,
    newBestScore: id !== null && e.score > before.career.bestScores[id],
    newBestCombo: id !== null && e.bestCombo > before.career.bestCombos[id],
    goalsCompleted: goals.filter((g) => e.goalsCompleted.includes(g.id)),
    nextGoal: open ? { name: open.name, distance } : null,
  };
};
