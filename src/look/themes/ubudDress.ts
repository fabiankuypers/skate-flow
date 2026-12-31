/**
 * src/look/themes/ubudDress.ts: was in Ubud wo steht. Tal x 52 bis 108 auf 0 m mit Bach (z 66 bis 71), Hänge links und rechts in vier
 * Stufen (z 0 bis 36: 2 m, bis 80: 4 m, bis 94: 2,67 m, bis 124: 1,33 m), darüber die Brücke bei z 52 bis 60.
 * UBUD_SPUREN sind die Fahrlinien aus tests/flow/routes/ubud.ts; alles Feste hält Abstand dazu (tests/lookBali.test.ts).
 */

import { dickicht } from '../weit/dickicht';
import type { BuiltLevel } from '../../levels/types';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, type Kit, type Tint } from '../kit';
import { rng } from '../noise';
import { cargo, chair, laundry, lampion, rampWear, scooter, stains, thatchHip, type Quarter } from '../ortBau';
import {
  bambus, bambuszaun, carpet, ente, ernte, gemaelde, haengebruecke, hausseite, inRect, korb, laneField, laub, fugenmoos, malerplatz, mauergruen, moosfels, pfuetze, rinne, rund, scheuche, staffelei, strauch, strecke, streu, terrasse, topf, waldhang, wegleuchten, wiese, wob,
  type Field, type Lane, type Rect4,
} from '../ortBauBali';
import { baliAufsteller, baliMural, baliRamp, baliSign } from '../ortKunstBali';
import { crate, patch, tuft } from '../parts';
import { leadTo } from '../rails';
import type { CutRect } from '../theme';
import { hills } from '../town';
import { at, roof, stool, table } from '../tropenBau';
import { bananaPlant, boulder, cliff, coconut, farCoconut, fernBush, frangipani, greenBelt, jungleWall, riceTerraces } from '../tropenFlora';
import { dunst, fall } from '../wasser';

const X = 160, A = 4 / 3, B = 8 / 3, OBEN = 4, UNTEN = 2;

// --- Fahrlinien ------------------------------------------------------------------------------------------------------------------

const m = (x: number): number => X - x;
export const UBUD_SPUREN: readonly Lane[] = [
  rund([[80, 112], [26, 112], [26, 12], [80, 12]], 10, 3.1), rund([[80, 112], [134, 112], [134, 12], [80, 12]], 10, 3.1),
  rund([[80, 112], [26, 112], [26, 59.4], [134, 59.4], [134, 12], [80, 12]], 10, 3.1), rund([[80, 112], [134, 112], [134, 52.6], [26, 52.6], [26, 12], [80, 12]], 10, 3.1),
  rund([[80, 98], [58, 98], [58, 26], [80, 26]], 10, 3.1),
  strecke(3, 59.4, 157, 59.4, 3.1), strecke(3, 52.6, 157, 52.6, 3.1),
];
/** Dazu alles, was frei bleibt, damit Rampen, Quarterpipes und der Fels anfahrbar aussehen. */
const seite = (x0: number, z0: number, x1: number, z1: number, h: number): Lane[] => [strecke(x0, z0, x1, z1, h), strecke(m(x0), z0, m(x1), z1, h)];
const FREI: readonly Lane[] = [
  ...UBUD_SPUREN,
  ...seite(46, 117.75, 62, 117.75, 3.6), ...seite(32.75, 78, 32.75, 101, 3.4), ...seite(32.75, 27, 32.75, 38, 3.4), ...seite(46, 18.75, 63, 18.75, 3.5),
  ...seite(8.5, 42, 8.5, 74, 3), ...seite(8.5, 7, 8.5, 30, 3), ...seite(12, 7.5, 44, 7.5, 3), ...seite(8.5, 100, 8.5, 118, 3),
  ...seite(46, 56, 53, 56, 3.4), strecke(62, 7.5, 98, 7.5, 3), strecke(62, 115.5, 98, 115.5, 3), strecke(96, 84, 96, 90, 8.4), strecke(80, 87, 96, 87, 3), strecke(96, 90, 96, 112, 3), ...seite(35, 42.5, 49, 42.5, 2.6), ...seite(26, 45.8, 52, 45.8, 1.6),
];
const F: Field = laneField(FREI);

const Q = (facing: Quarter['facing'], foot: number, y: number, r = 3): Quarter => ({ facing, foot, r, y });
const cut = (facing: CutRect['facing'], at_: number, a: readonly [number, number], b: readonly [number, number]): CutRect => ({ facing, at: at_, a, b });
/** Die vier Seiten der beiden Häuser werden durch offene Fronten ersetzt. */
export const UBUD_CUTS: readonly CutRect[] = [
  ...([[38, 50], [110, 122]] as const).flatMap(([x0, x1]) => [
    cut('north', 64, [x0, x1], [OBEN, 9]), cut('south', 78, [x0, x1], [OBEN, 9]), cut('west', x0, [64, 78], [OBEN, 9]), cut('east', x1, [64, 78], [OBEN, 9]),
  ]),
];

// --- Hänge -----------------------------------------------------------------------------------------------------------------------------

function hang(k: Kit, s: 1 | -1): void {
  const r4 = (x0: number, z0: number, x1: number, z1: number): Rect4 => (s > 0 ? [x0, z0, x1, z1] : [m(x1), z0, m(x0), z1]);
  const x = (v: number): number => (s > 0 ? v : m(v)), sd = s > 0 ? 0 : 50;
  // Wiese auf jeder Stufe, Wege bleiben Naturstein
  for (const [z0, z1, y, n] of [[5.6, 36, UNTEN, 1], [36, 80, OBEN, 2], [80, 94, B, 3], [94, 124, A, 4]] as const) { wiese(k, r4(n === 3 ? 0 : 7.1, z0, 52, z1), y, F, n + sd); wegleuchten(k, r4(n === 3 ? 0 : 7.1, z0, 52, z1), y, F); }
  // Am Wegrand Flusskiesel, darauf welkes Laub und Pfützen vom Nachtregen
  for (const [z0, z1, y, i] of [[5.6, 36, UNTEN, 1], [36, 80, OBEN, 2], [80, 94, B, 3], [94, 124, A, 4]] as const) {
    carpet(k, 'cobble', r4(i === 3 ? 0 : 7.1, z0, 52, z1), y + 0.003, (a, b) => F(a, b) + 1.15 + wob(a, b, 0.22), { res: 1, tint: '#fff6e2' });
    laub(k, r4(7.1, z0, 51.7, z1), y, F, 740, 40 + i + sd);
  }
  for (const [px, pz, y, w] of [[23.6, 103.6, A, 0.3], [28.8, 88.6, B, 0.26], [44, 57.2, OBEN, 0.3], [28.6, 21, UNTEN, 0.32]] as const) pfuetze(k, x(px), pz, y, w, px + sd);
  // Reisterrassen: jede Stufe hat ihr Feld, links und rechts der Spur
  const reis = (x0: number, z0: number, x1: number, z1: number, y: number, seed: number, ripe = false): void => terrasse(k, r4(x0, z0, x1, z1), y, (px, pz) => F(px, pz) - 0.7, seed + sd, { ripe });
  reis(9.5, 12, 23, 35.6, UNTEN, 11);
  reis(38, 23, 51.6, 35.6, UNTEN, 12, true);
  reis(9.5, 62.5, 23, 79.6, OBEN, 13, s < 0);
  reis(1, 80.6, 23, 93.6, B, 14);
  reis(38, 80.6, 51.6, 93.6, B, 15, s > 0);
  reis(9.5, 94.6, 23, 108, A, 16, s < 0);
  reis(38, 94.6, 51.6, 108, A, 17);
  // Mauergrün an Stufen und Talkanten
  const wand = (z: number, a0: number, a1: number, y: number, h: number, dir: 'n' | 's', seed: number): void => {
    const [p, q] = s > 0 ? [a0, a1] : [m(a1), m(a0)];
    mauergruen(k, dir === 's' ? new Frame([p, y, z], SOUTH) : new Frame([q, y, z], NORTH), q - p, h, seed + sd, 0.8);
  };
  wand(36, 8, 22, UNTEN, 2, 'n', 1);
  wand(36, 37, 51, UNTEN, 2, 'n', 2);
  wand(80, 1, 22, B, OBEN - B, 's', 3);
  wand(80, 37, 51, B, OBEN - B, 's', 4);
  wand(94, 1, 22, A, B - A, 's', 5);
  wand(94, 37, 51, A, B - A, 's', 6);
  const tal = (z0: number, z1: number, h: number, seed: number, blossom = false): void => {
    const f = s > 0 ? new Frame([52, 0, z1], EAST) : new Frame([m(52), 0, z0], WEST);
    mauergruen(k, f, z1 - z0, h, seed + sd, 1, { blossom });
  };
  tal(22.5, 35.5, 2, 21);
  tal(36.5, 44.2, 4, 22, true);
  tal(47.8, 50, 4, 27);
  tal(62.5, 65.5, 4, 23);
  tal(71.5, 79.5, 4, 24, true);
  tal(80.5, 93.5, B, 25);
  tal(94.5, 107, A, 26);
  // Büsche am Außenrand und in den Zwickeln
  streu(k, r4(9.5, 36.6, 23, 49.6), OBEN, F, 16, 31 + sd, { min: 1.2, tall: 0.2 });
  streu(k, r4(30, 62.6, 37.5, 78), OBEN, F, 9, 32 + sd, { min: 0.8, tall: 0 });
  streu(k, r4(9.5, 113, 24, 123.4), A, F, 14, 33 + sd, { min: 1.2, tall: 0.2 });
  streu(k, r4(30, 116, 46, 123.6), A, F, 12, 34 + sd, { min: 0.7, tall: 0.1 });
  streu(k, r4(38, 23, 51.5, 35), UNTEN, (a, b) => Math.min(F(a, b), 0.7 - inRect(r4(38, 23, 51.6, 35.6))(a, b) + 0.7), 10, 35 + sd, { min: 0.5 });
  // Palmen, Bananen, Bambus
  for (const [px, pz, y, h] of [[11, 38.5, OBEN, 11], [20.5, 47.5, OBEN, 9.5], [21, 63.6, OBEN, 10.5], [10.8, 77.6, OBEN, 12], [2.6, 82, B, 12], [20.8, 92.4, B, 9], [39.4, 92.8, B, 10], [11, 95.8, A, 10], [22, 121, A, 11], [41, 122.4, A, 9.5], [21.4, 33.6, UNTEN, 10], [39.4, 24.6, UNTEN, 9]] as const) coconut(k, x(px), y, pz, h, px * 7 + pz + sd, undefined, 0.16);
  for (const [px, pz, y, n, h] of [[12.6, 118.5, A, 14, 10], [33.8, 122.2, A, 10, 9], [14.2, 45.4, OBEN, 12, 9.5], [4, 91, B, 16, 11], [50.4, 109.4, A, 7, 7]] as const) if (F(x(px), pz) > 1) bambus(k, x(px), y, pz, n, h, px * 3 + pz + sd);
  for (const [px, pz, y] of [[35.6, 64.4, OBEN], [36.2, 76.6, OBEN], [49.8, 48.8, OBEN], [20.4, 105.4, A]] as const) if (F(x(px), pz) > 0.8) bananaPlant(k, x(px), y, pz, 3.6, px + pz + sd);
  // Rinne von Feld zu Feld
  rinne(k, [[x(19), OBEN + 0.75, 76], [x(19), OBEN + 0.55, 80.6]], OBEN, 1 + sd, 1.4);
  rinne(k, [[x(17), B + 0.72, 90.4], [x(17), B + 0.5, 94.8]], B, 2 + sd, 1.3);
  rinne(k, [[x(44), B + 0.7, 88], [x(44), B + 0.5, 94.7]], B, 3 + sd, 1.3);
  scheuche(k, x(14.5), B, 87.5, 160, s > 0 ? '#b5483a' : '#3f7f8a');
  scheuche(k, x(45), A, 101.5, 30, s > 0 ? '#e0b04a' : '#b5483a');
  scheuche(k, x(15.6), UNTEN, 24, 40, '#d8cbb0');
  ernte(k, s > 0 ? new Frame([20.2, A, 94], SOUTH) : new Frame([m(21.6), A, 94], SOUTH), 5 + sd);
  ernte(k, s > 0 ? new Frame([39.6, UNTEN, 36], NORTH) : new Frame([m(37.4), UNTEN, 36], NORTH), 9 + sd);
  // Zuführung zum Hanggeländer: helle Steinplatten
  stains(k, ...(r4(23.5, 38, 28.5, 52) as [number, number, number, number]), OBEN, 5, 61 + sd, ['crack', 'skid', 'damp']);
}

// --- Häuser ----------------------------------------------------------------------------------------------------------------------------------

const VORDACH = { out: 1.7, mat: 'thatch', y0: 3.05, y1: 2.5, tint: '#8f7a55' } as const;

function kaffeehaus(k: Kit): void {
  const y = OBEN, H = 4.1, s = { mat: 'weave' as const, tint: '#c2a06a' as Tint, seed: 3 };
  hausseite(k, new Frame([50, y, 64], NORTH), H, [{ t: 'wand', w: 2.4, mat: 'mossWall', tint: '#ffffff' }, { t: 'laden', w: 7.2, h: 2.9, s: { kind: 'kopi', tint: '#6a4630', seed: 41, roof: VORDACH } }, { t: 'wand', w: 2.4, mat: 'mossWall', tint: '#ffffff' }], s);
  hausseite(k, new Frame([38, y, 64], WEST), H, [{ t: 'wand', w: 2.6, mat: 'mossWall', tint: '#ffffff' }, { t: 'laden', w: 5.2, h: 2.9, s: { kind: 'buah', tint: '#5f7f4a', seed: 42, roof: VORDACH } }, { t: 'wand', w: 6.2, bays: [{ kind: 'window', a0: 0.9, a1: 2.5, y0: 1, y1: 2.6, trim: '#7d5a3c' }, { kind: 'window', a0: 3.6, a1: 5.2, y0: 1, y1: 2.6, trim: '#7d5a3c' }] }], s);
  hausseite(k, new Frame([38, y, 78], SOUTH), H, [{ t: 'wand', w: 8.4, mat: 'stucco', tint: '#d9ceb0', put: (f) => baliMural(k, f, 4.2, 0.62, 7.2, 'reiher', { d: 0.02 }) }, { t: 'wand', w: 3.6, bays: [{ kind: 'door', a0: 1.2, a1: 2.2, y0: 0.05, y1: 2.2, trim: '#b58a5e' }] }], s);
  hausseite(k, new Frame([50, y, 78], EAST), H, [{ t: 'wand', w: 4.6, bays: [{ kind: 'window', a0: 1.2, a1: 3.4, y0: 1, y1: 2.7, trim: '#7d5a3c' }] }, { t: 'laden', w: 4.8, h: 2.9, s: { kind: 'warung', tint: '#7a5236', seed: 43 } }, { t: 'wand', w: 4.6, bays: [{ kind: 'window', a0: 1.2, a1: 3.4, y0: 1, y1: 2.7, trim: '#7d5a3c' }] }], s);
  const top = at(44, y, 78, 0);
  roof(k, top, -6, 6, -14, 0, { mat: 'thatch', y: H, rise: 3.9, over: 1.7, ridge: 0.3 });
  baliSign(k, new Frame([50, y, 64], NORTH), 6, 3.05, 4.4, 'kopi', 1.45, 0.06);
  baliSign(k, new Frame([38, y, 64], WEST), 10.7, 2.9, 3.2, 'kopi', 0.1, 0.06);
  // Terrasse davor
  for (const [x, z, q] of [[34.9, 66.6, 1], [35.6, 70.6, 2], [34.6, 74.4, 3]] as const) table(k, x, y, z, q * 31, q);
  baliAufsteller(k, at(36.6, y, 63.4, 200), 'tafel1');
  for (const [x, z, c, w] of [[42.2, 62.9, '#b5483a', 176], [43.3, 62.8, '#e8e2d0', 183], [44.4, 62.9, '#2f5f5a', 172]] as const) scooter(k, x, y, z, w, c);
  for (const [x, z, n] of [[38.6, 62.6, 1], [47, 62.9, 2], [49.5, 63, 3], [36.8, 72.2, 4], [37, 77.4, 5]] as const) topf(k, x, y, z, 0.3, n, n % 2 ? 'farn' : 'busch');
  lampion(k, [41.4, y + 2.5, 62.8], 0.2, '#ffc27a', 0.9);
  lampion(k, [46.6, y + 2.5, 62.8], 0.2, '#ffc27a', 0.9);
  cargo(k, 48.4, y, 62.9, 5, 'saecke', 7);
}

function werkstatt(k: Kit): void {
  const y = OBEN, H = 4.1, s = { mat: 'planks' as const, tint: '#a57c52' as Tint, seed: 9 }, ziegel = { out: 1.6, mat: 'roofTile', y0: 3.05, y1: 2.55, tint: '#c9a898' } as const;
  hausseite(k, new Frame([122, y, 64], NORTH), H, [{ t: 'wand', w: 2.6, mat: 'stucco', tint: '#d9c7a0', put: (f) => gemaelde(k, f, 1.3, 1.1, 1.1, 'bild2') }, { t: 'laden', w: 6.8, h: 2.9, s: { kind: 'kram', tint: '#2f6f68', seed: 51, roof: ziegel } }, { t: 'wand', w: 2.6, mat: 'stucco', tint: '#d9c7a0', put: (f) => gemaelde(k, f, 1.3, 1.1, 1.1, 'bild4') }], s);
  hausseite(k, new Frame([110, y, 64], WEST), H, [{ t: 'wand', w: 4.4, mat: 'stucco', tint: '#d9c7a0', put: (f) => { gemaelde(k, f, 1.4, 1.0, 1.2, 'bild1'); gemaelde(k, f, 3.1, 1.2, 1.0, 'bild3'); } }, { t: 'laden', w: 5.2, h: 2.9, s: { kind: 'kopi', tint: '#8a5f3c', seed: 52 } }, { t: 'wand', w: 4.4, mat: 'stucco', tint: '#d9c7a0', put: (f) => { gemaelde(k, f, 1.3, 1.1, 1.1, 'bild5'); gemaelde(k, f, 3, 1.0, 1.2, 'bild4'); } }], s);
  hausseite(k, new Frame([110, y, 78], SOUTH), H, [{ t: 'wand', w: 3.6, bays: [{ kind: 'door', a0: 1.2, a1: 2.2, y0: 0.05, y1: 2.2, trim: '#b58a5e' }] }, { t: 'wand', w: 8.4, mat: 'stucco', tint: '#d9ceb0', put: (f) => baliMural(k, f, 4.2, 0.62, 7.2, 'frosch', { d: 0.02 }) }], s);
  hausseite(k, new Frame([122, y, 78], EAST), H, [{ t: 'wand', w: 6.4, mat: 'stucco', tint: '#d9c7a0', put: (f) => { for (const [a, n] of [[1.2, 'bild3'], [2.9, 'bild1'], [4.8, 'bild2']] as const) gemaelde(k, f, a, 1.0, 1.15, n); } }, { t: 'laden', w: 5, h: 2.9, s: { kind: 'kram', tint: '#8a4a38', seed: 53, roof: ziegel } }, { t: 'wand', w: 2.6, mat: 'mossWall', tint: '#ffffff' }], s);
  const top = at(116, y, 78, 0);
  roof(k, top, -6, 6, -14, 0, { mat: 'roofTile', y: H, rise: 3.3, over: 1.5, ridge: 0.34, tint: '#c4a596' });
  baliSign(k, new Frame([122, y, 64], NORTH), 6, 3.05, 4.4, 'lukis', 1.4, 0.06);
  baliSign(k, new Frame([122, y, 78], EAST), 9, 3.1, 2.6, 'ukir', 1.4, 0.06);
  // Staffeleien, Holzblöcke, Späne
  for (const [x, z, w, n] of [[124.6, 66.2, 60, 'bild1'], [125.2, 68.4, 80, 'bild5'], [124.8, 72.6, 100, 'bild2']] as const) staffelei(k, x, y, z, w, n, 0.8);
  stool(k, 126.2, y, 69.2, '#8a6a48', 20);
  for (let i = 0; i < 6; i++) k.tube('bark', [[123.4 + i * 0.36, y + 0.19, 75.2], [123.4 + i * 0.36, y + 0.19, 77.2]], 0.18, 8, scale('#a5835e', 0.8 + (i % 3) * 0.15));
  for (let i = 0; i < 5; i++) k.tube('bark', [[123.6 + i * 0.36, y + 0.5, 75.3], [123.6 + i * 0.36, y + 0.5, 77.1]], 0.18, 8, scale('#94704a', 0.85 + (i % 2) * 0.2));
  for (const [x, z, n] of [[111, 62.7, 1], [113.4, 62.6, 2], [121.4, 63, 6], [123, 63.8, 7]] as const) topf(k, x, y, z, 0.3, n, n % 2 ? 'busch' : 'farn');
  for (let i = 0; i < 3; i++) scooter(k, 115.4 + i * 1.1, y, 62.9, 178 + i * 5, ['#e0b04a', '#3f6f8a', '#e8e2d0'][i]!);
}

/** Werkbank und langer Kaffeetisch: Beiwerk nur unter und hinter dem Podest, die Oberseite bleibt frei. */
function tische(k: Kit): void {
  for (const x0 of [37, 113]) {
    const y = OBEN;
    k.quad('teak', [[x0, y + 0.506, 44], [x0 + 10, y + 0.506, 44], [x0 + 10, y + 0.506, 41], [x0, y + 0.506, 41]], '#c49c72', [0, 0], { shadow: false });
    for (let i = 0; i < 5; i++) korb(k, x0 + 1 + i * 1.9, y, 39.4 - (i % 2) * 0.35, 0.3 + (i % 3) * 0.06, 0.34, ['#b5702f', '#7f9a3f', '#6a3f24', '#c9402f', null][i] as Tint | null, i + x0);
    for (const i of [0, 1, 2]) stool(k, x0 + 2.4 + i * 2.6, y, 39.0, '#8a6442', i * 25);
  }
}

// --- Brücke und Tal ------------------------------------------------------------------------------------------------------------------------------

function bruecke(k: Kit): void {
  haengebruecke(k, { x0: 50.6, x1: 109.4, z0: 49.7, z1: 62.2, deck: OBEN, under: 3.4, tower: 12.6, low: 6.7, foot: OBEN, gap: [77, 83], anchor: 8.5, frei: [[55.6, 60.4]] });
  const r = rng(9);
  for (const [a, b] of [[52, 77], [83, 108]] as const) {
    // Einzelne Bohlen quer, verschieden alt
    for (let x = a; x < b - 0.05; x += 0.28) {
      const e = Math.min(b, x + 0.262), g = (r() < 0.12 ? 1.25 : 0.72) + r() * 0.36, o = 0.1, t = r() < 0.2 ? 0.08 : 0;
      k.quad('teak', [[e, OBEN + 0.006, 60 - o], [e, OBEN + 0.006, 52 + o], [x, OBEN + 0.006, 52 + o], [x, OBEN + 0.006, 60 - o]], [(0.36 + t) * g, (0.255 + t) * g, (0.165 + t) * g], [r() * 9, Math.floor(r() * 6) * 0.283], { shadow: false });
    }
    // Fugen: dunkler Grund unter den Bohlen
    k.quad('dark', [[a, OBEN + 0.003, 59.9], [b, OBEN + 0.003, 59.9], [b, OBEN + 0.003, 52.1], [a, OBEN + 0.003, 52.1]], '#17120c');
    laub(k, [a, 52, b, 60], OBEN + 0.004, (_x, z) => -Math.min(z - 52, 60 - z), 90, a);
    // Stirnholz unter den Kanten, unregelmäßig
    for (const z of [52, 60]) for (let x = a + 0.05; x < b - 0.2; x += 0.3) {
      const w = 0.22 + r() * 0.05, d = 0.03 + r() * 0.07, g = 0.7 + r() * 0.5, f = new Frame([x, 3.42, z], z > 56 ? SOUTH : NORTH);
      k.box('teak', f, z > 56 ? 0 : -w, z > 56 ? w : 0, 0, 0.42, 0, d, [0.36 * g, 0.25 * g, 0.15 * g], 'b');
    }
  }
  // Kante am Loch: heller Balken, abgebrochene Bohlen darunter
  for (const [x, e] of [[77, 1], [83, -1]] as const) {
    k.quad('teak', [[x - (e > 0 ? 0.42 : 0), OBEN + 0.01, 59.9], [x + (e > 0 ? 0 : 0.42), OBEN + 0.01, 59.9], [x + (e > 0 ? 0 : 0.42), OBEN + 0.01, 52.1], [x - (e > 0 ? 0.42 : 0), OBEN + 0.01, 52.1]], '#efe2c0', [0, 0], { shadow: false });
    for (let z = 52.3; z < 59.8; z += 0.34) {
      const l = 0.15 + r() * 0.75, g = 0.7 + r() * 0.5;
      k.poly('teak', [[x, 3.46, z + 0.28], [x + e * l, 3.42 - r() * 0.12, z + 0.26], [x + e * l * (0.7 + r() * 0.3), 3.43, z + 0.02], [x, 3.46, z]], [[0, 0.28], [l, 0.28], [l, 0], [0, 0]], [0.4 * g, 0.27 * g, 0.16 * g], { normal: [0, 1, 0] });
      k.poly('teak', [[x, 3.44, z], [x + e * l, 3.4, z + 0.02], [x + e * l, 3.4, z + 0.26], [x, 3.44, z + 0.28]], [[0, 0], [l, 0], [l, 0.28], [0, 0.28]], [0.3 * g, 0.2 * g, 0.12 * g], { normal: [0, -1, 0] });
    }
  }
  // Ranken von den Balken
  for (let i = 0; i < 46; i++) {
    const x = 52.6 + r() * 55, z = r() < 0.5 ? 49.8 : 62.1;
    if (Math.abs(x - 80) < 4 || Math.abs(x - 58) < 3.4) continue;
    const g = 0.7 + r() * 0.5, l = 0.7 + r() * 1.2;
    k.leaf([x, 3.4, z], [0.1, -l, (z < 55 ? -1 : 1) * 0.12], [0.5, 0, 0], 'fern', [g, g, g * 0.9], [0, 0.5, z < 55 ? -0.6 : 0.6], 0.05, 2, 0.03);
  }
}

function bach(k: Kit): void {
  // Wasser im Bett, Quellrohr im Westen, Durchlass im Osten
  k.quad('paddy', [[52, -0.46, 69.85], [108, -0.46, 69.85], [108, -0.46, 67.15], [52, -0.46, 67.15]], [1.0, 2.0, 1.7], [52, 0], { shadow: false });
  for (const [x, s] of [[52, 1], [108, -1]] as const) {
    const f = s > 0 ? new Frame([x, -0.8, 71], EAST) : new Frame([x, -0.8, 66], WEST);
    k.box('lavaStone', f, 0.9, 4.1, 0.6, 3.0, 0, 0.35, '#d8d0c4', 'b');
    k.quad('dark', [f.p(1.35, 0.9, 0.36), f.p(3.65, 0.9, 0.36), f.p(3.65, 2.4, 0.36), f.p(1.35, 2.4, 0.36)], '#0f1410');
    for (const a of [1.1, 3.65]) k.box('mossWall', f, a, a + 0.28, 0.3, 2.7, 0.3, 0.55, '#ffffff', 'b');
    k.box('mossWall', f, 1.0, 4.05, 2.4, 2.8, 0.3, 0.6, '#ffffff', 'b');
    fall(k, f.p(1.4, 1.05, 0.5), f.p(3.6, 1.05, 0.5), 0.95, [s, 0], 0.7);
    mauergruen(k, f.at(0.3, 2.6, 0.05), 4.4, 2.1, x, 1.6, { foot: false });
    dunst(k, x + s * 2.4, 0.4, 68.5, 5, 2.4, 0.5);
  }
  const r = rng(33);
  for (let x = 53; x < 107; x += 1.1) for (const z of [66.6, 70.4]) {
    if (Math.abs(x - 80) < 3.4 || Math.abs(x - 58) < 3.2 || r() < 0.3) continue;
    const q = z + (r() - 0.5) * 0.9, y = -0.1 - 0.4 * (1 - Math.abs(q - 68.5) / 2.5);
    if (r() < 0.34) moosfels(k, x, y - 0.1, q, 0.28 + r() * 0.42, Math.floor(x * 7));
    else if (r() < 0.6) fernBush(k, x, y, q, 0.4 + r() * 0.5, Math.floor(x * 9));
    else tuft(k, x, y, q, 0.35 + r() * 0.3, Math.floor(x * 11), 'grassGreen');
  }
}

function tal(k: Kit, built: BuiltLevel): void {
  wiese(k, [52, 5.2, 108, 65.4], 0, F, 71);
  wiese(k, [52, 71.6, 108, 118.3], 0, F, 72);
  for (const r of [[52, 5.2, 108, 65.4], [52, 71.6, 108, 118.3]] as const) wegleuchten(k, r, 0, F, { abstand: 13 });
  // Felder und Gärten zwischen den Wegen
  const reis = (r: Rect4, seed: number, ripe = false): void => terrasse(k, r, 0, (x, z) => F(x, z) - 0.8, seed, { ripe });
  reis([61.5, 29, 77, 49], 81);
  reis([61.5, 73, 77, 84.5], 82, true);
  reis([84, 21, 101.5, 49], 83, true);
  reis([84, 100, 107, 108.6], 84);
  for (const [r, n, s] of [[[53, 28, 107, 50], 26, 1], [[53, 72, 107, 109], 40, 2], [[84, 15.5, 101, 22], 8, 3], [[62, 100, 77, 109], 12, 4], [[84, 60.5, 107, 66], 16, 5], [[61.5, 60.5, 77, 66], 10, 6]] as const) streu(k, r as unknown as Rect4, 0, F, n, 90 + s, { min: 0.7, tall: 0.12, s: 0.9 });
  for (const [x, z, h] of [[69, 101.6, 12], [72.4, 106, 10], [105, 28, 12], [104, 40, 10], [87, 74.6, 11], [105.8, 77.4, 13], [104.4, 104, 10], [66, 43, 9.5]] as const) if (F(x, z) > 1.3) coconut(k, x, 0, z, h, x + z, undefined, 0.14);
  for (const [x, z, n, h] of [[86, 63.4, 14, 10], [105.6, 61.8, 14, 11], [66, 105, 12, 9.5], [104.8, 95.6, 16, 11], [73.8, 63.4, 9, 8]] as const) if (F(x, z) > 1.2) bambus(k, x, 0, z, n, h, x);
  for (const [r, n] of [[[52, 5.2, 108, 28], 1], [[52, 50, 108, 66], 2], [[52, 72, 61, 118], 3], [[77, 72, 108, 99], 4], [[61, 85, 84, 118], 5], [[84, 109, 108, 118], 6]] as const) dickicht(k, r as unknown as Rect4, 0, F, 300 + n, { abstand: 2.4, min: 0.75, dicht: 0.55, baum: 3.6 });
  frangipani(k, 88.4, 0, 79, 3.6, 5);
  frangipani(k, 70, 0, 86, 3.4, 6);
  scheuche(k, 69, 0, 39, 200, '#b5483a');
  scheuche(k, 93, 0, 36, 120, '#3f7f8a');
  // Enten laufen am Bach entlang
  for (const [i, [x, z]] of ([[66.4, 64.4], [67.1, 64.7], [67.9, 64.5], [68.6, 64.8], [69.5, 64.6], [90, 72.6], [90.8, 72.9], [91.5, 72.6]] as const).entries()) ente(k, x, 0, z, 82 + (i % 3) * 9, i % 4 === 3 ? '#b59a70' : '#efe6d2');
  // Fels: Moosdecke auf der befahrbaren Pyramide als Flecken, Farne neben dem Fuß
  for (const [x, z, w, d, t] of [[93, 90.6, 2.4, 1.4, '#6f7a48'], [99.4, 84, 1.8, 1.6, '#7a8450'], [95.4, 87.4, 2.2, 1.8, '#7d8558']] as const) patch(k, x, x === 95.4 ? 1.306 : 0.0, z, w, d, x % 20, t);
  for (const [x, z, s] of [[89.6, 80.4, 0.9], [102.6, 94, 1.1], [103.4, 91.4, 0.6]] as const) moosfels(k, x, 0, z, s, Math.round(x));
  // Zuführungen und Spuren
  for (const id of ['U-T1', 'U-F2']) leadTo(k, built, id, { mat: 'paras', tint: '#e8dcc4', width: [2.4, 1.3], line: '#efe6d2', lengthM: 5 });
  for (const id of ['U-T2', 'U-F1']) leadTo(k, built, id, { mat: 'paras', tint: '#e8dcc4', width: [2.4, 1.3], line: '#efe6d2', lengthM: 5 }, id === 'U-F1');
  stains(k, 77.5, 8, 82.5, 50, 0.004, 9, 71, ['skid', 'crack', 'damp']);
  stains(k, 77.5, 74, 82.5, 112, 0.004, 9, 72, ['skid', 'crack', 'damp']);
  stains(k, 55.8, 30, 60.4, 96, 0.004, 10, 73, ['crack', 'damp', 'skid']);
  laub(k, [52, 5.2, 108, 65.8], 0, F, 1800, 91);
  laub(k, [52, 71.2, 108, 118.3], 0, F, 1800, 92);
  // Kieselsaum und bewachsene Fugen im Beton
  for (const [r, i] of [[[52, 5.2, 108, 65.8], 1], [[52, 71.2, 108, 118.3], 2]] as const) {
    carpet(k, 'cobble', r, 0.003, (a, b) => F(a, b) + 0.75 + wob(a, b, 0.2), { res: 1, tint: '#fff6e2' });
    fugenmoos(k, r, 0, F, 0.75, i);
  }
  for (const [x, z, w] of [[82.4, 36, 0.3], [77.8, 56.5, 0.42], [82.6, 101, 0.34], [60.4, 88, 0.26], [70, 111, 0.36], [93, 11, 0.32]] as const) pfuetze(k, x, z, 0, w, x);
  // Kaffeekirschen trocknen auf Planen
  for (const [x, z, w, c, t] of [[64.6, 57.2, 8, '#2f5f8a', '#8a2f22'], [68.6, 56.4, -6, '#c8702e', '#6a4630'], [72.6, 57.4, 12, '#2f5f8a', '#a5673c']] as const) {
    const f = at(x, 0, z, w);
    k.quad('cloth', [f.p(-1.6, 0.02, 1.15), f.p(1.6, 0.02, 1.15), f.p(1.6, 0.02, -1.15), f.p(-1.6, 0.02, -1.15)], c, [0, 0], { shadow: false });
    carpet(k, 'dirt', [x - 1.5, z - 1.1, x + 1.5, z + 1.1], 0.04, (a, b) => 1 - Math.hypot((a - x) / 1.5, (b - z) / 1.05) + wob(a * 3, b * 3, 0.09), { res: 0.35, tint: scale(t, 1.7) });
  }
  // Feldarbeit am Wegrand
  for (const [x, z, n] of [[63.6, 52.8, 1], [64.6, 54, 2], [65.3, 52.6, 3]] as const) korb(k, x, 0, z, 0.32, 0.36, n === 2 ? '#7f9a3f' : '#c9a24a', n);
  laundry(k, [87, 1.9, 53], [96, 1.9, 53.6], 4);
  for (const [x, z] of [[87, 53], [96, 53.6]] as const) k.tube('bambooPole', [[x, 0, z], [x, 1.95, z]], 0.035, 6, '#c4a468');
  crate(k, 88, 0, 55.2, 0.6, 20);
  scooter(k, 91.4, 0, 56.4, 110, '#3f6f8a');
  cargo(k, 94.6, 0, 56.6, 12, 'nuesse', 3);
  chair(k, 89.6, 0, 56.6, 40, '#c8382e');
}

// --- Rampen ------------------------------------------------------------------------------------------------------------------------------------------

function rampen(k: Kit): void {
  const ql: readonly (readonly [Quarter, number, number, string, number, number])[] = [
    [Q('east', 7, OBEN), 39, 77, 'reiher', 57, 9.6], [Q('west', 153, OBEN), 39, 77, 'frosch', 57, 9.6], [Q('east', 7, UNTEN), 3, 33, 'blatt', 18, 9.6], [Q('west', 153, UNTEN), 3, 33, 'blatt', 18, 9.6],
    [Q('east', 7, A), 97, 121, 'frosch', 109, 9.6], [Q('west', 153, A), 97, 121, 'reiher', 109, 9.6], [Q('south', 5.5, UNTEN), 10, 46, 'frosch', 26, 9.6], [Q('south', 5.5, UNTEN), 114, 150, 'reiher', 134, 9.6],
    [Q('south', 5, 0), 60, 100, 'reiher', 80, 9.8], [Q('north', 118.5, 0, 3.5), 60, 100, 'blatt', 80, 11],
  ];
  ql.forEach(([q, a, b, name, l, w], i) => {
    rampWear(k, q, a + 0.4, b - 0.4, i + 11, 0.35);
    baliRamp(k, q, l, w, name, 0.1);
  });
  for (const [x, z, y, w, c] of [[13.2, 55.9, OBEN, 70, ['#e59a3a', '#4f8a3a', '#f2ead8']], [146.8, 55.9, OBEN, 250, ['#4f8a3a', '#d86a8a', '#2f6f8a']], [44.6, 9.9, UNTEN, 10, ['#4f8a3a', '#d86a8a']]] as const) if (F(x, z) > -0.9) malerplatz(k, x, y, z, w, c, Math.round(x));
  // Hinter den Rampen: Bambuszaun auf dem Podest, Bewuchs an den Stirnwänden
  for (const [a, b, y] of [[[1.25, 39.2], [1.25, 76.8], 7], [[1.25, 3.4], [1.25, 32.8], 5], [[1.25, 97.4], [1.25, 120.8], A + 3]] as const) for (const q of [0, 1]) {
    const f = (x: number): number => (q ? m(x) : x);
    bambuszaun(k, [f(a[0]), y, a[1]], [f(b[0]), y, b[1]], 1.05, y * 3 + q);
  }
  bambuszaun(k, [60.3, 3, 0.25], [99.7, 3, 0.25], 1.05, 5);
  bambuszaun(k, [60.3, 3.5, 123.75], [99.7, 3.5, 123.75], 1.05, 6);
  for (const x0 of [10.3, 114.3]) bambuszaun(k, [x0, 5, 0.25], [x0 + 35.4, 5, 0.25], 1.05, x0);
  for (const [x, z, y, n] of [[2, 42, 7, 1], [2, 73, 7, 2], [1.9, 30, 5, 3], [1.9, 100, A + 3, 4]] as const) for (const q of [0, 1]) topf(k, q ? m(x) : x, y, z, 0.32, n + q * 3, n % 2 ? 'bluete' : 'busch');
}

// --- Umland --------------------------------------------------------------------------------------------------------------------------------------------

function umland(k: Kit): void {
  const g = (x0: number, z0: number, x1: number, z1: number, y: number): void => k.quad('grass', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], '#ffffff', [x0, z0], { shadow: false });
  g(-220, -160, -0.1, 300, 1);
  g(X + 0.1, -160, 380, 300, 1);
  g(-0.1, -160, X + 0.1, -0.1, -0.05);
  g(-0.1, 124.1, X + 0.1, 300, -0.05);
  // Reisterrassen steigen auf beiden Seiten in den Hang
  riceTerraces(k, { origin: [-6.5, 2.2, 150], along: [0, -1], up: [-1, 0], length: 178, steps: 11, depth: 4.4, rise: 1.25, seed: 4, busch: 0.72 });
  riceTerraces(k, { origin: [X + 6.5, 2.2, -26], along: [0, 1], up: [1, 0], length: 178, steps: 11, depth: 4.4, rise: 1.25, seed: 5, busch: 0.72 });
  riceTerraces(k, { origin: [54, 0.8, -6], along: [-1, 0], up: [0, -1], length: 60, steps: 9, depth: 4.4, rise: 1.2, seed: 6, busch: 0.72 });
  riceTerraces(k, { origin: [106, 0.8, -6], along: [1, 0], up: [0, -1], length: 60, steps: 9, depth: 4.4, rise: 1.2, seed: 7, busch: 0.72 });
  riceTerraces(k, { origin: [54, 0.4, 130], along: [-1, 0], up: [0, 1], length: 60, steps: 9, depth: 4.4, rise: 1.2, seed: 8, busch: 0.72 });
  riceTerraces(k, { origin: [106, 0.4, 130], along: [1, 0], up: [0, 1], length: 60, steps: 9, depth: 4.4, rise: 1.2, seed: 9, busch: 0.72 });
  greenBelt(k, [-1, 0], [-1, 124], 1.6, 4, 51, 0.2);
  greenBelt(k, [X + 1, 124], [X + 1, 0], 1.6, 4, 52, 0.2);
  greenBelt(k, [X, -0.6], [0, -0.6], 0.2, 4, 53, 0.2);
  greenBelt(k, [0, 124.6], [X, 124.6], 0.2, 4, 54, 0.2);
  const r = rng(404);
  for (let z = -8; z < 134; z += 9 + r() * 5) for (const e of [0, 1]) {
    const d = 4 + r() * 22, y = 2.2 + (d - 6) * 0.27;
    coconut(k, e ? X + d : -d, Math.max(1, y), z + r() * 4, 9 + r() * 6, z * 3 + e, undefined, 0.2);
    if (r() < 0.5) bambus(k, e ? X + 5 + r() * 3 : -5 - r() * 3, 1.6, z + 4, 12, 9 + r() * 3, z + e * 7);
  }
  for (const [x, z] of [[57, -7], [64, -14], [97, -15], [104, -6], [40, -10], [120, -9], [22, -7], [140, -8], [56, 131], [65, 140], [96, 139], [105, 131], [38, 133], [122, 134]] as const) coconut(k, x, Math.abs(x - 80) > 26 ? 2 : 0, z, 10 + r() * 6, x + z);
  for (const [x, z] of [[61, -4.6], [99, -4.4], [60.6, 128.6], [99.6, 129]] as const) bambus(k, x, 0, z, 16, 12, x + z);
  // Talschluss im Süden: Felswand mit Wasserfall, davor Dunst
  cliff(k, [[50, 160], [58, 155], [68, 152], [76, 156], [84, 156], [92, 152], [102, 155], [110, 160]], -0.5, 27, 12, { mat: 'lavaStone', rough: 1.5, nass: [71, 86] });
  // Mehrere Stränge: der Hauptstrahl teilt sich an einer Felsstufe, daneben laufen dünnere Fäden aus Spalten auf verschiedenen Höhen
  fall(k, [77.4, 26.8, 154.4], [81.4, 26.8, 154.4], 11.4, [0, -1], 1.5, 1.15);
  fall(k, [81.9, 26.7, 154.5], [83.5, 26.7, 154.5], 26, [0, -1], 1.7, 1.05);
  fall(k, [75.8, 15.6, 152.7], [78.2, 15.6, 152.5], 15.2, [0, -1], 1.4, 1.1);
  fall(k, [79, 15.4, 152.4], [82, 15.4, 152.4], 15, [0, -1], 1.7, 1.15);
  fall(k, [72.2, 19.4, 152.5], [73.6, 19.4, 152.7], 8.4, [0, -1], 0.7, 0.95);
  fall(k, [71.4, 11.2, 151.6], [74, 11.2, 151.8], 10.8, [0, -1], 0.9, 0.95);
  fall(k, [86.6, 22.5, 154.3], [87.5, 22.5, 154.1], 22, [0, -1], 1.6, 0.9);
  // Austritte: dunkle Spalte in der Wand, darunter eine vorspringende Lippe, seitlich und darüber Brocken
  for (const [x, y, z, w, n] of [[72.9, 19.4, 152.6, 1.5, 5], [87.05, 22.5, 154.2, 1.05, 9]] as const) {
    k.quad('dark', [[x + w * 0.62, y - 0.35, z + 0.12], [x - w * 0.62, y - 0.35, z + 0.12], [x - w * 0.42, y + 1.15, z + 0.3], [x + w * 0.42, y + 1.15, z + 0.3]], '#0b0f0c', [0, 0], { shadow: false });
    moosfels(k, x, y - 0.75, z - 0.1, w * 0.62, n * 7);
    for (const e of [-1, 1]) { moosfels(k, x + e * (w * 0.5 + 0.55), y - 0.5, z - 0.05, 0.8, n * 11 + e); }
    moosfels(k, x + 0.1, y + 1.2, z - 0.05, w * 0.6, n * 17);
    fernBush(k, x - w * 0.8, y + 1.1, z - 0.5, 0.9, n * 19); fernBush(k, x + w * 0.95, y + 0.2, z - 0.6, 0.7, n * 23);
  }
  for (const [i, [x, y, z, g]] of ([[76.4, 14.3, 153.6, 1.9], [78.9, 14.5, 153.3, 1.5], [81.2, 14.1, 153.5, 1.9], [83, 13.6, 154.1, 1.4], [71.6, 10.2, 152.7, 1.5], [73.7, 10, 152.8, 1.4], [77, 0.1, 150.4, 1.5], [84.3, 0.1, 150.6, 1.8], [80.2, 0, 149.6, 1.1], [73, 0.1, 149.9, 1.3], [87.8, 0.1, 151.4, 1.5]] as const).entries()) boulder(k, x, y, z, g, 910 + i);
  for (const [x, y, z, w, h, a] of [[79.4, 15.6, 151.6, 8, 3.4, 0.42], [72.8, 11, 151, 5, 2.4, 0.34]] as const) dunst(k, x, y, z, w, h, a);
  for (const [x, y, z, w, h, a] of [[80, 3, 149, 34, 11, 0.6], [74, 8, 148, 22, 9, 0.3]] as const) dunst(k, x, y, z, w, h, a);
  const w = rng(505);
  for (let i = 0; i < 60; i++) {
    const x = 54 + w() * 52, y = 1 + w() * 24;
    if (Math.abs(x - 80) < 4.6 || (x > 70.6 && x < 76) || Math.abs(x - 87) < 1.2) continue;
    strauch(k, x, y, 152.6 - w() * 1.6 + Math.abs(x - 80) * 0.06, 2.2 + w() * 2.6, i + 700);
  }
  waldhang(k, [[60, 161], [86, 161]], 26.4, 9, 24, 61, 1.6);
  waldhang(k, [[20, 170], [58, 160]], 16, 10, 0, 71, 1);
  waldhang(k, [[102, 160], [140, 170]], 16, 10, 0, 72, 1);
  // Talschluss im Norden: enges grünes Tal
  waldhang(k, [[110, -40], [50, -40]], 5, 12, -0.3, 62, 0.9);
  waldhang(k, [[124, -66], [36, -66]], 12, 16, 3, 63, 0.9);
  for (const [x, y, z, ww, h, a] of [[80, 2.5, -20, 60, 9, 0.2], [76, 6, -46, 70, 14, 0.2]] as const) dunst(k, x, y, z, ww, h, a);
  // Waldrand über den Terrassen, an den Enden bis zum Boden
  waldhang(k, [[-60, -58], [-58, 182]], 14, 12, 6, 64, 0.9);
  waldhang(k, [[X + 58, 182], [X + 60, -58]], 14, 12, 6, 65, 0.9);
  waldhang(k, [[-66, 174], [58, 170]], 10, 13, 0, 66, 0.9);
  waldhang(k, [[102, 170], [X + 66, 174]], 10, 13, 0, 67, 0.9);
  waldhang(k, [[52, -46], [-66, -50]], 10, 13, 0, 68, 0.9);
  waldhang(k, [[X + 66, -50], [108, -46]], 10, 13, 0, 69, 0.9);
  for (let i = 0; i < 26; i++) farCoconut(k, (i % 2 ? -1 : 1) * (105 + r() * 30) + 80, 13 + r() * 3, -30 + r() * 180, 12 + r() * 6, i + 40);
  // Der Regenwald reicht in Streifen bis in die oberen Terrassen hinunter
  for (const [d, h] of [[27, 4.2], [46, 8]] as const) { // unter und hinter den Baumhäusern (x bis 38 m vom Rand, Boden ab 13,6 m)
    const y = 2.2 + Math.floor((d - 5.3) / 4.4) * 1.25;
    jungleWall(k, [[-d, -30], [-d, 156]], y - 0.4, h, 80 + d, 0.25); jungleWall(k, [[X + d, 156], [X + d, -30]], y - 0.4, h, 81 + d, 0.25);
    for (const [a, b] of [[-4, 50], [110, X + 4]] as const) { jungleWall(k, [[b, -d], [a, -d]], y - 1.8, h, 82 + d + a, 0.25); jungleWall(k, [[a, 124 + d], [b, 124 + d]], y - 2.2, h, 83 + d + a, 0.25); }
  }
  // Schwaden zwischen Hang und Wald
  for (let i = 0; i < 6; i++) dunst(k, i % 2 ? -38 - r() * 14 : X + 38 + r() * 14, 10 + r() * 4, i * 28 - 14, 70, 10, 0.12);
  for (const [x, z] of [[92, 66], [70, 94]] as const) dunst(k, x, 1.4, z, 30, 3.6, 0.13);
  // Feldhütten in den Terrassen
  for (const [x, y, z, yaw] of [[-25, 7.4, 34, 90], [-34, 10, 92, 90], [X + 26, 7.6, 46, 270], [X + 34, 10, 100, 270], [30, 5.6, -24, 0], [128, 5.4, 146, 180]] as const) {
    const f = at(x, y, z, yaw);
    thatchHip(k, f, -1.8, 1.8, -2.8, 0, 2.5, 1.6, 0.7);
    for (const [a, d] of [[-1.6, -0.2], [1.6, -0.2], [-1.6, -2.6], [1.6, -2.6]] as const) k.tube('bambooPole', [f.p(a, -1.5, d), f.p(a, 2.7, d)], 0.06, 6, '#c4a468');
    k.box('teak', f, -1.7, 1.7, 0.4, 0.5, -2.7, -0.1, '#a5835e', '');
  }
  hills(k, 80, 62, 170, 340, (a) => 34 + 13 * Math.sin(a * 2 + 0.4) + 7 * Math.sin(a * 5 + 1), 43, 'hillGreen');
}

export function dressUbud(k: Kit, built: BuiltLevel): void {
  hang(k, 1);
  hang(k, -1);
  kaffeehaus(k);
  werkstatt(k);
  tische(k);
  bruecke(k);
  bach(k);
  tal(k, built);
  rampen(k);
  umland(k);
}
