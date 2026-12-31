/** src/look/weit/bau.ts: Bausteine für die Kulisse der weiten Welt: Felsmäntel, Seilmasten, hängende Lokale, Wellenrücken. */
import type { BuiltLevel } from '../../levels/types';
import { weitOf } from '../../levels/weit/basis';
import { EAST, Frame, SOUTH, WEST, scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { lampion, lightChain, pennants } from '../ortBau';
import { boulder } from '../tropenFlora';
import { carpet, grasfranse, hausseite, steilwand, strauch, topf, wob } from '../ortBauBali';
import { downspout, facade, patch, tuft, type Bay } from '../parts';
import type { LookId } from '../surfaces';
import { dunst } from '../wasser';
import { geschosse, type Resort } from './resort';
import { klimakasten, technik } from '../town';

export type Rechteck = { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number };

/** Rechteck eines Quaders der Karte. */
export function flaeche(built: BuiltLevel, id: string): Rechteck & { readonly y0: number; readonly y: number } {
  const p = built.def.primitives.find((e) => e.id === id);
  if (!p || p.kind !== 'box') throw new Error(`Fläche ${id} fehlt`);
  return { ...p.rect, y0: p.y0, y: p.y0 + p.height };
}

/** Fels rund um einen Quader. Der Mantel steht unten weiter vor und endet knapp unter der Kante. */
export function felsmantel(k: Kit, r: Rechteck, y0: number, y1: number, seed: number, o: { amp?: number; notch?: number; gruen?: number; nass?: number; mat?: 'limestone' | 'lavaStone'; vor?: number; ecke?: number; /** Rasterweite in m, ferne Felsen gröber. */ cell?: number; /** Nur ohne Weg obenauf: Oberkante ragt bis so viele Meter unregelmäßig über y1. */ zacken?: number; pfeiler?: number; /** Felsblöcke und Büsche außen an den vier Ecken, sie brechen die gerade Oberkante. */ ecken?: boolean } = {}): void {
  const Z = o.zacken ?? 0, e = (y1 - y0) * 0.07 + (o.vor ?? 0.55), X0 = r.x0 - e, X1 = r.x1 + e, Z0 = r.z0 - e, Z1 = r.z1 + e, c = Math.min(4, (r.x1 - r.x0) * 0.25, o.ecke ?? e * 1.25); // sonst schaut die Ecke des Quaders durch den Fels
  steilwand(k, [[X1, (Z0 + Z1) / 2], [X1, Z1 - c], [X1 - c, Z1], [X0 + c, Z1], [X0, Z1 - c], [X0, Z0 + c], [X0 + c, Z0], [X1 - c, Z0], [X1, Z0 + c], [X1, (Z0 + Z1) / 2]], y0, y1 - 0.12, seed,
    { amp: o.amp ?? 1.5, cell: o.cell ?? 1.7, notch: o.notch ?? 2.2, nass: o.nass ?? 0.6, gruen: o.gruen ?? 1.4, ...(o.pfeiler ? { pfeiler: o.pfeiler } : {}), ...(o.mat ? { mat: o.mat } : {}), ...(Z ? { oben: (x: number, z: number) => { const q = (x - z) * 0.31 + seed, w = Math.sin(q * 0.37) + 0.6 * Math.sin(q * 1.13 + 2) + 0.35 * Math.sin(q * 2.9 + 1); return y1 + Z * Math.max(-0.05, 0.28 + 0.4 * w); } } : {}) });
}

/** Alle Fernleinen bekommen Fähnchen oder Laternen unter dem Seil, damit man ihren Weg von weitem liest. */
export function leinenSchmuck(k: Kit, built: BuiltLevel, id: string, o: { farben: readonly Tint[]; laternen?: Tint; alle?: number; tief?: number; ab?: number }): void {
  const r = built.rails.find((e) => e.id === id);
  if (!r) throw new Error(`Leine ${id} fehlt`);
  const p = r.points, schritt = o.alle ?? 12;
  let s = 0, naechste = 9;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    // An steilen Stücken hängen die Fähnchen tiefer; über Dachkanten bleiben sie weg.
    const t = 0.14 + (0.8 * Math.abs(b.y - a.y)) / Math.max(0.5, Math.hypot(b.x - a.x, b.z - a.z));
    if (s > 6 && s < r.length - 8 && Math.min(a.y, b.y) > (o.ab ?? -99)) k.requisit(() => pennants(k, [a.x, a.y - t, a.z], [b.x, b.y - t, b.z], 0.02, [o.farben[i % o.farben.length]!, o.farben[(i + 1) % o.farben.length]!]));
    if (o.laternen && s + l > naechste && s < r.length - 9) {
      const h = o.tief ?? 1.1;
      naechste += schritt;
      if (b.y < (o.ab ?? -99)) { s += l; continue; }
      const licht = o.laternen;
      k.requisit(() => { k.wire([b.x, b.y - 0.1, b.z], [b.x, b.y - h, b.z], 0, 0.012); lampion(k, [b.x, b.y - h - 0.3, b.z], 0.34, licht, 0.8); });
    }
    s += l;
  }
}

/** Seilbock aus zwei Stämmen am Ende einer Leine. */
export function seilbock(k: Kit, x: number, y: number, z: number, h: number, yaw: number, tint: Tint = '#8a6442'): void {
  const c = Math.cos((yaw * Math.PI) / 180), s = Math.sin((yaw * Math.PI) / 180);
  for (const e of [-1, 1]) k.tube('teak', [[x + c * e * 2.3, y - 0.3, z + s * e * 2.3], [x + c * e * 1.9, y + h, z + s * e * 1.9]], [0.2, 0.13], 9, tint);
  k.tube('teak', [[x - c * 2.4, y + h - 0.2, z - s * 2.4], [x + c * 2.4, y + h - 0.2, z + s * 2.4]], 0.11, 8, tint);
}

/** Lokal, das in der Steilwand hängt: offene Front nach Süden, Grasdachkante, Stelzen und Streben in den Fels darunter. */
export function haengeLokal(k: Kit, r: Rechteck & { readonly y0: number; readonly y: number }, seed: number, tint: Tint, stoff: Tint): void {
  const w = r.x1 - r.x0, d = r.z1 - r.z0, H = r.y - r.y0 - 0.07, S = new Frame([r.x0, r.y0, r.z1], SOUTH), s = { mat: 'stucco' as const, tint, seed };
  hausseite(k, S, H, [
    { t: 'wand', w: w * 0.08 }, { t: 'laden', w: w * 0.36, h: 2.45, s: { kind: seed % 2 ? 'kopi' : 'warung', tint: stoff, seed: seed * 7, depth: 3 } }, { t: 'wand', w: w * 0.12, mat: 'limestone', tint: '#ffffff' },
    { t: 'laden', w: w * 0.36, h: 2.45, s: { kind: seed % 2 ? 'warung' : 'buah', tint: stoff, seed: seed * 7 + 1, depth: 3 } }, { t: 'wand', w: w * 0.08 },
  ], s);
  for (const f of [new Frame([r.x0, r.y0, r.z0], WEST), new Frame([r.x1, r.y0, r.z1], EAST)]) {
    hausseite(k, f, H, [{ t: 'wand', w: d, bays: [{ kind: 'window', a0: d * 0.2, a1: d * 0.45, y0: 0.9, y1: 2.2, trim: '#7d5a3c' }, { kind: 'window', a0: d * 0.55, a1: d * 0.8, y0: 0.9, y1: 2.2, trim: '#7d5a3c' }] }], s);
    grasfranse(k, f, -0.1, d + 0.1, H - 0.06, 0.6, 0.3);
  }
  grasfranse(k, S, -0.1, w + 0.1, H - 0.06, 0.8, 0.34);
  // Balkon vor der Front mit Geländer und Lichtern
  k.box('teakDeck', S, 0, w, -0.22, 0, 0, 1.9, '#c79c6c');
  for (let a = 0.1; a <= w; a += (w - 0.2) / 8) k.tube('teak', [S.p(a, -0.2, 1.82), S.p(a, 1.0, 1.82)], 0.035, 6, '#8a6442');
  for (const h of [0.5, 0.98]) k.tube('teak', [S.p(0.05, h, 1.82), S.p(w - 0.05, h, 1.82)], 0.035, 6, '#9a7450');
  lightChain(k, S.p(0.2, 2.3, 1.7), S.p(w - 0.2, 2.3, 1.7), 0.3, { gap: 0.62, every: 6, power: 0.55, halo: 0.24 });
  for (const a of [w * 0.26, w * 0.74]) lampion(k, S.p(a, 1.95, 1.2), 0.24, seed % 2 ? '#ffbf74' : '#ff8d5c', 1);
  // Stelzen und Streben
  const q = rng(seed * 19 + 3);
  for (let a = 1; a < w; a += (w - 2) / 5) {
    // Unten sitzt jede Strebe in Stahlschuh und Konsole, oben in einer Schelle
    for (const [d, r0, r1, b] of [[-0.6, 0.17, 0.24, -10], [1.4, 0.12, 0.18, -10.4]] as const) {
      const o = S.p(a, 0, d), u = S.p(a + (q() - 0.5) * 0.7, -8.4 - q() * 2.5, b), P = (t: number): P3 => [o[0] + (u[0] - o[0]) * t, o[1] + (u[1] - o[1]) * t, o[2] + (u[2] - o[2]) * t];
      k.tube('teak', [o, u], [r0, r1], 8, '#7a5538');
      for (const [s, e, w] of [[0.05, 0.07, r0 + 0.03], [0.87, 0.97, r1 + 0.02], [0.935, 0.95, r1 + 0.09]] as const) k.tube('guss', [P(s), P(e)], w, 8, '#3a3d40');
      // Konsole im Fels: reicht weit nach hinten, damit keine Strebe in der Luft endet
      k.box('concRaw', new Frame(P(1), S.n), -0.3, 0.3, -0.3, 0.24, -5, 0.05, '#a99c86');
    }
  }
  k.box('teak', S, -0.2, w + 0.2, -0.5, -0.22, -d, 0.2, '#7a5538', '');
  for (const a of [0.7, w - 0.7]) topf(k, S.p(a, 0, 1.4)[0], r.y0, S.p(a, 0, 1.4)[2], 0.24, seed + Math.round(a), 'bluete');
}

/** Ein Schnitt der Welle: Ort des Kamms, Richtung zum Meer, Größe 0 bis 1 und Tiefe des Rückens. */
export interface Schnitt { readonly x: number; readonly z: number; readonly ox: number; readonly oz: number; readonly a: number; readonly tief: number }
export interface Wellenmass { readonly fuss: number; readonly y: number; readonly r: number; readonly deck: number; readonly meer: number }
const FRONT = 9, DECK = 4, RUECK = 9;
/** Querschnitt: j < FRONT Hohlkehle, dann Kamm und Deck, dann der Rücken. Liefert Abstand vom Kamm (zum Meer hin positiv) und Höhe. */
function wellenprofil(j: number, s: Schnitt, m: Wellenmass): [number, number] {
  if (j <= FRONT) { const w = (j / FRONT) * (Math.PI / 2); return [-m.r + m.r * Math.sin(w), m.fuss + (m.y - m.fuss) * (1 - Math.cos(w))]; }
  if (j <= FRONT + DECK) { const o = ((j - FRONT - 1) / (DECK - 1)) * m.deck; return [o, m.y + 0.03]; }
  const t = (j - FRONT - DECK) / RUECK;
  return [m.deck + s.tief * t, m.meer - 0.4 + (m.y - m.meer + 0.43) * (0.5 + 0.5 * Math.cos(t * Math.PI)) + 0.35 * Math.sin((s.x + s.z) * 0.21 + t * 5) * Math.sin(t * Math.PI) + wulst(s.x + s.z, t, 1.95)];
}
/** Der Kamm bricht nicht überall gleich hoch: hinter dem ebenen Deck ein unruhiger Schaumwulst, damit die Welle von vorn keine gerade Oberkante hat. */
const wulst = (q: number, t: number, hoch = 0.95): number => { const h = hoch + 1.15 * Math.sin(q * 0.071 + 0.6) + 0.75 * Math.sin(q * 0.19 + 2.1) + 0.4 * Math.sin(q * 0.61 + 1.3) + 0.24 * Math.sin(q * 1.37 + 0.4); return Math.max(0.05, h) * Math.min(1, t / 0.1) * Math.exp(-Math.max(0, t - 0.1) * 5); };
const wellenpunkt = (s: Schnitt, j: number, m: Wellenmass): P3 => { const [o, h] = wellenprofil(j, s, m); return [s.x + s.ox * o, s.a >= 1 ? h : m.meer - 0.3 + (h - m.meer + 0.3) * s.a, s.z + s.oz * o]; };
/** Wasserhaut entlang der Schnitte, mit weichen Normalen. nurRuecken: Wand und Kante zeichnet schon die Rampe selbst. */
export function wellenband(k: Kit, S: readonly Schnitt[], m: Wellenmass, nurRuecken = false): void {
  const ab = nurRuecken ? FRONT : 0, bis = FRONT + DECK + RUECK, P = S.map((s) => Array.from({ length: bis + 1 }, (_, j) => wellenpunkt(s, j, m)));
  const N = (i: number, j: number): P3 => {
    const a = P[Math.max(0, i - 1)]![j]!, b = P[Math.min(S.length - 1, i + 1)]![j]!, c = P[i]![Math.max(ab, j - 1)]!, d = P[i]![Math.min(bis, j + 1)]!, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]] as const;
    let n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; if (n[1] < 0) n = [-n[0], -n[1], -n[2]]; return [n[0] / l, n[1] / l, n[2] / l];
  };
  for (let i = 0; i + 1 < S.length; i++) for (let j = ab; j < bis; j++) k.poly('woge', [P[i]![j + 1]!, P[i + 1]![j + 1]!, P[i + 1]![j]!, P[i]![j]!], [[0, 0], [1, 0], [1, 1], [0, 1]], '#ffffff', { normals: [N(i, j + 1), N(i + 1, j + 1), N(i + 1, j), N(i, j)], shadow: false });
}
/**
 * Mittelstück mit Tunnel: Die Welle läuft über der Lücke in einem Buckel durch, darunter führt eine runde Röhre aus Wasser ans offene Meer.
 * x = Mitte, halb = halbe Breite der Lücke, kamm = z des Kamms, tief = Tiefe des Rückens am Rand der Nachbarn.
 */
export function wellentunnel(k: Kit, x: number, halb: number, kamm: number, m: Wellenmass, tief: number, seed: number): void {
  const n = 36, r = rng(seed), fuss = kamm - m.r, e = 2 / 3, hoch = m.y - 0.45 - m.fuss;
  const X = (i: number): number => { const c = Math.cos((i / n) * Math.PI); return x - (halb + 0.02) * Math.sign(c) * Math.abs(c) ** e; }, U = (i: number): number => m.fuss - 0.03 + hoch * Math.abs(Math.sin((i / n) * Math.PI)) ** e;
  const oben = (q: number): number => { const d = q - x + halb; return m.y + 0.03 + (d <= 0 || d >= 2 * halb ? 0 : 2 * Math.sin((d * Math.PI) / (2 * halb)) ** 2); };
  // Vorderwand und Rücken folgen genau den Nachbarwellen
  const vorn = (y: number): number => fuss + m.r * Math.sin(Math.acos(Math.max(0, Math.min(1, 1 - (y - m.fuss) / (m.y - m.fuss))))), unten = m.meer - 0.4;
  const hinten = (y: number): number => kamm + m.deck + (tief * Math.acos(Math.max(-1, Math.min(1, (2 * (y - unten)) / (m.y + 0.03 - unten) - 1)))) / Math.PI;
  const A = 9, B = 4, C = 9, S = (i: number): P3[] => { const q = X(i), u = U(i), o = oben(q); return [
    ...Array.from({ length: A }, (_, j): P3 => { const y = u + ((o - u) * j) / A; return [q, y, vorn(Math.min(y, m.y))]; }),
    ...Array.from({ length: B }, (_, j): P3 => { const t = j / B; return [q, m.y + 0.03 + (o - m.y - 0.03) * (1 - t) ** 2, kamm + m.deck * t]; }),
    ...Array.from({ length: C + 1 }, (_, j): P3 => { const y = m.y + 0.03 + ((u - m.y - 0.03) * j) / C; return [q, y, hinten(y)]; }),
  ]; };
  const P = Array.from({ length: n + 1 }, (_, i) => S(i)), L = P[0]!.length;
  const N = (i: number, j: number): P3 => { const a = P[Math.max(0, i - 1)]![j]!, b = P[Math.min(n, i + 1)]![j]!, c = P[i]![Math.max(0, j - 1)]!, d = P[i]![Math.min(L - 1, j + 1)]!, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]] as const, q: P3 = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...q) || 1, s = q[1] < 0 ? -1 / l : 1 / l; return [q[0] * s, q[1] * s, q[2] * s]; };
  for (let i = 0; i < n; i++) for (let j = 0; j + 1 < L; j++) k.poly('woge', [P[i]![j + 1]!, P[i + 1]![j + 1]!, P[i + 1]![j]!, P[i]![j]!], [[0, 0], [1, 0], [1, 1], [0, 1]], '#ffffff', { normals: [N(i, j + 1), N(i + 1, j + 1), N(i + 1, j), N(i, j)], shadow: false });
  // Röhre innen
  const T = 10, I = (i: number, t: number): P3 => { const a = P[i]![0]!, b = P[i]![L - 1]!; return [a[0], a[1], a[2] + ((b[2] - a[2]) * t) / T]; };
  for (let i = 0; i < n; i++) { const w = ((i + 0.5) / n) * Math.PI; for (let t = 0; t < T; t++) k.poly('woge', [I(i, t), I(i + 1, t), I(i + 1, t + 1), I(i, t + 1)], [[0, 0], [1, 0], [1, 1], [0, 1]], '#ffffff', { normal: [Math.cos(w), -Math.sin(w), 0], shadow: false }); }
  // Weiche Wasserlippe um beide Tunnelöffnungen statt einzelner Schaumkugeln, dazu Gischt am Fuß und über dem Scheitel
  for (const [q, dz] of [[0, -0.06], [L - 1, 0.06]] as const) {
    const bogen: P3[] = Array.from({ length: n + 1 }, (_, i) => {
      const a = P[i]![q]!;
      return [a[0], a[1] + 0.04, a[2] + dz];
    });
    k.tube('woge', bogen, 0.16, 8, '#e8f8f7', { cap: false, shadow: false });
    for (let g = 0; g < 8; g++) {
      const i = Math.round(((g + 0.5) / 8) * n), a = P[i]![q]!;
      dunst(k, a[0], a[1] + 0.35 + r() * 0.2, a[2] + dz * 2, 2.8, 1.5, 0.34);
    }
  }
  for (const s of [-1, 1]) dunst(k, x + s * (halb + 0.6), m.fuss + 0.9, fuss - 0.4, 5.4, 2.8, 0.42);
  dunst(k, x, m.y + 2.8, kamm + 2, 13, 3.6, 0.48);
}
/** Schaumsaum vor dem Fuß der Welle und nasse Kanten im Sand. abstand(x, z) = Meter bis zum Fuß, an Land positiv. */
export function schaumsaum(k: Kit, r: readonly [number, number, number, number], y: number, abstand: (x: number, z: number) => number, breit: number, seed: number): void {
  carpet(k, 'woge', r, y, (x, z) => { const d = abstand(x, z); return Math.min(d + 1.2, breit + wob(x * 0.42 + seed, z * 0.3, 0.9) * 1.6 + wob(x * 1.3, z * 1.1 + seed, 0.35) - d); }, { res: 0.9 });
}

/** Rücken der Riesenwelle: hinter dem Deck fällt sie sanft ins Meer; an den Enden läuft sie aus. */
export function wellenruecken(k: Kit, x0: number, x1: number, z: number, y: number, tief: number, meer: number): void {
  const n = Math.round((x1 - x0) / 2.4), rows = 10;
  const P = (i: number, j: number): P3 => {
    const t = j / rows, x = x0 + ((x1 - x0) * i) / n, q = 0.5 + 0.5 * Math.cos(t * Math.PI);
    return [x, meer - 0.4 + (y - meer + 0.4) * q + 0.35 * Math.sin(x * 0.21 + t * 5) * Math.sin(t * Math.PI) + wulst(x, t), z + tief * t];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) k.poly('woge', [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)], [[0, 0], [1, 0], [1, 1], [0, 1]], '#ffffff', { normal: [0, 0.8, 0.6], shadow: false });
  // Gischtfahne über dem Kamm
  for (let x = x0 + 4; x < x1; x += 8) {
    // Gischt steht nur dort, wo die Welle bricht (gleiche Abschnitte wie im Schaum, siehe createWoge)
    const q = x + z * 0.6, b = 0.6 * Math.sin(q * 0.157 + 0.6) + 0.6 * Math.sin(q * 0.089 + 2.1);
    if (b > -0.05) dunst(k, x, y + 1 + b * 1.6, z + 3, 13 + b * 9, 3.4 + b * 4, 0.34 + b * 0.36);
  }
}
/** Auslaufende Schulter an einem Ende der Welle. */
export function wellenschulter(k: Kit, x: number, richtung: 1 | -1, fuss: number, kamm: number, hinten: number, y: number, meer: number, weit = 46): void {
  const n = 14, rows = 12, prof = (t: number): [number, number] => {
    // Profil quer durch die Welle: Hohlkehle bis zum Kamm, dann der Rücken.
    if (t < 0.45) { const a = (t / 0.45) * (Math.PI / 2); return [fuss + (kamm - fuss) * Math.sin(a), y * (1 - Math.cos(a))]; }
    if (t < 0.6) return [kamm + ((t - 0.45) / 0.15) * 5, y];
    const q = (t - 0.6) / 0.4; return [kamm + 5 + (hinten - kamm - 5) * q, y * (0.5 + 0.5 * Math.cos(q * Math.PI))];
  };
  const P = (i: number, j: number): P3 => {
    const [z, h] = prof(j / rows), a = 1 - (i / n) ** 1.3;
    return [x + richtung * weit * (i / n), meer - 0.2 + (h - meer + 0.2) * a * a * (3 - 2 * a), z + (i / n) * 7];
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const c: [P3, P3, P3, P3] = [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)];
    k.poly('woge', richtung > 0 ? c : [c[1], c[0], c[3], c[2]], [[0, 0], [1, 0], [1, 1], [0, 1]], '#ffffff', { normal: [0, 0.7, -0.7], shadow: false });
  }
}

/** Vor der alten Umgebung: Platz für Dächer, Felsen und Leinen der weiten Welt freihalten. */
export function platzFrei(k: Kit, built: BuiltLevel): void {
  const w = weitOf(built.def);
  if (!w) return;
  k.sperren = w.primitives.flatMap((p) => (p.kind === 'box' && p.height > 1 && !p.id.startsWith('C-WOHN') ? [{ ...p.rect, y0: p.y0 <= 1 ? -9 : p.y0 - 2 }] : []));
  // Arroyo: im Süden stehen jetzt Straße und Studios, wo vorher die alte Ladenzeile war (Bodenplatten bleiben).
  if (built.def.id === 'arroyo') k.sperren = [...k.sperren, { x0: -60, z0: 100.4, x1: 200, z1: 146, y0: 0.2 }];
  // Canggu: die neue Straße im Norden liegt auf den alten Reisfeldern.
  if (built.def.id === 'canggu') k.sperren = [...k.sperren, { x0: -10, z0: -10.6, x1: 190, z1: -2.4, y0: -9 }];
  k.leinen = w.rails.filter((r) => (r.zug ?? r.strom) !== undefined && r.kind === 'rail').flatMap((r) => r.points.map((p): P3 => [p.x, p.y, p.z]));
}

const SEITEN = { n: 'north', s: 'south', w: 'west', o: 'east' } as const;
export type Dachhaus = {
  readonly tint: Tint; readonly seed: number; readonly wall?: LookId; readonly trim?: Tint; readonly awn?: Tint; readonly sims?: Tint;
  /** Seiten mit echten Fenstern, die übrigen bekommen eine einfache Fassade. */
  readonly front?: string; readonly kranz?: Tint; readonly stock?: number; readonly fern?: LookId; readonly breite?: number;
  /** Obergeschosse mit Balkonen und Glastüren statt einfacher Fenster. */
  readonly hotel?: Resort;
};

/** Regenrinne unter dem Gesims, Fallrohre an den Ecken, lose Leitungen von Kasten zu Kasten. Alles unter der befahrbaren Kante. */
function installation(k: Kit, f: Frame, w: number, H: number, seed: number): void {
  if (w < 3 || H < 2.8) return;
  const r = rng(seed * 59 + 13), y = H - 0.58, ton = (['#4a4c4e', '#6d675c', '#7b8583'] as const)[seed % 3]!;
  // Lose Kabel: wenige Stücke, dreikantig, aus Spielentfernung nicht zu unterscheiden
  const kabel = (p: P3, q: P3, tief: number, d: number): void => k.tube('wire', [0, 0.28, 0.72, 1].map((t): P3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * tief * t * (1 - t), p[2] + (q[2] - p[2]) * t]), d, 3, '#2b2926', { cap: false });
  k.requisit(() => {
    k.tube('steel', [f.p(-0.12, y, 0.13), f.p(w + 0.12, y - 0.05, 0.13)], 0.075, 5, ton);
    for (const a of w > 12 ? [0.16, w - 0.16, w * (0.35 + r() * 0.3)] : [seed % 2 ? 0.16 : w - 0.16]) downspout(k, f, a, 0, y, ton);
    let a = 0.6 + r() * 1.5, h = Math.min(y - 0.4, 3.1 + r() * 0.5);
    for (let i = 0; a < w - 1.6 && i < 4; i++) {
      const b = Math.min(w - 0.4, a + 3 + r() * 3.6), hb = Math.min(y - 0.35, Math.max(2.9, h + (r() - 0.5) * 0.9));
      kabel(f.p(a, h, 0.17), f.p(b, hb, 0.17), 0.12 + r() * 0.22, 0.014);
      if (r() < 0.45) kabel(f.p(a, h - 0.08, 0.19), f.p(b, hb - 0.05, 0.19), 0.2 + r() * 0.25, 0.01);
      if (r() < 0.45) k.box('steel', f, b - 0.11, b + 0.11, hb - 0.16, hb + 0.16, 0, 0.17, '#8b8d84', 'b');
      a = b; h = hb;
    }
  });
}

/** Haus unter einem befahrbaren Dach. Die Wände stehen knapp vor dem Körper, das Gesims endet unter der Dachkante. */
export function dachhaus(k: Kit, r: Rechteck & { readonly y0: number; readonly y: number }, s: Dachhaus): void {
  const H = r.y - Math.max(0, r.y0) - 0.06, V = 0.28, y0 = Math.max(0, r.y0), q = rng(s.seed * 41 + 3), st = s.stock ?? 3.5;
  for (const [c, f] of Object.entries(SEITEN)) {
    const w = (c === 'n' || c === 's' ? r.x1 - r.x0 : r.z1 - r.z0) + 2 * V, fr = wallFrame(f, r.x0 - V, r.z0 - V, r.x1 + V, r.z1 + V, y0);
    if (!(s.front ?? 'nswo').includes(c)) {
      k.quad(s.fern ?? 'facB', [fr.p(0, 0, 0), fr.p(w, 0, 0), fr.p(w, H, 0), fr.p(0, H, 0)], s.tint, [Math.floor(q() * 5) * 3.5, 0], { shadow: false });
      k.box('stucco', fr, -0.1, w + 0.1, H - 0.45, H - 0.02, -0.28, 0.14, s.sims ?? scale(s.tint, 1.08), 'b');
      installation(k, fr, w, H, s.seed + c.charCodeAt(0));
      continue;
    }
    const n = Math.max(2, Math.round((w - 1.6) / (s.breite ?? 4.4))), step = (w - 1.6) / n, floors = Math.max(1, Math.floor((H - 1) / st)), bays: Bay[] = [];
    for (let l = 0; l < floors; l++) for (let i = 0; i < n; i++) {
      const a = 0.8 + i * step, y = l * st;
      if (l === 0) {
        const z = q();
        if (z < 0.6) bays.push({ kind: 'shop', a0: a + 0.35, a1: a + step - 0.35, y0: 0.1, y1: 2.85, ...(s.trim ? { trim: s.trim } : {}), ...(s.awn && q() < 0.7 ? { awning: { drop: 0.7, out: 1.2, tint: s.awn } } : {}) });
        else if (z < 0.85) bays.push({ kind: 'shutter', a0: a + 0.45, a1: a + step - 0.45, y0: 0.05, y1: 2.85, trim: (['#8a9a96', '#9d8f79', '#5f7f86'] as const)[Math.floor(q() * 3)]!, ...(q() < 0.5 ? { art: (['g1', 'g2', 'g3', 'g4'] as const)[Math.floor(q() * 4)]! } : {}) });
        else bays.push({ kind: 'door', a0: a + step / 2 - 0.55, a1: a + step / 2 + 0.55, y0: 0.05, y1: 2.3, ...(s.trim ? { trim: s.trim } : {}) });
      } else if (!s.hotel) bays.push({ kind: 'window', a0: a + step * 0.22, a1: a + step * 0.78, y0: y + 0.95, y1: y + 2.6, sill: true, ...(s.trim ? { trim: s.trim } : {}) });
    }
    facade(k, fr, w, H, { wall: s.wall ?? 'stucco', tint: s.tint, depth: 0.24, bays, plinth: { h: 0.6, mat: 'concRaw', tint: '#b5a68f' }, bands: [{ y: 3.2, h: 0.24, out: 0.12, tint: s.sims ?? scale(s.tint, 1.08) }] }, s.seed);
    k.box('stucco', fr, -0.1, w + 0.1, H - 0.5, H - 0.02, -0.28, 0.16, s.sims ?? scale(s.tint, 1.08), 'b');
    installation(k, fr, w, H, s.seed + c.charCodeAt(0) * 3);
    // Klimakästen unter manchen Fenstern, an hohen Häusern eine Feuertreppe
    if (!s.hotel && floors > 1) k.requisit(() => { for (const [i, b] of bays.entries()) if (b.kind === 'window' && (i * 5 + s.seed) % 4 === 0) klimakasten(k, fr, (b.a0 + b.a1) / 2, b.y0 - 0.68); });
    if (!s.hotel && floors > 2 && w > 14) k.requisit(() => technik(k, fr, w, 0, floors, st, s.seed + c.charCodeAt(0), true, false));
    // Ziegelkranz unter der Dachkante; das Dach selbst bleibt Fahrfläche
    if (s.kranz) { k.quad('roofTile', [fr.p(-1, H - 1.25, 1), fr.p(w + 1, H - 1.25, 1), fr.p(w, H - 0.5, 0.1), fr.p(0, H - 0.5, 0.1)], s.kranz); k.box('teak', fr, -1, w + 1, H - 1.37, H - 1.25, 0.9, 1, '#6a4a33', ''); }
    if (s.hotel && floors > 1) geschosse(k, fr, w, { y0: st, n: floors - 1, st, unten: false, tief: 1 }, s.hotel, q);
  }
}

/** Gitterträger unter einer geraden Leine: Kranausleger. Die Leine selbst ist der Obergurt. */
export function ausleger(k: Kit, a: P3, b: P3, h: number, w: number, tint: Tint): void {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), d: P3 = [(b[0] - a[0]) / L, 0, (b[2] - a[2]) / L], n = Math.round(L / 3.2);
  const P = (t: number, u: number, y: number): P3 => [a[0] + (b[0] - a[0]) * t - d[2] * u, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t + d[0] * u];
  for (const e of [-1, 1]) k.tube('steel', [P(0, (e * w) / 2, -h), P(1, (e * w) / 2, -h * 0.72)], 0.11, 6, tint);
  k.tube('steel', [P(0, 0, -0.14), P(1, 0, -0.14)], 0.09, 6, tint);
  for (let i = 0; i < n; i++) {
    const t = i / n, m = (i + 0.5) / n, u = (i + 1) / n, y = (q: number): number => -h * (1 - 0.28 * q);
    for (const e of [-1, 1]) {
      k.tube('wire', [P(t, (e * w) / 2, y(t)), P(m, 0, -0.14)], 0.05, 4, tint, { cap: false });
      k.tube('wire', [P(m, 0, -0.14), P(u, (e * w) / 2, y(u))], 0.05, 4, tint, { cap: false });
    }
    k.tube('wire', [P(t, w / 2, y(t)), P(u, -w / 2, y(u))], 0.04, 4, tint, { cap: false });
    k.tube('wire', [P(t, w / 2, y(t)), P(t, -w / 2, y(t))], 0.04, 4, tint, { cap: false });
  }
}

/** Viereckiger Gittermast. */
export function gittermast(k: Kit, x: number, z: number, y0: number, y1: number, w: number, tint: Tint): void {
  const n = Math.round((y1 - y0) / w), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  c.forEach(([u, v], j) => {
    k.tube('steel', [[x + (u * w) / 2, y0, z + (v * w) / 2], [x + (u * w) / 2, y1, z + (v * w) / 2]], 0.11, 6, tint);
    const [u2, v2] = c[(j + 1) % 4]!;
    for (let i = 0; i < n; i++) {
      const ya = y0 + ((y1 - y0) * i) / n, yb = y0 + ((y1 - y0) * (i + 1)) / n, e = i % 2 ? [u2, v2, u, v] : [u, v, u2, v2];
      k.tube('wire', [[x + (e[0]! * w) / 2, ya, z + (e[1]! * w) / 2], [x + (e[2]! * w) / 2, yb, z + (e[3]! * w) / 2]], 0.05, 4, tint, { cap: false });
      k.tube('wire', [[x + (u * w) / 2, yb, z + (v * w) / 2], [x + (u2 * w) / 2, yb, z + (v2 * w) / 2]], 0.04, 4, tint, { cap: false });
    }
  });
}

/** Schleudern sichtbar machen: Hydrant oder Schacht mit Wassersäule, Trampolin mit buntem Tuch, Rampe mit Pfeilen; darüber eine Lichtspur nach oben. */
export function schleudern(k: Kit, built: BuiltLevel, farben: readonly [Tint, Tint]): void {
  for (const l of built.def.launchers ?? []) {
    if (l.meer !== undefined) continue; // das offene Meer zeichnet die Karte selbst
    const x = (l.rect.x0 + l.rect.x1) / 2, z = (l.rect.z0 + l.rect.z1) / 2, y = l.y, r = (l.rect.x1 - l.rect.x0) / 2;
    const ring = (q: number, h: number, n = 28): P3[] => Array.from({ length: n + 1 }, (_, i): P3 => [x + Math.cos((i / n) * Math.PI * 2) * q, y + h, z + Math.sin((i / n) * Math.PI * 2) * q]);
    if (built.def.id === 'laternenbucht') { /* hier hebt eine Riesenlaterne, kein Dampf (eigenheit/laternenbucht.ts) */ } else if (l.kind === 'geysir') {
      for (const [h, w, s] of [[1.6, 2.2, 1], [4.4, 2.8, 0.9], [7.6, 3.6, 0.7], [10.8, 5, 0.5], [13, 7, 0.36]] as const) dunst(k, x, y + h, z, w, 4.6, s);
      const p = ring(r * 1.25, 0.012, 20);
      for (let i = 0; i < 20; i++) k.poly('paddy', [[x, y + 0.012, z], p[i + 1]!, p[i]!], [[0, 0], [1, 0], [1, 1]], [1.8, 1.8, 1.8], { normal: [0, 1, 0], shadow: false });
      k.tube('steel', ring(0.42, 0.01, 14), 0.035, 5, '#6d6a62', { cap: false });
    } else if (l.kind === 'trampolin') {
      k.tube('paint', ring(r, 0.01), 0.075, 7, farben[0], { cap: false });
      const p = ring(r * 0.96, 0.07, 24);
      for (let i = 0; i < 24; i++) k.poly('cloth', [[x, y + 0.05, z], p[i + 1]!, p[i]!], [[0, 0], [1, 0], [1, 1]], farben[Math.floor(i / 3) % 2]!, { normal: [0, 1, 0], shadow: false });
    } else {
      for (let i = 0; i < 3; i++) for (const e of [-1, 1]) {
        const a = z + r - 0.3 - i * 0.95;
        k.quad('paint', e < 0 ? [[x - r * 0.8, y + 0.02, a], [x, y + 0.02, a - 0.8], [x, y + 0.02, a - 1.15], [x - r * 0.8, y + 0.02, a - 0.35]] : [[x, y + 0.02, a - 0.8], [x + r * 0.8, y + 0.02, a], [x + r * 0.8, y + 0.02, a - 0.35], [x, y + 0.02, a - 1.15]], farben[i % 2]!, [0, 0], { shadow: false });
      }
      k.tube('paint', ring(r * 1.05, 0.05), 0.06, 6, farben[0], { cap: false });
    }
    for (let i = 0; i < 9; i++) k.halo([x + ((l.to.x - x) * i) / 60, y + 1.5 + i * 1.5, z + ((l.to.z - z) * i) / 60], 1.3 - i * 0.07, farben[i % 2]!, 0.7 - i * 0.05);
  }
}

/** Flecken und Bahnen auf Dächern, flach, damit nichts im Weg steht. */
export function dachflecken(k: Kit, r: Rechteck & { readonly y: number }, seed: number, tints: readonly Tint[]): void {
  const q = rng(seed * 7 + 1), n = Math.round(((r.x1 - r.x0) * (r.z1 - r.z0)) / 95);
  for (let i = 0; i < n; i++) patch(k, r.x0 + 3 + q() * (r.x1 - r.x0 - 6), r.y, r.z0 + 3 + q() * (r.z1 - r.z0 - 6), 1.4 + q() * 4.5, 1 + q() * 2.4, q() < 0.7 ? 0 : 90, tints[Math.floor(q() * tints.length)]!);
}

/** Grün an einer Felskante: Büsche und Ranken hängen über den Rand. Lücken bleiben, wo Sprünge landen, ist alles unter der Kante. */
export function felsgruen(k: Kit, r: Rechteck, y: number, seed: number, dichte = 1, tief = 7, raus = 0): void {
  const q = rng(seed * 31 + 5), lx = r.x1 - r.x0, lz = r.z1 - r.z0, U = 2 * (lx + lz);
  for (let i = 0; i < U * 1.5 * dichte; i++) {
    let t = q() * U, x = r.x0, z = r.z0, nx = 0, nz = -1;
    if (t < lx) x += t; else if ((t -= lx) < lz) { x = r.x1; z += t; nx = 1; nz = 0; } else if ((t -= lz) < lx) { x += t; z = r.z1; nz = 1; } else { z += t - lx; nx = -1; nz = 0; }
    const d = q() ** 1.7 * tief, a = 0.35 + raus + d * 0.07 + q() * 0.35;
    strauch(k, x + nx * a, y - 0.7 - d, z + nz * a, 1.2 + q() * 1.5, i + seed * 100, q() < 0.16 ? 'fern' : 'broad', 1);
    if (d < 1.2) k.fundus((['busch_a', 'busch_c', 'baum_d', 'busch_b'] as const)[i % 4]!, [x + nx * (a + 0.5), y - 0.9, z + nz * (a + 0.5)], { dreh: i * 77, mass: (i % 4 === 2 ? 0.45 : 1.1) + q() * 0.5, farbe: [1.2, 1.3, 1] });
    if (q() < 0.1) for (let j = 0, m = 2 + Math.floor(q() * 3); j < m; j++) strauch(k, x + nx * (a + 0.1 + j * 0.06), y - 1.1 - j * 0.85, z + nz * (a + 0.1 + j * 0.06), 1.05 - (j / m) * 0.6, i + j * 7 + seed, 'broad');
  }
}

/** Fels aus mehreren Säulen: der befahrbare Block in der Mitte, niedrigere Nebenfelsen lehnen daran und brechen die Kastenform. */
export function felsgruppe(k: Kit, r: Rechteck, y0: number, y1: number, seed: number, o: Parameters<typeof felsmantel>[5] = {}): void {
  const q = rng(seed * 17 + 9), lx = r.x1 - r.x0, lz = r.z1 - r.z0;
  felsmantel(k, r, y0, y1, seed, o);
  felsgruen(k, r, y1, seed, 1, Math.min(9, (y1 - y0) * 0.35), Math.max(0, (o.amp ?? 1.5) - 1.3) * 0.75); // stark gebeulter Fels verschluckt sonst das Grün
  // Zu den Ecken hin wächst Gebüsch über die Oberkante hinaus, gut zwei Meter vor der Kante: gegen den Himmel keine gerade Linie
  if (o.ecken) for (let i = 0; i < 168; i++) {
    // Die ersten sitzen an den Ecken, die späteren rücken zur Mitte: Die Oberkante läuft in Büscheln aus
    const e = i % 4, l = e % 2 ? lz : lx, t = q() ** (i < 100 ? 1.6 : 0.8) * 0.38 * l, a = i % 8 < 4 ? t : l - t, d = 1.7 + q() * 1.5, s = (1.5 + q() * 1.9) * (i % 9 === 4 ? 1.5 : 1), y = y1 - 0.4 - (d - 1.7) * 0.4;
    const x = e === 0 || e === 2 ? r.x0 + a : e === 1 ? r.x1 + d : r.x0 - d, z = e === 1 || e === 3 ? r.z0 + a : e === 0 ? r.z0 - d : r.z1 + d;
    if (q() < 0.3) tuft(k, x, y + 0.35, z, 0.7 + q() * 0.5, i, 'grass'); else strauch(k, x, y, z, s, i + seed * 13, q() < 0.12 ? 'bougain' : 'broad', 1);
  }
  if (o.ecken) for (const [x, z, u, v] of [[r.x0, r.z0, -1, -1], [r.x1, r.z0, 1, -1], [r.x1, r.z1, 1, 1], [r.x0, r.z1, -1, 1]] as const) for (let i = 0; i < 4; i++) {
    const g = 0.9 + q() * 0.9, e = i % 2, a = i < 2 ? 0 : 1.6 + q() * 2.4; // nur außerhalb der Fahrfläche
    const w = 1.05 + g * 1.1; // die Kante selbst wird gegrindet und bleibt frei
    boulder(k, x + u * (w - (e ? a + w : 0)), y1 - 0.55 * g, z + v * (w - (e ? 0 : a + w)), g * 1.25, seed * 9 + i + u * 3 + v, 'limestone');
    strauch(k, x + u * (w - (e ? a + w + 1 : 0)), y1 - 0.4, z + v * (w - (e ? 0 : a + w + 1)), 1.6 + q() * 1.4, i + seed * 3, 'broad', 1);
  }
  const n = Math.round((lx + lz) / 11);
  for (let i = 0; i < n; i++) {
    const seite = i % 4, t = 0.1 + q() * 0.8, w = 3.5 + q() * 4.5, d = 2.5 + q() * 4, h = y0 + (y1 - y0) * (0.35 + q() * 0.5);
    const cx = seite === 0 ? r.x0 - d * 0.5 : seite === 1 ? r.x1 + d * 0.5 : r.x0 + lx * t, cz = seite === 2 ? r.z0 - d * 0.5 : seite === 3 ? r.z1 + d * 0.5 : r.z0 + lz * t;
    const f = { x0: cx - w / 2, x1: cx + w / 2, z0: cz - w / 2, z1: cz + w / 2 };
    felsmantel(k, f, y0, h, seed * 10 + i, { ...o, amp: 1.2, vor: 0.4, ...(o.pfeiler ? { pfeiler: o.pfeiler * 0.45 } : {}) });
    k.quad('grass', [[f.x0, h - 0.3, f.z1], [f.x1, h - 0.3, f.z1], [f.x1, h - 0.3, f.z0], [f.x0, h - 0.3, f.z0]], '#8f9c62');
    for (let j = 0; j < 9; j++) strauch(k, f.x0 + q() * w, h - 0.3, f.z0 + q() * w, 1.1 + q() * 1.5, j + i * 20 + seed, 'broad');
  }
}

export type Dachbild = 'sonne' | 'feld' | 'parken' | 'heli' | 'streifen' | 'teppich' | 'wellen' | 'schach';
/** Große flache Malerei auf einem Dach: gibt jeder Fläche ein Gesicht und zeigt den Weg zur Kante. */
export function dachbild(k: Kit, r: Rechteck & { readonly y: number }, art: Dachbild, c: readonly [Tint, Tint, Tint], x0 = r.x0 + 2, z0 = r.z0 + 7, x1 = r.x1 - 7, z1 = r.z1 - 2): void {
  const y = r.y + 0.011, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, R = Math.min(w, d) / 2;
  const q = (a: number, b: number, u: number, v: number, t: Tint, h = 0): void => { const s = Math.min(u - a, v - b) < 0.5 ? 0.45 : 0; k.poly('coat', [[a, y + h, v], [u, y + h, v], [u, y + h, b], [a, y + h, b]], [[s, s], [1 - s, s], [1 - s, 1 - s], [s, 1 - s]], t, { normal: [0, 1, 0], shadow: false }); };
  const ring = (cx: number, cz: number, r0: number, r1: number, t: Tint, h: number, a0 = 0, a1 = 6.2832): void => {
    const n = Math.max(3, Math.round((a1 - a0) * 8));
    for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, P = (e: number, g: number): P3 => [cx + Math.cos(e) * g, y + h, cz + Math.sin(e) * g]; const u = r1 - r0 < 0.5 ? 0.45 : 0.04, v = r0 === 0 ? 0.5 : u; k.poly('coat', [P(b, r0), P(b, r1), P(a, r1), P(a, r0)], [[v, 0.5], [1 - u, 0.5], [1 - u, 0.5], [v, 0.5]], t, { normal: [0, 1, 0], shadow: false }); }
  };
  if (art === 'sonne') { ring(mx, mz, 0, R * 0.42, c[0], 0); for (let i = 0; i < 14; i++) ring(mx, mz, R * 0.5, R * (i % 2 ? 0.98 : 0.8), i % 2 ? c[1] : c[2], 0, (i * 6.2832) / 14, ((i + 0.62) * 6.2832) / 14); }
  else if (art === 'feld') { q(x0, z0, x1, z1, c[0]); for (const e of [x0, mx - 0.07, x1 - 0.14]) q(e, z0, e + 0.14, z1, c[1], 0.004); for (const e of [z0, z1 - 0.14]) q(x0, e, x1, e + 0.14, c[1], 0.004); ring(mx, mz, R * 0.34 - 0.14, R * 0.34, c[1], 0.004); for (const [a, s] of [[x0, 0], [x1, Math.PI]] as const) { ring(a, mz, 0, R * 0.5, c[2], 0.003, s - 1.5708, s + 1.5708); ring(a, mz, R * 0.78, R * 0.78 + 0.14, c[1], 0.004, s - 1.5708, s + 1.5708); } }
  else if (art === 'parken') { for (let a = x0; a <= x1; a += 3) { q(a, z0, a + 0.14, z0 + 5.4, c[0]); q(a, z1 - 5.4, a + 0.14, z1, c[0]); } for (let a = x0 + 4; a < x1 - 4; a += 9) { q(a, mz - 0.18, a + 2.6, mz + 0.18, c[1]); k.poly('coat', [[a + 2.6, y, mz + 0.7], [a + 4, y, mz], [a + 2.6, y, mz - 0.7]], [[0.4, 0.4], [0.6, 0.4], [0.5, 0.6]], c[1], { normal: [0, 1, 0], shadow: false }); } }
  else if (art === 'heli') { ring(mx, mz, R * 0.84, R * 0.94, c[0], 0); ring(mx, mz, 0, R * 0.8, c[2], 0); for (const e of [-1, 1]) q(mx + e * R * 0.3 - R * 0.07, mz - R * 0.42, mx + e * R * 0.3 + R * 0.07, mz + R * 0.42, c[1], 0.004); q(mx - R * 0.24, mz - R * 0.07, mx + R * 0.24, mz + R * 0.07, c[1], 0.005); }
  else if (art === 'streifen') { const n = 6; for (let i = 0; i < n; i++) q(x0, z0 + (d * i) / n, x1, z0 + (d * (i + 0.55)) / n, c[i % 3]!); }
  else if (art === 'teppich') { q(x0, z0, x1, z1, c[0]); q(x0 + 0.7, z0 + 0.7, x1 - 0.7, z1 - 0.7, c[1], 0.003); q(x0 + 1.3, z0 + 1.3, x1 - 1.3, z1 - 1.3, c[0], 0.006); for (let a = x0 + 4; a < x1 - 3; a += 5.2) k.poly('coat', [[a - 2, y + 0.009, mz], [a, y + 0.009, mz + d * 0.24], [a + 2, y + 0.009, mz], [a, y + 0.009, mz - d * 0.24]], [[0, 0], [1, 0], [1, 1], [0, 1]], c[2], { normal: [0, 1, 0], shadow: false }); }
  else if (art === 'wellen') { for (let i = 0; i < 5; i++) { const n = 26, W = (a: number): number => z0 + d * (0.12 + i * 0.19) + Math.sin(a * 0.42 + i * 0.9) * d * 0.055, b = d * 0.07; for (let j = 0; j < n; j++) { const a = x0 + (w * j) / n, e = x0 + (w * (j + 1)) / n; k.poly('coat', [[a, y, W(a) + b], [e, y, W(e) + b], [e, y, W(e) - b], [a, y, W(a) - b]], [[0.5, 0.02], [0.5, 0.02], [0.5, 0.98], [0.5, 0.98]], c[i % 3]!, { normal: [0, 1, 0], shadow: false }); } } }
  else { const n = Math.round(w / 3), m = Math.round(d / 3); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2) q(x0 + (w * i) / n, z0 + (d * j) / m, x0 + (w * (i + 1)) / n, z0 + (d * (j + 1)) / m, c[(i * 3 + j) % 3]!); }
}

/** Felsentor im Meer: ein Bogen quer zur x-Achse, Öffnung `halb` breit nach beiden Seiten, Scheitel bei `hoch`. */
export function felsentor(k: Kit, x: number, z: number, halb: number, hoch: number, y0: number, dick: number, seed: number): void {
  const n = 104, m = 38, r = rng(seed), ph = Array.from({ length: 8 }, () => r() * 6.283), H = hoch - y0;
  const f = (a: number, b: number, s: number): number => { let v = 0; for (let i = 0; i < 8; i++) v += Math.sin(a * (2.1 + i * 2.7) + ph[i]! + b * (1.3 + i * 1.9) * s) / (1 + i * 0.7); return v; };
  const streu = (i: number, q: number): number => { const v = Math.sin(i * 127.1 + q * 311.7 + seed) * 43758.5453; return v - Math.floor(v); };
  // Mittellinie: senkrechte Beine, darüber ein flacher, leicht schiefer Bogen.
  const M = (t: number): [number, number] => { const b = 0.3; if (t < b) return [-1, (t / b) * 0.52]; if (t > 1 - b) return [1, ((1 - t) / b) * 0.52]; const a = Math.PI * (1 - (t - b) / (1 - 2 * b)); return [Math.cos(a), 0.52 + (0.45 + 0.05 * Math.cos(a)) * Math.sin(a)]; };
  /** Bank im Gestein an einer Stelle: jede Schicht steht anders weit vor, dazwischen liegt eine Fuge. */
  const bank = (y: number, q: number): { stufe: number; fuge: number; nr: number } => { const t = (y + q * 0.09 + 1.1 * Math.sin(q * 0.13 + 1)) / 3.4, nr = Math.floor(t), u = t - nr, block = Math.floor(q / 6.5 + streu(nr, 3) * 2); return { stufe: (streu(nr, 1) - 0.45) * 2.3 + (streu(nr, block + 7) - 0.5) * 2, fuge: Math.max(0, 1 - Math.min(u, 1 - u) / 0.17), nr }; };
  const roh = (i: number, j: number): { p: P3; aussen: number; oben: number } => {
    const t = i / n, [u, v] = M(t), [u0, v0] = M(Math.max(0, t - 0.02)), [u1, v1] = M(Math.min(1, t + 0.02)), tz = (u1 - u0) * halb * 1.45, ty = (v1 - v0) * H, l = Math.hypot(tz, ty) || 1;
    const a = ((j % m) / m) * 6.2832, c = Math.cos(a), s = Math.sin(a), fuss = 1 - Math.min(1, v / 0.52), g = 0.09 * f(t * 5, c * 0.8, 0.5);
    // Außen laden die Schultern kantig aus, das nimmt dem Tor die Halbkugel; innen bleibt die Öffnung frei.
    const schulter = c > 0 ? 1 + c * (0.62 * Math.max(0, 1 - Math.abs(Math.abs(u) - 0.8) / 0.32) * (u < 0 ? 1.25 : 0.8) + 0.16 * f(t * 9 + 2, 0, 0)) : 1;
    let w = halb * 0.4 * (1 + fuss * 0.5 + g) * schulter, d = (dick / 2) * (1 + fuss * 0.4 + g * 1.2);
    const y = y0 + v * H + (Math.abs(tz) / l) * c * w, b = bank(y, z + u * halb * 1.45 + s * d * 1.7), v2 = b.stufe - b.fuge * 1.5;
    w += c > 0 ? v2 : Math.min(0.3, v2); d += v2;
    const e = Math.sign(c) * Math.abs(c) ** 0.6 * w, q = Math.sign(s) * Math.abs(s) ** 0.6 * d;
    return { p: [x + q, y0 + v * H + (Math.abs(tz) / l) * e, z + u * halb * 1.45 + (-ty / l) * e * (tz < 0 ? -1 : 1)], aussen: c, oben: Math.abs(tz) / l * c };
  };
  const netz = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m }, (_, j) => roh(i, j)));
  const P = (i: number, j: number): P3 => netz[Math.max(0, Math.min(n, i))]![((j % m) + m) % m]!.p;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const c = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)] as const, y = (c[0][1] + c[2][1]) / 2, zz = (c[0][2] + c[2][2]) / 2, b = bank(y, zz + (c[0][0] - x) * 1.7), nass = Math.max(0, 1 - (y - y0) / 14);
    // Helle und graue Bänke wechseln, Fugen sind dunkel, unter Vorsprüngen laufen schwarze Regenfahnen; am Wasser ist der Fels nass.
    const fahne = Math.max(0, Math.sin(zz * 1.3 + 2 * Math.sin(zz * 0.37)) - 0.45) * 0.42 * (0.5 + 0.5 * Math.sin(y * 0.21 + zz)), hell = (0.6 + 0.3 * streu(b.nr, 5)) * (1 - b.fuge * 0.42) * (1 - fahne) * (1 - nass * 0.5), grau = 0.4 + 0.6 * streu(b.nr, 9);
    k.quad('limestone', c, [hell, hell * (0.97 + 0.015 * grau), hell * (0.9 + 0.09 * grau)], [j * 1.7, i * 1.6]);
  }
  // Bewuchs: eine geschlossene Krone obenauf, dazu wenige Polster auf den Bänken, von denen Ranken hängen
  const gruen = (p: P3, s: number, i: number): void => { const g = 0.62 + r() * 0.4; k.fundus((['busch_a', 'busch_c', 'busch_b', 'busch_d'] as const)[i & 3]!, [p[0], p[1] - 0.3 * s, p[2]], { dreh: r() * 360, mass: s, farbe: [g * 0.96, g, g * 0.76] }); };
  for (let i = Math.round(n * 0.27); i < n * 0.73; i++) for (let j = -8; j <= 8; j++) {
    const o = netz[i]![(j + m) % m]!;
    if (o.oben > 0.62 && r() < 0.42) gruen(o.p, 1.6 + r() * 1.7, i + j + 40);
  }
  for (const [t, j0, zahl] of [[0.3, 7, 13], [0.42, 9, 10], [0.64, 8, 15], [0.71, 6, 9], [0.36, -8, 11], [0.6, -8, 12]] as const) for (let i = 0; i < zahl; i++) {
    const q = P(Math.round(t * n + (r() - 0.5) * 7), j0 + Math.round((r() - 0.5) * 3)), lang = 2 + r() * 8, raus = Math.sign(q[0] - x) * 0.5;
    gruen([q[0] + raus, q[1], q[2]], 1 + r() * 1.3, i);
    for (let h = 0.8; h < lang; h += 0.75) strauch(k, q[0] + raus * 1.5, q[1] - h, q[2] + Math.sin(h * 1.3 + i) * 0.25, 0.95 - (h / lang) * 0.5, i * 31 + Math.round(h * 4), 'fern', 1);
  }
}

/** Nasser Strand bei Ebbe: spiegelnde Wasserfilme mit weichem Rand, dazwischen gerippelter Sand. */
export function wattfilm(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, seed: number, anteil = 0.1): void {
  carpet(k, 'paddy', [x0, z0, x1, z1], y + 0.012, (x, z) => wob(x * 0.35 + seed, z * 0.7, 0.8) + wob(x * 1.1, z * 1.6 + seed, 0.25) - 0.35 + anteil * 4 + ((z - z0) / (z1 - z0)) * 0.7, { res: 1.6, tint: [1.7, 1.7, 1.75] });
}

/**
 * Karstturm im Meer: steile zerfurchte Wände, unten vom Wasser ausgewaschen, auf Bändern und Kuppe bewachsen. s = halbe Breite grob, Höhe 2 bis 3 s.
 * form = [Höhe mal, Länge mal, Drehung in Grad, Gefälle längs]: aus dem Turm wird ein Rücken, der zu einer Seite abfällt.
 */
export function karstturm(k: Kit, x: number, z: number, s: number, meer: number, seed: number, form: readonly [number, number, number, number] = [1, 1, 0, 0]): void {
  const [fh, fl, fd, ff] = form, fc = Math.cos((fd * Math.PI) / 180), fs = Math.sin((fd * Math.PI) / 180);
  const r = rng(seed * 13 + 5), hoch = (2 + r() * 1.1) * fh;
  const teile = ([[0, 0, s, s * hoch], [s * (0.75 + r() * 0.35), s * (r() - 0.5), s * 0.72, s * hoch * (0.45 + r() * 0.3)]] as const).slice(0, s > 7.5 ? 2 : 1);
  for (const [q, [dx, dz, R, H]] of teile.entries()) {
    const n = q || s < 7.5 ? 15 : 22, rows = q || s < 7.5 ? 9 : 12, p = Array.from({ length: 6 }, () => r() * 6.283);
    const at = (i: number, j: number): P3 => {
      const a = ((i % n) / n) * 6.283, t = j / rows;
      // Senkrechte Rippen, Bänder in der Höhe, runde Kuppe; am Wasser eine Hohlkehle
      const rippe = 0.16 * Math.sin(a * 3 + p[0]!) + 0.11 * Math.sin(a * 5 + p[1]! + t * 1.6) + 0.07 * Math.sin(a * 9 + p[2]! + t * 3);
      const band = 0.05 * Math.sin(t * 17 + p[3]! + Math.sin(a * 2 + p[4]!) * 1.4), h = Math.sin((i % n) * 91.7 + j * 47.3 + seed) * 0.05;
      const w = R * (1 - 0.18 * t - 0.82 * t ** 6 - 0.2 * Math.exp(-t * 16) + (rippe + band + h) * (1 - t ** 6));
      const la = dx * fl + Math.cos(a) * w * fl, qu = dz + Math.sin(a) * w;
      return [x + la * fc - qu * fs, meer - 1 + (H + 1) * (1 - (1 - t) ** 1.15) * (1 + (0.1 * Math.sin(a * 2 + p[5]!) + 0.05 * Math.sin(a * 5 + p[2]!)) * t * (1 - t ** 8)) * (1 - ff * t * Math.max(-0.6, Math.min(1.4, la / (R * fl)))), z + la * fs + qu * fc];
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const a = at(i + 1, j), b = at(i, j), c = at(i, j + 1), d = at(i + 1, j + 1), u = (i / n) * R * 6, u1 = ((i + 1) / n) * R * 6, v = (j / rows) * H, v1 = ((j + 1) / rows) * H, g = (j < 1 ? 0.2 : j < 2 ? 0.52 : 0.66) + r() * (j < 1 ? 0.05 : 0.2), f: Tint = [g * 0.95, g * 0.96, g]; // blauer als rot: daran erkennt der Fels in surfaces.ts den Karstturm und lässt ihn zuwachsen
      k.poly('limestone', [a, b, c], [[u1, v], [u, v], [u, v1]], f);
      if (j + 1 < rows) k.poly('limestone', [a, c, d], [[u1, v], [u, v1], [u1, v1]], f);
    }
    // Die Kuppe trägt dichten Wald, die Bänder darunter einzelne Büsche
    const krone = Math.round(6 + R * 0.9), m = krone + Math.round(3 + R * 0.7);
    for (let i = 0; i < m; i++) {
      const o = i < krone, e = at(Math.floor(r() * n), o ? rows - (i % 3) : Math.floor(rows * (0.3 + 0.5 * r())));
      strauch(k, e[0], e[1] - (o ? 0.2 : 0.7), e[2], (o ? 0.4 : 0.24) * R + 1 + r() * 1.4, i + Math.round(x), r() < 0.2 ? 'fern' : 'broad', 1, 1.1);
    }
  }
}
