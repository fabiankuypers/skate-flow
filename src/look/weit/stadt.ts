/**
 * src/look/weit/stadt.ts: Stadt rund um eine Karte. Vorn eine geschlossene Häuserzeile mit Läden, Gesimsen, Balkonen und echten Dächern,
 * dahinter Straßen und höhere Blöcke, im Dunst die Hochhäuser. Die Fenster rechnet fassade.ts, hier steht nur, was die Silhouette bricht.
 * Nur Bild, keine Kollision: Alles steht außerhalb des angegebenen Rechtecks.
 */
import { auto, AUTOFARBEN } from './auto';
import { Frame, scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { ventPipe, waterTank } from '../parts';
import type { LookId } from '../surfaces';
import { dachkram, technik } from '../town';
import { dachschrift, hausschrift } from './leuchtschrift';

type Seite = 'north' | 'south' | 'east' | 'west';
const SEITEN: readonly Seite[] = ['north', 'south', 'east', 'west'];
/** Stock und Ladengeschoss in m, passend zum Raster in fassade.ts. */
const STOCK = 3.3, LADEN = 4.2;

export type Dach = 'flach' | 'mansarde' | 'ziegel';
export type Bauart = 'altbau' | 'beton' | 'loggia' | 'glas';
const STOFF: Readonly<Record<Bauart, LookId>> = { altbau: 'facA', beton: 'facB', loggia: 'facC', glas: 'facD' };

export interface Haus {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly y: number;
  readonly stock: number;
  readonly front: Seite;
  readonly art: Bauart;
  readonly dach: Dach;
  readonly farbe: Tint;
  readonly dachfarbe?: Tint;
  readonly laden?: boolean;
  /** Mit Gesimsen, Balkonen und Aufbauten; sonst nur Körper und Dachkante. */
  readonly nah: boolean;
  readonly seed: number;
}

const breite = (h: { x0: number; z0: number; x1: number; z1: number }, s: Seite): number => (s === 'north' || s === 'south' ? h.x1 - h.x0 : h.z1 - h.z0);
const quer = (a: Seite, b: Seite): boolean => (a === 'north' || a === 'south') !== (b === 'north' || b === 'south');

/** Umlaufende Leiste um den Baukörper. */
function kranz(k: Kit, h: Haus, mat: LookId, y0: number, y1: number, raus: number, farbe: Tint): void {
  for (const s of SEITEN) {
    if (!quer(s, h.front) && s !== h.front) continue;
    const w = breite(h, s), f = wallFrame(s, h.x0, h.z0, h.x1, h.z1, 0);
    k.box(mat, f, -raus, w + raus, y0, y1, -0.02, raus, farbe, 'b');
  }
}

function gelaender(k: Kit, f: Frame, a0: number, a1: number, y: number, d: number, farbe: Tint): void {
  for (const h of [0.12, 0.98]) k.box('guss', f, a0, a1, y + h, y + h + 0.05, d - 0.03, d + 0.02, farbe, 'bu');
  const n = Math.max(2, Math.round((a1 - a0) / 0.3));
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; k.box('guss', f, a - 0.016, a + 0.016, y, y + 1, d - 0.016, d + 0.016, farbe, 'btulr'); }
}

/** Lockere Pflanzenreihe entlang einer Kante. */
export function gruen(k: Kit, f: Frame, a0: number, a1: number, y: number, d: number, seed: number, mass: number, dichte = 0.6, farbe: Tint = '#ffffff'): void {
  const r = rng(seed * 29 + 3);
  for (let a = a0; a < a1; a += mass * (1 + r() * 0.8)) if (Math.sin(a * 0.7 + seed) * 0.4 + r() < dichte) k.fundus((['busch_a', 'busch_d', 'busch_b'] as const)[Math.floor(r() * 3)]!, f.p(a, y, d), { dreh: r() * 360, mass: mass * (0.75 + r() * 0.5), farbe });
}

export function haus(k: Kit, roh: Haus): void {
  // Jedes Haus bekommt seinen eigenen Putzton. fassade.ts leitet daraus auch Fensterform, Läden und Markisen ab: Sonst glichen sich Nachbarn in einer Reihe
  const h: Haus = { ...roh, farbe: scale(roh.farbe, 0.84 + 0.05 * (((roh.seed * 7 + Math.round(roh.x0 + roh.z0)) % 6 + 6) % 6)) };
  if (k.zu((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2, Math.min(h.x1 - h.x0, h.z1 - h.z0) / 2, h.y + h.stock * STOCK)) return;
  const r = rng(h.seed * 53 + 7), mat = STOFF[h.art], y0 = h.y + (h.laden ? LADEN : 1.1), top = y0 + h.stock * STOCK, F = wallFrame(h.front, h.x0, h.z0, h.x1, h.z1, 0), w = breite(h, h.front);
  const stein = scale(h.farbe, 0.8), u0 = Math.floor(r() * 40) * 3.7;
  for (const s of SEITEN) {
    const b = breite(h, s), f = wallFrame(s, h.x0, h.z0, h.x1, h.z1, 0);
    k.quad(mat, [f.p(0, y0, 0), f.p(b, y0, 0), f.p(b, top, 0), f.p(0, top, 0)], h.farbe, [u0, 0], { shadow: false });
    if (h.laden) k.quad('facE', [f.p(0, h.y, 0), f.p(b, h.y, 0), f.p(b, y0, 0), f.p(0, y0, 0)], h.farbe, [u0, 0], { shadow: false });
    else k.quad(h.art === 'glas' ? 'granit' : 'putz', [f.p(0, h.y, 0), f.p(b, h.y, 0), f.p(b, y0, 0), f.p(0, y0, 0)], h.art === 'glas' ? '#3a3b3d' : stein, [0, 0], { shadow: false });
  }
  if (h.nah && h.art !== 'glas') {
    kranz(k, h, 'putz', y0 - 0.16, y0 + 0.14, 0.24, stein);
    if (h.art === 'altbau' && h.stock > 3) {
      // Durchgehende Balkone im zweiten und im obersten Stock, dazwischen kurze.
      for (const s of [1, h.stock - 1]) {
        const y = y0 + s * STOCK - 0.02;
        k.box('putz', F, 0.5, w - 0.5, y - 0.2, y, 0, 0.72, stein, 'b');
        gelaender(k, F, 0.5, w - 0.5, y, 0.68, '#1d1e20');
        // Blumenkästen und Kübel hinter dem Geländer, mit Lücken
        gruen(k, F, 1.2, w - 1.2, y + 0.35, 0.36, h.seed + s, 0.62);
      }
    } else if (h.dach === 'flach') technik(k, F, w, y0, h.stock, STOCK, h.seed, h.seed % 2 === 0);
  }
  dach(k, h, top, r, F, w);
}

function dach(k: Kit, h: Haus, top: number, r: () => number, F: Frame, w: number): void {
  const hell = scale(h.farbe, 0.86), { x0, x1, z0, z1 } = h, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, bx = x1 - x0, bz = z1 - z0;
  if (h.dach === 'mansarde') {
    const zink = h.dachfarbe ?? '#66727c', q = 1.5, hoch = 3.5;
    if (h.nah) { kranz(k, h, 'putz', top - 0.3, top, 0.3, hell); kranz(k, h, 'putz', top, top + 0.26, 0.5, hell); }
    else k.block('putz', cx, top - 0.2, cz, bx + 0.7, 0.45, bz + 0.7, hell);
    const y = top + 0.26, A: P3[] = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], B: P3[] = [[x0 + q, y + hoch, z1 - q], [x1 - q, y + hoch, z1 - q], [x1 - q, y + hoch, z0 + q], [x0 + q, y + hoch, z0 + q]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.quad('schiefer', [A[i]!, A[j]!, B[j]!, B[i]!], zink); }
    const g: P3 = [cx, y + hoch + Math.min(bx, bz) * 0.1, cz];
    for (let i = 0; i < 4; i++) { const a = B[i]!, b = B[(i + 1) % 4]!; k.poly('galv', [a, b, g], [[0, 0], [4, 0], [2, 3]], '#8a949b'); }
    // Gauben auf der Schauseite und um die Ecke
    for (const s of SEITEN) {
      if (s !== h.front && !(h.nah && quer(s, h.front))) continue;
      const b = breite(h, s), f = wallFrame(s, x0, z0, x1, z1, 0), n = Math.max(1, Math.floor((b - 2.4) / 3)), p = (b - n * 3) / 2 + 1.5;
      for (let i = 0; i < n; i++) {
        const a = p + i * 3;
        k.box('putz', f, a - 0.72, a + 0.72, y + 0.25, y + 2.45, -1.7, -0.2, hell, 'bu');
        k.box('dunkelglas', f, a - 0.48, a + 0.48, y + 0.5, y + 2.05, -0.3, -0.16, '#0c0f12', 'bu');
        // Abends und nachts wohnt hinter jeder dritten Gaube jemand: Lampe oben, Zimmer, zugezogener Vorhang auf einer Seite
        const z = (h.seed * 7 + i * i * 5 + i * 3 + h.stock) % 8;
        if (z < 3) {
          const m = a + (z === 1 ? 0.12 : -0.2), t = (z === 2 ? 0.7 : 1) * (k.nacht ? 1 : 0.85);
          k.box('glow', f, a - 0.46, m, y + 0.52, y + 1.5, -0.16, -0.15, scale(z === 1 ? '#6b4122' : '#94602f', t), 'blrud');
          k.box('glow', f, m, a + 0.46, y + 0.52, y + 1.5, -0.16, -0.15, scale(z === 1 ? '#94602f' : '#6b4122', t), 'blrud');
          k.box('glow', f, a - 0.46, a + 0.46, y + 1.5, y + 2.03, -0.16, -0.15, scale('#c08a4c', t), 'blrud');
        }
        if (h.nah) { k.box('putz', f, a - 0.03, a + 0.03, y + 0.5, y + 2.05, -0.2, -0.13, '#d9d4c8', 'bu'); k.box('galv', f, a - 0.86, a + 0.86, y + 2.45, y + 2.6, -1.8, -0.08, zink, 'b'); }
      }
    }
    for (let i = 0; i < Math.max(1, Math.round(bx / 11)); i++) schornstein(k, x0 + 2 + r() * (bx - 4), y + hoch - 0.4, cz + (r() - 0.5) * (bz - 6), quer(h.front, 'east') ? 0 : 90, r);
    return;
  }
  if (h.dach === 'ziegel') {
    const y = top, ue = 0.7, hoch = Math.min(bx, bz) * 0.26, lang = bx > bz, e = (lang ? bz : bx) / 2;
    const A: P3[] = [[x0 - ue, y, z1 + ue], [x1 + ue, y, z1 + ue], [x1 + ue, y, z0 - ue], [x0 - ue, y, z0 - ue]], P: P3 = lang ? [x0 + e, y + hoch, cz] : [cx, y + hoch, z1 - e], Q: P3 = lang ? [x1 - e, y + hoch, cz] : [cx, y + hoch, z0 + e];
    const c = h.dachfarbe ?? '#a5573a';
    if (lang) { k.quad('roofTile', [A[0]!, A[1]!, Q, P], c); k.quad('roofTile', [A[2]!, A[3]!, P, Q], c); k.poly('roofTile', [A[1]!, A[2]!, Q], [[0, 0], [bz, 0], [bz / 2, e]], c); k.poly('roofTile', [A[3]!, A[0]!, P], [[0, 0], [bz, 0], [bz / 2, e]], c); }
    else { k.poly('roofTile', [A[0]!, A[1]!, P], [[0, 0], [bx, 0], [bx / 2, e]], c); k.quad('roofTile', [A[1]!, A[2]!, Q, P], c); k.poly('roofTile', [A[2]!, A[3]!, Q], [[0, 0], [bx, 0], [bx / 2, e]], c); k.quad('roofTile', [A[3]!, A[0]!, P, Q], c); }
    k.quad('putz', [A[3]!, A[2]!, A[1]!, A[0]!], scale(hell, 0.7));
    schornstein(k, cx + (r() - 0.5) * bx * 0.4, y + hoch * 0.5, cz + (r() - 0.5) * bz * 0.3, 0, r);
    return;
  }
  // Flachdach: Attika, Kies, Treppenhaus, Technik
  const at = h.art === 'glas' ? 'lack' : 'putz', af: Tint = h.art === 'glas' ? '#26292c' : hell;
  if (h.nah) { kranz(k, h, at, top - 0.34, top - 0.08, 0.16, af); kranz(k, h, at, top - 0.08, top + 0.2, 0.32, af); }
  for (const s of SEITEN) { const f = wallFrame(s, x0, z0, x1, z1, 0); k.box(at, f, 0, breite(h, s), top - 0.05, top + 0.9, -0.3, 0.01, af, 'u'); }
  k.quad('roofTar', [[x0, top + 0.02, z1], [x1, top + 0.02, z1], [x1, top + 0.02, z0], [x0, top + 0.02, z0]], '#8b857b');
  const ort = (m: number): [number, number] => [x0 + m + r() * Math.max(0.1, bx - 2 * m), z0 + m + r() * Math.max(0.1, bz - 2 * m)], [tx, tz] = ort(3.4);
  k.block('putz', tx, top, tz, 4.4, 2.9, 3.4, scale(hell, 0.9)); k.block('dark', tx, top + 2.9, tz, 4.8, 0.16, 3.8, '#4a4744');
  if (!h.nah) { const [a, b] = ort(3); k.block('galv', a, top, b, 3 + r() * 3, 1.7, 2.4, '#8f9395'); dachkram(k, x0 + 0.4, z0 + 0.4, x1 - 0.4, z1 - 0.4, top, h.seed); return; }
  // Dachgarten hinter der Attika der Schauseite
  if (h.seed % 5 < 2) gruen(k, F, 1.5, w - 1.5, top + 0.35, -1.1, h.seed, 1.5);
  for (let i = 0; i < 3; i++) { const [a, b] = ort(1.6); k.fundus('klima', [a, top + 0.3, b], { dreh: Math.floor(r() * 4) * 90, mass: 1.4 }); }
  for (let i = 0; i < 3; i++) { const [a, b] = ort(1.4); ventPipe(k, a, top, b, 1 + r(), 0.09 + r() * 0.09); }
  const [ax, az] = ort(2);
  k.tube('guss', [[ax, top, az], [ax, top + 4.5 + r() * 3, az]], [0.05, 0.025], 5, '#3a3a3b');
  if (h.art !== 'glas' && r() < 0.4) { const [a, b] = ort(3.2); waterTank(k, a, top, b, 1.6, 3.2, 2.4); }
}

function schornstein(k: Kit, x: number, y: number, z: number, dreh: number, r: () => number): void {
  const n = 3 + Math.floor(r() * 3), a = (dreh * Math.PI) / 180;
  k.block('ziegel', x, y, z, 0.62, 2.1, n * 0.5 + 0.3, '#8d6a55', dreh);
  k.block('putz', x, y + 2.1, z, 0.78, 0.14, n * 0.5 + 0.46, '#9a9184', dreh);
  for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * 0.5; k.tube('roofTile', [[x + Math.sin(a) * d, y + 2.2, z + Math.cos(a) * d], [x + Math.sin(a) * d, y + 2.75, z + Math.cos(a) * d]], [0.15, 0.12], 7, '#b4623f'); }
}

/** Gläserner Turm mit gebrochenen Ecken: schmale Deckenkanten, senkrechte Finnen, schräg geschnittene Krone. */
function glasturm(k: Kit, x: number, z: number, y: number, b: number, t: number, hoch: number, farbe: Tint, seed: number, licht: Tint | null): void {
  const r = rng(seed * 37 + 9), c = Math.min(b, t) * (0.14 + 0.16 * r()), hb = b / 2, ht = t / 2, kipp = 5 + r() * 12, dx = r() < 0.5 ? 1 : -1;
  const P: readonly (readonly [number, number])[] = [[-hb + c, ht], [hb - c, ht], [hb, ht - c], [hb, -ht + c], [hb - c, -ht], [-hb + c, -ht], [-hb, -ht + c], [-hb, ht - c]];
  const o = (a: number): number => y + hoch + (a * dx * kipp) / b;
  for (let i = 0; i < 8; i++) {
    const [a, d] = P[i]!, [e, g] = P[(i + 1) % 8]!, l = Math.hypot(e - a, g - d);
    k.poly('facD', [[x + a, y, z + d], [x + e, y, z + g], [x + e, o(e), z + g], [x + a, o(a), z + d]], [[seed * 3.7, 0], [seed * 3.7 + l, 0], [seed * 3.7 + l, o(e) - y], [seed * 3.7, o(a) - y]], farbe, { shadow: false });
    const m = Math.max(1, Math.round(l / 4.4));
    for (let j = 0; j < m; j++) { const q = j / m, u = a + (e - a) * q, h = o(u) + 0.8; k.block('galv', x + u, y, z + d + (g - d) * q, 0.34, h - y, 0.34, scale(farbe, 0.7), 0, 'bu'); }
  }
  k.poly('roofTar', P.map(([a, d]): P3 => [x + a, o(a) - 0.6, z + d]), P.map(([a, d]) => [a, d] as [number, number]), '#4c5052', { shadow: false });
  if (licht) for (let i = 0; i < 8; i++) { const [a, d] = P[i]!, [e, g] = P[(i + 1) % 8]!; k.tube('glow', [[x + a, o(a) + 0.9, z + d], [x + e, o(e) + 0.9, z + g]], 0.16, 4, licht, { cap: false, shadow: false }); }
  if (r() < 0.6) k.tube('guss', [[x, y + hoch - 1, z], [x, y + hoch * (1.12 + r() * 0.1), z]], [0.4, 0.08], 6, '#55585a');
}

/** Wohnturm am Wasser: helle Balkonplatten rundherum, tiefe Schatten dazwischen, Dachhaus. Die Platten geben ihm eine echte Silhouette. */
function balkonturm(k: Kit, x: number, z: number, y: number, b: number, t: number, hoch: number, seed: number, licht: Tint | null): void {
  const r = rng(seed * 41 + 3), n = Math.round(hoch / STOCK), hell = ['#e9e4da', '#efe2cd', '#dfe3e4', '#ead8c4'][Math.floor(r() * 4)]!, H = n * STOCK, hb = b / 2 - 1.3, ht = t / 2 - 1.3, lang = r() < 0.5;
  for (const s of SEITEN) { const f = wallFrame(s, x - hb, z - ht, x + hb, z + ht, 0), w = s === 'north' || s === 'south' ? hb * 2 : ht * 2; k.quad('facD', [f.p(0, y, 0), f.p(w, y, 0), f.p(w, y + H, 0), f.p(0, y + H, 0)], '#8f9ba0', [seed * 3.7, 0], { shadow: false }); }
  for (let i = 1; i <= n; i++) {
    const g = 1.3 + 0.5 * Math.sin(i * 0.55 + seed), a = lang ? g : 0.7, d = lang ? 0.7 : g;
    k.block('putz', x, y + i * STOCK - 0.3, z, (hb + a) * 2, 0.34, (ht + d) * 2, hell, 0, '');
    if (i < n) for (const s of [-1, 1]) k.block('glass', lang ? x + s * (hb + a - 0.06) : x, y + i * STOCK + 0.04, lang ? z : z + s * (ht + d - 0.06), lang ? 0.06 : hb * 2, 1, lang ? ht * 2 : 0.06, '#5f7a80', 0, 'bu');
  }
  for (const s of [-1, 1]) for (const q of [-0.5, 0, 0.5]) k.block('putz', lang ? x + s * (hb + 0.35) : x + q * hb * 1.9, y, lang ? z + q * ht * 1.9 : z + s * (ht + 0.35), lang ? 0.9 : 0.4, H, lang ? 0.4 : 0.9, scale(hell, 0.9), 0, 'bu');
  k.block('putz', x, y + H, z, hb * 1.3, 4.4, ht * 1.3, scale(hell, 0.92)); k.block('galv', x + hb * 0.2, y + H + 4.4, z, 3, 2, 2.4, '#7d8286');
  if (licht) k.block('glow', x, y + H + 0.04, z, hb * 1.34, 0.16, ht * 1.34, licht, 0, 'bu');
}

/** Turm mit ausschwingenden Balkonplatten: Die Vorsprünge wandern von Stock zu Stock, von weitem liegt eine Welle auf der Fassade. */
function wellenturm(k: Kit, x: number, z: number, y: number, b: number, t: number, hoch: number, seed: number, licht: Tint | null): void {
  const r = rng(seed * 43 + 7), n = Math.round(hoch / STOCK), je = n > 34 ? 2 : 1, H = n * STOCK, m = 20, e = 0.45 + r() * 0.5, hb = b / 2 - 1.6, ht = t / 2 - 1.6, hell = ['#e6e0d4', '#dcdedd', '#e9d9c2', '#cfd4d6'][Math.floor(r() * 4)]!, wz = 1 + Math.floor(r() * 3), dreh = (r() < 0.5 ? 1 : -1) * (0.09 + r() * 0.12), glas: Tint = ['#6f8793', '#5b6f78', '#7d8f92'][Math.floor(r() * 3)]!;
  const R = (j: number, a: number): P3 => { const w = (j / m) * 6.2832, c = Math.cos(w), q = Math.sin(w); return [x + Math.sign(c) * Math.abs(c) ** e * (hb + a), 0, z + Math.sign(q) * Math.abs(q) ** e * (ht + a)]; };
  const wand = (u: number, o: number, a: number, mat: LookId, f: Tint, boden = false): void => { let l = seed * 3.7; for (let j = 0; j < m; j++) { const p = R(j, a), q = R(j + 1, a), d = Math.hypot(q[0] - p[0], q[2] - p[2]); k.poly(mat, [[q[0], u, q[2]], [p[0], u, p[2]], [p[0], o, p[2]], [q[0], o, q[2]]], [[l + d, u - y], [l, u - y], [l, o - y], [l + d, o - y]], f, { shadow: false }); l += d; if (boden) k.poly(mat, [[p[0], u, p[2]], [q[0], u, q[2]], [x, u, z]], [[0, 0], [1, 0], [0.5, 1]], scale(f, 0.6), { shadow: false }); } };
  wand(y, y + H, 0, 'facD', glas);
  const aus = (i: number, j: number): number => 0.55 + 1.9 * Math.max(0, 0.45 + 0.55 * Math.sin((j / m) * 6.2832 * wz + i * dreh * je + seed)) ** 1.5;
  for (let i = 1; i * je <= n; i++) {
    const o = y + i * je * STOCK, u = o - 0.78 * je ** 0.5;
    for (let j = 0; j < m; j++) {
      const a = aus(i, j), c = aus(i, j + 1), p = R(j, a), q = R(j + 1, c), p0 = R(j, 0), q0 = R(j + 1, 0);
      k.poly('putz', [[q[0], u, q[2]], [p[0], u, p[2]], [p[0], o, p[2]], [q[0], o, q[2]]], [[1, 0], [0, 0], [0, 0.4], [1, 0.4]], hell, { shadow: false });
      if (a + c > 1.6) k.poly('putz', [[p[0], u, p[2]], [q[0], u, q[2]], [q0[0], u, q0[2]], [p0[0], u, p0[2]]], [[0, 0], [1, 0], [1, 1], [0, 1]], scale(hell, 0.5), { shadow: false });
    }
  }
  k.poly('roofTar', Array.from({ length: m }, (_, j): P3 => { const p = R(m - j, 0.4); return [p[0], y + H + 0.02, p[2]]; }), Array.from({ length: m }, (_, j) => [j, 0] as [number, number]), '#5b5c5a', { shadow: false });
  wand(y + H, y + H + 5, -hb * 0.35, 'galv', '#6c7276');
  if (licht) for (let j = 0; j < m; j++) { const p = R(j, 0.6), q = R(j + 1, 0.6); k.tube('glow', [[p[0], y + H + 0.3, p[2]], [q[0], y + H + 0.3, q[2]]], 0.18, 4, licht, { cap: false, shadow: false }); }
  k.tube('guss', [[x, y + H + 4, z], [x, y + H + 9 + hoch * 0.05, z]], [0.3, 0.08], 5, '#55585a');
}

/** Drei ineinander geschobene Scheiben, jede anders hoch und anders verkleidet, mit dunklen Technikgeschossen und Eckbalkonen. */
function versatzturm(k: Kit, x: number, z: number, y: number, b: number, t: number, hoch: number, art: Bauart, farbe: Tint, seed: number, licht: Tint | null): void {
  const r = rng(seed * 47 + 11), hell = ['#d9d2c4', '#c7c9c8', '#b59a80', '#8f9698', '#a67c62'][Math.floor(r() * 5)]!, dx = r() < 0.5 ? 1 : -1, dz = r() < 0.5 ? 1 : -1, stufe = (v: number): number => Math.round((hoch * v) / STOCK) * STOCK;
  const teile = [
    { cx: x - dx * b * 0.12, cz: z, w: b * 0.62, d: t * 0.72, h: stufe(1), mat: 'facD' as LookId, f: farbe },
    { cx: x + dx * b * 0.24, cz: z - dz * t * 0.1, w: b * 0.46, d: t * 0.86, h: stufe(0.8 + r() * 0.08), mat: STOFF[art === 'glas' ? 'beton' : art], f: hell },
    { cx: x - dx * b * 0.06, cz: z + dz * t * 0.3, w: b * 0.84, d: t * 0.4, h: stufe(0.52 + r() * 0.16), mat: STOFF[art === 'glas' ? 'loggia' : 'glas'], f: art === 'glas' ? scale(hell, 0.9) : farbe },
  ];
  for (const [i, e] of teile.entries()) {
    const X0 = e.cx - e.w / 2, X1 = e.cx + e.w / 2, Z0 = e.cz - e.d / 2, Z1 = e.cz + e.d / 2, glas = e.mat === 'facD', rahmen = scale(e.f, glas ? 0.45 : 0.82);
    for (const s of SEITEN) {
      const f = wallFrame(s, X0, Z0, X1, Z1, 0), w = s === 'north' || s === 'south' ? e.w : e.d;
      k.quad(e.mat, [f.p(0, y, 0), f.p(w, y, 0), f.p(w, y + e.h, 0), f.p(0, y + e.h, 0)], e.f, [(seed + i) * 3.7, 0], { shadow: false });
      // Senkrechte Rippen am Glas, waagerechte Bänder am Beton
      if (glas) { const m = Math.max(2, Math.round(w / 3.3)); for (let j = 0; j <= m; j++) k.box('galv', f, (w * j) / m - 0.12, (w * j) / m + 0.12, y, y + e.h + 1.4, 0, 0.45, rahmen, 'bu'); }
      else for (let h = STOCK * 2; h < e.h; h += STOCK * 2) k.box('putz', f, -0.12, w + 0.12, y + h - 0.45, y + h, -0.02, 0.34, rahmen, '');
      k.box('putz', f, -0.3, w + 0.3, y + e.h - 0.6, y + e.h + 1.1, -0.3, 0.4, rahmen, 'u');
      // Technikgeschoss: dunkler, leicht eingezogener Lamellengürtel
      for (const q of i === 0 ? [0.36, 0.7] : [0.55]) { const h = Math.round((e.h * q) / STOCK) * STOCK; k.box('dark', f, 0, w, y + h, y + h + STOCK * 1.1, 0, 0.5, '#23272a', ''); for (let v = 0.5; v < 3.4; v += 0.7) k.box('galv', f, 0, w, y + h + v, y + h + v + 0.16, 0.5, 0.62, '#6d7478', 'b'); }
      if (licht && i === 0) k.box('glow', f, 0, w, y + e.h + 1.15, y + e.h + 1.32, 0.2, 0.4, licht, 'bu');
    }
    k.quad('roofTar', [[X0, y + e.h, Z1], [X1, y + e.h, Z1], [X1, y + e.h, Z0], [X0, y + e.h, Z0]], '#625f59');
    k.block('galv', e.cx + (r() - 0.5) * e.w * 0.3, y + e.h, e.cz, e.w * 0.42, 2.4 + r() * 2.4, e.d * 0.5, '#767c80');
    // Dachgarten auf den niedrigeren Scheiben
    if (i > 0) for (let j = 0; j < 5; j++) k.fundus(j % 2 ? 'baum_d' : 'busch_a', [e.cx + (r() - 0.5) * e.w * 0.8, y + e.h, e.cz + (r() - 0.5) * e.d * 0.8], { dreh: r() * 360, mass: 2.2 + r() * 1.4 });
  }
  // Eckbalkone übereinander an der zweiten Scheibe
  const e = teile[1]!, ex = e.cx + (dx * e.w) / 2, ez = e.cz - (dz * e.d) / 2;
  for (let h = STOCK * 2; h < e.h - 2; h += STOCK) { k.block('putz', ex, y + h - 0.2, ez, 5.4, 0.28, 5.4, '#ddd8cc', 0, ''); k.block('glass', ex + dx * 2.6, y + h + 0.08, ez, 0.08, 1, 5.3, '#5f7a80', 0, 'bu'); k.block('glass', ex, y + h + 0.08, ez - dz * 2.6, 5.3, 1, 0.08, '#5f7a80', 0, 'bu'); }
  if (r() < 0.5) k.tube('guss', [[teile[0]!.cx, y + teile[0]!.h, z], [teile[0]!.cx, y + teile[0]!.h * 1.14, z]], [0.4, 0.08], 6, '#55585a');
}

/** Hochhaus: Sockel, Schaft mit Lisenen, Rücksprünge, Technikgeschoss, Mast. */
export function turm(k: Kit, x: number, z: number, y: number, b: number, t: number, hoch: number, art: Bauart, farbe: Tint, seed: number, licht: Tint | null = null): void {
  if (k.zu(x, z, Math.max(b, t), hoch)) return;
  const typ = ((seed * 7) % 10 + 10) % 10;
  if (typ < 3) { if (art === 'glas') glasturm(k, x, z, y, b, t, hoch, farbe, seed, licht); else balkonturm(k, x, z, y, b, t, hoch, seed, licht); return; }
  if (typ < 5) { wellenturm(k, x, z, y, b, t, hoch, seed, licht); return; }
  if (typ < 8) { versatzturm(k, x, z, y, b, t, hoch, art, farbe, seed, licht); return; }
  const r = rng(seed * 31 + 5), n = 1 + Math.floor(r() * 3), mat = STOFF[art];
  let u = y, hb = b / 2, ht = t / 2;
  for (let i = 0; i <= n; i++) {
    const o = i === n ? y + hoch : y + Math.round((hoch * (0.56 + (0.36 * i) / n)) / STOCK) * STOCK;
    for (const s of SEITEN) {
      const f = wallFrame(s, x - hb, z - ht, x + hb, z + ht, 0), w = s === 'north' || s === 'south' ? hb * 2 : ht * 2;
      k.quad(mat, [f.p(0, u, 0), f.p(w, u, 0), f.p(w, o, 0), f.p(0, o, 0)], farbe, [seed * 3.7, 0], { shadow: false });
      // Lisenen: senkrechte Schatten, an denen man das Haus von weitem liest
      const m = Math.max(2, Math.round(w / 6.5));
      for (let j = 0; j <= m; j++) k.box('putz', f, (w * j) / m - 0.28, (w * j) / m + 0.28, u, o + 0.6, 0, 0.42, scale(farbe, art === 'glas' ? 0.42 : 0.86), 'bu');
      k.box('putz', f, -0.4, w + 0.4, o - 0.5, o + 0.9, -0.3, 0.5, scale(farbe, art === 'glas' ? 0.45 : 0.8), 'u');
      if (licht && i === n) k.box('glow', f, 0, w, o + 0.95, o + 1.1, 0.34, 0.5, licht, 'bu');
    }
    k.quad('roofTar', [[x - hb, o, z + ht], [x + hb, o, z + ht], [x + hb, o, z - ht], [x - hb, o, z - ht]], '#6f6a62');
    u = o;
    if (i < n) { hb *= 0.76 + r() * 0.12; ht *= 0.76 + r() * 0.12; }
  }
  k.block('galv', x, u, z, hb * 1.2, 4, ht * 1.2, '#7d8286');
  if (r() < 0.5) k.tube('guss', [[x, u + 3.6, z], [x, u + 5 + hoch * 0.16, z]], [0.45, 0.1], 6, '#55585a');
}

/** Straßenbaum. hoch in m, Art aus dem Startwert. */
export function stadtbaum(k: Kit, x: number, y: number, z: number, hoch: number, seed: number, farbe: Tint = '#ffffff'): void {
  const r = rng(seed * 17 + 3), id = r() < 0.6 ? 'baum_a' : 'baum_b', s = hoch / (id === 'baum_a' ? 8 : 10.5);
  k.fundus(id, [x, y, z], { dreh: r() * 360, mass: [s * (0.9 + r() * 0.2), s, s * (0.9 + r() * 0.2)], farbe });
}

export interface Stadt {
  /** Rechteck, das frei bleibt. */
  readonly frei: readonly [x0: number, z0: number, x1: number, z1: number];
  readonly y: number;
  readonly seed: number;
  readonly farben: readonly Tint[];
  /** Stockwerke der vorderen Zeile, von und bis. */
  readonly stock: readonly [number, number];
  readonly arten: readonly Bauart[];
  readonly dach: readonly Dach[];
  readonly dachfarbe?: Tint;
  /** Hochhäuser: Zahl, niedrigste und höchste Höhe, Entfernung von bis. */
  readonly tuerme: readonly [zahl: number, h0: number, h1: number, d0: number, d1: number];
  readonly turmfarben?: readonly Tint[];
  readonly turmlicht?: readonly Tint[];
  readonly baum?: Tint | null;
  /** Seiten ohne Stadt. */
  readonly offen?: readonly Seite[];
  /** Straßenbreite vor der Zeile. */
  readonly strasse?: number;
  readonly boden?: Tint;
  /** Aussparung im Straßenboden, wo die Karte tiefer liegt. */
  readonly loch?: readonly [x0: number, z0: number, x1: number, z1: number];
  readonly laterne?: Tint;
  /** Neonschriften an der vorderen Zeile: Wort, Farbe, true = auf dem Dach statt senkrecht am Haus. */
  readonly neon?: readonly (readonly [wort: string, farbe: Tint, dach: boolean])[];
  /** false: niemand parkt am Bordstein. */
  readonly autos?: boolean;
}

export function stadt(k: Kit, s: Stadt): void {
  const [x0, z0, x1, z1] = s.frei, r = rng(s.seed * 101 + 13), st = s.strasse ?? 13, y = s.y, offen = new Set(s.offen ?? []);
  const wahl = <T,>(l: readonly T[]): T => l[Math.floor(r() * l.length)]!;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const G = 450 + (x1 - x0) / 2, H = 450 + (z1 - z0) / 2, L = s.loch;
  const boden = (a: number, b: number, c: number, d: number): void => k.block('teer', (a + c) / 2, y - 1, (b + d) / 2, c - a, 0.9, d - b, s.boden ?? '#4b4a49', 0, 'ubflr');
  if (L) { boden(cx - G, cz - H, cx + G, L[1]); boden(cx - G, L[3], cx + G, cz + H); boden(cx - G, L[1], L[0], L[3]); boden(L[2], L[1], cx + G, L[3]); } else boden(cx - G, cz - H, cx + G, cz + H);
  let nr = 0;
  const reihe = (d: number, tief: number, st0: number, st1: number, nah: boolean): void => {
    for (const seite of SEITEN) {
      if (offen.has(seite)) continue;
      const ns = seite === 'north' || seite === 'south', front: Seite = ({ north: 'south', south: 'north', east: 'west', west: 'east' } as const)[seite];
      const lang0 = (ns ? x0 : z0) - d - (ns ? tief : 0), lang1 = (ns ? x1 : z1) + d + (ns ? tief : 0);
      let a = lang0;
      while (a < lang1 - 4) {
        const w = Math.min(lang1 - a, nah ? 13 + r() * 12 : 18 + r() * 16), rest = lang1 - a - w, b = rest < 9 ? lang1 : a + w;
        const tz = tief * (0.9 + r() * 0.15), ein = nah ? 0 : r() * 5;
        const q = seite === 'north' ? { x0: a, x1: b, z1: z0 - d - ein, z0: z0 - d - ein - tz } : seite === 'south' ? { x0: a, x1: b, z0: z1 + d + ein, z1: z1 + d + ein + tz } : seite === 'west' ? { z0: a, z1: b, x1: x0 - d - ein, x0: x0 - d - ein - tz } : { z0: a, z1: b, x0: x1 + d + ein, x1: x1 + d + ein + tz };
        const art = wahl(s.arten);
        const h: Haus = { ...q, y, stock: Math.round(st0 + r() * (st1 - st0)), front, art, dach: art === 'glas' ? 'flach' : wahl(s.dach), farbe: scale(wahl(s.farben), 0.9 + r() * 0.2), ...(s.dachfarbe ? { dachfarbe: s.dachfarbe } : {}), laden: nah && r() < 0.8, nah, seed: s.seed * 7 + Math.round(a * 3 + d) + SEITEN.indexOf(seite) * 991 };
        haus(k, h);
        if (nah && s.neon && nr++ % 2 === 0) {
          const [wort, farbe, dach] = s.neon[(nr >> 1) % s.neon.length]!, F = wallFrame(front, h.x0, h.z0, h.x1, h.z1, 0), w = b - a, top = y + (h.laden ? LADEN : 1.1) + h.stock * STOCK;
          if (dach) dachschrift(k, F, w / 2, top, -0.6, Math.min(3.4, (w * 1.3) / (wort.length * 1.36)), wort, farbe);
          else hausschrift(k, F, nr % 4 < 2 ? 1.6 : w - 1.6, Math.max(y + 8, top - wort.length * 2.6 - 2.5), 0.75, 1.9, wort, farbe, s.neon[(nr >> 1) % s.neon.length]![1]);
        }
        a = b + (!nah && r() < 0.35 ? 9 : 0);
      }
    }
  };
  // Bordstein und Gehweg vor den Häusern, Bäume und Laternen am Rand
  for (const seite of SEITEN) {
    if (offen.has(seite)) continue;
    const f = seite === 'north' ? new Frame([x0 - st, y, z0], [0, 0, 1]) : seite === 'south' ? new Frame([x1 + st, y, z1], [0, 0, -1]) : seite === 'west' ? new Frame([x0, y, z1 + st], [1, 0, 0]) : new Frame([x1, y, z0 - st], [-1, 0, 0]);
    const w = (seite === 'north' || seite === 'south' ? x1 - x0 : z1 - z0) + 2 * st;
    k.box('gehplatten', f, 0, w, -0.12, 0.05, -st, -st + 4.2, '#a49c90', 'bu');
    k.box('concRaw', f, 0, w, -0.12, 0.06, -st + 4.2, -st + 4.4, '#b8b1a6', 'bu');
    for (let a = 3; a < w; a += 6) k.box('paint', f, a, a + 2.6, -0.1, -0.085, -st / 2 + 1.9, -st / 2 + 2.05, '#d8d4c6', 'ubflr');
    if (s.baum !== null) for (let a = 6 + r() * 5; a < w - 4; a += 9 + r() * 5) { const p = f.p(a, 0, -st + 3.3); stadtbaum(k, p[0], y, p[2], 9 + r() * 4, Math.round(a * 7) + s.seed, s.baum ?? '#ffffff'); }
    // Parkende Autos am Bordstein, mit Lücken
    if (s.autos !== false) for (let a = 5 + r() * 4; a < w - 6; a += 5.6 + (r() < 0.4 ? 3 + r() * 9 : r() * 0.8)) { const p = f.p(a, 0, -st + 5.5 + r() * 0.12); auto(k, p[0], y - 0.1, p[2], Math.atan2(f.n[0], f.n[2]) * 57.3 + (r() < 0.8 ? 90 : -90) + (r() - 0.5) * 2, AUTOFARBEN[Math.floor(r() * AUTOFARBEN.length)]!, Math.round(a * 11) + s.seed, false); }
    for (let a = 12; a < w - 4; a += 26) {
      const p = f.p(a, 0, -st + 4);
      k.fundus('street_lamp_01', [p[0], y, p[2]], { mass: 1.35, dreh: 90 });
      if (s.laterne) { k.halo([p[0], y + 4.9, p[2]], 3.2, s.laterne, 0.5); }
    }
  }
  reihe(st, 15, s.stock[0], s.stock[1], true);
  reihe(st + 15 + 14, 20, s.stock[1], s.stock[1] * 1.7, false);
  const [n, h0, h1, d0, d1] = s.tuerme;
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.8) / n) * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
    if (offen.has(Math.abs(c) > Math.abs(si) ? (c > 0 ? 'east' : 'west') : si > 0 ? 'south' : 'north')) continue;
    const q = d0 + (d1 - d0) * r(), l = 1 / Math.max(Math.abs(c) / ((x1 - x0) / 2 + q), Math.abs(si) / ((z1 - z0) / 2 + q));
    // Häufung: Ein paar Viertel ragen heraus, dazwischen bleibt Himmel.
    const viertel = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(a * 3 + s.seed), 1.6), art: Bauart = r() < 0.6 ? 'glas' : r() < 0.6 ? 'beton' : 'loggia';
    turm(k, cx + c * l, cz + si * l, y, 17 + r() * 15, 17 + r() * 13, h0 + (h1 - h0) * viertel * (0.5 + 0.5 * r()), art, wahl(s.turmfarben ?? s.farben), s.seed * 13 + i, s.turmlicht && r() < 0.5 ? wahl(s.turmlicht) : null);
  }
}
