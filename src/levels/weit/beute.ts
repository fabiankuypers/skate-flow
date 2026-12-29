/**
 * src/levels/weit/beute.ts: was überall herumliegt. Sammelstücke schweben über Schienen, Fernleinen und den Flugbahnen der Schleudern,
 * Krempel steht in Grüppchen auf dem Boden und den Dächern zum Umfahren, dazwischen ein paar Wunderkisten.
 * Rein aus der Karte gerechnet und immer gleich: Fahrkern und Bild lesen dieselbe Liste.
 */
import { TUNING as T } from '../../core/tuning';
import { createRng } from '../../core/rng';
import type { Vec3 } from '../../core/types';
import { createLevelRaycaster } from '../lib/bvh';
import type { BuiltLevel } from '../types';

export interface Beute {
  readonly art: 'stueck' | 'krempel';
  /** Mitte des Stücks, bei Krempel der Fußpunkt. */
  readonly pos: Vec3;
  /** Krempel: welche der vier Sorten des Ortes, Drehung in rad. */
  readonly sorte: number;
  readonly yaw: number;
}
export interface Beutezug {
  readonly stuecke: readonly Beute[];
  /** Fußpunkte der Wunderkisten. */
  readonly kisten: readonly Vec3[];
}

/** Abstände in Metern: Stücke auf Fernleinen und auf kurzen Schienen, Höhe über der Schiene. */
const FERN_M = 6, NAH_M = 3.2, UEBER_M = 0.95;
const GRUPPEN = 26, GRUPPEN_RUHIG = 8, GRUPPE_ABSTAND = 11, KISTEN = 6, KISTE_ABSTAND = 26;
const d2 = (a: Vec3, b: Vec3): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;

/** Kisten verändern den Sprung, also liegen sie nie dort, wo man gerade Anlauf nimmt oder landet: Meter vor und hinter der Kante, um Schleuderziele. */
const ANLAUF_M = 25, AUSLAUF_M = 14, ZIEL_M = 14;
/** Tiefer beginnt überall das Wasser. */
const NASS_Y = -0.5;
/** Größere Schleudern sind weiche Böden unter der ganzen Karte. */
const WOLKENMEER_M2 = 4000;

type Kasten = { readonly [k in 'x' | 'y' | 'z']: readonly [number, number] };
const ganz = (b?: Partial<Kasten>): Kasten | null => (b?.x && b.y && b.z ? { x: b.x, y: b.y, z: b.z } : null);

/** Liegt der Punkt im Anlauf oder Auslauf eines Dachsprungs oder am Ziel einer Schleuder? */
export function imWeg(built: BuiltLevel, p: Vec3): boolean {
  for (const l of built.def.launchers ?? []) if (Math.abs(l.to.y - p.y) < 3 && Math.hypot(l.to.x - p.x, l.to.z - p.z) < ZIEL_M) return true;
  for (const g of built.def.gaps) {
    const r = g.rule;
    if (r.kind !== 'airBoxToBox') continue;
    const ab = ganz(r.start), an = ganz(r.land);
    if (!ab || !an || ab.y[1] - ab.y[0] > 6) continue;
    for (const [a, b, auf] of [[ab, an, ANLAUF_M], [an, ab, r.eitherDirection ? ANLAUF_M : AUSLAUF_M]] as const) {
      if (p.y < a.y[0] - 1 || p.y > a.y[1] + 1) continue;
      for (const [q, h] of [['x', 'z'], ['z', 'x']] as const) {
        // Die Kante zeigt in Richtung der Achse, auf der sich die Flächen nicht überlappen.
        const vor = b[q][0] >= a[q][1] - 1.3 ? 1 : b[q][1] <= a[q][0] + 1.3 ? -1 : 0;
        const lo = Math.max(a[h][0], b[h][0]), hi = Math.min(a[h][1], b[h][1]), rand = (hi - lo) * 0.2;
        if (!vor || hi <= lo || p[h] < lo + rand || p[h] > hi - rand) continue;
        const weg = vor > 0 ? a[q][1] - p[q] : p[q] - a[q][0];
        if (weg > -1 && weg < auf) return true;
      }
    }
  }
  return false;
}

/** Turnier: Es liegt nichts herum. */
const LEER: Beutezug = { stuecke: [], kisten: [] };
const FERTIG = { voll: new WeakMap<BuiltLevel, Beutezug>(), ruhig: new WeakMap<BuiltLevel, Beutezug>() };

/** crazy = false: der normale Modus. Beute nur an den Fernleinen und Flugbahnen, wenig Krempel, keine Kisten. Ubud behält seine Bananen. */
export function beutezug(built: BuiltLevel, crazy: boolean | 'leer' = true): Beutezug {
  if (crazy === 'leer') return LEER;
  const m = crazy ? FERTIG.voll : FERTIG.ruhig;
  let b = m.get(built);
  if (!b) {
    // Im Kinobild einer Zeitlupe (LevelDef.zeitlupen) liegt nichts vor dem Fahrer.
    const frei = (e: Beute): boolean => !(built.def.zeitlupen ?? []).some((r) => e.pos.x > r.x[0] && e.pos.x < r.x[1] && e.pos.y > r.y[0] && e.pos.y < r.y[1] && e.pos.z > r.z[0] && e.pos.z < r.z[1]), alle = lege(built, crazy);
    m.set(built, (b = { ...alle, stuecke: alle.stuecke.filter(frei) }));
  }
  return b;
}

function lege(built: BuiltLevel, crazy: boolean): Beutezug {
  if (!built.def.welt) return { stuecke: [], kisten: [] };
  const rng = createRng(4711), out: Beute[] = [], ray = createLevelRaycaster(built.collider);
  const stueck = (x: number, y: number, z: number): void => {
    const pos = { x, y, z };
    if (!out.some((e) => d2(e.pos, pos) < 2.2)) out.push({ art: 'stueck', pos, sorte: 0, yaw: 0 });
  };
  // Über den Schienen: Fernleinen ganz, kurze Schienen jede zweite.
  // Verbindungsstücke (kleid) kommen zuletzt dran: Alles, was vorher lag, bleibt an seinem Platz.
  const alt = built.rails.filter((r) => !r.kleid), neu = built.rails.filter((r) => r.kleid);
  [...alt, ...neu].forEach((r, i) => {
    const fern = r.zug !== undefined || r.strom !== undefined;
    if (!fern && !crazy && built.def.id !== 'ubud') return;
    if (!fern && (r.kind === 'coping' || r.length < 7 || (!r.kleid && i % 2 === 1))) return;
    const fest = r.beute, schritt = fern ? FERN_M : NAH_M;
    let s = 0, naechste = fest ? (fest[0] ?? Infinity) : fern ? 5 : 1.6, nr = 0;
    for (let j = 1; j < r.points.length; j++) {
      const a = r.points[j - 1]!, b = r.points[j]!, l = Math.sqrt(d2(a, b));
      while (naechste <= s + l && naechste < r.length - 1) {
        const t = (naechste - s) / l;
        stueck(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + UEBER_M, a.z + (b.z - a.z) * t);
        naechste = fest ? (fest[++nr] ?? Infinity) : naechste + schritt;
      }
      s += l;
    }
  });
  // Auf den Flugbahnen der Schleudern.
  for (const l of built.def.launchers ?? []) {
    // Wolkenmeer: Geworfen wird man dort, wo man hineinfällt, nicht aus der Mitte.
    if ((l.rect.x1 - l.rect.x0) * (l.rect.z1 - l.rect.z0) > WOLKENMEER_M2) continue;
    const g = T.F_SCHLEUDER_G, x = (l.rect.x0 + l.rect.x1) / 2, z = (l.rect.z0 + l.rect.z1) / 2;
    const vy = Math.sqrt(2 * g * Math.max(0.5, l.apex - l.y)), t = vy / g + Math.sqrt((2 * Math.max(0.1, l.apex - l.to.y)) / g);
    for (let q = 0.12; q < 0.95; q += 0.09) stueck(x + (l.to.x - x) * q, l.y + vy * q * t - (g / 2) * (q * t) ** 2 + 0.9, z + (l.to.z - z) * q);
  }
  const anSchiene = (rails: typeof alt, p: Vec3, r: number): boolean => rails.some((q) => q.segments.some((e) => {
    const ax = e.b.x - e.a.x, az = e.b.z - e.a.z, l2 = ax * ax + az * az || 1, t = Math.max(0, Math.min(1, ((p.x - e.a.x) * ax + (p.z - e.a.z) * az) / l2));
    return Math.abs(e.a.y + (e.b.y - e.a.y) * t - p.y) < 3 && Math.hypot(e.a.x + ax * t - p.x, e.a.z + az * t - p.z) < r;
  }));
  // Freie Plätze: von oben auf Boden und Dächer schauen.
  const box = built.def.welt.rect;
  const oben = built.bounds.max.y + 5;
  const platz = (r: number, schiene = r + 1.1): Vec3 | null => {
    const x = box.x0 + rng.next() * (box.x1 - box.x0), z = box.z0 + rng.next() * (box.z1 - box.z0);
    let o = { x, y: oben, z };
    // Fernleinen und Dächer liegen übereinander: mal die oberste, mal eine tiefere Fläche.
    let hit = ray.raycast(o, { x: 0, y: -1, z: 0 }, 200);
    if (hit && rng.next() < 0.4) {
      o = { x, y: hit.point.y - 0.4, z };
      hit = ray.raycast(o, { x: 0, y: -1, z: 0 }, 200) ?? hit;
    }
    if (!hit || hit.normal.y < 0.995 || hit.tag !== 'solid') return null;
    const p = { x, y: hit.point.y, z };
    if (p.y < NASS_Y) return null;
    if (p.y < (built.def.welt?.boden ?? -99) + 0.5 && (x < 0 || z < 0 || x > built.def.size.x || z > built.def.size.z)) return null;
    for (let i = 0; i < 8; i++) {
      const c = Math.cos((i * Math.PI) / 4), s = Math.sin((i * Math.PI) / 4);
      if (ray.raycast({ x, y: p.y + 0.5, z }, { x: c, y: 0, z: s }, r + 1.2)) return null;
      const b = ray.raycast({ x: x + c * r, y: p.y + 0.5, z: z + s * r }, { x: 0, y: -1, z: 0 }, 0.7);
      if (!b || Math.abs(b.point.y - p.y) > 0.02) return null;
    }
    if (ray.raycast({ x, y: p.y + 0.1, z }, { x: 0, y: 1, z: 0 }, 4.5)) return null;
    if (anSchiene(alt, p, schiene)) return null;
    for (const l of built.def.launchers ?? []) if (Math.abs(l.y - p.y) < 6 && x > l.rect.x0 - 3 && x < l.rect.x1 + 3 && z > l.rect.z0 - 3 && z < l.rect.z1 + 3) return null;
    if (Math.hypot(x - built.spawn.pos.x, z - built.spawn.pos.z) < 7) return null;
    return p;
  };
  const kisten: Vec3[] = [], mitten: Vec3[] = [];
  const kisteAb = Math.min(KISTE_ABSTAND, Math.min(box.x1 - box.x0, box.z1 - box.z0) * 0.23);
  for (let i = 0; crazy && i < 6000 && kisten.length < KISTEN; i++) {
    const q = platz(1.2, i > 4500 ? 3.5 : 5), p = q && !imWeg(built, q) ? q : null;
    // Die erste Kiste liegt nah am Start, damit man gleich eine findet.
    const nah = p && Math.hypot(p.x - built.spawn.pos.x, p.z - built.spawn.pos.z);
    if (p && (kisten.length > 0 || i > 4000 || (nah! < 34 && Math.abs(p.y - built.spawn.pos.y) < 3)) && !kisten.some((e) => d2(e, p) < kisteAb ** 2)) kisten.push(p);
  }
  for (let i = 0; i < 5000 && mitten.length < (crazy ? GRUPPEN : GRUPPEN_RUHIG); i++) {
    const p = platz(1.5);
    if (!p || mitten.some((e) => d2(e, p) < GRUPPE_ABSTAND ** 2) || kisten.some((e) => d2(e, p) < 25)) continue;
    const sorte = mitten.length % 4, n = 3 + rng.int(3), a0 = rng.next() * 6.3;
    for (let j = 0; j < n; j++) {
      const a = a0 + (j * Math.PI * 2) / n, r = j === 0 ? 0 : 1.05;
      out.push({ art: 'krempel', pos: { x: p.x + Math.cos(a) * r, y: p.y, z: p.z + Math.sin(a) * r }, sorte, yaw: rng.next() * 6.3 });
    }
    mitten.push(p);
  }
  // Liegt eine Kiste an einem Verbindungsstück, sucht sie sich zum Schluss einen anderen Platz.
  kisten.forEach((alte, i) => {
    for (let n = 0; anSchiene(neu, kisten[i]!, 3) && n < 4000; n++) {
      const q = platz(1.2, 5);
      if (q && !imWeg(built, q) && !anSchiene(neu, q, 3) && !kisten.some((e) => e !== alte && d2(e, q) < kisteAb ** 2) && !out.some((e) => d2(e.pos, q) < 9)) kisten[i] = q;
    }
  });
  return { stuecke: out.filter((e) => e.art === 'stueck' || !anSchiene(neu, e.pos, 1.4)), kisten };
}
