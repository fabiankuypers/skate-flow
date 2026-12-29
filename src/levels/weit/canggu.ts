/**
 * src/levels/weit/canggu.ts: Drachenhimmel. Start auf einem 26 m hohen Bambusturm. Die Drachenleine steigt vom Strandhaus bis auf 44 m,
 * läuft über dem Meer um den Riesendrachen und kommt auf den Villen im Westen wieder herunter. Über den Reisfeldern stehen Villendächer
 * in einer Reihe, daneben läuft die Stromleitung mit ihren schiefen Masten. Vor dem Strand brechen zwei Wellen, zwischen denen
 * man im Grind wechseln kann.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, boden, bogen, dach, grenze, leine, leinenGap, rampe, raumGap, seile, sprungGap, stange, type Weit } from './basis';
import { LINIEN } from './linien';

const EBBE = -1;
const turm = dach('C-TURM', 196, 10, 228, 44, 26, -2, 'woodPanel', 'nsw'), ts = dach('C-TURMSUED', 196, 55, 228, 88, 20, -2, 'woodPanel', 'nsw'), tm = dach('C-TURMMEER', 180, 99, 212, 124, 12, -2, 'woodPanel', 'no'), tn = dach('C-TURMNORD', 196, -36, 228, -1, 19, -2, 'woodPanel', 'nsw');
const v4 = dach('C-VILLA4', 141, -42, 184, -12, 9, -1, 'roofTar', 'swo'), v3 = dach('C-VILLA3', 94.5, -42, 129.5, -12, 9, -1, 'roofTar', 'swo'), v2 = dach('C-VILLA2', 47, -42, 84.5, -12, 9, -1, 'roofTar', 'swo'), v1 = dach('C-VILLA1', -1, -42, 38, -12, 9, -1, 'roofTar', 'swo'), vw = dach('C-VILLAW', -42, -42, -11, 46, 9, -1, 'roofTar', 'nso');

const pfosten = posts('CW', 'pfahl', 1.0, [[220, 26, 34], [-22, 9, -6], [112, 9, -24]]);

const drache = leine('C-DRACHEN', 'Drachenleine', [[144, 43, 8.05], [138, 43.5, 8.3], [116, 50, 14], [88, 70, 25], [58, 100, 37], [34, 122, 43], [8, 131, 44], [-22, 124, 41], [-44, 103, 34], [-52, 78, 25], [-44, 57, 16], [-32, 42, 10.6], [-28, 32, 9.55], [-27, 24, 9.55]], 28);
const bambus = leine('C-BAMBUSSEIL', 'Bambusseil', [[210, 27, 26.55], [195, 27, 26.5], [170, 25, 20.6], [140, 20, 12.6], [114, 14, 7], [100, 11, 5.05], [93, 11, 5.05]], 27);
const strom = leine('C-STROM', 'Stromleitung', [[158, -17, 9.55], [146, -16.5, 9.7], [134, -9.5, 10.6], [118, -6.5, 11.6], [98, -6.5, 10.9], [78, -6.5, 11.6], [58, -6.5, 11], [42, -9.5, 10.8], [29, -16, 9.7], [18, -17, 9.55]], 25);
/** Kamm um die Kurve: Mitte (x, 129,5), 12 m Halbmesser, 90 Grad = Meerseite. */
const kehre = (x: number, von: number, bis: number): ReturnType<typeof xzy>[] => { const n = Math.ceil(Math.abs(bis - von) / 7); return Array.from({ length: n + 1 }, (_, i) => { const a = ((von + ((bis - von) * i) / n) * Math.PI) / 180; return xzy(x + 12 * Math.cos(a), 129.5 + 12 * Math.sin(a), 5); }); };
const kammO: RailDef = { id: 'C-KAMMO', kind: 'coping', name: 'Erste Welle', points: [...kehre(204, -26, 90), ...bogen([[204, 141.5, 5], [90, 141.5, 5]], 4).slice(1)], zug: 22 };
const kammW: RailDef = { id: 'C-KAMMW', kind: 'coping', name: 'Zweite Welle', points: [...bogen([[80, 141.5, 5], [-30, 141.5, 5]], 4), ...kehre(-30, 90, 180).slice(1), ...bogen([[-42, 129.5, 5], [-42, 112, 5]], 4).slice(1)], zug: 22 };
/** Die Welle umarmt den Strand: Beide Enden biegen mit 12 m Halbmesser um, im Westen läuft sie noch ein Stück am Ufer entlang. */
export const WELLE = { fuss: 135.5, kamm: 141.5, r: 12, west: -30, ost: 204, mitteW: 80, mitteO: 90, ostGrad: -26, westZ: 112, y: 5 } as const;
/** Floß hinter dem Wellentunnel: Hier bläst das Blasloch jeden, der durch die Lücke rollt, hinauf zum Anfang der Drachenleine. */
export const FLOSS = { x0: 75, z0: 156, x1: 95, z1: 173 } as const;
/** Buckel über dem Wellentunnel: Der Kamm läuft in einem Schwung von der ersten auf die zweite Welle. d = Meter ab dem Rand der Lücke. */
export const buckel = (d: number): number => (d <= 0 || d >= 10 ? 0 : 2 * Math.sin((d * Math.PI) / 10) ** 2);
const tunnel: RailDef = { id: 'C-TUNNEL', kind: 'coping', name: 'Über den Wellentunnel', zug: 22, points: Array.from({ length: 15 }, (_, i) => { const x = 89.65 - (i * 9.3) / 14; return xzy(x, 141.5, 5.06 + buckel(x - 80)); }) };
/** Vom Ende der zweiten Welle zurück an den Strand. Schließt nahtlos an den Kamm an. */
const rueck: RailDef = { ...leine('C-RUECK', 'Schleppleine', [[-42, 111.6, 5], [-41, 108, 4.9], [-34, 105.4, 4], [-20, 104.6, 2.4], [-5, 103.6, 1], [9, 100, -0.4], [15, 96, -0.45]], 22), tags: ['einweg'] };
/** Bambuswinde aus der Gasse hinauf aufs Strandhaus, wo die Drachenleine beginnt. */
const spule = leine('C-SPULE', 'Bambuswinde', [[169, 25, 2.05], [169, 32, 2.1], [167, 40, 5], [160, 43, 8], [153, 43, 8.05], [150, 43, 8.05]], 21);
const lang = [drache, bambus, strom, rueck, spule];

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  turm, ts, tm, tn, v1, v2, v3, v4, vw,
  { kind: 'ground', id: 'C-RIFF', rect: { x0: -30, z0: 100, x1: 204, z1: 135.5 }, y: EBBE, material: 'marble' },
  dach('C-SCHAUM', 80, 135.5, 90, FLOSS.z0, EBBE, -1.6, 'marble', ''), dach('C-FLOSS', FLOSS.x0, FLOSS.z0, FLOSS.x1, FLOSS.z1, EBBE, -1.6, 'woodPanel', ''),
  { kind: 'ground', id: 'C-RIFFO', rect: { x0: 204, z0: 124, x1: 212, z1: 135.5 }, y: EBBE, material: 'marble' }, { kind: 'ground', id: 'C-RIFFW', rect: { x0: -36, z0: 112, x1: -30, z1: 135.5 }, y: EBBE, material: 'marble' },
  { kind: 'arcRamp', id: 'C-WELLEOB', centre: { x: 204, z: 129.5 }, copingR: 12, fromDeg: -26, toDeg: 90, baseY: EBBE, copingHeight: 6, radius: 6, deckDepth: 5, copingRailId: 'C-KAMMO', material: 'water' },
  { kind: 'arcRamp', id: 'C-WELLEWB', centre: { x: -30, z: 129.5 }, copingR: 12, fromDeg: 90, toDeg: 180, baseY: EBBE, copingHeight: 6, radius: 6, deckDepth: 5, copingRailId: 'C-KAMMW', material: 'water' },
  { ...rampe('C-WELLEWS', 'east', -36, [112, 129.5], EBBE, 6, 5, 'water'), copingRailId: 'C-KAMMW' },
  { ...rampe('C-WELLEO', 'north', 135.5, [90, 204], EBBE, 6, 5, 'water'), copingRailId: 'C-KAMMO' }, { ...rampe('C-WELLEW', 'north', 135.5, [-30, 80], EBBE, 6, 5, 'water'), copingRailId: 'C-KAMMW' },
  rampe('C-QT', 'west', 223, [12, 26], 26), rampe('C-QTS', 'west', 223, [58, 85], 20), rampe('C-QTN', 'west', 223, [-33, -4], 19),
  rampe('C-QV4', 'south', -37, [143, 182], 9), rampe('C-QV3', 'south', -37, [97, 126], 9), rampe('C-QV2', 'south', -37, [49, 80], 9), rampe('C-QV1', 'south', -37, [1, 36], 9), rampe('C-QVW', 'east', -37, [-38, 20], 9),
  ...seile(...lang, tunnel),
];

const rails: RailDef[] = [...LINIEN.canggu,
  ...lang, kammO, kammW, tunnel,
  // Zwischen Bambuswinde und Drachenleine: Dort landet das Blasloch, und beide Leinen werden zu einer.
  { ...stange('C-WINDENSTEG', 'Windensteg', 150, 43, 144, 43, 8.05), tags: ['offen'] },
  stange('C-VG1', 'Villengeländer', 29, -26, 1, -26, 9.5), stange('C-WINDE', 'Tuchwinde', 80, -26, 50, -26, 9.5, 'kehreAnfang'), stange('C-ENDSTUECK', 'Dachkabel', 11, -17, -0.7, -17, 9.5, 'kehreEnde'), stange('C-VG2', 'Gartengeländer', -20, -30, -20, -16, 9.5, 'kehreEnde'), stange('C-TG', 'Turmgeländer', 204, 14, 204, 22, 26.5, 'kehreAnfang', 'kehreEnde'),
];

/** Der Sand endet an der Böschung und an den Felsen links und rechts (look/weit/canggu.ts). */
const unsicht = [
  boden('C-SANDW', [-30, 91, EBBE], [0, 91, EBBE], [0, 100, EBBE], [-30, 100, EBBE]), ...grenze('C-FELSW', EBBE - 1, 1.2, [-30, 113], [-30, 91], [0, 91]),
  boden('C-SANDO', [184, 91, EBBE], [204, 91, EBBE], [204, 100, EBBE], [184, 100, EBBE]), ...grenze('C-FELSO', EBBE - 1, 1.2, [184, 91], [204, 91], [204, 113]),
];

export const CANGGU_WEIT: Weit = {
  welt: { rect: { x0: -130, z0: -100, x1: 290, z1: 220 }, hoehe: 100, boden: -1.7, parkwand: 'nwo', parkhoehe: 9, unsicht },
  spawn: { pos: xzy(214, 27, 26), facing: 'west' },
  primitives, rails, posts: pfosten,
  ziele: [
    ['Grinde einmal um den großen Drachen.', 'C-W01'],
    ['Wechsle von der ersten auf die zweite Welle, ohne den Boden zu berühren.', 'C-W06'],
    ['Grinde vom Bambusturm bis ins Dorf.', 'C-W02'],
    ['Spring über die Türme bis in die Brandung, in einer Kombo.', 'C-W07', 'C-W08', 'C-W15'],
    ['Fahr über alle Villendächer bis ans Ende, in einer Kombo.', 'C-W11', 'C-W12', 'C-W13', 'C-W14'],
  ],
  launchers: [
    { id: 'C-BRETT1', name: 'Surfbrettwippe', kind: 'trampolin', rect: { x0: 157.5, z0: 69, x1: 160.5, z1: 72 }, y: 0, to: xzy(207.1, 37, 26), apex: 44 },
    { id: 'C-BRETT2', name: 'Surfbrettwippe West', kind: 'trampolin', rect: { x0: 18, z0: 76.5, x1: 21, z1: 79.5 }, y: 0, to: xzy(-26, 6, 9), apex: 26 },
    { id: 'C-BLASLOCH', name: 'Blasloch hinter der Welle', kind: 'geysir', rect: { x0: 82.6, z0: 163, x1: 87.4, z1: 167.8 }, y: EBBE, to: xzy(147, 43, 8), apex: 42, ringe: 2, himmel: true },
    { id: 'C-BRETT3', name: 'Rollerrampe', kind: 'rampe', rect: { x0: 118.5, z0: 37.5, x1: 121.5, z1: 40.5 }, y: 1.5, to: xzy(115, -26, 9), apex: 24 },
  ],
  letters: [
    { letter: 'S', pos: anLeine(bambus, 0.35) }, { letter: 'K', pos: xzy(135.2, -26, 11.4) }, { letter: 'A', pos: anLeine(drache, 0.5) },
    { letter: 'T', pos: xzy(204, 93, 22.5) }, { letter: 'E', pos: anLeine(strom, 0.5) },
  ],
  gaps: [
    leinenGap('C-W01', drache, 'EINMAL UM DEN DRACHEN', 5000), leinenGap('C-W02', bambus, 'VOM BAMBUSTURM INS DORF', 2500), leinenGap('C-W03', strom, 'STROMLEITUNG', 3000),
    leinenGap('C-W04', kammO, 'ERSTE WELLE', 2000), leinenGap('C-W05', kammW, 'ZWEITE WELLE', 2000),
    { id: 'C-W06', name: 'WELLENWECHSEL', base: 3000, rule: { kind: 'grindSequence', steps: [['C-KAMMO'], ['C-KAMMW']], noGroundContact: true } },
    sprungGap('C-W07', 'TURM SÜD', 700, turm, ts, false), sprungGap('C-W08', 'TURM ZUM MEER', 800, ts, tm, false), sprungGap('C-W09', 'TURM NORD', 700, turm, tn, false), sprungGap('C-W10', 'VOM TURM AUF DIE VILLA', 1000, tn, v4, false),
    sprungGap('C-W11', 'NUR MIT VOLLEM SCHWUNG', 1500, v4, v3), sprungGap('C-W12', 'ÜBER DAS REISFELD', 1000, v3, v2), sprungGap('C-W13', 'VILLA ZU VILLA', 500, v2, v1), sprungGap('C-W14', 'LETZTE VILLA', 700, v1, vw),
    leinenGap('C-W16', rueck, 'UM DIE BRANDUNG ZURÜCK', 2000), leinenGap('C-W17', spule, 'BAMBUSWINDE', 800),
    { id: 'C-W18', name: 'DURCH DEN WELLENTUNNEL', base: 1200, rule: { kind: 'airBoxToBox', start: { x: [FLOSS.x0, FLOSS.x1], z: [FLOSS.z0, FLOSS.z1], y: [-1.2, 1] }, land: { x: [140, 156], z: [36, 50], y: [6.5, 10] } } },
    raumGap('C-W15', 'VOM TURM IN DIE BRANDUNG', 1500, [178, 214, 95, 128, 11.8, 16], [-32, 206, 99, 142, -1.2, 5]),
  ],
};
