/**
 * src/levels/weit/laternenbucht.ts: der große Kreis über der Laternenbucht, im Uhrzeigersinn. Vom Tempelhügel springt man über vier
 * Reisterrassen im Osten, die Bambusleitung führt von dort auf die Altstadtdächer im Süden, das Laternenseil hinaus auf die Schildkröte,
 * das Höhlentau durch das Felsentor auf den Karstturm. Dort und auf dem Platz hebt eine Riesenlaterne den Fahrer wieder auf den Hügel.
 * Längs über alles läuft die Drachenleine, und der Treppendrache zieht aus dem Park zurück nach oben.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, boden, bogen, dach, grenze, leine, leinenGap, rampe, raumGap, schwung, seile, sprungGap, type Weit } from './basis';

export const HUEGEL = 34;
/** Der Hang unter den Tempeln: Fuß am Park, Kopf am Hügel. */
export const TEMPELHANG = { x0: 44, x1: 116, z0: -70, z1: -6, unten: 3 } as const;
export const tempelHoehe = (z: number): number => TEMPELHANG.unten + ((TEMPELHANG.z1 - z) / (TEMPELHANG.z1 - TEMPELHANG.z0)) * (HUEGEL - TEMPELHANG.unten);

const huegel = dach('V-HUEGEL', 44, -110, 116, -70, HUEGEL, 0, 'plazaTile', 'o');
export const TERRASSEN = [
  dach('V-TERR1', 128, -108, 162, -78, 27, 0, 'plazaTile', 'so'), dach('V-TERR2', 146, -66, 180, -36, 21, 0, 'plazaTile', 'n'),
  dach('V-TERR3', 160, -24, 192, 8, 15, 0, 'plazaTile', 'ns'), dach('V-TERR4', 160, 20, 192, 54, 9.5, 0, 'plazaTile', 'nw'),
] as const;
export const DAECHER = [
  dach('V-DACH1', 90, 138, 122, 170, 14, 0, 'roofTar', 'nw'), dach('V-DACH2', 46, 138, 78, 168, 9, 0, 'roofTar', 'nwo'), dach('V-DACH3', 2, 138, 34, 168, 4.5, 0, 'roofTar', 'no'),
] as const;
export const SCHILDKROETE = dach('V-SCHILD', -94, 64, -50, 106, 3, -4, 'marble', '');
export const KARST = dach('V-KARST', -112, -24, -66, 18, 12, -4, 'marble', 'o');
const [t1, t2, t3, t4] = TERRASSEN, [d1, d2, d3] = DAECHER;

const drache = leine('V-DRACHENLEINE', 'Drachenseil', [[80, -86, HUEGEL + 0.55], [80, -74, HUEGEL + 0.55], [80, -64, HUEGEL + 0.3], [78, -40, 29.4], [72, -14, 25], [64, 12, 21.6], [62, 34, 19.2], [67, 54, 17.6], [76, 72, 16.4], [79, 90, 15.2], [73, 110, 13.4], [65, 126, 11.2], [62, 138, 9.75], [62, 146, 9.55], [62, 155, 9.55]], 28);
const bambus = leine('V-BAMBUS', 'Bambusleitung', [[163, -56, 21.55], [163, -45, 21.55], [165, -34, 21.4], [172, -10, 20.8], [178, 20, 19.8], [178, 60, 18.6], [172, 95, 17.3], [158, 122, 16.2], [140, 142, 15.3], [126, 151, 14.6], [117, 154, 14.55], [106, 155, 14.55]], 25);
const laternen = leine('V-LATERNENSEIL', 'Laternenseil', [[20, 152, 5.05], [8, 152, 5.05], [-4, 151, 5.05], [-24, 145, 5.8], [-46, 132, 5.6], [-62, 117, 4.3], [-70.5, 106, 3.6], [-72, 100, 3.55], [-72, 94, 3.55]], 23);
const hoehle = leine('V-HOEHLENTAU', 'Höhlentau', [[-72, 82, 3.55], [-72, 72, 3.55], [-74, 60, 3.9], [-81, 46, 6], [-91, 32, 9.8], [-97, 20, 12.3], [-98.5, 11, 12.55], [-97, 2, 12.55], [-93, -5, 12.55], [-87, -8.4, 12.55]], 22);
const dschunke = leine('V-DSCHUNKENTAU', 'Dschunkentau', [[-75, -9, 12.55], [-67, -8.6, 12.55], [-58, -7, 12.1], [-42, 0, 10], [-26, 14, 6.8], [-14, 32, 3], [-8, 46, 0.9], [-7, 56, 0.55], [-7, 66, 0.55]], 23);
const lang = [drache, bambus, laternen, hoehle, dschunke];
/** Der Treppendrache: Er liegt an der Tempeltreppe, nimmt den Fahrer am Fuß des Hügels auf und wirft ihn oben auf die Drachenleine. */
export const TREPPE: RailDef = { id: 'V-TREPPE', kind: 'rail', name: 'Treppendrache', strom: 30, tags: ['offen'], points: bogen([
  [99.5, 18.2, 0.5], [104, 17, 0.7], [107.6, 13, 1.8], [109, 7, 4.2], [109, 1, 5.6], [108, -8, 6.8], [104.5, -20, 12.4], [99, -32, 18.2], [96, -44, 24], [97, -56, 29.8], [101.5, -67, 34.8],
  [105.6, -76, 38], [106.6, -85, 39.2], [104, -93, 39.2], [98, -98.5, 38.8], [90, -99.4, 38.2], [83.4, -96, 37.6], [80.4, -90.6, 36.9],
], 1.2) };

const pfosten = posts('VW', 'pfahl', 1.0, [[150, 27, -96], [-60, 3, 78], [-8, 0, 84]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  huegel, { kind: 'bank', id: 'V-HANG', rect: { x0: TEMPELHANG.x0, z0: TEMPELHANG.z0, x1: TEMPELHANG.x1, z1: TEMPELHANG.z1 }, yHigh: HUEGEL, yLow: TEMPELHANG.unten, downhill: 'south', material: 'plazaTile' },
  { kind: 'box', id: 'V-HANGFUSS', rect: { x0: 0, z0: -6, x1: 156, z1: 1 }, y0: 0, height: 3, material: 'plazaTile' },
  ...TERRASSEN, ...DAECHER, SCHILDKROETE, KARST,
  rampe('V-QTERR1', 'south', -105, [131, 159], 27, 3, 2), rampe('V-QDACH3', 'east', 7, [156, 167], 4.5, 3, 2),
  rampe('V-QHUEGEL', 'south', -105, [48, 112], HUEGEL, 3, 2), rampe('V-QTERR', 'west', 187, [-20, 4], 15, 3, 2), rampe('V-QTERR2', 'west', 175, [-62, -40], 21, 3, 2),
  rampe('V-QDACH', 'north', 163, [50, 74], 9, 3, 2), rampe('V-QKARST', 'east', -107, [-20, 14], 12, 3, 2), rampe('V-QSCHILD', 'east', -89, [68, 102], 3, 3, 2),
  // Die große Pagode steht fest im Tempelring.
  { kind: 'box', id: 'V-PAGODE', rect: { x0: 53.6, z0: -90.4, x1: 58.4, z1: -85.6 }, y0: HUEGEL, height: 7, material: 'plazaTile' },
  // Der Kai vor der Altstadt.
  { kind: 'ground', id: 'V-KAIBODEN', rect: { x0: -16, z0: 0, x1: 0, z1: 132 }, y: 0, material: 'woodPanel' },
  ...seile(...lang, TREPPE),
];

const hang = (x: number, z: number): [number, number, number] => [x, z, tempelHoehe(z) + 0.5];
const rails: RailDef[] = [
  ...lang, TREPPE,
  // Der Tempelring fängt den Flug der Riesenlaterne, führt um die große Pagode und wirft auf das Tempelgeländer.
  { ...schwung('V-TEMPELRING', 'Tempelring', [[49.4, -84, 34.5], [50.4, -92, 34.5], [53, -98.4, 34.5], [57.5, -100.6, 34.5], [61.6, -98, 34.5], [62.6, -91, 34.5], [61.6, -80, 34.5], [59.6, -71.6, 34.5]]), tags: ['offen'] },
  schwung('V-STUFEN', 'Tempelgeländer', [hang(58, -66), hang(62, -56), hang(58, -45), hang(54, -34), hang(58, -23), hang(62, -13)]),
  // Zwei steinerne Drachen säumen die Tempeltreppe, man fährt auf ihrem Rücken hinunter.
  ...([['V-TDRACHE1', 70, -1], ['V-TDRACHE2', 90, 1]] as const).map(([id, x, e]): RailDef => ({ ...schwung(id, 'Treppengeländer', [[x, -66], [x + e * 1.2, -55], [x, -44], [x - e * 1.2, -33], [x, -22], [x + e * 0.8, -12]].map(([a, z]): [number, number, number] => [a!, z!, tempelHoehe(z!) + 0.72])), tags: ['offen'] })),
  schwung('V-KAMM1', 'Reiskamm oben', [[144, -99, 27.5], [145.5, -92, 27.5], [151, -85.5, 27.5]]), schwung('V-KAMM3', 'Reiskamm unten', [[172, -18, 15.5], [174, -9, 15.5], [172, 0, 15.5]]),
  { ...schwung('V-KAIHOLZ', 'Festmachertau', [[-7, 73, 0.5], [-7, 81, 0.5], [-5.2, 88, 0.5], [-0.6, 91.4, 0.5], [4.4, 89.6, 0.5], [7.8, 85, 0.5]]), tags: ['offen'] },
  schwung('V-DFIRST1', 'Erster Drachenfirst', [[116, 146, 14.6], [108, 145, 14.5], [99, 146, 14.6]]), schwung('V-DFIRST3', 'Letzter Drachenfirst', [[29, 160, 5.1], [20, 161.5, 5], [11, 160, 5.1]]),
];

/** Vom Kai fällt der Grund flach ins Wasser; an beiden Enden stehen Felsen. */
export const KAIENDE = [[[0, 0], [-9, -11], [-27, -13]], [[0, 132], [-9, 134], [-27, 135]]] as const;
/** Rückt die Außenseite 10 cm nach außen: Vom Park aus trifft man so immer zuerst die Innenseite. */
const dick = (w: ReturnType<typeof grenze>): ReturnType<typeof grenze> => w.map((s, i) => (i % 2 ? s : { ...s, pts: s.pts.map((p) => ({ x: p.x + s.n.x * 0.1, y: p.y, z: p.z + s.n.z * 0.1 })) }));
const unsicht = [
  boden('V-WATT', [-16, 0, 0], [-16, 132, 0], [-27, 132, -0.88], [-27, 0, -0.88]),
  boden('V-WATTN', [-16, 0, 0], [0, 0, 0], [0, -14, 0], [-16, -14, 0]), boden('V-WATTNW', [-16, 0, 0], [-16, -14, 0], [-27, -14, -0.88], [-27, 0, -0.88]),
  ...grenze('V-FELSN', -2, 2.6, ...KAIENDE[0]), ...grenze('V-FELSS', -2, 2.6, ...KAIENDE[1]),
  ...dick(grenze('V-TEMPELWALDW', 3, 9, [0, 1], [0, -5.8], [44, -5.8])), ...dick(grenze('V-TEMPELWALDO', 3, 9, [116, -5.8], [156, -5.8], [156, 1])),
  ...grenze('V-HANGW', 1, 44, [44, -6], [44, -110], [113, -110]),
];

export const LATERNENBUCHT_WEIT: Weit = {
  welt: { rect: { x0: -190, z0: -170, x1: 260, z1: 240 }, hoehe: 110, boden: -0.95, parkwand: 'so', parkhoehe: 6, unsicht },
  spawn: { pos: xzy(80, -93, HUEGEL), facing: 'south' },
  primitives, rails, posts: pfosten,
  ziele: [
    ['Grinde das Drachenseil vom Tempelhügel bis auf die Dächer.', 'V-W01'],
    ['Spring über alle vier Reisterrassen, in einer Kombo.', 'V-W06', 'V-W07', 'V-W08', 'V-W09'],
    ['Grinde Laternenseil und Höhlentau in einer Kombo.', 'V-W03', 'V-W04'],
    ['Spring über alle drei Dächer der Altstadt, in einer Kombo.', 'V-W11', 'V-W12'],
    ['Lass dich vom Treppendrachen hochziehen und spring oben direkt auf das Drachenseil.', 'V-W14'],
  ],
  launchers: [
    { id: 'V-LATERNE', name: 'Riesenlaterne', kind: 'geysir', rect: { x0: 28, z0: 63, x1: 32, z1: 67 }, y: 0, to: xzy(50, -88, HUEGEL), apex: 62 },
    { id: 'V-LATERNE2', name: 'Riesenlaterne am Karst', kind: 'geysir', rect: { x0: -84, z0: 8, x1: -80, z1: 12 }, y: 12, to: xzy(72, -78, HUEGEL), apex: 62 },
    { id: 'V-HUT', name: 'Kegelhut', kind: 'trampolin', rect: { x0: 100, z0: 111, x1: 104, z1: 115 }, y: 0, to: xzy(108, 160, 14), apex: 30 },
  ],
  letters: [
    { letter: 'S', pos: anLeine(drache, 0.45) }, { letter: 'K', pos: anLeine(bambus, 0.5) }, { letter: 'A', pos: anLeine(laternen, 0.55) }, { letter: 'T', pos: anLeine(hoehle, 0.6) }, { letter: 'E', pos: anLeine(dschunke, 0.5) },
  ],
  gaps: [
    leinenGap('V-W01', drache, 'DER RITT AUF DEM DRACHEN', 5000), leinenGap('V-W02', bambus, 'VOM REISFELD IN DIE STADT', 4000), leinenGap('V-W03', laternen, 'TAUSEND LATERNEN', 2500),
    leinenGap('V-W04', hoehle, 'DURCH DAS FELSENTOR', 2000), leinenGap('V-W05', dschunke, 'VON MAST ZU MAST', 2000),
    sprungGap('V-W06', 'OBERSTES REISFELD', 600, huegel, t1, false), sprungGap('V-W07', 'NASSE FÜSSE', 700, t1, t2, false), sprungGap('V-W08', 'REIS FÜR ALLE', 800, t2, t3, false), sprungGap('V-W09', 'LETZTE ERNTE', 900, t3, t4, false),
    raumGap('V-W10', 'VOM REISFELD INS DORF', 1200, [159, 193, 19, 55, 9.3, 13], [100, 150, 34, 94, -0.1, 3]),
    sprungGap('V-W11', 'ZIEGEL FÜR ZIEGEL', 700, d1, d2, false), sprungGap('V-W12', 'ÜBER DIE LETZTE GASSE', 800, d2, d3, false),
    leinenGap('V-W13', TREPPE, 'DEN DRACHEN HINAUF', 2500),
    { id: 'V-W14', name: 'VON DRACHE ZU DRACHE', base: 4000, rule: { kind: 'grindSequence', steps: [['V-TREPPE'], ['V-DRACHENLEINE']], noGroundContact: true } },
    { id: 'V-W15', name: 'HUNDERT TEMPELSTUFEN', base: 1500, rule: { kind: 'grindDistance', rails: ['V-STUFEN'], minM: 44 } },
    raumGap('V-W16', 'VOM DACH ÜBER DIE GLEISE', 1200, [45, 123, 137, 171, 8.8, 19], [6, 150, 112, 132, -0.1, 4]),
  ],
};
