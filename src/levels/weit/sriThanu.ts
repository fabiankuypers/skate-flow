/**
 * src/levels/weit/sriThanu.ts: Berg und Meer. Start auf dem Aussichtspunkt 38 m über der Bucht. Die Wimpelleine führt über das ganze
 * Dorf hinaus auf den großen Zen-Felsen, das Bambusseil weiter auf den kleinen, das Bojentau zurück an den Steg. Am Strand wirft der
 * große Gong den Fahrer wieder auf den Berg. Nach Norden geht es am Lianenseil und über drei Shala-Dächer aufs Café, nach Süden über
 * vier Dächer aufs Hängemattendeck. Der Hang selbst ist eine Wiese, die man bis auf die Terrassen hinunterfährt.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, boden, bogen, dach, grenze, leine, leinenGap, rampe, raumGap, schwung, seile, sprungGap, type Weit } from './basis';
import { LINIEN } from './linien';

export const BERG = 38;
/** Hangwiese: Fuß an der Terrasse, Kopf am Aussichtspunkt. */
export const HANG = { x0: 150, x1: 218, z0: 18, z1: 102, unten: 3 } as const;
/** Höhe der Wiese an der Stelle x. */
export const hangHoehe = (x: number): number => HANG.unten + ((x - HANG.x0) / (HANG.x1 - HANG.x0)) * (BERG - HANG.unten);

const berg = dach('S-BERG', 218, 18, 246, 102, BERG, 0, 'plazaTile', '');
const n1 = dach('S-SHALAN1', 206, -20, 240, 7, 31, 27, 'roofTar'), n2 = dach('S-SHALAN2', 160, -24, 194, 4, 25, 21, 'roofTar'), n3 = dach('S-SHALAN3', 114, -36, 148, -8, 19, 15, 'roofTar'), n4 = dach('S-SHALAN4', 68, -36, 102, -8, 12.5, 8.5, 'roofTar');
const s1 = dach('S-SHALAS1', 206, 113, 240, 141, 31, 27, 'roofTar'), s2 = dach('S-SHALAS2', 160, 116, 194, 144, 24.5, 20.5, 'roofTar'), s3 = dach('S-SHALAS3', 114, 130, 148, 158, 17.5, 13.5, 'roofTar'), s4 = dach('S-SHALAS4', 68, 133, 102, 161, 11, 7, 'roofTar');
const f1 = dach('S-FELS1', -124, 8, -78, 56, 6.5, -4, 'marble', 'n'), f2 = dach('S-FELS2', -80, 92, -40, 128, 4, -4, 'marble', 'w');

const wimpel = leine('S-WIMPEL', 'Wimpelleine', [[230, 60, BERG + 0.55], [216, 60, BERG + 0.55], [206, 60, BERG + 0.4], [180, 60, 35.5], [150, 61, 31], [100, 63, 23.5], [50, 63, 17], [0, 58, 12.4], [-40, 46, 9.8], [-62, 34, 8.6], [-80, 25, 7.7], [-92, 21, 7.1], [-99, 23, 7.05], [-102, 28, 7.05], [-102.5, 33, 7.05]], 28);
const bambus = leine('S-BAMBUS', 'Bambusseil', [[-102.5, 45, 7.05], [-102.5, 55, 7], [-101, 70, 7.8], [-93, 84, 7.4], [-82, 94, 6], [-73, 101, 4.75], [-66, 106, 4.55], [-60, 108, 4.55]], 23);
const boje = leine('S-BOJE', 'Bojentau', [[-51, 108.5, 4.55], [-46, 107, 4.55], [-41, 101, 4.4], [-39, 91, 3.7], [-37, 80, 2.7], [-33, 71, 1.7], [-27, 65.5, 0.75], [-20, 64, 0.55]], 21);
const liane = leine('S-LIANE', 'Lianenseil', [[228, 42, BERG + 0.55], [228, 30, BERG + 0.55], [228, 18, BERG + 0.5], [224, 4, 37.2], [208, -16, 35.6], [188, -30, 32], [166, -34, 27.5], [150, -30, 23], [142, -25, 20.4], [135, -22, 19.55], [128, -21.5, 19.55]], 25);
const lang = [wimpel, bambus, boje, liane];
/**
 * Energieleitung: der Rückweg auf den Berg. Sie beginnt einen Sprung hinter dem Beckengeländer in der Halfpipe, steigt über Terrasse
 * und Wiese, taucht unter der Wimpelleine durch und wirft den Fahrer oben in einem weiten Bogen genau auf deren Anfang.
 */
export const ENERGIE: RailDef = { id: 'S-ENERGIE', kind: 'rail', name: 'Energieleitung', strom: 30, tags: ['offen'], points: bogen([
  [112.6, 68.4, 0.5], [118, 66.9, 0.55], [123, 67, 1.3], [127, 68, 3.2], [131, 69.8, 5.2], [136, 72.6, 7.2], [142, 75.4, 8.9], [149, 76.6, 10.4], [158, 75.5, 12.6], [168, 71, 16.3], [178, 64, 21], [188, 56.5, 26.1],
  [198, 49.5, 31.2], [208, 43, 36], [216, 39, 39.6], [223, 36.6, 41.6], [229, 36, 42.2], [234.5, 37.5, 42.1], [238.5, 41.5, 41.9], [240, 47, 41.6], [238.5, 52.5, 41.3], [235.3, 56, 41], [231.3, 57.76, 40.7],
], 1.2) };

const pfosten = posts('SW', 'pfahl', 1.0, [[230, BERG, 90], [-90, 6.5, 44], [-24, 0, 60]]);
const amHang = (x: number, z: number): [number, number, number] => [x, z, hangHoehe(x) + 0.5];

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  berg, { kind: 'bank', id: 'S-HANG', rect: { x0: HANG.x0, z0: HANG.z0, x1: HANG.x1, z1: HANG.z1 }, yHigh: BERG, yLow: HANG.unten, downhill: 'west', material: 'plazaTile' },
  n1, n2, n3, n4, s1, s2, s3, s4, f1, f2,
  rampe('S-QBERG', 'west', 241, [22, 98], BERG, 3, 2),
  rampe('S-QF1', 'east', -119, [12, 52], 6.5, 3), rampe('S-QF2', 'north', 123, [-76, -44], 4, 3),
  // Strand vor dem Park und der Steg hinaus zum Bojentau.
  { kind: 'ground', id: 'S-SAND', rect: { x0: -16, z0: 0, x1: 0, z1: 128 }, y: 0, material: 'concrete' },
  { kind: 'box', id: 'S-STEG', rect: { x0: -42, z0: 58, x1: -16, z1: 70 }, y0: -0.5, height: 0.5, material: 'woodPanel' },
  ...seile(...lang, ENERGIE),
];

const rails: RailDef[] = [...LINIEN.sriThanu,
  ...lang, ENERGIE,
  // Handlauf in Serpentinen den ganzen Hang hinunter.
  schwung('S-SERPENT', 'Serpentinengeländer', [amHang(214, 84), amHang(202, 90), amHang(188, 85), amHang(174, 78), amHang(164, 83), amHang(155, 88)]),
  // Firste der Shalas: Sie biegen in die Richtung des nächsten Dachs.
  schwung('S-FIRSTN1', 'Erster Nordfirst', [[223, -1, 31.6], [222, -6, 31.5], [215, -10, 31.6]]), schwung('S-FIRSTN2', 'Zweiter Nordfirst', [[186, -9, 25.6], [177, -11, 25.5], [169, -14, 25.7]]), schwung('S-FIRSTN4', 'Letzter Nordfirst', [[95, -23, 13.1], [86, -22, 13], [80, -15, 13.2]]),
  schwung('S-FIRSTS1', 'Erster Südfirst', [[223, 119, 31.6], [222, 126, 31.5], [215, 130, 31.6]]), schwung('S-FIRSTS2', 'Zweiter Südfirst', [[186, 130, 25.1], [177, 131.5, 25], [169, 135, 25.2]]), schwung('S-FIRSTS3', 'Dritter Südfirst', [[140, 146, 18.1], [131, 144.5, 18], [123, 146, 18.2]]), schwung('S-FIRSTS4', 'Letzter Südfirst', [[95, 147, 11.6], [86, 146, 11.5], [80, 140, 11.7]]),
];

/** Die Palmdächer hinter den Shalas: eine flache Mulde, dann steigt das Stroh an wie eine Rampe, über den First und drüben hinunter. [Abstand, Höhe über dem Deck], passend zu palmdach() in look/ortBauThanu.ts. */
const STROH = [[0, 0], [0.7, -0.2], [1.5, -0.2], [2.2, 0], [3, 0.62], [3.8, 1.38], [4.6, 2.26], [5.7, 3.6], [6.8, 2.26], [7.6, 1.38], [8.4, 0.62], [9.2, 0], [10.6, -0.7]] as const;
const strohdach = (d: typeof n1): ReturnType<typeof boden>[] => {
  const nord = d.rect.z0 < 40, z = nord ? d.rect.z0 : d.rect.z1, s = nord ? -1 : 1, m = (d.rect.x0 + d.rect.x1) / 2, y = d.y0 + d.height;
  return STROH.slice(1).map(([b, hb], i) => { const [a, ha] = STROH[i]!; return boden(`${d.id}-STROH`, [m - 9.8, z + s * a, y + ha], [m + 9.8, z + s * a, y + ha], [m + 9.8, z + s * b, y + hb], [m - 9.8, z + s * b, y + hb]); });
};
/** Strand bis ans Wasser, an beiden Enden liegen Felsen (look/weit/sriThanu.ts); am Berg geht es hinter der Rampe noch ein Stück die Wiese hinauf. */
export const FELSENDE = [[[0, 0], [-9, -11], [-27, -13]], [[0, 128], [-9, 139], [-27, 141]]] as const;
const unsicht = [
  ...[n1, n3, n4, s1, s2, s3, s4].flatMap(strohdach),
  boden('S-UFER', [-16, 0, 0], [-16, 128, 0], [-27, 128, -0.88], [-27, 0, -0.88]),
  boden('S-UFERN', [-16, 0, 0], [0, 0, 0], [0, -14, 0], [-16, -14, 0]), boden('S-UFERNW', [-16, 0, 0], [-16, -14, 0], [-27, -14, -0.88], [-27, 0, -0.88]),
  boden('S-UFERS', [-16, 128, 0], [0, 128, 0], [0, 142, 0], [-16, 142, 0]), boden('S-UFERSW', [-16, 128, 0], [-16, 142, 0], [-27, 142, -0.88], [-27, 128, -0.88]),
  ...grenze('S-FELSN', -2, 2.6, ...FELSENDE[0]), ...grenze('S-FELSS', -2, 2.6, ...FELSENDE[1]),
  boden('S-BERGWIESE', [246, 18, BERG - 0.08], [246, 102, BERG - 0.08], [262, 102, BERG + 1.84], [262, 18, BERG + 1.84]),
  ...grenze('S-BERGWALD', BERG - 2, BERG + 30, [246, 18], [262, 18], [262, 102], [246, 102]),
];

export const SRI_THANU_WEIT: Weit = {
  welt: { rect: { x0: -190, z0: -110, x1: 300, z1: 230 }, hoehe: 120, boden: -0.7, parkwand: 'ns', parkhoehe: 7, unsicht },
  spawn: { pos: xzy(236, 60, BERG), facing: 'west' },
  primitives, rails, posts: pfosten,
  ziele: [
    ['Grinde die Wimpelleine vom Berg bis hinaus aufs Meer.', 'S-W01'],
    ['Spring im Norden von Shala zu Shala bis aufs Café, in einer Kombo.', 'S-W06', 'S-W07', 'S-W08', 'S-W09'],
    ['Grinde Bambusseil und Bojentau in einer Kombo.', 'S-W02', 'S-W03'],
    ['Spring im Süden über alle vier Dächer, in einer Kombo.', 'S-W10', 'S-W11', 'S-W12', 'S-W13'],
    ['Grinde das Lianenseil bis aufs Shaladach.', 'S-W04'],
    ['Grinde die Energieleitung auf den Berg und spring oben direkt auf die Wimpelleine.', 'S-W16'],
  ],
  launchers: [
    { id: 'S-GONG', name: 'Großer Gong', kind: 'trampolin', rect: { x0: 4, z0: 73, x1: 9, z1: 78 }, y: 0, to: xzy(226, 80, BERG), apex: 72 },
    { id: 'S-KUPPEL', name: 'Dampfkuppel', kind: 'geysir', rect: { x0: 94, z0: 9, x1: 98, z1: 13 }, y: 0, to: xzy(228, 34, BERG), apex: 66 },
    { id: 'S-NETZ', name: 'Hängemattennetz', kind: 'trampolin', rect: { x0: 102, z0: 109, x1: 106, z1: 113 }, y: 0, to: xzy(136, 139, 17.5), apex: 30 },
  ],
  letters: [
    { letter: 'S', pos: anLeine(wimpel, 0.45) }, { letter: 'K', pos: anLeine(bambus, 0.5) }, { letter: 'A', pos: anLeine(liane, 0.55) }, { letter: 'T', pos: anLeine(boje, 0.5) }, { letter: 'E', pos: xzy(154, 137, 26.9) },
  ],
  gaps: [
    leinenGap('S-W01', wimpel, 'VOM BERG BIS INS MEER', 5000), leinenGap('S-W02', bambus, 'VON FELS ZU FELS', 2000), leinenGap('S-W03', boje, 'ZURÜCK AN LAND', 1500), leinenGap('S-W04', liane, 'MIT DER LIANE INS DORF', 3000),
    leinenGap('S-W15', ENERGIE, 'GUTE ENERGIE STEIGT NACH OBEN', 2500),
    { id: 'S-W16', name: 'EINMAL VOLL AUFGELADEN', base: 4000, rule: { kind: 'grindSequence', steps: [['S-ENERGIE'], ['S-WIMPEL']], noGroundContact: true } },
    { id: 'S-W05', name: 'DEN GANZEN BERG HINUNTER', base: 1500, rule: { kind: 'grindDistance', rails: ['S-SERPENT'], minM: 48 } },
    sprungGap('S-W06', 'ERSTE SHALA', 600, berg, n1, false), sprungGap('S-W07', 'ZWEITE SHALA', 700, n1, n2, false), sprungGap('S-W08', 'DRITTE SHALA', 800, n2, n3, false),
    raumGap('S-W09', 'VOM PALMDACH AUFS CAFÉ', 1200, [67, 103, -37, -7, 12.3, 16], [54, 88, 2, 24, 2.8, 4]),
    sprungGap('S-W10', 'ÜBER DIE SCHLUCHT', 600, berg, s1, false), sprungGap('S-W11', 'SONNENDECK', 700, s1, s2, false), sprungGap('S-W12', 'MONDDECK', 800, s2, s3, false), sprungGap('S-W13', 'LETZTES PALMDACH', 1000, s3, s4, false),
    raumGap('S-W14', 'DIREKT IN DIE HÄNGEMATTE', 1200, [67, 103, 132, 162, 10.8, 15], [54, 94, 112, 128, 2.8, 4]),
  ],
};
