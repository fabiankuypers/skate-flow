/**
 * src/levels/regenbogen.ts: „Regenbogen“, die Druckerei über den Wolken.
 *
 * Der Drucktisch ist ein riesiges Blatt Papier, 160 x 144 m, dessen Ränder sich hochrollen: Westwalze und Ostwalze laufen in großen
 * Bögen um alle vier Ecken und sind zusammen mit ihren Gegenwänden Halfpipes. Alles trifft sich auf dem Passkreuz (x 68 bis 92, z 62
 * bis 82, Fahrtrichtung Süden). Von dort gibt es drei Runden: geradeaus die Doppelrolle, rechts herum um den Farbtopf in die Westwalze,
 * links herum auf der blauen Kurve in die Ostwalze und über die Papierfalte zurück.
 */
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { xzy } from '../core/math';
import type { Facing } from '../core/types';
import type { GoalCondition, GoalDef } from '../data/goals';
import { postPrims, posts } from './posten';
import type { ArcRampPrim, GapDef, LevelDef, Primitive, RailDef } from './types';
import { mitWelt, schwung } from './weit/basis';
import { LINIEN } from './weit/linien';
import { REGENBOGEN_WEIT } from './weit/regenbogen';

/** Höhe aller hochgerollten Ränder, der Papierfalten und der Geländer. */
const ROLLE = 3, FALTE = 2.6, G = 0.55;
const quarter = (id: string, facing: Facing, lippe: number, a: number, b: number, h = ROLLE, deckDepth = 2): Primitive =>
  ({ kind: 'quarterPipe', id, facing, footLine: lippe + (facing === 'south' || facing === 'east' ? h : -h), copingLine: lippe, span: [a, b], copingHeight: h, radius: h, deckDepth, copingRailId: `${id}-C`, material: 'slopeConcrete' });
const ecke = (id: string, x: number, z: number, r: number, fromDeg: number): ArcRampPrim =>
  ({ kind: 'arcRamp', id, centre: { x, z }, copingR: r, fromDeg, toDeg: fromDeg + 90, copingHeight: ROLLE, radius: ROLLE, deckDepth: 2, copingRailId: `${id}-C`, material: 'slopeConcrete' });
const schraege = (id: string, x0: number, z0: number, x1: number, z1: number, downhill: Facing): Primitive => ({ kind: 'bank', id, rect: { x0, z0, x1, z1 }, yHigh: ROLLE, yLow: 0, downhill, material: 'slopeConcrete' });

const pfosten = posts('R', 'pfahl', 1.0, [[63, 0, 87], [96, 0, 72], [64, 0, 60], [121, 0, 57], [27, 0, 122]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'R-TISCH', rect: { x0: 0, z0: 0, x1: 160, z1: 144 }, y: 0, material: 'concrete' },
  // Der hochgerollte Rand: Westen, Osten, je ein Stück Norden und Süden, dazwischen vier große Bögen.
  quarter('R-WEST', 'east', 12, 30, 114), quarter('R-OST', 'west', 148, 28, 114),
  quarter('R-NW', 'south', 4, 38, 50), quarter('R-NO', 'south', 4, 98, 124), quarter('R-SW', 'north', 140, 38, 60), quarter('R-SO', 'north', 140, 100, 122),
  ecke('R-ENW', 38, 30, 26, 180), ecke('R-ENO', 124, 28, 24, 270), ecke('R-ESW', 38, 114, 26, 90), ecke('R-ESO', 122, 114, 26, 0),
  // Gegenwände: machen aus den Rändern an beiden Enden echte Halfpipes, in der Mitte bleibt es offen.
  quarter('R-GWN', 'west', 36, 30, 46), quarter('R-GWS', 'west', 36, 98, 114), quarter('R-GON', 'east', 124, 28, 44), quarter('R-GOS', 'east', 124, 100, 114),
  schraege('R-RWN', 38, 30, 45, 46, 'east'), schraege('R-RON', 115, 28, 122, 44, 'west'), schraege('R-ROS', 115, 100, 122, 114, 'west'),
  // Die Papierrolle: zwei Rampen, die sich über das Passkreuz hinweg ansehen.
  quarter('R-ROLLEN', 'south', 32, 71, 89), quarter('R-ROLLES', 'north', 112, 71, 89),
  // Farbtöpfe
  { kind: 'bowl', id: 'R-MAGENTA', rect: { x0: 39, z0: 61, x1: 59, z1: 83 }, depth: 2.5, wallRadius: 2.3, cornerRadius: 6, copingRailId: 'R-MAGENTA-C', material: 'granite' },
  { kind: 'bowl', id: 'R-TUERKIS', rect: { x0: 102, z0: 71, x1: 120, z1: 86 }, depth: 2.3, wallRadius: 2.1, cornerRadius: 5, copingRailId: 'R-TUERKIS-C', material: 'granite' },
  // Papierfalten: Ostfalte auf dem Rückweg, Westfalte zwischen zwei kleinen Halfpipes.
  { kind: 'spine', id: 'R-OSTF', axis: 'z', centre: 111, span: [47, 63], copingHeight: FALTE, radius: FALTE, gapWidth: 0.7, copingRailIds: ['R-OSTF-W', 'R-OSTF-O'], material: 'slopeConcrete' },
  { kind: 'spine', id: 'R-WESTF', axis: 'z', centre: 53, span: [99, 115], copingHeight: FALTE, radius: FALTE, gapWidth: 0.7, copingRailIds: ['R-WESTF-W', 'R-WESTF-O'], material: 'slopeConcrete' },
  quarter('R-KW', 'east', 38, 98, 114, ROLLE, 0), quarter('R-KO', 'west', 68, 99, 115, FALTE, 1.5),
];

const kurve = (id: string, name: string, p: readonly (readonly [number, number])[], extra: Partial<RailDef> = {}): RailDef => ({ ...schwung(id, name, p.map(([x, z]) => [x, z, G])), ...extra });
const OFFEN = { tags: ['offen'] } as const;
/** Alle Geländer auf dem Tisch. Die Routen (tests/flow/routes/regenbogen.ts) und die Kulisse lesen sie mit. */
export const R_KURVEN = {
  sued: kurve('R-STRICH', 'Gelber Strich', [[79.9, 82], [79.7, 84.8], [79.8, 86.8], [80, 88.6]], OFFEN),
  klammer1: kurve('R-KLAMMER1', 'Südliche Klammer', [[85.2, 97], [84.7, 94], [84.5, 91], [84.3, 87.6]], OFFEN),
  klammer2: kurve('R-KLAMMER2', 'Nördliche Klammer', [[83.5, 65.4], [83.2, 62.6], [83, 59.8], [82.8, 57]], OFFEN),
  einzug: kurve('R-EINZUG', 'Einzug', [[79.6, 47], [79.2, 50.5], [79.3, 54], [79.5, 57.4]], OFFEN),
  magenta: kurve('R-MBOGEN', 'Magentabogen', [[73, 81], [72.9, 87], [70.6, 91.6], [65.4, 94], [58.6, 94.2], [51, 93]]),
  rot: kurve('R-ROTBOGEN', 'Roter Bogen', [[51, 93], [45.4, 92.6], [40, 91.4], [35, 89.4]], OFFEN),
  deckel: kurve('R-DECKEL', 'Deckelrand', [[31, 59.6], [37.4, 56], [45, 52.6], [54, 50.4], [62, 49], [69, 49.6], [72.2, 53], [72.6, 57.4]], OFFEN),
  blau: kurve('R-BLAUKURVE', 'Blaue Kurve', [[88, 81], [90.4, 87], [96, 92], [104, 94.4], [113, 94], [121.6, 90.8], [128.6, 85]], OFFEN),
  auslauf: kurve('R-AUSLAUF', 'Violetter Auslauf', [[101, 55.4], [95.4, 57], [91, 61], [88.8, 66]], OFFEN),
  topfw: kurve('R-TOPFW', 'Rohr am Magentatopf', [[62, 82], [61.4, 72], [62, 62]], OFFEN),
  topfo: kurve('R-TOPFO', 'Rohr am Türkistopf', [[101.6, 68.4], [110, 67.4], [119, 68.6]], OFFEN),
  faltew: kurve('R-FALTGEL', 'Faltkante', [[92.6, 112], [94, 120], [99.4, 127.6]], OFFEN),
  ostrand: kurve('R-OSTRAND', 'Messlatte', [[139.6, 45], [136, 36], [131, 28]], OFFEN),
} as const;
const rails: RailDef[] = [...Object.values(R_KURVEN), ...LINIEN.regenbogen];

const INF = Infinity;
const lang = (id: string, name: string, base: number, rail: string, minM: number): GapDef => ({ id, name, base, rule: { kind: 'grindDistance', rails: [rail], minM } });
const hoch = (id: string, name: string, base: number, x: readonly [number, number], z: readonly [number, number], minApexY: number): GapDef => ({ id, name, base, rule: { kind: 'airApexIn', within: { x, z }, minApexY } });
const kette = (id: string, name: string, base: number, ...steps: string[]): GapDef => ({ id, name, base, rule: { kind: 'grindSequence', steps: steps.map((s) => [s]), noGroundContact: true } });

const gaps: GapDef[] = [
  { id: 'R-G01', name: 'ÜBERS KREUZ', base: 300, rule: { kind: 'manualSpan', within: { x: [66, 94], y: [-0.1, 0.1] }, axis: 'z', from: { op: '<=', value: 65 }, to: { op: '>=', value: 79 }, eitherDirection: true } },
  lang('R-G02', 'PAPIEREINZUG', 200, 'R-EINZUG', 9), lang('R-G03', 'GELBER STRICH', 200, 'R-STRICH', 5), lang('R-G04', 'ERSTE KLAMMER', 200, 'R-KLAMMER1', 7), lang('R-G05', 'ZWEITE KLAMMER', 200, 'R-KLAMMER2', 7),
  hoch('R-G06', 'ÜBER DER NORDROLLE', 300, [69, 91], [27, 39], 6), hoch('R-G07', 'ÜBER DER SÜDROLLE', 300, [69, 91], [105, 117], 6),
  lang('R-G08', 'MAGENTABOGEN', 250, 'R-MBOGEN', 18), kette('R-G09', 'ROHR AN ROHR', 600, 'R-MBOGEN', 'R-ROTBOGEN'), lang('R-G10', 'AM DECKEL VORBEI', 300, 'R-DECKEL', 32),
  hoch('R-G11', 'WESTWALZE', 300, [6, 18], [28, 116], 6), lang('R-G12', 'EINMAL UM MAGENTA', 800, 'R-MAGENTA-C', 60),
  { id: 'R-G13', name: 'REIN INS MAGENTA', base: 750, rule: { kind: 'dropIn', surfaces: ['R-MAGENTA'], minStartY: 2.5 } },
  lang('R-G14', 'BLAUE KURVE', 400, 'R-BLAUKURVE', 38), hoch('R-G15', 'OSTWALZE', 300, [142, 154], [26, 116], 6),
  { id: 'R-G16', name: 'ÜBER DIE OSTFALTE', base: 700, rule: { kind: 'transferOn', rails: ['R-OSTF-W', 'R-OSTF-O'] } }, { id: 'R-G17', name: 'ÜBER DIE WESTFALTE', base: 700, rule: { kind: 'transferOn', rails: ['R-WESTF-W', 'R-WESTF-O'] } },
  lang('R-G18', 'EINMAL UM TÜRKIS', 700, 'R-TUERKIS-C', 48),
  { id: 'R-G19', name: 'ÜBER DEN MAGENTATOPF', base: 1000, rule: { kind: 'airBoxToBox', start: { x: [58.5, 70], y: [-0.1, 0.7], z: [58, 86] }, land: { x: [28, 39.5], y: [-0.1, 0.7], z: [58, 86] }, eitherDirection: true } },
  { id: 'R-G20', name: 'EINFACH FALLEN LASSEN', base: 300, rule: { kind: 'airBoxToBox', start: { x: [-1, 12.5], y: [ROLLE - 0.1, INF], z: [30, 114] }, land: { x: [14, 40], y: [-0.1, 0.1] } } },
  lang('R-G21', 'VIOLETTER AUSLAUF', 200, 'R-AUSLAUF', 13), lang('R-G22', 'IMMER AN DER KANTE LANG', 900, 'R-WEST-C', 70), lang('R-G23', 'RAND IM OSTEN', 900, 'R-OST-C', 70),
  hoch('R-G24', 'ECKE NORDWEST', 350, [10, 40], [2, 32], 6), hoch('R-G25', 'ECKE SÜDOST', 350, [120, 150], [112, 142], 6),
  kette('R-G26', 'HALB UMS BLATT', 2500, 'R-WEST-C', 'R-ENW-C', 'R-NW-C'),
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef => ({ id: `R-Z${String(index).padStart(2, '0')}`, levelId: 'regenbogen', index, name, condition });
const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Fahr im Manual über das ganze Passkreuz.', { kind: 'gapsInCombo', gapIds: ['R-G01'] }),
  goal(5, 'Grinde Magentabogen und roten Bogen, ohne den Boden zu berühren.', { kind: 'gapsInCombo', gapIds: ['R-G09'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Flieg an der Nordrolle und an der Südrolle sechs Meter hoch, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['R-G06', 'R-G07'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Grinde die blaue Kurve und spring über die Ostfalte, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['R-G14', 'R-G16'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'regenbogen', name: 'Regenbogen', size: { x: 160, z: 144 }, boundaryHeight: 26, environment: 'regenbogen',
  spawn: { pos: xzy(80, 64, 0), facing: 'south' }, spawnArea: { x0: 77, z0: 61, x1: 83, z1: 67 },
  primitives, posts: pfosten, rails, gaps,
  letters: [
    { letter: 'S', pos: xzy(80, 72, 1.6) }, { letter: 'K', pos: xzy(49, 72, 1) }, { letter: 'A', pos: xzy(80, 211, 57.9) }, { letter: 'T', pos: xzy(111, 78, 1) }, { letter: 'E', pos: xzy(146, 72, 5) },
  ],
  macguffin: null, npcs: [], goals, decals: [], feeds: [],
};

export const REGENBOGEN = mitParkinseln(mitAnschluss(mitWelt(PARK, REGENBOGEN_WEIT)));
