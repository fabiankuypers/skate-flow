/** src/audio/atmo.ts: welche Umgebung auf welcher Karte leise im Hintergrund liegt. Ohne Eintrag gilt die Stadt. */
import type { LevelId } from '../core/types';
import type { AtmoName } from './bank';

const ATMO: Readonly<Partial<Record<LevelId, AtmoName>>> = {
  canggu: 'strand', // Brandung, ferne Roller
  kohPhangan: 'hafen', // kleine Wellen am Pier, Grillen
  sriThanu: 'strand', // dieselbe Brandung, ruhige Bucht
  laternenbucht: 'hafen', // kleine Wellen am Kai, Grillen
  ubud: 'tal', // Insekten, Frösche, Bach
  uluwatu: 'klippe', // Brandung tief unten, Wind
  regenbogen: 'druckerei', // Höhenwind, laufendes Papier, ferne Walzen
};

export function atmoVon(karte: LevelId): AtmoName {
  return ATMO[karte] ?? 'stadt';
}
