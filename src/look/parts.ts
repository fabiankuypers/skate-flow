/**
 * src/look/parts.ts: Bauteile aus dem Bausatz, unabhängig von einer bestimmten Map: Fassaden mit Tiefe, Markisen,
 * Dachaufbauten, Palmen, Masten, Laternen, Zäune, Gräser, Hecken. Alles bekommt Position und Maß vom Aufrufer.
 */

import { artUv, type DecalName, type LeafName, type SignName, leafMat } from './art';
import { EAST, Frame, scale, type Hole, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import type { LookId } from './surfaces';

export type BayKind = 'shop' | 'window' | 'door' | 'shutter' | 'blind' | 'vent' | 'dark' | 'conc';

export interface Awning {
  readonly drop: number;
  readonly out: number;
  readonly tint: Tint;
  readonly stripe?: Tint;
  /** Höhe über der Öffnungsoberkante. */
  readonly lift?: number;
}

export interface Bay extends Hole {
  readonly kind: BayKind;
  readonly awning?: Awning;
  /** Rahmenfarbe (Fenster, Tür) oder Lack des Rolltors. */
  readonly trim?: Tint;
  readonly sill?: boolean;
  /** Graffiti auf dem Rolltor. */
  readonly art?: DecalName;
  /** Offenstand des Rolltors, 0 zu bis 1 offen. */
  readonly open?: number;
  readonly mullions?: number;
}

export interface FacadeSpec {
  readonly wall: LookId;
  readonly tint: Tint;
  readonly bays: readonly Bay[];
  readonly depth?: number;
  readonly plinth?: { readonly h: number; readonly mat: LookId; readonly tint: Tint };
  /** Gesims: Höhen über dem Rahmenfuß. */
  readonly bands?: readonly { readonly y: number; readonly h: number; readonly out: number; readonly tint: Tint; readonly mat?: LookId }[];
  readonly parapet?: { readonly h: number; readonly tint: Tint };
}

const TRIM: Tint = '#2c5a5a';

export function awning(k: Kit, f: Frame, a0: number, a1: number, y: number, s: Awning): void {
  const n = Math.max(3, Math.round((a1 - a0) / 0.34));
  const w = (a1 - a0) / n;
  const top = (t: Tint): Tint => scale(t, 1.18);
  for (let i = 0; i < n; i++) {
    const t = s.stripe && i % 2 ? s.stripe : s.tint;
    const x0 = a0 + i * w, x1 = x0 + w;
    // Tuch hängt zwischen den Spanten leicht durch: drei Streifen quer.
    const m = 3;
    for (let j = 0; j < m; j++) {
      const q = (v: number): [number, number] => [0.04 + s.out * v, y - s.drop * v - 0.05 * Math.sin(Math.PI * v)];
      const [d0, y0] = q(j / m), [d1, y1] = q((j + 1) / m);
      k.quad('cloth', [f.p(x0, y1, d1), f.p(x1, y1, d1), f.p(x1, y0, d0), f.p(x0, y0, d0)], t, [x0, j], { tints: [t, t, top(t), top(t)] });
    }
    // Volant mit Bogen
    const yb = y - s.drop, d = 0.04 + s.out;
    const pts: P3[] = [f.p(x1, yb, d), f.p(x0, yb, d), f.p(x0, yb - 0.2, d)];
    for (let j = 1; j < 5; j++) pts.push(f.p(x0 + (w * j) / 5, yb - 0.2 - 0.075 * Math.sin((Math.PI * j) / 5), d));
    pts.push(f.p(x1, yb - 0.2, d));
    k.poly('cloth', pts, pts.map((_, j) => [x0 + j * 0.05, j * 0.05]), scale(t, 0.94), { normal: f.n });
  }
  for (const [x, flip] of [[a0, false], [a1, true]] as const) {
    const tri: P3[] = [f.p(x, y, 0.04), f.p(x, y - s.drop, 0.04), f.p(x, y - s.drop, 0.04 + s.out)];
    k.poly('cloth', flip ? tri : [...tri].reverse(), [[0, 0], [0, 0.5], [0.5, 0.5]], scale(s.tint, 0.9));
    k.tube('steel', [f.p(x, y - s.drop - 0.02, 0.04), f.p(x, y - s.drop - 0.02, s.out + 0.02)], 0.014, 5, '#6e6a62');
  }
  k.tube('steel', [f.p(a0, y - s.drop - 0.01, s.out + 0.02), f.p(a1, y - s.drop - 0.01, s.out + 0.02)], 0.014, 5, '#6e6a62');
  // Nachts hängen Birnen unter dem Tuch
  if (k.nacht && a1 - a0 > 2 && s.out > 0.9) for (let i = 0, m = Math.max(2, Math.round((a1 - a0) / 1.7)); i < m; i++) {
    const p = f.p(a0 + ((i + 0.5) * (a1 - a0)) / m, y - s.drop - 0.16, s.out * 0.62);
    k.tube('glow', [[p[0], p[1] + 0.05, p[2]], [p[0], p[1], p[2]], [p[0], p[1] - 0.05, p[2]]], [0.02, 0.05, 0.02], 7, [3, 2, 1]); k.halo(p, 0.7, '#ffbd74', 0.4); k.lamp([p[0], p[1] - 0.3, p[2]], '#ffc07e', 46, 7);
  }
}

function fillBay(k: Kit, f: Frame, b: Bay, depth: number, seed: number): void {
  const w = b.a1 - b.a0, h = b.y1 - b.y0, D = -depth;
  const trim = b.trim ?? TRIM;
  const arch = b.arch ?? 0;
  const hy = b.y1;
  const back = (mat: LookId, tint: Tint, d: number): void => k.quad(mat, [f.p(b.a0, b.y0, d), f.p(b.a1, b.y0, d), f.p(b.a1, hy, d), f.p(b.a0, hy, d)], tint, [b.a0, 0]);
  const glass = (y0: number, y1: number, tint: Tint): void => k.poly('glass', [f.p(b.a0, y0, D), f.p(b.a1, y0, D), f.p(b.a1, y1, D), f.p(b.a0, y1, D)],
    [[b.a0 + seed * 3.6, y0 - b.y0], [b.a1 + seed * 3.6, y0 - b.y0], [b.a1 + seed * 3.6, y1 - b.y0], [b.a0 + seed * 3.6, y1 - b.y0]], tint);
  // Die Stirnseiten der Sprossen stecken in der Laibung oder im Querstück: weglassen
  const bar = (a0: number, a1: number, y0: number, y1: number, t: Tint = trim, out = 0.07): void => k.box('steel', f, a0, a1, y0, y1, D, D + out, t, y1 - y0 > a1 - a0 ? 'btu' : 'blr');
  switch (b.kind) {
    case 'shop': {
      // Nachts brennt im Laden Licht und fällt aus dem Schaufenster auf den Gehweg; jeder dritte hat schon zu
      const auf = k.nacht && (Math.round(b.a0 * 3 + f.o[0] + f.o[2]) + seed) % 3 !== 0;
      glass(b.y0, hy, auf ? [6.4, 4.9, 3.1] : '#ffffff');
      if (k.nacht) for (const q of auf && w > 3 ? [0.27, 0.73] : [0.5]) k.lamps.push({ at: f.p(b.a0 + w * q, b.y0 + 1.9, 1.1), color: auf ? [w * 13, w * 9, w * 5] : [w * 5, w * 4, w * 3], weit: 10 });
      const sp = Math.min(h - arch - 0.35, 2.25);
      const n = b.mullions ?? Math.max(2, Math.round(w / 1.25));
      bar(b.a0, b.a1, b.y0, b.y0 + 0.42, trim, 0.09);
      bar(b.a0, b.a1, b.y0 + sp, b.y0 + sp + 0.07);
      for (let i = 0; i <= n; i++) {
        const x = b.a0 + (w * i) / n;
        bar(Math.max(b.a0, x - 0.035), Math.min(b.a1, x + 0.035), b.y0, arch > 0 && i > 0 && i < n ? hy : b.y0 + (arch > 0 ? h - arch : h));
      }
      if (arch <= 0) bar(b.a0, b.a1, hy - 0.08, hy);
      break;
    }
    case 'window': {
      // Abends brennt hinter einem Teil der Fenster Licht, mal wärmer, mal schwächer
      const los = (n: number): number => { const q = Math.sin(b.a0 * 12.9898 + b.y0 * 78.233 + f.o[0] * 3.17 + f.o[2] * 5.71 + seed * 1.37 + n) * 43758.5453; return q - Math.floor(q); };
      const an = los(0) < k.fensterLicht, kraft = 5 + 5.5 * los(1);
      glass(b.y0, hy, an ? [kraft, kraft * (0.6 + 0.14 * los(2)), kraft * (0.26 + 0.16 * los(2))] : '#8f8a80');
      for (const [a, c] of [[b.a0, b.a0 + 0.06], [b.a1 - 0.06, b.a1], [b.a0 + w / 2 - 0.03, b.a0 + w / 2 + 0.03]] as const) bar(a, c, b.y0, hy, trim, 0.05);
      bar(b.a0, b.a1, b.y0, b.y0 + 0.07, trim, 0.05);
      if (arch <= 0) bar(b.a0, b.a1, hy - 0.07, hy, trim, 0.05);
      bar(b.a0, b.a1, b.y0 + h * 0.52, b.y0 + h * 0.52 + 0.05, trim, 0.05);
      // Vorhang oder Jalousie hinter einem Teil der Scheiben
      if (seed % 3 === 0) k.quad('cloth', [f.p(b.a0 + 0.06, b.y0 + h * 0.4, D + 0.012), f.p(b.a1 - 0.06, b.y0 + h * 0.4, D + 0.012), f.p(b.a1 - 0.06, hy - 0.06, D + 0.012), f.p(b.a0 + 0.06, hy - 0.06, D + 0.012)], seed % 2 ? '#b8ab90' : '#8d5b48');
      break;
    }
    case 'door': {
      const uv = artUv('sign', 'door');
      k.art('sign', [f.p(b.a0, b.y0, D), f.p(b.a1, b.y0, D), f.p(b.a1, hy, D), f.p(b.a0, hy, D)], uv, trim === TRIM ? '#ffffff' : trim);
      bar(b.a0, b.a0 + 0.06, b.y0, hy, '#3c3a35', 0.05);
      bar(b.a1 - 0.06, b.a1, b.y0, hy, '#3c3a35', 0.05);
      break;
    }
    case 'shutter': {
      const gap = (b.open ?? 0) * h;
      if (gap > 0.02) {
        back('dark', '#0c0b0a', D - 0.02);
        k.quad('dark', [f.p(b.a0, b.y0 + 0.01, D), f.p(b.a1, b.y0 + 0.01, D), f.p(b.a1, b.y0 + gap, D), f.p(b.a0, b.y0 + gap, D)], '#15120f');
      }
      const y0 = b.y0 + gap;
      k.quad('shutter', [f.p(b.a0, y0, D + 0.03), f.p(b.a1, y0, D + 0.03), f.p(b.a1, hy, D + 0.03), f.p(b.a0, hy, D + 0.03)], trim, [b.a0, b.y0]);
      k.box('steel', f, b.a0, b.a1, y0 - 0.02, y0 + 0.1, D, D + 0.07, scale(trim, 0.7), 'b');
      k.box('steel', f, b.a0, b.a1, hy - 0.34, hy, D, D + 0.27, scale(trim, 0.85), 'b');
      for (const [a, c] of [[b.a0, b.a0 + 0.08], [b.a1 - 0.08, b.a1]] as const) k.box('steel', f, a, c, b.y0, hy - 0.34, D, D + 0.1, '#77726a', 'b');
      if (b.art) {
        const uv = artUv('decal', b.art), hh = Math.min(h - 0.5 - gap, w * 0.45);
        k.art('decal', [f.p(b.a0 + 0.1, y0 + 0.12, D + 0.045), f.p(b.a1 - 0.1, y0 + 0.12, D + 0.045), f.p(b.a1 - 0.1, y0 + 0.12 + hh, D + 0.045), f.p(b.a0 + 0.1, y0 + 0.12 + hh, D + 0.045)], uv);
      }
      break;
    }
    case 'vent': {
      const uv = artUv('sign', 'grille');
      k.art('sign', [f.p(b.a0, b.y0, D), f.p(b.a1, b.y0, D), f.p(b.a1, hy, D), f.p(b.a0, hy, D)], uv);
      break;
    }
    case 'blind':
      back('stucco', b.trim ?? '#b9a88c', D);
      break;
    case 'conc':
      back('concRaw', b.trim ?? '#8f877a', D);
      break;
    case 'dark':
      back('dark', '#14110f', D);
      break;
  }
  if (b.sill) k.box('stucco', f, b.a0 - 0.1, b.a1 + 0.1, b.y0 - 0.12, b.y0, -0.02, 0.1, '#ddd0b5', 'b');
}

/** Fassade: Wand mit echten Öffnungen, Laibungen, Füllungen, Sockel, Gesimsen und Attika. */
export function facade(k: Kit, f: Frame, w: number, h: number, s: FacadeSpec, seed = 1): void {
  const depth = s.depth ?? 0.38;
  k.wall(s.wall, f, 0, w, 0, h, s.bays, depth, s.tint);
  s.bays.forEach((b, i) => {
    fillBay(k, f, b, depth, seed + i);
    if (b.awning) awning(k, f, b.a0 - 0.15, b.a1 + 0.15, b.y1 + (b.awning.lift ?? 0.12), b.awning);
  });
  if (s.plinth) {
    const p = s.plinth;
    let a = 0;
    for (const b of [...s.bays].filter((q) => q.y0 < p.h).sort((q, r) => q.a0 - r.a0)) {
      if (b.a0 > a + 0.02) k.box(p.mat, f, a, b.a0, 0, p.h, 0, 0.05, p.tint, 'bu');
      a = b.a1;
    }
    if (a < w) k.box(p.mat, f, a, w, 0, p.h, 0, 0.05, p.tint, 'bu');
  }
  // Spritzwasser und Staub: unregelmäßiger dunkler Saum, nur vor geschlossener Wand.
  const free = [...s.bays].filter((q) => q.y0 < 0.6).sort((q, r) => q.a0 - r.a0);
  for (let i = 0, a = 0; i <= free.length; i++) {
    const end = free[i]?.a0 ?? w;
    const n = Math.max(1, Math.round((end - a) / 4.5)), step = (end - a) / n;
    if (end - a > 0.5) for (let j = 0; j < n; j++) k.decal(f, a + step * (j + 0.5), 0.28, step, 'damp', '#ffffff', 1.05, s.plinth ? 0.056 : 0.012);
    a = free[i]?.a1 ?? w;
  }
  for (const b of s.bands ?? []) {
    k.box(b.mat ?? 'stucco', f, -b.out, w + b.out, b.y, b.y + b.h, -0.02, b.out, b.tint, 'b');
    if (b.h > 0.16) k.box(b.mat ?? 'stucco', f, -b.out * 0.5, w + b.out * 0.5, b.y - b.h * 0.45, b.y, -0.02, b.out * 0.5, scale(b.tint, 0.97), 'bt');
  }
  if (s.parapet) k.box('stucco', f, -0.06, w + 0.06, h, h + s.parapet.h, -0.3, 0.06, s.parapet.tint);
}

// --- Dach und Wand ------------------------------------------------------------------------------------

export function acUnit(k: Kit, x: number, y: number, z: number, s: number, yaw = 0): void {
  k.requisit(() => acUnitBau(k, x, y, z, s, yaw));
}

function acUnitBau(k: Kit, x: number, y: number, z: number, s: number, yaw = 0): void {
  k.block('galv', x, y + 0.12, z, 1.3 * s, 0.95 * s, 0.9 * s, '#cfc8b8', yaw);
  k.block('steel', x, y, z, 1.1 * s, 0.12, 0.7 * s, '#4b463d', yaw);
  const a = (yaw * Math.PI) / 180;
  const f = new Frame([x, y, z], [Math.sin(a), 0, Math.cos(a)]);
  const uv = artUv('sign', 'fan'), d = 0.46 * s;
  k.art('sign', [f.p(-0.42 * s, 0.18, d), f.p(0.42 * s, 0.18, d), f.p(0.42 * s, 0.18 + 0.84 * s, d), f.p(-0.42 * s, 0.18 + 0.84 * s, d)], uv);
}

/** Fenster-Klimagerät an der Wand, mit Konsole und Tropfspur. */
export function wallAc(k: Kit, f: Frame, a: number, y: number): void {
  k.box('galv', f, a - 0.38, a + 0.38, y, y + 0.5, 0, 0.42, '#d5cdbb', 'b');
  const uv = artUv('sign', 'grille');
  k.art('sign', [f.p(a - 0.32, y + 0.05, 0.425), f.p(a + 0.32, y + 0.05, 0.425), f.p(a + 0.32, y + 0.45, 0.425), f.p(a - 0.32, y + 0.45, 0.425)], uv);
  k.decal(f, a, y - 1.5, 0.7, 'leak', '#ffffff', 1.5);
}

export function ventPipe(k: Kit, x: number, y: number, z: number, h: number, r = 0.1): void {
  k.requisit(() => ventPipeBau(k, x, y, z, h, r));
}

function ventPipeBau(k: Kit, x: number, y: number, z: number, h: number, r = 0.1): void {
  k.tube('galv', [[x, y, z], [x, y + h, z]], r, 7, '#b9b2a4', { cap: false });
  k.tube('galv', [[x, y + h, z], [x, y + h + 0.05, z], [x, y + h + 0.2, z]], [r * 1.9, r * 1.9, r * 0.4], 7, '#a59d8e');
}

/** Holztank auf Stahlbeinen: Reifen, Kegeldach, Steigrohr. */
export function waterTank(k: Kit, x: number, y: number, z: number, r: number, h: number, leg: number): void {
  k.requisit(() => waterTankBau(k, x, y, z, r, h, leg));
}

function waterTankBau(k: Kit, x: number, y: number, z: number, r: number, h: number, leg: number): void {
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.tube('steel', [[x + a * r * 0.8, y, z + b * r * 0.8], [x + a * r * 0.68, y + leg, z + b * r * 0.68]], 0.07, 6, '#5d5a52');
  for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) {
    k.tube('steel', [[x + a * r * 0.8, y + 0.1, z + b * r * 0.8], [x + c * r * 0.68, y + leg, z + d * r * 0.68]], 0.025, 4, '#5d5a52');
    k.tube('steel', [[x + c * r * 0.8, y + 0.1, z + d * r * 0.8], [x + a * r * 0.68, y + leg, z + b * r * 0.68]], 0.025, 4, '#5d5a52');
  }
  k.tube('planks', [[x, y + leg, z], [x, y + leg + h, z]], [r, r * 0.95], 14, '#b08a66', { cap: false });
  for (let i = 0; i < 6; i++) k.tube('steel', [[x, y + leg + h * (0.08 + i * 0.165), z], [x, y + leg + h * (0.08 + i * 0.165) + 0.05, z]], r * (1.012 - i * 0.008), 14, '#4d463c', { cap: false });
  k.tube('corrRust', [[x, y + leg + h, z], [x, y + leg + h + 0.05, z], [x, y + leg + h + r * 0.62, z]], [r * 1.1, r * 1.1, 0.06], 14, '#c9b7a2');
  k.tube('galv', [[x, y, z], [x, y + leg, z]], 0.09, 8, '#a39c8d');
}

/** Rechteckiger Lüftungskanal auf Böcken, entlang einer Achse. */
export function duct(k: Kit, x0: number, y: number, z: number, len: number, w: number, h: number, yawDeg: number, tint: Tint = '#c2bbab'): void {
  const a = (yawDeg * Math.PI) / 180;
  const f = new Frame([x0, y, z], [Math.sin(a), 0, Math.cos(a)]);
  for (let s = 0; s < len; s += 2.2) {
    const e = Math.min(len, s + 2.2);
    k.box('galv', f, s, e - 0.03, 0.35, 0.35 + h, -w / 2, w / 2, scale(tint, 0.94 + ((s * 7) % 3) * 0.04), 'lr');
    k.box('galv', f, e - 0.05, e + 0.01, 0.32, 0.38 + h, -w / 2 - 0.03, w / 2 + 0.03, scale(tint, 0.86));
    k.box('steel', f, s + 0.7, s + 0.76, 0, 0.35, -w / 2, w / 2, '#55514a');
  }
  k.box('dark', f, 0, 0.01, 0.35, 0.35 + h, -w / 2, w / 2, '#15120f');
}

/** Satellitenschüssel */
export function dish(k: Kit, x: number, y: number, z: number, r: number, yawDeg: number): void {
  const a = (yawDeg * Math.PI) / 180, n: P3 = [Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8];
  k.tube('galv', [[x, y, z], [x, y + r * 1.1, z]], 0.035, 6, '#8f8a7e');
  const c: P3 = [x, y + r * 1.25, z];
  k.tube('paint', [[c[0] + n[0] * 0.02, c[1] + n[1] * 0.02, c[2] + n[2] * 0.02], c, [c[0] + n[0] * r * 0.3, c[1] + n[1] * r * 0.3, c[2] + n[2] * r * 0.3]], [0.02, r * 0.35, r], 16, '#d9d3c4', { cap: false });
  k.tube('steel', [c, [c[0] + n[0] * r * 0.9, c[1] + n[1] * r * 0.9, c[2] + n[2] * r * 0.9]], 0.018, 4, '#6b675d');
}

/** Flacher Anstrich oder Flicken; der ausgefranste Rand kommt aus dem Material. */
export function patch(k: Kit, x: number, y: number, z: number, w: number, d: number, yawDeg: number, tint: Tint, lift = 0.006): void {
  const a = (yawDeg * Math.PI) / 180, c = Math.cos(a) / 2, s = Math.sin(a) / 2;
  const P = (u: number, v: number): P3 => [x + u * w * c + v * d * s, y + lift, z - u * w * s + v * d * c];
  k.poly('coat', [P(-1, 1), P(1, 1), P(1, -1), P(-1, -1)], [[0, 0], [1, 0], [1, 1], [0, 1]], tint, { normal: [0, 1, 0], shadow: false });
}

/** Fallrohr samt Schellen und Wasserfahne. */
export function downspout(k: Kit, f: Frame, a: number, y0: number, y1: number, tint: Tint = '#8d8474'): void {
  k.tube('steel', [f.p(a, y1, 0.09), f.p(a, y0 + 0.25, 0.09), f.p(a, y0 + 0.1, 0.22)], 0.055, 6, tint);
  for (let y = y0 + 0.6; y < y1; y += 3.4) k.box('steel', f, a - 0.09, a + 0.09, y, y + 0.05, 0, 0.16, scale(tint, 0.7), 'b');
}

/** Leitungsrohre und Kästen an Wartungswänden. */
export function conduit(k: Kit, f: Frame, a: number, y0: number, y1: number): void {
  const uv = artUv('sign', 'meter');
  k.box('steel', f, a - 0.24, a + 0.24, y0 + 1.0, y0 + 1.6, 0, 0.2, '#8b8d84', 'bf');
  k.art('sign', [f.p(a - 0.24, y0 + 1, 0.2), f.p(a + 0.24, y0 + 1, 0.2), f.p(a + 0.24, y0 + 1.6, 0.2), f.p(a - 0.24, y0 + 1.6, 0.2)], uv);
  for (const d of [-0.1, 0.02, 0.12]) k.tube('galv', [f.p(a + d, y0 + 1.6, 0.06), f.p(a + d, y1, 0.06)], 0.022, 6, '#a39c8d');
  k.tube('galv', [f.p(a, y0, 0.06), f.p(a, y0 + 1, 0.06)], 0.03, 6, '#a39c8d');
}

/** Schwanenhalslampe über Schildern. */
export function gooseneck(k: Kit, f: Frame, a: number, y: number, out = 0.7): void {
  k.tube('steel', [f.p(a, y, 0), f.p(a, y + 0.22, out * 0.35), f.p(a, y + 0.2, out * 0.8), f.p(a, y + 0.02, out)], 0.016, 6, '#35322d');
  k.tube('steel', [f.p(a, y + 0.05, out), f.p(a, y - 0.1, out + 0.02)], [0.05, 0.15], 10, '#2d4a4c');
  if (!k.nacht) return;
  k.tube('glow', [f.p(a, y - 0.095, out + 0.02), f.p(a, y - 0.12, out + 0.02)], [0.1, 0.06], 8, [3, 2.1, 1.15]);
  k.halo(f.p(a, y - 0.12, out + 0.04), 1.2, '#ffc27c', 0.4); k.lamp(f.p(a, y - 0.75, out + 0.1), '#ffc68a', 80, 7);
}

/** Plakatwand auf Stahlfachwerk (Dach oder Boden). */
export function billboard(k: Kit, f: Frame, w: number, y: number, name: SignName): void {
  const h = w / 2;
  k.sign(f, 0, y, w, name, 0, 0.18, '#57524a');
  k.box('steel', f, -w / 2 - 0.1, w / 2 + 0.1, y - 0.12, y, -0.02, 0.24, '#6f695e');
  k.box('steel', f, -w / 2 - 0.1, w / 2 + 0.1, y + h, y + h + 0.1, -0.02, 0.24, '#6f695e');
  // Laufsteg
  k.box('galv', f, -w / 2, w / 2, y - 0.3, y - 0.25, 0.2, 0.85, '#8b8577');
  const n = Math.max(2, Math.round(w / 2.2));
  for (let i = 0; i <= n; i++) {
    const a = -w / 2 + 0.2 + ((w - 0.4) * i) / n;
    k.box('steel', f, a - 0.05, a + 0.05, 0, y + h, -0.12, -0.02, '#5b564c');
    k.tube('steel', [f.p(a, 0, -1.7), f.p(a, y + h * 0.75, -0.08)], 0.045, 6, '#5b564c');
    if (i < n) {
      const b = -w / 2 + 0.2 + ((w - 0.4) * (i + 1)) / n;
      k.tube('steel', [f.p(a, 0.1, -0.08), f.p(b, y, -0.08)], 0.028, 5, '#5b564c');
      k.tube('steel', [f.p(b, 0.1, -0.08), f.p(a, y, -0.08)], 0.028, 5, '#5b564c');
    }
  }
  for (const a of [-w * 0.3, 0, w * 0.3]) k.tube('steel', [f.p(a, y - 0.27, 0.8), f.p(a, y - 0.1, 1.25), f.p(a, y + 0.05, 1.3)], [0.02, 0.02, 0.09], 7, '#3d3a34');
}

/** Holzmast mit Querträgern und Isolatoren; gibt die Aufhängepunkte zurück. */
export function utilityPole(k: Kit, x: number, y: number, z: number, h: number, yawDeg: number, transformer = false): P3[] {
  const r = rng(Math.round(x * 13 + z * 7));
  const lean = (r() - 0.5) * 0.25;
  k.tube('bark', [[x, y, z], [x + lean * 0.4, y + h * 0.5, z], [x + lean, y + h, z]], [0.17, 0.14, 0.11], 9, '#8c7055');
  const a = (yawDeg * Math.PI) / 180, cx = Math.cos(a), sz = -Math.sin(a);
  const pts: P3[] = [];
  for (const [dy, half] of [[0.45, 1.25], [1.45, 1.0]] as const) {
    const yy = y + h - dy;
    const f = new Frame([x + lean, yy, z], [-sz, 0, cx]);
    k.box('planks', f, -half, half, -0.06, 0.06, 0.09, 0.19, '#b69a7b');
    for (const s of [-1, 1]) k.tube('steel', [f.p(0, -0.5, 0.12), f.p(s * half * 0.6, -0.04, 0.14)], 0.014, 4, '#6d675c');
    for (const p of [-half + 0.1, -half * 0.42, half * 0.42, half - 0.1]) {
      k.tube('steel', [f.p(p, 0.06, 0.14), f.p(p, 0.14, 0.14), f.p(p, 0.2, 0.14), f.p(p, 0.24, 0.14)], [0.02, 0.05, 0.045, 0.02], 7, '#5f7f7a');
      pts.push(f.p(p, 0.25, 0.14));
    }
  }
  // Straßenleuchte am Ausleger, wie sie an jedem Holzmast hängt; sie zeigt quer zur Leitung
  const fl = new Frame([x + lean * 0.6 - sz * 1.9, y + h * 0.6 + 0.35, z + cx * 1.9], [-sz, 0, cx]);
  k.tube('galv', [[x + lean * 0.6, y + h * 0.6 - 0.25, z], [x + lean * 0.6 - sz * 0.7, y + h * 0.6 + 0.3, z + cx * 0.7], [x + lean * 0.6 - sz * 1.7, y + h * 0.6 + 0.4, z + cx * 1.7]], 0.032, 6, '#8f9188');
  k.box('galv', fl, -0.13, 0.13, 0, 0.12, -0.3, 0.32, '#8f9188');
  leuchtkopf(k, fl, y, '#ffb668', 520);
  if (transformer) {
    k.tube('galv', [[x + 0.34 * cx, y + h - 3.1, z + 0.34 * sz], [x + 0.34 * cx, y + h - 2.15, z + 0.34 * sz]], 0.24, 12, '#a7a294');
    k.tube('wire', [[x + 0.34 * cx, y + h - 2.15, z + 0.34 * sz], [x + 0.2 * cx, y + h - 1.7, z], [x, y + h - 1.4, z]], 0.012, 4, '#2b2926');
  }
  return pts;
}

/** Brennende Straßenleuchte unter dem Lampenkopf, nur nachts: helles Glas, Lichthof und ein Lichtkegel auf dem Boden (gebacken, kostet im Spiel nichts). */
export function leuchtkopf(k: Kit, f: Frame, boden: number, farbe: Tint = '#ffc07c', kraft = 460): void {
  if (!k.nacht) return;
  k.box('glow', f, -0.11, 0.11, -0.02, 0.002, -0.3, 0.3, [2.6, 1.85, 1.05], 'b');
  const p = f.p(0, -0.08, 0);
  k.halo(p, 1.7, farbe, 0.42); k.lamp([p[0], Math.max(boden + 3.2, p[1] - 2.4), p[2]], farbe, kraft, 16);
}

export function streetLight(k: Kit, x: number, y: number, z: number, h: number, yawDeg: number, tint: Tint = '#8f9188'): void {
  const a = (yawDeg * Math.PI) / 180, dx = Math.sin(a), dz = Math.cos(a);
  k.block('concRaw', x, y, z, 0.5, 0.35, 0.5, '#ffffff', yawDeg);
  k.tube('galv', [[x, y + 0.35, z], [x, y + h * 0.5, z], [x, y + h, z]], [0.12, 0.09, 0.06], 10, tint);
  k.tube('galv', [[x, y + h - 0.05, z], [x + dx * 0.9, y + h + 0.42, z + dz * 0.9], [x + dx * 2.1, y + h + 0.5, z + dz * 2.1]], 0.035, 7, tint);
  const f = new Frame([x + dx * 2.35, y + h + 0.42, z + dz * 2.35], [dx, 0, dz]);
  k.box('galv', f, -0.14, 0.14, 0, 0.13, -0.36, 0.36, tint);
  leuchtkopf(k, f, y);
}

/** Stahlgittermast (Hochspannung) wie am Betonfluss: vier Stiele, Kreuzverbände, drei Traversen. */
export function pylon(k: Kit, x: number, z: number, h: number, base: number, yawDeg: number): P3[] {
  const a = (yawDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const P = (u: number, y: number, v: number): P3 => [x + u * c + v * s, y, z - u * s + v * c];
  const w = (y: number): number => base * (y < h * 0.62 ? 1 - (y / (h * 0.62)) * 0.72 : 0.28);
  const t: Tint = '#8f8d84', r = 0.055;
  const levels: number[] = [];
  for (let i = 0; i <= 11; i++) levels.push(h * Math.pow(i / 11, 0.86));
  for (let i = 0; i + 1 < levels.length; i++) {
    const y0 = levels[i] as number, y1 = levels[i + 1] as number, w0 = w(y0) / 2, w1 = w(y1) / 2;
    const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    c4.forEach(([u, v], j) => {
      const [u2, v2] = c4[(j + 1) % 4] as (typeof c4)[number];
      k.tube('wire', [P(u * w0, y0, v * w0), P(u * w1, y1, v * w1)], r * 1.5, 4, t, { cap: false });
      k.tube('wire', [P(u * w0, y0, v * w0), P(u2 * w1, y1, v2 * w1)], r, 3, t, { cap: false });
      k.tube('wire', [P(u2 * w0, y0, v2 * w0), P(u * w1, y1, v * w1)], r, 3, t, { cap: false });
      k.tube('wire', [P(u * w1, y1, v * w1), P(u2 * w1, y1, v2 * w1)], r, 3, t, { cap: false });
    });
  }
  const out: P3[] = [];
  for (const [f, half] of [[0.7, 0.34], [0.83, 0.42], [0.95, 0.3]] as const) {
    const y = h * f, l = h * half * 0.5;
    for (const sgn of [-1, 1]) {
      for (const v of [-1, 1]) {
        k.tube('wire', [P(0, y, v * w(y) * 0.5), P(sgn * l, y, 0)], r, 3, t, { cap: false });
        k.tube('wire', [P(0, y + h * 0.045, v * w(y) * 0.5), P(sgn * l, y, 0)], r, 3, t, { cap: false });
      }
      k.tube('wire', [P(sgn * l, y, 0), P(sgn * l, y - h * 0.03, 0)], 0.05, 4, '#5c6b66', { cap: false });
      out.push(P(sgn * l, y - h * 0.03, 0));
    }
  }
  return out;
}

/** Maschendrahtzaun wäre Moiré: stattdessen Stabgitter. */
export function fence(k: Kit, a: P3, b: P3, h: number, tint: Tint = '#5a5d58'): void {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const at = (t: number, y: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
  for (const y of [h * 0.12, h * 0.9]) k.tube('steel', [at(0, y), at(1, y)], 0.022, 5, tint);
  const n = Math.max(1, Math.round(len / 0.16));
  for (let i = 0; i <= n; i++) {
    const post = i % 15 === 0;
    k.tube('steel', [at(i / n, 0), at(i / n, post ? h + 0.08 : h)], post ? 0.034 : 0.009, post ? 6 : 3, tint, { cap: post });
  }
}

// --- Pflanzen ---------------------------------------------------------------------------------------------

/** Fächerpalme (schlank, 12 bis 19 m) oder gedrungene Fiederpalme (5 bis 8 m). */
export function palm(k: Kit, x: number, y: number, z: number, h: number, kind: 'fan' | 'feather', seed: number): void {
  if (k.zu(x, z, 3, y + h)) return;
  const r = rng(seed * 7919 + 13);
  const lean = (r() - 0.5) * h * (kind === 'fan' ? 0.1 : 0.16), la = r() * 6.283, curve = (r() - 0.5) * h * 0.05;
  const n = 9;
  const pts: P3[] = [];
  const rad: number[] = [];
  const r0 = kind === 'fan' ? 0.2 + h * 0.008 : 0.3;
  for (let i = 0; i <= n; i++) {
    const t = i / n, off = lean * t * t + curve * Math.sin(Math.PI * t);
    pts.push([x + Math.cos(la) * off, y + h * t, z + Math.sin(la) * off]);
    rad.push(kind === 'fan' ? r0 * (1 - 0.42 * t) + 0.16 * Math.exp(-t * 16) : r0 * (1 - 0.12 * t) + 0.1 * Math.exp(-t * 9) + (t > 0.86 ? 0.09 : 0));
  }
  k.tube('bark', pts, rad, 10, kind === 'fan' ? '#b9b0a2' : '#a59a88');
  const top = pts[n] as P3;
  const GA = 2.39996;
  if (kind === 'fan') {
    const live = 40 + Math.floor(r() * 10), dead = 12 + Math.floor(r() * 12);
    for (let i = 0; i < live + dead; i++) {
      const isDead = i >= live;
      const az = i * GA + r() * 0.5;
      const pet = isDead ? 0 : 0.35 + r() * 0.35;
      const el = isDead ? -1.05 - r() * 0.45 : 1.35 - Math.pow(i / live, 0.8) * 1.9 + (r() - 0.5) * 0.3;
      const len = (isDead ? 1.35 : 1.6) * (0.85 + r() * 0.3);
      const d: P3 = [Math.cos(az) * Math.cos(el) * len, Math.sin(el) * len, Math.sin(az) * Math.cos(el) * len];
      const twist = (r() - 0.5) * 0.9;
      const s: P3 = [-Math.sin(az) * 1.62 * Math.cos(twist), 1.62 * Math.sin(twist), Math.cos(az) * 1.62 * Math.cos(twist)];
      const base: P3 = [top[0] + d[0] * pet, top[1] + d[1] * pet - (isDead ? 0.15 + r() * 0.8 : 0.05 + pet * 0.12), top[2] + d[2] * pet];
      if (pet > 0) k.tube('bark', [top, base], 0.018, 3, '#7d7f4a', { cap: false, shadow: false });
      const g = 0.78 + r() * 0.4;
      const leafy: LeafName = isDead || r() < 0.06 ? 'fanDry' : 'fan';
      k.leaf(base, d, s, leafy, [g, g, g * 0.95], [d[0] / len * 0.8, 0.55 + d[1] / len * 0.5, d[2] / len * 0.8], isDead ? 0.05 : 0.2, 2, 0.07);
    }
  } else {
    const live = 24 + Math.floor(r() * 6);
    for (let i = 0; i < live + 5; i++) {
      const isDead = i >= live;
      const az = i * GA + r() * 0.4;
      const el = isDead ? -0.75 : 1.25 - Math.pow(i / live, 0.9) * 1.3 + (r() - 0.5) * 0.2;
      const len = 2.7 * (0.85 + r() * 0.35);
      const d: P3 = [Math.cos(az) * Math.cos(el) * len, Math.sin(el) * len, Math.sin(az) * Math.cos(el) * len];
      const s: P3 = [-Math.sin(az) * 1.05, 0, Math.cos(az) * 1.05];
      const g = isDead ? 1.1 : 0.75 + r() * 0.4;
      k.leaf([top[0], top[1] - 0.05, top[2]], d, s, 'feather', isDead ? [1.5, 1.1, 0.75] : [g, g, g * 0.9], [d[0] / len * 0.7, 0.75, d[2] / len * 0.7], 0.42, 5, 0.06);
    }
  }
}

/** Ferne Palme: dünner Stamm, gekreuzte Kronenkarten. */
export function farPalm(k: Kit, x: number, y: number, z: number, h: number, seed: number): void {
  k.requisit(() => farPalmBau(k, x, y, z, h, seed));
}

function farPalmBau(k: Kit, x: number, y: number, z: number, h: number, seed: number): void {
  if (k.zu(x, z, 3, y + h)) return;
  const r = rng(seed * 31 + 5);
  const l = (r() - 0.5) * h * 0.1;
  k.tube('wire', [[x, y, z], [x + l * 0.4, y + h * 0.6, z], [x + l, y + h, z]], [0.24, 0.17, 0.14], 5, '#6f604c', { cap: false, shadow: false });
  const s = 3.4 + r() * 0.9;
  const uv = artUv('leaf', 'crown');
  for (const a of [r() * 3, r() * 3 + 1.57]) {
    const c = (Math.cos(a) * s) / 2, d = (Math.sin(a) * s) / 2, yy = y + h - s * 0.55;
    const up: P3 = [0, 1, 0];
    k.art('leaf', [[x + l - c, yy, z - d], [x + l + c, yy, z + d], [x + l + c, yy + s, z + d], [x + l - c, yy + s, z - d]], uv, [0.8, 0.8, 0.75], [up, up, up, up]);
  }
}

/** Büschel in einer Fuge: gekreuzte Karten. */
export function tuft(k: Kit, x: number, y: number, z: number, s: number, seed: number, name: LeafName = 'grass'): void {
  const r = rng(seed * 101 + 3);
  const uv = artUv('leaf', name);
  const a0 = r() * 3.14, up: P3 = [0, 1, 0];
  const g = 0.8 + r() * 0.35;
  for (const a of [a0, a0 + 1.05, a0 + 2.1]) {
    const c = Math.cos(a) * s * 0.5, d = Math.sin(a) * s * 0.5, h = s * (0.8 + r() * 0.3), tx = (r() - 0.5) * s * 0.3, tz = (r() - 0.5) * s * 0.3;
    k.art(leafMat(name), [[x - c, y - 0.01, z - d], [x + c, y - 0.01, z + d], [x + c + tx, y + h, z + d + tz], [x - c + tx, y + h, z - d + tz]], uv, name === 'grass' ? [g * 1.02, g * 0.95, g * 0.68] : [g, g, g * 0.95], [up, up, up, up]);
  }
}

/** Gestutzte Hecke: dunkler Kern, Laubkarten auf allen Seiten. */
export function hedge(k: Kit, f: Frame, a0: number, a1: number, h: number, d0: number, d1: number, seed: number): void {
  k.box('dark', f, a0 + 0.1, a1 - 0.1, 0, h - 0.12, d0 + 0.1, d1 - 0.1, '#1b2110', 'u');
  const r = rng(seed);
  const uv = artUv('leaf', 'hedge');
  const nTop: P3 = [f.n[0] * 0.2, 0.97, f.n[2] * 0.2];
  const card = (p: P3, u: P3, v: P3, s: number, nn: P3): void => {
    const j = (): number => (r() - 0.5) * 0.12;
    const g = 0.75 + r() * 0.5;
    const q = (a: number, b: number): P3 => [p[0] + u[0] * a * s + v[0] * b * s + j(), p[1] + u[1] * a * s + v[1] * b * s + j(), p[2] + u[2] * a * s + v[2] * b * s + j()];
    k.art('leaf', [q(-0.5, -0.5), q(0.5, -0.5), q(0.5, 0.5), q(-0.5, 0.5)], uv, [g, g, g * 0.9], [nn, nn, nn, nn]);
  };
  const up: P3 = [0, 1, 0];
  for (let a = a0 + 0.3; a < a1; a += 0.42) {
    for (let y = 0.25; y < h; y += 0.42) card(f.p(a, y, d1 - 0.05), f.u, up, 0.72, [f.n[0] * 0.85, 0.5, f.n[2] * 0.85]);
    for (let d = d0 + 0.25; d < d1; d += 0.42) card(f.p(a, h - 0.05, d), f.u, [-f.n[0], 0.15, -f.n[2]], 0.75, nTop);
  }
  for (let y = 0.25; y < h; y += 0.42) for (let d = d0 + 0.25; d < d1; d += 0.42) {
    card(f.p(a0 + 0.05, y, d), f.n, up, 0.72, [-f.u[0] * 0.85, 0.5, -f.u[2] * 0.85]);
    card(f.p(a1 - 0.05, y, d), [-f.n[0], 0, -f.n[2]], up, 0.72, [f.u[0] * 0.85, 0.5, f.u[2] * 0.85]);
  }
}

export function planter(k: Kit, x: number, y: number, z: number, s: number, seed: number, plant: LeafName = 'weed'): void {
  k.tube('concRaw', [[x, y, z], [x, y + s * 0.75, z], [x, y + s * 0.8, z]], [s * 0.36, s * 0.5, s * 0.54], 12, '#d9b08a');
  for (let i = 0; i < 4; i++) tuft(k, x + (i % 2 ? 0.12 : -0.1) * s, y + s * 0.72, z + (i > 1 ? 0.1 : -0.12) * s, s * 1.1, seed + i, plant);
}

export function trashCan(k: Kit, x: number, y: number, z: number, tint: Tint = '#3f5a52'): void {
  k.tube('steel', [[x, y, z], [x, y + 0.86, z]], [0.27, 0.31], 14, tint);
  k.tube('steel', [[x, y + 0.86, z], [x, y + 0.92, z], [x, y + 1.02, z]], [0.34, 0.33, 0.14], 14, scale(tint, 0.75));
}

export function crate(k: Kit, x: number, y: number, z: number, s: number, yaw: number, tint: Tint = '#c49a63'): void {
  k.block('planks', x, y, z, s, s * 0.62, s * 0.7, tint, yaw);
}

/** Müllcontainer */
export function dumpster(k: Kit, x: number, y: number, z: number, yaw: number, tint: Tint = '#3d6657'): void {
  const a = (yaw * Math.PI) / 180;
  const f = new Frame([x, y, z], [Math.sin(a), 0, Math.cos(a)]);
  k.box('corr', f, -0.95, 0.95, 0.14, 1.2, -0.55, 0.55, tint, 'u');
  k.box('steel', f, -1.0, 1.0, 1.14, 1.24, -0.6, 0.6, scale(tint, 0.7));
  k.box('dark', f, -0.96, 0.96, 1.24, 1.3, -0.57, 0.5, '#26272a');
  for (const s of [-0.8, 0.8]) k.box('steel', f, s - 0.06, s + 0.06, 0, 0.14, -0.4, 0.4, '#22211f');
  k.decal(f, 0.1, 0.35, 1.1, 't4', '#ffffff', undefined, 0.565);
}

export const EASTWARD = new Frame([0, 0, 0], EAST);
