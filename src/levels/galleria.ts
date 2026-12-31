/** Die drei Ebenen der Galleria. Maßangaben in der Draufsicht in x,z, dann Höhe. */
import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { SCHLEUDERN } from './schleudern';
import { GALLERIA_HIMMEL } from './himmelOrte';
import { xzy } from '../core/math';
import type { GoalDef } from '../data/goals';
import type { GapDef, LevelDef, Primitive, RailDef } from './types';

const primitives: Primitive[] = [{ kind: 'ground', id: 'G-PLATZ', rect: { x0: 0, z0: 0, x1: 128, z1: 100 }, y: 0, material: 'plazaTile' }];
const rails: RailDef[] = [];
type Punkt = readonly [number, number, number];
function kante(id: string, name: string, weg: Punkt[], kind: RailDef['kind'] = 'rail', closed = false) {
  rails.push({ id: 'G-' + id, name, kind, closed, points: weg.map(([x, z, y]) => xzy(x, z, y)), tags: ['offen'] });
}
function podest(id: string, x0: number, z0: number, x1: number, z1: number, oben: number, y0 = 0) {
  primitives.push({ kind: 'box', id: 'G-' + id, rect: { x0, z0, x1, z1 }, height: oben - y0, y0, material: 'concrete' });
}
function bank(id: string, x0: number, z0: number, x1: number, z1: number, downhill: 'north' | 'south' | 'east' | 'west', yHigh: number, yLow = 0) {
  primitives.push({ kind: 'bank', id: 'G-' + id, rect: { x0, z0, x1, z1 }, downhill, yHigh, yLow, material: 'slopeConcrete' });
}
function bruecke(id: string, x: number, a: number, z: number, b: number, h: number, l: number, unten = 0) {
  bank(id + '-W', x - l, z, x, b, 'west', h, unten);
  podest(id, x, z, a, b, h, unten);
  bank(id + '-O', a, z, a + l, b, 'east', h, unten);
}
bruecke('GALERIE', 24, 104, 8, 18, 4, 16);
bruecke('OHR', 58, 70, 9, 14, 9, 24, 4);
kante('GLAS', 'Glasgalerie', [
  [28, 17, 4.5],
  [100, 17, 4.5],
]);
for (const [i, z] of [8.16, 16].entries()) {
  kante('AUF' + i, 'Aufgang', [
    [8, z, 0.65],
    [23, z, 4.4],
  ]);
  kante('AB' + i, 'Abgang', [
    [105, z, 4.4],
    [120, z, 0.65],
  ]);
}
for (const [i, z] of [9.18, 13.83].entries())
  kante('OHR' + i, 'Werbesteg', [
    [25, z, 4.65],
    [34, z, 4.65],
    [58, z, 9.65],
    [70, z, 9.65],
    [94, z, 4.65],
    [103, z, 4.65],
  ]);
for (const z of [8.08, 17.92])
  kante(
    'LOGE' + z,
    'Loge',
    [
      [24, z, 4.05],
      [104, z, 4.05],
    ],
    'coping',
  );
for (const [i, x] of [24, 80].entries()) {
  bruecke('MODE' + i, x, x + 24, 81, 89, 1, 4);
  for (const z of [81.2, 88.8])
    kante('MODE' + i + z, 'Schaufenster', [
      [x - 4, z, 0.6],
      [x, z, 1.6],
      [x + 24, z, 1.6],
      [x + 28, z, 0.6],
    ]);
  for (const z of [81.04, 88.96])
    kante(
      'SAUM' + i + z,
      'Laufsteg',
      [
        [x, z, 1.04],
        [x + 24, z, 1.04],
      ],
      'coping',
    );
}
bank('KEIL', 60, 70, 68, 73, 'south', 0.55);
podest('STEIN', 56, 42, 72, 58, 0.45);
const rand: Punkt[] = [];
for (const [i, [x, z]] of (
  [
    [69, 45],
    [69, 55],
    [59, 55],
    [59, 45],
  ] as const
).entries()) {
  for (let j = 0; j <= 12; j++) {
    const w = ((i - 1 + j / 12) * Math.PI) / 2;
    rand.push([x + 3 * Math.cos(w), z + 3 * Math.sin(w), 0.49]);
  }
}
kante('BRUNNEN', 'Brunnen', [...rand, rand[0]!], 'coping', true);
for (const [s, x] of [
  ['W', 38],
  ['O', 90],
] as const)
  kante(s, 'Fontäne', [
    [x, 60, 0.5],
    [x, 36, 0.5],
  ]);
for (const [i, x] of [30, 67].entries())
  kante('N' + (i + 1), 'Nordlicht', [
    [x, 24, 0.5],
    [x + 31, 24, 0.5],
  ]);
for (const [i, x] of [25, 74].entries())
  kante('S' + (i + 1), 'Südlicht', [
    [x, 74, 0.45],
    [x + 29, 74, 0.45],
  ]);
// Die Messingfuge vor dem Keil ist flach genug für den Manual quer zum Brunnen.
kante('FUGE', 'Südlicht', [[59, 74, 0.10], [69, 74, 0.10]]);
// Seitliche Schalen, darüber die Tribünen und beidseits offene Ausläufe.
for (const s of [-1, 1]) {
  const X = (x: number) => (s < 0 ? x : 128 - x);
  const id = 'G-BOGEN' + s;
  primitives.push({
    kind: 'quarterPipe',
    id,
    facing: s < 0 ? 'east' : 'west',
    footLine: X(10),
    copingLine: X(6),
    span: [30, 65],
    copingHeight: 4,
    radius: 4,
    deckDepth: 6,
    copingRailId: id + '-C',
    material: 'slopeConcrete',
  });
  for (const x of [1.2, 4.8])
    kante('TRIB' + s + x, 'Tribüne', [
      [X(x), 30, 4.7],
      [X(x), 65, 4.7],
    ]);
  for (const [i, z] of [24, 74].entries()) {
    const w = i ? -1 : 1;
    const kurve: Punkt[] = [];
    for (let j = 0; j <= 18; j++) {
      const a = (j * Math.PI) / 36;
      kurve.push([X(25 - 11 * Math.sin(a)), z + w * 11 * (1 - Math.cos(a)), 0.52]);
    }
    kante('KURVE' + s + i, 'Kurve', kurve);
  }
  for (const [i, x] of [12, 14, 33, 43].entries()) {
    const weg: Punkt[] = i === 1 ? [[X(x), 35, 0.52], [X(x), 63, 0.52]] : [[X(x), 36, 0.64], [X(x), 60, 0.64]];
    kante('PASS' + s + i, 'Passage', weg);
  }
  // Zwei breite Treppenplätze mit seitlicher Durchfahrt.
  const x = X(25);
  bank('TREPPENAUF' + s, x - 4, 38, x + 4, 44, 'north', 1.45);
  podest('TREPPE' + s, x - 4, 44, x + 4, 54, 1.45);
  primitives.push({ kind: 'stairs', id: 'G-STUFEN' + s, rect: { x0: x - 4, x1: x + 4, z0: 54, z1: 60 }, topY: 1.45, drop: 1.45, steps: 8, down: 'south' });
  for (const d of [-3.75, 0, 3.75])
    kante('HAND' + s + d, 'Handlauf', [
      [x + d, 38, 0.67],
      [x + d, 44, 2.12],
      [x + d, 54, 2.12],
      [x + d, 60, 0.67],
    ]);
  for (const z of [34, 63]) {
    const a = X(26);
    kante('KREUZ' + s + z, 'Querung', [
      [a - 7, z, 0.58],
      [a + 7, z, 0.58],
    ]);
  }
  for (const z of [20.4, 27.8, 69.1, 78.6, 91.3, 98]) {
    const a = z === 98 ? 2 : z === 20.4 ? 28 : 22,
      b = z === 98 ? 61 : 54;
    kante('RAND' + s + z, 'Arkaden', [
      [X(z === 69.1 || z === 78.6 ? 42 : a), z, 0.59],
      [X(b), z, 0.59],
    ]);
  }
  for (const z of [2, 4, 6])
    kante('NORD' + s + z, 'Hinter der Bühne', [
      [X(2), z, 0.63],
      [X(56), z, 0.63],
    ]);
  for (const z of [39, 61])
    kante('BANK' + s + z, 'Sitzreihe', [
      [X(46), z, 0.55],
      [X(59), z, 0.55],
    ]);
  for (const x of [2.4, 6.1])
    for (const [a, b] of [
      [3, 11],
      [68, 97],
    ] as const)
      kante('TOR' + s + x + a, 'Portal', [
        [X(x), a, 0.68],
        [X(x), b, 0.68],
      ]);
  for (const x of [49, 53])
    kante('INNEN' + s + x, 'Wasserlauf', [
      [X(x), 40, 0.52],
      [X(x), 60, 0.52],
    ]);
  for (const z of [33, 66])
    kante('QUER' + s + z, 'Platz', [
      [X(45), z, 0.52],
      [X(56), z, 0.52],
    ]);
}
const gaps: GapDef[] = [];
function gap(name: string, base: number, rule: GapDef['rule']) {
  gaps.push({ id: 'G-G' + String(gaps.length + 1).padStart(2, '0'), name, base, rule });
}
gap('IM SCHAUFENSTER', 500, { kind: 'airBoxToBox', start: { x: [42, 48], z: [81, 89], y: [0.9, 1.2] }, land: { x: [52, 64], z: [80, 90], y: [0, 0.5] } });
gap('LICHTWECHSEL', 700, {
  kind: 'grindSequence',
  steps: [
    ['G-N1', 'G-N2'],
    ['G-N1', 'G-N2'],
  ],
  noGroundContact: true,
  verschieden: true,
});
gap('EINMAL UMS GELD', 600, { kind: 'grindDistance', rails: ['G-BRUNNEN'], minM: 24 });
gap('OBERGESCHOSS', 850, {
  kind: 'grindSpan',
  rails: ['G-GLAS'],
  axis: 'x',
  from: { op: '<=', value: 36 },
  to: { op: '>=', value: 92 },
  eitherDirection: true,
});
gap('SCHAUFENSTERBUMMEL', 600, {
  kind: 'manualSpan',
  axis: 'x',
  from: { op: '<=', value: 54 },
  to: { op: '>=', value: 74 },
  within: { z: [77, 80] },
  eitherDirection: true,
});
for (const [id, m, name] of [
  ['W', 10, 'WESTWIND'],
  ['O', 12, 'OSTWIND'],
  ['S1', 15, 'VOR DER SHOW'],
  ['OHR0', 25, 'AM OHR'],
  ['HAND10', 9, 'ACHT STUFEN'],
  ['TRIB-11.2', 15, 'EHRENGAST'],
  ['AUF1', 10, 'ROLLTREPPE'],
  ['AB1', 10, 'TALFAHRT'],
  ['MODE081.2', 20, 'NEUE MODE'],
  ['MODE188.8', 20, 'AM SCHLUSS'],
  ['PASS-10', 18, 'WESTTOR'],
  ['PASS10', 18, 'OSTTOR'],
  ['KURVE-11', 8, 'WESTKURVE'],
  ['KURVE10', 8, 'OSTKURVE'],
  ['NORD12', 22, 'HINTER DER BÜHNE'],
  ['S2', 13, 'NACH DER SHOW'],
  ['RAND-191.3', 25, 'ZUM FRÜHSTÜCK'],
  ['OHR1', 30, 'ÜBER ALLEN'],
  ['N1', 20, 'NEONLICHT'],
  ['N2', 20, 'STERNENLICHT'],
] as const)
  gap(name, 250 + m * 15, { kind: 'grindDistance', rails: ['G-' + id], minM: m });
for (const [name, x, z, y] of [
  ['HIMMEL', 64, 11, 10],
  ['BRUNNENTAUFE', 64, 50, 1.6],
  ['WESTFLÜGEL', 6, 50, 4.5],
  ['OSTFLÜGEL', 122, 50, 4.5],
  ['LICHTBLICK', 64, 74, 1.2],
  ['DACHFENSTER', 64, 17, 5.1],
  ['SCHAUFENSTERSPRUNG', 91, 85, 2],
  ['BÄCKEREI', 92, 94, 1.2],
  ['KIOSK', 12, 76, 1.2],
  ['MITTENDRIN', 64, 24, 1.2],
] as const)
  gap(name, 300, { kind: 'airApexIn', within: { x: [x - 5, x + 5], z: [z - 4, z + 4] }, minApexY: y });
const goals: GoalDef[] = [];
function goal(name: string, condition: GoalDef['condition']): void {
  const index = goals.length + 1;
  goals.push({ id: 'G-Z' + index, levelId: 'galleria', index, name, condition });
}
goal('Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 });
goal('Sammle S-K-A-T-E.', { kind: 'letters' });
goal('Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 });
goal('Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 });
goal('Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 });
for (const [i, name] of [
  'Spring vom westlichen Schaufenster auf den Platz.',
  'Spring zwischen den beiden Nordstangen hin und her.',
  'Grinde 24 Meter am Brunnenrand.',
  'Grinde zwischen den Markierungen auf der Glasgalerie.',
  'Fahr südlich des Brunnens 20 Meter im Manual.',
  'Grinde zehn Meter auf der Westseite des Brunnens.',
  'Grinde zwölf Meter auf der Ostseite des Brunnens.',
  'Grinde 15 Meter vor dem westlichen Schaufenster.',
  'Grinde 25 Meter am Werbesteg.',
  'Grinde neun Meter auf dem mittleren Handlauf der Osttreppe.',
].entries())
  goal(name, { kind: 'gapsInCombo', gapIds: [gaps[i]!.id] });
export const GALLERIA: LevelDef = mitParkinseln(mitAnschluss({
  id: 'galleria',
  name: 'Galleria',
  size: { x: 128, z: 100 },
  boundaryHeight: 36,
  welt: { rect: { x0: 0, z0: 0, x1: 128, z1: 100 }, hoehe: 42, boden: 0 },
  inseln: GALLERIA_HIMMEL.inseln,
  tore: GALLERIA_HIMMEL.tore,
  environment: 'galleria',
  spawn: { pos: xzy(64, 88, 0), facing: 'north' },
  spawnArea: { x0: 62, z0: 86, x1: 66, z1: 90 },
  bahnen: GALLERIA_HIMMEL.bahnen,
  primitives: [...primitives, ...GALLERIA_HIMMEL.primitives],
  rails: [...rails, ...GALLERIA_HIMMEL.rails],
  senken: [xzy(82.6, 66, 0), xzy(75.3, 69.1, 0), xzy(16.1, 69.9, 0)],
  gaps: [...gaps, ...GALLERIA_HIMMEL.gaps],
  letters: [
    { letter: 'S', pos: xzy(38, 52, 1.3) },
    { letter: 'K', pos: xzy(64, 11, 10.2) },
    { letter: 'A', pos: xzy(92, 85, 2.1) },
    { letter: 'T', pos: xzy(103, 46, 2.7) },
    { letter: 'E', pos: xzy(64, 50, 1.65) },
  ],
  launchers: SCHLEUDERN.galleria,
  macguffin: null,
  npcs: [],
  goals,
  decals: [],
  feeds: [],
}));
