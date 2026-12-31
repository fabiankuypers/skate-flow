/**
 * src/look/themes/kronenhimmelDress.ts: die Himmelswelt über dem Kronenturm. Jede Insel ist ein eigener verrückter Ort mit eigener Farbe,
 * Unterseite und eigenem Rand, damit man sie von weitem und von unten erkennt. Alles Hohe steht hinter dem Rand; die Decks bleiben frei.
 */
import { Quaternion, Vector3, type Group } from 'three';
import { INSELN, KOMET, PANORAMA, PIPE, RING, SICHEL, STERNENRING, TORE } from '../../levels/kronenhimmel';
import { torRinge } from '../../levels/tore';
import { TUNING as T } from '../../core/tuning';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { ball, disc, lampion, pennants } from '../ortBau';
import { rng } from '../noise';
import type { LookId } from '../surfaces';
import { clump } from '../tropenFlora';
import type { Buehne } from '../weit/leben';
import { RUMMEL as R } from '../weit/rummel';

const TAU = Math.PI * 2;
const GOLD = '#d9a95a', CREME = '#fbeed2', LICHT = '#ffd58a', EIS = '#8ff4ea', NACHT = '#1d2a52', ROSA = '#ff8fbd', ROT = '#d8344f', TUERKIS = '#1f9aa0', FLIEDER = '#a98cff';
type Insel = (typeof INSELN)[keyof typeof INSELN];

const kreis = (x: number, y: number, z: number, r: number, n = 40, von = 0, bis = TAU): P3[] => Array.from({ length: n + 1 }, (_, i): P3 => { const a = von + ((bis - von) * i) / n; return [x + r * Math.cos(a), y, z + r * Math.sin(a)]; });
/** Drehkörper um die Hochachse: [Radius, Höhe] von oben nach unten oder umgekehrt. */
const dreh = (k: Kit, mat: LookId, x: number, z: number, p: readonly (readonly [number, number])[], tint: Tint, n = 28): void =>
  k.tube(mat, p.map(([, y]): P3 => [x, y, z]), p.map(([r]) => Math.max(0.01, r)), n, tint, { cap: false, shadow: false });
/** Glatte Kugel für alles, was groß im Bild steht. */
const rund = (k: Kit, p: P3, r: number, tint: Tint, n = 18, sy = 1, mat: LookId = 'paint', m = 9): void => dreh(k, mat, p[0], p[2], Array.from({ length: m + 1 }, (_, j): [number, number] => { const a = (j / m) * Math.PI; return [r * Math.sin(a) + 0.01, p[1] - r * sy * Math.cos(a)]; }), tint, n);
/** Tortenstücke und Ringe flach auf dem Deck. */
function torte(k: Kit, mat: LookId, i: Insel, r0: number, r1: number, n: number, farbe: (j: number) => Tint, lift: number, dreht = 0): void {
  for (let j = 0; j < n; j++) {
    const m = Math.max(1, Math.round((r1 * TAU) / n / 1.6)), A = (q: number): number => dreht + ((j + q / m) * TAU) / n;
    for (let q = 0; q < m; q++) {
      const P = (r: number, a: number): P3 => [i.x + r * Math.cos(a), i.y + lift, i.z + r * Math.sin(a)], v = [P(r0, A(q)), P(r1, A(q)), P(r1, A(q + 1)), P(r0, A(q + 1))].reverse() as P3[];
      k.poly(mat, v, v.map((e) => [e[0], -e[2]] as const), farbe(j), { normal: [0, 1, 0], shadow: false });
    }
  }
}
/** Stern flach auf dem Deck, zwei Farben je Zacke. */
function stern(k: Kit, x: number, y: number, z: number, r: number, zacken: number, a: Tint, b: Tint, innen = 0.42, dreht = 0): void {
  for (let i = 0; i < zacken; i++) for (const s of [-1, 1]) {
    const w = dreht + (i * TAU) / zacken, P = (q: number, e: number): P3 => [x + Math.cos(q) * e, y, z + Math.sin(q) * e], S: P3 = P(w, r), M: P3 = P(w + (s * Math.PI) / zacken, r * innen), v: P3[] = s > 0 ? [[x, y, z], M, S] : [[x, y, z], S, M];
    k.poly('paint', v, v.map((e) => [e[0], -e[2]] as const), s > 0 ? a : b, { normal: [0, 1, 0], shadow: false });
  }
}
/** Leuchtrand mit Birnen, dahinter die Gesimskante. */
function rand(k: Kit, i: Insel, kante: Tint, birne: readonly Tint[], n = Math.round(i.r * 3)): void {
  dreh(k, 'paint', i.x, i.z, [[i.r - 0.02, i.y + 0.01], [i.r + 0.28, i.y + 0.02], [i.r + 0.42, i.y - 0.14], [i.r + 0.34, i.y - 0.42], [i.r + 0.05, i.y - 0.5]].reverse() as [number, number][], kante, 48);
  for (let j = 0; j < n; j++) {
    const a = (j * TAU) / n, p: P3 = [i.x + Math.cos(a) * (i.r + 0.46), i.y - 0.24, i.z + Math.sin(a) * (i.r + 0.46)], c = birne[j % birne.length]!;
    ball(k, p, 0.13, scale(c, 1.5), 'glow', 12);
    if (j % 3 === 0) k.halo(p, 1.1, c, 0.42);
    if (j % 9 === 0) k.lamp([p[0], p[1] - 0.6, p[2]], c, 26);
  }
}
const rundum = (i: Insel, n: number, r: number, bau: (x: number, z: number, a: number, j: number) => void, von = 0): void => { for (let j = 0; j < n; j++) { const a = von + (j * TAU) / n; bau(i.x + Math.cos(a) * r, i.z + Math.sin(a) * r, a, j); } };
/** Wo Schienen, Tore und Sprünge über den Rand gehen, steht nichts Hohes. */
function frei(i: Insel, x: number, z: number, m = 3.4): boolean {
  const nah = (p: { x: number; y: number; z: number }): boolean => Math.abs(p.y - i.y) < 7 && Math.hypot(p.x - x, p.z - z) < m;
  return ![...PANORAMA, KOMET].some((r) => r.points.some(nah)) && !TORE.some((t) => nah(t.ein) || nah(t.aus) || Math.hypot(t.aus.x - t.ausDir.x * 5 - x, t.aus.z - t.ausDir.z * 5 - z) < m && Math.abs(t.aus.y - i.y) < 5);
}

/** Quellwolke: ein flacher Fuß, darüber immer kleinere Ballen, oben hell, unten rosa. */
function haufen(k: Kit, x: number, y: number, z: number, g: number, r: () => number): void {
  for (let q = 0; q < 9; q++) {
    const a = q * 2.4 + r(), e = q < 2 ? 0.22 : q < 6 ? 0.72 + r() * 0.3 : 0.42 + r() * 0.2, h = q < 2 ? 0.36 : q < 6 ? 0.08 + r() * 0.16 : 0.62 + r() * 0.12, s = g * (q < 2 ? 0.8 : q < 6 ? 0.52 + r() * 0.16 : 0.46 + r() * 0.1);
    rund(k, [x + Math.cos(a) * g * e, y + h * g, z + Math.sin(a) * g * e], s, h > 0.3 ? '#e9e6e8' : '#e3d3dc', 16, 0.9, 'samt', 8);
  }
}
// --- Inseln --------------------------------------------------------------------------------------------------------------------------------------

function wolke(k: Kit): void {
  const i = INSELN.wolke, r = rng(11);
  disc(k, 'cloth', i.x, i.y, i.z, i.r, '#ffe3ee', 0.064, 44);
  torte(k, 'cloth', i, 0, 8.2, 16, (j) => (j % 2 ? ROSA : '#fff6fa'), 0.077);
  torte(k, 'cloth', i, 8.2, 8.7, 32, () => '#ffcf4f', 0.087);
  for (const [q, c] of [[6, '#ffffff'], [4, '#ff6fa6'], [2, '#ffffff']] as const) k.tube('glow', kreis(i.x, i.y + 0.093, i.z, q, 48), 0.05, 5, c, { shadow: false });
  stern(k, i.x, i.y + 0.099, i.z, 1.7, 5, '#ffcf4f', '#ffb52e');
  // Federn ums Tuch, darunter der dunkle Spalt des Trampolins
  torte(k, 'cloth', i, 9.12, 10.12, 40, () => '#2b2632', 0.072);
  rundum(i, 40, 9.2, (x, z, a) => { const P: P3[] = Array.from({ length: 13 }, (_, n): P3 => [x + Math.cos(a) * (n * 0.07) + Math.cos(n * 1.6) * 0.09 * -Math.sin(a), i.y + 0.105 + Math.sin(n * 1.6) * 0.035, z + Math.sin(a) * (n * 0.07) + Math.cos(n * 1.6) * 0.09 * Math.cos(a)]); k.tube('steel', P, 0.022, 4, '#e8eef2', { shadow: false, cap: false }); });
  rand(k, i, '#ffffff', ['#ff9cc4', '#fff0c4', '#9fe8ff']);
  // Der Wolkenkörper: dicke weiche Ballen, unten rosa vom Abendlicht
  for (let q = 0; q < 86; q++) {
    const a = q * 2.4, e = Math.sqrt((q + 0.5) / 86), d = e * (i.r + 2.4), s = 2.1 + r() * 2.3, y = i.y - 0.75 - s * 0.88 - (1 - e * e) * 3.6;
    rund(k, [i.x + Math.cos(a) * d, y, i.z + Math.sin(a) * d], s, ['#fff7fb', '#ffe2ee', '#ffd0e0', '#e9d8ff'][Math.min(3, Math.floor((1 - e) * 3 + r() * 1.4))]!, 18, 0.88, 'samt');
  }
  rundum(i, 16, i.r + 1.9, (x, z, _, j) => { if (frei(i, x, z)) haufen(k, x, i.y - 0.55 + (j % 3) * 0.2, z, 1.25 + (j % 4) * 0.12, r); });
  // Regenbogen dahinter und Sterne an Fäden darunter
  for (const [q, c] of ['#ff5a7a', '#ff9a4a', '#ffd84d', '#6fd88a', '#5ab8ff', '#a98cff'].entries()) k.tube('glow', Array.from({ length: 33 }, (_, n): P3 => { const a = (n / 32) * Math.PI, R0 = 15.4 - q * 0.62; return [i.x - 13.2, i.y - 3 + R0 * Math.sin(a), i.z + R0 * Math.cos(a)]; }), 0.31, 7, scale(c, 0.8), { shadow: false });
  for (let q = 0; q < 14; q++) { const a = q * 1.9, d = 3 + (q % 4) * 2.4, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d, y = i.y - 11 - (q % 5) * 1.4; k.tube('wire', [[x, i.y - 5, z], [x, y, z]], 0.02, 4, '#fff6dc', { shadow: false }); ball(k, [x, y, z], 0.34, '#ffe08a', 'glow', 12); k.halo([x, y, z], 1.7, '#ffd86a', 0.6); }
}

/** Was sich mitdreht, baut karussellDreht um den Nullpunkt; hier Unterbau und Sockel. */
function karussell(k: Kit): void {
  const i = INSELN.karussell;
  disc(k, 'planks', i.x, i.y, i.z, i.r, '#8c2435', 0.058, 44);
  rand(k, i, GOLD, ['#fff0b8', '#ff7a6a', '#fff0b8', '#7fe8e0']);
  dreh(k, 'paint', i.x, i.z, [[1.2, i.y - 9], [2.2, i.y - 7.4], [4.4, i.y - 5.2], [8.6, i.y - 2.4], [i.r + 0.2, i.y - 0.45]], ROT, 32);
  for (let j = 0; j < 16; j++) { const a = (j * TAU) / 16, P = (r: number, y: number): P3 => [i.x + Math.cos(a) * (r + 0.1), y, i.z + Math.sin(a) * (r + 0.1)]; k.tube('paint', [P(12, i.y - 0.5), P(8.6, i.y - 2.4), P(4.4, i.y - 5.2), P(2.2, i.y - 7.4), P(1.2, i.y - 9)], 0.13, 6, GOLD, { shadow: false }); for (const [r, y] of [[10.2, 1.5], [6.5, 3.8]] as const) { const p = P(r, i.y - y); ball(k, p, 0.24, '#fff3c9', 'glow', 12); k.halo(p, 1.5, LICHT, 0.5); } }
  dreh(k, 'paint', i.x, i.z, [[0.2, i.y - 13], [0.9, i.y - 11.4], [0.5, i.y - 10.4], [1.4, i.y - 9.6], [1.4, i.y - 8.9]], GOLD, 20);
  k.halo([i.x, i.y - 11.4, i.z], 5, LICHT, 0.7); k.lamp([i.x, i.y - 12, i.z], LICHT, 90);
}

/** Pferdchen mit Stange, um den eigenen Fuß gebaut. */
function pferd(k: Kit, x: number, y: number, z: number, a: number, farbe: Tint, sattel: Tint): void {
  const v: P3 = [-Math.sin(a), 0, Math.cos(a)], P = (l: number, h: number, q = 0): P3 => [x + v[0] * l + Math.cos(a) * q, y + h, z + v[2] * l + Math.sin(a) * q];
  k.tube('paint', [P(0, -0.6), P(0, 3.9)], 0.06, 7, GOLD, { shadow: false }); ball(k, P(0, 4), 0.16, '#fff0c4', 'glow', 12);
  k.tube('paint', [P(-0.8, 1.32), P(-0.55, 1.4), P(0, 1.34), P(0.5, 1.42), P(0.72, 1.5)], [0.16, 0.36, 0.33, 0.36, 0.2], 12, farbe, { shadow: false });
  k.tube('paint', [P(0.55, 1.5), P(0.86, 1.98), P(0.98, 2.24), P(1.22, 2.2), P(1.44, 2.02)], [0.26, 0.17, 0.18, 0.15, 0.09], 10, farbe, { shadow: false });
  for (const q of [-0.09, 0.09]) k.tube('paint', [P(0.93, 2.36, q), P(0.91, 2.56, q)], [0.05, 0.01], 5, farbe, { shadow: false });
  k.tube('paint', [P(0.42, 1.84), P(0.68, 2.14), P(0.84, 2.42)], [0.07, 0.13, 0.06], 7, sattel, { shadow: false });
  k.tube('paint', [P(-0.82, 1.46), P(-1.12, 1.32), P(-1.2, 0.92)], [0.07, 0.12, 0.03], 7, sattel, { shadow: false });
  for (const [l, q, s] of [[0.55, 0.16, 1], [0.5, -0.16, 0.3], [-0.55, 0.16, -0.5], [-0.62, -0.16, -1]] as const) { k.tube('paint', [P(l, 1.24, q), P(l + 0.26 * s, 0.86, q), P(l + 0.08 * s, 0.52, q)], [0.13, 0.08, 0.06], 7, farbe, { shadow: false }); ball(k, P(l + 0.08 * s, 0.5, q), 0.085, GOLD, 'paint', 7); }
  k.tube('paint', [P(-0.2, 1.7), P(0, 1.68), P(0.22, 1.74)], [0.26, 0.3, 0.24], 9, sattel, { shadow: false });
}
/** Dreht sich mit dem Fahrer (T.F_KARUSSELL). */
export function karussellDreht(k: Kit): void {
  const i = { ...INSELN.karussell, x: 0, y: 0, z: 0 } as unknown as Insel;
  torte(k, 'paint', i, 2.6, 11.7, 24, (j) => ['#d8344f', '#fbeed2', '#1f9aa0', '#fbeed2'][j % 4]!, 0.077);
  torte(k, 'paint', i, 9.9, 10.2, 40, () => GOLD, 0.087); torte(k, 'paint', i, 5.6, 5.8, 32, () => GOLD, 0.087);
  disc(k, 'paint', 0, 0, 0, 2.6, NACHT, 0.08, 36); stern(k, 0, 0.034, 0, 2.4, 8, '#ffcf4f', '#e08a2c');
  for (let j = 0; j < 12; j++) { const a = ((j + 0.5) * TAU) / 12; pferd(k, Math.cos(a) * 13.3, -0.3 + (j % 2) * 0.35, Math.sin(a) * 13.3, a, ['#fffaf0', '#7a4a32', '#f3c9a0', '#3a3f5c'][j % 4]!, [ROT, TUERKIS, '#ffb52e', FLIEDER][j % 4]!); }
  k.tube('paint', kreis(0, -0.75, 0, 13.3, 60), 0.14, 7, GOLD, { shadow: false }); k.tube('glow', kreis(0, 3.55, 0, 13.3, 60), 0.05, 5, '#ffe9b0', { shadow: false });
}

function mond(k: Kit): void {
  const i = INSELN.mond, r = rng(5);
  disc(k, 'paint', i.x, i.y, i.z, i.r, '#cfc6e6', 0.064, 48);
  for (const [a, d, s] of [[0.4, 6, 2.3], [1.7, 9.6, 1.5], [2.7, 5.2, 1.3], [3.5, 9.4, 2.1], [4.6, 4.4, 1.7], [5.4, 10.4, 1.6], [2.2, 11.6, 1]] as const) { const x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; disc(k, 'paint', x, i.y, z, s, '#e6def7', 0.074, 26, 0.05); disc(k, 'paint', x, i.y, z, s * 0.8, '#9c90c4', 0.083, 26, 0.05); disc(k, 'paint', x + s * 0.12, i.y, z + s * 0.12, s * 0.6, '#b3a8d8', 0.093, 24, 0.05); }
  k.tube('glow', kreis(i.x, i.y + 0.093, i.z, 9, 64), 0.05, 5, EIS, { shadow: false });
  rand(k, i, '#d9cff0', [EIS, '#d8c8ff']);
  // Darunter hängt eine halbe Mondkugel mit Kratern, innen glüht der Kern
  dreh(k, 'paint', i.x, i.z, Array.from({ length: 13 }, (_, n): [number, number] => { const a = (n / 12) * (Math.PI / 2); return [Math.max(0.05, (i.r + 0.2) * Math.sin(a)), i.y - 0.5 - 12 * Math.cos(a)]; }), '#cbbfe6', 40);
  for (let q = 0; q < 34; q++) { const a = q * 2.4, u = 0.25 + 0.62 * ((q * 0.618) % 1), w = u * (Math.PI / 2), R0 = i.r + 0.25, n: P3 = [Math.cos(a) * Math.sin(w) / R0, -Math.cos(w) / 12, Math.sin(a) * Math.sin(w) / R0], l = Math.hypot(...n), N: P3 = [n[0] / l, n[1] / l, n[2] / l], p: P3 = [i.x + Math.cos(a) * R0 * Math.sin(w), i.y - 0.5 - 12.1 * Math.cos(w), i.z + Math.sin(a) * R0 * Math.sin(w)], s = 0.6 + r() * 1.0, F = new Frame(p, N), V = (R1: number, d: number): P3[] => Array.from({ length: 16 }, (_, j): P3 => F.p(Math.cos((j * TAU) / 16) * R1, Math.sin((j * TAU) / 16) * R1, d)); const c = V(s, 0.12), d = V(s * 0.74, 0.16); k.poly('paint', c, c.map(() => [0, 0] as const), '#e2d9f5', { normal: N, shadow: false }); k.poly(q % 5 ? 'paint' : 'glow', d, d.map(() => [0, 0] as const), q % 5 ? '#8f83b8' : EIS, { normal: N, shadow: false }); }
  // Leuchtpilze und Mondblumen hinter dem Rand
  rundum(i, 34, i.r + 0.9, (x, z, a, j) => {
    if (!frei(i, x, z, 2.8)) return;
    const h = 0.9 + (j % 4) * 0.55, c = [EIS, '#d9a8ff', '#ff9fd8', '#b8f28a'][j % 4]!;
    k.tube('paint', [[x, i.y - 0.6, z], [x + Math.cos(a) * 0.2, i.y + h * 0.6, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.32, i.y + h, z + Math.sin(a) * 0.32]], [0.16, 0.1, 0.09], 8, '#f2ecff', { shadow: false });
    dreh(k, 'glow', x + Math.cos(a) * 0.32, z + Math.sin(a) * 0.32, [[0.1, i.y + h - 0.05], [0.62, i.y + h], [0.55, i.y + h + 0.22], [0.3, i.y + h + 0.42], [0.02, i.y + h + 0.48]], scale(c, 0.85), 14);
    k.halo([x + Math.cos(a) * 0.32, i.y + h + 0.1, z + Math.sin(a) * 0.32], 1.9, c, 0.42);
    if (j % 5 === 0) k.lamp([x, i.y + h, z], c, 20);
  });
  // Sichelträger: vier schlanke Haken von unten außen
  for (const a of [0.8, 2.36, 3.93, 5.5]) { const P = (q: number, y: number): P3 => [i.x + Math.cos(a) * q, i.y + y, i.z + Math.sin(a) * q]; k.tube('paint', [P(14.4, -0.4), P(16.4, 2), P(16.2, 5.6), P(13, 8), P(10, 7), P(9, 4)], [0.22, 0.2, 0.17, 0.14, 0.1, 0.07], 8, '#e6def7', { shadow: false }); lampion(k, P(16.3, 6.6), 0.4, EIS, 12); }
}

function rakete(k: Kit): void {
  const i = INSELN.rakete, { x0, x1, z0, z1 } = PIPE, y = i.y, m = (x0 + x1) / 2;
  // Flacher Boden: Startbahn mit Winkeln
  for (let q = 0; q < 10; q++) { const z = z0 + 0.4 + q * 2.95; k.quad('paint', [[x0 + 5.2, y + 0.064, z + 2.9], [x1 - 5.2, y + 0.064, z + 2.9], [x1 - 5.2, y + 0.064, z], [x0 + 5.2, y + 0.064, z]], q % 2 ? '#24345f' : '#2b3e70', [0, 0], { shadow: false }); }
  for (let q = 0; q < 7; q++) { const z = z1 - 4 - q * 3.7; for (const s of [-1, 1]) { const v: P3[] = s < 0 ? [[m - 3.4, y + 0.077, z], [m, y + 0.077, z - 1.7], [m, y + 0.077, z - 2.5], [m - 3.4, y + 0.077, z - 0.8]] : [[m, y + 0.077, z - 1.7], [m + 3.4, y + 0.077, z], [m + 3.4, y + 0.077, z - 0.8], [m, y + 0.077, z - 2.5]]; k.poly('glow', v, v.map(() => [0, 0] as const), q % 2 ? '#ff8a3a' : '#ffd23f', { normal: [0, 1, 0], shadow: false }); } }
  for (const x of [x0 + 5.1, x1 - 5.1]) k.quad('glow', [[x - 0.09, y + 0.08, z1], [x + 0.09, y + 0.08, z1], [x + 0.09, y + 0.08, z0], [x - 0.09, y + 0.08, z0]], '#ff6b3a', [0, 0], { shadow: false });
  // Rumpf: weiß lackiert mit Orange, Nieten, Fenster, Finnen und sechs Triebwerke
  for (const [e, n] of [[z1 + 0.06, 1], [z0 - 0.06, -1]] as const) { const F = new Frame([m - 14 * n, y, e], [0, 0, n]); k.box('paint', F, 0, 28, -4.4, -0.02, -0.4, 0, '#f6f1e6', 'b'); k.box('paint', F, 0, 28, -1.5, -0.6, 0, 0.05, '#ff6b2e', 'b'); for (let q = 1; q < 7; q++) { k.box('guss', F, q * 4 - 0.025, q * 4 + 0.025, -4.4, -1.5, 0, 0.012, '#a29c90', 'b'); for (const e of [-0.13, 0.13]) for (let h = -4.2; h < -1.6; h += 0.36) k.box('guss', F, q * 4 + e - 0.022, q * 4 + e + 0.022, h, h + 0.044, 0, 0.02, '#c4bdae', 'b'); } k.box('guss', F, 0, 28, -4.4, -4.05, 0, 0.09, '#6e7178', 'b'); for (let q = 0; q < 14; q++) { ball(k, F.p(1 + q * 2, -0.3, 0.06), 0.09, GOLD, 'paint', 6); if (q % 2) { const c = F.p(1 + q * 2, -2.7, 0.06), P = Array.from({ length: 18 }, (_, j): P3 => F.p(1 + q * 2 + 0.62 * Math.cos((j * TAU) / 18), -2.7 + 0.62 * Math.sin((j * TAU) / 18), 0.07)); k.poly('glow', P, P.map(() => [0, 0] as const), '#7fe0ff', { shadow: false }); k.tube('paint', [...P, P[0]!], 0.1, 6, GOLD, { shadow: false }); k.halo(c, 1.5, '#7fe0ff', 0.35); } } }
  for (const s of [-1, 1]) {
    const x = m + s * 14.06, F = new Frame([x, y, s > 0 ? z1 : z0], [s, 0, 0]);
    k.box('paint', F, 0, 30, -4.4, 3.1, -0.4, 0, '#f6f1e6', 'b'); for (let q = 1; q < 6; q++) { k.box('guss', F, q * 5 - 0.025, q * 5 + 0.025, -4.4, 1.8, 0, 0.012, '#a29c90', 'b'); for (const e of [-0.14, 0.14]) for (let h = -4.2; h < 1.7; h += 0.42) k.box('guss', F, q * 5 + e - 0.022, q * 5 + e + 0.022, h, h + 0.044, 0, 0.02, '#c4bdae', 'b'); } k.box('guss', F, 0, 30, -4.4, -4.1, 0, 0.09, '#6e7178', 'b'); k.box('paint', F, 0, 30, 1.8, 2.5, 0, 0.05, '#ff6b2e', 'b'); k.box('paint', F, 0, 30, -3.4, -2.9, 0, 0.05, NACHT, 'b');
    for (let q = 0; q < 6; q++) { const P = Array.from({ length: 18 }, (_, j): P3 => F.p(3 + q * 4.8 + 0.95 * Math.cos((j * TAU) / 18), -0.7 + 0.95 * Math.sin((j * TAU) / 18), 0.06)); k.poly('glow', P, P.map(() => [0, 0] as const), q % 2 ? '#ffc46a' : '#7fe0ff', { shadow: false }); k.tube('paint', [...P, P[0]!], 0.14, 6, GOLD, { shadow: false }); }
    for (const z of [z0 + 3, z1 - 3]) { const v = z < 190 ? -1 : 1, P: P3[] = [[x, y + 2.4, z], [x + s * 5.4, y - 5.6, z + v * 2], [x + s * 5.4, y - 7.6, z + v * 2], [x, y - 4.4, z]]; for (const o of [P, [...P].reverse()]) k.poly('paint', o, o.map(() => [0, 0] as const), '#ff6b2e', { shadow: false }); k.tube('paint', [P[0]!, P[1]!, P[2]!], 0.16, 6, GOLD, { shadow: false }); }
    k.lamp([x + s * 1.5, y, i.z], '#ffb46a', 50);
  }
  for (const x of [m - 9, m, m + 9]) for (const z of [i.z - 8, i.z + 8]) {
    dreh(k, 'guss', x, z, [[2.5, y - 9], [2.35, y - 8]], '#2b2826', 28); dreh(k, 'guss', x, z, [[2.35, y - 8], [2, y - 7.2], [1.6, y - 6.2], [1.2, y - 5.2], [1.9, y - 4.3]], '#7d7a78', 28); for (const [q, h] of [[2.4, 8], [2.03, 7.2], [1.64, 6.2]] as const) dreh(k, 'messing', x, z, [[q, y - h - 0.07], [q + 0.06, y - h], [q, y - h + 0.07]], '#b9a27a', 28); for (let j = 0; j < 8; j++) { const w = (j * TAU) / 8, P = (e: number, h: number): P3 => [x + Math.cos(w) * e, y - h, z + Math.sin(w) * e]; k.tube('guss', [P(2.42, 7.9), P(1.72, 6.2), P(1.32, 5.2)], 0.05, 6, '#8d8a86', { shadow: false }); } dreh(k, 'paint', x, z, [[2.55, y - 9.1], [2.55, y - 8.7]], GOLD, 22);
    disc(k, 'glow', x, y - 8.2, z, 2.1, '#ffb347', 0, 20); k.halo([x, y - 9.4, z], 5.4, '#ff9a3a', 0.85); k.lamp([x, y - 11, z], '#ff9a4a', 120);
  }
  k.block('paint', m, y - 4.5, i.z, 28, 0.3, 30, '#a9a69f', 0, 't');
  // Bauch: Spanten, Plattenstöße, Leitungen und Ruß um die Triebwerke
  for (let q = 0; q <= 8; q++) k.block('guss', m - 13.6 + q * 3.4, y - 4.72, i.z, 0.2, 0.24, 29.6, '#6e7178', 0, 't'); for (let q = 0; q <= 5; q++) k.block('guss', m, y - 4.66, i.z - 14.6 + q * 5.84, 27.6, 0.16, 0.14, '#6e7178', 0, 't');
  for (const e of [-4.5, 4.5]) k.tube('guss', [[m + e, y - 4.85, i.z - 14], [m + e, y - 4.85, i.z + 14]], 0.16, 10, '#8a5f3a');
  for (const x of [m - 9, m, m + 9]) for (const z of [i.z - 8, i.z + 8]) disc(k, 'paint', x, y - 4.56, z, 3.1, '#3a3532', 0.01, 24);
}

function wind(k: Kit): void {
  const i = INSELN.wind;
  disc(k, 'paint', i.x, i.y, i.z, i.r, '#0f5f68', 0.061, 48);
  torte(k, 'paint', i, 9.4, 11.8, 24, (j) => (j % 2 ? '#e9f6ef' : TUERKIS), 0.074);
  // Lüftungsgitter: Wirbelarme, darunter leuchtet es
  for (let a = 0; a < 14; a++) for (let q = 0; q < 9; q++) { const P = (s: number, d: number): P3 => { const r = 1.6 + s * 0.82, w = (a * TAU) / 14 + s * 0.09 + d; return [i.x + Math.cos(w) * r, i.y + 0.08, i.z + Math.sin(w) * r]; }, v = [P(q, 0), P(q + 1, 0), P(q + 1, 0.17), P(q, 0.17)].reverse() as P3[]; k.poly('glow', v, v.map(() => [0, 0] as const), q % 2 ? '#7ff0e4' : '#4fcfc9', { normal: [0, 1, 0], shadow: false }); }
  disc(k, 'paint', i.x, i.y, i.z, 1.5, GOLD, 0.093, 26);
  rand(k, i, '#e9f6ef', [EIS, '#ffffff', LICHT]);
  // Orgelpfeifen rundherum, außen höher
  rundum(i, 44, i.r + 1.4, (x, z, _, j) => {
    const offen = frei(i, x, z, 3), h = offen ? 2.4 + 2.6 * (0.5 + 0.5 * Math.sin(j * 0.86)) : -0.7, u = i.y - 8.6 + 3 * Math.sin(j * 0.86);
    dreh(k, 'paint', x, z, [[0.08, u - 2.2], [0.5, u - 0.6], [0.5, i.y + h], [0.62, i.y + h + 0.05], [0.62, i.y + h + 0.3], [0.44, i.y + h + 0.32]], j % 2 ? '#f0d79a' : '#dbe9ea', 12);
    if (offen) { const a = (j * TAU) / 44, P = (e: number, y: number): P3 => [x - Math.cos(a) * 0.52 - Math.sin(a) * e, y, z - Math.sin(a) * 0.52 + Math.cos(a) * e]; k.poly('dark', [P(-0.24, i.y + 0.7), P(0.24, i.y + 0.7), P(0.24, i.y + 0.95), P(0, i.y + 1.2), P(-0.24, i.y + 0.95)], [[0, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]], '#0b2b30', { normal: [-Math.cos(a), 0, -Math.sin(a)], shadow: false }); }
    if (j % 4 === 0) k.halo([x, i.y + h + 0.5, z], 1.8, EIS, 0.45);
  });
  for (const y of [-2.2, -5.4]) k.tube('paint', kreis(i.x, i.y + y, i.z, i.r + 1.95, 56), 0.2, 7, GOLD, { shadow: false });
  dreh(k, 'paint', i.x, i.z, [[7.6, i.y - 6.6], [9.4, i.y - 4], [i.r + 0.2, i.y - 0.5]], '#0f5f68', 32); k.halo([i.x, i.y - 6, i.z], 12, EIS, 0.55); k.lamp([i.x, i.y - 8, i.z], EIS, 160);
}

function tresor(k: Kit): void {
  const i = INSELN.tresor, r = rng(23);
  disc(k, 'paint', i.x, i.y, i.z, i.r, '#c98f2e', 0.058, 48);
  torte(k, 'paint', i, 6.8, 7.3, 40, () => '#fff0b8', 0.074); torte(k, 'paint', i, 7.3, 10.6, 60, (j) => (j % 5 === 0 ? '#5a3a12' : j % 2 ? '#e8b04a' : '#dba03a'), 0.074);
  disc(k, 'paint', i.x, i.y, i.z, 6.8, '#0d5a48', 0.066, 44); for (const [q, c] of [[6.2, '#0f7058'], [3, GOLD], [2.6, '#0d5a48']] as const) disc(k, 'paint', i.x, i.y, i.z, q, c, q > 6 ? 0.074 : q > 2.8 ? 0.084 : 0.094, 40);
  stern(k, i.x, i.y + 0.103, i.z, 2.4, 5, '#ffe08a', '#ffb52e', 0.42, -Math.PI / 2);
  // Handrad des Tresors, flach im Boden
  for (let j = 0; j < 8; j++) { const a = (j * TAU) / 8, P = (q: number, w: number): P3 => [i.x + Math.cos(a + w) * q, i.y + 0.099, i.z + Math.sin(a + w) * q], v = [P(3, -0.07), P(6, -0.035), P(6, 0.035), P(3, 0.07)].reverse() as P3[]; k.poly('paint', v, v.map((e) => [e[0], -e[2]] as const), '#ffd66a', { normal: [0, 1, 0], shadow: false }); disc(k, 'paint', i.x + Math.cos(a) * 6, i.y, i.z + Math.sin(a) * 6, 0.42, '#fff0b8', 0.109, 16); }
  rand(k, i, '#ffd66a', ['#fff0b8', '#7ff0c0']);
  // Münzstapel, Barren und Truhen am Rand, darunter eine Traube aus Münzen
  const stapel = (x: number, y: number, z: number, n: number): void => { for (let q = 0; q < n; q++) dreh(k, 'paint', x + (r() - 0.5) * 0.12, z + (r() - 0.5) * 0.12, [[0.02, y + q * 0.17], [0.5, y + q * 0.17], [0.54, y + q * 0.17 + 0.07], [0.5, y + q * 0.17 + 0.14], [0.02, y + q * 0.17 + 0.145]], q % 3 ? '#ffce4a' : '#f0a92e', 14); };
  rundum(i, 30, i.r + 1.05, (x, z, a, j) => {
    if (!frei(i, x, z, 2.6)) return;
    if (j % 5 === 0) { const g = (-a * 180) / Math.PI + 90; k.block('teak', x, i.y - 0.4, z, 1.7, 0.95, 1.1, '#7a4527', g); for (const u of [-0.5, 0.5]) k.block('paint', x - Math.sin(a) * u, i.y - 0.4, z + Math.cos(a) * u, 0.16, 1, 1.16, GOLD, g); for (let q = 0; q < 9; q++) ball(k, [x + (r() - 0.5) * 0.9, i.y + 0.62 + r() * 0.2, z + (r() - 0.5) * 0.9], 0.2, ['#ffd84d', '#7ff0c0', '#ff6a8a'][q % 3]!, q % 3 ? 'glow' : 'paint', 6); k.halo([x, i.y + 0.9, z], 1.8, '#ffd86a', 0.55); }
    else if (j % 5 === 2) for (let q = 0; q < 6; q++) { const s = q < 3 ? q - 1 : q < 5 ? q - 3.5 : 0, h = q < 3 ? 0 : q < 5 ? 0.3 : 0.6; k.block('paint', x - Math.sin(a) * s * 0.62, i.y - 0.4 + h, z + Math.cos(a) * s * 0.62, 0.56, 0.28, 1.15, '#ffc94a', (-a * 180) / Math.PI + 90); }
    else stapel(x, i.y - 0.4, z, 5 + ((j * 7) % 9));
  });
  for (let q = 0; q < 190; q++) { const a = q * 2.4, e = Math.sqrt((q + 0.5) / 190), d = e * (i.r + 0.2), y = i.y - 0.9 - (1 - e ** 1.7) * 8 + r() * 0.6, N: P3 = [Math.cos(a) * e * 0.6 + (r() - 0.5) * 0.6, -1, Math.sin(a) * e * 0.6 + (r() - 0.5) * 0.6], l = Math.hypot(...N), n: P3 = [N[0] / l, N[1] / l, N[2] / l], x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d, s = 0.75 + r() * 0.5; k.tube('paint', [[x, y, z], [x + n[0] * 0.2, y + n[1] * 0.2, z + n[2] * 0.2]], s, 12, q % 3 ? '#ffc83f' : '#e39a28', { shadow: false }); }
  dreh(k, 'paint', i.x, i.z, [[1.5, i.y - 8.2], [6, i.y - 5.6], [i.r - 0.6, i.y - 1.2], [i.r + 0.1, i.y - 0.45]], '#b87a22', 28);
  for (let q = 0; q < 9; q++) { const a = q * 0.9, x = i.x + Math.cos(a) * (2 + (q % 3) * 2.6), z = i.z + Math.sin(a) * (2 + (q % 3) * 2.6), y = i.y - 10.4 - (q % 4) * 1.5; k.tube('paint', [[x, i.y - 6, z], [x, y, z]], 0.04, 4, GOLD, { shadow: false }); k.tube('glow', [[x, y, z], [x, y - 0.5, z], [x, y - 1.3, z]], [0.1, 0.5, 0.02], 6, ['#7ff0c0', '#ff7a9a', '#8fd0ff'][q % 3]!, { shadow: false }); k.halo([x, y - 0.5, z], 1.8, '#ffe08a', 0.5); }
  k.lamp([i.x, i.y - 9, i.z], '#ffc85a', 130);
}

function spiegel(k: Kit): void {
  const i = INSELN.spiegel;
  // Schachbrett, zur Mitte hin verkleinert: der Boden scheint in die Tiefe zu fallen
  const rr = [0.9, 1.8, 3, 4.6, 6.6, 9, 11.85];
  disc(k, 'paint', i.x, i.y, i.z, i.r, '#3a1c5e', 0.058, 48);
  for (let q = 1; q < rr.length; q++) torte(k, 'tileWall', i, rr[q - 1]!, rr[q]!, 24, (j) => ((j + q) % 2 ? '#fdf1ff' : '#7a2fa8'), 0.074, q * 0.12);
  disc(k, 'glow', i.x, i.y, i.z, 0.9, '#ff9ff0', 0.083, 24); k.halo([i.x, i.y + 0.3, i.z], 3.4, '#ff8fe8', 0.5);
  rand(k, i, '#f3d9ff', ['#ff9ff0', '#9fe8ff']);
  // Hohe Spiegel in Goldrahmen, jeder anders verzogen
  rundum(i, 16, i.r + 1.2, (x, z, a, j) => {
    if (!frei(i, x, z, 4)) return;
    const F = new Frame([x - Math.sin(-a) * 0, i.y - 0.4, z], [-Math.cos(a), 0, -Math.sin(a)]), w = 1.45, H = 5.2 + (j % 3) * 0.9, B = (q: number, d: number): P3[] => [...Array.from({ length: 9 }, (_, n): P3 => { const t = n / 8, s = 0.16 * Math.sin(t * 6 + j); return F.p(-w * q + s, 0.3 + t * (H - 1.8), d); }).reverse(), ...[], ...Array.from({ length: 9 }, (_, n): P3 => { const t = n / 8, s = 0.16 * Math.sin(t * 6 + j); return F.p(w * q + s, 0.3 + t * (H - 1.8), d); }), ...Array.from({ length: 11 }, (_, n): P3 => { const e = ((n + 0.5) / 11) * Math.PI; return F.p(w * q * Math.cos(e) + 0.16 * Math.sin(6 + j), H - 1.5 + 1.5 * q * Math.sin(e), d); })];
    const g = B(1, 0.06); k.poly('glow', g, g.map(() => [0, 0] as const), ['#7fc4e8', '#c79af0', '#f0a4cf', '#8fe0d8'][j % 4]!, { normal: [-Math.cos(a), 0, -Math.sin(a)], shadow: false, tints: g.map((p) => scale(['#8fd4f4', '#c9a0ff', '#ffb0dc', '#a0f0e4'][j % 4]!, 0.35 + 0.65 * ((p[1] - i.y + 0.4) / H))) });
    for (const u of [-0.5, 0.3]) k.poly('glow', [F.p(u - 0.12, 1.2, 0.075), F.p(u + 0.16, 1.2, 0.075), F.p(u + 0.62, H - 2, 0.075), F.p(u + 0.34, H - 2, 0.075)], [[0, 0], [1, 0], [1, 1], [0, 1]], '#fdf6ff', { shadow: false });
    k.tube('paint', [...g, g[0]!], 0.15, 7, GOLD, { shadow: false }); k.box('paint', F, -w - 0.2, w + 0.2, -0.3, 0.25, -0.2, 0.25, GOLD);
    ball(k, F.p(0.16 * Math.sin(6 + j), H + 0.2, 0.05), 0.26, '#fff0b8', 'glow', 12); k.halo(F.p(0, H + 0.2, 0.2), 1.5, LICHT, 0.6);
    const back = [...g].reverse().map((p): P3 => [p[0] + Math.cos(a) * 0.14, p[1], p[2] + Math.sin(a) * 0.14]); k.poly('paint', back, back.map(() => [0, 0] as const), '#6a2a92', { normal: [Math.cos(a), 0, Math.sin(a)], shadow: false });
  });
  // Unten wachsen Kristalle
  dreh(k, 'paint', i.x, i.z, [[4, i.y - 3.4], [8, i.y - 2.2], [i.r + 0.1, i.y - 0.5]], '#5a2585', 30);
  for (let q = 0; q < 54; q++) { const a = q * 2.4, e = Math.sqrt((q + 0.5) / 54), d = e * (i.r - 0.8), h = 3 + (1 - e) * 9 + ((q * 7) % 5) * 0.7, s = 0.7 + ((q * 3) % 4) * 0.28, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d, kx = Math.cos(a) * e * h * 0.22, kz = Math.sin(a) * e * h * 0.22, y = i.y - 1.4 - (1 - e) * 1.6; k.tube(q % 4 ? 'paint' : 'glow', [[x, y, z], [x + kx * 0.75, y - h * 0.75, z + kz * 0.75], [x + kx, y - h, z + kz]], [s, s * 0.8, 0.02], 6, ['#c79af0', '#8a5ad0', '#ff9fe0', '#9fe0ff'][q % 4]!, { shadow: false }); }
  k.halo([i.x, i.y - 7, i.z], 11, '#c88fff', 0.5); k.lamp([i.x, i.y - 8, i.z], '#d8a0ff', 140);
}

function warte(k: Kit): void {
  const i = INSELN.warte;
  disc(k, 'paint', i.x, i.y, i.z, i.r, NACHT, 0.061, 52);
  torte(k, 'paint', i, 11.9, 12.8, 48, (j) => (j % 4 === 0 ? '#fff0b8' : GOLD), 0.077); torte(k, 'paint', i, 8.9, 9.05, 48, () => '#ffd66a', 0.077); torte(k, 'paint', i, 5.2, 5.32, 40, () => '#ffd66a', 0.077);
  // Sternkarte: zwölf Bilder aus Punkten und Linien
  const r = rng(77);
  for (let b = 0; b < 12; b++) { const a0 = (b * TAU) / 12, P: P3[] = Array.from({ length: 5 }, (_, n): P3 => { const a = a0 + 0.08 + r() * 0.36, d = 5.8 + n * 1.25; return [i.x + Math.cos(a) * d, i.y + 0.09, i.z + Math.sin(a) * d]; }); k.tube('glow', P, 0.028, 4, '#8fb0ff', { shadow: false }); P.forEach((p, n) => stern(k, p[0], i.y + 0.103, p[2], n % 2 ? 0.34 : 0.5, 4, '#fff6dc', '#ffe08a', 0.3, r())); }
  for (let q = 0; q < 90; q++) { const a = q * 2.4, d = Math.sqrt(q / 90) * 11.6; disc(k, 'glow', i.x + Math.cos(a) * d, i.y, i.z + Math.sin(a) * d, 0.05 + (q % 4) * 0.018, q % 3 ? '#cfe0ff' : '#ffe9b0', 0.087, 6); }
  stern(k, i.x, i.y + 0.099, i.z, 4.6, 8, '#ffd66a', '#c98a2e', 0.4); disc(k, 'glow', i.x, i.y, i.z, 1, '#fff3c9', 0.109, 26);
  rand(k, i, GOLD, ['#fff0b8', '#9fc4ff']);
  // Unterbau: blaue Kuppel mit goldenen Rippen und langer Laterne
  dreh(k, 'paint', i.x, i.z, [[0.8, i.y - 12], [2.4, i.y - 10.6], [6.8, i.y - 6.6], [11, i.y - 2.6], [i.r + 0.2, i.y - 0.45]], '#24357a', 36);
  for (let j = 0; j < 18; j++) { const a = (j * TAU) / 18, P = (q: number, y: number): P3 => [i.x + Math.cos(a) * (q + 0.12), i.y + y, i.z + Math.sin(a) * (q + 0.12)]; k.tube('paint', [P(13.2, -0.5), P(11, -2.6), P(6.8, -6.6), P(2.4, -10.6), P(0.8, -12)], 0.14, 6, GOLD, { shadow: false }); for (const [q, y] of [[12, -1.6], [8.9, -4.6], [4.8, -8.4]] as const) { const p = P(q, y); ball(k, [i.x + Math.cos(a + 0.17) * q, p[1], i.z + Math.sin(a + 0.17) * q], 0.2, '#fff6dc', 'glow', 12); if (j % 3 === 0) k.halo(p, 1.6, '#bcd0ff', 0.5); } }
  dreh(k, 'paint', i.x, i.z, [[0.03, i.y - 21], [0.3, i.y - 18], [0.24, i.y - 16.4], [1.4, i.y - 15.4], [1.7, i.y - 14.2], [1.1, i.y - 12.8], [0.8, i.y - 11.9]], GOLD, 20); dreh(k, 'glow', i.x, i.z, [[1.42, i.y - 15.3], [1.66, i.y - 14.3]], '#fff0c4', 20);
  k.halo([i.x, i.y - 14.8, i.z], 7, LICHT, 0.8); k.lamp([i.x, i.y - 16, i.z], LICHT, 190);
  // Großes Fernrohr im Norden, hinter dem Rand
  { const x = i.x, z = i.z - i.r - 1.9, y = i.y; dreh(k, 'paint', x, z, [[1.3, y - 2.2], [0.5, y - 1.2], [0.4, y + 2.4], [0.8, y + 2.9]], GOLD, 16); k.tube('paint', [[x, y + 2.3, z + 1.4], [x, y + 3.1, z], [x, y + 3.3, z - 0.4], [x, y + 5.2, z - 3.6], [x, y + 5.3, z - 3.75]], [0.34, 0.5, 0.74, 0.86, 1.02], 18, '#2f4aa0', { shadow: false }); for (const [t, q] of [[0.1, 0.62], [0.45, 0.82], [0.8, 0.9]] as const) k.tube('paint', [[x, y + 3.1 + 2.1 * t, z - 3.6 * t], [x, y + 3.24 + 2.1 * t, z - 0.24 - 3.6 * t]], q, 18, GOLD, { shadow: false }); ball(k, [x, y + 5.4, z - 3.9], 0.7, '#bfe4ff', 'glow', 12, 0.8); k.halo([x, y + 5.4, z - 4], 3.2, '#9fd0ff', 0.7); }
}

// --- Schienen, Tore und Luftschmuck ------------------------------------------------------------------------------------------------------------------

/** Träger unter der Schiene: kleine Goldstiele mit Laterne, alle paar Meter, dazu ein leuchtender Untergurt. */
function schienen(k: Kit): void {
  const lauf = (pts: readonly { x: number; y: number; z: number }[], farbe: Tint, licht: Tint, alle: number, art: 'laterne' | 'ballon' | 'stern'): void => {
    let s = 0, naechste = 2.5, nr = 0; const L = pts.slice(1).reduce((q, p, j) => q + Math.hypot(p.x - pts[j]!.x, p.y - pts[j]!.y, p.z - pts[j]!.z), 0);
    k.tube('paint', pts.map((p): P3 => [p.x, p.y - 0.34, p.z]), 0.055, 6, farbe, { shadow: false }); k.tube('glow', pts.map((p): P3 => [p.x, p.y - 0.13, p.z]), 0.035, 5, licht, { shadow: false });
    for (let j = 1; j < pts.length; j++) { const a = pts[j - 1]!, b = pts[j]!, l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      while (naechste <= s + l && naechste < L - 1) { const t = (naechste - s) / l, p: P3 = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t], gross = nr++ % 4 === 1;
        k.tube('paint', [[p[0], p[1] - 0.03, p[2]], [p[0], p[1] - (gross ? 1.15 : 0.36), p[2]]], 0.035, 5, farbe, { shadow: false });
        if (gross) { const y = p[1] - 1.2;
          if (art === 'laterne') { dreh(k, 'glow', p[0], p[2], [[0.05, y - 0.62], [0.24, y - 0.5], [0.3, y - 0.24], [0.16, y]], licht, 8); dreh(k, 'paint', p[0], p[2], [[0.36, y - 0.02], [0.1, y + 0.16]], farbe, 8); }
          else if (art === 'ballon') { rund(k, [p[0], y - 0.55, p[2]], 0.52, licht, 20, 1.14, 'lack'); k.tube('paint', [[p[0], y - 1.13, p[2]], [p[0], y - 1.26, p[2]]], [0.04, 0.1], 6, licht, { shadow: false }); }
          else ball(k, [p[0], y - 0.25, p[2]], 0.3, licht, 'glow', 12);
          k.halo([p[0], y - 0.4, p[2]], art === 'ballon' ? 0.7 : 1.1, licht, art === 'ballon' ? 0.12 : 0.34); if (nr % 8 === 2) k.lamp([p[0], y - 0.6, p[2]], licht, 24); }
        naechste += alle; }
      s += l; }
  };
  for (const r of PANORAMA) lauf(r.points, GOLD, LICHT, 3.2, 'laterne');
  RING.forEach((r, i) => { lauf(r.points, '#f4f0ff', [ROSA, EIS, '#ffd84d'][i % 3]!, 3.4, 'ballon');
    // Lücke: Sterne an beiden Enden zeigen, dass man hier springt
    for (const p of [r.points[0]!, r.points.at(-1)!]) { for (const a of [0, 0.628]) { const q = Array.from({ length: 11 }, (_, n): P3 => { const w = a + (n * TAU) / 10, e = n % 2 ? 0.24 : 0.55; return [p.x, p.y - 0.75 + Math.cos(w) * e, p.z + Math.sin(w) * e]; }); k.tube('glow', q, 0.05, 5, a ? '#ff8a3a' : '#ffe08a', { shadow: false }); } k.halo([p.x, p.y - 0.75, p.z], 2.4, '#ffd86a', 0.7); } });
  lauf(STERNENRING.points, GOLD, '#bcd0ff', 3, 'stern'); lauf(SICHEL.points, '#e6def7', EIS, 3.4, 'stern'); lauf(KOMET.points, '#ff8a3a', '#ffb04a', 4.2, 'stern');
}

const TORFARBE: Readonly<Record<string, readonly [Tint, Tint]>> = { 'T-THALLE': ['#c98bff', '#ff9ff0'], 'T-TDACH': ['#6f9cff', '#bcd0ff'], 'T-TGOLD': ['#ffc83f', '#fff0b8'], 'T-TBLAU': ['#3fa8ff', '#9fe8ff'], 'T-TROT': ['#ff4f6a', '#ffb0a0'], 'T-TTIEF': ['#35d8a0', '#b8ffd8'] };
function tore(k: Kit): void {
  for (const { tor, an, hinein } of TORE.flatMap(torRinge)) {
    const [c, h] = TORFARBE[tor.id]!, r = T.F_TOR_R + 0.35, F = new Frame([an.x, an.y, an.z], [-hinein.x, 0, -hinein.z]);
    // Hufeisen aus Gold mit Sternen, unten zwei Kristallsockel. Der Durchgang bleibt frei.
    const B = (q: number, d: number): P3[] => Array.from({ length: 37 }, (_, n): P3 => { const a = -0.55 + ((Math.PI + 1.1) * n) / 36; return F.p(Math.cos(a) * q, 2.35 + Math.sin(a) * q * 1.04, d); });
    for (const d of [-0.32, 0.32]) k.tube('paint', B(r, d), 0.2, 8, GOLD); k.tube('lack', B(r - 0.05, 0), 0.24, 14, c); k.tube('glow', B(r - 0.31, 0), 0.035, 6, h, { shadow: false }); k.tube('steel', B(r + 0.5, 0), 0.07, 8, GOLD);
    B(r + 0.5, 0).forEach((p, n) => { if (n % 4 === 2) { ball(k, p, 0.24, h, 'glow', 12); k.halo(p, 1.5, c, 0.6); } });
    for (const s of [-1, 1]) for (const [u, hh, w] of [[r + 0.5, 1.5, 0.34], [r + 0.95, 0.9, 0.26], [r + 0.15, 0.7, 0.2]] as const) k.tube('dunkelglas', [F.p(s * u, 0, 0), F.p(s * u, hh * 0.7, 0), F.p(s * (u + 0.1), hh, 0)], [w, w * 0.8, 0.02], 6, s > 0 ? c : h, { shadow: false });
    k.halo(F.p(0, 2.4, 0), 5.6, c, 0.42); k.lamp(F.p(0, 2.4, 0.8), c, 60);
    // Bodenpfeile vor dem Tor
    for (let q = 0; q < 3; q++) for (const s of [-1, 1]) { const d = 1.6 + q * 1.05, v: P3[] = [F.p(0, 0.05, d), F.p(s * 0.95, 0.05, d + 0.7), F.p(s * 0.95, 0.05, d + 1.05), F.p(0, 0.05, d + 0.35)]; k.poly('glow', s > 0 ? v : [...v].reverse(), v.map(() => [0, 0] as const), q % 2 ? h : c, { normal: [0, 1, 0], shadow: false }); }
  }
}

/** Zwischen den Inseln: Wimpel, Ballons mit Korb und kleine Wolken unter allem. */
function luft(k: Kit): void {
  const paar = (a: Insel, b: Insel, farben: readonly Tint[]): void => { const d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d; pennants(k, [a.x + ux * (a.r + 0.6) - uz * 4, a.y - 1, a.z + uz * (a.r + 0.6) + ux * 4], [b.x - ux * (b.r + 0.6) - uz * 4, b.y - 1, b.z - uz * (b.r + 0.6) + ux * 4], 5, farben); };
  paar(INSELN.wolke, INSELN.mond, [ROSA, '#ffffff', '#ffd84d']); paar(INSELN.karussell, INSELN.mond, [ROT, CREME, TUERKIS]); paar(INSELN.spiegel, INSELN.warte, [FLIEDER, '#ffffff', ROSA]); paar(INSELN.tresor, INSELN.warte, [GOLD, '#0f7058', CREME]);
  for (const [x, y, z, s, c, d] of [[-34, 66, 236, 7, ROT, CREME], [204, 78, 236, 8, TUERKIS, '#ffd84d'], [-28, 92, 128, 6.4, '#ffb52e', NACHT], [198, 60, 150, 6, FLIEDER, '#ffffff'], [84, 74, 352, 8.6, '#ff7a4a', '#fff0c4'], [20, 104, 60, 5, '#3f9ad8', '#ffffff'], [152, 108, 66, 5.4, ROSA, '#ffffff']] as const) {
    const n = 14, P = (q: number, a: number): P3 => { const w = (q / 10) * Math.PI * 0.9, R0 = s * Math.sin(w) * (w > 1.7 ? 1 - (w - 1.7) * 0.22 : 1); return [x + Math.cos(a) * R0, y + s * 1.12 * Math.cos(w), z + Math.sin(a) * R0]; };
    for (let j = 0; j < n; j++) for (let q = 0; q < 10; q++) { const a = (j * TAU) / n, b = ((j + 1) * TAU) / n, v: P3[] = [P(q, a), P(q, b), P(q + 1, b), P(q + 1, a)]; k.poly('cloth', v, v.map((e) => [e[0], e[1]] as const), q === 4 || q === 5 ? (j % 2 ? '#ffffff' : c) : j % 2 ? c : d, { normals: v.map((e): P3 => { const l = Math.hypot(e[0] - x, e[1] - y, e[2] - z); return [(e[0] - x) / l, (e[1] - y) / l, (e[2] - z) / l]; }), shadow: false }); }
    k.block('weave', x, y - s * 1.9, z, s * 0.34, s * 0.24, s * 0.34, '#b98445', 0, ''); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.tube('wire', [[x + u * s * 0.16, y - s * 1.66, z + v * s * 0.16], [x + u * s * 0.24, y - s * 1.02, z + v * s * 0.24]], 0.05, 4, '#5a3a20', { shadow: false }); k.halo([x, y - s * 1.2, z], s * 0.7, '#ff9a4a', 0.7);
  }
  // Grüne Kanten am Mondgarten und unter der Wolke: kleine Büsche in Körben
  for (const [i, n] of [[INSELN.wolke, 6], [INSELN.karussell, 8]] as const) rundum(i, n, i.r + 2.6, (x, z, _, j) => { if (!frei(i, x, z, 3)) return; dreh(k, 'weave', x, z, [[0.3, i.y - 2.6], [0.9, i.y - 1.9], [1, i.y - 1.3]], '#b98445', 12); clump(k, x, i.y - 1.4, z, 1.5, j * 3 + n, j % 2 ? 'fern' : 'broad'); }, 0.3);
}

export function himmel(k: Kit): void { wolke(k); karussell(k); mond(k); rakete(k); wind(k); tresor(k); spiegel(k); warte(k); schienen(k); luft(k); }

/** Bewegtes: Karussell, Windräder, Wirbel in den Toren, Armillarsphäre um die Sternwarte, Triebwerksflammen und aufsteigende Luft. */
export function himmelLeben(b: Buehne): void {
  const I = INSELN, dreht: [Group, (t: number, g: Group) => void][] = [];
  const setze = (bau: (k: Kit) => void, x: number, y: number, z: number, je: (t: number, g: Group) => void): Group => { const g = b.stueck(bau); g.position.set(x, y, z); dreht.push([g, je]); return g; };
  setze(karussellDreht, I.karussell.x, I.karussell.y, I.karussell.z, (t, g) => { g.rotation.y = R.eigenRuhe ? 0 : t * T.F_KARUSSELL; });
  setze((k) => { for (let j = 0; j < 6; j++) { const a = (j * TAU) / 6; const P = (r: number, w: number, y: number): P3 => [Math.cos(a + w) * r, y, Math.sin(a + w) * r]; for (const o of [[P(1, 0, 0.3), P(8.6, -0.16, 0.7), P(8.6, 0.2, -0.5), P(1, 0.5, -0.3)], [P(1, 0.5, -0.3), P(8.6, 0.2, -0.5), P(8.6, -0.16, 0.7), P(1, 0, 0.3)]] as const) k.quad('paint', o as unknown as [P3, P3, P3, P3], '#e9f6ef', [0, 0], { shadow: false }); } ball(k, [0, 0, 0], 1.4, GOLD, 'paint', 14); }, I.wind.x, I.wind.y - 7.4, I.wind.z, (t, g) => { g.rotation.y = -t * 5; });
  for (const [s, r, n] of [[0, 21.6, 0.5], [1, 23, -0.34]] as const) setze((k) => { k.tube('paint', kreis(0, 0, 0, r, 72), 0.2, 8, GOLD, { shadow: false }); for (let j = 0; j < 12; j++) { const a = (j * TAU) / 12, p: P3 = [Math.cos(a) * r, 0, Math.sin(a) * r]; ball(k, p, j % 3 ? 0.4 : 0.85, [LICHT, '#9fc4ff', ROSA, EIS][j % 4]!, j % 3 ? 'glow' : 'paint', 12); if (j % 3 === 0) { k.tube('paint', kreis(p[0], 0, p[2], 1.4, 24), 0.07, 5, '#fff0b8', { shadow: false }); k.halo(p, 2.6, LICHT, 0.4); } } }, I.warte.x, I.warte.y - 3, I.warte.z, (t, g) => { g.rotation.set(0.42 * (s ? -1 : 1), t * n * 0.5, 0.3 * (s ? 1 : -1)); });
  // Tore ruhen in Aufträgen und Turnieren, dann stehen sie auch nicht da.
  const torbau = b.stueck(tore); dreht.push([torbau, (_, g) => { g.visible = !R.eigenRuhe; }]);
  // Wirbel in den Toren: drei gegenläufige Lichtspiralen
  const q = new Quaternion(), vorn = new Vector3(0, 0, 1);
  for (const { tor, an, hinein } of TORE.flatMap(torRinge)) {
    const [c, h] = TORFARBE[tor.id]!, n = new Vector3(-hinein.x, 0, -hinein.z);
    for (const [s, m] of [[1, c], [-1, h]] as const) { const g = b.stueck((k) => { for (let a = 0; a < 5; a++) k.tube('glow', Array.from({ length: 19 }, (_, j): P3 => { const u = j / 18, w = (a * TAU) / 5 + u * 3.4 * s; return [Math.cos(w) * u * 2.35, Math.sin(w) * u * 2.35, s * 0.05]; }), [0.01, 0.02, 0.03, 0.04, 0.045, 0.05, 0.055, 0.055, 0.055, 0.05, 0.045, 0.04, 0.035, 0.03, 0.03, 0.025, 0.02, 0.015, 0.01], 5, m, { shadow: false }); }); g.position.set(an.x, an.y + 2.4, an.z); const dreh2 = new Quaternion(); dreht.push([g, (z) => { g.visible = !R.eigenRuhe; if (!g.visible) return; q.setFromUnitVectors(vorn, n); dreh2.setFromAxisAngle(vorn, z * 2.4 * s); g.quaternion.copy(q).multiply(dreh2); const e = 1 + 0.05 * Math.sin(z * 5 + s); g.scale.set(e, e, 1); }]); }
  }
  const glut = b.punkte(150, 1.5), luftP = b.punkte(90, 0.7);
  const m = (PIPE.x0 + PIPE.x1) / 2;
  b.jeBild((t) => {
    for (const [g, je] of dreht) je(t, g);
    for (let j = 0; j < 150; j++) { const e = j % 6, u = (t * 1.5 + j * 0.618) % 1, x = m + ((e % 3) - 1) * 9, z = I.rakete.z + (e < 3 ? -8 : 8), w = j * 2.4; glut.pos.set([x + Math.cos(w) * 1.6 * (1 - u * 0.75), I.rakete.y - 9 - u * 7.5, z + Math.sin(w) * 1.6 * (1 - u * 0.75)], j * 3); const s = (1 - u) ** 1.4; glut.col.set([1.1 * s, (0.62 - 0.4 * u) * s, 0.2 * s * (1 - u)], j * 3); }
    for (let j = 0; j < 90; j++) { const u = (t * 0.42 + j * 0.618) % 1, a = j * 2.4 + t * 1.3, d = 1 + ((j * 7) % 10); luftP.pos.set([I.wind.x + Math.cos(a) * d, I.wind.y + u * T.F_WIND_HOCH, I.wind.z + Math.sin(a) * d], j * 3); const s = Math.sin(u * Math.PI) * 0.75; luftP.col.set([0.5 * s, 0.95 * s, 0.9 * s], j * 3); }
    glut.fertig(); luftP.fertig();
  });
}
