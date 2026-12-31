import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { SCHLEUDERN } from './schleudern';
import { WESTSIDE_HIMMEL } from './himmelOrte';
import type { LevelDef, Primitive, RailDef, GapDef } from './types';
import type { GoalDef } from '../data/goals';
import { xzy } from '../core/math';
import { DECK, ort } from './spirale';

const primitives: Primitive[] = [
  { kind: 'ground', rect: { x0: 0, z0: 0, x1: 168, z1: 168 }, id: 'W-HOF', material: 'asphalt', y: 0 },
];
const rails: RailDef[] = [],
  gaps: GapDef[] = [];
const bahnen = Array.from({ length: 8 }, (_, i) => {
  const s = i * DECK;
  const profil = (j: number) => s + (DECK * j) / 32;
  const profile = Array.from({ length: 33 }, (_, j) =>
    [-10, -6, -2, 2, 6, 10, 10 + Math.max(0, Math.min(5, j, 14 - j)) * 1.6].map((q) => ort(profil(j), q)),
  );
  for (const [n, q] of [-9.7, -6.8, 6.8, 9.7].entries()) {
    const id = 'W-' + i + '-' + n;
    rails.push({
      id,
      kind: 'rail',
      name: 'Leitplanke',
      points: Array.from({ length: 33 }, (_, j) => ort(profil(j), q, 0.57)),
      tags: ['offen'],
    });
    if (n === 0 || n === 3)
      gaps.push({
        id: 'W-G' + i + n,
        name: (n ? 'Außenkurve ' : 'Innenkurve ') + (8 - i),
        base: 400,
        rule: { kind: 'grindDistance', rails: [id], minM: 14 },
      });
  }
  // Die eingelassene Ablaufrinne am Rand der Fahrspur bietet der mittleren Planke eine zweite Seite.
  if (i % 2 === 0) {
    const q = i % 4 === 0 ? 3.3 : -3.3;
    rails.push({
      id: 'W-RINNE' + i, kind: 'rail', name: 'Parkschiene', tags: ['offen'],
      points: Array.from({ length: 57 }, (_, j) => ort(profil(j + 4), q, 0.10)),
    });
  }
  return { id: 'W-DECK' + (8 - i), profile };
});
// Auslauf unterm Parkhaus, umlaufende Quarterpipes und vier Verladeinseln.
for (const [f, a, b] of [
  ['south', 6, 2],
  ['north', 162, 166],
  ['east', 6, 2],
  ['west', 162, 166],
] as const) {
  primitives.push({
    kind: 'quarterPipe',
    facing: f,
    id: 'W-' + f,
    footLine: a,
    copingLine: b,
    span: [9, 159],
    copingHeight: 4,
    radius: 4,
    deckDepth: 2,
    material: 'slopeConcrete',
    copingRailId: 'W-LIP' + f,
  });
}
for (const [i, x] of [30, 110].entries())
  for (const [j, z] of [28, 130].entries()) {
    const id = 'W-L' + i + j;
    primitives.push({
      kind: 'funbox',
      id,
      rect: { x0: x, z0: z, x1: x + 28, z1: z + 9 },
      height: 1.55,
      rampRunM: 5,
      ramps: ['west', 'east', 'north', 'south'],
    });
    for (const d of [0, 9])
      rails.push({
        kind: 'rail',
        id: id + d,
        name: 'Laderampe',
        tags: ['offen'],
        points: [xzy(x - 5, z + d, 0.55), xzy(x, z + d, 2.1), xzy(x + 28, z + d, 2.1), xzy(x + 33, z + d, 0.55)],
      });
  }
for (const [i, x] of [8, 11, 157, 160].entries())
  for (let j = 0; j < 4; j++) {
    const z = 25 + 30 * j;
    for (const d of [false, true]) {
      const p = (u: number) => (d ? xzy(u, x, 0.56) : xzy(x, u, 0.56));
      const points = [p(z), p(z + 27)];
      // Nur die innere Parkschiene läuft um die Ecke. Außen kann man zur Rampe abspringen.
      if (d && (x === 11 || x === 157) && (j === 0 || j === 3)) {
        const c = j === 0 ? 25 : 142;
        const bogen = Array.from({ length: 17 }, (_, n) => {
          const a = n * Math.PI / 32;
          return xzy(c + (j === 0 ? -14 : 15) * Math.sin(a), x + (x === 11 ? 14 : -15) * (1 - Math.cos(a)), 0.56);
        });
        if (j === 0) points.unshift(...bogen.slice(1).reverse());
        else points.push(...bogen.slice(1));
      }
      // Der Radabweiser am Westtor wendet zur Gegenspur.
      if (!d && x === 8 && j === 0) {
        const wende = Array.from({ length: 16 }, (_, n) => {
          const a = (n + 1) * Math.PI / 16;
          return xzy(11 - 3 * Math.cos(a), 25 - 3 * Math.sin(a), 0.56 - 0.43 * n / 15);
        });
        points.unshift(...wende.reverse());
      }
      const rueckkehr = j === 3 && !d && x === 8;
      rails.push({ id: 'W-P' + i + j + d, kind: 'rail', name: 'Parkschiene', tags: rueckkehr ? ['offen', 'kehreEnde'] : ['offen'], points });
    }
  }
for (const x of [36, 124])
  for (const z of [56, 107])
    primitives.push({
      kind: 'kicker',
      id: 'W-K' + x + z,
      rect: { x0: x, z0: z, x1: x + 7, z1: z + 5 },
      height: 1.25,
      up: x < 84 ? 'east' : 'west',
    });
for (const z of [69, 99])
  primitives.push({ kind: 'box', id: 'W-W' + z, rect: { x0: 69, z0: z, x1: 99, z1: z + 1 }, height: 4, y0: 0 });
const goals: GoalDef[] = [];
function goal(name: string, condition: GoalDef['condition']) {
  const index = goals.length + 1;
  goals.push({ id: 'W-Z' + index, levelId: 'westside', index, name, condition });
}
goal('Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 });
goal('Sammle S-K-A-T-E.', { kind: 'letters' });
goal('Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 });
goal('Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 });
goal('Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 });
for (const gap of gaps.slice(0, 10))
  goal('Grinde vierzehn Meter auf der ' + gap.name + '.', { kind: 'gapsInCombo', gapIds: [gap.id] });
export const WESTSIDE: LevelDef = mitParkinseln(mitAnschluss({
  id: 'westside',
  environment: 'westside',
  name: 'Parkhaus Westside',
  size: { x: 168, z: 168 },
  boundaryHeight: 72,
  welt: { rect: { x0: 0, z0: 0, x1: 168, z1: 168 }, hoehe: 82, boden: 0 },
  inseln: WESTSIDE_HIMMEL.inseln,
  tore: WESTSIDE_HIMMEL.tore,
  spawn: { pos: ort(0), facing: 'east' },
  spawnArea: { x0: 84, z0: 46, x1: 87, z1: 50 },
  bahnen: [...bahnen, ...WESTSIDE_HIMMEL.bahnen],
  primitives: [...primitives, ...WESTSIDE_HIMMEL.primitives],
  rails: [...rails, ...WESTSIDE_HIMMEL.rails],
  gaps: [...gaps, ...WESTSIDE_HIMMEL.gaps],
  goals,
  letters: (['S', 'K', 'A', 'T', 'E'] as const).map((letter, i) => ({ letter, pos: ort(DECK * (1 + i * 1.5), 0, 1.3) })),
  launchers: SCHLEUDERN.westside,
  macguffin: null,
  npcs: [],
  decals: [],
  feeds: [],
}));
