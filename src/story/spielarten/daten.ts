import type { Auftrag } from '../kapitel';
import { wege, startS, ende } from './wege';
/** Kennung, Regel, Ziel, Eingabe, Etappen, Kronenzeit, Limit und gemessene Fahrzeit (Sekunden). */
export const WEST = [
  [
    'K5_M01',
    'taxi',
    'Hol die Sandwichkiste vom fahrenden Taxi.',
    'Häng dich mit V ans Taxi und lenk durch die grünen Pylonen. Spring am Pfeil aufs Dach.',
    11,
    31,
    45,
    26.17,
  ],
  [
    'K5_M02',
    'daecher',
    'Spring über zwölf Taxidächer, ohne den Boden zu berühren.',
    'Lenk zum nächsten Dach und lass die Leertaste am Pfeil los.',
    12,
    32,
    46,
    27.1,
  ],
  ['K5_M03', 'kugel', 'Flieh vor der Discokugel bis zum Brunnen.', 'Halte die Leertaste und lass sie am Pfeil los, um über die Schranke zu springen.', 8, 33, 49, 28.78],
  [
    'K5_M04',
    'essen',
    'Wirf allen acht Fahrern im Sprung ein Sandwich zu.',
    'Spring neben jeder ausgestreckten Hand.',
    8,
    34,
    52,
    27.63,
  ],
  [
    'K5_M05',
    'reifen',
    'Kegle mit dem Reifen drei Reihen Pylonen um.',
    'Ramm den Reifen mit Schwung, dann rollt er in die Pylonen.',
    3,
    34,
    55,
    27.72,
  ],
  [
    'K5_M06',
    'fahne',
    'Bring den Schwamm über die Taxirampen aufs Dach.',
    'Lenk auf jede grüne Motorhaube. Sie wirft dich aufs nächste Dach.',
    9,
    37,
    59,
    29.79,
  ],
  [
    'K5_TF',
    'rennen',
    'Schlag beide Ferro-Zwillinge im Rennen ins Erdgeschoss.',
    'Überhole beide Brüder und schnapp dir dabei mit V ihre Mützen.',
    4,
    64,
    70,
    54.75,
  ],
] as const;
export type Art = (typeof WEST)[number][1];
export const WEST_AUFTRAEGE: Auftrag[] = WEST.map(([id, spiel, text, tipp, anzahl, gold, limit, dauer]) => {
  const bahn = wege[spiel],
    s = startS[spiel],
    p = bahn.ort(s, 0, spiel === 'daecher' ? 1.5 : 0),
    d = bahn.richtung(s),
    z = bahn.ort(ende[spiel]);
  return {
    id,
    text,
    tipp,
    tasten:
      spiel === 'taxi' || spiel === 'rennen' ? ['ollie', 'grind'] : ['ollie'],
    ist: { art: 'spiel', spiel, anzahl, gold, limit, dauer },
    start: { pos: [p.x, p.y, p.z], dir: [d.x, d.z] },
    ziel: [z.x, z.y, z.z],
  };
});
