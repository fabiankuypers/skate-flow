import type { Auftrag } from '../../kapitel';
import { TUNING as T } from '../../../core/tuning';
export const daten = [
  [
    'K6_M01',
    'piano',
    'Spiel dem Maestro die drei Melodien nach.',
    'Merk dir, welche Tasten aufleuchten. Fahr sie danach in derselben Reihenfolge ab.',
    'Der Maestro hält sich die Ohren zu!',
    31.25,
  ],
  [
    'K6_M02',
    'leise',
    'Lass das Publikum bis zum Beckenschlag schlafen.',
    'Bleib auf dem roten Teppich, meide das gelbe Licht und spring am Ende in das große Becken.',
    'Die Dame in der Loge wirft ihren Schuh!',
    31.38,
  ],
  [
    'K6_M03',
    'enten',
    'Bring sieben Küken zum Brunnen.',
    'Fahr zu jedem Küken, dann folgt es dir. Spring am Ende in den Brunnen.',
    'Die Küken laufen zurück!',
    32.83,
  ],
  [
    'K6_TQ',
    'probe',
    'Hol im Vorlauf mehr Punkte als die Logenplätze.',
    'Zeig bei jedem Sprung einen anderen Trick. Jeder Trick zählt nur einmal.',
    'Die Logenplätze gewinnen diesen Lauf.',
    28,
  ],
  [
    'K6_M04',
    'szene',
    'Hol in jedem Bühnenbild zwei goldene Sterne.',
    'Fahr auf den Stern zu und spring mitten hindurch.',
    'Jetzt steckt dein Kopf in der Sonne!',
    26.31,
  ],
  [
    'K6_M05',
    'torte',
    'Bring mindestens zwei Stockwerke Torte zur Loge.',
    'Halte die Leertaste, lenk sanft und weich den Kellnern aus.',
    'Jetzt bist du die Torte!',
    35.81,
  ],
  [
    'K6_M06',
    'licht',
    'Löse vier Seile und schwing zur Fahne.',
    'Fahr durch die vier Winden, spring auf den Leuchter und lass dich von ihm zur Fahne schwingen.',
    'Der Leuchter setzt dich im Graben ab.',
    23.5,
  ],
  [
    'K6_TF',
    'finale',
    'Überbiete den Maestro mit verschiedenen Tricks.',
    'Drück bei jedem Sprung C mit einer anderen Pfeiltaste. In Runde 2 drückst du oben an jeder Rampe ← und C.',
    'Der Maestro bittet um eine Zugabe.',
    30.51,
  ],
  [
    'K6_M07',
    'cass',
    'Halte so lange mit Cass mit, wie du kannst.',
    'Fahr durch die Torbögen bis zum Brunnen.',
    'Cass war schneller. Das gehört zur Geschichte.',
    25.2,
  ],
] as const;
export type Aufgabe = (typeof daten)[number][1];
export type Rolle = Aufgabe | 'takt';
function ort(x: number, y: number, z: number, dx: number, dz: number, anzahl: number, a = x, b = y, c = z) {
  return { pos: { x, y, z }, dir: { x: dx, y: 0, z: dz }, anzahl, ziel: { x: a, y: b, z: c } };
}
export const startorte = {
  piano: ort(72, 1, 200, 1, 0, 15, 112, 4, 170),
  leise: ort(113, 5, 157, 0, -1, 4, 119, 5, 31),
  enten: ort(135, 5, 141, -1, 0, 8, 112, 0.66, 240),
  probe: ort(58, 1.8, 192, 1, 0, 7),
  szene: ort(98, 5, 34, 1, 0, 8, 112, 5, 34),
  torte: ort(179, 5, 24, -1, 0, 5, 43, 10, 69),
  licht: ort(150, 5, 129, -1, 0, 7, 172, 20, 111),
  finale: ort(159, 5, 40, -1, 0, 13, 112, 5, 59),
  takt: ort(112, 2.4, 68, 0, -1, 6),
  cass: ort(37, 30, 35, 1, 0, 9, 112, 0, 226),
};
export const OPER_AUFTRAEGE: Auftrag[] = daten.map(([id, spiel, text, tipp, , dauer]) => {
  const { pos: p, dir: d, ziel: z, anzahl } = startorte[spiel];
  return {
    id,
    text,
    tipp,
    tasten: ['ollie'],
    start: { pos: [p.x, p.y, p.z], dir: [d.x, d.z] },
    ziel: [z.x, z.y, z.z],
    ist: {
      art: 'oper',
      spiel,
      anzahl,
      dauer,
      gold: dauer + 6,
      limit: spiel === 'cass' ? T.OP_CASS : 65,
      punkte: spiel === 'probe' || spiel === 'finale',
    },
  };
});
