/**
 * src/mehr/puffer.ts: Aus unregelmäßig eintreffenden Lagepaketen wird eine gleichmäßige Fahrt. Die Figur des anderen läuft um eine
 * kleine, gemessene Zeit verzögert; dazwischen wird gerechnet, bei Lücken kurz mit dem letzten Tempo weitergefahren.
 * Alles in festen Plätzen: Beim Fahren entsteht kein neues Objekt.
 */
import { FAKIE, GRIFF, leereLage, liesLage, lageNr, LAGE_BYTES, SCHUTZ, type Lage } from './protokoll';
import { M } from './werte';

const PLAETZE = 32, MASK = PLAETZE - 1, PROBEN = 64;
/** So lange gilt die kleinste gemessene Laufzeit, dann wird neu gesucht (Uhren laufen auseinander, Wege ändern sich). */
const FENSTER_MS = 5000;

const mix = (a: number, b: number, f: number): number => a + (b - a) * f;
/** Hermite: läuft durch beide Orte mit den dort gemessenen Tempi. */
const bogen = (p: number, q: number, v: number, w: number, dt: number, f: number): number => {
  const f2 = f * f, f3 = f2 * f;
  return (2 * f3 - 3 * f2 + 1) * p + (f3 - 2 * f2 + f) * v * dt + (3 * f2 - 2 * f3) * q + (f3 - f2) * w * dt;
};

export class Puffer {
  /** Was gerade zu zeigen ist. Immer dasselbe Objekt. */
  readonly bild: Lage = leereLage();
  /** Letzter Stand aus dem neuesten Paket: Punkte und Kombo sollen nicht verzögert erscheinen. */
  readonly neueste: Lage = leereLage();
  /** Verzögerung der Anzeige gegen das schnellste Paket, ms. */
  verzug = 0;
  /** Seit wann nichts Neues kam, in ms Anzeigezeit (0 = im Fluss). */
  luecke = 0;
  verworfen = 0;
  empfangen = 0;
  private readonly plaetze = Array.from({ length: PLAETZE }, leereLage);
  private readonly proben = new Float32Array(PROBEN);
  private readonly sortiert = new Float32Array(PROBEN);
  private probe = 0;
  private hoechste = -1;
  private ab = 0;
  private min = Infinity;
  private minAlt = Infinity;
  private zeit = NaN;
  /** Überblendung nach einer Lücke: Rest des Sprungs, der noch abgebaut wird. */
  private rx = 0;
  private ry = 0;
  private rz = 0;
  private gelueckt = false;
  private bildS = 0;
  /** Abstand der Pakete in ms (30 Hz, über den Ausweichweg weniger). */
  periode = 1000 / 30;
  hoechstens = 250;

  get da(): boolean { return this.hoechste >= 0; }

  leere(): void {
    for (const p of this.plaetze) p.nr = -1;
    this.hoechste = -1; this.neueste.nr = this.bild.nr = -1;
    this.min = this.minAlt = Infinity; this.zeit = NaN; this.probe = 0; this.rx = this.ry = this.rz = 0; this.luecke = 0; this.gelueckt = false;
  }

  /** Ein Lagepaket ist da. false = ungültig oder doppelt. */
  nimm(v: DataView, jetzt: number): boolean {
    if (v.byteLength !== LAGE_BYTES) { this.verworfen++; return false; }
    const nr = lageNr(v);
    // Alt, doppelt oder ein unsinniger Sprung nach vorn (dann käme nie wieder etwas Gültiges an).
    if (this.hoechste >= 0 && (nr <= this.hoechste - PLAETZE || nr > this.hoechste + 100_000)) { this.verworfen++; return false; }
    const p = this.plaetze[nr & MASK]!;
    if (p.nr === nr) { this.verworfen++; return false; }
    const zeitVor = this.hoechste >= 0 ? this.neueste.zeit : NaN, nrVor = this.hoechste;
    if (!liesLage(v, p)) { this.verworfen++; return false; }
    // Zeit und Nummer müssen zusammen steigen.
    if (nrVor >= 0 && (nr > nrVor ? p.zeit <= zeitVor : p.zeit >= zeitVor)) { p.nr = -1; this.verworfen++; return false; }
    this.empfangen++;
    if (nr > this.hoechste) { this.hoechste = nr; Object.assign(this.neueste, p); }
    const lauf = jetzt - p.zeit;
    if (jetzt - this.ab > FENSTER_MS) { this.ab = jetzt; this.minAlt = this.min; this.min = lauf; } else if (lauf < this.min) this.min = lauf;
    this.proben[this.probe++ % PROBEN] = lauf - Math.min(this.min, this.minAlt);
    if (this.probe % 8 === 0 || this.probe < 8) this.messe();
    return true;
  }

  private messe(): void {
    const n = Math.min(this.probe, PROBEN), s = this.sortiert;
    s.fill(Infinity);
    s.set(this.proben);
    if (n < PROBEN) s.fill(Infinity, n);
    s.sort();
    const p95 = s[Math.min(n - 1, Math.floor(n * 0.95))]!;
    const soll = Math.min(this.hoechstens, Math.max(M.PUFFER_MIN_MS, this.periode + p95 + M.PUFFER_LUFT_MS));
    // Schnell größer (sonst ruckelt es), langsam kleiner.
    this.verzug = this.verzug === 0 ? soll : soll > this.verzug ? mix(this.verzug, soll, 0.5) : mix(this.verzug, soll, 0.06);
  }

  /** Rückt die Anzeige um dtMs vor und füllt bild. false = noch nichts da. */
  schritt(jetzt: number, dtMs: number): boolean {
    if (this.hoechste < 0) return false;
    this.bildS = dtMs / 1000;
    const ziel = jetzt - Math.min(this.min, this.minAlt) - this.verzug;
    if (Number.isNaN(this.zeit) || Math.abs(ziel - this.zeit) > M.SPRUNG_MS) this.zeit = ziel;
    else {
      const e = ziel - this.zeit - dtMs, k = Math.max(-M.TEMPO_AUSGLEICH, Math.min(M.TEMPO_AUSGLEICH, e / 250));
      this.zeit += dtMs * (1 + k);
    }
    let a: Lage | null = null, b: Lage | null = null;
    for (const p of this.plaetze) {
      if (p.nr < 0 || p.nr <= this.hoechste - PLAETZE) continue;
      if (p.zeit <= this.zeit) { if (!a || p.zeit > a.zeit) a = p; } else if (!b || p.zeit < b.zeit) b = p;
    }
    if (a && b) this.zwischen(a, b, (this.zeit - a.zeit) / (b.zeit - a.zeit));
    else if (a) this.voraus(a, this.zeit - a.zeit);
    else if (b) { Object.assign(this.bild, b); this.luecke = 0; }
    this.glaette(dtMs);
    return true;
  }

  private zwischen(a: Lage, b: Lage, f: number): void {
    const o = this.bild, dt = (b.zeit - a.zeit) / 1000, vx = o.x, vy = o.y, vz = o.z, warWeg = this.luecke > 0;
    Object.assign(o, f < 0.5 ? a : b);
    const weit = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), weg = Math.max(Math.hypot(a.vx, a.vy, a.vz), Math.hypot(b.vx, b.vy, b.vz)) * dt;
    if (weit > weg * 2 + 2.5) { this.rx = this.ry = this.rz = 0; this.luecke = 0; this.gelueckt = false; return; } // Versetzt: nichts dazwischen zeigen.
    if (weg > weit * 2.5 + 0.4 || dt > 0.4) { o.x = mix(a.x, b.x, f); o.y = mix(a.y, b.y, f); o.z = mix(a.z, b.z, f); }
    else { o.x = bogen(a.x, b.x, a.vx, b.vx, dt, f); o.y = bogen(a.y, b.y, a.vy, b.vy, dt, f); o.z = bogen(a.z, b.z, a.vz, b.vz, dt, f); }
    o.vx = mix(a.vx, b.vx, f); o.vy = mix(a.vy, b.vy, f); o.vz = mix(a.vz, b.vz, f);
    const s = a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw < 0 ? -1 : 1, u = a.bx * b.bx + a.by * b.by + a.bz * b.bz + a.bw * b.bw < 0 ? -1 : 1;
    o.qx = mix(a.qx, b.qx * s, f); o.qy = mix(a.qy, b.qy * s, f); o.qz = mix(a.qz, b.qz * s, f); o.qw = mix(a.qw, b.qw * s, f);
    o.bx = mix(a.bx, b.bx * u, f); o.by = mix(a.by, b.by * u, f); o.bz = mix(a.bz, b.bz * u, f); o.bw = mix(a.bw, b.bw * u, f);
    const l = Math.hypot(o.qx, o.qy, o.qz, o.qw) || 1, m = Math.hypot(o.bx, o.by, o.bz, o.bw) || 1;
    o.qx /= l; o.qy /= l; o.qz /= l; o.qw /= l; o.bx /= m; o.by /= m; o.bz /= m; o.bw /= m;
    let d = b.blick - a.blick; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
    o.blick = a.blick + d * f;
    o.hocke = mix(a.hocke, b.hocke, f);
    if (a.haltung === b.haltung && a.art === b.art && Math.abs(b.phase - a.phase) <= 0.5) o.phase = mix(a.phase, b.phase, f);
    if (a.flip === b.flip && b.flipPhase >= a.flipPhase) o.flipPhase = mix(a.flipPhase, b.flipPhase, f);
    if ((a.merk & b.merk & GRIFF) !== 0 && a.art === b.art && b.griffPhase >= a.griffPhase) o.griffPhase = mix(a.griffPhase, b.griffPhase, f);
    if (a.salto === b.salto && b.saltoPhase >= a.saltoPhase) o.saltoPhase = mix(a.saltoPhase, b.saltoPhase, f);
    if ((a.merk & FAKIE) === (b.merk & FAKIE)) o.luftdreh = mix(a.luftdreh, b.luftdreh, f);
    if (warWeg && this.gelueckt) { const D = this.bildS; this.rx = vx + o.vx * D - o.x; this.ry = vy + o.vy * D - o.y; this.rz = vz + o.vz * D - o.z; if (Math.hypot(this.rx, this.ry, this.rz) > 6) this.rx = this.ry = this.rz = 0; }
    this.luecke = 0; this.gelueckt = false;
  }

  private voraus(a: Lage, seit: number): void {
    const o = this.bild, s = Math.min(seit, M.VORAUS_MS) / 1000;
    const { phase, flipPhase } = o, gleich = o.nr === a.nr;
    Object.assign(o, a);
    if (gleich) { o.phase = Math.max(phase, a.phase); o.flipPhase = Math.max(flipPhase, a.flipPhase); }
    o.x = a.x + a.vx * s; o.y = a.y + a.vy * s; o.z = a.z + a.vz * s;
    this.luecke = seit; this.gelueckt = true;
  }

  private glaette(dtMs: number): void {
    if (this.rx === 0 && this.ry === 0 && this.rz === 0) return;
    const k = Math.exp(-dtMs / 50);
    this.rx *= k; this.ry *= k; this.rz *= k;
    if (Math.abs(this.rx) + Math.abs(this.ry) + Math.abs(this.rz) < 0.01) { this.rx = this.ry = this.rz = 0; return; }
    this.bild.x += this.rx; this.bild.y += this.ry; this.bild.z += this.rz;
  }

  get geschuetzt(): boolean { return (this.neueste.merk & SCHUTZ) !== 0; }
}
