/** src/turnier/fahrer.ts: wer antritt. Namen nur aus dem Drehbuch. Wer dort keinen Namen hat, heißt nach Crew und Nummer. */
import type { CrewId, Fahrer, RegelArt, RundeDef, Stil } from './typen';

export interface Crew { readonly id: CrewId; readonly name: string; readonly kurz: string; readonly farbe: string }
export const CREWS: Readonly<Record<CrewId, Crew>> = {
  tiles: { id: 'tiles', name: 'The Tiles', kurz: 'Tiles', farbe: '#1fb8b4' },
  prime: { id: 'prime', name: 'PRIME', kurz: 'PRIME', farbe: '#ff2f92' },
  shift: { id: 'shift', name: 'The Shift', kurz: 'Shift', farbe: '#ff6a13' },
  cab44: { id: 'cab44', name: 'Cab 44', kurz: 'Cab 44', farbe: '#ffd21c' },
  box: { id: 'box', name: 'The Box Seats', kurz: 'Box Seats', farbe: '#8c1c3a' },
  roth: { id: 'roth', name: 'House Roth', kurz: 'House Roth', farbe: '#e8ecf0' },
  block9: { id: 'block9', name: 'Block 9', kurz: 'Block 9', farbe: '#d9b24a' },
};
export const SPIELER = 'sub';

const f = (id: string, name: string, crew: CrewId, stil: Stil, staerke: number, bild?: string): Fahrer => ({ id, name, crew, stil, staerke, ...(bild ? { bild } : {}) });
const STARS: readonly Fahrer[] = [
  f(SPIELER, 'SUB', 'block9', 'gemischt', 0.5),
  f('kaiser', 'Kaiser', 'tiles', 'gross', 0.8, 'kaiser'), f('val', 'Val', 'prime', 'sicher', 0.84, 'val'), f('breaker', 'Breaker', 'shift', 'gross', 0.88, 'breaker'),
  f('ferro1', 'Lio Ferro', 'cab44', 'wild', 0.8, 'ferro'), f('ferro2', 'Nino Ferro', 'cab44', 'wild', 0.76, 'ferro'), f('maestro', 'Maestro', 'box', 'sicher', 0.92, 'maestro'),
  f('cass', 'Cass Roth', 'roth', 'sicher', 1, 'cass'), f('pitt', 'Pitt', 'block9', 'gemischt', 0.18, 'pitt'), f('wanda', 'Wanda', 'block9', 'wild', 0.5, 'wanda'),
];
/** Jede Crew bringt vier Fahrer: der Rest heißt nach Crew und Nummer. */
const REST: readonly Fahrer[] = (['tiles', 'prime', 'shift', 'cab44', 'box', 'roth'] as const).flatMap((c) => (c === 'cab44' ? [3, 4] : [2, 3, 4]).map((n) => f(`${c}${n}`, `${CREWS[c].kurz} ${n}`, c, (['gemischt', 'sicher', 'wild', 'gross'] as const)[n % 4]!, { tiles: 0.34, prime: 0.42, shift: 0.46, cab44: 0.44, box: 0.52, roth: 0.6, block9: 0.2 }[c] - (n - 2) * 0.1)));
export const FAHRER: readonly Fahrer[] = [...STARS, ...REST];
const nach = new Map(FAHRER.map((e) => [e.id, e]));
nach.set('neun', f('neun','Block 9','block9','sicher',0.27));
export function fahrer(id: string): Fahrer {
  const e = nach.get(id);
  if (!e) throw new Error(`Fahrer ${id} gibt es nicht`);
  return e;
}

export const REGEL_NAMEN: Readonly<Record<RegelArt, string>> = { keine: 'Ohne Hausregel', wasser: 'Das Wasser steigt', licht: 'Nur im Scheinwerfer' };
export const REGEL_TEXT: Readonly<Record<RegelArt, string>> = {
  keine: 'Alle Tricks zählen, überall auf der Karte.',
  wasser: 'Die Karte läuft langsam voll. Wer ins Wasser fällt, verliert seine Kombo.',
  licht: 'Tricks zählen nur im Lichtkegel, und der wandert.',
};

export const RUNDEN_NAMEN: Readonly<Record<RundeDef['id'], string>> = { quali: 'Vorlauf', viertel: 'Viertelfinale', halb: 'Halbfinale', finale: 'Finale' };
