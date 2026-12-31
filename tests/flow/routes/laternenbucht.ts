import { V_KURVEN as V } from '../../../src/levels/laternenbucht';
import type { RailDef } from '../../../src/levels/types';
import type { Route, Way } from '../route';
const auf = (r: RailDef): Way[] => r.points.filter((_, i) => i % 2 === 0 || i === r.points.length - 1).map((p) => ({ x: p.x, z: p.z }));

/** Alle drei Runden laufen über den Laternenplatz am Westende der Holzbrücke. */
export const LATERNENBUCHT_ROUTES: readonly Route[] = [
  {
    name: 'Altstadtrunde', gerade: true, gate: { x: 52, z: 64, y: 0 },
    way: [...auf(V.platzbogen), ...auf(V.ufer), ...auf(V.uferbogen), ...auf(V.markt), ...auf(V.kai), ...auf(V.nordkehre)],
    pops: [{ x: 52, z: 48.6 }, { x: 52, z: 71.4, grind: true }, { x: 52, z: 87.5, grind: true }, { x: 42.5, z: 105, grind: true }, { x: 14, z: 92.5, grind: true }, { x: 14, z: 57.5, grind: true }, { x: 29, z: 34.2, grind: true }],
  },
  {
    name: 'Kanalrunde', gate: { x: 44, z: 78, y: 0 },
    way: [{ x: 44, z: 63, r: 9 }, ...auf(V.drache), { x: 44, z: 90, r: 9 }],
    pops: [{ x: 60, z: 63, grind: true }, { x: 80.6, z: 63, grind: true }, { x: 82.2, z: 90 }],
  },
  {
    name: 'Reisrunde', gerade: true, gate: { x: 46, z: 57, y: 0 },
    way: [{ x: 46, z: 69, r: 9 }, ...auf(V.gasse), ...auf(V.torbogen), ...auf(V.nord), { x: 128, z: 18, r: 9 }, ...auf(V.rinne), ...auf(V.brueckeS)],
    pops: [{ x: 46, z: 54.2, grind: true }, { x: 46, z: 40.5, grind: true }, { x: 57.5, z: 18, grind: true }, { x: 128, z: 27.2 }, { x: 128, z: 44.4 }, { x: 128, z: 60.4, grind: true }, { x: 90, z: 69.05, grind: true }],
  },
];
