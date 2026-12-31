/**
 * src/look/ortBauBali.ts: Bausteine für Ubud und Uluwatu: Wege mit organischem Rand, geflutete Terrassen, Hängebrücke, Bambus,
 * begrünte Mauern, Häuser mit offenen Fronten, Kleinkram. Gleiche Regeln wie ortBau.ts: keine Kollision, Aufrufer hält Spuren frei.
 */

import { artUv, type LeafName } from './art';
import { Frame, rgb, scale, type Kit, type P3, type Tint } from './kit';
import { rng } from './noise';
import { surfboard, shopfront, type Quarter, type ShopSpec } from './ortBau';
import { baliQuad } from './ortKunstBali';
import { facade, tuft, type Bay } from './parts';
import type { LookId } from './surfaces';
import { at, longboat } from './tropenBau';
import { bananaPlant, bougainvillea, boulder, clump, fernBush, jungleWall } from './tropenFlora';
import { fall } from './wasser';

// --- Wege -------------------------------------------------------------------------------------------------------------------------

export type XZ = readonly [number, number];
export interface Lane {
  readonly pts: readonly XZ[];
  /** Halbe Breite. */
  readonly half: number;
}

/** Linienzug mit runden Ecken (Radius r), wahlweise geschlossen. */
export function rund(way: readonly XZ[], r: number, half: number, closed = true): Lane {
  const n = way.length, out: XZ[] = [];
  for (let i = 0; i < n; i++) {
    const b = way[i]!;
    if (!closed && (i === 0 || i === n - 1)) {
      out.push(b);
      continue;
    }
    const a = way[(i + n - 1) % n]!, c = way[(i + 1) % n]!;
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const ua: XZ = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], uc: XZ = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc];
    const m: XZ = [b[0] + (ua[0] + uc[0]) * r, b[1] + (ua[1] + uc[1]) * r];
    for (let j = 0; j <= 8; j++) {
      const t = (j / 8) * Math.PI * 0.5;
      out.push([m[0] - uc[0] * r * Math.cos(t) - ua[0] * r * Math.sin(t), m[1] - uc[1] * r * Math.cos(t) - ua[1] * r * Math.sin(t)]);
    }
  }
  if (closed) out.push(out[0]!);
  return { pts: out, half };
}

export const strecke = (x0: number, z0: number, x1: number, z1: number, half: number): Lane => ({ pts: [[x0, z0], [x1, z1]], half });

export type Field = (x: number, z: number) => number;
/** Abstand zum Rand aller Wege in m: negativ auf dem Weg. */
export function laneField(lanes: readonly Lane[]): Field {
  const segs = lanes.flatMap((l) => l.pts.slice(1).map((b, i) => [...l.pts[i]!, ...b, l.half] as const));
  return (x, z) => {
    let m = 1e9;
    for (const [ax, az, bx, bz, h] of segs) {
      // Weiter weg als der nächste bisher: gleich weiter
      if (Math.max(Math.min(ax, bx) - x, x - Math.max(ax, bx), Math.min(az, bz) - z, z - Math.max(az, bz)) - h >= m) continue;
      const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t) - h);
    }
    return m;
  };
}
export const wob = (x: number, z: number, a = 0.5): number => a * (Math.sin(x * 0.53 + z * 0.31) + 0.7 * Math.sin(z * 0.79 - x * 0.27 + 1.3) + 0.4 * Math.sin((x + z) * 1.7));
export type Rect4 = readonly [x0: number, z0: number, x1: number, z1: number];
export const inRect = ([x0, z0, x1, z1]: Rect4): Field => (x, z) => Math.min(x - x0, x1 - x, z - z0, z1 - z);

/** Belag überall dort, wo f > 0 ist, mit glattem Rand. edge bekommt jedes Randstück (Innenseite links). */
export function carpet(k: Kit, mat: LookId, [x0, z0, x1, z1]: Rect4, y: number, f: Field, o: { res?: number; tint?: Tint; /** Sand läuft am Rand weich aus, außer dort, wo ihn Holz bedeckt. */ saum?: boolean; edge?: (a: P3, b: P3) => void } = {}): void {
  const nx = Math.max(1, Math.ceil((x1 - x0) / (o.res ?? 1))), nz = Math.max(1, Math.ceil((z1 - z0) / (o.res ?? 1)));
  const X = (i: number): number => x0 + ((x1 - x0) * i) / nx, Z = (j: number): number => z0 + ((z1 - z0) * j) / nz;
  const v: number[][] = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j) => f(X(i), Z(j))));
  const tri = (c: readonly (readonly [number, number, number])[]): void => {
    if (c.every((p) => p[2] <= 0)) return;
    const out: P3[] = [], cut: P3[] = [];
    c.forEach((p, i) => {
      const q = c[(i + 1) % 3]!;
      if (p[2] > 0) out.push([p[0], y, p[1]]);
      if (p[2] > 0 !== q[2] > 0) {
        const t = p[2] / (p[2] - q[2]), e: P3 = [p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t];
        out.push(e);
        cut.push(e);
      }
    });
    k.poly(mat, out, out.map((p): [number, number] => [p[0], -p[2]]), o.tint ?? '#ffffff', { normal: [0, 1, 0], shadow: false });
    if (cut.length === 2 && o.edge) o.edge(cut[0]!, cut[1]!);
    if (cut.length === 2 && mat === 'sand' && o.saum !== false) {
      // Verwehter Saum, einen guten Meter breit
      const t = rgb(o.tint ?? '#ffffff'), aus: Tint = [t[0] * 0.02, t[1] * 0.02, t[2] * 0.02], [p, q] = cut as [P3, P3], raus = (c: P3): P3 => { const n = steigung(f, c[0], c[2]); return [c[0] - n[0] * 1.3, y + 0.002, c[2] - n[1] * 1.3]; };
      const innen = inRect([x0, z0, x1, z1]), am = (c: P3): Tint => { const g = Math.max(0.02, Math.min(1, innen(c[0], c[2]) / 2.5)); return [t[0] * g, t[1] * g, t[2] * g]; }; // am Rand des Belags läuft auch der Saum aus
      const v: P3[] = [[p[0], y + 0.002, p[2]], [q[0], y + 0.002, q[2]], raus(q), raus(p)], c = [am(p), am(q), aus, aus];
      if ((q[0] - p[0]) * (v[2]![2] - q[2]) - (q[2] - p[2]) * (v[2]![0] - q[0]) > 0) { v.reverse(); c.reverse(); }
      k.poly('sandsaum', v, v.map((e): [number, number] => [e[0], -e[2]]), o.tint ?? '#ffffff', { normal: [0, 1, 0], tints: c, shadow: false });
    }
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = [X(i), Z(j + 1), v[i]![j + 1]!] as const, b = [X(i + 1), Z(j + 1), v[i + 1]![j + 1]!] as const, c = [X(i + 1), Z(j), v[i + 1]![j]!] as const, d = [X(i), Z(j), v[i]![j]!] as const;
    tri([a, b, c]);
    tri([a, c, d]);
  }
}

/** Wiese neben dem Weg: Gras mit ausgefranstem Rand, davor ein Saum aus festgetretener Erde, Halme an der Kante. */
export function wiese(k: Kit, r: Rect4, y: number, f: Field, seed: number, o: { tufts?: number; tint?: Tint; res?: number } = {}): void {
  const q = rng(seed * 71 + 3), g: Field = (x, z) => f(x, z) + wob(x, z, 0.32);
  carpet(k, 'dirt', r, y + 0.005, (x, z) => g(x, z) + 0.45, { res: o.res ?? 1.3, tint: '#b09a78' });
  carpet(k, 'grass', r, y + 0.011, g, {
    res: o.res ?? 1.3, tint: o.tint ?? '#ffffff',
    edge: (a, b) => {
      if (q() < (o.tufts ?? 0.55)) tuft(k, (a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2, 0.2 + q() * 0.22, Math.floor(q() * 900), 'grassGreen');
    },
  });
}

/**
 * Wegleuchten im Grünstreifen: ein Pfahl aus Lavastein mit Holzdach, alle paar Meter eine, immer neben dem Weg. Tags milchiges Glas, nachts
 * brennt sie und legt einen warmen Kreis auf Weg und Gras (gebacken, kostet im Spiel nichts).
 */
export function wegleuchten(k: Kit, [x0, z0, x1, z1]: Rect4, y: number, f: Field, o: { abstand?: number; kraft?: number; farbe?: Tint; frei?: (x: number, z: number) => boolean } = {}): void {
  const A = o.abstand ?? 11, steht: XZ[] = [];
  for (let x = x0 + 1; x < x1 - 0.8; x += 0.8) for (let z = z0 + 1; z < z1 - 0.8; z += 0.8) {
    const g = f(x, z);
    if (g < 0.75 || g > 1.5 || o.frei?.(x, z) === false || steht.some((q) => Math.hypot(q[0] - x, q[1] - z) < A) || k.belegt.some((b) => Math.abs(b[1] - y) < 2 && Math.hypot(b[0] - x, b[2] - z) < b[3]) || k.nahLinie(x, y, z, 1.7)) continue;
    steht.push([x, z]);
    const w = x * 13 + z * 7;
    k.block('lavaStone', x, y - 0.05, z, 0.26, 0.5, 0.26, '#8f867a', w); k.block('teak', x, y + 0.45, z, 0.3, 0.04, 0.3, '#5f4630', w);
    k.block(k.nacht ? 'glow' : 'lack', x, y + 0.49, z, 0.18, 0.22, 0.18, k.nacht ? '#ffc680' : '#e6d6b4', w); k.block('teak', x, y + 0.71, z, 0.36, 0.05, 0.36, '#4d3826', w);
    if (k.nacht) { k.halo([x, y + 0.6, z], 1.1, '#ffb868', 0.3); k.lamp([x, y + 1.7, z], o.farbe ?? '#ffb060', o.kraft ?? 46, 9); }
  }
}

/** Steigung eines Felds, normiert: zeigt nach innen (f wächst). */
const steigung = (f: Field, x: number, z: number): XZ => {
  const e = 0.12, a = f(x + e, z) - f(x - e, z), b = f(x, z + e) - f(x, z - e), l = Math.hypot(a, b) || 1;
  return [a / l, b / l];
};
/** Querschnitt des Erddamms von außen nach innen: Abstand nach außen in m, Höhe als Anteil. */
const DAMM = [[0.62, -0.03], [0.42, 0.55], [0.14, 0.98], [-0.14, 0.9], [-0.36, 0.2]] as const;

/** Überflutete Reisterrasse auf ebenem Grund: Wasser, Halme, geschwungener Erddamm mit weichem Rücken. */
export function terrasse(k: Kit, r: Rect4, y: number, f: Field, seed: number, o: { ripe?: boolean; spacing?: number; h?: number; bank?: number } = {}): void {
  const q = rng(seed * 97 + 5), ins = inRect(r), g: Field = (x, z) => Math.min(ins(x, z) - 0.65, f(x, z) + wob(x, z, 0.35)), B = o.bank ?? 0.27, sp = o.spacing ?? 0.7;
  // Unter dichtem Reis wirkt das Wasser grün, unter reifem golden.
  carpet(k, 'paddy', r, y + 0.08, g, {
    res: 1.1, tint: o.ripe ? [2.6, 2.3, 0.9] : [1.0, 2.1, 0.8],
    edge: (a, b) => {
      if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.01) return;
      const na = steigung(g, a[0], a[2]), nb = steigung(g, b[0], b[2]), P = (p: P3, n: XZ, i: number): P3 => [p[0] - n[0] * DAMM[i]![0], y + DAMM[i]![1] * B * (1 + 0.16 * Math.sin(p[0] * 1.3 + p[2] * 1.9)), p[2] - n[1] * DAMM[i]![0]];
      const N = (n: XZ, i: number): P3 => { const s = [0.75, 0.6, 0.05, -0.35, -0.75][i]!; return [-n[0] * s, Math.sqrt(1 - s * s), -n[1] * s]; };
      const flip = (b[0] - a[0]) * na[1] - (b[2] - a[2]) * na[0] > 0;
      for (let i = 0; i < 4; i++) {
        const c = [P(a, na, i), P(b, nb, i), P(b, nb, i + 1), P(a, na, i + 1)], n = [N(na, i), N(nb, i), N(nb, i + 1), N(na, i + 1)], t = [a[0] + a[2], b[0] + b[2]] as const;
        const uv: [number, number][] = [[t[0], i * 0.25], [t[1], i * 0.25], [t[1], i * 0.25 + 0.25], [t[0], i * 0.25 + 0.25]];
        if (flip) { c.reverse(); n.reverse(); uv.reverse(); }
        k.poly(i === 3 ? 'dirt' : 'grass', c, uv, i === 3 ? '#6d5a40' : i === 0 ? '#c9b98c' : '#e2dcae', { normals: n, shadow: i === 1 });
      }
      if (q() < 0.5) tuft(k, a[0] - na[0] * 0.5, y, a[2] - na[1] * 0.5, 0.22 + q() * 0.2, Math.floor(q() * 900), 'grassGreen');
    },
  });
  const uv = artUv('leaf', o.ripe ? 'riceGold' : 'rice'), H = o.h ?? 0.62;
  // Stauden in Reihen, aber mal dicht und hoch, mal dünn: Wuchs in Flecken von zwei bis vier Metern. Unten im eigenen Schatten.
  for (let z = r[1] + 0.5; z < r[3] - 0.4; z += sp) for (let x = r[0] + 0.5; x < r[2] - 0.4; x += sp * 1.2) {
    const px = x + (q() - 0.5) * 0.34, pz = z + (q() - 0.5) * 0.3, fleck = 0.5 + 0.28 * Math.sin(px * 1.7 + seed + 1.3 * Math.sin(pz * 0.9)) + 0.22 * Math.sin(pz * 2.1 - px * 0.8 + seed * 2);
    if (g(px, pz) < 0.12 || q() > 0.55 + fleck * 0.7) continue;
    const l = (o.ripe ? 0.54 : 0.74) + q() * 0.22 + fleck * 0.2, gelb = 1 + (q() - 0.4) * 0.22, t = [l * gelb, l, l * 0.82] as const, u = [t[0] * 0.4, t[1] * 0.44, t[2] * 0.4] as const, dreh = q() * 3.14;
    for (let i = 0; i < 2; i++) {
      const s = H * (0.62 + q() * 0.3 + fleck * 0.42), w = sp * (0.5 + q() * 0.34), e = dreh + i * 1.35 + q() * 0.4, c = Math.cos(e) * w * 0.7, d = Math.sin(e) * w * 0.7, nx = (q() - 0.5) * 0.24, nz = (q() - 0.5) * 0.24, vor = i % 2 === 0;
      k.poly('leafT', [[px - c, y + 0.05, pz - d], [px + c, y + 0.05, pz + d], [px + c * 1.2 + nx, y + 0.08 + s, pz + d * 1.2 + nz], [px - c * 1.2 + nx, y + 0.08 + s, pz - d * 1.2 + nz]], [[uv[vor ? 0 : 2], uv[1]], [uv[vor ? 2 : 0], uv[1]], [uv[vor ? 2 : 0], uv[3]], [uv[vor ? 0 : 2], uv[3]]], t, { normals: [[0, 1, 0], [0, 1, 0], [nx, 1, nz], [nx, 1, nz]], tints: [u, u, t, t] });
    }
  }
}

/** Strauch: Laubkarten auf einer Halbkugel, wirkt von allen Seiten rund. */
export function strauch(k: Kit, x: number, y: number, z: number, s: number, seed: number, name: LeafName = 'broad', glieder = s > 2.6 ? 1 : 2, blau = 0.92): void {
  if (k.zu(x, z, 1, y + s)) return;
  const r = rng(seed * 173 + 9), n = 9;
  // Vier von zehn sind gescannte Büsche, Farne und Blattpflanzen: Sie werfen echte Schatten und haben Tiefe.
  if (name === 'broad' && s < 2.7 && !k.ungeteilt) {
    const v = rng(seed * 311 + Math.round(x * 13 + z * 7))(), g = 0.72 + v * 9 % 1 * 0.36, o = { dreh: v * 3600 % 360, farbe: [g * 0.94, g, g * 0.82] as const };
    if (v < 0.26) { k.fundus((['busch_a', 'busch_b', 'busch_c', 'busch_d'] as const)[seed & 3]!, [x, y - 0.12 * s, z], { ...o, mass: s * 0.72 }); return; }
    if (v < 0.36) { k.fundus(seed % 2 ? 'pachira_d' : 'pachira_a', [x, y - 0.04, z], { ...o, mass: s * (seed % 2 ? 0.85 : 1.1) }); return; }
    if (v < 0.46) { k.fundus(seed % 2 ? 'farn_b' : 'farn_c', [x, y - 0.03, z], { ...o, mass: s * 1.5 }); if (seed % 3 === 0) k.fundus('calathea_a', [x + 0.5 * s, y - 0.02, z + 0.3 * s], { ...o, mass: s * 1.4 }); return; }
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.5, e = 1.35 - (i / n) * 1.15, c = Math.cos(e), d: P3 = [Math.cos(a) * c, Math.sin(e), Math.sin(a) * c], w = s * (0.5 + r() * 0.2), g = 0.42 + r() * 0.4;
    k.leaf([x + d[0] * s * 0.16, y + s * 0.02, z + d[2] * s * 0.16], [d[0] * w * 1.1, d[1] * w * 1.15, d[2] * w * 1.1], [-Math.sin(a) * w, 0, Math.cos(a) * w], name, [g, g, g * blau], [d[0] * 0.6, 0.9, d[2] * 0.6], 0.35, glieder, 0.04);
  }
}

// --- Boden ------------------------------------------------------------------------------------------------------------------------------

/** Welkes Laub und Blüten flach auf dem Weg, am Rand dichter als in der Spur. */
export function laub(k: Kit, r: Rect4, y: number, f: Field, n: number, seed: number, tints: readonly Tint[] = ['#b9843a', '#8f6a34', '#c9a24a', '#7d7a3a']): void {
  const q = rng(seed * 61 + 7);
  for (let i = 0; i < n; i++) {
    const x = r[0] + (r[2] - r[0]) * q(), z = r[1] + (r[3] - r[1]) * q(), v = f(x, z);
    if (v > 0.2 || q() > Math.exp((v + 0.3) * 0.9)) continue;
    const a = q() * 6.283, l = 0.035 + q() * 0.05, w = l * (0.32 + q() * 0.2), c = Math.cos(a), d = Math.sin(a), P = (u: number, v2: number, h: number): P3 => [x + c * u - d * v2, y + 0.002 + h, z + d * u + c * v2];
    k.poly('paint', [P(-l, 0, 0), P(-l * 0.35, w, 0.008), P(l * 0.45, w * 0.75, 0.01), P(l, 0, 0.012), P(l * 0.45, -w * 0.75, 0.006), P(-l * 0.35, -w, 0.004)], [[0, 0], [l, w], [l, w], [l * 2, 0], [l, -w], [l, -w]], scale(tints[Math.floor(q() * tints.length)]!, 0.7 + q() * 0.5), { normal: [0, 1, 0], shadow: false });
  }
}

/** Pfütze nach dem Regen: flacher Spiegel mit unregelmäßigem Rand, darum ein dunkler feuchter Hof. */
export function pfuetze(k: Kit, x: number, z: number, y: number, r: number, seed: number, stretch = 1.6): void {
  hauch(k, x, y + 0.004, z, r * 2.4 * stretch, r * 2.3, 0, '#4c463a', seed);
  const f: Field = (a, b) => r - Math.hypot((a - x) / stretch, b - z) + wob(a * 3.1 + seed, b * 3.1 - seed, r * 0.3);
  carpet(k, 'paddy', [x - r * 2 * stretch, z - r * 2, x + r * 2 * stretch, z + r * 2], y + 0.013, f, { res: Math.max(0.07, r * 0.2), tint: [1.6, 1.6, 1.6] });
}

/** Weich auslaufender, zerfranster Fleck am Boden (Flugsand, Nässe), w × d m. */
export function hauch(k: Kit, x: number, y: number, z: number, w: number, d: number, yaw: number, tint: Tint, seed: number): void {
  const a = (yaw * Math.PI) / 180, c = Math.cos(a) / 2, s = Math.sin(a) / 2, n = 12, q = rng(seed * 61 + 5);
  const rand = Array.from({ length: n }, (_, i): P3 => { const t = (i / n) * Math.PI * 2, r = 0.75 + q() * 0.45, u = Math.cos(t) * r * w, v = -Math.sin(t) * r * d; return [x + u * c + v * s, y, z - u * s + v * c]; });
  for (let i = 0; i < n; i++) k.poly('coat', [[x, y, z], rand[i]!, rand[(i + 1) % n]!], [[0.055, 0.055], [0, 0.055], [0, 0.055]], tint, { normal: [0, 1, 0], shadow: false });
}

/** Moos und Gräser in den Fugen des Betons (Raster 4 × 3 m wie concFloor). */
export function fugenmoos(k: Kit, r: Rect4, y: number, f: Field, dens: number, seed: number): void {
  const q = rng(seed * 47 + 3);
  const strich = (x0: number, z0: number, dx: number, dz: number, l: number): void => {
    for (let s = 0; s < l; ) {
      const e = 0.05 + q() * 0.17, w = 0.004 + q() * 0.009, v = f(x0 + dx * s, z0 + dz * s);
      if (v < 0.2 && q() < dens * Math.exp((v + 0.4) * 0.35)) {
        const a: P3 = [x0 + dx * s, y + 0.006, z0 + dz * s], b: P3 = [a[0] + dx * e, a[1], a[2] + dz * e], m: P3 = [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2], n = [dz * w, dx * w] as const;
        k.poly('grass', [a, [m[0] + n[0], a[1], m[2] + n[1]], b, [m[0] - n[0], a[1], m[2] - n[1]]].reverse() as P3[], [[0, 0], [e / 2, w], [e, 0], [e / 2, -w]], '#cfd3a0', { normal: [0, 1, 0], shadow: false });
        k.poly('grass', [a, [m[0] + n[0], a[1], m[2] + n[1]], b, [m[0] - n[0], a[1], m[2] - n[1]]], [[0, 0], [e / 2, w], [e, 0], [e / 2, -w]], '#cfd3a0', { normal: [0, 1, 0], shadow: false });
        if (v > -0.4 && q() < 0.5) tuft(k, m[0], y, m[2], 0.1 + q() * 0.14, Math.floor(q() * 900), 'grassGreen');
      }
      s += e * (0.75 + q() * 0.5);
    }
  };
  for (let x = Math.ceil(r[0] / 4) * 4; x <= r[2]; x += 4) strich(x, r[1], 0, 1, r[3] - r[1]);
  for (let z = Math.ceil(r[1] / 3) * 3; z <= r[3]; z += 3) strich(r[0], z, 1, 0, r[2] - r[0]);
}

/** Büsche und Farne verstreut, wo f größer als min ist. */
export function streu(k: Kit, r: Rect4, y: number, f: Field, n: number, seed: number, o: { min?: number; tall?: number; s?: number; flowers?: number } = {}): void {
  const q = rng(seed * 131 + 11), S = o.s ?? 1;
  for (let i = 0, t = 0; i < n && t < n * 12; t++) {
    const x = r[0] + (r[2] - r[0]) * q(), z = r[1] + (r[3] - r[1]) * q(), v = f(x, z);
    if (v < (o.min ?? 0.9)) continue;
    i++;
    const e = q();
    if (v > 2 && e < (o.tall ?? 0.1)) bananaPlant(k, x, y, z, (2.8 + q() * 1.4) * S, seed * 40 + i, 2);
    else if (e < 0.55) fernBush(k, x, y, z, (0.5 + q() * 0.5) * S, seed * 50 + i);
    else strauch(k, x, y, z, (0.8 + q() * 0.8) * S, seed * 60 + i, e > 1 - (o.flowers ?? 0.08) ? 'bougain' : 'broad');
  }
}

// --- Grün ---------------------------------------------------------------------------------------------------------------------------

/** Bewachsene Mauer: Farne am Fuß, in den Fugen und über die Krone hängend. n = Außenseite. */
export function mauergruen(k: Kit, f: Frame, w: number, h: number, seed: number, dens = 1, o: { top?: boolean; foot?: boolean; blossom?: boolean } = {}): void {
  const r = rng(seed * 83 + 7), out = (a: number, y: number, s: number, name: LeafName, drop: number): void => {
    const g = 0.72 + r() * 0.45, e = (r() - 0.5) * 0.9, p = f.p(a, y, 0.02);
    const d: P3 = [(f.n[0] * 0.75 + f.u[0] * e) * s, (0.55 - drop) * s, (f.n[2] * 0.75 + f.u[2] * e) * s];
    k.leaf(p, d, [f.u[0] * s * 0.42 - f.n[0] * e * s * 0.42, 0, f.u[2] * s * 0.42 - f.n[2] * e * s * 0.42], name, [g, g, g * 0.92], [f.n[0] * 0.4, 0.9, f.n[2] * 0.4], 0.55, 3, 0.03);
  };
  for (let i = 0; i < w * h * 0.9 * dens; i++) {
    const a = r() * w, y = h * (0.15 + r() * 0.8), c = 2 + Math.floor(r() * 3);
    for (let j = 0; j < c; j++) out(a + (r() - 0.5) * 0.2, y, 0.3 + r() * 0.32, 'fern', 0.3 + r() * 0.5);
  }
  if (o.top !== false) for (let a = r(); a < w; a += (0.35 + r() * 0.8) / dens) out(a, h - 0.02, 0.45 + r() * 0.5, r() < 0.75 ? 'fern' : 'broad', 0.75 + r() * 0.5);
  if (o.foot !== false) for (let a = r(); a < w; a += (0.7 + r() * 1.3) / dens) {
    const p = f.p(a, 0, 0.18 + r() * 0.25);
    if (r() < 0.6) fernBush(k, p[0], p[1], p[2], 0.4 + r() * 0.4, seed * 20 + Math.floor(a * 9));
    else strauch(k, p[0], p[1], p[2], 0.6 + r() * 0.6, seed * 21 + Math.floor(a * 9));
  }
  if (o.blossom) bougainvillea(k, f.p(w * 0.15, h, 0.1), f.p(w * 0.85, h, 0.1), Math.min(1.3, h * 0.6), seed);
}

/** Bambusgruppe: Halme lehnen nach außen, oben hängen Fiederzweige. */
export function bambus(k: Kit, x: number, y: number, z: number, n: number, h: number, seed: number): void {
  if (k.zu(x, z, 3, y + h)) return;
  const r = rng(seed * 337 + 21);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 0.9, H = h * (0.7 + r() * 0.35), l = H * (0.1 + r() * 0.24), g = 0.75 + r() * 0.4;
    const P = (t: number): P3 => [x + Math.cos(a) * (d + l * t * t), y - 0.1 + H * (t - 0.1 * t * t * t), z + Math.sin(a) * (d + l * t * t)];
    k.tube('bambooPole', [P(0), P(0.35), P(0.65), P(0.85), P(1)], [0.055, 0.05, 0.038, 0.024, 0.01], 5, r() < 0.7 ? [0.36 * g, 0.42 * g, 0.12 * g] : [0.62 * g, 0.5 * g, 0.2 * g], { cap: false });
    for (let j = 0; j < 8; j++) {
      const t = 0.36 + (j / 8) * 0.62, p = P(t), b = j * 2.4 + a, s = 0.9 + r() * 0.8, u = 0.45 + r() * 0.4, c = 0.7 + r() * 0.5;
      k.leaf(p, [Math.cos(b) * s, u * s * 0.6, Math.sin(b) * s], [-Math.sin(b) * 0.55, 0.12, Math.cos(b) * 0.55], 'coco', [c, c * 1.04, c * 0.8], [Math.cos(b) * 0.4, 0.8, Math.sin(b) * 0.4], 0.75, 2, 0.03);
    }
  }
}

/** Fels mit Moos und Farnen. */
export function moosfels(k: Kit, x: number, y: number, z: number, s: number, seed: number, mat: 'lavaStone' | 'limestone' = 'lavaStone'): void {
  const r = rng(seed * 23 + 1);
  boulder(k, x, y, z, s, seed, mat);
  for (let i = 0; i < 3 + s * 2; i++) {
    const a = r() * 6.283;
    fernBush(k, x + Math.cos(a) * s * 0.95, y - 0.05, z + Math.sin(a) * s * 0.95, 0.35 + r() * 0.35 * Math.min(1.6, s), seed * 9 + i);
  }
}

/** Halbiertes Bambusrohr auf Gabeln als Bewässerungsrinne; am Ende läuft das Wasser in einem Strahl aus. */
export function rinne(k: Kit, pts: readonly P3[], ground: number, seed: number, strahl = 0.9): void {
  const r = rng(seed * 19 + 3);
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l;
    for (const [e0, y0, e1, y1] of [[-0.1, 0.06, -0.05, -0.05], [-0.05, -0.05, 0.05, -0.05], [0.05, -0.05, 0.1, 0.06]] as const) for (const s of [1, -1]) {
      const q: [P3, P3, P3, P3] = [[a[0] + nx * e0, a[1] + y0, a[2] + nz * e0], [b[0] + nx * e0, b[1] + y0, b[2] + nz * e0], [b[0] + nx * e1, b[1] + y1, b[2] + nz * e1], [a[0] + nx * e1, a[1] + y1, a[2] + nz * e1]];
      k.quad('bambooPole', s > 0 ? q : [q[1], q[0], q[3], q[2]], s > 0 ? '#c9b06a' : '#a58c4e');
    }
    k.quad('paddy', [[a[0] - nx * 0.07, a[1] + 0.01, a[2] - nz * 0.07], [a[0] + nx * 0.07, a[1] + 0.01, a[2] + nz * 0.07], [b[0] + nx * 0.07, b[1] + 0.01, b[2] + nz * 0.07], [b[0] - nx * 0.07, b[1] + 0.01, b[2] - nz * 0.07]].reverse() as unknown as [P3, P3, P3, P3], '#ffffff', [0, 0], { shadow: false });
    const n = Math.max(1, Math.round(l / 2.4));
    for (let j = 0; j <= n; j++) {
      const t = Math.min(0.97, Math.max(0.03, j / n)), x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t;
      if (y - ground < 0.15) continue;
      for (const e of [-1, 1]) k.tube('bambooPole', [[x + nx * e * 0.24, ground - 0.05, z + nz * e * 0.24], [x - nx * e * 0.1, y + 0.16 + r() * 0.08, z - nz * e * 0.1]], 0.026, 5, '#b99a5a');
    }
  }
  const a = pts[pts.length - 2]!, b = pts[pts.length - 1]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]), d: XZ = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
  if (strahl > 0) fall(k, [b[0] - d[1] * 0.07, b[1], b[2] + d[0] * 0.07], [b[0] + d[1] * 0.07, b[1], b[2] - d[0] * 0.07], strahl, d, 0.25, 1.1);
}

/**
 * Waldhang: Dschungelwand oben auf y, davor eine bewachsene Böschung bis foot hinunter, damit nichts in der Luft steht.
 * Der Linienzug läuft vom Betrachter aus wie bei jungleWall (hinten = links von der Laufrichtung in x/z).
 */
export function waldhang(k: Kit, path: readonly XZ[], y: number, h: number, foot: number, seed: number, palms = 0.6, steep = 0.7): void {
  jungleWall(k, path, y, h, seed, palms);
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: XZ = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], w = (y - foot) * steep;
    const p: [P3, P3, P3, P3] = [[a[0], y + 0.6, a[1]], [b[0], y + 0.6, b[1]], [b[0] + n[0] * w, foot, b[1] + n[1] * w], [a[0] + n[0] * w, foot, a[1] + n[1] * w]];
    k.quad('hillGreen', [p[3], p[2], p[1], p[0]], '#ffffff');
    k.quad('hillGreen', p, '#ffffff');
    for (let v = y - h * 0.5, j = 1; v > foot - h * 0.2; v -= h * 0.5, j++) {
      const o = (y - v) * steep;
      jungleWall(k, [[a[0] + n[0] * o, a[1] + n[1] * o], [b[0] + n[0] * o, b[1] + n[1] * o]], v, h * 0.62, seed * 3 + j + i * 7, 0);
    }
  }
}

// --- Hängebrücke -----------------------------------------------------------------------------------------------------------------------

/** Tragwerk einer Hängebrücke über x0..x1: Türme aus Stämmen außerhalb des Decks, Trag- und Hängeseile, Querbalken unter dem Belag. */
export function haengebruecke(k: Kit, s: { x0: number; x1: number; z0: number; z1: number; deck: number; under: number; tower: number; low: number; foot: number; gap: XZ; anchor: number; frei?: readonly XZ[] }): void {
  const { x0, x1, z0, z1, deck } = s, W: Tint = '#8a6a4a', R: Tint = '#b59a68', mid = (x0 + x1) / 2, rope = (x: number): number => s.low + (s.tower - s.low) * ((x - mid) / (mid - x0)) ** 2;
  const lash = (x: number, y: number, z: number, r: number, h = 0.3): void => {
    for (let i = 0; i < 4; i++) k.tube('cloth', [[x, y + i * h * 0.25, z], [x, y + i * h * 0.25 + h * 0.2, z]], r + 0.035, 8, scale(R, 0.8 + (i % 2) * 0.25), { cap: false });
  };
  for (const x of [x0, x1]) {
    const e = x === x0 ? -1 : 1;
    for (const z of [z0, z1]) {
      const o = z === z0 ? -1 : 1;
      // Turm: zwei Stämme zum Bock gestellt, Steinsockel
      k.block('mossWall', x, s.foot, z, 1.5, 0.75, 1.3, '#e8e2d4');
      k.tube('palmTrunk', [[x - 0.35, s.foot + 0.4, z], [x - 0.08, s.tower + 0.5, z]], [0.2, 0.15], 10, W);
      k.tube('palmTrunk', [[x + 0.35, s.foot + 0.4, z], [x + 0.08, s.tower + 0.45, z]], [0.2, 0.15], 10, scale(W, 0.9));
      for (const y of [s.foot + 2.2, s.foot + 4.6, s.tower - 0.35]) lash(x, y, z, 0.32 - (y - s.foot) * 0.018);
      // Abspannung zum Anker am Hang
      const an: P3 = [x + e * s.anchor, s.foot + 0.25, z + o * 0.4];
      k.tube('cloth', [[x, s.tower, z], [x + e * s.anchor * 0.45, (s.tower + s.foot) * 0.5 - 0.5, z + o * 0.18], an], 0.055, 6, R, { cap: false });
      k.block('mossWall', an[0], s.foot, an[2], 1.1, 0.55, 0.9, '#dcd6c6', 12);
    }
    // Querbaum mit Seilwicklung
    k.tube('palmTrunk', [[x, s.tower - 0.05, z0 - 0.7], [x, s.tower - 0.05, z1 + 0.7]], 0.15, 9, W);
    k.tube('bambooPole', [[x, s.tower - 1.0, z0 - 0.3], [x, s.tower - 1.0, z1 + 0.3]], 0.07, 7, '#b99a5a');
  }
  const n = 44;
  for (const z of [z0, z1]) {
    k.tube('cloth', Array.from({ length: n + 1 }, (_, i): P3 => { const x = x0 + ((x1 - x0) * i) / n; return [x, rope(x), z]; }), 0.075, 7, R, { cap: false });
    k.tube('cloth', Array.from({ length: n + 1 }, (_, i): P3 => { const x = x0 + ((x1 - x0) * i) / n; return [x, rope(x) + 0.12 + 0.05 * Math.sin(i * 1.7), z + 0.09]; }), 0.045, 6, scale(R, 0.82), { cap: false });
  }
  const r = rng(77);
  for (let x = x0 + 1.4; x < x1 - 1; x += 1.9) {
    if (x > s.gap[0] - 0.2 && x < s.gap[1] + 0.2) continue;
    // Querbalken mit überstehenden Enden, daran die Hänger
    k.tube('palmTrunk', [[x, s.under - 0.12, z0 - 0.25 - r() * 0.2], [x, s.under - 0.12, z1 + 0.25 + r() * 0.2]], 0.105, 7, scale(W, 0.85 + r() * 0.3));
    // Über dem Flussweg bleiben die Hänger weg
    if (!s.frei?.some(([a, b]) => x > a && x < b)) for (const z of [z0, z1]) {
      k.tube('cloth', [[x, s.under - 0.1, z], [x + (r() - 0.5) * 0.1, (s.under + rope(x)) / 2, z], [x, rope(x), z]], 0.026, 5, R, { cap: false });
      k.tube('cloth', [[x, s.under - 0.24, z], [x, s.under + 0.02, z]], 0.13, 7, scale(R, 0.9), { cap: false });
      k.tube('cloth', [[x - 0.09, rope(x) - 0.02, z + 0.03], [x + 0.09, rope(x) + 0.02, z + 0.03]], 0.12, 7, scale(R, 0.75), { cap: false });
    }
  }
  // Längsbalken unter dem Belag
  for (const [a, b] of [[x0, s.gap[0]], [s.gap[1], x1]] as const) for (const z of [z0 + 2, (z0 + z1) / 2, z1 - 2]) k.tube('palmTrunk', [[a, s.under - 0.02, z], [b, s.under - 0.02, z]], 0.13, 8, '#7a5c40');
  void deck;
}

// --- Häuser ------------------------------------------------------------------------------------------------------------------------------

export type Front =
  | { readonly t: 'laden'; readonly w: number; readonly h: number; readonly s: ShopSpec }
  | { readonly t: 'wand'; readonly w: number; readonly bays?: readonly Bay[]; readonly mat?: LookId; readonly tint?: Tint; readonly put?: (f: Frame) => void };

/** Eine Hausseite aus Abschnitten von links nach rechts, H hoch, Steinsockel, Holzstützen an den Stößen. */
export function hausseite(k: Kit, f: Frame, H: number, parts: readonly Front[], s: { mat: LookId; tint: Tint; seed: number }): void {
  let a = 0;
  parts.forEach((p, i) => {
    const g = f.at(a, 0);
    if (p.t === 'laden') {
      shopfront(k, g, p.w, p.h, p.s);
      k.quad(s.mat, [g.p(0, p.h, 0), g.p(p.w, p.h, 0), g.p(p.w, H, 0), g.p(0, H, 0)], s.tint, [a, p.h]);
    } else {
      facade(k, g, p.w, H, { wall: p.mat ?? s.mat, tint: p.tint ?? s.tint, depth: 0.3, bays: p.bays ?? [], plinth: { h: 0.55, mat: 'mossWall', tint: '#e8e2d4' } }, s.seed + i);
      p.put?.(g);
    }
    if (i > 0) k.box('teak', g, -0.11, 0.11, 0, H, -0.05, 0.1, '#8a6442', 'b');
    a += p.w;
  });
  for (const e of [0, a]) k.box('teak', f, e - 0.14, e + 0.14, 0, H, -0.14, 0.14, '#7d5a3c', '');
  k.box('teak', f, -0.2, a + 0.2, H - 0.2, H, -0.1, 0.155, '#8a6442', 'b');
}

// --- Kleinkram --------------------------------------------------------------------------------------------------------------------------------

/** Flacher oder hoher Korb, gefüllt. */
export const korb: typeof korbBau = (...a) => a[0].requisit(() => korbBau(...a));
function korbBau(k: Kit, x: number, y: number, z: number, r: number, h: number, fill: Tint | null = null, seed = 1): void {
  k.tube('weave', [[x, y, z], [x, y + h * 0.5, z], [x, y + h, z], [x, y + h * 1.02, z]], [r * 0.72, r * 0.95, r, r * 1.05], 11, '#c9a468', { cap: false });
  k.tube('weave', [[x, y + h * 0.7, z], [x, y + h * 0.72, z]], [r * 0.9, r * 0.9], 11, '#8f7040', { cap: true });
  if (!fill) return;
  const q = rng(seed * 43 + 5);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, d = i === 0 ? 0 : r * (0.35 + 0.3 * (i % 2)), s = r * 0.27, p: P3 = [x + Math.cos(a) * d, y + h * (0.95 + (i === 0 ? 0.14 : 0)), z + Math.sin(a) * d];
    k.tube('paint', [[p[0], p[1] - s, p[2]], [p[0], p[1], p[2]], [p[0], p[1] + s * 0.7, p[2]], [p[0], p[1] + s, p[2]]], [s * 0.6, s, s * 0.7, s * 0.1], 6, scale(fill, 0.8 + q() * 0.4), { cap: false, shadow: false });
  }
}

/** Ente, unterwegs in Richtung yaw. */
export function ente(k: Kit, x: number, y: number, z: number, yaw: number, tint: Tint = '#efe6d2', s = 1): void {
  const f = at(x, y, z, yaw), p = (h: number, d: number): P3 => f.p(0, h * s, d * s);
  k.tube('paint', [p(0.2, -0.24), p(0.17, -0.16), p(0.16, 0), p(0.19, 0.12), p(0.24, 0.17)], [0.015 * s, 0.07 * s, 0.1 * s, 0.085 * s, 0.03 * s], 7, tint);
  k.tube('paint', [p(0.2, 0.12), p(0.33, 0.15), p(0.42, 0.16)], [0.05 * s, 0.032 * s, 0.03 * s], 6, tint, { cap: false });
  k.tube('paint', [p(0.36, 0.13), p(0.42, 0.16), p(0.47, 0.18)], [0.03 * s, 0.052 * s, 0.02 * s], 6, tint);
  k.tube('paint', [p(0.415, 0.19), p(0.405, 0.28)], [0.024 * s, 0.018 * s], 5, '#e0963a');
}

/** Staffelei mit Gemälde. */
export function staffelei(k: Kit, x: number, y: number, z: number, yaw: number, name: string, w = 0.72): void {
  const f = at(x, y, z, yaw), h = w * 1.33;
  for (const e of [-1, 1]) k.tube('teak', [f.p(e * 0.42, 0, 0.14), f.p(e * 0.1, 1.75, -0.12)], 0.022, 5, '#9a7450');
  k.tube('teak', [f.p(0, 0, -0.62), f.p(0, 1.7, -0.13)], 0.022, 5, '#8a6442');
  k.box('teak', f, -0.45, 0.45, 0.66, 0.7, 0, 0.1, '#9a7450', '');
  gemaelde(k, f.at(0, 0.7, 0.03), 0, 0, w, name, h, 0.12);
}

/** Gemälde an einer Wand oder angelehnt; lean kippt die Oberkante nach hinten. */
export function gemaelde(k: Kit, f: Frame, a: number, y: number, w: number, name: string, h = w * 1.33, lean = 0): void {
  const P = (u: number, v: number, d: number): P3 => f.p(a + u * w, y + v * h, 0.05 - lean * v * h + d);
  baliQuad(k, name, [P(-0.5, 0, 0), P(0.5, 0, 0), P(0.5, 1, 0), P(-0.5, 1, 0)]);
  k.quad('teak', [P(0.5, 0, -0.03), P(-0.5, 0, -0.03), P(-0.5, 1, -0.03), P(0.5, 1, -0.03)], '#6a4a2e');
  for (const [u0, v0, u1, v1] of [[-0.5, 1, 0.5, 1], [0.5, 0, 0.5, 1], [-0.5, 1, -0.5, 0]] as const) k.quad('teak', [P(u0, v0, 0), P(u1, v1, 0), P(u1, v1, -0.03), P(u0, v0, -0.03)], '#6a4a2e', [0, 0], { shadow: false });
}

/** Bambuszaun mit gekreuzten Latten, Höhe h. */
export function bambuszaun(k: Kit, a: P3, b: P3, h: number, seed = 1): void {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / 1.6)), r = rng(seed * 7 + 1), P = (t: number, y: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i <= n; i++) k.tube('bambooPole', [P(i / n, -0.05), P(i / n, h * (1.04 + r() * 0.08))], 0.045, 6, scale('#c4a468', 0.85 + r() * 0.3));
  for (const y of [h * 0.94, h * 0.2]) k.tube('bambooPole', [P(0, y), P(1, y)], 0.032, 6, '#b99a5a');
  for (let i = 0; i < n * 2; i++) {
    const t = i / (n * 2), u = (i + 1) / (n * 2);
    k.tube('bambooPole', [P(t, h * 0.2), P(u, h * 0.94)], 0.018, 5, '#c9ae70');
    k.tube('bambooPole', [P(u, h * 0.2), P(t, h * 0.94)], 0.018, 5, '#b99a5a');
  }
}

/** Vogelscheuche mit Hut und flatternden Bändern. */
export function scheuche(k: Kit, x: number, y: number, z: number, yaw: number, tint: Tint): void {
  const f = at(x, y, z, yaw);
  k.tube('bambooPole', [f.p(0, -0.1, 0), f.p(0.03, 1.9, 0)], 0.03, 5, '#b99a5a');
  k.tube('bambooPole', [f.p(-0.75, 1.42, 0), f.p(0.75, 1.36, 0)], 0.025, 5, '#b99a5a');
  for (const s of [1, -1]) k.poly('cloth', s > 0 ? [f.p(-0.34, 0.75, 0.03), f.p(0.36, 0.72, 0.03), f.p(0.62, 1.4, 0.03), f.p(-0.62, 1.44, 0.03)] : [f.p(0.36, 0.72, -0.03), f.p(-0.34, 0.75, -0.03), f.p(-0.62, 1.44, -0.03), f.p(0.62, 1.4, -0.03)], [[0, 0], [0.7, 0], [0.9, 0.7], [-0.2, 0.7]], tint);
  k.tube('weave', [f.p(0.03, 1.72, 0), f.p(0.03, 1.95, 0)], [0.38, 0.03], 10, '#c9a468');
  k.tube('cloth', [f.p(0.03, 1.5, 0), f.p(0.03, 1.62, 0), f.p(0.03, 1.74, 0)], [0.07, 0.11, 0.06], 7, '#d9c9a4');
}

/** Terrakottatopf mit Pflanze, drei Formen. */
export const topf: typeof topfBau = (...a) => a[0].requisit(() => topfBau(...a));
function topfBau(k: Kit, x: number, y: number, z: number, r: number, seed: number, plant: 'farn' | 'busch' | 'bluete' | 'banane' = 'busch'): void {
  seed = Math.abs(Math.round(seed));
  const c = ['#a5603c', '#8a8172', '#3f6f68', '#c98a5a'][seed % 4]!;
  k.tube('paint', seed % 3 ? [[x, y, z], [x, y + r * 1.5, z], [x, y + r * 1.75, z]] : [[x, y, z], [x, y + r * 0.8, z], [x, y + r * 1.4, z], [x, y + r * 1.7, z]], seed % 3 ? [r * 0.72, r, r * 1.08] : [r * 0.6, r * 1.1, r * 0.8, r * 0.95], 11, c, { cap: false });
  k.tube('dirt', [[x, y + r * 1.4, z], [x, y + r * 1.55, z]], r * 0.9, 9, '#8a7050');
  if (plant === 'farn') fernBush(k, x, y + r * 1.5, z, r * 2.6, seed);
  else if (plant === 'banane') bananaPlant(k, x, y + r * 1.5, z, r * 6, seed, 1);
  else clump(k, x, y + r * 1.4, z, r * 3, seed, plant === 'bluete' ? 'bougain' : 'broad');
}

/** Bretter im Ständer quer, für Verleih und Werkstatt. */
export function brettstapel(k: Kit, x: number, y: number, z: number, yaw: number, n: number, seed: number): void {
  const f = at(x, y, z, yaw), r = rng(seed * 13 + 1), c: Tint[] = ['#f0e8d6', '#e2b33a', '#2f8f94', '#d9623a', '#7fb3c8', '#c94a5a'];
  for (const a of [-0.7, 0.7]) {
    k.tube('teak', [f.p(a, 0, 0.32), f.p(a, 0.3 + n * 0.26, 0.32)], 0.04, 6, '#8a6442');
    k.tube('teak', [f.p(a, 0, -0.32), f.p(a, 0.3 + n * 0.26, -0.32)], 0.04, 6, '#8a6442');
    for (let i = 0; i < n; i++) k.tube('teak', [f.p(a, 0.26 + i * 0.26, -0.4), f.p(a, 0.26 + i * 0.26, 0.4)], 0.028, 5, '#9a7450');
  }
  for (let i = 0; i < n; i++) surfboard(k, f.p((r() - 0.5) * 0.2, 0.34 + i * 0.26, 0), 2.1 + r() * 0.7, c[Math.floor(r() * 6)]!, f.u, [f.n[0], 0, f.n[2]], c[Math.floor(r() * 6)]!);
}

/** Dach oder Kanten einer Rampe von hinten: Stützmauer mit Streben. */
export const quarter = (facing: Quarter['facing'], foot: number, r: number, y: number): Quarter => ({ facing, foot, r, y });

// --- Küste (Uluwatu) ----------------------------------------------------------------------------------------------------------------------

/** Säulenkaktus mit Armen. */
export const kaktus: typeof kaktusBau = (...a) => a[0].requisit(() => kaktusBau(...a));
function kaktusBau(k: Kit, x: number, y: number, z: number, h: number, seed: number): void {
  const r = rng(seed * 59 + 3), n = 2 + Math.floor(r() * 3), g = (): Tint => { const v = 0.8 + r() * 0.35; return [0.13 * v, 0.21 * v, 0.08 * v]; };
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = i ? 0.16 + r() * 0.2 : 0, H = h * (i ? 0.45 + r() * 0.4 : 1), q = 0.07 + h * 0.02, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
    k.tube('cloth', [[bx, y - 0.05, bz], [bx, y + H * 0.5, bz], [bx, y + H * 0.93, bz], [bx, y + H, bz]], [q * 0.85, q, q * 0.95, q * 0.3], 7, g());
    if (H > 1.2) {
      const b = r() * 6.283, c = Math.cos(b), s = Math.sin(b), m = y + H * (0.4 + r() * 0.2), l = q * 3;
      k.tube('cloth', [[bx, m, bz], [bx + c * l, m + 0.05, bz + s * l], [bx + c * l * 1.25, m + 0.25, bz + s * l * 1.25], [bx + c * l * 1.25, m + H * 0.32, bz + s * l * 1.25]], [q * 0.6, q * 0.7, q * 0.7, q * 0.25], 6, g());
    }
  }
}

/** Agave: Rosette aus fleischigen, spitzen Blättern. */
export const agave: typeof agaveBau = (...a) => a[0].requisit(() => agaveBau(...a));
function agaveBau(k: Kit, x: number, y: number, z: number, s: number, seed: number): void {
  const r = rng(seed * 37 + 5), n = 13;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, e = 1.25 - (i / n) * 0.95, l = s * (0.8 + r() * 0.3), w = s * 0.13, c = Math.cos(a), d = Math.sin(a), g = 0.8 + r() * 0.35, T: Tint = [0.17 * g, 0.25 * g, 0.16 * g];
    const P = (t: number, u: number, o: number): P3 => [x + c * Math.cos(e) * l * t - d * u, y + Math.sin(e) * l * t - 0.12 * t * t * l + o, z + d * Math.cos(e) * l * t + c * u];
    for (const [u0, u1] of [[-1, 0], [0, 1]] as const) {
      const q = [P(0, u0 * w * 0.7, u0 ? 0.03 * s : 0), P(0, u1 * w * 0.7, u1 ? 0.03 * s : 0), P(0.5, u1 * w, u1 ? 0.05 * s : 0), P(0.5, u0 * w, u0 ? 0.05 * s : 0)] as const, t = [q[3], q[2], P(1, 0, 0)] as const;
      const unter = (l: readonly P3[]): P3[] => l.map((p): P3 => [p[0], p[1] - 0.012, p[2]]).reverse();
      for (const f of [1, -1]) {
        k.poly('cloth', f > 0 ? q : unter(q), [[0, 0], [w, 0], [w, l], [0, l]], scale(T, f > 0 ? 1 : 0.8), { normal: [c * 0.3, 0.9, d * 0.3], shadow: false });
        k.poly('cloth', f > 0 ? t : unter(t), [[0, 0], [w, 0], [w, l]], scale(T, f > 0 ? 1.08 : 0.86), { normal: [c * 0.3, 0.9, d * 0.3], shadow: false });
      }
    }
  }
}

/** Fischerboot mit zwei Auslegern und gerolltem Segel. Bug in Richtung n. */
export function jukung(k: Kit, f: Frame, tint: Tint, band: Tint, seed: number, len = 6.6, segel: readonly Tint[] | null = null): void {
  longboat(k, f, { len, tint, band, canopy: null });
  for (const d of [-len * 0.2, len * 0.17]) k.tube('bambooPole', [f.p(-2.25, 0.18, d), f.p(-1.9, 0.62, d), f.p(-0.8, 0.98, d), f.p(0.8, 0.98, d), f.p(1.9, 0.62, d), f.p(2.25, 0.18, d)], 0.045, 6, '#e6dcc0');
  for (const e of [-1, 1]) k.tube('bambooPole', [f.p(e * 2.25, 0.3, -len * 0.42), f.p(e * 2.25, 0.12, -len * 0.3), f.p(e * 2.25, 0.12, len * 0.34), f.p(e * 2.2, 0.36, len * 0.5)], [0.05, 0.08, 0.08, 0.04], 7, '#efe8d4');
  const top = 3.4 + (seed % 3) * 0.3;
  k.tube('bambooPole', [f.p(0, 0.3, len * 0.12), f.p(0.05, top, len * 0.1)], [0.05, 0.03], 6, '#c9a868');
  if (segel) {
    // Dreieckiges Segel mit senkrechten Bahnen
    const n = 8;
    for (let i = 0; i < n; i++) {
      const P = (t: number, v: number): P3 => f.p(0.12 + 0.5 * Math.sin(t * 2.6) * v, 0.9 + v * (0.3 + t * 3.6), len * 0.16 - t * len * 0.62), a = i / n, b = (i + 1) / n;
      const q: [P3, P3, P3, P3] = [P(a, 0), P(b, 0), P(b, 1), P(a, 1)];
      k.quad('cloth', q, segel[i % segel.length]!);
      k.quad('cloth', [q[1], q[0], q[3], q[2]], scale(segel[i % segel.length]!, 0.8));
    }
  } else k.tube('cloth', [f.p(0.06, 0.95, len * 0.42), f.p(0.1, 1.5, 0), f.p(0.06, 2.1, -len * 0.36)], [0.05, 0.13, 0.06], 7, ['#e9dfc8', '#c9502f', '#3f7f9a'][seed % 3]!);
}

/** Surfer, der im Wasser auf die nächste Welle wartet; Blick in Richtung n. */
export function surfer(k: Kit, x: number, y: number, z: number, yaw: number, short: Tint): void {
  const f = at(x, y, z, yaw), skin: Tint = '#8a5a3c';
  surfboard(k, f.p(0, 0.06, 0), 2.1, '#f2ead8', [f.n[0], 0.12, f.n[2]], f.u, short);
  k.tube('cloth', [f.p(0, 0.12, -0.2), f.p(0, 0.42, -0.22), f.p(0, 0.68, -0.14)], [0.15, 0.14, 0.17], 7, short);
  k.tube('paint', [f.p(0, 0.7, -0.12), f.p(0, 0.86, -0.08), f.p(0, 1.0, -0.06)], [0.06, 0.1, 0.05], 7, skin);
  for (const e of [-1, 1]) k.tube('paint', [f.p(e * 0.18, 0.64, -0.14), f.p(e * 0.24, 0.4, 0), f.p(e * 0.15, 0.16, 0.18)], 0.04, 5, skin);
}

/** Traufkante aus Gras unter einer befahrbaren Dachkante: bleibt unter y, steht out vor. */
export function grasfranse(k: Kit, f: Frame, a0: number, a1: number, y: number, out: number, drop: number): void {
  const n = Math.max(1, Math.round((a1 - a0) / 0.42));
  k.quad('thatch', [f.p(a0, y - drop, out), f.p(a1, y - drop, out), f.p(a1, y, 0.03), f.p(a0, y, 0.03)], '#a98d5e', [a0, 0]);
  k.quad('thatch', [f.p(a1, y - drop, out), f.p(a0, y - drop, out), f.p(a0, y, 0.03), f.p(a1, y, 0.03)], '#6a5638', [a0, 0], { shadow: false });
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, h = 0.2 + 0.1 * Math.sin(i * 2.7) + 0.05 * Math.sin(i * 7.1);
    k.quad('thatch', [f.p(a, y - drop - h, out + 0.02), f.p(b, y - drop - h * 0.9, out + 0.02), f.p(b, y - drop + 0.02, out), f.p(a, y - drop + 0.02, out)], scale('#9a7f54', 0.85 + (i % 3) * 0.12), [a, 0]);
  }
}

/** Weiches Wertrauschen 0..1. */
function weich(x: number, y: number, seed: number): number {
  const h = (i: number, j: number): number => { const v = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
}

/**
 * Steilküste aus Kalk: große Pfeiler und Buchten, Bänke mit Vorsprüngen, dunkle Wasserfahnen, unten eine Hohlkehle. Der Linienzug läuft
 * von außen gesehen von rechts nach links (wie cliff). gruen = Büsche je 100 m² auf den Bänken.
 */
export function steilwand(k: Kit, path: readonly XZ[], y0: number, y1: number, seed: number, o: { amp?: number; notch?: number; cell?: number; gruen?: number; nass?: number; mat?: 'limestone' | 'lavaStone'; oben?: (x: number, z: number) => number; /** Vorspringende Pfeiler mit Rinnen dazwischen, so viele Meter tief. */ pfeiler?: number } = {}): void {
  const pf = o.pfeiler ?? 0, H = y1 - y0, amp = o.amp ?? 1.6, cell = o.cell ?? 1.5, rows = Math.max(2, Math.round(H / (cell * 0.8)));
  const raw: { x: number; z: number; nx: number; nz: number; s: number }[] = [];
  let s0 = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / cell));
    for (let j = i ? 1 : 0; j <= n; j++) raw.push({ x: a[0] + ((b[0] - a[0]) * j) / n, z: a[1] + ((b[1] - a[1]) * j) / n, nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l, s: s0 + (l * j) / n });
    s0 += l;
  }
  const E = path[path.length - 1]!, rund = path.length > 3 && Math.hypot(E[0] - path[0]![0], E[1] - path[0]![1]) < 0.01;
  const w = Math.ceil(4 / cell), pts = raw.map((p, i) => {
    let nx = 0, nz = 0;
    for (let j = Math.max(0, i - w); j <= Math.min(raw.length - 1, i + w); j++) { nx += raw[j]!.nx; nz += raw[j]!.nz; }
    const l = Math.hypot(nx, nz) || 1;
    return { ...p, nx: nx / l, nz: nz / l };
  });
  /** 0 in der Kehle unter einer Bank, 1 an ihrer Kante. */
  const bankAn = (s: number, y: number): number => { const b = (((y / 3.1 + weich(s / 19, 3, seed) * 1.4 + weich(s / 9, y / 5, seed + 8) * 1.6) % 1) + 1) % 1; return b < 0.75 ? b / 0.75 : (1 - b) / 0.25; };
  /** 0 in der Rinne, 1 auf dem Rücken eines Pfeilers. Die Rinnen laufen leicht schräg und werden nach oben flacher. */
  const pfeil = (s: number, y: number): number => { const q = s + y * 0.12 + 5 * weich(s / 21, y / 17, seed + 21), a = Math.abs(2 * weich(q / 5.6, 3, seed + 22) - 1), b = Math.abs(2 * weich(q / 2.3, y / 19, seed + 23) - 1); return 0.72 * Math.min(1, a * 1.7) + 0.28 * Math.min(1, b * 1.6); };
  const P = (i: number, j: number): P3 => {
    const p = pts[rund ? (i + pts.length - 1) % (pts.length - 1) : Math.min(pts.length - 1, Math.max(0, i))]!, t = Math.min(rows, Math.max(0, j)) / rows, y = y0 + ((o.oben?.(p.x, p.z) ?? y1) - y0) * t;
    // Rundum laufender Fels: auf den letzten Metern in die Unebenheiten des Anfangs überblenden, sonst klafft die Naht.
    const f = rund ? Math.max(0, 1 - (s0 - p.s) / Math.min(6, s0 / 3)) : 0, d = f > 0 ? tiefe(p.s, y, t) * (1 - f) + tiefe(p.s - s0, y, t) * f : tiefe(p.s, y, t);
    return [p.x + p.nx * d, y, p.z + p.nz * d];
  };
  const tiefe = (s: number, y: number, t: number): number => {
    const bank = bankAn(s, y);
    return amp * (1.5 * (weich(s / 15, y / 26, seed) - 0.5) + 0.95 * (weich(s / 5.2, y / 8, seed + 1) - 0.5) + 0.42 * (weich(s / 1.9, y / 1.5, seed + 2) - 0.5) + 0.4 * bank + 0.11) - t * H * 0.07 - (o.notch ?? 0) * Math.exp(-t * 8) * (0.6 + 0.8 * weich(s / 7, 9, seed)) + (pf ? pf * pfeil(s, y) * (1 - 0.92 * t ** 1.2) : 0);
  };
  const N = (i: number, j: number): P3 => {
    const a = P(i - 1, j), b = P(i + 1, j), c = P(i, j - 1), e = P(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [e[0] - c[0], e[1] - c[1], e[2] - c[2]] as const;
    const m: P3 = [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]], l = Math.hypot(...m) || 1;
    return [m[0] / l, m[1] / l, m[2] / l];
  };
  const C = (i: number, j: number): Tint => {
    const p = pts[i]!, y = y0 + (H * j) / rows, band = weich(p.s / 30, y / 1.3, seed + 4), fahne = weich(p.s / 1.7, y / 17, seed + 5) > 0.62 ? 0.74 : 1;
    const g = (0.72 + 0.34 * weich(p.s / 8, y / 4.5, seed + 3) + 0.12 * (band - 0.5)) * (0.66 + 0.42 * Math.min(1, bankAn(p.s, y) * 1.6)) * fahne * (pf ? 0.4 + 0.68 * pfeil(p.s, y) : 1) * (o.nass !== undefined && y < o.nass ? 0.5 : 1);
    return [g, g * (fahne < 1 ? 0.99 : 0.965 + band * 0.04), g * (fahne < 1 ? 0.98 : 0.86 + band * 0.12)];
  };
  // Bildhöhe nach Weg über die Bänke, nicht nach Höhe: sonst zieht sich die Körnung auf den Vorsprüngen zu Zickzackstreifen
  const weg = pts.map((_, i) => { let w = y0, a = P(i, 0); return Array.from({ length: rows + 1 }, (_, j) => { const b = P(i, j); w += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); a = b; return w; }); });
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < rows; j++) {
    const c = [[i + 1, j], [i, j], [i, j + 1], [i + 1, j + 1]] as const;
    k.poly(o.mat ?? 'limestone', c.map(([a, b]) => P(a, b)), c.map(([a, b]): [number, number] => [pts[a]!.s, weg[a]![b]!]), '#ffffff', { normals: c.map(([a, b]) => N(a, b)), tints: c.map(([a, b]) => C(a, b)) });
  }
  const r = rng(seed * 29 + 1);
  for (let n = 0; n < ((o.gruen ?? 0) * s0 * H) / 100; n++) {
    const i = Math.floor(r() * pts.length), j = 1 + Math.floor(Math.sqrt(r()) * (rows - 1)), p = P(i, j), m = pts[i]!;
    strauch(k, p[0] + m.nx * 0.1, p[1] - 0.3, p[2] + m.nz * 0.1, 0.8 + r() * 1.5, n + seed, r() < 0.1 ? 'bougain' : 'broad');
  }
}

/** Malerplatz neben einem frischen Wandbild: Bockleiter, Farbeimer, Rollen, bekleckste Plane. */
export function malerplatz(k: Kit, x: number, y: number, z: number, yaw: number, farben: readonly Tint[], seed: number): void {
  const f = at(x, y, z, yaw), r = rng(seed * 7 + 2);
  k.quad('cloth', [f.p(-1.1, 0.02, 0.8), f.p(1.2, 0.02, 0.7), f.p(1.1, 0.02, -0.8), f.p(-1.2, 0.02, -0.7)], '#cfc6b2', [0, 0], { shadow: false });
  for (let i = 0; i < 9; i++) { const a = r() * 2 - 1, d = r() * 1.3 - 0.65, s = 0.04 + r() * 0.08; k.quad('paint', [f.p(a - s, 0.026, d + s), f.p(a + s, 0.026, d + s * 0.8), f.p(a + s * 0.8, 0.026, d - s), f.p(a - s * 0.9, 0.026, d - s * 0.7)], farben[i % farben.length]!, [0, 0], { shadow: false }); }
  for (const e of [-1, 1]) for (const d of [0.42, -0.42]) k.tube('bambooPole', [f.p(-0.5 + e * 0.24, 0, d), f.p(-0.5 + e * 0.15, 1.75, 0)], 0.022, 6, '#c9a868');
  for (let i = 1; i < 6; i++) k.tube('bambooPole', [f.p(-0.5 - 0.23, i * 0.28, 0.42 - i * 0.067), f.p(-0.5 + 0.23, i * 0.28, 0.42 - i * 0.067)], 0.016, 5, '#b99a5a');
  farben.forEach((c, i) => {
    const p = f.p(0.25 + (i % 2) * 0.36, 0.02, 0.35 - i * 0.24);
    k.tube('galv', [p, [p[0], p[1] + 0.26, p[2]]], [0.1, 0.12], 10, '#d0ccc2', { cap: false });
    k.tube('paint', [[p[0], p[1] + 0.2, p[2]], [p[0], p[1] + 0.22, p[2]]], 0.112, 10, c);
  });
  k.tube('teak', [f.p(0.75, 0.05, 0.5), f.p(1.0, 0.05, -0.3)], 0.014, 5, '#a8845a');
  k.tube('cloth', [f.p(0.63, 0.06, 0.47), f.p(0.87, 0.06, 0.54)], 0.045, 7, farben[0]!);
}

/** Erntezeug an einer Mauer: Leiter, Körbe, Garben, Hut. f = Wandrahmen am Boden, Mauer bei d = 0. */
export function ernte(k: Kit, f: Frame, seed: number): void {
  for (const a of [-0.2, 0.2]) k.tube('bambooPole', [f.p(a, 0, 0.6), f.p(a * 0.85, 2.3, 0.06)], 0.028, 6, '#c9a868');
  for (let i = 1; i < 7; i++) k.tube('bambooPole', [f.p(-0.21, i * 0.32, 0.6 - i * 0.075), f.p(0.21, i * 0.32, 0.6 - i * 0.075)], 0.018, 5, '#b99a5a');
  for (const [a, d, r, c] of [[0.85, 0.45, 0.32, '#c9a24a'], [1.5, 0.4, 0.27, '#7f9a3f'], [1.1, 0.95, 0.24, null]] as const) { const p = f.p(a, 0, d); korb(k, p[0], p[1], p[2], r, r * 1.1, c, seed + Math.round(a * 9)); }
  for (let i = 0; i < 4; i++) { const p = f.p(-0.75 - i * 0.26, 0, 0.35 + (i % 2) * 0.2); k.tube('thatch', [p, [p[0], p[1] + 0.3, p[2]], [p[0], p[1] + 0.62, p[2]]], [0.1, 0.05, 0.14], 7, '#c9ae6a', { cap: false }); }
  const h = f.p(0.87, 0.5, 0.46);
  k.tube('weave', [h, [h[0], h[1] + 0.2, h[2]]], [0.3, 0.02], 10, '#d8b878');
}
