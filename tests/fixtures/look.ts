/** Höhe einer schrägen Rampe an (x, z). */
import type { BankPrim } from '../../src/levels/types';

export function bankHeightAt(p: BankPrim, x: number, z: number): number {
  const r = p.rect;
  const t = p.downhill === 'west' ? (x - r.x0) / (r.x1 - r.x0) : p.downhill === 'east' ? (r.x1 - x) / (r.x1 - r.x0) : p.downhill === 'north' ? (z - r.z0) / (r.z1 - r.z0) : (r.z1 - z) / (r.z1 - r.z0);
  return p.yLow + (p.yHigh - p.yLow) * Math.min(1, Math.max(0, t));
}
