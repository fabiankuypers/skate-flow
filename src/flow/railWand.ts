/** src/flow/railWand.ts: Rails als Hindernis. Sie haben keine eigene Kollisionsfläche, sonst bliebe man beim Grinden an ihnen hängen. */
import type { Vec3 } from '../core/types';
import type { BuiltRail } from '../levels/types';

export interface RailTreffer {
  readonly id: string;
  /** Waagerecht, von der Rail zum Körper. */
  readonly n: Vec3;
  readonly point: Vec3;
  readonly tief: number;
}

/** Umriss jeder Rail in der Draufsicht (x0, x1, z0, z1), je Liste einmal gerechnet: Fast alle Rails sind weit weg, ihre Segmente muss niemand ansehen. */
const UMRISSE = new WeakMap<readonly BuiltRail[], Float64Array>();
function umrisse(rails: readonly BuiltRail[]): Float64Array {
  let u = UMRISSE.get(rails);
  if (u) return u;
  UMRISSE.set(rails, (u = new Float64Array(rails.length * 4)));
  rails.forEach((rail, i) => {
    const x = rail.segments.flatMap((g) => [g.a.x, g.b.x]), z = rail.segments.flatMap((g) => [g.a.z, g.b.z]);
    u!.set([Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)], i * 4);
  });
  return u;
}

/** Die nächste Rail zwischen von und bis Metern über den Füßen, in die sich der Körper (Radius r) gerade hineinbewegt. */
export function railImWeg(rails: readonly BuiltRail[], p: Vec3, v: Vec3, r: number, von: number, bis: number): RailTreffer | null {
  let best: RailTreffer | null = null;
  const u = umrisse(rails);
  for (let i = 0; i < rails.length; i++) {
    if (u[i * 4]! - r > p.x || u[i * 4 + 1]! + r < p.x || u[i * 4 + 2]! - r > p.z || u[i * 4 + 3]! + r < p.z) continue;
    for (const g of rails[i]!.segments) {
      const { a, b } = g;
      if (Math.min(a.x, b.x) - r > p.x || Math.max(a.x, b.x) + r < p.x || Math.min(a.z, b.z) - r > p.z || Math.max(a.z, b.z) + r < p.z) continue;
      const ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz;
      if (l2 < 1e-6) continue;
      const k = ((p.x - a.x) * ux + (p.z - a.z) * uz) / l2;
      // Am Ende vorbei: die Stirn hält niemanden auf.
      if (k < 0 || k > 1) continue;
      const q = { x: a.x + ux * k, y: a.y + (b.y - a.y) * k, z: a.z + uz * k };
      if (q.y < p.y + von || q.y > p.y + bis) continue;
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      // Genau auf der Linie entscheidet die Herkunft.
      const l = Math.sqrt(l2), nx = -uz / l, nz = ux / l, seite = d > 1e-3 ? Math.sign(dx * nx + dz * nz) || 1 : -Math.sign(v.x * nx + v.z * nz) || 1;
      if (v.x * nx * seite + v.z * nz * seite >= 0) continue;
      if (!best || r - d > best.tief) best = { id: rails[i]!.id, n: { x: nx * seite, y: 0, z: nz * seite }, point: q, tief: r - d };
    }
  }
  return best;
}

/**
 * Weg der Füße von `alt` nach `p`: die Rail, die dabei berührt oder überquert wird. Die Seite kommt aus der Herkunft, deshalb rutscht
 * auch bei hohem Tempo niemand hindurch. Knicke einer Rail sind rund, nur ihre freien Enden lassen vorbei.
 */
export function railSperre(rails: readonly BuiltRail[], alt: Vec3, p: Vec3, r: number, von: number, bis: number, ohne: string | null = null): RailTreffer | null {
  let best: RailTreffer | null = null;
  const x0 = Math.min(alt.x, p.x) - r, x1 = Math.max(alt.x, p.x) + r, z0 = Math.min(alt.z, p.z) - r, z1 = Math.max(alt.z, p.z) + r;
  for (const rail of rails) {
    if (rail.id === ohne) continue;
    rail.segments.forEach((g, i) => {
      const { a, b } = g;
      if (Math.min(a.x, b.x) > x1 || Math.max(a.x, b.x) < x0 || Math.min(a.z, b.z) > z1 || Math.max(a.z, b.z) < z0) return;
      const ux = b.x - a.x, uz = b.z - a.z, l = Math.hypot(ux, uz);
      if (l < 1e-3) return;
      const tx = ux / l, tz = uz / l, nx = -tz, nz = tx;
      const q0 = (alt.x - a.x) * nx + (alt.z - a.z) * nz, q1 = (p.x - a.x) * nx + (p.z - a.z) * nz;
      const seite = Math.abs(q0) > 1e-4 ? Math.sign(q0) : -Math.sign(q1 - q0) || 1;
      if ((q1 - q0) * seite >= 0 || q1 * seite >= r) return;
      const s = (p.x - a.x) * tx + (p.z - a.z) * tz;
      // Innen am Knick reicht das Stück etwas weiter, am freien Ende nicht.
      const vorn = rail.closed || i > 0 ? r * 0.5 : 0, hinten = rail.closed || i < rail.segments.length - 1 ? r * 0.5 : 0;
      if (s < -vorn || s > l + hinten) return;
      const y = a.y + (b.y - a.y) * Math.max(0, Math.min(1, s / l));
      if (y < p.y + von || y > p.y + bis) return;
      const tief = r - q1 * seite;
      if (!best || tief > best.tief) best = { id: rail.id, n: { x: nx * seite, y: 0, z: nz * seite }, point: { x: p.x - nx * q1, y, z: p.z - nz * q1 }, tief };
    });
  }
  return best;
}

/** Flache Rohre bis zur Höhe `hoch`: So weit hebt es den Fahrer beim Darüberrollen an, weich über `weit` Meter davor und dahinter. */
export function railBuckel(rails: readonly BuiltRail[], p: Vec3, weit: number, hoch: number): number {
  let best = 0;
  for (const rail of rails) for (const { a, b } of rail.segments) {
    if (Math.min(a.x, b.x) - weit > p.x || Math.max(a.x, b.x) + weit < p.x || Math.min(a.z, b.z) - weit > p.z || Math.max(a.z, b.z) + weit < p.z) continue;
    const ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz;
    if (l2 < 1e-6) continue;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * ux + (p.z - a.z) * uz) / l2)), h = a.y + (b.y - a.y) * k - p.y, d = Math.hypot(a.x + ux * k - p.x, a.z + uz * k - p.z) / weit;
    if (h > 0.02 && h < hoch && d < 1) best = Math.max(best, (h + 0.02) * (1 - d * d) ** 2);
  }
  return best;
}

/** Längs vor oder neben einer Rail: die Seite, zu der man an ihr vorbeirollt, und wie viel Abstand noch fehlt. vor = so weit wirkt sie schon vor ihrem Ende. */
export function railNeben(rails: readonly BuiltRail[], p: Vec3, v: Vec3, r: number, vor: number, von: number, bis: number): RailTreffer | null {
  let best: RailTreffer | null = null;
  const tempo = Math.hypot(v.x, v.z);
  if (tempo < 0.5) return null;
  const u = umrisse(rails), w = r + vor;
  for (let j = 0; j < rails.length; j++) {
    if (u[j * 4]! - w > p.x || u[j * 4 + 1]! + w < p.x || u[j * 4 + 2]! - w > p.z || u[j * 4 + 3]! + w < p.z) continue;
    const rail = rails[j]!;
    rail.segments.forEach((g, i) => {
      const { a, b } = g, m = r + vor;
      if (Math.min(a.x, b.x) - m > p.x || Math.max(a.x, b.x) + m < p.x || Math.min(a.z, b.z) - m > p.z || Math.max(a.z, b.z) + m < p.z) return;
      const ux = b.x - a.x, uz = b.z - a.z, l = Math.hypot(ux, uz);
      if (l < 1e-3) return;
      const tx = ux / l, tz = uz / l, s = (p.x - a.x) * tx + (p.z - a.z) * tz, laengs = (v.x * tx + v.z * tz) / tempo;
      if (Math.abs(laengs) < 0.75) return;
      // Vor dem freien Ende nur, wer darauf zurollt.
      const davor = laengs > 0 && i === 0 && !rail.closed ? vor : 0, danach = laengs < 0 && i === rail.segments.length - 1 && !rail.closed ? vor : 0;
      if (s < -davor || s > l + danach) return;
      const y = a.y + (b.y - a.y) * Math.max(0, Math.min(1, s / l));
      if (y < p.y + von || y > p.y + bis) return;
      const quer = (p.x - a.x) * -tz + (p.z - a.z) * tx, d = Math.abs(quer);
      if (d >= r) return;
      const seite = d > 0.02 ? Math.sign(quer) : Math.sign(v.x * -tz + v.z * tx) || 1;
      if (!best || r - d > best.tief) best = { id: rail.id, n: { x: -tz * seite, y: 0, z: tx * seite }, point: { x: p.x, y, z: p.z }, tief: r - d };
    });
  }
  return best;
}
