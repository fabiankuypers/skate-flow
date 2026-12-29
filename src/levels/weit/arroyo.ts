/**
 * src/levels/weit/arroyo.ts: Die Dächer rund um den Park. Ein ganzer Ring aus zwölf Dächern, die man im Uhrzeigersinn abspringt:
 * leichte Lücken von neun Metern, schwere von zwölf und eine, die nur der Boneless schafft. Darüber der Baukran mit 113 m Ausleger
 * und die Hochspannungsleitung, auf der man vom höchsten Block quer über das ganze Viertel fährt.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, dach, leine, leinenGap, podest, rampe, schwung, raumGap, seile, sprungGap, stange, type Weit } from './basis';

const n1 = dach('A-HOTEL', -38, -44, 30, -12, 16, 0, 'roofTar', 'swo'), n2 = dach('A-KINO', 39, -44, 77, -12, 16, 0, 'roofTar', 'swo'), n3 = dach('A-PARKHAUS', 90, -44, 128, -12, 14, 0, 'concrete', 'swo');
const ne = dach('A-HOCHHAUS', 142, -44, 176, -10, 30, 0, 'concrete', 'sw');
const e1 = dach('A-BLOCK1', 160, 2, 194, 44, 24, 0, 'concrete', 'nsw'), e2 = dach('A-BLOCK2', 160, 55, 194, 98, 19, 0, 'roofTar', 'nsw');
const s1 = dach('A-STUDIO1', 128, 110, 172, 142, 15, 0, 'roofTar', 'nwo'), s2 = dach('A-STUDIO2', 76, 110, 118, 142, 15, 0, 'roofTar', 'nwo'), s3 = dach('A-STUDIO3', 28, 110, 62, 142, 12.5, 0, 'roofTar', 'nwo');
const sw = dach('A-LAGERSW', -36, 110, 14.5, 142, 12.5, 0, 'roofTar', 'nwo'), w1 = dach('A-WERK1', -46, 64, -8, 98, 10, 0, 'roofTar', 'nso'), w2 = dach('A-WERK2', -46, 12, -17, 53, 10, 0, 'roofTar', 'nso');
/** Der Kinoturm steht auf dem Kinodach: nur mit einem hohen Sprung aus der Rampe davor. */
const turmSockel = dach('A-TURMSOCKEL', 50, -56, 68, -44, 16, 0, 'brick', '');
const turm = dach('A-KINOTURM', 50, -56, 68, -34, 20.8, 16, 'brick', 'swo');

const pfosten = posts('AW', 'hydrant', 0.82, [[-8, 16, -18], [100, 15, 118], [178, 19, 84]]);

const strom = leine('A-STROM', 'Hochspannung', [[178, 22, 24.55], [166, 22, 24.6], [154, 23, 26.4], [115, 28, 23], [75, 33, 21.5], [35, 38, 23.5], [-6, 43, 27], [-40, 50, 26], [-70, 64, 23], [-80, 84, 19], [-68, 99, 14.6], [-52, 92, 11.2], [-44, 88.5, 10.55], [-35, 86, 10.55]], 28);
const kran: RailDef = { ...leine('A-KRAN', 'Kranausleger', [[146, -18, 30.55], [56.2, 59.3, 30.55]], 27), tags: ['einweg'] };
const waesche = leine('A-WAESCHE', 'Lichterseil', [[72, -22, 16.55], [72, -11, 16.5], [74, 20, 15.4], [79, 50, 14.6], [87, 84, 14.7], [95, 108, 15.5], [98, 118, 15.55]], 26);
const aufzug = leine('A-LASTSEIL', 'Lastenseil', [[103, -30, 14.55], [109, -30, 15], [124, -30, 22], [138, -30, 29], [146, -30, 30.55], [152, -30, 30.55]], 24);
const werkseil = leine('A-WERKSEIL', 'Werkseil', [[-31, 26, 10.55], [-31, 14, 10.6], [-31, -8, 15.6], [-31, -16, 16.55], [-27, -23, 16.6], [-17, -25, 16.55]], 23);
// Die äußere Phase läuft vom selben Mast zum zweiten Werkstor. Auf der Westkurve trennen sich die Wege.
const phase = leine('A-PHASE', 'Hochspannung', [
  [178, 29, 24.55], [166, 29, 24.6], [154, 29, 26.4], [115, 32, 21.3], [75, 37, 21.5],
  [35, 42, 23.5], [-6, 47, 27], [-39, 54, 26], [-66, 67, 21.5], [-75, 83, 19],
  [-67, 94, 15], [-53, 86, 12], [-44, 80, 10.55], [-35, 80, 10.55],
], 28);
// Die Seilkamera führt neben den Lampions zum Westende des Studios und über die Kulissen zurück.
// Die Klappenschiene auf z 125 und der freie Sprung zum Lager bleiben südlich davon.
const kamera = schwung('A-SEILKAMERA', 'Kameraschiene', [
  [68, -22, 16.55], [68, -11, 16.5], [70, 20, 15.4], [75, 50, 14.6], [83, 84, 14.7],
  [88, 106, 15.5], [88.5, 112, 15.5], [87, 118, 15.5], [83, 120, 15.55], [80, 120, 15.55],
]);
const studio = schwung('A-STUDIOSEIL', 'Werkseil', [
  [80, 120, 15.55], [76, 120, 15.55], [62, 120, 13.5], [45, 120, 13],
  [28, 120, 13.2], [14, 120, 13.2], [-18, 120, 13], [-23, 117.5, 13], [-24, 111, 13],
]);
const rueckweg = schwung('A-RUECKLAUF', 'Werkrohr', [
  [-24, 111, 13], [-24, 105, 12.7], [-26, 98, 10.7], [-28, 92, 10.5], [-28, 89, 10.14], [-28, 77, 10.14], [-28, 73, 10.5],
  [-28, 64.3, 10.5], [-28, 53, 10.5], [-29, 42, 10.5], [-31, 32, 10.55], [-31, 26, 10.55],
]);
// Der zweite Kamerazug führt unter dem Rand des Donuts hindurch zur Winde.
// Am Hochhaus fängt die Dachreling den Ausstieg auf und weist zum Strommast.
const schwenk = schwung('A-SCHWENK', 'Kameraschiene', [
  [47, -20.5, 16.5], [67, -20.5, 16.5], [76, -18, 16.5], [83.5, -16.5, 15.5], [91, -19.5, 14.55],
  [95, -24, 14.55], [98, -29, 14.55], [103, -30, 14.55],
]);
const dachrand = schwung('A-DACHRAND', 'Dachgeländer Ost', [
  [152, -30, 30.55], [159, -30, 30.55], [163, -28, 30.55], [165, -24, 30.55],
  [165, -11, 30.55], [165, 3, 24.55], [168, 10, 24.55], [176, 14, 24.55], [180, 17, 24.55], [181, 20, 24.55], [178, 22, 24.55],
]);
const lang = [strom, kran, waesche, aufzug, werkseil, phase, { ...kamera, strom: 18 }];

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  n1, n2, n3, ne, e1, e2, s1, s2, s3, sw, w1, w2, turmSockel, turm,
  rampe('A-QTURM', 'south', -51, [51, 67], 20.8),
  rampe('A-QH', 'south', -39, [-20, 26], 16), rampe('A-QT', 'south', -30.9, [51, 67], 16, 3, 0), rampe('A-QP', 'south', -39, [104, 126], 14),
  rampe('A-QNE', 'west', 171, [-42, -14], 30), rampe('A-QNORD', 'south', -39, [146, 168], 30), rampe('A-QB1', 'west', 189, [28, 42], 24), rampe('A-QB2', 'west', 189, [58, 95], 19),
  rampe('A-QS1', 'north', 137, [132, 168], 15), rampe('A-QS2', 'north', 137, [80, 114], 15), rampe('A-QS3', 'north', 137, [31, 59], 12.5), rampe('A-QS4', 'north', 137, [-32, 10], 12.5),
  rampe('A-QW1', 'east', -41, [65, 79], 10), rampe('A-QW2', 'east', -41, [14, 40], 10),
  ...podest('A-KISTE1', 144, 113, 152, 118, 15, 1.2, 'x'), ...podest('A-KISTE2', -18, 113, -8, 118, 12.5, 1.2, 'x'),
  ...seile(...lang),
  ...[studio, rueckweg, schwenk, dachrand].map((r): Primitive => ({ kind: 'railPipe', id: r.id + 'P', railId: r.id, style: 'flatbar', posts: true })),
];

const rails: RailDef[] = [
  ...lang,
  studio, rueckweg, schwenk, dachrand,
  stange('A-DG1', 'Hotelgeländer', -11, -25, 29.5, -25, 16.5, 'offen'),
  schwung('A-DOLLY', 'Kameraschiene', [[39.5, -25, 16.5], [61, -25, 16.5], [65, -25, 16.5], [67.1, -24.1, 16.52], [68, -22, 16.55]]),
  stange('A-DG2', 'Parkhausgeländer', 94, -18, 120, -18, 14.5, 'kehreEnde'),
  schwung('A-DG3', 'Dachgeländer Ost', [
    [166, 57, 19.5], [166, 87, 19.5], [166, 96, 19.5], [166, 111, 15.5],
    [165, 118, 15.5], [161, 122, 15.5], [153, 123, 15.5], [129, 123, 15.5],
  ]), schwung('A-DG4', 'Studiogeländer', [[98.1, 118.35, 15.5], [97, 121.6, 15.5], [93, 123.2, 15.5], [87, 123.5, 15.5], [76.3, 123.5, 15.5]]), stange('A-DG5', 'Werkgeländer', -22, 20, -22, 32, 10.5),
  // Tempo für die weiten Sprünge im Westen; der Sprung für Könner (A-W13) behält seine eigenen Meter ohne Schiene.
  // Liegt quer vor der Rampe, deshalb flach am Boden: Man rollt darüber.
  stange('A-KLAPPE', 'Klappenschiene', 57, 125, 40, 125, 12.64, 'kehreAnfang'), stange('A-RINNE', 'Regenrinne', -24, 129, -24, 111, 13), schwung('A-ROHR', 'Werkrohr', [[-34.7, 85.9, 10.5], [-31, 83.6, 10.5], [-28.6, 79, 10.5], [-28, 73, 10.5]]),
];

export const ARROYO_WEIT: Weit = {
  welt: { rect: { x0: -130, z0: -100, x1: 260, z1: 200 }, hoehe: 90, boden: -0.5, parkwand: 'nswo', parkhoehe: 10 },
  spawn: { pos: xzy(-14, -24, 16), facing: 'east' },
  primitives, rails, posts: pfosten,
  ziele: [
    ['Grinde die Hochspannungsleitung über das ganze Viertel.', 'A-W01'],
    ['Spring vom Hotel übers Kino bis aufs Parkhaus, in einer Kombo.', 'A-W06', 'A-W07'],
    ['Spring auf den Kinoturm.', 'A-W16'],
    ['Grinde den ganzen Kranausleger und spring vom Dachring in den Park, in einer Kombo.', 'A-W02', 'A-W17'],
    ['Schaff den Dachsprung, der nur für Könner ist.', 'A-W13'],
  ],
  launchers: [
    { id: 'A-GEYSIR', name: 'Geplatzter Hydrant', kind: 'geysir', rect: { x0: 19.5, z0: 13, x1: 22.5, z1: 16 }, y: 0, to: xzy(-2, -24, 16), apex: 30 },
    { id: 'A-GEYSIR2', name: 'Hydrant im Kanal', kind: 'geysir', rect: { x0: 76.5, z0: 48, x1: 79.5, z1: 51 }, y: 0, to: xzy(45, 115, 12.5), apex: 34 },
    { id: 'A-SCHACHT', name: 'Lüftungsschacht', kind: 'geysir', rect: { x0: 124.5, z0: 52, x1: 127.5, z1: 55 }, y: 6, to: xzy(156, -24, 30), apex: 48 },
  ],
  letters: [
    { letter: 'S', pos: xzy(34.5, -25, 18.6) }, { letter: 'K', pos: xzy(57.2, -39, 24.6) }, { letter: 'A', pos: anLeine(kran, 0.6) },
    { letter: 'T', pos: anLeine(strom, 0.58) }, { letter: 'E', pos: xzy(21.2, 124, 15.4) },
  ],
  gaps: [
    leinenGap('A-W01', strom, 'HOCHSPANNUNG ÜBER DAS VIERTEL', 5000), leinenGap('A-W02', kran, 'DER GANZE KRANAUSLEGER', 3000), leinenGap('A-W03', waesche, 'LICHTERSEIL ÜBER DEN PARK', 2500),
    leinenGap('A-W04', aufzug, 'HINAUF AUFS HOCHHAUS', 1500), leinenGap('A-W05', werkseil, 'WERKSEIL', 800),
    sprungGap('A-W06', 'HOTEL ZUM KINO', 500, n1, n2), sprungGap('A-W07', 'KINO ZUM PARKHAUS', 1000, n2, n3), sprungGap('A-W08', 'VOM HOCHHAUS HERUNTER', 800, ne, e1, false),
    sprungGap('A-W09', 'BLOCK ZU BLOCK', 700, e1, e2, false), sprungGap('A-W10', 'ÜBER DIE STUDIOSTRASSE', 900, e2, s1, false), sprungGap('A-W11', 'STUDIO ZU STUDIO', 600, s1, s2),
    sprungGap('A-W12', 'DER WEITE SPRUNG', 1500, s2, s3), sprungGap('A-W13', 'NUR FÜR KÖNNER', 3000, s3, sw), sprungGap('A-W14', 'INS WERK', 900, sw, w1, false), sprungGap('A-W15', 'WERK ZU WERK', 1000, w1, w2),
    raumGap('A-W16', 'AUF DEN KINOTURM', 1500, [50, 68, -37, -29, 16, 20.5], [49, 69, -57, -33, 20.6, 21.6]),
    raumGap('A-W17', 'VOM DACHRING IN DEN PARK', 1500, [-50, 200, -50, 150, 9.8, 32], [2, 148, 2, 98, -0.2, 9.5]),
  ],
};
