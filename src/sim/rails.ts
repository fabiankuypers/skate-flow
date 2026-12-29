/** src/sim/rails.ts: Punkt auf einer Schiene nach Weglänge und die Seite, auf der sie liegt. */
import type { Stance, Vec3 } from '../core/types';
import type { BuiltRail, RailSegment } from '../levels/types';

function segmentAt(rail: BuiltRail, s: number): { seg: RailSegment; index: number } {
  const segs = rail.segments;
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i] as RailSegment;
    if (s <= seg.start + seg.length + 1e-9 || i === segs.length - 1) return { seg, index: i };
  }
  return { seg: segs[segs.length - 1] as RailSegment, index: segs.length - 1 };
}

/** Point and unit segment tangent (a -> b) at arc length s (clamped to the rail). */
export function railPointAt(rail: BuiltRail, s: number): { point: Vec3; tangent: Vec3; segment: number } {
  const clamped = Math.max(0, Math.min(rail.length, s));
  const { seg, index } = segmentAt(rail, clamped);
  const u = seg.length > 0 ? (clamped - seg.start) / seg.length : 0;
  return {
    point: { x: seg.a.x + (seg.b.x - seg.a.x) * u, y: seg.a.y + (seg.b.y - seg.a.y) * u, z: seg.a.z + (seg.b.z - seg.a.z) * u },
    tangent: seg.tangent,
    segment: index,
  };
}

/**
 * REQ-GRD-06 toe-side rule: toe side = right of travel when (stance regular XOR fakie), else left;
 * the rail is on the toe side when dot(railPoint - boardCentre, right) x toeSign > 0.
 */
export function railOnToeSide(railPoint: Vec3, boardCentre: Vec3, right: Vec3, stance: Stance, fakie: boolean): boolean {
  const toeSign = (stance === 'regular') !== fakie ? 1 : -1;
  const lateral = (railPoint.x - boardCentre.x) * right.x + (railPoint.y - boardCentre.y) * right.y + (railPoint.z - boardCentre.z) * right.z;
  return lateral * toeSign > 0;
}
