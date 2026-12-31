/** src/mehr/werte.ts: die Reglerwerte aus core/tuning/mehr.ts als einfache Zahlen, dazu die Regel der Welt für alle Spielarten hier. */
import { MEHR_TUNING } from '../core/tuning/mehr';
import type { WeltRegel } from '../sim/types';

export type MehrWerte = { -readonly [K in keyof typeof MEHR_TUNING]: number };
export const M = Object.fromEntries(Object.entries(MEHR_TUNING).map(([k, v]) => [k, v[0]])) as MehrWerte;
/** Die ganze Karte zählt, alles bleibt offen, nichts läuft über. */
export const REGEL: WeltRegel = { offen: true, zaehlt: () => true, faktor: () => 1, wasser: () => null, watenM: 1, trocken: (_t, pos) => ({ pos, dir: { x: 0, y: 0, z: -1 } }) };
