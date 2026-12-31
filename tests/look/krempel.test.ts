import { expect, it } from 'vitest';
import type { LevelId } from '../../src/core/types';
import { DING_ORTE } from '../../src/look/weit/dingOrte';
import { krempelFormen, stueckForm } from '../../src/render/fx/krempelFormen';

// Teile mit verschiedenen Attributen lassen sich nicht verschmelzen: Dann kommt null zurück, und die Karte stürzt beim ersten Bild ab.
it.each([...Object.keys(DING_ORTE), 'arroyo', 'training'])('%s: jedes Sammelstück und jeder Krempel hat eine Form', (id) => {
  for (const g of [stueckForm(id as LevelId), ...krempelFormen(id as LevelId)]) expect(g?.getAttribute('position').count ?? 0).toBeGreaterThan(20);
});
