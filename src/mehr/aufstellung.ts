/** src/mehr/aufstellung.ts: Startplätze nebeneinander, online wie an einem Bildschirm. */
import type { Vec3 } from '../core/types';
import type { LevelRaycaster } from '../levels/lib/bvh';

const FREI_M = 0.4;
/** s Meter rechts vom Start (negativ = links). Fehlt dort der Boden oder steht etwas im Weg, rückt der Platz näher heran. */
export function neben(ray: LevelRaycaster, { pos, dir }: { readonly pos: Vec3; readonly dir: Vec3 }, s: number): Vec3 {
  const weg = { x: -dir.z * Math.sign(s), y: 0, z: dir.x * Math.sign(s) };
  for (const k of [1, 0.75, 0.5, 0.25]) {
    const d = Math.abs(s) * k, x = pos.x + weg.x * d, z = pos.z + weg.z * d, b = ray.raycast({ x, y: pos.y + 1, z }, { x: 0, y: -1, z: 0 }, 1.6);
    if (b && b.normal.y > 0.8 && b.point.y < pos.y + 0.5 && !ray.raycast({ x: pos.x, y: pos.y + 0.9, z: pos.z }, weg, d + FREI_M)) return { x, y: b.point.y, z };
  }
  return { ...pos };
}
