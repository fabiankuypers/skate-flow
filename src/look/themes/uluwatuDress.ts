/**
 * src/look/themes/uluwatuDress.ts: was in Uluwatu wo steht. Vier Terrassen: Klippe 9 m (z 0 bis 38), Café 6 m (bis 84), Restaurant
 * 3 m (bis 130), Strand 0 m (bis 166). Süden und Westen = Meer, Osten = höhere Steilküste, Norden = trockenes Hochland.
 * ULU_SPUREN sind die Fahrlinien aus tests/flow/routes/uluwatu.ts; alles Feste hält Abstand dazu (tests/lookBali.test.ts).
 */

import { dickicht } from '../weit/dickicht';
import type { BuiltLevel } from '../../levels/types';
import { EAST, Frame, NORTH, SOUTH, WEST, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { bale, beanbag, cargo, foodCart, lampion, leaningBoards, lightChain, pennants, rampWear, ropeCoil, scooter, stains, type Quarter } from '../ortBau';
import {
  agave, brettstapel, carpet, grasfranse, hausseite, jukung, korb, hauch, laneField, malerplatz, rund, steilwand, strauch, strecke, surfer, topf, wegleuchten, wob,
  type Field, type Lane, type Rect4,
} from '../ortBauBali';
import { baliAufsteller, baliMural, baliQuad, baliRamp, baliSign } from '../ortKunstBali';
import { palm, tuft } from '../parts';
import { leadTo } from '../rails';
import type { CutRect } from '../theme';
import { at, bungalow, daybed, parasol, stoneWall, table } from '../tropenBau';
import { beach, boulder, coconut, farCoconut, frangipani, greenBelt } from '../tropenFlora';
import { brandung, meer } from '../wasser';
import { dressUluwatuWeit } from '../weit/uluwatu';

const T1 = 9, T2 = 6, T3 = 3, MEER_Y = -0.95, UFER = 176;

// --- Fahrlinien ------------------------------------------------------------------------------------------------------------------

export const ULU_SPUREN: readonly Lane[] = [
  // Kurven einmal eng, einmal weit: im Osten kommt man schneller an
  ...[10, 12].flatMap((r) => [rund([[104, 16], [104, 62], [16, 62], [16, 16]], r, 3.1), rund([[104, 62], [104, 108], [16, 108], [16, 62]], r, 3.1), rund([[104, 108], [104, 154], [16, 154], [16, 108]], r, 3.1)]),
  rund([[104, 62], [30, 62], [30, 108], [104, 108]], 10, 3.1, false), rund([[104, 16], [66, 16], [66, 154], [16, 154]], 10, 3.1, false), rund([[16, 16], [66, 16], [66, 60]], 10, 3.1, false), rund([[108, 24], [66, 24], [66, 60]], 10, 3, false), strecke(66, 16, 66, 160, 3.1), strecke(16, 16, 16, 154, 3.1), strecke(92, 16, 113, 18, 3.4),
];
const FREI: readonly Lane[] = [
  ...ULU_SPUREN,
  strecke(26, 7.6, 94, 7.6, 2.2), strecke(8.6, 5, 8.6, 29, 2.4), strecke(8.6, 53, 8.6, 74, 2.4), strecke(8.6, 99, 8.6, 120, 2.4), strecke(8.6, 145, 8.6, 162, 2.4),
  strecke(111.6, 5, 111.6, 34, 2.4), strecke(111.6, 54, 111.6, 80, 2.4), strecke(111.6, 100, 111.6, 126, 2.4), strecke(111.6, 146, 111.6, 161, 2.4),
  strecke(46, 68, 46, 74.4, 6.4), strecke(33, 154, 47, 154, 6.6), strecke(82.5, 139.7, 82.5, 139.8, 10.4), strecke(74, 146.5, 92, 146.5, 2), strecke(20.5, 32, 20.5, 50.5, 2.2), strecke(20.5, 78, 20.5, 96.5, 2.2), strecke(20.5, 124, 20.5, 142.5, 2.2),
];
const F: Field = laneField(FREI);

const cut = (facing: CutRect['facing'], at_: number, a: readonly [number, number], b: readonly [number, number]): CutRect => ({ facing, at: at_, a, b });
/** Café und Restaurant bekommen offene Fronten. */
export const ULUWATU_CUTS: readonly CutRect[] = ([[53, 41, T2], [99, 87, T3]] as const).flatMap(([s, n, y]) => [cut('south', s, [74, 94], [y, y + 3]), cut('west', 74, [n, s], [y, y + 3]), cut('east', 94, [n, s], [y, y + 3])]);

const Q = (facing: Quarter['facing'], foot: number, y: number, r = 3): Quarter => ({ facing, foot, r, y });

/** Trockener Boden neben dem Weg: heller Korallensand, darauf Grasinseln und Halme. */
function trocken(k: Kit, r: Rect4, y: number, f: Field, seed: number, gras = 0.9): void {
  if (seed < 20) wegleuchten(k, r, y, f);
  const q = rng(seed * 71 + 3), g: Field = (x, z) => f(x, z) + wob(x, z, 0.32);
  carpet(k, 'cobble', r, y + 0.003, (x, z) => g(x, z) + 0.95, { res: 1.1, tint: '#fff2dc' });
  carpet(k, 'coralGround', r, y + 0.007, (x, z) => g(x, z) + 0.2, { res: 1.1, tint: '#ffffff', edge: (a, b) => { if (q() < 0.4) tuft(k, (a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2, 0.2 + q() * 0.22, Math.floor(q() * 900), q() < 0.5 ? 'grass' : 'grassGreen'); } });
  carpet(k, 'grass', r, y + 0.011, (x, z) => g(x, z) - gras + wob(x * 1.7, z * 1.7, 0.5), { res: 1.1, tint: '#d6e6a4', edge: (a, b) => { if (q() < 0.4) tuft(k, (a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2, 0.25 + q() * 0.25, Math.floor(q() * 900), 'grass'); } });
  // Hohes trockenes Gras in Büscheln
  for (let i = 0; i < (r[2] - r[0]) * (r[3] - r[1]) * 0.42; i++) {
    const x = r[0] + q() * (r[2] - r[0]), z = r[1] + q() * (r[3] - r[1]);
    if (g(x, z) > 0.5 && wob(x * 0.8 + seed, z * 0.8, 0.5) > -0.1) tuft(k, x, y, z, 0.3 + q() * 0.42, Math.floor(q() * 900), q() < 0.7 ? 'grass' : 'grassGreen');
  }
}

/** Verwehter Sand auf den Wegen, vom Rand her dichter. */
function wehen(k: Kit, r: Rect4, y: number, seed: number, n: number): void {
  const q = rng(seed * 43 + 9);
  for (let i = 0, t = 0; i < n && t < n * 20; t++) {
    const x = r[0] + q() * (r[2] - r[0]), z = r[1] + q() * (r[3] - r[1]), v = F(x, z);
    if (v > 0.2 || v < -2.6 || q() > Math.exp(v * 0.8)) continue;
    i++;
    hauch(k, x, y + 0.009, z, 2.2 + q() * 3.4, 1 + q() * 1.4, 20 + q() * 40, '#d8c096', i + seed);
  }
}

/** Trockenes Grün und Steine verstreut. */
function garten(k: Kit, r: Rect4, y: number, f: Field, n: number, seed: number, min = 0.9): void {
  dickicht(k, r, y, f, seed, { abstand: 2.5, min: min + 0.1, dicht: 0.62, baum: 3.4, ton: [1.04, 1, 0.78] });
  const q = rng(seed * 131 + 11);
  for (let i = 0, t = 0; i < n && t < n * 14; t++) {
    const x = r[0] + (r[2] - r[0]) * q(), z = r[1] + (r[3] - r[1]) * q();
    if (f(x, z) < min) continue;
    i++;
    const e = q(), s = seed * 50 + i;
    if (e < 0.09) agave(k, x, y, z, 0.6 + q() * 0.5, s);
    else if (e < 0.48) strauch(k, x, y, z, 0.9 + q() * 0.9, s, 'broad');
    else if (e < 0.62) boulder(k, x, y - 0.05, z, 0.25 + q() * 0.5, s, 'limestone');
    else strauch(k, x, y, z, 0.7 + q() * 0.7, s, e > 0.9 ? 'bougain' : 'broad');
  }
}

/** Felsverkleidung vor einer nach Süden gerichteten Terrassenwand; bleibt unter der Kante. */
function felswand(k: Kit, x0: number, x1: number, z: number, y0: number, y1: number, seed: number, rough = 0.5): void {
  steilwand(k, [[x1, z + 0.42], [(x0 + x1) / 2, z + 0.55], [x0, z + 0.42]], y0 - 0.1, y1 - 0.14, seed, { amp: rough, cell: 0.8 });
}

// --- Terrassen --------------------------------------------------------------------------------------------------------------------------

function klippe(k: Kit): void {
  const y = T1;
  trocken(k, [22, 5.6, 113, 37.6], y, F, 1);
  trocken(k, [7, 2, 22, 31.2], y, F, 2);
  // Surfverleih: Grasdach auf Bambus, Bretter, Theke
  const f = at(50, y, 24.6, 180);
  bale(k, f, 5.2, 4, '#3f8f94');
  for (const [a, s] of [[-3.9, 1], [3.9, 2]] as const) brettstapel(k, ...f.p(a, 0, -1.4), 90, 5, s);
  baliSign(k, f, 0, 2.55, 2.6, 'sewa', 0.35, 0.06);
  leaningBoards(k, at(43.4, y, 29.4, 180), -1.4, 5, 7);
  k.box('teak', at(43.4, y, 29.4, 180), -1.9, 1.9, 0.9, 1.0, -0.1, 0, '#8a6442', '');
  for (const a of [-1.8, 1.8]) k.box('teak', at(43.4, y, 29.4, 180), a - 0.05, a + 0.05, 0, 1.3, -0.1, 0, '#8a6442', '');
  for (const [x, z, c, w] of [[59.8, 28.6, '#e0b04a', 200], [61, 29.2, '#3f8f94', 186]] as const) scooter(k, x, y, z, w, c, '#f0e8d6');
  baliAufsteller(k, at(46.6, y, 21.6, 170), 'tafel2');
  // Aussicht an der Kante: Liegen und Schirme, mit Abstand zur Grindkante
  for (const [x, w] of [[36, 176], [38.4, 184], [84, 180], [87, 175], [90, 184]] as const) daybed(k, x, y, 32.6, w - 180, '#efe7d6');
  for (const [x, i] of [[37.2, 1], [85.5, 2], [91.4, 3]] as const) parasol(k, x, y, i === 1 ? 31.9 : 33.6, 1.5, ['#efe6d2', i === 2 ? '#d9743f' : '#3f8f94'], i);
  // Imbisskarren und Roller am Ostende
  foodCart(k, at(79, y, 29.6, 180), '#2f8f94', 3, ['#e0b04a', '#efe6d2']);
  for (const [x, z, c, w] of [[73.6, 29.4, '#d9743f', 170], [74.9, 29.8, '#efe6d2', 184]] as const) scooter(k, x, y, z, w, c, '#3f8f94');
  brettstapel(k, 95.6, y, 29.6, 90, 6, 6);
  parasol(k, 97.8, y, 30.6, 1.6, ['#efe6d2', '#d9743f'], 7);
  frangipani(k, 39.2, y, 30.6, 3.4, 3);
  frangipani(k, 56.6, y, 33.4, 3.2, 4);
  garten(k, [23, 20.6, 62, 35], y, F, 40, 5, 1.2);
  garten(k, [76, 28.4, 100, 35.6], y, F, 16, 6, 1.2);
  garten(k, [1, 0.4, 21, 2.6], y, () => 9, 8, 7);
  garten(k, [99, 0.4, 112.8, 11], y, F, 12, 8, 1);
  stains(k, 26, 12, 98, 20, y + 0.004, 12, 21, ['crack', 'skid', 'damp']);
}

/** Lokal unter einer befahrbaren Dachterrasse: offene Fronten, Grasfransen, Tische, Lichterketten. */
function lokal(k: Kit, y: number, z0: number, z1: number, name: 'karang' | 'ikan', seed: number, tints: readonly [Tint, Tint]): void {
  const H = 2.93, s = { mat: 'stucco' as const, tint: tints[0], seed }, S = new Frame([74, y, z1], SOUTH), W = new Frame([74, y, z0], WEST), O = new Frame([94, y, z1], EAST), l = z1 - z0;
  hausseite(k, S, H, [
    { t: 'wand', w: 2.6, mat: 'limestone', tint: '#ffffff' }, { t: 'laden', w: 6.4, h: 2.45, s: { kind: seed % 2 ? 'kopi' : 'warung', tint: tints[1], seed: seed * 3, depth: 3 } },
    { t: 'wand', w: 2.2, put: (f) => { k.box('teak', f, 0.55, 1.65, 0, 2.15, 0.01, 0.06, '#7a5236', 'b'); } }, { t: 'laden', w: 6.2, h: 2.45, s: { kind: seed % 2 ? 'warung' : 'buah', tint: tints[1], seed: seed * 3 + 1, depth: 3 } }, { t: 'wand', w: 2.6, mat: 'limestone', tint: '#ffffff' },
  ], s);
  hausseite(k, W, H, [{ t: 'wand', w: l * 0.5, put: (f) => baliMural(k, f, l * 0.25, 0.3, Math.min(5.4, l * 0.44), seed % 2 ? 'manta' : 'alun', { d: 0.02 }) }, { t: 'wand', w: l * 0.5, bays: [{ kind: 'window', a0: 1, a1: 2.6, y0: 0.9, y1: 2.2, trim: '#7d5a3c' }, { kind: 'window', a0: 3.4, a1: 5, y0: 0.9, y1: 2.2, trim: '#7d5a3c' }] }], s);
  hausseite(k, O, H, [{ t: 'wand', w: l * 0.45, bays: [{ kind: 'window', a0: 1.6, a1: 3.8, y0: 0.9, y1: 2.2, trim: '#7d5a3c' }] }, { t: 'wand', w: l * 0.55, put: (f) => baliMural(k, f, l * 0.275, 0.3, Math.min(5.6, l * 0.48), seed % 2 ? 'penyu' : 'manta', { d: 0.02 }) }], s);
  grasfranse(k, S, -0.1, 20.1, 2.86, 0.8, 0.34);
  grasfranse(k, W, -0.1, l + 0.1, 2.86, 0.6, 0.3);
  grasfranse(k, O, -0.1, l + 0.1, 2.86, 0.6, 0.3);
  baliSign(k, S, 10.1, 2.05, 3.4, name, 0.9, 0.06);
  // Vor dem Haus: Holzdeck, Tische, Lichterketten an Pfosten
  k.quad('teakDeck', [[74.2, y + 0.012, z1 + 5.4], [93.8, y + 0.012, z1 + 5.4], [93.8, y + 0.012, z1 + 0.1], [74.2, y + 0.012, z1 + 0.1]], '#ffffff', [0, 0], { shadow: false });
  for (const [x, d, q] of [[76.6, 2.4, 1], [80.2, 3.5, 2], [83.8, 2.3, 3], [87.6, 3.6, 4], [91.4, 2.5, 5]] as const) table(k, x, y, z1 + d, q * 33 + seed * 10, q + seed);
  const P = [74.6, 80.8, 87.2, 93.4].map((x): P3 => [x, y + 2.75, z1 + 5.2]);
  for (const p of P) { k.tube('bambooPole', [[p[0], y, p[2]], [p[0], p[1] + 0.1, p[2]]], 0.05, 7, '#cfae6e'); topf(k, p[0] + 0.45, y, p[2], 0.24, Math.round(p[0]), p[0] > 85 ? 'bluete' : 'farn'); }
  for (let i = 0; i < 3; i++) lightChain(k, P[i]!, P[i + 1]!, 0.35, { gap: 0.62, every: 5, power: 0.55, halo: 0.22 });
  for (let i = 0; i < 4; i++) lightChain(k, [74.6 + i * 6.27, y + 2.5, z1 + 0.8], P[i]!, 0.3, { gap: 0.7, every: 9, power: 0.4, halo: 0.2 });
  for (const x of [78, 90]) lampion(k, [x, y + 2.2, z1 + 0.45], 0.2, '#ffbf74', 1);
}

function cafe(k: Kit): void {
  const y = T2;
  lokal(k, y, 41, 53, 'karang', 1, ['#e9dcc0', '#3f8f94']);
  trocken(k, [22, 38.8, 113, 83.6], y, (x, z) => Math.min(F(x, z), Math.max(73 - x, x - 95, 40.4 - z, z - 59.6)), 3);
  trocken(k, [7, 50.6, 22, 77.2], y, F, 4);
  // Sitzecke mit Sitzsäcken und Schirm
  for (const [x, z, w, c] of [[50.6, 47.4, 20, '#d9743f'], [52.6, 48.4, -30, '#efe6d2'], [49.2, 49.6, 60, '#3f8f94'], [54.6, 47.2, -10, '#e0b04a']] as const) beanbag(k, x, y, z, c, w);
  parasol(k, 51.6, y, 49.2, 1.7, 'thatch', 1);
  korb(k, 53.8, y, 50.2, 0.3, 0.34, '#d9742c', 2);
  daybed(k, 33.6, y, 49.6, 12, '#efe7d6'); daybed(k, 35.6, y, 49.8, 6, '#d9743f');
  parasol(k, 34.6, y, 48.4, 1.5, ['#efe6d2', '#d9743f'], 4);
  // Die Bank (L-BANK2) bekommt Mosaikstreifen, daneben Pflanzkübel
  for (const [x, n] of [[37.6, 1], [54.2, 2]] as const) topf(k, x, y, 76.4, 0.4, n, 'bluete');
  for (const [x, z, h] of [[41, 43, 3.4], [58, 44.6, 3], [97.6, 47.6, 3.2], [34.4, 81.2, 3.2], [88.4, 74, 3.4]] as const) if (F(x, z) > 0.9) frangipani(k, x, y, z, h, x);
  garten(k, [34, 40, 62, 56], y, F, 34, 11, 1); garten(k, [70.4, 66, 100, 80.6], y, F, 36, 12, 1); garten(k, [34, 66, 62, 81], y, F, 28, 13, 1.1); garten(k, [23, 40, 29, 58], y, F, 8, 14, 0.8);
  for (const [x, z, h] of [[79, 72.6, 11], [97.4, 72.8, 12.5], [55.8, 79.4, 10], [36.8, 42.6, 10]] as const) if (F(x, z) > 1.2) coconut(k, x, y, z, h, x + z, undefined, 0.16);
  stains(k, 30, 58, 100, 66, y + 0.004, 12, 22, ['crack', 'skid', 'damp']);
}

function restaurant(k: Kit): void {
  const y = T3;
  lokal(k, y, 87, 99, 'ikan', 2, ['#e3cfa8', '#b5583a']);
  trocken(k, [22, 84.8, 113, 129.6], y, (x, z) => Math.min(F(x, z), Math.max(73 - x, x - 95, 86.4 - z, z - 105.6)), 5);
  trocken(k, [7, 96.6, 22, 123.2], y, F, 6);
  wehen(k, [9, 98, 111, 128], y, 5, 26);
  // Grillplatz: Holzkohlewannen aus halben Fässern, Kokosschalen, Netze
  for (const [x, z] of [[96.4, 92.4], [96.6, 95]] as const) {
    k.tube('corrRust', [[x, y + 0.72, z - 0.7], [x, y + 0.72, z + 0.7]], 0.32, 10, '#8a6a58');
    k.box('galv', at(x, y, z, 90), -0.66, 0.66, 1.0, 1.03, -0.3, 0.3, '#4a4642', '');
    for (const e of [-0.5, 0.5]) for (const d of [-0.2, 0.2]) k.tube('steel', [[x + d, y, z + e], [x + d, y + 0.5, z + e]], 0.02, 5, '#5a544c');
    k.halo([x, y + 1.05, z], 0.8, '#ff8a3c', 0.5);
  }
  cargo(k, 97.6, y, 97.6, 30, 'nuesse', 3);
  cargo(k, 72.2, y, 88.4, 90, 'kisten', 4);
  // Lange Tafel aus Treibholz im Westen
  for (const x of [38.2, 41.6, 45]) table(k, x, y, 94.6, 4, Math.round(x));
  for (const x of [36, 47.4]) k.tube('bambooPole', [[x, y, 94.4], [x, y + 2.7, 94.4]], 0.05, 7, '#cfae6e');
  lightChain(k, [36, y + 2.65, 94.4], [47.4, y + 2.65, 94.4], 0.4, { gap: 0.6, every: 6, power: 0.5, halo: 0.22 });
  pennants(k, [36, y + 2.72, 94.5], [47.4, y + 2.72, 94.5], 0.2, ['#d9743f', '#efe6d2', '#3f8f94', '#e0b04a']);
  for (const [x, z, h] of [[52.6, 90, 3.4], [57, 99, 3], [41, 120.6, 3.4], [80, 124.4, 3.2], [97.4, 119, 3]] as const) if (F(x, z) > 0.9) frangipani(k, x, y, z, h, x);
  garten(k, [34, 85.6, 62, 103], y, F, 34, 15, 1); garten(k, [70.4, 112, 100, 127], y, F, 34, 16, 1); garten(k, [23, 112, 62, 127], y, F, 36, 17, 1);
  for (const [x, z, h] of [[74, 119, 12], [88.6, 123.6, 10.5], [50, 121, 11], [36.6, 118, 10], [57.6, 87.4, 10]] as const) if (F(x, z) > 1.2) coconut(k, x, y, z, h, x + z, undefined, 0.18);
  stains(k, 30, 104, 100, 112, y + 0.004, 12, 23, ['crack', 'skid', 'damp']);
}

function strand(k: Kit): void {
  // Sand neben den Betonwegen, am Rand dünn verweht
  const g: Field = (x, z) => F(x, z) + 0.7 + wob(x, z, 0.4);
  carpet(k, 'sand', [7, 131, 113, 166], 0.006, g, { res: 1.1, tint: '#fff0d6' });
  const r = rng(77);
  for (let i = 0; i < 60; i++) { const x = 8 + r() * 104, z = 131 + r() * 35; if (g(x, z) > 0.3 && g(x, z) < 2.4) tuft(k, x, 0, z, 0.25 + r() * 0.3, i, 'grass'); }
  wehen(k, [9, 132, 111, 162], 0, 3, 46);
  // Bodenbild vor der Doppelrampe, von Osten lesbar
  baliQuad(k, 'alun', [[52.6, 0.016, 149], [52.6, 0.016, 159], [48.5, 0.016, 159], [48.5, 0.016, 149]].reverse() as unknown as [P3, P3, P3, P3], true);
  // Boote am Spülsaum, Netze, Seile
  jukung(k, at(24, 0, 171.4, 28), '#e9dfc8', '#2f7f9a', 1, 7, ['#d9743f', '#efe6d2', '#e0b04a', '#efe6d2']);
  jukung(k, at(33.4, 0, 172, 12), '#3f8f94', '#efe6d2', 2);
  jukung(k, at(97, 0, 171.6, -20), '#d9a03c', '#2f5f8a', 4);
  for (const [x, z] of [[28.6, 168.6], [53.4, 168.4], [92.6, 168.8]] as const) { ropeCoil(k, x, 0, z, 0.3); korb(k, x + 1, 0, z + 0.3, 0.34, 0.4, '#8fa3a8', x); }
  // Liegen mit Schirmen zwischen Pool und Meer
  for (const [x, c] of [[64.4, '#d9743f'], [76, '#3f8f94'], [82, '#e0b04a'], [88, '#d9743f']] as const) {
    daybed(k, x - 0.7, 0, 168.6, 0, '#efe7d6'); daybed(k, x + 0.7, 0, 168.6, 0, '#efe7d6');
    parasol(k, x, 0, 167.4, 1.6, ['#f2ead8', c], x);
  }
  // Palmen und Felsen
  for (const [x, z, h] of [[56, 137, 11], [52.6, 141, 9], [97.4, 138, 12], [94.6, 142.4, 10], [30, 141.6, 11], [27, 136.6, 9.5], [57, 146, 10], [61, 169.6, 10], [105, 170, 11], [16, 170, 10]] as const) if (F(x, z) > 1.1 || z > 166) coconut(k, x, 0, z, h, x + z, undefined, 0.24);
  for (const [x, z, s] of [[59, 133.4, 1.3], [57, 134.4, 0.8], [73.6, 131.2, 0.7], [97.6, 132.8, 1.2], [26, 132, 1.1], [35, 133, 0.9], [44, 132, 1.3], [46.4, 133, 0.7]] as const) if (F(x, z) > 0.4 + s) boulder(k, x, -0.1, z, s, x, 'limestone');
  garten(k, [23, 131, 62, 146], 0, F, 26, 18, 1);
  // Volleyballnetz im Sand
  for (const x of [50, 58]) k.tube('bambooPole', [[x, 0, 142.6], [x, 2.5, 142.6]], 0.05, 7, '#cfae6e');
  for (const h of [1.6, 1.95, 2.3]) k.wire([50, h, 142.6], [58, h, 142.6], 0.05, 0.012, '#efe6d2');
  for (let x = 50.4; x < 58; x += 0.4) k.wire([x, 1.58, 142.6], [x, 2.28, 142.6], 0, 0.006, '#efe6d2');
  baliAufsteller(k, at(69.4, 0, 145.4, 200), 'tafel1');
  baliQuad(k, 'penyu', [[77.6, -2.585, 141.9], [87.4, -2.585, 141.9], [87.4, -2.585, 137.9], [77.6, -2.585, 137.9]], true);
  k.lamp([82.5, -1.6, 139.8], '#9fd8d0', 0.6);
}

/** Ausgewaschene Rinne in der Mitte: heller Fels am Boden, Blöcke links und rechts, Rinnsal. */
function rinne(k: Kit): void {
  for (const [z0, z1, y, i] of [[27.6, 38, T1, 1], [38, 58, T2, 2], [66, 84, T2, 3], [84, 104, T3, 4], [112, 130, T3, 5], [130, 148, 0, 6]] as const) {
    const mid = (z0 + z1) / 2;
    carpet(k, 'limestone', [57, z0, 75, z1], y + 0.014, (x, z) => 4.6 - Math.abs(x - 66) + wob(x * 1.3, z * 0.9, 0.5) + 0.05 * Math.abs(z - mid), { res: 0.9, tint: '#fff6e6' });
    const r = rng(i * 17);
    for (const e of [-1, 1]) for (let z = z0 + 1; z < z1 - 1; z += 1.5 + r() * 1.4) {
      const x = 66 + e * (4.5 + r() * 1.9), s = 0.4 + r() * 0.8;
      // Unter und auf den Grindkanten bleibt die Luft frei
      if (y > 0 && z > z1 - 2.6 && (i === 1 || i === 3 || i === 5)) continue;
      if (F(x, z) < s * 0.95 - 0.3) continue;
      boulder(k, x, y - 0.15 - 0.12 * s, z, s, i * 40 + Math.round(z * 3) + (e > 0 ? 7 : 0), 'limestone');
      if (r() < 0.35) strauch(k, x + e * 0.8, y, z + 0.5, 0.5 + r() * 0.4, Math.round(z * 5) + i, 'broad');
    }
  }
}

/** Absprünge: helle Farbkante, darunter gesprühte Winkel in Fahrtrichtung. */
function absprung(k: Kit): void {
  const coat = (q: readonly P3[], c: Tint): void => k.poly('coat', q, [[0, 0], [1, 0], [1, 1], [0, 1]], c, { normal: [0, 1, 0], shadow: false });
  for (const [z, y] of [[38, T1], [84, T2], [130, T3]] as const) for (const [a, b, c] of [[60.5, 71.5, '#d9743f'], [98.4, 109.6, '#2f8f94'], [25, 35, '#d9a03c']] as const) {
    if (a === 25 && z === 38) continue;
    k.quad('paint', [[a, y + 0.018, z - 0.05], [b, y + 0.018, z - 0.05], [b, y + 0.018, z - 0.34], [a, y + 0.018, z - 0.34]], '#f2e8d2', [0, 0], { shadow: false });
    coat([[a, y + 0.02, z - 0.4], [b, y + 0.02, z - 0.4], [b, y + 0.02, z - 0.95], [a, y + 0.02, z - 0.95]], c);
    const m = (a + b) / 2;
    for (const d of [3, 4.7, 6.4]) for (const e of [-1, 1]) {
      const q: P3[] = [[m, y + 0.021, z - d + 0.6], [m + e * 1.6, y + 0.021, z - d - 0.4], [m + e * 1.6, y + 0.021, z - d - 1], [m, y + 0.021, z - d]];
      coat(e > 0 ? q : q.reverse(), '#f2e8d2');
    }
  }
}

/** Kanten und Stufenwände bekommen Relief, Nischen und Überhang. */
function waende(k: Kit): void {
  for (const [z, y0, y1, i, segs] of [
    [38, T2, T1, 1, [[34.5, 61.4], [70.6, 74]]], [84, T3, T2, 2, [[34.5, 61.4], [70.6, 74], [94.4, 99.4]]], [130, 0, T3, 3, [[22.4, 61.4], [70.6, 99.4]]],
  ] as const) for (const [a, b] of segs) {
    felswand(k, a, b, z, y0, y1, i * 10 + a, 0.42);
    const r = rng(i * 91 + a);
    for (let x = a + 0.8; x < b - 0.8; x += 1.6 + r() * 2.4) {
      if (r() < 0.5) strauch(k, x, y0, z + 1.1, 0.5 + r() * 0.5, Math.round(x * 7), 'broad');
      else if (r() < 0.4) agave(k, x, y0, z + 1.2, 0.5 + r() * 0.4, Math.round(x * 9));
    }
  }
  // Aufstieg im Westen: Stützmauern mit Kakteen und Frangipani
  for (const i of [0, 1, 2]) {
    const z = 46 * i, y = T1 - 3 * i;
    trocken(k, [0.2, 31.8 + z, 18.8, 45.8 + z], y - 1.5, F, 20 + i, 0.7);
    garten(k, [0.6, 33 + z, 12, 45.2 + z], y - 1.5, F, 12, 30 + i, 0.8);
    frangipani(k, 9.4, y - 1.5, 40 + z, 3.3, 40 + i);
    stoneWall(k, [0.4, 31.9 + z], [12.2, 31.9 + z], y - 1.5, 1.36, 'coralConc', 0.36);
    stoneWall(k, [0.4, 46.5 + z], [12.2, 46.5 + z], y - 3, 1.36, 'coralConc', 0.36);
    if (i < 2 || z < 90) garten(k, [0.6, 47.2 + z, 12, 50.4 + z], y - 3, F, 6, 35 + i, 0.7);
  }
}

// --- Rampen -------------------------------------------------------------------------------------------------------------------------------

function rampen(k: Kit): void {
  const ql: readonly (readonly [Quarter, number, number, string, number, number])[] = [
    [Q('south', 6, T1), 22, 98, 'manta', 36, 9.8], [Q('south', 6, T1), 22, 98, 'penyu', 78, 9.8], [Q('east', 7, T1), 3, 30, 'alun', 16, 9.8], [Q('west', 113, T1), 3, 36, 'alun', 20, 9.8],
    [Q('east', 7, T2), 51, 76, 'penyu', 63, 9.8], [Q('west', 113, T2), 52, 82, 'manta', 67, 9.8], [Q('east', 7, T3), 97, 122, 'manta', 109, 9.8], [Q('west', 113, T3), 98, 128, 'penyu', 113, 9.8],
    [Q('east', 7, 0), 143, 163, 'alun', 153, 9.6], [Q('west', 113, 0), 144, 163, 'penyu', 153.5, 9.6],
    [Q('west', 36, 0), 148, 160, 'alun', 154, 9.6], [Q('east', 44, 0), 148, 160, 'manta', 154, 9.6],
  ];
  ql.forEach(([q, a, b, name, l, w], i) => {
    if (i !== 1) rampWear(k, q, a + 0.4, b - 0.4, i + 31, 0.35);
    baliRamp(k, q, l, w, name, 0.1);
  });
  malerplatz(k, 41.6, T1, 11.6, 30, ['#2f8f94', '#f2e8d2', '#1f2a30'], 1);
  malerplatz(k, 97.6, T2, 70.6, 100, ['#d9743f', '#2f8f94', '#e0b04a'], 2);
  // Podeste: Trockenmauer am Außenrand mit Kübeln
  for (const [z0, z1, y] of [[3.2, 29.8, 12], [51.2, 75.8, 9], [97.2, 121.8, 6], [143.2, 162.8, 3]] as const) {
    stoneWall(k, [0.35, z0], [0.35, z1], y, 0.5, 'coralConc', 0.4);
    for (const z of [z0 + 1, z1 - 1]) topf(k, 1.2, y, z, 0.3, Math.round(z), 'bluete');
  }
  for (const [z0, z1, y] of [[3.2, 35.8, 12], [52.2, 81.8, 9], [98.2, 127.8, 6], [144.2, 162.8, 3]] as const) stoneWall(k, [119.65, z0], [119.65, z1], y, 0.5, 'coralConc', 0.4);
  stoneWall(k, [22.2, 0.35], [97.8, 0.35], 12, 0.5, 'coralConc', 0.4);
  // Spine: Streifen an den Stirnseiten
  for (const [z, n] of [[148, NORTH], [160, SOUTH]] as const) baliMural(k, new Frame([40, 0, z], n), 0, 0.12, 1.9, 'penyu', { h: 1.1, d: 0.02 });
}

// --- Küste und Umland ------------------------------------------------------------------------------------------------------------------------

/** Nordwestküste wie die Steilwand in weit/uluwatu.ts: x und z der Kante. */
const NW: readonly (readonly [number, number])[] = [[-26, -76], [-38, -94], [-70, -116], [-120, -138], [-190, -178], [-300, -250], [-1300, -900]];
const nordwest = (x: number, z: number): number => {
  if (x > -26) return (z + 14 - (x + 9) * 0.55) * 0.876;
  const i = Math.max(1, NW.findIndex(([a]) => a <= x)), [ax, az] = NW[i - 1]!, [bx, bz] = NW[i]!;
  return Math.min(Math.max(-22 - x, (z + 14) * 0.876), z - (az + ((bz - az) * (x - ax)) / (bx - ax)));
};

/** Abstand zum Ufer in m, negativ an Land. */
const ufer = (x: number, z: number): number => {
  const box = (dx: number, dz: number): number => (dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz));
  const s = UFER + 1.6 * Math.sin(x * 0.07) + 0.8 * Math.sin(x * 0.19 + 1);
  // Weit im Osten liegt überall Wasser, auch unter dem Land; dort deckt es das Land ab.
  const o = Math.min(x - ostKante(z) - 2, Math.max(319 - x, z - 188)), ost = x > 159 ? Math.max(2, o) : o;
  return Math.max(ost, Math.min(box(-9 - x, z - s), box(146 - x + (z > 200 ? (z - 200) * 0.6 : 0), z - 236), nordwest(x, z)));
};

/** Oberkante der Steilküste im Osten: im Norden hoch, neben den Terrassen so tief, dass man von der Klippe aufs Meer sieht. */
const ostHoehe = (_x: number, z: number): number => 16.5 - 7 * weich(-14, 20, z) - 1.3 * weich(36, 60, z) + 0.35 * Math.sin(z * 0.09);
const weich = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Ostrand der Landzunge: dahinter liegt wieder Meer. */
const ostKante = (z: number): number => 250 - 100 * weich(-40, 16, z) + 5 * Math.sin(z * 0.07) + 34 * weich(176, 226, z);

function kueste(k: Kit): void {
  const lines = (v: readonly (readonly [number, number, number])[]): number[] => v.flatMap(([a, b, s]) => Array.from({ length: Math.round((b - a) / s) }, (_, i) => a + i * s));
  meer(k, [...lines([[-1200, -400, 200], [-400, -160, 60], [-160, -60, 20], [-60, -4, 4], [-4, 160, 8], [160, 300, 20], [300, 360, 10], [360, 1200, 168]]), 1200], [...lines([[-700, -200, 100], [-200, -40, 20], [-40, 168, 8], [168, 200, 3], [200, 260, 10], [260, 420, 40], [420, 1500, 180]]), 1500], MEER_Y, ufer, 0.05);
  brandung(k, [-90, MEER_Y, UFER + 2], [146, MEER_Y, UFER + 2], [0, 1], 156);
  const xs = Array.from({ length: 29 }, (_, i) => -9 + i * 5.6);
  beach(k, xs.map((x): [number, number] => [x, 165.9]), xs.map((x): [number, number] => [x, UFER + 1.6 * Math.sin(x * 0.07) + 0.8 * Math.sin(x * 0.19 + 1)]), 0.002, MEER_Y - 0.02);
  // Steilküste im Westen, Terrasse für Terrasse
  const west = (z0: number, z1: number, y: number, i: number): void => {
    steilwand(k, [[-4.5, z1], [-6.4, z1 - (z1 - z0) * 0.3], [-5.2, z1 - (z1 - z0) * 0.65], [-7, z0]], -1.4, y, 60 + i, { amp: 1.5, notch: 1.6, nass: 0.4, gruen: 1.4 });
    k.quad('coralGround', [[-7, y - 0.12, z1], [-0.02, y - 0.03, z1], [-0.02, y - 0.03, z0], [-7, y - 0.12, z0]], '#ffffff', [0, z0]);
    garten(k, [-4.6, z0 + 0.6, -0.6, z1 - 0.6], y - 0.05, () => 9, Math.round((z1 - z0) * 0.5), 60 + i);
  };
  ([[-6, 31.5, T1], [31.5, 46, 7.5], [46, 77.5, T2], [77.5, 92, 4.5], [92, 123.5, T3], [123.5, 138, 1.5]] as const).forEach(([a, b, y], i) => west(a, b, y, i));
  // Stirnflächen der Stufen
  for (const [z, y0, y1] of [[31.5, 7.5, T1], [46, T2, 7.5], [77.5, 4.5, T2], [92, T3, 4.5], [123.5, 1.5, T3], [138, -1.4, 1.5]] as const) steilwand(k, [[0.1, z], [-6.5, z + 0.3]], y0 - 0.4, y1 - 0.05, 80 + z, { amp: 0.5, cell: 0.8 });
  for (const [x, z, s] of [[-6, 146, 2], [-8.4, 150, 1.4], [-5, 157, 1.2], [-9.4, 160, 2.2], [-12, 154, 1], [-8, 168, 1.5], [128, 174, 2.4], [134, 178, 3], [124.6, 170.6, 1.4], [140, 184, 2.6], [122, 179, 0.9]] as const) boulder(k, x, -1, z, s, Math.round(x * 3 + z), 'limestone');
  // Höhere Steilküste im Osten bis zur Landspitze
  steilwand(k, [[196, 244], [168, 240], [152, 226], [146, 208], [143, 190], [134, 176], [126, 164], [124.4, 140], [125.6, 110], [124.2, 80], [125.8, 50], [124.4, 20], [126, -6], [123, -14]], -1.4, 13, 91, { amp: 3, notch: 2.4, nass: 0.4, gruen: 1.6, oben: ostHoehe });
  // Die Kerbe zwischen Stützmauer und Findling liegt im Schatten: Dort wächst es dicht
  for (const [z, y, s] of [[22, 4.4, 2.6], [25.4, 4.9, 3], [28.8, 4.2, 2.7], [27, 6.6, 2]] as const) for (const [q, e] of [[0, 0], [1, 0.7], [2, -0.6]] as const) k.fundus((['busch_a', 'busch_c', 'busch_d', 'busch_b'] as const)[(Math.round(z) + q) % 4]!, [123.3 + q * 0.35, y - 0.35 + q * 0.3, z + e * s * 0.45], { dreh: z * 53 + q * 120, mass: s * (0.95 - q * 0.14), farbe: [0.78, 0.86, 0.66], immer: true });
  for (const z of [25, 31]) k.lamp([121.6, 6.4, z], k.nacht ? '#8fa8d8' : '#ffeccb', k.nacht ? 12 : 42, 11);
  for (let z = 242; z > -40; z -= 4) {
    const L = [[164, 126.2], [176, 133.4], [190, 142], [208, 144.8], [226, 150.4], [240, 166], [244, 178]] as const, x = (q: number): number => { if (q <= 164) return 126.2; const i = L.findIndex((e) => e[0] >= q), e = L[i]!, d = L[i - 1]!; return d[1] + ((e[1] - d[1]) * (q - d[0])) / (e[0] - d[0]); }, a = ostHoehe(0, z) - 0.3, b = ostHoehe(0, z - 4) - 0.3;
    k.quad('grass', [[x(z), a, z], [ostKante(z), a - 0.6, z], [ostKante(z - 4), b - 0.6, z - 4], [x(z - 4), b, z - 4]], '#e6d49a', [0, z]);
  }
  // Auch die Ostseite der Landzunge fällt als Fels ins Meer, am Rand wächst Gebüsch: Von oben sah man sonst eine messerscharfe Kante
  const ostRand = Array.from({ length: 35 }, (_, i): [number, number] => [ostKante(-40 + i * 8) - 0.6, -40 + i * 8]);
  steilwand(k, ostRand, -1.6, 13, 92, { amp: 3.4, notch: 2.6, cell: 3, pfeiler: 2.4, nass: 0.6, gruen: 1.3, oben: (x, z) => ostHoehe(x, z) - 0.7 });
  for (let i = 0; i + 1 < ostRand.length; i++) greenBelt(k, ostRand[i]!, ostRand[i + 1]!, ostHoehe(0, ostRand[i]![1]) - 1, 1.7, 300 + i, 0.03);
  // Die Sitzecke hinter der ersten Rampe lag nachts im Schwarzen
  if (k.nacht) for (const [x, z, p] of [[116.2, -7.2, 100], [119.4, -3, 55], [122.6, 3.4, 32]] as const) k.lamp([x, T1 + 2.7, z], '#ffb870', p, 11);
  for (const [z0, z1, y] of [[-6, 38, T1], [38, 84, T2], [84, 130, T3], [130, 168, 0]] as const) k.quad('coralGround', [[119.98, y - 0.03, z1], [127, y - 0.03, z1], [127, y - 0.03, z0], [119.98, y - 0.03, z0]], '#ffffff', [0, z0]);
  for (const [z0, z1, y, i] of [[0, 37, T1, 1], [39, 83, T2, 2], [85, 129, T3, 3], [131, 165, 0, 4]] as const) garten(k, [120.8, z0, 123.4, z1], y, () => 9, 14, 90 + i);
  for (let z = 160; z > -10; z -= 10) greenBelt(k, [127.6, z], [127.6, z - 10], ostHoehe(0, z - 5) - 0.35, 8, 81 + z, 0.05);
  const r = rng(808);
  for (let i = 0; i < 22; i++) { const z = -10 + r() * 190; palm(k, 130 + r() * (ostKante(z) - 134), ostHoehe(0, z) - 0.4, z, 7 + r() * 5, 'fan', i + 50); }
  for (const [x, z, yaw, s] of [[136, 116, 270, 1], [133, 18, 272, 3]] as const) bungalow(k, at(x, ostHoehe(0, z) - 0.2, z, yaw), { seed: s });
  // Fernes Kap im Osten, damit man schon am Start Klippe und Meer liest
  const kap = (_x: number, z: number): number => 30 - 21 * weich(20, 168, z) + 1.4 * Math.sin(z * 0.11);
  steilwand(k, [[352, 186], [338, 170], [330, 146], [334, 118], [322, 90], [328, 58], [316, 26], [322, -20], [318, -70]], MEER_Y, 30, 97, { amp: 5, notch: 4, cell: 5, nass: 1.4, gruen: 1.5, oben: kap });
  for (let z = 186; z > -70; z -= 16) k.quad('grass', [[z > 160 ? 340 : 326, kap(0, z) - 0.5, z], [460, kap(0, z) + 5, z], [460, kap(0, z - 16) + 5, z - 16], [z - 16 > 160 ? 340 : 326, kap(0, z - 16) - 0.5, z - 16]], '#a9a468', [0, z]);
  for (let i = 0; i < 16; i++) { const z = -50 + r() * 200; farCoconut(k, 336 + r() * 60, kap(0, z) - 0.5, z, 9 + r() * 6, i + 400); }
  // Surfer warten draußen, wo die Welle bricht
  for (const [x, z, w, c] of [[40, 262, 10, '#2b2a28'], [52, 268, -20, '#c9502f'], [60, 258, 30, '#2f7f9a'], [84, 266, 0, '#2b2a28'], [22, 256, 15, '#e0b04a'], [98, 272, -12, '#3f8f94']] as const) surfer(k, x, MEER_Y, z, w, c);
  jukung(k, at(120, MEER_Y - 0.1, 330, 60), '#efe6d2', '#c9502f', 5, 7, ['#d9743f', '#efe6d2', '#3f8f94', '#efe6d2']);
  jukung(k, at(-70, MEER_Y - 0.1, 240, 110), '#e9dfc8', '#2f7f9a', 6, 7, ['#e0b04a', '#efe6d2']);
}

export function dressUluwatu(k: Kit, built: BuiltLevel): void {
  klippe(k);
  cafe(k);
  restaurant(k);
  strand(k);
  rinne(k);
  waende(k);
  absprung(k);
  rampen(k);
  kueste(k);
  dressUluwatuWeit(k, built);
  for (const id of ['L-K1', 'L-S1']) leadTo(k, built, id, { mat: 'paras', tint: '#e8dcc4', width: [2.4, 1.3], line: '#f4ecd8', lengthM: 5 }, id === 'L-S1');
  for (const id of ['L-C1', 'L-R1', 'L-C2', 'L-R2']) for (const e of [false, true]) leadTo(k, built, id, { mat: 'teakDeck', tint: '#e8dcc4', width: [2.4, 1.3], line: '#f4ecd8', lengthM: 5 }, e);
}
