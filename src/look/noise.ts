/** src/look/noise.ts: eine kachelnde Rauschtextur (256 px, vier Kanäle) für Makrovariation und Kantenbrüche. */

import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';

/** Kleiner fester Zufall, damit jede Ladung gleich aussieht. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N = 256;

/** Kachelndes Wertrauschen mit `cells` Zellen je Kante. */
function layer(cells: number, seed: number): Float32Array {
  const r = rng(seed);
  const g = new Float32Array(cells * cells).map(() => r());
  const out = new Float32Array(N * N);
  const at = (x: number, y: number): number => g[(y % cells) * cells + (x % cells)] as number;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells;
      const xi = Math.floor(u), yi = Math.floor(v);
      const fx = u - xi, fy = v - yi;
      const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
      const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
      out[y * N + x] = a + (b - a) * sy;
    }
  }
  return out;
}

function fbm(base: number, octaves: number, seed: number, ridged: boolean): Float32Array {
  const out = new Float32Array(N * N);
  let amp = 1, cells = base;
  for (let o = 0; o < octaves && cells <= N; o++) {
    const l = layer(cells, seed + o * 17);
    for (let i = 0; i < out.length; i++) {
      const v = l[i] as number;
      out[i] = (out[i] as number) + amp * (ridged ? 1 - Math.abs(v * 2 - 1) : v);
    }
    amp *= 0.55;
    cells *= 2;
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return out.map((v) => (v - lo) / (hi - lo));
}

/** R weich, G mittel, B gratig (Risse, Fäden), A fein. */
export function createNoiseTexture(): DataTexture {
  const ch = [fbm(3, 5, 11, false), fbm(8, 5, 47, false), fbm(5, 5, 83, true), fbm(48, 3, 131, false)];
  const px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 4; c++) px[i * 4 + c] = Math.round(((ch[c] as Float32Array)[i] as number) * 255);
  const t = new DataTexture(px, N, N, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.name = 'look:noise';
  t.needsUpdate = true;
  return t;
}
