/** src/look/weit/zierde.ts: wiederkehrende Bauteile aus echtem Handwerk: kannelierte Säulen, flache Einlagen, Kübel, Kandelaber, Fontänen. */
import { artUv } from '../art';
import type { FundusId } from '../fundus';
import { scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import type { LookId } from '../surfaces';

const TAU = Math.PI * 2;

/** Drehkörper mit scharfen oder runden Kanten. profil = Halbmesser und Höhe von unten nach oben. */
export function drehkoerper(k: Kit, mat: LookId, x: number, z: number, profil: readonly (readonly [number, number])[], farbe: Tint, n = 20, schatten = true): void {
  for (let i = 0; i + 1 < profil.length; i++) {
    const [r0, y0] = profil[i]!, [r1, y1] = profil[i + 1]!, l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU, b = ((j + 1) / n) * TAU, A: [number, number] = [Math.sin(a), Math.cos(a)], B: [number, number] = [Math.sin(b), Math.cos(b)];
      const p: P3[] = [[x + A[0] * r0, y0, z + A[1] * r0], [x + B[0] * r0, y0, z + B[1] * r0], [x + B[0] * r1, y1, z + B[1] * r1], [x + A[0] * r1, y1, z + A[1] * r1]];
      const m = Math.max(r0, r1), u0 = a * m, u1 = b * m;
      k.poly(mat, p, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], farbe, { normals: [[A[0] * nr, ny, A[1] * nr], [B[0] * nr, ny, B[1] * nr], [B[0] * nr, ny, B[1] * nr], [A[0] * nr, ny, A[1] * nr]], shadow: schatten });
    }
  }
}

/** Säule mit zwanzig Kanneluren, attischer Basis und Blattkapitell. */
export function saeule(k: Kit, x: number, z: number, y0: number, y1: number, r: number, stein: Tint, metall: Tint, matS: LookId = 'marmorWand', matM: LookId = 'messing'): void {
  k.block(matS, x, y0, z, r * 2.9, r * 0.55, r * 2.9, stein);
  drehkoerper(k, matS, x, z, [[1.42, 0.55], [1.5, 0.7], [1.42, 0.86], [1.2, 0.92], [1.16, 1.05], [1.28, 1.14], [1.24, 1.28], [1.02, 1.36]].map(([a, h]) => [a! * r, y0 + h! * r] as const), stein, 24);
  drehkoerper(k, matM, x, z, [[1.1, 1.36], [1.14, 1.44], [1.04, 1.52]].map(([a, h]) => [a! * r, y0 + h! * r] as const), metall, 24);
  const a0 = y0 + 1.5 * r, kap = r * 2.1, a1 = y1 - kap, N = 20, S = 4, reihen = 5;
  for (let i = 0; i < reihen; i++) {
    const t0 = i / reihen, t1 = (i + 1) / reihen, R = (t: number): number => r * (1 - 0.15 * t * t), h0 = a0 + (a1 - a0) * t0, h1 = a0 + (a1 - a0) * t1;
    for (let j = 0; j < N * S; j++) {
      const q = (m: number): { a: number; d: number; n: P3 } => { const f = (m / S) % 1, a = (m / (N * S)) * TAU, d = f === 0 ? 0 : -0.085 * Math.sin(f * Math.PI), s = f === 0 ? 0 : 1.15 * Math.cos(f * Math.PI), nx = Math.sin(a) - s * Math.cos(a) * -0.8, nz = Math.cos(a) - s * Math.sin(a) * 0.8, l = Math.hypot(nx, nz); return { a, d, n: [nx / l, 0, nz / l] }; };
      const A = q(j), B = q(j + 1), P = (c: typeof A, t: number, h: number): P3 => [x + Math.sin(c.a) * R(t) * (1 + c.d), h, z + Math.cos(c.a) * R(t) * (1 + c.d)];
      const dunkel = scale(stein, 0.8), f = (c: typeof A): Tint => (c.d < -0.07 ? dunkel : stein);
      k.poly(matS, [P(A, t0, h0), P(B, t0, h0), P(B, t1, h1), P(A, t1, h1)], [[A.a * r, h0], [B.a * r, h0], [B.a * r, h1], [A.a * r, h1]], stein, { normals: [A.n, B.n, B.n, A.n], tints: [f(A), f(B), f(B), f(A)] });
    }
  }
  // Kapitell: Kern, zwei Blattkränze, vier Schnecken, Deckplatte
  drehkoerper(k, matM, x, z, [[0.94, 0], [0.99, 0.08], [0.9, 0.16], [0.86, 0.3], [0.94, 0.9], [1.2, 1.55]].map(([a, h]) => [a! * r, a1 + h! * r] as const), metall, 20);
  for (let ring = 0; ring < 2; ring++) for (let j = 0; j < 8; j++) {
    const a = ((j + ring * 0.5) / 8) * TAU, s = Math.sin(a), c = Math.cos(a), y = a1 + (0.14 + ring * 0.52) * r, w = 0.27 * r, V = (d: number, h: number, q: number): P3 => [x + s * d * r + c * q, y + h * r, z + c * d * r - s * q];
    k.poly(matM, [V(0.92, 0, -w), V(0.92, 0, w), V(1.05, 0.55, w * 0.9), V(1.05, 0.55, -w * 0.9)], [[0, 0], [0.4, 0], [0.4, 0.5], [0, 0.5]], metall);
    k.poly(matM, [V(1.05, 0.55, -w * 0.9), V(1.05, 0.55, w * 0.9), V(1.34, 0.78, w * 0.35), V(1.34, 0.78, -w * 0.35)], [[0, 0], [0.4, 0], [0.4, 0.3], [0, 0.3]], metall);
    k.poly(matM, [V(1.34, 0.78, -w * 0.35), V(1.34, 0.78, w * 0.35), V(1.3, 0.6, w * 0.2), V(1.3, 0.6, -w * 0.2)], [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]], scale(metall, 0.7));
  }
  for (let j = 0; j < 4; j++) {
    const a = (j / 4) * TAU + TAU / 8, s = Math.sin(a), c = Math.cos(a), o: P3 = [x + s * 1.42 * r, a1 + 1.42 * r, z + c * 1.42 * r], w = Array.from({ length: 10 }, (_, i): P3 => { const q = i * 0.75, d = 0.27 * r * (1 - i / 12); return [o[0] - s * Math.cos(q) * d, o[1] + Math.sin(q) * d, o[2] - c * Math.cos(q) * d]; });
    k.tube(matM, w, 0.1 * r, 6, metall);
  }
  k.block(matS, x, y1 - 0.5 * r, z, r * 3, r * 0.5, r * 3, stein);
}

/** Flache Einlage im Boden: Ring oder Scheibe, liegt bündig, wirft keinen Schatten. */
export function einlage(k: Kit, mat: LookId, x: number, y: number, z: number, r0: number, r1: number, farbe: Tint | ((j: number) => Tint), n = 48, a0 = 0, a1 = TAU): void {
  for (let j = 0; j < n; j++) {
    const a = a0 + ((a1 - a0) * j) / n, b = a0 + ((a1 - a0) * (j + 1)) / n, P = (r: number, w: number): P3 => [x + Math.sin(w) * r, y, z + Math.cos(w) * r], v = [P(r0, a), P(r1, a), P(r1, b), P(r0, b)];
    k.poly(mat, v, v.map((p) => [p[0], -p[2]] as const), typeof farbe === 'function' ? farbe(j) : farbe, { normal: [0, 1, 0], shadow: false });
  }
}

/** Stern aus gegenläufigen hellen und dunklen Rauten, wie in Steinböden alter Foyers. */
export function rosette(k: Kit, mat: LookId, x: number, y: number, z: number, r: number, zacken: number, hell: Tint, dunkel: Tint): void {
  for (let lage = 0; lage < 2; lage++) for (let j = 0; j < zacken; j++) {
    const a = ((j + lage * 0.5) / zacken) * TAU, R = lage ? r * 0.72 : r, w = Math.PI / zacken, P = (q: number, b: number): P3 => [x + Math.sin(b) * q, y - lage * 0.002, z + Math.cos(b) * q];
    for (const s of [-1, 1]) {
      const v = [P(0, 0), P(R * 0.42, a + s * w * 0.5), P(R, a)], o = s > 0 ? [v[0]!, v[2]!, v[1]!] : v;
      k.poly(mat, o, o.map((p) => [p[0], -p[2]] as const), s > 0 ? hell : dunkel, { normal: [0, 1, 0], shadow: false });
    }
  }
}

/** Steinkübel mit Pflanze. art: kugel = Buchs, baum = Bäumchen, blatt = Blattpflanzen. */
export function kuebel(k: Kit, x: number, y: number, z: number, s: number, art: 'kugel' | 'baum' | 'blatt', seed: number, stein: Tint = '#b9b0a0', mat: LookId = 'putz', laub: Tint = '#ffffff'): void {
  const r = rng(seed * 29 + 5);
  k.requisit(() => {
    drehkoerper(k, mat, x, z, [[0.36, 0], [0.4, 0.06], [0.34, 0.1], [0.42, 0.3], [0.52, 0.62], [0.58, 0.66], [0.58, 0.76], [0.5, 0.78], [0.48, 0.68], [0.01, 0.68]].map(([a, h]) => [a! * s, y + h! * s] as const), stein, 14);
  });
  const w = (id: FundusId, h: number, m: number, d = 0): void => { k.fundus(id, [x + (r() - 0.5) * d, y + h * s, z + (r() - 0.5) * d], { dreh: r() * 360, mass: m * s, farbe: laub }); };
  if (art === 'kugel') w('busch_d', 0.6, 0.95);
  else if (art === 'baum') { w('baum_d', 0.62, 0.52); w('bodendecker_a', 0.62, 0.62); }
  else { w('pachira_d', 0.62, 1.05); w('calathea_a', 0.64, 1.5, 0.3); w('farn_b', 0.62, 0.9, 0.4); w('bodendecker_b', 0.6, 0.6); }
}

/** Pflanztrog auf einem Gesims: Büsche und Farne oben, davor hängen Triebe verschieden tief herab. `raus` zeigt von der Wand weg. */
export function haengegruen(k: Kit, von: P3, bis: P3, raus: readonly [number, number], tief: number, seed: number, trog: Tint = '#5b4a33', gross = 1, farbe: readonly [number, number, number] = [1, 1.05, 0.78]): void {
  const r = rng(seed * 53 + 11), dx = bis[0] - von[0], dz = bis[2] - von[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, [nx, nz] = raus;
  k.block('steel', (von[0] + bis[0]) / 2, von[1], (von[2] + bis[2]) / 2, Math.abs(dx) + 0.6 * Math.abs(uz), 0.42, Math.abs(dz) + 0.6 * Math.abs(ux), trog);
  for (let u = 0.4; u < l; u += (0.85 + r() * 0.75) * Math.sqrt(gross)) {
    const x = von[0] + ux * u, z = von[2] + uz * u, dicht = 0.5 + 0.5 * Math.sin(u * 0.55 + seed * 2.1), g = 0.75 + r() * 0.4;
    if (r() < 0.8) k.fundus((['busch_a', 'farn_b', 'busch_c', 'busch_d', 'calathea_a', 'farn_d'] as const)[Math.floor(r() * 6)]!, [x, von[1] + 0.3, z], { dreh: r() * 360, mass: (0.75 + r() * 0.6 + dicht * 0.3) * gross, farbe: [g * farbe[0], g * farbe[1] * 0.95, g * farbe[2]] });
    // Efeutriebe aus kleinen Laubkarten: ungleich lang, in Büscheln, jeder schwingt etwas anders zur Seite
    for (let n = 0; n < 1.5 + dicht * 2.5; n++) {
      const t = tief * (0.15 + r() ** 1.6 * 0.5 + dicht * 0.4), a = (r() - 0.5) * 1.1, neig = (r() - 0.5) * 0.5, ph = r() * 6.3, hell = 0.45 + r() * 0.3, schritt = 0.36 * gross;
      for (let y = 0; y < t; y += schritt * (0.8 + r() * 0.4)) {
        const q = y / t, s = (0.72 - 0.34 * q) * (0.75 + r() * 0.5) * gross * 0.5, v = a + neig * y * 0.4 + 0.12 * Math.sin(y * 1.9 + ph) + (r() - 0.5) * 0.16, d = 0.26 + 0.1 * Math.sin(y * 1.3 + ph) + r() * 0.08, w = (r() - 0.5) * 2, c = Math.cos(w) * s, e = Math.sin(w) * s, h = hell * (0.75 + 0.6 * q);
        const P = (i: number, j: number): P3 => [x + ux * (v + i * c - j * e) + nx * (d - j * 0.1 * s), von[1] + 0.32 - y + i * e + j * c, z + uz * (v + i * c - j * e) + nz * (d - j * 0.1 * s)], N: P3 = [nx * 0.8, 0.5, nz * 0.8];
        k.art('leaf', nx * uz - nz * ux < 0 ? [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)] : [P(1, -1), P(-1, -1), P(-1, 1), P(1, 1)], artUv('leaf', 'efeu'), [h * farbe[0], h * farbe[1], h * farbe[2]], [N, N, N, N]);
      }
    }
  }
}

/** Wasserstrahl: zwei gekreuzte Bänder entlang einer Wurfbahn, oben dicht, zum Ende ausgefranst. */
export function strahl(k: Kit, von: P3, richtung: number, hoch: number, weit: number, breit = 0.12, n = 14): void {
  const s = Math.sin(richtung), c = Math.cos(richtung), B = (t: number): P3 => [von[0] + s * weit * t, von[1] + 4 * hoch * t * (1 - t) - (t > 0.5 ? (t - 0.5) * 0.4 : 0), von[2] + c * weit * t];
  let l = 0;
  for (let i = 0; i < n; i++) {
    const a = B(i / n), b = B((i + 1) / n), d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w0 = breit * (0.5 + 1.7 * (i / n)), w1 = breit * (0.5 + 1.7 * ((i + 1) / n)), g = (q: number): Tint => [1.25, 0.92 - 0.45 * q, 1];
    const hs: P3 = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d], quer: P3 = [c, 0, -s], auf: P3 = [hs[1] * s, -(hs[0] * s + hs[2] * c), hs[1] * c];
    for (const v of [quer, auf]) k.poly('fall', [[a[0] - v[0] * w0, a[1] - v[1] * w0, a[2] - v[2] * w0], [a[0] + v[0] * w0, a[1] + v[1] * w0, a[2] + v[2] * w0], [b[0] + v[0] * w1, b[1] + v[1] * w1, b[2] + v[2] * w1], [b[0] - v[0] * w1, b[1] - v[1] * w1, b[2] - v[2] * w1]], [[0, l], [breit * 2, l], [breit * 2, l + d], [0, l + d]], '#ffffff', { tints: [g(i / n), g(i / n), g((i + 1) / n), g((i + 1) / n)], shadow: false });
    l += d;
  }
}

/** Absperrpfosten mit durchhängender Samtkordel. */
export function kordel(k: Kit, a: P3, b: P3, metall: Tint, stoff: Tint): void {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.9)), P = (i: number): P3 => [a[0] + ((b[0] - a[0]) * i) / n, a[1], a[2] + ((b[2] - a[2]) * i) / n];
  for (let i = 0; i <= n; i++) {
    const p = P(i);
    k.requisit(() => drehkoerper(k, 'messing', p[0], p[2], [[0.19, 0], [0.19, 0.03], [0.05, 0.07], [0.03, 0.12], [0.03, 0.92], [0.05, 0.95], [0.065, 1], [0.03, 1.05], [0.001, 1.06]].map(([r, h]) => [r!, p[1] + h!] as const), metall, 12));
    if (i < n) { const q = P(i + 1); k.requisit(() => k.tube('samt', Array.from({ length: 9 }, (_, j): P3 => { const t = j / 8; return [p[0] + (q[0] - p[0]) * t, p[1] + 0.92 - 0.3 * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t]; }), 0.028, 7, stoff)); }
  }
}
