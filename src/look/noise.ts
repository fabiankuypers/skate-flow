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

/**
 * Körnung von Beton und Asphalt als kachelndes Relief (512 px): rg = Gefälle, b = Höhe, a = Helligkeit des einzelnen Korns.
 * Kleine Kuppen verschiedener Größe, dazwischen Mörtel, einige Körner sind herausgebrochen.
 */
export function createGrainTexture(): DataTexture {
  const G = 512, Z = 46, r = rng(907), hoehe = new Float32Array(G * G), ton = new Float32Array(G * G);
  const korn = Array.from({ length: Z * Z }, () => { const q = r(); return [r(), r(), 0.36 + 0.5 * r(), q < 0.1 ? -0.55 : 0.45 + 0.55 * r(), r()] as const; });
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const u = (x / G) * Z, v = (y / G) * Z, xi = Math.floor(u), yi = Math.floor(v);
    let h = 0, t = 0.5, best = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = korn[((yi + j + Z) % Z) * Z + ((xi + i + Z) % Z)]!, dx = xi + i + 0.15 + 0.7 * k[0] - u, dy = yi + j + 0.15 + 0.7 * k[1] - v;
      const q = 1 - (dx * dx + dy * dy) / (k[2] * k[2]);
      if (q > 0 && q * Math.abs(k[3]) > best) { best = q * Math.abs(k[3]); h = Math.sqrt(q) * k[3]; t = k[4]; }
    }
    hoehe[y * G + x] = h; ton[y * G + x] = best > 0 ? t : 0.4;
  }
  const px = new Uint8Array(G * G * 4), at = (x: number, y: number): number => hoehe[((y + G) % G) * G + ((x + G) % G)]!, b = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const i = (y * G + x) * 4;
    px[i] = b(0.5 - (at(x + 1, y) - at(x - 1, y)) * 0.7);
    px[i + 1] = b(0.5 - (at(x, y + 1) - at(x, y - 1)) * 0.7);
    px[i + 2] = b(0.4 + at(x, y) * 0.6);
    px[i + 3] = b(ton[y * G + x]!);
  }
  const t = new DataTexture(px, G, G, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  // Mehr Richtungsschärfe kostet auf dem flach gesehenen Boden messbar Zeit und bringt der Körnung nichts
  t.anisotropy = 2;
  t.name = 'look:korn';
  t.needsUpdate = true;
  return t;
}
