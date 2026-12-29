import { TUNING } from '../core/tuning';
import type { Vec3 } from '../core/types';
import type { BuiltLevel } from '../levels/types';
import type { CameraRaycast } from '../render/types';
import { createLevelRaycaster } from '../levels/lib/bvh';

/** Camera collision against the level, passing through shapes lower than INT_CAM_IGNORE_HEIGHT_M (fx request). */
export function cameraRaycast(built: BuiltLevel): CameraRaycast {
  const ray = createLevelRaycaster(built.collider), waende = built.def.kameraWaende ?? [], mitte = built.def.size.x / 2;
  /** Weg bis zur ersten Wand ohne Körper, von innen nach außen. */
  const wand = (o: Vec3, d: Vec3, weit: number): number | null => {
    let nah: number | null = null;
    for (const w of waende) {
      const aussen = Math.sign(w.x - mitte);
      if (d.x * aussen <= 1e-6 || (o.x - w.x) * aussen >= 0) continue;
      const s = (w.x - o.x) / d.x, y = o.y + d.y * s, z = o.z + d.z * s;
      if (s < (nah ?? weit) && z >= w.z0 && z <= w.z1 && y < w.oben) nah = s;
    }
    return nah;
  };
  const koerper: CameraRaycast = (origin, dir, maxDist) => {
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const d = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
    let travelled = 0;
    let o = origin;
    for (let pass = 0; pass < TUNING.INT_CAM_RAY_PASSES; pass++) {
      const hit = ray.raycast(o, d, maxDist - travelled);
      if (!hit) return null;
      const s = built.surfaces[hit.surfaceId];
      const tall = !s || s.bounds.max.y - s.bounds.min.y >= TUNING.INT_CAM_IGNORE_HEIGHT_M;
      // Eine Decke über dem Fahrer ist flach, aber von unten so dicht wie eine Wand.
      const decke = !hit.front && hit.normal.y > 0.7 && d.y > 0;
      if (tall || decke) return travelled + hit.distance;
      const step = hit.distance + 0.02;
      travelled += step;
      if (travelled >= maxDist) return null;
      o = { x: o.x + d.x * step, y: o.y + d.y * step, z: o.z + d.z * step };
    }
    return null;
  };
  if (!waende.length) return koerper;
  return (origin, dir, maxDist) => {
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1, s = wand(origin, { x: dir.x / len, y: dir.y / len, z: dir.z / len }, maxDist);
    return koerper(origin, dir, s ?? maxDist) ?? s;
  };
}
