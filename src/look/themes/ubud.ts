/** src/look/themes/ubud.ts: Ubud am frühen Vormittag. Reisterrassen und Natursteinmauern, feuchte Luft, Dunst im Tal. */

import { tropenTheme } from './tropen';
import { dressUbud, UBUD_CUTS } from './ubudDress';
import { dressUbudWeit } from '../weit/ubud';
import { lebenUbud } from '../weit/leben';

export const UBUD_THEME = tropenTheme({
  id: 'ubud',
  zeit: 'vormittag',
  sun: { azimuthDeg: 62, elevationDeg: 33, color: '#ffe9c4', intensity: 4.9 },
  sky: { zenith: '#4d86bb', mid: '#9cc3d6', horizon: '#e6ead9', sunGlow: '#ffedc4', haze: 0.34, clouds: 0.6, cumulus: 0.6, light: 1.35 },
  fogDensity: 0.0033,
  heights: [-1.2, 20],
  surfaces: {
    paras: { tint: '#978f80' },
    grass: { tint: '#5f6d33' },
    mossWall: { tint: '#7f7a60' },
    concFloor: { tint: '#a0977f' },
    cobble: { tint: '#7f7a62' },
    concSlope: { tint: '#aca48c' },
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
