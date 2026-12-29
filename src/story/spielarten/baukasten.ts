import type { SimEvent } from '../../core/events';
import type { SimSnapshot, Vec3 } from '../../core/types';
import type { Fahrhilfe, Schienenwahl } from '../../sim/types';
// Wegkoordinaten in Metern. s zählt entlang der Bahn, q quer zur Fahrtrichtung.
// Die Bahn löst Überführungen über die letzte bekannte Position auf.
export interface Bahn {
  ort(s: number, q?: number, h?: number): Vec3;
  richtung(s: number, vor?: number): Vec3;
  koordinaten(p: Vec3, bei: number): { s: number; q: number };
}
export type Koerper = { s: number; q: number };
export function bewegt(start: Koerper, zeit: number, tempo: number): Koerper {
  return { ...start, s: start.s + zeit * tempo };
}
export function nah(a: Koerper, b: Koerper, lang: number, breit: number) {
  return Math.abs(a.s - b.s) <= lang && Math.abs(a.q - b.q) <= breit;
}
// Umgefallene Ziele bleiben bis zum Neustart liegen. Die Zeitpunkte treiben auch das Bild.
export function umwerfen(koerper: Koerper, ziele: readonly Koerper[], zeiten: number[], zeit: number, lang: number, breit: number) {
  let neu = 0;
  for (const [i, z] of ziele.entries()) {
    if (!zeiten[i] && nah(koerper, z, lang, breit)) {
      zeiten[i] = zeit;
      neu++;
    }
  }
  return neu;
}
export function startAuf(bahn: Bahn, k: Koerper, hoehe: number, vor = 1) {
  return { pos: bahn.ort(k.s, k.q, hoehe), dir: bahn.richtung(k.s, vor) };
}
export function verfolger(vorn: number, hinten: number, tempo: number, dt: number, abstand: number) {
  return Math.max(vorn - abstand, hinten + tempo * dt);
}
export function kurve(von: number, nach: number, u: number) {
  const t = Math.min(1, Math.max(0, u));
  return von + (nach - von) * t * t * (3 - 2 * t);
}
// Ein Schritt entspricht genau einem Physiktakt. Anzeige und Ton lesen nur das Ergebnis.
export interface Takt {
  bild: SimSnapshot;
  events: readonly SimEvent[];
  zeit: number;
  dt: number;
  fang: number;
}
export type Ergebnis = 'weiter' | 'daneben' | 'ziel' | 'wechsel';
/** Warum der Versuch gerade vorbei ist, in einem Satz für den Spieler. AuftragLauf holt ihn im selben Takt ab. */
let warum = '';
export function weil(satz: string): 'daneben' {
  warum = satz;
  return 'daneben';
}
export function holeGrund(): string {
  const satz = warum;
  warum = '';
  return satz;
}
/** Eine Schiene greift, wenn sie selbst dazugehört oder von ihr aus weiterführt. */
export const nurSchienen = (...ids: string[]): Schienenwahl => ({ key: ids.join() || 'keine', greift: (id) => id.split('+').some((q) => ids.includes(q)) });
export const KEINE_SCHIENEN = nurSchienen();
export interface Spielart extends Fahrhilfe {
  readonly start: { pos: Vec3; dir: Vec3 };
  readonly halt: number;
  readonly anteil: number;
  readonly punktZeit: number;
  readonly tipp: string;
  schritt(t: Takt): Ergebnis;
  reset(ganz: boolean): void;
}

// Geraden und Kreisbögen. Positive Radien biegen nach rechts ab, q zeigt nach links.
// Die Rückprojektion bleibt auf dem gerade befahrenen Abschnitt, auch an Kreuzungen.
// Weder Fahrer noch Kamera bekommen hier eine Lenkvorgabe.
export function route(
  x: number,
  z: number,
  a: number,
  teile: readonly (readonly [number, number?])[],
  niveau: (s: number) => number = () => 0,
) {
  let laenge = 0;
  const segmente = teile.map(([lang, r = 0]) => {
    const ab = laenge,
      winkel = a,
      x0 = x,
      z0 = z;
    const punkt = (s: number, q = 0, h = 0) => {
      const d = s - ab,
        b = winkel + (r ? d / r : 0);
      return {
        x: x0 + (r ? r * (Math.sin(b) - Math.sin(winkel)) : d * Math.cos(b)) + q * Math.sin(b),
        z: z0 + (r ? r * (Math.cos(winkel) - Math.cos(b)) : d * Math.sin(b)) - q * Math.cos(b),
        y: niveau(s) + h,
      };
    };
    laenge += lang;
    ({ x, z } = punkt(laenge));
    if (r) a += lang / r;
    return { ab, bis: laenge, winkel, r, punkt };
  });
  const teil = (s: number) => segmente.find((g) => s <= g.bis) ?? segmente.at(-1)!;
  function richtung(s: number, vor = 1) {
    const g = teil(s),
      b = g.winkel + (g.r ? (s - g.ab) / g.r : 0);
    return { x: vor * Math.cos(b), z: vor * Math.sin(b), y: 0 };
  }
  function ort(s: number, q = 0, h = 0) {
    return teil(s).punkt(s, q, h);
  }
  function koordinaten(p: Vec3, bei: number) {
    let s = bei;
    for (let i = 0; i < 4; i++) {
      const m = ort(s),
        d = richtung(s),
        r = teil(s).r,
        dx = p.x - m.x,
        dz = p.z - m.z;
      const faktor = r ? Math.max(0.35, 1 + (dx * d.z - dz * d.x) / r) : 1;
      const ds = (dx * d.x + dz * d.z) / faktor;
      s += ds;
      if (Math.abs(ds) < 0.00001) break;
    }
    const m = ort(s),
      d = richtung(s);
    return { s, q: (p.x - m.x) * d.z - (p.z - m.z) * d.x };
  }
  return { ort, richtung, koordinaten, laenge };
}

// Zeit und Position sind Teil des Zustands, damit auch fahrende Ziele nach einem
// Fehler dieselbe Chance bieten. Verzweigungen und Hilfen bleiben Sache der Regel.
export class Etappe<S extends Koerper & { zeit: number }> {
  private gespeichert: S;
  constructor(start: S) {
    this.gespeichert = structuredClone(start);
  }
  get zeit() {
    return this.gespeichert.zeit;
  }
  get ort(): Readonly<S> {
    return this.gespeichert;
  }
  merke(s: S) {
    this.gespeichert = structuredClone(s);
  }
  laden(): S {
    return structuredClone(this.gespeichert);
  }
}

export function auflage(p: Koerper, mitte: Koerper, lang: number, breit: number, y: number, id: string) {
  return nah(p, mitte, lang / 2, breit / 2) ? { y, id } : null;
}
