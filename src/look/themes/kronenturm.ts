/** Kronenturm: Bildwelt des Finales. Licht, Himmel und Beläge; die drei Etagen stehen in kronenturmDress.ts. */
import type { LookTheme } from '../theme';
import { glasbruestung, strassen } from '../weit/wahrzeichen/kronenturmStadt';
import { schild } from './northside';
import { himmelLeben } from './kronenhimmelDress';
import { BUERO, DACH, dress, weit } from './kronenturmDress';

export const TURM_THEME: LookTheme = {
  id: 'kronenturm',
  msaaRetina: true,
  sun: { azimuthDeg: 134, elevationDeg: 28, color: '#ffd3a0', intensity: 3.3 },
  sky: { zenith: '#28265f', mid: '#a06fb4', horizon: '#ffab78', sunGlow: '#ffeec3', ground: '#6a5a72', clouds: 0.34, cumulus: 0.35, light: 1.08 },
  fogDensity: 0.0021,
  bounce: 1.3,
  exposure: 1,
  surfaces: { concFloor: { tint: '#c9bda8', rough: 0.88, roughVar: 0.14, joints: [2.4, 2.4, 0.018], antiTile: false } },
  level: { asphalt: { wall: 'concWall', surface: 'concFloor' } },
  fallback: 'concWall',
  // Die drei Etagenböden legt dress() selbst aus
  cuts: () => ([[DACH, 0, 64], [BUERO, 144, 208], [0, 248, 320]] as const).map(([at, a, b]) => ({ facing: 'up' as const, at, a: [0, 168] as const, b: [a, b] as const })),
  dress,
  weit,
  heights: [0, 78],
  schatten: [0, 0, 168, 320, 65],
  leben(b) {
    himmelLeben(b);
    glasbruestung(b);
    strassen(b);
    for (const [x, y, z, text, w, h] of [[84, DACH + 13.05, -4.2, 'ROTH', 30, 4.6]] as const) {
      const s = schild([text], w, h, { grund: null, farbe: '#fff3c9', kontur: '#a3172b', leuchtet: true, px: 60 });
      s.position.set(x, y, z);
      b.group.add(s);
    }
  },
};
