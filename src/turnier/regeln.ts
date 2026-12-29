/**
 * src/turnier/regeln.ts: die Hausregeln als austauschbare Bausteine. Jede ist eine reine Funktion der Laufzeit: gleiche Daten, gleicher Lauf.
 * Eine neue Regel braucht nur einen Eintrag in MODULE; Fahrkern, Gegner und Bild lesen alle dieselbe Schnittstelle.
 */
import type { MapId, Vec3 } from '../core/types';
import type { Linie } from './linien';
import { LINIEN_HZ } from './linien';
import type { Bereich, RegelArt } from './typen';
import { TURNIER as W, WASSER } from './werte';

export interface Licht extends Vec3 { readonly r: number }
export interface Hausregel {
  readonly art: RegelArt;
  /** Zählt ein Trick, der jetzt an dieser Stelle gemacht wird? */
  zaehlt(s: number, p: Vec3): boolean;
  /** Wasserstand in Metern, null = kein Wasser. */
  wasser(s: number): number | null;
  licht(s: number): Licht | null;
}
export interface RegelKontext { readonly karte: MapId; readonly druck: readonly [number, number]; readonly dauerS: number; /** Linie, an der das Licht entlangzieht, und ab wo. */ readonly linie: Linie; readonly ab: number }

const FREI: Hausregel = { art: 'keine', zaehlt: () => true, wasser: () => null, licht: () => null };
const klemme = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Der Weg des Lichts: Punkte je Meter entlang der Linie, damit es unabhängig vom Tempo der Aufnahme wandert. */
function lichtweg(l: Linie, ab: number, meter: number): Vec3[] {
  const aus: Vec3[] = [], p = (i: number): Vec3 => ({ x: l.s.x[i]! / 100, y: l.s.y[i]! / 100, z: l.s.z[i]! / 100 });
  let i = ab, alt = p(ab), rest = 0;
  aus.push(alt);
  // Mehrere Runden derselben Linie, höchstens fünf Minuten Aufnahme
  for (let n = 0; aus.length < meter && n < LINIEN_HZ * 300; n++) {
    i = i + 1 >= l.n ? l.naht : i + 1;
    const q = p(i), d = Math.hypot(q.x - alt.x, q.z - alt.z);
    rest += d;
    while (rest >= 1) { rest -= 1; aus.push(q); }
    alt = q;
  }
  return aus;
}

export const MODULE: Readonly<Record<RegelArt, (k: RegelKontext) => Hausregel>> = {
  keine: () => FREI,
  wasser: (k) => {
    const h = WASSER[k.karte];
    if (!h) return FREI;
    const hoehe = (s: number): number => h[0] + (h[1] - h[0]) * (k.druck[0] + (k.druck[1] - k.druck[0]) * klemme(s / k.dauerS, 0, 1));
    return { art: 'wasser', zaehlt: () => true, wasser: hoehe, licht: () => null };
  },
  licht: (k) => {
    const takt = W.LICHT_FAHRT_S + W.LICHT_HALT_S, weg = lichtweg(k.linie, k.ab, Math.ceil((k.dauerS / takt + 2) * W.LICHT_WEG_M)), n = weg.length;
    const licht = (s: number): Licht => {
      // Erst warten, dann fahren: So steht es am Start still.
      const t = Math.max(0, s), nr = Math.floor(t / takt), u = klemme((t - nr * takt - W.LICHT_HALT_S) / W.LICHT_FAHRT_S, 0, 1), m = (nr + u * u * (3 - 2 * u)) * W.LICHT_WEG_M;
      const i = Math.min(n - 2, Math.floor(m)), f = klemme(m - i, 0, 1), a = weg[i]!, b = weg[i + 1]!;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, r: W.LICHT_R_M };
    };
    return { art: 'licht', zaehlt: (s, p) => { const l = licht(s); return Math.hypot(p.x - l.x, p.z - l.z) <= l.r; }, wasser: () => null, licht };
  },
};

/** Nur ein Teil der Karte zählt: gilt zusätzlich zu jeder Hausregel. */
export function mitBereich(r: Hausregel, b: Bereich | undefined): Hausregel {
  if (!b) return r;
  return { ...r, zaehlt: (s, p) => p.x >= b.x0 && p.x <= b.x1 && p.z >= b.z0 && p.z <= b.z1 && r.zaehlt(s, p) };
}
