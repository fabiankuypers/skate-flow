/**
 * src/levels/weit/kohPhangan.ts: Vollmond über der Bucht. Start hoch auf dem Karstfelsen im Meer. Das Seil schraubt sich zweimal um
 * den riesigen Mondballon hinüber zum nächsten Felsen, von dort geht es auf die Brücke der Nachtfähre und an der Laternenleine über
 * Pier und Nachtmarkt bis aufs Lagerdach. An Land stehen Ladenhäuser rund um den Hafen, deren Dächer man abspringt.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, dach, kantenleine, leine, leinenGap, rampe, raumGap, seile, sprungGap, stange, type Weit } from './basis';
import { LINIEN } from './linien';

/** Mitte und Halbmesser des Mondballons, für die Kulisse. */
export const MOND = { x: -121, y: 35, z: 34, r: 10 } as const;

const k1 = dach('K-FELS1', -150, 60, -112, 98, 24, -6, 'plazaTile', 'so'), k2 = dach('K-FELS2', -130, -36, -98, 4, 32, -6, 'plazaTile', 'no'), k3 = dach('K-FELS3', -43, -44, -12, -8, 22, -6, 'plazaTile', 'so');
const saeule1 = dach('K-SAEULE1', -87, -28, -76, -16, 29, -6, 'plazaTile'), saeule2 = dach('K-SAEULE2', -65, -28, -54, -16, 25.5, -6, 'plazaTile');
const deck = dach('K-DECK', -42, 10, -12, 112, 6, -3, 'woodPanel', 'wo'), salon = dach('K-SALON', -40, 40, -18, 88, 10.5, 6, 'woodPanel'), bruecke = dach('K-BRUECKE', -38, 44, -20, 58, 16.1, 10.5, 'woodPanel');
const h1 = dach('K-HAUS1', 176, -40, 206, 38, 13, 0, 'roofTar', 'nsw'), h2 = dach('K-HAUS2', 176, 46, 206, 84, 13, 0, 'roofTar', 'nsw'), h3 = dach('K-HAUS3', 176, 96, 206, 168, 10.5, 0, 'roofTar', 'nsw');
const n1 = dach('K-HAUSN1', 130, -40, 166, -11, 13, 0, 'roofTar', 'swo'), n2 = dach('K-HAUSN2', 84, -40, 119, -11, 13, 0, 'roofTar', 'swo');
const s1 = dach('K-HAUSS1', 128, 141, 167, 172, 10, 0, 'roofTar', 'nwo'), s2 = dach('K-HAUSS2', 82, 141, 116.5, 172, 10, 0, 'roofTar', 'nwo');

const pfosten = posts('KW', 'pfahl', 1.0, [[-28, 22, -30], [-138, 24, 88], [190, 13, -8]]);

const mond = leine('K-MONDSEIL', 'Mondseil', [[-113, -16, 32.55], [-113, 2, 32.55], [-109, 22, 33], [-109, 38, 32.4], [-120, 47, 31.4], [-133, 39, 30.4], [-133, 27, 29.4], [-121, 21, 28.4], [-109, 30, 27.4], [-109.5, 45, 26.2], [-115, 56, 25], [-122, 63, 24.65], [-130, 68, 24.55], [-135, 73, 24.55], [-136, 77, 24.55], [-134, 81, 24.55], [-130, 82, 24.55]], 23);
const faehrseil = leine('K-FAEHRSEIL', 'Fährseil', [[-126, 82, 24.55], [-111, 80, 24.5], [-90, 74, 21.5], [-66, 65, 18.4], [-46, 55, 16.9], [-38, 51.6, 16.65], [-33, 50.4, 16.65]], 25);
const laternen = leine('K-LATERNEN', 'Laternenseil', [[103, 65, 8.55], [97, 65, 8.7], [70, 66, 12.5], [30, 69, 16.5], [4, 62, 17], [-12, 52, 16.8], [-19, 50.4, 16.65], [-25, 50.4, 16.65]], 26);
const marktseil = leine('K-MARKTSEIL', 'Marktseil', [[-31, -22, 22.55], [-20, -22, 22.55], [-11, -21.5, 22.4], [10, -16.5, 18], [36, -2, 11.4], [56, 15, 4.8], [62.6, 21.6, 3.55], [64.2, 23.2, 3.55]], 25);
const kran: RailDef = { ...leine('K-HAFENKRAN', 'Hafenkran', [[186, 76, 13.55], [62, 98, 13.55]], 26), tags: ['einweg'] };
/** Um die Südostecke der Ladenhäuser und vom letzten Ladendach zurück an den Pier: So schließt sich die Runde über die Dächer. */
const eck = leine('K-ECK', 'Eckseil', [[198, 112, 11.05], [198, 136, 11.05], [197, 145, 11.05], [193, 152, 11.05], [188, 154, 11.05], [178, 154, 10.8], [166.8, 154, 10.55]], 21);
const post = leine('K-POST', 'Postleine', [[128, 154, 10.55], [103, 154, 10.55], [84, 154, 10.55], [61, 147, 11], [43, 132, 11], [30, 117, 5.5], [20, 102.5, 0.7], [18.2, 97.5, 0.55]], 24);
/** Lücken zwischen den Rampenkanten auf dem Kai und auf den Ladendächern, damit der Grind am ganzen Rand weiterläuft. */
const rand = [
  kantenleine('K-RANDO', 'Kaikante', [[160, 24.1, 4.25], [160, 27.5, 4.9], [160, 30.9, 5.5]], 20), kantenleine('K-RANDN', 'Nordkante', [[115.2, -38, 16], [131.8, -38, 16]], 21),
  kantenleine('K-RANDNO', 'Nordostkante', [[164.2, -38, 16], [170, -38.2, 16.1], [184, -41.6, 16.4], [194, -43.6, 16.5], [201, -43.2, 16.3], [203.8, -40.6, 16.1], [204, -38.2, 16]], 21),
  kantenleine('K-RAND12', 'Ladenkante Nord', [[204, 34.2, 16], [204, 49.8, 16]], 21), kantenleine('K-RAND23', 'Ladenkante Süd', [[204, 80.2, 16], [204, 90, 14.8], [204, 99.8, 13.5]], 21),
  kantenleine('K-RANDSO', 'Südostkante', [[204, 164.2, 13.5], [203.9, 167, 13.5], [202, 171.6, 13.6], [197, 174, 13.7], [188, 174, 13.6], [176, 171, 13.2], [168, 170.1, 13], [165.2, 170, 13]], 21), kantenleine('K-RANDS', 'Südkante', [[129.8, 170, 13], [113.2, 170, 13]], 21),
];
/** Großer Gong an der Südwand des Lagers. Wer dagegen springt, wird zum Luftballon. */
export const GONG = { x: 100.6, z: 76.45, y: 2.65, r: 2.4 } as const;
const reisen: NonNullable<Weit['reisen']> = [
  { id: 'K-GONG', name: 'Bitte nicht wecken', art: 'gong', start: { wand: 'K-GONGWAND' },
    weg: [[102.6, 79.6, 3.0, 0.9], [100.8, 82, 4.2, 1.2], [90, 92, 4, 1.8], [75, 80, 8, 2.4], [82, 60, 17, 2.95], [97, 47, 23, 3.4], [84, 34, 15, 3.9], [64, 42, 9, 4.4], [34, 62, 6, 5.1], [2, 72, 16, 5.8], [-32, 66, 38, 6.6], [-78, 52, 46, 7.6], [-122, 60, 48, 8.5], [-147, 32, 45, 9.2], [-128, -6, 47, 9.95], [-114, -22, 42, 10.4]],
    ziel: { rail: 'K-MONDSEIL', s: 8, dir: 1, tempo: 22, t: 11 }, kamera: [{ von: 0, bis: 1.12, ort: [95.4, 85.2, 3.1], mitte: [100.6, 76.9, 2.9] }] },
];
const lang = [mond, faehrseil, laternen, marktseil, kran, eck, post, ...rand];

const primitives: Primitive[] = [
  dach('K-GONGWAND', GONG.x - GONG.r, GONG.z - 0.3, GONG.x + GONG.r, GONG.z + 0.3, GONG.y + GONG.r, 0, 'boundary', ''),
  ...postPrims(pfosten),
  k1, k2, k3, saeule1, saeule2, deck, salon, bruecke, h1, h2, h3, n1, n2, s1, s2,
  // Landungsbrücke vom Pierkopf auf das Autodeck.
  { kind: 'bank', id: 'K-GANGWAY', rect: { x0: -12, z0: 50, x1: 4, z1: 60 }, yHigh: 6, yLow: 0, downhill: 'east', material: 'woodPanel' },
  rampe('K-QF1', 'east', -145, [64, 94], 24), rampe('K-QF2', 'east', -125, [-32, 0], 32), rampe('K-QF3', 'south', -39, [-40, -16], 22),
  rampe('K-QBUG', 'south', 15, [-40, -18], 6), rampe('K-QHECK', 'north', 107, [-40, -18], 6),
  rampe('K-QSALON', 'south', 91.1, [-39, -19], 6, 3, 0), rampe('K-QBR', 'south', 61.1, [-37, -21], 10.5, 3, 0),
  rampe('K-QH1', 'west', 201, [-38, 34], 13), rampe('K-QH2', 'west', 201, [50, 80], 13), rampe('K-QH3', 'west', 201, [100, 164], 10.5),
  rampe('K-QN1', 'south', -35, [132, 164], 13), rampe('K-QN2', 'south', -35, [86, 115], 13),
  rampe('K-QS1', 'north', 167, [130, 165], 10), rampe('K-QS2', 'north', 167, [84, 113], 10),
  ...seile(...lang),
];

const rails: RailDef[] = [...LINIEN.kohPhangan,
  ...lang,
  stange('K-DG1', 'Dachgeländer Hafen', 184, 4, 184, 20, 13.5), stange('K-DG2', 'Dachgeländer Nord', 165, -26, 139, -26, 13.5, 'kehreAnfang'), stange('K-DG3', 'Dachgeländer Süd', 166.5, 154, 128.3, 154, 10.5),
  stange('K-REL', 'Reling', -24, 94, -24, 104, 6.5), stange('K-BUGLAUF', 'Buglauf', -15, 54, -15, 33, 6.5, 'kehreAnfang', 'kehreEnde'),
  stange('K-NORDZUG', 'Nordzug', 104, -26, 118.8, -26, 13.5, 'kehreEnde'), stange('K-LAST', 'Lastschiene', 190, 57, 190, 83.5, 13.5),
];

const kante = (rail: string, ende: 'anfang' | 'ende'): { rail: string; ende: 'anfang' | 'ende' } => ({ rail, ende });
export const KOH_PHANGAN_WEIT: Weit = {
  reisen,
  randtore: [
    { id: 'K-RT1', name: 'Marktportal', a: kante('K-QNORD-C', 'ende'), b: kante('K-QOSTN-C', 'anfang') },
    { id: 'K-RT2', name: 'Kaiportal', a: kante('K-QOST-C', 'ende'), b: kante('K-QSUED-C', 'ende') },
    { id: 'K-RT3', name: 'Fährportal', a: kante('K-QSUED-C', 'anfang'), b: kante('K-QNORD-C', 'anfang') },
    { id: 'K-RT4', name: 'Dachportal', a: kante('K-QS2-C', 'anfang'), b: kante('K-QN2-C', 'anfang') },
  ],
  welt: { rect: { x0: -230, z0: -100, x1: 260, z1: 230 }, hoehe: 110, boden: -2.8, parkwand: 'nso', parkhoehe: 9 },
  spawn: { pos: xzy(-113, -28, 32), facing: 'south' },
  primitives, rails, posts: pfosten,
  ziele: [
    ['Grinde zweimal um den Mond.', 'K-W01'],
    ['Spring über alle drei Karstfelsen, in einer Kombo.', 'K-W06', 'K-W07', 'K-W08'],
    ['Grinde den Laternenweg über den ganzen Hafen.', 'K-W03'],
    ['Spring erst auf den Salon der Fähre, dann auf die Kommandobrücke, in einer Kombo.', 'K-W15', 'K-W16'],
    ['Fahr über die Ladendächer einmal um den Hafen, in einer Kombo.', 'K-W09', 'K-W10', 'K-W11', 'K-W12'],
  ],
  launchers: [
    { id: 'K-RAKETE', name: 'Raketenrampe', kind: 'rampe', rect: { x0: 49.5, z0: 90, x1: 52.5, z1: 93 }, y: 0, to: xzy(-126, 78, 24), apex: 62 },
    { id: 'K-TROMMEL', name: 'Große Trommel', kind: 'trampolin', rect: { x0: 88.5, z0: 37.5, x1: 91.5, z1: 40.5 }, y: 0, to: xzy(97.9, -19.9, 13), apex: 26 },
    { id: 'K-NETZ', name: 'Fischernetz', kind: 'trampolin', rect: { x0: 141, z0: 48, x1: 144, z1: 51 }, y: 2.5, to: xzy(188, 62, 13), apex: 26 },
    { id: 'K-RAKETE2', name: 'Raketenrampe Fähre', kind: 'rampe', rect: { x0: -31, z0: 18, x1: -28, z1: 21 }, y: 6, to: xzy(-102, -24, 32), apex: 58 },
  ],
  letters: [
    { letter: 'S', pos: anLeine(mond, 0.55) }, { letter: 'K', pos: xzy(-70.5, -22, 31.4) }, { letter: 'A', pos: anLeine(faehrseil, 0.6) },
    { letter: 'T', pos: anLeine(laternen, 0.55) }, { letter: 'E', pos: xzy(124.5, -26, 15) },
  ],
  gaps: [
    leinenGap('K-W01', mond, 'ZWEIMAL UM DEN MOND', 5000), leinenGap('K-W02', faehrseil, 'VOM FELSEN AUF DIE FÄHRE', 2500), leinenGap('K-W03', laternen, 'LATERNENWEG ÜBER DEN HAFEN', 3500), leinenGap('K-W04', marktseil, 'SEIL IN DEN NACHTMARKT', 3000), leinenGap('K-W05', kran, 'HAFENKRAN', 2500),
    sprungGap('K-W06', 'ERSTER KARST', 800, k2, saeule1), sprungGap('K-W07', 'ZWEITER KARST', 1000, saeule1, saeule2), sprungGap('K-W08', 'DRITTER KARST', 1200, saeule2, k3),
    sprungGap('K-W09', 'LADENDACH ZU LADENDACH', 500, h1, h2), sprungGap('K-W10', 'ÜBER DIE HAFENGASSE', 900, h2, h3, false), sprungGap('K-W11', 'UM DIE ECKE', 600, h3, s1), sprungGap('K-W12', 'NUR MIT VOLLEM SCHWUNG', 1500, s1, s2),
    sprungGap('K-W13', 'NORDGASSE', 700, h1, n1), sprungGap('K-W14', 'HOCH ÜBER DER NORDGASSE', 1200, n1, n2),
    raumGap('K-W15', 'AUF DEN SALON', 1000, [-41, -17, 84, 95, 6, 11], [-41, -17, 39, 89, 10.3, 11.3]), raumGap('K-W16', 'AUF DIE KOMMANDOBRÜCKE', 1500, [-39, -19, 55, 64, 10.5, 16], [-39, -19, 43, 59, 15.9, 16.9]),
    leinenGap('K-W18', post, 'DIE POST GEHT AB', 2500),
    raumGap('K-W17', 'VOM LADENDACH IN DEN NACHTMARKT', 1000, [84, 118, -20, 0, 12.8, 17], [60, 130, 0, 60, -0.2, 6.2]),
  ],
};
