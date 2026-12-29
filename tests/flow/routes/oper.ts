import type { Route } from '../route';
export const OPERN_RUNDEN: Route[] = [
  ['Premiere', 234, 140],
  ['Bühnenausgang', 247, 29],
  ['Orchester', 228, 94],
].map(([name, a, b]) => {
  const z = Number(a),
    s = Number(b);
  return {
    name: String(name),
    way: [
      { x: 85, z },
      { x: 167, z, r: 18 },
      { x: 167, z: s, r: 18 },
      { x: 55, z: s, r: 18 },
      { x: 55, z, r: 18 },
    ],
    pops: [
      { x: 99, z },
      { x: 133, z },
      { x: 138, z: s },
      { x: 86, z: s },
    ],
  };
});

export const AUSSEN: Route[] = [{
  name: 'Einmal um den Saal', gerade: true,
  way: [{ x: 60, z: 259 }, { x: 10, z: 259, r: 5 }, { x: 10, z: 5, r: 5 }, { x: 214, z: 5, r: 5 }, { x: 214, z: 259, r: 5 }],
  pops: [
    { x: 52, z: 259, grind: true },
    ...[215, 162, 109, 58].map((z) => ({ x: 10, z, grind: true })),
    ...[57, 107, 157].map((x) => ({ x, z: 5, grind: true })),
    ...[51, 102, 155, 208].map((z) => ({ x: 214, z, grind: true })),
    ...[165, 115].map((x) => ({ x, z: 259, grind: true })),
  ],
}];
