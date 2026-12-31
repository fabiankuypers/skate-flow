/** src/look/themes/ubud.ts: Ubud am frühen Vormittag. Reisterrassen und Natursteinmauern, feuchte Luft, Dunst im Tal. */

import { tropenTheme } from './tropen';
import { dressUbud, UBUD_CUTS } from './ubudDress';
import { dressUbudWeit } from '../weit/ubud';
import { lebenUbud } from '../weit/leben';

export const UBUD_THEME = tropenTheme({
  id: 'ubud',
  zeit: 'vormittag',
  bild: { tag: 1.35, schatten: '#c6d9ff', licht: '#fffbf0' },
  sun: { azimuthDeg: 62, elevationDeg: 36, color: '#ffe7c0', intensity: 6.2 },
  nachtlicht: 1.9,
  sky: { foto: 'tropen', hell: 0.65, zenith: '#4d86bb', mid: '#9cc3d6', horizon: '#e6ead9', sunGlow: '#ffedc4', haze: 0.17, clouds: 0.6, cumulus: 0.6, light: 0.53 },
  fogDensity: 0.0023, nachtdunst: 0.83,
  heights: [-1.2, 20],
  surfaces: {
    paras: { nass: 0.42, tint: '#a5a096', adern: [0.85, '#33402a', 0.94] },
    grass: { tint: '#5f6d33' },
    mossWall: { tint: '#7f7a60', sockel: [0, 0.9, 0.6, '#364228'] },
    concFloor: { nass: 0.4, tint: '#9c978c', wear: 0.8, cells: 0.3, adern: [0.85, '#33402a', 0.94] },
    teak: { tint: '#cfc3ac', macro: 0.3 },
    bamboo: { tint: '#d2c6a6', macro: 0.28 },
    thatch: { tint: '#ddd2bd' },
    cobble: { nass: 0.5, tint: '#85816f' },
    concSlope: { tint: '#a39e90', streaks: 1, adern: [0.85, '#33402a', 0.94], sockel: [4, 1.5, 0.7, '#3c4a2c'] },
    concWall: { sockel: [0, 0.9, 0.7, '#364228'] },
    teakDeck: { tint: '#96744f' },
  },
  level: {
    // Der Bach: gepflastertes Bett, die Häuser sind durch offene Fronten ersetzt
    brick: { wall: 'mossWall', surface: 'cobble' },
    plazaTile: { wall: 'mossWall', surface: 'paras' },
    slopeConcrete: { wall: 'mossWall', surface: 'concSlope' },
  },
  cuts: () => UBUD_CUTS,
  dress: dressUbud,
  weit: dressUbudWeit,
  leben: lebenUbud,
  schatten: [-42, -62, 202, 206, 40],
});
