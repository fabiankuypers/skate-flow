/** src/look/themes/laternenbucht.ts: Vietnam am späten Nachmittag. Goldenes, feuchtes Licht auf gelbem Putz, nachts tausend Laternen. */

import { lebenLaternenbucht } from '../weit/laternenbuchtLeben';
import { dressLaternenbuchtWeit } from '../weit/laternenbucht';
import { dressLaternenbucht, LATERNEN_CUTS } from './laternenbuchtDress';
import { tropenTheme } from './tropen';

export const LATERNENBUCHT_THEME = tropenTheme({
  id: 'laternenbucht',
  zeit: 'nachmittag', nachtlicht: 1.35, nachthimmel: 0.8, eckenTag: 1.15, nachtmond: 0.7,
  sun: { azimuthDeg: 238, elevationDeg: 27, color: '#ffdcac', intensity: 5.8 },
  sky: { foto: 'tropen', hell: 0.55, ton: '#ffe9c8', sea: { deep: '#1a7a80', shallow: '#5fc4ae', horizon: 0.55 }, zenith: '#4480b0', mid: '#9cbfcc', horizon: '#f0d6a8', sunGlow: '#ffcf8a', haze: 0.24, clouds: 0.6, cumulus: 0.5, light: 0.56 },
  fogDensity: 0.0023, bodenDunst: 0.45,
  bild: { tag: 1.18, rein: 1.4, satt: 1.12, kontrast: 1.12, schatten: '#cfe0ff' },
  heights: [-3.2, 42],
  schatten: [-120, -116, 200, 176, 52],
  surfaces: {
    concFloor: { tint: '#b3a78f', nass: 0.42, adern: [0.6, '#4c4a34', 0.94] },
    concSlope: { tint: '#c2b190', streaks: 1, macro: 0.26, adern: [0.7, '#4a4a30', 0.94], sockel: [0, 1.2, 0.5, '#4b5334'] },
    limestone: { tint: '#b0a68c', sockel: [0, 1.6, 0.7, '#3f4c30'] },
    mossWall: { tint: '#8c8468', sockel: [0, 1.2, 0.6, '#3a482b'] },
    paras: { tint: '#ab9f86', nass: 0.42, adern: [0.8, '#3c462a', 0.94] },
    grass: { tint: '#66773a' },
    teakDeck: { tint: '#8d6440', nass: 0.12, contrast: 0.86, macro: 0.36 },
    teak: { tint: '#a9825c' },
  },
  level: {
    plazaTile: { wall: 'mossWall', surface: 'paras' },
    marble: { wall: 'limestone', surface: 'grass' },
    roofTar: { wall: 'stucco', surface: 'roofTile' },
    woodPanel: { wall: 'teakDeck', surface: 'teakDeck' },
    brick: { wall: 'stucco', surface: 'teakDeck' },
    slopeConcrete: { wall: 'mossWall', surface: 'concSlope' },
  },
  cuts: () => LATERNEN_CUTS,
  dress: dressLaternenbucht,
  weit: dressLaternenbuchtWeit,
  leben: lebenLaternenbucht,
});
