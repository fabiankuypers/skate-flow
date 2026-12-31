/**
 * src/look/ortBauViet.ts: Bausatz der Laternenbucht. Geschwungene Ziegeldächer, kleine Pagoden, Tore, gelbe Altstadthäuser, Seidenlaternen,
 * Räucherspiralen, Dschunken, Korbboote, Lotus und der Drachenkörper, der unter den Drachengeländern liegt. Alles Schmuck ohne Kollision.
 */
import { Frame, scale, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import { ball } from './ortBau';
import { seite, tuch } from './ortBauThanu';
import type { LookId } from './surfaces';
import { at } from './tropenBau';

const TAU = Math.PI * 2;
export const ZIEGEL: Tint = '#c07a55', GOLD: Tint = '#d9a441', ROT: Tint = '#a3342a', GELB: Tint = '#e3b04c', HOLZ: Tint = '#5a3a26', JADE: Tint = '#3f8f78';
/** Seidenfarben der Laternen, warm gemischt. */
export const SEIDE = ['#ff4a34', '#ffb43a', '#ff7f9c', '#ffd86a', '#a86be0', '#ff6a3a', '#ff8a2e', '#5fb8c0'] as const;

// --- Dächer ---------------------------------------------------------------------------------------------------------------------------------

type Punkt = (u: number, t: number) => P3;
/** Dachfläche aus P(u, t): u läuft an der Traufe entlang, t vom First (0) zur Traufe (1). Oben Ziegel in Metern, unten dunkles Holz. */
function dachflaeche(k: Kit, P: Punkt, nu: number, nt: number, breit: number, lang: number, raus: P3, tint: Tint, unten = true, fern = false): void {
  const v: P3 = [raus[0] * 0.6, 1, raus[2] * 0.6], alt = (i: number, j: number): Tint => scale(tint, 0.8 + 0.16 * Math.sin(i * 2.3 + j * 1.7) * Math.sin(i * 0.9 + 1) + 0.16 * (1 - j / nt) + (j === nt ? -0.12 : 0));
  tuch(k, 'roofTile', nu, nt, (i, j) => P(i / nu, j / nt), () => v, alt, { uv: 1 });
  if (unten) tuch(k, 'teak', nu, fern ? 1 : 2, (i, j) => { const p = P(i / nu, 0.02 + (j / (fern ? 1 : 2)) * 0.98); return [p[0], p[1] - 0.12, p[2]]; }, () => [-v[0], -1, -v[2]], '#8a5c3c', { shadow: false });
  // Traufbrett mit Goldstrich und runden Ziegelköpfen
  for (let i = 0; i < nu; i++) {
    const a = P(i / nu, 1), b = P((i + 1) / nu, 1), h = (p: P3, y: number): P3 => [p[0], p[1] + y, p[2]];
    seite(k, 'lack', [h(a, -0.17), h(b, -0.17), h(b, -0.02), h(a, -0.02)], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]], [raus[0], 0, raus[2]], '#7a2f22', { shadow: false });
  }
  if (fern) return;
  const n = Math.min(48, Math.round(breit / 0.5)), q = lang > 1.4 ? 0.075 : 0.05;
  for (let i = 0; i <= n; i++) { const a = P(i / n, 0.94), b = P(i / n, 1.015); k.tube('roofTile', [[a[0], a[1] + 0.02, a[2]], [b[0], b[1] + 0.02, b[2]]], q, 4, scale(tint, i % 2 ? 0.92 : 0.74), { shadow: false, cap: false }); }
}

/** Hochgezogene Spitze am Ende eines Grats. */
function hoernchen(k: Kit, p: P3, dx: number, dz: number, s: number, tint: Tint, fern = false): void {
  if (fern) k.tube('putz', [[p[0] - dx * s, p[1] - 0.02, p[2] - dz * s], [p[0] + dx * 0.3 * s, p[1] + 0.18 * s, p[2] + dz * 0.3 * s], [p[0] + dx * 0.3 * s, p[1] + 0.84 * s, p[2] + dz * 0.3 * s]], [0.1 * s, 0.09 * s, 0.012], 3, tint, { cap: false });
  else k.tube('putz', [[p[0] - dx * s, p[1] - 0.02, p[2] - dz * s], [p[0], p[1] + 0.06 * s, p[2]], [p[0] + dx * 0.4 * s, p[1] + 0.28 * s, p[2] + dz * 0.4 * s], [p[0] + dx * 0.46 * s, p[1] + 0.62 * s, p[2] + dz * 0.46 * s], [p[0] + dx * 0.24 * s, p[1] + 0.84 * s, p[2] + dz * 0.24 * s]], [0.1 * s, 0.1 * s, 0.085 * s, 0.05 * s, 0.012], 4, tint, { cap: false });
}

export interface Dachform { readonly over?: number; readonly lift?: number; readonly tint?: Tint; /** Kleine Drachen oder nur Hörner auf dem First. */ readonly drachen?: boolean; readonly grat?: Tint; /** Aus der Ferne: gleiche Form, weniger Teile. */ readonly fern?: boolean }
/** Walmdach mit durchhängenden Flächen und hochgezogenen Ecken, Mitte im Ursprung von f, Traufe in Höhe y. */
export function ziegeldach(k: Kit, f: Frame, w: number, d: number, y: number, rise: number, o: Dachform = {}): void {
  const W = w / 2 + (o.over ?? 1), D = d / 2 + (o.over ?? 1), L = Math.max(0.3, W - D * 0.92), lift = o.lift ?? 0.55, tint = o.tint ?? ZIEGEL, G = o.grat ?? '#d8c39a';
  const hoch = (q: number, t: number): number => y + rise * Math.max(0, 1 - t) ** 1.55 + lift * Math.abs(q) ** 5 * t * t;
  const lang = Math.hypot(D, rise), fern = o.fern ?? false, nt = fern ? 3 : 6;
  for (const e of [-1, 1]) {
    dachflaeche(k, (u, t) => { const q = u * 2 - 1; return f.p(q * (L + (W - L) * t), hoch(q, t), e * D * t); }, fern ? 6 : Math.max(8, Math.round(W * 1.6)), nt, W * 2, lang, [f.n[0] * e, 0, f.n[2] * e], tint, true, fern);
    dachflaeche(k, (u, t) => { const q = u * 2 - 1; return f.p(e * (L + (W - L) * t), hoch(q, t), q * D * t); }, fern ? 6 : Math.max(6, Math.round(D * 1.6)), nt, D * 2, lang, [f.u[0] * e, 0, f.u[2] * e], tint, true, fern);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const P = (t: number): P3 => { const p = f.p(a * (L + (W - L) * t), hoch(1, t) + 0.07, b * D * t); return p; }, s = P(1), r = P(0.7), l = Math.hypot(s[0] - r[0], s[2] - r[2]) || 1;
    k.tube('putz', Array.from({ length: nt + 1 }, (_, i) => P(i / nt)), 0.1, fern ? 4 : 6, G); hoernchen(k, s, (s[0] - r[0]) / l, (s[2] - r[2]) / l, 0.75 + Math.min(0.5, W * 0.05), G, fern);
  }
  // First: gemauerter Grat, an den Enden hochgezogen, in der Mitte die Perle
  const n = fern ? 4 : 10, F = Array.from({ length: n + 1 }, (_, i): P3 => { const q = (i / n) * 2 - 1; return f.p(q * (L + 0.25), y + rise + 0.16 + 0.42 * q ** 4, 0); });
  k.tube('putz', F, 0.17, fern ? 4 : 7, G); if (!fern) k.tube('putz', F.map((p): P3 => [p[0], p[1] + 0.2, p[2]]), 0.07, 6, scale(G, 0.86));
  for (const e of [-1, 1]) hoernchen(k, f.p(e * (L + 0.25), y + rise + 0.6, 0), f.u[0] * e, f.u[2] * e, 0.95, G, fern);
  if (o.drachen) {
    ball(k, f.p(0, y + rise + 0.78, 0), 0.24, '#f2c558', 'lack', 10); k.tube('lack', [f.p(0, y + rise + 0.95, 0), f.p(0, y + rise + 1.5, 0)], [0.09, 0.01], 6, GOLD);
    for (const e of [-1, 1]) {
      const D0 = Math.min(L * 0.92, 2.6), Q = Array.from({ length: 12 }, (_, i): P3 => { const t = i / 11; return f.p(e * (D0 - (D0 - 0.55) * t), y + rise + 0.42 + 0.2 * Math.sin(t * 9) + 0.38 * t ** 3, 0); });
      k.tube('lack', Q, [0.02, 0.06, 0.08, 0.1, 0.11, 0.12, 0.12, 0.12, 0.12, 0.13, 0.15, 0.09], 7, JADE);
      for (let i = 2; i < 11; i++) k.tube('lack', [Q[i]!, [Q[i]![0], Q[i]![1] + 0.24, Q[i]![2]]], [0.06, 0.008], 4, GOLD, { shadow: false });
    }
  }
}

/** Dachkranz über einem Vieleck mit n Ecken: für Pagoden. R = Umkreis der Traufe, r0 = Umkreis oben. */
export function dachkranz(k: Kit, x: number, y: number, z: number, n: number, dreh: number, R: number, r0: number, rise: number, lift: number, tint: Tint = ZIEGEL, grat: Tint = '#d8c39a', nu = 6): void {
  const fern = nu <= 3, nt = fern ? 3 : 4, E = (i: number): readonly [number, number] => { const a = (i / n) * TAU + dreh; return [Math.cos(a), Math.sin(a)]; };
  for (let i = 0; i < n; i++) {
    const a = E(i), b = E(i + 1), m = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    const P: Punkt = (u, t) => { const r = r0 + (R - r0) * t, q = u * 2 - 1; return [x + (a[0] * (1 - u) + b[0] * u) * r, y + rise * Math.max(0, 1 - t) ** 1.55 + lift * Math.abs(q) ** 4 * t * t, z + (a[1] * (1 - u) + b[1] * u) * r]; };
    dachflaeche(k, P, nu, nt, Math.hypot(a[0] - b[0], a[1] - b[1]) * R, Math.hypot(R - r0, rise), [(a[0] + b[0]) / m, 0, (a[1] + b[1]) / m], tint, true, fern);
    k.tube('putz', Array.from({ length: nt + 1 }, (_, j) => { const p = P(0, j / nt); return [p[0], p[1] + 0.05, p[2]] as P3; }), 0.035 + R * 0.014, fern ? 3 : 5, grat, { cap: !fern });
    const s = P(0, 1); hoernchen(k, [s[0], s[1] + 0.05, s[2]], a[0], a[1], 0.3 + R * 0.13, grat, fern);
  }
}

// --- Laternen -------------------------------------------------------------------------------------------------------------------------------

export type Laternenform = 'rund' | 'zwiebel' | 'rolle' | 'raute' | 'teller';
const PROFIL: Readonly<Record<Laternenform, readonly (readonly [number, number])[]>> = {
  rund: [[0.86, 0.3], [0.6, 0.78], [0.2, 0.99], [-0.2, 0.99], [-0.6, 0.78], [-0.86, 0.3]],
  zwiebel: [[1.02, 0.24], [0.62, 0.52], [0.2, 0.96], [-0.18, 1], [-0.62, 0.58], [-1.0, 0.18]],
  rolle: [[1.1, 0.42], [1.0, 0.56], [0.4, 0.6], [-0.4, 0.6], [-1.0, 0.56], [-1.1, 0.42]],
  raute: [[1.15, 0.16], [0.55, 0.62], [0.1, 0.98], [-0.1, 0.98], [-0.55, 0.62], [-1.15, 0.16]],
  teller: [[0.6, 0.22], [0.42, 0.76], [0.12, 1.16], [-0.12, 1.16], [-0.42, 0.76], [-0.6, 0.22]],
};
const FORMEN = ['rund', 'zwiebel', 'raute', 'rolle', 'teller'] as const;
/** Seidenlaterne: Bespannung mit Rippen, Holzkappen oben und unten, Quaste. Hängt h unter p. kraft = gebackenes Licht, 0 = keins. */
export function seidenlaterne(k: Kit, p: P3, h: number, r: number, tint: Tint, form: Laternenform = 'rund', kraft = 0.8, o: { fern?: boolean } = {}): void {
  const tag = k.nacht ? 1 : 0.74, g = PROFIL[form], y0 = p[1] - h - r * g[0]![0] - 0.04, Y = (v: number): number => y0 + v * r, n = o.fern ? 6 : 7, J = o.fern ? [0, 2, 3, 5] : [0, 1, 2, 3, 5];
  if (h > 0.02) k.tube('wire', [p, [p[0], y0 + r * g[0]![0], p[2]]], 0.01, 3, '#2b2926', { cap: false });
  // Zwischen den Rippen bauscht sich die Seide: abwechselnd hellere und dunklere Bahnen
  for (let i = 0; i + 1 < J.length; i++) {
    const [a, q] = g[J[i]!]!, [b, s] = g[J[i + 1]!]!;
    for (let j = 0; j < n; j++) {
      const w = (j / n) * TAU, v = ((j + 1) / n) * TAU, P = (e: number, c: number, d: number): P3 => [p[0] + Math.cos(e) * c * r, Y(d), p[2] + Math.sin(e) * c * r], m = (w + v) / 2, H = (y: number): Tint => scale(tint, (0.9 + (j % 2) * 0.05) * (1.12 - 0.5 * y * y) * tag), oben = H(a), unten = H(b);
      seite(k, 'glow', [P(w, q, a), P(v, q, a), P(v, s, b), P(w, s, b)], [[0, 0], [1, 0], [1, 1], [0, 1]], [Math.cos(m), 0, Math.sin(m)], tint, { shadow: false, tints: [oben, oben, unten, unten] });
    }
  }
  const o1 = g[0]!, u1 = g[g.length - 1]!;
  k.tube('lack', [[p[0], Y(o1[0]) - 0.01, p[2]], [p[0], Y(o1[0]) + r * 0.16, p[2]]], r * (o1[1] + 0.06), o.fern ? 3 : 5, HOLZ, { shadow: false, cap: false }); if (!o.fern) k.tube('lack', [[p[0], Y(u1[0]) + 0.01, p[2]], [p[0], Y(u1[0]) - r * 0.13, p[2]]], r * (u1[1] + 0.06), 5, HOLZ, { shadow: false, cap: false });
  if (!o.fern) { k.tube('cloth', [[p[0], Y(u1[0]) - r * 0.13, p[2]], [p[0], Y(u1[0]) - r * 0.4, p[2]], [p[0], Y(u1[0]) - r * 1.15, p[2]]], [r * 0.05, r * 0.13, r * 0.09], 4, scale(tint, 0.8), { shadow: false, cap: false }); }
  k.halo([p[0], y0, p[2]], r * 3.1, tint, (o.fern ? 0.28 : 0.36) * (k.nacht ? 1 : 0.5));
  if (kraft > 0) k.lamp([p[0], y0 - r * 0.4, p[2]], tint, kraft);
}

/** Leine mit bunten Seidenlaternen von a nach b. alle = Abstand in m. */
export function laternenleine(k: Kit, a: P3, b: P3, sag: number, seed: number, o: { alle?: number; r?: number; farben?: readonly Tint[]; kraft?: number; fern?: boolean } = {}): void {
  const q = rng(seed * 53 + 9), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / (o.alle ?? 1.5))), R = o.r ?? 0.3, C = o.farben ?? SEIDE;
  k.wire(a, b, sag, 0.012);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    seidenlaterne(k, p, 0.06 + q() * 0.22, R * (0.78 + q() * 0.5), C[Math.floor(q() * C.length)]!, FORMEN[Math.floor(q() * FORMEN.length)]!, i % 2 === 0 ? (o.kraft ?? 1.1) : 0, { fern: o.fern ?? false });
  }
}

/** Räucherspirale: hängt als Kegel unter einem Dach und glimmt am Ende. */
export function raeucherspirale(k: Kit, p: P3, r: number, h: number): void {
  const n = 48, U = 4.5, P = (i: number): P3 => { const t = i / n, w = t * U * TAU; return [p[0] + Math.cos(w) * r * t, p[1] - h * t ** 0.9, p[2] + Math.sin(w) * r * t]; };
  k.tube('cloth', Array.from({ length: n + 1 }, (_, i) => P(i)), 0.026, 3, '#b0562f', { shadow: false });
  for (const w of [0, 2.1, 4.2]) k.wire([p[0], p[1] + 0.1, p[2]], [p[0] + Math.cos(w) * r * 0.96, p[1] - h * 0.92, p[2] + Math.sin(w) * r * 0.96], 0, 0.006);
  ball(k, P(n), 0.045, '#ff7a3a', 'glow', 5); k.halo(P(n), 0.3, '#ff7a3a', 0.6);
}

// --- Tempel ---------------------------------------------------------------------------------------------------------------------------------

/** Pfeiler aus rotem Lack auf Steinfuß mit Goldband. */
export function lacksaeule(k: Kit, x: number, y: number, z: number, h: number, r: number, tint: Tint = ROT): void {
  k.tube('limestone', [[x, y, z], [x, y + r * 0.9, z], [x, y + r * 1.5, z]], [r * 1.8, r * 1.65, r * 1.15], 10, '#a89f8c');
  k.tube('lack', [[x, y + r * 1.4, z], [x, y + h, z]], r, 10, tint);
  for (const v of [0.1, 0.93]) k.tube('lack', [[x, y + h * v, z], [x, y + h * v + r * 0.8, z]], r * 1.08, 10, GOLD, { shadow: false });
}

/** Kleine Pagode: Steinsockel, je Stufe gelbe Wände mit leuchtenden Bogenfenstern, rote Ecksäulen und ein geschwungener Dachkranz. b = Umkreis unten, ecken 4, 6 oder 8. */
export function pagode(k: Kit, x: number, y: number, z: number, b: number, stufen: number, o: { ecken?: number; dreh?: number; wand?: Tint; dach?: Tint; laternen?: boolean; seed?: number; fern?: boolean } = {}): number {
  const n = o.ecken ?? 6, dreh = ((o.dreh ?? 0) * Math.PI) / 180, wand = o.wand ?? GELB, C = (a: number, r: number): readonly [number, number] => [x + Math.cos(a) * r, z + Math.sin(a) * r], q = rng((o.seed ?? 1) * 41 + 3);
  let v = y;
  for (const [r, h] of [[1.62, 0.34], [1.46, 0.3]] as const) { const R = b * r; k.tube('limestone', [[x, v - (v === y ? 0.8 : 0), z], [x, v + h * b * 0.4, z]], R, n * 2, '#a69b84'); v += h * b * 0.4; }
  for (let s = 0; s < stufen; s++) {
    const t = s / Math.max(1, stufen), r = b * (1 - t * 0.5), H = b * (s ? 0.62 : 1.15) * (1 - t * 0.22), innen = r * 0.86;
    for (let i = 0; i < n; i++) {
      const w0 = (i / n) * TAU + dreh, w1 = ((i + 1) / n) * TAU + dreh, m = (w0 + w1) / 2, [ax, az] = C(w0, innen), [bx, bz] = C(w1, innen), N: P3 = [Math.cos(m), 0, Math.sin(m)];
      seite(k, 'putz', [[ax, v, az], [bx, v, bz], [bx, v + H, bz], [ax, v + H, az]], [[0, 0], [2, 0], [2, 2], [0, 2]], N, scale(wand, 0.9 + q() * 0.14));
      // Bogenfenster oder Tür: Rahmen, dahinter warmes Licht
      const f = new Frame([(ax + bx) / 2 + N[0] * 0.02, v, (az + bz) / 2 + N[2] * 0.02], N), B = Math.hypot(ax - bx, az - bz), u = s ? H * 0.2 : 0, tuer = s ? H * 0.72 : H * 0.8, wB = Math.min(B * 0.3, H * 0.34);
      const bogen = (e: number, d: number, mat: LookId, c: Tint): void => { const P = [f.p(-wB - e, u - (s ? e : 0), d), f.p(wB + e, u - (s ? e : 0), d), ...Array.from({ length: 7 }, (_, j): P3 => { const a = (j / 6) * Math.PI; return f.p(Math.cos(a) * (wB + e), tuer - wB * 0.7 + Math.sin(a) * (wB * 0.8 + e), d); })]; k.poly(mat, P, P.map((_p, j): [number, number] => [j * 0.2, 0]), c, { normal: N, shadow: false }); };
      bogen(H * 0.055, 0.005, 'lack', ROT); bogen(0, 0.012, 'glow', scale('#ffb457', o.fern ? 0.9 : 0.72));
      if (!o.fern) for (const e of [-0.36, 0, 0.36]) k.box('lack', f, e * wB * 1.6 - 0.014 * b, e * wB * 1.6 + 0.014 * b, u, tuer - wB * 0.1, 0.012, 0.03, '#7a2a1e', 'b');
      if (!o.fern || s === 0) { const [cx, cz] = C(w0, r * 0.93); k.tube('lack', [[cx, v, cz], [cx, v + H, cz]], r * 0.055, 7, ROT); }
      if (s && !o.fern) { const G = C(w0, r * 1.03), J = C(w1, r * 1.03); k.tube('lack', [[G[0], v + H * 0.2, G[1]], [J[0], v + H * 0.2, J[1]]], 0.016 * b, 5, GOLD, { shadow: false }); }
    }
    v += H;
    dachkranz(k, x, v - 0.02, z, n, dreh, r * 1.62, r * (s === stufen - 1 ? 0.05 : 0.62), r * (s === stufen - 1 ? 0.92 : 0.42), r * 0.2, o.dach ?? ZIEGEL, '#e0c890', o.fern ? 3 : 5);
    if (o.laternen !== false && (s === 0 || !o.fern)) for (let i = 0; i < n; i++) { const [lx, lz] = C((i / n) * TAU + dreh, r * 1.55); seidenlaterne(k, [lx, v + r * 0.14, lz], 0.05 * b, 0.1 * b * (1 - t * 0.4) + 0.04, SEIDE[(i + s) % 2]!, 'rund', s === 0 && i % 2 === 0 ? 1.4 : 0, { fern: true }); }
    v += r * (s === stufen - 1 ? 0.86 : 0.36);
  }
  k.tube('lack', [[x, v - 0.06 * b, z], [x, v + 0.12 * b, z], [x, v + 0.2 * b, z], [x, v + 0.34 * b, z], [x, v + 0.44 * b, z], [x, v + 1.0 * b, z]], [0.1 * b, 0.16 * b, 0.06 * b, 0.12 * b, 0.05 * b, 0.006], 8, GOLD);
  return v;
}

/** Niedrige Tempelhalle für den Hang: Säulen, warme Fronten auf beiden Langseiten, geschwungenes Dach. Aus der Ferne gebaut. */
export function hanghalle(k: Kit, f: Frame, w: number, d: number, h: number): void {
  const V = d / 2, n = Math.max(3, Math.round(w / 2.2)) | 1, s = w / n;
  k.box('putz', f, -w / 2 + 0.3, w / 2 - 0.3, 0, h, -V + 0.7, V - 0.7, GELB, 'bu');
  for (const e of [-1, 1]) for (let i = 0; i <= n; i++) {
    const a = -w / 2 + i * s; k.tube('lack', [f.p(a, 0, e * V), f.p(a, h, e * V)], 0.15, 6, ROT, { cap: false });
    if (i < n) { const z = e * (V - 0.67), p = [f.p(a + 0.35, 0.3, z), f.p(a + s - 0.35, 0.3, z), f.p(a + s - 0.35, h - 0.6, z), f.p(a + 0.35, h - 0.6, z)] as const; k.quad('glow', e > 0 ? [...p] : [p[1], p[0], p[3], p[2]], scale('#ffac50', i === (n - 1) / 2 ? 0.75 : 0.45), [0, 0], { shadow: false }); seidenlaterne(k, f.p(a + s / 2, h - 0.1, e * V), 0.1, 0.26, i % 2 ? SEIDE[0] : SEIDE[1], 'rund', i % 2 ? 1.6 : 0, { fern: true }); }
  }
  ziegeldach(k, f, w, d, h, d * 0.5, { over: 1.1, lift: 0.7, fern: true });
}

/** Tempelhalle: Podest mit Stufen, rote Säulen, Falttüren, darüber ein großes geschwungenes Dach mit Drachen. Eingang bei d > 0, Mitte im Ursprung von f. */
export function tempelhalle(k: Kit, f: Frame, w: number, d: number, o: { h?: number; rise?: number; seed?: number; zwei?: boolean } = {}): void {
  const H = o.h ?? 3.4, P = 0.62, n = Math.max(3, Math.round(w / 2.3)) | 1, s = w / n, V = d / 2, q = rng((o.seed ?? 1) * 29);
  k.box('limestone', f, -w / 2 - 0.9, w / 2 + 0.9, -0.8, P, -V - 0.9, V + 0.9, '#a79c86', 'b');
  for (let i = 0; i < 3; i++) k.box('limestone', f, -1.7 - i * 0.12, 1.7 + i * 0.12, 0, P - (i + 1) * 0.16, V + 0.9 + i * 0.36, V + 1.26 + i * 0.36, '#b5aa93', 'b');
  for (const e of [-1, 1]) k.tube('limestone', [f.p(e * 2.1, P + 0.32, V + 0.9), f.p(e * 2.12, 0.5, V + 1.6), f.p(e * 2.16, 0.22, V + 2.2), f.p(e * 2.2, 0.42, V + 2.5)], [0.16, 0.16, 0.18, 0.1], 7, '#9b917d');
  // Rückwand und Seiten gelb, vorn Falttüren hinter den Säulen
  k.box('putz', f, -w / 2 + 0.2, w / 2 - 0.2, P, P + H, -V + 0.1, V - 1.5, GELB, 'bu');
  for (let i = 0; i <= n; i++) { const a = -w / 2 + i * s, p = f.p(a, P, V - 0.1); lacksaeule(k, p[0], p[1], p[2], H, 0.17); if (i === 0 || i === n) { const b = f.p(a, P, -V + 0.05); lacksaeule(k, b[0], b[1], b[2], H, 0.17); } }
  for (let i = 0; i < n; i++) {
    const g = f.at(-w / 2 + i * s, P, V - 1.48), mitte = i === (n - 1) / 2;
    k.quad('glow', [g.p(0.2, 0.05, 0.01), g.p(s - 0.2, 0.05, 0.01), g.p(s - 0.2, H - 0.7, 0.01), g.p(0.2, H - 0.7, 0.01)], scale('#ffac50', mitte ? 0.75 : 0.5), [0, 0], { shadow: false });
    const T = mitte ? 2 : 4;
    for (let j = 0; j < T; j++) if (!mitte || j === 0 || j === T - 1) { const a = 0.2 + ((s - 0.4) * j) / T, b = a + (s - 0.4) / T; k.box('lack', g, a, b, 0, 0.95, 0.02, 0.07, '#7c2a1e', 'b'); for (const x of [a, b - 0.07]) k.box('lack', g, x, x + 0.07, 0.9, H - 0.7, 0.02, 0.08, '#7c2a1e', 'b'); for (const v of [1.6]) k.box('lack', g, a, b, v, v + 0.05, 0.02, 0.06, '#7c2a1e', 'b'); }
    k.box('lack', g, 0, s, H - 0.72, H - 0.3, 0, 0.1, '#8f3224', 'b'); k.box('lack', g, 0.25, s - 0.25, H - 0.62, H - 0.42, 0.1, 0.12, GOLD, 'b');
    seidenlaterne(k, g.p(s / 2, H - 0.1, 1.1), 0.1, 0.24, i % 2 ? SEIDE[0] : SEIDE[1], 'rund', 1.6);
    if (q() < 0.7) raeucherspirale(k, g.p(s / 2 + 0.2, H + 0.1, 0.62), 0.3, 0.72);
  }
  k.box('lack', f, -w / 2 - 0.2, w / 2 + 0.2, P + H - 0.05, P + H + 0.22, V - 0.22, V + 0.02, '#8f3224', ''); k.box('lack', f, -w / 2 - 0.2, w / 2 + 0.2, P + H + 0.02, P + H + 0.1, V + 0.02, V + 0.04, GOLD, 'b');
  ziegeldach(k, f, w, d, P + H + 0.12, o.rise ?? d * 0.36, { over: 1.15, lift: 0.7, drachen: !o.zwei });
  if (o.zwei) { const y = P + H + (o.rise ?? d * 0.36) * 0.62; k.box('putz', f, -w * 0.3, w * 0.3, y, y + 1.6, -d * 0.2, d * 0.2, GELB, 'bu'); for (const e of [-1, 1]) k.quad('glow', e > 0 ? [f.p(-w * 0.26, y + 0.75, d * 0.2 + 0.02), f.p(w * 0.26, y + 0.75, d * 0.2 + 0.02), f.p(w * 0.26, y + 1.35, d * 0.2 + 0.02), f.p(-w * 0.26, y + 1.35, d * 0.2 + 0.02)] : [f.p(w * 0.26, y + 0.75, -d * 0.2 - 0.02), f.p(-w * 0.26, y + 0.75, -d * 0.2 - 0.02), f.p(-w * 0.26, y + 1.35, -d * 0.2 - 0.02), f.p(w * 0.26, y + 1.35, -d * 0.2 - 0.02)], scale('#ffac50', 0.55), [0, 0], { shadow: false }); ziegeldach(k, f, w * 0.6, d * 0.4, y + 1.6, d * 0.24, { over: 0.9, lift: 0.6, drachen: true }); }
}

/** Dreiteiliges Tor: hoher Mitteldurchgang, zwei niedrige Seiten, je ein Dach. frei = halbe lichte Weite der Mitte. */
export function tempeltor(k: Kit, f: Frame, frei: number, h: number): void {
  const S = 1.0, D = 0.9, w2 = 2.6;
  for (const e of [-1, 1]) {
    const a = e < 0 ? -frei - S : frei, b = e * (frei + S + w2) - (e < 0 ? S * 0.8 : 0);
    k.box('putz', f, a, a + S, -0.4, h, -D, D, GELB, 'b'); k.box('putz', f, b, b + S * 0.8, -0.4, h * 0.68, -D * 0.8, D * 0.8, GELB, 'b');
    k.box('limestone', f, a - 0.12, a + S + 0.12, -0.4, 0.55, -D - 0.12, D + 0.12, '#a79c86', 'b');
    for (const s of [-1, 1]) k.box('lack', f, a + 0.28, a + S - 0.28, 1.1, h - 0.9, s > 0 ? D : -D - 0.03, s > 0 ? D + 0.03 : -D, ROT, '');
    const c = e * (frei + S + w2 / 2); k.box('putz', f, c - w2 / 2 - 0.1, c + w2 / 2 + 0.1, h * 0.52, h * 0.68, -D * 0.7, D * 0.7, GELB, '');
    ziegeldach(k, f.at(c + e * 0.35, 0, 0), w2 + S * 1.4, D * 1.5, h * 0.69, 0.95, { over: 0.6, lift: 0.4 });
    seidenlaterne(k, f.p(c, h * 0.52, 0), 0.1, 0.3, SEIDE[e < 0 ? 1 : 0]!, 'rund', 1.8);
  }
  k.box('putz', f, -frei - S, frei + S, h - 0.1, h + 1.3, -D * 0.85, D * 0.85, GELB, ''); for (const s of [-1, 1]) k.box('lack', f, -frei * 0.62, frei * 0.62, h + 0.2, h + 1.02, s > 0 ? D * 0.85 : -D * 0.85 - 0.05, s > 0 ? D * 0.85 + 0.05 : -D * 0.85, '#8a2d21', '');
  // Mitte: aufgehende Sonne aus Gold zwischen zwei Wolken, statt einer Schrift
  for (const s of [-1, 1]) { const g = f.p(0, h + 0.6, s * (D * 0.85 + 0.07)); k.tube('lack', [g, [g[0] + f.n[0] * s * 0.03, g[1], g[2] + f.n[2] * s * 0.03]], 0.28, 16, GOLD); for (const e of [-1, 1]) for (const [a, r] of [[0.9, 0.17], [1.18, 0.12], [1.42, 0.08]] as const) { const c = f.p(e * a, h + 0.54, s * (D * 0.85 + 0.07)); k.tube('lack', [c, [c[0] + f.n[0] * s * 0.03, c[1], c[2] + f.n[2] * s * 0.03]], r, 10, GOLD); } }
  ziegeldach(k, f, frei * 2 + S * 2, D * 2, h + 1.3, 1.5, { over: 1, lift: 0.75, drachen: true });
  for (const e of [-1, 0, 1]) seidenlaterne(k, f.p(e * frei * 0.62, h - 0.1, 0), 0.12, e ? 0.32 : 0.44, e ? SEIDE[1] : SEIDE[0], 'zwiebel', 2.4);
}

/** Steinlaterne mit kleinem Dach und warmem Licht. */
export function steinlaterne(k: Kit, x: number, y: number, z: number, s: number): void {
  k.tube('limestone', [[x, y - 0.1, z], [x, y + 0.14 * s, z], [x, y + 0.2 * s, z], [x, y + 0.86 * s, z], [x, y + 0.94 * s, z], [x, y + 1.04 * s, z]], [0.34 * s, 0.32 * s, 0.13 * s, 0.11 * s, 0.26 * s, 0.28 * s], 8, '#9c9482');
  k.block('glow', x, y + 1.04 * s, z, 0.3 * s, 0.3 * s, 0.3 * s, '#ffc26a', 45); for (const a of [-1, 1]) for (const b of [-1, 1]) k.block('limestone', x + a * 0.17 * s, y + 1.04 * s, z + b * 0.17 * s, 0.07 * s, 0.32 * s, 0.07 * s, '#8f8775');
  dachkranz(k, x, y + 1.36 * s, z, 4, Math.PI / 4, 0.5 * s, 0.02, 0.3 * s, 0.1 * s, '#8f8a7c', '#a9a18e', 3); k.halo([x, y + 1.2 * s, z], 0.9 * s, '#ffc26a', 0.35); k.lamp([x, y + 1.1 * s, z], '#ffb45a', 2.4);
}

/** Bonsai in einer glasierten Schale. */
export function bonsai(k: Kit, x: number, y: number, z: number, s: number, seed: number): void {
  k.requisit(() => {
    const r = rng(seed * 61 + 7), w = r() * TAU, dx = Math.cos(w), dz = Math.sin(w), P = (a: number, h: number): P3 => [x + dx * a * s, y + h * s, z + dz * a * s];
    k.tube('lack', [[x, y, z], [x, y + 0.06 * s, z], [x, y + 0.34 * s, z], [x, y + 0.38 * s, z]], [0.34 * s, 0.38 * s, 0.52 * s, 0.55 * s], 12, ['#2f5f7a', '#7a3a28', '#3f6f58'][seed % 3]!); k.tube('dirt', [[x, y + 0.34 * s, z], [x, y + 0.385 * s, z]], 0.49 * s, 12, '#5b4a35');
    const S = [P(0, 0.34), P(0.16, 0.62), P(-0.12, 0.92), P(0.2, 1.22), P(0.06, 1.5)]; k.tube('bark', S, [0.12, 0.1, 0.08, 0.055, 0.03].map((q) => q * s), 7, '#7a6248');
    for (const [i, [a, h, g]] of ([[0.42, 0.86, 0.3], [-0.46, 1.08, 0.34], [0.5, 1.34, 0.28], [0.04, 1.6, 0.36], [-0.24, 1.44, 0.24]] as const).entries()) {
      const c = P(a, h), e = S[Math.min(4, 1 + (i % 4))]!; k.tube('bark', [e, c], [0.04 * s, 0.02 * s], 5, '#7a6248');
      for (let j = 0; j < 9; j++) { const b = (j / 9) * TAU, u = j % 3 ? 1 : 0.4; k.leaf([c[0] + Math.cos(b) * g * 0.5 * u * s, c[1], c[2] + Math.sin(b) * g * 0.5 * u * s], [Math.cos(b) * g * s, 0.12 * s, Math.sin(b) * g * s], [-Math.sin(b) * g * 0.7 * s, 0, Math.cos(b) * g * 0.7 * s], 'broad', [0.72, 0.86, 0.6], [0, 1, 0], 0.2); }
    }
  });
}

/** Lotus: runde Blätter flach auf dem Wasser, dazwischen rosa Blüten auf Stielen. */
export function lotus(k: Kit, x: number, y: number, z: number, R: number, seed: number, blueten = 3): void {
  const q = rng(seed * 37 + 11);
  for (let i = 0; i < Math.round(R * 5); i++) {
    const w = q() * TAU, d = Math.sqrt(q()) * R, r = 0.24 + q() * 0.3, h = q() < 0.4 ? 0.12 + q() * 0.3 : 0.02, c: P3 = [x + Math.cos(w) * d, y + h, z + Math.sin(w) * d], n = 9, s = q() * TAU, g = 0.8 + q() * 0.4;
    const V = (j: number): P3 => { const a = s + 0.2 - (j / n) * (TAU - 0.35); return [c[0] + Math.cos(a) * r, c[1] + (h > 0.05 ? 0.07 : 0.01), c[2] + Math.sin(a) * r]; };
    for (let j = 0; j < n; j++) k.poly('hillGreen', [c, V(j), V(j + 1)], [[0, 0], [1, 0], [1, 1]], [0.62 * g, 0.9 * g, 0.5 * g], { normal: [0, 1, 0], shadow: false });
    if (h > 0.05) k.tube('paint', [[c[0], y - 0.1, c[2]], c], 0.014, 4, '#5a7a3c', { shadow: false });
  }
  for (let i = 0; i < blueten; i++) { const w = q() * TAU, d = Math.sqrt(q()) * R * 0.9; lotusbluete(k, [x + Math.cos(w) * d, y + 0.3 + q() * 0.3, z + Math.sin(w) * d], 0.24 + q() * 0.1, y); }
}
export function lotusbluete(k: Kit, p: P3, s: number, wasser?: number): void {
  if (wasser !== undefined) k.tube('paint', [[p[0], wasser - 0.1, p[2]], p], 0.018, 4, '#5a7a3c', { shadow: false });
  for (const [n, r, h, c] of [[8, 1, 0.42, '#f29ab8'], [6, 0.66, 0.78, '#f7bfd0']] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + h, C = Math.cos(a), S = Math.sin(a), B = 0.36 * s * r, N: P3 = [C * 0.5, 0.8, S * 0.5], P: readonly [P3, P3, P3, P3] = [p, [p[0] + C * s * r * 0.6 - S * B, p[1] + s * h * 0.6, p[2] + S * s * r * 0.6 + C * B], [p[0] + C * s * r, p[1] + s * h * 1.25, p[2] + S * s * r], [p[0] + C * s * r * 0.6 + S * B, p[1] + s * h * 0.6, p[2] + S * s * r * 0.6 - C * B]];
    seite(k, 'cloth', P, [[0, 0], [1, 0], [1, 1], [0, 1]], N, c, { shadow: false }); seite(k, 'cloth', P, [[0, 0], [1, 0], [1, 1], [0, 1]], [-N[0], -N[1], -N[2]], scale(c, 0.8), { shadow: false });
  }
  ball(k, [p[0], p[1] + s * 0.2, p[2]], s * 0.2, '#ecc44a', 'paint', 6);
}

// --- Altstadt -------------------------------------------------------------------------------------------------------------------------------

/** Hausfront der Altstadt: gelber Putz mit Patina, dunkle Läden, Ladentüren aus Bohlen, Balkon, Ziegelvordach, Laternen und Ranken. h bis zur Traufe. */
export function altstadtfront(k: Kit, f: Frame, w: number, h: number, seed: number, o: { wand?: Tint; vordach?: boolean; laternen?: number; balkon?: boolean; flach?: boolean; /** Aus der Ferne: Regale und Lamellen nur angedeutet. */ fern?: boolean } = {}): void {
  const q = rng(seed * 97 + 5), T = o.wand ?? ([GELB, '#e8bd62', '#dca243', '#e6b558', '#cfa25a'] as const)[seed % 5]!, n = Math.max(1, Math.round(w / 2.7)), s = w / n, zwei = h > 4, E = zwei ? Math.min(3, h * 0.6) : h, tief = o.flach ? 0.03 : 0.12;
  k.quad('putz', [f.p(0, 0, 0.02), f.p(w, 0, 0.02), f.p(w, h, 0.02), f.p(0, h, 0.02)], T, [seed, 0]);
  k.box('putz', f, 0, w, 0, 0.5, 0.02, 0.07, scale('#8a7a58', 0.95), 'b'); k.box('putz', f, 0, w, h - 0.2, h, 0.02, 0.1, scale(T, 1.08), 'b'); if (zwei) k.box('putz', f, 0, w, E - 0.02, E + 0.12, 0.02, 0.08, scale(T, 1.06), 'b');
  // Patina: dunkle Regenfahnen unter der Kante und Moos am Fuß
  for (let i = 0; i < w * 0.8; i++) { const a = q() * w, b = 0.2 + q() * 0.5, l = 0.5 + q() * h * 0.45; k.decal(f, Math.min(w - b, Math.max(b, a)), h - 0.2 - l, b * 1.4, 'damp', [0.42, 0.4, 0.32], l, 0.026); }
  for (let i = 0; i < n; i++) {
    const g = f.at(i * s, 0, 0.02), offen = q() < 0.5, B = Math.min(2.1, s - 0.5), a0 = (s - B) / 2, a1 = a0 + B, H = Math.min(2.45, E - 0.4);
    // Laden: warm erleuchtet mit Ware, oder mit Bohlentüren geschlossen
    k.box('teak', g, a0 - 0.12, a1 + 0.12, 0, H + 0.12, 0, 0.05, HOLZ, 'b');
    if (offen) {
      k.quad('glow', [g.p(a0, 0.02, 0.055), g.p(a1, 0.02, 0.055), g.p(a1, H, 0.055), g.p(a0, H, 0.055)], scale('#ffb765', 0.5), [0, 0], { shadow: false });
      for (const v of o.fern ? [] : [0.62, 1.15, 1.68]) { k.box('teak', g, a0, a1, v, v + 0.05, 0.056, 0.1 + tief, '#6b4730', 'blru'); for (let j = 0; j < B / 0.4 - 0.5; j++) { const x = a0 + 0.22 + j * 0.4; if (q() < 0.85) { const c = SEIDE[Math.floor(q() * 8)]!; if (q() < 0.72) k.box('cloth', g, x - 0.14, x + 0.14, v + 0.05, v + 0.2 + q() * 0.22, 0.06, 0.1, c, 'bulr'); else ball(k, g.p(x, v + 0.16, 0.1), 0.12, c, 'lack', 5); } } }
      for (const e of [a0, a1 - 0.34]) k.box('teak', g, e, e + 0.34, 0, H, 0.056, 0.1 + tief, '#4d3120', 'b');
    } else if (o.fern) k.quad('teak', [g.p(a0, 0.02, 0.08), g.p(a1, 0.02, 0.08), g.p(a1, H, 0.08), g.p(a0, H, 0.08)], scale(HOLZ, 0.9 + q() * 0.3), [0, 0], { shadow: false });
    else for (let j = 0; j < 6; j++) { const x = a0 + (B * j) / 6; k.box('teak', g, x + 0.01, x + B / 6 - 0.01, 0.02, H, 0.052, 0.08, scale(HOLZ, 0.82 + q() * 0.4), 'btu'); }
    if (zwei) {
      const F = Math.min(1.5, h - E - 0.65), W = Math.min(1.1, B * 0.6), m = s / 2, y = E + 0.32, C = ['#4a3322', '#2f5f58', '#5a3a26'][seed % 3]!;
      k.box('teak', g, m - W / 2 - 0.08, m + W / 2 + 0.08, y - 0.08, y + F + 0.08, 0, 0.05, scale(T, 1.12), 'b'); const licht = q() < (k.nacht ? 0.6 : 0.16);
      k.quad(licht ? 'glow' : 'dunkelglas', [g.p(m - W / 2, y, 0.055), g.p(m + W / 2, y, 0.055), g.p(m + W / 2, y + F, 0.055), g.p(m - W / 2, y + F, 0.055)], licht ? scale('#ffc070', 0.6) : '#2a2018', [0, 0], { shadow: false });
      for (const e of [-1, 1]) { const x0 = e < 0 ? m - W / 2 - 0.5 : m + W / 2 + 0.02; k.box('teak', g, x0, x0 + 0.48, y - 0.04, y + F + 0.04, 0.03, 0.07, C, 'b'); for (let v = y + 0.1; v < y + F - 0.05 && !o.fern; v += 0.3) k.quad('teak', [g.p(x0 + 0.05, v, 0.09), g.p(x0 + 0.43, v, 0.09), g.p(x0 + 0.43, v + 0.13, 0.073), g.p(x0 + 0.05, v + 0.13, 0.073)], scale(C, 1.35), [0, 0], { shadow: false }); }
    }
    const L = o.laternen ?? 2;
    for (let j = 0; j < L; j++) seidenlaterne(k, g.p(((j + 0.5) / L) * s, E - 0.05, o.flach ? 0.35 : 0.62), 0.06 + q() * 0.2, 0.19 + q() * 0.12, SEIDE[Math.floor(q() * 8)]!, FORMEN[Math.floor(q() * 5)]!, 1.1, { fern: true });
  }
  if (o.vordach !== false && zwei) {
    const v = E + 0.24, t = o.flach ? 0.6 : 1.0, m = Math.round(w / 0.24);
    k.quad('roofTile', [f.p(-0.1, v - 0.32, t), f.p(w + 0.1, v - 0.32, t), f.p(w + 0.1, v + 0.1, 0.04), f.p(-0.1, v + 0.1, 0.04)], ZIEGEL, [0, 0]); k.quad('teak', [f.p(-0.1, v + 0.02, 0.04), f.p(w + 0.1, v + 0.02, 0.04), f.p(w + 0.1, v - 0.39, t), f.p(-0.1, v - 0.39, t)], '#6b4730', [0, 0], { shadow: false });
    for (let i = 0; i <= m; i += 2) k.tube('roofTile', [f.p((i / m) * w, v + 0.12, 0.05), f.p((i / m) * w, v - 0.29, t + 0.02)], 0.05, 4, scale(ZIEGEL, 0.8 + (i % 4) * 0.06), { shadow: false, cap: false });
    k.box('teak', f, -0.1, w + 0.1, v - 0.44, v - 0.31, t - 0.03, t + 0.02, '#5a3a26', '');
  }
}

/** Obergeschoss: Putz mit Patina, Fenster mit Läden, kleine Balkone mit Blumen, dazwischen Laternen. */
export function obergeschoss(k: Kit, f: Frame, w: number, h: number, seed: number, wand?: Tint): void {
  const q = rng(seed * 131 + 9), T = wand ?? ([GELB, '#e8bd62', '#d99a45', '#c9705a', '#e6d3a0', '#7fa89a'] as const)[seed % 6]!, n = Math.max(1, Math.round(w / 2.9)), s = w / n, C = ['#4a3322', '#2f5f58', '#5a3a26', '#3f5a78'][seed % 4]!;
  k.quad('putz', [f.p(0, 0, 0.02), f.p(w, 0, 0.02), f.p(w, h, 0.02), f.p(0, h, 0.02)], T, [seed, 0]);
  k.box('putz', f, 0, w, 0, 0.16, 0.02, 0.12, scale(T, 1.1), ''); k.box('putz', f, 0, w, h - 0.14, h, 0.02, 0.1, scale(T, 0.84), '');
  for (let i = 0; i < w * 0.4; i++) { const b = 0.3 + q() * 0.6, l = 0.6 + q() * h * 0.5; k.decal(f, b + q() * (w - 2 * b), h - 0.16 - l, b * 1.4, 'damp', [0.42, 0.4, 0.32], l, 0.026); }
  for (let i = 0; i < n; i++) {
    const g = f.at(i * s, 0, 0.02), m = s / 2, W = 0.55, F0 = q() < 0.4 ? 0.2 : 0.85, F1 = Math.min(h - 0.5, 2.45), licht = q() < (k.nacht ? 0.55 : 0.14), balkon = F0 < 0.5;
    k.quad('teak', [g.p(m - W - 0.09, F0 - 0.08, 0.045), g.p(m + W + 0.09, F0 - 0.08, 0.045), g.p(m + W + 0.09, F1 + 0.09, 0.045), g.p(m - W - 0.09, F1 + 0.09, 0.045)], scale(T, 1.14), [0, 0], { shadow: false });
    k.quad(licht ? 'glow' : 'dunkelglas', [g.p(m - W, F0, 0.055), g.p(m + W, F0, 0.055), g.p(m + W, F1, 0.055), g.p(m - W, F1, 0.055)], licht ? scale('#ffc070', 0.6) : '#2a2018', [0, 0], { shadow: false });
    k.box('teak', g, m - 0.03, m + 0.03, F0, F1, 0.055, 0.08, C, 'b');
    for (const e of [-1, 1]) { const x = e < 0 ? m - W - 0.55 : m + W + 0.07; k.box('teak', g, x, x + 0.48, F0 - 0.04, F1 + 0.04, 0.03, 0.08, C, 'b'); for (let v = F0 + 0.12; v < F1 - 0.05; v += 0.52) k.quad('teak', [g.p(x + 0.05, v, 0.1), g.p(x + 0.43, v, 0.1), g.p(x + 0.43, v + 0.2, 0.085), g.p(x + 0.05, v + 0.2, 0.085)], scale(C, 1.3), [0, 0], { shadow: false }); }
    if (balkon) {
      k.box('putz', g, m - 1.05, m + 1.05, 0.02, 0.16, 0, 0.85, scale(T, 0.9), 'b');
      for (let a = -1; a <= 1.01; a += 0.25) k.tube('guss', [g.p(m + a, 0.16, 0.8), g.p(m + a, 0.95, 0.8)], 0.014, 3, '#2c2a28', { shadow: false, cap: false });
      k.box('teak', g, m - 1.04, m + 1.04, 0.95, 1.0, 0.76, 0.84, HOLZ, '');
      k.fundus((['busch_a', 'farn_a', 'busch_c', 'anthurium_a'] as const)[Math.floor(q() * 4)]!, g.p(m + (q() < 0.5 ? -0.7 : 0.7), 0.16, 0.5), { dreh: q() * 360, mass: 0.6, immer: true });
    } else if (q() < 0.45) { k.box('teak', g, m - W, m + W, F0 - 0.34, F0 - 0.12, 0.05, 0.3, '#7a4a30', 'b'); k.fundus('farn_a', g.p(m, F0 - 0.14, 0.2), { dreh: q() * 360, mass: 0.7, immer: true }); }
    if (q() < 0.5) seidenlaterne(k, g.p(0.12, h - 0.3, 0.42), 0.1, 0.24, SEIDE[Math.floor(q() * 8)]!, FORMEN[Math.floor(q() * 5)]!, 1.2, { fern: true });
  }
}

// --- Wasser -----------------------------------------------------------------------------------------------------------------------------------

/** Dschunke mit gerippten Segeln wie Fledermausflügel. Bug in Richtung n, Wasserlinie bei y = 0 von f. */
export function dschunke(k: Kit, f: Frame, L: number, segel: Tint, seed: number): void {
  const n = 14, B = L * 0.15, S = (i: number): { d: number; b: number; o: number; u: number } => { const t = i / n; return { d: (t - 0.5) * L, b: B * Math.min(1, 1.55 * Math.sin(Math.PI * Math.min(0.94, t * 0.86 + 0.13)) ** 0.7), o: L * (0.075 + 0.075 * Math.max(0, 0.32 - t) / 0.32 + 0.085 * Math.max(0, (t - 0.68) / 0.32) ** 1.6), u: -L * 0.02 + L * 0.07 * Math.max(0, (t - 0.8) / 0.2) ** 2 }; };
  for (const e of [-1, 1]) {
    tuch(k, 'teak', n, 3, (i, j) => { const s = S(i), t = j / 3; return f.p(e * s.b * (0.72 + 0.28 * t ** 0.6), s.u + (s.o - s.u) * t, s.d); }, () => [f.u[0] * e, 0.05, f.u[2] * e], (i, j) => scale('#7a4c30', 0.8 + 0.12 * j + 0.05 * (i % 2)));
    k.tube('teak', Array.from({ length: n + 1 }, (_, i) => { const s = S(i); return f.p(e * s.b, s.o, s.d); }), L * 0.007, 6, '#c08a4a');
    k.tube('lack', Array.from({ length: n + 1 }, (_, i) => { const s = S(i); return f.p(e * (s.b * 0.95 + 0.02), s.u + (s.o - s.u) * 0.62, s.d); }), L * 0.004, 5, '#b5452f', { shadow: false });
  }
  for (const i of [0, n]) { const s = S(i); seite(k, 'teak', [f.p(-s.b * 0.72, s.u, s.d), f.p(s.b * 0.72, s.u, s.d), f.p(s.b, s.o, s.d), f.p(-s.b, s.o, s.d)], [[0, 0], [1, 0], [1, 1], [0, 1]], [f.n[0] * (i ? 1 : -1), 0, f.n[2] * (i ? 1 : -1)], '#6f452c'); }
  for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1); seite(k, 'teakDeck', [f.p(-a.b * 0.96, a.o - L * 0.02, a.d), f.p(a.b * 0.96, a.o - L * 0.02, a.d), f.p(b.b * 0.96, b.o - L * 0.02, b.d), f.p(-b.b * 0.96, b.o - L * 0.02, b.d)], [[0, a.d], [2, a.d], [2, b.d], [0, b.d]], [0, 1, 0], '#ffffff'); }
  // Kajüte achtern mit Bogenfenstern und kleinem Dach
  const y = S(4).o - L * 0.02; k.box('teak', f, -B * 0.7, B * 0.7, y, y + L * 0.09, -L * 0.36, -L * 0.1, '#8a5836', 'b'); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const d = -L * 0.33 + i * L * 0.06, c = f.at(e * (B * 0.7 + 0.01), y, d), p = (a: number, h: number): P3 => { const o = c.p(0, h, a); return o; }; seite(k, 'glow', [p(0, L * 0.03), p(L * 0.035, L * 0.03), p(L * 0.035, L * 0.07), p(0, L * 0.07)], [[0, 0], [1, 0], [1, 1], [0, 1]], [f.u[0] * e, 0, f.u[2] * e], scale('#ffc070', 0.8), { shadow: false }); }
  ziegeldach(k, f.at(0, 0, -L * 0.23), B * 1.3, L * 0.24, y + L * 0.09, L * 0.035, { over: L * 0.02, lift: L * 0.02 });
  // Zwei Masten, die Segel an je sechs Latten, die Hinterkante gezackt
  for (const [d, H, W] of [[L * 0.06, L * 0.74, L * 0.32], [L * 0.33, L * 0.52, L * 0.21]] as const) {
    const m = S(8).o - 0.1; k.tube('teak', [f.p(0, m, d), f.p(0, m + H, d - L * 0.01)], [L * 0.011, L * 0.006], 7, '#8a6442');
    const Z = 7, V = (j: number): number => m + H * (0.14 + (0.84 * j) / Z), vorn = (j: number): number => d + W * (0.34 - 0.16 * (j / Z) ** 2), hint = (j: number): number => d - W * (0.72 - 0.06 * j / Z) * (1 - 0.5 * (j / Z) ** 3), P = (i: number, j: number): P3 => { const t = i / 4, a = vorn(j) + (hint(j) - vorn(j)) * t; return f.p(L * 0.03 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + L * 0.006, V(j) - (j ? 0 : 0) + W * 0.12 * t * (1 - j / Z) * 0.4, a); };
    tuch(k, 'cloth', 4, Z, P, () => [f.u[0], 0.1, f.u[2]], (_i, j) => scale(segel, 0.86 + (j % 2) * 0.16), { beide: scale(segel, 0.82) });
    for (let j = 0; j <= Z; j++) k.tube('bambooPole', [P(0, j), P(1, j), P(2, j), P(3, j), P(4, j), (() => { const a = P(3, j), b = P(4, j); return [b[0] + (b[0] - a[0]) * 0.14, b[1], b[2] + (b[2] - a[2]) * 0.14] as P3; })()], L * 0.004, 5, '#5a3d28');
  }
  for (const [d, e] of [[-L * 0.42, 1], [L * 0.44, -1], [-L * 0.1, -1]] as const) { k.tube('teak', [f.p(0, S(2).o, d), f.p(0, S(2).o + L * 0.12, d)], 0.05, 5, HOLZ); seidenlaterne(k, f.p(0, S(2).o + L * 0.12, d + e * 0.1), 0.02, L * 0.02 + 0.1, SEIDE[(seed + (e > 0 ? 0 : 1)) % 2]!, 'rund', 2); }
}

/** Rundes Korbboot aus geflochtenem Bambus. */
export function korbboot(k: Kit, x: number, y: number, z: number, r: number, tint: Tint = '#b8935a', o: { paddel?: number } = {}): void {
  k.tube('weave', [[x, y - 0.1 * r, z], [x, y - 0.02 * r, z], [x, y + 0.24 * r, z], [x, y + 0.46 * r, z]], [0.35 * r, 0.7 * r, 0.96 * r, r], 18, tint); k.tube('weave', [[x, y + 0.45 * r, z], [x, y + 0.1 * r, z]], [0.94 * r, 0.6 * r], 18, scale(tint, 0.6), { cap: false, swapUv: false });
  k.tube('bambooPole', Array.from({ length: 21 }, (_, i): P3 => [x + Math.cos((i / 20) * TAU) * r, y + 0.47 * r, z + Math.sin((i / 20) * TAU) * r]), 0.045 * r + 0.01, 6, '#d2ad6a', { cap: false }); k.box('teak', at(x, y, z, o.paddel ?? 0), -r * 0.92, r * 0.92, 0.3 * r, 0.35 * r, -0.12 * r, 0.12 * r, '#8a6442', '');
  if (o.paddel !== undefined) { const f = at(x, y, z, o.paddel); k.tube('teak', [f.p(-0.3 * r, 0.44 * r, -0.7 * r), f.p(0.5 * r, 0.56 * r, 0.9 * r)], 0.02 + 0.012 * r, 5, '#c9a064'); }
}

/** Schmales Holzboot, voll mit Seidenlaternen an einem Bogen. */
export function laternenboot(k: Kit, f: Frame, L: number, seed: number, kraft = 1.4): void {
  const n = 10, S = (i: number): { d: number; b: number; o: number } => { const t = (i / n) * 2 - 1; return { d: t * L * 0.5, b: L * 0.1 * (1 - t * t) ** 0.6 + 0.02, o: 0.32 + 0.4 * t ** 4 }; };
  for (const e of [-1, 1]) { tuch(k, 'teak', n, 2, (i, j) => { const s = S(i); return f.p(e * s.b * (0.7 + 0.15 * j), -0.12 + (s.o + 0.12) * (j / 2), s.d); }, () => [f.u[0] * e, 0, f.u[2] * e], '#6b4730'); k.tube('teak', Array.from({ length: n + 1 }, (_, i) => { const s = S(i); return f.p(e * s.b, s.o, s.d); }), 0.035, 5, '#b98a50'); }
  tuch(k, 'teakDeck', n, 1, (i, j) => { const s = S(i); return f.p((j * 2 - 1) * s.b * 0.8, 0.12, s.d); }, () => [0, 1, 0], '#c79a6a');
  const P = [-0.36, -0.12, 0.12, 0.36].map((t) => f.p(0, 1.75 - 1.2 * t * t, t * L)), q = rng(seed * 7 + 1);
  for (const t of [-0.42, 0.42]) for (const e of [-1, 1]) k.tube('bambooPole', [f.p(e * L * 0.05, 0.3, t * L), f.p(0, 1.7 - 1.2 * t * t, t * L * 0.95)], 0.025, 5, '#cfae6e');
  k.tube('bambooPole', [f.p(0, 1.45, -0.44 * L), ...P, f.p(0, 1.45, 0.44 * L)], 0.025, 5, '#cfae6e');
  for (const [i, p] of P.entries()) seidenlaterne(k, p, 0.05, 0.24 + q() * 0.08, SEIDE[(seed + i) % 8]!, FORMEN[(seed + i) % 5]!, i % 2 ? kraft : 0);
}

/** Schwimmendes Haus auf Fässern: buntes Holz, Wellblech, Veranda, Wäsche und Topfpflanzen. */
export function schwimmhaus(k: Kit, x: number, y: number, z: number, yaw: number, seed: number): void {
  const f = at(x, y, z, yaw), q = rng(seed * 71 + 2), W = 5.4 + q() * 2, D = 4.2, C = (['#5fa8a0', '#d98a5a', '#7fa8c9', '#e0b85a', '#c9707a'] as const)[seed % 5]!, H = 2.5;
  for (let a = -W / 2 - 0.4; a <= W / 2 + 0.5; a += 1.25) for (const d of [-D / 2, D / 2 + 1]) k.tube('paint', [f.p(a, 0.02, d - 0.55), f.p(a, 0.02, d + 0.55)], 0.32, 9, q() < 0.5 ? '#2f6ea0' : '#3f7a80');
  k.box('teakDeck', f, -W / 2 - 0.9, W / 2 + 0.9, 0.28, 0.42, -D / 2 - 0.6, D / 2 + 1.7, '#d9b48a', '');
  k.box('planks', f, -W / 2, W / 2, 0.42, 0.42 + H, -D / 2, D / 2, C, 'bu');
  for (const [a, b, l] of [[-W * 0.38, -W * 0.14, 1], [W * 0.1, W * 0.36, 0]] as const) { k.box('teak', f, a - 0.08, b + 0.08, l ? 0.42 : 1.2, l ? 2.5 : 2.3, D / 2, D / 2 + 0.04, '#f0e2c0', 'b'); k.quad('glow', [f.p(a, l ? 0.5 : 1.28, D / 2 + 0.05), f.p(b, l ? 0.5 : 1.28, D / 2 + 0.05), f.p(b, 2.2, D / 2 + 0.05), f.p(a, 2.2, D / 2 + 0.05)], scale('#ffb765', 0.55), [0, 0], { shadow: false }); }
  for (const e of [-1, 1]) { const a = f.p(-W / 2 - 0.6, 0.42 + H, e > 0 ? D / 2 + 1.5 : -D / 2 - 0.5), b = f.p(W / 2 + 0.6, 0.42 + H, e > 0 ? D / 2 + 1.5 : -D / 2 - 0.5), c = f.p(W / 2 + 0.6, 0.42 + H + 1.1, 0), d = f.p(-W / 2 - 0.6, 0.42 + H + 1.1, 0); seite(k, seed % 2 ? 'corr' : 'corrRust', [a, b, c, d], [[0, 0], [W, 0], [W, 3], [0, 3]], [f.n[0] * e * 0.4, 1, f.n[2] * e * 0.4], seed % 2 ? '#9fc0b8' : '#ffffff'); seite(k, 'corr', [a, b, c, d].map((p): P3 => [p[0], p[1] - 0.05, p[2]]) as unknown as readonly [P3, P3, P3, P3], [[0, 0], [W, 0], [W, 3], [0, 3]], [0, -1, 0], '#5a5048', { shadow: false }); }
  for (const e of [-1, 1]) { k.poly('planks', e > 0 ? [f.p(W / 2, 0.42 + H, D / 2), f.p(W / 2, 0.42 + H, -D / 2), f.p(W / 2, 0.42 + H + 1, 0)] : [f.p(-W / 2, 0.42 + H, -D / 2), f.p(-W / 2, 0.42 + H, D / 2), f.p(-W / 2, 0.42 + H + 1, 0)], [[0, 0], [4, 0], [2, 1]], C); k.tube('teak', [f.p(e * (W / 2 + 0.4), 0.42, D / 2 + 1.4), f.p(e * (W / 2 + 0.4), 0.42 + H, D / 2 + 1.4)], 0.06, 6, '#a87a4e'); }
  for (let i = 0; i < 3; i++) seidenlaterne(k, f.p(-W * 0.35 + i * W * 0.35, 0.42 + H - 0.1, D / 2 + 1.3), 0.08, 0.22, SEIDE[(seed + i) % 8]!, FORMEN[i]!, 1.6);
  for (let i = 0; i < 4; i++) k.fundus((['busch_a', 'farn_a', 'calathea_a', 'busch_c'] as const)[(seed + i) % 4]!, f.p(-W / 2 - 0.5 + i * (W / 3 + 0.3), 0.42, D / 2 + 1.35), { dreh: i * 80, mass: 0.7, immer: true });
}

// --- Drache -----------------------------------------------------------------------------------------------------------------------------------

/** Drachenkörper entlang einer Linie: Schuppenrücken mit Zacken, heller Bauch, Beine; der Rücken liegt `tief` unter der Schiene. */
export function drachenleib(k: Kit, pts: readonly P3[], r: number, o: { tief?: number; haut?: Tint; zacken?: Tint; boden?: (x: number, z: number) => number; kopf?: boolean } = {}): void {
  const tief = o.tief ?? 0.06, H = o.haut ?? JADE, Z = o.zacken ?? GOLD, n = pts.length;
  const R = (i: number): number => r * (0.35 + 0.65 * Math.min(1, Math.min(i / (n * 0.3), 0.55 + (n - 1 - i) / (n * 0.16)))), M = pts.map((p, i): P3 => [p[0], p[1] - tief - R(i), p[2]]);
  k.tube('lack', M, M.map((_p, i) => R(i)), 9, H);
  for (let i = 1; i < n - 1; i++) {
    const a = M[i - 1]!, b = M[i + 1]!, p = M[i]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, t = [(b[0] - a[0]) / l, (b[2] - a[2]) / l] as const, q = R(i);
    // Schuppenreifen, links und rechts eine Zackenreihe, oben bleibt die Schiene frei
    if (i % 2) k.tube('lack', [[p[0] - t[0] * 0.05, p[1], p[2] - t[1] * 0.05], [p[0] + t[0] * 0.07, p[1], p[2] + t[1] * 0.07]], [q * 1.07, q * 1.02], 9, scale(H, i % 4 === 1 ? 1.28 : 0.8), { cap: false, shadow: false });
    for (const e of [-1, 1]) { const s: P3 = [p[0] - t[1] * e * q * 0.72, p[1] + q * 0.62, p[2] + t[0] * e * q * 0.72]; k.tube('lack', [s, [s[0] - t[1] * e * q * 0.5 - t[0] * q * 0.25, s[1] + q * 0.36, s[2] + t[0] * e * q * 0.5 - t[1] * q * 0.25]], [q * 0.24, 0.01], 4, Z, { shadow: false }); }
    if (o.boden && i % 9 === 3) for (const e of [-1, 1]) { const g = o.boden(p[0], p[2]), s: P3 = [p[0] - t[1] * e * q * 0.9, p[1] - q * 0.2, p[2] + t[0] * e * q * 0.9], u: P3 = [p[0] - t[1] * e * q * 1.6, Math.max(g + 0.08, p[1] - q * 1.1), p[2] + t[0] * e * q * 1.6]; if (p[1] - g < 2.4) { k.tube('lack', [s, [(s[0] + u[0]) / 2 - t[1] * e * 0.12, (s[1] + u[1]) / 2 + 0.12, (s[2] + u[2]) / 2 + t[0] * e * 0.12], u, [u[0], g + 0.06, u[2]]], [q * 0.4, q * 0.32, q * 0.2, q * 0.24], 7, H); for (const c of [-0.5, 0, 0.5]) k.tube('lack', [[u[0], g + 0.06, u[2]], [u[0] - t[1] * e * 0.24 + t[0] * c * 0.3, g + 0.02, u[2] + t[0] * e * 0.24 + t[1] * c * 0.3]], [0.05, 0.008], 4, Z); } }
  }
  if (o.kopf !== false) { const a = M[n - 2]!, b = M[n - 1]!; drachenkopf(k, new Frame([b[0], b[1], b[2]], norm2(b[0] - a[0], b[2] - a[2])), R(n - 1) * 1.35, H, Z, false); }
}
const norm2 = (x: number, z: number): P3 => { const l = Math.hypot(x, z) || 1; return [x / l, 0, z / l]; };

/** Drachenkopf, schaut in Richtung n von f: freundliches Maul, Hörner, Barthaare, Mähne, eine leuchtende Perle vor der Nase. */
export function drachenkopf(k: Kit, f: Frame, s: number, haut: Tint = JADE, gold: Tint = GOLD, perle = true): void {
  const T = (mat: LookId, p: readonly (readonly [number, number, number])[], r: readonly number[] | number, n: number, c: Tint): void => k.tube(mat, p.map(([a, y, d]) => f.p(a * s, y * s, d * s)), typeof r === 'number' ? r * s : r.map((q) => q * s), n, c);
  T('lack', [[0, 0, -0.6], [0, 0.12, 0], [0, 0.2, 0.7], [0, 0.12, 1.3], [0, 0.1, 1.95], [0, 0.12, 2.25]], [0.8, 0.98, 0.86, 0.6, 0.56, 0.3], 12, haut);
  T('lack', [[0, -0.42, 0.2], [0, -0.62, 0.9], [0, -0.58, 1.6], [0, -0.5, 1.95]], [0.5, 0.46, 0.38, 0.16], 10, '#c94a34'); T('lack', [[0, -0.6, 0.1], [0, -0.82, 0.9], [0, -0.78, 1.6], [0, -0.66, 2.0]], [0.4, 0.44, 0.36, 0.14], 10, scale(haut, 0.85));
  for (const e of [-1, 1]) {
    ball(k, f.p(e * 0.52 * s, 0.72 * s, 0.86 * s), 0.3 * s, '#fff6dc', 'lack', 10); ball(k, f.p(e * 0.6 * s, 0.76 * s, 1.08 * s), 0.14 * s, '#1c1410', 'lack', 8); T('lack', [[e * 0.24, 0.98, 1.02], [e * 0.56, 1.1, 0.9], [e * 0.86, 0.96, 0.62]], [0.05, 0.12, 0.03], 6, gold);
    ball(k, f.p(e * 0.26 * s, 0.4 * s, 2.02 * s), 0.17 * s, scale(haut, 1.3), 'lack', 8); T('lack', [[e * 0.4, 0.86, 0.1], [e * 0.6, 1.4, -0.4], [e * 0.86, 1.7, -1.0], [e * 0.8, 2.06, -1.5]], [0.17, 0.14, 0.09, 0.015], 7, '#ead9a8'); T('lack', [[e * 0.66, 1.52, -0.62], [e * 1.04, 1.84, -0.56]], [0.08, 0.012], 5, '#ead9a8');
    T('lack', [[e * 0.38, 0.2, 2.02], [e * 1.0, 0.36, 2.3], [e * 1.5, 0.1, 1.9], [e * 1.86, 0.34, 1.3]], [0.06, 0.05, 0.035, 0.008], 5, gold);
    for (let i = 0; i < 6; i++) { const h = 0.8 - i * 0.3; T('cloth', [[e * 0.74, h * 0.9, -0.2], [e * (1.06 + (i % 2) * 0.16), h * 1.15 + 0.1, -0.7], [e * (1.0 + (i % 2) * 0.22), h * 1.2 + 0.2, -1.3 - (i % 2) * 0.3]], [0.2, 0.13, 0.01], 5, i % 2 ? '#e8722e' : gold); }
    for (const d of [1.2, 1.55, 1.85]) T('lack', [[e * 0.34, -0.12, d], [e * 0.36, -0.4, d + 0.04]], [0.07, 0.006], 5, '#fff6dc');
  }
  for (let i = 0; i < 4; i++) T('cloth', [[(i - 1.5) * 0.14, -1.0, 1.5], [(i - 1.5) * 0.24, -1.42, 1.4], [(i - 1.5) * 0.2, -1.7, 1.1]], [0.09, 0.06, 0.006], 5, gold);
  if (perle) { const p = f.p(0, 0.3 * s, 3.1 * s); ball(k, p, 0.4 * s, '#ffd98a', 'glow', 12); k.halo(p, 1.6 * s, '#ffcf70', 0.5); k.lamp(p, '#ffcf70', 2.4); }
}

/** Kegelhut aus Palmblatt mit Ringen. */
export function kegelhut(k: Kit, p: P3, r: number, h: number, tint: Tint = '#e2cc96', kipp: readonly [number, number] = [0, 0]): void {
  const n = 28, m = 10, P = (i: number, j: number): P3 => { const a = (i / n) * TAU, t = j / m, x = Math.cos(a) * r * t, z = Math.sin(a) * r * t; return [p[0] + x + kipp[0] * h * (1 - t), p[1] + h * (1 - t) + x * kipp[0] + z * kipp[1], p[2] + z + kipp[1] * h * (1 - t)]; };
  tuch(k, 'weave', n, m, P, (i) => { const a = ((i + 0.5) / n) * TAU; return [Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8]; }, (_i, j) => scale(tint, j % 2 ? 1 : 0.86));
  tuch(k, 'weave', n, 2, (i, j) => { const q = P(i, j * 5); return [q[0], q[1] - 0.03 * r, q[2]]; }, () => [0, -1, 0], scale(tint, 0.55), { shadow: false });
  k.tube('bambooPole', Array.from({ length: n + 1 }, (_, i) => P(i, m)), 0.022 * r + 0.008, 6, '#c9a862', { cap: false });
}
