/**
 * src/flow/lips.ts: Copings mit ihrer Rampenseite. Trägt die Vert-Ebene, Spine und Hip Transfers
 * und den Acid Drop. Reine Geometrie, kein Zustand.
 */
import type { Vec3 } from '../core/types';
import type { BuiltLevel, BuiltRail } from '../levels/types';
import type { CollisionWorld } from '../sim/collision';
import { TUNING as T } from '../core/tuning';

export interface Lip {
  readonly rail: BuiltRail;
  readonly a: Vec3;
  readonly b: Vec3;
  /** Waagerechte Einheitsnormale, zeigt von der Wand in die Rampe. */
  readonly n: Vec3;
  readonly len: number;
  readonly first: boolean;
  readonly lastSeg: boolean;
}

export interface LipPoint {
  readonly lip: Lip;
  readonly point: Vec3;
  /** Waagerechter Abstand. */
  readonly dist: number;
  /** So weit liegt der Punkt über ein freies Ende hinaus (m). */
  readonly over: number;
}

/** Die Lippen je Karte und Kollisionswelt nur einmal: Beide ändern sich nie, und `gruppen` merkt sich die Reihen je Liste. */
const LIPPEN = new WeakMap<CollisionWorld, WeakMap<BuiltLevel, readonly Lip[]>>();
export function buildLips(level: BuiltLevel, col: CollisionWorld): readonly Lip[] {
  let je = LIPPEN.get(col);
  if (!je) LIPPEN.set(col, (je = new WeakMap()));
  let lips = je.get(level);
  if (!lips) je.set(level, (lips = findLips(level, col)));
  return lips;
}

function findLips(level: BuiltLevel, col: CollisionWorld): readonly Lip[] {
  const out: Lip[] = [];
  for (const rail of level.rails) {
    if (rail.kind !== 'coping') continue;
    rail.segments.forEach((s, i) => {
      const h = Math.hypot(s.tangent.x, s.tangent.z);
      if (h < 1e-6 || s.length < 1e-4) return;
      const nx = -s.tangent.z / h;
      const nz = s.tangent.x / h;
      const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2, mz = (s.a.z + s.b.z) / 2;
      for (const k of [1, -1]) {
        const n = { x: nx * k, y: 0, z: nz * k };
        const hit = col.raycast({ x: mx + n.x * 0.7, y: my - 0.2, z: mz + n.z * 0.7 }, { x: -n.x, y: 0, z: -n.z }, 1.1);
        if (!hit || hit.tag !== 'transition' || hit.front !== true) continue;
        if (hit.normal.x * n.x + hit.normal.z * n.z < 0.5) continue;
        // Bei einer Spine darf nicht die Nachbarrampe als eigene Seite gelten.
        if (Math.abs(hit.distance - 0.7) > 0.25) continue;
        out.push({ rail, a: s.a, b: s.b, n, len: Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z), first: i === 0 && !rail.closed, lastSeg: i === rail.segments.length - 1 && !rail.closed });
        break;
      }
    });
  }
  return out;
}

/** Nächster Punkt der Lippe in der Draufsicht. overrun: so viele Meter über freie Enden hinaus. */
export function onLip(lip: Lip, p: Vec3, overrun = 0): LipPoint {
  const dx = lip.b.x - lip.a.x, dz = lip.b.z - lip.a.z;
  const raw = ((p.x - lip.a.x) * dx + (p.z - lip.a.z) * dz) / (dx * dx + dz * dz);
  const o = overrun / lip.len;
  const t = Math.max(lip.first ? -o : 0, Math.min(lip.lastSeg ? 1 + o : 1, raw));
  const point = { x: lip.a.x + dx * t, y: lip.a.y + (lip.b.y - lip.a.y) * Math.max(0, Math.min(1, t)), z: lip.a.z + dz * t };
  const over = lip.first && raw < 0 ? -raw * lip.len : lip.lastSeg && raw > 1 ? (raw - 1) * lip.len : 0;
  return { lip, point, dist: Math.hypot(p.x - point.x, p.z - point.z), over };
}

/** Die Lippe, an der man gerade hochfährt oder fliegt. */
export function nearestLip(lips: readonly Lip[], p: Vec3, facing: Vec3, maxDist: number, below: number, above: number): LipPoint | null {
  let best: LipPoint | null = null;
  for (const lip of lips) {
    if (lip.n.x * facing.x + lip.n.z * facing.z < 0.3) continue;
    const c = onLip(lip, p);
    if (c.dist > maxDist || p.y < c.point.y - below || p.y > c.point.y + above) continue;
    if (!best || c.dist < best.dist) best = c;
  }
  return best;
}

export interface TransferTarget {
  readonly at: LipPoint;
  readonly timeS: number;
  /** Waagerechtes Tempo, das genau ankommt. */
  readonly vx: number;
  readonly vz: number;
  /** Nötiges Steigtempo beim Start. */
  readonly vy: number;
  readonly hip: boolean;
}

const clear = (col: CollisionWorld, p: Vec3, vx: number, vy: number, vz: number, g: number, t: number): boolean => {
  let from = { x: p.x, y: p.y + 0.15, z: p.z };
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const s = (t * i) / steps;
    const to = { x: p.x + vx * s, y: p.y + vy * s - (g / 2) * s * s + 0.15, z: p.z + vz * s };
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const len = Math.hypot(d.x, d.y, d.z);
    // Das letzte Stück endet an der Kante selbst, dort darf etwas berühren.
    if (col.raycast(from, d, i === steps ? Math.max(0, len - 0.4) : len)) return false;
    from = to;
  }
  return true;
};

/** Spine oder Hip: aus der Vert-Ebene (Normale h) zu einer anderen Lippe hinter der Wand. */
export function findTransfer(lips: readonly Lip[], col: CollisionWorld, pos: Vec3, vel: Vec3, h: Vec3, fromRail: string | null, launchSpeed: number): TransferTarget | null {
  const g = T.F_GRAV_VERT;
  let best: TransferTarget | null = null;
  let bestD = Infinity;
  const vhMax = Math.max(T.F_TRANSFER_VH_MIN, launchSpeed * T.F_TRANSFER_VH_FACTOR);
  for (const lip of lips) {
    if (lip.rail.id === fromRail) continue;
    const facing = lip.n.x * h.x + lip.n.z * h.z;
    if (facing > 0.95) continue;
    const yT = Math.max(lip.a.y, lip.b.y) + 0.02;
    const disc = vel.y * vel.y + 2 * g * (pos.y - yT);
    if (disc < 0) continue;
    const t = (vel.y + Math.sqrt(disc)) / g;
    if (t < T.F_TRANSFER_MIN_S) continue;
    const q = { x: pos.x + vel.x * t, y: pos.y, z: pos.z + vel.z * t };
    const c = onLip(lip, q);
    const tx = c.point.x + lip.n.x * T.F_VERT_PUSH, tz = c.point.z + lip.n.z * T.F_VERT_PUSH;
    const ox = tx - q.x, oz = tz - q.z;
    const d = Math.hypot(ox, oz);
    if (d > T.F_TRANSFER_MAX_M || d / t > vhMax || d >= bestD) continue;
    // Das Ziel liegt hinter der eigenen Wand, nie gegenüber in derselben Rampe.
    const behind = -((tx - pos.x) * h.x + (tz - pos.z) * h.z);
    if (behind < 0.05) continue;
    const vx = vel.x + ox / t, vz = vel.z + oz / t;
    // Echter Weg und echtes Tempo, nicht nur die Korrektur.
    if (Math.hypot(tx - pos.x, tz - pos.z) > T.F_TRANSFER_MAX_M || Math.hypot(vx, vz) > T.F_VMAX_HARD) continue;
    if (!clear(col, pos, vx, vel.y, vz, g, t)) continue;
    bestD = d;
    best = { at: c, timeS: t, vx, vz, vy: vel.y, hip: facing > -0.866 };
  }
  return best;
}

const GRUPPEN = new WeakMap<readonly Lip[], Map<Lip, number>>();
/** Lippen, die ohne Lücke aneinanderstoßen und in dieselbe Rampe zeigen, tragen dieselbe Nummer. */
function gruppen(lips: readonly Lip[]): Map<Lip, number> {
  const da = GRUPPEN.get(lips);
  if (da) return da;
  const m = new Map(lips.map((l, i) => [l, i] as const));
  const nah = (p: Vec3, q: Vec3): boolean => Math.hypot(p.x - q.x, p.z - q.z) < 0.7 && Math.abs(p.y - q.y) < 0.7;
  for (let i = 0; i < lips.length; i++) for (let j = i + 1; j < lips.length; j++) {
    const a = lips[i]!, b = lips[j]!, ga = m.get(a)!, gb = m.get(b)!;
    if (ga === gb || a.n.x * b.n.x + a.n.z * b.n.z < 0.3 || !(nah(a.a, b.a) || nah(a.a, b.b) || nah(a.b, b.a) || nah(a.b, b.b))) continue;
    for (const [l, g] of m) if (g === gb) m.set(l, ga);
  }
  GRUPPEN.set(lips, m);
  return m;
}

/**
 * Von Rampe zu Rampe mit derselben Blickrichtung: über die Lücke zur nächsten in der Reihe oder zu einer dahinter.
 * wunsch: gedrückte Seite entlang der Kante (Vorzeichen auf (h.z, -h.x)). korr: so viel Seittempo darf dazukommen.
 * vonSelbst: nur, wenn der Flug ohnehin über das Ende der eigenen Kante hinausführt.
 */
export function findRampe(lips: readonly Lip[], col: CollisionWorld, pos: Vec3, vel: Vec3, h: Vec3, fromRail: string | null, wunsch: number, korr: number, vonSelbst: boolean): TransferTarget | null {
  const g = T.F_GRAV_VERT;
  const e = { x: h.z, z: -h.x };
  const laengs = (p: Vec3): number => (p.x - pos.x) * e.x + (p.z - pos.z) * e.z;
  const vs = vel.x * e.x + vel.z * e.z;
  let eigen: Lip | null = null, nah = Infinity;
  for (const l of lips) {
    if (l.rail.id !== fromRail || l.n.x * h.x + l.n.z * h.z < 0.5) continue;
    const d = onLip(l, pos).dist;
    if (d < nah) { nah = d; eigen = l; }
  }
  if (!eigen) return null;
  const nr = gruppen(lips), gr = nr.get(eigen);
  let von = Infinity, bis = -Infinity;
  for (const l of lips) if (nr.get(l) === gr) for (const p of [l.a, l.b]) { von = Math.min(von, laengs(p)); bis = Math.max(bis, laengs(p)); }
  const flug = (y: number, vy = vel.y): number => { const d = vy * vy + 2 * g * (pos.y - y); return d < 0 ? -1 : (vy + Math.sqrt(d)) / g; };
  const heim = vs * Math.max(0, flug(eigen.a.y));
  // Auch wer so knapp vor dem Ende aufkäme, dass er gleich seitlich hinausrollt, will hinüber.
  const rest = Math.abs(vs) < T.F_RAMPE_MIN_V ? -0.2 : Math.abs(vs) * 0.3;
  const hinaus = heim > bis - rest ? 1 : heim < von + rest ? -1 : 0;
  if (vonSelbst && hinaus === 0) return null;
  let best: TransferTarget | null = null, bestK = Infinity;
  for (const lip of lips) {
    if (nr.get(lip) === gr) continue;
    const facing = lip.n.x * h.x + lip.n.z * h.z;
    if (facing < 0.7) continue;
    const a = laengs(lip.a), b = laengs(lip.b), lo = Math.min(a, b), hi = Math.max(a, b);
    if (hi - lo < 0.5) continue;
    // Rechts oder links davon, oder genau dahinter.
    const seite = lo > bis - 0.7 ? 1 : hi < von + 0.7 ? -1 : 0;
    if (seite === 0 ? vonSelbst : !(seite === wunsch || (Math.abs(vs) >= T.F_RAMPE_MIN_V && Math.sign(vs) === seite && wunsch !== -seite))) continue;
    if (vonSelbst && seite !== hinaus) continue;
    const rand = Math.min(1.2, (hi - lo) * 0.3);
    // Über eine weite Lücke hilft etwas mehr Höhe: Dann reicht ein ruhigeres Seittempo.
    for (let hub = 0; hub <= T.F_RAMPE_HUB; hub += 1.5) {
      const vy = vel.y + hub, t = flug(Math.max(lip.a.y, lip.b.y) + 0.02, vy);
      if (t < T.F_TRANSFER_MIN_S) continue;
      const ziel = Math.max(lo + rand, Math.min(hi - rand, vs * t)), k = (ziel - a) / (b - a);
      const point = { x: lip.a.x + (lip.b.x - lip.a.x) * k, y: lip.a.y + (lip.b.y - lip.a.y) * k, z: lip.a.z + (lip.b.z - lip.a.z) * k };
      const ox = point.x + lip.n.x * T.F_VERT_PUSH - pos.x, oz = point.z + lip.n.z * T.F_VERT_PUSH - pos.z;
      const vor = ox * h.x + oz * h.z, weg = Math.hypot(ox, oz);
      // Dahinter ja, gegenüber in derselben Rampe nein.
      if (vor > 1.5 || vor < -T.F_TRANSFER_MAX_M || (seite === 0 && vor > -1) || weg > T.F_RAMPE_MAX_M) continue;
      const vx = ox / t, vz = oz / t, dazu = Math.hypot(vx - vel.x, vz - vel.z);
      if (dazu > korr || Math.hypot(vx, vz) > T.F_VMAX_HARD) continue;
      const kosten = dazu + weg * 0.05 + hub * 0.6;
      if (kosten >= bestK || !clear(col, pos, vx, vy, vz, g, t)) continue;
      bestK = kosten;
      best = { at: { lip, point, dist: weg, over: 0 }, timeS: t, vx, vz, vy, hip: false };
    }
  }
  return best;
}

/**
 * Aus freiem Flug über eine Lippe hinweg in ihre Rampe. Zuerst zählt die Rampe geradeaus. Liegt dort keine, lenkt der
 * Flug zur nächsten, die ungefähr in Flugrichtung liegt oder ganz nah ist.
 */
export function findAcidDrop(lips: readonly Lip[], col: CollisionWorld, pos: Vec3, vel: Vec3, facing: Vec3): TransferTarget | null {
  const g = T.F_GRAV_VERT;
  const vh = Math.hypot(vel.x, vel.z);
  const fh = Math.hypot(facing.x, facing.z) || 1;
  const dx = vh > 1 ? vel.x / vh : facing.x / fh, dz = vh > 1 ? vel.z / vh : facing.z / fh;

  /** Flug zum Punkt p der Lippe, oder null, wenn er nicht zu schaffen ist. */
  const reach = (lip: Lip, p: Vec3): TransferTarget | null => {
    const ox = p.x + lip.n.x * T.F_VERT_PUSH - pos.x, oz = p.z + lip.n.z * T.F_VERT_PUSH - pos.z;
    const s = Math.hypot(ox, oz);
    if (s < 0.05 || s > T.F_TRANSFER_MAX_M || (lip.n.x * ox + lip.n.z * oz) / s < 0.05) return null;
    const y = p.y + 0.05;
    const t0 = Math.max(s / Math.max(vh, T.F_ALIGN_VH), T.F_ACID_MIN_S);
    const vy = Math.max(vel.y, (y - pos.y + (g / 2) * t0 * t0) / t0);
    if (vy > vel.y && vy > T.F_ACID_POP * 2) return null;
    // Wer schneller steigt als nötig, ist länger unterwegs: Ankunft im Sinkflug neu rechnen.
    const t = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (pos.y - y)))) / g;
    const vx = ox / t, vz = oz / t;
    if (!clear(col, pos, vx, vy, vz, g, t)) return null;
    return { at: { lip, point: p, dist: s, over: 0 }, timeS: t, vx, vz, vy, hip: false };
  };

  let best: TransferTarget | null = null;
  let bestS = Infinity;
  for (const lip of lips) {
    if (lip.n.x * dx + lip.n.z * dz < 0.05) continue;
    const ex = lip.b.x - lip.a.x, ez = lip.b.z - lip.a.z;
    const det = dx * -ez + dz * ex;
    if (Math.abs(det) < 1e-6) continue;
    const rx = lip.a.x + lip.n.x * T.F_VERT_PUSH - pos.x, rz = lip.a.z + lip.n.z * T.F_VERT_PUSH - pos.z;
    const s = (rx * -ez + rz * ex) / det;
    const u = (dx * rz - dz * rx) / det;
    if (u < 0 || u > 1 || s < 0.05 || s >= bestS) continue;
    const t = reach(lip, { x: lip.a.x + ex * u, y: lip.a.y + (lip.b.y - lip.a.y) * u, z: lip.a.z + ez * u });
    if (!t) continue;
    bestS = s;
    best = t;
  }
  if (best) return best;

  const cone = Math.cos((T.F_ALIGN_CONE_DEG * Math.PI) / 180);
  for (const lip of lips) {
    // Dorthin schauen, wo man ohnehin hintreibt, sonst zieht es an der Lippe entlang zurück.
    const c = onLip(lip, { x: pos.x + vel.x * 0.35, y: pos.y, z: pos.z + vel.z * 0.35 });
    const ox = c.point.x - pos.x, oz = c.point.z - pos.z;
    const s = Math.hypot(ox, oz);
    const cos = s > 1e-3 ? (ox * dx + oz * dz) / s : 1;
    if (s > T.F_ALIGN_NEAR_M && cos < cone) continue;
    const cost = s * (2 - cos);
    if (cost >= bestS) continue;
    const t = reach(lip, c.point);
    if (!t) continue;
    bestS = cost;
    best = t;
  }
  return best;
}
