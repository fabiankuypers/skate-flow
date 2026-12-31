/**
 * src/look/town.ts: die Welt außerhalb der Map in drei Tiefen, unabhängig vom Ort: Nachbarhäuser mit echten Fassaden,
 * einfache Blöcke mit Fassadentextur dahinter, Hochhäuser und Hügel im Dunst.
 */

import { artUv } from './art';
import { Frame, wallFrame, scale, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import { acUnit, dish, duct, facade, farPalm, ventPipe, waterTank, type Bay } from './parts';
import type { LookId } from './surfaces';

export interface HouseSpec {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly h: number;
  readonly facing: 'north' | 'south' | 'east' | 'west';
  readonly wall?: LookId;
  readonly tint: Tint;
  readonly seed: number;
  readonly awn?: Tint;
  readonly trim?: Tint;
  /** Erdgeschoss hinter Mauern: nur Fenster. */
  readonly blank?: boolean;
}

/** Niedriges Nachbarhaus: zur Map eine Fassade mit Tiefe, sonst glatte Wände, Dachaufbauten. */
export function house(k: Kit, s: HouseSpec): void {
  if (k.zu((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, Math.min(s.x1 - s.x0, s.z1 - s.z0) / 2, s.h)) return;
  const r = rng(s.seed * 97 + 11);
  const wall = s.wall ?? 'stucco';
  for (const f of ['north', 'south', 'east', 'west'] as const) {
    const w = f === 'north' || f === 'south' ? s.x1 - s.x0 : s.z1 - s.z0;
    const fr = wallFrame(f, s.x0, s.z0, s.x1, s.z1, 0);
    const front = f === s.facing;
    const side = !front && (f === 'east' || f === 'west') === (s.facing === 'north' || s.facing === 'south');
    if (!front && !side) {
      k.quad(wall, [fr.p(0, 0, 0), fr.p(w, 0, 0), fr.p(w, s.h, 0), fr.p(0, s.h, 0)], s.tint);
      continue;
    }
    const bays: Bay[] = [];
    const floors = Math.max(1, Math.floor((s.h - 0.8) / 3.4));
    const step = front ? 3.4 + r() * 1.4 : 5.5;
    const n = Math.max(1, Math.floor((w - 0.8) / step));
    const pad = (w - n * step) / 2;
    for (let fl = 0; fl < floors; fl++) {
      const y = fl * 3.5 + 0.12;
      for (let i = 0; i < n; i++) {
        const a = pad + i * step;
        if (fl === 0 && front && !s.blank) {
          const q = r();
          if (q < 0.55) bays.push({ kind: 'shop', a0: a + 0.3, a1: a + step - 0.3, y0: y, y1: y + 2.7, ...(s.trim ? { trim: s.trim } : {}), ...(s.awn && r() < 0.75 ? { awning: { drop: 0.7, out: 1.2, tint: s.awn } } : {}) });
          else if (q < 0.8) bays.push({ kind: 'shutter', a0: a + 0.4, a1: a + step - 0.4, y0: y, y1: y + 2.75, trim: (['#8a9a96', '#9d8f79', '#5f7f86'] as const)[Math.floor(r() * 3)]!, ...(r() < 0.6 ? { art: (['g1', 'g2', 'g3', 'g4'] as const)[Math.floor(r() * 4)]! } : {}) });
          else bays.push({ kind: 'door', a0: a + step / 2 - 0.5, a1: a + step / 2 + 0.5, y0: y, y1: y + 2.2 });
        } else if (front || r() < 0.55) {
          const ww = front ? 1.3 : 1.0;
          bays.push({ kind: 'window', a0: a + step / 2 - ww / 2, a1: a + step / 2 + ww / 2, y0: y + 0.95, y1: y + 2.45, sill: true, ...(s.trim ? { trim: s.trim } : {}) });
        }
      }
    }
    facade(k, fr, w, s.h, {
      wall, tint: front ? s.tint : scale(s.tint, 0.96), bays, depth: 0.24,
      ...(front ? { plinth: { h: 0.55, mat: 'concRaw' as LookId, tint: '#b5a68f' }, bands: [{ y: 3.25, h: 0.22, out: 0.1, tint: scale(s.tint, 1.06) }] } : {}),
      parapet: { h: 0.55 + r() * 0.5, tint: scale(s.tint, 0.98) },
    }, s.seed);
    // Lisenen zwischen den Achsen, Abdeckprofil auf der Mauerkrone
    if (front) { for (let i = 0; i <= n; i += 2) k.box('stucco', fr, pad + i * step - 0.16, pad + i * step + 0.16, 0.55, s.h - 0.1, 0, 0.11, scale(s.tint, 0.88), 'b'); k.box('concRaw', fr, -0.05, w + 0.05, s.h - 0.12, s.h + 0.02, 0, 0.2, '#8d877b', 'b'); }
    // Klimageräte unter manchen Fenstern, Büsche an den Hausecken
    const dreh = (Math.atan2(fr.n[0], fr.n[2]) * 180) / Math.PI;
    for (const [i, b] of bays.entries()) if (b.kind === 'window' && (i * 7 + s.seed) % 3 === 0) k.fundus((i + s.seed) % 2 ? 'klima' : 'klima_alt', fr.p((b.a0 + b.a1) / 2, b.y0 - 0.5, 0.24), { dreh, mass: 0.95 });
    if (front) for (const [i, a] of [0.5, 1.5, w - 0.6].entries()) k.fundus((['busch_a', 'busch_c', 'pachira_a'] as const)[(i + s.seed) % 3]!, fr.p(a, -0.05, 0.6), { dreh: i * 77 + s.seed, mass: 0.9 + (i % 2) * 0.4, farbe: [1.2, 1.36, 1.06] });
  }
  const y = s.h;
  k.quad('roofTar', [[s.x0, y, s.z1], [s.x1, y, s.z1], [s.x1, y, s.z0], [s.x0, y, s.z0]], '#ffffff');
  const cx = (): number => s.x0 + 1.5 + r() * Math.max(0.1, s.x1 - s.x0 - 3), cz = (): number => s.z0 + 1.5 + r() * Math.max(0.1, s.z1 - s.z0 - 3);
  for (let i = 0; i < 2 + Math.floor(r() * 3); i++) acUnit(k, cx(), y, cz(), 1.1 + r() * 0.7, Math.floor(r() * 4) * 90);
  for (let i = 0; i < 3; i++) ventPipe(k, cx(), y, cz(), 1 + r(), 0.08 + r() * 0.08);
  dachkram(k, s.x0, s.z0, s.x1, s.z1, y, s.seed);
}

/** Klimakasten an der Wand, Unterkante y. */
export function klimakasten(k: Kit, f: Frame, a: number, y: number): void {
  k.box('galv', f, a - 0.42, a + 0.42, y, y + 0.54, 0, 0.4, '#b3b5b0'); k.box('dark', f, a - 0.34, a + 0.12, y + 0.06, y + 0.48, 0.4, 0.41, '#2a2c2d', 'b');
}

/** Technik an einer Fassade aus der Textur: Klimakästen unter Fenstern, auf Wunsch eine Feuertreppe. Bricht die glatte Wand und wirft echte Schatten. */
export function technik(k: Kit, f: Frame, w: number, y0: number, stock: number, hoch: number, seed: number, treppe: boolean, kaesten = true): void {
  const r = rng(seed * 41 + 3), ta = w * (0.3 + r() * 0.4);
  for (let i = 0; kaesten && i < w * stock * 0.055; i++) {
    const a = 0.8 + r() * (w - 1.6), y = y0 + Math.floor(r() * stock) * hoch + 0.42;
    if (treppe && Math.abs(a - ta) < 2.4) continue;
    klimakasten(k, f, a, y);
  }
  if (!treppe) return;
  for (let s = 1; s < stock; s++) {
    const y = y0 + s * hoch - 0.05, e = s % 2 ? 1 : -1;
    k.box('guss', f, ta - 1.7, ta + 1.7, y - 0.08, y, 0, 1.05, '#2b2d30');
    for (const h of [0.5, 1]) k.box('guss', f, ta - 1.7, ta + 1.7, y + h, y + h + 0.05, 1, 1.05, '#2b2d30');
    for (let a = -1.7; a <= 1.7; a += 0.68) k.box('guss', f, ta + a - 0.02, ta + a + 0.02, y, y + 1, 1.01, 1.05, '#2b2d30', 'btulr');
    if (s < stock - 1) for (const d of [0.3, 0.8]) k.tube('guss', [f.p(ta - 1.3 * e, y, d), f.p(ta + 1.3 * e, y + hoch, d)], 0.05, 4, '#2b2d30', { cap: false });
  }
}

/** Was auf Flachdächern steht und die Dachkante gegen den Himmel bricht: Antennen mit Leitungen, Tank, Kanal, Rohre, Schüssel. */
export function dachkram(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, seed: number): void {
  const r = rng(seed * 67 + 29), m = 1.1, ort = (): [number, number] => [x0 + m + r() * Math.max(0.1, x1 - x0 - 2 * m), z0 + m + r() * Math.max(0.1, z1 - z0 - 2 * m)];
  const flaeche = (x1 - x0) * (z1 - z0), spitzen: P3[] = [];
  if (flaeche < 24) return;
  for (let i = 0; i < 2 + Math.min(2, Math.floor(flaeche / 200)); i++) {
    const [x, z] = ort(), h = 2.6 + r() * 3.2, w = r() * Math.PI, c = Math.cos(w), s = Math.sin(w), t: P3 = [x, y + h, z];
    k.tube('guss', [[x, y, z], t], [0.045, 0.028], 4, '#3a3b3c');
    // Dachantenne: Längsstab mit kürzer werdenden Querstäben
    for (const [o, l] of [[0, 0.95], [-0.8, 0.6]] as const) {
      if (o < 0 && r() < 0.5) continue;
      const a = (u: number, v: number): P3 => [x + c * u - s * v, y + h + o - 0.1, z + s * u + c * v];
      k.tube('guss', [a(-l, 0), a(l, 0)], 0.018, 4, '#5c5e60', { cap: false });
      for (let q = -2; q <= 2; q++) k.tube('guss', [a((q * l) / 2.2, -0.42 + q * 0.06), a((q * l) / 2.2, 0.42 - q * 0.06)], 0.013, 3, '#6a6c6e', { cap: false });
    }
    spitzen.push(t);
  }
  for (let i = 1; i < spitzen.length; i++) k.wire([spitzen[i - 1]![0], spitzen[i - 1]![1] - 0.5, spitzen[i - 1]![2]], [spitzen[i]![0], spitzen[i]![1] - 0.7, spitzen[i]![2]], 0.5, 0.016);
  for (let i = 0; i < 2 + Math.floor(r() * 2); i++) { const [a, b] = ort(); acUnit(k, a, y, b, 1.15 + r() * 0.6, Math.floor(r() * 4) * 90); }
  for (let i = 0; i < 2; i++) { const [a, b] = ort(); ventPipe(k, a, y, b, 0.8 + r() * 1.3, 0.08 + r() * 0.09); }
  if (flaeche > 60) { const [a, b] = ort(); k.requisit(() => duct(k, Math.min(a, x1 - 5), y, b, 3 + r() * 2, 0.6, 0.5, 0)); }
  if (r() < 0.55) { const [a, b] = ort(); dish(k, a, y, b, 0.55 + r() * 0.35, 200 + r() * 40); }
  if (flaeche > 90 && r() < 0.24) { const [a, b] = ort(); waterTank(k, a, y, b, 1.15 + r() * 0.35, 2.1 + r() * 0.7, 1.7 + r() * 0.9); }
}

const FACS: readonly LookId[] = ['facA', 'facB', 'facC'];

/** Einfacher Block mit Fassadentextur, für die zweite Reihe. */
export function mass(k: Kit, x0: number, z0: number, x1: number, z1: number, h: number, seed: number, mat?: LookId): void {
  if (k.zu((x0 + x1) / 2, (z0 + z1) / 2, 9, h)) return;
  const r = rng(seed * 53 + 7);
  const m = mat ?? FACS[Math.floor(r() * 3)]!;
  const g = 0.85 + r() * 0.35;
  const t: Tint = [g * (0.95 + r() * 0.12), g, g * (0.86 + r() * 0.14)];
  for (const f of ['north', 'south', 'east', 'west'] as const) {
    const w = f === 'north' || f === 'south' ? x1 - x0 : z1 - z0;
    const fr = wallFrame(f, x0, z0, x1, z1, 0);
    k.quad(m, [fr.p(0, 0, 0), fr.p(w, 0, 0), fr.p(w, h, 0), fr.p(0, h, 0)], t, [Math.floor(r() * 5) * 3.5, 0], { shadow: false });
  }
  // Zur Karte hin: Gesims und Technik (Mitte der Karte bei 75, 50)
  const dx = 75 - (x0 + x1) / 2, dz = 50 - (z0 + z1) / 2, zu = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : dz > 0 ? 'south' : 'north', vorn = wallFrame(zu, x0, z0, x1, z1, 0), vb = zu === 'north' || zu === 'south' ? x1 - x0 : z1 - z0, stock = Math.floor((h - 1) / 3.3);
  k.box('stucco', vorn, -0.2, vb + 0.2, h - 0.25, h + 0.35, -0.2, 0.28, t);
  technik(k, vorn, vb, 0.6, stock, 3.3, seed, stock > 2 && seed % 3 === 0);
  k.quad('dark', [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], '#a59a88');
  if (mat !== 'facD') {
    const bx = x0 + (x1 - x0) * (0.2 + r() * 0.4), bz = z0 + (z1 - z0) * (0.2 + r() * 0.4);
    k.requisit(() => k.block('dark', bx, h, bz, 3 + r() * 3, 1.6 + r() * 1.6, 3 + r() * 2, '#b7ab96'));
    dachkram(k, x0, z0, x1, z1, h, seed);
  }
}

/** Hochhaus der fernen Innenstadt: Schaft, zurückgesetzte Krone, Technikgeschoss, manchmal ein Mast. */
export function tower(k: Kit, x: number, z: number, w: number, h: number, seed: number): void {
  if (k.zu(x, z, w, h)) return;
  const r = rng(seed * 31 + 5);
  const mat: LookId = r() < 0.6 ? 'facD' : r() < 0.5 ? 'facB' : 'facC';
  const steps = 1 + Math.floor(r() * 3);
  let y = 0, half = w / 2;
  const g = 0.5 + r() * 0.3, t: Tint = [g * (0.94 + r() * 0.14), g, g * (0.98 + r() * 0.12)];
  for (let i = 0; i <= steps; i++) {
    const top = i === steps ? h : h * (0.62 + (0.3 * i) / steps);
    for (const f of ['north', 'south', 'east', 'west'] as const) {
      const fr = wallFrame(f, x - half, z - half, x + half, z + half, y);
      k.quad(mat, [fr.p(0, 0, 0), fr.p(half * 2, 0, 0), fr.p(half * 2, top - y, 0), fr.p(0, top - y, 0)], t, [seed * 3.5, y], { shadow: false });
    }
    k.quad('dark', [[x - half, top, z + half], [x + half, top, z + half], [x + half, top, z - half], [x - half, top, z - half]], '#8d8475');
    y = top;
    half *= 0.8;
  }
  k.block('dark', x, h, z, half * 1.3, 3.2, half * 1.3, '#756e63');
  if (r() < 0.45) k.tube('dark', [[x, h + 3, z], [x, h + 3 + h * 0.16, z]], [0.5, 0.15], 5, '#6b655c');
}

const HUEGEL_N = 220, HUEGEL_REIHEN = 7;

/** Rasterpunkt einer Hügelkette: i läuft rundherum, j vom Fuß zum Kamm. Kamm aus überlagerten Wellen. */
function huegelform(cx: number, cz: number, r0: number, r1: number, height: (azimuth: number) => number, seed: number): (i: number, j: number) => P3 {
  const n = HUEGEL_N, rows = HUEGEL_REIHEN;
  const q = rng(seed);
  const ph = Array.from({ length: 9 }, () => q() * 6.283);
  const ridge = (a: number, t: number): number => {
    let v = 0;
    for (let i = 0; i < 9; i++) v += Math.sin(a * (3 + i * 4.3) + (ph[i] as number) + t * (i % 3) * 1.4) / (1.6 + i * 0.9);
    return 0.72 + 0.2 * v;
  };
  return (i, j) => {
    const a = (i / n) * Math.PI * 2, t = j / rows;
    const r = r0 + (r1 - r0) * t + Math.sin(a * 23 + j * 1.7) * 5;
    const y = height(a) * Math.pow(Math.sin(t * Math.PI * 0.5), 1.25) * ridge(a, t) * (j === 0 ? 0 : 1) - (height(a) < 0 ? 4 : 0) + (j > 0 && j < rows ? Math.sin(a * 57 + j * 2.1) * 1.4 : 0);
    return [cx + Math.cos(a) * r, Math.max(height(a) < 0 ? -4 : -1, y), cz + Math.sin(a) * r];
  };
}

/** Hügelkette um den Mittelpunkt, Farbe im Material. */
export function hills(k: Kit, cx: number, cz: number, r0: number, r1: number, height: (azimuth: number) => number, seed: number, mat: LookId = 'hill', from = 0, to = 360, tint: Tint = '#ffffff'): void {
  const n = HUEGEL_N, rows = HUEGEL_REIHEN, at = huegelform(cx, cz, r0, r1, height, seed);
  const nrm = (i: number, j: number): P3 => {
    const a = at(i + 1, j), b = at(i - 1, j), c = at(i, Math.min(rows, j + 1)), d = at(i, Math.max(0, j - 1));
    const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]] as const, v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]] as const;
    const m: P3 = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]];
    const l = Math.hypot(...m) || 1, s = m[1] < 0 ? -1 : 1;
    return [(m[0] / l) * s, (m[1] / l) * s, (m[2] / l) * s];
  };
  for (let i = Math.round((from / 360) * n); i < Math.round((to / 360) * n); i++) for (let j = 0; j < rows; j++) {
    const P = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)] as const;
    k.poly(mat, P, [[0, 0], [1, 0], [1, 1], [0, 1]], tint, { normals: [nrm(i, j), nrm(i + 1, j), nrm(i + 1, j + 1), nrm(i, j + 1)] });
  }
}

const HANG_WAND: readonly Tint[] = ['#e8dcc2', '#d9b894', '#cfa688', '#efe6d4', '#b9c4bd', '#dcc79c', '#c98f74'];
const HANG_DACH: readonly Tint[] = ['#7a4a36', '#8a5a40', '#6b4a3c', '#66625a', '#8c7358', '#a39a88'];

/** Häuser am Hang der Hügelkette mit denselben Werten: Wände mit Fenstern, Walmdach, daneben Baumgruppen. Nur Ferne, keine Kollision. */
export function hanghaeuser(k: Kit, cx: number, cz: number, r0: number, r1: number, height: (azimuth: number) => number, seed: number, anzahl: number, saat: number): void {
  const at = huegelform(cx, cz, r0, r1, height, seed), r = rng(saat), up: P3 = [0, 1, 0], uv = artUv('leaf', 'jungle');
  for (let m = 0; m < anzahl; m++) {
    // Straßen folgen dem Hang: Die Häuser stehen in Reihen, nicht verstreut
    const reihe = Math.floor(r() * 5), j = 0.35 + reihe * 0.95 + (r() - 0.5) * 0.18, i = r() * HUEGEL_N, luecke = Math.sin(i * 0.31 + reihe * 2.1) + Math.sin(i * 0.117 + reihe);
    if (luecke < -0.35) continue;
    const i0 = Math.floor(i), j0 = Math.floor(j), a = at(i0, j0), b = at(i0 + 1, j0), c = at(i0, j0 + 1), d = at(i0 + 1, j0 + 1), u = i - i0, v = j - j0;
    const P = [0, 1, 2].map((q) => (a[q]! * (1 - u) + b[q]! * u) * (1 - v) + (c[q]! * (1 - u) + d[q]! * u) * v) as unknown as P3;
    const dx = cx - P[0], dz = cz - P[2], l = Math.hypot(dx, dz), dreh = (r() - 0.5) * 0.5, nx = (dx * Math.cos(dreh) - dz * Math.sin(dreh)) / l, nz = (dx * Math.sin(dreh) + dz * Math.cos(dreh)) / l;
    const w = 8 + r() * 8, t = 7 + r() * 4, h = r() < 0.7 ? 3.6 : 6.9, f = new Frame([P[0], P[1] - 2.2, P[2]], [nx, 0, nz]), H = h + 2.2, farbe = HANG_WAND[Math.floor(r() * HANG_WAND.length)]!, dach = HANG_DACH[Math.floor(r() * HANG_DACH.length)]!, us = Math.floor(r() * 9) * 3.5;
    const ecke = [f.p(-w / 2, 0, t / 2), f.p(w / 2, 0, t / 2), f.p(w / 2, 0, -t / 2), f.p(-w / 2, 0, -t / 2)] as const, oben = (p: P3, y = H): P3 => [p[0], p[1] + y, p[2]];
    k.requisit(() => {
      // Rückwand sieht man nie
      for (const [p, q, s] of [[ecke[0], ecke[1], w], [ecke[1], ecke[2], t], [ecke[3], ecke[0], t]] as const) k.quad(m % 2 ? 'facB' : 'facA', [p, q, oben(q), oben(p)], farbe, [us, s > 9 ? 0 : 3.3], { shadow: false });
      const g0 = f.p(-w / 2 + t * 0.45, H + 1.9, 0), g1 = f.p(w / 2 - t * 0.45, H + 1.9, 0), vor = 0.5, e = [f.p(-w / 2 - vor, H - 0.1, t / 2 + vor), f.p(w / 2 + vor, H - 0.1, t / 2 + vor), f.p(w / 2 + vor, H - 0.1, -t / 2 - vor), f.p(-w / 2 - vor, H - 0.1, -t / 2 - vor)] as const;
      k.quad('stucco', [e[0], e[1], g1, g0], dach, [0, 0], { shadow: false });
      k.quad('stucco', [e[1], e[2], g1, g1], dach, [0, 0], { shadow: false }); k.quad('stucco', [e[3], e[0], g0, g0], dach, [0, 0], { shadow: false });
      // Nachts brennt in den meisten Häusern Licht, dazwischen Straßenlaternen: von weitem ein Lichterhang
      if (k.nacht) { const g = 0.45 + r() * 0.5; if (m % 4) k.halo(f.p((r() - 0.5) * w * 0.7, H - 1.7, t / 2 + 0.4), 1.5 + r() * 1.3, r() < 0.8 ? '#ffc67a' : '#e6ecff', g); if (m % 2) k.halo(f.p(w / 2 + 2 + r() * 4, 5.2, t / 2 + 3), 1.3 + r(), '#ffab55', g); }
      if (m % 3 === 0) return;
      const bx = (r() < 0.5 ? -1 : 1) * (w / 2 + 3 + r() * 3), B = f.p(bx, 1.4, r() * 4 - 2), s = 2.6 + r() * 2.4, bh = 3.6 + r() * 3.4, tx = -nz * s, tz = nx * s;
      k.art('leaf', [[B[0] - tx, B[1], B[2] - tz], [B[0] + tx, B[1], B[2] + tz], [B[0] + tx, B[1] + bh, B[2] + tz], [B[0] - tx, B[1] + bh, B[2] - tz]], uv, [0.62, 0.66, 0.5], [up, up, up, up]);
    });
    if (m % 7 === 0) farPalm(k, P[0] + nz * (w / 2 + 3), P[1] - 0.5, P[2] - nx * (w / 2 + 3), 8 + r() * 6, saat + m);
  }
  if (!k.nacht) return;
  // Straßen winden sich nachts als Lichterketten den Hang hinauf, dazwischen einzelne Fenster. Abschnitte bleiben dunkel.
  k.requisit(() => {
    for (let q = 0; q < 26; q++) {
      const von = (q + r() * 0.8) * (HUEGEL_N / 26), tief = 1.2 + r() * 1.6, steigt = (r() - 0.4) * 0.16, viele = 9 + Math.floor(r() * 9), welle = r() * 6;
      for (let m = 0; m < viele; m++) {
        const fenster = m % 3 === 2, i = (von + m * 0.62 + r() * 0.25 + HUEGEL_N) % HUEGEL_N, j = Math.max(0.4, Math.min(HUEGEL_REIHEN - 2.2, tief + m * steigt + Math.sin(m * 0.7 + welle) * 0.22 + (fenster ? (r() - 0.5) * 0.9 : 0)));
        const i0 = Math.floor(i), j0 = Math.floor(j), a = at(i0, j0), b = at(i0 + 1, j0), c = at(i0, j0 + 1), d = at(i0 + 1, j0 + 1), u = i - i0, v = j - j0;
        const P = [0, 1, 2].map((e) => (a[e]! * (1 - u) + b[e]! * u) * (1 - v) + (c[e]! * (1 - u) + d[e]! * u) * v), l = Math.hypot(cx - P[0]!, cz - P[2]!);
        k.halo([P[0]! + ((cx - P[0]!) / l) * 4, P[1]! + 6, P[2]! + ((cz - P[2]!) / l) * 4], fenster ? 0.9 + r() * 0.5 : 1.3 + r() * 0.5, fenster ? (r() < 0.7 ? '#ffd08a' : '#dfe8ff') : '#ffab55', 0.4 + r() * 0.45);
      }
    }
  });
}

/** Reihe ferner Palmen entlang einer Strecke. */
export function palmRow(k: Kit, a: readonly [number, number], b: readonly [number, number], n: number, h: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.2 + r() * 0.6) / n;
    farPalm(k, a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 6, 0, a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 6, h * (0.75 + r() * 0.5), seed + i);
  }
}
