/**
 * src/look/rails.ts: alles, was Fahrlinien lesbar macht, als Regel für jede Map. Kein Aufruf je Schiene nötig: buildLookLevel
 * wendet dressRails auf alle Schienen und Kanten des Levels an.
 *
 * Regel für Anschlüsse: die ersten und letzten 2 m jeder Schiene und Kante tragen ein warm abgeriebenes Metallprofil, oben hell,
 * unten dunkel. Auf Kanten liegt es bündig, 12 cm breit, mit dunkler Fuge zur Fläche, und greift am freien Ende über die Stirn.
 * So hebt sich der Einstieg vor hellem Beton (dunkle Seite) und vor dunklem Dach (helle Seite) ab.
 */

import type { RectXZ } from '../core/types';
import type { Bruecke } from '../levels/lib/bruecken';
import { runden } from '../levels/lib/runden';
import type { BuiltLevel, BuiltRail, QuarterPipePrim } from '../levels/types';
import type { Kit, P3, Tint } from './kit';
import { dressLinien } from './linienkleid';
import type { LookId } from './surfaces';

export const END_M = 2;
/** Breite des hellen Streifens und der dunklen Fuge dahinter. */
export const LIP_TOP = 0.12, LIP_JOINT = 0.05, LIP_SIDE = 0.1;
/** Radius der Rohrhülse; ihr Scheitel liegt auf der Fahrlinie. */
export const LIP_R = 0.042;

type Pt = { readonly x: number; readonly y: number; readonly z: number };
const v = (p: Pt): P3 => [p.x, p.y, p.z];
const dist = (a: P3, b: P3): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const lerp = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Teilstück eines Linienzugs zwischen zwei Bogenlängen. */
export function cutPath(pts: readonly P3[], from: number, to: number): P3[] {
  const out: P3[] = [];
  let s = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!, l = dist(a, b);
    if (l < 1e-6) continue;
    const t0 = Math.max(0, (from - s) / l), t1 = Math.min(1, (to - s) / l);
    if (t0 < 1 && t1 > 0 && t1 > t0) {
      if (out.length === 0) out.push(lerp(a, b, t0));
      out.push(lerp(a, b, t1));
    }
    s += l;
  }
  return out;
}

const pathLength = (pts: readonly P3[]): number => pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1]!, p) : 0), 0);

/** Länge der Endstücke: 2 m, bei kurzen Schienen je 40 Prozent. */
const endLength = (len: number): number => Math.min(END_M, len * 0.4);

/** Anfang und Ende einer Schiene als Linienzug, jeweils vom freien Ende nach innen. */
export function railEndPaths(rail: BuiltRail): [P3[], P3[]] | null {
  if (rail.kind === 'coping' || rail.closed) return null;
  const pts = (rail.kind === 'rail' ? runden(rail.points) : rail.points).map(v), len = pathLength(pts);
  if (len < 0.6) return null;
  const e = endLength(len);
  return [cutPath(pts, 0, e), cutPath(pts, len - e, len).reverse()];
}

/** Liegt der Punkt in einem festen Quader der Map? */
function solidAt(built: BuiltLevel, x: number, y: number, z: number): boolean {
  return built.def.primitives.some((p) => {
    if (p.kind !== 'box' && p.kind !== 'building') return false;
    const y0 = p.y0 ?? 0;
    return x > p.rect.x0 && x < p.rect.x1 && z > p.rect.z0 && z < p.rect.z1 && y > y0 && y < y0 + p.height;
  });
}

/** Nach außen zeigende Richtung eines Kantenstücks, oder null, wenn beide Seiten voll sind. */
export function ledgeOut(built: BuiltLevel, a: P3, b: P3): P3 | null {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  if (len < 1e-3) return null;
  const o: P3 = [(b[2] - a[2]) / len, 0, -(b[0] - a[0]) / len];
  const m = lerp(a, b, 0.5);
  const inA = solidAt(built, m[0] + o[0] * 0.2, m[1] - 0.1, m[2] + o[2] * 0.2);
  const inB = solidAt(built, m[0] - o[0] * 0.2, m[1] - 0.1, m[2] - o[2] * 0.2);
  if (inA && inB) return null;
  return inA ? [-o[0], 0, -o[2]] : o;
}

/** Vier Ecken so ordnen, dass die Fläche in Richtung n zeigt. */
function facing(k: Kit, mat: LookId, p: readonly [P3, P3, P3, P3], n: P3, tint: Tint, uv0: readonly [number, number]): void {
  const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]] as const, w = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]] as const;
  const d = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
  k.quad(mat, d >= 0 ? p : [p[1], p[0], p[3], p[2]], tint, uv0);
}

/** Stahlwinkel auf der Strecke: gelber Lack an der Flanke, blanker Scheitel, heller Abrieb auf der Fläche. */
function middleStrip(k: Kit, a: P3, b: P3, o: P3, painted: boolean): void {
  const SIDE = 0.075, TOP = 0.055, OUT = 0.007, len = dist(a, b), s = a[0] + a[2];
  const P = (q: P3, out: number, y: number): P3 => [q[0] + o[0] * out, q[1] + y, q[2] + o[2] * out];
  const up: P3 = [0, 1, 0];
  facing(k, 'nosing', [P(a, OUT, -SIDE), P(b, OUT, -SIDE), P(b, OUT, OUT), P(a, OUT, OUT)], o, '#ffffff', [s, 0]);
  facing(k, 'nosing', [P(a, OUT, OUT), P(b, OUT, OUT), P(b, -TOP, OUT), P(a, -TOP, OUT)], up, '#ffffff', [s, SIDE]);
  facing(k, 'nosing', [P(b, 0, -SIDE), P(a, 0, -SIDE), P(a, OUT, -SIDE), P(b, OUT, -SIDE)], [0, -1, 0], '#ffffff', [s, 0]);
  if (!painted) return;
  // Abrieb: uv.y läuft von der Kante nach innen.
  const flip = o[2] * (b[0] - a[0]) - o[0] * (b[2] - a[2]) < 0;
  const [p, q] = flip ? [b, a] : [a, b];
  const uv: [number, number][] = [[0, 0], [len, 0], [len, 1], [0, 1]];
  // Der Streifen läuft an beiden Enden auf die Breite des Anschlussprofils zu.
  const taper = Math.min(1.4, len * 0.3), W = LIP_TOP + LIP_JOINT;
  const cuts: [number, number][] = [[0, W], [taper, 0.36], [len - taper, 0.36], [len, W]];
  for (let i = 0; i < 3; i++) {
    const [s0, w0] = cuts[i]!, [s1, w1] = cuts[i + 1]!, A = lerp(p, q, s0 / len), B = lerp(p, q, s1 / len);
    k.poly('edge', [P(A, -TOP, 0.004), P(B, -TOP, 0.004), P(B, -w1, 0.004), P(A, -w0, 0.004)], [[s0, 0], [s1, 0], [s1, 1], [s0, 1]], '#ddcfb3');
  }
  k.poly('edge', [P(q, 0.004, -SIDE), P(p, 0.004, -SIDE), P(p, 0.004, -0.22), P(q, 0.004, -0.22)], uv, '#cfc2a8');
}

/** Anschlussprofil auf einer Kante. pts läuft vom freien Ende nach innen. */
function ledgeEnd(k: Kit, built: BuiltLevel, pts: readonly P3[]): void {
  const OUT = 0.012, Y = 0.009, WORN = 0.028, up: P3 = [0, 1, 0];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!, o = ledgeOut(built, a, b);
    if (!o) continue;
    const s = a[0] + a[2];
    // Niedrige Podeste tragen nur einen schmalen Winkel, sonst wirkt die Flanke wie ein schwarzer Balken.
    const low = a[1] - floorAt(built, a[0] + o[0] * 0.3, a[2] + o[2] * 0.3) < 0.8, SIDE = low ? 0.055 : LIP_SIDE;
    const P = (q: P3, out: number, y: number): P3 => [q[0] + o[0] * out, q[1] + y, q[2] + o[2] * out];
    facing(k, 'lip', [P(a, OUT, Y), P(b, OUT, Y), P(b, -LIP_TOP, Y), P(a, -LIP_TOP, Y)], up, '#ffffff', [s, 0]);
    facing(k, 'lip', [P(a, -LIP_TOP, Y - 0.001), P(b, -LIP_TOP, Y - 0.001), P(b, -LIP_TOP - LIP_JOINT, Y - 0.001), P(a, -LIP_TOP - LIP_JOINT, Y - 0.001)], up, '#0c0a08', [s, 0.2]);
    facing(k, 'lip', [P(a, OUT, -SIDE), P(b, OUT, -SIDE), P(b, OUT, Y - WORN), P(a, OUT, Y - WORN)], o, '#ffffff', [s, 0.4]);
    facing(k, 'lip', [P(a, OUT, Y - WORN), P(b, OUT, Y - WORN), P(b, OUT, Y), P(a, OUT, Y)], o, '#f2e6d8', [s, 2]);
    if (i > 0) continue;
    // Stirn: nur, wo die Kante wirklich ins Freie endet.
    const l = dist(a, b), e: P3 = [(a[0] - b[0]) / l, 0, (a[2] - b[2]) / l];
    if (solidAt(built, a[0] + e[0] * 0.15 - o[0] * 0.1, a[1] - 0.08, a[2] + e[2] * 0.15 - o[2] * 0.1)) continue;
    const E = (out: number, y: number, d: number): P3 => [a[0] + o[0] * out + e[0] * d, a[1] + y, a[2] + o[2] * out + e[2] * d];
    const w = -LIP_TOP - LIP_JOINT, H = low ? 0.1 : 0.34;
    facing(k, 'lip', [E(OUT, -H, 0.012), E(w, -H, 0.012), E(w, Y - 0.05, 0.012), E(OUT, Y - 0.05, 0.012)], e, '#ffffff', [s, 0.6]);
    facing(k, 'lip', [E(OUT, Y - 0.05, 0.012), E(w, Y - 0.05, 0.012), E(w, Y, 0.012), E(OUT, Y, 0.012)], e, '#f2e6d8', [s, 2]);
    facing(k, 'lip', [E(OUT, Y, 0.012), E(w, Y, 0.012), E(w, Y, 0), E(OUT, Y, 0)], up, '#ffffff', [s, 0]);
  }
}

/** Anschlussprofil auf einem Rohr: Hülse mit heller Oberseite, am freien Ende ein Kragen. */
function pipeEnd(k: Kit, pts: readonly P3[]): void {
  const c = pts.map((p): P3 => [p[0], p[1] + 0.004 - LIP_R, p[2]]);
  k.tube('lipPipe', c, LIP_R, 12, '#ffffff');
  const [a, b] = [c[0]!, c[1]!], l = dist(a, b), d = 0.07 / l;
  k.tube('lipPipe', [lerp(a, b, -d * 0.15), lerp(a, b, d)], LIP_R + 0.012, 12, '#ffffff');
}

/** Was den Boden unter einem Schienenende nicht schräg macht. */
const EBEN: ReadonlySet<string> = new Set(['box', 'building', 'ground', 'railPipe', 'prop', 'billboard', 'fountain', 'ledge']);

/** Grundriss einer Quarterpipe samt Deck. */
function quarterFeld(p: QuarterPipePrim): RectXZ {
  const d = p.copingLine + Math.sign(p.copingLine - p.footLine) * (p.deckDepth ?? 2), a = Math.min(p.footLine, d), b = Math.max(p.footLine, d), [s0, s1] = p.span;
  return p.facing === 'north' || p.facing === 'south' ? { x0: s0, x1: s1, z0: a, z1: b } : { x0: a, x1: b, z0: s0, z1: s1 };
}

/** Ist der Boden an (x, z) wegen dieses Bauteils schräg? Ein Meter Rand zählt mit. */
function schraegBei(p: BuiltLevel['def']['primitives'][number], x: number, z: number): boolean {
  if (EBEN.has(p.kind)) return false;
  if (p.kind === 'arcRamp') return Math.hypot(x - p.centre.x, z - p.centre.z) < p.copingR + Math.max(p.radius, p.deckDepth ?? 2) + 1;
  if (p.kind === 'spine') { const l = p.axis === 'x' ? x : z, q = p.axis === 'x' ? z : x; return l > p.span[0] - 1 && l < p.span[1] + 1 && Math.abs(q - p.centre) < p.gapWidth / 2 + p.radius + 1; }
  if (p.kind === 'rinne') return p.mitte.some((m) => Math.hypot(x - m.x, z - m.z) < p.breite / 2 + p.radius + 3);
  const r = 'rect' in p ? p.rect : p.kind === 'quarterPipe' ? quarterFeld(p) : null;
  return !r || (x > r.x0 - 1 && x < r.x1 + 1 && z > r.z0 - 1 && z < r.z1 + 1);
}

/** Fußplatten mit vier Schrauben unter jedem Rohrpfosten. Die Pfosten stecken verschmolzen in den Rohrteilen: Lage über die Punkte unter der Linie. */
function footPlates(kit: Kit, built: BuiltLevel): void {
  const verts: P3[] = [], gekleidet = new Set(built.def.rails.filter((r) => r.kleid).map((r) => r.id));
  for (const part of built.parts) {
    if (part.role !== 'rail') continue;
    const pos = part.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) verts.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  }
  for (const rail of built.rails) {
    if (rail.kind !== 'rail') continue;
    const feet: [x: number, z: number, y: number][] = [];
    // Erst grob auf den Kasten der Schiene und des Stücks eingrenzen: jeder Punkt gegen jedes Stück kostete im Kronenturm sechs Sekunden
    const nah = (n: readonly P3[], p: readonly { x: number; z: number }[]): P3[] => {
      const xs = p.map((q) => q.x), zs = p.map((q) => q.z);
      const x0 = Math.min(...xs) - 0.06, x1 = Math.max(...xs) + 0.06, z0 = Math.min(...zs) - 0.06, z1 = Math.max(...zs) + 0.06;
      return n.filter((q) => q[0] > x0 && q[0] < x1 && q[2] > z0 && q[2] < z1);
    };
    const hier = nah(verts, rail.points);
    for (let i = 0; i + 1 < rail.points.length; i++) {
      const a = rail.points[i]!, b = rail.points[i + 1]!;
      const lx = b.x - a.x, lz = b.z - a.z, l2 = lx * lx + lz * lz || 1;
      for (const [x, y, z] of nah(hier, [a, b])) {
        const t = Math.max(0, Math.min(1, ((x - a.x) * lx + (z - a.z) * lz) / l2));
        if (Math.hypot(a.x + lx * t - x, a.z + lz * t - z) > 0.05 || y > a.y + (b.y - a.y) * t - 0.15) continue;
        const f = feet.find((q) => Math.hypot(q[0] - x, q[1] - z) < 0.12);
        if (!f) feet.push([x, z, y]);
        else if (y < f[2]) f[2] = y;
      }
    }
    // Ein freies Ende dicht über ebenem Boden bekommt einen eigenen Pfosten, sonst hängt das Rohr in der Luft
    for (const q of rail.points.length > 1 ? [rail.points[0]!, rail.points[rail.points.length - 1]!] : []) {
      if (feet.some((f) => Math.hypot(f[0] - q.x, f[1] - q.z) < 1.3)) continue;
      if (gekleidet.has(rail.id) || built.def.primitives.some((p) => schraegBei(p, q.x, q.z))) continue;
      const auf = floorAt(built, q.x, q.z), y = auf < q.y ? auf : built.def.primitives.reduce((t, p) => (p.kind === 'ground' && q.x >= p.rect.x0 && q.x <= p.rect.x1 && q.z >= p.rect.z0 && q.z <= p.rect.z1 && p.y <= q.y ? Math.max(t, p.y) : t), -99);
      if (q.y - y < 0.09 || q.y - y > 1.4) continue;
      kit.tube('steel', [[q.x, y, q.z], [q.x, q.y - 0.06, q.z]], 0.035, 10, '#5a5c5c');
      feet.push([q.x, q.z, y]);
    }
    for (const [x, z, y] of feet) {
      kit.block('steel', x, y, z, 0.17, 0.014, 0.17, '#5f6162');
      kit.tube('steel', [[x, y + 0.012, z], [x, y + 0.03, z]], [0.052, 0.036], 10, '#4a4c4d', { shadow: false });
      kit.fuss.push([x, y, z, 0.085, 0.085, 0, 0.66, 0.2]);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) kit.block('galv', x + a * 0.06, y + 0.014, z + b * 0.06, 0.022, 0.014, 0.022, '#8f8a80');
    }
  }
}

/** Alle Schienen und Kanten eines Levels ausrüsten. */
export function dressRails(k: Kit, built: BuiltLevel): void {
  footPlates(k, built);
  dressLinien(k, built);
  const gekleidet = new Set(built.def.rails.filter((r) => r.kleid).map((r) => r.id));
  const authored = new Set(built.def.rails.map((r) => r.id));
  for (const rail of built.rails) {
    if (rail.kind === 'coping' || gekleidet.has(rail.id)) continue;
    const ends = railEndPaths(rail);
    if (rail.kind === 'rail') k.schienen.push((rail.closed ? rail.points : runden(rail.points)).map(v));
    if (rail.kind === 'ledge') {
      ends?.forEach((e) => ledgeEnd(k, built, e));
      const pts = rail.points.map(v), len = pathLength(pts), e = ends ? endLength(len) : 0;
      const mid = cutPath(pts, e, len - e);
      for (let i = 0; i + 1 < mid.length; i++) {
        const o = ledgeOut(built, mid[i]!, mid[i + 1]!);
        if (o && dist(mid[i]!, mid[i + 1]!) > 0.05) middleStrip(k, mid[i]!, mid[i + 1]!, o, authored.has(rail.id));
      }
    } else ends?.forEach((e) => pipeEnd(k, e));
  }
  built.bruecken.forEach((b, i) => selbstgebaut(k, built, b, i));
}

const BAND = ['#d9482b', '#2f8f83', '#e8b23a', '#3b6fb0', '#c94f86'] as const;
/** Bögen und Rohre, die Skater selbst angeschraubt haben: gebogenes Rohr, bunte Bänder an den Stößen, krumme Stützen. */
function selbstgebaut(k: Kit, built: BuiltLevel, b: Bruecke, nr: number): void {
  const p = b.rail.points.map((q): P3 => [q.x, q.y + 0.004 - LIP_R, q.z]), l = pathLength(p), farbe = BAND[nr % BAND.length]!;
  k.tube('lipPipe', p, LIP_R, 12, '#ffffff');
  for (const [von, bis] of [[0, 0.16], [l - 0.16, l], ...(b.art !== 'ecke' ? [[l * 0.5 - 0.06, l * 0.5 + 0.06]] : [])] as [number, number][]) k.tube('paint', cutPath(p, von, bis), LIP_R + 0.008, 12, farbe);
  if (b.art === 'ecke') {
    // Zwei Laschen halten den Bogen auf der Fläche.
    for (const t of [0.3, 0.7]) { const q = p[Math.round((p.length - 1) * t)]!; k.block('galv', q[0], q[1] - LIP_R - 0.004, q[2], 0.2, 0.02, 0.2, '#b9bdbb'); }
    return;
  }
  const n = Math.max(2, Math.round(l / 1.9));
  for (let i = 0; i <= n; i++) {
    const [q] = cutPath(p, Math.min(l - 0.02, Math.max(0.12, (l * i) / n)), l), y = q ? floorAt(built, q[0], q[2]) : 0;
    if (!q || q[1] - y < 0.12 || q[1] - y > 3) continue;
    const schief = ((nr * 7 + i * 3) % 5 - 2) * 0.025;
    k.tube('galv', [[q[0], q[1] - LIP_R * 0.5, q[2]], [q[0] + schief, y, q[2] - schief]], 0.026, 8, '#c4c8c6');
    k.block('steel', q[0] + schief, y, q[2] - schief, 0.2, 0.016, 0.2, '#45413c');
  }
}

// --- Zuführung: ein Belag, der auf eine Schiene zeigt ---------------------------------------------------------

/** Höhe der obersten ebenen Fläche an (x, z). */
export function floorAt(built: BuiltLevel, x: number, z: number): number {
  let top = 0;
  for (const p of built.def.primitives) {
    if (p.kind !== 'box' && p.kind !== 'building') continue;
    const r = p.rect;
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) top = Math.max(top, (p.y0 ?? 0) + p.height);
  }
  return top;
}

/** Weg vor einer Schiene: ihre Anfangskrümmung nach hinten verlängert, vom fernen Punkt bis zum Einstieg. */
export function approachPath(rail: BuiltRail, lengthM: number, atEnd = false): [x: number, z: number][] {
  const p = atEnd ? [...rail.points].reverse() : rail.points;
  const a = p[0]!, b = p[1]!, c = p[2];
  let h = Math.atan2(a.z - b.z, a.x - b.x), turn = 0;
  const l1 = Math.hypot(b.x - a.x, b.z - a.z);
  if (c) {
    const l2 = Math.hypot(c.x - b.x, c.z - b.z);
    let d = h - Math.atan2(b.z - c.z, b.x - c.x);
    d = Math.atan2(Math.sin(d), Math.cos(d));
    // Knicke sind keine Kurve.
    if (Math.abs(d) < 0.3) turn = d / ((l1 + l2) / 2);
  }
  h += (turn * l1) / 2;
  const n = Math.ceil(lengthM / 0.5), s = lengthM / n;
  const out: [number, number][] = [[a.x, a.z]];
  let x = a.x, z = a.z;
  for (let i = 0; i < n; i++) {
    h += (turn * s) / 2;
    x += Math.cos(h) * s;
    z += Math.sin(h) * s;
    h += (turn * s) / 2;
    out.push([x, z]);
  }
  return out.reverse();
}

export interface LeadStyle {
  readonly mat: LookId;
  readonly tint?: Tint;
  /** Breite am Anfang und am Einstieg. */
  readonly width: readonly [number, number];
  /** Farbe der Randlinien. */
  readonly line: Tint;
  readonly lengthM: number;
}

/** Belagwechsel, der auf den Einstieg einer Schiene zuführt: flach, folgt ihrer Richtung oder Krümmung. */
export function leadTo(k: Kit, built: BuiltLevel, railId: string, s: LeadStyle, atEnd = false): void {
  const rail = built.rails.find((r) => r.id === railId);
  if (!rail) return;
  const path = approachPath(rail, s.lengthM, atEnd), n = path.length - 1;
  const at = (i: number, off: number): { p: [number, number]; y: number } => {
    const a = path[Math.max(0, i - 1)]!, b = path[Math.min(n, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const p: [number, number] = [path[i]![0] - ((b[1] - a[1]) / l) * off, path[i]![1] + ((b[0] - a[0]) / l) * off];
    return { p, y: floorAt(built, p[0], p[1]) };
  };
  const step = s.lengthM / n;
  for (let i = 0; i < n; i++) {
    const w0 = (s.width[0] + (s.width[1] - s.width[0]) * (i / n)) / 2, w1 = (s.width[0] + (s.width[1] - s.width[0]) * ((i + 1) / n)) / 2;
    const strip = (l0: number, r0: number, l1: number, r1: number, mat: LookId, tint: Tint, lift: number): void => {
      const c = [at(i, r0), at(i + 1, r1), at(i + 1, l1), at(i, l0)] as const;
      const y = c[0].y;
      // An Stufen und Rampen bricht das Band ab.
      if (c.some((q) => Math.abs(q.y - y) > 0.01)) return;
      const q = c.map((e): P3 => [e.p[0], y + lift, e.p[1]]) as [P3, P3, P3, P3];
      k.poly(mat, q, [[i * step, r0], [(i + 1) * step, r1], [(i + 1) * step, l1], [i * step, l0]], tint, { normal: [0, 1, 0], shadow: false });
    };
    strip(-w0, w0, -w1, w1, s.mat === 'concRaw' ? 'anstrich' : s.mat, s.tint ?? '#ffffff', 0.01);
    for (const e of [-1, 1]) strip(e * w0 - 0.045, e * w0 + 0.045, e * w1 - 0.045, e * w1 + 0.045, 'paint', s.line, 0.013);
  }
}
