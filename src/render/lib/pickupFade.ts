/**
 * src/render/lib/pickupFade.ts: Sammelzeichen weichen der Fahrlinie. Ein Zeichen geht auf 25 Prozent Deckkraft, wenn es im Bild
 * vor dem Anfang oder Ende einer Schiene steht oder nah (unter 12 m) in der Bildmitte. Gilt für jede Map, das Sammelvolumen
 * bleibt unberührt.
 */

import type { Vec3 } from '../../core/types';
import type { BuiltRail } from '../../levels/types';

export const FADE_TO = 0.25;
const NEAR_M = 12, NEAR_SOFT_M = 2.5, TARGET_MAX_M = 45, RADIUS_M = 0.62;
/** Halbe Breite der Bildmitte als Tangens. */
const MIDDLE_X = 0.34, MIDDLE_Y = 0.26;

/** Anschlüsse, die sichtbar bleiben müssen: beide Enden und der Punkt 2 m dahinter. */
export function railTargets(rails: readonly BuiltRail[]): Vec3[] {
  const out: Vec3[] = [];
  for (const r of rails) {
    if (r.kind === 'coping' || r.closed || r.points.length < 2) continue;
    for (const pts of [r.points, [...r.points].reverse()]) {
      const a = pts[0]!, b = pts[1]!, l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, t = Math.min(1, 2 / l);
      out.push(a, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}

/** Zieldeckkraft eines Zeichens an p. m = Weltmatrix der Kamera (Spalten rechts, oben, rückwärts, Ort). */
export function pickupOpacity(p: Vec3, m: ArrayLike<number>, targets: readonly Vec3[]): number {
  const local = (q: Vec3): [number, number, number] => {
    const x = q.x - m[12]!, y = q.y - m[13]!, z = q.z - m[14]!;
    return [x * m[0]! + y * m[1]! + z * m[2]!, x * m[4]! + y * m[5]! + z * m[6]!, -(x * m[8]! + y * m[9]! + z * m[10]!)];
  };
  const [px, py, pz] = local(p);
  if (pz < 0.05) return FADE_TO;
  const u = px / pz, w = py / pz, r = RADIUS_M / pz;
  let hide = 0;
  if (Math.abs(u) < MIDDLE_X + r && Math.abs(w) < MIDDLE_Y + r) hide = Math.min(1, Math.max(0, (NEAR_M + NEAR_SOFT_M - pz) / NEAR_SOFT_M));
  for (const t of targets) {
    if (hide >= 1) break;
    const [tx, ty, tz] = local(t);
    if (tz < pz + 0.5 || tz > TARGET_MAX_M) continue;
    const d = Math.hypot(tx / tz - u, ty / tz - w) - r;
    // 1,2 Grad Abstand, danach weich auslaufend.
    hide = Math.max(hide, Math.min(1, Math.max(0, 1 - (d - 0.02) / 0.03)));
  }
  return 1 - (1 - FADE_TO) * hide;
}
