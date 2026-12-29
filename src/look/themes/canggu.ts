/** src/look/themes/canggu.ts: Canggu am Nachmittag. Schwarzer Vulkansand, Brandung im Süden, warme Sonne von Westen über dem Meer. */

import { MEER, tropenTheme } from './tropen';
import { CANGGU_CUTS, dressCanggu } from './cangguDress';
import { dressCangguWeit } from '../weit/canggu';
import { lebenCanggu } from '../weit/leben';

export const CANGGU_THEME = tropenTheme({
  id: 'canggu',
  zeit: 'nachmittag',
  sun: { azimuthDeg: 244, elevationDeg: 33 },
  sky: { sea: MEER.brandung, land: [0, 40] },
  heights: [-1.9, 20],
  fogDensity: 0.0027,
  surfaces: {
    sand: { tint: '#57504a', contrast: 1.3 },
    paras: { tint: '#a39a8a' },
    asphalt: { tint: '#5d594f' },
    cobble: { tint: '#938a7c' },
    teakDeck: { tint: '#a38c70' },
    paver: { tint: '#a08d7b', macro: 0.4 },
    // Putz und Dachbeton statt Korallenstein: glatter Beton mit Schlieren.
    coralConc: { set: 'conc_smooth', tile: 4.2, tint: '#b8ad9a', contrast: 0.95, normal: 0.8, streaks: 0.8 },
  },
  // mapleDark ist hier nur das Sonnensegel zwischen den Dächern.
  level: { mapleDark: { wall: 'cloth', surface: 'cloth' }, roofTar: { wall: 'coralConc', surface: 'concFloor' } },
  cuts: () => CANGGU_CUTS,
  dress: dressCanggu,
  weit: dressCangguWeit,
  leben: lebenCanggu,
  schatten: [-60, -46, 232, 150, 50],
});
