/**
 * src/look/ortBauThanu.ts: Bausteine für Sri Thanu: geschwungene Palmdächer, Yoga-Shalas, Hängematten, Bodenkissen, Klangschalen,
 * Makramee, Batiktücher, Dampfkuppel aus Lehm, Gong, Saftbar, Eisfässer, geharkte Sandkreise. Rahmen f wie in tropenBau.ts:
 * Ursprung = Mitte der Vorderkante am Boden, n zeigt zum Betrachter. Keine Kollision.
 */
import { Frame, scale, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import { ball } from './ortBau';
import { topf } from './ortBauBali';
import type { LookId } from './surfaces';
import { at } from './tropenBau';

const TAU = Math.PI * 2;
type Vier = readonly [P3, P3, P3, P3];
type UV = readonly [number, number];

/** Viereck so legen, dass seine Vorderseite in Richtung n zeigt. */
export function seite(k: Kit, mat: LookId, p: Vier, uv: readonly [UV, UV, UV, UV], n: P3, tint: Tint, o: { normals?: readonly P3[]; tints?: readonly Tint[]; shadow?: boolean } = {}): void {
  const u = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]] as const, w = [p[3][0] - p[1][0], p[3][1] - p[1][1], p[3][2] - p[1][2]] as const;
  const d = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2], f = d < 0, R = <T,>(l: readonly T[]): T[] => (f ? [...l].reverse() : [...l]);
  k.poly(mat, R(p), R(uv), tint, { ...(o.normals ? { normals: R(o.normals) } : {}), ...(o.tints ? { tints: R(o.tints) } : {}), ...(o.shadow === undefined ? {} : { shadow: o.shadow }) });
}

const norm = (a: P3, b: P3, c: P3): P3 => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};
const hin = (n: P3, w: P3): P3 => (n[0] * w[0] + n[1] * w[1] + n[2] * w[2] < 0 ? [-n[0], -n[1], -n[2]] : n);

/** An Spitzen fällt das Gitter zusammen: dort gilt die grobe Richtung. */
const glatt = (v: P3, n: P3): P3 => { if (Math.hypot(...n) > 0.5) return hin(n, v); const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };

/** Glatte Fläche aus einem Gitter P(i, j); n(i, j) = grobe Richtung der Vorderseite. beide = auch die Rückseite zeichnen. */
export function tuch(k: Kit, mat: LookId, nx: number, ny: number, P: (i: number, j: number) => P3, vorn: (i: number, j: number) => P3, tint: Tint | ((i: number, j: number) => Tint), o: { beide?: Tint | true; uv?: number; shadow?: boolean } = {}): void {
  const N = (i: number, j: number): P3 => glatt(vorn(i, j), norm(P(Math.max(0, i - 1), Math.max(0, j - 1)), P(Math.min(nx, i + 1), Math.max(0, j - 1)), P(Math.min(nx, i + 1), Math.min(ny, j + 1))));
  const T = typeof tint === 'function' ? tint : null, s = o.uv ?? 1;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, p = c.map(([a, b]) => P(a, b)) as unknown as Vier, uv = c.map(([a, b]): UV => [a * s, b * s]) as unknown as readonly [UV, UV, UV, UV], n = c.map(([a, b]) => N(a, b)), t = T ? { tints: c.map(([a, b]) => T(a, b)) } : {};
    seite(k, mat, p, uv, vorn(i, j), T ? '#ffffff' : (tint as Tint), { normals: n, ...t, ...(o.shadow === undefined ? {} : { shadow: o.shadow }) });
    if (o.beide) { const v = vorn(i, j), r: P3 = [-v[0], -v[1], -v[2]]; seite(k, mat, p.map((e, q): P3 => [e[0] - n[q]![0] * 0.012, e[1] - n[q]![1] * 0.012, e[2] - n[q]![2] * 0.012]) as unknown as Vier, uv, r, o.beide === true ? (T ? '#ffffff' : (tint as Tint)) : o.beide, { normals: n.map((q): P3 => [-q[0], -q[1], -q[2]]), ...(o.beide === true ? t : {}), shadow: false }); }
  }
}

/** Geschwungenes Palmdach über w × d (Vorderkante bei d = 0): Der First biegt sich an den Enden hoch, die Traufe läuft flach aus. */
export function palmdach(k: Kit, f: Frame, w: number, d: number, y: number, rise: number, over = 1, tint: Tint = '#b0935f'): void {
  const W = w / 2 + over, D = d / 2 + over, nx = Math.max(8, Math.round(w / 1.1)), nt = 6, m = -d / 2;
  const P = (e: number) => (i: number, j: number): P3 => {
    const q = (i / nx) * 2 - 1, t = j / nt, R = y + rise * (1 + 0.26 * q * q), E = y - 0.12 + 0.34 * q ** 4;
    return f.p(q * W * (0.8 + 0.2 * t), E + (R - E) * (1 - t) ** 1.5, m + e * D * t);
  };
  for (const e of [-1, 1]) {
    const p = P(e), v: P3 = [f.n[0] * e * 0.5, 1, f.n[2] * e * 0.5];
    tuch(k, 'thatch', nx, nt, p, () => v, (_i, j) => scale(tint, 0.82 + 0.05 * j), { uv: 1 });
    tuch(k, 'thatch', nx, 3, (i, j) => { const a = p(i, j * 2); return [a[0], a[1] - 0.2, a[2]]; }, () => [-v[0], -1, -v[2]], scale(tint, 0.42), { shadow: false });
    // Dicke, ausgefranste Traufe
    for (let i = 0; i < nx * 2; i++) {
      const A = p(i / 2, nt), B = p((i + 1) / 2, nt), h = 0.36 + 0.09 * Math.sin(i * 2.7) + 0.05 * Math.sin(i * 7.1);
      seite(k, 'thatch', [[A[0], A[1] - h, A[2]], [B[0], B[1] - h * 0.92, B[2]], [B[0], B[1] + 0.02, B[2]], [A[0], A[1] + 0.02, A[2]]], [[i * 0.5, 0], [i * 0.5 + 0.5, 0], [i * 0.5 + 0.5, h], [i * 0.5, h]], [f.n[0] * e, 0, f.n[2] * e], scale(tint, 0.78 + (i % 3) * 0.1));
    }
  }
  // Giebel aus Flechtwerk, etwas zurückgesetzt
  for (const e of [-1, 1]) {
    const i = e < 0 ? 0 : nx, a = P(-1), b = P(1);
    for (let j = 0; j < nt; j++) seite(k, 'weave', [a(i, j + 1), b(i, j + 1), b(i, j), a(i, j)], [[0, 0], [2, 0], [1.6, 0.6], [0.4, 0.6]], [f.u[0] * e, 0, f.u[2] * e], '#a5834f');
  }
  k.tube('thatch', Array.from({ length: nx + 1 }, (_, i) => { const p = P(1)(i, 0); return [p[0], p[1] + 0.05, p[2]] as P3; }), 0.19, 8, scale(tint, 0.72));
}

/** Rundes Palmdach mit geschwungener Kegelform. */
export function runddach(k: Kit, x: number, y: number, z: number, r: number, rise: number, tint: Tint = '#b0935f'): void {
  const n = 22, m = 6, P = (i: number, j: number): P3 => { const a = (i / n) * TAU, t = j / m; return [x + Math.cos(a) * r * t, y + rise * (1 - t) ** 1.55, z + Math.sin(a) * r * t]; }, V = (i: number): P3 => { const a = ((i + 0.5) / n) * TAU; return [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6]; };
  tuch(k, 'thatch', n, m, P, V, (_i, j) => scale(tint, 0.8 + 0.05 * j));
  tuch(k, 'thatch', n, 3, (i, j) => { const p = P(i, j * 2); return [p[0], p[1] - 0.18, p[2]]; }, (i) => { const v = V(i); return [-v[0], -1, -v[2]]; }, scale(tint, 0.42), { shadow: false });
  for (let i = 0; i < n * 2; i++) {
    const A = P(i / 2, m), B = P((i + 1) / 2, m), h = 0.3 + 0.08 * Math.sin(i * 2.7), a = ((i + 0.5) / n / 2) * TAU;
    seite(k, 'thatch', [[A[0], A[1] - h, A[2]], [B[0], B[1] - h, B[2]], B, A], [[i * 0.4, 0], [i * 0.4 + 0.4, 0], [i * 0.4 + 0.4, h], [i * 0.4, h]], [Math.cos(a), 0, Math.sin(a)], scale(tint, 0.76 + (i % 3) * 0.1));
  }
  ball(k, [x, y + rise + 0.06, z], 0.24, scale(tint, 0.82), 'thatch', 9);
}

/** Runder Pavillon: Holzpodest, fünf Pfosten auf Steinfüßen mit Kopfbändern, Ringbalken, Sparren, geraffte Leinenvorhänge, Korblampe. */
export function pavillon(k: Kit, x: number, y: number, z: number): void {
  const V = (a: number, r: number, h: number): P3 => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r], H = 2.42, R = 1.9;
  k.tube('teak', [[x, y, z], [x, y + 0.09, z], [x, y + 0.11, z]], [2.45, 2.45, 2.38], 20, '#8f6b49');
  k.tube('teak', Array.from({ length: 11 }, (_, i) => V((i / 10) * TAU, R - 0.06, H)), 0.075, 5, '#7d5636', { cap: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.4; k.tube('teak', [V(a, 2.72, H - 0.12), V(a, 1.35, H + 0.42), V(a, 0.12, H + 1.85)], [0.035, 0.045, 0.04], 4, '#946b45', { cap: false }); }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    k.tube('limestone', [V(a, R, 0.08), V(a, R, 0.26), V(a, R, 0.3)], [0.19, 0.15, 0.1], 9, '#b9ad97');
    k.tube('teak', [V(a, R, 0.28), V(a, R - 0.06, H)], [0.085, 0.07], 7, '#a87a4e');
    k.tube('cloth', [V(a, R - 0.04, H - 0.3), V(a, R - 0.04, H - 0.14)], 0.1, 8, '#d8c39a');
    for (const e of [-1, 1]) k.tube('teak', [V(a, R - 0.03, H - 0.72), V(a + e * 0.32, R - 0.12, H)], 0.045, 4, '#946b45', { cap: false });
    // Leinen, an den Pfosten gerafft
    if (i % 2 === 0) tuch(k, 'cloth', 6, 4, (u, j) => { const t = j / 4, eng = 0.06 + 0.32 * (1 - Math.sin(Math.min(1, t / 0.62) * 1.5708)) + 0.16 * Math.max(0, t - 0.62); return V(a + 0.07 + (u / 6) * eng, R - 0.1 + 0.05 * (u % 2 ? 1 : -1) * (0.6 + 0.4 * t), H - 0.05 - (H - 0.2) * t); }, () => [Math.cos(a), 0.05, Math.sin(a)], '#efe6d2', { beide: true });
  }
  k.wire([x, y + H + 1.5, z], [x, y + 2.5, z], 0, 0.012);
  k.tube('weave', [[x, y + 2.52, z], [x, y + 2.36, z], [x, y + 2.12, z]], [0.07, 0.3, 0.36], 11, '#c79a5e', { cap: false });
  k.tube('glow', [[x, y + 2.3, z], [x, y + 2.18, z]], [0.1, 0.13], 9, '#ffd9a0', { shadow: false });
  k.halo([x, y + 2.18, z], 0.9, '#ffd9a0', 0.35); k.lamp([x, y + 2.0, z], '#ffd9a0', 1.1);
  runddach(k, x, y + 2.35, z, 2.9, 2.3);
}

/** Flaches Bodenkissen mit Mittelnaht. */
export function kissen(k: Kit, x: number, y: number, z: number, r: number, tint: Tint): void {
  k.tube('cloth', [[x, y, z], [x, y + 0.1, z], [x, y + 0.2, z]], [r * 0.86, r * 1.06, r * 0.7], 10, tint);
  k.tube('cloth', [[x, y + 0.195, z], [x, y + 0.215, z]], 0.035, 3, scale(tint, 0.6), { cap: false });
}

/** Bodenkissen im Kreis um einen niedrigen runden Tisch mit Tee. */
export function kissenkreis(k: Kit, x: number, y: number, z: number, n: number, r: number, tints: readonly Tint[], tisch = true): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + x; kissen(k, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.34, tints[i % tints.length]!); }
  if (!tisch) return;
  k.tube('teak', [[x, y + 0.3, z], [x, y + 0.36, z]], r * 0.55, 18, '#9a6f45');
  k.tube('teak', [[x, y, z], [x, y + 0.3, z]], [r * 0.16, r * 0.26], 10, '#7a5538');
  ball(k, [x, y + 0.45, z], 0.1, '#5f7f86', 'paint', 9, 0.85);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + z; k.tube('paint', [[x + Math.cos(a) * r * 0.36, y + 0.36, z + Math.sin(a) * r * 0.36], [x + Math.cos(a) * r * 0.36, y + 0.43, z + Math.sin(a) * r * 0.36]], [0.03, 0.045], 8, '#efe6d2'); }
}

/** Klangschale aus Bronze auf einem Kissen, Klöppel daneben. */
export function klangschale(k: Kit, x: number, y: number, z: number, r: number, tint: Tint = '#b0486a'): void {
  const p: readonly (readonly [number, number])[] = [[0.3, 0], [0.62, 0.06], [0.84, 0.22], [0.96, 0.46], [1, 0.7], [0.97, 0.92]], b = y + 0.09, V = (q: readonly [number, number][]): P3[] => q.map((e) => [x, b + e[1] * r, z]);
  k.tube('cloth', [[x, y, z], [x, y + 0.05, z], [x, y + 0.1, z]], [r * 0.86, r * 0.98, r * 0.66], 14, tint);
  k.tube('galv', V(p as [number, number][]), p.map((e) => e[0] * r), 20, '#e2a546', { cap: false });
  tuch(k, 'galv', 20, 4, (i, q) => { const a = (i / 20) * TAU, [w, h] = ([[0.97, 0.92], [0.9, 0.88], [0.84, 0.5], [0.6, 0.16], [0, 0.1]] as const)[q]!; return [x + Math.cos(a) * w * r, b + h * r, z + Math.sin(a) * w * r]; }, () => [0, 1, 0], (_i, q) => (q < 2 ? '#f0c060' : '#8f5f28'), { shadow: false });
  k.tube('teak', [[x + r * 1.2, y + 0.03, z - r * 0.5], [x + r * 1.35, y + 0.03, z + r * 0.7]], 0.028, 6, '#8a5f3c');
}

/** Hängematte zwischen zwei Punkten, mit Fransen. */
export function haengematte(k: Kit, a: P3, b: P3, sag: number, tint: Tint, streif: Tint): void {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), u: P3 = [(b[0] - a[0]) / L, 0, (b[2] - a[2]) / L], s: P3 = [-u[2], 0, u[0]], n = 14, m = 6;
  const M = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const P = (i: number, j: number): P3 => { const t = 0.16 + 0.68 * (i / n), c = M(t), q = (j / m) * 2 - 1, w = 0.62 * Math.sin(Math.PI * (0.12 + 0.76 * (i / n))) ** 0.6; return [c[0] + s[0] * q * w, c[1] + q * q * 0.34, c[2] + s[2] * q * w]; };
  tuch(k, 'cloth', n, m, P, () => [0, 1, 0], (i, j) => ((i + (j % 2)) % 4 < 2 ? tint : streif), { beide: true });
  for (const [e, i] of [[a, 0], [b, n]] as const) for (let j = 0; j <= m; j += 1) k.wire(e, P(i, j), 0.02, 0.008, '#e6d9bd');
  for (const j of [0, m]) for (let i = 1; i < n; i++) { const p = P(i, j); k.wire(p, [p[0], p[1] - 0.26 - 0.05 * (i % 2), p[2]], 0, 0.012, '#f0e6cf'); }
}

/** Makramee an einer Stange zwischen a und b: Rauten aus Schnur, unten Fransen in einer Spitze. */
export function makramee(k: Kit, a: P3, b: P3, h: number, tint: Tint = '#f0e6cf', masche = 0.17): void {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(6, Math.round(L / masche)), r = 5, P = (i: number, j: number): P3 => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] - 0.04 - (h * 0.62 * j) / r, a[2] + (b[2] - a[2]) * t]; };
  k.tube('teak', [a, b], 0.035, 7, '#8a6442');
  for (let j = 0; j < r; j++) for (let i = j % 2; i <= n; i += 2) for (const e of [-1, 1]) if (i + e >= 0 && i + e <= n) k.tube('cloth', [P(i, j), P(i + e, j + 1)], 0.014, 4, tint, { cap: false });
  for (let i = 0; i <= n; i++) { const p = P(i, r), q = 1 - Math.abs((i / n) * 2 - 1); k.tube('cloth', [p, [p[0], p[1] - h * (0.12 + 0.26 * q), p[2]]], [0.018, 0.03], 4, scale(tint, 0.94), { cap: false }); }
}

/** Batiktuch zwischen zwei Punkten: Kreise und Strahlen aus gebundener Farbe, leicht gebläht. */
export function batik(k: Kit, a: P3, b: P3, h: number, c: readonly [Tint, Tint, Tint], bauch = 0.25, fein = 6): void {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), s: P3 = [-(b[2] - a[2]) / L, 0, (b[0] - a[0]) / L], n = Math.max(8, Math.round(L * fein)), m = Math.max(7, Math.round(h * fein));
  const P = (i: number, j: number): P3 => { const t = i / n, v = j / m, w = bauch * Math.sin(v * Math.PI * 0.75) * (0.6 + 0.4 * Math.sin(t * 9)); return [a[0] + (b[0] - a[0]) * t + s[0] * w, a[1] + (b[1] - a[1]) * t - h * v - 0.05 * Math.sin(t * Math.PI), a[2] + (b[2] - a[2]) * t + s[2] * w]; };
  const T = (i: number, j: number): Tint => { const x = (i / n - 0.5) * L, y = (j / m - 0.5) * h, d = Math.hypot(x, y) / Math.min(L, h), w = d * 5.2 + 0.5 * Math.sin(Math.atan2(y, x) * 8) + 0.2 * Math.sin(x * 9 + y * 7); return c[((Math.floor(w) % 3) + 3) % 3]!; };
  tuch(k, 'cloth', n, m, P, () => s, T, { beide: true });
  k.wire(a, b, 0.03, 0.014, '#d8c9a4');
}

/** Dampfsauna: Lehmkuppel mit niedriger Tür, Tuch, Kamin und bunten Glasböden in der Wand. */
export function dampfkuppel(k: Kit, x: number, y: number, z: number, R: number, yaw: number, tint: Tint = '#c48a5c'): void {
  const n = 28, m = 9, q = rng(Math.round(x * 7 + z)), f = at(x, y, z, yaw), P = (i: number, j: number): P3 => {
    const a = (i / n) * TAU, e = (j / m) * Math.PI * 0.5, w = 1 + 0.018 * Math.sin(a * 5 + j) + 0.014 * Math.sin(a * 11 - j * 2);
    return [x + Math.cos(a) * Math.cos(e) * R * w, y + Math.sin(e) ** 0.86 * R * 0.94, z + Math.sin(a) * Math.cos(e) * R * w];
  };
  tuch(k, 'stucco', n, m, P, (i, j) => { const a = ((i + 0.5) / n) * TAU, e = ((j + 0.5) / m) * 1.57; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; }, (i, j) => scale(tint, 0.84 + 0.024 * j + 0.05 * Math.sin(i * 1.7)));
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; ball(k, [x + Math.cos(a) * (R + 0.12), y + 0.12, z + Math.sin(a) * (R + 0.12)], 0.2 + q() * 0.08, scale('#b7a98f', 0.8 + q() * 0.4), 'limestone', 7, 0.8, true); }
  // Eingang: kurzer Tunnel mit rundem Bogen
  const B = (t: number, r: number, d: number): P3 => { const a = Math.PI * t; return f.p(Math.cos(a) * r, 0.55 + Math.sin(a) * r, d); }, D0 = R * 0.72, D1 = R * 1.14;
  for (let i = 0; i < 12; i++) {
    const s = i / 12, e = (i + 1) / 12, o = Math.PI * (s + 0.5 / 12), v: P3 = [f.u[0] * Math.cos(o), Math.sin(o), f.u[2] * Math.cos(o)];
    seite(k, 'stucco', [B(s, 0.82, D0), B(s, 0.82, D1), B(e, 0.82, D1), B(e, 0.82, D0)], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]], v, scale(tint, 1.05));
    seite(k, 'stucco', [B(s, 0.82, D1), B(s, 0.58, D1), B(e, 0.58, D1), B(e, 0.82, D1)], [[0, 0], [0.3, 0], [0.3, 0.3], [0, 0.3]], f.n, scale(tint, 1.16));
    seite(k, 'dark', [f.p(0, 0.55, D1 - 0.16), B(s, 0.6, D1 - 0.16), B(e, 0.6, D1 - 0.16), f.p(0, 0.55, D1 - 0.16)], [[0, 0], [1, 0], [1, 1], [0, 1]], f.n, '#2a1a12');
  }
  for (const e of [-1, 1]) k.box('stucco', f, e < 0 ? -0.82 : 0.58, e < 0 ? -0.58 : 0.82, 0, 0.56, D0, D1, scale(tint, 1.1), 'b');
  k.quad('dark', [f.p(-0.6, 0, D1 - 0.16), f.p(0.6, 0, D1 - 0.16), f.p(0.6, 0.56, D1 - 0.16), f.p(-0.6, 0.56, D1 - 0.16)], '#2a1a12', [0, 0], { shadow: false });
  tuch(k, 'cloth', 8, 6, (i, j) => f.p(-0.56 + 0.6 * (i / 8), 1.06 - 1.02 * (j / 6), D1 - 0.1 + 0.05 * Math.sin(i * 2.2)), () => f.n, (_i, j) => (j > 4 ? '#e8b23a' : '#b0486a'), { beide: true });
  k.tube('stucco', [f.p(0, R * 0.86, 0), f.p(0, R * 1.18, 0)], [0.3, 0.2], 12, scale(tint, 1.08), { cap: false });
  // Flaschenböden leuchten von innen
  for (let i = 0; i < 16; i++) {
    const a = (yaw * Math.PI) / 180 - 1.5708 + 0.75 + (i / 15) * (TAU - 1.5), e = 0.34 + (i % 2) * 0.26, c = ['#5fd4c0', '#ffd23f', '#ff9ec4', '#8fc8ff'][i % 4]!, r = R * 1.0;
    ball(k, [x + Math.cos(-a) * Math.cos(e) * r, y + Math.sin(e) ** 0.86 * r * 0.94, z - Math.sin(-a) * Math.cos(e) * r * -1], 0.1, scale(c, 0.9), 'glow', 7);
  }
}

/** Bronzescheibe des Gongs: gewölbte Ringe um den Buckel. P(r, a) legt einen Punkt in die Ebene, n = Vorderseite. */
export function gongscheibe(k: Kit, r: number, P: (r: number, a: number, h: number) => P3, n: P3, beide = true): void {
  const prof: readonly (readonly [number, number, Tint])[] = [[0, 0.2, '#e9b758'], [0.1, 0.19, '#e9b758'], [0.2, 0.1, '#c98a35'], [0.24, 0.06, '#7a4a1e'], [0.42, 0.075, '#d29a44'], [0.62, 0.07, '#b87a30'], [0.66, 0.05, '#6e421b'], [0.84, 0.05, '#d8a24a'], [0.95, 0.02, '#a86c2a'], [1, -0.07, '#7a4a1e']], N = 36;
  tuch(k, 'galv', N, prof.length - 1, (i, j) => P(prof[j]![0] * r, (i / N) * TAU, prof[j]![1] * r), () => n, (_i, j) => scale(prof[j]![2], 1.15), beide ? { beide: true } : {});
}

/** Großer Gong in einem runden Holzbogen auf Steinfüßen, Klöppel daneben. */
export function gongtor(k: Kit, f: Frame, r: number, scheibe = true): void {
  const c = r + 0.95, B = r + 0.62, bogen = (q: number, n: number): P3[] => Array.from({ length: n + 1 }, (_, i) => { const a = -0.62 + (Math.PI + 1.24) * (i / n); return f.p(Math.cos(a) * q, c + Math.sin(a) * q, 0); });
  k.tube('teak', bogen(B, 30), 0.17, 10, '#b07a48');
  k.tube('bambooPole', bogen(B + 0.24, 30), 0.06, 7, '#cfae6e');
  for (const e of [-1, 1]) {
    k.tube('teak', [f.p(e * B * 0.81, c - B * 0.58, 0), f.p(e * B * 0.95, -0.1, 0.7)], 0.13, 9, '#8a5a38'); k.tube('teak', [f.p(e * B * 0.81, c - B * 0.58, 0), f.p(e * B * 0.95, -0.1, -0.7)], 0.13, 9, '#8a5a38');
    k.wire(f.p(e * r * 0.52, c + Math.sqrt(B * B - (r * 0.52) ** 2), 0), f.p(e * r * 0.48, c + r * 0.86, 0), 0, 0.035, '#e6d9bd');
    for (let i = 0; i < 4; i++) ball(k, f.p(e * (B * 0.95 + (i % 2 ? 0.34 : -0.3)), 0.12, i < 2 ? 0.7 : -0.7), 0.3, scale('#d9cdb6', 0.8 + i * 0.08), 'limestone', 9, 0.62, true);
  }
  if (scheibe) gongscheibe(k, r, (q, a, h) => f.p(Math.cos(a) * q, c + Math.sin(a) * q, h + 0.05), f.n);
  k.tube('teak', [f.p(B + 0.9, 0.05, 0.6), f.p(B + 0.4, 1.7, 0.2)], 0.045, 7, '#7a5236');
  ball(k, f.p(B + 0.38, 1.8, 0.18), 0.2, '#b0486a', 'cloth', 10);
}

/** Holzfass mit Eiswasser. */
export function eisfass(k: Kit, x: number, y: number, z: number, r = 0.62, seed = 1): void {
  const q = rng(seed * 19 + 3), h = r * 1.5;
  k.tube('planks', [[x, y, z], [x, y + h * 0.5, z], [x, y + h, z]], [r * 0.92, r * 1.04, r * 0.95], 18, '#b58a5a', { cap: false, swapUv: true });
  k.tube('planks', [[x, y + h, z], [x, y + h * 0.7, z]], r * 0.87, 18, '#7d5a3a', { cap: false });
  for (const t of [0.14, 0.82]) k.tube('galv', [[x, y + h * t - 0.03, z], [x, y + h * t + 0.03, z]], r * (t < 0.5 ? 0.985 : 1.0) + 0.012, 18, '#8f8a80', { cap: false });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, b = ((i + 1) / 18) * TAU; k.poly('paddy', [[x, y + h * 0.86, z], [x + Math.cos(b) * r * 0.88, y + h * 0.86, z + Math.sin(b) * r * 0.88], [x + Math.cos(a) * r * 0.88, y + h * 0.86, z + Math.sin(a) * r * 0.88]], [[0, 0], [1, 0], [1, 1]], [1.3, 1.6, 1.7], { normal: [0, 1, 0], shadow: false }); }
  for (let i = 0; i < 9; i++) { const a = q() * TAU, d = q() * r * 0.66; k.block('paint', x + Math.cos(a) * d, y + h * 0.83, z + Math.sin(a) * d, 0.13, 0.12, 0.13, '#eaf7fa', q() * 90); }
}

/** Turm aus flachen runden Steinen. */
export function steinmann(k: Kit, x: number, y: number, z: number, s: number, seed = 1): void {
  const q = rng(seed * 31 + 7);
  let h = y;
  for (let i = 0; i < 5; i++) { const r = s * (0.62 - i * 0.1) * (0.9 + q() * 0.2), e = r * 0.62; ball(k, [x + (q() - 0.5) * 0.12 * s, h + e * 0.94, z + (q() - 0.5) * 0.12 * s], r, scale('#d9cdb6', 0.75 + q() * 0.4), 'limestone', 11, 0.62, true); h += e * 1.82; }
}

/** Geharkter Sandkreis: konzentrische Rillen um einen Stein. */
export function zensand(k: Kit, x: number, y: number, z: number, R: number, o: { sand?: Tint; rille?: Tint; stein?: number; seed?: number } = {}): void {
  const n = 40, ring = (a: number, b: number, mat: LookId, t: Tint, lift: number): void => {
    for (let i = 0; i < n; i++) { const p = -(i / n) * TAU, q = -((i + 1) / n) * TAU, V = (w: number, r: number): P3 => [x + Math.cos(w) * r, y + lift, z + Math.sin(w) * r]; k.poly(mat, a > 0 ? [V(p, a), V(p, b), V(q, b), V(q, a)] : [V(p, 0), V(p, b), V(q, b)], a > 0 ? [[p * a, a], [p * b, b], [q * b, b], [q * a, a]] : [[0, 0], [p * b, b], [q * b, b]], t, { normal: [0, 1, 0], shadow: false }); }
  };
  ring(0, R, 'sand', o.sand ?? '#fff6e2', 0.011);
  for (let r = R - 0.3; r > (o.stein ?? 0) + 0.25; r -= 0.34) ring(r, r + 0.12, 'sand', o.rille ?? '#a98f68', 0.0145);
  if (o.stein) steinmann(k, x, y, z, o.stein, o.seed ?? 1);
}

/** Mandala auf dem Boden: Kreise und Blütenblätter in Farbe, flach und befahrbar. boden = Höhe je Ort, wenn die Fläche geneigt ist. */
export function mandala(k: Kit, x: number, y: number, z: number, R: number, c: readonly Tint[], blatt = 12, boden: (x: number, z: number) => number = () => y): void {
  const O = (px: number, pz: number, h: number): P3 => [px, boden(px, pz) + h, pz], V = (a: number, r: number, h: number): P3 => O(x + Math.cos(a) * r, z + Math.sin(a) * r, h), up = { normal: [0, 1, 0] as P3, shadow: false };
  const ring = (a: number, b: number, t: Tint, h: number): void => { const n = 48; for (let i = 0; i < n; i++) { const p = -(i / n) * TAU, q = -((i + 1) / n) * TAU; k.poly('coat', [V(p, a, h), V(p, b, h), V(q, b, h), V(q, a, h)], [[0.45, 0.45], [0.55, 0.45], [0.55, 0.55], [0.45, 0.55]], t, up); } };
  const blaetter = (n: number, r0: number, r1: number, w: number, t: Tint, h: number, dreh = 0): void => {
    for (let i = 0; i < n; i++) {
      const a = -((i + dreh) / n) * TAU, m = 7, L = (q: number, s: number): P3 => { const r = r0 + (r1 - r0) * q, b = w * Math.sin(Math.PI * q ** 0.8) * s; return O(x + Math.cos(a) * r + Math.sin(a) * b, z + Math.sin(a) * r - Math.cos(a) * b, h); };
      for (let j = 0; j < m; j++) k.poly('coat', [L(j / m, 1), L(j / m, -1), L((j + 1) / m, -1), L((j + 1) / m, 1)], [[0.45, 0.45], [0.55, 0.45], [0.55, 0.55], [0.45, 0.55]], t, up);
    }
  };
  const w = (Math.PI * R) / blatt;
  ring(R * 0.965, R, c[0]!, 0.012);
  blaetter(blatt, R * 0.5, R * 0.93, w * 0.62, c[1]!, 0.012); blaetter(blatt, R * 0.56, R * 0.86, w * 0.36, c[2]!, 0.0145);
  blaetter(blatt, R * 0.66, R * 0.95, w * 0.24, c[3]!, 0.013, 0.5);
  ring(R * 0.44, R * 0.48, c[0]!, 0.012);
  blaetter(blatt, R * 0.14, R * 0.43, w * 0.36, c[2]!, 0.012, 0.5); blaetter(blatt, R * 0.18, R * 0.36, w * 0.17, c[1]!, 0.0145, 0.5);
  ring(0.001, R * 0.13, c[3]!, 0.013); ring(0.001, R * 0.06, c[1]!, 0.0155);
}

/** Laternen aus Reispapier: rund mit Reifen, hängt h unter dem Punkt. */
export function papierlaterne(k: Kit, p: P3, h: number, r: number, tint: Tint = '#ffe2b0', power = 0.7): void {
  k.wire(p, [p[0], p[1] - h, p[2]], 0, 0.01);
  const m: P3 = [p[0], p[1] - h - r, p[2]], n = 7;
  k.tube('glow', Array.from({ length: n + 1 }, (_, i): P3 => [m[0], m[1] - r * 0.92 * Math.cos((i / n) * Math.PI), m[2]]), Array.from({ length: n + 1 }, (_, i) => Math.max(r * 0.2, r * Math.sin((i / n) * Math.PI))), 10, scale(tint, 0.95), { cap: false, shadow: false });
  k.halo(m, r * 3.4, tint, 0.4);
  k.lamp(m, tint, power);
}

/** Yogamatten in Reihen, an manchen liegt ein Block oder eine Flasche. */
export function matten(k: Kit, f: Frame, nx: number, nz: number, dx: number, dz: number, tints: readonly Tint[], seed = 1): void {
  const q = rng(seed * 57 + 1);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = (i - (nx - 1) / 2) * dx, d = -(j + 0.5) * dz, t = tints[Math.floor(q() * tints.length)]!, s = (q() - 0.5) * 0.06;
    k.box('cloth', f, a - 0.32 + s, a + 0.32 + s, 0, 0.018, d - 0.9, d + 0.9, t, 'u');
    k.box('cloth', f, a - 0.28 + s, a + 0.28 + s, 0.018, 0.02, d + 0.7, d + 0.74, scale(t, 1.5), 'u');
    if (q() < 0.4) k.box('paint', f, a + 0.42, a + 0.62, 0, 0.13, d + 0.3, d + 0.42, ['#e0b04a', '#8fb7a8', '#b0486a'][Math.floor(q() * 3)]!, 'u');
    if (q() < 0.3) k.tube('paint', [f.p(a - 0.46, 0, d + 0.5), f.p(a - 0.46, 0.2, d + 0.5), f.p(a - 0.46, 0.25, d + 0.5)], [0.04, 0.04, 0.02], 7, '#7fb6c0');
  }
}

/** Offene Yoga-Shala: Holzdeck, gebogene Stämme als Stützen, Palmdach, Vorhänge, Matten, Schalen. */
export function shala(k: Kit, f: Frame, w: number, d: number, o: { h?: number; rise?: number; seed?: number; stoff?: readonly [Tint, Tint, Tint]; deck?: number; innen?: 'matten' | 'kissen' | 'leer' } = {}): void {
  const h = o.h ?? 3.1, D = o.deck ?? 0.24, s = o.seed ?? 1, c = o.stoff ?? ['#e8b23a', '#d9743f', '#f2e6cc'], n = Math.max(2, Math.round(w / 3.6)), g = f.at(0, D);
  k.box('teakDeck', f, -w / 2 - 0.5, w / 2 + 0.5, 0, D, -d - 0.5, 0.5, '#ffffff', 'u');
  for (let i = 0; i <= n; i++) for (const e of [0, 1]) {
    const a = -w / 2 + (w * i) / n, b = e ? -d : 0, v = e ? -1 : 1;
    k.tube('teak', [g.p(a, 0, b + v * 0.2), g.p(a, h * 0.45, b + v * 0.28), g.p(a, h * 0.8, b + v * 0.08), g.p(a, h + 0.5, b - v * 0.5)], [0.15, 0.12, 0.11, 0.1], 9, '#a87a4e');
    if (i < n) for (const u of [0.22, 0.78]) k.tube('teak', [g.p(a, h * 0.72, b + v * 0.1), g.p(a + (w / n) * (u < 0.5 ? 0.24 : -0.0) + (u < 0.5 ? 0 : w / n) - (u < 0.5 ? 0 : (w / n) * 0.24), h, b)], 0.05, 6, '#93683f');
  }
  for (const b of [0, -d]) k.tube('teak', [g.p(-w / 2 - 0.4, h, b), g.p(w / 2 + 0.4, h, b)], 0.1, 8, '#93683f');
  for (let i = 0; i <= n; i++) k.tube('teak', [g.p(-w / 2 + (w * i) / n, h, 0), g.p(-w / 2 + (w * i) / n, h, -d)], 0.08, 7, '#93683f');
  palmdach(k, g, w, d, h, o.rise ?? d * 0.36, 1.1);
  // Sockel aus Naturstein, Sparrenköpfe unter der Traufe, Bambuslatten über den Pfetten
  k.box('limestone', f, -w / 2 - 0.62, w / 2 + 0.62, -0.02, D * 0.72, -d - 0.62, 0.62, '#8b867b', 'ut');
  for (let a = -w / 2 - 0.5; a <= w / 2 + 0.55; a += 0.62) for (const [b, v] of [[0, 1], [-d, -1]] as const) k.tube('teak', [g.p(a, h + 0.3, b - v * 0.5), g.p(a, h - 0.02, b + v * 0.95)], [0.05, 0.042], 4, '#7a5532', { shadow: false });
  for (const [b, v] of [[0.52, h + 0.05], [-d - 0.52, h + 0.05], [0.9, h - 0.05], [-d - 0.9, h - 0.05]] as const) k.tube('bambooPole', [g.p(-w / 2 - 0.9, v, b), g.p(w / 2 + 0.9, v, b)], 0.032, 5, '#c9a566', { shadow: false });
  // Geschnitzter Giebelschmuck an den Pfostenköpfen und Lamellenläden an der Rückseite: jedes zweite Feld geschlossen, eines halb offen
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + (w * i) / n + 0.16, b = a + w / n - 0.32, q = (i + s) % 3;
    if (q === 2) continue;
    const lo = q ? 1.1 : 0.08, hi = h - 0.22, m = (a + b) / 2, dd = -d;
    for (const [c0, c1] of [[a, m - 0.02], [m + 0.02, b]] as const) {
      for (const e of [c0, c1 - 0.07]) k.box('teak', g, e, e + 0.07, lo, hi, dd - 0.04, dd + 0.03, '#4a3020', 'ub');
      for (const y of [lo, hi - 0.09]) k.box('teak', g, c0, c1, y, y + 0.09, dd - 0.04, dd + 0.03, '#4a3020', '');
      const N = Math.floor((hi - lo - 0.18) / 0.115);
      for (let j = 0; j < N; j++) { const y = lo + 0.1 + j * 0.115; for (const e of [1, -1]) seite(k, 'teak', [g.p(c0 + 0.07, y, dd + 0.04), g.p(c1 - 0.07, y, dd + 0.04), g.p(c1 - 0.07, y + 0.1, dd - 0.05), g.p(c0 + 0.07, y + 0.1, dd - 0.05)], [[c0, y], [c1, y], [c1, y + 0.1], [c0, y + 0.1]], e > 0 ? [g.n[0] * 0.7, 0.7, g.n[2] * 0.7] : [-g.n[0] * 0.7, -0.7, -g.n[2] * 0.7], j % 2 ? '#5b3c26' : '#694730', { shadow: e > 0 }); }
    }
  }
  k.lamp(g.p(0, h * 0.62, -d + 0.8), '#ffb566', 34, 9);
  // Zusammengebundene Vorhänge an den Ecken
  for (const e of [-1, 1]) for (const b of [0.05, -d - 0.05]) {
    const a = e * (w / 2 - 0.34);
    k.tube('cloth', [g.p(a, h - 0.05, b), g.p(a, h * 0.6, b), g.p(a + e * 0.14, h * 0.42, b), g.p(a + e * 0.05, 0.1, b)], [0.28, 0.17, 0.08, 0.2], 9, c[e < 0 ? 0 : 1]!, { cap: false });
  }
  for (let i = 0; i < n; i++) papierlaterne(k, g.p(-w / 2 + (w * (i + 0.5)) / n, h, -d / 2), 0.35, 0.27 + 0.05 * (i % 2), i % 2 ? '#ffd9a0' : '#fff0d0', 0.8);
  if (o.innen === 'leer') return;
  if (o.innen === 'kissen') { const m = g.p(0, 0, -d / 2); kissenkreis(k, m[0], m[1], m[2], 8, Math.min(w, d) * 0.3, [...c, '#7a4a7a']); return; }
  matten(k, g.at(0, 0, -0.5), Math.floor((w - 1.4) / 1.3), Math.max(1, Math.floor((d - 1.6) / 2.4)), 1.3, 2.4, ['#7a4a8a', '#2f8f94', '#d9743f', '#e0b04a', '#8fb06a'], s);
  for (let i = 0; i < 3; i++) { const p = g.p(-1 + i, 0, -d + 0.5); klangschale(k, p[0], p[1], p[2], 0.2 + 0.05 * i); }
  for (const e of [-1, 1]) { const p = g.p(e * (w / 2 + 0.1), 0, 0.2); topf(k, p[0], p[1], p[2], 0.24, s + e, 'farn'); }
}

/** Runde Saftbar: Tresen aus Bambus, geschwungenes Dach, Früchte, Mixer, Hocker. offen = Lücke im Tresen (Grad). */
export function saftbar(k: Kit, x: number, y: number, z: number, seed: number): void {
  const R = 1.9, n = 22, q = rng(seed * 23 + 5), V = (a: number, r: number, h: number): P3 => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, m: P3 = [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)];
    seite(k, 'bamboo', [V(a, R, 0), V(b, R, 0), V(b, R, 1.0), V(a, R, 1.0)], [[i * 0.54, 0], [i * 0.54 + 0.54, 0], [i * 0.54 + 0.54, 1], [i * 0.54, 1]], m, '#d9b574');
    seite(k, 'teak', [V(a, R + 0.26, 1.0), V(b, R + 0.26, 1.0), V(b, R - 0.36, 1.0), V(a, R - 0.36, 1.0)], [[i * 0.5, 0], [i * 0.5 + 0.5, 0], [i * 0.5 + 0.5, 0.6], [i * 0.5, 0.6]], [0, 1, 0], '#a8764a');
    seite(k, 'teak', [V(a, R + 0.26, 0.93), V(b, R + 0.26, 0.93), V(b, R + 0.26, 1.0), V(a, R + 0.26, 1.0)], [[0, 0], [0.5, 0], [0.5, 0.07], [0, 0.07]], m, '#8a5f3c');
  }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; k.tube('teak', [V(a, R - 0.2, 0), V(a, R - 0.24, 1.5), V(a, R - 0.1, 2.65)], [0.1, 0.085, 0.08], 8, '#a87a4e'); papierlaterne(k, V(a + 0.6, R + 0.55, 2.55), 0.1, 0.17, i % 2 ? '#ffd9a0' : '#ffbf74', 0.6); }
  runddach(k, x, y + 2.5, z, 3.2, 2.1);
  const F = ['#e8862e', '#d9382e', '#e8c23a', '#7fae4a', '#c94f86'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2, p = V(a, R - 0.02, 1.0), c = F[i % 5]!;
    if (i % 3 === 0) { k.tube('paint', [p, [p[0], p[1] + 0.1, p[2]]], [0.13, 0.12], 9, '#4a4642'); k.tube('glass', [[p[0], p[1] + 0.1, p[2]], [p[0], p[1] + 0.36, p[2]]], [0.08, 0.11], 9, '#dfeef0', { cap: false }); k.tube('paint', [[p[0], p[1] + 0.11, p[2]], [p[0], p[1] + 0.29, p[2]]], [0.074, 0.095], 9, c); }
    else { k.tube('weave', [p, [p[0], p[1] + 0.09, p[2]]], [0.16, 0.24], 10, '#c79a5e'); for (let j = 0; j < 8; j++) { const e = q() * TAU, d = q() * 0.14; ball(k, [p[0] + Math.cos(e) * d, p[1] + 0.13 + 0.07 * (j > 5 ? 1 : 0), p[2] + Math.sin(e) * d], 0.066, F[(i + (j % 2)) % 5]!); } }
  }
  for (let i = 0; i < 7; i++) { const p = V((i / 7) * TAU + 0.45, R + 0.95, 0); k.tube('teak', [p, [p[0], p[1] + 0.62, p[2]]], [0.13, 0.09], 8, '#7a5538'); k.tube('cloth', [[p[0], p[1] + 0.6, p[2]], [p[0], p[1] + 0.7, p[2]]], 0.2, 11, F[i % 5]!); }
}

/** Schwemmholz oder Balken unter einer Schiene: dicker Stamm mit Astlöchern, der den Punkten folgt. */
export function stamm(k: Kit, pts: readonly P3[], r: number, tint: Tint = '#c9b79a'): void {
  const n = pts.length;
  k.tube('bark', pts, pts.map((_, i) => r * (1 - 0.32 * (i / (n - 1))) * (1 + 0.05 * Math.sin(i * 1.9))), 11, tint);
}
