/** src/look/themes/kohPhangan.ts: Hafen von Thong Sala am goldenen Abend. Meer im Westen, tiefe Sonne über dem Pier, Nachtmarkt mit Lampions. */

import { tropenTheme } from './tropen';
import { PHANGAN_CUTS, dressKohPhangan } from './kohPhanganDress';
import { dressKohPhanganWeit } from '../weit/kohPhangan';
import { lebenKohPhangan } from '../weit/leben';

export const KOH_PHANGAN_THEME = tropenTheme({
  id: 'kohPhangan',
  zeit: 'abend',
  // Vollmondabend kurz nach Sonnenuntergang: tiefblauer Himmel, glühender Horizont, Laternen und Feuerwerk tragen das Licht.
  sun: { azimuthDeg: 256, elevationDeg: 17, color: '#ffb27a', intensity: 3.3 },
  sky: { sea: { deep: '#0b2c4a', shallow: '#2f8f94', horizon: 0.62 }, land: [90, 40], zenith: '#16255c', mid: '#5a4a90', horizon: '#ee8f6a', sunGlow: '#ff9a5a', clouds: 0.55, cumulus: 0.34, light: 1.5 },
  heights: [-3, 21],
  fogDensity: 0.0026,
  surfaces: {
    sand: { tint: '#d6bf96' },
    limestone: { tint: '#a3a498' },
    teakDeck: { tint: '#9a8064', contrast: 0.9 },
    paver: { tint: '#a8795f', macro: 0.35 },
    asphalt: { tint: '#6e685e' },
    coralConc: { set: 'conc_smooth', tile: 4.2, tint: '#b3a893', contrast: 0.95, normal: 0.8, streaks: 0.85 },
  },
  level: {
    plazaTile: { wall: 'coralConc', surface: 'concFloor' },
    metalPanel: { wall: 'corr', surface: 'corrRust' },
    roofTar: { wall: 'coralConc', surface: 'concFloor' },
  },
  cuts: () => PHANGAN_CUTS,
  dress: dressKohPhangan,
  weit: dressKohPhanganWeit,
  leben: lebenKohPhangan,
  schatten: [-152, -46, 210, 174, 45],
});
