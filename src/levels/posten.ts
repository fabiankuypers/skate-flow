/** src/levels/posten.ts: Hydranten und Pfosten. Oben kann man mit der Grind-Taste stehen bleiben oder sich drehen. */
import type { PostDef, Primitive } from './types';

export const POST_HALF = 0.11;

/** (x, y, z) am Boden. */
export function posts(prefix: string, kind: PostDef['kind'], h: number, at: readonly (readonly [number, number, number])[]): readonly PostDef[] {
  return at.map(([x, y, z], i) => ({ id: `${prefix}-P${i + 1}`, kind, h, pos: { x, y, z } }));
}

/** Schmaler fester Kern; das sichtbare Modell umschließt ihn (src/look/posten.ts). */
export function postPrims(list: readonly PostDef[]): Primitive[] {
  return list.map((p) => ({ kind: 'box', id: `${p.id}-K`, rect: { x0: p.pos.x - POST_HALF, z0: p.pos.z - POST_HALF, x1: p.pos.x + POST_HALF, z1: p.pos.z + POST_HALF }, y0: p.pos.y, height: p.h - 0.04, material: 'steelRail' }) as Primitive);
}
