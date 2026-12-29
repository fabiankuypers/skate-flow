import type { Route } from '../route';
import { stock } from '../../../src/levels/kronenturm';
export const TURMRUNDEN: (Route & { hoehe: number })[] = [51, 199, 305].map((z, i) => {
  const s = z - 32;
  return {
    name: ['Dachgarten', 'Feierabend', 'Empfang'][i],
    hoehe: stock(z),
    way: [
      { x: 80, z },
      { x: 122, z, r: 14 },
      { x: 122, z: s, r: 14 },
      { x: 46, z: s, r: 14 },
      { x: 46, z, r: 14 },
    ],
    pops: [
      { x: 95, z },
      { x: 81, z: s },
    ],
  };
});
