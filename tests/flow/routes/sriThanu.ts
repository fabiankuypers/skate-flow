import { promenade, S_KURVEN } from '../../../src/levels/sriThanu';
import type { RailDef } from '../../../src/levels/types';
import type { Route, Way } from '../route';
/** Der Weg folgt den gebogenen Geländern genau. */
const auf = (r: RailDef): Way[] => r.points.filter((_, i) => i % 2 === 0 || i === r.points.length - 1).map((p) => ({ x: p.x, z: p.z }));
/** Ein Stück der Promenade von z = a bis b. */
const strand = (a: number, b: number): Way[] => Array.from({ length: Math.round(Math.abs(b - a)) + 1 }, (_, i) => a + i * Math.sign(b - a)).map((z) => ({ x: promenade(z), z }));

/** Alle Tore liegen auf dem Dorfplatz (z = 60), nebeneinander in Fahrtrichtung Süden. */
export const SRI_THANU_ROUTES: readonly Route[] = [
  {
    name: 'Promenadenrunde', vert: true, gate: { x: 66.4, z: 60, y: 0 },
    way: [{ x: 37.6, z: 5 }, { x: 38.6, z: 14, r: 20 }, ...auf(S_KURVEN.cafe), { x: 66.4, z: 57, r: 20 }, { x: 67.1, z: 66, r: 20 }, ...auf(S_KURVEN.kehre), ...strand(62, 18), { x: 36, z: 2.5 }],
    pops: [{ x: 40.2, z: 19, grind: true }, { x: 61.2, z: 45.6 }, { x: 67.05, z: 67.5, grind: true }, { x: 37.9, z: 73.4, grind: true }],
  },
  {
    name: 'Eisbeckenrunde', vert: true, gate: { x: 68.5, z: 60, y: 0 },
    way: [{ x: 129, z: 58 }, { x: 114, z: 55.8, r: 20 }, ...auf(S_KURVEN.shala), { x: 68.5, z: 74.4, r: 13 }, ...auf(S_KURVEN.becken), { x: 120, z: 64.6, r: 20 }, { x: 131.5, z: 61 }],
    pops: [{ x: 109.4, z: 53.8, grind: true }, { x: 82.5, z: 74.45, grind: true }, { x: 109, z: 70 }],
  },
  {
    name: 'Längsachse', vert: true, gate: { x: 73.6, z: 60, y: 0 },
    way: [{ x: 74, z: 21 }, ...auf(S_KURVEN.platz), { x: 73.4, z: 50 }, { x: 73.5, z: 62 }, ...auf(S_KURVEN.smoothie), { x: 76.3, z: 117 }],
    pops: [{ x: 73.5, z: 27.4, grind: true }, { x: 73.1, z: 42.6 }, { x: 73.2, z: 73.6, grind: true }, { x: 73.5, z: 89.4 }],
    more: [{ way: [{ x: 77.3, z: 115 }, { x: 77, z: 104, r: 20 }, ...auf(S_KURVEN.matten), ...auf(S_KURVEN.schatten), { x: 76.4, z: 38, r: 20 }, { x: 75.6, z: 19 }], pops: [{ x: 77, z: 100.5, grind: true }, { x: 77.65, z: 84.5, grind: true }, { x: 76.2, z: 53.6 }] }],
  },
];
