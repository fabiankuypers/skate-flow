/** src/look/themes/sriThanu.ts: Sri Thanu zur goldenen Stunde. Tiefe warme Sonne über einer stillen türkisen Bucht, heller Sand, Palmdächer. */

import { lebenSriThanu } from '../weit/sriThanuLeben';
import { dressSriThanuWeit } from '../weit/sriThanu';
import { dressSriThanu } from './sriThanuDress';
import { tropenTheme } from './tropen';

export const SRI_THANU_THEME = tropenTheme({
  id: 'sriThanu',
  zeit: 'abend',
  sun: { azimuthDeg: 256, elevationDeg: 16, color: '#ffc27c', intensity: 5.0 },
  sky: { sea: { deep: '#1286a0', shallow: '#52cfbf', horizon: 0.6 }, zenith: '#3f7fc0', mid: '#a9bed0', horizon: '#ffdcb0', sunGlow: '#ffb966', haze: 0.3, clouds: 0.55, cumulus: 0.4, light: 1.5 },
  fogDensity: 0.0024,
  heights: [-3.2, 42],
  schatten: [-128, -44, 250, 166, 54],
  surfaces: {
    sand: { tint: '#dfc495' },
    limestone: { tint: '#c0ae94' },
    concFloor: { tint: '#d9c39c' },
    concSlope: { tint: '#e2d0b0' },
    coralConc: { tint: '#dccbaa' },
    grass: { tint: '#7d8a45' },
    teakDeck: { tint: '#b68d62' },
    paras: { tint: '#c4b08e' },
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
