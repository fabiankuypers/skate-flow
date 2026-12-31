/** src/look/themes/canggu.ts: Canggu am Nachmittag. Schwarzer Vulkansand, Brandung im Süden, warme Sonne von Westen über dem Meer. */

import { MEER, tropenTheme } from './tropen';
import { CANGGU_CUTS, dressCanggu } from './cangguDress';
import { dressCangguWeit } from '../weit/canggu';
import { lebenCanggu } from '../weit/leben';

export const CANGGU_THEME = tropenTheme({
  id: 'canggu',
  zeit: 'nachmittag',
  sun: { azimuthDeg: 244, elevationDeg: 38, color: '#fff6e6', intensity: 6.9 },
  sky: { foto: 'schaf', hell: 0.92, ton: '#dbe8ff', sea: MEER.brandung, land: [0, 40], zenith: '#4f8cc8', mid: '#a5c8dc', horizon: '#d2e0ea', sunGlow: '#fff6e4', light: 0.45 },
  heights: [-1.9, 20],
  fogDensity: 0.0022, eckenTag: 1.36, nachtdunst: 1.05, nachthimmel: 1.09,
  bild: { rein: 1.1, kontrast: 1.12, satt: 1.1, schatten: '#c6dbff', licht: '#fffefa' },
  surfaces: {
    sand: { tint: '#57504a', contrast: 1.3 },
    paras: { tint: '#a09b93' },
    asphalt: { tint: '#5d594f', nass: 0.42 },
    cobble: { tint: '#908c84' },
    teakDeck: { tint: '#a38c70' },
    concFloor: { nass: 0.5, tint: '#ada69b', contrast: 1.02, macro: 0.26, wear: 1, adern: [0.75, '#3a3630', 0.9] },
    paver: { nass: 0.5, tint: '#a08d7b', macro: 0.4, cells: 0.3 },
    // Bodenfarbe: in den Laufwegen bis auf den Beton abgetreten
    paint: { farbe: /* glsl */ `
  a *= vColor.rgb;
  if ( lkFloor ) {
    float ab = smoothstep( 0.54, 0.7, texture2D( lookNoise, pl / 0.87 ).a * 0.4 + mC.g * 0.32 + mB.r * 0.42 );
    a = mix( a * ( 0.84 + 0.26 * mB.a ), vec3( 0.33, 0.3, 0.25 ) * ( 0.75 + 0.5 * mC.r ), ab * 0.75 );
    rough += 0.16 + 0.14 * ab;
  }` },
    // Putz und Dachbeton statt Korallenstein: glatter Beton mit Schlieren.
    coralConc: { set: 'conc_smooth', tile: 4.2, tint: '#b5afa4', contrast: 0.95, normal: 0.8, streaks: 0.8 },
  },
  // mapleDark ist hier nur das Sonnensegel zwischen den Dächern.
  level: { mapleDark: { wall: 'cloth', surface: 'cloth' }, roofTar: { wall: 'coralConc', surface: 'concFloor' } },
  cuts: () => CANGGU_CUTS,
  dress: dressCanggu,
  weit: dressCangguWeit,
  leben: lebenCanggu,
  schatten: [-60, -46, 232, 150, 50],
});
