/** src/look/themes/arroyo.ts: später Nachmittag am Betonfluss. */

import { ARROYO_CUTS, dressArroyo } from './arroyoDress';
import type { LookTheme } from '../theme';
import { dressArroyoWeit } from '../weit/arroyo';
import { lebenArroyo } from '../weit/leben';

export const ARROYO_THEME: LookTheme = {
  id: 'arroyo',
  sun: { azimuthDeg: 235, elevationDeg: 32, color: '#ffe4c2', intensity: 4.9 },
  sky: { zenith: '#4f86c6', mid: '#97bfe0', horizon: '#e3dccd', sunGlow: '#ffdca6', ground: '#9c8468', clouds: 0.85, light: 1.35 },
  fogDensity: 0.0034,
  bounce: 1.15,
  exposure: 1,
  surfaces: {},
  level: {
    concrete: { wall: 'concWall', surface: 'concFloor' },
    slopeConcrete: { wall: 'concWall', surface: 'concSlope' },
    plazaTile: { wall: 'concWall', surface: 'sidewalk' },
    brick: { wall: 'concWall', surface: 'paver' },
    woodPanel: { wall: 'concWall', surface: 'deck' },
    asphalt: { wall: 'concWall', surface: 'asphalt' },
    roofTar: { wall: 'concWall', surface: 'roofTar' },
    metalPanel: { wall: 'concWall', surface: 'concWall' },
  },
  fallback: 'concWall',
  cuts: () => ARROYO_CUTS,
  dress: dressArroyo,
  weit: dressArroyoWeit,
  leben: lebenArroyo,
  schatten: [-60, -50, 200, 150, 48],
};
