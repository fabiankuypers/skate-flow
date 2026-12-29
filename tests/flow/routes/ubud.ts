import type { Pop, Route, Way } from '../route';
const TOR = { x: 80, z: 23, y: 0 };
const m = <T extends { readonly x: number }>(p: T): T => ({ ...p, x: 160 - p.x });
/** Tal nach Süden: Geländer, unter der Brücke durch, über den Bach, Geländer in die Kurve. */
const TAL: Pop[] = [{ x: 80, z: 25.5, grind: true }, { x: 80, z: 40.4 }, { x: 80, z: 64 }, { x: 80, z: 79.5, grind: true }];
/** Westhang in drei Stufen hinauf. */
const AUF: Pop[] = [{ x: 56.5, z: 112 }, { x: 26, z: 98.4 }, { x: 26, z: 84.4 }];
/** Und in zwei Sprüngen hinunter. */
const AB: Pop[] = [{ x: 26, z: 37.6 }, { x: 50.4, z: 12 }];
const HANG: Pop[] = [{ x: 26, z: 70.5, grind: true }, { x: 26, z: 55.4 }];
const TAL_S: Way = { x: 80, z: 112, r: 10 }, TAL_N: Way = { x: 80, z: 12, r: 10 };
/** Brücke nach Osten auf der Südkante; nach Westen gespiegelt auf der Nordkante (z=52,6). */
const bruecke = (z: number): Pop[] => [{ x: 50, z, grind: true }, { x: 76.3, z, grind: true }, { x: 104, z }];

export const UBUD_ROUTES: readonly Route[] = [
  { name: 'Westhang', gate: TOR, way: [TAL_S, { x: 26, z: 112, r: 10 }, { x: 26, z: 12, r: 10 }, TAL_N], pops: [...TAL, ...AUF, ...HANG, ...AB] },
  { name: 'Osthang', gate: TOR, way: [TAL_S, { x: 134, z: 112, r: 10 }, { x: 134, z: 12, r: 10 }, TAL_N], pops: [...TAL, ...[...AUF, ...HANG, ...AB].map(m)] },
  { name: 'Die Acht nach Osten', gate: TOR, way: [TAL_S, { x: 26, z: 112, r: 10 }, { x: 26, z: 59.4, r: 10 }, { x: 134, z: 59.4, r: 10 }, { x: 134, z: 12, r: 10 }, TAL_N], pops: [...TAL, ...AUF, ...bruecke(59.4), ...AB.map(m)] },
  { name: 'Die Acht nach Westen', gate: TOR, way: [TAL_S, { x: 134, z: 112, r: 10 }, { x: 134, z: 52.6, r: 10 }, { x: 26, z: 52.6, r: 10 }, { x: 26, z: 12, r: 10 }, TAL_N], pops: [...TAL, ...AUF.map(m), ...bruecke(52.6).map(m), ...AB] },
  { name: 'Flussrunde', gate: { x: 80, z: 40, y: 0 }, way: [{ x: 80, z: 98, r: 10 }, { x: 58, z: 98, r: 10 }, { x: 58, z: 26, r: 10 }, { x: 80, z: 26, r: 10 }], pops: [{ x: 80, z: 64 }, { x: 58, z: 85, grind: true }, { x: 58, z: 72.8 }, { x: 58, z: 52, grind: true }] },
  {
    name: 'Brückenpendel', vert: true, gate: { x: 22, z: 59.4, y: 4 },
    way: [{ x: 10, z: 59.4 }, { x: 136, z: 59.4, r: 20 }, { x: 157, z: 57.4 }],
    pops: [{ x: 27, z: 59.4 }, ...bruecke(59.4), { x: 127, z: 59.4 }],
    more: [{ way: [{ x: 150, z: 52.6 }, { x: 24, z: 52.6, r: 20 }, { x: 3, z: 54.6 }], pops: [{ x: 133, z: 52.6 }, ...bruecke(52.6).map(m), { x: 33, z: 52.6 }] }],
  },
];
