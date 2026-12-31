import { mitAnschluss } from './anschluss';
import { mitParkinseln } from './parkinseln';
import { xzy } from "../core/math";
import type { LevelDef, RailDef, Primitive, LauncherDef } from "./types";
import type { GoalDef } from "../data/goals";
import { HIMMEL_BAHNEN, HIMMEL_FELDER, HIMMEL_GAPS, HIMMEL_KOERPER, HIMMEL_RAILS, INSELN, TORE } from "./kronenhimmel";
import { seile } from "./weit/basis";

// Die beiden geneigten Glasdächer schließen bündig an die Terrassen an.
export const profil = [
  [0, 36],
  [64, 36],
  [144, 12],
  [208, 12],
  [248, 0],
  [320, 0],
];
export const stock = (z: number) =>
  Math.min(24, Math.max(0, (144 - z) * 0.3)) +
  Math.min(12, Math.max(0, (248 - z) * 0.3));
const primitives: Primitive[] = [];
for (const [i, [z, y]] of profil.slice(0, -1).entries()) {
  if (y === profil[i + 1][1])
    primitives.push({
      kind: "ground",
      material: "asphalt",
      id: "T-Etage" + i,
      y,
      rect: { x0: 0, x1: 168, z0: z, z1: profil[i + 1][0] },
    });
}
const bahnen = [64, 208].map((z, i) => ({
  id: "T-Glas" + i,
  profile: [z, i ? 248 : 144].map((v) => [
    xzy(0, v, stock(v)),
    xzy(168, v, stock(v)),
  ]),
}));
const rails: RailDef[] = [];
const punkt = (x: number, z: number, h = 0.55) => xzy(x, z, stock(z) + h);
function rand(
  id: string,
  points: RailDef["points"],
  strom = false,
  name = "Messingbrüstung",
) {
  const hang = stock(points[0].z) !== stock(points.at(-1)!.z);
  rails.push({
    id: "T-" + id,
    kind: "rail",
    name,
    tags: ["offen"],
    points,
    ...(strom && hang ? { strom: 24 } : {}),
  });
}
// Drei ineinandergreifende Umläufe. Auf den Außenkanten geht es mit dem
// Gegengewicht nach oben. Am Bogen trennen sich die drei parallelen Linien.
function runde(
  id: string,
  x: number,
  z: number,
  u: number,
  v: number,
  r: number,
  h: number,
) {
  let i = 0;
  const set = (p: RailDef["points"]) =>
    rand(id + i++, p, h > 0.4, "Panoramaleiste");
  function seite(x0: number, a: number, b: number) {
    const zs = [
      a,
      ...profil.map((p) => p[0]).filter((t) => t > a + 4 && t < b - 4),
      b,
    ];
    for (let j = 1; j < zs.length; j++)
      set([punkt(x0, zs[j], h), punkt(x0, zs[j - 1], h)]);
  }
  const ecke = (cx: number, cz: number, a: number) =>
    set(
      Array.from({ length: 13 }, (_, j) => {
        const w = ((a + j / 12) * Math.PI) / 2;
        return punkt(cx + r * Math.cos(w), cz + r * Math.sin(w), h);
      }),
    );
  const quer = (a: number) => {
    for (let j = 0; j < 3; j++)
      set([
        punkt(x + r + (j * (u - x - 2 * r)) / 3, a, h),
        punkt(x + r + ((j + 1) * (u - x - 2 * r)) / 3, a, h),
      ]);
  };
  quer(z);
  ecke(u - r, z + r, 3);
  seite(u, z + r, v - r);
  ecke(u - r, v - r, 0);
  quer(v);
  ecke(x + r, v - r, 1);
  seite(x, z + r, v - r);
  ecke(x + r, z + r, 2);
}
runde("A", 4, 4, 164, 316, 12, 0.57);
runde("B", 7.4, 7.4, 160.6, 312.6, 8.6, 0.52);
runde("C", 10.8, 10.8, 157.2, 309.2, 5.2, 0.14);
runde("D", 14, 151, 154, 201, 9, 0.12);
runde("E", 14, 14, 154, 56, 9, 0.12);
for (const [j, x] of [19, 22.4, 145.6, 149].entries()) {
  for (const [i, [a, b]] of [
    [22, 61],
    [68, 141],
    [148, 205],
    [212, 245],
    [252, 300],
  ].entries()) {
    rand("G" + j + i, [punkt(x, b), punkt(x, a)], true, "Gegengewicht");
  }
}
// Zwei Treppen aus je drei versetzten Schienen gehen durchs Atrium. Die
// mittlere ist bodenbündig und wechselt auf dem Glas die Seite.
for (const d of [-1, 1])
  for (const j of [-1, 0, 1]) {
    const xs = [37, 36, 33, 40, 41, 38];
    const zs = [15, 64, 144, 208, 248, 270];
    for (let i = 0; i < 5; i++) {
      const a = 84 + d * (xs[i] + j * 3.48),
        b = 84 + d * (xs[i + 1] + j * 3.48),
        h = i === 4 || j === 0 ? 0.12 : 0.29;
      const punkte = Array.from({ length: 11 }, (_, n) => {
        const t = n / 10,
          z = zs[i] + (zs[i + 1] - zs[i]) * t;
        return punkt(a + (b - a) * t * t * (3 - 2 * t), z, h);
      });
      rand(
        "F" + d + "_" + j + "_" + i,
        punkte.reverse(),
        j === 0,
        "Panoramaleiste",
      );
    }
  }
export const inseln = [24, 51, 117, 144].flatMap((x) =>
  (x === 51 || x === 117 ? [261] : [30, 177, 261]).map((z) => ({
    x: x + (x < 84 ? 7 : -7),
    z,
  })),
);
for (const [i, { x, z }] of inseln.entries()) {
  const y = stock(z);
  primitives.push({
    kind: "box",
    id: "T-Insel" + i,
    rect: { x0: x - 6, x1: x + 6, z0: z - 1.6, z1: z + 1.6 },
    height: 0.7,
    y0: y,
  });
  rand(
    "I" + i,
    [punkt(x - 6, z + 1.55, 0.76), punkt(x + 6, z + 1.55, 0.76)],
    false,
    "Sitzkante",
  );
}
for (const x of [25, 142]) {
  for (const z of [34, 182, 274]) {
    primitives.push({
      kind: "box",
      id: "T-Wand" + x + z,
      rect: { x0: x - 0.45, x1: x + 0.45, z0: z, z1: z + 16 },
      height: 4.7,
      y0: stock(z),
    });
  }
  for (const z of [42, 188, 298]) {
    const a = x < 84 ? x + 5 : x - 15;
    primitives.push({
      kind: "bank",
      id: "T-Rampe" + x + z,
      rect: { x0: a, x1: a + 10, z0: z, z1: z + 6 },
      yLow: stock(z),
      yHigh: stock(z) + 1.75,
      downhill: x < 84 ? "west" : "east",
    });
  }
}
// Die freie Mitte bei x=84 hält die Drehtür und die Abfahrt offen.
// Flache Auffahrten auf beiden Seiten verbinden die Bauten mit den Außenlinien.
function podest(
  id: string,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  h: number,
  rampe: number,
) {
  const y0 = stock(z0);
  primitives.push({
    kind: "box",
    id: "T-" + id,
    rect: { x0, x1, z0, z1 },
    y0,
    height: h,
  });
  for (const west of [true, false]) {
    const x = west ? x0 - rampe : x1;
    primitives.push({
      kind: "bank",
      id: "T-" + id + (west ? "W" : "O"),
      rect: { x0: x, x1: x + rampe, z0, z1 },
      yLow: y0,
      yHigh: y0 + h,
      downhill: west ? "west" : "east",
    });
  }
  for (const [j, z] of [z0 + 0.07, z1 - 0.07].entries()) {
    rand(id + j, [
      punkt(x0 - rampe, z, 0.12),
      punkt(x0, z, h + 0.12),
      punkt(x1, z, h + 0.12),
      punkt(x1 + rampe, z, 0.12),
    ]);
  }
}
podest("Heli", 98, 111, 29, 42, 1.35, 4);
podest("Pult1", 56, 73, 169, 171, 0.74, 2.4);
podest("Pult2", 56, 73, 181, 183, 0.74, 2.4);
podest("Rat", 96, 110, 172, 177, 1.06, 3.5);
podest("Redner", 99, 110, 184, 189, 1.34, 4);
podest("Empfang", 56, 70, 284, 290, 0.99, 3);
podest("Freitreppe", 104, 115, 279, 284, 1.55, 4);
primitives.push({
  kind: "stairs",
  id: "T-Stufen",
  rect: { x0: 104, x1: 115, z0: 284, z1: 291 },
  topY: 1.55,
  drop: 1.55,
  steps: 9,
  down: "south",
});
for (const x of [104.2, 109.5, 114.8])
  rand("Stufen" + x, [
    punkt(x, 278, 2.2),
    punkt(x, 284, 2.2),
    punkt(x, 291, 0.65),
    punkt(x, 295, 0.65),
  ]);
// Offener Skatepool mit zwei gegeneinander gerichteten Flanken.
for (const links of [true, false]) {
  const x = links ? 56 : 68;
  primitives.push({
    kind: "bank",
    id: links ? "T-PoolW" : "T-PoolO",
    rect: { x0: x, x1: x + 5, z0: 27, z1: 43 },
    yLow: 36,
    yHigh: 37.85,
    downhill: links ? "east" : "west",
  });
  const a = links ? 56.05 : 72.95;
  rand(links ? "PoolW" : "PoolO", [
    punkt(a, 23, 0.12),
    punkt(a, 27, 1.97),
    punkt(a, 43, 1.97),
    punkt(a, 47, 0.12),
  ]);
}
const gaps = rails
  .filter(
    (r) =>
      Math.hypot(
        r.points[0].x - r.points.at(-1)!.x,
        r.points[0].z - r.points.at(-1)!.z,
      ) > 22,
  )
  .slice(0, 16)
  .map((r, i) => ({
    id: "T-Gap" + i,
    name: "Höhenflug " + (i + 1),
    base: 650,
    rule: { kind: "grindDistance" as const, rails: [r.id], minM: 14 },
  }));
const goals: GoalDef[] = [];
function ziel(name: string, condition: GoalDef["condition"]) {
  const index = goals.length + 1;
  goals.push({
    name,
    levelId: "kronenturm",
    id: "T-Z" + index,
    index,
    condition,
  });
}
ziel("Hol 25.000 Punkte in einem Lauf.", { kind: "runScore", points: 25000 });
ziel("Sammle S-K-A-T-E.", { kind: "letters" });
ziel("Lande eine Kombo mit 20.000 Punkten.", {
  kind: "comboScore",
  points: 20000,
});
ziel("Hol 150.000 Punkte in einem Lauf.", { kind: "runScore", points: 150000 });
ziel("Lande zwölf verschiedene Gaps in einem Lauf.", {
  kind: "differentGaps",
  count: 12,
});
for (const g of gaps.slice(0, 10))
  ziel("Grinde vierzehn Meter auf der Strecke " + g.name + ".", {
    kind: "gapsInCombo",
    gapIds: [g.id],
  });
function wurf(
  id: string,
  name: string,
  x: number,
  z: number,
  u: number,
  v: number,
  apex: number,
  kind: LauncherDef["kind"],
): LauncherDef {
  return {
    id: "T-" + id,
    name,
    kind,
    rect: { x0: x - 2.5, x1: x + 2.5, z0: z - 2.5, z1: z + 2.5 },
    y: stock(z),
    to: punkt(u, v, 0),
    apex,
    ringe: 7,
  };
}
export const KRONENTURM: LevelDef = mitParkinseln(mitAnschluss({
  id: "kronenturm",
  environment: "kronenturm",
  name: "Kronenturm",
  size: { x: 168, z: 320 },
  boundaryHeight: 130,
  welt: { rect: { x0: 0, z0: 0, x1: 168, z1: 320 }, hoehe: 130, boden: 0 },
  inseln: Object.values(INSELN),
  tore: TORE,
  spawn: { pos: punkt(84, 304, 0), facing: "north" },
  spawnArea: { x0: 81, x1: 87, z0: 302, z1: 306 },
  primitives: [...primitives, ...HIMMEL_KOERPER, ...seile(...HIMMEL_RAILS)],
  bahnen: [...bahnen, ...HIMMEL_BAHNEN],
  rails: [...rails, ...HIMMEL_RAILS],
  gaps: [...gaps, ...HIMMEL_GAPS],
  goals,
  letters: (["S", "K", "A", "T", "E"] as const).map((letter, i) => ({
    letter,
    pos: punkt(84, [30, 76, 151, 212, 267][i], 1.3),
  })),
  launchers: [
    wurf("Wirbel", "Drehtür", 84, 280, 84, 174, 46, "rampe"),
    wurf("Express", "Expresslift", 43, 162, 52, 29, 64, "trampolin"),
    wurf("Druck", "Druckluft", 125, 57, 115, 192, 69, "geysir"),
    wurf("Gondel", "Fenstergondel", 125, 288, 133, 122, 62, "trampolin"),
    ...HIMMEL_FELDER,
  ],
  macguffin: null,
  npcs: [],
  decals: [],
  feeds: [],
}));
