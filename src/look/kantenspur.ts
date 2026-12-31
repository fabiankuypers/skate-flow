/**
 * src/look/kantenspur.ts: Gebrauchsspuren an jeder Rampenkante. Neben dem Rohr liegt eine dunkle Fuge, davor und dahinter Wachs und
 * Metallabrieb. So hebt sich die Kante auch in hellem Beton und im Abendlicht ab. Nur flache Auflagen, nichts steht über.
 */
import type { BuiltLevel, BuiltRail } from '../levels/types';
import type { Kit, P3 } from './kit';

/** Breite der Spur auf dem Deck und auf der Rampe, in m. */
const DECK = 0.36, FLANKE = 0.5, WACHS = '#2b2622';

/** Halbmesser und Höhe der Rampe unter einer Kante. */
function rampe(built: BuiltLevel, id: string): { r: number; h: number } | null {
  for (const p of built.def.primitives) {
    const q = p as unknown as Record<string, unknown>, ids = [q.copingRailId, ...((q.copingRailIds ?? q.rimRailIds ?? []) as unknown[])];
    if (!ids.includes(id)) continue;
    const r = q.radius ?? q.wallRadius ?? q.faceRadius, h = q.copingHeight ?? q.depth ?? q.wallHeight ?? q.wand ?? q.rimHeight;
    return typeof r === 'number' && typeof h === 'number' ? { r, h } : null;
  }
  return null;
}

/** Eine Kante: Punkte, Querrichtung je Punkt, auf welcher Seite das Deck liegt. */
function kante(k: Kit, built: BuiltLevel, rail: BuiltRail): void {
  const pts = rail.points, n = pts.length, zu = rail.closed && Math.hypot(pts[0]!.x - pts[n - 1]!.x, pts[0]!.z - pts[n - 1]!.z) < 0.05;
  const quer = pts.map((_, i): readonly [number, number] => {
    const a = pts[i > 0 ? i - 1 : zu ? n - 2 : 0]!, b = pts[i < n - 1 ? i + 1 : zu ? 1 : n - 1]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return [(b.z - a.z) / l, -(b.x - a.x) / l];
  });
  const form = rampe(built, rail.id);
  let weg = 0;
  for (let i = 0; i + 1 < n; i++) {
    const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b.x - a.x, b.z - a.z), qa = quer[i]!, qb = quer[i + 1]!, u0 = weg, u1 = weg + l;
    weg += l;
    if (l < 0.05 || Math.abs(a.y - b.y) > 0.02) continue;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, sx = (qa[0] + qb[0]) / 2, sz = (qa[1] + qb[1]) / 2;
    const deck = (s: number): number | null => k.boden.hoehe(mx + sx * s * 0.2, a.y, mz + sz * s * 0.2);
    const hoch = [-1, 1].map((s) => ({ s, y: deck(s) }));
    /** Vier Ecken nach oben oder zur Rampe hin gerichtet. */
    const streif = (s: number, d0: number, y0: number, d1: number, y1: number, v0: number, v1: number, auf: number): void => {
      const A: P3 = [a.x + qa[0] * s * d0, a.y + y0, a.z + qa[1] * s * d0], B: P3 = [b.x + qb[0] * s * d0, a.y + y0, b.z + qb[1] * s * d0];
      const C: P3 = [b.x + qb[0] * s * d1, a.y + y1, b.z + qb[1] * s * d1], D: P3 = [a.x + qa[0] * s * d1, a.y + y1, a.z + qa[1] * s * d1];
      const na: P3 = [qa[0] * s * Math.sqrt(1 - auf * auf), auf, qa[1] * s * Math.sqrt(1 - auf * auf)], nb: P3 = [qb[0] * s * Math.sqrt(1 - auf * auf), auf, qb[1] * s * Math.sqrt(1 - auf * auf)];
      if (s > 0) k.poly('edge', [A, B, C, D], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], WACHS, { normals: [na, nb, nb, na], shadow: false });
      else k.poly('edge', [B, A, D, C], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]], WACHS, { normals: [nb, na, na, nb], shadow: false });
    };
    for (const { s, y } of hoch) {
      if (y !== null) { streif(s, 0, y - a.y + 0.005, DECK, y - a.y + 0.005, 2, 3, 1); continue; }
      // Rampenseite nur, wenn gegenüber wirklich das Deck liegt und die Form bekannt ist
      if (!form || hoch.every((q) => q.y === null)) continue;
      const waag = (t: number): number => { const g = Math.min(form.r, Math.max(0, form.r - (form.h - t))); return Math.sqrt(Math.max(0, form.r * form.r - g * g)); };
      const stelle = (t: number): readonly [number, number, number] => { const g = Math.min(1, Math.max(0, (form.r - (form.h - t)) / form.r)); return [waag(0) - waag(t), t, g]; };
      const T = [0.03, 0.17, FLANKE].map(stelle);
      for (let j = 0; j < 2; j++) { const [p, q] = [T[j]!, T[j + 1]!]; streif(s, p[0] + 0.013, -p[1], q[0] + 0.013, -q[1], 2 + (j ? 0.4 : 0.1), j ? 3 : 2.4, Math.min(0.95, p[2])); }
    }
  }
}

export function kantenspuren(k: Kit, built: BuiltLevel): void {
  for (const r of built.rails) if (r.kind === 'coping') kante(k, built, r);
}
