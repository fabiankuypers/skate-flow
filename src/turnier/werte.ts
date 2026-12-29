/** src/turnier/werte.ts: die Stellschrauben des Turniers an einem Ort. Die Punkte sind an echten Läufen geeicht (60 s: meist 5.000 bis 80.000, sehr gute über 200.000). */
import type { MapId } from '../core/types';
import type { Stil, Stufe } from './typen';

/** Punktspanne für 60 Sekunden: [schwächster Fahrer von, bis], [stärkster von, bis]. Dazwischen nach Stärke. Fest: Niemand wird schneller, weil der Spieler führt. */
export const SPANNE: Readonly<Record<Stufe, readonly [readonly [number, number], readonly [number, number]]>> = {
  leicht: [[800, 4000], [9000, 26000]],
  normal: [[2500, 11000], [34000, 85000]],
  schwer: [[12000, 40000], [150000, 380000]],
};
export interface StilWerte { /** Kombos je Minute. */ readonly kombos: number; /** Wie oft eine Kombo im Sturz endet, je Stufe. */ readonly sturz: Readonly<Record<Stufe, number>>; /** Teil der Spanne, der genutzt wird. */ readonly spanne: readonly [number, number] }
export const STILE: Readonly<Record<Stil, StilWerte>> = {
  gross: { kombos: 4, sturz: { leicht: 0.3, normal: 0.2, schwer: 0.1 }, spanne: [0, 1] },
  sicher: { kombos: 7, sturz: { leicht: 0.12, normal: 0.05, schwer: 0.02 }, spanne: [0.35, 0.75] },
  wild: { kombos: 8, sturz: { leicht: 0.5, normal: 0.4, schwer: 0.28 }, spanne: [0, 1] },
  gemischt: { kombos: 6, sturz: { leicht: 0.32, normal: 0.22, schwer: 0.12 }, spanne: [0.1, 0.9] },
};
/** Wasserstand je Karte in Metern: am Anfang und am Ende der letzten Runde. Fehlt eine Karte, ist sie zu flach: Dort bliebe kein trockener Platz. */
export const WASSER: Partial<Record<MapId, readonly [number, number]>> = { northside: [-3.2, -0.6], arroyo: [-0.6, 3.25], kohPhangan: [-1.9, 0.6], ubud: [-0.9, 1.75], canggu: [-0.8, 1.2], uluwatu: [-0.9, 5.2] };
export const TURNIER = {
  /** So tief darf man im Wasser stehen, bevor es einen umreißt (m). */
  WATEN_M: 0.16,
  /** Trocken heißt: so hoch über dem Wasser (m). */
  TROCKEN_M: 0.45,
  /** Nach dem Platscher taucht der Gegner nach so vielen Sekunden auf dem nächsten trockenen Stück auf. */
  PLATSCH_S: 1.6,
  LICHT_R_M: 12.5,
  /** Der Lichtkegel fährt und wartet im Wechsel (s) und schafft dabei so viele Meter. */
  LICHT_FAHRT_S: 5, LICHT_HALT_S: 4, LICHT_WEG_M: 42,
  MOMENT_AB: 0.6, MOMENT_S: 10, MOMENT_MULT: 2,
  /** Aufmerksamkeit am Anfang je Status 0 bis 4. */
  STATUS_AUF: [0.02, 0.12, 0.26, 0.38, 0.5] as readonly number[],
  /** Eine Kombo mit so viel Anteil an einer guten Minute dreht die meisten Köpfe. */
  AUF_KOMBO: 0.42, AUF_ALT: 0.12, AUF_STURZ: 0.16, AUF_ABKLINGEN: 0.006,
  /** Publikum stehlen: so lange nach der Kombo des Gegners (s), so nah an seiner Spur (m), über mindestens so viele Meter. */
  KLAU_S: 14, KLAU_NAH_M: 5.5, KLAU_WEG_M: 14,
  VORLAUF_S: 3,
  /** Ab so vielen Punkten ist eine Kombo Mika einen Satz wert. */
  GUTE_KOMBO: 8000,
  STURZ_BREMS_S: 1.1, STURZ_LIEGT_S: 0.5, ANLAUF_S: 1.5,
} as const;
