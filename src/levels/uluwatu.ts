/**
 * src/levels/uluwatu.ts: „Uluwatu“, der Abstieg an der Klippe.
 *
 * Vier Terrassen übereinander, jede 3 m tiefer als die vorige: Klippe (9 m, Spur z=16), Café (6 m, z=62), Restaurant
 * (3 m, z=108) und Strand (0 m, z=154). Hinunter geht es im Osten (x=104), in der Felsrinne in der Mitte (x=66) oder im
 * Westen (x=30), jeweils mit einem großen Sprung. Hinauf führt außen im Westen der Aufstieg (x=16) mit zwei Stufen zu
 * 1,5 m je Terrasse. Je zwei Terrassen ergeben einen Rundkurs, alle zusammen den ganzen Abstieg.
 */
import { mitAnschluss } from './anschluss';
import { postPrims, posts } from './posten';
import { mitWelt } from './weit/basis';
import { ULUWATU_WEIT } from './weit/uluwatu';
import { xzy } from '../core/math';
import type { GoalCondition, GoalDef } from '../data/goals';
import { mitParkinseln } from './parkinseln';
import type { BoxPrim, GapDef, LevelDef, Primitive, RailDef } from './types';

const solid = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, extra: Partial<BoxPrim> = {}): BoxPrim =>
  ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: 0, height: top, material: 'concrete', ...extra });
const TOP = 9, MITTE = 6, TIEF = 3;
/** Kanten der Terrassen und Stufen des Aufstiegs. */
const KANTE = [38, 84, 130] as const;
const stufen: Primitive[] = [0, 1, 2].flatMap((i): Primitive[] => {
  const z = 46 * i, y = TOP - 3 * i;
  return [
    solid(`L-STUFE${i + 1}`, 0, 31.5 + z, 22, 46 + z, y - 1.5, { material: 'plazaTile' }),
    { kind: 'bank', id: `L-RA${i + 1}`, rect: { x0: 19, z0: 31.5 + z, x1: 22, z1: 36 + z }, yHigh: y, yLow: y - 1.5, downhill: 'south', material: 'slopeConcrete' },
    { kind: 'bank', id: `L-RB${i + 1}`, rect: { x0: 19, z0: 46 + z, x1: 22, z1: 50.5 + z }, yHigh: y - 1.5, yLow: y - 3, downhill: 'south', material: 'slopeConcrete' },
  ];
});

const west = (id: string, z0: number, z1: number, baseY: number): Primitive =>
  ({ kind: 'quarterPipe', id, facing: 'east', footLine: 7, copingLine: 4, span: [z0, z1], baseY, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: `${id}-C`, material: 'slopeConcrete' });
const ost = (id: string, z0: number, z1: number, baseY: number): Primitive =>
  ({ kind: 'quarterPipe', id, facing: 'west', footLine: 113, copingLine: 116, span: [z0, z1], baseY, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: `${id}-C`, material: 'slopeConcrete' });

const pfosten = posts('L', 'pfahl', 1.0, [[84, 6, 66], [60, 6, 66], [51, 3, 112.5], [76.5, 9, 28.5], [58.5, 0, 148.5]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'L-STRAND', rect: { x0: 0, z0: 130, x1: 120, z1: 166 }, y: 0, material: 'concrete' },
  solid('L-T1W', 0, 0, 22, 31.5, TOP, { material: 'plazaTile' }), solid('L-T1', 22, 0, 120, KANTE[0], TOP, { material: 'plazaTile' }),
  solid('L-T2W', 0, 46, 22, 77.5, MITTE, { material: 'brick' }), solid('L-T2', 22, KANTE[0], 120, KANTE[1], MITTE, { material: 'brick' }),
  solid('L-T3W', 0, 92, 22, 123.5, TIEF), solid('L-T3', 22, KANTE[1], 120, KANTE[2], TIEF),
  ...stufen,
  west('L-QW1', 3, 30, TOP), west('L-QW2', 51, 76, MITTE), west('L-QW3', 97, 122, TIEF), west('L-QW4', 143, 163, 0),
  ost('L-QO1', 3, 36, TOP), ost('L-QO2', 52, 82, MITTE), ost('L-QO3', 98, 128, TIEF), ost('L-QO4', 144, 163, 0),
  { kind: 'quarterPipe', id: 'L-QNORD', facing: 'south', footLine: 6, copingLine: 3, span: [22, 98], baseY: TOP, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'L-QNORD-C', material: 'slopeConcrete' },
  // Café und Restaurant: ihre Dächer liegen auf der Höhe der Terrasse darüber.
  { kind: 'box', id: 'L-CAFE', rect: { x0: 74, z0: 41, x1: 94, z1: 53 }, y0: MITTE, height: 3, material: 'woodPanel' },
  { kind: 'box', id: 'L-RESTAURANT', rect: { x0: 74, z0: 87, x1: 94, z1: 99 }, y0: TIEF, height: 3, material: 'woodPanel' },
  { kind: 'box', id: 'L-BANK2', rect: { x0: 40, z0: 70, x1: 52, z1: 72.5 }, y0: MITTE, height: 0.5, grindable: true, material: 'concrete' },
  // Strand: leerer Pool, Spine und eine lange Welle vor dem Meer.
  { kind: 'bowl', id: 'L-POOL', rect: { x0: 73, z0: 133, x1: 92, z1: 146.5 }, depth: 2.6, wallRadius: 2.3, cornerRadius: 4.5, copingRailId: 'L-POOL-C', material: 'slopeConcrete' },
  { kind: 'spine', id: 'L-SPINE', axis: 'z', centre: 40, span: [148, 160], copingHeight: 3, radius: 3, gapWidth: 2, copingRailIds: ['L-SPINE-W', 'L-SPINE-O'], material: 'slopeConcrete' },
];

const lineX = (id: string, name: string, z: number, x0: number, x1: number, y: number, kind: 'rail' | 'ledge' = 'rail'): RailDef => ({ id, kind, name, points: [xzy(x0, z, y), xzy(x1, z, y)] });

const rails: RailDef[] = [
  lineX('L-K1', 'Klippengeländer West', 16, 36, 47, TOP + 0.5), lineX('L-K2', 'Klippengeländer Ost', 16, 74, 84, TOP + 0.5),
  lineX('L-C1', 'Cafégeländer Ost', 62, 77, 87, MITTE + 0.5), lineX('L-C2', 'Cafégeländer West', 62, 46, 55.5, MITTE + 0.5),
  lineX('L-R1', 'Restaurantgeländer Ost', 108, 77, 87, TIEF + 0.5), lineX('L-R2', 'Restaurantgeländer West', 108, 46, 55.5, TIEF + 0.5),
  lineX('L-S1', 'Strandgeländer', 154, 72, 82, 0.5),
  // Die Kanten der Terrassen lassen sich auf ganzer Länge grinden.
  lineX('L-KANTE1', 'Klippenkante', KANTE[0], 24, 72, TOP, 'ledge'), lineX('L-KANTE2', 'Cafékante', KANTE[1], 36, 72, MITTE, 'ledge'), lineX('L-KANTE3', 'Restaurantkante', KANTE[2], 24, 98, TIEF, 'ledge'),
  { id: 'L-SPINE-W', kind: 'coping', points: [xzy(39, 148, 3), xzy(39, 160, 3)], tags: ['transfer'], transferPlane: { axis: 'x', at: 40 } },
  { id: 'L-SPINE-O', kind: 'coping', points: [xzy(41, 148, 3), xzy(41, 160, 3)], tags: ['transfer'], transferPlane: { axis: 'x', at: 40 } },
];

const span = (id: string, name: string, base: number, rail: string, a: number, b: number): GapDef =>
  ({ id, name, base, rule: { kind: 'grindSpan', rails: [rail], axis: 'x', from: { op: '<=', value: a }, to: { op: '>=', value: b }, eitherDirection: true } });
/** Sprung über eine Terrassenkante, von `y` drei Meter hinunter. */
const drop = (id: string, name: string, base: number, i: number, x: readonly [number, number]): GapDef => {
  const z = KANTE[i]!, y = TOP - 3 * i;
  return { id, name, base, rule: { kind: 'airBoxToBox', start: { x, y: [y - 0.1, y + 0.1], z: [z - 14, z + 0.5] }, land: { x: [x[0] - 6, x[1] + 6], y: [y - 3.1, y - 2.9], z: [z, z + 26] } } };
};
const RINNE = [58, 74] as const, OSTEN = [96, 112] as const, WESTEN = [22, 40] as const;

const gaps: GapDef[] = [
  drop('L-G01', 'VON DER KLIPPE ZUM CAFÉ', 300, 0, OSTEN), drop('L-G02', 'VOM CAFÉ ZUM RESTAURANT', 300, 1, OSTEN), drop('L-G03', 'VOM RESTAURANT AN DEN STRAND', 300, 2, OSTEN),
  drop('L-G04', 'FELSRINNE OBEN', 400, 0, RINNE), drop('L-G05', 'FELSRINNE MITTE', 400, 1, RINNE), drop('L-G06', 'FELSRINNE UNTEN', 400, 2, RINNE),
  drop('L-G07', 'WESTSPRUNG', 300, 1, WESTEN),
  ...[0, 1, 2].map((i): GapDef => ({ id: `L-G${String(8 + i).padStart(2, '0')}`, name: ['LETZTE STUFEN ZUR KLIPPE', 'STUFEN ZUM CAFÉ', 'STUFEN ZUM RESTAURANT'][i]!, base: 250, rule: { kind: 'airBoxToBox', start: { x: [0, 22], y: [TOP - 3 * i - 1.6, TOP - 3 * i - 1.4], z: [31 + 46 * i, 46 + 46 * i] }, land: { x: [0, 22], y: [TOP - 3 * i - 0.1, TOP - 3 * i + 0.1], z: [16 + 46 * i, 32 + 46 * i] } } })),
  { id: 'L-G11', name: 'TRANSFER AM MEER', base: 500, rule: { kind: 'transferOn', rails: ['L-SPINE-W', 'L-SPINE-O'] } },
  span('L-G12', 'KLIPPENGELÄNDER WEST', 200, 'L-K1', 38, 45), span('L-G13', 'KLIPPENGELÄNDER OST', 200, 'L-K2', 76, 82),
  span('L-G14', 'CAFÉGELÄNDER', 200, 'L-C1', 79, 85), span('L-G15', 'RESTAURANTGELÄNDER', 200, 'L-R1', 79, 85), span('L-G16', 'STRANDGELÄNDER', 200, 'L-S1', 74, 80),
  { id: 'L-G17', name: 'DIE GANZE KLIPPENKANTE', base: 1500, rule: { kind: 'grindDistance', rails: ['L-KANTE1'], minM: 40 } },
  { id: 'L-G18', name: 'LANGE RESTAURANTKANTE', base: 1500, rule: { kind: 'grindDistance', rails: ['L-KANTE3'], minM: 50 } },
  { id: 'L-G19', name: 'AUFS CAFÉDACH', base: 500, rule: { kind: 'airBoxToBox', start: { x: [70, 98], y: [TOP - 0.1, TOP + 0.6], z: [24, 38.5] }, land: { x: [74, 94], y: [TOP - 0.1, TOP + 0.1], z: [41, 53] } } },
  { id: 'L-G20', name: 'AUFS RESTAURANTDACH', base: 500, rule: { kind: 'airBoxToBox', start: { x: [70, 98], y: [MITTE - 0.1, MITTE + 0.6], z: [70, 84.5] }, land: { x: [74, 94], y: [MITTE - 0.1, MITTE + 0.1], z: [87, 99] } } },
  { id: 'L-G21', name: 'VOM RESTAURANT IN DEN POOL', base: 1000, rule: { kind: 'dropIn', surfaces: ['L-POOL'], minStartY: 2.9 } },
  { id: 'L-G22', name: 'HOCH ÜBER DEM MEER', base: 400, rule: { kind: 'airApexIn', within: { x: [111, 120], z: [2, 38] }, minApexY: 15 } },
  { id: 'L-G23', name: 'SONNENUNTERGANG', base: 300, rule: { kind: 'airApexIn', within: { x: [0, 9], z: [2, 32] }, minApexY: 14 } },
  { id: 'L-G24', name: 'CAFÉTERRASSE IM MANUAL', base: 500, rule: { kind: 'manualSpan', within: { y: [MITTE - 0.1, MITTE + 0.1], z: [52, 80] }, axis: 'x', from: { op: '<=', value: 62 }, to: { op: '>=', value: 74 }, eitherDirection: true } },
  { id: 'L-G25', name: 'STRANDMANUAL', base: 500, rule: { kind: 'manualSpan', within: { y: [-0.1, 0.1], z: [146, 162] }, axis: 'x', from: { op: '<=', value: 50 }, to: { op: '>=', value: 64 }, eitherDirection: true } },
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef =>
  ({ id: `L-Z${String(index).padStart(2, '0')}`, levelId: 'uluwatu', index, name, condition });

const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Spring von der Klippe aufs Dach des Cafés.', { kind: 'gapsInCombo', gapIds: ['L-G19'] }),
  goal(5, 'Flieg am Strand über den Rücken der Doppelrampe.', { kind: 'gapsInCombo', gapIds: ['L-G11'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Spring in der Felsrinne alle drei Kanten hinunter, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['L-G04', 'L-G05', 'L-G06'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Fahr vom Strand bis ganz nach oben auf die Klippe, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['L-G10', 'L-G09', 'L-G08'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'uluwatu',
  name: 'Uluwatu',
  size: { x: 120, z: 166 },
  boundaryHeight: 32,
  environment: 'uluwatu',
  spawn: { pos: xzy(28, 16, TOP), facing: 'east' },
  spawnArea: { x0: 25, z0: 13, x1: 31, z1: 19 },
  primitives,
  posts: pfosten,
  rails,
  senken: [xzy(28, 15.9, 9)],
  gaps,
  letters: [
    { letter: 'S', pos: xzy(66, 40, TOP + 2.6) },
    { letter: 'K', pos: xzy(104, 86, MITTE + 2.6) },
    { letter: 'A', pos: xzy(40, 154, 5.8) },
    { letter: 'T', pos: xzy(115.8, 18.5, TOP + 7) },
    { letter: 'E', pos: xzy(16, 31, TOP + 1.6) },
  ],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
};

export const ULUWATU = mitParkinseln(mitAnschluss(mitWelt(PARK, ULUWATU_WEIT)));
