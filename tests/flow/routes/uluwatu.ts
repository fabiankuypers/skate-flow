import type { Pop, Route, Way } from '../route';
const TOR = { x: 28, z: 16, y: 9 };
const ecke = (x: number, z: number): Way => ({ x, z, r: 10 });
/** Im Osten kommt man schneller an: größerer Bogen. */
const weit = (x: number, z: number): Way => ({ x, z, r: 12 });
/** Oben auf der Klippe nach Osten. */
const K1: Pop = { x: 31.5, z: 16, grind: true };
const KLIPPE: Pop[] = [K1, { x: 46.4, z: 16 }, { x: 69.5, z: 16, grind: true }];
/** Geländerpaare auf Café und Restaurant, in beide Richtungen. */
const nachWesten = (z: number, a: number, b: number): Pop[] => [{ x: 91.3, z, grind: true }, { x: 77.6, z }, { x: b + 4.5, z, grind: true }, { x: a + 0.6, z }];
const nachOsten = (z: number, a: number, b: number): Pop[] => [{ x: a - 4.5, z, grind: true }, { x: b - 0.6, z }, { x: 73.2, z, grind: true }];
const cafeW = nachWesten(62, 46, 55.5), cafeO = nachOsten(62, 46, 55.5), restW = nachWesten(108, 46, 55.5), restO = nachOsten(108, 46, 55.5);
/** Sprung hinunter über Kante i, Aufstieg über zwei Stufen zur Terrasse i. */
const runter = (x: number, i: number): Pop => ({ x, z: 36.5 + 46 * i });
const rauf = (i: number): Pop[] => [{ x: 16, z: 50.6 + 46 * i }, { x: 16, z: 36.1 + 46 * i }];
const SPINE: Pop = { x: 45, z: 154, transfer: true };
const S1: Pop[] = [{ x: 87, z: 154, grind: true }, { x: 72.6, z: 154 }];

export const ULUWATU_ROUTES: readonly Route[] = [
  { name: 'Klippenrunde', gate: TOR, way: [weit(104, 16), weit(104, 62), ecke(16, 62), ecke(16, 16)], pops: [...KLIPPE, runter(104, 0), ...cafeW, ...rauf(0)] },
  { name: 'Caférunde', gate: { x: 28, z: 62, y: 6 }, way: [weit(104, 62), weit(104, 108), ecke(16, 108), ecke(16, 62)], pops: [...cafeO, runter(104, 1), ...restW, ...rauf(1)] },
  { name: 'Strandrunde', gate: { x: 28, z: 108, y: 3 }, way: [weit(104, 108), weit(104, 154), ecke(16, 154), ecke(16, 108)], pops: [...restO, runter(104, 2), ...S1, SPINE, ...rauf(2)] },
  {
    name: 'Der ganze Abstieg', gate: TOR,
    way: [weit(104, 16), weit(104, 62), ecke(30, 62), ecke(30, 108), weit(104, 108), weit(104, 154), ecke(16, 154), ecke(16, 16)],
    pops: [...KLIPPE, runter(104, 0), ...cafeW.slice(0, 3), runter(30, 1), ...restO, runter(104, 2), ...S1, SPINE, ...rauf(2), ...rauf(1), ...rauf(0)],
  },
  { name: 'Felsrinne', gate: TOR, way: [ecke(66, 16), ecke(66, 154), ecke(16, 154), ecke(16, 16)], pops: [K1, runter(66, 0), runter(66, 1), runter(66, 2), SPINE, ...rauf(2), ...rauf(1), ...rauf(0)] },
  {
    name: 'Klippenwelle', vert: true, gate: { x: 28, z: 16, y: 9 },
    way: [{ x: 110, z: 24 }, ecke(66, 24), ecke(66, 154), ecke(16, 154), ecke(16, 16), { x: 92, z: 16, r: 20 }, { x: 117, z: 18.6 }],
    pops: [{ x: 94, z: 24 }, runter(66, 0), runter(66, 1), runter(66, 2), SPINE, ...rauf(2), ...rauf(1), ...rauf(0), ...KLIPPE],
  },
];
