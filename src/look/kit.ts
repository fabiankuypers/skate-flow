/**
 * src/look/kit.ts: der Bausatz. Funktionen sammeln Dreiecke je Material und 32-m-Zelle, am Ende entsteht je Paar ein
 * Mesh (wenige Drawcalls, Ausblenden außerhalb der Sicht). Vertexfarbe = Anstrich, uv = Meter, außer bei Atlasflächen.
 * Dekor hat keine Kollision: Aufrufer sind dafür verantwortlich, Fahrspuren frei zu lassen (assertFree prüft es).
 */

import { Kachelnetz, vereine } from './kacheln';
import { BufferGeometry, Color, type MeshDepthMaterial, Path, Shape, ShapeGeometry, type Group } from 'three';
import { artAspect, artUv, createFoliageAtlas, createTropicAtlas, leafMat, type DecalName, type LeafName, type SignName, type UvRect } from './art';
import { baueFundus, fundusInfo, istPflanze, laubSchatten, stueckPunkte, type Stueck } from './fundus';
import type { FundusId } from './fundus';
import { Boden, fuesse, kontaktNetz, schienenSchatten, type Fuss } from './kontakt';
import type { LookId, LookMaterialSet } from './surfaces';

export type P3 = readonly [number, number, number];
export type Tint = string | readonly [number, number, number];

const CELL = 32;
/** Materialien, die keinen Schatten werfen. */
/** Hängt über den Rand oder ist nur Licht: kein Hindernis. */
const WEICH: ReadonlySet<string> = new Set(['leaf', 'leafT', 'dunst', 'halo']);
/** Darauf liegt kein Kontaktschatten: Wasser, Laub, Licht. */
const OHNE_BODEN: ReadonlySet<string> = new Set(['leaf', 'leafT', 'dunst', 'halo', 'glow', 'mondball', 'sea', 'wasser', 'welle', 'fall', 'glass', 'wire']);
const NO_SHADOW: ReadonlySet<LookId> = new Set<LookId>(['glass', 'decal', 'sandsaum', 'wear', 'edge', 'coat', 'nosing', 'lip', 'hill', 'facA', 'facB', 'facC', 'facD', 'facE', 'loge', 'dark', 'sea', 'paddy', 'hillGreen', 'glow', 'halo', 'maleC', 'maleP', 'maleB', 'fall', 'dunst', 'welle', 'woge']);

/** Ort, Farbe mal Stärke, Reichweite in m. */
export interface Lampe { readonly at: P3; readonly color: readonly [number, number, number]; readonly weit?: number; /** Reichweite des Bodens unter der Lampe, der ihr Licht nach unten abhält. */ readonly dach?: number }

interface Batch {
  readonly mat: LookId;
  readonly shadow: boolean;
  readonly pos: number[];
  readonly nrm: number[];
  readonly uv: number[];
  readonly col: number[];
  readonly idx: number[];
}

const tintCache = new Map<string, readonly [number, number, number]>();
export function rgb(t: Tint): readonly [number, number, number] {
  if (typeof t !== 'string') return t;
  let c = tintCache.get(t);
  if (!c) {
    const k = new Color(t);
    c = [k.r, k.g, k.b];
    tintCache.set(t, c);
  }
  return c;
}

export function scale(t: Tint, k: number): readonly [number, number, number] {
  const c = rgb(t);
  return [c[0] * k, c[1] * k, c[2] * k];
}

/** Wandrahmen: Ursprung, u nach rechts (von vorn gesehen), n nach außen. a, y, d sind die lokalen Koordinaten. */
export class Frame {
  readonly o: P3;
  readonly n: P3;
  readonly u: P3;
  constructor(o: P3, n: P3) {
    this.o = o;
    this.n = n;
    this.u = [n[2], 0, -n[0]];
  }
  p(a: number, y: number, d: number): P3 {
    return [this.o[0] + this.u[0] * a + this.n[0] * d, this.o[1] + y, this.o[2] + this.u[2] * a + this.n[2] * d];
  }
  /** Rahmen, dessen Nullpunkt um a, y, d verschoben ist. */
  at(a: number, y: number, d = 0): Frame {
    return new Frame(this.p(a, y, d), this.n);
  }
  /** Um 90 Grad gedrehter Rahmen (blickt in Richtung +u). */
  right(a = 0, y = 0, d = 0): Frame {
    return new Frame(this.p(a, y, d), this.u);
  }
  left(a = 0, y = 0, d = 0): Frame {
    return new Frame(this.p(a, y, d), [-this.u[0], 0, -this.u[2]]);
  }
}

export const SOUTH: P3 = [0, 0, 1];
export const NORTH: P3 = [0, 0, -1];
export const EAST: P3 = [1, 0, 0];
export const WEST: P3 = [-1, 0, 0];

/** Rahmen für eine Wand, von links nach rechts gesehen beginnend an der linken unteren Ecke. */
export function wallFrame(facing: 'north' | 'south' | 'east' | 'west', x0: number, z0: number, x1: number, z1: number, y: number): Frame {
  switch (facing) {
    case 'south': return new Frame([x0, y, z1], SOUTH);
    case 'north': return new Frame([x1, y, z0], NORTH);
    case 'east': return new Frame([x1, y, z1], EAST);
    case 'west': return new Frame([x0, y, z0], WEST);
  }
}

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export interface Hole {
  readonly a0: number;
  readonly a1: number;
  readonly y0: number;
  readonly y1: number;
  /** Höhe des Bogens im oberen Teil (0 = gerader Sturz). */
  readonly arch?: number;
}

function holePath(h: Hole): [number, number][] {
  const pts: [number, number][] = [[h.a0, h.y0], [h.a1, h.y0]];
  const arch = h.arch ?? 0;
  if (arch <= 0) pts.push([h.a1, h.y1], [h.a0, h.y1]);
  else {
    const n = 14, c = (h.a0 + h.a1) / 2, r = (h.a1 - h.a0) / 2;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI;
      pts.push([c + Math.cos(t) * r, h.y1 - arch + Math.sin(t) * arch]);
    }
  }
  return pts;
}

export class Kit {
  private readonly batches = new Map<string, Batch>();

  /** Räume der weiten Welt, in denen die alte Umgebung nichts mehr zeichnet, und Leinen, über die kein Baum ragt (weit/bau.ts). */
  sperren: readonly { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number; readonly y0: number }[] = [];
  leinen: readonly P3[] = [];
  /** Tauscht Stoffe je Karte (theme.stoffe): derselbe Bau, andere Oberfläche. oben = Fläche liegt flach. */
  tausch: ((mat: LookId, tint: Tint, oben: boolean) => LookId) | null = null;
  /** Bewegliche Stücke: nicht in Kacheln teilen, ein Netz je Material. */
  ungeteilt = false;

  /** Steht hier schon etwas aus der weiten Welt? m = Rand, oben = Höhe der Oberkante (für Leinen). */
  zu(x: number, z: number, m = 1, oben = 0): boolean {
    return this.sperren.some((s) => x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m && oben >= s.y0)
      || (oben > 0 && this.leinen.some((p) => p[1] < oben + 2.5 && Math.abs(p[0] - x) < 5 && Math.abs(p[2] - z) < 5));
  }

  private weg(pts: readonly P3[]): boolean {
    return this.sperren.some((s) => pts.every((p) => p[0] > s.x0 - 5 && p[0] < s.x1 + 5 && p[2] > s.z0 - 5 && p[2] < s.z1 + 5)
      && pts.some((p) => p[1] > s.y0 && p[0] > s.x0 - 0.6 && p[0] < s.x1 + 0.6 && p[2] > s.z0 - 0.6 && p[2] < s.z1 + 0.6));
  }

  // --- Grindlinien freihalten: 0,7 m um jede Schiene und Kante, bis 1,9 m darüber ---------------------------------
  private readonly gleise = new Map<string, P3[]>();

  /** Alle Schienen und Rampenkanten als Punktfolge: Wer Kleines hinstellt, hält Abstand (nahLinie). */
  linien: readonly (readonly { readonly x: number; readonly y: number; readonly z: number }[])[] = [];
  /** Plätze der Einrichtung und der Zuschauer: x, y, z, Halbmesser. */
  belegt: readonly (readonly [number, number, number, number])[] = [];
  /** Liegt eine Schiene oder Rampenkante näher als d Meter? Höhe zählt nur bis 3 m Unterschied. */
  nahLinie(x: number, y: number, z: number, d: number): boolean {
    return this.linien.some((l) => l.some((b, i) => {
      const a = l[i - 1];
      if (!a) return false;
      const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < d && Math.abs(a.y + (b.y - a.y) * t - y) < 3;
    }));
  }

  merkeGleise(linien: readonly (readonly { readonly x: number; readonly y: number; readonly z: number }[])[]): void {
    this.gleise.clear();
    for (const l of linien) for (let i = 0; i + 1 < l.length; i++) {
      const a = l[i]!, b = l[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4));
      for (let j = 0; j <= n; j++) {
        const p: P3 = [a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n, a.z + ((b.z - a.z) * j) / n];
        for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
          const g = `${Math.floor(p[0]) + dx},${Math.floor(p[2]) + dz}`, da = this.gleise.get(g);
          if (da) da.push(p);
          else this.gleise.set(g, [p]);
        }
      }
    }
  }

  /** Steckt dieser Punkt einem Fahrer im Weg? */
  imGleis(x: number, y: number, z: number): boolean {
    return (this.gleise.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []).some((p) => y > p[1] + 0.1 && y < p[1] + 1.95 && Math.hypot(p[0] - x, p[2] - z) < 0.72);
  }

  /** Requisit nur stehen lassen, wenn nichts Festes davon in eine Grindlinie ragt; sonst verschwindet es ganz. */
  requisit(bau: () => void): void {
    if (this.gleise.size === 0) return bau();
    const vor = new Map([...this.batches].map(([n, b]) => [n, [b.pos.length, b.idx.length]] as const));
    bau();
    let stoert = false;
    for (const [n, b] of this.batches) {
      if (WEICH.has(b.mat)) continue;
      for (let i = vor.get(n)?.[0] ?? 0; i < b.pos.length && !stoert; i += 3) stoert = this.imGleis(b.pos[i]!, b.pos[i + 1]!, b.pos[i + 2]!);
      if (stoert) break;
    }
    if (!stoert) return;
    for (const [n, b] of [...this.batches]) {
      const v = vor.get(n);
      if (!v) { this.batches.delete(n); continue; }
      const e = v[0]! / 3;
      b.pos.length = b.nrm.length = b.col.length = e * 3;
      b.uv.length = e * 2;
      b.idx.length = v[1]!;
    }
  }

  /** Einzelne Blätter, die in eine Grindlinie hängen, abschneiden. */
  putze(): void {
    if (this.gleise.size === 0) return;
    for (const b of this.batches.values()) {
      if (b.mat !== 'leafT') continue;
      const weg = new Set<number>();
      for (let i = 0; i < b.pos.length; i += 3) if (this.imGleis(b.pos[i]!, b.pos[i + 1]!, b.pos[i + 2]!)) weg.add(i / 3);
      if (weg.size === 0) continue;
      const idx: number[] = [];
      for (let i = 0; i < b.idx.length; i += 3) if (!weg.has(b.idx[i]!) && !weg.has(b.idx[i + 1]!) && !weg.has(b.idx[i + 2]!)) idx.push(b.idx[i]!, b.idx[i + 1]!, b.idx[i + 2]!);
      b.idx.length = 0;
      for (const i of idx) b.idx.push(i);
      // Die Ecken selbst fallen auf den nächsten benutzten Punkt, damit nichts mehr dort liegt.
      const halt = idx[0] ?? 0;
      for (const i of weg) for (let c = 0; c < 3; c++) b.pos[i * 3 + c] = b.pos[halt * 3 + c]!;
    }
  }

  /** Grundflächen von allem, was vielleicht auf einem Boden steht (kontakt.ts prüft es beim Bauen). */
  readonly fuss: Fuss[] = [];
  /** Punktfolgen aller Rohrschienen, für den weichen Schatten darunter. */
  readonly schienen: (readonly P3[])[] = [];
  /** Anteil der Fenster, hinter denen abends Licht brennt (0 bis 1). */
  fensterLicht = 0;
  /** Nachtfassung: Schaufenster werfen Licht auf den Gehweg. */
  nacht = false;
  readonly boden = new Boden();
  /** Kontaktschatten nur für die Karte selbst (scene.ts), nicht für kleine und bewegte Teile mit eigenem Baukasten. */
  kontakt = false;

  // --- Gescannte Gegenstände (fundus.ts) -----------------------------------------------------------------------------
  readonly stuecke: Stueck[] = [];

  /** Gegenstand mit Fußpunkt at, dreh in Grad um die Hochachse (0 = Vorderseite nach Süden). Steht er einer Grindlinie im Weg, entfällt er. */
  fundus(id: FundusId, at: P3, o: { dreh?: number; mass?: number | P3; farbe?: Tint; kipp?: readonly [number, number]; immer?: boolean; /** Darf dicht an einem Dachrand stehen, Schienen bleiben trotzdem frei. */ amRand?: boolean } = {}): boolean {
    const m = o.mass ?? 1, h = Math.sin(at[0] * 12.9 + at[2] * 78.2 + at[1] * 3.1) * 43758.5, ton = 0.93 + 0.12 * (h - Math.floor(h));
    const s: Stueck = { id, at, dreh: o.dreh ?? 0, kipp: o.kipp ?? [0, 0], mass: typeof m === 'number' ? [m, m, m] : m, farbe: scale(o.farbe ?? '#ffffff', ton) };
    if (!o.immer) {
      const p = stueckPunkte(s);
      if (this.gleise.size > 0 && p.some((q) => this.imGleis(...q))) return false;
      if (!o.amRand && this.sperren.length > 0 && this.weg(p)) return false;
    }
    this.stuecke.push(s);
    const { min, max } = fundusInfo(id), laub = istPflanze(id) ? 0.55 : 0.92, a = ((max[0] - min[0]) / 2) * s.mass[0], b = ((max[2] - min[2]) / 2) * s.mass[2], w = (s.dreh * Math.PI) / 180, mx = ((min[0] + max[0]) / 2) * s.mass[0], mz = ((min[2] + max[2]) / 2) * s.mass[2];
    if (min[1] > -0.4) this.fuss.push([at[0] + mx * Math.cos(w) + mz * Math.sin(w), at[1], at[2] + mz * Math.cos(w) - mx * Math.sin(w), a * laub, b * laub, w, laub < 0.9 ? 0.5 : 0.62, Math.min(0.42, 0.1 + 0.35 * (max[1] - min[1]) * s.mass[1])]);
    return true;
  }

  get fundusDreiecke(): number {
    return this.stuecke.reduce((n, s) => n + fundusInfo(s.id).teile.reduce((k, t) => k + t[1] / 3, 0), 0);
  }

  private batch(mat: LookId, x: number, z: number, shadow = true): Batch {
    const s = shadow && !NO_SHADOW.has(mat);
    const far = x < -40 || x > 190 || z < -40 || z > 140;
    const key = this.ungeteilt ? mat : `${mat}|${s ? 1 : 0}|${far ? `f${x < 75 ? 0 : 1}${z < 50 ? 0 : 1}` : `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`}`;
    let b = this.batches.get(key);
    if (!b) {
      b = { mat, shadow: s, pos: [], nrm: [], uv: [], col: [], idx: [] };
      this.batches.set(key, b);
    }
    return b;
  }

  /** Lampen, deren Schein ins gebackene Licht eingeht (volume.ts): Ort, Farbe mal Stärke. Kosten im Spiel nichts. */
  readonly lamps: Lampe[] = [];

  /** Lampenschein ohne Körper. power 1 = eine helle Glühbirne in 1 m Abstand. */
  lamp(at: P3, tint: Tint, power: number, weit = 9): void {
    this.lamps.push({ at, color: scale(tint, power), weit });
  }

  /**
   * Alles, was selbst leuchtet (Birnen, Röhren, Leuchtschriften, Lampions), als Lampen: Dreiecke in Würfeln von 2,6 m zusammengefasst,
   * Ort = Schwerpunkt, ein Stück nach außen gerückt. Die Kraft wächst nur mit der Wurzel, damit Birnen sichtbar bleiben und Leuchtwände nicht alles fluten.
   */
  leuchten(kraft: number, min: P3, max: P3, hoechstens = 700): Lampe[] {
    const Z = 2.6, w = new Map<string, number[]>();
    for (const b of this.batches.values()) {
      if (b.mat !== 'glow') continue;
      const p = b.pos, c = b.col;
      for (let i = 0; i < b.idx.length; i += 3) {
        const [q, r, s] = [b.idx[i]! * 3, b.idx[i + 1]! * 3, b.idx[i + 2]! * 3] as const, x = (p[q]! + p[r]! + p[s]!) / 3, y = (p[q + 1]! + p[r + 1]! + p[s + 1]!) / 3, z = (p[q + 2]! + p[r + 2]! + p[s + 2]!) / 3;
        if (x < min[0] || x > max[0] || y < min[1] || y > max[1] || z < min[2] || z > max[2]) continue;
        const n = cross([p[r]! - p[q]!, p[r + 1]! - p[q + 1]!, p[r + 2]! - p[q + 2]!], [p[s]! - p[q]!, p[s + 1]! - p[q + 1]!, p[s + 2]! - p[q + 2]!]), f = 0.5 * Math.hypot(...n);
        const k = `${Math.floor(x / Z)},${Math.floor(y / Z)},${Math.floor(z / Z)}`, e = w.get(k) ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        w.set(k, e);
        e[0]! += f; e[1]! += x * f; e[2]! += y * f; e[3]! += z * f; e[4]! += c[q]! * f; e[5]! += c[q + 1]! * f; e[6]! += c[q + 2]! * f; e[7]! += n[0] / 2; e[8]! += n[1] / 2; e[9]! += n[2] / 2;
      }
    }
    const alle = [...w.values()].map((e): Lampe => {
      const f = Math.max(e[0]!, 1e-6), hell = (e[4]! + e[5]! + e[6]!) / 3, k = hell > 1e-6 ? (kraft * 1.7 * Math.sqrt(hell)) / hell : 0, P = kraft * 1.7 * Math.sqrt(hell);
      return { at: [e[1]! / f + (e[7]! / f) * 0.5, e[2]! / f + (e[8]! / f) * 0.5, e[3]! / f + (e[9]! / f) * 0.5], color: [e[4]! * k, e[5]! * k, e[6]! * k], weit: Math.min(24, 6 + 3.2 * Math.sqrt(P)) };
    });
    return alle.sort((a, b) => b.color[0] + b.color[1] + b.color[2] - a.color[0] - a.color[1] - a.color[2]).slice(0, hoechstens);
  }

  /** Lichthof um eine Lampe, immer zur Kamera gedreht. */
  halo(p: P3, r: number, tint: Tint, strength = 1): void {
    this.poly('halo', [p, p, p, p], [[-1, -1], [1, -1], [1, 1], [-1, 1]], scale(tint, strength), { normal: [r, 0, 0], shadow: false });
  }

  /** Vieleck (konvex, gegen den Uhrzeigersinn von vorn). uv in Metern oder Atlaskoordinaten. */
  poly(mat: LookId, pts: readonly P3[], uvs: readonly (readonly [number, number])[], tint: Tint, opts: { normal?: P3; normals?: readonly P3[]; tints?: readonly Tint[]; shadow?: boolean } = {}): void {
    if (this.sperren.length && this.weg(pts)) return;
    const a = pts[0] as P3;
    const n = opts.normal ?? unit(cross(sub(pts[1] as P3, a), sub(pts[2] as P3, a)));
    const b = this.batch(this.tausch ? this.tausch(mat, tint, n[1] > 0.9) : mat, a[0], a[2], opts.shadow ?? true);
    const i0 = b.pos.length / 3;
    pts.forEach((p, i) => {
      const nn = opts.normals?.[i] ?? n;
      const c = rgb(opts.tints?.[i] ?? tint);
      const uv = uvs[i] as readonly [number, number];
      b.pos.push(p[0], p[1], p[2]);
      b.nrm.push(nn[0], nn[1], nn[2]);
      b.uv.push(uv[0], uv[1]);
      b.col.push(c[0], c[1], c[2]);
    });
    for (let i = 1; i + 1 < pts.length; i++) b.idx.push(i0, i0 + i, i0 + i + 1);
  }

  /** Rechteck aus vier Ecken (unten links, unten rechts, oben rechts, oben links), uv in Metern ab uv0. */
  quad(mat: LookId, p: readonly [P3, P3, P3, P3], tint: Tint, uv0: readonly [number, number] = [0, 0], opts: { shadow?: boolean; tints?: readonly Tint[] } = {}): void {
    const w = Math.hypot(...sub(p[1], p[0])), h = Math.hypot(...sub(p[3], p[0]));
    const [u, v] = uv0;
    this.poly(mat, p, [[u, v], [u + w, v], [u + w, v + h], [u, v + h]], tint, opts);
  }

  /** Rechteck mit Atlasfeld. */
  art(mat: 'sign' | 'decal' | 'leaf' | 'leafT', p: readonly [P3, P3, P3, P3], uv: UvRect, tint: Tint = '#ffffff', normals?: readonly P3[]): void {
    this.poly(mat, p, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], tint, normals ? { normals } : {});
  }

  /** Quader im Rahmen f. Flächen lassen sich abschalten (z. B. 'b' = Rückseite). */
  box(mat: LookId, f: Frame, a0: number, a1: number, y0: number, y1: number, d0: number, d1: number, tint: Tint, skip = ''): void {
    const P = (a: number, y: number, d: number): P3 => f.p(a, y, d);
    if (y1 - y0 > 0.1 && a1 - a0 < 60 && d1 - d0 < 14) { const m = f.p((a0 + a1) / 2, y0, (d0 + d1) / 2); this.fuss.push([...m, Math.max(0.02, (a1 - a0) / 2), Math.max(0.02, (d1 - d0) / 2), Math.atan2(f.n[0], f.n[2]), 0.55, Math.min(0.34, 0.06 + 0.3 * (y1 - y0))]); }
    const off: readonly [number, number] = [(f.o[0] + f.o[2]) % 7 + a0, f.o[1] + y0];
    if (!skip.includes('f')) this.quad(mat, [P(a0, y0, d1), P(a1, y0, d1), P(a1, y1, d1), P(a0, y1, d1)], tint, off);
    if (!skip.includes('b')) this.quad(mat, [P(a1, y0, d0), P(a0, y0, d0), P(a0, y1, d0), P(a1, y1, d0)], tint, off);
    if (!skip.includes('l')) this.quad(mat, [P(a0, y0, d0), P(a0, y0, d1), P(a0, y1, d1), P(a0, y1, d0)], tint, off);
    if (!skip.includes('r')) this.quad(mat, [P(a1, y0, d1), P(a1, y0, d0), P(a1, y1, d0), P(a1, y1, d1)], tint, off);
    if (!skip.includes('t')) this.quad(mat, [P(a0, y1, d1), P(a1, y1, d1), P(a1, y1, d0), P(a0, y1, d0)], scale(tint, 1.04), off);
    if (!skip.includes('u')) this.quad(mat, [P(a0, y0, d0), P(a1, y0, d0), P(a1, y0, d1), P(a0, y0, d1)], scale(tint, 0.9), off);
  }

  /** Frei stehender Quader in Weltkoordinaten, um die Hochachse gedreht. */
  block(mat: LookId, x: number, y: number, z: number, w: number, h: number, depth: number, tint: Tint, yawDeg = 0, skip = 'u'): void {
    const a = (yawDeg * Math.PI) / 180;
    const f = new Frame([x, y, z], [Math.sin(a), 0, Math.cos(a)]);
    this.box(mat, f, -w / 2, w / 2, 0, h, -depth / 2, depth / 2, tint, skip);
  }

  /** Rohr entlang eines Linienzugs, Radius fest oder je Punkt. */
  tube(mat: LookId, pts: readonly P3[], r: number | readonly number[], segs: number, tint: Tint, opts: { cap?: boolean; swapUv?: boolean; shadow?: boolean } = {}): void {
    if (this.sperren.length && this.weg(pts)) return;
    const n = pts.length;
    if (n < 2) return;
    // Gestrichene Rohre, Rutschen und Schalen sind Blech oder Kunststoff: glatter Lack statt der Putzkörnung von Wand- und Bodenfarbe
    if (mat === 'paint') mat = 'lack';
    const R = (i: number): number => (typeof r === 'number' ? r : (r[Math.min(i, r.length - 1)] as number));
    // Drähte unter 3 cm Dicke: Im Bild ist kein Unterschied zu sehen, aber jede Karte spart Tausende Dreiecke
    if ((typeof r === 'number' ? r : Math.max(...r)) <= 0.0145) { segs = Math.min(segs, 3); opts = { ...opts, cap: false }; }
    const p0 = pts[0] as P3;
    // Nur was darüber aufragt, hat hier einen Fuß: Das obere Ende einer Schale oder eines Rands ist keiner
    const oben = pts.reduce((h, p) => Math.max(h, p[1]), -Infinity);
    for (const [e, nb] of [[0, 1], [n - 1, n - 2]] as const) { const u = pts[e]!, v = pts[nb]!, l = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]), q = Math.max(0.03, R(e)); if (v[1] - u[1] > 0.75 * l && (l > 0.16 || n > 2) && oben - u[1] > 0.06) this.fuss.push([u[0], u[1], u[2], q * 0.8, q * 0.8, 0, 0.6, Math.min(0.3, 0.07 + q * 0.9)]); }
    const b = this.batch(this.tausch ? this.tausch(mat, tint, false) : mat, p0[0], p0[2], opts.shadow ?? true);
    const c = rgb(tint);
    const t = (i: number): P3 => unit(sub(pts[Math.min(n - 1, i + 1)] as P3, pts[Math.max(0, i - 1)] as P3));
    let ref: P3 = Math.abs(t(0)[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let along = 0;
    const base = b.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const p = pts[i] as P3;
      const ti = t(i);
      const s = unit(cross(ti, ref));
      ref = unit(cross(s, ti));
      if (i > 0) along += Math.hypot(...sub(p, pts[i - 1] as P3));
      const ri = R(i);
      // Wo sich der Radius ändert, steht die Fläche schräg: Der Kegel einer Schale schaut nach unten und bekommt das Licht vom Boden
      const v0 = Math.max(0, i - 1), v1 = Math.min(n - 1, i + 1), dl = Math.hypot(...sub(pts[v1] as P3, pts[v0] as P3)), dr = R(v1) - R(v0), nl = Math.hypot(dl, dr) || 1, na = dl / nl, nt = dl > 1e-5 ? -dr / nl : 0;
      for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
        const nn: P3 = [ref[0] * cs + s[0] * sn, ref[1] * cs + s[1] * sn, ref[2] * cs + s[2] * sn];
        b.pos.push(p[0] + nn[0] * ri, p[1] + nn[1] * ri, p[2] + nn[2] * ri);
        if (nt) b.nrm.push(nn[0] * na + ti[0] * nt, nn[1] * na + ti[1] * nt, nn[2] * na + ti[2] * nt);
        else b.nrm.push(nn[0], nn[1], nn[2]);
        const around = (k / segs) * 2 * Math.PI * R(0);
        if (opts.swapUv) b.uv.push(along, around);
        else b.uv.push(along, around);
        b.col.push(c[0], c[1], c[2]);
      }
    }
    const w = segs + 1;
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < segs; k++) {
      const q = base + i * w + k;
      b.idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
    }
    if (opts.cap !== false) {
      for (const end of [0, n - 1]) {
        const p = pts[end] as P3, d = t(end), sgn = end === 0 ? -1 : 1;
        const nn: P3 = [d[0] * sgn, d[1] * sgn, d[2] * sgn];
        const ci = b.pos.length / 3;
        b.pos.push(...p);
        b.nrm.push(...nn);
        b.uv.push(0, 0);
        b.col.push(...c);
        for (let k = 0; k <= segs; k++) {
          const o = (base + end * w + k) * 3;
          b.pos.push(b.pos[o] as number, b.pos[o + 1] as number, b.pos[o + 2] as number);
          b.nrm.push(...nn);
          b.uv.push(0, 0);
          b.col.push(...c);
        }
        for (let k = 0; k < segs; k++) {
          if (end === 0) b.idx.push(ci, ci + k + 2, ci + k + 1);
          else b.idx.push(ci, ci + k + 1, ci + k + 2);
        }
      }
    }
  }

  /** Durchhängendes Kabel zwischen zwei Punkten. */
  wire(a: P3, b: P3, sag: number, r = 0.014, tint: Tint = '#2b2926'): void {
    const n = Math.max(6, Math.ceil(Math.hypot(...sub(b, a)) / 3.5));
    const pts: P3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
    }
    this.tube('wire', pts, r, 4, tint, { cap: false });
  }

  /** Wand mit Öffnungen in der Ebene d = 0, samt Laibungen der Tiefe `depth`. */
  wall(mat: LookId, f: Frame, a0: number, a1: number, y0: number, y1: number, holes: readonly Hole[], depth: number, tint: Tint, revealTint: Tint = scale(tint, 0.94)): void {
    const shape = new Shape();
    shape.moveTo(a0, y0);
    shape.lineTo(a1, y0);
    shape.lineTo(a1, y1);
    shape.lineTo(a0, y1);
    shape.closePath();
    const paths = holes.map(holePath);
    for (const p of paths) {
      const h = new Path();
      p.forEach(([a, y], i) => (i === 0 ? h.moveTo(a, y) : h.lineTo(a, y)));
      h.closePath();
      shape.holes.push(h);
    }
    const g = new ShapeGeometry(shape, 1);
    const pos = g.getAttribute('position');
    const o = f.p(a0, y0, 0);
    const b = this.batch(this.tausch ? this.tausch(mat, tint, false) : mat, o[0], o[2]);
    const base = b.pos.length / 3;
    const c = rgb(tint);
    const du = (f.o[0] + f.o[2]) % 7;
    for (let i = 0; i < pos.count; i++) {
      const p = f.p(pos.getX(i), pos.getY(i), 0);
      b.pos.push(...p);
      b.nrm.push(...f.n);
      b.uv.push(pos.getX(i) + du, pos.getY(i) + f.o[1]);
      b.col.push(...c);
    }
    const idx = g.index;
    if (idx) for (let i = 0; i < idx.count; i++) b.idx.push(base + idx.getX(i));
    g.dispose();
    for (const p of paths) {
      p.forEach(([a, y], i) => {
        const [a2, y2] = p[(i + 1) % p.length] as [number, number];
        if (Math.abs(a - a2) + Math.abs(y - y2) < 1e-5) return;
        // Lochrand läuft gegen den Uhrzeigersinn: die Laibung zeigt ins Loch.
        this.quad(mat, [f.p(a2, y2, 0), f.p(a2, y2, -depth), f.p(a, y, -depth), f.p(a, y, 0)], revealTint, [a, y]);
      });
    }
  }

  /** Schild: flacher Kasten mit Atlasfeld vorn; Breite vorgegeben, Höhe aus dem Feld. */
  sign(f: Frame, a: number, y: number, w: number, name: SignName, d = 0.02, thick = 0.12, side: Tint = '#4c463d'): number {
    const h = w / artAspect('sign', name);
    this.box('steel', f, a - w / 2, a + w / 2, y, y + h, d, d + thick, side, 'f');
    const D = d + thick;
    this.art('sign', [f.p(a - w / 2, y, D), f.p(a + w / 2, y, D), f.p(a + w / 2, y + h, D), f.p(a - w / 2, y + h, D)], artUv('sign', name));
    return h;
  }

  /** Aufkleber an einer Wand. */
  decal(f: Frame, a: number, y: number, w: number, name: DecalName, tint: Tint = '#ffffff', h = w / artAspect('decal', name), d = 0.012): void {
    this.art('decal', [f.p(a - w / 2, y, d), f.p(a + w / 2, y, d), f.p(a + w / 2, y + h, d), f.p(a - w / 2, y + h, d)], artUv('decal', name), tint);
  }

  /** Aufkleber auf dem Boden, Mitte (x, z), Breite entlang der Richtung yaw. */
  floor(x: number, y: number, z: number, w: number, name: DecalName, yawDeg = 0, tint: Tint = '#ffffff', h = w / artAspect('decal', name)): void {
    const a = (yawDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const P = (u: number, v: number): P3 => [x + u * c + v * s, y + 0.012, z - u * s + v * c];
    this.art('decal', [P(-w / 2, h / 2), P(w / 2, h / 2), P(w / 2, -h / 2), P(-w / 2, -h / 2)], artUv('decal', name), tint);
  }

  /** Blattkarte: Fuß p, Richtung dir (Länge = Höhe), Breite entlang side; Normale weich nach out gezogen. */
  leaf(p: P3, dir: P3, side: P3, name: LeafName, tint: Tint, out: P3, bend = 0, segs = 2, fold = 0, zaus = 0): void {
    const uv = artUv('leaf', name), mat = leafMat(name);
    const n0 = unit(cross(side, dir));
    const nn = unit([n0[0] * 0.5 + out[0], n0[1] * 0.5 + out[1], n0[2] * 0.5 + out[2]]);
    const len = Math.hypot(...dir);
    const row = (t: number): [P3, P3, P3] => {
      const drop = bend * t * t * len;
      const c: P3 = [p[0] + dir[0] * t, p[1] + dir[1] * t - drop, p[2] + dir[2] * t];
      const k = 1 - bend * t * 0.25;
      // zaus: Die beiden Ränder hängen von Abschnitt zu Abschnitt verschieden tief, wie bei einem vom Wind zerrissenen Blatt
      const e = (s: number): P3 => {
        const h = zaus ? Math.abs(Math.sin(t * 41 + s * 7.3 + p[0] * 5.1 + dir[2] * 9.7) * 43.7) % 1 : 0, f = fold * len * (1 + zaus * (h * 2.4 - 0.6)) + (zaus && t > 0 ? 0.03 * zaus * h * len : 0), b = 0.5 * s * k * (1 - 0.16 * zaus * h);
        return [c[0] + side[0] * b - n0[0] * f, c[1] + side[1] * b - n0[1] * f, c[2] + side[2] * b - n0[2] * f];
      };
      return [e(-1), c, e(1)];
    };
    let prev = row(0);
    const um = (uv[0] + uv[2]) / 2;
    for (let i = 1; i <= segs; i++) {
      const cur = row(i / segs);
      const v0 = uv[1] + ((uv[3] - uv[1]) * (i - 1)) / segs, v1 = uv[1] + ((uv[3] - uv[1]) * i) / segs;
      const ns = [nn, nn, nn, nn];
      this.poly(mat, [prev[0], prev[1], cur[1], cur[0]], [[uv[0], v0], [um, v0], [um, v1], [uv[0], v1]], tint, { normals: ns });
      this.poly(mat, [prev[1], prev[2], cur[2], cur[1]], [[um, v0], [uv[2], v0], [uv[2], v1], [um, v1]], tint, { normals: ns });
      prev = cur;
    }
  }

  /** Jeder Eckpunkt mit seinem Material (Prüfung der freien Spuren). */
  eachVertex(cb: (mat: LookId, x: number, y: number, z: number) => void): void {
    for (const b of this.batches.values()) for (let i = 0; i < b.pos.length; i += 3) cb(b.mat, b.pos[i] as number, b.pos[i + 1] as number, b.pos[i + 2] as number);
    for (const s of this.stuecke) {
      const weich = istPflanze(s.id), hoch = fundusInfo(s.id).max[1] * s.mass[1];
      for (const [x, y, z] of stueckPunkte(s)) cb(weich && y - s.at[1] > hoch * 0.4 ? 'leaf' : 'steel', x, y, z);
    }
  }

  get triangles(): number {
    let n = 0;
    for (const b of this.batches.values()) n += b.idx.length / 3;
    return n;
  }

  /** Alles als Meshes in die Gruppe legen. */
  build(group: Group, mats: LookMaterialSet, own: { geometries: BufferGeometry[] }): number {
    const leafDepth = new Map<LookId, MeshDepthMaterial>();
    // Alle Kacheln eines Stoffs in ein Netz: ein Zeichenaufruf statt dutzender (kacheln.ts)
    const stoffe = new Map<string, Batch[]>();
    for (const [key, b] of this.batches) { const n = key.split('|').slice(0, 2).join('|'), l = stoffe.get(n); if (l) l.push(b); else stoffe.set(n, [b]); }
    for (const [key, teile] of stoffe) {
      const b = teile[0]!, g = new BufferGeometry(), kacheln = vereine(g, teile);
      own.geometries.push(g);
      const m = new Kachelnetz(g, mats.get(b.mat), kacheln);
      m.name = `look:${key}`;
      m.castShadow = b.shadow;
      m.receiveShadow = true;
      if (b.mat === 'leaf' || b.mat === 'leafT') {
        let d = leafDepth.get(b.mat);
        if (!d) leafDepth.set(b.mat, (d = laubSchatten({ value: b.mat === 'leaf' ? createFoliageAtlas() : createTropicAtlas() })));
        m.customDepthMaterial = d;
        m.userData.noVolume = true;
      }
      if (b.mat === 'sandsaum') m.renderOrder = 0.4;
      if (b.mat === 'decal' || b.mat === 'wear' || b.mat === 'edge' || b.mat === 'coat' || b.mat === 'maleC' || b.mat === 'maleP' || b.mat === 'maleB') m.renderOrder = b.mat === 'coat' ? 0.5 : b.mat === 'edge' ? 1 : 2;
      if (b.mat === 'halo') m.renderOrder = 3;
      if (b.mat === 'fall') m.renderOrder = 4;
      if (b.mat === 'welle') m.renderOrder = 1;
      if (b.mat === 'dunst') m.renderOrder = 5;
      group.add(m);
    }
    baueFundus(this.stuecke, group, mats, own);
    for (const b of this.batches.values()) if (!OHNE_BODEN.has(b.mat)) this.boden.dazu(b.pos, b.idx);
    const netz = this.kontakt ? kontaktNetz([...fuesse(this.fuss, this.boden), ...schienenSchatten(this.schienen, this.boden)], own, this.nacht) : null;
    if (netz) group.add(netz);
    return this.batches.size;
  }
}


