/**
 * src/look/themes/kronenturmDress.ts: der Kronenturm von innen. Unten eine Halle aus Marmor und Messing, in der Mitte das Großraumbüro
 * unter Lampen, oben der Dachgarten hinter Glas, 78 Meter über den Straßen. Fahrflächen bleiben glatt: Farbe liegt flach auf, alles
 * andere hängt darüber oder steht hinter der Brüstung.
 */
import { inseln, stock } from '../../levels/kronenturm';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { ball, disc, lightChain } from '../ortBau';
import { palm } from '../parts';
import type { LookId } from '../surfaces';
import { clump } from '../tropenFlora';
import { himmel } from './kronenhimmelDress';

export const DACH = 36, BUERO = 12, STRASSE = -42;
const GOLD = '#d99a3a', LICHT = '#ffc873', CREME = '#f3e6cd', TANNE = '#1f4a45', ROT = '#a3172b', NACHT = '#22344f', EIS = '#8ff4ea';
const TAU = Math.PI * 2;
const ring = (x: number, y: number, z: number, r: number, n = 40): P3[] => Array.from({ length: n + 1 }, (_, i): P3 => [x + r * Math.cos((i * TAU) / n), y, z + r * Math.sin((i * TAU) / n)]);

/** Bodenfeld, in Stücke geteilt, damit Licht und Sichtprüfung mitkommen. */
function feld(k: Kit, mat: LookId, x0: number, z0: number, x1: number, z1: number, y: number, tint: Tint | ((i: number, j: number) => Tint), sx = 14, sz = sx): void {
  const nx = Math.max(1, Math.round((x1 - x0) / sx)), nz = Math.max(1, Math.round((z1 - z0) / sz));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * j) / nz, d = z0 + ((z1 - z0) * (j + 1)) / nz;
    k.quad(mat, [[a, y, d], [b, y, d], [b, y, c], [a, y, c]], typeof tint === 'function' ? tint(i, j) : tint, [a, -d], { shadow: false });
  }
}

/** Podest mit zwei Auffahrten: Belag oben und auf den Schrägen, Verkleidung an den Längsseiten, Leuchtkante. */
function podest(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, h: number, r: number, mat: LookId, oben: Tint, seite: Tint, kante: Tint): void {
  const e = 0.014, q = (a: number, ya: number, b: number, yb: number): void => k.quad(mat, [[a, ya + e, z1], [b, yb + e, z1], [b, yb + e, z0], [a, ya + e, z0]], oben, [a, -z1], { shadow: false });
  q(x0, y + h, x1, y + h); q(x0 - r, y, x0, y + h); q(x1, y + h, x1 + r, y);
  for (const s of [-1, 1]) {
    const z = s < 0 ? z0 - e : z1 + e, n = (P: P3[]): P3[] => (s < 0 ? P.reverse() : P);
    const P = n([[x0 - r, y, z], [x1 + r, y, z], [x1, y + h, z], [x0, y + h, z]]);
    k.poly('paint', P, P.map((p) => [p[0], p[1]] as const), seite, { shadow: false });
    k.tube('glow', [[x0 - r, y + 0.05, z + s * 0.02], [x1 + r, y + 0.05, z + s * 0.02]], 0.035, 5, kante, { shadow: false });
  }
}

// --- Halle, 0 m -----------------------------------------------------------------------------------------------------------------------------------

function halle(k: Kit): void {
  // Marmor im Schachbrett, darin der rote Teppich von der Tür bis zum Glashang
  const marmor = (i: number, j: number): Tint => ((i + j) % 2 ? scale(CREME, 0.98 - ((i * 7 + j * 3) % 5) * 0.018) : scale(TANNE, 1 + ((i * 5 + j) % 4) * 0.07));
  feld(k, 'tileWall', 0, 248, 78, 320, 0, marmor, 3);
  feld(k, 'tileWall', 90, 248, 168, 320, 0, marmor, 3);
  feld(k, 'cloth', 80, 248, 88, 320, 0, ROT, 8);
  for (const s of [-1, 1]) {
    const f = (a: number, b: number, m: LookId, t: Tint): void => { const u = 84 + s * a, v = 84 + s * b; feld(k, m, Math.min(u, v), 248, Math.max(u, v), 320, 0, t, 2, 12); };
    f(4, 4.35, 'paint', GOLD); f(4.35, 5.65, 'tileWall', TANNE); f(5.65, 6, 'paint', GOLD);
  }
  // Stern unter der Drehtür
  disc(k, 'tileWall', 84, 0, 280, 11, CREME, 0.012, 48);
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16, lang = i % 2 ? 6.6 : 10, P = (w: number, r: number): P3 => [84 + Math.cos(w) * r, 0.022, 280 + Math.sin(w) * r];
    for (const s of [-1, 1]) { const T: P3[] = s < 0 ? [[84, 0.022, 280], P(a, lang), P(a - 0.19, 3.7)] : [[84, 0.022, 280], P(a + 0.19, 3.7), P(a, lang)]; k.poly('paint', T, T.map((p) => [p[0], -p[2]] as const), s < 0 ? (i % 2 ? TANNE : GOLD) : i % 2 ? '#123330' : '#f0c063', { normal: [0, 1, 0], shadow: false }); }
  }
  for (const r of [10.4, 11]) k.tube('steel', ring(84, 0.004, 280, r, 64), 0.05, 5, GOLD, { shadow: false });
  // Seiten: Säulen, hohe Bogenfenster, Gesims
  for (const s of [-1, 1]) {
    const x = 84 + 86.2 * s, i0 = x - 1.7 * s;
    k.block('paint', x, -2, 284, 3, 21, 72, '#173733');
    k.block('tileWall', i0 + 0.1 * s, 0, 284, 0.3, 2.4, 72, TANNE);
    for (const [y, h] of [[2.4, 0.22], [13.9, 0.5], [16.4, 0.35]] as const) k.block('steel', i0, y, 284, 0.55, h, 72, GOLD);
    k.block('paint', i0 + 0.05 * s, 14.4, 284, 0.3, 2, 72, CREME);
    for (let j = 0; j < 9; j++) {
      const z = 252 + j * 8;
      const B = Array.from({ length: 13 }, (_, n): P3 => [i0 - 0.05 * s, 9.6 + 2.8 * Math.sin((n * Math.PI) / 12), z - s * 2.8 * Math.cos((n * Math.PI) / 12)]);
      const fenster: P3[] = [[i0 - 0.05 * s, 3.1, z + s * 2.8], [i0 - 0.05 * s, 3.1, z - s * 2.8], ...B];
      const innen = [...fenster].reverse();
      k.poly('glow', innen, innen.map((p) => [p[2], p[1]] as const), j % 2 ? '#d98d3e' : '#b86a2c', { normal: [-s, 0, 0], shadow: false });
      k.tube('steel', [[i0 - 0.1 * s, 3, z + s * 2.8], ...B, [i0 - 0.1 * s, 3, z - s * 2.8]].reverse() as P3[], 0.16, 7, GOLD);
      for (const u of [-1.4, 0, 1.4]) k.block('steel', i0 - 0.08 * s, 3.1, z + u, 0.1, 6.5 + 2.8 * Math.cos(u / 2.2), 0.11, NACHT);
      for (const h of [5.2, 7.4, 9.6]) k.block('steel', i0 - 0.08 * s, h, z, 0.1, 0.09, 5.6, NACHT);
      // Säule zwischen den Fenstern
      const zs = z + 4;
      if (j < 8) {
        k.tube('stucco', [[i0, 0, zs], [i0, 0.5, zs], [i0, 0.9, zs], [i0, 12.4, zs], [i0, 13.9, zs]], [1.05, 1.05, 0.74, 0.62, 1.15], 16, CREME);
        for (const h of [0.75, 1.25, 11.9, 13.3]) k.tube('steel', [[i0, h, zs], [i0, h + 0.2, zs]], h > 13 ? 1.05 : 0.8, 16, GOLD);
        k.lamp([i0 - 2 * s, 7, zs], LICHT, 40);
      }
    }
  }
  // Goldene Rippen tragen das offene Glasdach; daran hängen zwei Kronleuchter
  for (const z of [252, 268, 292, 316]) {
    const B = (h: number): P3[] => Array.from({ length: 41 }, (_, i): P3 => [84 - 85 * Math.cos((i * Math.PI) / 40), 14 + h * Math.sin((i * Math.PI) / 40), z]);
    k.tube('steel', B(25), 0.42, 9, GOLD);
    k.tube('glow', B(24.4), 0.1, 5, LICHT, { shadow: false });
  }
  for (const u of [0.18, 0.34, 0.5, 0.66, 0.82]) { const a = u * Math.PI, p = (z: number): P3 => [84 - 85 * Math.cos(a), 14 + 25 * Math.sin(a), z]; k.tube('steel', [p(252), p(316)], 0.16, 6, GOLD); }
  for (const x of [40, 128]) {
    const y = 13;
    k.tube('steel', [[x, y, 280], [x, 36, 280]], 0.09, 6, GOLD);
    for (const [r, h, n] of [[5.4, 0, 20], [3.8, 1.9, 14], [2.1, 3.6, 9]] as const) {
      k.tube('steel', ring(x, y + h, 280, r), 0.16, 7, GOLD);
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n, u = x + r * Math.cos(a), v = 280 + r * Math.sin(a);
        k.tube('glow', [[u, y + h + 0.15, v], [u, y + h + 0.62, v], [u, y + h + 1.05, v]], [0.12, 0.17, 0.02], 7, '#fff0c4', { shadow: false });
        k.tube('glow', [[u, y + h - 0.2, v], [u, y + h - 0.75, v], [u, y + h - 1.1, v]], [0.03, 0.13, 0.01], 5, i % 3 ? EIS : '#fff6dc', { shadow: false });
        if (i % 4 === 0) k.tube('steel', [[u, y + h, v], [x, y + h + 3.4, 280]], 0.04, 5, GOLD);
      }
    }
    k.halo([x, y + 1.4, 280], 11, LICHT, 0.42);
    for (const d of [-4, 4]) k.lamp([x + d, y - 1, 280], LICHT, 170);
  }
  // Empfangstresen und Freitreppe
  podest(k, 56, 70, 284, 290, 0, 0.99, 3, 'tileWall', '#12302d', '#7c4a2a', LICHT);
  k.quad('paint', [[57.2, 1.01, 288.6], [68.8, 1.01, 288.6], [68.8, 1.01, 285.4], [57.2, 1.01, 285.4]], GOLD, [0, 0], { shadow: false });
  k.quad('tileWall', [[57.5, 1.02, 288.3], [68.5, 1.02, 288.3], [68.5, 1.02, 285.7], [57.5, 1.02, 285.7]], '#1a423d', [0, 0], { shadow: false });
  podest(k, 104, 115, 279, 284, 0, 1.55, 4, 'tileWall', CREME, '#c9b48e', LICHT);
  k.quad('cloth', [[107, 1.572, 284], [112, 1.572, 284], [112, 1.572, 279], [107, 1.572, 279]], ROT, [0, 0], { shadow: false });
}

// --- Großraumbüro, 12 m -------------------------------------------------------------------------------------------------------------------------------

const ZETTEL = ['#ffd84d', '#ff8f6b', '#7fe0c8', '#ff9fc4', '#fff3d6'];
function buero(k: Kit): void {
  const y = BUERO;
  // Dielen außen und im Mittelgang, Teppichinseln in vier Farben dazwischen
  const diele = (i: number, j: number): Tint => ['#d9ac74', '#cf9f66', '#e0b57f'][(i * 2 + j) % 3]!;
  feld(k, 'planks', 0, 144, 168, 152, y, diele, 6, 4); feld(k, 'planks', 0, 200, 168, 208, y, diele, 6, 4);
  feld(k, 'planks', 0, 152, 14, 200, y, diele, 7, 6); feld(k, 'planks', 154, 152, 168, 200, y, diele, 7, 6); feld(k, 'planks', 78, 152, 90, 200, y, diele, 6);
  const teppich = [['#2c6f7d', '#347f8c'], ['#c96f3c', '#d67d48'], ['#4a4f8c', '#565c9c'], ['#3f7d5a', '#4a8b66']] as const;
  const T = (x0: number, z0: number, x1: number, z1: number, n: number): void => feld(k, 'cloth', x0, z0, x1, z1, y, (i, j) => teppich[n]![(i + j) % 2]!, 4);
  T(14, 152, 46, 200, 0); T(46, 152, 78, 200, 1); T(90, 152, 122, 200, 2); T(122, 152, 154, 200, 3);
  // Laufwege als helle Linien im Teppich
  for (const x of [46, 122]) feld(k, 'paint', x - 0.12, 152, x + 0.12, 200, y + 0.008, CREME, 1, 12);
  for (const x of [78, 90]) feld(k, 'paint', x - 0.15, 152, x + 0.15, 200, y + 0.008, NACHT, 1, 12);
  // Drei Stockwerke Büros an beiden Seiten: helle Räume, Regale, Jalousien, Pflanzen
  for (const s of [-1, 1]) {
    const x = 84 + 86.2 * s, i0 = x - 1.7 * s;
    k.block('paint', x, y - 2, 176, 3, 16.4, 64, '#31445e');
    for (let j = 0; j < 8; j++) for (let e = 0; e < 3; e++) {
      const z = 148 + j * 8, b = y + 0.5 + e * 4.6, n = (j * 5 + e * 3 + (s > 0 ? 2 : 0)) % 7, hell = ['#ffd9a0', '#ffe6bd', '#bfe9f2', '#ffcf8c'][n % 4]!;
      const F = new Frame([i0 - 0.06 * s, b, z - s * 3.6], [-s, 0, 0]);
      k.box('glow', F, 0, 7.2, 0, 3.8, 0, 0.02, scale(hell, 0.62), 'blrtu');
      if (n < 3) for (let r = 0; r < 3; r++) { k.box('paint', F, 0.4, 3.1, 0.5 + r * 1.05, 0.6 + r * 1.05, 0.03, 0.2, '#6d4a30', 'bu'); for (let m = 0; m < 6; m++) k.box('paint', F, 0.5 + m * 0.42, 0.86 + m * 0.42, 0.6 + r * 1.05, 1.1 + r * 1.05 + ((m * 7 + r) % 3) * 0.12, 0.03, 0.16, [ROT, TANNE, GOLD, '#3b67a8', CREME][(m + r + j) % 5]!, 'bu'); }
      else if (n < 5) for (let m = 0; m < 9; m++) k.box('paint', F, 0.2, 7, 3.6 - m * 0.2, 3.68 - m * 0.2, 0.03, 0.08, CREME, 'blr');
      else for (let m = 0; m < 12; m++) k.box('paint', F, 0.6 + (m % 6) * 0.55, 1 + (m % 6) * 0.55, 1.7 + Math.floor(m / 6) * 0.7, 2.1 + Math.floor(m / 6) * 0.7, 0.03, 0.05, ZETTEL[(m * 3 + j) % 5]!, 'blrtu');
      // Schreibtisch mit Bildschirm im Gegenlicht
      k.box('paint', F, 4.1, 6.7, 0.95, 1.08, 0.03, 0.4, '#5b3d29'); k.box('dark', F, 4.8, 5.9, 1.25, 1.95, 0.06, 0.12, '#1d2738', 'b'); k.box('paint', F, 4.3, 4.45, 0, 0.95, 0.1, 0.3, NACHT); k.box('paint', F, 6.35, 6.5, 0, 0.95, 0.1, 0.3, NACHT);
      k.box('steel', F, -0.4, 7.6, -0.42, 0, 0, 0.45, e ? CREME : NACHT);
      if (e === 0 && j % 2) k.lamp(F.p(3.6, 2, 2), LICHT, 30);
    }
    k.block('steel', i0, y + 14.1, 176, 0.9, 0.5, 64, CREME);
  }
  // Lampenreihen an Schienen über den Teppichen; Mitte und Schleuderbahnen bleiben frei
  for (const [i, x] of [22, 38, 54, 70, 98, 114, 130, 146].entries()) {
    k.block('steel', x, y + 10.4, 176, 0.22, 0.3, 50, NACHT);
    for (let j = 0; j < 7; j++) {
      const z = 155 + j * 7, h = y + 7.6 + ((i + j) % 3) * 0.5, c = [LICHT, '#ffb86a', '#ffe2ae'][(i + j) % 3]!;
      k.tube('wire', [[x, y + 10.4, z], [x, h + 1, z]], 0.02, 4, NACHT);
      k.tube('paint', [[x, h + 1.05, z], [x, h + 0.8, z], [x, h, z]], [0.12, 0.45, 1.05], 16, ['#d65a35', '#1f6f78', '#e0a63a', '#f0e2c6'][(i + j) % 4]!, { cap: false });
      ball(k, [x, h + 0.12, z], 0.4, '#fff1cf', 'glow', 10);
      k.halo([x, h, z], 2.6, c, 0.34);
      if ((i + j) % 2 === 0) k.lamp([x, h - 0.7, z], LICHT, 34);
    }
  }
  // Schreibtische, Konferenztisch, Rednerpult
  for (const z of [169, 181]) {
    podest(k, 56, 73, z, z + 2, y, 0.74, 2.4, 'teak', '#e0a566', '#5a7484', LICHT);
    for (let i = 0; i < 5; i++) {
      const x = 58 + i * 3.3, B = (a: number, b: number, c: number, d: number, t: Tint, h = 0.765): void => k.quad('paint', [[x + a, y + h, z + d], [x + b, y + h, z + d], [x + b, y + h, z + c], [x + a, y + h, z + c]], t, [0, 0], { shadow: false });
      B(0, 1.1, 0.5, 0.9, '#2b3648'); B(0.06, 1.04, 0.55, 0.85, '#8fa3b5', 0.772); B(1.4, 1.95, 0.4, 1.2, '#fff7e4'); B(1.55, 2.1, 0.7, 1.5, '#fdeec9', 0.77); B(0.2, 0.55, 1.2, 1.55, ZETTEL[i]!);
    }
  }
  podest(k, 96, 114, 172, 177, y, 1.06, 3.5, 'teak', '#7a4527', '#3a2418', '#ffa24d');
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 97.6 + i * 2.7, z = 174.5 + s * 1.5; k.quad('paint', [[x, y + 1.086, z + 0.4], [x + 1.2, y + 1.086, z + 0.4], [x + 1.2, y + 1.086, z - 0.4], [x, y + 1.086, z - 0.4]], CREME, [0, 0], { shadow: false }); k.quad('paint', [[x + 0.15, y + 1.093, z + 0.27], [x + 0.95, y + 1.093, z + 0.27], [x + 0.95, y + 1.093, z + 0.2], [x + 0.15, y + 1.093, z + 0.2]], ROT, [0, 0], { shadow: false }); }
  podest(k, 99, 110, 184, 189, y, 1.34, 4, 'cloth', '#b03a4c', NACHT, LICHT);
}

// --- Dachgarten, 36 m ------------------------------------------------------------------------------------------------------------------------------------

function dachgarten(k: Kit): void {
  const y = DACH;
  // Teakdeck rundherum, Rasenfelder, heller Naturstein als Wegekreuz
  const deck = (i: number, j: number): Tint => ['#c9a47c', '#bf9a72', '#d3b088'][(i + j * 2) % 3]!, stein = (i: number, j: number): Tint => scale((((i + 1) >> 1) + ((j + 1) >> 1)) % 2 ? '#fbf0da' : '#e9c9a6', 0.96 + ((i * 5 + j * 7) % 5) * 0.02);
  feld(k, 'teakDeck', 0, 0, 168, 14, y, deck, 7); feld(k, 'teakDeck', 0, 52, 168, 64, y, deck, 7, 6);
  feld(k, 'teakDeck', 0, 14, 14, 52, y, deck, 7); feld(k, 'teakDeck', 154, 14, 168, 52, y, deck, 7);
  const gras = (i: number, j: number): Tint => ((i + j) % 2 ? '#a3cf62' : '#8fbd52');
  feld(k, 'grass', 14, 14, 50, 52, y, gras, 4); feld(k, 'grass', 118, 14, 154, 52, y, gras, 4);
  feld(k, 'concRaw', 50, 14, 118, 52, y, stein, 3.8);
  for (let i = 1; i < 18; i += 2) { const x = 50 + (68 * i) / 18; feld(k, 'paint', x - 0.05, 14, x + 0.05, 52, y + 0.008, '#c98d4a', 1, 13); }
  for (let j = 1; j < 10; j += 2) { const z = 14 + 3.8 * j; feld(k, 'paint', 50, z - 0.05, 118, z + 0.05, y + 0.008, '#c98d4a', 14, 1); }
  for (const [a, b, c, d] of [[13.8, 14, 50, 14.3], [13.8, 51.7, 50, 52], [118, 14, 154.2, 14.3], [118, 51.7, 154.2, 52], [13.8, 14, 14.1, 52], [49.8, 14, 50.1, 52], [117.9, 14, 118.2, 52], [153.9, 14, 154.2, 52]] as const) feld(k, 'paint', a, b, c, d, y + 0.012, CREME, 12);
  // Mosaik unter der Krone
  for (const [r, c, h] of [[9.5, TANNE, 0.012], [8.9, '#e6b04c', 0.017], [8.3, CREME, 0.022]] as const) disc(k, 'tileWall', 84, y, 18, r, c, h, 40);
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, P: P3[] = [[84, y + 0.03, 18], [84 + Math.cos(a + 0.2) * 3.2, y + 0.03, 18 + Math.sin(a + 0.2) * 3.2], [84 + Math.cos(a) * 7.8, y + 0.03, 18 + Math.sin(a) * 7.8], [84 + Math.cos(a - 0.2) * 3.2, y + 0.03, 18 + Math.sin(a - 0.2) * 3.2]]; k.poly('paint', P, P.map((p) => [p[0], -p[2]] as const), i % 2 ? '#e09a35' : '#1f7f78', { normal: [0, 1, 0], shadow: false }); }
  // Leerer Pool: hellblaue Kacheln, Schwimmbahnen, helle Wannenkante
  const blau = (i: number, j: number): Tint => ['#4cc3d3', '#56cfdc', '#45b7ca'][(i + j) % 3]!;
  feld(k, 'tileWall', 61, 27, 68, 43, y + 0.014, blau, 2);
  for (const [xa, ya, xb, yb] of [[56, 1.85, 61, 0], [68, 0, 73, 1.85]] as const) for (let j = 0; j < 8; j++) for (let i = 0; i < 3; i++) {
    const m = (t: number): [number, number] => [xa + (xb - xa) * t, y + ya + (yb - ya) * t + 0.016], [a, ha] = m(i / 3), [b, hb] = m((i + 1) / 3), z = 27 + j * 2;
    k.quad('tileWall', [[a, ha, z + 2], [b, hb, z + 2], [b, hb, z], [a, ha, z]], blau(i, j), [a, -z], { shadow: false });
  }
  for (const x of [63, 66]) feld(k, 'paint', x - 0.14, 27.6, x + 0.14, 42.4, y + 0.022, '#17466b', 1, 5);
  for (const [x, s] of [[56, -1], [73, 1]] as const) { k.block('tileWall', x + s * 0.06, y, 35, 0.14, 1.83, 16, CREME); k.block('glow', x + s * 0.1, y + 1.45, 35, 0.12, 0.09, 16, EIS); }
  // Hubschrauberplatz
  podest(k, 98, 111, 29, 42, y, 1.35, 4, 'roofTar', '#59636e', NACHT, '#ff6b4a');
  const h = y + 1.35;
  for (const [r, c, e] of [[5.9, '#ffd23f', 0.02], [5.4, '#59636e', 0.025]] as const) disc(k, 'paint', 104.5, h, 35.5, r, c, e, 44);
  for (const [x0, z0, x1, z1] of [[102, 32.4, 103.2, 38.6], [105.8, 32.4, 107, 38.6], [103.2, 34.9, 105.8, 36.1]] as const) feld(k, 'paint', x0, z0, x1, z1, h + 0.032, '#fff6e2', 9);
  for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.39; ball(k, [104.5 + Math.cos(a) * 6.3, h + 0.05, 35.5 + Math.sin(a) * 6.3], 0.13, i % 2 ? '#ff7a4d' : EIS, 'glow', 7); }
  // Hinter der Brüstung: Pflanztröge mit Palmen und Büschen auf einem Gesims über der Straße
  for (const s of [-1, 1]) {
    const x = 84 + 88.2 * s;
    k.block('stucco', x, y - 3.2, 32, 6.6, 3.1, 64, CREME); k.block('steel', 84 + 91.4 * s, y - 0.1, 32, 0.3, 0.5, 64, GOLD);
    for (let j = 0; j < 8; j++) {
      const z = 4 + j * 8;
      k.block('stucco', x + 0.4 * s, y - 0.1, z, 3, 0.95, 5.6, '#c8704a');
      palm(k, x + 0.4 * s, y + 0.7, z, 6.5 + (j % 3) * 1.6, j % 3 === 1 ? 'fan' : 'feather', j * 7 + (s > 0 ? 40 : 3));
      for (const d of [-1.9, 0, 1.9]) clump(k, x + 0.2 * s, y + 0.75, z + d, 1.5, j * 5 + d * 3 + s, j % 2 ? 'broad' : 'fern');
      k.lamp([x - 2 * s, y + 2.4, z], LICHT, 26);
    }
  }
  // Lichterketten von Brüstung zu Brüstung, hoch genug für jeden Trick
  for (const z of [6, 18, 46, 58]) {
    for (const x of [-1.2, 169.2]) k.tube('steel', [[x, y - 1, z], [x, y + 15, z]], 0.14, 7, NACHT);
    lightChain(k, [-1.2, y + 15, z], [169.2, y + 15, z], 5, { gap: 2.1, power: 12, every: 6, halo: 0.8, tints: [LICHT, '#ff9a5c', LICHT, '#9fe8d0'] });
  }
  // Gestufter Kopf des Turms hinter der Nordkante, darüber die Krone (weit/wahrzeichen/kronenturm.ts)
  for (const [i, [b, h0, h1, z]] of ([[168, 0, 6, -3], [132, 6, 11, -5], [96, 11, 15, -7]] as const).entries()) {
    k.block('stucco', 84, y + h0 - (i ? 0 : 4), z, b, h1 - h0 + (i ? 0 : 4), 5, i % 2 ? '#d9b98c' : CREME);
    k.block('steel', 84, y + h1, z, b + 0.8, 0.4, 5.6, GOLD); k.block('glow', 84, y + h1 - 0.35, z + 2.55, b, 0.14, 0.14, LICHT);
    for (let j = 0; j <= b / 6; j++) { const x = 84 - b / 2 + j * 6; k.block('steel', x, y + h0, z + 2.6, 0.5, h1 - h0, 0.3, GOLD); if (j < b / 6) for (const u of [1.3, 2.65, 4]) k.box('glow', new Frame([x + u, y + h0 + 0.8, z + 2.52], [0, 0, 1]), 0, 0.7, 0, h1 - h0 - 1.9, 0, 0.03, (j * 5 + i + u) % 4 > 1 ? '#e0944a' : '#5a4a5c', 'blrtu'); }
  }
}

// --- Gemeinsames -----------------------------------------------------------------------------------------------------------------------------------------

function einbauten(k: Kit): void {
  for (const { x, z } of inseln) {
    const y = stock(z), oben = y + 0.7, art = z < 60 ? 0 : z < 200 ? 1 : 2;
    const F = (s: number): Frame => new Frame([x - 6 * s, y, z + 1.6 * s], [0, 0, s]);
    k.quad(art === 2 ? 'cloth' : 'teak', [[x - 5.98, oben + 0.014, z + 1.58], [x + 5.98, oben + 0.014, z + 1.58], [x + 5.98, oben + 0.014, z - 1.58], [x - 5.98, oben + 0.014, z - 1.58]], ['#c98a52', '#d8b184', ROT][art]!, [x, -z], { shadow: false });
    for (const s of [-1, 1]) {
      const f = F(s);
      k.box('paint', f, 0, 12, 0, 0.7, 0.005, 0.02, ['#b9633f', '#46627a', '#f0dfc0'][art]!, 'blrtu');
      if (art === 1) for (let i = 0; i < 8; i++) { k.box('steel', f, 0.1 + i * 1.5, 1.45 + i * 1.5, 0.08, 0.62, 0.02, 0.05, i % 3 ? '#5c7d97' : '#c96f3c', 'blrtu'); k.box('steel', f, 0.6 + i * 1.5, 0.95 + i * 1.5, 0.33, 0.38, 0.05, 0.09, CREME, 'b'); }
      if (art === 0) for (let i = 0; i < 24; i++) k.box('teak', f, i * 0.5 + 0.03, i * 0.5 + 0.47, 0.06, 0.64, 0.02, 0.05, i % 2 ? '#c98a52' : '#b87a45', 'blrtu');
      if (art === 2) for (let i = 0; i < 12; i++) k.box('steel', f, i + 0.42, i + 0.58, 0.05, 0.6, 0.02, 0.06, GOLD, 'bu');
      k.box('glow', f, 0, 12, 0.02, 0.06, 0.05, 0.08, LICHT, 'blr');
    }
  }
  for (const x of [25, 142]) for (const z of [34, 182, 274]) {
    const y = stock(z);
    for (const s of [-1, 1]) {
      const f = new Frame([x + s * 0.46, y, s > 0 ? z + 16 : z], [s, 0, 0]);
      if (z === 34) {
        // Grüne Wand
        k.box('mossWall', f, 0, 16, 0, 4.7, 0, 0.02, '#8fb35c', 'blrtu');
        for (let i = 0; i < 34; i++) { const a = 0.5 + ((i * 6.13) % 15), h = 0.4 + ((i * 2.57) % 3.9), g = ['#ff7aa8', '#ffd34d', '#fff1df', '#c98bff'][i % 4]!; for (let b = 0; b < 6; b++) { const w = (b * TAU) / 5, m = b < 5 ? 0.19 : 0, r = b < 5 ? 0.14 : 0.1, B = Array.from({ length: 7 }, (_, n): P3 => f.p(a + m * Math.cos(w) + r * Math.cos((n * TAU) / 7), h + m * Math.sin(w) + r * Math.sin((n * TAU) / 7), b < 5 ? 0.03 : 0.04)); k.poly('paint', B, B.map((p) => [p[2], p[1]] as const), b < 5 ? g : '#ffe9a0', { shadow: false }); } }
      } else if (z === 182) {
        // Schreibwand voller Zettel und Kurven
        k.box('paint', f, 0, 16, 0, 4.7, 0, 0.02, '#f4f1e6', 'blrtu');
        for (let i = 0; i < 40; i++) { const a = 0.5 + ((i * 2.33) % 5.6), h = 0.8 + ((i * 1.37) % 3.2); k.box('paint', f, a, a + 0.5, h, h + 0.5, 0.02, 0.03, ZETTEL[i % 5]!, 'blrtu'); }
        for (const [n, c] of [ROT, '#1f7f9a', '#e08a2c'].entries()) k.tube('paint', Array.from({ length: 12 }, (_, i) => f.p(7.4 + i * 0.7, 0.9 + n * 0.5 + i * (0.12 + n * 0.09) + 0.35 * Math.sin(i * 1.7 + n), 0.04)), 0.05, 5, c, { shadow: false });
        for (const h of [0, 4.55]) k.box('steel', f, 0, 16, h, h + 0.15, 0.02, 0.07, NACHT, 'b');
      } else {
        // Wasserwand in Messing
        k.box('tileWall', f, 0, 16, 0, 4.7, 0, 0.02, '#1d6f74', 'blrtu');
        for (let i = 0; i < 22; i++) k.box('glow', f, 0.5 + i * 0.7, 0.58 + i * 0.7 + (i % 3) * 0.05, 0.25, 4.45, 0.02, 0.035, i % 3 ? '#4fc7c4' : '#a5f2e6', 'blrtu');
        for (const h of [0, 4.5]) k.box('steel', f, 0, 16, h, h + 0.2, 0.02, 0.09, GOLD, 'b');
      }
    }
    for (const [e, n] of [[z, -1], [z + 16, 1]] as const) k.box(z === 34 ? 'mossWall' : 'steel', new Frame([x - 0.48 * n, y, e + 0.012 * n], [0, 0, n]), 0, 0.96, 0, 4.7, 0, 0.01, z === 34 ? '#8fb35c' : z === 182 ? NACHT : GOLD, 'blrtu');
    k.block('steel', x, y + 4.7, z + 8, 1.05, 0.1, 16.1, z === 182 ? NACHT : GOLD);
  }
  // Die sechs Sprungbänke
  for (const x of [25, 142]) for (const z of [42, 188, 298]) {
    const a = x < 84 ? x + 5 : x - 15, y = stock(z), west = x < 84, [ya, yb] = west ? [y, y + 1.75] : [y + 1.75, y], art = z < 60 ? 0 : z < 200 ? 1 : 2;
    k.quad((['teakDeck', 'planks', 'tileWall'] as const)[art]!, [[a, ya + 0.014, z + 6], [a + 10, yb + 0.014, z + 6], [a + 10, yb + 0.014, z], [a, ya + 0.014, z]], ['#d39a65', '#e39a4c', '#d8c49c'][art]!, [a, -z], { shadow: false });
    for (let i = 0; i < 3; i++) { const m = (t: number): P3 => [a + 10 * t, ya + (yb - ya) * t + 0.03, 0], t0 = (west ? 0.2 : 0.65) + (west ? i : -i) * 0.22, d = west ? 0.12 : -0.12, z0 = z + 3, P = (t: number, u: number): P3 => { const p = m(t); return [p[0], p[1], z0 + u]; }; const Q: P3[] = [P(t0, 1.8), P(t0 + d, 0), P(t0, -1.8), P(t0 + d * 0.5, -1.8), P(t0 + d * 1.5, 0), P(t0 + d * 0.5, 1.8)]; for (const T of [[Q[0]!, Q[1]!, Q[4]!, Q[5]!], [Q[1]!, Q[2]!, Q[3]!, Q[4]!]]) { const o = west ? [...T].reverse() : T; k.poly('paint', o, o.map((p) => [p[0], p[2]] as const), CREME, { normal: [0, 1, 0], shadow: false }); k.poly('paint', [...o].reverse(), o.map((p) => [p[0], p[2]] as const), CREME, { normal: [0, 1, 0], shadow: false }); } }
  }
  // Südwand mit den Eingangstoren
  for (let j = 0; j < 24; j++) {
    const x = 3.5 + j * 7;
    k.block('stucco', x, -0.15, 323, 7, 17, 5, CREME);
    k.block('steel', x - 3.5, 0, 320.35, 0.7, 14, 0.5, GOLD);
    k.box('glow', new Frame([x + 3, 0.5, 320.42], [0, 0, -1]), 0, 6, 0, 8.6, 0, 0.03, j % 3 === 1 ? '#5f9fae' : '#b8743a', 'blrtu');
    for (const h of [2.5, 4.5, 6.5]) k.block('steel', x, h, 320.36, 6.4, 0.12, 0.14, NACHT);
    for (const u of [-2, -1, 0, 1, 2]) k.block('steel', x + u, 0.5, 320.36, 0.1, 8.6, 0.14, NACHT);
    k.block('steel', x, 9.3, 320.3, 7, 0.4, 0.6, GOLD);
    k.block('cloth', x, 10.2, 320.34, 3.2, 3.6, 0.1, j % 2 ? ROT : TANNE);
  }
  // Glasfelder der Hänge, bündig; die Fensterreihen darauf schaltet die Eigenheit an
  for (const [a, b] of [[64, 144], [208, 248]] as const) for (let x = 0; x < 168; x += 6) for (let z = a; z < b; z += 8) {
    const p = (u: number, v: number): P3 => [u, stock(v) + 0.024, v];
    k.quad('paint', [p(x + 0.07, z + 7.92), p(x + 5.93, z + 7.92), p(x + 5.93, z + 0.08), p(x + 0.07, z + 0.08)], ['#2c5d86', '#27557c', '#336892', '#3a739d', '#30628c'][(x / 6 + Math.floor(z / 16)) % 5]!, [0, 0], { shadow: false });
  }
  // Schultern der Hänge: goldene Stufen mit Lichtkante
  for (const s of [-1, 1]) for (const [a, b] of [[64, 144], [208, 248]] as const) for (let v = a + 2; v < b; v += 4) {
    const h = stock(v), x = 84 + 88.6 * s;
    k.block('stucco', x, h - 14, v, 9, 15, 3.98, ((v - a) / 4) % 2 < 1 ? CREME : '#e2cda6'); k.block('steel', x, h + 1, v, 9, 0.22, 3.99, GOLD); k.block('glow', 84 + 84.05 * s, h + 0.75, v, 0.1, 0.16, 3.7, LICHT);
  }
}

export function dress(k: Kit): void {
  halle(k);
  buero(k);
  dachgarten(k);
  einbauten(k);
  himmel(k);
}

// --- Stadt ---------------------------------------------------------------------------------------------------------------------------------------------

/** Straßen laufen im Raster von 44 m; dazwischen Häuser, nah niedrig, fern hoch. Vom Dach schaut man auf ihre Dächer hinunter. */
export function weit(k: Kit): void {
  const S = STRASSE;
  for (let i = -6; i < 7; i++) for (let j = -6; j < 8; j++) k.quad('asphalt', [[84 + i * 60 - 30, S, 130 + j * 60 + 30], [84 + i * 60 + 30, S, 130 + j * 60 + 30], [84 + i * 60 + 30, S, 130 + j * 60 - 30], [84 + i * 60 - 30, S, 130 + j * 60 - 30]], '#39405a', [0, 0], { shadow: false });
  // Der Sockel des Turms
  k.block('stucco', 84, S, 32, 170, DACH - S - 3.2, 68, '#8f7f86'); k.block('stucco', 84, S, 232, 172, -S - 2.2, 180, '#8f7f86');
  for (const s of [-1, 1]) for (let h = S + 3; h < DACH - 5; h += 4.2) k.block('glow', 84 + 85.1 * s, h, 32, 0.12, 1.2, 60, (Math.round(h) * 7) % 3 ? '#b9733a' : '#3f6d8a', 0, s < 0 ? 'rfbu' : 'lfbu');
  for (let i = -5; i < 6; i++) for (let j = -5; j < 8; j++) {
    const x = 84 + i * 44, z = 120 + j * 44, dx = Math.max(0, Math.abs(x - 84) - 84), dz = Math.max(0, Math.abs(z - 160) - 164), d = Math.hypot(dx, dz);
    if (dx < 14 && dz < 14) continue;
    const zufall = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1, b = 21 + zufall * 9, t = 21 + ((zufall * 7) % 1) * 9;
    const oben = d < 60 ? -28 + zufall * 38 : d < 130 ? -14 + zufall * 58 : 8 + zufall ** 2 * 96, wand = ['#6d5a78', '#56628a', '#84606a', '#4d5678'][(i * 3 + j * 5 + 60) % 4]!;
    k.block('steel', x, S, z, b, oben - S, t, wand); k.block('steel', x, oben, z, b - 3, 1.4, t - 3, scale(wand, 0.8));
    // Fensterbänder nur zum Turm hin
    const nx = -Math.sign(x - 84), nz = -Math.sign(z - 160), voll = Math.max(S + 4, oben - 60);
    for (let h = voll, n = 0; h < oben - 2.5; h += 3.6, n++) {
      const c = (n * 5 + i * 3 + j + 40) % 4 ? '#f0a55c' : '#6fb7d6', a = 0.35 + (((n * 37 + i * 11 + j * 17 + 400) % 60) / 100);
      if (dx > 0) k.box('glow', new Frame([x + (nx * b) / 2, h, z], [nx, 0, 0]), -t / 2 + 1.5, -t / 2 + 1.5 + (t - 3) * a, 0, 1.3, 0, 0.12, c, 'blrtu');
      if (dz > 0) k.box('glow', new Frame([x, h, z + (nz * t) / 2], [0, 0, nz]), -b / 2 + 1.5, -b / 2 + 1.5 + (b - 3) * a, 0, 1.3, 0, 0.12, c, 'blrtu');
    }
    const art = (i * 7 + j * 3 + 70) % 5;
    if (art === 0) { k.tube('steel', [[x, oben, z], [x, oben + 13, z]], [0.5, 0.08], 6, NACHT); k.halo([x, oben + 13, z], 1.8, '#ff4962', 0.7); }
    else if (art === 1) { k.tube('planks', [[x + 4, oben + 2.6, z], [x + 4, oben + 6.6, z], [x + 4, oben + 8.4, z]], [2.4, 2.4, 0.2], 12, '#9a6a48'); for (const u of [-1.5, 1.5]) for (const v of [-1.5, 1.5]) k.block('steel', x + 4 + u, oben + 1, z + v, 0.25, 1.8, 0.25, NACHT); }
    else if (art === 2) { k.block('grass', x, oben + 1.4, z, b - 6, 0.5, t - 6, '#6c9d3f'); for (const u of [-5, 0, 5]) ball(k, [x + u, oben + 3.4, z + u * 0.5], 1.7, '#3f7d4a', 'paint', 8); }
    else if (art === 3) k.block('glow', x, oben + 1.5, z, b * 0.6, 3.2, 0.5, i % 2 ? '#e8437a' : '#35b8c9');
    else k.tube('steel', [[x, oben + 1.4, z], [x, oben + 7, z], [x, oben + 15, z]], [b * 0.33, b * 0.27, 0.2], 8, scale(wand, 1.25));
  }
}
