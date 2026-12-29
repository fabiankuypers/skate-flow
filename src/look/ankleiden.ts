/** Kulisse einer Karte in den Baukasten legen: im Spiel (scene.ts), in den Tests und in dev/rail-probe.ts derselbe Weg. */
import type { BuiltLevel } from '../levels/types';
import type { Kit } from './kit';
import type { LookTheme } from './theme';
import { platzFrei } from './weit/bau';

export function ankleiden(k: Kit, built: BuiltLevel, theme: LookTheme): void {
  k.merkeGleise(built.rails.filter((r) => r.kind !== 'coping').map((r) => r.points));
  if (theme.weit) platzFrei(k, built);
  theme.dress(k, built);
  k.sperren = [];
  k.leinen = [];
  theme.weit?.(k, built);
  k.putze();
}
