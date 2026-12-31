/**
 * src/levels/lib/runden.ts: Knicke im Schienenrohr als kurze Bögen. Nur für das Bild: Die Fahrlinie bleibt der Linienzug,
 * das Rohr weicht am Knick höchstens RUND_M nach innen ab, das ist weniger als seine eigene Dicke.
 */
import type { Vec3 } from '../../core/types';

const RUND_M = 0.045, SCHRITT = 0.12, LANG_M = 1.4;

export function runden(pts: readonly Vec3[], closed = false): Vec3[] {
  if (closed || pts.length < 3) return [...pts];
  const out: Vec3[] = [pts[0]!];
  for (let i = 1; i + 1 < pts.length; i++) {
    const v = pts[i]!, a = pts[i - 1]!, b = pts[i + 1]!, la = Math.hypot(v.x - a.x, v.y - a.y, v.z - a.z), lb = Math.hypot(b.x - v.x, b.y - v.y, b.z - v.z);
    const c = la * lb > 0 ? ((v.x - a.x) * (b.x - v.x) + (v.y - a.y) * (b.y - v.y) + (v.z - a.z) * (b.z - v.z)) / (la * lb) : 1, w = Math.acos(Math.max(-1, Math.min(1, c)));
    // Kaum sichtbare Knicke bleiben, echte Ecken (über 70 Grad) auch
    if (w < 0.045 || w > 1.22) { out.push(v); continue; }
    const t = Math.min(0.48 * la, 0.48 * lb, LANG_M, (2 * RUND_M) / Math.sin(w / 2)), n = Math.max(2, Math.ceil(w / SCHRITT));
    const p = { x: v.x + ((a.x - v.x) * t) / la, y: v.y + ((a.y - v.y) * t) / la, z: v.z + ((a.z - v.z) * t) / la }, q = { x: v.x + ((b.x - v.x) * t) / lb, y: v.y + ((b.y - v.y) * t) / lb, z: v.z + ((b.z - v.z) * t) / lb };
    for (let j = 0; j <= n; j++) { const s = j / n, r = 1 - s; out.push({ x: r * r * p.x + 2 * r * s * v.x + s * s * q.x, y: r * r * p.y + 2 * r * s * v.y + s * s * q.y, z: r * r * p.z + 2 * r * s * v.z + s * s * q.z }); }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}
