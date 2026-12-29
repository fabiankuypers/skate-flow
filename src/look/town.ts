/**
 * src/look/town.ts: die Welt außerhalb der Map in drei Tiefen, unabhängig vom Ort: Nachbarhäuser mit echten Fassaden,
 * einfache Blöcke mit Fassadentextur dahinter, Hochhäuser und Hügel im Dunst.
 */

import { wallFrame, scale, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import { acUnit, facade, farPalm, ventPipe, type Bay } from './parts';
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
  }
  const y = s.h;
  k.quad('roofTar', [[s.x0, y, s.z1], [s.x1, y, s.z1], [s.x1, y, s.z0], [s.x0, y, s.z0]], '#ffffff');
  const cx = (): number => s.x0 + 1.5 + r() * Math.max(0.1, s.x1 - s.x0 - 3), cz = (): number => s.z0 + 1.5 + r() * Math.max(0.1, s.z1 - s.z0 - 3);
  for (let i = 0; i < 2 + Math.floor(r() * 3); i++) acUnit(k, cx(), y, cz(), 1.1 + r() * 0.7, Math.floor(r() * 4) * 90);
  for (let i = 0; i < 3; i++) ventPipe(k, cx(), y, cz(), 1 + r(), 0.08 + r() * 0.08);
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
  k.quad('dark', [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], '#a59a88');
  if (mat !== 'facD') {
    const bx = x0 + (x1 - x0) * (0.2 + r() * 0.4), bz = z0 + (z1 - z0) * (0.2 + r() * 0.4);
    k.requisit(() => k.block('dark', bx, h, bz, 3 + r() * 3, 1.6 + r() * 1.6, 3 + r() * 2, '#b7ab96'));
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

/** Hügelkette um den Mittelpunkt: Kamm aus überlagerten Wellen, Farbe im Material. */
export function hills(k: Kit, cx: number, cz: number, r0: number, r1: number, height: (azimuth: number) => number, seed: number, mat: LookId = 'hill', from = 0, to = 360, tint: Tint = '#ffffff'): void {
  const n = 220, rows = 7;
  const q = rng(seed);
  const ph = Array.from({ length: 9 }, () => q() * 6.283);
  const ridge = (a: number, t: number): number => {
    let v = 0;
    for (let i = 0; i < 9; i++) v += Math.sin(a * (3 + i * 4.3) + (ph[i] as number) + t * (i % 3) * 1.4) / (1.6 + i * 0.9);
    return 0.72 + 0.2 * v;
  };
  const at = (i: number, j: number): P3 => {
    const a = (i / n) * Math.PI * 2, t = j / rows;
    const r = r0 + (r1 - r0) * t + Math.sin(a * 23 + j * 1.7) * 5;
    const y = height(a) * Math.pow(Math.sin(t * Math.PI * 0.5), 1.25) * ridge(a, t) * (j === 0 ? 0 : 1) + (j > 0 && j < rows ? Math.sin(a * 57 + j * 2.1) * 1.4 : 0);
    return [cx + Math.cos(a) * r, Math.max(-1, y), cz + Math.sin(a) * r];
  };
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

/** Reihe ferner Palmen entlang einer Strecke. */
export function palmRow(k: Kit, a: readonly [number, number], b: readonly [number, number], n: number, h: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.2 + r() * 0.6) / n;
    farPalm(k, a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 6, 0, a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 6, h * (0.75 + r() * 0.5), seed + i);
  }
}
