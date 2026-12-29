/** Die Position ist der Kontaktpunkt des Boards. Bild und Auswertung benutzen dieselbe Spur. */
import { flugpunkt, KRANKATAPULT, PLAKATKATAPULT, TURMFONTAENE } from '../levels/schleudern';
import type { LauncherDef } from '../levels/types';
import type { Auftrag, Ort } from './kapitel';

export type Motiv = 'sandwich' | 'brot' | 'salat' | 'tomate' | 'kaese' | 'schinken' | 'ring' | 'schwamm' | 'broetchen';
export type Aktion =
  'spur' | 'sprung' | 'flug' | 'flip' | 'manual' | 'grind' | 'landung' | 'boden' | 'rampe' | 'pogo' | 'bonus' | 'deck' | 'abholen' | 'wende';
export interface Teil {
  readonly aktion?: Aktion;
  readonly sicher?: boolean;
  /** Hier wartet eine Riesenschleuder. */
  readonly abwurf?: boolean;
  readonly schiene?: string;
  readonly kombo?: 'manual' | 'grind' | 'flip';
  readonly strich?: number;
  readonly wechsel?: boolean;
  readonly ort: Ort;
  readonly motiv: Motiv;
  readonly r: number;
}
export interface Strecke {
  readonly teile: readonly Teil[];
  readonly gold: number;
  readonly limit?: number;
}
const teil = (ort: Ort, motiv: Motiv = 'sandwich', r = 2): Teil => ({ ort, motiv, r });
const tor = (ort: Ort, r = 1.8): Teil => teil(ort, 'ring', r);
const zutaten: Motiv[] = ['brot', 'salat', 'tomate', 'schinken', 'kaese', 'brot'];
const reihe = (orte: Ort[], r = 1): Teil[] => orte.map((o, i) => teil(o, zutaten[i % zutaten.length], r));
const fahrt = (gold: number, teile: Teil[], limit?: number): Strecke => ({ gold, teile, limit });

// Die Punkte sind in Fahrtrichtung geordnet. Gesichert wird nur im freien Auslauf.
const ring = (x: number, z: number, r = 2.4, y = 0): Teil => ({ ...tor([x, y, z], r * 1.2), aktion: 'spur' });
const sicherung = (x: number, z: number, y = 0): Teil => ({ ...ring(x, z, 2.5, y), sicher: true });
const sprung = (x: number, z: number, flip = false): Teil => ({
  ...teil([x, 1.3, z], flip ? 'kaese' : 'tomate', 2.6),
  aktion: flip ? 'flip' : 'sprung',
  strich: 5,
});
const manual = (x: number, z: number, kombo?: 'grind' | 'flip'): Teil => ({
  ...teil([x, 0, z], 'brot', 2.2),
  aktion: 'manual',
  kombo,
});
function grind(schiene: string, z: number, xs: number[], y: number, strich: number): Teil[] {
  return reihe(
    xs.map((x) => [x, y, z]),
    1.2,
  ).map((t, i) => ({ ...t, aktion: 'grind', schiene, strich: i === 0 ? strich : undefined }));
}
const deck = (ort: Ort): Teil => ({ ...teil(ort, 'schwamm', 1.6), aktion: 'deck' });
const rampe = (z: number): Teil => ({ ...ring(90, z, 2.8, 1.4), aktion: 'rampe' });
const ostKurve = [ring(126, 71, 3), ring(135, 76, 3), ring(136, 86, 3), sicherung(126, 92)];
const westKurve = [ring(29, 92), ring(18, 88, 3), ring(14, 78, 3), ring(15, 67, 3), sicherung(24, 60)];

/** Der Flug einer Schleuder: erst das Feld am Boden, dann schweben die Zutaten auf der Bahn. */
const wurf = (l: LauncherDef, bei: readonly number[]): Teil[] => [
  { ...ring((l.rect.x0 + l.rect.x1) / 2, (l.rect.z0 + l.rect.z1) / 2, 2.4, l.y), abwurf: true },
  ...bei.map((q, i): Teil => {
    const p = flugpunkt(l, q);
    return { ...teil([p.x, p.y, p.z], (['brot', 'tomate', 'kaese'] as const)[i % 3]!, 3.2), aktion: 'flug' };
  }),
];
/** Was der Spieler zählt: jede Schiene, jeder Sprung und jeder Manual einmal. Ohne Trick zählen die Ringe. Ende = letzter Halt der Übung. */
export function uebungen(teile: readonly Teil[]): readonly number[] {
  const enden: number[] = [];
  for (const [i, t] of teile.entries()) {
    const nach = teile[i + 1];
    if (t.aktion === 'flip' || (t.aktion === 'sprung' && teile[i - 1]?.aktion !== 'manual')) enden.push(i); // Der Absprung aus dem Manual gehört zum Manual.
    else if ((t.aktion === 'grind' && nach?.schiene !== t.schiene) || (t.aktion === 'manual' && nach?.aktion !== 'manual')) enden.push(i);
  }
  return enden.length ? enden : [...teile.keys()];
}
export function strecke(a: Auftrag): Strecke {
  const z = a.ziel;
  if(a.ist.art==='platz'||a.ist.art==='spiel'||a.ist.art==='oper'||a.ist.art==='unten'||a.ist.art==='turm'){
    // Diese Etappen liefern nur den HUD-Zähler. Kontakte wertet die Spielart selbst aus.
    const {anzahl,spiel,gold,limit}=a.ist;
    return fahrt(gold,Array.from({length:anzahl},()=>teil(z,spiel==='fahne'?'schwamm':'sandwich')),limit);
  }
  switch (a.id) {
    case 'K1_M01':
      return fahrt(2, [teil(z, 'sandwich', 2.4)]);
    case 'K1_M02':
      return fahrt(2.3, [teil([31.5, 1, 18])]);
    case 'K1_M03':
      return fahrt(2, [teil(z)]);
    case 'K1_M04':
      return fahrt(
        0.65,
        reihe(
          [
            [44.7, 2.7, 12.55],
            [46.4, 2.8, 12.55],
          ],
          0.85,
        ),
      );
    case 'K1_M05':
      return fahrt(
        3.2,
        reihe(
          [75, 72.5, 70].map((z) => [16, 0, z]),
          1.45,
        ),
      );
    case 'K1_M06':
      return fahrt(1.85, [teil([30, 1.5, 39])]);
    case 'K1_M07':
      return fahrt(1.85, [teil([28, 1.5, 30])]);
    case 'K1_M08':
      return fahrt(1.45, reihe([32.5, 34].map((x) => [x, 0.5, 46])));
    case 'K1_M09':
      return fahrt(
        7.5,
        [
          ring(30, 88, 3),
          ring(19, 81, 3),
          ring(12, 76, 3),
          ring(12, 64),
          ring(12, 53, 3),
          ring(19, 46, 3),
          ...grind('A-FL1', 46, [34, 35.6, 37.2, 38.8, 40.4, 42], 0.5, 4.2),
          { ...ring(48, 46, 2.5), aktion: 'landung' },
        ],
        14,
      );
    case 'K1_M10':
      return fahrt(
        8.6,
        [
          ring(23, 38, 3),
          ring(35, 38, 3),
          ring(47, 39, 3),
          ...reihe(
            [
              [56, 0, 43.6],
              [69, 0, 44.2],
              [82, 0, 44.8],
              [95, 0, 45.4],
            ],
            2.2,
          ).map((t) => ({ ...t, aktion: 'bonus' as const })),
          { ...teil(z, 'sandwich', 3.5), aktion: 'spur' },
        ],
        10,
      );
    case 'K2_M01':
      return fahrt(
        13,
        [
          ring(37, 11, 3),
          sicherung(26, 11),
          ring(15, 10.6, 1.8),
          ring(12, 19, 3),
          sicherung(12, 30),
          // Außen um die Sonnenbank: Ihre Rampe beginnt bei x 15.
          ring(10.5, 47, 3),
          ring(17, 58, 3),
          sicherung(31, 58.5),
          ring(40, 51, 3),
          { ...ring(40, 41), aktion: 'boden' },
          { ...tor(z, 2.4), aktion: 'boden' },
        ],
        20,
      );
    case 'K2_M02':
      return fahrt(
        5.5,
        [
          ring(12, 31, 3),
          ring(17, 40, 3),
          ...grind('N-SÜD', 42, [30, 33, 36], 0.71, 4),
          { ...manual(47, 42, 'grind'), r: 5 },
        ],
        19,
      );
    case 'K2_M03':
      return fahrt(
        22,
        [
          ring(42, 43),
          ring(54, 42),
          ring(60, 34),
          ring(60, 19),
          ring(55, 12, 3),
          sicherung(43, 11),
          ring(30, 11),
          ring(15, 10.5, 1.7),
          ring(12, 21),
          sicherung(12, 33),
          // Außen um Sonnenbank und Liege: Beide standen halb auf der Linie.
          ring(10.5, 47, 3),
          ring(17, 58, 3),
          ring(32, 58.5),
          sicherung(46, 59),
          ring(57, 53.5, 3),
          ring(60, 40),
          ring(60, 23),
        ],
        23,
      );
    case 'K2_M04':
      return fahrt(
        16,
        [
          ring(12, 23),
          ring(11, 34),
          ring(10.5, 47, 3),
          ring(17, 58, 3),
          sicherung(32, 58.5),
          ring(46, 57),
          ring(56, 53, 3),
          // In weitem Bogen um den Pflanzkasten (x 64 bis 65, z 29 bis 37) herum.
          ring(60, 46.5),
          ring(67, 41.5),
          ring(73, 34, 2.6, 1.32),
          ring(74, 25, 2.4, 2.2),
          ring(72, 17, 2.4, 1.1),
          sicherung(72, 12),
          ...wurf(TURMFONTAENE, [0.25, 0.5, 0.75]),
          deck(z),
        ],
        23,
      );
    case 'K3_M01':
      return fahrt(
        18,
        [
          // Rechts am Keil vorbei: Dessen Kante hob Fahrer mitten im Einlenken ab.
          { ...sprung(71.8, 80, true), strich: 4 },
          ring(72, 69),
          ring(79, 62, 4),
          sicherung(87, 61),
          ring(92, 54),
          ring(92, 41),
          ring(88, 30),
          sicherung(81, 30),
          sprung(64, 30, true),
          ring(51, 30),
          ring(40, 30),
          ring(40, 40),
          sicherung(40, 51),
          ring(40, 64),
          ring(44, 74, 3),
          ring(56, 76),
          sprung(68, 76, true),
          { ...ring(80, 76), aktion: 'landung' },
        ],
        28,
      );
    case 'K3_M02':
      return fahrt(
        21,
        [
          ring(56, 73),
          sprung(49, 65),
          sicherung(46, 59),
          ring(45, 52),
          sprung(45, 42),
          ring(48, 31, 3),
          ring(59, 29),
          sprung(73, 30),
          ring(85, 30),
          ring(89, 31),
          sicherung(93, 41),
          ring(94, 54),
          ring(93, 65),
          ring(84, 74),
          sicherung(75, 76),
          sprung(57, 76),
          ring(44, 76),
          ring(31, 75),
          ring(20, 72),
          ring(15, 62),
          sprung(15, 50),
          ring(15, 37),
        ],
        28,
      );
    case 'K3_M03':
      return fahrt(
        20.4,
        [
          ring(113, 33, 3),
          sicherung(105, 25),
          ring(95, 24),
          ...grind('G-N2', 24, [90, 83, 76, 69], 0.5, 4),
          ...grind('G-N1', 24, [51, 45, 39, 33], 0.5, 6),
          { ...ring(23, 24), aktion: 'landung' },
        ],
        34,
      );
    case 'K3_M04':
      return fahrt(
        17.6,
        [
          ring(94, 35),
          ring(94, 45),
          sprung(94, 58),
          ring(91, 70),
          sicherung(79, 76),
          ring(66, 76),
          ring(51, 76),
          sprung(35, 76),
          ring(23, 75),
          ring(15, 69),
          sicherung(13, 57),
          ring(13, 44),
          sprung(13, 32),
          sicherung(7, 22),
          ...wurf(PLAKATKATAPULT, [0.2, 0.4, 0.6, 0.8]),
          deck(z),
        ],
        28,
      );
    case 'K3_M05':
      return fahrt(
        19.2,
        [
          ring(25, 94),
          ring(39, 94),
          ring(53, 94),
          sicherung(66, 94),
          ring(79, 94),
          { ...teil([92, 0, 94], 'broetchen', 3), aktion: 'abholen', sicher: true },
          ring(105, 94),
          ring(114, 91, 3),
          ring(116, 82, 3),
          ring(108, 77, 3),
          sicherung(96, 77),
          ring(83, 77),
          ring(66, 77),
          sicherung(50, 77),
          ring(37, 77),
          ring(24, 77),
          { ...tor(z, 3.4), aktion: 'spur' },
        ],
        27,
      );
    case 'K4_M01':
      return fahrt(
        22,
        [
          ...reihe(
            [27, 33, 39, 45, 51].map((x) => [x, 0, 60]),
            1.45,
          ).map((t) => ({ ...t, aktion: 'manual' as const })),
          sprung(65, 60),
          sicherung(78, 60),
          ring(91, 60),
          ring(104, 60),
          ring(117, 60),
          ring(128, 63),
          ring(135, 72),
          ring(136, 85, 3),
          sicherung(126, 92),
          ring(114, 92),
          manual(101, 92),
          manual(91, 92),
          sprung(80, 92),
          sicherung(67, 92),
          ring(54, 92),
          ring(41, 92),
          ...westKurve,
          ring(37, 60),
          manual(48, 60),
          manual(56, 60),
          sprung(66, 60),
        ],
        31,
      );
    case 'K4_M02':
      return fahrt(
        24,
        [
          ring(57, 68),
          ring(68, 70),
          ring(78, 71),
          rampe(71),
          ...grind('H-S', 71, [103, 108, 113], 0.56, 5),
          sicherung(121, 71),
          ...ostKurve.slice(1),
          ring(114, 92),
          ring(101, 92),
          ring(88, 92),
          sicherung(75, 92),
          ring(62, 92),
          ring(49, 92),
          ring(37, 92),
          ...westKurve,
          { ...ring(37, 60), wechsel: true },
          ring(50, 60),
          ring(64, 55),
          ring(78, 49),
          rampe(49),
          ...grind('H-N', 49, [103, 108, 113, 119], 0.56, 5),
        ],
        31,
      );
    case 'K4_M03':
      return fahrt(
        24.4,
        [
          ring(48, 60),
          sprung(58, 60, true),
          sicherung(71, 60),
          ring(80, 66, 3),
          ring(91, 71),
          sprung(104, 71, true),
          ...ostKurve,
          ring(114, 92),
          sprung(101, 92, true),
          ring(88, 92),
          sicherung(75, 92),
          ring(62, 92),
          sprung(49, 92, true),
          ring(37, 92),
          ...westKurve,
          ring(37, 60),
          sprung(50, 60, true),
          sicherung(66, 59.5),
          ring(78, 55, 3),
          ring(91, 50, 3),
          sprung(105, 49, true),
          { ...ring(121, 49), aktion: 'landung' },
        ],
        40,
      );
    case 'K4_M04':
      return fahrt(
        22,
        [
          ring(24, 60),
          ring(37, 60),
          ring(54, 60),
          sicherung(71, 60),
          ring(83, 60),
          ...grind('H-M', 60, [91, 99, 107], 0.45, 7),
          { ...ring(122, 59, 3), sicher: true },
          ring(131, 53, 3),
          ring(130, 44, 3),
          sicherung(125, 39),
          ...grind('H-SCHICHT11', 38, [103, 95, 87], 0.55, 9),
          ring(72, 38),
          sicherung(52, 38),
          ring(39, 38, 1.9),
          ring(26, 38, 1.9),
          ring(15, 34),
          sicherung(11, 23),
          ...wurf(KRANKATAPULT, [0.2, 0.4, 0.6, 0.8]),
          deck(z),
        ],
        36,
      );
    case 'K4_M05':
      return fahrt(2.4, [tor(z, 2.4)]);
    default:
      if (a.ist.art === 'touren')
        return fahrt(
          a.ist.s,
          a.ist.orte.map((o) => teil(o)),
          a.ist.s,
        );
      if (a.ist.art === 'kombo') return fahrt(10, [teil(z)]);
      throw new Error(a.id);
  }
}
