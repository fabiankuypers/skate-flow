/**
 * src/levels/ubud.ts: „Ubud“, die Acht über dem Tal.
 *
 * Zwei Hänge links und rechts eines Tals, verbunden durch eine Brücke auf 4 m. Die große Acht: im Tal unter der Brücke
 * durch (x=80, Richtung Süden, 0 m), am Südhang in drei Stufen hinauf (1,33 / 2,67 / 4 m), über die Brücke mit
 * Kantenwechsel am Loch in der Mitte, am Nordhang in zwei Sprüngen wieder hinunter (4 / 2 / 0 m). West- und Osthang sind
 * gespiegelt (x → 160 - x); jeder Hang ist auch allein ein Rundkurs. Nach Osten läuft man auf z=59,4, nach Westen auf z=52,6.
 */
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { mitWelt } from './weit/basis';
import { UBUD_WEIT } from './weit/ubud';
import { postPrims, posts } from './posten';
import { xzy } from '../core/math';
import type { Vec3 } from '../core/types';
import type { GoalCondition, GoalDef } from '../data/goals';
import type { BoxPrim, GapDef, LevelDef, Primitive, RailDef } from './types';

const X = 160;
const A = 4 / 3, B = 8 / 3, OBEN = 4, UNTEN = 2;
/** Ein Hang: Westseite wie notiert, Ostseite gespiegelt. */
const hang = (s: 'W' | 'O'): Primitive[] => {
  const west = s === 'W';
  const r = (x0: number, z0: number, x1: number, z1: number) => (west ? { x0, z0, x1, z1 } : { x0: X - x1, z0, x1: X - x0, z1 });
  const box = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, extra: Partial<BoxPrim> = {}): Primitive => ({ kind: 'box', id: `U-${id}${s}`, rect: r(x0, z0, x1, z1), y0: 0, height: top, material: 'concrete', ...extra });
  const tal = west ? 'east' : 'west';
  const q = (id: string, z0: number, z1: number, baseY: number): Primitive => ({ kind: 'quarterPipe', id: `U-${id}${s}`, facing: tal, footLine: west ? 7 : X - 7, copingLine: west ? 4 : X - 4, span: [z0, z1], baseY, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: `U-${id}${s}-C`, material: 'slopeConcrete' });
  return [
    box('NORD', 0, 0, 52, 36, UNTEN, { material: 'plazaTile' }),
    box('PLATEAU', 0, 36, 52, 80, OBEN, { material: 'plazaTile' }),
    box('MITTE', 0, 80, 52, 94, B, { material: 'plazaTile' }),
    box('SUED', 0, 94, 52, 124, A, { material: 'plazaTile' }),
    // Rampen neben jeder Stufe: wer den Sprung verpasst, rollt hinauf.
    { kind: 'bank', id: `U-R1${s}`, rect: r(52, 114.5, 57.5, 121), yHigh: A, yLow: 0, downhill: tal, material: 'slopeConcrete' },
    { kind: 'bank', id: `U-R2${s}`, rect: r(29.5, 94, 36, 98.5), yHigh: B, yLow: A, downhill: 'south', material: 'slopeConcrete' },
    { kind: 'bank', id: `U-R3${s}`, rect: r(29.5, 80, 36, 84.5), yHigh: OBEN, yLow: B, downhill: 'south', material: 'slopeConcrete' },
    { kind: 'bank', id: `U-R4${s}`, rect: r(29.5, 30, 36, 36), yHigh: OBEN, yLow: UNTEN, downhill: 'north', material: 'slopeConcrete' },
    { kind: 'bank', id: `U-R5${s}`, rect: r(52, 15.5, 58, 22), yHigh: UNTEN, yLow: 0, downhill: tal, material: 'slopeConcrete' },
    q('QN', 3, 33, UNTEN), q('QP', 39, 77, OBEN), q('QS', 97, 121, A),
    { kind: 'quarterPipe', id: `U-QNN${s}`, facing: 'south', footLine: 5.5, copingLine: 2.5, span: west ? [10, 46] : [X - 46, X - 10], baseY: UNTEN, copingHeight: 3, radius: 3, deckDepth: 2.5, copingRailId: `U-QNN${s}-C`, material: 'slopeConcrete' },
    { kind: 'building', id: `U-CAFE${s}`, rect: r(38, 64, 50, 78), y0: OBEN, height: 5, style: 'block', material: 'brick' },
    box('TISCH', 37, 41, 47, 44, OBEN + 0.5, { y0: OBEN, height: 0.5, grindable: true, material: 'woodPanel' }),
  ];
};

const pfosten = posts('U', 'pfahl', 1.0, [[84, 0, 33], [75, 0, 90], [61.5, 0, 108], [97.5, 0, 108], [138, 4, 46.5]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'U-TAL', rect: { x0: 52, z0: 0, x1: 108, z1: 124 }, y: 0, material: 'concrete' },
  { kind: 'euroGap', id: 'U-BACH', rect: { x0: 52, z0: 66, x1: 108, z1: 71 }, floorY: -0.8, bankRunM: 2, across: 'z', material: 'brick' },
  ...hang('W'), ...hang('O'),
  // Brücke mit einem Loch in der Mitte.
  { kind: 'box', id: 'U-BRUECKEW', rect: { x0: 52, z0: 52, x1: 77, z1: 60 }, y0: 3.4, height: 0.6, material: 'woodPanel' },
  { kind: 'box', id: 'U-BRUECKEO', rect: { x0: 83, z0: 52, x1: 108, z1: 60 }, y0: 3.4, height: 0.6, material: 'woodPanel' },
  { kind: 'quarterPipe', id: 'U-QTALN', facing: 'south', footLine: 5, copingLine: 2, span: [60, 100], copingHeight: 3, radius: 3, deckDepth: 2, copingRailId: 'U-QTALN-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'U-QTALS', facing: 'north', footLine: 118.5, copingLine: 122, span: [60, 100], copingHeight: 3.5, radius: 3.5, deckDepth: 2, copingRailId: 'U-QTALS-C', material: 'slopeConcrete' },
  { kind: 'pyramid', id: 'U-FELS', rect: { x0: 91, z0: 82, x1: 101, z1: 92 }, height: 1.3, rampRunM: 3.8, material: 'slopeConcrete' },
];

const lineX = (id: string, name: string, z: number, x0: number, x1: number, y: number, kind: 'rail' | 'ledge' = 'rail'): RailDef => ({ id, kind, name, points: [xzy(x0, z, y), xzy(x1, z, y)] });
const lineZ = (id: string, name: string, x: number, z0: number, z1: number, y: number): RailDef => ({ id, kind: 'rail', name, points: [xzy(x, z0, y), xzy(x, z1, y)] });
/** Das lange Seil hängt in der Mitte leicht durch. Darunter bleibt Platz für die Sprünge durchs Tal. */
const seil: Vec3[] = Array.from({ length: 33 }, (_, i) => xzy(48 + i * 2, 46, OBEN + 0.5 - 0.3 * Math.sin((i / 32) * Math.PI)));

const rails: RailDef[] = [
  lineZ('U-T1', 'Talgeländer Nord', 80, 30, 41, 0.5),
  lineZ('U-T2', 'Talgeländer Süd', 80, 84, 93, 0.5),
  lineZ('U-F1', 'Flussgeländer Süd', 58, 72.5, 80.5, 0.5),
  lineZ('U-F2', 'Flussgeländer Nord', 58, 37, 47.5, 0.5),
  lineZ('U-HW', 'Hanggeländer West', 26, 55, 66, OBEN + 0.5),
  lineZ('U-HO', 'Hanggeländer Ost', X - 26, 55, 66, OBEN + 0.5),
  lineX('U-BSW', 'Brückenkante Süd', 60, 55, 77, OBEN, 'ledge'), lineX('U-BSO', 'Brückenkante Süd', 60, 83, 105, OBEN, 'ledge'),
  lineX('U-BNW', 'Brückenkante Nord', 52, 55, 77, OBEN, 'ledge'), lineX('U-BNO', 'Brückenkante Nord', 52, 83, 105, OBEN, 'ledge'),
  { id: 'U-SEIL', kind: 'rail', name: 'Seil über dem Tal', points: seil },
];

const INF = Infinity;
const span = (id: string, name: string, base: number, rail: string, axis: 'x' | 'z', a: number, b: number): GapDef =>
  ({ id, name, base, rule: { kind: 'grindSpan', rails: [rail], axis, from: { op: '<=', value: Math.min(a, b) }, to: { op: '>=', value: Math.max(a, b) }, eitherDirection: true } });
const seite = (id: string, west: string, ost: string, base: number, rule: (r: (a: number, b: number) => readonly [number, number]) => GapDef['rule']): GapDef[] => [
  { id: `${id}W`, name: west, base, rule: rule((a, b) => [a, b]) }, { id: `${id}O`, name: ost, base, rule: rule((a, b) => [X - b, X - a]) },
];

const gaps: GapDef[] = [
  ...seite('U-G01', 'ERSTE STUFE WEST', 'ERSTE STUFE OST', 200, (r) => ({ kind: 'airBoxToBox', start: { x: r(52, 70), y: [-0.1, 0.1], z: [104, 124] }, land: { x: r(34, 52), y: [A - 0.1, A + 0.1], z: [104, 124] } })),
  ...seite('U-G02', 'ZWEITE STUFE WEST', 'ZWEITE STUFE OST', 200, (r) => ({ kind: 'airBoxToBox', start: { x: r(8, 52), y: [A - 0.1, A + 0.1], z: [94, 108] }, land: { x: r(8, 52), y: [B - 0.1, B + 0.1], z: [80, 94] } })),
  ...seite('U-G03', 'HINAUF AUF DEN WESTHANG', 'HINAUF AUF DEN OSTHANG', 250, (r) => ({ kind: 'airBoxToBox', start: { x: r(8, 52), y: [B - 0.1, B + 0.1], z: [80, 94] }, land: { x: r(8, 52), y: [OBEN - 0.1, OBEN + 0.1], z: [62, 80] } })),
  ...seite('U-G04', 'WESTHANG HINUNTER', 'OSTHANG HINUNTER', 300, (r) => ({ kind: 'airBoxToBox', start: { x: r(8, 52), y: [OBEN - 0.1, OBEN + 0.1], z: [36, 48] }, land: { x: r(8, 52), y: [UNTEN - 0.1, UNTEN + 0.1], z: [14, 36] } })),
  ...seite('U-G05', 'VON WESTEN INS TAL', 'VON OSTEN INS TAL', 300, (r) => ({ kind: 'airBoxToBox', start: { x: r(40, 52), y: [UNTEN - 0.1, UNTEN + 0.1], z: [0, 30] }, land: { x: r(52, 78), y: [-0.1, 0.1], z: [0, 34] } })),
  { id: 'U-G06', name: 'KANTENWECHSEL SÜD', base: 500, rule: { kind: 'grindSequence', steps: [['U-BSW', 'U-BSO'], ['U-BSO', 'U-BSW']], noGroundContact: true } },
  { id: 'U-G07', name: 'KANTENWECHSEL NORD', base: 500, rule: { kind: 'grindSequence', steps: [['U-BNO', 'U-BNW'], ['U-BNW', 'U-BNO']], noGroundContact: true } },
  { id: 'U-G08', name: 'ÜBER DAS LOCH IN DER BRÜCKE', base: 400, rule: { kind: 'airBoxToBox', start: { x: [60, 77], y: [OBEN - 0.1, OBEN + 0.6], z: [51, 61] }, land: { x: [83, 100], y: [OBEN - 0.1, OBEN + 0.6], z: [51, 61] }, eitherDirection: true } },
  { id: 'U-G09', name: 'VON DER BRÜCKE INS TAL', base: 750, rule: { kind: 'airBoxToBox', start: { x: [52, 108], y: [OBEN - 0.1, INF], z: [48, 64] }, land: { x: [52, 108], y: [-0.9, 0.1] } } },
  { id: 'U-G10', name: 'ÜBER DEN BACH', base: 200, rule: { kind: 'airBoxToBox', start: { x: [52, 108], y: [-0.1, 0.6], z: [56, 66] }, land: { x: [52, 108], y: [-0.1, 0.1], z: [71, 84] }, eitherDirection: true } },
  { id: 'U-G11', name: 'DAS GANZE TAL ÜBERQUERT', base: 1500, rule: { kind: 'grindDistance', rails: ['U-SEIL'], minM: 50 } },
  span('U-G12', 'TALGELÄNDER', 200, 'U-T1', 'z', 32, 39), span('U-G13', 'HANGGELÄNDER WEST', 200, 'U-HW', 'z', 57, 64), span('U-G14', 'HANGGELÄNDER OST', 200, 'U-HO', 'z', 57, 64),
  span('U-G15', 'DURCH DIE SCHLUCHT', 200, 'U-F2', 'z', 39, 45),
  { id: 'U-G16', name: 'HIMMEL ÜBER DEM WESTHANG', base: 300, rule: { kind: 'airApexIn', within: { x: [0, 9], z: [38, 78] }, minApexY: 10 } },
  { id: 'U-G17', name: 'HIMMEL ÜBER DEM OSTHANG', base: 300, rule: { kind: 'airApexIn', within: { x: [151, 160], z: [38, 78] }, minApexY: 10 } },
  { id: 'U-G18', name: 'TALSCHLUSS NORD', base: 300, rule: { kind: 'airApexIn', within: { x: [60, 100], z: [0, 7] }, minApexY: 5.5 } },
  { id: 'U-G19', name: 'TALSCHLUSS SÜD', base: 300, rule: { kind: 'airApexIn', within: { x: [60, 100], z: [116, 124] }, minApexY: 6 } },
  { id: 'U-G20', name: 'BRÜCKENMANUAL', base: 750, rule: { kind: 'manualSpan', within: { x: [52, 108], y: [OBEN - 0.1, OBEN + 0.1], z: [51, 61] }, axis: 'x', from: { op: '<=', value: 60 }, to: { op: '>=', value: 74 }, eitherDirection: true } },
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef =>
  ({ id: `U-Z${String(index).padStart(2, '0')}`, levelId: 'ubud', index, name, condition });

const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Wechsle auf der Brücke über das Loch von Kante zu Kante.', { kind: 'gapsInCombo', gapIds: ['U-G06'] }),
  goal(5, 'Spring am Westhang alle drei Stufen in einer Kombo hinauf.', { kind: 'gapsInCombo', gapIds: ['U-G01W', 'U-G02W', 'U-G03W'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Grinde das Seil quer über das ganze Tal.', { kind: 'gapsInCombo', gapIds: ['U-G11'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Fahr den Westhang hinauf, über die Brücke und den Osthang hinunter, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['U-G03W', 'U-G06', 'U-G04O', 'U-G05O'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'ubud',
  name: 'Ubud',
  size: { x: X, z: 124 },
  boundaryHeight: 26,
  environment: 'ubud',
  spawn: { pos: xzy(80, 24, 0), facing: 'south' },
  spawnArea: { x0: 77, z0: 20, x1: 83, z1: 27 },
  primitives,
  posts: pfosten,
  rails,
  senken: [xzy(30.2, 49.8, OBEN), xzy(X - 30.2, 49.8, OBEN), xzy(26, 59.4, OBEN), xzy(X - 26, 59.4, OBEN), xzy(90.8, -44, 18)],
  gaps,
  letters: [
    { letter: 'S', pos: xzy(80, 68.5, 2.5) },
    { letter: 'K', pos: xzy(26, 80, 5.6) },
    { letter: 'A', pos: xzy(80, 60, 6.4) },
    { letter: 'T', pos: xzy(156.2, 55.5, 12) },
    { letter: 'E', pos: xzy(104, 12, 4) },
  ],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
};

export const UBUD = mitParkinseln(mitAnschluss(mitWelt(PARK, UBUD_WEIT)));
