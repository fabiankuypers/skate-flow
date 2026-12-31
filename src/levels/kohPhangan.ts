/**
 * src/levels/kohPhangan.ts: „Koh Phangan“, der Hafenfächer.
 *
 * Alles beginnt und endet auf dem Hafenplatz in Thong Sala (Torspur x=86, Fahrtrichtung Norden, 0 m). Von dort geht es
 * links auf den Pier, geradeaus in den Nachtmarkt oder rechts über die Laderampen (1,25 m, dann 2,5 m), und nach acht bis
 * vierzehn Sekunden wieder von Süden auf den Platz. Die Längsachse (x=86 hin, x=80 zurück) endet auf beiden Seiten in
 * Quarterpipes. Unter dem Pier liegt bei Ebbe der Strand (-2 m); Bootsrampen führen überall zurück nach oben.
 */
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { mitWelt } from './weit/basis';
import { KOH_PHANGAN_WEIT } from './weit/kohPhangan';
import { postPrims, posts } from './posten';
import { xzy } from '../core/math';
import type { GoalCondition, GoalDef } from '../data/goals';
import type { BoxPrim, GapDef, LevelDef, Primitive, RailDef } from './types';

const solid = (id: string, x0: number, z0: number, x1: number, z1: number, top: number, extra: Partial<BoxPrim> = {}): BoxPrim =>
  ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: 0, height: top, material: 'concrete', ...extra });
/** Steg: Holzdeck auf 0 m, darunter Pfeiler bis auf den Strand. */
const steg = (id: string, x0: number, z0: number, x1: number, z1: number): BoxPrim =>
  ({ kind: 'box', id, rect: { x0, z0, x1, z1 }, y0: EBBE, height: -EBBE, material: 'woodPanel' });

const EBBE = -2;
/** Laderampen: erste und zweite Stufe. */
const L1 = 1.25, L2 = 2.5;

const pfosten = posts('K', 'poller', 0.8, [[75, 0, 46.5], [90, 0, 91.5], [57, 0, 79.5], [76.5, 0, 69], [55.5, 0, 57]]);

const primitives: Primitive[] = [
  ...postPrims(pfosten),
  { kind: 'ground', id: 'K-PLATZ', rect: { x0: 44, z0: 0, x1: 164, z1: 130 }, y: 0, material: 'plazaTile' },
  { kind: 'ground', id: 'K-STRAND', rect: { x0: 0, z0: 0, x1: 44, z1: 130 }, y: EBBE, material: 'marble' },
  // Bootsrampen vom Strand auf den Kai.
  ...([[0, 36], [50, 80], [96, 130]] as const).map(([z0, z1], i): Primitive => ({ kind: 'bank', id: `K-BOOT${i + 1}`, rect: { x0: 36, z0, x1: 44, z1 }, yHigh: 0, yLow: EBBE, downhill: 'west', material: 'slopeConcrete' })),

  // --- Pier: zwei Stege mit je einem Loch, vorne verbunden ---------------------------------------------
  steg('K-STEGN1', 36, 36, 44, 50), steg('K-STEGN2', 22, 36, 30, 50),
  steg('K-KOPF', 2, 36, 22, 96),
  steg('K-STEGS1', 22, 80, 26, 96), steg('K-STEGS2', 31.5, 80, 44, 96),

  // --- Laderampen im Osten -----------------------------------------------------------------------------
  solid('K-LADE1', 106, 34, 122, 50, L1),
  solid('K-LADE2', 122, 0, 164, 30, L1),
  solid('K-LADE3', 122, 30, 164, 80, L2),
  solid('K-LADE4', 132, 80, 164, 100, L2),
  { kind: 'bank', id: 'K-LR1', rect: { x0: 101, z0: 45, x1: 106, z1: 50 }, yHigh: L1, yLow: 0, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'bank', id: 'K-LR2', rect: { x0: 117, z0: 45, x1: 122, z1: 50 }, yHigh: L2, yLow: L1, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'bank', id: 'K-LR3', rect: { x0: 117, z0: 14, x1: 122, z1: 22 }, yHigh: L1, yLow: 0, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'bank', id: 'K-LR4', rect: { x0: 151, z0: 25, x1: 156, z1: 30 }, yHigh: L2, yLow: L1, downhill: 'north', material: 'slopeConcrete' },
  { kind: 'spine', id: 'K-SPINE', axis: 'z', centre: 107, span: [82, 94], copingHeight: L2, radius: L2, gapWidth: 2, copingRailIds: ['K-SPINE-W', 'K-SPINE-O'], material: 'slopeConcrete' },
  { kind: 'building', id: 'K-LAGER', rect: { x0: 98, z0: 54, x1: 116, z1: 76 }, height: 8, style: 'depot', material: 'metalPanel' },
  { kind: 'quarterPipe', id: 'K-QOST', facing: 'west', footLine: 157, copingLine: 160, span: [31, 96], baseY: L2, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'K-QOST-C', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'K-QOSTN', facing: 'west', footLine: 157, copingLine: 160, span: [14, 24], baseY: L1, copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'K-QOSTN-C', material: 'slopeConcrete' },

  // --- Hafenplatz ----------------------------------------------------------------------------------------
  { kind: 'box', id: 'K-BUEHNE', rect: { x0: 83, z0: 57, x1: 91, z1: 67 }, y0: 0, height: 0.4, grindable: true, material: 'woodPanel' },

  // --- Nachtmarkt: Budenreihen neben der Gasse -----------------------------------------------------------
  solid('K-BUDENW', 62, 20, 75, 34, 3, { material: 'roofTar' }),
  solid('K-BUDENO', 92, 18, 106, 32, 3, { material: 'roofTar' }),
  { kind: 'bank', id: 'K-BUDENRAMPE', rect: { x0: 56.5, z0: 24, x1: 62, z1: 32 }, yHigh: 3, yLow: 0, downhill: 'west', material: 'slopeConcrete' },
  { kind: 'quarterPipe', id: 'K-QNORD', facing: 'south', footLine: 6.5, copingLine: 3.5, span: [60, 104], copingHeight: 3, radius: 3, deckDepth: 3, copingRailId: 'K-QNORD-C', material: 'slopeConcrete' },

  // --- Fähranleger im Süden ------------------------------------------------------------------------------
  { kind: 'quarterPipe', id: 'K-QSUED', facing: 'north', footLine: 123, copingLine: 126.5, span: [66, 118], copingHeight: 3.5, radius: 3.5, deckDepth: 3, copingRailId: 'K-QSUED-C', material: 'slopeConcrete' },
  { kind: 'pyramid', id: 'K-PYRAMIDE', rect: { x0: 98, z0: 103, x1: 110, z1: 115 }, height: 1.4, rampRunM: 4, material: 'slopeConcrete' },
  { kind: 'box', id: 'K-WARTEBANK', rect: { x0: 64, z0: 101, x1: 74, z1: 104 }, y0: 0, height: 0.5, grindable: true, material: 'concrete' },
  { kind: 'building', id: 'K-FAEHRE', rect: { x0: 124, z0: 106, x1: 156, z1: 126 }, height: 9, style: 'block', material: 'concrete' },
];

const lineX = (id: string, name: string, z: number, x0: number, x1: number, y: number): RailDef => ({ id, kind: 'rail', name, points: [xzy(x0, z, y), xzy(x1, z, y)] });
const lineZ = (id: string, name: string, x: number, z0: number, z1: number, y: number): RailDef => ({ id, kind: 'rail', name, points: [xzy(x, z0, y), xzy(x, z1, y)] });

const rails: RailDef[] = [
  // Offen: Der Bogen zum Ufergeländer läge auf der Uferspur.
  { ...lineX('K-PN', 'Piergeländer Nord', 42, 56, 68, 0.5), tags: ['offen'] },
  lineZ('K-PK', 'Geländer am Pierkopf', 12, 57, 68, 0.5),
  lineX('K-PS', 'Piergeländer Süd', 88, 45, 57, 0.5),
  lineZ('K-M1', 'Marktgeländer', 86, 27, 37, 0.5),
  lineZ('K-M2', 'Garküchengeländer', 80, 25, 36, 0.5),
  lineZ('K-H1', 'Platzgeländer', 80, 70, 81, 0.5),
  lineZ('K-F1', 'Fährgeländer', 86, 92, 102.5, 0.5),
  // Offen: Von hier springt man zum Südgeländer, ein Rohr würde auf den Pier abbiegen.
  { ...lineZ('K-U1', 'Ufergeländer Nord', 52, 29, 40, 0.5), tags: ['offen'] },
  lineZ('K-U2', 'Ufergeländer Süd', 52, 58, 69, 0.5),
  { id: 'K-AUF', kind: 'rail', name: 'Kistenaufzug', points: [xzy(100, 12, 0.5), xzy(105, 12, 0.5), xzy(113, 12, L1 + 0.5), xzy(118, 12, L1 + 0.5)] },
  lineZ('K-C1', 'Containergeländer', 148, 57, 68, L2 + 0.5),
  // Lichterketten hoch über der Marktgasse und Bootskanten am Strand.
  lineX('K-LICHT', 'Lichterkette', 27, 73, 94, 3.5),
  lineZ('K-LONGTAIL', 'Rumpf des Longtail-Boots', 30, 58, 70, EBBE + 0.7),
  { id: 'K-SPINE-W', kind: 'coping', points: [xzy(106, 82, L2), xzy(106, 94, L2)], tags: ['transfer'], transferPlane: { axis: 'x', at: 107 } },
  { id: 'K-SPINE-O', kind: 'coping', points: [xzy(108, 82, L2), xzy(108, 94, L2)], tags: ['transfer'], transferPlane: { axis: 'x', at: 107 } },
];

const INF = Infinity;
const span = (id: string, name: string, base: number, rail: string, axis: 'x' | 'z', a: number, b: number): GapDef =>
  ({ id, name, base, rule: { kind: 'grindSpan', rails: [rail], axis, from: { op: '<=', value: Math.min(a, b) }, to: { op: '>=', value: Math.max(a, b) }, eitherDirection: true } });

const gaps: GapDef[] = [
  { id: 'K-G01', name: 'LOCH IM NORDSTEG', base: 400, rule: { kind: 'airBoxToBox', start: { x: [36, 46], y: [-0.1, 0.1], z: [36, 50] }, land: { x: [14, 30], y: [-0.1, 0.1], z: [36, 50] }, eitherDirection: true } },
  { id: 'K-G02', name: 'LOCH IM SÜDSTEG', base: 400, rule: { kind: 'airBoxToBox', start: { x: [14, 26], y: [-0.1, 0.1], z: [80, 96] }, land: { x: [31, 46], y: [-0.1, 0.1], z: [80, 96] }, eitherDirection: true } },
  { id: 'K-G03', name: 'ÜBER DIE LADERAMPE', base: 500, rule: { kind: 'transferOn', rails: ['K-SPINE-W', 'K-SPINE-O'] } },
  { id: 'K-G04', name: 'ERSTE LADERAMPE', base: 200, rule: { kind: 'airBoxToBox', start: { x: [90, 106], y: [-0.1, 0.1], z: [34, 50] }, land: { x: [106, 122], y: [L1 - 0.1, L1 + 0.1], z: [34, 50] } } },
  { id: 'K-G05', name: 'ZWEITE LADERAMPE', base: 250, rule: { kind: 'airBoxToBox', start: { x: [106, 122], y: [L1 - 0.1, L1 + 0.1], z: [34, 50] }, land: { x: [122, 142], y: [L2 - 0.1, L2 + 0.1], z: [30, 54] } } },
  { id: 'K-G06', name: 'HINAUF ZU DEN CONTAINERN', base: 250, rule: { kind: 'airBoxToBox', start: { x: [138, 158], y: [L1 - 0.1, L1 + 0.1], z: [14, 30] }, land: { x: [138, 158], y: [L2 - 0.1, L2 + 0.1], z: [30, 48] } } },
  { id: 'K-G07', name: 'VON DER RAMPE AUF DEN PLATZ', base: 500, rule: { kind: 'airBoxToBox', start: { x: [120, 146], y: [L2 - 0.1, L2 + 0.1] }, land: { x: [96, 132], y: [-0.1, 0.1] } } },
  span('K-G08', 'PIERGELÄNDER NORD', 200, 'K-PN', 'x', 58, 66), span('K-G09', 'PIERKOPF', 200, 'K-PK', 'z', 59, 66),
  span('K-G10', 'PIERGELÄNDER SÜD', 200, 'K-PS', 'x', 47, 55), span('K-G11', 'GANZE MARKTGASSE', 200, 'K-M1', 'z', 29, 35),
  span('K-G12', 'AN DEN GARKÜCHEN VORBEI', 200, 'K-M2', 'z', 27, 34), span('K-G13', 'KISTENAUFZUG', 400, 'K-AUF', 'x', 106, 116),
  span('K-G14', 'CONTAINERGELÄNDER', 200, 'K-C1', 'z', 59, 66), span('K-G15', 'GANZE LICHTERKETTE', 750, 'K-LICHT', 'x', 77, 90),
  span('K-G16', 'LONGTAIL-BOOT', 400, 'K-LONGTAIL', 'z', 60, 68),
  { id: 'K-G17', name: 'BEIDE UFERGELÄNDER', base: 500, rule: { kind: 'grindSequence', steps: [['K-U1'], ['K-U2']], noGroundContact: false } },
  { id: 'K-G18', name: 'NACHTMARKTHIMMEL', base: 300, rule: { kind: 'airApexIn', within: { x: [60, 104], z: [0, 9] }, minApexY: 6 } },
  { id: 'K-G19', name: 'ÜBER DEM FÄHRANLEGER', base: 300, rule: { kind: 'airApexIn', within: { x: [66, 118], z: [121, 130] }, minApexY: 6.5 } },
  { id: 'K-G20', name: 'HAFENBLICK', base: 400, rule: { kind: 'airApexIn', within: { x: [155, 164], z: [30, 98] }, minApexY: 8 } },
  { id: 'K-G21', name: 'VOM MARKTDACH IN DIE GASSE', base: 500, rule: { kind: 'airBoxToBox', start: { x: [61, 107], y: [2.9, 3.7], z: [17, 35] }, land: { y: [-0.1, 0.1] } } },
  { id: 'K-G22', name: 'VON DACH ZU DACH', base: 1000, rule: { kind: 'grindSpan', rails: ['K-LICHT'], axis: 'x', from: { op: '<=', value: 76 }, to: { op: '>=', value: 92 }, eitherDirection: true } },
  { id: 'K-G23', name: 'HAFENBÜHNE', base: 200, rule: { kind: 'manualSpan', within: { x: [83, 91], y: [0.3, 0.5] }, axis: 'z', from: { op: '<=', value: 58.5 }, to: { op: '>=', value: 61.5 }, eitherDirection: true } },
  { id: 'K-G24', name: 'VOM KAI AN DEN STRAND', base: 250, rule: { kind: 'airBoxToBox', start: { y: [-0.1, 0.6] }, land: { x: [0, 40], y: [EBBE - 0.1, EBBE + 0.6] } } },
  { id: 'K-G25', name: 'PIERMANUAL', base: 500, rule: { kind: 'manualSpan', within: { x: [2, 44], y: [-0.1, 0.1] }, axis: 'z', from: { op: '<=', value: 50 }, to: { op: '>=', value: 80 }, eitherDirection: true } },
  { id: 'K-G26', name: 'VON DEN CONTAINERN BIS GANZ NACH UNTEN', base: 1000, rule: { kind: 'airBoxToBox', start: { y: [L2 + 2.9, INF] }, land: { y: [-0.1, 0.1] } } },
];

const goal = (index: number, name: string, condition: GoalCondition): GoalDef =>
  ({ id: `K-Z${String(index).padStart(2, '0')}`, levelId: 'kohPhangan', index, name, condition });

const goals: GoalDef[] = [
  goal(1, 'Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 }),
  goal(2, 'Sammle S-K-A-T-E.', { kind: 'letters' }),
  goal(3, 'Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 }),
  goal(4, 'Spring in einer Kombo über beide Löcher im Pier.', { kind: 'gapsInCombo', gapIds: ['K-G01', 'K-G02'] }),
  goal(5, 'Flieg über die Laderampe.', { kind: 'gapsInCombo', gapIds: ['K-G03'] }),
  goal(6, 'Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 }),
  goal(7, 'Grinde die Lichterkette über dem Nachtmarkt.', { kind: 'gapsInCombo', gapIds: ['K-G15'] }),
  goal(8, 'Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 }),
  goal(9, 'Flieg im Norden und im Süden hoch aus der Rampe, in einer Kombo.', { kind: 'gapsInCombo', gapIds: ['K-G18', 'K-G19'] }),
  goal(10, 'Hol 500.000 Punkte in einem Lauf.', { kind: 'runScore', points: 500000 }),
];

const PARK: LevelDef = {
  id: 'kohPhangan',
  name: 'Koh Phangan',
  size: { x: 164, z: 130 },
  boundaryHeight: 26,
  environment: 'kohPhangan',
  spawn: { pos: xzy(86, 90, 0), facing: 'north' },
  spawnArea: { x0: 83, z0: 87, x1: 89, z1: 93 },
  primitives,
  posts: pfosten,
  rails,
  senken: [xzy(81.7, 85.5, 0), xzy(190, 75.2, 13)],
  gaps,
  letters: [
    { letter: 'S', pos: xzy(33, 42, 2.4) },
    { letter: 'K', pos: xzy(86, 31, 1.6) },
    { letter: 'A', pos: xzy(107, 88, 5.6) },
    { letter: 'T', pos: xzy(82.2, 126.2, 7) },
    { letter: 'E', pos: xzy(148, 30, 4) },
  ],
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
};

export const KOH_PHANGAN = mitParkinseln(mitAnschluss(mitWelt(PARK, KOH_PHANGAN_WEIT)));
