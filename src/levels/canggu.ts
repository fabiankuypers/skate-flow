/**
 * src/levels/canggu.ts: „Canggu“, die Küstenleiter.
 *
 * Zwei lange Achsen in Ost-West-Richtung: die Promenade am Strand (0 m, Spuren z=80 und z=75) und die Gasse mit den
 * Warungs (1,5 m, Spuren z=26 und z=31). Vier Querwege (x=20, 68, 116, 164) verbinden sie über eine Stufe von 1,5 m,
 * zwei Diagonalen schneiden durch die Blöcke. An den Enden stehen Quarterpipes: hoch, Revert, auf der Nachbarspur zurück.
 * Über der Gasse läuft als dritte Spur der Dachweg (z=11). Jede Ecke hat Radius 10; die Bögen bleiben frei.
 */
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { mitWelt } from './weit/basis';
import { CANGGU_WEIT, WOHNUNG } from './weit/canggu';
import { postPrims, posts } from './posten';
import { xzy } from '../core/math';
import type { Vec3 } from '../core/types';
import type { GoalCondition, GoalDef } from '../data/goals';
import type { BoxPrim, GapDef, LevelDef, Primitive, RailDef } from './types';

const solid = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, extra: Partial<BoxPrim> = {}): BoxPrim =>
  ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: 0, height: top, material: 'concrete', ...extra });

/** Gasse und alles nördlich der Stufe. */
const Y = 1.5;
/** Dächer der Warungs. */
const DACH = 4.5;
export const QUERWEGE = [20, 68, 116, 164] as const;
/** Lage der Stufe je Querweg. */
const STUFE = [50, 50, 58, 58] as const;

const pfosten = posts('C', 'pfahl', 1.0, [[133.5, 1.5, 30], [40.5, 1.5, 15], [61.5, 0, 64.5], [16.5, 0, 72], [109.5, 0, 70.5]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'C-PROMENADE', rect: { x0: 0, z0: 50, x1: 184, z1: 88 }, y: 0, material: 'plazaTile' },
  { kind: 'ground', id: 'C-STRAND', rect: { x0: 0, z0: 93, x1: 184, z1: 100 }, y: -1, material: 'marble' },
  { kind: 'bank', id: 'C-STRANDRAMPE', rect: { x0: 0, z0: 88, x1: 184, z1: 93 }, yHigh: 0, yLow: -1, downhill: 'south', material: 'slopeConcrete' },
  solid('C-OBENW', 0, 0, 110, 50, Y, { material: 'asphalt' }),
  solid('C-OBENO', 110, 0, 184, 58, Y, { material: 'asphalt' }),

  // Rampen an den Stufen: im Osten und Westen über die ganze Breite, am zweiten Querweg neben der Treppe.
  { kind: 'bank', id: 'C-R1', rect: { x0: 14, z0: 50, x1: 26, z1: 55 }, yHigh: Y, yLow: 0, downhill: 'south', material: 'slopeConcrete' },
  { kind: 'bank', id: 'C-R2', rect: { x0: 66, z0: 50, x1: 74, z1: 55 }, yHigh: Y, yLow: 0, downhill: 'south', material: 'slopeConcrete' },
  { kind: 'bank', id: 'C-R3', rect: { x0: 110, z0: 58, x1: 122, z1: 63 }, yHigh: Y, yLow: 0, downhill: 'south', material: 'slopeConcrete' },
  { kind: 'bank', id: 'C-R4', rect: { x0: 160, z0: 58, x1: 172, z1: 63 }, yHigh: Y, yLow: 0, downhill: 'south', material: 'slopeConcrete' },
  { kind: 'bank', id: 'C-RA', rect: { x0: 44, z0: 50, x1: 58, z1: 54 }, yHigh: Y, yLow: 0, downhill: 'south', material: 'slopeConcrete' },
  { kind: 'bank', id: 'C-RC', rect: { x0: 122, z0: 58, x1: 134, z1: 63 }, yHigh: Y, yLow: 0, downhill: 'south', material: 'slopeConcrete' },

  // --- Enden: Quarterpipes ------------------------------------------------------------------------
  { kind: 'quarterPipe', id: 'C-QOST', facing: 'west', footLine: 178, copingLine: 181, span: [63, 88], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'C-QOST-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'C-QOSTO', facing: 'west', footLine: 178, copingLine: 181, span: [17, 57], baseY: Y, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'C-QOSTO-C', material: 'slopeConcrete' },
  { kind: 'arcRamp', id: 'C-QNO', centre: { x: 167, z: 17 }, copingR: 14, fromDeg: -90, toDeg: 0, baseY: Y, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'C-QNO-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'C-QN2', facing: 'south', footLine: 6, copingLine: 3, span: [140, 167], baseY: Y, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'C-QN2-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'C-QN1', facing: 'south', footLine: 6, copingLine: 3, span: [17, 42], baseY: Y, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'C-QN1-C', material: 'slopeConcrete' },
  { kind: 'arcRamp', id: 'C-QNW', centre: { x: 17, z: 17 }, copingR: 14, fromDeg: 180, toDeg: 270, baseY: Y, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'C-QNW-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'C-QWESTO', facing: 'east', footLine: 6, copingLine: 3, span: [17, 49], baseY: Y, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'C-QWESTO-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'C-QWEST', facing: 'east', footLine: 6.5, copingLine: 3, span: [55, 88], copingHeight: 3.5, radius: 3.5, deckDepth: 3, copingRailId: 'C-QWEST-C', material: 'slopeConcrete' },

  // --- Dachweg über der Gasse -----------------------------------------------------------------------
  solid('C-D1', 102, 4, 120, 18, 3, { material: 'roofTar' }),
  solid('C-D2', 80, 4, 102, 18, DACH, { material: 'roofTar' }),
  solid('C-D3', 50, 4, 74, 18, DACH, { material: 'roofTar' }),
  // Sonnensegel in der Lücke: wer das Seil verfehlt, rollt darüber aufs nächste Dach.
  { kind: 'bank', id: 'C-SEGEL', rect: { x0: 74, z0: 6, x1: 80, z1: 16 }, yHigh: DACH, yLow: 3.3, downhill: 'east', material: 'mapleDark' },
  { kind: 'bank', id: 'C-DR1', rect: { x0: 120, z0: 13.5, x1: 126, z1: 18 }, yHigh: 3, yLow: Y, downhill: 'east', material: 'slopeConcrete' },
  { kind: 'bank', id: 'C-DR2', rect: { x0: 102, z0: 13.5, x1: 108, z1: 18 }, yHigh: DACH, yLow: 3, downhill: 'east', material: 'slopeConcrete' },

  // --- Block West: Surfladen und Garten ---------------------------------------------------------------
  solid('C-SURFLADEN', 53, 34, 62, 44, 5.5, { material: 'brick' }),
  { kind: 'pyramid', id: 'C-GARTEN', rect: { x0: 29, z0: 57, x1: 39, z1: 67 }, height: 1.2, rampRunM: 3.5, material: 'slopeConcrete' },

  // --- Block Mitte: Strandclub mit leerem Pool -------------------------------------------------------
  solid('C-CLUB', 80, 38, 104, 50, DACH, { material: 'woodPanel' }),
  { kind: 'bank', id: 'C-CLUBW', rect: { x0: 74, z0: 40, x1: 80, z1: 48 }, yHigh: DACH, yLow: Y, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'bank', id: 'C-CLUBO', rect: { x0: 104, z0: 40, x1: 110, z1: 48 }, yHigh: DACH, yLow: Y, downhill: 'east', material: 'slopeConcrete' },
  { kind: 'bowl', id: 'C-POOL', rect: { x0: 81, z0: 53, x1: 103, z1: 69 }, depth: 2.7, wallRadius: 2.4, cornerRadius: 5, copingRailId: 'C-POOL-C', material: 'slopeConcrete' },

  // --- Block Ost: Strandhaus -------------------------------------------------------------------------
  { kind: 'building', id: 'C-HAUS', rect: { x0: 140, z0: 34, x1: 158, z1: 52 }, height: 7.5, style: 'block', material: 'brick' },

  // --- Bänke und Mauern auf den Spuren ---------------------------------------------------------------
  { kind: 'box', id: 'C-BANKP', rect: { x0: 85, z0: 80, x1: 95.5, z1: 81.2 }, y0: 0, height: 0.5, grindable: true, material: 'concrete' },
  { kind: 'box', id: 'C-TRESEN', rect: { x0: 93, z0: 24.8, x1: 104, z1: 26 }, y0: Y, height: 0.5, grindable: true, material: 'woodPanel' },
  ...([[26, 44], [92, 110], [122, 158]] as const).map(([x0, x1], i): Primitive => ({ kind: 'box', id: `C-MAUER${i + 1}`, rect: { x0, z0: 87.2, x1, z1: 88 }, y0: 0, height: 0.5, grindable: true, material: 'concrete' })),
];

const line = (id: string, name: string, z: number, x0: number, x1: number, y: number): RailDef => ({ id, kind: 'rail', name, points: [xzy(x0, z, y), xzy(x1, z, y)] });
/** Punkte eines Bogens, Grad wie im Level: 0 = Osten, 90 = Süden. */
const arc = (cx: number, cz: number, r: number, from: number, to: number, y: number): Vec3[] => {
  const n = Math.ceil(Math.abs(to - from) / 8);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return xzy(cx + Math.cos(a) * r, cz + Math.sin(a) * r, y);
  });
};
const wave = (x0: number, x1: number, f: (x: number) => Vec3): Vec3[] => {
  const n = Math.ceil(Math.abs(x1 - x0) / 1);
  return Array.from({ length: n + 1 }, (_, i) => f(x0 + ((x1 - x0) * i) / n));
};

const rails: RailDef[] = [
  // Promenade, Hauptspur nach Osten (z=80) und Rückspur nach Westen (z=75).
  line('C-P1', 'Bambusgeländer', 80, 35, 46, 0.5),
  { id: 'C-P3', kind: 'rail', name: 'Wellengeländer', points: wave(131, 142, (x) => xzy(x, 80, 0.7 - 0.2 * Math.cos(((x - 131) / 5.5) * 2 * Math.PI))) },
  line('C-P4', 'Strandgeländer Ost', 75, 131, 142, 0.5),
  line('C-P5', 'Strandgeländer Mitte', 75, 96, 106, 0.5),
  { id: 'C-WELLE', kind: 'rail', name: 'Lange Welle', points: wave(48, 88, (x) => xzy(x, 85 + Math.sin(((x - 48) / 20) * 2 * Math.PI) * 0.9, 0.5)) },
  // Gasse nach Westen (z=26) und nach Osten (z=31).
  line('C-W1', 'Gassengeländer Ost', 26, 137, 148, Y + 0.5),
  line('C-W3', 'Gassengeländer West', 26, 41, 52, Y + 0.5),
  line('C-O1', 'Rollergeländer West', 31, 35, 46, Y + 0.5),
  line('C-O2', 'Rollergeländer Mitte', 31, 75, 84, Y + 0.5),
  // Treppengeländer neben der Sprungspur jedes Querwegs.
  ...QUERWEGE.map((x, i): RailDef => {
    const z = STUFE[i]!, gx = x - 3.5;
    return { id: `C-T${i + 1}`, kind: 'rail', name: 'Treppengeländer', points: [xzy(gx, z - 5, Y + 0.6), xzy(gx, z, Y + 0.6), xzy(gx, z + 5, 0.6), xzy(gx, z + 7, 0.6)] };
  }),
  // Lange Fahrten kommen mit über 20 m/s an: das Kurvengeländer trägt sie durch die letzte Ecke bis an die Stufe.
  { id: 'C-KURVE', kind: 'rail', name: 'Kurvengeländer', points: [xzy(146.5, 80, 0.5), ...arc(150, 66, 14, 90, 0, 0.5), xzy(164, 64, 0.5)] },
  line('C-SEIL', 'Seil zwischen den Dächern', 11, 69, 87, DACH + 0.5),
];

const INF = Infinity;
const span = (id: string, name: string, base: number, rail: string, from: number, to: number): GapDef =>
  ({ id, name, base, rule: { kind: 'grindSpan', rails: [rail], axis: 'x', from: { op: from > to ? '>=' : '<=', value: from }, to: { op: from > to ? '<=' : '>=', value: to }, eitherDirection: true } });
const step = (i: number, name: string): GapDef => {
  const x = QUERWEGE[i]!, z = STUFE[i]!;
  return { id: `C-G0${i + 1}`, name, base: 200, rule: { kind: 'airBoxToBox', start: { x: [x - 7, x + 7], y: [-0.1, 0.1], z: [z + 5, z + 14] }, land: { x: [x - 7, x + 7], y: [Y - 0.1, Y + 0.1], z: [z - 14, z] }, eitherDirection: true } };
};
const corner = (id: string, name: string, surface: string, x: number, z: number): GapDef =>
  ({ id, name, base: 500, rule: { kind: 'surfaceAzimuth', surface, centre: { x, z }, minDeltaDeg: 25 } });

const gaps: GapDef[] = [
  step(0, 'BOOTSRAMPE'), step(1, 'CLUBTREPPE'), step(2, 'REISFELDSTUFE'), step(3, 'STRANDHAUSSTUFE'),
  { id: 'C-G05', name: 'DURCH DEN GARTEN', base: 400, rule: { kind: 'airBoxToBox', start: { x: [44, 66], y: [-0.1, 0.1], z: [54, 64] }, land: { x: [38, 56], y: [Y - 0.1, Y + 0.1], z: [38, 50] } } },
  { id: 'C-G06', name: 'ÜBER DIE ABKÜRZUNG', base: 400, rule: { kind: 'airBoxToBox', start: { x: [112, 130], y: [Y - 0.1, Y + 0.1], z: [46, 58] }, land: { x: [124, 146], y: [-0.1, 0.1], z: [62, 76] } } },
  span('C-G07', 'GANZES BAMBUSGELÄNDER', 200, 'C-P1', 37, 44),
  span('C-G08', 'GANZE WELLE', 250, 'C-P3', 133, 140),
  span('C-G09', 'GANZES GASSENGELÄNDER', 200, 'C-W1', 146, 139),
  span('C-G10', 'BIS ZUM LETZTEN WARUNG', 200, 'C-W3', 50, 43),
  { id: 'C-G11', name: 'LANGE WELLE', base: 750, rule: { kind: 'grindDistance', rails: ['C-WELLE'], minM: 32 } },
  { id: 'C-G12', name: 'SEILTANZ ÜBER DER GASSE', base: 750, rule: { kind: 'grindSpan', rails: ['C-SEIL'], axis: 'x', from: { op: '>=', value: 81 }, to: { op: '<=', value: 73 }, eitherDirection: true } },
  { id: 'C-G13', name: 'VOM DACH IN DIE GASSE', base: 500, rule: { kind: 'airBoxToBox', start: { x: [48, 104], y: [DACH - 0.1, DACH + 0.7], z: [3, 19] }, land: { y: [Y - 0.1, Y + 0.1] } } },
  { id: 'C-G14', name: 'VOM CLUB IN DEN POOL', base: 1000, rule: { kind: 'dropIn', surfaces: ['C-POOL'], minStartY: 4 } },
  { id: 'C-G15', name: 'VOM CLUB AUF DIE PROMENADE', base: 1000, rule: { kind: 'airBoxToBox', start: { x: [79, 105], y: [DACH - 0.1, INF], z: [37, 52] }, land: { y: [-0.1, 0.1], z: [69, 88] } } },
  { id: 'C-G16', name: 'POOLHIMMEL', base: 300, rule: { kind: 'airApexIn', within: { x: [79, 105], z: [51, 71] }, minApexY: 3 } },
  { id: 'C-G17', name: 'OSTWELLE', base: 300, rule: { kind: 'airApexIn', within: { x: [176, 184], z: [62, 89] }, minApexY: 6 } },
  { id: 'C-G18', name: 'WESTWELLE', base: 300, rule: { kind: 'airApexIn', within: { x: [0, 8], z: [16, 50] }, minApexY: 7.5 } },
  { id: 'C-G27', name: 'DURCH DIE KURVE', base: 400, rule: { kind: 'grindDistance', rails: ['C-KURVE'], minM: 14 } },
  corner('C-G19', 'NORDWESTECKE', 'C-QNW', 17, 17), corner('C-G20', 'NORDOSTECKE', 'C-QNO', 167, 17),
  { id: 'C-G21', name: 'ERSTES WARUNGDACH', base: 200, rule: { kind: 'airBoxToBox', start: { x: [118, 134], y: [Y - 0.1, Y + 0.1], z: [3, 19] }, land: { x: [101, 121], y: [2.9, 3.1], z: [3, 19] } } },
  { id: 'C-G22', name: 'ZWEITES WARUNGDACH', base: 250, rule: { kind: 'airBoxToBox', start: { x: [101, 114], y: [2.9, 3.1], z: [3, 19] }, land: { x: [80, 103], y: [DACH - 0.1, DACH + 0.1], z: [3, 19] } } },
  { id: 'C-G23', name: 'VON DACH ZU DACH', base: 500, rule: { kind: 'airBoxToBox', start: { x: [79, 102], y: [DACH - 0.1, DACH + 0.1], z: [3, 19] }, land: { x: [49, 75], y: [DACH - 0.1, DACH + 0.1], z: [3, 19] }, eitherDirection: true } },
  { id: 'C-G24', name: 'PROMENADENMANUAL', base: 500, rule: { kind: 'manualSpan', within: { y: [-0.1, 0.1], z: [70, 88] }, axis: 'x', from: { op: '<=', value: 56 }, to: { op: '>=', value: 76 }, eitherDirection: true } },
  { id: 'C-G25', name: 'GASSENMANUAL', base: 500, rule: { kind: 'manualSpan', within: { y: [Y - 0.1, Y + 0.1], z: [18, 36] }, axis: 'x', from: { op: '<=', value: 108 }, to: { op: '>=', value: 128 }, eitherDirection: true } },
  { id: 'C-G26', name: 'STRANDMAUER', base: 400, rule: { kind: 'grindDistance', rails: [1, 2, 3].map((i) => `C-MAUER${i}:edge-north`), minM: 14 } },
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef =>
  ({ id: `C-Z${String(index).padStart(2, '0')}`, levelId: 'canggu', index, name, condition });

const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Spring quer durch den Garten in die Gasse.', { kind: 'gapsInCombo', gapIds: ['C-G05'] }),
  goal(5, 'Grinde das Seil zwischen den Dächern.', { kind: 'gapsInCombo', gapIds: ['C-G12'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Spring vom Dach des Strandclubs in den Pool.', { kind: 'gapsInCombo', gapIds: ['C-G14'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Flieg an beiden Enden der Küste hoch über die Welle, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['C-G17', 'C-G18'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'canggu',
  name: 'Canggu',
  size: { x: 184, z: 100 },
  boundaryHeight: 26,
  environment: 'canggu',
  spawn: { pos: xzy(29, 80, 0), facing: 'east' },
  spawnArea: { x0: 26, z0: 77, x1: 32, z1: 83 },
  primitives,
  posts: pfosten,
  rails,
  zeitlupen: [{ x: [WOHNUNG.x0 - 2.5, WOHNUNG.x1 + 2.5], y: [WOHNUNG.boden - 0.3, WOHNUNG.first], z: [WOHNUNG.n, WOHNUNG.s], tempo: 7.5 }],
  senken: [xzy(160.6, 75.2, 0), xzy(6.5, -17.2, 9)],
  gaps,
  letters: [
    { letter: 'S', pos: xzy(68, 53, 3) },
    { letter: 'K', pos: xzy(46.5, 26, 3.6) },
    { letter: 'A', pos: xzy(78, 11, 6.2) },
    { letter: 'T', pos: xzy(180.6, 76, 7) },
    { letter: 'E', pos: xzy(53, 50, 3.2) },
  ],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
};

export const CANGGU = mitParkinseln(mitAnschluss(mitWelt(PARK, CANGGU_WEIT)));
