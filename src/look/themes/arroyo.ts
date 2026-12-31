/** src/look/themes/arroyo.ts: später Nachmittag am Betonfluss. */

import { ARROYO_CUTS, dressArroyo } from './arroyoDress';
import type { LookTheme } from '../theme';
import { dressArroyoWeit } from '../weit/arroyo';
import { lebenArroyo } from '../weit/leben';

export const ARROYO_THEME: LookTheme = {
  id: 'arroyo',
  sun: { azimuthDeg: 235, elevationDeg: 32, color: '#ffe3c0', intensity: 6.6 },
  // Straße und Läden tragen das Bild: weniger Himmel, dafür Lampen, die man sieht
  nachthimmel: 0.46, nachtmond: 0.85, nachtlicht: 0.85,
  nachtzonen: [[54, 38, 82, 62, 0.34]],
  sky: { foto: 'klar', hell: 0.42, ton: '#f8f1e8', zenith: '#3f7cc4', mid: '#97bfe0', horizon: '#e3dccd', sunGlow: '#ffdca6', ground: '#9c8468', clouds: 0.85, light: 0.51 },
  fogDensity: 0.0014,
  bounce: 0.9,
  exposure: 1,
  bild: { tag: 1.15, rein: 0.8, kontrast: 1.1, satt: 1.1, glanz: 0.08, schatten: '#c9dbff', licht: '#fffaf0' },
  surfaces: {
    // Nach dem Reinigen steht noch Wasser in den Senken des Hofs
    asphalt: { nass: 0.42 },
    sidewalk: { nass: 0.42, macro: 0.42, wear: 1, cells: 0.26, adern: [0.5, '#2c2d2f', 0.8] },
    // Der Fluss ist alt: ausgewaschener Beton mit Laufspuren und Kalkfahnen
    concFloor: { tint: '#b5afa4', macro: 0.24, contrast: 1.02, wear: 1, nass: 0.36, adern: [0.5, '#2c2d2f', 0.8] },
    concSlope: { tint: '#b8b2a7', macro: 0.33, contrast: 1.02, streaks: 0.9, wear: 1, adern: [0.4, '#2c2a27', 0.85] },
    concWall: { macro: 0.42, contrast: 1.15, streaks: 1 },
    stucco: { macro: 0.36, streaks: 0.9 },
    tileWall: { streaks: 0.85, macro: 0.3, rough: 0.42, sockel: [0, 0.3, 0.6, '#4a4334'] },
    corr: { streaks: 0.8, sockel: [0, 0.4, 0.5, '#5a3a28'] },
  },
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
