/** src/look/themes/regenbogen.ts: die Regenbogendruckerei. Spätschicht: Die Sonne steht tief, der Himmel ist fast schwarz, und auf dunklem Papier leuchten die Druckfarben. */
import { lebenRegenbogen } from '../weit/regenbogenLeben';
import { dressRegenbogen, dressRegenbogenWeit } from '../weit/regenbogen';
import { tropenTheme } from './tropen';

export const REGENBOGEN_THEME = tropenTheme({
  id: 'regenbogen',
  zeit: 'abend',
  sun: { azimuthDeg: 312, elevationDeg: 27, color: '#ffd9b4', intensity: 5.9 },
  sky: { zenith: '#04061c', mid: '#1a1e66', horizon: '#5a3580', sunGlow: '#c8502e', ground: '#232a5e', clouds: 0.1, cumulus: 0.36, haze: 0.24, light: 3, druck: 1 },
  fogDensity: 0.0014,
  heights: [-1.2, 22],
  schatten: [-76, -138, 232, 300, 62],
  level: {
    concrete: { wall: 'schnitt', surface: 'druck' },
    slopeConcrete: { wall: 'schnitt', surface: 'rolle' },
    granite: { wall: 'schnitt', surface: 'topf' },
    woodPanel: { wall: 'schnitt', surface: 'blatt' },
    metalPanel: { wall: 'dose', surface: 'topf' },
    neon: { wall: 'rueck', surface: 'bahn' },
  },
  dress: dressRegenbogen,
  weit: dressRegenbogenWeit,
  leben: lebenRegenbogen,
});
