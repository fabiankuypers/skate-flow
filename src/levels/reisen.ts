/**
 * src/levels/reisen.ts: Rand-Portale und verrückte Flüge.
 *
 * Rand-Portal: ein Ring am Ende einer Rampenkante, wo sonst die Kombo aufhört. Wer hineingrindet, grindet am anderen Ring weiter.
 * Reise: Ein Gong, ein Wal oder zwei Krabben schicken den Fahrer auf eine feste, alberne Flugbahn. Unterwegs gehen Lufttricks, am Ende
 * steht er von selbst im Grind auf einer Leine und die Kombo läuft weiter. Fahrkern, Bild, Kamera und Ton lesen dieselbe Bahn.
 */
import type { Vec3 } from '../core/types';
import { torRinge, type TorRing } from './tore';
import type { BuiltRail } from './types';

/** vor: Die Reise beginnt schon so viele Meter vor dem Ende. */
export interface KantenEnde { readonly rail: string; readonly ende: 'anfang' | 'ende'; readonly vor?: number }
export interface RandTorDef { readonly id: string; readonly name: string; readonly a: KantenEnde; readonly b: KantenEnde }

/** [x, z, y, Sekunde]; 'knick' = hier prallt er ab, die Bahn hat eine Ecke. */
export type ReisePunkt = readonly [x: number, z: number, y: number, t: number, knick?: 'knick'];
export type ReiseArt = 'gong' | 'wal' | 'padel' | 'rutsche';
/** Durchfahrt: Wer bei z in Richtung dir (1 = wachsendes z) durch dieses Rechteck rollt oder springt, fliegt los. */
export interface TorStart { readonly tor: { readonly x0: number; readonly x1: number; readonly z: number; readonly y1: number }; readonly dir: 1 | -1 }
export interface ReiseDef {
  readonly id: string;
  readonly name: string;
  readonly art: ReiseArt;
  /** Ende einer Kante oder Leine, eine Fläche, gegen die man springt, oder ein Tor, durch das man fährt. */
  readonly start: KantenEnde | { readonly wand: string } | TorStart;
  readonly weg: readonly ReisePunkt[];
  /** Hier steht er danach im Grind: Meter ab dem ersten Punkt der Leine, Richtung, Tempo und Ankunft in Sekunden. */
  readonly ziel: { readonly rail: string; readonly s: number; readonly dir: 1 | -1; readonly tempo: number; readonly t: number };
  /** Feste Zuschauerkamera [x, z, y] von Sekunde bis Sekunde, sonst fliegt die Kamera hinterher. mitte: Dorthin schaut sie halb, halb zum Fahrer; mit fest nur dorthin. */
  readonly kamera?: readonly { readonly von: number; readonly bis: number; readonly ort: readonly [number, number, number]; readonly mitte?: readonly [number, number, number]; readonly fest?: true }[];
  /** Von Sekunde bis Sekunde rutscht er in einer Rinne: Die Fliehkraft drückt ihn an die Wand, im Looping steht er kopfüber. */
  readonly rutsche?: readonly [number, number];
  /** Er steckt im Bauch und ist nicht zu sehen. */
  readonly verdeckt?: readonly [number, number];
  /** Zählt zugleich als diese Station der Runde. */
  readonly station?: string;
}

/** Punkt und Fahrtrichtung am Ende einer Schiene; raus = über das Ende hinaus. */
export function endeVon(rails: readonly BuiltRail[], e: KantenEnde): { rail: BuiltRail; s: number; dir: 1 | -1; ort: Vec3; raus: Vec3 } | null {
  const r = rails.find((q) => q.id === e.rail);
  if (!r) return null;
  const ende = e.ende === 'ende', seg = r.segments[ende ? r.segments.length - 1 : 0]!, k = ende ? 1 : -1, h = Math.hypot(seg.tangent.x, seg.tangent.z) || 1;
  return { rail: r, s: ende ? r.length - 0.02 : 0.02, dir: ende ? 1 : -1, ort: ende ? seg.b : seg.a, raus: { x: (seg.tangent.x * k) / h, y: 0, z: (seg.tangent.z * k) / h } };
}

/** Die beiden Ringe eines Rand-Portals, wie bei einem Himmelstor: Auch wer hindurchfliegt oder läuft, kommt drüben heraus. */
export function randRinge(rails: readonly BuiltRail[], t: RandTorDef): readonly TorRing[] {
  const a = endeVon(rails, t.a), b = endeVon(rails, t.b);
  if (!a || !b) return [];
  const um = (v: Vec3): Vec3 => ({ x: -v.x || 0, y: 0, z: -v.z || 0 });
  return torRinge({ id: t.id, name: t.name, ein: a.ort, einDir: a.raus, aus: b.ort, ausDir: um(b.raus) });
}

export interface ReiseBahn { readonly dauer: number; ort(t: number): Vec3 }
interface Knoten { readonly p: Vec3; readonly t: number; readonly knick: boolean }

/** Weiche Bahn durch alle Punkte zu ihren Zeiten. Sie kommt am Ziel genau in Richtung und Tempo der Leine an. */
export function reiseBahn(d: ReiseDef, von: Vec3, ziel: Vec3, an: Vec3): ReiseBahn {
  const K: Knoten[] = [{ p: von, t: 0, knick: false }, ...d.weg.map(([x, z, y, t, k]) => ({ p: { x, y, z }, t, knick: k === 'knick' })), { p: ziel, t: d.ziel.t, knick: false }];
  const steig = (a: Knoten, b: Knoten): Vec3 => { const h = b.t - a.t; return { x: (b.p.x - a.p.x) / h, y: (b.p.y - a.p.y) / h, z: (b.p.z - a.p.z) / h }; };
  /** Tempo am Knoten i auf der Seite des Abschnitts, der dort beginnt (1) oder endet (-1). */
  const tempo = (i: number, seite: 1 | -1): Vec3 => {
    if (i === K.length - 1) return an;
    if (i === 0) return steig(K[0]!, K[1]!);
    if (K[i]!.knick) {
      const a = steig(K[i]!, K[i + seite]!), n = K[i + 2 * seite];
      // An der Ecke zeigt die Bahn schon in den Bogen, nicht geradeaus auf den nächsten Punkt.
      if (!n) return a;
      const b = steig(K[i + seite]!, n);
      return { x: 1.5 * a.x - 0.5 * b.x, y: 1.5 * a.y - 0.5 * b.y, z: 1.5 * a.z - 0.5 * b.z };
    }
    const a = steig(K[i - 1]!, K[i]!), b = steig(K[i]!, K[i + 1]!), h0 = K[i]!.t - K[i - 1]!.t, h1 = K[i + 1]!.t - K[i]!.t, w = h1 / (h0 + h1);
    return { x: a.x * w + b.x * (1 - w), y: a.y * w + b.y * (1 - w), z: a.z * w + b.z * (1 - w) };
  };
  const T = K.slice(1).map((_, i) => [tempo(i, 1), tempo(i + 1, -1)] as const);
  return {
    dauer: d.ziel.t,
    ort(t) {
      const q = Math.max(0, Math.min(d.ziel.t, t));
      let i = 0;
      while (i + 2 < K.length && q >= K[i + 1]!.t) i++;
      const a = K[i]!, b = K[i + 1]!, h = b.t - a.t, u = (q - a.t) / h, u2 = u * u, u3 = u2 * u, [m, n] = T[i]!;
      const f = (k: 'x' | 'y' | 'z'): number => (2 * u3 - 3 * u2 + 1) * a.p[k] + (u3 - 2 * u2 + u) * h * m[k] + (3 * u2 - 2 * u3) * b.p[k] + (u3 - u2) * h * n[k];
      return { x: f('x'), y: f('y'), z: f('z') };
    },
  };
}

/** Schwere in der Rinne (m/s²): so groß, dass ihn sanfte Kuppen nicht umdrehen, aber ein Looping schon. */
const RINNE_G = 48, LAGE_HZ = 60, ROLLT_RAD_S = 5.4;
const mal = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
/** b ohne den Anteil längs v, Länge 1. */
const quer = (b: Vec3, v: Vec3): Vec3 | null => { const d = mal(b, v), x = b.x - v.x * d, y = b.y - v.y * d, z = b.z - v.z * d, l = Math.hypot(x, y, z); return l < 1e-4 ? null : { x: x / l, y: y / l, z: z / l }; };
const lagen = new WeakMap<ReiseBahn, readonly Vec3[]>();

/**
 * Lage in der Rinne zur Zeit t: Fahrtrichtung und wohin der Kopf zeigt. Der Kopf folgt der Bahn ohne Verdrehen (im Looping steht er
 * von selbst kopfüber) und rollt mit begrenztem Tempo dorthin, wohin Fliehkraft und Schwere ihn stellen.
 */
export function rutschLage(b: ReiseBahn, t: number): { readonly vor: Vec3; readonly up: Vec3 } {
  const richtung = (q: number): Vec3 => { const e = b.ort(Math.max(0, q - 0.01)), f = b.ort(Math.min(b.dauer, q + 0.01)), x = f.x - e.x, y = f.y - e.y, z = f.z - e.z, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
  let L = lagen.get(b);
  if (!L) {
    const h = 0.14, U: Vec3[] = [];
    let up: Vec3 = { x: 0, y: 1, z: 0 };
    for (let i = 0; i <= Math.ceil(b.dauer * LAGE_HZ) + 1; i++) {
      const q = Math.min(b.dauer, i / LAGE_HZ), vor = richtung(q), m = Math.max(h, Math.min(b.dauer - h, q)), p = b.ort(m), v = b.ort(m - h), n = b.ort(m + h);
      up = quer(up, vor) ?? up;
      const will = quer({ x: (n.x - 2 * p.x + v.x) / (h * h), y: (n.y - 2 * p.y + v.y) / (h * h) + RINNE_G, z: (n.z - 2 * p.z + v.z) / (h * h) }, vor);
      if (will) {
        const seit = { x: vor.y * up.z - vor.z * up.y, y: vor.z * up.x - vor.x * up.z, z: vor.x * up.y - vor.y * up.x }, w = Math.atan2(mal(will, seit), mal(will, up));
        // Fast genau kopfüber: immer dieselbe Seite, sonst pendelt er.
        const ab = Math.abs(w) > 2.9 ? Math.abs(w) : w, r = Math.sign(ab) * Math.min(Math.abs(ab) * 0.16, ROLLT_RAD_S / LAGE_HZ), c = Math.cos(r), s = Math.sin(r);
        up = { x: up.x * c + seit.x * s, y: up.y * c + seit.y * s, z: up.z * c + seit.z * s };
      }
      U.push(up);
    }
    lagen.set(b, (L = U));
  }
  const vor = richtung(t), k = Math.max(0, Math.min(L.length - 1.001, t * LAGE_HZ)), i = Math.floor(k), u = k - i, a = L[i]!, e = L[i + 1]!;
  return { vor, up: quer({ x: a.x + (e.x - a.x) * u, y: a.y + (e.y - a.y) * u, z: a.z + (e.z - a.z) * u }, vor) ?? a };
}
