import type { Pop, Route, Way } from '../route';
const [L1, L2, L3, L4] = [20, 68, 116, 164];
const loop = (a: number, b: number): Way[] => [{ x: b, z: 80, r: 10 }, { x: b, z: 26, r: 10 }, { x: a, z: 26, r: 10 }, { x: a, z: 80, r: 10 }];
const P1: Pop = { x: 30.5, z: 80, grind: true }, P1x: Pop = { x: 45.4, z: 80 };
const P2: Pop = { x: 80, z: 80, grind: true }, P2x: Pop = { x: 94.9, z: 80 };
const P3: Pop = { x: 126.5, z: 80, grind: true }, P3x: Pop = { x: 141.4, z: 80 };
const W1: Pop = { x: 152.5, z: 26, grind: true }, W1x: Pop = { x: 137.6, z: 26 };
const W2: Pop = { x: 108.5, z: 26, grind: true }, W2x: Pop = { x: 93.6, z: 26 };
const W3: Pop = { x: 56.5, z: 26, grind: true }, W3x: Pop = { x: 41.6, z: 26 };
/** Schnelle Fahrten nehmen die letzte Ecke auf dem Kurvengeländer. */
const KURVE: Pop[] = [{ x: 142.2, z: 80, grind: true }, { x: 164, z: 65 }];
const WEIT: Way = { x: L4!, z: 80, r: 14 };
const gate = (x: number) => ({ x, z: 80, y: 0 });

export const CANGGU_ROUTES: readonly Route[] = [
  { name: 'Strandrunde', way: loop(L1!, L2!), gate: gate(30), pops: [P1, P1x, { x: L2!, z: 57 }, W3, W3x, { x: L1!, z: 46 }] },
  { name: 'Clubrunde', way: loop(L2!, L3!), gate: gate(78), pops: [P2, P2x, { x: L3!, z: 65 }, W2, W2x, { x: L2!, z: 46 }] },
  { name: 'Reisfeldrunde', way: loop(L3!, L4!), gate: gate(126), pops: [P3, P3x, { x: L4!, z: 65 }, W1, W1x, { x: L3!, z: 54 }] },
  { name: 'Küstenfahrt', way: [WEIT, ...loop(L1!, L4!).slice(1)], gate: gate(30), pops: [P1, P1x, { x: 61, z: 80 }, P2, P2x, ...KURVE, W1, W1x, W2, W2x, { x: 62, z: 26 }, { x: L1!, z: 46 }] },
  {
    name: 'Welle und Garten', vert: true, gate: gate(32),
    way: [{ x: 178, z: 75 }, { x: 78, z: 75, r: 14 }, { x: L1!, z: 17, r: 10 }, { x: L1!, z: 80, r: 10 }, { x: 158, z: 80, r: 20 }, { x: 182, z: 77 }],
    pops: [{ x: 146.5, z: 75, grind: true }, { x: 131.6, z: 75 }, { x: 110.5, z: 75, grind: true }, { x: 96.6, z: 75 }, { x: 58, z: 55 }, { x: L1!, z: 46 }, { ...P1, x: 32.5 }, P1x, { x: 61, z: 80 }, P2, P2x, P3, P3x],
  },
  {
    name: 'Abkürzung', vert: true, gate: { x: 150, z: 26, y: 1.5 },
    way: [{ x: 6, z: 31 }, { x: 100, z: 31, r: 14 }, { x: 149, z: 80, r: 11 }, { x: L4!, z: 80, r: 10 }, { x: L4!, z: 26, r: 10 }, { x: 30, z: 26, r: 20 }, { x: 2, z: 29.5 }],
    pops: [{ x: 30.5, z: 31, grind: true }, { x: 45.4, z: 31 }, { x: 70.5, z: 31, grind: true }, { x: 83.4, z: 31 }, { x: 123, z: 54 }, { x: L4!, z: 65 }, { ...W1, x: 148.9 }, W1x, W2, W2x, { x: 76, z: 26 }, W3, W3x],
  },
  {
    name: 'Dachweg', gate: gate(30),
    way: [WEIT, { x: L4!, z: 26, r: 10 }, { x: 146, z: 26, r: 12 }, { x: 134, z: 11, r: 12 }, { x: L1!, z: 11, r: 10 }, { x: L1!, z: 80, r: 10 }],
    pops: [P1, P1x, { x: 61, z: 80 }, P2, P2x, ...KURVE, { x: 125, z: 11 }, { x: 107, z: 11 }, { x: 91.5, z: 11, grind: true }, { x: 69.6, z: 11 }, { x: 51, z: 11 }, { x: L1!, z: 46 }],
  },
];
