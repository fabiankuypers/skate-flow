/** src/look/themes/uluwatu.ts: Uluwatu am späten Nachmittag. Heller Kalkstein über türkisem Meer, tiefe Sonne im Südwesten. */

import { lebenUluwatu } from '../weit/leben';
import { tropenTheme } from './tropen';
import { dressUluwatu, ULUWATU_CUTS } from './uluwatuDress';

export const ULUWATU_THEME = tropenTheme({
  id: 'uluwatu',
  zeit: 'nachmittag',
  sun: { azimuthDeg: 236, elevationDeg: 24, color: '#ffd9a0', intensity: 5.0 },
  sky: { zenith: '#3f7dbd', mid: '#95bfd6', horizon: '#f1e2c8', sunGlow: '#ffd08a', haze: 0.3, clouds: 0.5, cumulus: 0.45, light: 1.35, sea: { deep: '#0a6a84', shallow: '#4fc0b2', horizon: 0.76 } },
  fogDensity: 0.0026,
  heights: [-2.8, 22],
  schatten: [-126, -80, 152, 212, 54],
  surfaces: {
    paras: { tint: '#b3a78f' },
    limestone: { tint: '#cdc0a4' },
    concFloor: { tint: '#c6b9a0' },
    concSlope: { tint: '#d2c6ae' },
    coralGround: { tint: '#cdb68c' },
    paver: { tint: '#b98f6c' },
    grass: { tint: '#a08c58' },
    sand: { tint: '#dfcaa2' },
    teakDeck: { tint: '#a47c55' },
  },
  level: {
    plazaTile: { wall: 'limestone', surface: 'paras' },
    // Caféterrasse: Ziegelpflaster, Restaurantterrasse: heller Estrich
    brick: { wall: 'limestone', surface: 'paver' },
    concrete: { wall: 'limestone', surface: 'concFloor' },
    slopeConcrete: { wall: 'limestone', surface: 'concSlope' },
  },
  cuts: () => ULUWATU_CUTS,
  dress: dressUluwatu,
  leben: lebenUluwatu,
});
