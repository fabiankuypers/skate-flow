/**
 * src/look/tropenFlora.ts: Pflanzen und Gelände der Tropen. Alles ohne Kollision: Stämme mindestens 1,6 m neben Schienen und
 * Kanten setzen (tests/look.test.ts prüft das für jede Map mit eigenem Theme).
 */

import { artUv, type LeafName } from './art';
import type { Kit, P3, Tint } from './kit';
import { rng } from './noise';

const GA = 2.39996;
const UP: P3 = [0, 1, 0];

/** Kokospalme, 7 bis 16 m, der Stamm biegt sich vom Fuß weg. leanDeg = Himmelsrichtung der Neigung (0 = Osten, 90 = Süden). */
export function coconut(k: Kit, x: number, y: number, z: number, h: number, seed: number, leanDeg?: number, lean = 0.22): void {
  k.requisit(() => coconutBau(k, x, y, z, h, seed, leanDeg, lean));
}

function coconutBau(k: Kit, x: number, y: number, z: number, h: number, seed: number, leanDeg?: number, lean = 0.22): void {
  if (k.zu(x, z, 3.5, y + h)) return;
  const r = rng(seed * 6151 + 29), a = leanDeg === undefined ? r() * 6.283 : (leanDeg * Math.PI) / 180, off = h * lean * (0.7 + r() * 0.6);
  const pts: P3[] = [], rad: number[] = [], n = 11;
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = off * (1.5 * t - 0.5 * t * t * t);
    pts.push([x + Math.cos(a) * s, y - 0.1 + h * t, z + Math.sin(a) * s]);
    rad.push(0.15 + 0.17 * Math.exp(-t * 11) - 0.035 * t);
  }
  k.tube('palmTrunk', pts, rad, 9, '#a89a86', { cap: false });
  const top = pts[n]!;
  for (let i = 0; i < 7; i++) {
    const b = r() * 6.283, d = 0.22 + r() * 0.1;
    const c: P3 = [top[0] + Math.cos(b) * d, top[1] - 0.18 - r() * 0.3, top[2] + Math.sin(b) * d];
    k.tube('paint', [[c[0], c[1] + 0.13, c[2]], [c[0], c[1] + 0.05, c[2]], [c[0], c[1] - 0.07, c[2]], [c[0], c[1] - 0.14, c[2]]], [0.03, 0.12, 0.115, 0.02], 7, i % 3 ? '#6f7a36' : '#a5702f', { cap: false });
  }
  const live = 25 + Math.floor(r() * 5);
  for (let i = 0; i < live + 4; i++) {
    const dead = i >= live, az = i * GA + r() * 0.35;
    const el = dead ? -0.9 - r() * 0.3 : 1.3 - Math.pow(i / live, 0.85) * 1.55 + (r() - 0.5) * 0.2;
    const len = (dead ? 2.6 : 3.9) * (0.85 + r() * 0.3);
    const d: P3 = [Math.cos(az) * Math.cos(el) * len, Math.sin(el) * len, Math.sin(az) * Math.cos(el) * len];
    const w = dead ? 1.0 : 1.5, tw = (r() - 0.5) * 0.7;
    const s: P3 = [-Math.sin(az) * w * Math.cos(tw), w * Math.sin(tw), Math.cos(az) * w * Math.cos(tw)];
    const g = 0.72 + r() * 0.42;
    k.leaf([top[0], top[1] - 0.05, top[2]], d, s, dead ? 'cocoDry' : 'coco', dead ? [0.95, 0.9, 0.85] : [g, g, g * 0.92], [(d[0] / len) * 0.6, 0.8, (d[2] / len) * 0.6], dead ? 0.1 : 0.46, 6, 0.07);
  }
}

/** Ferne Kokospalme: Stamm und zwei gekreuzte Kronenkarten. */
export function farCoconut(k: Kit, x: number, y: number, z: number, h: number, seed: number): void {
  k.requisit(() => farCoconutBau(k, x, y, z, h, seed));
}

function farCoconutBau(k: Kit, x: number, y: number, z: number, h: number, seed: number): void {
  if (k.zu(x, z, 3.5, y + h)) return;
  const r = rng(seed * 37 + 11), l = (r() - 0.5) * h * 0.5, m = (r() - 0.5) * h * 0.3;
  k.tube('wire', [[x, y, z], [x + l * 0.45, y + h * 0.5, z + m * 0.45], [x + l, y + h, z + m]], [0.2, 0.15, 0.12], 5, '#7d705e', { cap: false, shadow: false });
  const s = 5.6 + r() * 1.4, uv = artUv('leaf', 'cocoFar'), g = 0.75 + r() * 0.3;
  for (const a of [r() * 3, r() * 3 + 1.57]) {
    const c = (Math.cos(a) * s) / 2, d = (Math.sin(a) * s) / 2, yy = y + h - s * 0.56;
    k.art('leafT', [[x + l - c, yy, z + m - d], [x + l + c, yy, z + m + d], [x + l + c, yy + s, z + m + d], [x + l - c, yy + s, z + m - d]], uv, [g, g, g * 0.92], [UP, UP, UP, UP]);
  }
}

/** Bananenstaude: mehrere Scheinstämme mit breiten, hängenden Blättern. */
export function bananaPlant(k: Kit, x: number, y: number, z: number, h: number, seed: number, stems = 3): void {
  if (k.zu(x, z, 1.5, y + h)) return;
  const r = rng(seed * 911 + 7);
  for (let q = 0; q < stems; q++) {
    const a0 = (q / stems) * 6.283 + r(), d0 = q === 0 && stems === 1 ? 0 : 0.35 + r() * 0.3, hh = h * (0.62 + r() * 0.38) * 0.6;
    const p0: P3 = [x + Math.cos(a0) * d0, y - 0.05, z + Math.sin(a0) * d0], p1: P3 = [p0[0] + Math.cos(a0) * hh * 0.1, y + hh, p0[2] + Math.sin(a0) * hh * 0.1];
    k.tube('palmTrunk', [p0, [(p0[0] + p1[0]) / 2, y + hh * 0.5, (p0[2] + p1[2]) / 2], p1], [0.15, 0.12, 0.07], 8, '#9a9a5c', { cap: false });
    const n = 7 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const az = i * GA + r() * 0.4 + q, el = 1.25 - (i / n) * 0.95, len = h * (0.52 + r() * 0.16);
      const d: P3 = [Math.cos(az) * Math.cos(el) * len, Math.sin(el) * len, Math.sin(az) * Math.cos(el) * len], w = len * 0.36;
      const g = 0.75 + r() * 0.4;
      k.leaf([p1[0], p1[1] - 0.05, p1[2]], d, [-Math.sin(az) * w, 0, Math.cos(az) * w], 'banana', i > n - 2 && r() < 0.5 ? [1.15, 0.95, 0.6] : [g, g, g * 0.9], [(d[0] / len) * 0.5, 0.85, (d[2] / len) * 0.5], 0.5 + r() * 0.2, 5, 0.05);
    }
  }
}

/** Frangipani: gabelt sich mehrfach, an jeder Spitze eine Rosette mit Blüten. */
export const frangipani: typeof frangipaniBau = (...a) => a[0].requisit(() => frangipaniBau(...a));
function frangipaniBau(k: Kit, x: number, y: number, z: number, h: number, seed: number): void {
  if (k.zu(x, z, 2, y + h)) return;
  const r = rng(seed * 733 + 5), uv = artUv('leaf', 'frangi');
  const grow = (p: P3, d: P3, len: number, rad: number, level: number): void => {
    const e: P3 = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
    k.tube('palmTrunk', [p, [(p[0] + e[0]) / 2 + (r() - 0.5) * len * 0.14, (p[1] + e[1]) / 2, (p[2] + e[2]) / 2 + (r() - 0.5) * len * 0.14], e], [rad, rad * 0.86, rad * 0.74], 6, '#a79c8c', { cap: false });
    if (level === 0) {
      for (let i = 0; i < 2; i++) {
        const s = h * (0.17 + r() * 0.05), a = r() * 6.283, g = 0.85 + r() * 0.3;
        const n: P3 = [d[0] * 0.5 + (r() - 0.5) * 0.7, 0.8, d[2] * 0.5 + (r() - 0.5) * 0.7], l = Math.hypot(...n);
        const u: P3 = [Math.cos(a), -(n[0] * Math.cos(a) + n[2] * Math.sin(a)) / n[1], Math.sin(a)], ul = Math.hypot(...u);
        const U: P3 = [u[0] / ul, u[1] / ul, u[2] / ul], N: P3 = [n[0] / l, n[1] / l, n[2] / l];
        const V: P3 = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
        const q = (b: number, c: number): P3 => [e[0] + U[0] * b * s + V[0] * c * s, e[1] + 0.05 + i * 0.08 + U[1] * b * s + V[1] * c * s, e[2] + U[2] * b * s + V[2] * c * s];
        k.art('leafT', [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], uv, [g, g, g], [N, N, N, N]);
      }
      return;
    }
    const n = level > 1 ? 3 : 2 + Math.floor(r() * 2), a0 = r() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.283, o = 0.75 + r() * 0.25;
      const v: P3 = [d[0] * 0.6 + Math.cos(a) * o, d[1] * 0.75 + 0.35, d[2] * 0.6 + Math.sin(a) * o], l = Math.hypot(...v);
      grow(e, [v[0] / l, v[1] / l, v[2] / l], len * (0.72 + r() * 0.16), rad * 0.72, level - 1);
    }
  };
  grow([x, y - 0.05, z], [(r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2], h * 0.3, 0.09 + h * 0.018, 3);
}

/** Farn: Wedel im Kreis. */
export function fernBush(k: Kit, x: number, y: number, z: number, s: number, seed: number): void {
  const r = rng(seed * 419 + 3), n = 10 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const az = i * GA + r() * 0.4, el = 1.1 - (i / n) * 0.75, len = s * (0.8 + r() * 0.35), w = len * 0.42, g = 0.7 + r() * 0.5;
    const d: P3 = [Math.cos(az) * Math.cos(el) * len, Math.sin(el) * len, Math.sin(az) * Math.cos(el) * len];
    k.leaf([x, y, z], d, [-Math.sin(az) * w, 0, Math.cos(az) * w], 'fern', [g, g, g * 0.92], [0, 1, 0], 0.55, 4, 0.03);
  }
}

/** Büschel aus gekreuzten Karten: 'broad' (Großlaub), 'bougain', 'rice' und die trockenen Felder. */
export function clump(k: Kit, x: number, y: number, z: number, s: number, seed: number, name: LeafName = 'broad'): void {
  if (k.zu(x, z, 1, y + s)) return;
  const r = rng(seed * 131 + 17), a0 = r() * 3.14, g = 0.78 + r() * 0.4, uv = artUv('leaf', name);
  for (let i = 0; i < 3; i++) {
    const a = a0 + i * 1.05, c = Math.cos(a) * s * 0.5, d = Math.sin(a) * s * 0.5, h = s * (0.8 + r() * 0.25), tx = (r() - 0.5) * s * 0.35, tz = (r() - 0.5) * s * 0.35;
    k.art('leafT', [[x - c, y - 0.02, z - d], [x + c, y - 0.02, z + d], [x + c + tx, y + h, z + d + tz], [x - c + tx, y + h, z - d + tz]], uv, [g, g, g * 0.95], [UP, UP, UP, UP]);
  }
}

/** Pflanzstreifen entlang einer Linie: gemischt aus Großlaub, Farn und Bananen. */
export function greenBelt(k: Kit, a: readonly [number, number], b: readonly [number, number], y: number, depth: number, seed: number, tall = 0.12): void {
  const r = rng(seed * 257 + 1), len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
  for (let i = 0; i < len * depth * 0.55; i++) {
    const t = r(), d = r() * depth, x = a[0] + (b[0] - a[0]) * t + nx * d, z = a[1] + (b[1] - a[1]) * t + nz * d, q = r();
    if (q < tall && d > depth * 0.4) bananaPlant(k, x, y, z, 3 + r() * 1.6, seed * 50 + i, 2);
    else if (q < 0.45) fernBush(k, x, y, z, 0.7 + r() * 0.6, seed * 60 + i);
    else clump(k, x, y, z, 0.8 + r() * 0.9, seed * 70 + i, q > 0.94 ? 'bougain' : 'broad');
  }
}

/** Blühender Überhang an einer Mauer oder einem Zaun, Karten entlang a bis b. */
export function bougainvillea(k: Kit, a: P3, b: P3, h: number, seed: number): void {
  const r = rng(seed * 89 + 23), len = Math.hypot(b[0] - a[0], b[2] - a[2]), uv = artUv('leaf', 'bougain'), nx = -(b[2] - a[2]) / len, nz = (b[0] - a[0]) / len;
  for (let i = 0; i < len * 3.2; i++) {
    const t = r(), s = h * (0.45 + r() * 0.35), o = (r() - 0.5) * 0.5, yaw = Math.atan2(b[2] - a[2], b[0] - a[0]) + (r() - 0.5) * 1.3;
    const c: P3 = [a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + (r() - 0.35) * h * 0.5, a[2] + (b[2] - a[2]) * t + nz * o];
    const cx = Math.cos(yaw) * s * 0.5, cz = Math.sin(yaw) * s * 0.5, tx = nx * (r() - 0.5) * s * 0.7, tz = nz * (r() - 0.5) * s * 0.7, g = 0.8 + r() * 0.4;
    k.art('leafT', [[c[0] - cx - tx, c[1] - s / 2, c[2] - cz - tz], [c[0] + cx - tx, c[1] - s / 2, c[2] + cz - tz], [c[0] + cx + tx, c[1] + s / 2, c[2] + cz + tz], [c[0] - cx + tx, c[1] + s / 2, c[2] - cz + tz]], uv, [g, g, g], [UP, UP, UP, UP]);
  }
}

export interface RiceOpts {
  /** Reihenabstand in m; größer = billiger. */
  readonly spacing?: number;
  readonly ripe?: boolean;
  /** Wuchshöhe. */
  readonly h?: number;
}

/** Ein Reisfeld: Wasserspiegel, Halme in Reihen, Grasdamm rundum. y = Wasserhöhe. */
export function riceField(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, seed: number, o: RiceOpts = {}): void {
  const r = rng(seed * 199 + 13), sp = o.spacing ?? 0.62, h = o.h ?? 0.62, name: LeafName = o.ripe ? 'riceGold' : 'rice', uv = artUv('leaf', name), B = 0.34, D = 0.16;
  k.quad('paddy', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], '#ffffff', [x0, z0], { shadow: false });
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]] as const) bank(k, [ax, y, az], [bx, y, bz], B, D, '#ffffff');
  for (let z = z0 + 0.6; z < z1 - 0.4; z += sp) for (let x = x0 + 0.6; x < x1 - 0.4; x += sp * 1.35) {
    const px = x + (r() - 0.5) * 0.16, pz = z + (r() - 0.5) * 0.14, s = h * (0.85 + r() * 0.35), g = 0.8 + r() * 0.35, w = sp * 0.95;
    const a = r() < 0.5 ? 0.35 : -0.35, c = Math.cos(a) * w * 0.7, d = Math.sin(a) * w * 0.7;
    k.art('leafT', [[px - c, y - 0.02, pz - d], [px + c, y - 0.02, pz + d], [px + c, y + s, pz + d + 0.05], [px - c, y + s, pz - d + 0.05]], uv, [g, g, g * 0.95], [UP, UP, UP, UP]);
  }
}

/** Kleiner Grasdamm zwischen zwei Punkten. */
export function bank(k: Kit, a: P3, b: P3, w: number, h: number, tint: Tint): void {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l;
  const P = (p: P3, o: number, y: number): P3 => [p[0] + nx * o, p[1] + y, p[2] + nz * o];
  k.quad('grass', [P(a, w, -0.1), P(b, w, -0.1), P(b, w * 0.5, h), P(a, w * 0.5, h)], tint, [a[0], 0]);
  k.quad('grass', [P(a, w * 0.5, h), P(b, w * 0.5, h), P(b, -w * 0.5, h), P(a, -w * 0.5, h)], tint, [a[0], w]);
  k.quad('grass', [P(a, -w * 0.5, h), P(b, -w * 0.5, h), P(b, -w, -0.1), P(a, -w, -0.1)], tint, [a[0], w * 2]);
}

/**
 * Terrassenhang: Stufen folgen einer geschwungenen Höhenlinie. origin = Fuß links, along = Richtung der Höhenlinie, up = Richtung
 * bergauf (beides Einheitsvektoren in der Ebene).
 */
export function riceTerraces(k: Kit, s: { origin: P3; along: readonly [number, number]; up: readonly [number, number]; length: number; steps: number; depth: number; rise: number; seed: number }): void {
  const r = rng(s.seed * 149 + 31), ph = [r() * 6, r() * 6, r() * 6] as const, n = Math.ceil(s.length / 2.2), uvs = [artUv('leaf', 'rice'), artUv('leaf', 'riceGold')];
  const at = (i: number, row: number, dy: number): P3 => {
    const u = (i / n) * s.length;
    const wob = Math.sin(u * 0.09 + ph[0]) * 2.6 + Math.sin(u * 0.21 + ph[1] + row * 0.35) * 1.1 + Math.sin(u * 0.05 + row * 0.6 + ph[2]) * 0.9;
    const v = row * s.depth + wob;
    return [s.origin[0] + s.along[0] * u + s.up[0] * v, s.origin[1] + dy, s.origin[2] + s.along[1] * u + s.up[1] * v];
  };
  const quad = (mat: 'grass' | 'paddy', p: readonly [P3, P3, P3, P3], v: number, u: number, tint: Tint): void => {
    // Richtung so wählen, dass die Fläche nach oben zeigt.
    const nn = (p[1][2] - p[0][2]) * (p[3][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[3][2] - p[0][2]);
    k.quad(mat, nn >= 0 ? p : [p[1], p[0], p[3], p[2]], tint, [u, v], { shadow: mat === 'grass' });
  };
  for (let row = 0; row < s.steps; row++) {
    const y0 = row * s.rise, y1 = y0 + s.rise, ripe = r() < 0.3 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const u = i * 2.2, g = 0.85 + r() * 0.25;
      // Böschung, Dammkrone, Wasser
      const a = at(i, row, y0), b = at(i + 1, row, y0), q = 0.12, e = 0.2;
      const lift = (p: P3, f: number, y: number): P3 => [p[0] + s.up[0] * f, s.origin[1] + y, p[2] + s.up[1] * f];
      quad('grass', [a, b, lift(b, s.rise * 0.45, y1 + 0.1), lift(a, s.rise * 0.45, y1 + 0.1)], 0, u, [g, g, g]);
      quad('grass', [lift(a, s.rise * 0.45, y1 + 0.1), lift(b, s.rise * 0.45, y1 + 0.1), lift(b, s.rise * 0.45 + 0.4, y1 - q), lift(a, s.rise * 0.45 + 0.4, y1 - q)], 1.2, u, [g * 1.1, g * 1.1, g]);
      const c = at(i, row + 1, y1), d = at(i + 1, row + 1, y1);
      quad('paddy', [lift(a, s.rise * 0.45 + e, y1 - 0.02), lift(b, s.rise * 0.45 + e, y1 - 0.02), lift(d, 0.3, y1 - 0.02), lift(c, 0.3, y1 - 0.02)], 0, u, '#ffffff');
      for (let v = 0.9; v < s.depth - 0.3; v += 0.8) for (let m = 0; m < 2; m++) {
        const t = (m + 0.3 + r() * 0.4) / 2, f = v / s.depth, px = a[0] + (b[0] - a[0]) * t, pz = a[2] + (b[2] - a[2]) * t, qx = c[0] + (d[0] - c[0]) * t, qz = c[2] + (d[2] - c[2]) * t;
        const x = px + (qx - px) * f, z = pz + (qz - pz) * f, h = 0.5 + r() * 0.25, w = 0.62, l = 0.8 + r() * 0.35, y = s.origin[1] + y1 - 0.04;
        const cx = s.along[0] * w, cz = s.along[1] * w;
        k.art('leafT', [[x - cx, y, z - cz], [x + cx, y, z + cz], [x + cx, y + h, z + cz], [x - cx, y + h, z - cz]], uvs[ripe]!, [l, l, l * 0.95], [UP, UP, UP, UP]);
      }
    }
  }
}

/** Dschungelwand im Hintergrund: gestaffelte Karten entlang eines Linienzugs, darüber Kokospalmen. */
export function jungleWall(k: Kit, path: readonly (readonly [number, number])[], y: number, h: number, seed: number, palms = 0.5): void {
  const r = rng(seed * 307 + 19), uv = artUv('leaf', 'jungle');
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    for (let row = 0; row < 3; row++) for (let s = -r() * 6; s < len; s += h * 1.1) {
      const w = h * (2 + r() * 0.5), hh = h * (0.75 + row * 0.22 + r() * 0.2), o = -row * h * 0.35, t = (r() - 0.5) * 0.25;
      const x = a[0] + ux * s + uz * o, z = a[1] + uz * s - ux * o, g = (0.72 + r() * 0.3) * (1 - row * 0.06), f = r() < 0.5;
      const q: [number, number, number, number] = f ? [uv[2], uv[1], uv[0], uv[3]] : [uv[0], uv[1], uv[2], uv[3]];
      const N: P3 = [-uz * 0.3, 0.9, ux * 0.3];
      k.art('leafT', [[x, y - 0.4, z], [x + ux * w - uz * t * w, y - 0.4, z + uz * w + ux * t * w], [x + ux * w - uz * t * w, y + hh, z + uz * w + ux * t * w], [x, y + hh, z]], q, [g, g, g * 0.94], [N, N, N, N]);
    }
    for (let p = 0; p < (len / 9) * palms; p++) {
      const s = r() * len, o = -r() * h;
      farCoconut(k, a[0] + ux * s + uz * o, y, a[1] + uz * s - ux * o, h * (1.15 + r() * 0.6), seed * 40 + i * 13 + p);
    }
  }
}

// --- Gelände ----------------------------------------------------------------------------------------------------

/** Felswand entlang eines Linienzugs (von außen gesehen läuft er von rechts nach links). Schichten springen vor und zurück, unten eine Hohlkehle. */
export function cliff(k: Kit, path: readonly (readonly [number, number])[], y0: number, y1: number, seed: number, o: { mat?: 'limestone' | 'lavaStone'; tint?: Tint; rough?: number; notch?: number } = {}): void {
  const r = rng(seed * 571 + 41), ph = Array.from({ length: 8 }, () => r() * 6.283), H = y1 - y0, rows = Math.max(4, Math.ceil(H / 0.8)), amp = o.rough ?? 0.9, mat = o.mat ?? 'limestone';
  const pts: { x: number; z: number; nx: number; nz: number; s: number }[] = [];
  let s0 = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / 1.1));
    for (let j = i === 0 ? 0 : 1; j <= n; j++) {
      const t = j / n;
      pts.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, nx: (b[1] - a[1]) / len, nz: -(b[0] - a[0]) / len, s: s0 + len * t });
    }
    s0 += len;
  }
  const hash = (i: number, j: number): number => {
    const v = Math.sin(i * 127.1 + j * 311.7 + seed * 17.3) * 43758.5453;
    return v - Math.floor(v);
  };
  const at = (i: number, j: number): P3 => {
    const p = pts[i]!, t = j / rows, y = y0 + H * t;
    const strat = Math.sin(y * 1.7 + Math.sin(p.s * 0.13 + ph[0]!) * 1.9 + Math.sin(p.s * 0.41 + ph[3]!) * 0.5) * 0.3 + Math.sin(y * 5.3 + p.s * 0.09) * 0.14;
    const big = Math.sin(p.s * 0.31 + ph[1]!) * 0.5 + Math.sin(p.s * 0.83 + ph[2]! + y * 0.35) * 0.32;
    const notch = -(o.notch ?? 0) * Math.exp(-t * 9);
    const d = (strat + big + (hash(i, j) - 0.5) * 0.55) * amp + notch - t * H * 0.05;
    return [p.x + p.nx * d, y + (j === rows || j === 0 ? 0 : (hash(i + 9, j) - 0.5) * 0.3), p.z + p.nz * d];
  };
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < rows; j++) {
    const q = [at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1)] as const, u = pts[i]!.s, u1 = pts[i + 1]!.s, v = y0 + (H * j) / rows, v1 = y0 + (H * (j + 1)) / rows;
    const g = 0.82 + hash(i, j + 50) * 0.24;
    k.poly(mat, [q[0], q[1], q[2]], [[u1, v], [u, v], [u, v1]], o.tint ?? [g, g, g]);
    k.poly(mat, [q[0], q[2], q[3]], [[u1, v], [u, v1], [u1, v1]], o.tint ?? [g * 0.97, g * 0.97, g * 0.96]);
  }
}

/** Findling aus der Lava oder dem Kalk. */
export function boulder(k: Kit, x: number, y: number, z: number, s: number, seed: number, mat: 'limestone' | 'lavaStone' = 'lavaStone'): void {
  if (k.zu(x, z, 0.5, y + s)) return;
  const r = rng(seed * 67 + 9), n = 9, rows = 5, off = Array.from({ length: (rows + 1) * n }, () => 0.78 + r() * 0.4);
  const at = (i: number, j: number): P3 => {
    const a = ((i % n) / n) * 6.283, e = (j / rows) * Math.PI * 0.62 - 0.35, q = s * off[j * n + (i % n)]!;
    return [x + Math.cos(a) * Math.cos(e) * q, y + Math.sin(e) * q * 0.72, z + Math.sin(a) * Math.cos(e) * q];
  };
  const top: P3 = [x, y + s * 0.72, z];
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const q = [at(i + 1, j), at(i, j), j + 1 === rows ? top : at(i, j + 1), j + 1 === rows ? top : at(i + 1, j + 1)] as const, u = (i / n) * s * 6, v = (j / rows) * s * 2;
    k.poly(mat, [q[0], q[1], q[2]], [[u + s * 0.6, v], [u, v], [u, v + s * 0.4]], '#ffffff');
    if (j + 1 < rows) k.poly(mat, [q[0], q[2], q[3]], [[u + s * 0.6, v], [u, v + s * 0.4], [u + s * 0.6, v + s * 0.4]], '#ffffff');
  }
}

/**
 * Meer vor einer Küstenlinie. shore läuft als Linienzug, out zeigt aufs offene Wasser. slope = Gefälle des Grunds (0,05 flach wie
 * am Sandstrand, 0,4 Riffkante). Am Horizont läuft die Fläche in theme.sky.sea aus.
 */
export function sea(k: Kit, s: { shore: readonly (readonly [number, number])[]; out: readonly [number, number]; y: number; slope: number; reach?: number; /** 0 = Brandung, 1 = ruhige Bucht. */ calm?: number }): void {
  const c0 = s.calm ?? 0;
  const reach = s.reach ?? 900, rows = [0, 1.5, 4, 8, 14, 24, 40, 70, 130, 260, 480, reach].filter((d, i, l) => i === 0 || (d <= reach && d > l[i - 1]!));
  const P = (p: readonly [number, number], d: number): P3 => [p[0] + s.out[0] * d, s.y, p[1] + s.out[1] * d];
  for (let i = 0; i + 1 < s.shore.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
    const a = s.shore[i]!, b = s.shore[i + 1]!, d0 = rows[j]!, d1 = rows[j + 1]!;
    let q = [P(a, d0), P(b, d0), P(b, d1), P(a, d1)];
    let t: Tint[] = [[d0 * s.slope, d0, c0], [d0 * s.slope, d0, c0], [d1 * s.slope, d1, c0], [d1 * s.slope, d1, c0]];
    if ((q[1]![2] - q[0]![2]) * (q[3]![0] - q[0]![0]) - (q[1]![0] - q[0]![0]) * (q[3]![2] - q[0]![2]) < 0) [q, t] = [[...q].reverse(), [...t].reverse()];
    k.poly('sea', q, q.map((c): [number, number] => [c[0], -c[2]]), '#ffffff', { normal: UP, tints: t, shadow: false });
  }
}

/** Strand zwischen Land und Wasserlinie: oben trocken, zum Wasser hin nass und dunkel. from liegt an Land, shore an der Wasserlinie. */
export function beach(k: Kit, from: readonly (readonly [number, number])[], shore: readonly (readonly [number, number])[], y0: number, y1: number, tint: Tint = '#ffffff'): void {
  const rgb: readonly [number, number, number] = typeof tint === 'string' ? [1, 1, 1] : tint, rows = [0, 0.35, 0.62, 0.78, 0.9, 1.08], wet = [1, 1, 0.95, 0.72, 0.5, 0.42];
  for (let i = 0; i + 1 < shore.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
    const at = (m: number, t: number): P3 => {
      const a = from[m]!, b = shore[m]!, e = t * t * (3 - 2 * Math.min(1, t));
      return [a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * e + (t > 1 ? -0.1 : 0), a[1] + (b[1] - a[1]) * t];
    };
    const c = (w: number): Tint => [rgb[0] * w, rgb[1] * w, rgb[2] * w * (0.94 + w * 0.06)];
    let q = [at(i, rows[j]!), at(i + 1, rows[j]!), at(i + 1, rows[j + 1]!), at(i, rows[j + 1]!)], t = [c(wet[j]!), c(wet[j]!), c(wet[j + 1]!), c(wet[j + 1]!)];
    if ((q[1]![2] - q[0]![2]) * (q[3]![0] - q[0]![0]) - (q[1]![0] - q[0]![0]) * (q[3]![2] - q[0]![2]) < 0) [q, t] = [[...q].reverse(), [...t].reverse()];
    k.poly('sand', q, q.map((p): [number, number] => [p[0], p[2]]), '#ffffff', { normal: UP, tints: t });
  }
}
