/**
 * src/levels/weit/canggu.ts: Drachenhimmel. Start auf einem 26 m hohen Bambusturm. Die Drachenleine steigt vom Strandhaus bis auf 44 m,
 * läuft über dem Meer um den Riesendrachen und kommt auf den Villen im Westen wieder herunter. Über den Reisfeldern stehen Villendächer
 * in einer Reihe, daneben läuft die Stromleitung mit ihren schiefen Masten. Vor dem Strand brechen zwei Wellen, zwischen denen
 * man im Grind wechseln kann.
 */
import { xzy } from '../../core/math';
import type { BoxPrim, Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, boden, bogen, dach, grenze, kantenleine, leine, leinenGap, rampe, raumGap, seile, sprungGap, stange, type Weit } from './basis';
import { LINIEN } from './linien';

const EBBE = -1;
const turm = dach('C-TURM', 196, 10, 228, 44, 26, -2, 'woodPanel', 'nsw'), ts = dach('C-TURMSUED', 196, 55, 228, 88, 20, -2, 'woodPanel', 'nsw'), tm = dach('C-TURMMEER', 180, 99, 212, 124, 12, -2, 'woodPanel', 'no'), tn = dach('C-TURMNORD', 196, -36, 228, -1, 19, -2, 'woodPanel', 'nsw');
const v4 = dach('C-VILLA4', 141, -42, 184, -12, 9, -1, 'roofTar', 'swo'), v3 = dach('C-VILLA3', 94.5, -42, 129.5, -12, 9, -1, 'roofTar', 'swo'), v2 = dach('C-VILLA2', 47, -42, 84.5, -12, 9, -1, 'roofTar', 'swo'), v1 = dach('C-VILLA1', -1, -42, 38, -12, 9, -1, 'roofTar', 'swo'), vw = dach('C-VILLAW', -42, -42, -11, 46, 9, -1, 'roofTar', 'nso');

const pfosten = posts('CW', 'pfahl', 1.0, [[220, 26, 34], [-22, 9, -6], [112, 9, -24]]);

/**
 * Wohnzimmer im Obergeschoss des Strandhauses: Die Drachenleine läuft durch zwei offene Fenster hindurch, zwischen Sofa und Fernseher.
 * x0..x1, z0..z1 = Haus; n, s = Innenwände; f0..f1 = Fenster (z) bis Höhe fOben; Traufe und First des Satteldachs.
 */
export const WOHNUNG = { x0: 140, x1: 158, z0: 34, z1: 52, boden: 7.5, n: 37.4, s: 48.6, f0: 39.9, f1: 46.1, fOben: 11.4, traufe: 11.9, first: 15, dachrand: 1.2, wand: 0.35, rail: 43 } as const;
const H = WOHNUNG, mauer = (id: string, x0: number, z0: number, x1: number, z1: number): BoxPrim => ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: H.boden, height: H.traufe - H.boden, material: 'boundary' });
/** Feste Wände ohne eigenes Bild (gemalt in look/themes/cangguWohnung.ts). Neben den Fenstern bleibt je ein Stück Wand stehen. */
const hauswand: Primitive[] = [
  mauer('C-WOHNN', H.x0, H.z0, H.x1, H.n), mauer('C-WOHNS', H.x0, H.s, H.x1, H.z1),
  ...([['W', H.x0, H.x0 + H.wand], ['O', H.x1 - H.wand, H.x1]] as const).flatMap(([k, a, b]) => [mauer(`C-WOHN${k}1`, a, H.n, b, H.f0), mauer(`C-WOHN${k}2`, a, H.f1, b, H.s)]),
];
/** Möbel im Wohnzimmer: x0, z0, x1, z1, Höhe. Sofa im Norden, Fernseher und Esstisch im Süden, die Leine geht mitten hindurch. */
export const MOEBEL = { sofa: [145.6, 39.1, 150.2, 40.5, 0.45], fernseher: [146.6, 46.5, 149.8, 47.1, 0.62], tisch: [151.9, 46.4, 155.1, 47.5, 0.76] } as const;
hauswand.push(...Object.entries(MOEBEL).map(([n, m]): BoxPrim => ({ kind: 'box', id: `C-WOHN-${n}`, rect: { x0: m[0], z0: m[1], x1: m[2], z1: m[3] }, y0: H.boden, height: m[4], material: 'boundary' })));
/** Holzterrasse vor dem Westfenster, auf Höhe des Zimmers: Hier landet, wer vom Blasloch kommt und nicht grindet. */
export const TERRASSE = { x0: 130.6, x1: H.x0, z0: 37.6, z1: 50.4, dick: 0.3 } as const;
hauswand.push(dach('C-WOHNTERRASSE', TERRASSE.x0, TERRASSE.z0, TERRASSE.x1, TERRASSE.z1, H.boden, H.boden - TERRASSE.dick, 'woodPanel', ''));
/** Satteldach: trägt von oben, von innen springt man frei. */
const hausdach = [-1, 1].map((v) => {
  const rand = H.rail + v * (H.z1 - H.rail + H.dachrand), fall = (H.first - H.traufe) / (H.z1 - H.rail), tief = H.traufe - fall * H.dachrand, l = Math.hypot(1, fall);
  return { id: `C-WOHNDACH${v < 0 ? 'N' : 'S'}`, pts: [xzy(H.x0 - H.dachrand, rand, tief), xzy(H.x1 + H.dachrand, rand, tief), xzy(H.x1 + H.dachrand, H.rail, H.first), xzy(H.x0 - H.dachrand, H.rail, H.first)], n: { x: 0, y: 1 / l, z: (v * fall) / l } };
});

const drache = leine('C-DRACHEN', 'Drachenleine', [[161, 43, 7.9], [158, 43, 8.05], [152, 43, 8.05], [146, 43, 8.05], [141, 43, 8.05], [136, 43.8, 8.6], [116, 50, 14], [88, 70, 25], [58, 100, 37], [34, 122, 43], [8, 131, 44], [-22, 124, 41], [-44, 103, 34], [-52, 78, 25], [-44, 57, 16], [-32, 42, 10.6], [-28, 32, 9.55], [-27, 24, 9.55]], 28);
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
/** Bambuswinde aus der Gasse hinauf ans Ostfenster des Strandhauses, wo die Drachenleine beginnt. */
const spule = leine('C-SPULE', 'Bambuswinde', [[169, 25, 2.05], [169, 32, 2.1], [167.6, 39.4, 5], [164.6, 42.6, 7.1], [161, 43, 7.9]], 21);
/** Lücken zwischen den Rampenkanten im Park und auf den Dächern: So läuft der Grind am ganzen Rand entlang weiter, bis zum nächsten Rand-Portal. */
const rand = [
  kantenleine('C-RANDW', 'Westkante', [[3, 54.9, 3.5], [3, 52, 4], [3, 49.1, 4.5]], 20), kantenleine('C-RANDO', 'Ostkante', [[181, 57.1, 4.5], [181, 60, 3.75], [181, 62.9, 3]], 20),
  kantenleine('C-RANDV1', 'Villenkante West', [[36.2, -40, 12], [48.8, -40, 12]], 21), kantenleine('C-RANDV2', 'Villenkante Mitte', [[80.2, -40, 12], [96.8, -40, 12]], 21), kantenleine('C-RANDV3', 'Villenkante Ost', [[126.2, -40, 12], [142.8, -40, 12]], 21),
  kantenleine('C-RANDVW', 'Dachkurve', [[-40, -38.2, 12], [-40, -40.5, 12.05], [-38.6, -43.6, 12.2], [-35, -45.4, 12.4], [-28, -45.4, 12.6], [-14, -42.6, 12.5], [-4, -40.2, 12.1], [0.8, -40, 12]], 21),
  kantenleine('C-RANDT1', 'Turmkante Nord', [[226, -3.8, 22], [226, 4, 25.2], [226, 11.8, 29]], 21), kantenleine('C-RANDT2', 'Turmkante Süd', [[226, 26.2, 29], [226, 42, 26.4], [226, 57.8, 23]], 21),
];
const lang = [drache, bambus, strom, rueck, spule, ...rand];

/** Großer Gong an der Ostwand des Strandhauses. Wer dagegen springt, wird zum Luftballon. */
export const GONG = { x: 159.6, z: 47.6, y: 4.15, r: 2.4 } as const;
/** Der Wal liegt am Ende der ersten Welle mit offenem Maul: Maul und Schwanz (x, z), Blasloch. */
export const WAL = { maul: [221, 131.6], schwanz: [246, 119.4], loch: [228.3, 128.1] } as const;
const reisen: NonNullable<Weit['reisen']> = [
  { id: 'C-GONG', name: 'Bitte nicht wecken', art: 'gong', start: { wand: 'C-GONGWAND' },
    weg: [[162.7, 45.6, 4.5, 0.9], [165.2, 47.2, 5.6, 1.2], [171, 60, 5, 1.75], [152, 77, 5, 2.4], [118, 72, 9, 3.2], [94, 62, 20, 3.8], [102, 45, 27, 4.3], [117, 56, 19, 4.8], [108, 90, 11, 5.7], [70, 117, 7, 6.7], [26, 130, 16, 7.7], [-14, 138, 38, 8.6], [-16, 131, 47, 9.1]],
    ziel: { rail: 'C-DRACHEN', s: 206, dir: -1, tempo: 24, t: 9.9 }, kamera: [{ von: 0, bis: 1.12, ort: [168.2, 52.8, 4.6], mitte: [160, 47.6, 4.4] }] },
  { id: 'C-WAL', name: 'Vom Wal verschluckt', art: 'wal', start: { rail: 'C-KAMMO', ende: 'anfang', vor: 13.8 },
    weg: [[221.5, 131.3, 3.4, 0.42], [226, 129.2, 2.6, 0.7], [233, 126, 2.4, 1.5], [228.6, 128, 3.2, 2.2], [228.3, 128.1, 8.5, 2.34], [221, 84, 64, 3.95]],
    ziel: { rail: 'C-BAMBUSSEIL', s: 4, dir: 1, tempo: 24, t: 5.6 }, verdeckt: [0.62, 2.22], kamera: [{ von: 0, bis: 2.7, ort: [206.5, 132.4, 8.6], mitte: [223, 130.5, 5.5] }, { von: 2.7, bis: 3.6, ort: [206.5, 132.4, 8.6], mitte: [223, 130, 9], fest: true }] },
];

const primitives: Primitive[] = [
  dach('C-GONGWAND', GONG.x - 0.3, GONG.z - GONG.r, GONG.x + 0.3, GONG.z + GONG.r, GONG.y + GONG.r, 1.5, 'boundary', ''),
  ...postPrims(pfosten),
  turm, ts, tm, tn, v1, v2, v3, v4, vw, ...hauswand,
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
  stange('C-VG1', 'Villengeländer', 29, -26, 1, -26, 9.5), stange('C-WINDE', 'Tuchwinde', 80, -26, 50, -26, 9.5, 'kehreAnfang'), stange('C-ENDSTUECK', 'Dachkabel', 11, -17, -0.7, -17, 9.5, 'kehreEnde'), stange('C-VG2', 'Gartengeländer', -20, -30, -20, -16, 9.5, 'kehreEnde'), stange('C-TG', 'Turmgeländer', 204, 14, 204, 22, 26.5, 'kehreAnfang', 'kehreEnde'),
];

/** Der Sand endet an der Böschung und an den Felsen links und rechts (look/weit/canggu.ts). */
const unsicht = [
  boden('C-SANDW', [-30, 91, EBBE], [0, 91, EBBE], [0, 100, EBBE], [-30, 100, EBBE]), ...grenze('C-FELSW', EBBE - 1, 1.2, [-30, 113], [-30, 91], [0, 91]),
  // Neben dem Park rollt der Verkehr, dahinter liegen Gärten: Wer die Lücke zum Dach nicht schafft, landet hier und stürzt.
  boden('C-VERKEHR', [-60, -60, 1.36], [240, -60, 1.36], [240, 0, 1.36], [-60, 0, 1.36]), boden('C-GARTENW', [-60, 0, 0], [0, 0, 0], [0, 91, 0], [-60, 91, 0]), boden('C-GARTENO', [184, 0, 0], [240, 0, 0], [240, 91, 0], [184, 91, 0]),
  boden('C-SANDO', [184, 91, EBBE], [204, 91, EBBE], [204, 100, EBBE], [184, 100, EBBE]), ...grenze('C-FELSO', EBBE - 1, 1.2, [184, 91], [204, 91], [204, 113]), ...hausdach,
];

const kante = (rail: string, ende: 'anfang' | 'ende'): { rail: string; ende: 'anfang' | 'ende' } => ({ rail, ende });
export const CANGGU_WEIT: Weit = {
  reisen, strassen: ['C-VERKEHR', 'C-GARTENW', 'C-GARTENO'],
  hinueber: [
    { rails: ['C-QWESTO-C'], dach: { x0: -42, z0: -42, x1: -11, z1: 46 }, y: 9 },
    { rails: ['C-QN1-C'], dach: { x0: -1, z0: -42, x1: 38, z1: -12 }, y: 9 }, { rails: ['C-QN2-C'], dach: { x0: 141, z0: -42, x1: 184, z1: -12 }, y: 9 },
  ],
  randtore: [
    { id: 'C-RT1', name: 'Gassenportal', a: kante('C-QN1-C', 'ende'), b: kante('C-QN2-C', 'anfang') },
    { id: 'C-RT2', name: 'Strandportal', a: kante('C-QWEST-C', 'ende'), b: kante('C-QOST-C', 'ende') },
    { id: 'C-RT3', name: 'Dachportal', a: kante('C-QV4-C', 'ende'), b: kante('C-QVW-C', 'ende') },
    { id: 'C-RT4', name: 'Turmportal', a: kante('C-QTN-C', 'anfang'), b: kante('C-QTS-C', 'ende') },
  ],
  welt: { rect: { x0: -130, z0: -100, x1: 290, z1: 220 }, hoehe: 100, boden: -1.7, unsicht },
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
    { id: 'C-BLASLOCH', name: 'Blasloch hinter der Welle', kind: 'geysir', rect: { x0: 82.6, z0: 163, x1: 87.4, z1: 167.8 }, y: EBBE, to: xzy(134, 42.85, 7.5), apex: 42, ringe: 2, himmel: true },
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
    { id: 'C-W19', name: 'DURCHS WOHNZIMMER', base: 2500, rule: { kind: 'grindSpan', rails: ['C-DRACHEN'], axis: 'x', from: { op: '>=', value: H.x1 - 1 }, to: { op: '<=', value: H.x0 + 1 }, eitherDirection: true } },
    { id: 'C-W18', name: 'DURCH DEN WELLENTUNNEL', base: 1200, rule: { kind: 'airBoxToBox', start: { x: [FLOSS.x0, FLOSS.x1], z: [FLOSS.z0, FLOSS.z1], y: [-1.2, 1] }, land: { x: [124, 146], z: [38, 50], y: [6.5, 13] } } },
    raumGap('C-W15', 'VOM TURM IN DIE BRANDUNG', 1500, [178, 214, 95, 128, 11.8, 16], [-32, 206, 99, 142, -1.2, 5]),
  ],
};
