import type { BuiltLevel } from '../levels/types';
import type { Kit } from './kit';
import type { LookTheme } from './theme';
import { platzFrei } from './weit/bau';
import { kantenspuren } from './kantenspur';
import { bemalteRampen, rampenSpuren } from './ortBau';
import { DING_ORTE } from './weit/dingOrte';
import { einrichten } from './weit/einrichtung';
import { MENGE_ORTE } from './weit/mengeOrte';
import { parkinseln } from './weit/parkinseln';
import { wandzeug } from './weit/wandzeug';

/** Karten mit Betonrampen und wie oft dort jemand gesprüht hat. */
const BEMALT: Partial<Record<string, number>> = { arroyo: 0.92, stahlwerk: 0.7, galleria: 0.6 };
const SPUREN: Partial<Record<string, number>> = { arroyo: 0.5, northside: 0.2, stahlwerk: 0.5, canggu: 0.45, kohPhangan: 0.45, ubud: 0.12, sriThanu: 0.1, laternenbucht: 0.1, uluwatu: 0.25 };

/** Kulisse einer Karte in den Baukasten legen: im Spiel (scene.ts), in den Tests und in dev/rail-probe.ts derselbe Weg. */
export function ankleiden(k: Kit, built: BuiltLevel, theme: LookTheme): void {
  k.tausch = theme.stoffe ?? null;
  k.merkeGleise(built.rails.filter((r) => r.kind !== 'coping').map((r) => r.points));
  k.linien = built.rails.map((r) => r.points);
  k.belegt = [
    ...(DING_ORTE[built.def.id] ?? []).map((o) => [o[0]!, o[1]!, o[2]!, [2.9, 1.7, 1.1, 0.8][o[4]!] ?? 1.2] as const),
    ...(MENGE_ORTE[built.def.id] ?? []).map((o) => [o[0], o[1], o[2], 0.9] as const),
  ];
  if (theme.weit) platzFrei(k, built);
  theme.dress(k, built);
  k.sperren = [];
  k.leinen = [];
  theme.weit?.(k, built);
  const spuren = SPUREN[built.def.id];
  if (spuren !== undefined) rampenSpuren(k, built, spuren, built.def.id === 'ubud' || built.def.id === 'laternenbucht' || built.def.id === 'sriThanu');
  const bemalt = BEMALT[built.def.id];
  if (bemalt !== undefined) bemalteRampen(k, built, bemalt);
  kantenspuren(k, built);
  parkinseln(k, built);
  einrichten(k, built.def.id);
  wandzeug(k, built, theme);
  k.putze();
}
