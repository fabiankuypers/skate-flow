/** src/look/themes/regenbogen.ts: die Regenbogendruckerei. Spätschicht: Die Sonne steht tief, der Himmel ist fast schwarz, und auf dunklem Papier leuchten die Druckfarben. */
import { lebenRegenbogen } from '../weit/regenbogenLeben';
import { dressRegenbogen, dressRegenbogenWeit } from '../weit/regenbogen';
import { tropenTheme } from './tropen';

export const REGENBOGEN_THEME = tropenTheme({
  id: 'regenbogen',
  zeit: 'abend',
  eckenTag: 1.15, nachthimmel: 1.053,
  sun: { azimuthDeg: 292, elevationDeg: 19, color: '#ffbf8e', intensity: 3.25 },
  sky: { zenith: '#1c2c55', mid: '#4a5a8c', horizon: '#c98a86', sunGlow: '#ff9a62', ground: '#2a2a3a', foto: 'glut', hell: 0.4, ton: '#fbe4f4', clouds: 0.1, haze: 0.24, light: 0.98, druck: 1 },
  fogDensity: 0.0024,
  lampen: 2.4,
  fenster: [0.5, 1.9],
  bounce: 1.15,
  bild: { tag: 1.04, rein: 0.4, kontrast: 1.06, satt: 1.12, glanz: 0.12, fuss: 1.08, schatten: '#ccd8ff', licht: '#fff6ea' },
  heights: [-1.2, 50],
  lichtraum: [-80, -142, 228, 290, 1.4],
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
