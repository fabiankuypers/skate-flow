/** src/look/themes/sriThanu.ts: Sri Thanu zur goldenen Stunde. Tiefe warme Sonne über einer stillen türkisen Bucht, heller Sand, Palmdächer. */

import { lebenSriThanu } from '../weit/sriThanuLeben';
import { dressSriThanuWeit } from '../weit/sriThanu';
import { dressSriThanu } from './sriThanuDress';
import { tropenTheme } from './tropen';

export const SRI_THANU_THEME = tropenTheme({
  id: 'sriThanu',
  zeit: 'abend', nachtlicht: 1.15, nachthimmel: 0.82, eckenTag: 1.15, nachtmond: 0.7,
  sun: { azimuthDeg: 256, elevationDeg: 16, color: '#ffd2a0', intensity: 5.2 },
  nachtzonen: [[80, 44, 114, 76, 0.55]],
  sky: { foto: 'abend', hell: 0.45, sea: { deep: '#1286a0', shallow: '#52cfbf', horizon: 0.6 }, zenith: '#3474b8', mid: '#8fb2d2', horizon: '#f2c994', sunGlow: '#ffb966', haze: 0.18, clouds: 0.55, cumulus: 0.4, light: 0.627 },
  fogDensity: 0.0021, bodenDunst: 0.4,
  bild: { tag: 1.1, rein: 1.5, satt: 1.13, kontrast: 1.12, schatten: '#cfdfff' },
  heights: [-3.2, 42],
  schatten: [-128, -44, 250, 166, 54],
  surfaces: {
    sand: { tint: '#d8c4a0' },
    limestone: { tint: '#bab0a2', sockel: [0, 1.3, 0.6, '#49523b'] },
    concFloor: { tint: '#c4bdaf', nass: 0.4 },
    concSlope: { tint: '#d0c6b4', streaks: 0.9, macro: 0.24, adern: [0.6, '#5e543f', 0.94] },
    coralConc: { tint: '#ccc2af' },
    grass: { tint: '#6f7a47' },
    teakDeck: { nass: 0.05, tint: '#bd9c74', contrast: 0.82, normal: 0.9, tiefe: 0.006, macro: 0.4, wear: 0.4 },
    paras: { tint: '#bdb29f', nass: 0.4 },
    thatch: { contrast: 0.9 },
  },
  level: {
    plazaTile: { wall: 'limestone', surface: 'grass' },
    marble: { wall: 'limestone', surface: 'sand' },
    roofTar: { wall: 'teakDeck', surface: 'teakDeck' },
    woodPanel: { wall: 'teakDeck', surface: 'teakDeck' },
  },
  dress: dressSriThanu,
  weit: dressSriThanuWeit,
  leben: lebenSriThanu,
});
