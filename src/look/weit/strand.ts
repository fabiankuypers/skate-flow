/** src/look/weit/strand.ts: Möbel für Strand und Freibad: Liegen, Sonnenschirme, Surfbretter, Einstiegsleitern. Nur Bild, keine Kollision. */
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';

const TAU = Math.PI * 2;

/** Rahmen am Ort mit Blickrichtung in Grad (0 = nach Süden). */
export const am = (x: number, y: number, z: number, dreh: number): Frame => new Frame([x, y, z], [Math.sin((dreh * Math.PI) / 180), 0, Math.cos((dreh * Math.PI) / 180)]);

/** Poolliege mit Bändern, verstellbarer Lehne und auf Wunsch einem Handtuch. Kopfende hinten. */
export function liege(k: Kit, x: number, y: number, z: number, dreh: number, lehne: number, gestell: Tint, band: Tint, tuch: Tint | null = null): void {
  const f = am(x, y, z, dreh), L = 1.15, w = (lehne * Math.PI) / 180, kopf = (t: number, q: number, h = 0): P3 => f.p(q, 0.34 + Math.sin(w) * t + h * Math.cos(w), -0.05 - Math.cos(w) * t - h * -Math.sin(w));
  k.requisit(() => {
    for (const s of [-0.31, 0.31]) {
      k.tube('lack', [f.p(s, 0.33, L), f.p(s, 0.33, -0.05), f.p(s, 0.33, -0.85)], 0.021, 6, gestell);
      k.tube('lack', [kopf(0, s), kopf(0.82, s)], 0.021, 6, gestell);
      for (const d of [0.95, 0.05, -0.75]) k.tube('lack', [f.p(s, 0.33, d), f.p(s * 1.05, 0, d + 0.05)], 0.019, 6, gestell);
    }
    k.tube('lack', [kopf(0.82, -0.31), kopf(0.82, 0.31)], 0.021, 6, gestell, { cap: false });
    for (let i = 0; i < 13; i++) k.box('fiber', f, -0.31, 0.31, 0.338, 0.35, L - 0.09 - i * 0.092, L - 0.02 - i * 0.092, band);
    for (let i = 0; i < 9; i++) { const t = 0.03 + i * 0.088; k.quad('fiber', [kopf(t, -0.31, 0.02), kopf(t, 0.31, 0.02), kopf(t + 0.068, 0.31, 0.02), kopf(t + 0.068, -0.31, 0.02)], band); k.quad('fiber', [kopf(t + 0.068, -0.31, 0.01), kopf(t + 0.068, 0.31, 0.01), kopf(t, 0.31, 0.01), kopf(t, -0.31, 0.01)], band); }
    if (tuch) {
      const B = 0.27, P: [P3, P3][] = [[f.p(-B, 0.16, L + 0.03), f.p(B, 0.16, L + 0.03)], [f.p(-B, 0.362, L), f.p(B, 0.362, L)], [f.p(-B, 0.36, 0), f.p(B, 0.36, 0)], [kopf(0.3, -B, 0.04), kopf(0.3, B, 0.04)], [kopf(0.8, -B, 0.035), kopf(0.8, B, 0.035)]];
      for (let i = 0; i + 1 < P.length; i++) k.quad('teppich', [P[i]![0], P[i]![1], P[i + 1]![1], P[i + 1]![0]], i % 2 ? tuch : scale(tuch, 0.93));
    }
  });
}

/** Marktschirm mit acht Bahnen, Volant und Streben. auf = 0 zugeklappt. */
export function schirm(k: Kit, x: number, y: number, z: number, r: number, hoch: number, a: Tint, b: Tint, kipp = 0, richtung = 0, auf = true): void {
  const s = Math.sin((richtung * Math.PI) / 180) * Math.sin(kipp), c = Math.cos((richtung * Math.PI) / 180) * Math.sin(kipp), top: P3 = [x + s * 0.5, y + hoch, z + c * 0.5];
  k.requisit(() => {
    k.tube('guss', [[x, y, z], [x, y + 0.09, z]], [0.26, 0.24], 14, '#5c6063');
    k.tube('teak', [[x, y, z], [x, y + hoch - 0.75, z], top], 0.026, 8, '#a57f55');
    if (!auf) { k.tube('cloth', [[x, y + hoch - 1.5, z], [x, y + hoch - 1.2, z], [x, y + hoch - 0.3, z], [x, y + hoch, z]], [0.13, 0.16, 0.09, 0.02], 10, a); return; }
    const n = 8, m = 3, P = (i: number, j: number): P3 => {
      const w = (i / (n * 2)) * TAU, t = j / m, R = r * t * (i % 2 ? 0.965 : 1), X = Math.sin(w) * R, Z = Math.cos(w) * R, h = 0.5 * (1 - t ** 1.35) - (i % 2 ? 0.035 * t : 0);
      return [top[0] + X, top[1] - 0.5 + h - X * s - Z * c, top[2] + Z];
    };
    for (let i = 0; i < n * 2; i++) {
      const col = Math.floor((i + 1) / 2) % 2 ? a : b;
      for (let j = 0; j < m; j++) {
        const p: P3[] = j === 0 ? [P(i, 1), P(i + 1, 1), P(i, 0)] : [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)];
        k.poly('cloth', p, p.map((q) => [q[0] - x, q[2] - z] as const), col);
      }
      const u = P(i, m), v = P(i + 1, m), l = (q: P3): P3 => [q[0], q[1] - 0.16, q[2]];
      k.quad('cloth', [l(u), l(v), v, u], scale(col, 0.92));
    }
    for (let i = 0; i < n; i++) { const e = P(i * 2, m); k.tube('teak', [[x, y + hoch - 0.95, z], [(e[0] + top[0]) / 2, (e[1] + top[1]) / 2 - 0.09, (e[2] + top[2]) / 2]], 0.01, 4, '#8f6c46', { cap: false }); k.tube('teak', [[top[0], top[1] - 0.04, top[2]], [e[0], e[1] - 0.02, e[2]]], 0.011, 4, '#8f6c46', { cap: false }); }
    k.tube('teak', [top, [top[0], top[1] + 0.12, top[2]]], [0.03, 0.012], 8, '#8f6c46');
  });
}

/** Edelstahlleiter am Beckenrand. */
export function einstieg(k: Kit, x: number, y: number, z: number, dreh: number): void {
  const f = am(x, y, z, dreh);
  for (const s of [-0.27, 0.27]) k.tube('chrom', [f.p(s, 0, -0.65), f.p(s, 0.55, -0.62), f.p(s, 0.82, -0.42), f.p(s, 0.8, -0.05), f.p(s, 0.5, 0.1), f.p(s, -1.4, 0.1)], 0.021, 8, '#d5d9dc');
  for (let i = 0; i < 4; i++) k.box('chrom', f, -0.27, 0.27, -0.25 - i * 0.28, -0.22 - i * 0.28, 0.06, 0.14, '#c9cdd0');
}

/** Surfbrett: aufrecht im Sand oder flach (liegt = true). */
export function surfbrett(k: Kit, x: number, y: number, z: number, dreh: number, l: number, farbe: Tint, streifen: Tint, liegt = false): void {
  const f = am(x, y, z, dreh), P = (t: number, q: number, d: number): P3 => liegt ? f.p(q, 0.1 + d + 0.05 * (2 * t - 1) ** 2, (t - 0.5) * l) : f.p(q, t * l - 0.25, d - 0.12 * t), n = 14;
  const b = (t: number): number => 0.27 * Math.max(0.02, Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05)) ** 0.62) * (t < 0.1 ? 0.7 + 3 * t : 1);
  k.requisit(() => {
    for (let i = 0; i < n; i++) {
      const t = i / n, u = (i + 1) / n, B = b(t), C = b(u), g = (q: number, r: number, s: number, c: Tint): void => {
        const p: P3[] = [P(t, q * B, s * 0.03), P(t, r * B, s * 0.03), P(u, r * C, s * 0.03), P(u, q * C, s * 0.03)];
        k.quad('lack', ((s > 0) === !liegt ? p : p.reverse()) as unknown as [P3, P3, P3, P3], c);
      };
      for (const s of [-1, 1]) { g(-1, -0.12, s, farbe); g(-0.12, 0.12, s, streifen); g(0.12, 1, s, farbe); }
      for (const s of [-1, 1]) { const p: P3[] = [P(t, s * B, -0.03), P(t, s * B, 0.03), P(u, s * C, 0.03), P(u, s * C, -0.03)]; k.quad('lack', ((s < 0) === !liegt ? p : p.reverse()) as unknown as [P3, P3, P3, P3], scale(farbe, 0.9)); }
    }
  });
}
