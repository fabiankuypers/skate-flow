/** src/look/weit/auto.ts: geparkte Limousine. Gleiche Bauweise wie das Taxi (Schnitte quer zur Fahrt), aber als festes Bauteil der Karte. Nase nach +z vor der Drehung. */
import type { Kit, P3, Tint } from '../kit';

const TAU = Math.PI * 2;
type Knick = readonly (readonly [number, number])[];
const lies = (T: Knick, z: number): number => {
  for (let i = 1; i < T.length; i++) if (z <= T[i]![0]) { const [a, b] = T[i - 1]!, [c, d] = T[i]!, t = Math.max(0, (z - a) / (c - a)); return b + (d - b) * t * t * (3 - 2 * t); }
  return T[T.length - 1]![1];
};
const OBEN: Knick = [[-2.3, 0.66], [-2.2, 0.9], [-1.45, 0.98], [0.95, 0.96], [1.8, 0.86], [2.2, 0.72], [2.3, 0.58]], UNTEN: Knick = [[-2.3, 0.42], [-2.1, 0.26], [2.1, 0.24], [2.3, 0.4]];
const BREIT: Knick = [[-2.3, 0.74], [-2.05, 0.87], [-1, 0.92], [1, 0.92], [2, 0.87], [2.3, 0.7]], DACH: Knick = [[-1.75, 0.9], [-1.05, 1.36], [-0.7, 1.42], [0.05, 1.42], [0.3, 1.36], [1.15, 0.9]];
const eck = (x: number, e: number): number => Math.sign(x) * Math.pow(Math.abs(x), e);

export function auto(k: Kit, x: number, y: number, z: number, dreh: number, farbe: Tint, seed = 0, fein = true): void {
  const w = (dreh * Math.PI) / 180, co = Math.cos(w), si = Math.sin(w);
  const W = (p: P3): P3 => [x + p[0] * co + p[2] * si, y + p[1], z - p[0] * si + p[2] * co], N = (p: P3): P3 => [p[0] * co + p[2] * si, p[1], -p[0] * si + p[2] * co];
  const GLAS: Tint = '#1b2830';
  /** Netz aus u (längs) und v (rundum), Normalen aus den Nachbarn. */
  const netz = (nu: number, nv: number, f: (u: number, v: number) => P3, stoff: (u: number, v: number) => Tint): void => {
    const n = (u: number, v: number): P3 => {
      const e = 0.012, a = f(Math.max(0, u - e), v), b = f(Math.min(1, u + e), v), c = f(u, v - e), d = f(u, v + e), p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]] as const;
      const m: P3 = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...m);
      return l < 1e-7 ? [0, 0, u < 0.5 ? -1 : 1] : [m[0] / l, m[1] / l, m[2] / l];
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a! / nu, b! / nv] as const);
      const ton = stoff((i + 0.5) / nu, (j + 0.5) / nv), glas = ton === GLAS, q = glas ? 0.2 : 1;
      k.poly(glas ? 'dunkelglas' : 'lack', c.map(([a, b]) => W(f(a, b))), c.map(([a, b]): [number, number] => [0.3 + a * 4.6 * q, 0.3 + b * 4 * q]), ton, { normals: c.map(([a, b]) => N(n(a, b))) });
    }
  };
  netz(fein ? 20 : 12, fein ? 20 : 12, (u, v) => {
    const s = -2.3 + 4.6 * u, a = v * TAU, y0 = lies(UNTEN, s), y1 = lies(OBEN, s), m = (y0 + y1) / 2, h = eck(Math.cos(a), 0.45), zu = u < 0.001 || u > 0.999 ? 0 : 1;
    return [eck(Math.sin(a), 0.3) * lies(BREIT, s) * (1 - 0.06 * Math.max(0, h)) * zu, m + h * ((y1 - y0) / 2) * zu, s];
  }, (_, v) => (Math.cos(v * TAU) < -0.62 ? '#1b1c1e' : farbe)); // unten schwarzer Schweller, sonst schwebt das Blech auf der Straße
  netz(fein ? 16 : 10, fein ? 20 : 12, (u, v) => {
    const s = -1.75 + 2.9 * u, a = v * TAU, y1 = lies(DACH, s), h = Math.max(0, eck(Math.cos(a), 0.34));
    return [eck(Math.sin(a), 0.34) * (0.83 - 0.2 * h * ((y1 - 0.9) / 0.52)), 0.9 + (y1 - 0.9) * h, s];
  }, (u, v) => { const s = -1.75 + 2.9 * u, h = eck(Math.cos(v * TAU), 0.34), q = Math.abs(Math.sin(v * TAU)); return (h > 0.9 && s < 0.18 && s > -1) || (q > 0.8 && Math.abs(s + 0.38) < 0.1) || (q > 0.35 && q < 0.75 && (s < -1.1 || s > 0.4)) ? farbe : GLAS; });
  const R = (mat: Parameters<Kit['tube']>[0], a: P3, b: P3, r: number, n: number, c: Tint): void => k.tube(mat, [W(a), W(b)], r, n, c);
  for (const s of [-1, 1]) {
    for (const d of [1.42, -1.4]) {
      if (fein) {
        // Radkasten als saubere Scheibe knapp vor dem Blech, darüber die lackierte Kante
        const bogen = Array.from({ length: 15 }, (_, i) => { const a = s * (i / 14 - 0.5) * 3.56; return W([s * 0.924, 0.33 + Math.cos(a) * 0.405, d + Math.sin(a) * 0.405]); });
        k.poly('dark', bogen, bogen.map((_, i): [number, number] => [i, 0]), '#07080a', { normal: N([s, 0, 0]) });
        k.tube('lack', bogen, 0.024, 5, farbe);
      } else R('dark', [s * 0.6, 0.33, d], [s * 0.895, 0.33, d], 0.4, 12, '#07080a');
      if (fein) k.tube('gummi', [0.68, 0.925, 0.95, 0.952].map((e) => W([s * e, 0.33, d])), [0.33, 0.33, 0.295, 0.21], 20, '#26282b');
      else R('gummi', [s * 0.72, 0.33, d], [s * 0.91, 0.33, d], 0.33, 12, '#26282b');
      // Felge: tiefes Bett, blanker Rand, fünf Doppelspeichen
      const felge: Tint = seed % 2 ? '#dfe3e6' : '#b4b9bd';
      if (fein) {
        R('dark', [s * 0.8, 0.33, d], [s * 0.953, 0.33, d], 0.215, 16, '#33373b');
        k.tube('paint', Array.from({ length: 17 }, (_, i) => W([s * 0.955, 0.33 + Math.cos((i / 16) * TAU) * 0.215, d + Math.sin((i / 16) * TAU) * 0.215])), 0.014, 5, felge, { cap: false });
        for (let i = 0; i < 10; i++) { const a = (Math.floor(i / 2) / 5) * TAU + (i % 2 ? 0.17 : -0.17) + seed; R('paint', [s * 0.965, 0.33 + Math.cos(a) * 0.05, d + Math.sin(a) * 0.05], [s * 0.955, 0.33 + Math.cos(a) * 0.21, d + Math.sin(a) * 0.21], 0.024, 4, felge); }
      } else R('galv', [s * 0.86, 0.33, d], [s * 0.918, 0.33, d], 0.2, 10, felge);
      R('dark', [s * 0.9, 0.33, d], [s * (fein ? 0.975 : 0.932), 0.33, d], 0.055, fein ? 10 : 6, '#3a3d40');
    }
    R('galv', [s * 0.42, 0.7, 2.2], [s * 0.7, 0.7, 2.1], 0.07, fein ? 8 : 6, '#dfe6ea'); R('lack', [s * 0.45, 0.76, -2.23], [s * 0.72, 0.76, -2.12], 0.06, fein ? 8 : 6, '#8c1016');
    R('lack', [s * 0.86, 0.96, 0.72], [s * 1.02, 0.99, 0.68], 0.07, fein ? 8 : 6, farbe);
    for (const d of [-1.0, -0.36, 0.72]) R('dark', [s * 0.905, 0.4, d], [s * 0.898, 0.88, d], 0.008, 4, '#0b0c0d');
    for (const d of [-0.86, -0.2]) R('galv', [s * 0.915, 0.8, d], [s * 0.915, 0.8, d + 0.16], 0.012, 5, '#b9bec2');
  }
  for (const s of [-1, 1]) R('dark', [-0.74, 0.44, s * 2.24], [0.74, 0.44, s * 2.24], 0.08, 8, '#17191c');
  R('dark', [-0.32, 0.6, 2.24], [0.32, 0.6, 2.24], 0.055, 8, '#0c0d0f');
  for (const s of [-1, 1]) R('glow', [-0.2, 0.55, s * 2.3], [0.2, 0.55, s * 2.3], 0.045, 4, '#55585a');
}
export const AUTOFARBEN: readonly Tint[] = ['#6d1f22', '#24384d', '#b9bcbb', '#1f2326', '#2f5a4c', '#8a8f92', '#b7a071', '#3b4a80'];
