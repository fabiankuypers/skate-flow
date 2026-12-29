/**
 * src/levels/weit/uluwatu.ts: Die Klippe. Start 42 m über dem Meer auf dem Hochplateau. Nach Westen führt ein Seil über das Meer zu
 * zwei Felsnadeln und weiter an den Strand. Nach Süden hängen vier Warungs untereinander in der Steilwand, von Dach zu Dach geht es
 * hinunter in den Park. Vor dem Strand bricht eine Riesenwelle, deren Kamm man auf 190 m grinden kann. Zwei Geysire werfen
 * den Fahrer vom Riff zurück nach oben.
 */
import { xzy } from '../../core/math';
import type { Primitive, RailDef } from '../types';
import { posts, postPrims } from '../posten';
import { anLeine, boden, bogen, dach, grenze, leine, leinenGap, podest, rampe, sprungGap, stange, type Weit } from './basis';
import { LINIEN } from './linien';

const OBEN = 42;
const plateau = dach('U-PLATEAU', -24, -78, 138, -14, OBEN, -2, 'plazaTile', '');
const warung = [dach('U-WARUNG1', 88, -14, 108, -2, 37, 34, 'woodPanel', 's'), dach('U-WARUNG2', 59, -14, 79, -2, 32, 29, 'woodPanel', 's'), dach('U-WARUNG3', 30, -14, 50, -2, 27, 24, 'woodPanel', 's'), dach('U-WARUNG4', 1, -14, 21, -2, 22, 19, 'woodPanel', 's')] as const;
/** Drei schmale Felssäulen: nur mit Tempo und vollem Sprung. */
const saeulen = [dach('U-SAEULE1', -46, -34, -36, -23, 40, -3, 'plazaTile'), dach('U-SAEULE2', -68, -34, -58, -23, 38, -3, 'plazaTile'), dach('U-SAEULE3', -90, -34, -80, -23, 36, -3, 'plazaTile')] as const;
const nadelW = dach('U-NADELW', -124, 42, -84, 80, 26, -3, 'plazaTile', 'nso');
const nadelS = dach('U-NADELS', -94, 114, -54, 154, 15, -3, 'plazaTile', 'no');
const turm = dach('U-TURM', 14, -78, 34, -61, 46.8, OBEN, 'woodPanel', 'swo');

const pfosten = posts('LW', 'pfahl', 1.0, [[70, OBEN, -40], [-111, 26, 61], [101, 37, -11.4]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  plateau, dach('U-KAP', 124, -14, 138, -2, OBEN, -2, 'plazaTile', ''),
  { kind: 'box', id: 'U-RAMPE0', rect: { x0: 108, z0: -14, x1: 124, z1: -2 }, y0: 34, height: 3, material: 'concrete' },
  { kind: 'bank', id: 'U-RAMPE', rect: { x0: 108, z0: -14, x1: 124, z1: -2 }, yHigh: OBEN, yLow: 37, downhill: 'west', material: 'slopeConcrete' },
  ...warung, ...saeulen, nadelW, nadelS, turm,
  // Plateau: Rampen am Rand, der Aussichtsturm verlangt einen hohen Sprung aus der Rampe davor.
  rampe('U-QN', 'south', -73, [38, 112], OBEN, 3), rampe('U-QO', 'west', 133, [-72, -36], OBEN, 3),
  rampe('U-QT', 'south', -57.9, [15, 33], OBEN, 3, 0),
  rampe('U-QW', 'east', -19, [-76, -58], OBEN, 3), rampe('U-QAUSSICHT', 'south', -73, [16, 32], 46.8, 3, 2),
  ...podest('U-BUEHNE', 78, -58, 90, -52, OBEN, 1.3, 'x'),
  // Felsnadeln: Rampen auf der Meerseite, ein Podest in der Mitte.
  rampe('U-QNW', 'east', -118, [50, 74], 26, 3), rampe('U-QNS', 'east', -88, [126, 150], 15, 3), rampe('U-QNS2', 'north', 148, [-84, -60], 15, 3),
  // Riff bei Ebbe und die Riesenwelle.
  { kind: 'ground', id: 'U-RIFF', rect: { x0: -40, z0: 166, x1: 150, z1: 198 }, y: 0, material: 'marble' },
  { kind: 'ground', id: 'U-RIFFW', rect: { x0: -40, z0: 134, x1: 0, z1: 166 }, y: 0, material: 'marble' },
  { ...rampe('U-WELLE', 'north', 198, [-40, 150], 0, 6.5, 5, 'water'), copingRailId: 'U-KAMM' },
  { kind: 'railPipe', id: 'U-KLIPPENSEILP', railId: 'U-KLIPPENSEIL', style: 'flatbar', posts: false },
  { kind: 'railPipe', id: 'U-NADELSEILP', railId: 'U-NADELSEIL', style: 'flatbar', posts: false },
  { kind: 'railPipe', id: 'U-STRANDSEILP', railId: 'U-STRANDSEIL', style: 'flatbar', posts: false },
  { kind: 'railPipe', id: 'U-WELLENSEILP', railId: 'U-WELLENSEIL', style: 'flatbar', posts: false },
  ...['U-KORB', 'U-BESTELLUNG', 'U-SOGWEST'].map((r): Primitive => ({ kind: 'railPipe', id: `${r}P`, railId: r, style: 'flatbar', posts: false })),
];

/** Mitte und Maße des Felsentors, durch das das Klippenseil läuft (Kulisse). */
export const TOR = { x: -112, z: -45, halb: 17, hoch: 58 } as const;
const klippenseil = leine('U-KLIPPENSEIL', 'Klippenseil', [[-20, -46, OBEN + 0.55], [-27, -46, OBEN + 0.55], [-60, -46.5, 42], [-92, -46, 41], [-116, -44, 39.4], [-138, -32, 37], [-147, -8, 33.4], [-140, 16, 30], [-122, 31, 27.8], [-108, 39, 26.65], [-104, 46, 26.55], [-104, 52, 26.55]], 28);
const nadelseil = leine('U-NADELSEIL', 'Nadelseil', [[-104, 74, 26.55], [-104, 81, 26.4], [-101, 94, 22], [-88, 107, 17.4], [-77, 113.5, 15.7], [-72, 121, 15.55]], 24);
const strandseil = leine('U-STRANDSEIL', 'Strandseil', [[-60, 139, 15.55], [-53, 139, 15.4], [-34, 139.5, 9], [-14, 140.4, 6.2], [-3, 140.6, 5.8], [12, 140.6, 5.6], [20, 140.7, 5], [30, 140.7, 1.2], [35, 140.7, 0.55]], 24);
const wellenseil = leine('U-WELLENSEIL', 'Seil in die Riesenwelle', [[83.5, -20, OBEN + 0.55], [83.5, -13, OBEN + 0.5], [83.5, 20, 35.5], [82, 60, 27], [76, 100, 19], [68, 136, 11], [64, 160, 4.4], [63, 174, 0.8], [63, 180, 0.55]], 29);
const kamm: RailDef = { id: 'U-KAMM', kind: 'coping', name: 'Wellenkamm', points: bogen([[-40, 204.5, 6.5], [150, 204.5, 6.5]], 4), zug: 23 };

/** Lastseil der leeren Körbe: von der letzten Säule östlich am Torpfeiler vorbei auf die Westnadel. */
const korb = leine('U-KORB', 'Korbseil', [[-86, -31, 36.55], [-94, -31, 36.55], [-100, -27, 36], [-103, -14, 34], [-95, 10, 30], [-94, 39, 26.7], [-94, 52, 26.55]], 23);
/** Bestellseil: vom untersten Warungdach zurück auf die oberste Terrasse. */
const bestellung = leine('U-BESTELLUNG', 'Bestellseil', [[12, -8, 22.55], [4, -8, 22.55], [-4, -3, 21], [-3, 9, 18], [10, 16, 12], [23, 16, 9.6], [31, 16, 9.55]], 21);
/** Der Sog: Das Tau der Außenbojen schließt nahtlos an das Westende des Wellenkamms an und führt zum Blasloch zurück. Am Ostende steht die Krabbe. */
const sogW: RailDef = { ...leine('U-SOGWEST', 'Bojentau West', [[-40.4, 204.5, 6.5], [-51, 204.5, 6.5], [-60, 191, 5], [-55, 174, 3], [-38, 161, 1], [-32, 159.5, 0.55]], 22), tags: ['einweg'] };

const rails: RailDef[] = [...LINIEN.uluwatu,
  klippenseil, nadelseil, strandseil, wellenseil, kamm, korb, bestellung, sogW,
  stange('U-SPUELSAUM', 'Spülsaum', 81, 180.5, 121, 180.5, 0.5), stange('U-RIFFRAND', 'Riffrand', -5, 164, -17, 161.8, 0.5),
  stange('U-KAPLAUF', 'Kaplauf', 93, -46, 68, -46, OBEN + 0.5), stange('U-TURMRAHMEN', 'Turmgeländer', 24, -72, 24, -61.5, 47.3),
  { id: 'U-GEL1', kind: 'rail', name: 'Plateaugeländer', points: [xzy(56, -46, OBEN + 0.5), xzy(42, -46, OBEN + 0.5)] },
  { id: 'U-GEL2', kind: 'rail', name: 'Aussichtsgeländer', points: [xzy(20, -30, OBEN + 0.5), xzy(4, -30, OBEN + 0.5)] },
];

/** Wiese hinter dem Plateau bis zur Hecke, die Felsstreifen neben den Terrassen bis zur Felswand (Ost) und zur Kante überm Meer (West). */
const unsicht = [
  boden('U-HINTERLAND', [-27, -84, OBEN], [152, -84, OBEN], [152, -78, OBEN], [-27, -78, OBEN]), boden('U-HINTERLANDO', [138, -78, OBEN], [152, -78, OBEN], [152, -4.9, OBEN], [138, -2, OBEN]),
  ...grenze('U-HECKE', OBEN - 2, OBEN + 40, [-27, -84], [152, -84], [152, -4.9]),
  boden('U-FUSS', [-5, 0, 9], [124.6, 0, 9], [124.6, -13.9, 9.55], [-5, -13.9, 9.55]),
  ...([[0, 38, 9], [38, 84, 6], [84, 130, 3], [130, 166, 0]] as const).map(([a, b, y], i) => boden(`U-OSTRAND${i}`, [120, a, y], [124.6, a, y], [124.6, b, y], [120, b, y])),
  ...([[0, 31.5, 9], [31.5, 46, 7.5], [46, 77.5, 6], [77.5, 92, 4.5], [92, 123.5, 3], [123.5, 134, 1.5]] as const).map(([a, b, y], i) => boden(`U-WESTRAND${i}`, [-5, a, y], [0, a, y], [0, b, y], [-5, b, y])),
  ...grenze('U-OSTWAND', -2, 32, [124.6, -13.9], [124.6, 166], [150, 166]),
];

/** Zwei Riesenkrabben spielen Padel: eine auf der Landspitze am Ende der Welle, eine auf dem Turm eines Floßes davor. Ort (x, z, y) und wo sie den Ball trifft. */
export const KRABBEN = { land: [149, 205.5, 8.1], floss: [99, 232, 4.4], trefferL: [142.6, 204.8, 8.2], trefferF: [102.6, 228.6, 8.6] } as const;
/** Sekunden der drei Schläge. */
export const SCHLAEGE = [0.3, 1.7, 3.15] as const;
const reisen: NonNullable<Weit['reisen']> = [
  { id: 'U-PADEL', name: 'Padelball', art: 'padel', start: { rail: 'U-KAMM', ende: 'ende', vor: 9 },
    weg: [[...KRABBEN.trefferL, SCHLAEGE[0], 'knick'], [121, 220, 25, 1.0], [...KRABBEN.trefferF, SCHLAEGE[1], 'knick'], [122, 219, 23, 2.45], [...KRABBEN.trefferL, SCHLAEGE[2], 'knick'], [132, 130, 60, 4.5], [112, 20, 72, 5.9], [92, -30, 62, 6.7], [84, -36, 52, 7.1]],
    ziel: { rail: 'U-WELLENSEIL', s: 14, dir: 1, tempo: 24, t: 7.9 }, kamera: [{ von: 0.12, bis: 3.45, ort: [112, 178, 14], mitte: [125, 217, 11.5] }, { von: 3.45, bis: 4.5, ort: [112, 178, 14], mitte: [126, 216, 11], fest: true }] },
];

export const ULUWATU_WEIT: Weit = {
  reisen,
  welt: { rect: { x0: -190, z0: -130, x1: 240, z1: 260 }, hoehe: 110, boden: -0.7, unsicht },
  spawn: { pos: xzy(6, -46, OBEN), facing: 'west' },
  primitives, rails, posts: pfosten,
  ziele: [
    ['Spring von der Klippe bis hinunter auf die Terrassen.', 'L-W12'],
    ['Spring über die drei Warungdächer, in einer Kombo.', 'L-W06', 'L-W07', 'L-W08'],
    ['Grinde von der Klippe in die Riesenwelle.', 'L-W04'],
    ['Spring von Säule zu Säule übers Meer, in einer Kombo.', 'L-W09', 'L-W10', 'L-W11'],
    ['Grinde Klippenseil, Nadelseil und Strandseil in einer Kombo.', 'L-W01', 'L-W02', 'L-W03'],
  ],
  launchers: [
    // Wer von der Startklippe oder zwischen den Felssäulen ins Meer fällt, kommt mit einer Wasserfontäne zurück aufs Plateau.
    { id: 'U-MEER', name: 'Meeresfontäne', kind: 'geysir', rect: { x0: -112, z0: -82, x1: -27, z1: -12 }, y: 0, to: xzy(8, -28.5, OBEN), apex: 68, meer: OBEN + 1.5 },
    { id: 'U-GEYSIRW', name: 'Blaslochgeysir', kind: 'geysir', rect: { x0: -27, z0: 157, x1: -22, z1: 162 }, y: 0, to: xzy(-70, 134, 15), apex: 33 },
    { id: 'U-GEYSIRO', name: 'Klippengeysir', kind: 'geysir', rect: { x0: 128, z0: 178, x1: 133, z1: 183 }, y: 0, to: xzy(104, -40, OBEN), apex: 66 },
  ],
  letters: [
    { letter: 'S', pos: xzy(54.5, -8, 35.5) }, { letter: 'K', pos: anLeine(klippenseil, 0.62) }, { letter: 'A', pos: anLeine(nadelseil, 0.6) },
    { letter: 'T', pos: xzy(24, -66, 50.9) }, { letter: 'E', pos: xzy(108, 204.5, 7.8) },
  ],
  gaps: [
    leinenGap('L-W01', klippenseil, 'KLIPPENSEIL', 3000), leinenGap('L-W02', nadelseil, 'VON NADEL ZU NADEL', 1500), leinenGap('L-W03', strandseil, 'SEIL AN DEN STRAND', 1500),
    leinenGap('L-W04', wellenseil, 'VON DER KLIPPE IN DIE RIESENWELLE', 4000), leinenGap('L-W05', kamm, 'DIE GANZE RIESENWELLE', 5000, 0.85),
    sprungGap('L-W06', 'ERSTES WARUNGDACH', 500, warung[0], warung[1], false), sprungGap('L-W07', 'ZWEITES WARUNGDACH', 600, warung[1], warung[2], false), sprungGap('L-W08', 'DRITTES WARUNGDACH', 700, warung[2], warung[3], false),
    sprungGap('L-W09', 'ERSTE SÄULE', 800, plateau, saeulen[0]), sprungGap('L-W10', 'ZWEITE SÄULE', 1000, saeulen[0], saeulen[1]), sprungGap('L-W11', 'LETZTE SÄULE', 1500, saeulen[1], saeulen[2]),
    leinenGap('L-W14', korb, 'MIT DEN KÖRBEN UMS TOR', 2500), leinenGap('L-W15', bestellung, 'BESTELLUNG IST DA', 1200), leinenGap('L-W17', sogW, 'IM SOG NACH WESTEN', 1500),
    { id: 'L-W12', name: 'KLIPPENSPRUNG', base: 2000, rule: { kind: 'airBoxToBox', start: { x: [-24, 138], y: [OBEN - 0.2, OBEN + 4], z: [-30, -13] }, land: { x: [0, 120], y: [-3, 13], z: [-1, 90] } } },
    { id: 'L-W13', name: 'AUF DEN AUSSICHTSTURM', base: 1500, rule: { kind: 'airBoxToBox', start: { x: [14, 34], y: [OBEN, OBEN + 4], z: [-64, -56] }, land: { x: [13, 35], y: [46.6, 47.6], z: [-79, -60] } } },
  ],
};
