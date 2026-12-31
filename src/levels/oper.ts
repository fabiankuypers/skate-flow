import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { SCHLEUDERN } from './schleudern';
import { OPER_HIMMEL } from './himmelOrte';
import { baenke, moebel, SAMT_Z, samtOben } from './opernmoebel';
import type { LevelDef, Primitive, RailDef, GapDef } from './types';
import type { GoalDef } from '../data/goals';
import { xzy } from '../core/math';
export const bodenOper = (z: number) => Math.min(5, Math.max(0, (210 - z) / 10));
const primitives: Primitive[] = [
  { kind: 'ground', rect: { x0: 0, z0: 210, x1: 224, z1: 264 }, id: 'O-Platz', material: 'asphalt', y: 0 },
];
const rails: RailDef[] = [],
  gaps: GapDef[] = [],
  bahnen: NonNullable<LevelDef['bahnen']>[number][] = [];
function bruestung(points: RailDef['points']) {
  rails.push({ id: 'O-R' + rails.length, kind: 'rail', name: 'Logenbrüstung', tags: ['offen'], points });
}
function schiene(x: number, z: number, u: number, v: number, h = 0, y = h) {
  bruestung([xzy(x, z, h + 0.55), xzy(u, v, y + 0.55)]);
}
function deck(id: string, x: number, u: number, profil: number[][]) {
  bahnen.push({ id, profile: profil.map(([z, y]) => [xzy(x, z, y), xzy(u, z, y)]) });
}
primitives.push(
  { kind: 'ground', id: 'O-Parkett', rect: { x0: 0, z0: 0, x1: 224, z1: 160 }, y: 5, material: 'asphalt' },
  {
    kind: 'bowl',
    id: 'O-Graben',
    rect: { x0: 87, z0: 59, x1: 137, z1: 77 },
    depth: 2.6,
    wallRadius: 3.1,
    cornerRadius: 5,
    rimY: 5,
    copingRailId: 'O-Lippe',
    material: 'granite',
  },
);
deck('O-Freitreppe', 0, 224, [
  [160, 5],
  [210, 0],
]);
// Die beiden Logenrampen bleiben auch außerhalb der Geschichte befahrbar.
deck('O-Westaufgang', 38, 44, [
  [121, 10],
  [159, 5],
]);
deck('O-Ostaufgang', 180, 186, [
  [121, 10],
  [159, 5],
]);
deck('O-Buehnenabgang', 176, 183, [
  [27, 5],
  [62, 10],
]);
deck('O-Kuppel', 24, 202, [
  [20, 30],
  [48, 30],
]);
// Oben ein breiter Trichter: Wer vom Dach kommt und früh einlenkt, hat trotzdem Boden unter sich.
bahnen.push({
  id: 'O-Rutsche',
  profile: [
    [164, 48, 30],
    [174, 62, 28.6],
    [186, 78, 27],
    [186, 170, 10],
    [186, 210, 1],
    [186, 218, 0],
  ].map(([x, z, y]) => [xzy(x, z, y), xzy(202, z, y)]),
});
// Die niedrige Mauer hält das Dach bis zum Trichter zu. Wer zu früh einlenkt, rollt an ihr entlang.
primitives.push({ kind: 'box', id: 'O-Dachmauer', rect: { x0: 96, z0: 47.4, x1: 163, z1: 48 }, y0: 30, height: 0.9 });
for (const x of [186.5, 201.5])
  for (const [a, b, h, y] of [
    // Links bleibt die Kurve vom Dach frei, das Geländer beginnt erst hinter dem Trichter.
    x < 190 ? [6, 24, 30, 30] : [6, 48, 30, 30],
    [48, 78, 30, 27],
    [78, 170, 27, 10],
    [170, 210, 10, 1],
  ])
    if (x > 190 || a !== 48) schiene(x, a, x, b, h, y);
    else bruestung([xzy(164.6, 48.2, 30.55), xzy(174.5, 62, 29.15), xzy(186.5, 78, 27.55)]);
for (const v of [-1, 1]) {
  const links = v < 0;
  for (let j = 0; j < 3; j++) {
    const h = 10 + j * 5,
      x = links ? 30 + j * 5 : 177 - j * 5;
    deck('O-Loge' + v + j, x, x + 17, [
      [62, h],
      [121, h],
    ]);
    for (const a of [x + 0.4, x + 16.6]) schiene(a, 63, a, 120, h);
  }
  for (const i of [0, 1, 2]) {
    const x = 112 + v * (102 + i * 3);
    for (const [a, b] of [
      [5, 53],
      [56, 104],
      [107, 157],
      [160, 210],
      [213, 260],
    ] as const) {
      // Die innerste Brüstung führt um den Saal. Außen verbindet eine Kehre die parallelen Reihen.
      if (i === 0 && (a === 5 || b === 260)) {
        const nord = a === 5;
        const ecke = Array.from({ length: 13 }, (_, n) => {
          const w = n * Math.PI / 24;
          return xzy(x - v * 5 * (1 - Math.cos(w)), nord ? 10 - 5 * Math.sin(w) : 254 + 5 * Math.sin(w), nord ? 5.55 : 0.55);
        });
        bruestung(nord ? [...ecke.reverse(), xzy(x, b, 5.55)] : [xzy(x, a, 0.55), ...ecke]);
      } else if (i === 2 && (a === 5 || b === 260)) {
        // Die äußere Absperrung kehrt an den Stirnseiten zur Nachbarspur zurück.
        const wende = Array.from({ length: 17 }, (_, n) => {
          const w = (16 - n) * Math.PI / 16;
          return xzy(x - v * 1.5 * (1 - Math.cos(w)), a === 5 ? 5 - 1.5 * Math.sin(w) : 260 + 1.5 * Math.sin(w), bodenOper(a) + 0.55);
        });
        bruestung(a === 5 ? [...wende, xzy(x, b, 5.55)] : [xzy(x, a, 0.55), ...wende.reverse()]);
      } else schiene(x, a, x, b, bodenOper(a), bodenOper(b));
    }
    const z = 5 + i * 4;
    for (let j = 0; j < 4; j++) schiene(i === 0 && j === 0 ? 15 : 13 + j * 50, links ? z : 264 - z, 59 + j * 50, links ? z : 264 - z, links ? 5 : 0);
  }
  for (const [x, z] of [
    [29, 216],
    [194, 216],
    [29, 241],
    [194, 241],
  ])
    if (links)
      primitives.push({
        kind: 'kicker',
        id: 'O-K' + x + z,
        rect: { x0: x, z0: z, x1: x + 9, z1: z + 4 },
        height: 1.55,
        up: x < 112 ? 'east' : 'west',
      });
  const x = 112 + v * 76;
  primitives.push({ kind: 'box', id: 'O-W' + v, rect: { x0: x, z0: 61, x1: x + 1, z1: 121 }, height: 5, y0: 5 });
  for (const d of [0, 1, 2]) {
    const a = 112 + v * (76 + d * 4);
    schiene(a, 161, a, 209, 4.9, 0.1);
    schiene(a, 16, a, v > 0 ? 27 : 46, 30);
  }
}
for (const z of [163, 207]) for (const x of [67, 114]) schiene(x, z, x + 39, z, bodenOper(z));
for (const [i, r] of rails.slice(0, 16).entries())
  gaps.push({
    id: 'O-G' + i,
    name: 'Logenfahrt ' + (i + 1),
    base: 500,
    rule: { kind: 'grindDistance', rails: [r.id], minM: 14 },
  });
rails.push({
  id: 'O-Seilzug',
  kind: 'rail',
  name: 'Logenbrüstung',
  tags: ['offen'],
  points: [xzy(66, 81, 5.55), xzy(102, 81, 5.55)],
});
primitives.push({
  kind: 'fountain',
  id: 'O-Brunnen',
  centre: { x: 112, z: 240 },
  footRadius: 5.7,
  faceRadius: 0.85,
  rimRadius: 4.85,
  rimHeight: 0.72,
  basinY: 0.61,
  copingRailId: 'O-Beckenrand',
});
for (const [i, [, x, z, w, d, height]] of moebel.entries()) {
  const y0 = bodenOper(z);
  primitives.push({
    kind: 'box',
    id: 'O-Moebel' + i,
    rect: { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 },
    height,
    y0,
  });
  schiene(x - w / 2, z + d / 2, x + w / 2, z + d / 2, y0 + height - 0.49);
}
for (const [i, { x, z }] of baenke.entries()) {
  primitives.push({
    kind: 'box',
    id: 'O-Bank' + i,
    rect: { x0: x - 5.8, x1: x + 5.8, z0: z - 0.8, z1: z + 0.8 },
    y0: 5,
    height: 0.68,
  });
  schiene(x - 5.8, z + 0.66, x + 5.8, z + 0.66, 5.83);
}
schiene(38.4, 121, 38.4, 158, 10, 5.13);
schiene(184.6, 121, 184.6, 158, 10, 5.13);
// Die Kofferkanten gehen in die flache Einfassung am Treppenabsatz über.
for (const seite of [-1, 1]) {
  const punkt = (x: number, z: number, y: number) => xzy(112 + seite * (112 - x), z, y);
  bruestung([
    punkt(83, 150.2, 5.84), punkt(85, 150.6, 5.5), punkt(86.7, 151.7, 5.24),
    punkt(87.7, 153.2, 5.12), punkt(88, 155, 5.12),
    ...Array.from({ length: 11 }, (_, i) => {
      const w = i * Math.PI / 20;
      const z = 158 + 5 * Math.sin(w);
      return punkt(93 - 5 * Math.cos(w), z, bodenOper(z) + 0.12 + 0.43 * (1 - Math.cos(w)));
    }),
  ]);
}
// Die flachen Bodenschienen für die versenkbaren Sitzreihen lassen den Mittelgang frei befahrbar.
for (const z of [94, 104]) bruestung([xzy(70, z, 5.1), xzy(152, z, 5.1)]);
const goals: GoalDef[] = [];
function ziel(name: string, condition: GoalDef['condition']) {
  const index = goals.length + 1;
  goals.push({ name, levelId: 'oper', id: 'O-Z' + index, index, condition });
}
ziel('Hol 25.000 Punkte in einem Lauf.', { kind: 'runScore', points: 25000 });
ziel('Sammle S-K-A-T-E.', { kind: 'letters' });
ziel('Lande eine Kombo mit 20.000 Punkten.', { kind: 'comboScore', points: 20000 });
ziel('Hol 150.000 Punkte in einem Lauf.', { kind: 'runScore', points: 150000 });
ziel('Lande zwölf verschiedene Gaps in einem Lauf.', { kind: 'differentGaps', count: 12 });
for (const gap of gaps.slice(0, 10))
  ziel('Grinde vierzehn Meter auf der Strecke ' + gap.name + '.', { kind: 'gapsInCombo', gapIds: [gap.id] });
export const OPER: LevelDef = mitParkinseln(mitAnschluss({
  kameraWaende: [-1, 1].flatMap((v) => SAMT_Z.map((z) => ({ x: 112 + v * 84.6, z0: z - 4.4, z1: z + 4.4, oben: samtOben(v, z + 4.4) }))),
  id: 'oper',
  environment: 'oper',
  name: 'Opernplatz',
  size: { x: 224, z: 264 },
  boundaryHeight: 62,
  welt: { rect: { x0: 0, z0: 0, x1: 224, z1: 264 }, hoehe: 72, boden: 0 },
  inseln: OPER_HIMMEL.inseln,
  tore: OPER_HIMMEL.tore,
  spawn: { pos: xzy(112, 223, 0), facing: 'north' },
  spawnArea: { x0: 109, z0: 222, x1: 115, z1: 226 },
  primitives: [...primitives, ...OPER_HIMMEL.primitives],
  bahnen: [...bahnen, ...OPER_HIMMEL.bahnen],
  rails: [...rails, ...OPER_HIMMEL.rails],
  gaps: [...gaps, ...OPER_HIMMEL.gaps],
  goals,
  letters: (['S', 'K', 'A', 'T', 'E'] as const).map((letter, i) => ({
    letter,
    pos: xzy(112, [214, 175, 140, 96, 44][i], bodenOper([214, 175, 140, 96, 44][i]) + 1.3),
  })),
  launchers: [
    {
      id: 'O-Lift',
      name: 'Bühnenaufzug',
      kind: 'trampolin',
      rect: { x0: 149, z0: 5, x1: 162, z1: 13 },
      y: 5,
      to: xzy(176, 25, 30),
      apex: 36,
      ringe: 4,
    },
    ...SCHLEUDERN.oper,
  ],
  macguffin: null,
  npcs: [],
  decals: [],
  feeds: [],
}));
