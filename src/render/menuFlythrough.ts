/**
 * src/render/menuFlythrough.ts (render track): the main menu's animated park flythrough (REQ-MNU-01):
 * the park seen from a camera on a closed spline, one loop per TUNING.MENU_FLYTHROUGH_S (read live).
 * The app owns the scene (LevelView, lighting, sky, exactly as for a run) and renders it through
 * this camera behind #ui-root on the mainMenu screen (src/app/**). No sim, no skater, no input.
 *
 * Market Street (the menu park) flies an authored tour at 4 to 10 m: the terrace stairs and hubbas,
 * around the fountain, up the scaffold to the rooftop laptop, over the dock roof past the billboard,
 * down to the street stairs and back over the plaza ledges. Every key has a look target on a hero
 * feature; the camera yaws RMENU_FRAME_YAW_DEG to the left of it so the feature sits in the right
 * third of the frame (the menu panel covers the left). Other levels fall back to a rounded loop
 * inset RMENU_CAM_INSET into the bounds at RMENU_CAM_HEIGHT_M, looking toward the park centre.
 *
 * Clearance: the keys are lifted until the whole sampled spline stays CLEARANCE_M above every
 * surface and prop under it (props within PROP_RADIUS_M, so lamp poles never cross the lens).
 */

import { CatmullRomCurve3, PerspectiveCamera, Vector3 } from 'three';
import { TUNING } from '../core/tuning';
import type { LevelId } from '../core/types';
import type { BuiltLevel, SurfaceInfo } from '../levels/types';
import type { MenuFlythrough } from './types';

/** Clearance above the highest surface or prop under the camera (m). */
export const CLEARANCE_M = 2.5;
/** Horizontal reach of the clearance test around the camera (m). */
const PROBE_RADIUS_M = 2;
/** Samples along the spline for the clearance lift and the tests. */
export const FLY_SAMPLES = 240;
/** Generic loop: waypoints around the park. */
const WAYPOINTS = 10;

/** One key of an authored tour: where the camera is and which hero feature it frames. */
export interface FlyKey {
  readonly pos: readonly [number, number, number];
  readonly look: readonly [number, number, number];
  readonly name: string;
}

/**
 * Authored tours per level (x east, z south, y up; DESIGN G.1 coordinates). Keep the camera at 4 to
 * 10 m and every look target on a named feature.
 */
export const FLY_TOURS: Readonly<Partial<Record<LevelId, readonly FlyKey[]>>> = {
  oper: Array.from({length:12},(_,i)=>({name:'Opernplatz',pos:[112+77*Math.sin(i*Math.PI/6),16,220+32*Math.cos(i*Math.PI/6)] as const,look:[112,11,153] as const})),
  kronenturm: Array.from({length:12},(_,i)=>({name:'Kronenturm',pos:[84+60*Math.sin(i*Math.PI/6),54,86+30*Math.cos(i*Math.PI/6)] as const,look:[84,61,1] as const})),
  westside: Array.from({length:12},(_,i)=>({name:'Cab 44',pos:[84+72*Math.sin(i*Math.PI/6),46,84-72*Math.cos(i*Math.PI/6)] as const,look:[84,20,84] as const})),
  arroyo: [
    { name: 'Westpark', pos: [40, 9, 50], look: [10, 1, 44] },
    { name: 'Marktterrassen', pos: [34, 8, 34], look: [66, 3, 16] },
    { name: 'Galerie und Kanal', pos: [66, 10, 34], look: [94, 2, 44] },
    { name: 'Ostdach', pos: [104, 13, 34], look: [136, 6, 28] },
    { name: 'Dachkurve', pos: [132, 14, 50], look: [122, 6, 74] },
    { name: 'Leitungen', pos: [112, 12, 70], look: [88, 5, 56] },
    { name: 'Kabelaufzug', pos: [92, 10, 76], look: [62, 2, 84] },
    { name: 'Hof und Flussteiler', pos: [62, 9, 72], look: [44, 1, 52] },
  ],
  canggu: [
    { name: 'Strandtor', pos: [42, 7, 92], look: [62, 3, 74] },
    { name: 'Strandclub und Pool', pos: [76, 6.5, 92.5], look: [92, 1, 58] },
    { name: 'Kurvenrondell', pos: [140, 5.6, 93.5], look: [150, 2, 66] },
    { name: 'Villa', pos: [168, 12, 64], look: [148, 4, 44] },
    { name: 'Reisfelder am Vulkan', pos: [152, 11, 29], look: [160, 6, -20] },
    { name: 'Warung-Zeile', pos: [112, 8.5, 31], look: [88, 2.5, 18] },
    { name: 'Dachweg', pos: [70, 10, 28], look: [60, 4, 8] },
    { name: 'Garten und Bungalow', pos: [35, 9, 53], look: [28, 2, 42] },
  ],
  laternenbucht: [
    { name: 'Laternenplatz und Holzbrücke', pos: [38, 9, 66], look: [72, 3, 66] },
    { name: 'Kanal nach Süden', pos: [76, 12, 44], look: [78, 0, 86] },
    { name: 'Suppenschüssel', pos: [104, 10, 92], look: [124, 0, 106] },
    { name: 'Kai und Dschunken', pos: [26, 14, 104], look: [-40, 4, 60] },
    { name: 'Altstadthäuser', pos: [12, 11, 30], look: [40, 3, 62] },
    { name: 'Tempelhügel', pos: [66, 12, 34], look: [82, 18, -40] },
    { name: 'Reisstufen', pos: [100, 12, 30], look: [140, 4, 56] },
    { name: 'Brücke von Osten', pos: [106, 11, 74], look: [60, 2, 64] },
  ],
  sriThanu: [
    { name: 'Dorfplatz', pos: [70, 9, 34], look: [66, 1, 58] },
    { name: 'Café und Dampfkuppel', pos: [97, 9, 28], look: [84, 2, 8] },
    { name: 'Halfpipe unter den Terrassen', pos: [112, 9, 40], look: [134, 3, 66] },
    { name: 'Eisbad', pos: [108, 9, 74], look: [88, 0, 60] },
    { name: 'Hängemattengarten', pos: [80, 14.5, 96], look: [70, 2, 116] },
    { name: 'Kehre und Promenade', pos: [48, 15, 92], look: [32, 0, 70] },
    { name: 'Strand und Gong', pos: [28, 14, 66], look: [4, 1, 76] },
    { name: 'Nordpromenade', pos: [36, 14.5, 34], look: [56, 2, 46] },
  ],
  kohPhangan: [
    { name: 'Hafenplatz', pos: [88, 10, 110], look: [86, 2, 76] },
    { name: 'Foodcourt', pos: [62, 10, 94], look: [68, 1, 66] },
    { name: 'Pierkopf', pos: [30, 9, 87], look: [10, 1, 62] },
    { name: 'Longtail-Boote', pos: [16, 9, 60], look: [22, -1, 28] },
    { name: 'Nordsteg und Fähre', pos: [32, 10, 38], look: [-8, 3, 14] },
    { name: 'Nachtmarkt', pos: [66, 11, 40], look: [86, 2, 26] },
    { name: 'Containerhof', pos: [114, 14, 24], look: [138, 4, 58] },
    { name: 'Fährhaus', pos: [122, 13, 84], look: [142, 5, 112] },
  ],
  regenbogen: [
    { name: 'Einzug und Startstapel', pos: [80, 13, 96], look: [80, 20, -10] },
    { name: 'Farbtopf Magenta', pos: [58, 11, 92], look: [44, 0, 66] },
    { name: 'Regenbogenschienen', pos: [32, 14, 92], look: [10, 34, 132] },
    { name: 'Westrolle', pos: [28, 13, 58], look: [12, 2, 30] },
    { name: 'Frische Bahn', pos: [54, 14, 40], look: [104, 24, -60] },
    { name: 'Türkiser Topf', pos: [96, 13, 48], look: [116, 0, 78] },
    { name: 'Schraube', pos: [128, 14, 62], look: [226, 30, -10] },
    { name: 'Plakat', pos: [112, 13, 96], look: [80, 56, 210] },
  ],
};

/** Über einer höheren Leine fliegt die Kamera nicht, sie fliegt darunter durch. */
const LEINE_ZAEHLT_BIS_M = 12;

interface Obstacle {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly top: number;
}

/** Surfaces (minus the boundary) and props, as top heights over ground rectangles. */
export function obstacles(built: BuiltLevel): Obstacle[] {
  const out: Obstacle[] = [];
  // Fernleinen: ihr Quader wäre hunderte Meter groß. Es zählen nur die Stücke, die wirklich auf Flughöhe hängen.
  const fern = new Set(built.rails.filter((r) => (r.zug ?? r.strom) !== undefined && r.kind === 'rail').map((r) => r.id));
  const leinen = new Set(built.def.primitives.flatMap((p) => (p.kind === 'railPipe' && fern.has(p.railId) ? [p.id] : [])));
  for (const r of built.rails) if (fern.has(r.id)) for (let i = 0; i + 1 < r.points.length; i++) {
    const a = r.points[i]!, b = r.points[i + 1]!, top = Math.max(a.y, b.y);
    if (Math.min(a.y, b.y) < LEINE_ZAEHLT_BIS_M) out.push({ x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z), top });
  }
  // Lange gebogene Halfpipes genauso: Stück für Stück statt als ein großer Quader.
  for (const p of built.def.primitives) if (p.kind === 'rinne') {
    leinen.add(p.id);
    const w = p.breite / 2 + p.radius;
    for (let i = 0; i + 1 < p.mitte.length; i++) {
      const a = p.mitte[i]!, b = p.mitte[i + 1]!;
      if (Math.min(a.y, b.y) < LEINE_ZAEHLT_BIS_M) out.push({ x0: Math.min(a.x, b.x) - w, z0: Math.min(a.z, b.z) - w, x1: Math.max(a.x, b.x) + w, z1: Math.max(a.z, b.z) + w, top: Math.max(a.y, b.y) + p.wand });
    }
  }
  for (const s of Object.values(built.surfaces) as SurfaceInfo[]) {
    if (s.kind === 'boundary' || leinen.has(s.id)) continue;
    out.push({ x0: s.bounds.min.x, z0: s.bounds.min.z, x1: s.bounds.max.x, z1: s.bounds.max.z, top: s.bounds.max.y });
  }
  for (const p of built.def.primitives) {
    if (p.kind !== 'prop') continue;
    // Axis-aligned bounds of the yawed footprint.
    const yaw = ((p.yawDeg ?? 0) * Math.PI) / 180;
    const c = Math.abs(Math.cos(yaw));
    const s = Math.abs(Math.sin(yaw));
    const hx = (c * p.size.x + s * p.size.z) / 2;
    const hz = (s * p.size.x + c * p.size.z) / 2;
    out.push({ x0: p.at.x - hx, z0: p.at.z - hz, x1: p.at.x + hx, z1: p.at.z + hz, top: p.at.y + p.size.y });
  }
  return out;
}

/** Highest obstacle top within `radius` of (x, z); 0 over open ground. */
export function floorUnder(obs: readonly Obstacle[], x: number, z: number, radius = PROBE_RADIUS_M): number {
  let top = 0;
  for (const o of obs) {
    if (x + radius < o.x0 || x - radius > o.x1 || z + radius < o.z0 || z - radius > o.z1) continue;
    top = Math.max(top, o.top);
  }
  return top;
}

/** The generic loop's waypoints from the level bounds (pure, exported for render.test). */
export function flythroughWaypoints(built: BuiltLevel): Vector3[] {
  const b = built.bounds;
  const cx = (b.min.x + b.max.x) / 2;
  const cz = (b.min.z + b.max.z) / 2;
  const sx = (b.max.x - b.min.x) / 2;
  const sz = (b.max.z - b.min.z) / 2;
  const inset = 1 - TUNING.RMENU_CAM_INSET * 2;
  const height = TUNING.RMENU_CAM_HEIGHT_M;
  const obs = obstacles(built);
  const points: Vector3[] = [];
  const spawn = built.spawn.pos;
  for (let i = 0; i < WAYPOINTS; i++) {
    const a = (i / WAYPOINTS) * Math.PI * 2;
    // A superellipse-ish loop keeps the corners of a square park in view without hugging the walls.
    const x = cx + Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.7) * sx * inset;
    const z = cz + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.7) * sz * inset;
    const dSpawn = Math.hypot(x - spawn.x, z - spawn.z);
    const near = Math.max(0, 1 - dSpawn / (Math.max(sx, sz) * 0.8));
    const floor = floorUnder(obs, x, z) + CLEARANCE_M;
    const y = Math.max(floor, b.min.y + height * (1 - 0.45 * near));
    points.push(new Vector3(x, y, z));
  }
  return points;
}

export interface FlyPath {
  /** Camera positions (closed). */
  readonly camera: CatmullRomCurve3;
  /** Look targets (closed, same key parameterisation as camera). */
  readonly look: CatmullRomCurve3;
  /** True when the path is an authored tour. */
  readonly authored: boolean;
}

/**
 * The flythrough path for a level: its authored tour (keys lifted until every sample clears the
 * obstacles by CLEARANCE_M), else the generic loop looking toward the park centre.
 */
export function flythroughPath(built: BuiltLevel): FlyPath {
  const tour = FLY_TOURS[built.def.id as LevelId];
  if (!tour || tour.length < 4) {
    const pts = flythroughWaypoints(built);
    const b = built.bounds;
    const centre = new Vector3((b.min.x + b.max.x) / 2, b.min.y + 1.5, (b.min.z + b.max.z) / 2);
    return { camera: new CatmullRomCurve3(pts, true, 'centripetal', 0.5), look: new CatmullRomCurve3(pts.map(() => centre.clone()), true), authored: false };
  }
  const obs = obstacles(built);
  const keys = tour.map((k) => new Vector3(k.pos[0], k.pos[1], k.pos[2]));
  const looks = tour.map((k) => new Vector3(k.look[0], k.look[1], k.look[2]));
  const camera = new CatmullRomCurve3(keys, true, 'catmullrom', 0.5);
  const p = new Vector3();
  const lift = new Array<number>(keys.length).fill(0);
  for (let pass = 0; pass < 12; pass++) {
    lift.fill(0);
    for (let i = 0; i < FLY_SAMPLES; i++) {
      const t = i / FLY_SAMPLES;
      camera.getPoint(t, p);
      const need = floorUnder(obs, p.x, p.z) + CLEARANCE_M - p.y;
      if (need <= 0) continue;
      // The two keys around this sample carry the worst shortfall of their segment (the spline
      // passes through its keys, so lifting both lifts the whole segment).
      const k = Math.floor(t * keys.length) % keys.length;
      for (const j of [k, (k + 1) % keys.length]) lift[j] = Math.max(lift[j] ?? 0, need + 0.05);
    }
    if (lift.every((l) => l === 0)) break;
    keys.forEach((key, j) => key.setY(key.y + (lift[j] ?? 0)));
    camera.updateArcLengths();
  }
  return { camera, look: new CatmullRomCurve3(looks, true, 'catmullrom', 0.5), authored: true };
}

export function createMenuFlythrough(built: BuiltLevel, aspect: number): MenuFlythrough {
  const path = flythroughPath(built);
  const camera = new PerspectiveCamera(TUNING.RMENU_FOV_DEG, aspect, 0.1, 2200);
  const pos = new Vector3();
  const ahead = new Vector3();
  const look = new Vector3();
  const dir = new Vector3();
  let t = 0;

  const place = (): void => {
    const loopS = Math.max(1, TUNING.MENU_FLYTHROUGH_S);
    if (path.authored) {
      // Same key parameterisation on both curves, so each key frames its own feature.
      path.camera.getPoint(t, pos);
      path.look.getPoint(t, look);
      // Yaw the view left of the feature so it lands in the right third, clear of the menu panel.
      dir.subVectors(look, pos);
      const yaw = (TUNING.RMENU_FRAME_YAW_DEG * Math.PI) / 180;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const dx = dir.x * c + dir.z * s;
      const dz = -dir.x * s + dir.z * c;
      look.set(pos.x + dx, look.y, pos.z + dz);
    } else {
      path.camera.getPointAt(t, pos);
      path.camera.getPointAt((t + TUNING.RMENU_LOOK_AHEAD_S / loopS) % 1, ahead);
      path.look.getPoint(0, look);
      // Look between the path ahead and the park centre, a little below eye height.
      look.lerp(ahead, 0.45);
      look.y = Math.min(look.y, pos.y - 1.5);
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.fov = TUNING.RMENU_FOV_DEG;
    camera.updateProjectionMatrix();
  };
  place();

  return {
    camera,
    update(dtS) {
      const loopS = Math.max(1, TUNING.MENU_FLYTHROUGH_S);
      t = (t + Math.max(0, dtS) / loopS) % 1;
      place();
    },
    setAspect(a) {
      camera.aspect = a;
      camera.updateProjectionMatrix();
    },
    dispose() {
      // Nothing on the GPU: the app owns the scene.
    },
  };
}
