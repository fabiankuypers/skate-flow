/**
 * src/look/themes/kohPhanganDress.ts: was am Hafen von Thong Sala wo steht. Westen = Meer und Strand (-2 m, x < 44), Pier x 2 bis 44,
 * Hafenplatz x 44 bis 98, Nachtmarkt um die Gasse x 75 bis 92, Containerhof im Osten auf 1,25 und 2,5 m, Fährhaus im Südosten.
 * Frei bleiben die Spuren x = 12, 52, 80, 86, 148 und z = 12, 42, 88 samt Kurven, bis 5 m über dem Boden (tests/lookOrte.test.ts).
 */

import type { BuiltLevel } from '../../levels/types';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import {
  aBoard, bale, bambooArch, bankWear, bed, berg, bulb, buoy, cableRun, cargo, chair, container, disc, drift, ferry, foodCart, forklift, islandPole, lampion, laundry, leaningBoards, lightChain, longtail,
  nightStall, openShed, paintedWall, pallet, panel, pennants, pilings, pot, rampMural, rampWear, ropeCoil, scooter, shopfront, stains, tyre, waveBand, type Quarter, type StallSpec,
} from '../ortBau';
import { mural, placeAspect, placeQuad, placeSign } from '../ortKunst';
import { acUnit, crate, dish, downspout, facade, patch, streetLight, trashCan, tuft, ventPipe, wallAc, waterTank } from '../parts';
import { leadTo } from '../rails';
import type { CutRect } from '../theme';
import { hills } from '../town';
import { at, bungalow, leanTo, longboat, roof, stool, table } from '../tropenBau';
import { bananaPlant, boulder, bougainvillea, clump, coconut, farCoconut, fernBush, frangipani, greenBelt, jungleWall, sea } from '../tropenFlora';
import { karstturm } from '../weit/bau';

const S = -2, L1 = 1.25, L2 = 2.5;
const ROT = '#c23b2e', GELB = '#e2ab3a', TEAL = '#2f8a86', BLAU = '#2f6f9f', CREME = '#ecdfc2', ROSA = '#d9788a', GRUEN = '#4f8f56', LILA = '#7a5a9a';
const BUNT: readonly Tint[] = ['#ffb35a', '#ff6a4a', '#ffd27a', '#5ad0c0', '#ff7aa8', '#ffc25a'];
const PLANEN: readonly (readonly [Tint, Tint])[] = [[ROT, CREME], [BLAU, CREME], [GELB, ROT], [GRUEN, CREME], [LILA, GELB], [TEAL, CREME], ['#d9642e', '#f0d9a0'], [ROSA, CREME]];

const cut = (facing: CutRect['facing'], at_: number, a: readonly [number, number], b: readonly [number, number]): CutRect => ({ facing, at: at_, a, b });
const DECKS = [[36, 36, 44, 50], [22, 36, 30, 50], [2, 36, 22, 96], [22, 80, 26, 96], [31.5, 80, 44, 96]] as const;
/** Wände, die durch Pfähle, Buden, Fährhaus ersetzt werden. */
export const PHANGAN_CUTS: readonly CutRect[] = [
  ...DECKS.flatMap(([x0, z0, x1, z1]) => [cut('west', x0, [z0, z1], [S, 0]), cut('east', x1, [z0, z1], [S, 0]), cut('north', z0, [x0, x1], [S, 0]), cut('south', z1, [x0, x1], [S, 0])]),
  cut('east', 75, [20, 34], [0, 3]), cut('west', 92, [18, 32], [0, 3]), cut('south', 34, [62, 75], [0, 3]), cut('south', 32, [92, 106], [0, 3]), cut('north', 20, [62, 75], [0, 3]), cut('north', 18, [92, 106], [0, 3]), cut('east', 106, [18, 32], [0, 3]),
  cut('north', 106, [124, 156], [0, 9]), cut('south', 126, [124, 156], [0, 9]), cut('west', 124, [106, 126], [0, 9]), cut('east', 156, [106, 126], [0, 9]),
];

/** Laternenmast aus Bambus mit Lampion. */
const lampPost = (k: Kit, x: number, y: number, z: number, h: number, tint: Tint, yaw = 0): P3 => {
  const f = at(x, y, z, yaw);
  k.tube('bambooPole', [f.p(0, 0, 0), f.p(0, h, 0)], 0.06, 7, '#cfae6e');
  k.tube('bambooPole', [f.p(0, h - 0.3, 0), f.p(0, h - 0.02, 0.62)], 0.03, 6, '#cfae6e');
  lampion(k, f.p(0, h - 0.42, 0.58), 0.24, tint, 2.4);
  return f.p(0, h, 0);
};

// --- Pier, Strand und Meer -----------------------------------------------------------------------------------------------------------------

/** Wasserlinie: x je z. */
const KUESTE = (z: number): number => 26 + 1.6 * Math.sin(z * 0.11 + 0.8) + Math.max(0, z - 140) * 0.14 + Math.max(0, -10 - z) * 0.12;
const weich = (t: number): number => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** Natürlicher Strand außerhalb der Karte: schließt am Kartenrand z0 genau an Strand, Bootsrampe und Kai an und wird nach 16 m zur Bucht mit Spülsaum, Strandwall und bewachsener Dünenkante. */
function kueste(k: Kit, coast: (z: number) => number, z0: number, dir: 1 | -1): void {
  const D = [0, 2.5, 5, 8, 11, 14, 17, 20.5, 24, 28, 32, 37, 42, 48, 54, 61, 69, 78, 88, 100, 114, 130, 150, 180, 220, 270, 330, 430];
  const wild = (x: number, z: number): number => 0.5 * Math.sin(x * 0.31 + z * 0.17) + 0.3 * Math.sin(x * 0.11 - z * 0.43 + 1.7) + 0.2 * Math.sin(x * 0.77 + z * 0.61 + 0.6);
  // Spalten: Abstand zur Wasserlinie draußen, feste x am Kartenrand
  const AUSSEN = [-2.4, 0, 1.3, 3.4, 6, 9, 11.5, 14, 16, 18, 20, 22.5, 25.5, 29], INNEN = [-2.4, 0, 1.3, 3.4, 30.5, 33, 36, 38, 40, 42, 44, 45.5, 47.5, 50];
  const kurve = (j: number, z: number): number => { const v = Math.max(0, j - 8) / 5; return v * (1.7 * Math.sin(z * 0.23) + 1.1 * Math.sin(z * 0.61 + 1) + 0.8 * Math.sin(z * 1.3 + 2)); };
  const P = (i: number, j: number): P3 => {
    const z = z0 + dir * D[i]!, w = weich(D[i]! / 16), c = coast(z), n = AUSSEN[j]! + kurve(j, z), xa = c + n, xi = j < 4 ? c + INNEN[j]! : INNEN[j]!, x = xi + (xa - xi) * w;
    const yi = j === 0 ? S - 0.18 : x < 36.01 ? S : x < 44 ? S + ((x - 36) / 8) * -S : -0.055;
    const h = weich((n - 7.5) / 12), wall = 0.14 * Math.exp(-(((n - 5) / 1.6) ** 2)), duene = weich((n - 15) / 5) * (0.3 + 0.55 * weich(0.5 + wild(x * 1.4, z * 1.2)));
    const ya = j === 0 ? S - 0.2 : S - 0.02 + wall + h * (1.93 + 0.14 * wild(x, z)) + duene - 0.04 * wild(x * 3, z * 2) * (1 - h) * (j > 2 ? 1 : 0);
    return [x, j === 13 ? -0.3 : yi + (ya - yi) * w, z];
  };
  const M = AUSSEN.length, N = D.length, Q = Array.from({ length: N }, (_, i) => Array.from({ length: M }, (_u, j) => P(i, j)));
  const normale = (i: number, j: number): P3 => {
    const a = Q[Math.min(N - 1, i + 1)]![j]!, b = Q[Math.max(0, i - 1)]![j]!, c = Q[i]![Math.min(M - 1, j + 1)]!, d = Q[i]![Math.max(0, j - 1)]!;
    const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]] as const, v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]] as const, m: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = (Math.hypot(...m) || 1) * (m[1] < 0 ? -1 : 1);
    return [m[0] / l, m[1] / l, m[2] / l];
  };
  // Nasser Sand dunkel und kühl, Spülsaum mit Tang, oben trocken und hell
  const ton = (i: number, j: number): Tint => { const w = weich(D[i]! / 9), b = [0.44, 0.5, 0.66, 0.9, 0.74, 1, 1.02, 1.04, 1, 1, 0.98, 0.96, 0.9, 0.78][j]! + 0.05 * wild(j * 5, D[i]! * 1.7), g = (j > 9 ? 1 : 0) * 0.06; const m = 1 + (b - 1) * w; return [m * (1 - g), m, m * (0.95 + 0.05 * m) * (1 - g)]; };
  for (let i = 0; i + 1 < N; i++) for (let j = 0; j + 1 < M; j++) {
    const e = dir > 0 ? [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const : [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as const;
    k.poly('sand', e.map(([a, b]) => Q[a]![b]!), e.map(([a, b]) => [Q[a]![b]![0], Q[a]![b]![2]] as const), '#ffffff', { normals: e.map(([a, b]) => normale(a, b)), tints: e.map(([a, b]) => ton(a, b)) });
  }
  const hoehe = (x: number, z: number): number => { const d = Math.abs(z - z0); let i = 0; while (i + 2 < N && D[i + 1]! < d) i++; const t = (d - D[i]!) / (D[i + 1]! - D[i]!); const zeile = (q: readonly P3[]): number => { let j = 0; while (j + 2 < M && q[j + 1]![0] < x) j++; const u = Math.min(1, Math.max(0, (x - q[j]![0]) / (q[j + 1]![0] - q[j]![0]))); return q[j]![1] + (q[j + 1]![1] - q[j]![1]) * u; }; return zeile(Q[i]!) * (1 - t) + zeile(Q[i + 1]!) * t; };
  // Bewuchs: Strandhafer in Gruppen auf der Düne, Büsche dahinter, Tang und Treibholz im Spülsaum
  const r = rng(91 + dir);
  for (let n = 0; n < 420; n++) {
    const d = 3 + r() ** 1.6 * 120, z = z0 + dir * d, c = coast(z), q = 13 + r() * 13, x = Math.max(45.5 - Math.min(1, d / 16) * 4, c + q);
    if (wild(x * 2.2, z * 1.7) < 0.05 + (19 - q) * 0.05) continue;
    tuft(k, x, hoehe(x, z) - 0.04, z, 0.4 + r() * 0.55, n, r() < 0.55 ? 'grass' : 'grassGreen');
  }
  for (let d = 4; d < 120; d += 3.4 + d * 0.03) { const z = z0 + dir * d, x = coast(z) + 21 + r() * 4; clump(k, Math.max(48, x), hoehe(Math.max(48, x), z) - 0.1, z, 1 + r() * 0.9, Math.round(d * 7 + dir), 'broad'); }
  for (let d = 7, n = 0; d < 90; d += 2.6 + r() * 5, n++) {
    const z = z0 + dir * d, x = coast(z) + 5.6 + (r() - 0.5) * 1.6, y = hoehe(x, z), a = r() * 3.14, l = 0.5 + r() * 1.5;
    if (n % 3 === 0 || r() < 0.4) k.tube('bark', [[x - Math.cos(a) * l, y + 0.04, z - Math.sin(a) * l], [x, y + 0.09, z + 0.1], [x + Math.cos(a) * l, y + 0.05, z + Math.sin(a) * l]], [0.07, 0.09, 0.04], 6, '#a99a86');
    else for (let q = 0; q < 3; q++) { const u = x + (r() - 0.5) * 1.2, v = z + (r() - 0.5) * 1.8; tuft(k, u, hoehe(u, v) - 0.02, v, 0.12 + r() * 0.12, n * 3 + q, 'grass'); }
  }
  // Land dahinter: folgt der Bucht statt als Platte ins Meer zu ragen
  for (let i = 0; i + 1 < N; i++) {
    const a = z0 + dir * D[i]!, b = z0 + dir * D[i + 1]!, xa = (z: number, d: number): number => 44 + (Math.max(44, coast(z) + 20) - 44) * weich(d / 16), za = Math.max(a, b), zb = Math.min(a, b), da = Math.abs(za - z0), db = Math.abs(zb - z0);
    k.quad('grass', [[xa(za, da), -0.05, za], [480, -0.05, za], [480, -0.05, zb], [xa(zb, db), -0.05, zb]], '#ffffff', [xa(zb, db), zb], { shadow: false });
  }
}

function pierUndStrand(k: Kit, built: BuiltLevel): void {
  DECKS.forEach(([x0, z0, x1, z1], i) => pilings(k, x0, z0, x1, z1, 0, S, i + 1));
  // Belag: Laufbohlen in den Spuren heller geschliffen, ausgebesserte Felder
  for (const [x0, z0, x1, z1, t] of [[9.8, 38, 14.2, 94, '#e6d2b0'], [22.2, 40, 29.8, 44, '#e6d2b0'], [36.2, 40, 43.8, 44, '#e6d2b0'], [31.7, 86, 43.8, 90, '#e6d2b0'], [22.2, 86, 25.8, 90, '#e6d2b0'], [16.4, 38.4, 19.6, 41.2, '#b08a62'], [4.4, 72, 7.6, 77, '#c9a478'], [15.6, 88.4, 20.8, 91, '#8f7a62']] as const) panel(k, 'teakDeck', x0, z0, x1, z1, 0, t);
  for (const z of [48.4, 60.2, 74.6, 84]) k.quad('steel', [[2.1, 0.006, z + 0.05], [21.9, 0.006, z + 0.05], [21.9, 0.006, z - 0.05], [2.1, 0.006, z - 0.05]], '#6a6458', [0, 0], { shadow: false });
  stains(k, 4, 38, 21, 94, 0, 16, 61, ['oil', 'skid', 'litter', 'skid']);
  // Westkante: Poller, Tau, Reifen, Lampen
  for (let z = 39; z < 95; z += 6.2) {
    k.tube('steel', [[2.7, 0, z], [2.7, 0.34, z], [2.7, 0.38, z], [2.7, 0.46, z]], [0.13, 0.11, 0.2, 0.17], 10, '#3d4a4c');
    tyre(k, [1.85, -0.55, z + 1.6], [1, 0, 0], 0.4);
    if (z < 90) k.wire([2.7, 0.3, z], [2.7, 0.3, z + 6.2], 0.18, 0.022, '#c9b78e');
  }
  const tops = [38, 52, 66, 80, 94.6].map((z, i) => lampPost(k, 3.6, 0, z, 6.2, BUNT[i]!, 90));
  const ost = [51.5, 65, 78.5].map((z, i) => lampPost(k, 21.2, 0, z, 6.4, BUNT[i + 2]!, 270));
  tops.forEach((t, i) => i && lightChain(k, tops[i - 1]!, t, 0.7, { every: 6, power: 2 }));
  ost.forEach((t, i) => lightChain(k, tops[i + 1]!, t, 0.65, { every: 6, power: 2 }));
  // Pierkopf: Garküche, Tische, Netze, Körbe
  nightStall(k, at(18.4, 0, 55.4, 270), { w: 4.4, d: 2.2, seed: 3, tarp: PLANEN[1]!, goods: 'grill', sign: 'pla' });
  nightStall(k, at(18.4, 0, 61, 270), { w: 3.6, d: 2.2, seed: 4, tarp: PLANEN[2]!, goods: 'saft', sign: 'nam' });
  nightStall(k, at(18.6, 0, 70.5, 270), { w: 4.2, d: 2.2, seed: 5, tarp: PLANEN[5]!, goods: 'suppe', sign: 'ahan' });
  for (const [x, z, s] of [[5.6, 55.4, 1], [6.2, 61.6, 2], [5.4, 67.4, 3], [19, 75, 4], [18.6, 78.2, 5]] as const) table(k, x, 0, z, s * 24, s);
  for (const [x, z, y, q] of [[5, 44.6, 10, 'eis'], [7.0, 45.8, -12, 'kisten'], [5.2, 86.4, 80, 'kanister'], [18.8, 45.4, 6, 'nuesse'], [5.0, 90.6, 0, 'kisten'], [19.2, 93.4, 5, 'saecke']] as const) cargo(k, x, 0, z, y, q, Math.round(z));
  for (let i = 0; i < 9; i++) {
    // Reusen
    const x = 5 + (i % 3) * 0.95, z = 78 + Math.floor(i / 3) * 0.1 + (i % 3) * 0.12, y = Math.floor(i / 3) * 0.42;
    k.block('weave', x, y, z, 0.86, 0.4, 0.62, '#c9a05a', i * 7 - 20);
  }
  // Netz als flacher Haufen mit Schwimmern
  for (const [x, z, t] of [[7.2, 82.2, '#3f8a86'], [19.2, 84.2, '#3a6f9a']] as const) {
    disc(k, 'weave', x, 0, z, 1.25, t, 0.05, 16, 0.12);
    disc(k, 'weave', x + 0.2, 0, z + 0.1, 0.8, scale(t, 1.15), 0.16, 14, 0.14);
    for (let i = 0; i < 9; i++) k.tube('paint', [[x + Math.cos(i * 2.4) * (0.4 + i * 0.09), 0.18, z + Math.sin(i * 2.4) * (0.4 + i * 0.09)], [x + Math.cos(i * 2.4) * (0.4 + i * 0.09) + 0.12, 0.2, z + Math.sin(i * 2.4) * (0.4 + i * 0.09)]], 0.06, 7, '#e8862e');
  }
  for (const [x, z] of [[4.2, 48.2], [20.6, 48.8], [4.4, 71.2], [20.4, 81.6]] as const) ropeCoil(k, x, 0, z, 0.36);
  for (const [x, z, t] of [[20.4, 83.2, ROT], [3.4, 57.6, GELB], [3.3, 92.4, ROT]] as const) buoy(k, x, 0, z, 0.36, t);
  aBoard(k, 'phangan', 15.6, 0, 58.2, 280, 'tafel1');
  // Tor am Anfang beider Stege
  bambooArch(k, 'phangan', [45, 36.9], [45, 47.2], 0, 5.3, 'tharuea', 5.2);
  bambooArch(k, 'phangan', [45, 82.9], [45, 93.2], 0, 5.3, 'tharuea', 5.2);
  for (const [id, t] of [['K-PN', TEAL], ['K-PK', ROT], ['K-PS', TEAL]] as const) leadTo(k, built, id, { mat: id === 'K-PK' ? 'teak' : 'concRaw', tint: t, width: [2.6, 1.3], line: CREME, lengthM: 7 }, id === 'K-PN');

  // Strand: Wasserlinie bei x 24 bis 28, der Boden darunter liegt auf -2 m
  const coast = KUESTE;
  const zs = [-420, -300, -210, -140, -90, -56, -30, -14, 0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120, 130, 146, 166, 200, 250, 330, 440, 560];
  sea(k, { shore: zs.map((z) => [coast(z), z]), out: [-1, 0], y: S + 0.03, slope: 0.075, calm: 1 });
  for (let z = 2; z < 130; z += 6) {
    // Nasser Saum über der Wasserlinie
    const x = coast(z);
    k.floor(x + 1.2, S + 0.012, z, 5.4, 'damp', 90 + (z % 11) - 5, '#8a7656');
  }
  kueste(k, coast, 0, -1); kueste(k, coast, 130, 1);
  // Longtail-Boote: das erste liegt genau unter der Kante K-LONGTAIL
  longtail(k, at(30, -1.925, 65.2, 0), { len: 16.2, tint: '#a5713f', band: '#d9432e', motor: false });
  longtail(k, at(19.6, -1.86, 31, 200), { len: 11, tint: '#8c6a46', band: TEAL, canopy: '#e6dcc4' });
  longtail(k, at(25.4, -1.95, 22, 172), { len: 10.5, tint: '#7f8f86', band: GELB, canopy: '#3f7fa0' });
  longtail(k, at(16.4, -1.84, 14.4, 190), { len: 11.5, tint: '#9a5f3a', band: '#e06a8a', canopy: '#d9d0b8' });
  longtail(k, at(27.4, -1.92, 104, 16), { len: 11, tint: '#a5713f', band: BLAU, canopy: '#c9502f' });
  longtail(k, at(20.8, -1.84, 111, 352), { len: 10.4, tint: '#8c6a46', band: GRUEN, canopy: '#efe6d2' });
  longtail(k, at(-8, -1.8, 30, 214), { len: 11.5, tint: '#9a6a42', band: ROT, canopy: '#e6dcc4' });
  longtail(k, at(-6, -1.8, 78, 170), { len: 11, tint: '#7f8f86', band: GELB, canopy: '#3f8f8a' });
  longtail(k, at(-52, -1.8, 122, 196), { len: 11, tint: '#a5713f', band: BLAU, canopy: '#e6dcc4' });
  for (const [x, z] of [[30.6, 56.0], [27.6, 26.6], [29.6, 98.4]] as const) {
    ropeCoil(k, x + 1, S, z, 0.3);
    k.wire([x, -1.2, z + 1], [x + 5.4, S + 0.04, z - 1.4], 0.3, 0.011, '#d8c9a0');
  }
  for (const [x, z, t] of [[34.2, 60, ROT], [33.4, 76, GELB], [23.4, 70, '#e8862e'], [9, 26, ROT], [6, 108, GELB]] as const) buoy(k, x, x < 27 ? S + 0.04 : S, z, 0.32, t);
  for (const [x, z, s, q] of [[33.6, 30, 0.8, 1], [34.6, 55, 0.6, 2], [32.8, 121, 0.9, 3], [35, 101, 0.5, 4]] as const) boulder(k, x, S, z, s, q);
  for (const [x, z, h] of [[37, 53.4, 10], [38.6, 77.4, 12], [36.8, 20, 11], [38.4, 4, 13], [37.2, 117.6, 12], [40.4, 127, 10]] as const) coconut(k, x, S + 0.2, z, h, x * 3 + z, 270, 0.3);
  for (const [x, z] of [[39.6, 31], [41, 57], [39.8, 73.6], [41.2, 100.6], [40, 112]] as const) clump(k, x, S + 1 + (x - 40) * 0.25, z, 1, x * z, 'broad');
  // Fähre am Steg im Norden, eine zweite draußen
  ferry(k, at(-190, S, 176, 118), { len: 44, hull: '#b5402f' });
}

// --- Nachtmarkt ----------------------------------------------------------------------------------------------------------------------------------

function markt(k: Kit, built: BuiltLevel): void {
  // Boden: Pflaster in der Gasse, Querbänder, Vorplätze der Buden
  panel(k, 'paver', 75.1, 13.8, 91.9, 40.2, 0, '#ffffff', { rim: '#d9cdb4', rimMat: 'paras', rimW: 0.32 });
  for (const z of [17.4, 21.8, 26.2, 30.6, 35]) panel(k, 'cobble', 75.42, z - 0.28, 91.58, z + 0.28, 0, '#e0d4c0', { lift: 0.007 });
  for (const [x0, z0, x1, z1, m, t] of [[62, 34, 75, 39.8, 'paras', '#e8d8bc'], [92, 32, 106, 39.8, 'paras', '#e8d8bc'], [62, 14.4, 75, 20, 'cobble', '#ffffff'], [92, 14.4, 106, 18, 'cobble', '#ffffff']] as const) panel(k, m, x0, z0, x1, z1, 0, t, { rim: '#cfc2a8', rimMat: 'paras', rimW: 0.24 });
  stains(k, 76, 14, 91, 40, 0.004, 18, 71, ['oil', 'litter', 'skid', 'crack', 'litter']);
  for (const [id, end] of [['K-M1', true], ['K-M2', false]] as const) leadTo(k, built, id, { mat: 'concRaw', tint: ROT, width: [2.4, 1.3], line: CREME, lengthM: 6 }, end);

  // Budenreihe West: Läden zur Gasse (Ostwand x 75) und zum Platz (Südwand z 34)
  const we = new Frame([75, 0, 34], EAST), ws = new Frame([62, 0, 34], SOUTH), ow = new Frame([92, 0, 18], WEST), os = new Frame([92, 0, 32], SOUTH);
  const pier = (f: Frame, a0: number, a1: number, t: Tint): void => paintedWall(k, f.at(a0, 0), a1 - a0, 3, t, { plinth: scale(t, 0.6) });
  const top = (f: Frame, a0: number, a1: number, t: Tint): void => k.quad('stucco', [f.p(a0, 2.55, 0), f.p(a1, 2.55, 0), f.p(a1, 3, 0), f.p(a0, 3, 0)], t, [a0, 2.55]);
  const zeile = (f: Frame, w: number, shops: readonly (readonly ['warung' | 'kopi' | 'buah' | 'kram', Tint, string, 'cloth' | 'corr' | 'corrRust', Tint])[], seed: number): void => {
    const s = w / shops.length;
    shops.forEach(([kind, t, sign, mat, rt], i) => {
      const a = i * s;
      pier(f, a, a + 0.45, t);
      pier(f, a + s - 0.35, a + s, t);
      top(f, a + 0.45, a + s - 0.35, t);
      shopfront(k, f.at(a + 0.45, 0), s - 0.8, 2.55, { kind, tint: t, seed: seed + i, roof: { out: 1.65, mat, y0: 2.7, y1: 2.26, tint: rt } });
      placeSign(k, 'phangan', f, a + s / 2, 2.34, Math.min(s * 0.62, 0.62 * placeAspect('phangan', sign)), sign, { d: 1.68, thick: 0.05 });
      // Bougainvillea fällt zwischen den Läden vom Dach auf die Pfeiler
      bougainvillea(k, f.p(Math.max(0.1, a - 0.55), 2.58, 0.2), f.p(Math.min(w - 0.1, a + 0.8), 2.58, 0.2), 0.62, seed * 7 + i);
      // Ein großer Busch liegt auf dem Vordach auf und quillt über dessen Ecke, abwechselnd links und rechts vom Schild
      { const m = (seed + i) % 2 ? a + s * 0.86 : a + s * 0.14, u0 = Math.max(0.2, m - 0.75), u1 = Math.min(w - 0.2, m + 0.75); bougainvillea(k, f.p(u0, 2.62, 1.05), f.p(u1, 2.62, 1.05), 0.85, seed * 13 + i); bougainvillea(k, f.p(u0 + 0.2, 2.5, 1.45), f.p(u1 - 0.1, 2.5, 1.45), 0.62, seed * 17 + i); }
      lampion(k, f.p(a + s * 0.24, 1.96, 1.35), 0.17, BUNT[(seed + i) % 6]!, 2);
      lampion(k, f.p(a + s * 0.76, 1.92, 1.35), 0.17, BUNT[(seed + i + 3) % 6]!, 2);
    });
  };
  zeile(we, 14, [['warung', ROT, 'ahan', 'cloth', ROT], ['buah', GRUEN, 'phonlamai', 'cloth', GRUEN], ['kopi', '#8a5a3a', 'kafae', 'corr', '#8fb0a8']], 21);
  zeile(ow, 14, [['kram', BLAU, 'nam', 'corr', '#d8d0bc'], ['warung', GELB, 'khao', 'cloth', '#d9642e'], ['kram', ROSA, 'nuat', 'cloth', LILA]], 31);
  zeile(ws, 13, [['kopi', TEAL, 'kafae', 'cloth', TEAL], ['warung', '#c96a3a', 'pla', 'corrRust', '#ffffff']], 41);
  zeile(os, 14, [['buah', GELB, 'phonlamai', 'cloth', GELB], ['kram', LILA, 'nam', 'corr', '#c9b7a0']], 51);
  // Rückwände nach Norden und Osten: bemalt
  const wn = new Frame([75, 0, 20], NORTH), on = new Frame([106, 0, 18], NORTH), oe = new Frame([106, 0, 32], EAST);
  paintedWall(k, wn, 13, 3, CREME, { plinth: TEAL });
  mural(k, 'phangan', wn, 6.5, 0.2, 6.6, 'krake');
  paintedWall(k, on, 14, 3, '#dcb98a', { plinth: ROT });
  mural(k, 'phangan', on, 7, 0.25, 6.4, 'bucht');
  paintedWall(k, oe, 14, 3, '#9fc2b4', { plinth: '#4f7f74' });
  mural(k, 'phangan', oe, 7, 0.2, 6.6, 'krake', { tint: '#ffe0c8' });
  wallAc(k, wn, 1.4, 2.1);
  wallAc(k, on, 12.4, 2.1);
  downspout(k, wn, 12.7, 0, 2.9);
  for (const [f, a, n] of [[wn, 11.4, 'plakat1'], [on, 1.4, 'plakat2']] as const) mural(k, 'phangan', f, a, 0.7, 1.0, n);

  // Stände: nördlich und südlich der festen Buden, zwischen den Spuren
  const st = (x: number, z: number, y: number, o: Partial<StallSpec> & { goods: StallSpec['goods'] }, i: number): void => nightStall(k, at(x, 0, z, y), { w: 3, d: 2, seed: i, tarp: PLANEN[i % 8]!, ...o });
  st(64, 39.4, 0, { goods: 'hemden', w: 3.2 }, 2);
  st(70.6, 39.4, 0, { goods: 'lampen', w: 3.4 }, 4);
  st(97.6, 39.4, 0, { goods: 'obst', w: 3.6 }, 0);
  st(102.6, 39.4, 0, { goods: 'hemden', w: 3.6 }, 7);
  st(64.2, 14.7, 180, { goods: 'suppe', w: 3.2, sign: 'ahan' }, 5);
  st(69.4, 14.7, 180, { goods: 'saft', w: 3 }, 6);
  st(98.4, 14.7, 180, { goods: 'lampen', w: 3 }, 1);
  // Foodcourt auf dem Platz: Ring aus Ständen um Tische unter Lichterketten
  panel(k, 'paras', 55.4, 47.2, 76.6, 82.4, 0, '#dccaa8', { rim: '#8a7a68', rimMat: 'cobble', rimW: 0.4 });
  st(61, 50.6, 0, { goods: 'grill', sign: 'pla', w: 3.2 }, 3);
  st(64.6, 50.4, 0, { goods: 'obst', sign: 'phonlamai', w: 3.8 }, 0);
  st(68.4, 53.4, 0, { goods: 'suppe', sign: 'khao', w: 3.6 }, 4);
  st(59, 57, 90, { goods: 'saft', sign: 'nam' }, 7);
  st(59, 62.4, 90, { goods: 'hemden', w: 3.4 }, 1);
  st(59, 68.2, 90, { goods: 'lampen', w: 3.4 }, 2);
  st(59.2, 74, 90, { goods: 'grill', sign: 'ahan' }, 6);
  st(63.6, 80, 180, { goods: 'hemden', w: 3.8 }, 5);
  st(69.4, 79.8, 180, { goods: 'obst', w: 3.6 }, 3);
  for (const [x, z] of [[63.6, 56.6], [67.8, 57.4], [72.2, 56.2], [64.2, 61.6], [68.6, 62.4], [73, 61.4], [63.4, 67.2], [73.2, 72.4], [64.4, 72.6], [68.8, 73.4]] as const) table(k, x, 0, z, (x * 37 + z * 11) % 180, Math.round(x + z));
  // Mitte: Palmeninsel mit Lampions
  bed(k, 66.4, 65, 71.4, 70, 0, 0.42, 'paras', 'grass');
  for (const [x, z, h] of [[67.6, 66.2, 11], [70.2, 68.8, 13], [70, 66, 9.5]] as const) coconut(k, x, 0.3, z, h, x * 5 + z, undefined, 0.12);
  for (const [x, z] of [[67.2, 68.8], [68.8, 67.2], [68.6, 69.3]] as const) fernBush(k, x, 0.34, z, 0.9, x + z);
  const M: P3[] = [[54.8, 6, 47], [74.4, 6, 48.4], [74.5, 6, 64], [76, 6, 82], [56, 6, 81.8], [55.8, 6, 65]];
  for (const m of M) k.tube('bambooPole', [[m[0], 0, m[2]], m], 0.075, 7, '#cfae6e');
  const mid: P3 = [68.9, 8.2, 67.5];
  M.forEach((m, i) => {
    lightChain(k, m, mid, 0.9, { every: 6, power: 2 });
    lightChain(k, m, M[(i + 1) % 6]!, 0.7, { every: 7, power: 2 });
    lampion(k, [m[0], 5.0, m[2] + 0.5], 0.3, BUNT[i]!, 2.6);
  });
  for (const [x, z, s] of [[73.6, 77.2, 1], [61.6, 77.4, 2], [73, 53.4, 3]] as const) foodCart(k, at(x, 0, z, s * 70), [GELB, ROT, TEAL][s - 1]!, s, [PLANEN[s]![0], CREME]);
  aBoard(k, 'phangan', 73.6, 0, 58.8, 96, 'tafel2');
  aBoard(k, 'phangan', 61.4, 0, 59.8, 80, 'tafel1');

  // Hoch über der Gasse: Lichterketten im Zickzack mit Lampions, tiefster Punkt über 5,2 m
  const W = [16, 20.4, 24.6, 30.4, 34.6, 38.6].map((z): P3 => [74.4, 6.6, z]), E = [14.4, 18.4, 22.6, 31.6, 36, 39.4].map((z): P3 => [92.6, 6.6, z]);
  W.forEach((a, i) => {
    const y0 = a[2] > 20 && a[2] < 34 ? 3 : 0, b = E[i]!, y1 = b[2] > 18 && b[2] < 32 ? 3 : 0;
    k.tube('bambooPole', [[a[0], y0, a[2]], a], 0.06, 7, '#cfae6e');
    k.tube('bambooPole', [[b[0], y1, b[2]], b], 0.06, 7, '#cfae6e');
    lightChain(k, a, b, 0.5, { every: 5, power: 1.1, gap: 0.62 });
    if (i < 5) lightChain(k, b, W[i + 1]!, 0.5, { every: 6, power: 0.9, gap: 0.8 });
    for (const [q, r] of [[0.22, 0.24], [0.4, 0.2], [0.62, 0.22], [0.8, 0.25]] as const) lampion(k, [a[0] + (b[0] - a[0]) * q, 6.6 - 2 * q * (1 - q) - 0.42, a[2] + (b[2] - a[2]) * q], r, BUNT[(i + Math.round(q * 10)) % 6]!, 2.2);
  });
  bambooArch(k, 'phangan', [75.2, 39.2], [91.8, 39.2], 0, 5.35, 'talat', 6.4);
  // Birnen dicht unter der Grindkante K-LICHT
  for (let x = 73.4; x < 94; x += 0.5) k.tube('glow', [[x, 3.46, 27], [x, 3.4, 27], [x, 3.33, 27]], [0.014, 0.04, 0.012], 6, scale(BUNT[Math.round(x * 2) % 6]!, 1.7), { cap: false, shadow: false });
  for (let x = 75; x < 94; x += 3) k.lamp([x, 3.3, 27], '#ffc67a', 1);
  // Dächer der Buden
  const y = 3.005;
  waterTank(k, 64, y, 21.6, 0.7, 1.1, 1);
  acUnit(k, 72.6, y, 32.6, 0.8);
  dish(k, 67.4, y, 21.2, 0.6, 210);
  laundry(k, [64.4, y + 1.8, 33], [71.4, y + 1.8, 33.2], 5);
  for (const x of [64.4, 71.4]) k.tube('bambooPole', [[x, y, x < 66 ? 33 : 33.2], [x, y + 1.9, x < 66 ? 33 : 33.2]], 0.035, 6, '#cfae6e');
  acUnit(k, 104, y, 19.4, 0.8, 90);
  waterTank(k, 104.2, y, 30.4, 0.7, 1.1, 0.9);
  ventPipe(k, 95.4, y, 19.2, 0.8, 0.08);
  dish(k, 99.6, y, 19.4, 0.6, 160);
  for (const [x, z, w, d, t] of [[68, 24, 5, 2.6, '#9a7a62'], [99, 29.6, 6, 2.2, '#7f9a94'], [97, 22, 4, 3, '#a59a88']] as const) patch(k, x, y, z, w, d, x % 7, t);
  stains(k, 63.5, 21, 73.5, 33, y, 6, 72, ['crack', 'oil', 'skid']);
  stains(k, 93.5, 19, 104.5, 31, y, 6, 73, ['crack', 'oil', 'skid']);
  for (const [x, z] of [[62.6, 33.4], [74.4, 33.4], [92.6, 31.4], [105.4, 23]] as const) {
    pot(k, x, y, z, 0.24);
    clump(k, x, y + 0.36, z, 0.8, x + z, 'bougain');
  }
}

// --- Hafenplatz, Kai, Bühne, Lagerhalle ------------------------------------------------------------------------------------------------------------

function platz(k: Kit, built: BuiltLevel): void {
  // Spuren: Betonbahnen mit Pflasterkanten; großes Wandbild auf dem Boden vor dem Start
  const spur = (x0: number, z0: number, x1: number, z1: number, m: 'paver' | 'paras' | 'asphalt' | 'cobble' = 'paver', t: Tint = '#ffffff'): void => panel(k, m, x0, z0, x1, z1, 0, t, { rim: '#d9cdb4', rimMat: 'paras', rimW: 0.3 });
  spur(48.6, 14, 55, 86.6, 'paver');
  spur(48, 86.9, 76.8, 91.4, 'asphalt');
  spur(77.1, 86.9, 95.6, 91.5, 'paras', '#efdfc2');
  spur(95.9, 86.9, 101.6, 91.4, 'asphalt');
  // Startfeld: Karostreifen quer zur Fahrtrichtung
  for (let i = 0; i < 12; i++) for (const j of [0, 1]) if ((i + j) % 2) panel(k, 'concRaw', 83 + i * 0.5, 88.1 + j * 0.5, 83.5 + i * 0.5, 88.6 + j * 0.5, 0, '#3a3733', { lift: 0.009 });
  for (const z of [88.0, 89.12]) panel(k, 'concRaw', 82.8, z - 0.05, 89.2, z + 0.05, 0, ROT, { lift: 0.009 });
  spur(57, 40.3, 100.8, 44.2, 'asphalt');
  spur(54.6, 9.6, 98, 14, 'asphalt');
  spur(77.6, 91.8, 90.4, 119.6, 'paras', '#e8d8bc');
  spur(77.4, 44.4, 90.2, 56.4, 'cobble');
  waveBand(k, 'concRaw', 78.4, 89.4, 50.6, 0.4, 5, 0.42, 0, GELB);
  placeQuad(k, 'phangan', 'krake', [[77.6, 0.012, 84.4], [96, 0.012, 84.4], [96, 0.012, 76.8], [77.6, 0.012, 76.8]], { cut: true, tint: '#f2e2cc' });
  waveBand(k, 'concRaw', 78, 97, 85.4, 0.35, 5, 0.42, 0, TEAL);
  waveBand(k, 'concRaw', 78, 97, 75.6, 0.35, 5, 0.42, 0, ROT);
  for (const [id, t, end] of [['K-H1', GELB, false], ['K-F1', TEAL, true], ['K-U1', ROT, false], ['K-U2', ROT, false], ['K-AUF', GELB, false]] as const) leadTo(k, built, id, { mat: 'concRaw', tint: t, width: [2.6, 1.3], line: CREME, lengthM: id === 'K-U2' ? 7 : 6 }, end);
  stains(k, 46, 15, 57, 86, 0.004, 18, 81, ['skid', 'crack', 'oil', 'skid', 'litter']);
  stains(k, 56, 86.8, 100, 91, 0.004, 12, 82, ['skid', 'crack', 'oil', 'skid']);
  stains(k, 77, 46, 97, 120, 0.004, 22, 83, ['skid', 'crack', 'oil', 'skid', 'litter']);
  for (const [x, z, w, d, t] of [[70, 9, 6, 2.6, '#8b8576'], [62, 42.4, 5, 2.6, '#8f897a'], [94, 88.6, 5, 3, '#8b8576'], [66, 88.4, 6, 2.6, '#3a3733'], [96, 50, 5, 4, '#9a917f'], [94, 100, 6, 4, '#a59a88'], [58, 97, 8, 5, '#9a917f'], [50, 112, 7, 5, '#a59a88'], [114, 104, 7, 5, '#8f897a']] as const) patch(k, x, 0.004, z, w, d, (x % 5) - 2, t);

  // Kai: Kante mit Pollern, Kisten, Roller; Schatten der Palmen
  for (const [z0, z1] of [[1, 35], [51, 79], [97, 129]] as const) {
    panel(k, 'paras', 44.05, z0, 45, z1, 0, '#e8dcc2');
    for (let z = z0 + 2; z < z1; z += 5.5) k.tube('steel', [[44.6, 0, z], [44.6, 0.32, z], [44.6, 0.36, z], [44.6, 0.44, z]], [0.13, 0.11, 0.2, 0.17], 10, '#3d4a4c');
  }
  for (const [x, z, h] of [[47.2, 22, 12], [46.8, 57.4, 13], [47, 72.6, 11], [46.4, 4.6, 12], [47.4, 109.4, 11.5], [46.6, 122.6, 13]] as const) {
    coconut(k, x, 0, z, h, x * 7 + z, 262, 0.2);
    disc(k, 'grass', x, 0, z, 1.1, '#ffffff', 0.03, 14, 0.08);
  }
  for (let i = 0; i < 7; i++) scooter(k, 47, 0, 26 + i * 1.05, 96 + (i % 3) * 3, [ROT, '#e8e2d0', BLAU, GELB, '#2b2a28', '#8fb7a8', ROSA][i]!);
  for (let i = 0; i < 6; i++) scooter(k, 46.9, 0, 62 + i * 1.1, 92 + (i % 2) * 5, ['#e8e2d0', TEAL, '#c9502f', '#2b2a28', '#d9d2c0', LILA][i]!);
  cargo(k, 47, 0, 17.6, 8, 'kisten', 3);
  cargo(k, 47.4, 0, 53.4, 80, 'eis', 4);
  cargo(k, 47.2, 0, 76, 0, 'nuesse', 5);
  foodCart(k, at(59.9, 0, 22.4, 270), ROT, 9, [GELB, CREME]);
  foodCart(k, at(59.2, 0, 16, 280), TEAL, 8, [ROT, CREME]);
   // Budenrampe: bemalte Seiten
  for (const [z, n] of [[24, NORTH], [32, SOUTH]] as const) {
    const s = z === 24 ? -0.012 : 0.012, p: P3[] = z === 24 ? [[62, 0, z + s], [56.5, 0, z + s], [62, 3, z + s]] : [[56.5, 0, z + s], [62, 0, z + s], [62, 3, z + s]];
    k.poly('stucco', p, p.map((q): [number, number] => [q[0], q[1]]), z === 24 ? ROSA : TEAL, { normal: n });
  }

  // Rollspuren und Laub auf der Bühne
  stains(k, 83.6, 57.6, 90.2, 66.4, 0.407, 9, 83, ['skid', 'skid', 'litter']);
  // Klebekreuze zeigen, wo die Band steht
  for (const [x, z, t] of [[88.6, 60, '#e9e2cf'], [88.6, 64.2, '#d8452f'], [86.4, 62.1, '#e9e2cf']] as const) for (const [w, d] of [[0.34, 0.05], [0.05, 0.34]] as const) k.block('cloth', x, 0.408, z, w, 0.004, d, t);
  // Bühne: Rückwand im Osten, Boxentürme, Traverse, Scheinwerfer
  const b = new Frame([92, 0, 57.4], WEST);
  k.box('planks', new Frame([92.6, 0, 57], WEST), 0, 10, 0, 3.6, -0.3, 0, '#3f3a4a', 'b');
  placeSign(k, 'phangan', b, 4.6, 1.5, 7.4, 'buehne', { d: -0.58, thick: 0.06, side: '#2f2a3a' });
  for (const a of [-1.1, 10.3]) for (let i = 0; i < 3; i++) {
    const f = b.at(a - 0.55, i * 0.92, -0.6);
    k.box('dark', f, 0, 1.1, 0, 0.9, -0.8, 0, '#34302e', 'b');
    for (const [q, r] of [[0.33, 0.27], [0.78, 0.11]] as const) k.tube('dark', [f.p(0.55, q, 0.0), f.p(0.55, q, 0.03)], r, 12, '#57524c');
  }
  for (const a of [-0.2, 9.4]) for (const e of [0, 0.3]) k.tube('galv', [b.p(a + e, 0, -0.4), b.p(a + e, 5.2, -0.4)], 0.03, 6, '#c9c4b6');
  for (const y of [5.0, 5.3]) k.tube('galv', [b.p(-0.2, y, -0.4), b.p(9.7, y, -0.4)], 0.03, 6, '#c9c4b6');
  for (let i = 0; i < 24; i++) k.tube('galv', [b.p(-0.2 + i * 0.41, 5 + (i % 2) * 0.3, -0.4), b.p(0.21 + i * 0.41, 5.3 - (i % 2) * 0.3, -0.4)], 0.014, 4, '#c9c4b6');
  ([ROSA, '#5ad0c0', '#ffb35a', '#8a7aff', '#ff6a4a'] as const).forEach((t, i) => {
    const p = b.p(0.8 + i * 1.95, 4.8, -0.2);
    k.tube('dark', [p, [p[0] - 0.18, p[1] - 0.22, p[2]]], [0.1, 0.15], 9, '#2b2a28');
    k.tube('glow', [[p[0] - 0.18, p[1] - 0.22, p[2]], [p[0] - 0.19, p[1] - 0.235, p[2]]], 0.13, 9, scale(t, 2.2), { shadow: false });
    k.halo([p[0] - 0.25, p[1] - 0.28, p[2]], 0.9, t, 0.8);
    k.lamp([p[0] - 0.7, p[1] - 1.2, p[2]], t, 3);
  });
  panel(k, 'teakDeck', 83.2, 57.2, 90.8, 66.8, 0.4, '#b89a78');
  pennants(k, b.p(-0.2, 5.3, -0.4), [98, 7.4, 55], 0.4, [ROT, CREME, TEAL, GELB]);
  pennants(k, b.p(9.7, 5.3, -0.4), [98, 7.4, 75], 0.4, [ROT, CREME, TEAL, GELB]);

  // Lagerhalle: Wandbild, Tor, Laderampe, Vordach
  const lw = new Frame([98, 0, 54], WEST), ls = new Frame([98, 0, 76], SOUTH), ln = new Frame([116, 0, 54], NORTH), le = new Frame([116, 0, 76], EAST);
  mural(k, 'phangan', lw, 13.4, 3.5, 10.4, 'bucht', { d: 0.03 });
  mural(k, 'phangan', ls, 9, 3.4, 10, 'kiste1', { d: 0.03, tint: '#3f6f86' });
  for (const [f, w] of [[lw, 22], [ls, 18], [ln, 18], [le, 22]] as const) {
    k.box('coralConc', f, 0, w, 0, 0.8, 0, 0.06, '#b8ab96', 'b');
    k.box('steel', f, 0, w, 7.7, 8.04, 0, 0.1, '#4f7f86', 'b');
    for (let a = 0; a <= w; a += w / 5) k.box('steel', f, Math.max(0, a - 0.09), Math.min(w, a + 0.09), 0.8, 7.7, 0, 0.09, '#6f8f8c', 'tbu');
  }
  facade(k, lw.at(1.2, 0, 0.05), 6.4, 3.1, { wall: 'corr', tint: '#8fa8a0', depth: 0.3, bays: [{ kind: 'shutter', a0: 0.5, a1: 5.9, y0: 0.05, y1: 2.8, trim: GELB, open: 0.4 }] }, 5);
  leanTo(k, lw, 0.9, 8.2, 0.05, 1.7, 3.9, 3.35, 'corrRust', '#ffffff');
  for (const [f, a] of [[ln, 5], [ln, 13], [ls, 3.2], [ls, 14.8]] as const) {
    k.box('dark', f, a - 0.9, a + 0.9, 5.6, 6.7, 0.02, 0.07, '#565a58', '');
    for (let y = 5.75; y < 6.6; y += 0.18) k.box('steel', f, a - 0.9, a + 0.9, y, y + 0.03, 0.06, 0.11, '#8fa8a0', '');
  }
  placeSign(k, 'phangan', ln, 9, 4.4, 5.4, 'hafen', { d: 0.1, thick: 0.08 });
  mural(k, 'phangan', le, 11, 2.6, 10, 'bucht', { d: 0.03 });
  for (const [f, a] of [[lw, 9.8], [ls, 9], [ln, 2.4], [ln, 15.4]] as const) {
    k.tube('steel', [f.p(a, 5.4, 0.1), f.p(a, 5.6, 0.5), f.p(a, 5.4, 0.9)], 0.025, 5, '#3a3936');
    bulb(k, f.p(a, 5.45, 0.9), 0.2, 4);
  }
  for (const [x, z, y, q] of [[96.6, 57.2, 90, 'saecke'], [96.7, 75.2, 94, 'kisten'], [117.6, 58, 92, 'leer'], [117.8, 62, 88, 'saecke'], [118.4, 70, 90, 'kanister'], [103, 77.4, 2, 'leer'], [112, 77.6, -3, 'kisten'], [100, 52.6, 0, 'leer'], [109.4, 52.4, 4, 'eis']] as const) cargo(k, x, 0, z, y, q, Math.round(x + z));

  // Süden: Wartehalle, Fischerhof mit Booten auf Böcken, Bänke
  openShed(k, at(69, 0, 111.6, 0), 14, 6, 3.4, 'corr', '#b9c9c0', '#4f8f8a');
  panel(k, 'paras', 61.4, 107.6, 76.4, 115.6, 0, '#dccaa8', { rim: '#8a7a68', rimMat: 'cobble', rimW: 0.3 });
  for (const z of [110, 113]) for (const x of [64, 67.4, 70.8, 74.2]) {
    k.box('teak', at(x, 0, z, 0), -1.3, 1.3, 0.42, 0.48, -0.2, 0.2, '#b08a60', '');
    for (const e of [-1, 1]) k.box('steel', at(x, 0, z, 0), e * 1.1 - 0.04, e * 1.1 + 0.04, 0, 0.42, -0.18, 0.18, '#3a3936', 'b');
  }
  placeSign(k, 'phangan', at(69, 0, 108.0, 180), 0, 3.35, 3.2, 'tickets', { d: 0, thick: 0.07 });
  for (const x of [64, 69, 74]) bulb(k, [x, 3.4, 111.6], 0.3, 4);
  for (const [x, z, t] of [[65.6, 113.6, ROT], [66.2, 113.2, BLAU], [71.6, 109.4, GELB]] as const) k.block('cloth', x, 0, z, 0.5, 0.72, 0.3, t, x * 40);
  longtail(k, at(53.6, 0.72, 104.8, 24), { len: 9.4, tint: '#8f8a7c', band: ROT, motor: false });
  longboat(k, at(50.4, 0.66, 117.6, 200), { len: 6.4, tint: '#b0a894', band: TEAL, canopy: null });
  for (const [x, z] of [[52.6, 102.4], [54.6, 107.2], [49.8, 115.8], [51, 119.4]] as const) k.box('teak', at(x, 0, z, 24), -0.9, 0.9, 0, 0.62, -0.1, 0.1, '#8f7355', 'b');
  for (const [x, z, y] of [[57.4, 113.4, 40], [56.6, 116.2, 10]] as const) for (let i = 0; i < 3; i++) k.block('weave', x, i * 0.4, z, 0.86, 0.38, 0.62, '#c9a05a', y + i * 9);
  bungalow(k, at(58.4, 0, 124.6, 180), { w: 5, d: 4, raise: 0.5, roof: 'corrRust', tint: '#7fa8a0', seed: 6 });
  for (const [x, z] of [[62.6, 119], [54.6, 121.4], [47.6, 110], [48.4, 126]] as const) clump(k, x, 0, z, 1.1, x * z, x % 2 > 1 ? 'bougain' : 'broad');
  bananaPlant(k, 63, 0, 126.4, 3.4, 5);
  // Zwischen Platz und Pyramide
  bed(k, 90.6, 95.4, 96.4, 101.6, 0, 0.4, 'paras', 'grass');
  for (const [x, z, h] of [[91.8, 96.6, 12], [95, 100.4, 10.5]] as const) coconut(k, x, 0.3, z, h, x + z * 3, undefined, 0.12);
  for (const [x, z] of [[93.8, 97.6], [92.2, 100.2], [95.2, 97]] as const) clump(k, x, 0.32, z, 0.9, x * z, x < 93 ? 'bougain' : 'broad');
  for (let i = 0; i < 5; i++) scooter(k, 92 + i * 1.1, 0, 104.4, 184 + i * 2, [GELB, '#e8e2d0', TEAL, ROT, '#2b2a28'][i]!);
  patch(k, 104, 1.406, 109, 2.6, 2.4, 8, ROT);
  for (const [x, z] of [[47.6, 48.6], [74.6, 47.9], [92.4, 53.2], [91.8, 92.8], [62.4, 105]] as const) trashCan(k, x, 0, z, '#3f6a4a');
  // Strommasten entlang des Kais und hinter dem Markt
  const poles = [[46, 2.4], [60.6, 18.0], [107.8, 31], [108, 52.6], [120, 81]] as const;
  const tops = poles.map(([x, z], i) => islandPole(k, x, 0, z, 9.4, i + 11, i % 2 === 1));
  for (let i = 0; i + 1 < tops.length; i++) cableRun(k, tops[i]!, tops[i + 1]!, 8, i + 31, 6.6);
  for (const [x, z, y] of [[47.6, 45.6, 90], [57, 45.2, 180], [93.4, 84.6, 200], [76.4, 94.6, 90]] as const) streetLight(k, x, 0, z, 7.4, y, '#6f8a86');
}

// --- Laderampen und Container ---------------------------------------------------------------------------------------------------------------------------

function hof(k: Kit, built: BuiltLevel): void {
  const C: readonly Tint[] = ['#b5402f', '#2f6f9f', '#d99a2f', '#3f8a72', '#c9c2b0', '#8a4a3a', '#4f6f8a', '#d9682e'];
  const r = rng(77);
  const stack = (x: number, y: number, z: number, yaw: number, n: number, i: number, name = true): void => {
    for (let l = 0; l < n; l++) container(k, at(x + (r() - 0.5) * 0.16, y + l * 2.6, z + (r() - 0.5) * 0.16, yaw + (r() - 0.5) * 1.2), C[(i + l * 3) % 8]!, name && (i + l) % 2 === 0 ? { place: 'phangan', name: `kiste${((i + l) % 3) + 1}` } : {});
  };
  // Schlucht entlang der Spur x = 148 und im Feld westlich davon (oberes Plateau)
  stack(145.6, L2, 58.6, 90, 2, 0);
  stack(145.6, L2, 65.2, 90, 3, 1);
  stack(145.6, L2, 71.8, 90, 2, 2);
  stack(142.2, L2, 61.8, 90, 2, 3);
  stack(142.2, L2, 68.6, 90, 1, 4);
  stack(131.6, L2, 57.6, 0, 2, 5);
  stack(131.6, L2, 61, 0, 3, 6);
  stack(127.4, L2, 70.6, 0, 2, 7);
  stack(134.4, L2, 71, 0, 1, 1);
  stack(127.6, L2, 74.4, 0, 1, 2);
  stack(142.4, L2, 97.4, 0, 2, 3);
  stack(149.2, L2, 97.2, 0, 1, 4);
  // Unteres Plateau im Norden
  stack(127.4, L1, 6.6, 0, 2, 5);
  stack(134.2, L1, 6.4, 0, 3, 6);
  stack(141, L1, 6.8, 0, 1, 7);
  stack(147.8, L1, 6.5, 0, 2, 0);
  stack(154.6, L1, 6.6, 0, 1, 1);
  stack(130, L1, 22.4, 0, 2, 2);
  stack(130.4, L1, 26, 0, 1, 3);
  // Paletten, Säcke, Kanister, Stapler
  for (const [x, y, z, q, a] of [[125, L2, 55, 'saecke', 4], [139.2, L2, 73.6, 'leer', 80], [125, L2, 65, 'kisten', 92], [136.2, L2, 66.6, 'kanister', 10], [134.6, L2, 95.4, 'nuesse', 0], [136.8, L2, 97.4, 'saecke', 88], [124.4, L1, 20, 'leer', 5], [136, L1, 25, 'kisten', -6], [136.4, L1, 21.6, 'eis', 90], [108.4, L1, 48.4, 'saecke', 0], [112, L1, 48.6, 'kisten', 4], [120.4, L1, 36, 'leer', 90], [108, L1, 35.4, 'kanister', 0], [119, 0, 28, 'leer', 0], [112.6, 0, 26, 'saecke', 45], [110, 0, 6, 'kisten', 0], [118.6, 0, 6.4, 'nuesse', 88], [127, 0, 84, 'leer', 3], [129.8, 0, 102.6, 'kisten', 90]] as const) cargo(k, x, y, z, a, q, Math.round(x + z));
  forklift(k, at(137.6, L2, 61.6, 210));
  forklift(k, at(113.4, 0, 30.6, 300), '#d9682e');
  pallet(k, 112, 0, 32.4, 30);
  for (const [x, y, z] of [[126.4, L2, 78.6], [140, L2, 53.4], [123.4, L1, 28.4], [121, 0, 101.6]] as const) for (let i = 0; i < 4; i++) k.tube('paint', [[x + (i % 2) * 0.62, y, z + Math.floor(i / 2) * 0.62], [x + (i % 2) * 0.62, y + 0.88, z + Math.floor(i / 2) * 0.62]], 0.29, 12, [BLAU, ROT, BLAU, GELB][i]!);
  // Rampenkanten: Reifen, gelb-schwarze Kante, Warntafeln
  const kante = (f: Frame, w: number, h: number, spur: readonly [number, number] = [-9, -9]): void => {
    for (let a = 0; a < w - 0.05; a += 0.5) k.box('paint', f, a, Math.min(w, a + 0.5), h - 0.16, h - 0.004, 0, 0.012, Math.round(a / 0.5) % 2 ? '#2b2a28' : '#e2ab2a', 'tbu');
    for (let a = 1.2; a < w; a += 2.6) if (a < spur[0] - 0.4 || a > spur[1] + 0.4) tyre(k, f.p(a, h - 0.62, 0.075), f.n, 0.34, true);
  };
  kante(new Frame([106, 0, 34], WEST), 11, L1, [6, 10]);
  kante(new Frame([106, 0, 50], SOUTH), 16, L1);
  kante(new Frame([122, L1, 34], WEST), 11, L1, [6, 10]);
  kante(new Frame([122, 0, 50], WEST), 30, L2);
  kante(new Frame([122, 0, 0], WEST), 14, L1, [10, 14]);
  kante(new Frame([132, 0, 80], WEST), 20, L2, [6, 10]);
  kante(new Frame([122, 0, 80], SOUTH), 10, L2);
  kante(new Frame([132, 0, 100], SOUTH), 32, L2);
  kante(new Frame([151, L1, 30], NORTH), 29, L1, [1, 5]);
  mural(k, 'phangan', new Frame([106, 0, 34], WEST), 2.9, 0.14, 3.6, 'tharuea', { d: 0.016 });
  for (const [f, a] of [[new Frame([122, 0, 50], WEST), 24], [new Frame([132, 0, 100], SOUTH), 4]] as const) mural(k, 'phangan', f, a, 0.5, 5.4, 'warnung', { d: 0.03 });
  // Bodenmarkierungen und Beläge
  panel(k, 'asphalt', 106.2, 39.6, 121.8, 44.4, L1);
  panel(k, 'asphalt', 122.2, 39.6, 151, 44.4, L2);
  panel(k, 'asphalt', 145.4, 44.4, 151, 79.6, L2);
  panel(k, 'asphalt', 133, 85.4, 151, 90.6, L2);
  panel(k, 'asphalt', 122.4, 9.4, 151, 14.6, L1);
  for (const [x0, z0, x1, z1, y] of [[106.4, 44.3, 121.6, 44.42, L1], [122.4, 44.3, 145.4, 44.42, L2], [145.3, 44.4, 145.42, 79.4, L2], [150.9, 40, 151.02, 79.4, L2], [122.6, 14.5, 145, 14.62, L1], [133.4, 85.3, 151, 85.42, L2]] as const) k.quad('paint', [[x0, y + 0.009, z1], [x1, y + 0.009, z1], [x1, y + 0.009, z0], [x0, y + 0.009, z0]], '#e2b23a', [0, 0], { shadow: false });
  leadTo(k, built, 'K-C1', { mat: 'concRaw', tint: GELB, width: [2.6, 1.3], line: CREME, lengthM: 7 });
  stains(k, 124, 36, 150, 78, L2, 20, 91, ['oil', 'skid', 'crack', 'oil', 'skid']);
  stains(k, 134, 82, 155, 98, L2, 9, 92, ['oil', 'skid', 'crack']);
  stains(k, 124, 2, 155, 28, L1, 14, 93, ['oil', 'skid', 'crack', 'skid']);
  stains(k, 108, 36, 120, 48, L1, 7, 94, ['oil', 'skid', 'crack']);
  stains(k, 108, 2, 121, 100, 0, 18, 95, ['oil', 'skid', 'crack', 'litter']);
  for (const [x, y, z, w, d, t] of [[128, L2, 48, 7, 4, '#a59a88'], [139, L2, 78, 6, 3, '#8f897a'], [114, 0, 22, 8, 5, '#8b8576'], [118, 0, 66, 4, 9, '#9a917f'], [128, 0, 96, 6, 7, '#8f897a'], [142, L1, 22, 6, 5, '#9a917f']] as const) patch(k, x, y + 0.002, z, w, d, x % 5, t);
  // Lichtmasten
  for (const [x, y, z, a] of [[124, L2, 52.6, 90], [139.4, L2, 77.4, 180], [153.4, L2, 82.6, 270], [138.8, L1, 17.6, 0], [121, 0, 82, 200]] as const) {
    streetLight(k, x, y, z, 8, a, '#6f8a86');
  }
  pennants(k, [122.6, 7.8, 57], [116, 7.6, 57], 0.3, [ROT, CREME, TEAL]);
}

// --- Fährhaus -------------------------------------------------------------------------------------------------------------------------------------------------

function faehrhaus(k: Kit): void {
  const T: Tint = '#eadfc6', H = 7.4, wood: Tint = '#2f7f86';
  const n = new Frame([156, 0, 106], NORTH), s = new Frame([124, 0, 126], SOUTH), w = new Frame([124, 0, 106], WEST), e = new Frame([156, 0, 126], EAST);
  const plinth = { h: 0.8, mat: 'tileWall' as const, tint: '#2f7f86' as Tint }, bands = [{ y: 3.6, h: 0.26, out: 0.3, tint: TEAL as Tint, mat: 'stucco' as const }, { y: H - 0.3, h: 0.3, out: 0.3, tint: TEAL as Tint, mat: 'stucco' as const }];
  const bays = (len: number, shop: boolean): Parameters<typeof facade>[4]['bays'] => {
    const m = Math.floor((len - 1) / 3.8), g = (len - m * 3.8) / 2;
    return Array.from({ length: m }, (_, i) => {
      const a = g + i * 3.8 + 0.5;
      return [shop && i % 2 === 0 ? { kind: 'shop' as const, a0: a, a1: a + 2.8, y0: 0.1, y1: 2.9, trim: wood, mullions: 3 } : { kind: 'window' as const, a0: a + 0.4, a1: a + 2.4, y0: 1, y1: 2.8, trim: wood }, { kind: 'window' as const, a0: a + 0.2, a1: a + 2.6, y0: 4.5, y1: 6.4, trim: wood, sill: true }];
    }).flat();
  };
  for (const [f, l, q] of [[n, 32, true], [s, 32, false], [w, 20, true], [e, 20, false]] as const) {
    facade(k, f, l, H, { wall: 'stucco', tint: T, depth: 0.4, plinth, bands, bays: bays(l, q) }, Math.round(l));
    k.quad('stucco', [f.p(0, H, 0), f.p(l, H, 0), f.p(l, 9, 0), f.p(0, 9, 0)], T);
  }
  placeSign(k, 'phangan', n, 16, 7.45, 7.4, 'tharuea', { d: 0.3, thick: 0.1 });
  placeSign(k, 'phangan', w, 10, 7.45, 6.6, 'tharuea', { d: 0.3, thick: 0.1 });
  placeSign(k, 'phangan', w, 4.6, 3.0, 2.2, 'tickets', { d: 1.86, thick: 0.06 });
  // Vordächer auf Stützen
  for (const [f, l] of [[n, 32], [w, 20]] as const) {
    leanTo(k, f, 0.4, l - 0.4, 0.05, 2.0, 3.55, 3.0, 'roofTile', '#c98a6a');
    for (let a = 1; a < l; a += 3.7) {
      k.tube('teak', [f.p(a, 0, 1.85), f.p(a, 3.0, 1.85)], 0.07, 8, wood);
      if (Math.round(a / 3.7) % 2 === 0) lampion(k, f.p(a + 1.8, 2.5, 1.2), 0.22, '#ffc27a', 3);
    }
  }
  roof(k, at(140, 0, 116, 0), -16, 16, -10, 10, { mat: 'roofTile', y: 9.01, rise: 4, over: 1.3, ridge: 0.5, tint: '#cf9a80' });
  for (const [x, z] of [[122.4, 109], [122.4, 118], [122.3, 123.4]] as const) {
    pot(k, x, 0, z, 0.34, TEAL);
    fernBush(k, x, 0.5, z, 0.9, z);
  }
  for (let i = 0; i < 4; i++) scooter(k, 128 + i * 1.1, 0, 102.9, 2 + i * 3, ['#e8e2d0', ROSA, BLAU, GELB][i]!);
  for (const [x, z] of [[119, 109], [119.4, 113], [118.8, 117]] as const) {
    k.box('teak', at(x, 0, z, 270), -1.2, 1.2, 0.42, 0.48, -0.2, 0.2, '#b08a60', '');
    for (const q of [-1, 1]) k.box('coralConc', at(x, 0, z, 270), q - 0.08, q + 0.08, 0, 0.42, -0.2, 0.2, '#cfc3ae', 'b');
  }
  panel(k, 'paras', 116.6, 104.4, 123.8, 121, 0, '#dccaa8', { rim: '#8a7a68', rimMat: 'cobble', rimW: 0.3 });
  coconut(k, 117.6, 0, 104.0, 12, 33, 200, 0.14);
}

// --- Rampen --------------------------------------------------------------------------------------------------------------------------------------------------------

const Q_NORD: Quarter = { facing: 'south', foot: 6.5, r: 3, y: 0 }, Q_SUED: Quarter = { facing: 'north', foot: 123, r: 3.5, y: 0 }, Q_OST: Quarter = { facing: 'west', foot: 157, r: 3, y: L2 }, Q_OSTN: Quarter = { facing: 'west', foot: 157, r: 3, y: L1 };

function rampen(k: Kit, built: BuiltLevel): void {
  bankWear(k, built, 2);
  rampWear(k, { facing: 'west', foot: 103.5, r: 2.5, y: 0 }, 82.3, 93.7, 5, 0.7);
  rampWear(k, { facing: 'east', foot: 110.5, r: 2.5, y: 0 }, 82.3, 93.7, 6, 0.7);
  rampMural(k, 'phangan', { facing: 'west', foot: 103.5, r: 2.5, y: 0 }, 88, 5.6, 'warnung', 0.72);
  rampWear(k, Q_NORD, 60.5, 103.5, 1, 0.5, [83, 11]);
  rampMural(k, 'phangan', Q_NORD, 83, 11, 'krake', 0.06);
  rampMural(k, 'phangan', Q_NORD, 68.5, 6.4, 'warnung', 0.45); rampMural(k, 'phangan', Q_NORD, 92.7, 7.4, 'bucht', 0.1);
  rampWear(k, Q_SUED, 66.5, 117.5, 2, 0.35, [84, 12.6]);
  rampMural(k, 'phangan', Q_SUED, 84, 12.6, 'bucht', 0.06);
  rampWear(k, Q_OST, 31.5, 95.5, 3, 0.8, [46, 10.6]);
  rampMural(k, 'phangan', Q_OST, 46, 10.6, 'krake', 0.08);
  rampWear(k, Q_OSTN, 14.5, 23.5, 4, 0.8);
  // Rückseiten nach außen
  for (const [f, w, h, n, t, y] of [[wallFrame('north', 60, 0.5, 104, 0.5, 0), 44, 3, 'bucht', TEAL, 0], [wallFrame('south', 66, 129.5, 118, 129.5, 0), 52, 3.5, 'krake', CREME, 0], [wallFrame('east', 163, 31, 163, 96, L2), 65, 3, 'bucht', '#dcb98a', L2]] as const) {
    k.quad('stucco', [f.p(0, 0, 0.01), f.p(w, 0, 0.01), f.p(w, h, 0.01), f.p(0, h, 0.01)], t);
    mural(k, 'phangan', f, w / 2, 0.1, h * 2.2, n, { d: 0.03 });
    void y;
  }
}

// --- Stadt, Hügel, Inseln ---------------------------------------------------------------------------------------------------------------------------------------------

function umland(k: Kit): void {
  const g = (x0: number, z0: number, x1: number, z1: number, y: number, m: 'grass' | 'asphalt' | 'concFloor' = 'grass'): void => k.quad(m, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], '#ffffff', [x0, z0], { shadow: false });
  g(164, 0, 480, 130, -0.05);
  g(44, -9, 170, 0, -0.02, 'asphalt');
  g(164, -9, 172, 139, -0.02, 'asphalt');
  g(60, 130, 172, 139, -0.02, 'asphalt');
  // Ladenhäuser: Erdgeschoss offen, darüber Fenster, Schild und Vordach
  const farben: readonly Tint[] = ['#e6cfa0', '#9fc2b8', '#e0a890', '#ece0c8', '#c9b7d0', '#d9b86a', '#b9cfa8', '#e0c0b0'];
  const schilder = ['kafae', 'ahan', 'nuat', 'nam', 'pla', 'khao', 'phonlamai'] as const;
  const haus = (f: Frame, w: number, d: number, st: number, i: number, detail = true): void => {
    if (k.zu(...((c) => [c[0], c[2]] as const)(f.p(0, 0, -d / 2)), 5, 8)) return;
    const h = 3.6 + st * 3.1, t = farben[i % 8]!, trim = ([TEAL, '#8a5f3c', BLAU, ROT] as const)[i % 4]!, m = Math.max(1, Math.round((w - 0.8) / 2.6));
    const up = Array.from({ length: st }, (_, l) => Array.from({ length: m }, (_u, q) => ({ kind: 'window' as const, a0: 0.4 + ((q + 0.5) * (w - 0.8)) / m - 0.7, a1: 0.4 + ((q + 0.5) * (w - 0.8)) / m + 0.7, y0: 4.5 + l * 3.1, y1: 6.1 + l * 3.1, trim, sill: true }))).flat();
    facade(k, f.at(-w / 2, 0), w, h, { wall: 'stucco', tint: t, depth: 0.35, bays: [i % 3 === 0 ? { kind: 'shutter', a0: 0.5, a1: w - 0.5, y0: 0.05, y1: 2.8, trim: '#b9c4bc', open: 0.3 } : { kind: 'shop', a0: 0.5, a1: w - 0.5, y0: 0.05, y1: 2.8, trim, mullions: 4 }, ...up], bands: [{ y: 3.4, h: 0.2, out: 0.2, tint: scale(t, 0.8), mat: 'stucco' }] }, i * 3 + 1);
    for (const q of [f.right(w / 2, 0, 0), f.left(-w / 2, 0, -d)]) k.quad('stucco', [q.p(0, 0, 0), q.p(d, 0, 0), q.p(d, h, 0), q.p(0, h, 0)], scale(t, 0.92));
    if (i % 2) k.quad('concFloor', [f.p(-w / 2, h, 0), f.p(w / 2, h, 0), f.p(w / 2, h, -d), f.p(-w / 2, h, -d)], '#ffffff');
    else roof(k, f, -w / 2, w / 2, -d, 0, { mat: i % 4 ? 'corr' : 'roofTile', y: h, rise: 1.9, over: 0.6, ridge: 0.6, tint: i % 4 ? '#a9b8ac' : '#c9967a' });
    if (!detail) return;
    const sg = schilder[i % 7]!, sw = Math.min(w * 0.6, 2.4);
    leanTo(k, f, -w / 2 + 0.1, w / 2 - 0.1, 0.02, 1.7, 3.3, 2.8, i % 2 ? 'corr' : 'corrRust', i % 2 ? '#8fb0b8' : '#ffffff');
    placeSign(k, 'phangan', f, 0, 3.35, sw, sg, { d: 0.9, thick: 0.08 });
    bulb(k, f.p(-w / 4, 2.7, 1), 0.2, 3);
    bulb(k, f.p(w / 4, 2.7, 1), 0.2, 3);
    if (i % 2) waterTank(k, ...f.p(w / 4, h, -d * 0.6), 0.7, 1.1, 0.9);
  };
  let x = 55;
  for (let i = 0; x < 160; i++) {
    const w = [6.4, 7.6, 5.8, 8.4, 6.8][i % 5]!;
    haus(at(x + w / 2, -0.02, -9, 0), w, 9, 1 + (i * 7) % 3 % 2 + (i % 4 === 1 ? 1 : 0), i);
    x += w + (i % 4 === 3 ? 2.6 : 0.05);
  }
  let z = 6;
  for (let i = 0; z < 126; i++) {
    const w = [7.2, 6.2, 8.8, 6.6][i % 4]!;
    haus(at(172, -0.02, z + w / 2, 270), w, 9, 1 + ((i * 5) % 3 === 0 ? 2 : 1), i + 3);
    z += w + (i % 3 === 2 ? 3 : 0.05);
  }
  x = 66;
  for (let i = 0; x < 158; i++) {
    const w = [8.2, 6.6, 7.4][i % 3]!;
    haus(at(x + w / 2, -0.02, 139, 180), w, 9, 1 + (i % 3 === 1 ? 1 : 0), i + 5);
    x += w + (i % 3 === 2 ? 3.4 : 0.05);
  }
  // Mittlere Reihe: Masten mit Kabeln vor den Häusern
  const row = [[58, -7.6], [84, -7.8], [110, -7.6], [138, -7.7], [168, -7.4], [170.4, 24], [170.4, 56], [170.4, 90], [170.2, 124]] as const, t = row.map(([a, b], i) => islandPole(k, a, 0, b, 10, i + 50, i % 3 === 0));
  for (let i = 0; i + 1 < t.length; i++) cableRun(k, t[i]!, t[i + 1]!, 8, i + 70, 7);
  // Palmen und Dschungel
  const r = rng(12);
  for (let a = 50; a < 166; a += 9) {
    coconut(k, a + r() * 4, 0, -20 - r() * 6, 11 + r() * 5, a);
    if (a > 62) coconut(k, a + r() * 4, 0, 151 + r() * 6, 11 + r() * 5, a + 1);
  }
  for (let a = 0; a < 130; a += 10) coconut(k, 184 + r() * 6, 0, a + r() * 5, 11 + r() * 5, a + 2);
  for (const [z0, z1] of [[-96, -8], [136, 236]] as const) for (let a = z0; a < z1; a += 6.5) coconut(k, 45 + r() * 9 + Math.max(0, a - 140) * 0.14 + Math.max(0, -10 - a) * 0.12, -0.5, a, 9 + r() * 6, a * 3 + 600, 265, 0.3);
  for (let a = 60; a < 320; a += 16) {
    farCoconut(k, a, 0, -58 - r() * 30, 15 + r() * 7, a);
    farCoconut(k, a, 0, 196 + r() * 30, 15 + r() * 7, a + 1);
  }
  greenBelt(k, [54, 131], [66, 131], 0, 5, 8);
  greenBelt(k, [44.6, -9.6], [54, -9.6], 0, 6, 9);
  jungleWall(k, [[212, -40], [130, -44], [56, -46]], 0, 13, 31, 0.9);
  jungleWall(k, [[206, 176], [204, 60], [206, -46]], 0, 13, 32, 0.9);
  jungleWall(k, [[64, 172], [130, 170], [212, 174]], 0, 13, 33, 0.9);
  hills(k, 116, 65, 118, 250, (a) => (62 + 12 * Math.sin(a * 2 + 0.4) + 9 * Math.sin(a * 5 + 1.2)) * (1.06 * Math.sin(1.5708 * Math.min(1, Math.max(0, (a - 4.3) / 0.62), Math.max(0, (8.25 - a) / 0.62))) ** 1.3 - 0.06), 43, 'hillGreen', 246, 474, '#8fa583');
  // Felsinseln vor dem Sonnenuntergang
  berg(k, -330, -60, 74, 46, 5, 0.55, -2, '#7f9a72', 0.5);
  berg(k, -290, -122, 40, 27, 6, 0.6, -2, '#7f9a72', 0.5);
  berg(k, -350, 20, 52, 24, 8, 0.6, -2, '#7f9a72', 0.5);
  berg(k, -300, 232, 80, 38, 9, 0.6, -2, '#7f9a72', 0.5);
  berg(k, -250, 300, 46, 24, 10, 0.6, -2, '#7f9a72', 0.5);
  // Jede Insel hat ihre eigene Gestalt: langer Rücken, schlanke Nadel, flache Klippe. Gleiche Türme auf einer Linie lasen sich wie eine Kulisse
  for (const [x, z, g, ...form] of [[-96, 290, 12, 0.72, 1.75, 28, 0.34], [-120, 252, 6.6, 1.35, 0.9, 0, 0.05], [-58, 330, 7, 0.55, 2.1, -18, -0.3], [-20, 352, 10, 1.15, 1.1, 70, 0.12], [-172, 336, 13, 0.6, 2, 150, 0.38], [-176, 268, 6, 0.5, 1.5, 40, -0.25]] as const) karstturm(k, x, z, g, S, Math.round(x - z), form);
  void [bale, bougainvillea, chair, crate, disc, drift, frangipani, leaningBoards, stool, longboat];
}

export function dressKohPhangan(k: Kit, built: BuiltLevel): void {
  pierUndStrand(k, built);
  markt(k, built);
  platz(k, built);
  hof(k, built);
  faehrhaus(k);
  rampen(k, built);
  umland(k);
}
