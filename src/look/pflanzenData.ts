/** src/look/pflanzenData.ts: Bäume, Büsche und Hecken aus fotografierten Blättern (tools/fundus/baeume.py, Blätter von Poly Haven, CC0). Aufbau wie fundusData.ts. */
import type { FundusInfo } from './fundusData';
export const PFLANZEN = {
  baum_a: { min: [-3.3512, -0.15, -3.1514], max: [3.1487, 8.5564, 3.7691], teile: [[0, 1026, 'jacaranda_tree0', 0], [1026, 14880, 'laubwerk0', 1]] },
  baum_b: { min: [-3.5279, -0.15, -3.7739], max: [3.8897, 11.5842, 3.8366], teile: [[0, 1242, 'jacaranda_tree0', 0], [1242, 18240, 'laubwerk0', 1]] },
  baum_c: { min: [-4.6924, -0.15, -4.2768], max: [3.1297, 7.1576, 3.9534], teile: [[0, 882, 'jacaranda_tree0', 0], [882, 13440, 'laubwerk0', 1]] },
  baum_d: { min: [-2.2293, -0.15, -1.7181], max: [1.9723, 4.5091, 1.4309], teile: [[0, 666, 'jacaranda_tree0', 0], [666, 10080, 'laubwerk0', 1]] },
  busch_a: { min: [-1.3025, -0.1033, -1.2208], max: [1.121, 1.5153, 1.1468], teile: [[0, 6240, 'laubwerk0', 1]] },
  busch_b: { min: [-1.0296, -0.1359, -0.9302], max: [0.8362, 1.4545, 0.9738], teile: [[0, 5520, 'laubwerk0', 1]] },
  busch_c: { min: [-1.5759, -0.1432, -1.0965], max: [1.1476, 1.5287, 1.4071], teile: [[0, 7200, 'laubwerk0', 1]] },
  busch_d: { min: [-0.9229, -0.0262, -0.7416], max: [0.6866, 1.2214, 0.7679], teile: [[0, 7200, 'laubwerk0', 1]] },
  hecke: { min: [-0.7199, -0.209, -0.5119], max: [0.738, 1.199, 0.5404], teile: [[0, 4800, 'laubwerk0', 1]] },
  bodendecker_a: { min: [-0.739, -0.1933, -0.765], max: [0.8173, 0.3798, 0.7504], teile: [[0, 1680, 'laubwerk0', 1]] },
  bodendecker_b: { min: [-0.8096, -0.2722, -0.8636], max: [0.8362, 0.4463, 0.8471], teile: [[0, 1440, 'laubwerk0', 1]] },
} as const satisfies Record<string, FundusInfo>;
