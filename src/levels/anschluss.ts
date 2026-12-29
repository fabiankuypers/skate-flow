/**
 * src/levels/anschluss.ts: Anschluss-Rails. Hinter jedem Wurf und jedem Portal fängt eine Rail den Flug auf und führt auf die nächste
 * Linie, damit die Kombo weiterläuft. Geplant und nachgefahren von dev/anschluss-plan.ts, bewacht von tests/flow/anschluss.test.ts.
 */
import type { LevelId } from '../core/types';
import type { LevelDef, RailDef } from './types';
import { bogen } from './weit/basis';
import { PUNKTE } from './anschlussPunkte';

export const ANSCHLUSS: Partial<Record<LevelId, readonly RailDef[]>> = Object.fromEntries(
  Object.entries(PUNKTE).map(([karte, liste]) => [karte, Object.entries(liste).map(([id, p]): RailDef => ({ id, kind: 'rail', name: 'Anschluss', points: bogen(p, 0.9), tags: ['offen'] }))]),
);
export const mitAnschluss = <L extends LevelDef>(def: L): L => ({ ...def, rails: [...def.rails, ...(ANSCHLUSS[def.id] ?? [])] });
