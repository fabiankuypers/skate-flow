import type { Route } from '../route';

export const AUSSEN: Route[] = [{
  name: 'Kamerafahrt übers Viertel',
  gate: { x: -7, z: -25, y: 16 },
  way: [
    { x: -7, z: -25 }, { x: 68, z: -25, r: 3 }, { x: 70, z: 20 }, { x: 75, z: 50 },
    { x: 83, z: 84 }, { x: 94, z: 120, r: 10 }, { x: -24, z: 120, r: 7 },
    { x: -28, z: 92 }, { x: -28, z: 53 }, { x: -31, z: 28 }, { x: -31, z: -25, r: 10 },
  ],
  pops: [{ x: -2, z: -25, grind: true }, { x: 28.5, z: -25, grind: true }],
}];
