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
export interface ReiseDef {
  readonly id: string;
  readonly name: string;
  readonly art: 'gong' | 'wal' | 'padel';
  /** Ende einer Kante oder Leine, oder eine Fläche, gegen die man springt. */
  readonly start: KantenEnde | { readonly wand: string };
  readonly weg: readonly ReisePunkt[];
  /** Hier steht er danach im Grind: Meter ab dem ersten Punkt der Leine, Richtung, Tempo und Ankunft in Sekunden. */
  readonly ziel: { readonly rail: string; readonly s: number; readonly dir: 1 | -1; readonly tempo: number; readonly t: number };
  /** Feste Zuschauerkamera [x, z, y] von Sekunde bis Sekunde, sonst fliegt die Kamera hinterher. mitte: Dorthin schaut sie halb, halb zum Fahrer; mit fest nur dorthin. */
  readonly kamera?: readonly { readonly von: number; readonly bis: number; readonly ort: readonly [number, number, number]; readonly mitte?: readonly [number, number, number]; readonly fest?: true }[];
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
