/** src/look/weit/mengeNetz.ts: kleiner Netzbauer für bewegte Figuren. Jede Ecke trägt neben Ort und Normale eigene Felder (Glied, Seite, Zone), die der Vertex-Shader liest. */
import { BufferAttribute, BufferGeometry, Color } from 'three';

/** Querschnitt eines Rohrs: Höhe, Halbmesser quer und längs, Versatz längs, Zone (oder Farbe als Feldwert). */
export type Ring = readonly [y: number, rx: number, rz: number, cz: number, zone: number];
export type V3 = readonly [number, number, number];

export class Netz {
  readonly p: number[] = [];
  readonly n: number[] = [];
  readonly idx: number[] = [];
  /** Felder je Ecke mit ihrer Breite. */
  readonly felder: Record<string, { breite: number; w: number[] }> = {};
  /** Werte, die jede neue Ecke bekommt. */
  jetzt: Record<string, readonly number[]> = {};
  private von = 0;

  ecke(x: number, y: number, z: number, extra: Record<string, readonly number[]> = {}): number {
    this.p.push(x, y, z);
    for (const [k, w] of Object.entries({ ...this.jetzt, ...extra })) { const f = (this.felder[k] ??= { breite: w.length, w: [] }); f.w.push(...w); }
    return this.p.length / 3 - 1;
  }

  get ecken(): number { return this.p.length / 3; }
  get dreiecke(): number { return this.idx.length / 3; }

  /** Ab hier beginnt ein neues Teil: seine Normalen werden für sich geglättet. */
  anfang(): void { this.von = this.ecken; this.vonIdx = this.idx.length; }
  private vonIdx = 0;

  /** Glatte Normalen über alle Ecken des Teils, die am selben Ort liegen. */
  ende(kantig = false): void {
    const s = new Map<string, [number, number, number]>(), key = (i: number): string => `${Math.round(this.p[i * 3]! * 5e3)},${Math.round(this.p[i * 3 + 1]! * 5e3)},${Math.round(this.p[i * 3 + 2]! * 5e3)}${kantig ? `,${i}` : ''}`;
    for (let t = this.vonIdx; t < this.idx.length; t += 3) {
      const [a, b, c] = [this.idx[t]!, this.idx[t + 1]!, this.idx[t + 2]!], P = (i: number, k: number): number => this.p[i * 3 + k]!;
      const ux = P(b, 0) - P(a, 0), uy = P(b, 1) - P(a, 1), uz = P(b, 2) - P(a, 2), vx = P(c, 0) - P(a, 0), vy = P(c, 1) - P(a, 1), vz = P(c, 2) - P(a, 2);
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const k of new Set([key(a), key(b), key(c)])) { const e = s.get(k) ?? s.set(k, [0, 0, 0]).get(k)!; e[0] += x; e[1] += y; e[2] += z; }
    }
    for (let i = this.von; i < this.ecken; i++) { const e = s.get(key(i)) ?? [0, 1, 0], l = Math.hypot(...e) || 1; this.n.push(e[0] / l, e[1] / l, e[2] / l); }
    this.anfang();
  }

  /** Rohr aus Querschnitten entlang y. deckel0/deckel1 = erstes und letztes Ende geschlossen (offen, wo es ohnehin im Körper steckt). */
  rohr(ringe: readonly Ring[], seg: number, cx = 0, deckel0 = true, deckel1 = true, feld = 'aZone'): void {
    this.anfang();
    const r0 = ringe.map(([y, rx, rz, cz, zone]) => Array.from({ length: seg }, (_, k) => { const a = (k / seg) * Math.PI * 2; return this.ecke(cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz, { [feld]: [zone] }); }));
    const auf = ringe[0]![0] < ringe[ringe.length - 1]![0];
    const tri = (a: number, b: number, c: number): void => { if (auf) this.idx.push(a, b, c); else this.idx.push(a, c, b); };
    for (let i = 0; i + 1 < r0.length; i++) {
      // Saum: gleiche Höhe, anderer Umfang. Kommt als eigenes Teil, damit der Stoff darüber und darunter glatt schattiert.
      if (Math.abs(ringe[i]![0] - ringe[i + 1]![0]) < 1e-6) continue;
      for (let k = 0; k < seg; k++) { const a = r0[i]![k]!, b = r0[i]![(k + 1) % seg]!, c = r0[i + 1]![k]!, d = r0[i + 1]![(k + 1) % seg]!; tri(a, b, d); tri(a, d, c); }
    }
    for (const [i, um] of [[0, true], [ringe.length - 1, false]] as const) {
      if (!(um ? deckel0 : deckel1)) continue;
      const [y, , , cz, zone] = ringe[i]!, m = this.ecke(cx, y, cz, { [feld]: [zone] });
      for (let k = 0; k < seg; k++) if (um) tri(m, r0[i]![(k + 1) % seg]!, r0[i]![k]!); else tri(m, r0[i]![k]!, r0[i]![(k + 1) % seg]!);
    }
    this.ende();
    for (let i = 0; i + 1 < ringe.length; i++) {
      const u = ringe[i]!, o = ringe[i + 1]!;
      if (Math.abs(u[0] - o[0]) > 1e-6 || Math.abs(u[1] - o[1]) < 1e-6) continue;
      const f = { [feld]: [u[1] > o[1] ? u[4] : o[4]] }, P = (q: Ring, k: number): number => { const a = (k / seg) * Math.PI * 2; return this.ecke(cx + Math.sin(a) * q[1], q[0], q[3] + Math.cos(a) * q[2], f); };
      for (let k = 0; k < seg; k++) { const a = P(u, k), b = P(u, k + 1), c = P(o, k), d = P(o, k + 1); tri(a, b, d); tri(a, d, c); }
      this.ende();
    }
  }

  /** Kugelform; form verschiebt jede Ecke (Richtung als Einheitsvektor) und gibt Ort und Felder zurück. */
  kugel(seg: number, rei: number, form: (d: V3) => { p: V3; f?: Record<string, readonly number[]> }): void {
    this.anfang();
    const r: number[][] = [];
    for (let i = 0; i <= rei; i++) {
      const b = (i / rei) * Math.PI, n = i === 0 || i === rei ? 1 : seg;
      r.push(Array.from({ length: n }, (_, k) => { const a = (k / seg) * Math.PI * 2, e = form([Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]); return this.ecke(...e.p, e.f); }));
    }
    for (let i = 0; i < rei; i++) for (let k = 0; k < seg; k++) {
      const o = r[i]!, u = r[i + 1]!, a = o[k % o.length]!, b = o[(k + 1) % o.length]!, c = u[k % u.length]!, d = u[(k + 1) % u.length]!;
      if (a !== b) this.idx.push(a, d, b);
      if (c !== d) this.idx.push(a, c, d);
    }
    this.ende();
  }

  /** Fläche aus Punkten (konvex), wahlweise auch von hinten. */
  flaeche(pts: readonly V3[], doppelt = true, extra: readonly Record<string, readonly number[]>[] = []): void {
    for (const um of doppelt ? [false, true] : [false]) {
      this.anfang();
      const e = pts.map((q, i) => this.ecke(...q, extra[i]));
      for (let i = 1; i + 1 < e.length; i++) if (um) this.idx.push(e[0]!, e[i + 1]!, e[i]!); else this.idx.push(e[0]!, e[i]!, e[i + 1]!);
      this.ende();
    }
  }

  /** Schlauch entlang eines Linienzugs. */
  schlauch(pts: readonly V3[], r: number | readonly number[], seg: number, extra: (i: number) => Record<string, readonly number[]> = () => ({})): void {
    this.anfang();
    const R = (i: number): number => (typeof r === 'number' ? r : r[Math.min(i, r.length - 1)]!);
    let ref: V3 = [0.31, 0.2, 0.93];
    const kreuz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], eins = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const ringe = pts.map((q, i) => {
      const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, t = eins([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = eins(kreuz(t, ref));
      ref = eins(kreuz(s, t));
      return Array.from({ length: seg }, (_, k) => { const w = (k / seg) * Math.PI * 2, c = Math.cos(w) * R(i), d = Math.sin(w) * R(i); return this.ecke(q[0] + ref[0] * c + s[0] * d, q[1] + ref[1] * c + s[1] * d, q[2] + ref[2] * c + s[2] * d, extra(i)); });
    });
    for (let i = 0; i + 1 < ringe.length; i++) for (let k = 0; k < seg; k++) { const a = ringe[i]![k]!, b = ringe[i]![(k + 1) % seg]!, c = ringe[i + 1]![k]!, d = ringe[i + 1]![(k + 1) % seg]!; this.idx.push(a, b, d, a, d, c); }
    for (const i of [0, ringe.length - 1]) { const m = this.ecke(...pts[i]!, extra(i)); for (let k = 0; k < seg; k++) { const a = ringe[i]![k]!, b = ringe[i]![(k + 1) % seg]!; if (i === 0) this.idx.push(m, b, a); else this.idx.push(m, a, b); } }
    this.ende();
  }

  fertig(ziel: BufferGeometry = new BufferGeometry()): BufferGeometry {
    ziel.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    ziel.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    for (const [k, f] of Object.entries(this.felder)) {
      if (f.w.length !== this.ecken * f.breite) throw new Error(`Feld ${k}: ${f.w.length / f.breite} statt ${this.ecken}`);
      ziel.setAttribute(k, new BufferAttribute(new Float32Array(f.w), f.breite));
    }
    ziel.setIndex(new BufferAttribute(this.ecken > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    return ziel;
  }
}

const farbe = new Color();
/** Hexfarbe als lineare Werte. */
export const lin = (hex: string, k = 1): [number, number, number] => { farbe.set(hex); return [farbe.r * k, farbe.g * k, farbe.b * k]; };
export const weich = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Winkeldifferenz auf -π bis π. */
export const dreh = (a: number): number => { const b = (a + Math.PI) % (Math.PI * 2); return (b < 0 ? b + Math.PI * 2 : b) - Math.PI; };
