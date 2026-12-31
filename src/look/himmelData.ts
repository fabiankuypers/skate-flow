/** src/look/himmelData.ts: Himmelsfotos in public/himmel (tools/fundus/himmel.py, Poly Haven, CC0). Sonne in der Bildmitte, hoehe = Sonnenhöhe in Grad, Farben linear bei mittlerer Helligkeit 1. */
export const HIMMEL_L = 6.0, HIMMEL_S = 4.0;
/** Anteil der Bildhöhe über dem Horizont. */
export const HIMMEL_HORIZONT = 0.95701;
export const HIMMEL = {
  quell: { quelle: 'kloofendal_48d_partly_cloudy_puresky', hoehe: 47.2, zenith: [0.838, 0.974, 1.393], mid: [0.259, 0.373, 0.765], horizon: [0.719, 0.747, 0.924], glow: [1.784, 2.021, 2.495] },
  schaf: { quelle: 'sunflowers_puresky', hoehe: 43.0, zenith: [0.241, 0.329, 0.418], mid: [0.365, 0.506, 0.638], horizon: [0.771, 0.887, 0.835], glow: [1.743, 1.702, 1.365] },
  gold: { quelle: 'kloppenheim_06_puresky', hoehe: 7.6, zenith: [0.230, 0.368, 0.636], mid: [0.469, 0.728, 1.164], horizon: [0.686, 0.707, 0.762], glow: [1.557, 1.080, 0.850] },
  lila: { quelle: 'belfast_sunset_puresky', hoehe: 2.3, zenith: [0.610, 0.668, 1.051], mid: [0.633, 0.644, 0.981], horizon: [0.299, 0.273, 0.331], glow: [14.210, 9.195, 3.344] },
  grau: { quelle: 'farm_field_puresky', hoehe: 51.3, zenith: [0.945, 1.090, 1.330], mid: [0.794, 0.844, 0.983], horizon: [0.696, 0.731, 0.785], glow: [0.911, 0.933, 0.914] },
  abend: { quelle: 'evening_road_01_puresky', hoehe: 16.4, zenith: [0.149, 0.332, 0.585], mid: [0.525, 0.766, 1.038], horizon: [0.614, 0.740, 0.778], glow: [0.408, 0.532, 0.614] },
  warm: { quelle: 'industrial_sunset_02_puresky', hoehe: 2.4, zenith: [0.188, 0.461, 0.917], mid: [0.340, 0.823, 1.431], horizon: [0.546, 0.649, 0.823], glow: [2.487, 1.637, 1.181] },
  tropen: { quelle: 'citrus_orchard_puresky', hoehe: 15.4, zenith: [0.850, 1.113, 1.465], mid: [0.733, 0.933, 1.189], horizon: [0.325, 0.439, 0.553], glow: [0.906, 0.878, 0.885] },
  kap: { quelle: 'table_mountain_2_puresky', hoehe: 7.3, zenith: [0.295, 0.340, 0.471], mid: [0.419, 0.522, 0.797], horizon: [1.196, 1.635, 1.745], glow: [5.689, 5.744, 4.178] },
  glut: { quelle: 'industrial_sunset_puresky', hoehe: 4.2, zenith: [0.728, 0.835, 1.053], mid: [0.548, 0.908, 1.387], horizon: [0.634, 0.749, 0.916], glow: [2.167, 1.696, 1.387] },
  rose: { quelle: 'citrus_orchard_road_puresky', hoehe: 45.5, zenith: [0.845, 0.958, 1.217], mid: [0.625, 0.771, 0.971], horizon: [0.293, 0.369, 0.476], glow: [0.665, 0.745, 0.871] },
  wind: { quelle: 'scythian_tombs_puresky', hoehe: 15.5, zenith: [0.613, 0.651, 0.720], mid: [0.704, 0.784, 0.891], horizon: [0.603, 0.597, 0.576], glow: [2.442, 1.781, 1.173] },
  klar: { quelle: 'autumn_field_puresky', hoehe: 29.0, zenith: [0.145, 0.315, 0.649], mid: [0.242, 0.547, 1.104], horizon: [1.220, 1.772, 2.256], glow: [3.312, 4.086, 4.513] },
} as const;
export type HimmelId = keyof typeof HIMMEL;
