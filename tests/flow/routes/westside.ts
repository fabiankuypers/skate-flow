import type { Route } from '../route';
export const WEST_ROUTES: Route[] = [
  ['Taxistand', 16, 152],
  ['Nachtbus', 16, 84],
  ['Schichtende', 84, 152],
].map(([name, a, b]) => {
  const z = Number(a),
    s = Number(b);
  return {
    name: String(name),
    way: [
      { x: 48, z },
      { x: 151, z, r: 16 },
      { x: 151, z: s, r: 16 },
      { x: 17, z: s, r: 16 },
      { x: 17, z, r: 16 },
    ],
    pops: [
      { x: 78, z },
      { x: 116, z },
      { x: 92, z: s },
      { x: 51, z: s },
    ],
  };
});

export const AUSSEN: Route[] = [{
  name: 'Vier Hofkurven',
  way: [{ x: 53, z: 11 }, { x: 157, z: 11, r: 15 }, { x: 157, z: 157, r: 15 }, { x: 11, z: 157, r: 15 }, { x: 11, z: 11, r: 14 }],
  pops: [
    { x: 62, z: 11, grind: true }, { x: 80, z: 11, grind: true }, { x: 110, z: 11, grind: true },
    ...[50, 80, 110].map((z) => ({ x: 157, z, grind: true })),
    ...[117, 87, 57].map((x) => ({ x, z: 157, grind: true })),
    ...[117, 87, 57].map((z) => ({ x: 11, z, grind: true })),
  ],
}];
