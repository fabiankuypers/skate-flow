/** src/look/texData.ts: Kennwerte der Texturen in public/tex (Skript auf dem M5, Quellen ambientCG und Poly Haven, CC0). mean = mittlere Farbe linear. */

export interface TexInfo {
  readonly id: string;
  readonly mean: readonly [number, number, number];
  readonly rough: number;
  readonly aspect: number;
}

export const TEX = {
  asphalt: { id: 'Asphalt024A', mean: [0.0727, 0.0711, 0.0632], rough: 0.707, aspect: 1.0 },
  asphalt_crack: { id: 'Asphalt027C', mean: [0.0592, 0.0579, 0.0511], rough: 0.675, aspect: 1.0 },
  bark: { id: 'Bark015', mean: [0.2296, 0.1765, 0.0828], rough: 0.624, aspect: 1.0 },
  brick: { id: 'Bricks097', mean: [0.2257, 0.1478, 0.0929], rough: 0.599, aspect: 2.0 },
  brick_paint: { id: 'Bricks060', mean: [0.6425, 0.6048, 0.5819], rough: 0.585, aspect: 1.0 },
  conc_board: { id: 'Concrete042A', mean: [0.114, 0.1043, 0.0956], rough: 0.699, aspect: 1.0 },
  conc_smooth: { id: 'Concrete034', mean: [0.4818, 0.4818, 0.4818], rough: 0.516, aspect: 2.0 },
  conc_warm: { id: 'Concrete047A', mean: [0.2584, 0.224, 0.159], rough: 0.599, aspect: 1.0 },
  conc_worn: { id: 'Concrete036', mean: [0.3183, 0.2986, 0.2507], rough: 0.529, aspect: 1.0 },
  corr: { id: 'CorrugatedSteel005', mean: [0.2221, 0.2272, 0.2359], rough: 0.406, aspect: 1.0 },
  corr_rust: { id: 'CorrugatedSteel007B', mean: [0.1536, 0.229, 0.2575], rough: 0.599, aspect: 1.0 },
  dirt: { id: 'Ground103', mean: [0.1451, 0.1037, 0.0625], rough: 0.66, aspect: 1.0 },
  fac_a: { id: 'Facade018A', mean: [0.1535, 0.1265, 0.1184], rough: 0.367, aspect: 1.0 },
  fac_b: { id: 'Facade020A', mean: [0.1114, 0.1033, 0.1036], rough: 0.395, aspect: 1.0 },
  fac_c: { id: 'Facade021A', mean: [0.1541, 0.134, 0.1013], rough: 0.343, aspect: 1.0 },
  fac_d: { id: 'Facade006', mean: [0.2496, 0.2716, 0.2719], rough: 0.1, aspect: 1.0 },
  galv: { id: 'Metal041B', mean: [0.3305, 0.2824, 0.2576], rough: 0.497, aspect: 1.0 },
  gravel: { id: 'Gravel043', mean: [0.136, 0.1373, 0.1268], rough: 0.577, aspect: 1.0 },
  paintmetal: { id: 'PaintedMetal012', mean: [0.6267, 0.6209, 0.6161], rough: 0.276, aspect: 1.0 },
  planks: { id: 'Planks023A', mean: [0.0931, 0.0728, 0.0568], rough: 0.849, aspect: 1.0 },
  rooftile: { id: 'RoofingTiles012A', mean: [0.2993, 0.0938, 0.0499], rough: 0.619, aspect: 1.0 },
  shutter: { id: 'CorrugatedSteel009', mean: [0.21, 0.2092, 0.211], rough: 0.474, aspect: 2.0 },
  stucco: { id: 'Plaster001', mean: [0.6801, 0.6537, 0.6306], rough: 0.79, aspect: 1.0 },
  stucco_old: { id: 'PaintedPlaster017', mean: [0.5148, 0.5195, 0.4958], rough: 0.515, aspect: 2.0 },
  tile: { id: 'Tiles132A', mean: [0.0583, 0.46, 0.653], rough: 0.275, aspect: 1.0 },
  // Tropen
  sand: { id: 'Ground093C', mean: [0.5906, 0.4721, 0.2883], rough: 0.593, aspect: 1.0 },
  teak: { id: 'Planks037A', mean: [0.0793, 0.0471, 0.027], rough: 0.445, aspect: 1.0 },
  weave: { id: 'Wicker011A', mean: [0.2648, 0.1706, 0.0744], rough: 0.555, aspect: 1.0 },
  rock: { id: 'Rock060', mean: [0.1083, 0.0962, 0.0882], rough: 0.756, aspect: 1.0 },
  mossrock: { id: 'Rock064', mean: [0.1693, 0.1474, 0.0701], rough: 0.552, aspect: 1.0 },
  cobble: { id: 'PavingStones070', mean: [0.2685, 0.2608, 0.2374], rough: 0.517, aspect: 1.0 },
  paras: { id: 'PavingStones128', mean: [0.3248, 0.3033, 0.2506], rough: 0.527, aspect: 1.0 },
  bamboo: { id: 'Bamboo001C', mean: [0.1918, 0.1354, 0.055], rough: 0.532, aspect: 1.0 },
  grass: { id: 'Grass004', mean: [0.1041, 0.1312, 0.029], rough: 0.263, aspect: 1.0 },
  thatch: { id: 'thatch_roof_angled', mean: [0.0708, 0.0643, 0.0554], rough: 0.892, aspect: 1.0 },
  coral: { id: 'coral_fort_wall_01', mean: [0.2841, 0.2819, 0.2535], rough: 0.664, aspect: 1.0 },
  coralground: { id: 'coral_ground_02', mean: [0.1466, 0.0948, 0.0524], rough: 0.765, aspect: 1.0 },
  palmbark: { id: 'palm_tree_bark', mean: [0.3278, 0.2777, 0.224], rough: 0.699, aspect: 0.5 },
  volcanic: { id: 'volcanic_rock_tiles', mean: [0.0475, 0.0378, 0.0318], rough: 0.949, aspect: 1.0 },
  // Böden, Stoffe, Dächer (tools/fundus/boeden.py)
  terrazzo: { id: 'terrazzo_tiles', mean: [0.2554, 0.1600, 0.1026], rough: 0.283, aspect: 1.0 },
  marmor: { id: 'marble_01', mean: [0.4269, 0.3278, 0.1866], rough: 0.506, aspect: 1.0 },
  marmorplatte: { id: 'marble_tiles', mean: [0.2704, 0.2306, 0.1781], rough: 0.633, aspect: 1.0 },
  parkett: { id: 'herringbone_parquet', mean: [0.2876, 0.1600, 0.0739], rough: 0.098, aspect: 1.0 },
  schliff: { id: 'smooth_concrete_floor', mean: [0.0851, 0.0431, 0.0209], rough: 0.680, aspect: 1.0 },
  halle: { id: 'hangar_concrete_floor', mean: [0.0313, 0.0276, 0.0246], rough: 0.772, aspect: 1.0 },
  garage: { id: 'garage_floor', mean: [0.1753, 0.1329, 0.0828], rough: 0.533, aspect: 1.0 },
  teppich: { id: 'dirty_carpet', mean: [0.0278, 0.0227, 0.0154], rough: 0.813, aspect: 1.0 },
  samt: { id: 'velour_velvet', mean: [0.3778, 0.0247, 0.0578], rough: 0.726, aspect: 1.0 },
  granit: { id: 'granite_tile', mean: [0.0739, 0.0747, 0.0753], rough: 0.543, aspect: 1.0 },
  riffel: { id: 'metal_plate', mean: [0.0443, 0.0306, 0.0114], rough: 0.589, aspect: 1.0 },
  schiefer: { id: 'roof_slates_02', mean: [0.2288, 0.1963, 0.1521], rough: 0.845, aspect: 1.0 },
  asphalt_fein: { id: 'clean_asphalt', mean: [0.0545, 0.0563, 0.0569], rough: 0.660, aspect: 1.0 },
  gehplatten: { id: 'large_grey_tiles', mean: [0.1950, 0.1782, 0.1474], rough: 0.815, aspect: 1.0 },
  damast: { id: 'quatrefoil_jacquard_fabric', mean: [0.2916, 0.0010, 0.0147], rough: 0.716, aspect: 1.0 },
  ziegel: { id: 'factory_brick', mean: [0.2549, 0.1628, 0.1040], rough: 0.821, aspect: 1.0 },
  dielen: { id: 'wood_floor_worn', mean: [0.2230, 0.0880, 0.0256], rough: 0.470, aspect: 1.0 },
  rasen: { id: 'leafy_grass', mean: [0.2509, 0.1858, 0.0851], rough: 0.685, aspect: 1.0 },
  putz: { id: 'white_plaster_rough_01', mean: [0.1913, 0.1574, 0.0933], rough: 0.822, aspect: 1.0 },
  abgenutzt: { id: 'concrete_floor_worn_001', mean: [0.0904, 0.0916, 0.0866], rough: 0.541, aspect: 1.0 },
  kacheln: { id: 'square_tiles_02', mean: [0.0836, 0.0687, 0.0551], rough: 0.942, aspect: 1.0 },
  gummi: { id: 'rubber_tiles', mean: [0.0142, 0.0149, 0.0181], rough: 0.750, aspect: 1.0 },
} as const satisfies Record<string, TexInfo>;

export type TexSet = keyof typeof TEX;
