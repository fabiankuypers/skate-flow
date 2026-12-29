/**
 * src/levels/weit/ubud.ts: Über den Baumkronen. Hinter dem Tal steht das Felsplateau, von dem der Wasserfall stürzt. Drei Seile führen von
 * dort über den Dschungel: eins längs über das ganze Tal zum großen Baumhaus im Norden, zwei zu den Baumhäusern an den Hängen.
 * Zwischen den Baumhäusern springt man, hinauf bringt einen die Riesenschaukel.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, dach, leine, leinenGap, rampe, raumGap, seile, sprungGap, stange, type Weit } from './basis';
import { LINIEN } from './linien';

const OBEN = 27.5;
const plateau = dach('U-WASSERFALL', 46, 160, 114, 204, OBEN, -2, 'plazaTile', 'wo'), naseW = dach('U-NASEW', 54, 144, 66, 160, OBEN, 18, 'plazaTile', 'nwo'), naseO = dach('U-NASEO', 94, 144, 106, 160, OBEN, 18, 'plazaTile', 'nwo');
const nord = dach('U-BAUMN', 60, -58, 100, -26, 18, 16.6, 'woodPanel', 'swo');
const w1 = dach('U-BAUMW1', -38, 92, -8, 124, 16, 14.6, 'woodPanel', 'nso'), w2 = dach('U-BAUMW2', -38, 50, -8, 82, 16, 14.6, 'woodPanel', 'nso'), w3 = dach('U-BAUMW3', -38, 6, -8, 38.5, 16, 14.6, 'woodPanel', 'nso');
const o1 = dach('U-BAUMO1', 168, 92, 198, 124, 15, 13.6, 'woodPanel', 'nsw'), o2 = dach('U-BAUMO2', 168, 52, 198, 82, 15, 13.6, 'woodPanel', 'nsw'), o3 = dach('U-BAUMO3', 168, 10, 198, 42, 15, 13.6, 'woodPanel', 'nsw');

const pfosten = posts('UW', 'pfahl', 1.0, [[72, OBEN, 178], [95, 18, -35], [-30, 16, 30], [190, 15, 34]]);

const tal = leine('U-TALSEIL', 'Dschungelseil', [[80, 178, OBEN + 0.55], [80, 159, OBEN + 0.5], [79, 130, 24], [74, 90, 20.6], [74, 50, 19.2], [79, 10, 18.8], [80, -18, 18.6], [80, -27, 18.55], [80, -36, 18.55]], 27);
const seilW = leine('U-SEILW', 'Lianenseil West', [[62, 184, OBEN + 0.55], [45, 184, OBEN + 0.5], [18, 178, 25], [-8, 160, 21], [-20, 140, 18], [-23, 125, 16.65], [-23, 115, 16.55]], 26);
const seilO = leine('U-SEILO', 'Lianenseil Ost', [[98, 184, OBEN + 0.55], [115, 184, OBEN + 0.5], [142, 178, 24.6], [168, 160, 20], [180, 140, 17], [183, 125, 15.65], [183, 115, 15.55]], 26);
const kroneW = leine('U-KRONEW', 'Kronenseil West', [[-23, 22, 16.55], [-23, 5, 16.6], [-17, -18, 17.6], [6, -37, 18.8], [36, -44, 18.9], [59, -44, 18.6], [70, -44, 18.55]], 25);
const kroneO = leine('U-KRONEO', 'Kronenseil Ost', [[183, 26, 15.55], [183, 9, 15.6], [177, -14, 17], [154, -34, 18.6], [124, -43, 18.9], [101, -44, 18.6], [90, -44, 18.55]], 25);
/** Rückweg vom Nordhaus über die Parkwand direkt ins Tal, östlich am Talgeländer vorbei. */
const schleuse = leine('U-SCHLEUSE', 'Schleusenseil', [[91, -39, 18.55], [92, -25, 18.6], [94, -4, 15], [94, 0, 14], [94, 10, 7], [94, 24, 0.65], [94, 32, 0.55]], 22);
const lang = [tal, seilW, seilO, kroneW, kroneO, schleuse];

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  plateau, naseW, naseO, nord, w1, w2, w3, o1, o2, o3,
  rampe('U-QF', 'north', 199, [50, 110], OBEN), rampe('U-QN2', 'south', -53, [62, 98], 18),
  rampe('U-QBW1', 'east', -33, [95, 121], 16), rampe('U-QBW2', 'east', -33, [53, 78], 16), rampe('U-QBW3', 'east', -33, [9, 26], 16),
  rampe('U-QBO1', 'west', 193, [95, 121], 15), rampe('U-QBO2', 'west', 193, [55, 79], 15), rampe('U-QBO3', 'west', 193, [13, 30], 15),
  ...seile(...lang),
];

const rails: RailDef[] = [...LINIEN.ubud,...lang, stange('U-PG1', 'Plateaugeländer', 72, 190, 88, 190, OBEN + 0.5), stange('U-BG1', 'Baumhausgeländer', -19, 75, -19, 61, 16.5), stange('U-BG2', 'Baumhausgeländer Ost', 182, 74, 182, 52.4, 15.5),
  // Anläufe: zur Riesenschaukel und an die beiden Nasen über dem Wasserfall.
  stange('U-ZULAUF', 'Bambuszulauf', 70, 72.5, 66.5, 87, 0.5), stange('U-ANLAUFW', 'Wasserfallgeländer West', 60, 172, 60, 150, OBEN + 0.5), stange('U-ANLAUFO', 'Wasserfallgeländer Ost', 100, 172, 100, 150, OBEN + 0.5)];

export const UBUD_WEIT: Weit = {
  welt: { rect: { x0: -100, z0: -110, x1: 260, z1: 250 }, hoehe: 90, boden: -1.6, parkwand: 'nswo', parkhoehe: 12 },
  primitives, rails, posts: pfosten,
  ziele: [
    ['Grinde das Dschungelseil von Anfang bis Ende.', 'U-W01'],
    ['Spring auf der Ostseite von Baumhaus zu Baumhaus, in einer Kombo.', 'U-W08', 'U-W09'],
    ['Spring den Wasserfall hinunter.', 'U-W10'],
    ['Spring auf der Westseite über alle drei Baumhäuser, in einer Kombo.', 'U-W06', 'U-W07'],
    ['Grinde beide Kronenseile in einer Kombo.', 'U-W04', 'U-W05'],
  ],
  launchers: [
    { id: 'U-SCHAUKEL', name: 'Riesenschaukel', kind: 'trampolin', rect: { x0: 64.5, z0: 91.5, x1: 67.5, z1: 94.5 }, y: 0, to: xzy(66, 178, OBEN), apex: 46 },
    { id: 'U-SCHAUKEL2', name: 'Riesenschaukel Nord', kind: 'trampolin', rect: { x0: 69, z0: 15, x1: 72, z1: 18 }, y: 0, to: xzy(74, -40, 18), apex: 34 },
  ],
  letters: [
    { letter: 'S', pos: anLeine(tal, 0.5) }, { letter: 'K', pos: xzy(-19, 87, 18.6) }, { letter: 'A', pos: anLeine(seilW, 0.5) },
    { letter: 'T', pos: anLeine(kroneO, 0.45) }, { letter: 'E', pos: xzy(180, 47, 17.6) },
  ],
  gaps: [
    leinenGap('U-W01', tal, 'DSCHUNGELSEIL', 4000), leinenGap('U-W02', seilW, 'LIANENSEIL WEST', 2500), leinenGap('U-W03', seilO, 'LIANENSEIL OST', 2500), leinenGap('U-W04', kroneW, 'KRONENSEIL WEST', 2500), leinenGap('U-W05', kroneO, 'KRONENSEIL OST', 2500),
    sprungGap('U-W06', 'BAUMHAUS ZU BAUMHAUS', 700, w1, w2), sprungGap('U-W07', 'NUR MIT VOLLEM SCHWUNG', 1500, w2, w3), sprungGap('U-W08', 'ÜBER DIE LIANEN', 600, o1, o2), sprungGap('U-W09', 'AFFENSPRUNG', 600, o2, o3),
    leinenGap('U-W11', schleuse, 'DURCH DIE SCHLEUSE INS TAL', 1500),
    raumGap('U-W10', 'DEN WASSERFALL HINUNTER', 3000, [44, 116, 140, 206, 27, 32], [0, 160, 60, 124, -1, 9]),
  ],
};
