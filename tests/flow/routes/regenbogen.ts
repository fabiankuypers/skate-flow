import { R_KURVEN as K } from '../../../src/levels/regenbogen';
import type { RailDef } from '../../../src/levels/types';
import type { Route, Way } from '../route';
/** Der Weg folgt den gebogenen Geländern genau. */
const auf = (r: RailDef): Way[] => r.points.filter((_, i) => i % 2 === 0 || i === r.points.length - 1).map((p) => ({ x: p.x, z: p.z }));

/** Alle Tore liegen auf dem Passkreuz (z = 72), nebeneinander in Fahrtrichtung Süden. */
export const REGENBOGEN_ROUTES: readonly Route[] = [
  {
    name: 'Doppelrolle', vert: true, gate: { x: 79.6, z: 72, y: 0 },
    way: [{ x: 79.6, z: 32 }, ...auf(K.einzug), { x: 79.6, z: 72 }, ...auf(K.sued), { x: 82.6, z: 115 }],
    pops: [{ x: 79.6, z: 43.4, grind: true }, { x: 79.5, z: 57 }, { x: 79.85, z: 78.4, grind: true }, { x: 80, z: 88.2 }],
    more: [{ way: [{ x: 87.6, z: 112 }, ...auf(K.klammer1), { x: 83.8, z: 72 }, ...auf(K.klammer2), { x: 80.6, z: 29 }], pops: [{ x: 85.8, z: 100.4, grind: true }, { x: 84.33, z: 88.1 }, { x: 83.6, z: 68.4, grind: true }, { x: 82.82, z: 57.4 }] }],
  },
  {
    name: 'Um den Farbtopf', vert: true, gate: { x: 73, z: 72, y: 0 },
    way: [{ x: 12, z: 70 }, ...auf(K.deckel), { x: 73, z: 66 }, ...auf(K.magenta), ...auf(K.rot).slice(1), { x: 9, z: 78 }],
    pops: [{ x: 27.4, z: 61.6, grind: true }, { x: 72.6, z: 57 }, { x: 73, z: 77.4, grind: true }, { x: 35.4, z: 89.6 }],
  },
  {
    name: 'Faltenschlag', vert: true, gate: { x: 88, z: 72, y: 0 },
    way: [{ x: 148, z: 55 }, { x: 101, z: 55.4 }, ...auf(K.auslauf).slice(1), { x: 88, z: 72, r: 20 }, ...auf(K.blau), { x: 148, z: 66 }],
    pops: [{ x: 114, z: 55.3, transfer: true }, { x: 87.9, z: 77.4, grind: true }, { x: 128.3, z: 85.2 }],
  },
];
