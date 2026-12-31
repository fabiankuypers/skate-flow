/**
 * src/look/themes/cangguDress.ts: was in Canggu wo steht. Süden = Meer, Promenade z 50 bis 88 auf 0 m, Gasse und Läden nördlich
 * davon auf 1,5 m, Dächer auf 4,5 m. Frei bleiben die Spuren z = 11, 26, 31, 75, 80, 85, x = 20, 68, 116, 164, beide Diagonalen und
 * alle Kurven, bis 5 m über dem Boden (tests/lookOrte.test.ts).
 */

import { flaschenbord, glaeser, kasse, kuehlschrank, muehle, obst, siebtraeger, zapfsaeule } from '../gastro';
import { dickicht } from '../weit/dickicht';
import type { BuiltLevel } from '../../levels/types';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import {
  aBoard, bale, bambooArch, bankWear, beanbag, bed, berg, bulb, court, waveBand, cableRun, cargo, chair, disc, drift, featherFlag, foodCart, frieze, islandPole, lampion, laundry, leaningBoards, lightChain,
  onQuarter, paintedWall, panel, pennants, pot, rampMural, rampWear, ropeCoil, scooter, shopfront, stains, surfboard, thatchHip, type Quarter,
} from '../ortBau';
import { wohnung } from './cangguWohnung';
import { mural, placeAspect, placeSign } from '../ortKunst';
import { acUnit, crate, dish, downspout, facade, patch, trashCan, tuft, ventPipe, wallAc, waterTank } from '../parts';
import { leadTo } from '../rails';
import type { CutRect } from '../theme';
import { hills } from '../town';
import { at, bungalow, daybed, leanTo, longboat, marketStall, parasol, roof, stoneWall, stool, stringLights, surfRack, table, warung } from '../tropenBau';
import { bananaPlant, beach, bougainvillea, clump, coconut, farCoconut, fernBush, frangipani, greenBelt, jungleWall, riceField, sea } from '../tropenFlora';

const Y = 1.5, DACH = 4.5, SAND: Tint = '#cfc6ba', DRIFT: Tint = '#6a6158';
const TEALW = '#4f9a94', ROT = '#b5483a', SENF = '#d6a344', CREME = '#e9dfc6', BLAU = '#4a7fa3', ROSA = '#d58a78';

const cut = (facing: CutRect['facing'], at_: number, a: readonly [number, number], b: readonly [number, number]): CutRect => ({ facing, at: at_, a, b });
/** Wände, die durch Läden, Clubfront, Villa und die bemalte Stufe ersetzt werden. */
export const CANGGU_CUTS: readonly CutRect[] = [
  cut('west', 50, [4, 18], [0, DACH]), cut('east', 74, [4, 18], [0, DACH]), cut('west', 80, [4, 18], [0, DACH]),
  cut('south', 18, [50, 74], [0, DACH]), cut('south', 18, [80, 102], [0, DACH]), cut('south', 18, [102, 120], [0, 3]),
  cut('north', 34, [53, 62], [0, 5.5]), cut('south', 44, [53, 62], [0, 5.5]), cut('east', 62, [34, 44], [0, 5.5]), cut('west', 53, [34, 44], [0, 5.5]),
  cut('south', 50, [80, 104], [0, DACH]), cut('north', 38, [80, 104], [0, DACH]), cut('south', 50, [0, 110], [0, Y]), cut('south', 58, [110, 184], [0, Y]),
  ...(['north', 'south'] as const).map((f) => cut(f, f === 'north' ? 34 : 52, [140, 158], [0, 7.5])), ...(['west', 'east'] as const).map((f) => cut(f, f === 'west' ? 140 : 158, [34, 52], [0, 7.5])),
];

// --- Warung-Zeile im Norden -------------------------------------------------------------------------------------------------------------

function warungZeile(k: Kit): void {
  // Haus West (x 50 bis 74): vier Läden zwischen gestrichenen Pfeilern
  const w = new Frame([50, Y, 18], SOUTH), e = new Frame([80, Y, 18], SOUTH);
  const pier = (f: Frame, a0: number, a1: number, t: Tint, h = 3): void => paintedWall(k, f.at(a0, 0), a1 - a0, h, t, { plinth: scale(t, 0.62) });
  const top = (f: Frame, a0: number, a1: number, t: Tint, y = 2.55): void => k.quad('stucco', [f.p(a0, y, 0), f.p(a1, y, 0), f.p(a1, 3, 0), f.p(a0, 3, 0)], t, [a0, y]);
  pier(w, 0, 0.7, TEALW);
  shopfront(k, w.at(0.7, 0), 5.2, 2.55, { kind: 'warung', tint: TEALW, seed: 1, roof: { out: 1.9, mat: 'corrRust', y0: 2.66, y1: 2.2 } });
  top(w, 0, 6.4, TEALW);
  pier(w, 5.9, 6.9, CREME);
  shopfront(k, w.at(6.9, 0), 4.4, 2.55, { kind: 'kopi', tint: '#7a4a30', seed: 2, roof: { out: 1.7, mat: 'cloth', y0: 2.72, y1: 2.24, tint: '#8a3b2c' } });
  top(w, 6.4, 11.8, CREME);
  pier(w, 11.3, 12.7, CREME);
  k.decal(w, 12, 0.5, 1.0, 'paste');
  shopfront(k, w.at(12.7, 0), 4.6, 2.55, { kind: 'kram', tint: SENF, seed: 3, roof: { out: 1.9, mat: 'corr', y0: 2.66, y1: 2.16, tint: '#7fa9a8' } });
  top(w, 11.8, 17.6, SENF);
  pier(w, 17.3, 18.5, SENF);
  shopfront(k, w.at(18.5, 0), 4.8, 2.55, { kind: 'buah', tint: '#6f9a4a', seed: 4, roof: { out: 1.7, mat: 'cloth', y0: 2.72, y1: 2.24, tint: '#5f8f3f' } });
  top(w, 17.6, 24, '#c9d3a4');
  pier(w, 23.3, 24, '#c9d3a4');
  // Schilder auf Stützen vor der Traufe, Oberkante unter dem Dach
  for (const [f, a, s, n] of [[w, 3.3, 3.2, 'warung'], [w, 9.1, 1.7, 'kopi'], [w, 20.9, 1.7, 'buah'], [e, 3.2, 1.7, 'nasi'], [e, 18.4, 1.7, 'laundry']] as const) placeSign(k, 'canggu', f, a, 2.3, Math.min(s, 0.64 * placeAspect('canggu', n)), n, { d: 1.92, thick: 0.05 });
  placeSign(k, 'canggu', w, 15, 2.3, Math.min(1.5, 0.64 * placeAspect('canggu', 'motor')), 'motor', { d: 1.92, thick: 0.05 });

  // Haus Mitte (x 80 bis 102)
  pier(e, 0, 0.6, ROT);
  shopfront(k, e.at(0.6, 0), 5.2, 2.55, { kind: 'warung', tint: ROT, seed: 6, roof: { out: 1.9, mat: 'corrRust', y0: 2.66, y1: 2.2 } });
  top(e, 0, 6.6, ROT);
  pier(e, 5.8, 7.4, BLAU);
  // Reparaturwerkstatt: halb offenes Tor
  facade(k, e.at(7.4, 0), 6.4, 3, { wall: 'stucco', tint: BLAU, depth: 0.3, bays: [{ kind: 'shutter', a0: 0.4, a1: 4.4, y0: 0.05, y1: 2.45, trim: '#c9d0c4', open: 0.42 }, { kind: 'door', a0: 5.0, a1: 5.9, y0: 0.05, y1: 2.15, trim: '#d8c49a' }], plinth: { h: 0.45, mat: 'stucco', tint: '#35596f' } }, 3);
  top(e, 6.6, 7.4, BLAU);
  leanTo(k, e, 7.2, 12.6, 0.02, 1.8, 2.72, 2.3, 'corr', '#9fb0a8');
  for (const a of [7.4, 12.4]) k.tube('galv', [e.p(a, 0, 1.7), e.p(a, 2.32, 1.7)], 0.035, 6, '#b7b0a2');
  k.decal(e, 13.4, 0.5, 0.9, 'paste');
  pier(e, 13.8, 14.6, CREME);
  shopfront(k, e.at(14.6, 0), 6.6, 2.55, { kind: 'kram', tint: BLAU, seed: 8, roof: { out: 1.8, mat: 'cloth', y0: 2.72, y1: 2.24, tint: '#3f7fa0' } });
  top(e, 13.8, 22, CREME);
  pier(e, 21.2, 22, CREME);

  // Niedriges Haus (x 102 bis 120, nur 1,5 m hoch): gekachelter Sockel mit Fries, davor Marktstände
  const l = new Frame([102, Y, 18], SOUTH);
  paintedWall(k, l, 18, 1.5, '#d9c7a0', { plinth: '#8a4a38', plinthH: 0.3 });
  frieze(k, 'canggu', l, 0.4, 17.6, 0.34, 1.42, 'daun', 0.1, 0.62);
  // Leuchtende Kante am Tresen: Hier geht die Linie zwischen den beiden Zäunen weiter
  k.box('paint', new Frame([93, Y, 24.8], SOUTH), 0, 11, 0.4, 0.505, -0.12, 0.012, '#ffb52e', '');
  marketStall(k, at(107.6, Y, 20.6, 0), { w: 3.4, stripe: ['#c9502f', '#efe6d2'], seed: 3 });
  marketStall(k, at(112.0, Y, 20.7, 2), { w: 3, stripe: ['#3f8f8a', '#efe6d2'], seed: 4 });
  cargo(k, 114.6, Y, 19.4, 10, 'nuesse', 5);
  // Vorplatz: jeder Laden hat seinen eigenen Boden
  for (const [x0, x1, m, t] of [[50, 56.4, 'paras', '#ffffff'], [56.4, 61.8, 'teakDeck', '#e8d8c0'], [61.8, 67.6, 'concFloor', '#ffffff'], [67.6, 74, 'cobble', '#ffffff'], [80, 86.6, 'paver', '#ffffff'], [86.6, 93.8, 'concFloor', '#ffffff'], [93.8, 102, 'paras', '#d9cdb8'], [102, 120, 'cobble', '#ffffff']] as const) panel(k, m, x0, 18, x1, 22.3, Y, t, { rim: '#cfc4b0', rimMat: 'paras' });

  const tisch: [number, number, number][] = [[52.6, 20.4, 1], [55.0, 20.3, 2], [58.4, 20.5, 3], [60.7, 20.2, 4], [69.7, 20.4, 5], [82.4, 20.4, 7], [85.2, 20.3, 8], [98.6, 21, 9]];
  for (const [x, z, s] of tisch) table(k, x, Y, z, s * 7 - 20, s);
  chair(k, 64.2, Y, 20.9, 20, '#c8382e');
  chair(k, 65.3, Y, 21.1, -25, '#e8e2d0');
  aBoard(k, 'canggu', 57.0, Y, 21.9, 12, 'tafel1');
  aBoard(k, 'canggu', 72.8, Y, 20.9, -14, 'tafel1');
  for (const [x, z, y, c] of [[88.4, 20.6, 200, '#c9502f'], [90.3, 20.8, 188, '#e8e2d0'], [92.4, 20.7, 172, '#2f7f8a']] as const) scooter(k, x, Y, z, y, c);
  for (const [x, z] of [[87.4, 18.6], [93.2, 18.7]] as const) for (let i = 0; i < 3; i++) k.tube('dark', [[x, Y + i * 0.17, z], [x, Y + i * 0.17 + 0.15, z]], 0.31, 12, '#252220');
  for (const [x, z, n] of [[50.6, 22, 0], [61.9, 21, 1], [67.7, 21, 2], [80.3, 21.1, 3], [93.9, 21.8, 4], [101.5, 21.6, 5]] as const) {
    pot(k, x, Y, z, 0.26, n % 2 ? '#a5603c' : '#3f6f78');
    if (n % 3 === 0) fernBush(k, x, Y + 0.4, z, 0.7, n + 1);
    else clump(k, x, Y + 0.4, z, 0.9, n + 1, n % 3 === 1 ? 'broad' : 'bougain');
  }
  for (const [x, z] of [[62.3, 19.0], [100.9, 18.8]] as const) cargo(k, x, Y, z, 88, x < 80 ? 'kanister' : 'kisten', x);
  pennants(k, [50.2, Y + 2.9, 20.2], [73.8, Y + 2.9, 20.4], 0.35, [ROT, CREME, TEALW, SENF]);
  lightChain(k, [80.2, Y + 2.9, 20.3], [101.8, Y + 2.9, 20.4], 0.4, { gap: 0.9, every: 6, power: 0.5, halo: 0.2 });

  // Lücke unter dem Sonnensegel: Seitenwände, Kisten, Wäsche
  paintedWall(k, new Frame([74, Y, 18], EAST), 14, 3, '#c9d3a4', { plinth: '#7a8a5a' });
  paintedWall(k, new Frame([80, Y, 4], WEST), 14, 3, ROT, { plinth: '#7a2f28' });
  const wz = new Frame([50, Y, 4], WEST);
  paintedWall(k, wz, 14, 3, '#dccbaa', { plinth: TEALW });
  mural(k, 'canggu', wz, 8.6, 0.15, 6.4, 'matahari');
  wallAc(k, wz, 2.2, 2.2);
  downspout(k, wz, 13.6, 0, 2.9);
  cargo(k, 75.2, Y, 15.8, 90, 'kisten', 11);
  cargo(k, 78.6, Y, 14.2, 84, 'saecke', 12);
  crate(k, 77.6, Y, 16.8, 0.6, 20);
  // Segel: farbige Bahnen auf der Fläche des Levels, Ösen und Spannseile
  const S = (x: number): number => DACH - ((DACH - 3.3) * (x - 74)) / 6;
  for (let i = 0; i < 6; i++) k.quad('cloth', [[74 + i, S(74 + i) + 0.012, 16], [75 + i, S(75 + i) + 0.012, 16], [75 + i, S(75 + i) + 0.012, 6], [74 + i, S(74 + i) + 0.012, 6]], i % 2 ? '#efe4cc' : '#d9743f', [i, 0], { shadow: false });
  for (const [z, q] of [[6, 4.6], [16, 17.4]] as const) for (const x of [74, 80]) k.wire([x, S(x), z], [x + (x < 77 ? -0.8 : 0.8), 4.4, q], 0.02, 0.018, '#e8dcc0');
}

/** Dächer der Zeile: nur neben der Spur z = 11. */
function daecher(k: Kit): void {
  const y = DACH + 0.005;
  waterTank(k, 52.2, y, 6, 0.75, 1.2, 1.2);
  k.tube('paint', [[56.4, y, 5.4], [56.4, y + 1.3, 5.4], [56.4, y + 1.5, 5.4]], [0.55, 0.55, 0.2], 14, '#d9702f');
  laundry(k, [58.5, y + 1.9, 5.2], [66.5, y + 1.85, 5.6], 2);
  for (const x of [58.5, 66.5]) k.tube('bambooPole', [[x, y, x < 60 ? 5.2 : 5.6], [x, y + 1.95, x < 60 ? 5.2 : 5.6]], 0.035, 6, '#cfae6e');
  dish(k, 70.6, y, 5.6, 0.6, 200);
  dish(k, 88.2, y, 5.2, 0.7, 170);
  acUnit(k, 52.4, y, 15.8, 0.8, 90);
  acUnit(k, 72.2, y, 16.4, 0.7);
  ventPipe(k, 55.2, y, 16.6, 0.7, 0.07);
  ventPipe(k, 82.8, y, 16.8, 0.75, 0.07);
  k.tube('paint', [[84.6, y, 5.6], [84.6, y + 1.3, 5.6], [84.6, y + 1.5, 5.6]], [0.55, 0.55, 0.2], 14, '#3a6fa0');
  acUnit(k, 98.6, y, 16.4, 0.8);
  laundry(k, [91, y + 1.8, 5.3], [99, y + 1.85, 5.3], 7);
  for (const x of [91, 99]) k.tube('bambooPole', [[x, y, 5.3], [x, y + 1.9, 5.3]], 0.035, 6, '#cfae6e');
  for (const [x, z] of [[59.4, 16.8], [61, 17], [62.4, 16.7], [87, 16.9], [88.6, 16.8], [94.5, 5.4], [68.6, 16.9]] as const) {
    pot(k, x, y, z, 0.24, x % 2 > 1 ? '#a5603c' : '#d9cfb8');
    clump(k, x, y + 0.36, z, 0.8, x, x % 3 > 1.4 ? 'bougain' : 'broad');
  }
  for (const [x, z, w, d, t] of [[60, 11, 7, 3, '#a8a294'], [67, 8.4, 4, 2.4, '#8a5a48'], [92, 11.6, 9, 3.4, '#b9b2a2'], [84, 8.8, 4, 3, '#6f9a96'], [111, 9, 8, 3, '#a59b88']] as const) patch(k, x, x > 102 ? 3.005 : y, z, w, d, x % 7 - 3, t);
  stains(k, 53.5, 7, 71, 15, y, 7, 3, ['crack', 'oil', 'skid']);
  stains(k, 81, 7, 101, 15, y, 7, 4, ['crack', 'oil', 'skid']);
  stains(k, 105, 6, 116.5, 13, 3.005, 5, 5, ['crack', 'skid']);
  // Dach auf 3 m: Kisten und Schirm hinten
  cargo(k, 106, 3.005, 5.4, 4, 'leer', 3);
  cargo(k, 116, 3.005, 5.6, 80, 'kisten', 4);
}

// --- Block West: Surfladen, Bungalow, Garten ------------------------------------------------------------------------------------------------

function surfladen(k: Kit): void {
  const n = new Frame([62, Y, 34], NORTH), h = 4;
  paintedWall(k, n, 0.5, h, '#e6ddc6', { plinth: TEALW });
  paintedWall(k, n.at(8.5, 0), 0.5, h, '#e6ddc6', { plinth: TEALW });
  shopfront(k, n.at(0.5, 0), 8, 2.7, { kind: 'surf', tint: '#e6ddc6', seed: 12, depth: 2.8 });
  k.quad('stucco', [n.p(0, 2.7, 0), n.p(9, 2.7, 0), n.p(9, h, 0), n.p(0, h, 0)], '#2f7f80');
  placeSign(k, 'canggu', n, 4.5, 2.84, 5.2, 'surf', { thick: 0.09 });
  // schmales Vordach aus Bambus
  leanTo(k, n, -0.2, 9.2, 0.02, 0.85, 2.84, 2.62, 'thatch', '#a58c62');
  surfRack(k, n.at(7.3, 0, 0.45), 2, 5);
  // Seiten
  const w = new Frame([53, Y, 34], WEST), o = new Frame([62, Y, 44], EAST), s = new Frame([53, Y, 44], SOUTH);
  paintedWall(k, w, 10, h, '#e6ddc6', { plinth: TEALW });
  mural(k, 'canggu', w, 5, 0.35, 5.2, 'gecko');
  paintedWall(k, o, 10, h, '#e6ddc6', { plinth: TEALW });
  mural(k, 'canggu', o, 5, 0.5, 9.4, 'ombak', { h: 3 });
  wallAc(k, o, 1.2, 3.2);
  facade(k, s, 9, h, { wall: 'stucco', tint: '#e6ddc6', depth: 0.3, bays: [{ kind: 'shutter', a0: 0.8, a1: 4.2, y0: 0.05, y1: 2.6, trim: '#5f9a96', open: 0.55 }, { kind: 'window', a0: 5.4, a1: 7.6, y0: 1.0, y1: 2.3, trim: '#8a5f3c', sill: true }], plinth: { h: 0.45, mat: 'stucco', tint: TEALW } }, 7);
  leaningBoards(k, s, 5.3, 5, 4);
  downspout(k, s, 8.8, 0, 3.9);
  // Dach
  waterTank(k, 60.4, 5.505, 42.2, 0.7, 1.1, 0.9);
  acUnit(k, 54.6, 5.505, 42.6, 0.8);
  for (let i = 0; i < 4; i++) surfboard(k, [56 + i * 0.7, 5.62 + i * 0.03, 39], 2.2, ['#e2b33a', '#f0e8d6', '#2f8f94', '#d9623a'][i]!, [0, 0, 1], [1, 0, 0]);
}

/** Runde Grüninsel dicht bepflanzt, innen (frei) bleibt Platz für Hütte oder Boot. */
function gruen(k: Kit, x: number, z: number, r: number, y: number, seed: number, frei: number): void {
  dickicht(k, [x - r, z - r, x + r, z + r], y, (a, b) => { const d = Math.hypot(a - x, b - z); return Math.min(r - d, d - frei); }, seed, { abstand: 1.7, min: 0.3, dicht: 0.75, baum: 2.4 });
}

function blockWest(k: Kit): void {
  bungalow(k, at(32.8, Y, 42.6, 90), { w: 5, d: 4.4, raise: 0.6, roof: 'thatch', seed: 3 });
  for (const [x, z, h] of [[25.2, 36.2, 11], [32.4, 47.3, 9.5], [24.8, 47.6, 12]] as const) coconut(k, x, Y, z, h, x * 3);
  bananaPlant(k, 28.4, Y, 36.4, 3.0, 5);
  frangipani(k, 32.6, Y, 36.2, 3.4, 4);
  for (const [x, z, s] of [[24.4, 39.5, 1], [24.6, 44, 1.2], [33, 45, 0.9], [29.5, 47.8, 1.1], [27, 47.9, 1], [33.4, 37.6, 1]] as const) clump(k, x, Y, z, s, x + z, s > 1.05 ? 'bougain' : 'broad');
  scooter(k, 32.5, Y, 40.3, 60, '#3f8f8a', '#f0e8d6');
  disc(k, 'grass', 30.6, Y, 42.2, 6.2, '#ffffff', 0.01, 26, 0.06);
  gruen(k, 30.6, 42.2, 6.2, Y, 501, 3.4);
  // Reisbeet zwischen Quarterpipe und Gasse
  bed(k, 30, 13.8, 47.5, 22.2, Y, 0.34, 'mossWall', 'grass');
  riceField(k, 30.8, 14.6, 46.7, 21.4, Y + 0.33, 11, { spacing: 0.56 });
  for (const [x, z, h] of [[30.4, 14.2, 10.5], [47.2, 14.1, 12], [38.6, 14.1, 9]] as const) coconut(k, x, Y + 0.2, z, h, x);
  bale(k, at(43.6, Y + 0.3, 16.9, 180), 2.4, 2, '#e2b33a');
  // Ecke neben dem Surfladen
  scooter(k, 50.4, Y, 35.6, 330, '#e8e2d0', '#d9623a');
  scooter(k, 51.6, Y, 35.7, 336, '#26566a');
  trashCan(k, 49.2, Y, 34.9, '#3f6a4a');
}

// --- Block Mitte: Strandclub und Pool ----------------------------------------------------------------------------------------------------------

function strandclub(k: Kit): void {
  const f = new Frame([80, 0, 50], SOUTH), W = 24, H = 3.95, D = 3.4;
  // Raum
  k.quad('teakDeck', [f.p(0, 0.14, -0.3), f.p(W, 0.14, -0.3), f.p(W, 0.14, -D), f.p(0, 0.14, -D)], '#ffffff');
  k.box('paras', f, 0, W, 0, 0.14, -0.3, 0.05, '#e2d8c6', 'b');
  k.quad('weave', [f.p(0, 0.14, -D), f.p(W, 0.14, -D), f.p(W, H, -D), f.p(0, H, -D)], '#f0d9ae');
  k.quad('weave', [f.p(0, H, -D), f.p(W, H, -D), f.p(W, H, -0.2), f.p(0, H, -0.2)], '#b9935e');
  k.quad('lavaStone', [f.p(0, 0, 0), f.p(0, 0, -D), f.p(0, H, -D), f.p(0, H, 0)], '#d8cfc4');
  k.quad('lavaStone', [f.p(W, 0, -D), f.p(W, 0, 0), f.p(W, H, 0), f.p(W, H, -D)], '#d8cfc4');
  k.box('teak', f, 0, W, H, DACH, -0.2, 0.02, '#a57c52', 'bt');
  for (let i = 0; i <= 6; i++) for (const e of [-0.1, 0.1]) k.tube('bambooPole', [f.p(0.3 + i * 3.9 + e, 0.1, -0.2), f.p(0.3 + i * 3.9 + e * 0.5, H, -0.2)], 0.075, 8, '#d8b878');
  // Bar mit Flaschen, Lampen, Hockern
  k.box('weave', f, 7.6, 16.4, 0.14, 1.18, -2.1, -1.5, '#caa268', 'b');
  k.box('teak', f, 7.4, 16.6, 1.18, 1.25, -2.2, -1.36, '#d0a577', '');
  const r = rng(77);
  for (const y of [1.5, 2.0, 2.5]) {
    for (const [a, b] of y < 2.3 ? [[7.8, 11.36], [12.74, 16.2]] as const : [[7.8, 16.2]] as const) {
      k.box('teak', f, a, b, y, y + 0.04, -D + 0.02, -D + 0.32, '#b0875c', ''); flaschenbord(k, f, a + 0.12, b - 0.1, y + 0.04, -D + 0.18, r);
    }
  }
  // Auf und hinter dem Tresen: Zapfsäule, Kaffeemaschine, Gläser, Obst, Kasse, Kühlschrank, Handtuch über der Kante
  kuehlschrank(k, f, 11.4, 0.14, -D + 0.36, 1.3, 2.0, '#2c4a44'); zapfsaeule(k, f, 9.6, 1.25, -1.72); siebtraeger(k, f, 13.4, 1.25, -1.6, '#8a2f22'); muehle(k, f, 14.35, 1.25, -1.62); kasse(k, f, 11.7, 1.25, -1.66);
  glaeser(k, f, 10.3, 1.25, -1.78, 12); glaeser(k, f, 14.8, 1.25, -1.8, 9, '#b8d0c8'); obst(k, f, 8.3, 1.25, -1.66, ['#e9a21f', '#d9d03a', '#7fae3a']); obst(k, f, 16, 1.25, -1.7, ['#e2622a', '#e9a21f']);
  for (const [a, t] of [[8.9, '#d9cbb0'], [12.6, '#c96a4a']] as const) k.box('cloth', f, a, a + 0.34, 0.86, 1.262, -1.36, -1.34, t);
  for (let a = 8.2; a < 16; a += 1.05) stool(k, ...f.p(a, 0.46, -0.95), '#8a6a48');
  for (const a of [8.6, 10.8, 13.2, 15.4]) lampion(k, f.p(a, 2.95 - (a % 2) * 0.2, -1.7), 0.27, '#ffd08a', 4);
  for (const a of [2.6, 5.2, 18.8, 21.6]) lampion(k, f.p(a, 3.0, -1.6), 0.36, '#ffc27a', 4.5);
  // Sofas links und rechts
  for (const [a, t] of [[1.2, '#e9dfc8'], [4.3, '#d9cbb0'], [17.6, '#e9dfc8'], [20.7, '#c96a4a']] as const) {
    k.box('teak', f, a, a + 2.4, 0.14, 0.42, -2.9, -2.0, '#a57c52');
    k.box('cloth', f, a + 0.05, a + 2.35, 0.42, 0.58, -2.85, -2.02, t);
    k.box('cloth', f, a + 0.05, a + 2.35, 0.58, 0.98, -2.95, -2.7, scale(t, 0.95));
    k.box('teak', f, a + 0.6, a + 1.8, 0.4, 0.46, -1.6, -1.0, '#b58a5e', '');
  }
  // Grasdach vor der Front und Schild
  leanTo(k, f, -0.4, W + 0.4, 0, 1.9, 4.35, 3.35, 'thatch', '#a58c62');
  for (let a = -0.4; a < W + 0.4; a += 0.42) k.poly('thatch', [f.p(a, 3.35 - 0.24 - 0.1 * Math.abs(Math.sin(a * 9)), 1.92), f.p(a + 0.43, 3.35 - 0.22 - 0.1 * Math.abs(Math.sin(a * 7)), 1.92), f.p(a + 0.43, 3.36, 1.9), f.p(a, 3.36, 1.9)], [[a, 0], [a + 0.4, 0], [a + 0.4, 0.3], [a, 0.3]], '#7a664a');
  placeSign(k, 'canggu', f, 12, 3.38, 4.0, 'klub', { d: 2.02, thick: 0.08, side: '#4a3424' });

  // Rückseite zur Gasse: Bambuslamellen, Eingang, Wandbild
  const g = new Frame([104, Y, 38], NORTH);
  paintedWall(k, g, 9.4, 3, '#dccbaa', { plinth: '#8a6b4a' });
  paintedWall(k, g.at(14, 0), W - 14, 3, '#dccbaa', { plinth: '#8a6b4a' });
  k.quad('stucco', [g.p(9.4, 2.88, 0), g.p(14, 2.88, 0), g.p(14, 3, 0), g.p(9.4, 3, 0)], '#dccbaa');
  for (let a = 0.2; a < 8.6; a += 0.21) k.tube('bambooPole', [g.p(a, 0.02, 0.08), g.p(a, 2.9 - 0.1 * Math.abs(Math.sin(a * 5)), 0.08)], 0.055, 6, scale('#cfae6e', 0.82 + 0.3 * Math.abs(Math.sin(a * 11))));
  mural(k, 'canggu', g, 18.6, 0.15, 6.6, 'matahari');
  facade(k, g.at(9.4, 0, 0.02), 4.6, 2.9, { wall: 'planks', tint: '#a57c52', depth: 0.35, bays: [{ kind: 'dark', a0: 1.2, a1: 3.4, y0: 0, y1: 2.3 }] }, 5);
  placeSign(k, 'canggu', g, 11.7, 2.36, 2.5, 'klub', { d: 0.05, thick: 0.08, side: '#4a3424' });
  for (const a of [10.2, 13.2]) {
    lampion(k, g.p(a, 1.9, 0.35), 0.2, '#ffc27a', 1.1);
    pot(k, ...g.p(a, 0, 0.5), 0.3, '#3a3633');
    fernBush(k, ...g.p(a, 0.46, 0.5), 0.8, a);
  }
  for (let i = 0; i < 6; i++) scooter(k, 72 + i * 1.05, Y, 36 + (i % 2) * 0.15, 356 + i * 2, [ROT, '#e8e2d0', '#26566a', SENF, '#2b2a28', '#8fb7a8'][i]!, i === 2 ? '#f0e8d6' : null);
  for (let i = 0; i < 4; i++) scooter(k, 83 + i * 1.1, Y, 35.6, 176 + i * 3, ['#d9d2c0', '#a53a30', '#3f8f8a', '#c9a23a'][i]!, i === 1 ? '#2f8f94' : null);
  panel(k, 'paras', 71, 34.4, 98, 38, Y, '#efe6d6', { rim: '#cfc4b0', rimMat: 'cobble' });

  // Terrasse um den Pool
  for (const [x0, z0, x1, z1] of [[76, 51.2, 81, 70.6], [103, 51.2, 108.4, 70.6], [81, 69, 103, 71.4], [81, 50, 103, 53]] as const) panel(k, 'teakDeck', x0, z0, x1, z1, 0, '#f0e2cc', { rim: '#d8cdb8', rimMat: 'paras' });
  for (const [x, z, s] of [[78, 55.6, 0], [78, 60, 1], [78, 64.4, 2]] as const) {
    daybed(k, x - 0.5, 0, z, 96);
    daybed(k, x - 0.5, 0, z + 1.1, 96);
    parasol(k, x - 0.9, 0, z + 0.55, 1.6, s % 2 ? 'thatch' : ['#efe6d2', '#d9743f'], s + 1);
  }
  for (const [x, z, s] of [[106, 55, 0], [106.2, 67, 2]] as const) {
    daybed(k, x + 0.4, 0, z, 264);
    daybed(k, x + 0.4, 0, z + 1.1, 264);
    parasol(k, x + 0.9, 0, z + 0.55, 1.6, s ? ['#efe6d2', '#3f8f8a'] : 'thatch', s + 5);
  }
  for (const [x, z, t, y] of [[80, 70.3, '#c9502f', 160], [82.4, 70.6, '#e2b33a', 190], [99, 70.5, '#2f7f8a', 170], [101.6, 70.4, '#e9dfc8', 200], [105.2, 61.6, '#e2b33a', 250], [105.3, 63.6, '#c9502f', 280]] as const) beanbag(k, x, 0, z, t, y);
  // Lichterketten hoch über dem Becken, an Masten außerhalb
  const mast: P3[] = [[76.6, 6.4, 52.4], [76.6, 6.4, 70], [107.6, 6.4, 70], [107.6, 6.4, 52.4]];
  for (const m of mast) k.tube('bambooPole', [[m[0], 0, m[2]], m], 0.08, 7, '#cfae6e');
  for (const [a, b] of [[0, 2], [1, 3], [0, 1], [1, 2], [2, 3]] as const) lightChain(k, mast[a]!, mast[b]!, a === 0 && b === 2 ? 0.9 : 0.7, { gap: 0.95, every: 8, power: 0.4, halo: 0.2 });
  for (const [x, z, h] of [[75.8, 53.4, 12], [109, 58.6, 11], [77.4, 69.6, 10], [108, 52.2, 13]] as const) coconut(k, x, 0, z, h, x + z, undefined, 0.12);
  // Pool: Fliesenband und Tiefenangabe an der Kante bleibt frei, nur Flecken im Becken
  aBoard(k, 'canggu', 84.5, 0, 70.6, 5, 'tafel2');
}

// --- Block Ost: Villa mit Garten ------------------------------------------------------------------------------------------------------------------

function villa(k: Kit): void {
  const T: Tint = '#ece3d0', wood = '#8a5f3c', H = 6;
  const plinth = { h: 0.7, mat: 'lavaStone' as const, tint: '#ffffff' as Tint }, bands = [{ y: 2.92, h: 0.22, out: 0.28, tint: '#a57c52' as Tint, mat: 'teak' as const }];
  const n = new Frame([158, Y, 34], NORTH), s = new Frame([140, Y, 52], SOUTH), w = new Frame([140, Y, 34], WEST), e = new Frame([158, Y, 52], EAST);
  const win = (a: number, l: number, y0: number, y1: number): { kind: 'window'; a0: number; a1: number; y0: number; y1: number; trim: Tint } => ({ kind: 'window', a0: a, a1: a + l, y0, y1, trim: wood });
  facade(k, n, 18, H, { wall: 'stucco', tint: T, depth: 0.45, plinth, bands, bays: [win(1.2, 3, 0.9, 2.5), { kind: 'shop', a0: 6, a1: 11.6, y0: 0.08, y1: 2.6, trim: wood, mullions: 5 }, win(13.2, 3.4, 0.9, 2.5), win(1.2, 3, 3.7, 5.4), { kind: 'shop', a0: 5.6, a1: 12, y0: 3.3, y1: 5.5, trim: wood, mullions: 5 }, win(13.6, 2.6, 3.7, 5.4)] }, 4);
  facade(k, s, 18, H, { wall: 'stucco', tint: T, depth: 0.45, plinth, bands, bays: [{ kind: 'shop', a0: 1.2, a1: 7.4, y0: 0.08, y1: 2.6, trim: wood, mullions: 5 }, { kind: 'shop', a0: 9.4, a1: 16.6, y0: 0.08, y1: 2.6, trim: wood, mullions: 6 }, { kind: 'shop', a0: 1.2, a1: 7.4, y0: 3.3, y1: 5.5, trim: wood, mullions: 5 }, { kind: 'shop', a0: 9.4, a1: 16.6, y0: 3.3, y1: 5.5, trim: wood, mullions: 6 }] }, 8);
  facade(k, w, 18, H, { wall: 'stucco', tint: T, depth: 0.45, plinth, bands, bays: [win(1.4, 2.2, 0.9, 2.5), win(14.2, 2.2, 0.9, 2.5), win(1.4, 2.2, 3.7, 5.4), win(14.2, 2.2, 3.7, 5.4)] }, 12);
  mural(k, 'canggu', w, 8.9, 0.8, 9.0, 'daun', { h: 4.9 });
  facade(k, e, 18, H, { wall: 'stucco', tint: T, depth: 0.45, plinth, bands, bays: [win(1.4, 2.2, 0.9, 2.5), win(7.8, 2.6, 3.7, 5.4), win(14.2, 2.2, 0.9, 2.5), win(14.2, 2.2, 3.7, 5.4)] }, 15);
  // Balkone nach Norden und Süden mit Stabgeländer
  for (const [f, a0, a1] of [[n, 5.2, 12.4], [s, 0.8, 17]] as const) {
    k.box('teak', f, a0, a1, 3.1, 3.24, 0, 1.15, '#a57c52', 'b');
    k.box('teak', f, a0, a1, 4.12, 4.19, 1.08, 1.15, '#8a5f3c', '');
    for (let a = a0 + 0.06; a < a1; a += 0.16) k.box('teak', f, a, a + 0.04, 3.24, 4.12, 1.09, 1.13, '#94683f', 'tu');
    for (const a of [a0 + 0.1, a1 - 0.1]) k.box('teak', f, a - 0.07, a + 0.07, 0, 3.1, 1.0, 1.14, '#8a5f3c', 'u');
    bougainvillea(k, f.p(a0 + 0.3, 3.3, 1.2), f.p(a0 + 2.6, 3.3, 1.2), 1.1, a0 * 7);
  }
  wohnung(k);
  // Vorgarten zur Gasse
  for (const [x, z, y] of [[153.8, 32.9 + 1.2, 1], [142, 33.6, 2]] as const) clump(k, x, Y, z - 0.4, 0.8, y, 'broad');
  for (const x of [140.6, 145, 147.4, 156.6]) {
    pot(k, x, Y, 33.5, 0.28, '#3a3633');
    fernBush(k, x, Y + 0.44, 33.5, 0.75, x);
  }
  // Garten im Westen: Reisbeete, Palmen, Ruhehütte
  disc(k, 'grass', 131.4, Y, 41.6, 8.2, '#ffffff', 0.01, 30, 0.05);
  gruen(k, 131.4, 41.6, 8.2, Y, 502, 0);
  bed(k, 126.4, 38.6, 138.4, 44.6, Y, 0.34, 'mossWall', 'grass');
  riceField(k, 127.2, 39.4, 137.6, 43.8, Y + 0.33, 17, { spacing: 0.56, ripe: true });
  bale(k, at(130, Y, 37.0, 180), 2.6, 2.2, '#2f7f8a');
  for (const [x, z, h] of [[126, 36.4, 12], [137.8, 36, 10], [128, 47.4, 9], [137.6, 47.8, 12.5], [133, 48.6, 11]] as const) coconut(k, x, Y, z, h, x + z);
  frangipani(k, 134.6, Y, 36.4, 3.6, 9);
  bananaPlant(k, 136.6, Y, 46, 3.6, 8);
  bananaPlant(k, 131.8, Y, 47, 3.2, 9);
  for (const [x, z, q] of [[138.8, 38, 1], [138.9, 42, 1.3], [138.8, 46, 1.1], [135, 48.8, 1], [129.6, 48.4, 1.2]] as const) clump(k, x, Y, z, q, x * z, q > 1.15 ? 'bougain' : 'broad');
  greenBelt(k, [159.2, 36.5], [159.2, 50.5], Y, 0.9, 8, 0);
}

function nordost(k: Kit): void {
  warung(k, at(129.4, Y, 20.2, 0), { w: 5, d: 3, roof: 'thatch', tint: '#c9604a', seed: 4 });
  table(k, 125.6, Y, 20.6, 10, 4);
  table(k, 133.2, Y, 20.8, -20, 5);
  coconut(k, 125.2, Y, 19.6 + 0.6, 11, 31, 200, 0.12);
  bananaPlant(k, 133.6, Y, 17.6, 3.4, 12);
  bed(k, 146.6, 10.4, 160, 21.6, Y, 0.34, 'mossWall', 'grass');
  riceField(k, 147.4, 11.2, 159.2, 20.8, Y + 0.33, 19, { spacing: 0.58 });
  bale(k, at(156.6, Y + 0.3, 14.2, 200), 2.4, 2, '#c9502f');
  for (const [x, z, h] of [[147, 10.9, 11], [159.4, 21.1, 12.5], [153.2, 10.8, 9.5]] as const) coconut(k, x, Y + 0.2, z, h, x * 2);
  frangipani(k, 147.4, Y + 0.2, 21, 3.2, 6);
}

// --- Promenade -------------------------------------------------------------------------------------------------------------------------------------

function promenade(k: Kit, built: BuiltLevel): void {
  // Stufe zwischen Promenade und Gasse: jedes Stück hat seinen eigenen Anstrich
  const wall = (x0: number, x1: number, z: number, t: Tint, mat: 'stucco' | 'mossWall' | 'lavaStone' | 'paras' = 'stucco'): Frame => {
    const f = new Frame([x0, 0, z], SOUTH);
    if (mat === 'stucco') paintedWall(k, f, x1 - x0, Y, t, { plinth: scale(t, 0.62), plinthH: 0.3 });
    else k.quad(mat, [f.p(0, 0, 0), f.p(x1 - x0, 0, 0), f.p(x1 - x0, Y, 0), f.p(0, Y, 0)], t);
    k.box('paras', f, 0, x1 - x0, Y - 0.14, Y - 0.004, 0, 0.07, '#e6dcc8', 'b');
    return f;
  };
  wall(0, 14, 50, '#ffffff', 'mossWall');
  const a = wall(26, 44, 50, '#2f7f80');
  frieze(k, 'canggu', a, 0.6, 17.4, 0.32, 1.32, 'daun', 0.08, 0.5);
  wall(58, 66, 50, SENF);
  wall(74, 80, 50, '#ffffff', 'lavaStone');
  wall(104, 110, 50, '#ffffff', 'lavaStone');
  const b = wall(134, 160, 58, ROSA);
  frieze(k, 'canggu', b, 0.8, 25.2, 0.3, 1.34, 'ombak', 0.02, 0.62);
  wall(172, 184, 58, '#ffffff', 'mossWall');
  for (const x of [14, 44, 74]) k.quad('coralConc', [[x, 0, 50], [x + (x === 14 ? 12 : x === 44 ? 14 : 0.01), 0, 50], [x + (x === 14 ? 12 : x === 44 ? 14 : 0.01), Y, 50], [x, Y, 50]], '#cfc6b4');
  // Treppe unter dem Geländer am zweiten Querweg
  const st = new Frame([62.6, 0, 50], SOUTH);
  for (let i = 0; i < 8; i++) k.box('paras', st, 0, 3.4, 0, Y - (i + 1) * 0.1875 + 0.1875 - 0.002, i * 0.42, (i + 1) * 0.42, i % 2 ? '#d9cfbd' : '#e6dcc8', 'bu');
  k.quad('paras', [st.p(0, 0, 0.012), st.p(3.4, 0, 0.012), st.p(3.4, Y, 0.012), st.p(0, Y, 0.012)], '#d9cfbd');

  // Beläge: breite Laufbänder in den Spuren, Querwege aus Pflaster, Dielen am Meer
  const bands: [number, number, 'concFloor' | 'paver' | 'teakDeck' | 'paras' | 'cobble', Tint][] = [
    [6.5, 15.4, 'paras', '#e8dcc4'], [24.6, 63.4, 'concFloor', '#ffffff'], [72.6, 111.4, 'paver', '#ffffff'], [120.6, 159.4, 'concFloor', '#ffffff'], [168.6, 178, 'paras', '#e8dcc4'],
  ];
  for (const [x0, x1, m, t] of bands) panel(k, m, x0, 73, x1, 82.2, 0, t, { rim: '#d9cfbc', rimMat: 'paras', rimW: 0.34 });
  // Wellenlinie zwischen den beiden Spuren, die Leitlinie der Promenade
  for (const [x0, x1] of [[7, 15], [25, 63], [73, 111], [121, 159]] as const) for (const [o, t, m] of [[-0.62, '#f2e9d6', 'concRaw'], [0.62, '#c9604a', 'concRaw']] as const) waveBand(k, m, x0, x1, 77.6 + o, 0.62, 9.5, 0.72, 0, t);
  for (const x of [20, 68, 116, 164]) panel(k, 'cobble', x - 4.4, x < 100 ? 55.1 : 63.1, x + 4.4, 87.2, 0, '#ffffff', { rim: '#e2d8c4', rimMat: 'paras', rimW: 0.28 });
  for (const [x0, x1] of [[24.6, 63.4], [72.6, 111.4], [120.6, 159.4], [168.6, 184]] as const) panel(k, 'teakDeck', x0, 82.6, x1, 87.1, 0, '#ddd2c0');
  for (const [x, z, w, d] of [[33, 86.4, 9, 1.6], [57, 86.9, 14, 1.4], [80, 86.6, 12, 1.8], [100, 86.2, 9, 1.4], [116, 86, 7, 3.6], [140, 86.5, 16, 1.6], [172, 86.3, 11, 2], [20, 85.6, 7, 4], [68, 86.4, 6, 2.6], [164, 85.8, 7, 3.4]] as const) drift(k, x, 0.012, z, w, d, (x % 9) - 4, DRIFT);
  // Querbänder im Plattenfeld vor dem Club
  for (const x of [78.6, 86.2, 97.8, 105.4]) panel(k, 'paras', x - 0.3, 73.34, x + 0.3, 81.86, 0, '#efe4d0', { lift: 0.006 });
  // Zuführungen zu den Geländern
  for (const id of ['C-P1', 'C-P3', 'C-WELLE']) leadTo(k, built, id, { mat: 'concRaw', tint: '#2f8f8a', width: [2.6, 1.3], line: '#efe6d2', lengthM: 7 });
  for (const [id, t] of [['C-P4', '#c9604a'], ['C-P5', '#c9604a']] as const) leadTo(k, built, id, { mat: 'concRaw', tint: t, width: [2.6, 1.3], line: '#efe6d2', lengthM: 7 }, true);
  stains(k, 8, 73.4, 60, 82, 0.012, 16, 21, ['skid', 'crack', 'oil', 'skid']);
  stains(k, 74, 73.4, 112, 82, 0.012, 12, 22, ['skid', 'crack', 'skid', 'litter']);
  stains(k, 121, 73.4, 176, 82, 0.012, 16, 23, ['skid', 'crack', 'oil', 'skid']);
  stains(k, 24, 56, 62, 72, 0.012, 7, 24, ['crack', 'oil', 'litter']);

  // Wiese zwischen den Querwegen (x 41 bis 55)
  bed(k, 41.4, 59.6, 55.2, 71.2, 0, 0.22, 'paras', 'grass');
  dickicht(k, [41.7, 59.9, 54.9, 70.9], 0.18, (x, z) => Math.min(Math.hypot((x - 48.3) / 1.15, z - 66) - 4, 3), 503, { abstand: 1.5, min: 0.2, dicht: 0.75, mass: 0.85 });
  for (const [x, z, h] of [[42.4, 60.8, 12], [54.2, 61, 10], [42.6, 70, 9.5], [54, 70.2, 13], [48.6, 60.6, 11]] as const) coconut(k, x, 0.1, z, h, x + z);
  for (const [x, z, t, y] of [[45, 66.4, '#c9502f', 150], [46.6, 67.3, '#e2b33a', 190], [49.6, 66.2, '#2f7f8a', 170], [51.4, 67.6, '#e9dfc8', 210], [47.4, 64.2, '#d58a78', 160]] as const) beanbag(k, x, 0.18, z, t, y);
  for (const [x, z, s] of [[45.8, 65.6, 1], [50.6, 65.8, 2]] as const) parasol(k, x, 0.18, z, 1.7, s === 1 ? ['#efe6d2', '#d9743f'] : ['#efe6d2', '#3f8f8a'], s);
  lightChain(k, [42.5, 5.6, 60.9], [54, 5.6, 70.1], 0.9, { every: 7, power: 0.4, halo: 0.2 });
  lightChain(k, [54.1, 5.6, 61.1], [42.7, 5.6, 69.9], 0.9, { every: 7, power: 0.4, halo: 0.2 });
  for (const [x, z] of [[41.9, 63], [41.8, 66.5], [55, 65], [48, 70.8], [51.4, 60.2]] as const) clump(k, x, 0.16, z, 0.8, x * z, x % 2 > 1 ? 'bougain' : 'broad');
  foodCart(k, at(40.0, 0, 70.8, 200), '#d8c23a', 3, ['#c8382e', '#efe6d2']);
  // Strandtor
  bambooArch(k, 'canggu', [59.4, 71.9], [59.4, 87.55], 0, 5.35, 'surf', 6.2);
  // Westlicher Garten mit der Pyramide
  coconut(k, 25.4, 0, 57.6, 12, 71, 200, 0.1);
  coconut(k, 25.2, 0, 71.4, 10.5, 72, 150, 0.1);
  marketStall(k, at(27.2, 0, 64.6, 90), { w: 3, stripe: ['#3f8f5a', '#efe6d2'], seed: 8 });
  cargo(k, 24.6, 0, 61.6, 85, 'nuesse', 9);
  for (const [x, z] of [[24.6, 59.8], [24.4, 69], [27.6, 72], [40.2, 56.4]] as const) clump(k, x, 0, z, 1, x + z, 'broad');
  patch(k, 34, 1.206, 62, 2.6, 2.4, 8, '#c9604a');

  // Osten: Beet an der Rampe, Rondell in der Kurve
  bed(k, 119.6, 65.2, 129.8, 71.4, 0, 0.36, 'mossWall', 'grass');
  // Feld = Abstand zur Beetkante, damit nichts in die Spur bei z = 73.5 hängt
  dickicht(k, [119.9, 65.5, 129.5, 71.1], 0.28, (x, z) => 0.5 + Math.min(x - 119.6, 129.8 - x, z - 65.2, 71.4 - z), 504, { abstand: 1.5, min: 0, dicht: 0.8, mass: 0.9 });
  for (const [x, z, h] of [[120.8, 66.2, 11], [128.6, 70.2, 12.5], [124.6, 68.4, 9]] as const) coconut(k, x, 0.2, z, h, x + z);
  greenBelt(k, [120.6, 65.9], [128.8, 65.9], 0.3, 4.6, 14, 0.06);
  placeSign(k, 'canggu', new Frame([121.4, 0.7, 71.55], SOUTH), 2.6, 0, 2, 'pantai', { thick: 0.08 });
  for (const q of [122.7, 125.3]) k.tube('teak', [[q, 0, 71.6], [q, 1.4, 71.6]], 0.05, 6, '#8a6a48');
  disc(k, 'cobble', 150, 0, 66, 9.8, '#ffffff', 0.011, 40);
  disc(k, 'grass', 150, 0, 66, 6.6, '#ffffff', 0.1, 34, 0.03);
  gruen(k, 150, 66, 6.5, 0.1, 505, 2.6);
  for (let i = 0; i < 30; i++) {
    const q = (i / 30) * 6.2832;
    k.block('lavaStone', 150 + Math.cos(q) * 6.7, 0, 66 + Math.sin(q) * 6.7, 1.3, 0.24, 0.36, '#ffffff', (-q * 180) / Math.PI + 90);
  }
  for (const [x, z, h] of [[148, 63.6, 14], [152.4, 65, 11.5], [149.6, 68.6, 12.5]] as const) coconut(k, x, 0.1, z, h, x + z, undefined, 0.14);
  longboat(k, at(150.6, 0.32, 66.2, 62), { len: 6, tint: '#e8e2d0', band: '#2f7fa0', canopy: null });
  for (const [x, z] of [[145.4, 66], [146.8, 69.6], [153.6, 69.4], [154.8, 64.4], [147, 61.8], [152, 61.4]] as const) clump(k, x, 0.1, z, 1.1, x * z, x % 2 > 1 ? 'bougain' : 'broad');
  for (const [x, z, t] of [[143.6, 61.4, '#c9502f'], [157.6, 60.4, '#2f7f8a']] as const) beanbag(k, x, 0, z, t, 180);
  leaningBoards(k, new Frame([135.4, 0, 58], SOUTH), 0, 4, 9);

  // Strandseite: Palmen, Fahnen, Surfständer, Kiosk
  for (const [x, z, h] of [[28.5, 84.4, 11], [41, 84.6, 13], [95, 84.6, 12.5], [109.5, 84.8, 10.5], [124.6, 84.6, 13], [137, 84.8, 11], [164.4, 84.6, 12], [174.6, 84.5, 10], [10.6, 84.6, 12]] as const) coconut(k, x, 0, z, h, x * 3 + 1, 95, 0.2);
  for (const [x, n] of [[36, 'fahne1'], [104, 'fahne2'], [112.4, 'fahne1'], [119.8, 'fahne2'], [152, 'fahne1'], [169.6, 'fahne2']] as const) featherFlag(k, 'canggu', x, 0, 84.9, 4.6, x < 60 ? 170 : 190, n);
  surfRack(k, at(99.6, 0, 84.9, 180), 6, 3);
  surfRack(k, at(131, 0, 84.9, 180), 7, 8);
  warung(k, at(146.4, 0, 83.4, 180), { w: 4.6, d: 2.1, roof: 'corrRust', tint: '#2f7f8a', seed: 9 });
  aBoard(k, 'canggu', 142.8, 0, 83.4, 168, 'tafel2');
  for (const [x, y] of [[172, 200], [173.3, 190]] as const) scooter(k, x, 0, 84.6, y, x > 173 ? '#e8e2d0' : ROT, x > 173 ? '#2f8f94' : '#e2b33a');
  table(k, 32.4, 0, 84.4, 10, 14);
  parasol(k, 32.4, 0, 84.4, 1.5, ['#efe6d2', '#c9502f'], 8);
  trashCan(k, 25.6, 0, 83.6, '#3f6a4a');
  trashCan(k, 122.2, 0, 83.6, '#3f6a4a');
}

// --- Gasse: Asphalt, Masten, Kabel ---------------------------------------------------------------------------------------------------------------------

function gasse(k: Kit, built: BuiltLevel): void {
  // Betonrinnen links und rechts der Fahrbahn, Pflaster an den Querwegen, geflickter Asphalt
  for (const x of [20, 68, 116, 164]) panel(k, 'cobble', x - 4, 22.4, x + 4, x < 100 ? 49.9 : 57.9, Y, '#ffffff', { rim: '#d9cfbc', rimMat: 'paras', rimW: 0.25 });
  for (const [x0, x1] of [[24, 64], [72, 112], [120, 160]] as const) {
    for (const z of [22.5, 33.2]) panel(k, 'coralConc', x0, z, x1, z + 0.55, Y, '#e2d8c6');
    k.quad('paint', [[x0 + 1, Y + 0.012, 28.56], [x1 - 1, Y + 0.012, 28.56], [x1 - 1, Y + 0.012, 28.44], [x0 + 1, Y + 0.012, 28.44]], '#c9c0a8', [0, 0], { shadow: false });
  }
  for (const [x, z, w, d, t] of [[31, 27, 5, 3.4, '#3f3c37'], [47, 30, 7, 2.6, '#8b8576'], [58, 26.4, 4, 3.6, '#3a3733'], [77, 25.4, 6, 2.8, '#8f897a'], [90, 30.4, 8, 3, '#3d3a35'], [106, 27, 5, 4, '#8b8576'], [128, 29, 9, 3.4, '#3f3c37'], [141, 25.6, 5, 2.6, '#8f897a'], [154, 30, 6, 3.4, '#3a3733']] as const) patch(k, x, Y + 0.004, z, w, d, (x % 5) - 2, t);
  stains(k, 24, 23.4, 64, 33, Y + 0.004, 14, 31, ['skid', 'crack', 'oil', 'manhole', 'litter']);
  stains(k, 72, 23.4, 112, 33, Y + 0.004, 14, 32, ['skid', 'crack', 'oil', 'grate', 'litter']);
  stains(k, 120, 23.4, 160, 33, Y + 0.004, 14, 33, ['skid', 'crack', 'oil', 'manhole', 'litter']);
  for (const id of ['C-W1', 'C-W3']) leadTo(k, built, id, { mat: 'concRaw', tint: '#d6a344', width: [2.4, 1.3], line: '#efe6d2', lengthM: 6 }, true);
  for (const id of ['C-O1', 'C-O2']) leadTo(k, built, id, { mat: 'concRaw', tint: '#2f8f8a', width: [2.4, 1.3], line: '#efe6d2', lengthM: 6 });
  // Bolzplatz am Schrägweg vor dem Surfladen
  panel(k, 'concFloor', 36, 33.9, 52.8, 49.6, Y, '#ffffff', { rim: '#d9cfbc', rimMat: 'paras', rimW: 0.28 });
  panel(k, 'concRaw', 38.6, 35.2, 48.6, 48.6, Y, '#5f9a86', { lift: 0.007 });
  court(k, 43.6, 41.9, 9, 12.4, Y, 0, '#efe6d2');
  stains(k, 38, 35, 50, 49, Y + 0.004, 8, 34, ['skid', 'crack', 'skid', 'litter']);
  // Masten südlich der Fahrbahn, Leitungen mindestens 6,5 m über der Gasse
  const poles = [[26.8, 34.2], [47.6, 34.6], [71.2, 34.3], [98.6, 34.2], [121.4, 34.4], [139.2, 33.2], [164.8, 34.6], [181.6, 60.2]] as const;
  const tops = poles.map(([x, z], i) => islandPole(k, x, i === 7 ? 0 : Y, z, i === 7 ? 11.5 : 9.6, i + 1, i % 3 === 1, i === 7 ? [-1, 0] : [0, -1]));
  for (let i = 0; i + 1 < tops.length; i++) cableRun(k, tops[i]!, tops[i + 1]!, i === 6 ? 4 : 9, i + 3, Y + 6.9);
  const drop = (t: P3, p: P3, n: number, s: number): void => cableRun(k, t, p, n, s, 0);
  drop(tops[1]!, [54, DACH + 4, 17], 5, 21);
  drop(tops[2]!, [73, DACH + 4, 17], 5, 22);
  drop(tops[3]!, [97, DACH + 4, 17], 5, 23);
  for (const x of [54, 73, 97]) k.tube('galv', [[x, DACH, 17], [x, DACH + 4.1, 17]], 0.05, 6, '#a9a698');
  drop(tops[1]!, [55, 7.4, 36], 3, 25);
  k.tube('galv', [[55, 5.5, 36], [55, 7.5, 36]], 0.04, 6, '#a9a698');
  pennants(k, [98.4, 9.0, 34.2], [97, 8.6, 17.1], 0.5, [ROT, CREME, TEALW, SENF]);
  pennants(k, [47.6, 9.0, 34.6], [54, 8.6, 17.1], 0.5, [SENF, CREME, ROT, BLAU]);
  // Müll, Pflanzen und Kisten am Südrand
  for (const [x, z] of [[63.4, 35.4], [100.6, 36.2], [124, 34.6]] as const) trashCan(k, x, Y, z, '#3f6a4a');
  for (let x = 25; x < 160; x += 3.7) if (Math.abs(x - 68) > 5 && Math.abs(x - 116) > 7 && x > 54 && Math.abs(x - 102.6) > 2) tuft(k, x, Y, 33.9 + (x % 1), 0.32, Math.round(x * 9), 'grassGreen');
}

// --- Rampen -------------------------------------------------------------------------------------------------------------------------------------------------

const Q_OST: Quarter = { facing: 'west', foot: 178, r: 3, y: 0 }, Q_OSTO: Quarter = { facing: 'west', foot: 178, r: 3, y: Y }, Q_WEST: Quarter = { facing: 'east', foot: 6.5, r: 3.5, y: 0 };
const Q_WESTO: Quarter = { facing: 'east', foot: 6, r: 3, y: Y }, Q_N: Quarter = { facing: 'south', foot: 6, r: 3, y: Y };

function rampen(k: Kit, built: BuiltLevel): void {
  bankWear(k, built, 1);
  rampWear(k, Q_OST, 63.4, 87.6, 1, 0.3, [75.5, 13.4]);
  rampMural(k, 'canggu', Q_OST, 75.5, 13.4, 'ombak', 0.08);
  rampWear(k, Q_OSTO, 18, 56, 2, 0.7, [28.5, 11]);
  rampMural(k, 'canggu', Q_OSTO, 28.5, 11, 'matahari', 0.06);
  rampWear(k, Q_WEST, 55.5, 87.5, 3, 0.5, [77.5, 11.6]);
  rampMural(k, 'canggu', Q_WEST, 77.5, 11.6, 'daun', 0.08);
  rampWear(k, Q_WESTO, 17.5, 48.5, 4, 0.7, [29, 6.4]);
  rampMural(k, 'canggu', Q_WESTO, 29, 6.4, 'gecko', 0.06);
  rampWear(k, Q_N, 17.5, 41.5, 5, 0.6);
  rampWear(k, Q_N, 140.5, 166.5, 6, 0.6, [152, 12]);
  rampMural(k, 'canggu', Q_N, 152, 12, 'ombak', 0.1);
  // Rückseiten nach außen und Stirnwände
  for (const [f, w, n, t] of [
    [wallFrame('west', 0, 55, 0, 88, 0), 33, 'daun', '#2f7f80'], [wallFrame('west', 0, 17, 0, 49, 0), 32, 'matahari', '#dccbaa'],
    [wallFrame('east', 184, 63, 184, 88, 0), 25, 'ombak', '#e6ddc6'], [wallFrame('east', 184, 17, 184, 57, 0), 40, 'gecko', '#d9c7a0'],
  ] as const) {
    const h = n === 'daun' ? 3.5 : n === 'ombak' ? 3 : 4.5;
    k.quad('stucco', [f.p(0, 0, 0.01), f.p(w, 0, 0.01), f.p(w, h, 0.01), f.p(0, h, 0.01)], t);
    mural(k, 'canggu', f, w / 2, 0.15, n === 'gecko' ? 6 : n === 'ombak' ? 9.6 : 7.6, n, { d: 0.03 });
  }
  void onQuarter;
}

// --- Strand, Meer und Umland -----------------------------------------------------------------------------------------------------------------------------------

function strand(k: Kit): void {
  const shore: [number, number][] = [[-320, 122], [-140, 117], [-60, 113], [0, 111.5], [0.1, 111.5], [50, 113], [100, 111.4], [150, 113.4], [200, 112], [260, 116], [360, 126]];
  beach(k, shore.map(([x]) => [x, x <= 0 || x >= 184 ? 90 : 99.6]), shore, -1.0, -1.62, SAND);
  sea(k, { shore: shore.map(([x, z]) => [x, z - 0.8]), out: [0, 1], y: -1.55, slope: 0.055 });
  for (const [x, z, w, d, y] of [[14, 91, 16, 4, 3], [40, 91.6, 20, 3.4, -4], [70, 91, 18, 4.4, 4], [98, 91.8, 18, 3, -3], [126, 91, 20, 4, 5], [154, 91.7, 18, 3.4, -4], [176, 91, 14, 4, 2]] as const) {
    // Sand auf der Rampe: liegt schräg
    const a: P3[] = [[x - w / 2, 0, z + d / 2], [x + w / 2, 0, z + d / 2], [x + w / 2, 0, z - d / 2], [x - w / 2, 0, z - d / 2]];
    k.poly('coat', a.map((p): P3 => [p[0] + (p[2] - z) * y * 0.06, -(Math.min(93, Math.max(88, p[2])) - 88) * 0.2 + 0.012, Math.min(93, Math.max(88, p[2]))]), [[0, 0], [1, 0], [1, 1], [0, 1]], DRIFT, { normal: [0, 0.98, 0.196], shadow: false });
  }
  // Sitzsäcke und Schirme in Reihen vor dem Club
  const t: Tint[] = ['#c9502f', '#e2b33a', '#2f7f8a', '#e9dfc8', '#d58a78'];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
    // Niemand stellt Sitzsäcke am Lineal auf: Reihen brechen auf, einzelne Plätze fehlen, zwei rücken zusammen
    const w = (q: number): number => { const s = Math.sin(i * 12.9 + j * 78.2 + q * 37.7) * 43758.5; return s - Math.floor(s) - 0.5; };
    if (w(1) > 0.34) continue;
    const x = 74 + (i + (i % 3 === 0 ? 0.45 : i % 3 === 2 ? -0.35 : 0)) * 4.4 + j * 1.4 + w(2) * 3, z = 95.4 + j * 2.6 + w(3) * 2.6, c = (i * 2 + j * 3 + Math.floor((w(4) + 0.5) * 3)) % 5;
    beanbag(k, x, -1, z, t[c]!, w(5) * 130);
    if (w(6) > -0.28) beanbag(k, x + 1.05 + w(7) * 0.5, -1, z + w(8) * 1.3, t[(c + (w(9) > 0.2 ? 2 : 0)) % 5]!, w(10) * 150);
    if (j === 0) parasol(k, x + 0.5 + w(11), -1, z - 0.7 + w(12) * 1.4, 1.25 + w(13) * 0.4, i % 3 === 2 ? 'thatch' : ['#efe6d2', t[i % 3]!], i);
  }
  // Auslegerboote
  for (const [x, z, y, c, b] of [[24, 96.6, 172, '#e8e2d0', '#2f7fa0'], [31.5, 97.6, 186, '#d9a23a', '#c8382e'], [47, 97.2, 178, '#3f8f8a', '#efe6d2']] as const) {
    const f = at(x, -0.86, z, y);
    longboat(k, f, { len: 6.4, tint: c, band: b, canopy: null });
    for (const e of [-1, 1]) {
      k.tube('bambooPole', [f.p(e * 2.1, 0.06, -2.4), f.p(e * 2.1, 0.02, 0), f.p(e * 2.1, 0.14, 2.6)], 0.065, 7, '#d8c08a');
      for (const d of [-1.3, 1.2]) k.tube('bambooPole', [f.p(0, 0.72, d), f.p(e * 1.3, 0.62, d), f.p(e * 2.1, 0.08, d)], 0.035, 6, '#b99a62');
    }
    ropeCoil(k, x + 1.4, -1, z - 2.6, 0.3);
  }
  // Volleyballnetz, Surfbretter im Sand, Treibholz
  for (const x of [126, 134.5]) k.tube('bambooPole', [[x, -1.1, 97.6], [x, 1.5, 97.6]], 0.05, 6, '#cfae6e');
  for (let i = 0; i <= 8; i++) k.wire([126, 0.6 + i * 0.1, 97.6], [134.5, 0.6 + i * 0.1, 97.6], 0.03, 0.006, '#e8e2d0');
  for (const [x, z, c] of [[60.5, 96.6, '#f0e8d6'], [61.4, 96.8, '#d9623a'], [118, 95.4, '#2f8f94'], [143, 96, '#e2b33a'], [144, 96.2, '#efe8d8'], [167, 95.6, '#c94a5a']] as const) surfboard(k, [x, 0.02, z], 2.1, c, [0.1, 0.99, 0.12], [1, -0.1, 0]);
  for (const [x, z, y] of [[8, 98, 20], [72, 101, -14], [152, 99.6, 8]] as const) k.tube('bark', [[x - 1.4, -0.95, z], [x, -0.85, z + y * 0.02], [x + 1.6, -0.98, z + y * 0.03]], [0.12, 0.15, 0.07], 7, '#a59684');
  for (const [x, n] of [[56, 'fahne2'], [122.6, 'fahne1'], [160, 'fahne2']] as const) featherFlag(k, 'canggu', x, -1, 94.2, 4.4, 180, n);
  // Mauer am Strandfuß bleibt Levelsache; Palmenreihe draußen
  const r = rng(61);
  for (const [a, b] of [[-150, -6], [190, 330]] as const) for (let x = a; x < b; x += 7 + r() * 8) coconut(k, x, -1.1, 91.6 + r() * 7, 9 + r() * 6, x * 3, 95, 0.26);
}

function umland(k: Kit): void {
  const g = (x0: number, z0: number, x1: number, z1: number, y: number): void => k.quad('grass', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], '#ffffff', [x0, z0], { shadow: false });
  g(-260, -260, 450, 0, 1.2);
  g(-260, 0, 0, 91, -0.04);
  g(184, 0, 450, 91, -0.04);
  // Böschung zwischen Wiese und Sand
  for (const [a, b] of [[-260, 0], [184, 450]] as const) k.quad('mossWall', [[a, -1.2, 91], [b, -1.2, 91], [b, -0.04, 91], [a, -0.04, 91]], '#ffffff', [a, 0], { shadow: false });
  // Reisfelder im Norden, dahinter Waldrand
  const r = rng(301);
  for (let x = -40; x < 220; x += 21) for (let i = 0; i < 3; i++) {
    const z1 = -2.2 - i * 11.5, d = 10.2, w = 19.6 - (i % 2) * 2, x0 = x + (i % 2) * 5 + r() * 2;
    riceField(k, x0, z1 - d, x0 + w, z1, 1.34 + i * 0.32, x + i * 7 + 60, { spacing: i === 0 ? 0.92 : 1.2, ripe: r() < 0.35, h: 0.7 });
  }
  for (const [x, z] of [[46, -6], [60, -13.4], [79, -5], [104, -13.5], [126, -5.4], [134, -13], [8, -6], [172, -7], [92, -25], [30, -25], [150, -25]] as const) coconut(k, x, 1.3, z - 0.6, 10 + (x % 5), x * 5);
  bale(k, at(88, 1.5, -13, 0), 3, 2.4);
  bale(k, at(131, 1.7, -24.6, 10), 3, 2.4, '#2f7f8a');
  thatchHip(k, at(20, 1.4, -14, 0), -2, 2, -3, 0, 2.6, 1.6, 0.7);
  for (const [a, d] of [[-1.8, -0.2], [1.8, -0.2], [-1.8, -2.8], [1.8, -2.8]] as const) k.tube('bambooPole', [[20 + a, 1.3, -14 + d], [20 + a, 4, -14 + d]], 0.06, 6, '#cfae6e');
  jungleWall(k, [[260, -44], [120, -48], [-90, -42]], 1.6, 10, 31, 0.8);
  // Dorf im Westen und Osten: Dächer zwischen Palmen
  greenBelt(k, [-3, 0], [-3, 88], 0, 4, 41);
  for (const [r, n] of [[[-13, -2, -2.4, 88], 506], [[186.4, -2, 197, 88], 507]] as const) dickicht(k, r, 0, () => 3.4, n, { abstand: 2.5, min: 0, dicht: 0.95, baum: 3, mass: 1.6 });
  greenBelt(k, [187, 88], [187, 0], 0, 4, 42);
  for (const [x, z, y, w, d, h, t] of [[-17, 12, 90, 9, 7, 5.4, '#ece3d0'], [-19, 30, 90, 11, 8, 6.4, '#d9c7a0'], [-17, 49, 90, 8, 7, 4.6, '#e0b49a'], [-20, 68, 90, 12, 8, 6.2, '#ece3d0'], [201, 14, 270, 10, 8, 6.2, '#ece3d0'], [203, 34, 270, 9, 7, 5, '#c9d3c0'], [200, 53, 270, 11, 8, 6.4, '#e6d2ac'], [203, 74, 270, 9, 7, 5.2, '#ece3d0']] as const) {
    if (k.zu(x, z, 7, h)) continue;
    const f = at(x, 0, z, y), hw = w / 2;
    for (const [q, l] of [[f.at(-hw, 0, 0), w], [f.right(hw, 0, 0), d], [f.left(-hw, 0, -d), d]] as const) facade(k, q, l, h, { wall: 'stucco', tint: t, depth: 0.3, bays: Array.from({ length: Math.floor(l / 2.8) }, (_, i) => [0.95, 3.9].filter((v) => v + 1.6 < h).map((v) => ({ kind: 'window' as const, a0: 0.8 + i * 2.8, a1: 2.2 + i * 2.8, y0: v, y1: v + 1.45, trim: '#8a5f3c' as Tint }))).flat() }, Math.round(z));
    roof(k, f, -hw, hw, -d, 0, { mat: 'roofTile', y: h, rise: 2.4, over: 1, ridge: 0.45, tint: '#c9a898' });
  }
  const p = rng(88);
  for (let z = 2; z < 86; z += 8.5) {
    coconut(k, -8 - p() * 5, 0, z + p() * 4, 10 + p() * 6, z * 7);
    coconut(k, 192 + p() * 5, 0, z + p() * 4, 10 + p() * 6, z * 7 + 3);
    farCoconut(k, -36 - p() * 14, 0, z, 14 + p() * 6, z);
    farCoconut(k, 222 + p() * 14, 0, z, 14 + p() * 6, z + 1);
  }
  jungleWall(k, [[-46, -50], [-50, 96]], -0.2, 11, 32, 0.9);
  jungleWall(k, [[236, 96], [232, -50]], -0.2, 11, 33, 0.9);
  // Vulkankegel im Nordosten über den Hügeln
  hills(k, 92, 20, 150, 300, (q) => (40 + 9 * Math.sin(q * 2 + 0.7)) * Math.min(1, Math.max(0.02, (q - 2.8) / 0.5)) * Math.min(1, Math.max(0.02, (6.62 - q) / 0.6)), 41, 'hillGreen', 160, 380, '#7d9468');
  berg(k, 226, -270, 185, 112, 7, 1.55, -2, '#74895f');
  void [stoneWall, stringLights, EAST, WEST, bulb];
}

export function dressCanggu(k: Kit, built: BuiltLevel): void {
  warungZeile(k);
  daecher(k);
  surfladen(k);
  blockWest(k);
  strandclub(k);
  villa(k);
  nordost(k);
  promenade(k, built);
  gasse(k, built);
  rampen(k, built);
  strand(k);
  umland(k);
}
