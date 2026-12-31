/**
 * src/look/themes/kronenturmDress.ts: der Kronenturm von innen. Unten eine Halle aus Marmor und Messing, in der Mitte das Großraumbüro
 * unter Lampen, oben der Dachgarten hinter Glas, 78 Meter über den Straßen. Fahrflächen bleiben glatt: Farbe liegt flach auf, alles
 * andere hängt darüber oder steht hinter der Brüstung.
 */
import { inseln, stock } from '../../levels/kronenturm';
import { Frame, scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { ball, disc, lightChain } from '../ortBau';
import { palm } from '../parts';
import type { LookId } from '../surfaces';
import { stadt } from '../weit/stadt';
import { haengegruen, kuebel } from '../weit/zierde';
import { himmel } from './kronenhimmelDress';

export const DACH = 36, BUERO = 12, STRASSE = -42;
const GOLD = '#d9a95a', LICHT = '#ffc873', CREME = '#f3e6cd', TANNE = '#1f4a45', ROT = '#a3172b', NACHT = '#22344f', EIS = '#8ff4ea';
/** Scheiben der Hänge: mal dunkler, mal heller, dahinter hier und da noch Licht im Büro. */
const GLASTON = ['#1c2630', '#2a3a48', '#16202a', '#33475a', '#1e2a34', '#3f5468', '#222f3b', '#141c24', '#3a5064', '#1a2530', '#4a5c6c', '#273643'] as const;
const REGAL = ['#7c2f26', '#c08a3a', '#2f5a5c', '#e3d3ae', '#48395a', '#8a5a34', '#23303c', '#a34f34'] as const;
/** Zimmer hinter der Südwand, 6 m breit, 8,6 m hoch, 2,4 m tief: a nach rechts, d nach hinten negativ. Zwei Geschosse, eigenes Licht. */
function foyer(k: Kit, f: Frame, j: number): void {
  const T = -2.38, art = j % 4, q = (n: number): number => ((n * 7919 + j * 313) % 97) / 97;
  k.box('stucco', f, 0, 6, 0, 8.6, T - 0.02, T, ['#7d5a3e', '#d9c3a0', '#5c4433', '#a9b39c'][art]!, 'blrtu');
  k.box('stucco', f, 0, 6, 8.58, 8.62, T, 0.1, '#cbb898', 'blrt');
  k.box('planks', f, 0, 6, 4.05, 4.25, T, -0.5, '#6d4a30', 'blr'); k.box('steel', f, 0, 6, 4.05, 4.25, -0.5, -0.46, GOLD, 'blr');
  k.box('steel', f, 0, 6, 5.18, 5.23, -0.52, -0.47, GOLD, 'lr'); for (let a = 0.3; a < 6; a += 0.6) k.box('steel', f, a, a + 0.03, 4.25, 5.18, -0.51, -0.48, NACHT, 'btu');
  for (const y of [4.04, 8.58]) k.box('glow', f, 0.5, 5.5, y - 0.04, y, -1.5, -1.38, '#ffd49a', 'blr');
  if (art === 0) for (let e = 0; e < 5; e++) {
    // Flaschenregale mit Lichtkante, davor die Theke
    const y = 1.5 + e * 0.5; k.box('planks', f, 0.5, 5.5, y - 0.04, y, T, T + 0.34, '#4a3020'); k.box('glow', f, 0.55, 5.45, y - 0.06, y - 0.04, T + 0.3, T + 0.33, '#ffc27a', 'blrt');
    for (let a = 0.6 + q(e) * 0.2, n = e * 5; a < 5.3; n++, a += 0.13 + q(n) * 0.12) k.box('lack', f, a, a + 0.075, y, y + 0.2 + q(n + 3) * 0.16, T + 0.1, T + 0.2, ['#7a4a1e', '#2f5a3c', '#c9a25a', '#8a2f22', '#d8d2c0'][n % 5]!, 'blu');
  }
  if (art === 0) { k.box('planks', f, 0.8, 5.2, 0, 1.08, -1.25, -0.75, '#6a3d26', 'bu'); k.box('marmor', f, 0.7, 5.3, 1.08, 1.14, -1.32, -0.68, '#e8dfcc', 'u'); }
  if (art === 2) for (const [y0, n0] of [[0.1, 0], [4.35, 40]] as const) for (let e = 0; e < 7; e++) {
    const y = y0 + e * 0.52; k.box('planks', f, 0.35, 5.65, y - 0.04, y, T, T + 0.32, '#5b3c26', 'b');
    for (let a = 0.42, n = n0 + e * 11; a < 5.5; n++) { const g = Math.floor(n / 5), b = 0.05 + q(n) * 0.11; if (q(g * 3 + 1) > 0.1) k.box('cloth', f, a, a + b, y, y + 0.24 + q(g + 9) * 0.12 + q(n + 5) * 0.05, T + 0.05, T + 0.22 + q(n) * 0.05, scale(REGAL[(q(n * 3) < 0.6 ? g * 5 + j : n * 3) % 8]!, 0.6 + q(n + 2) * 0.55), 'blru'); a += b + 0.006; }
  }
  if (art === 2) for (const a of [2, 4.02]) k.box('planks', f, a - 0.04, a + 0.04, 0, 8.4, T, T + 0.36, '#4a2f1d', 'btu');
  if (art === 1 || art === 3) for (const [y0, y1] of [[0.02, 4.02], [4.28, 8.5]] as const) for (const [a0, a1] of (art === 1 ? [[0.02, 1.5], [4.4, 5.98]] : [[0.02, 0.8], [5.3, 5.98]]) as readonly (readonly [number, number])[]) {
    // Schwere Vorhänge in Falten, oben gerafft
    const n = Math.round((a1 - a0) / 0.15);
    for (let i = 0; i < n; i++) { const u = a0 + ((a1 - a0) * i) / n, v = a0 + ((a1 - a0) * (i + 1)) / n, d = (i % 2 ? -0.3 : -0.42), e = (i % 2 ? -0.42 : -0.3), c = art === 1 ? '#8c1f2c' : '#d7c49c'; k.quad('cloth', [f.p(u, y0, d), f.p(v, y0, e), f.p(v, y1, e), f.p(u, y1, d)], scale(c, i % 2 ? 1 : 0.72), [u, 0], { shadow: false }); }
  }
  if (art === 1 || art === 3) {
    // Wandtäfelung, Gemälde im Goldrahmen, Wandleuchten und ein Sofa
    k.box('planks', f, 0, 6, 0, 1.15, T, T + 0.05, art === 1 ? '#5f3a26' : '#6d5a44', 'blru');
    for (const [a, y, b, h, c, d] of [[2.1, 1.55, 1.8, 1.25, '#2d4a55', '#c98f56'], [2.5, 5.2, 1.1, 1.6, '#39301f', '#a65a3c']] as const) { k.box('steel', f, a - 0.09, a + b + 0.09, y - 0.09, y + h + 0.09, T, T + 0.06, GOLD, 'b'); k.poly('cloth', [f.p(a, y, T + 0.065), f.p(a + b, y, T + 0.065), f.p(a + b, y + h, T + 0.065), f.p(a, y + h, T + 0.065)], [[0, 0], [1, 0], [1, 1], [0, 1]], '#ffffff', { tints: [d, scale(d, 0.6), c, scale(c, 1.5)], shadow: false }); }
    for (const y of [2.5, 6.6]) for (const a of [1.75, 4.2]) k.box('glow', f, a - 0.06, a + 0.06, y, y + 0.26, T + 0.03, T + 0.14, '#ffdca6', 'b');
    k.box('cloth', f, 1.9, 4.1, 0, 0.44, -1.9, -1.1, art === 1 ? '#6d1f2a' : '#3f5a52', 'bu'); k.box('cloth', f, 1.9, 4.1, 0.44, 0.92, -1.95, -1.7, art === 1 ? '#7d2531' : '#48685e', 'u');
  }
  k.lamp(f.p(3, 3.2, -1), '#ffc684', 15, 7); k.lamp(f.p(3, 7.6, -1), '#ffc684', 13, 7);
}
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
    k.poly('stucco', P, P.map((p) => [p[0], p[1]] as const), seite, { shadow: false });
    k.tube('glow', [[x0 - r, y + 0.05, z + s * 0.02], [x1 + r, y + 0.05, z + s * 0.02]], 0.035, 5, kante, { shadow: false });
  }
}

// --- Halle, 0 m -----------------------------------------------------------------------------------------------------------------------------------

function halle(k: Kit): void {
  // Marmor im Schachbrett, darin der rote Teppich von der Tür bis zum Glashang
  const marmor = (i: number, j: number): Tint => ((i + j) % 2 ? scale(CREME, 0.8 - ((i * 7 + j * 3) % 5) * 0.022) : scale(TANNE, 1.3 + ((i * 5 + j) % 4) * 0.07));
  feld(k, 'tileWall', 0, 248, 78, 320, 0, marmor, 3);
  feld(k, 'tileWall', 90, 248, 168, 320, 0, marmor, 3);
  feld(k, 'teppich', 80, 248, 88, 320, 0, ROT, 8);
  for (const s of [-1, 1]) {
    k.tube('messing', [[84 + s * 4, 0.012, 248], [84 + s * 4, 0.012, 320]], 0.045, 6, '#e0b060', { shadow: false });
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
    k.block('tileWall', x, -2, 284, 3, 21, 72, '#4a6e66');
    k.block('tileWall', i0 + 0.1 * s, 0, 284, 0.3, 2.4, 72, TANNE);
    for (const [y, h] of [[2.4, 0.22], [13.9, 0.5], [16.4, 0.35]] as const) k.block('steel', i0, y, 284, 0.55, h, 72, GOLD);
    k.block('paint', i0 + 0.05 * s, 14.4, 284, 0.3, 2, 72, CREME);
    for (let j = 0; j < 9; j++) {
      const z = 252 + j * 8;
      const B = Array.from({ length: 13 }, (_, n): P3 => [i0 - 0.05 * s, 9.6 + 2.8 * Math.sin((n * Math.PI) / 12), z - s * 2.8 * Math.cos((n * Math.PI) / 12)]);
      const fenster: P3[] = [[i0 - 0.05 * s, 3.1, z + s * 2.8], [i0 - 0.05 * s, 3.1, z - s * 2.8], ...B];
      const innen = [...fenster].reverse();
      k.poly('dunkelglas', innen, innen.map((p) => [p[2], p[1]] as const), j % 2 ? '#4a3420' : '#3a2c22', { normal: [-s, 0, 0], shadow: false });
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
    // Hängende Gärten auf dem Gesims, mit Lücken über jedem dritten Fenster
    for (const [j, [a, b]] of ([[249, 266], [270, 291], [294, 306], [309, 319]] as const).entries()) haengegruen(k, [i0 - 0.1 * s, 16.75, a], [i0 - 0.1 * s, 16.75, b], [-s, 0], 5 + (j % 2) * 1.5, 40 + j * 2 + s, '#6d5530', 1.25);
  }
  // Goldene Rippen tragen das offene Glasdach; daran hängen zwei Kronleuchter
  for (const z of [252, 268, 292, 316]) {
    const B = (h: number): P3[] => Array.from({ length: 41 }, (_, i): P3 => [84 - 85 * Math.cos((i * Math.PI) / 40), 14 + h * Math.sin((i * Math.PI) / 40), z]);
    k.tube('steel', B(25), 0.42, 9, GOLD);
    k.tube('glow', B(24.4), 0.1, 5, LICHT, { shadow: false });
  }
  for (const u of [0.18, 0.34, 0.5, 0.66, 0.82]) { const a = u * Math.PI, p = (z: number): P3 => [84 - 85 * Math.cos(a), 14 + 25 * Math.sin(a), z]; k.tube('steel', [p(252), p(316)], 0.16, 6, GOLD); }
  for (const x of [40, 128]) {
    // Kronleuchter an der Kette
    k.tube('steel', [[x, 38, 280], [x, 25, 280]], 0.09, 6, GOLD);
    k.fundus('Chandelier_03', [x, 25.4, 280], { mass: 11.5, immer: true, farbe: '#fff1d8' });
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; k.halo([x + Math.sin(a) * 4.1, 18.4, 280 + Math.cos(a) * 4.1], 1.3, '#ffcf8f', 0.75); }
    k.halo([x, 18, 280], 11, LICHT, 0.24);
    for (const d of [-4, 4]) k.lamp([x + d, 12, 280], LICHT, 520, 24);
  }
  // Sitzgruppen, Pflanzen und Büsten vor den Fenstern, eng an der Wand
  for (const s of [-1, 1]) for (let j = 0; j < 8; j++) {
    const x = 84 + 82.6 * s, z = 256 + j * 8;
    if (j % 2) kuebel(k, x, 0, z, 1.7, j % 4 === 1 ? 'baum' : 'blatt', j * 3 + s, '#2b2e30', 'granit');
    else { k.block('granit', x + 0.5 * s, 0, z, 0.9, 1.15, 0.9, '#2c2f31'); k.fundus('marble_bust_01', [x + 0.5 * s, 1.15, z], { dreh: -90 * s, mass: 1.9 }); }
  }
  // Empfangstresen und Freitreppe
  podest(k, 56, 70, 284, 290, 0, 0.99, 3, 'tileWall', '#12302d', '#7c4a2a', LICHT);
  k.quad('paint', [[57.2, 1.01, 288.6], [68.8, 1.01, 288.6], [68.8, 1.01, 285.4], [57.2, 1.01, 285.4]], GOLD, [0, 0], { shadow: false });
  k.quad('tileWall', [[57.5, 1.02, 288.3], [68.5, 1.02, 288.3], [68.5, 1.02, 285.7], [57.5, 1.02, 285.7]], '#1a423d', [0, 0], { shadow: false });
  podest(k, 104, 115, 279, 284, 0, 1.55, 4, 'tileWall', CREME, '#efe2c8', LICHT);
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
  const teppich = [['#24505a', '#2b5a64'], ['#a4552f', '#ad5d36'], ['#3a3f63', '#42476c'], ['#2f5a44', '#36634c']] as const;
  const T = (x0: number, z0: number, x1: number, z1: number, n: number): void => feld(k, 'cloth', x0, z0, x1, z1, y, (i, j) => teppich[n]![(i + j) % 2]!, 4);
  T(14, 152, 46, 200, 0); T(46, 152, 78, 200, 1); T(90, 152, 122, 200, 2); T(122, 152, 154, 200, 3);
  // Laufwege als helle Linien im Teppich
  for (const x of [46, 122]) feld(k, 'paint', x - 0.12, 152, x + 0.12, 200, y + 0.008, CREME, 1, 12);
  for (const x of [78, 90]) feld(k, 'paint', x - 0.15, 152, x + 0.15, 200, y + 0.008, NACHT, 1, 12);
  // Drei Stockwerke echter Zimmer an beiden Seiten, vier Meter tief und möbliert
  for (const s of [-1, 1]) {
    const i0 = 84 + 84.5 * s, vorn = -90 * s;
    for (let j = 0; j < 8; j++) for (let e = 0; e < 3; e++) {
      const b = y + 0.5 + e * 4.6, art = (j * 5 + e * 3 + (s > 0 ? 2 : 0)) % 4, wand = ['#d9cfc0', '#37555a', '#b98a63', '#c9c6bd', '#4b4f63'][(j * 3 + e * 2) % 5]!;
      const F = new Frame([i0, b, 148 + j * 8 - s * 4], [-s, 0, 0]);
      const m = (id: Parameters<Kit['fundus']>[0], a: number, d: number, mass = 1, h = 0, dreht = 0): void => { k.fundus(id, F.p(a, h, d), { dreh: vorn + dreht, mass }); };
      k.quad('putz', [F.p(0, 0, -4), F.p(8, 0, -4), F.p(8, 4, -4), F.p(0, 4, -4)], wand, [j * 2.7, e], { shadow: false });
      k.quad(art === 1 ? 'teppich' : 'parkett', [F.p(0, 0.01, 0), F.p(8, 0.01, 0), F.p(8, 0.01, -4), F.p(0, 0.01, -4)], art === 1 ? '#5a4038' : '#8a5f3e', [j, 0], { shadow: false });
      k.box('concRaw', F, 0, 8, -0.6, 0, -4.2, 0.35, '#c6bfb2'); k.box('concRaw', F, -0.14, 0.14, 0, 4, -4.1, 0, '#c6bfb2', 'b');
      k.tube('steel', [F.p(0, 1.05, 0.2), F.p(8, 1.05, 0.2)], 0.035, 7, GOLD);
      for (let u = 0; u < 8; u += 1) k.tube('steel', [F.p(u + 0.5, 0, 0.2), F.p(u + 0.5, 1.05, 0.2)], 0.016, 5, NACHT, { shadow: false });
      for (const u of [2.2, 5.8]) k.box('glow', F, u - 0.7, u + 0.7, 3.96, 3.99, -2.3, -2, '#ffe9c8', 'btulr');
      if ((j + e) % 2 === 0) k.lamp(F.p(4, 3, -1.4), LICHT, 34);
      if (art === 0) {
        m('metal_office_desk', 2.2, -2.1, 1.1); m('classic_laptop', 2.2, -2.1, 0.8, 0.86, 180); m('desk_lamp_arm_01', 3, -2.2, 0.9, 0.86); m('modern_arm_chair_01', 2.2, -3.1);
        m('wooden_bookshelf_worn', 5.2, -3.6, 1.2); m('wooden_bookshelf_worn', 6.8, -3.6, 1.2); m('potted_plant_01', 7.2, -0.9, 1.2);
      } else if (art === 1) {
        m('sofa_02', 2.4, -3.2, 1.15); m('modern_coffee_table_01', 2.5, -1.9, 1.1, 0, 90); m('mid_century_lounge_chair', 5, -2.4, 1, 0, -35); m('fancy_picture_frame_01', 2.4, -3.96, 2.6, 2.4); m('pachira_a', 6.9, -2.9, 2); m('modern_wooden_cabinet', 5.7, -3.65);
      } else if (art === 2) {
        m('round_wooden_table_01', 3.8, -2.1, 1.1); for (const [a, d, w] of [[2.4, -2.1, 90], [5.2, -2.1, -90], [3.8, -3.3, 0]] as const) m('modern_arm_chair_01', a, d, 0.95, 0, w); m('standing_chalkboard_01', 6.7, -3, 1.5); m('potted_plant_02', 0.9, -3.2, 1.4);
      } else {
        for (const a of [1.6, 3.9]) m('steel_frame_shelves_03', a, -3.5, 1.1); m('mid_century_lounge_chair', 6.4, -2.6, 1, 0, 25); m('calathea_a', 7.3, -3.4, 2.4); m('fancy_picture_frame_02', 6.4, -3.96, 1.8, 2.3); m('metal_office_desk', 3, -1.5); m('television_02', 2.6, -1.5, 1.2, 0.79);
      }
    }
    k.block('concRaw', 84 + 88.9 * s, y - 2, 176, 0.4, 16.4, 64, '#8d8a84');
    k.block('steel', i0, y + 14.1, 176, 0.9, 0.5, 64, NACHT); k.block('concRaw', 84 + 86.7 * s, y + 14.1, 176, 4.6, 0.4, 64, '#b7b0a4');
  }
  // Lampenreihen an Schienen über den Teppichen; Mitte und Schleuderbahnen bleiben frei
  for (const [i, x] of [22, 38, 54, 70, 98, 114, 130, 146].entries()) {
    k.block('steel', x, y + 10.4, 176, 0.22, 0.3, 50, NACHT);
    for (let j = 0; j < 7; j++) {
      const z = 155 + j * 7, h = y + 7.6 + ((i + j) % 3) * 0.5, c = [LICHT, '#ffb86a', '#ffe2ae'][(i + j) % 3]!;
      k.tube('wire', [[x, y + 10.4, z], [x, h + 1, z]], 0.02, 4, NACHT);
      k.tube('paint', [[x, h + 1.05, z], [x, h + 0.8, z], [x, h, z]], [0.12, 0.45, 1.05], 16, ['#8f3a22', '#1d4a50', GOLD, '#e6dcc8'][(i + j) % 4]!, { cap: false });
      ball(k, [x, h + 0.2, z], 0.2, '#fff1cf', 'glow', 10);
      k.halo([x, h, z], 2.2, c, 0.22);
      if ((i + j) % 2 === 0) k.lamp([x, h - 1.2, z], '#ffb060', 190, 14);
      // Dazwischen hängende Pflanzschalen: Grün, das niemandem im Weg steht
      if ((i + j) % 2 && j < 6) {
        const q = z + 3.5, g = y + 8.1 + (j % 3) * 0.4;
        for (const w of [0.5, 2.6, 4.7]) k.tube('guss', [[x, y + 10.4, q], [x + Math.sin(w) * 0.56, g + 0.3, q + Math.cos(w) * 0.56]], 0.022, 4, '#c9b27a');
        k.tube('messing', [[x, g - 0.34, q], [x, g - 0.2, q], [x, g + 0.06, q], [x, g + 0.3, q]], [0.12, 0.42, 0.56, 0.6], 18, GOLD);
        for (let n = 0; n < 4; n++) k.fundus((['farn_b', 'calathea_a', 'farn_a', 'busch_b'] as const)[n]!, [x + Math.sin(n * 1.6) * 0.24, g + 0.22, q + Math.cos(n * 1.6) * 0.24], { dreh: n * 97 + i * 31, mass: 0.85 + ((i + n) % 3) * 0.16, farbe: [1.3, 1.4, 1.15] });
      }
    }
  }
  // Stählerne Fachwerkbinder tragen die Lampenschienen; an den Flanken Lüftungsrohre und Kabelbühnen
  for (const z of [155, 169, 183, 197]) {
    const U = y + 10.75, O = y + 12.5, n = 28, w = 170 / n;
    for (const [h, t] of [[U, 0.22], [O, 0.22]] as const) { k.block('steel', 84, h, z, 170, t, 0.06, NACHT); for (const e of [0, t]) k.block('steel', 84, h + e, z, 170, 0.04, 0.34, NACHT); }
    for (let i = 0; i <= n; i++) {
      const x = -1 + i * w;
      k.tube('steel', [[x, U, z], [x, O, z]], 0.055, 6, NACHT, { cap: false });
      if (i < n) k.tube('steel', [[x, i % 2 ? O : U, z], [x + w, i % 2 ? U : O, z]], 0.045, 6, NACHT, { cap: false });
      if (i % 4 === 2) k.block('steel', x, U - 0.12, z, 0.5, 0.12, 0.5, '#30425a');
    }
  }
  for (const x of [9, 159]) {
    k.tube('steel', [[x, y + 11.6, 145], [x, y + 11.6, 207]], 0.62, 22, '#a7acae');
    for (let z = 147; z < 207; z += 3) k.tube('steel', [[x, y + 11.6, z], [x, y + 11.6, z + 0.1]], 0.66, 22, '#7f8689', { cap: false });
    for (let z = 151; z < 206; z += 8) { k.block('steel', x, y + 10.72, z, 0.7, 0.3, 0.7, '#6f777b'); k.block('steel', x, y + 10.7, z, 0.6, 0.03, 0.6, '#23282b'); }
  }
  // Gewebte Bordüren um jede Teppichinsel, dazu ein Läufer in der Mitte
  for (const [x0, x1, c] of [[14, 46, '#c9a45c'], [46, 78, '#ecd9b4'], [90, 122, '#c9a45c'], [122, 154, '#ecd9b4']] as const) for (const [e, b] of [[1.1, 0.3], [1.75, 0.09]] as const) {
    feld(k, 'cloth', x0 + e, 152 + e, x1 - e, 152 + e + b, y + 0.006, c, 8, 1); feld(k, 'cloth', x0 + e, 200 - e - b, x1 - e, 200 - e, y + 0.006, c, 8, 1);
    feld(k, 'cloth', x0 + e, 152 + e + b, x0 + e + b, 200 - e - b, y + 0.006, c, 1, 8); feld(k, 'cloth', x1 - e - b, 152 + e + b, x1 - e, 200 - e - b, y + 0.006, c, 1, 8);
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
  const deck = (i: number, j: number): Tint => ['#c9a47c', '#bf9a72', '#d3b088'][(i + j * 2) % 3]!, stein = (i: number, j: number): Tint => scale((((i + 1) >> 1) + ((j + 1) >> 1)) % 2 ? '#cfc7b8' : '#b3a895', 0.96 + ((i * 5 + j * 7) % 5) * 0.02);
  feld(k, 'teakDeck', 0, 0, 168, 14, y, deck, 7); feld(k, 'teakDeck', 0, 52, 168, 64, y, deck, 7, 6);
  feld(k, 'teakDeck', 0, 14, 14, 52, y, deck, 7); feld(k, 'teakDeck', 154, 14, 168, 52, y, deck, 7);
  const gras = (i: number, j: number): Tint => ((i + j) % 2 ? '#8c9a5c' : '#7f8e52');
  feld(k, 'grass', 14, 14, 50, 52, y, gras, 4); feld(k, 'grass', 118, 14, 154, 52, y, gras, 4);
  feld(k, 'concRaw', 50, 14, 118, 52, y, stein, 3.8);
  for (let i = 1; i < 18; i += 2) { const x = 50 + (68 * i) / 18; feld(k, 'paint', x - 0.05, 14, x + 0.05, 52, y + 0.008, '#c98d4a', 1, 13); }
  for (let j = 1; j < 10; j += 2) { const z = 14 + 3.8 * j; feld(k, 'paint', 50, z - 0.05, 118, z + 0.05, y + 0.008, '#c98d4a', 14, 1); }
  for (const [a, b, c, d] of [[13.8, 14, 50, 14.3], [13.8, 51.7, 50, 52], [118, 14, 154.2, 14.3], [118, 51.7, 154.2, 52], [13.8, 14, 14.1, 52], [49.8, 14, 50.1, 52], [117.9, 14, 118.2, 52], [153.9, 14, 154.2, 52]] as const) feld(k, 'paint', a, b, c, d, y + 0.012, CREME, 12);
  // Mosaik unter der Krone
  for (const [r, c, h] of [[9.5, TANNE, 0.012], [8.9, '#e6b04c', 0.017], [8.3, CREME, 0.022]] as const) disc(k, 'tileWall', 84, y, 18, r, c, h, 40);
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, P: P3[] = [[84, y + 0.03, 18], [84 + Math.cos(a + 0.2) * 3.2, y + 0.03, 18 + Math.sin(a + 0.2) * 3.2], [84 + Math.cos(a) * 7.8, y + 0.03, 18 + Math.sin(a) * 7.8], [84 + Math.cos(a - 0.2) * 3.2, y + 0.03, 18 + Math.sin(a - 0.2) * 3.2]]; k.poly('paint', P, P.map((p) => [p[0], -p[2]] as const), i % 2 ? '#e09a35' : '#1f7f78', { normal: [0, 1, 0], shadow: false }); }
  // Leerer Pool: hellblaue Kacheln, Schwimmbahnen, helle Wannenkante
  const blau = (i: number, j: number): Tint => ['#6fb6bf', '#7cc0c6', '#64aab6'][(i + j) % 3]!;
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
      for (const [q, d] of [-2.1, -0.8, 0.8, 2.1].entries()) k.fundus((['busch_a', 'busch_c', 'busch_d', 'busch_b', 'pachira_a'] as const)[(j * 3 + q) % 5]!, [x + 0.75 * s, y + 0.62, z + d], { dreh: j * 71 + q * 90, mass: 1.05 + ((j + q) % 3) * 0.2 });
      if (j % 2) k.fundus('klima', [x + 2.4 * s, y + 0.3, z + 3.6], { dreh: 90 * s, mass: 1.6 });
      k.lamp([x - 2 * s, y + 2.4, z], LICHT, 26);
    }
  }
  // Lichterketten von Brüstung zu Brüstung, hoch genug für jeden Trick
  for (const z of [6, 18, 46, 58]) {
    for (const x of [-1.2, 169.2]) k.tube('steel', [[x, y - 1, z], [x, y + 15, z]], 0.14, 7, NACHT);
    lightChain(k, [-1.2, y + 15, z], [169.2, y + 15, z], 5, { gap: 2.1, power: 12, every: 6, halo: 0.8, tints: [LICHT, '#ff9a5c', LICHT, '#9fe8d0'] });
  }
  // Pergolen über den Decks: Holzbalken auf Stahlrahmen, die außerhalb der Brüstung stehen, Ranken und Laternen hängen herab
  for (const [z0, z1] of [[2.5, 12], [53.5, 62.5]] as const) for (const [x0, x1] of [[1, 47], [121, 167]] as const) {
    const h = y + 7.4;
    for (const z of [z0, z1]) k.block('steel', (x0 + x1) / 2, h, z, x1 - x0, 0.3, 0.16, NACHT);
    for (let x = x0 + 0.6; x < x1; x += 1.35) k.block('teak', x, h + 0.3, (z0 + z1) / 2, 0.14, 0.24, z1 - z0 + 1.4, '#9a6c42');
    for (const [q, x] of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3].entries()) for (const z of [z0, z1]) k.tube('wire', [[x, h + 0.2, z], [x + (q - 1) * 1.5, y + 15, z < z0 + 1 ? z0 : z1]], 0.03, 5, NACHT);
    // Kragarme: im Norden aus der Fassade, im Süden auf Stützen außerhalb der Brüstung
    for (let i = 0; i < 6; i++) {
      const x = x0 + 1.5 + (i * (x1 - x0 - 3)) / 5, nord = z0 < 9;
      k.block('steel', x, h - 0.26, nord ? 4.6 : 59.4, 0.2, 0.26, nord ? 14.8 : 12.6, NACHT);
      if (nord) k.tube('steel', [[x, h + 3.4, -2.4], [x, h, 6]], 0.06, 7, NACHT); else { k.tube('steel', [[x, y - 3, 65.4], [x, h, 65.4]], 0.13, 10, NACHT); k.tube('steel', [[x, h - 2.4, 65.4], [x, h - 0.2, 62.6]], 0.06, 7, NACHT); }
    }
    for (let i = 0; i < 13; i++) {
      const x = x0 + 2 + i * ((x1 - x0 - 4) / 12), z = i % 2 ? z0 + 0.4 : z1 - 0.4;
      k.fundus((['calathea_b', 'farn_b', 'busch_b', 'farn_d'] as const)[i % 4]!, [x, h + 0.42, z], { dreh: i * 67, mass: 1 + (i % 3) * 0.25, kipp: [i % 2 ? 24 : -24, 0] });
      if (i % 3 === 1) { k.tube('wire', [[x, h, (z0 + z1) / 2], [x, h - 1, (z0 + z1) / 2]], 0.015, 4, NACHT); k.tube('glow', [[x, h - 1, (z0 + z1) / 2], [x, h - 1.4, (z0 + z1) / 2]], 0.15, 12, '#ffdca4'); k.lamp([x, h - 1.8, (z0 + z1) / 2], LICHT, 26); k.halo([x, h - 1.2, (z0 + z1) / 2], 1.6, LICHT, 0.35); }
    }
  }
  // Gestufter Kopf des Turms hinter der Nordkante, darüber die Krone (weit/wahrzeichen/kronenturm.ts)
  for (const [i, [b, h0, h1, z]] of ([[168, 0, 6, -3], [132, 6, 11, -5], [96, 11, 15, -7]] as const).entries()) {
    k.block('stucco', 84, y + h0 - (i ? 0 : 4), z, b, h1 - h0 + (i ? 0 : 4), 5, i % 2 ? '#d9b98c' : CREME);
    k.block('steel', 84, y + h1, z, b + 0.8, 0.4, 5.6, GOLD); k.block('glow', 84, y + h1 - 0.35, z + 2.55, b, 0.14, 0.14, LICHT);
    for (let j = 0; j <= b / 6; j++) { const x = 84 - b / 2 + j * 6; k.block('steel', x, y + h0, z + 2.6, 0.5, h1 - h0, 0.3, GOLD); if (j < b / 6) {
      // Je Feld drei hohe Fenster mit Laibung und Sprosse, darunter eine Brüstungsplatte, dazwischen eine Lüftung oder Wartungstür
      const G = new Frame([x, y + h0, z + 2.5], [0, 0, 1]), H = h1 - h0 - 1.1; k.box('stucco', G, 0.45, 5.55, 0.12, 0.72, 0, 0.1, (j + i) % 3 ? '#b59a72' : '#c9b48e', 'b');
      if ((j * 5 + i * 3) % 7 === 2) { k.box('steel', G, 1.1, 4.9, 0.9, H - 0.2, 0, 0.09, '#5d5a52', 'b'); for (let q = 1.05; q < H - 0.4; q += 0.22) k.box('steel', G, 1.2, 4.8, q, q + 0.1, 0.09, 0.14, '#77736a', 'b'); }
      else for (const u of [1, 2.5, 4]) { const an = (j * 5 + i + Math.round(u)) % 5 === 0; for (const [a, c, d, e] of [[u - 0.12, u, 0.78, H + 0.12], [u + 1, u + 1.12, 0.78, H + 0.12], [u, u + 1, H, H + 0.12]] as const) k.box('messing', G, a, c, d, e, 0, 0.16, '#a8834a', 'b'); k.box(an ? 'glow' : 'dunkelglas', G, u, u + 1, 0.8, H, 0, 0.02, an ? (k.nacht ? '#d99a55' : '#8a6a40') : '#5a6c74', 'blrtu'); k.box('messing', G, u, u + 1, H * 0.62, H * 0.62 + 0.06, 0.02, 0.09, '#a8834a', 'b'); if (!an && (j + Math.round(u)) % 2) k.box('cloth', G, u + 0.02, u + 0.98, H * 0.66, H, 0.022, 0.035, '#cbbd9f', 'blrtu'); }
    } }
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
        k.box('granit', f, 0, 16, 0, 4.7, 0, 0.02, '#20393a', 'blrtu');
        for (let i = 0; i < 8; i++) k.quad('wasser', [f.p(i * 2 + 0.06, 0.2, 0.05), f.p(i * 2 + 1.94, 0.2, 0.05), f.p(i * 2 + 1.94, 4.5, 0.05), f.p(i * 2 + 0.06, 4.5, 0.05)], '#2f6f74', [i * 1.7, 0], { shadow: false });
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
    // Unten 2,4 m tiefe Räume hinter den Sprossen: Bar, Salon mit Vorhang, Bibliothek und Foyer im Wechsel
    k.block('stucco', x, 9.05, 323, 7, 7.8, 5, CREME); k.block('stucco', x, -0.15, 324.2, 7, 9.25, 2.6, CREME); k.block('stucco', x, -0.15, 321.7, 7, 0.65, 2.42, CREME); k.block('stucco', x - 3.5, 0.5, 321.7, 1, 8.6, 2.42, CREME);
    foyer(k, new Frame([x + 3, 0.5, 320.5], [0, 0, -1]), j);
    k.block('steel', x - 3.5, 0, 320.35, 0.7, 14, 0.5, GOLD);
    k.lamp([x, 0.6, 318.9], '#ffbe6b', 26, 11);
    for (const h of [2.5, 4.5, 6.5]) k.block('steel', x, h, 320.36, 6.4, 0.12, 0.14, NACHT);
    for (const u of [-2, -1, 0, 1, 2]) k.block('steel', x + u, 0.5, 320.36, 0.1, 8.6, 0.14, NACHT);
    k.block('steel', x, 9.3, 320.3, 7, 0.4, 0.6, GOLD); k.block('messing', x, 0.95, 320.08, 6.5, 0.1, 0.1, GOLD);
    k.block('cloth', x, 10.2, 320.34, 3.2, 3.6, 0.1, j % 2 ? ROT : TANNE);
    if (j % 4 !== 2) haengegruen(k, [x - 2.9, 9.7, 320.1], [x + 2.9, 9.7, 320.1], [0, -1], 2.6, 70 + j, '#6d5530', 1.1);
    if (j % 5 !== 3) haengegruen(k, [x - 3.4, 15.3, 320.1], [x + 3.4, 15.3, 320.1], [0, -1], 4, 110 + j, '#6d5530', 0.98);
  }
  // Eckpfeiler am Ostende: Sonst ragten die Riegel des letzten Fensterfelds ins Leere
  k.block('steel', 167.85, 0, 320.35, 0.7, 14, 0.5, GOLD);
  // Krone der Südwand: Gesims mit Goldkante, Laufsteg für die Haustechnik, Kästen und Leuchten. Hinten Pfeiler und Bürofenster.
  for (let j = 0; j < 24; j++) {
    const x = 3.5 + j * 7, y = 16.85;
    for (const s of [-1, 1]) { k.block('stucco', x, y, 323 + s * 2.32, 7, 0.34, 0.5, CREME); k.block('steel', x, y + 0.34, 323 + s * 2.32, 7, 0.05, 0.6, GOLD); }
    k.block('planks', x, y, 323.5, 6.96, 0.1, 1.3, j % 3 ? '#8d6a47' : '#7a5a3d');
    k.block('steel', x - 3.5, 0, 325.62, 0.8, 16.8, 0.3, '#b98f52');
    k.box('dunkelglas', new Frame([x, 0, 325.53], [0, 0, 1]), -2.6, 2.6, 2, 15.2, 0, 0.03, GLASTON[(j * 5) % GLASTON.length]!, 'blrtu');
    for (const h of [5.2, 8.6, 12]) k.block('stucco', x, h, 325.6, 5.6, 0.5, 0.16, '#e2cda6');
    if (j % 2) { k.block('steel', x - 2.2, y + 0.1, 322.1, 0.14, 0.62, 0.14, NACHT); k.block('glow', x - 2.2, y + 0.72, 322.1, 0.2, 0.2, 0.2, LICHT); k.halo([x - 2.2, y + 0.82, 322.1], 0.5, LICHT, 0.6); }
    if (j % 4 === 1) k.fundus('klima', [x + 0.6, y, 322.05], { dreh: 180, amRand: true });
    if (j % 4 === 3) { k.block('steel', x + 1, y, 322.05, 2.6, 0.42, 0.62, '#31443f'); for (const u of [-0.8, 0, 0.8]) k.fundus('farn_b', [x + 1 + u, y + 0.4, 322.05], { dreh: j * 60 + u * 90, mass: 0.8, amRand: true }); }
  }
  k.tube('galv', [[0, 17.12, 324.6], [168, 17.12, 324.6]], 0.07, 6, '#a8744a', { shadow: false });
  // Glasfelder der Hänge, bündig; die Fensterreihen darauf schaltet die Eigenheit an
  for (const [a, b] of [[64, 144], [208, 248]] as const) for (let x = 0; x < 168; x += 6) for (let z = a; z < b; z += 8) {
    const p = (u: number, v: number): P3 => [u, stock(v) + 0.024, v];
    k.quad('dunkelglas', [p(x + 0.07, z + 7.92), p(x + 5.93, z + 7.92), p(x + 5.93, z + 0.08), p(x + 0.07, z + 0.08)], GLASTON[(x * 7 + z * 5 + ((x * z) % 11)) % GLASTON.length]!, [0, 0], { shadow: false });
  }
  // Alu-Sprossen auf dem Glas, flach genug zum Drüberrollen
  for (const [a, b] of [[64, 144], [208, 248]] as const) {
    const S = (q: readonly P3[]): void => k.tube('chrom', q, 0.075, 4, '#c8ced6', { cap: false, shadow: false });
    for (let x = 0; x <= 168; x += 6) S([[x, stock(a) + 0.02, a], [x, stock(b) + 0.02, b]]);
    for (let z = a; z <= b; z += 8) S([[0, stock(z) + 0.02, z], [168, stock(z) + 0.02, z]]);
  }
  // Schultern der Hänge: goldene Stufen mit Lichtkante
  for (const s of [-1, 1]) for (const [a, b] of [[64, 144], [208, 248]] as const) for (let v = a + 2; v < b; v += 4) {
    const h = stock(v), x = 84 + 88.6 * s;
    k.block('stucco', x, h - 14, v, 9, 15, 3.98, ((v - a) / 4) % 2 < 1 ? CREME : '#e2cda6'); k.block('steel', x, h + 1, v, 9, 0.22, 3.99, GOLD); k.block('glow', 84 + 84.05 * s, h + 0.75, v, 0.1, 0.16, 3.7, LICHT);
    if (((v - a) / 4) % 3 < 1) kuebel(k, x - 2.6 * s, h + 1.22, v + 0.9, 1.15, ((v - a) / 12) % 2 < 1 ? 'baum' : 'kugel', v, '#d8cbb0');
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

/** Dichte Großstadt 42 Meter unter der Halle: Ringstraße, Steinhäuser, dahinter Glastürme, die bis über den Dachgarten ragen. */
export function weit(k: Kit): void {
  const S = STRASSE;
  // Der Sockel des Turms: echte Fensterfassaden bis zur Straße
  for (const [x0, z0, x1, z1, oben] of [[-1, -3, 169, 66, DACH - 3.2], [-2, 66, 170, 322, -2.2]] as const) for (const s of ['north', 'south', 'east', 'west'] as const) {
    const f = wallFrame(s, x0, z0, x1, z1, 0), w = s === 'north' || s === 'south' ? x1 - x0 : z1 - z0, n = Math.round(w / 9);
    k.quad('facD', [f.p(0, S, 0), f.p(w, S, 0), f.p(w, oben, 0), f.p(0, oben, 0)], '#8f8577', [0, 0], { shadow: false });
    for (let j = 0; j <= n; j++) k.box('putz', f, (w * j) / n - 0.35, (w * j) / n + 0.35, S, oben, 0, 0.6, '#a89d8c', 'bu');
  }
  stadt(k, {
    frei: [-6, -6, 174, 326], y: S, seed: 7, strasse: 16, farben: ['#b9a78f', '#9c8a78', '#c7b8a0', '#8f6f5c', '#a7a199', '#7d6a60'], stock: [7, 13], arten: ['altbau', 'altbau', 'beton', 'loggia', 'glas'], dach: ['flach'],
    tuerme: [84, 74, 215, 46, 430], turmfarben: ['#a9b4b4', '#5f7480', '#c9b08c', '#9a6f58', '#d8c6a6', '#4d636f', '#b98e6c'], turmlicht: ['#ffd9a0'], laterne: '#ffcf8f', boden: '#4a4a4b',
  });
}
