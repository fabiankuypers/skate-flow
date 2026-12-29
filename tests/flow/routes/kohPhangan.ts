import type { Pop, Route } from '../route';
const TOR = { x: 86, z: 77, y: 0 };
/** Vom Tor auf die Bühne in der Platzmitte. */
const B: Pop = { x: 86, z: 72.5 };
const PIER: Pop[] = [{ x: 72.5, z: 42, grind: true }, { x: 56.6, z: 42 }, { x: 37.5, z: 42 }, { x: 12, z: 53, grind: true }, { x: 12, z: 67.4 }, { x: 24.6, z: 88 }, { x: 40.5, z: 88, grind: true }, { x: 56.4, z: 88 }];
const HEIM: Pop[] = [{ x: 148, z: 52.5, grind: true }, { x: 148, z: 67.4 }, { x: 133.5, z: 88 }, { x: 111, z: 88, transfer: true }];
const LADE: Pop[] = [{ x: 101.5, z: 42 }, { x: 117.5, z: 42 }, ...HEIM];

export const KOH_PHANGAN_ROUTES: readonly Route[] = [
  { name: 'Pierrunde', gate: TOR, way: [{ x: 86, z: 42, r: 10 }, { x: 12, z: 42, r: 10 }, { x: 12, z: 88, r: 10 }, { x: 86, z: 88, r: 10 }], pops: [B, ...PIER] },
  { name: 'Laderampenrunde', gate: TOR, way: [{ x: 86, z: 42, r: 10 }, { x: 148, z: 42, r: 10 }, { x: 148, z: 88, r: 10 }, { x: 86, z: 88, r: 10 }], pops: [B, ...LADE] },
  {
    name: 'Nachtmarkt und Fähranleger', vert: true, gate: TOR,
    way: [{ x: 86, z: 120 }, { x: 86, z: 20, r: 20 }, { x: 83.5, z: 2.5 }],
    pops: [{ x: 86, z: 107, grind: true }, { x: 86, z: 92.6 }, B, { x: 86, z: 41.5, grind: true }],
    more: [{ way: [{ x: 80, z: 8 }, { x: 80, z: 108, r: 20 }, { x: 81.3, z: 127.5 }], pops: [{ x: 80, z: 20.5, grind: true }, { x: 80, z: 35.4 }, { x: 80, z: 65.5, grind: true }, { x: 80, z: 80.4 }, { x: 80, z: 101 }] }],
  },
  { name: 'Uferrunde', gate: TOR, way: [{ x: 86, z: 12, r: 10 }, { x: 52, z: 12, r: 10 }, { x: 52, z: 88, r: 10 }, { x: 86, z: 88, r: 10 }], pops: [B, { x: 86, z: 41.5, grind: true }, { x: 52, z: 24.5, grind: true }, { x: 52, z: 53.5, grind: true }] },
  { name: 'Kistenrunde', gate: TOR, way: [{ x: 86, z: 12, r: 10 }, { x: 148, z: 12, r: 10 }, { x: 148, z: 88, r: 10 }, { x: 86, z: 88, r: 10 }], pops: [B, { x: 86, z: 41.5, grind: true }, { x: 96.5, z: 12, grind: true }, { x: 117.4, z: 12 }, { x: 148, z: 25.5 }, ...HEIM] },
  {
    name: 'Große Acht', gate: TOR,
    way: [{ x: 86, z: 42, r: 10 }, { x: 12, z: 42, r: 10 }, { x: 12, z: 88, r: 10 }, { x: 86.01, z: 88, r: 10 }, { x: 86.01, z: 42, r: 10 }, { x: 148, z: 42, r: 10 }, { x: 148, z: 88, r: 10 }, { x: 86, z: 88, r: 10 }],
    pops: [B, ...PIER, { ...B, again: true }, ...LADE],
  },
];
