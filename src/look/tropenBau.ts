/**
 * src/look/tropenBau.ts: Gebäude und Ausstattung der Tropen. Jede Funktion nimmt einen Rahmen f: Ursprung = Mitte der Vorderkante
 * am Boden, n zeigt zum Betrachter, u nach rechts. Rahmen aus Punkt und Winkel macht at(). Keine Kollision.
 */

import { Frame, scale, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import type { LookId } from './surfaces';

/** Rahmen am Punkt (x, y, z); yaw 0 blickt nach Süden, 90 nach Osten. */
export function at(x: number, y: number, z: number, yawDeg: number): Frame {
  const a = (yawDeg * Math.PI) / 180;
  return new Frame([x, y, z], [Math.sin(a), 0, Math.cos(a)]);
}

export type RoofMat = 'thatch' | 'corrRust' | 'corr' | 'roofTile';
export interface RoofSpec {
  readonly mat: RoofMat;
  readonly tint?: Tint;
  /** Traufhöhe und Firsthöhe darüber. */
  readonly y: number;
  readonly rise: number;
  readonly over?: number;
  /** Firstlänge als Anteil der Breite: 1 = Satteldach, 0 = Zelt. */
  readonly ridge?: number;
}

/** Dach über a0..a1 und d0..d1 (d1 vorn), geneigt nach vier oder zwei Seiten, mit Dicke, Untersicht und Traufkante. */
export function roof(k: Kit, f: Frame, a0: number, a1: number, d0: number, d1: number, s: RoofSpec): void {
  const o = s.over ?? 0.7, A0 = a0 - o, A1 = a1 + o, D0 = d0 - o, D1 = d1 + o, m = (d0 + d1) / 2, c = (a0 + a1) / 2, half = ((A1 - A0) / 2) * (s.ridge ?? 0.45);
  const thick = s.mat === 'thatch' ? 0.24 : 0.03, T = s.tint ?? (s.mat === 'thatch' ? '#8f7a5a' : '#ffffff'), Y = s.y, R = s.y + s.rise;
  const face = (pts: readonly (readonly [number, number, number])[]): void => {
    const P = pts.map(([a, y, d]) => f.p(a, y, d)), e: P3 = [P[1]![0] - P[0]![0], 0, P[1]![2] - P[0]![2]], l = Math.hypot(e[0], e[2]);
    const q = P[P.length - 1]!, up: P3 = [q[0] - P[0]![0], q[1] - P[0]![1], q[2] - P[0]![2]], along = (up[0] * e[0] + up[2] * e[2]) / l;
    const v: P3 = [up[0] - (e[0] / l) * along, up[1], up[2] - (e[2] / l) * along], vl = Math.hypot(...v);
    const uv = P.map((p): [number, number] => {
      const w = [p[0] - P[0]![0], p[1] - P[0]![1], p[2] - P[0]![2]] as const;
      return [(w[0] * e[0] + w[2] * e[2]) / l, (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) / vl];
    });
    k.poly(s.mat, P, uv, T);
    k.poly(s.mat === 'thatch' ? 'weave' : s.mat, [...P].reverse().map((p): P3 => [p[0], p[1] - thick, p[2]]), [...uv].reverse(), s.mat === 'thatch' ? '#7a6242' : scale(T, 0.5));
    // Traufkante
    const [p, r] = [P[0]!, P[1]!];
    if (s.mat !== 'thatch') k.quad(s.mat, [[p[0], p[1] - thick, p[2]], [r[0], r[1] - thick, r[2]], r, p], scale(T, 0.72));
    if (s.mat === 'thatch') {
      // Ausgefranster Saum
      const n = Math.ceil(l / 0.45);
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, h = thick + 0.08 + 0.16 * Math.abs(Math.sin(i * 12.9 + l));
        const g = (t: number, y: number): P3 => [p[0] + (r[0] - p[0]) * t, p[1] + y, p[2] + (r[2] - p[2]) * t];
        k.poly('thatch', [g(t0, -h), g(t1, -h * 0.86), g(t1, 0), g(t0, 0)], [[t0 * l, 0], [t1 * l, 0], [t1 * l, h], [t0 * l, h]], scale(T, 0.62 + 0.2 * Math.abs(Math.sin(i * 7.7))));
      }
    }
  };
  face([[A0, Y, D1], [A1, Y, D1], [c + half, R, m], [c - half, R, m]]);
  face([[A1, Y, D0], [A0, Y, D0], [c - half, R, m], [c + half, R, m]]);
  if ((s.ridge ?? 0.45) < 0.98) {
    face([[A1, Y, D1], [A1, Y, D0], [c + half, R, m]]);
    face([[A0, Y, D0], [A0, Y, D1], [c - half, R, m]]);
  }
  k.tube(s.mat === 'thatch' ? 'thatch' : 'steel', [f.p(c - half - 0.1, R + 0.02, m), f.p(c + half + 0.1, R + 0.02, m)], s.mat === 'thatch' ? 0.17 : 0.07, 8, scale(T, 0.8));
  dachschmuck(k, f, [A0, A1, D0, D1], [c - half, c + half, R, m], Y, s.mat, (s.ridge ?? 0.45) < 0.98);
}

/** Geschnitzte Spitzen auf dem First, Gratziegel oder Bambusgrate und geschwungene Hörner an den Ecken: So liest sich die Silhouette als Bali und Thailand. */
function dachschmuck(k: Kit, f: Frame, [A0, A1, D0, D1]: readonly number[] & [number, number, number, number], [c0, c1, R, m]: readonly number[] & [number, number, number, number], Y: number, mat: RoofMat, walm: boolean): void {
  if (mat !== 'thatch' && mat !== 'roofTile') return;
  const ziegel = mat === 'roofTile', g = Math.min(1.25, Math.max(0.55, (A1 - A0) / 11)), holz: LookId = ziegel ? 'putz' : 'teak', ton: Tint = ziegel ? '#8d4a34' : '#7d5a38', grat: LookId = ziegel ? 'putz' : 'bambooPole', gratTon: Tint = ziegel ? '#a2573d' : '#a98a58';
  for (const [a, s] of c1 - c0 > 1.2 ? [[c0, -1], [c1, 1]] as const : [[(c0 + c1) / 2, 0]] as const) {
    k.tube(holz, [[0, 0.02], [0, 0.16], [0, 0.24], [0, 0.42], [0, 0.56], [0, 0.95]].map(([, y]) => f.p(a, R + y! * g, m)), [0.17, 0.19, 0.09, 0.15, 0.06, 0.012].map((q) => q * g), 8, ton, { cap: false });
    if (s) k.tube(holz, [f.p(a, R + 0.08, m), f.p(a + s * 0.34 * g, R + 0.12 * g, m), f.p(a + s * 0.62 * g, R + 0.32 * g, m), f.p(a + s * 0.68 * g, R + 0.62 * g, m)], [0.1, 0.09, 0.06, 0.015].map((q) => q * g), 6, ton, { cap: false });
  }
  if (walm) for (const [a, d, c] of [[A0, D0, c0], [A1, D0, c1], [A1, D1, c1], [A0, D1, c0]] as const) {
    const u = Math.hypot(a - c, d - m) || 1, x = (a - c) / u, z = (d - m) / u;
    k.tube(grat, [f.p(c, R + 0.04, m), f.p(a, Y + 0.05, d), f.p(a + x * 0.22 * g, Y + 0.08 * g, d + z * 0.22 * g), f.p(a + x * 0.4 * g, Y + 0.27 * g, d + z * 0.4 * g), f.p(a + x * 0.42 * g, Y + 0.5 * g, d + z * 0.42 * g)], [0.07, 0.085, 0.08, 0.05, 0.012].map((q) => q * g), 6, gratTon, { cap: false });
  }
  // Dunkle Sparren unter dem Überstand: Von unten zeigt das Dach, was es trägt
  const o = Math.min(1.7, (D1 - m) * 0.32), sparren = (a: number, d: number, da: number, dd: number): void => { const u = (R - Y) / (da ? c0 - A0 : D1 - m) * o, P = (t: number): P3 => f.p(a + da * t * o, Y - (ziegel ? 0.1 : 0.3) + u * t, d + dd * t * o); k.tube('teak', [P(0.06), P(1)], 0.055, 4, '#46311f', { cap: false, shadow: false }); };
  for (const [d, s] of [[D1, -1], [D0, 1]] as const) for (let a = A0 + (walm ? o : 0.4), n = Math.max(1, Math.round((A1 - A0 - 2 * (a - A0)) / 1.05)), e = (A1 - A0 - 2 * (a - A0)) / n, i = 0; i <= n; i++) sparren(a + i * e, d, 0, s);
  if (walm) for (const [a, s] of [[A0, 1], [A1, -1]] as const) for (let n = Math.max(1, Math.round((D1 - D0 - 2 * o) / 1.05)), i = 0; i <= n; i++) sparren(a, D0 + o + ((D1 - D0 - 2 * o) * i) / n, s, 0);
  // Stirnbrett unter der Traufe mit hellem Zierstreifen
  if (ziegel) for (const [a0, a1, d] of [[A0, A1, D1], [A1, A0, D0]] as const) { const p = Math.min(a0, a1), q = Math.max(a0, a1); k.box('teak', f, p, q, Y - 0.2, Y - 0.02, d - 0.05, d - 0.01, '#6b4327'); k.box('paint', f, p, q, Y - 0.235, Y - 0.2, d - 0.045, d - 0.005, '#d9a441'); }
}

/** Pultdach aus Wellblech: hinten y0, vorn y1. */
export function leanTo(k: Kit, f: Frame, a0: number, a1: number, d0: number, d1: number, y0: number, y1: number, mat: RoofMat = 'corrRust', tint: Tint = '#ffffff'): void {
  const l = Math.hypot(d1 - d0, y1 - y0), n = Math.ceil((a1 - a0) / 0.9);
  for (let i = 0; i < n; i++) {
    const p = a0 + ((a1 - a0) * i) / n, q = a0 + ((a1 - a0) * (i + 1)) / n + 0.04, j = 0.012 * (i % 2), g = scale(tint, 0.82 + 0.3 * Math.abs(Math.sin(i * 5.1 + a0)));
    const P: [P3, P3, P3, P3] = [f.p(p, y1 + j, d1), f.p(q, y1 + j, d1), f.p(q, y0 + j, d0), f.p(p, y0 + j, d0)];
    k.poly(mat, P, [[p, 0], [q, 0], [q, l], [p, l]], g);
    k.poly(mat, [...P].reverse().map((v): P3 => [v[0], v[1] - 0.012, v[2]]), [[p, l], [q, l], [q, 0], [p, 0]], scale(g, 0.55));
  }
}

const post = (k: Kit, f: Frame, a: number, d: number, y0: number, y1: number, r = 0.07, mat: LookId = 'teak', tint: Tint = '#a88a68'): void => k.tube(mat, [f.p(a, y0, d), f.p(a, y1, d)], r, 8, tint);
const beam = (k: Kit, f: Frame, a0: number, a1: number, y: number, d: number, s = 0.1, tint: Tint = '#8f7355'): void => k.box('teak', f, a0, a1, y, y + s, d - s / 2, d + s / 2, tint);

/** Lichterkette, durchhängend, mit warmen Birnen. */
export function stringLights(k: Kit, a: P3, b: P3, sag = 0.5): void {
  k.wire(a, b, sag, 0.01);
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.8));
  for (let i = 1; i < n; i++) {
    const t = i / n, p: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    k.tube('paint', [[p[0], p[1] - 0.02, p[2]], [p[0], p[1] - 0.07, p[2]], [p[0], p[1] - 0.13, p[2]]], [0.018, 0.04, 0.012], 6, '#f4e2b4', { cap: false, shadow: false });
  }
}

/** Plastikhocker */
export function stool(k: Kit, x: number, y: number, z: number, tint: Tint, yaw = 0): void {
  const f = at(x, y, z, yaw);
  k.box('paint', f, -0.15, 0.15, 0.4, 0.44, -0.15, 0.15, tint, '');
  for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.tube('paint', [f.p(a * 0.17, 0, d * 0.17), f.p(a * 0.12, 0.41, d * 0.12)], 0.018, 4, tint);
}

/** Tisch mit zwei Bänken oder Hockern. */
export const table: typeof tableBau = (...a) => a[0].requisit(() => tableBau(...a));
function tableBau(k: Kit, x: number, y: number, z: number, yaw: number, seed = 1): void {
  const f = at(x, y, z, yaw), r = rng(seed * 71);
  k.box('teak', f, -0.7, 0.7, 0.7, 0.75, -0.38, 0.38, '#c49c72', '');
  for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.box('teak', f, a * 0.62 - 0.03, a * 0.62 + 0.03, 0, 0.7, d * 0.3 - 0.03, d * 0.3 + 0.03, '#a07c58');
  const c = ['#c8382e', '#2f6fae', '#3f8f5a', '#e2b33a'];
  for (const [a, d] of [[-0.4, 0.68], [0.4, 0.68], [-0.4, -0.68], [0.4, -0.68]] as const) {
    const p = f.p(a + (r() - 0.5) * 0.2, 0, d + (r() - 0.5) * 0.2);
    stool(k, p[0], y, p[2], c[Math.floor(r() * 4)]!, r() * 90);
  }
  for (let i = 0; i < 3; i++) bottle(k, f.p((r() - 0.5) * 0.9, 0.75, (r() - 0.5) * 0.4), 0.2, ['#7a2f1c', '#e8e2d0', '#4a7a3a'][i]!);
}

const bottle = (k: Kit, p: P3, h: number, tint: Tint): void => k.tube('paint', [p, [p[0], p[1] + h * 0.6, p[2]], [p[0], p[1] + h * 0.75, p[2]], [p[0], p[1] + h, p[2]]], [h * 0.17, h * 0.17, h * 0.07, h * 0.06], 6, tint, { shadow: false });

/** Warung: kleiner Laden mit Tresen, Mattenwänden, Regal, Blechdach. */
export function warung(k: Kit, f: Frame, s: { w?: number; d?: number; roof?: RoofMat; tint?: Tint; seed?: number; sign?: boolean } = {}): void {
  const w = s.w ?? 6, d = s.d ?? 3.6, H = 2.7, h = w / 2, r = rng((s.seed ?? 1) * 97 + 3), T = s.tint ?? '#4f9a94';
  k.box('coralConc', f, -h - 0.15, h + 0.15, -0.3, 0.14, -d - 0.15, 0.25, '#d6cbb5');
  for (const a of [-h, -h / 3, h / 3, h]) {
    post(k, f, a, 0, 0.14, H - 0.12, 0.06, 'bambooPole', '#c4a468');
    post(k, f, a, -d, 0.14, H + 0.25, 0.06, 'bambooPole', '#c4a468');
  }
  // Wände: innen dunkler, außen bemalt
  k.box('weave', f, -h, h, 0.14, H + 0.2, -d - 0.04, -d, '#b48f5c');
  for (const a of [-h, h]) k.box('weave', f, a - 0.02, a + 0.02, 0.14, H, -d, -d * 0.35, '#c09a64');
  // Leisten halten die Matten: Ecken, Fuß, Mitte
  for (const K of [f.right(h + 0.02, 0, -d * 0.675), f.left(-h - 0.02, 0, -d * 0.675)]) { const q = d * 0.325; for (const y of [0.14, 1.35, H - 0.1]) k.box('teak', K, -q, q, y, y + 0.09, 0, 0.035, '#5d4128', 'b'); for (const a of [-q, -0.04, q - 0.08]) k.box('teak', K, a, a + 0.08, 0.14, H, 0, 0.045, '#5d4128', 'b'); }
  // Tresen mit gestrichenen Brettern
  k.box('planks', f, -h + 0.05, h * 0.42, 0.14, 1.0, -0.62, -0.08, T, 'b');
  k.box('teak', f, -h - 0.05, h * 0.42 + 0.1, 1.0, 1.06, -0.72, 0.04, '#c8a071', '');
  // Regal mit Ware
  const wares = ['#c8382e', '#e2b33a', '#2f6fae', '#3f8f5a', '#e8e2d0', '#d9742c', '#7a2f1c'];
  for (const y of [1.1, 1.55, 2.0]) {
    k.box('teak', f, -h + 0.2, h - 0.2, y, y + 0.03, -d + 0.02, -d + 0.36, '#94714c', '');
    for (let a = -h + 0.3; a < h - 0.3; a += 0.14 + r() * 0.1) {
      const c = wares[Math.floor(r() * 7)]!;
      if (r() < 0.55) bottle(k, f.p(a, y + 0.03, -d + 0.2), 0.24 + r() * 0.08, c);
      else k.box('paint', f, a - 0.05, a + 0.06, y + 0.03, y + 0.14 + r() * 0.16, -d + 0.08, -d + 0.28, c);
    }
  }
  // Tüten und Bananen am Balken, Gläser auf dem Tresen
  for (let a = -h + 0.3; a < h * 0.4; a += 0.22) {
    const c = wares[Math.floor(r() * 7)]!, y = 2.15 - r() * 0.3;
    k.quad('cloth', [f.p(a, y - 0.24, -0.1), f.p(a + 0.15, y - 0.24, -0.1), f.p(a + 0.15, y, -0.1), f.p(a, y, -0.1)], c, [a, 0], { shadow: false });
  }
  for (let a = -h + 0.3; a < h * 0.3; a += 0.36) k.tube('paint', [f.p(a, 1.06, -0.3), f.p(a, 1.28, -0.3)], 0.08, 8, wares[Math.floor(r() * 7)]!);
  if (s.roof === 'thatch') roof(k, f, -h, h, -d, 0, { mat: 'thatch', y: H, rise: 1.7, over: 0.75, ridge: 0.5 });
  else {
    beam(k, f, -h - 0.2, h + 0.2, H - 0.14, 0);
    beam(k, f, -h - 0.2, h + 0.2, H + 0.22, -d);
    leanTo(k, f, -h - 0.5, h + 0.5, -d - 0.5, 1.5, H + 0.42, H - 0.3, s.roof ?? 'corrRust', '#d8cbb8');
    for (const a of [-h, h]) post(k, f, a, 1.35, 0, H - 0.3, 0.045, 'bambooPole', '#c4a468');
  }
  // Schild über dem Tresen
  if (s.sign !== false) {
    k.box('planks', f, -1.15, 1.15, H - 0.12, H + 0.42, 0.9, 0.94, scale(T, 0.7), '');
    k.decal(f, 0, H - 0.09, 1.02, 'warung', '#ffffff', 0.48, 0.955);
  }
  k.box('paint', f, h * 0.5, h * 0.92, 0.14, 1.02, -0.75, -0.2, '#b23a2e');
  k.box('paint', f, h * 0.5 - 0.02, h * 0.92 + 0.02, 1.02, 1.07, -0.77, -0.18, '#f2ede0', '');
}

/** Marktstand: Gestell, gestreifte Plane, schräge Auslage mit Obst. */
export function marketStall(k: Kit, f: Frame, s: { w?: number; stripe?: readonly [Tint, Tint]; seed?: number } = {}): void {
  const w = s.w ?? 3, h = w / 2, r = rng((s.seed ?? 1) * 61 + 5), [c0, c1] = s.stripe ?? ['#2f7f8a', '#efe6d2'];
  for (const [a, d, y] of [[-h, 0.1, 2.15], [h, 0.1, 2.15], [-h, -1.8, 2.6], [h, -1.8, 2.6]] as const) k.tube('galv', [f.p(a, 0, d), f.p(a, y, d)], 0.025, 6, '#b7b0a2');
  const n = Math.round(w / 0.4);
  for (let i = 0; i < n; i++) {
    const a = -h - 0.15 + ((w + 0.3) * i) / n, b = -h - 0.15 + ((w + 0.3) * (i + 1)) / n, t = i % 2 ? c1 : c0;
    k.quad('cloth', [f.p(a, 2.0, 0.55), f.p(b, 2.0, 0.55), f.p(b, 2.38, -0.7), f.p(a, 2.38, -0.7)], t);
    k.quad('cloth', [f.p(a, 2.38, -0.7), f.p(b, 2.38, -0.7), f.p(b, 2.6, -1.95), f.p(a, 2.6, -1.95)], t);
    k.poly('cloth', [f.p(a, 1.78, 0.57), f.p((a + b) / 2, 1.72, 0.57), f.p(b, 1.78, 0.57), f.p(b, 2.0, 0.55), f.p(a, 2.0, 0.55)], [[a, 0], [(a + b) / 2, 0], [b, 0], [b, 0.2], [a, 0.2]], t);
  }
  k.box('planks', f, -h, h, 0, 0.55, -1.0, -0.12, '#a98a63', 'b');
  const fruit: Tint[] = ['#d9772a', '#e6b93a', '#b8322a', '#6f9a3a', '#7a3d6a', '#e8d9a0'];
  const cols = Math.max(2, Math.round(w / 0.75));
  for (let row = 0; row < 2; row++) for (let i = 0; i < cols; i++) {
    const a = -h + (w * (i + 0.5)) / cols, y = 0.55 + row * 0.26, d = -0.32 - row * 0.46, c = fruit[Math.floor(r() * 6)]!, q = w / cols / 2 - 0.05;
    k.box('planks', f, a - q, a + q, y, y + 0.16, d - 0.2, d + 0.2, '#c6a272');
    for (let j = 0; j < 15; j++) {
      const p = f.p(a + ((j % 5) - 2) * q * 0.36 + (r() - 0.5) * 0.04, y + 0.17 + (j % 3) * 0.015, d + (Math.floor(j / 5) - 1) * 0.12), g = scale(c, 0.85 + r() * 0.3), z = 0.062;
      k.tube('paint', [[p[0], p[1] - z * 0.6, p[2]], [p[0], p[1], p[2]], [p[0], p[1] + z * 0.7, p[2]], [p[0], p[1] + z, p[2]]], [z * 0.8, z, z * 0.72, z * 0.15], 6, g, { cap: false, shadow: false });
    }
  }
}

/** Kleine warme Laterne, die nur in der Nachtfassung hängt: unter Traufen, Schirmen und Pavillondächern. */
export function abendlaterne(k: Kit, p: P3, power = 46): void {
  if (!k.nacht) return;
  k.block('glow', p[0], p[1] - 0.12, p[2], 0.15, 0.24, 0.15, '#ffb866');
  k.block('dark', p[0], p[1] + 0.13, p[2], 0.21, 0.04, 0.21, '#2a2119');
  k.lamp([p[0], p[1] - 0.2, p[2]], '#ffb870', power, 8);
  k.halo(p, 0.9, '#ffb866', 0.26);
}

/** Bungalow auf Stelzen: Veranda, Mattenwände in Teakrahmen, steiles Dach. */
export function bungalow(k: Kit, f: Frame, s: { w?: number; d?: number; raise?: number; roof?: RoofMat; tint?: Tint; seed?: number } = {}): void {
  const w = s.w ?? 5.6, d = s.d ?? 5, R = s.raise ?? 0.8, H = 2.5, h = w / 2, V = 1.7, W = s.tint ?? '#d2b27a';
  for (let a = -h + 0.2; a <= h - 0.19; a += (w - 0.4) / 3) for (const q of [-0.1, -V, -V - (d - V) / 2, -d + 0.1]) {
    k.block('lavaStone', ...f.p(a, -0.2, q), 0.36, 0.34, 0.36, '#b8ada0');
    post(k, f, a, q, 0.1, R, 0.075, 'teak', '#94785a');
  }
  k.box('teak', f, -h - 0.15, h + 0.15, R, R + 0.09, -d - 0.1, 0.15, '#b99266', '');
  k.box('teak', f, -h - 0.15, h + 0.15, R - 0.16, R, 0.08, 0.14, '#8f7050', '');
  const y0 = R + 0.09, top = y0 + H;
  // Kammer hinter der Veranda
  const wall = (g: Frame, l: number, holes: readonly (readonly [number, number, number])[]): void => {
    let a = 0;
    const seg = (p: number, q: number, lo: number, hi: number): void => {
      if (q - p > 0.02) k.box('weave', g, p, q, lo, hi, -0.05, 0, W, 'b');
    };
    for (const [p, q, lo] of holes) {
      seg(a, p, 0, H);
      seg(p, q, 0, lo);
      seg(p, q, 2.05, H);
      a = q;
      // Lamellenläden und Rahmen
      const m = (p + q) / 2;
      for (const [u, v] of [[p, m], [m, q]] as const) {
        k.box('teak', g, u + 0.03, v - 0.03, lo + 0.03, 2.02, -0.07, -0.02, '#8a5f3c', 'b');
        for (let y = lo + 0.14; y < 1.92; y += 0.085) k.box('teak', g, u + 0.09, v - 0.09, y, y + 0.05, -0.02, 0.005, '#a5744a', 'b');
      }
      for (const u of [p, q]) k.box('teak', g, u - 0.05, u + 0.05, lo, 2.1, -0.04, 0.035, '#7d5a3c', 'b');
      k.box('teak', g, p - 0.05, q + 0.05, 2.02, 2.12, -0.04, 0.04, '#7d5a3c', 'b');
    }
    seg(a, l, 0, H);
    for (const y of [0, H * 0.42, H - 0.09]) k.box('teak', g, 0, l, y, y + 0.09, 0, 0.03, '#86674a', 'b');
    for (const u of [0, l]) k.box('teak', g, u - 0.06, u + 0.06, 0, H, -0.06, 0.05, '#7d5f44', '');
  };
  const D = d - V;
  wall(f.at(-h, y0, -V), w, [[0.7, 1.5, 0.9], [w / 2 - 0.65, w / 2 + 0.65, 0], [w - 1.5, w - 0.7, 0.9]]);
  wall(f.right(h, y0, -V), D, [[D / 2 - 0.5, D / 2 + 0.5, 0.9]]);
  wall(f.left(-h, y0, -d), D, [[D / 2 - 0.5, D / 2 + 0.5, 0.9]]);
  wall(new Frame(f.p(h, y0, -d), [-f.n[0], 0, -f.n[2]]), w, []);
  // Verandapfosten, Geländer, Stufen
  for (const a of [-h, -1.1, 1.1, h]) post(k, f, a, 0, y0, top - 0.05, 0.07, 'teak', '#a5835e');
  for (const [a, b] of [[-h, -1.1], [1.1, h]] as const) {
    for (const y of [0.85, 0.2]) beam(k, f, a, b, y0 + y, 0, 0.06, '#a5835e');
    for (let q = a + 0.18; q < b - 0.1; q += 0.18) k.box('bambooPole', f, q - 0.015, q + 0.015, y0 + 0.22, y0 + 0.86, -0.015, 0.015, '#c8a86c');
  }
  for (let i = 0; i < 3; i++) k.box('teak', f, -0.9, 0.9, (R * (i + 0.6)) / 3.4, (R * (i + 0.6)) / 3.4 + 0.07, 0.15 + (2 - i) * 0.3, 0.45 + (2 - i) * 0.3, '#a98560', '');
  beam(k, f, -h - 0.1, h + 0.1, top - 0.1, 0);
  roof(k, f, -h, h, -d, 0, { mat: s.roof ?? 'thatch', y: top - 0.12, rise: 2.5, over: 0.95, ridge: 0.36, ...(s.roof === 'roofTile' ? { tint: '#cbb0a2' } : {}) });
  for (const a of [-h + 0.7, h - 0.7]) abendlaterne(k, f.p(a, top - 0.42, -0.5), 58);
}

/** Sonnenschirm mit Stoff- oder Grasdach. */
export const parasol: typeof parasolBau = (...a) => a[0].requisit(() => parasolBau(...a));
function parasolBau(k: Kit, x: number, y: number, z: number, r: number, cloth: readonly [Tint, Tint] | 'thatch', seed = 1): void {
  const h = 2.35, n = 10, t = (seed * 0.37) % 0.12;
  k.tube('teak', [[x, y, z], [x + t, y + h + 0.12, z]], 0.03, 7, '#b08c63');
  if (Math.round(seed) % 3) abendlaterne(k, [x + 0.16, y + h - 0.62, z], 34);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, top: P3 = [x + t, y + h, z], P = (c: number): P3 => [x + t + Math.cos(c) * r, y + h - r * 0.36, z + Math.sin(c) * r], l = r * 1.06, w = (r * 6.283) / n;
    const mat = cloth === 'thatch' ? 'thatch' : 'cloth', c: Tint = cloth === 'thatch' ? '#93794f' : cloth[i % 2]!;
    k.poly(mat, [P(b), P(a), top], [[0, 0], [w, 0], [w / 2, l]], c);
    // Unterseite 1,5 cm tiefer: Genau aufeinander flimmern helle und dunkle Seite
    const tief = (p: P3): P3 => [p[0], p[1] - 0.015, p[2]];
    k.poly(mat, [tief(P(a)), tief(P(b)), tief(top)], [[0, 0], [w, 0], [w / 2, l]], scale(c, 0.6), { shadow: false });
    if (cloth !== 'thatch') k.quad('cloth', [[P(b)[0], P(b)[1] - 0.14, P(b)[2]], [P(a)[0], P(a)[1] - 0.14, P(a)[2]], P(a), P(b)], scale(c, 0.9));
  }
}

/** Liege mit Polster. */
export const daybed: typeof daybedBau = (...a) => a[0].requisit(() => daybedBau(...a));
function daybedBau(k: Kit, x: number, y: number, z: number, yaw: number, tint: Tint = '#efe7d6'): void {
  const f = at(x, y, z, yaw);
  k.box('teak', f, -0.36, 0.36, 0.24, 0.32, -1.0, 1.0, '#ad8357', '');
  for (const [a, d] of [[-0.3, -0.9], [0.3, -0.9], [-0.3, 0.9], [0.3, 0.9]] as const) k.box('teak', f, a - 0.04, a + 0.04, 0, 0.24, d - 0.04, d + 0.04, '#94704a');
  k.box('cloth', f, -0.33, 0.33, 0.32, 0.43, -0.35, 0.98, tint);
  const P = (a: number, t: number, o: number): P3 => f.p(a, 0.36 + t * 0.5 + o, -0.35 - t * 0.62 + o * 0.5);
  k.quad('cloth', [P(-0.33, 0, 0.09), P(0.33, 0, 0.09), P(0.33, 1, 0.09), P(-0.33, 1, 0.09)], tint);
  k.quad('teak', [P(0.33, 0, 0), P(-0.33, 0, 0), P(-0.33, 1, 0), P(0.33, 1, 0)], '#94704a');
}

/** Beachclub: offene Halle mit doppeltem Grasdach, Bar, Natursteinsockel; Terrasse vorn mit Liegen und Schirmen. */
export function beachClub(k: Kit, f: Frame, s: { w?: number; d?: number; terrace?: number; seed?: number; cloth?: readonly [Tint, Tint] } = {}): void {
  const w = s.w ?? 14, d = s.d ?? 8, h = w / 2, t = s.terrace ?? 5, H = 3.3;
  k.box('paras', f, -h - 0.4, h + 0.4, -0.4, 0.42, -d - 0.4, 0.3, '#d9cfbd');
  k.box('teak', f, -h, h, 0.42, 0.46, -d, 0.2, '#b58e63', '');
  for (let i = 0; i < 2; i++) k.box('paras', f, -2, 2, -0.2, 0.14 + i * 0.14, 0.3, 0.95 - i * 0.33, '#cfc4b0');
  for (let i = 0; i <= 4; i++) for (const q of [0, -d]) {
    const a = -h + 0.3 + ((w - 0.6) * i) / 4;
    for (const e of [-0.09, 0.09]) k.tube('bambooPole', [f.p(a + e, 0.46, q), f.p(a + e * 0.4, 0.46 + H, q)], 0.075, 8, '#d8b878');
    if (i < 4) k.tube('bambooPole', [f.p(a, H - 0.35, q), f.p(a + (w - 0.6) / 8, H + 0.4, q), f.p(a + (w - 0.6) / 4, H - 0.35, q)], 0.05, 6, '#c9a868');
  }
  for (const q of [0, -d]) k.tube('bambooPole', [f.p(-h, H + 0.42, q), f.p(h, H + 0.42, q)], 0.08, 8, '#cfae6e');
  roof(k, f, -h, h, -d, 0, { mat: 'thatch', y: H + 0.5, rise: 2.0, over: 1.3, ridge: 0.62 });
  roof(k, f, -h * 0.58, h * 0.58, -d * 0.7, -d * 0.3, { mat: 'thatch', y: H + 2.15, rise: 1.7, over: 0.7, ridge: 0.6 });
  // Bar hinten
  k.box('weave', f, -h * 0.55, h * 0.55, 0.46, 1.5, -d + 1.5, -d + 2.1, '#caa268', 'b');
  k.box('teak', f, -h * 0.58, h * 0.58, 1.5, 1.57, -d + 1.4, -d + 2.25, '#d0a577', '');
  k.box('teak', f, -h * 0.55, h * 0.55, 0.46, 2.9, -d + 0.1, -d + 0.2, '#7f6044');
  const r = rng((s.seed ?? 1) * 43 + 1), c = ['#4a7a3a', '#7a2f1c', '#e8e2d0', '#2f6f8a', '#e2b33a'];
  for (const y of [1.3, 1.8, 2.3]) {
    k.box('teak', f, -h * 0.5, h * 0.5, y, y + 0.03, -d + 0.2, -d + 0.45, '#b0875c', '');
    for (let a = -h * 0.48; a < h * 0.48; a += 0.17) bottle(k, f.p(a, y + 0.03, -d + 0.32), 0.24 + r() * 0.1, c[Math.floor(r() * 5)]!);
  }
  for (let a = -h * 0.45; a < h * 0.5; a += 1) stool(k, ...f.p(a, 0.72, -d + 2.7), '#8a6a48');
  for (let i = 0; i < 3; i++) for (const e of [-1, 1]) {
    const p = f.p(e * (1.6 + i * 1.9), H + 0.1 - (i % 2) * 0.35, -d * 0.4);
    k.tube('weave', [[p[0], p[1], p[2]], [p[0], p[1] - 0.12, p[2]], [p[0], p[1] - 0.42, p[2]], [p[0], p[1] - 0.5, p[2]]], [0.05, 0.26, 0.3, 0.2], 10, '#d8b47a', { cap: false });
    k.tube('wire', [[p[0], p[1], p[2]], [p[0], H + 1.4, p[2]]], 0.008, 3, '#2b2926', { cap: false });
  }
  if (t > 0) {
    const yaw = (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI;
    for (let i = 0, a = -h + 1.4; a < h - 0.6; a += 2.9, i++) {
      if (Math.abs(a + 0.4) < 2.1) continue;
      const p = f.p(a, 0, t * 0.55), q = f.p(a + 0.9, 0, t * 0.55), m = f.p(a + 0.45, 0, t * 0.55 - 0.9);
      daybed(k, p[0], f.o[1], p[2], yaw);
      daybed(k, q[0], f.o[1], q[2], yaw);
      parasol(k, m[0], f.o[1], m[2], 1.55, i % 2 ? 'thatch' : (s.cloth ?? ['#e9dfc8', '#d98a4e']), i + 1);
    }
    stringLights(k, f.p(-h, H + 0.4, 0.1), f.p(-h * 0.2, 2.9, t), 0.5);
    stringLights(k, f.p(h, H + 0.4, 0.1), f.p(h * 0.2, 2.9, t), 0.5);
    for (const e of [-1, 1]) post(k, f, e * h * 0.2, t, 0, 3, 0.05, 'bambooPole', '#cfae6e');
  }
}

/** Steg von a nach b. deck: false lässt den Belag weg, wenn das Level ihn als Fahrfläche stellt. foot = Höhe des Grunds. */
export function pier(k: Kit, a: P3, b: P3, s: { w?: number; foot?: number; deck?: boolean; bollards?: boolean; concrete?: boolean } = {}): void {
  const w = s.w ?? 3, len = Math.hypot(b[0] - a[0], b[2] - a[2]), n: P3 = [(b[0] - a[0]) / len, 0, (b[2] - a[2]) / len], f = new Frame(a, n), foot = (s.foot ?? -2) - a[1], m = s.concrete ? 'coralConc' : 'teak', T: Tint = s.concrete ? '#cfc5b2' : '#8d745a';
  for (let d = 0.4; d < len; d += 3) {
    for (const e of [-1, 1]) {
      k.tube(s.concrete ? 'coralConc' : 'palmTrunk', [f.p(e * (w / 2 - 0.18), foot, d), f.p(e * (w / 2 - 0.18), -0.1, d)], s.concrete ? 0.2 : 0.13, 9, s.concrete ? '#c2b8a6' : '#8b7a66');
      // Muschelrand
      k.tube('lavaStone', [f.p(e * (w / 2 - 0.18), foot, d), f.p(e * (w / 2 - 0.18), foot * 0.62, d)], s.concrete ? 0.215 : 0.145, 9, '#7d8a72', { cap: false });
    }
    k.box(m, f, -w / 2, w / 2, -0.32, -0.1, d - 0.11, d + 0.11, T, '');
    if (d + 3 < len && !s.concrete) k.tube('teak', [f.p(-w / 2 + 0.18, foot * 0.7, d), f.p(w / 2 - 0.18, -0.3, d)], 0.05, 6, '#7d6850');
  }
  for (const e of [-1, 0, 1]) k.box(m, f, e * (w / 2 - 0.15) - 0.07, e * (w / 2 - 0.15) + 0.07, -0.24, -0.06, 0, len, T, 't');
  if (s.deck !== false) {
    if (s.concrete) k.box('coralConc', f, -w / 2, w / 2, -0.12, 0, 0, len, '#d8cfbd', 'u');
    else for (let d = 0; d < len; d += 0.2) k.box('teak', f, -w / 2 - 0.04 * Math.abs(Math.sin(d * 37)), w / 2 + 0.04 * Math.abs(Math.sin(d * 53)), -0.06, 0, d, Math.min(len, d + 0.186), scale('#c0a27c', 0.82 + 0.3 * Math.abs(Math.sin(d * 91))), 'u');
  }
  if (s.bollards !== false) for (let d = 3.4; d < len; d += 6) for (const e of [-1, 1]) {
    const p = f.p(e * (w / 2 - 0.12), 0, d);
    k.tube('steel', [p, [p[0], p[1] + 0.3, p[2]], [p[0], p[1] + 0.34, p[2]], [p[0], p[1] + 0.4, p[2]]], [0.09, 0.08, 0.14, 0.12], 9, '#3d4a4c');
  }
}

/** Offenes Holzboot mit hohem Bug, bunt gestreift. Bug zeigt in Richtung n von at(). */
export function longboat(k: Kit, f: Frame, s: { len?: number; tint?: Tint; band?: Tint; canopy?: Tint | null } = {}): void {
  const L = s.len ?? 8, n = 12, T = s.tint ?? '#8c5f3c', B = s.band ?? '#2f7f8a';
  const sec = (i: number): { d: number; w: number; top: number; bot: number } => {
    const t = i / n, bow = Math.pow(Math.max(0, t - 0.55) / 0.45, 2.2), st = Math.pow(Math.max(0, 0.18 - t) / 0.18, 2);
    return { d: (t - 0.5) * L, w: 0.86 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.35) / 0.65, 2.4)), 0.6) * (1 - st * 0.25) + 0.03, top: 0.62 + bow * 1.35 + st * 0.2, bot: -0.12 + bow * 1.0 };
  };
  for (let i = 0; i < n; i++) {
    const a = sec(i), b = sec(i + 1);
    for (const e of [-1, 1]) {
      const ring = (c: ReturnType<typeof sec>): P3[] => [f.p(0, c.bot, c.d), f.p(e * c.w * 0.68, c.bot + (c.top - c.bot) * 0.3, c.d), f.p(e * c.w * 0.94, c.bot + (c.top - c.bot) * 0.74, c.d), f.p(e * c.w, c.top, c.d)];
      const p = ring(a), q = ring(b);
      for (let j = 0; j < 3; j++) {
        const Q: [P3, P3, P3, P3] = e > 0 ? [p[j]!, p[j + 1]!, q[j + 1]!, q[j]!] : [q[j]!, q[j + 1]!, p[j + 1]!, p[j]!];
        const R: [P3, P3, P3, P3] = [Q[3], Q[2], Q[1], Q[0]];
        k.quad('planks', Q, j === 2 ? B : T);
        k.quad('planks', R, scale(T, 0.7), [0, 0], { shadow: false });
      }
      k.tube('teak', [f.p(e * a.w, a.top, a.d), f.p(e * b.w, b.top, b.d)], 0.035, 5, '#d8c9a8', { cap: false });
    }
  }
  for (const t of [-0.28, -0.05, 0.16]) k.box('teak', f, -0.78, 0.78, 0.36, 0.41, t * L - 0.13, t * L + 0.13, '#b08a60', '');
  const c = s.canopy === undefined ? '#e6dcc4' : s.canopy;
  if (c) {
    for (const [a, d] of [[-0.75, -0.3], [0.75, -0.3], [-0.75, 0.12], [0.75, 0.12]] as const) k.tube('steel', [f.p(a, 0.55, d * L), f.p(a, 1.95, d * L)], 0.02, 5, '#8f8a7e');
    for (let i = 0; i < 6; i++) {
      const g = (j: number): readonly [number, number] => [-0.95 + (1.9 * j) / 6, 1.95 + 0.22 * Math.sin((Math.PI * j) / 6)], [u, y] = g(i), [v, z] = g(i + 1);
      k.quad('cloth', [f.p(u, y, 0.15 * L), f.p(v, z, 0.15 * L), f.p(v, z, -0.33 * L), f.p(u, y, -0.33 * L)], c);
    }
  }
  const top = sec(n);
  for (const [i, t] of (['#d8362f', '#e2b33a', '#e06aa4'] as const).entries()) k.tube('cloth', [f.p(0, top.top - 0.1 - i * 0.08, top.d + 0.02), f.p(0.06, top.top - 0.5 - i * 0.1, top.d - 0.05), f.p(0.02 + i * 0.03, top.top - 0.9 - i * 0.07, top.d - 0.12)], 0.03, 5, t);
}

/** Bruchsteinmauer mit Deckplatte zwischen zwei Punkten. */
export function stoneWall(k: Kit, a: readonly [number, number], b: readonly [number, number], y: number, h: number, mat: 'paras' | 'mossWall' | 'lavaStone' | 'coralConc' = 'paras', t = 0.4): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P3 = [-(b[1] - a[1]) / len, 0, (b[0] - a[0]) / len], f = new Frame([a[0], y, a[1]], n), s = f.u[0] * (b[0] - a[0]) + f.u[2] * (b[1] - a[1]) > 0 ? 1 : -1;
  const [a0, a1] = s > 0 ? [0, len] : [-len, 0];
  k.box(mat, f, a0, a1, -0.2, h, -t / 2, t / 2, '#ffffff');
  k.box('paras', f, a0 - 0.05, a1 + 0.05, h, h + 0.08, -t / 2 - 0.06, t / 2 + 0.06, '#e2d8c6', '');
}

/** Surfbretter, aufrecht im Ständer. */
export function surfRack(k: Kit, f: Frame, n: number, seed = 1): void {
  const r = rng(seed * 23 + 2), c: Tint[] = ['#efe8d8', '#e2b33a', '#3f9a9a', '#d9623a', '#efe8d8', '#7fb3c8'], w = n * 0.62;
  for (const y of [0.35, 1.15]) k.tube('bambooPole', [f.p(-w / 2 - 0.2, y, -0.12), f.p(w / 2 + 0.2, y, -0.12)], 0.035, 6, '#cfae6e');
  for (const a of [-w / 2 - 0.2, w / 2 + 0.2]) k.tube('bambooPole', [f.p(a, 0, -0.12), f.p(a, 1.3, -0.12)], 0.045, 7, '#cfae6e');
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + (i + 0.5) * 0.62, h = 2 + r() * 0.7, t = c[Math.floor(r() * 6)]!, tilt = 0.16, m = 9;
    const E = (j: number, e: number, o: number): P3 => {
      const q = j / m, b = 0.25 * Math.pow(Math.sin(Math.PI * Math.min(0.995, 0.06 + q * 0.94)), 0.55);
      return f.p(a + e * b, 0.03 + q * h, 0.1 - q * h * tilt * 0.4 + o);
    };
    for (let j = 0; j < m; j++) {
      const g = j === 5 ? c[Math.floor(r() * 6)]! : t;
      k.quad('paint', [E(j, -1, 0.05), E(j, 1, 0.05), E(j + 1, 1, 0.05), E(j + 1, -1, 0.05)], g);
      k.quad('paint', [E(j, 1, 0), E(j, -1, 0), E(j + 1, -1, 0), E(j + 1, 1, 0)], scale(g, 0.8));
    }
  }
}
