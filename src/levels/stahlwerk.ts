/** Die drei Ebenen der Gießhalle. Maßangaben in der Draufsicht in x,z, dann Höhe. */
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { SCHLEUDERN } from './schleudern';
import { STAHLWERK_HIMMEL } from './himmelOrte';
import { xzy } from '../core/math';
import type { GoalDef } from '../data/goals';
import type { GapDef, LevelDef, Primitive, RailDef } from './types';

const primitives: Primitive[] = [{ kind: 'ground', id: 'H-PLATZ', rect: { x0: 0, z0: 0, x1: 152, z1: 120 }, y: 0, material: 'plazaTile' }];
const rails: RailDef[] = [];
type Punkt = readonly [number, number, number];
function kante(id: string, name: string, weg: Punkt[], kind: RailDef['kind'] = 'rail', closed = false) {
  rails.push({ id: 'H-' + id, name, kind, closed, points: weg.map(([x, z, y]) => xzy(x, z, y)), tags: ['offen'] });
}
function podest(id: string, x0: number, z0: number, x1: number, z1: number, oben: number, y0 = 0) {
  primitives.push({ kind: 'box', id: 'H-' + id, rect: { x0, z0, x1, z1 }, height: oben - y0, y0, material: 'concrete' });
}
function bank(id: string, x0: number, z0: number, x1: number, z1: number, downhill: 'north' | 'south' | 'east' | 'west', yHigh: number, yLow = 0) {
  primitives.push({ kind: 'bank', id: 'H-' + id, rect: { x0, z0, x1, z1 }, downhill, yHigh, yLow, material: 'slopeConcrete' });
}
function bruecke(id: string, x: number, a: number, z: number, b: number, h: number, l: number, unten = 0) {
  bank(id + '-W', x - l, z, x, b, 'west', h, unten);
  podest(id, x, z, a, b, h, unten);
  bank(id + '-O', a, z, a + l, b, 'east', h, unten);
}

function stange(id: string, x: number, z: number, a: number, b: number, h = 0.56) {
  kante(id, 'Werksschiene', [
    [x, z, h],
    [a, b, h],
  ]);
}
for (const [id, x, a, z, h, l] of [
  ['KRAN', 62, 90, 6, 8, 32],
  ['OBEN', 52, 100, 25, 3, 12],
  ['UNTEN', 52, 100, 103, 3, 12],
] as const) {
  bruecke(id, x, a, z, z + 8, h, l);
  for (const d of [0.2, 7.8]) {
    kante(id + d, 'Laufsteg', [
      [x - l, z + d, 0.6],
      [x, z + d, h + 0.6],
      [a, z + d, h + 0.6],
      [a + l, z + d, 0.6],
    ]);
    kante(
      id + 'C' + d,
      'Stahlkante',
      [
        [x, z + d - 0.18, h + 0.05],
        [a, z + d - 0.18, h + 0.05],
      ],
      'coping',
    );
  }
  stange(id, x + 1, z + 6.6, a - 1, z + 6.6, h + 0.5);
}
for (const [id, seite, foot, lip, z, b] of [
  ['OST', 'west', 140, 144, 34, 88],
  ['WEST', 'east', 12, 8, 78, 103],
  ['NORD', 'south', 4, 1, 39, 113],
  ['SUED', 'north', 116, 119, 38, 114],
] as const) {
  const h = Math.abs(foot - lip);
  primitives.push({
    kind: 'quarterPipe',
    id: 'H-' + id,
    facing: seite,
    footLine: foot,
    copingLine: lip,
    span: [z, b],
    copingHeight: h,
    radius: h,
    deckDepth: h === 4 ? 8 : 1,
    copingRailId: 'H-' + id + '-C',
    material: 'slopeConcrete',
  });
  if (h === 4) for (const d of [2, 6]) stange(id + d, lip + (foot === 140 ? d : -d), z, lip + (foot === 140 ? d : -d), b, 4.6);
}
stange('EIN', 25, 54, 51, 54);
stange('N', 100, 49, 122, 49);
stange('S', 100, 71, 122, 71);
stange('M', 86, 60, 116, 60, 0.45);
stange('R1', 114, 86, 94, 86);
stange('R2', 88, 86, 66, 86);
for (const [i, z] of [16, 38, 79, 102.5].entries()) {
  for (const [j, x] of [36, 82].entries()) stange('SCHICHT' + i + j, x, z, x + 36, z, 0.55);
}
// Breite Ladebuchten mit Kickern, Stufen und seitlichen Handläufen.
for (const [i, x, z] of [
  [0, 34, 44],
  [1, 34, 70],
  [2, 104, 17],
  [3, 52, 80],
] as const) {
  bruecke('LADE' + i, x, x + 12, z, z + 5, 1.15, 4);
  for (const d of [0.2, 4.8])
    kante('LADE' + i + d, 'Ladegleis', [
      [x - 4, z + d, 0.56],
      [x, z + d, 1.71],
      [x + 12, z + d, 1.71],
      [x + 16, z + d, 0.56],
    ]);
}
for (const [i, x, z] of [
  [0, 57, 17],
  [1, 80, 96.5],
] as const) {
  bank('STUFEN' + i, x - 5, z, x, z + 5, 'west', 1.25);
  podest('TISCH' + i, x, z, x + 10, z + 5, 1.25);
  primitives.push({
    kind: 'stairs',
    id: 'H-STAHL' + i,
    rect: { x0: x + 10, z0: z, x1: x + 15, z1: z + 5 },
    topY: 1.25,
    drop: 1.25,
    steps: 7,
    down: 'east',
  });
  for (const d of [0.2, 2.5, 4.8])
    kante('HAND' + i + d, 'Handlauf', [
      [x - 5, z + d, 0.58],
      [x, z + d, 1.83],
      [x + 10, z + d, 1.83],
      [x + 15, z + d, 0.58],
    ]);
}
for (const [i, x] of [2, 6, 146, 150].entries()) {
  const a = x < 10 ? 76 : 31;
  stange('RAND' + i, x, 3, x, a);
  if (x > 140) stange('ENDE' + i, x, 91, x, 118);
}
for (const [i, x] of [22, 26, 125, 129].entries()) {
  stange('QUER' + i, x, 14, x, 44, 0.16);
  stange('LAGER' + i, x, 77, x, 112, 0.16);
}
for (const [i, z] of [2, 5, 16, 23, 35, 41, 82, 89, 101, 113, 115].entries()) {
  const a = i === 7 ? 48 : 37;
  for (const [j, x] of [14, 152 - a].entries()) {
    if (z === 89 && j) continue;
    const start = z < 4 && j ? 116 : x,
      end = z < 4 && !j ? 36 : x + a - 14;
    stange('HOLM' + i + j, start, z, end, z, z === 2 || z === 5 || z >= 101 ? 0.57 : 0.16);
  }
}
// Halbrunde Rohrstücke verbinden bandparallele Schienen über die Kopfenden.
for (const s of [-1, 1])
  for (const r of [9, 13, 17]) {
    const x = s > 0 ? 121 : 29;
    const punkte: Punkt[] = [];
    for (let n = 0; n <= 36; n++) {
      const w = (Math.PI * n) / 36;
      punkte.push([x + s * r * Math.sin(w), 60 - r * Math.cos(w), 0.16]);
    }
    kante('ROHR' + s + r, 'Rohrbogen', punkte);
  }
// Die inneren Weichen folgen den Ladebuchten. Die beweglichen Rampen bleiben frei.
for (const [id, z] of [[46, 47], [52, 51], [68, 69], [74, 73]] as const) {
  stange('WEICHE' + id + '100', 100, z, 121, z, 0.16);
  const innen = z === 51 || z === 69;
  stange('WEICHE' + id + '51', innen ? 29 : 51, innen ? z : id, 72, innen ? z : id, 0.16);
}
for (const [i, z] of [57, 63, 88, 96].entries()) {
  const x = i < 2 ? 22 : 68;
  stange('WALZE' + i, x, z, x + (i < 2 ? 32 : 48), z, 0.16);
}
const gaps: GapDef[] = [];
function gap(name: string, base: number, rule: GapDef['rule']) {
  gaps.push({ id: 'H-G' + String(gaps.length + 1).padStart(2, '0'), name, base, rule });
}

gap('SCHICHTWECHSEL', 700, {
  kind: 'grindSequence',
  steps: [
    ['H-R1', 'H-R2'],
    ['H-R1', 'H-R2'],
  ],
  noGroundContact: true,
  verschieden: true,
});
for (const [name, z] of [
  ['NORDFENSTER', 49],
  ['SÜDFENSTER', 71],
] as const)
  gap(name, 500, {
    kind: 'airBoxToBox',
    start: { x: [84, 90.2], z: [z - 4, z + 4], y: [0.08, 1.6] },
    land: { x: [96, 112], z: [z - 4, z + 4], y: [0, 0.4] },
  });
gap('FEIERABEND', 650, {
  kind: 'manualSpan',
  axis: 'x',
  from: { op: '>=', value: 108 },
  to: { op: '<=', value: 77 },
  within: { z: [89, 95] },
  eitherDirection: true,
});
gap('ÜBER DER SCHICHT', 800, {
  kind: 'grindSpan',
  rails: ['H-KRAN'],
  axis: 'x',
  from: { op: '<=', value: 65 },
  to: { op: '>=', value: 87 },
  eitherDirection: true,
});
gap('EINZUG', 400, { kind: 'grindDistance', rails: ['H-EIN'], minM: 12 });
gap('NORDGLEIS', 400, { kind: 'grindDistance', rails: ['H-N'], minM: 12 });
gap('SÜDGLEIS', 400, { kind: 'grindDistance', rails: ['H-S'], minM: 12 });
gap('MITTELWEG', 400, { kind: 'grindDistance', rails: ['H-M'], minM: 12 });
gap('ERSTE RÜCKFAHRT', 400, { kind: 'grindDistance', rails: ['H-R1'], minM: 12 });
gap('ZWEITE RÜCKFAHRT', 400, { kind: 'grindDistance', rails: ['H-R2'], minM: 12 });
gap('NORDSTEG', 400, { kind: 'grindDistance', rails: ['H-OBEN'], minM: 12 });
gap('SÜDSTEG', 400, { kind: 'grindDistance', rails: ['H-UNTEN'], minM: 12 });
gap('OSTBOGEN', 400, { kind: 'grindDistance', rails: ['H-ROHR19'], minM: 12 });
gap('WESTBOGEN', 400, { kind: 'grindDistance', rails: ['H-ROHR-19'], minM: 12 });
gap('HOCHKRAN', 400, { kind: 'grindDistance', rails: ['H-KRAN0.2'], minM: 12 });
gap('FUNKENFLUG', 400, { kind: 'grindDistance', rails: ['H-OBEN7.8'], minM: 12 });
gap('SCHMELZE', 400, { kind: 'grindDistance', rails: ['H-UNTEN0.2'], minM: 12 });
gap('FRÜHSCHICHT', 400, { kind: 'grindDistance', rails: ['H-SCHICHT00'], minM: 12 });
gap('MITTAGSPAUSE', 400, { kind: 'grindDistance', rails: ['H-SCHICHT11'], minM: 12 });
gap('SPÄTSCHICHT', 400, { kind: 'grindDistance', rails: ['H-SCHICHT21'], minM: 12 });
gap('NACHTSCHICHT', 400, { kind: 'grindDistance', rails: ['H-SCHICHT30'], minM: 12 });
gap('SIEBEN STUFEN', 400, { kind: 'grindDistance', rails: ['H-HAND02.5'], minM: 12 });
gap('STAHLEMPFANG', 400, { kind: 'grindDistance', rails: ['H-HAND12.5'], minM: 12 });
gap('VERLADUNG', 400, { kind: 'grindDistance', rails: ['H-LADE00.2'], minM: 12 });
gap('ERSTE WALZE', 400, { kind: 'grindDistance', rails: ['H-WALZE1'], minM: 12 });
gap('LETZTE WALZE', 400, { kind: 'grindDistance', rails: ['H-WALZE3'], minM: 12 });
gap('KRANFLUG', 300, { kind: 'airApexIn', within: { x: [70, 82], z: [6, 14] }, minApexY: 9 });
gap('HALLENTOR', 300, { kind: 'airApexIn', within: { x: [10, 22], z: [56, 64] }, minApexY: 1 });
gap('RÜCKLAUF', 300, { kind: 'airApexIn', within: { x: [88, 100], z: [88, 96] }, minApexY: 1 });
gap('LEITSTAND', 300, { kind: 'airApexIn', within: { x: [69, 81], z: [25, 33] }, minApexY: 4 });
gap('GLUT', 300, { kind: 'airApexIn', within: { x: [69, 81], z: [103, 111] }, minApexY: 4 });
gap('ABSTICH', 300, { kind: 'airApexIn', within: { x: [125, 137], z: [56, 64] }, minApexY: 1 });
gap('DAMPF', 300, { kind: 'airApexIn', within: { x: [12, 24], z: [79, 87] }, minApexY: 1 });
gap('FREIE BAHN', 300, { kind: 'airApexIn', within: { x: [64, 76], z: [56, 64] }, minApexY: 1 });
const goals: GoalDef[] = [];
function goal(name: string, condition: GoalDef['condition']): void {
  const index = goals.length + 1;
  goals.push({ id: 'H-Z' + index, levelId: 'stahlwerk', index, name, condition });
}
goal('Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 });
goal('Sammle S-K-A-T-E.', { kind: 'letters' });
goal('Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 });
goal('Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 });
goal('Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 });
for (const [i, name] of [
  'Verbinde beide Rückschienen ohne Bodenkontakt.',
  'Spring von der Nordrampe über das Rampenfeld.',
  'Spring von der Südrampe über das Rampenfeld.',
  'Fahr 31 Meter im Manual auf dem Rückband.',
  'Grinde über die Markierungen auf dem Kransteg.',
  'Grinde zwölf Meter am ersten Band.',
  'Grinde zwölf Meter auf der Nordschiene.',
  'Grinde zwölf Meter auf der Südschiene.',
  'Grinde zwölf Meter auf der mittleren Schiene.',
  'Grinde zwölf Meter auf der ersten Rückschiene.',
].entries())
  goal(name, { kind: 'gapsInCombo', gapIds: [gaps[i]!.id] });
export const STAHLWERK: LevelDef = mitParkinseln(mitAnschluss({
  id: 'stahlwerk',
  name: 'Stahlwerk',
  size: { x: 152, z: 120 },
  boundaryHeight: 36,
  welt: { rect: { x0: 0, z0: 0, x1: 152, z1: 120 }, hoehe: 42, boden: 0 },
  inseln: STAHLWERK_HIMMEL.inseln,
  tore: STAHLWERK_HIMMEL.tore,
  environment: 'stahlwerk',
  spawn: { pos: xzy(10, 60, 0), facing: 'east' },
  spawnArea: { x0: 8, z0: 58, x1: 12, z1: 62 },
  bahnen: STAHLWERK_HIMMEL.bahnen,
  primitives: [...primitives, ...STAHLWERK_HIMMEL.primitives],
  rails: [...rails, ...STAHLWERK_HIMMEL.rails],
  gaps: [...gaps, ...STAHLWERK_HIMMEL.gaps],
  letters: [
    { letter: 'S', pos: xzy(35, 60, 1.25) },
    { letter: 'K', pos: xzy(76, 10, 9.3) },
    { letter: 'A', pos: xzy(77, 29, 4.25) },
    { letter: 'T', pos: xzy(110, 71, 1.3) },
    { letter: 'E', pos: xzy(86, 92, 1.25) },
  ],
  launchers: SCHLEUDERN.stahlwerk,
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
}));
