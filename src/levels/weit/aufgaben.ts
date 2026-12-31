/**
 * src/levels/weit/aufgaben.ts: was es im Crazy-Modus zu holen gibt. Jedes Großereignis stellt eine Aufgabe. Wer sie schafft, solange es läuft,
 * bekommt seine Trophäe. Alle Trophäen zusammen ergeben das goldene Brett. In Ubud ist die Krone des Affenkönigs die erste der beiden.
 */
import { TUNING as T } from '../../core/tuning';
import type { AufgabenArt } from '../../core/types';

/** Je Karte die Aufgaben der Großereignisse 0 und 1. null = gibt es dort nicht; 'krone' = Jagd auf den König (flow/rummel.ts). */
export const AUFGABEN: Readonly<Record<string, readonly [AufgabenArt | 'krone' | null, AufgabenArt | null]>> = {
  arroyo: ['kombo', 'gaps'],
  kohPhangan: ['grind', 'luft'],
  sriThanu: ['grind', null],
  laternenbucht: ['grind', null],
  canggu: ['grind', 'kombo'],
  ubud: ['krone', 'gaps'],
  uluwatu: ['luft', 'grind'],
  regenbogen: ['gaps', 'grind'],
  kronenturm: ['luft', 'grind'],
  oper: ['kombo', 'luft'],
  westside: ['grind', 'gaps'],
  stahlwerk: ['grind', 'kombo'],
  galleria: ['gaps', 'grind'],
  northside: ['luft', 'kombo'],
};

/** So viel ist beim ersten Versuch zu schaffen: Punkte, Meter, Meter Flughöhe, Gaps. */
export const SOLL: Readonly<Record<AufgabenArt, () => number>> = {
  kombo: () => T.F_AUFGABE_KOMBO, grind: () => T.F_AUFGABE_GRIND_M, luft: () => T.F_AUFGABE_LUFT_M, gaps: () => T.F_AUFGABE_GAPS,
};

/** Auf diesen Karten stehen im Großereignis alle Schienen unter Strom. */
export const ALLES_STROM: ReadonlySet<string> = new Set(['sriThanu', 'stahlwerk']);

/** Alle Trophäen als „karte:nr“. */
export const TROPHAEEN: readonly string[] = Object.entries(AUFGABEN).flatMap(([k, a]) => a.flatMap((e, i) => (e ? [`${k}:${i}`] : [])));

interface Stand { readonly krone: boolean; readonly trophaeen: readonly string[] }
export const hatTrophaee = (s: Stand, id: string): boolean => (id === 'ubud:0' ? s.krone : s.trophaeen.includes(id));
export const trophaeenZahl = (s: Stand, karte?: string): number => TROPHAEEN.filter((id) => (!karte || id.startsWith(`${karte}:`)) && hatTrophaee(s, id)).length;
export const trophaeenVon = (karte: string): number => TROPHAEEN.filter((id) => id.startsWith(`${karte}:`)).length;
/** Trophäen einer Karte als Bitmaske für den Fahrkern: Offene Ereignisse kommen zuerst. */
export const trophaeenMaske = (s: Stand, karte: string): number => [0, 1].reduce((m, i) => m | (hatTrophaee(s, `${karte}:${i}`) ? 1 << i : 0), 0);
export const goldenesBrett = (s: Stand): boolean => TROPHAEEN.every((id) => hatTrophaee(s, id));
