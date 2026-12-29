import type { Auftrag } from '../../kapitel';
export function ort(x: number, y: number, z: number, dx = 1, dz = 0) {
  return { pos: { x, y, z }, dir: { x: dx, y: 0, z: dz } };
}
export const orte = {
  brett: ort(130, 6, 17, -1),
  teig: ort(19, 0, 62),
  jagd: ort(59, 1.5, 17, -1, 0),
  bad: ort(40, 9.7, 4, 0, 1),
  stapel: ort(45, 0, 60),
  funk: ort(133, 6, 47, 0, 1),
  blitz: ort(13, 0, 36),
};
export type Spiel = keyof typeof orte;
export const daten = [
  [
    'brett',
    'Bring das halbe Brett nach Hause.',
    'Halte den Zeiger mit kurzem ↑ und ↓ in der Mitte und lenk an den Gullys vorbei.',
    'Die Taube fährt jetzt allein weiter!',
    6,
    30.71,
    63,
    '🛹',
  ],
  [
    'teig',
    'Roll den Teig auf drei Meter Durchmesser.',
    'Roll mit der Kugel über alles, was leuchtet. Mach einen Bogen um die Säulen.',
    'Die Säule klebt am Teig. Du auch!',
    13,
    31.87,
    68,
    '🍅',
  ],
  [
    'jagd',
    'Hol fünf Sandwiches von den Möwen zurück.',
    'Spring gegen die Möwe und fahr dann unter das fallende Sandwich.',
    'Die Möwe kaut extra langsam.',
    5,
    24.89,
    66,
    '🪶',
  ],
  [
    'bad',
    'Schieb Kaiser auf dem Tablett zum Beckenrand.',
    'Rutsch ins Wasser und ramm Kaisers Matratze immer wieder an, bis sie am Rand ist.',
    'Kaiser teilt sein Frühstück mit der Ente.',
    7,
    13.62,
    66,
    '🦆',
  ],
  [
    'stapel',
    'Stapel sechzig Sandwiches für die Nachtschicht.',
    'Spring durch jedes leuchtende Sandwichteil. Lenk sanft, sonst kippt der Stapel.',
    'Breaker beißt in den Stiefel und nickt.',
    60,
    30.43,
    69,
    '🥪',
  ],
  [
    'funk',
    'Verbinde alle drei Antennen auf dem Dach.',
    'Halte V und fahr halb um jeden Mast. Weich den Wachen aus und spring am Ende zum Radio.',
    'Du hängst kopfüber im Kabel!',
    4,
    30.45,
    68,
    '📻',
  ],
  [
    'blitz',
    'Schaff die Schnellrunde bis zur Waschanlage.',
    'Acht kurze Aufgaben. Mach sofort, was das große Zeichen zeigt.',
    'Fast! Die Tür bleibt zu.',
    8,
    32.55,
    55,
    '⚡',
  ],
] as const;
export const UNTEN: Auftrag[] = daten.map(([spiel, text, tipp, , anzahl, dauer, limit], i) => {
  const { pos: p, dir: d } = orte[spiel];
  return {
    id: 'K7_M0' + (i + 1),
    text,
    tipp,
    tasten: ['ollie'],
    start: { pos: [p.x, p.y, p.z], dir: [d.x, d.z] },
    ziel: [p.x, p.y, p.z],
    ist: { art: 'unten', spiel, anzahl, dauer, limit, gold: dauer + 6 },
  };
});
