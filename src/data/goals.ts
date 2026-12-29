/**
 * src/data/goals.ts: Arten von Zielen. Die Listen stehen in den Kartendateien (LevelDef.goals),
 * ausgewertet wird in src/sim/run.ts. Was in einer Kombo passieren soll, zählt erst, wenn sie gelandet ist.
 */
import type { LevelId } from '../core/types';

export type GoalCondition =
  /** Punkte am Ende des Laufs. */
  | { readonly kind: 'runScore'; readonly points: number }
  /** Eine einzelne gelandete Kombo mit so vielen Punkten. */
  | { readonly kind: 'comboScore'; readonly points: number }
  /** S-K-A-T-E in einem Lauf. */
  | { readonly kind: 'letters' }
  /** Alle genannten Gaps in einer einzigen gelandeten Kombo. */
  | { readonly kind: 'gapsInCombo'; readonly gapIds: readonly string[] }
  /** So viele verschiedene Gaps in einem Lauf. */
  | { readonly kind: 'differentGaps'; readonly count: number };

export interface GoalDef {
  /** Feste Id für Spielstände, zum Beispiel "A-Z07". */
  readonly id: string;
  readonly levelId: LevelId;
  readonly index: number;
  /** Ein ganzer Satz, der sagt, was zu tun ist. */
  readonly name: string;
  readonly condition: GoalCondition;
}
