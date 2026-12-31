/**
 * src/look/weit/laternenbucht.ts: Tempelhügel im Norden, Reisterrassen im Osten, Altstadtdächer im Süden, Karstbucht im Westen (Geometrie in
 * src/levels/weit/laternenbucht.ts). Der Hügel fällt zu beiden Seiten in Wald mit kleinen Pagoden ab, im Westen beginnt gleich das Meer.
 */
import type { BuiltLevel } from '../../levels/types';
import { DAECHER, HUEGEL, KAIENDE, KARST, SCHILDKROETE, TEMPELHANG, tempelHoehe, TERRASSEN } from '../../levels/weit/laternenbucht';
import { Frame, NORTH, scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { ball, laundry, pennants } from '../ortBau';
import { bambus, carpet, inRect, laneField, strauch, strecke, streu, terrasse, topf, wob, type Field } from '../ortBauBali';
import { tuch } from '../ortBauThanu';
import {
  altstadtfront, bonsai, drachenkopf, drachenleib, dschunke, GOLD, korbboot, laternenboot, laternenleine, obergeschoss, pagode, raeucherspirale, ROT, schwimmhaus, SEIDE, seidenlaterne, steinlaterne, tempelhalle, hanghalle,
  tempeltor, ZIEGEL, ziegeldach,
} from '../ortBauViet';
import { tuft } from '../parts';
import { lotusplatte, MEER_Y } from '../themes/laternenbuchtDress';
import { hills } from '../town';
import { at } from '../tropenBau';
import { boulder, coconut, farCoconut, frangipani, riceField, riceTerraces } from '../tropenFlora';
import { dunst } from '../wasser';
import { felsgruen, felsmantel, flaeche, leinenSchmuck, seilbock, type Rechteck } from './bau';

const TAU = Math.PI * 2, WALD: Tint = '#aab58c';
const weich = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const reihe = (a: number, b: number, s: number): number[] => { const n = Math.round((b - a) / s); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
/** Jeder zweite Punkt reicht für lange Drachenkörper. */
const duenn = (p: readonly P3[]): P3[] => p.filter((_, i) => i % 2 === 0 || i === p.length - 1);
const punkte = (built: BuiltLevel, id: string): P3[] => built.rails.find((e) => e.id === id)!.points.map((p): P3 => [p.x, p.y, p.z]);

/** Karstturm wie in bau.ts, hier immer aus der Ferne gesehen: gleicher Fels, weniger Büsche. */
function karst(k: Kit, x: number, z: number, s: number, meer: number, seed: number): void {
  const r = rng(seed * 13 + 5), hoch = 2 + r() * 1.1;
  const teile = ([[0, 0, s, s * hoch], [s * (0.75 + r() * 0.35), s * (r() - 0.5), s * 0.72, s * hoch * (0.45 + r() * 0.3)]] as const).slice(0, s > 7.5 ? 2 : 1);
  for (const [q, [dx, dz, R, H]] of teile.entries()) {
    const n = q || s < 7.5 ? 15 : 22, rows = q || s < 7.5 ? 9 : 12, p = Array.from({ length: 6 }, () => r() * 6.283);
    const at = (i: number, j: number): P3 => {
      const a = ((i % n) / n) * 6.283, t = j / rows;
      // Senkrechte Rippen, Bänder in der Höhe, runde Kuppe; am Wasser eine Hohlkehle
      const rippe = 0.16 * Math.sin(a * 3 + p[0]!) + 0.11 * Math.sin(a * 5 + p[1]! + t * 1.6) + 0.07 * Math.sin(a * 9 + p[2]! + t * 3);
      const band = 0.05 * Math.sin(t * 17 + p[3]! + Math.sin(a * 2 + p[4]!) * 1.4), h = Math.sin((i % n) * 91.7 + j * 47.3 + seed) * 0.05;
      const w = R * (1 - 0.18 * t - 0.82 * t ** 6 - 0.2 * Math.exp(-t * 16) + (rippe + band + h) * (1 - t ** 6));
      return [x + dx + Math.cos(a) * w, meer - 1 + (H + 1) * (1 - (1 - t) ** 1.15) * (1 + (0.1 * Math.sin(a * 2 + p[5]!) + 0.05 * Math.sin(a * 5 + p[2]!)) * t * (1 - t ** 8)), z + dz + Math.sin(a) * w];
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const a = at(i + 1, j), b = at(i, j), c = at(i, j + 1), d = at(i + 1, j + 1), u = (i / n) * R * 6, u1 = ((i + 1) / n) * R * 6, v = (j / rows) * H, v1 = ((j + 1) / rows) * H, g = j < 1 ? 0.42 : 0.76 + r() * 0.32, f: Tint = [g, g * 0.98, g * 0.92];
      k.poly('limestone', [a, b, c], [[u1, v], [u, v], [u, v1]], f);
      if (j + 1 < rows) k.poly('limestone', [a, c, d], [[u1, v], [u, v1], [u1, v1]], f);
    }
    // Die Kuppe trägt dichten Wald, die Bänder darunter einzelne Büsche
    const krone = Math.round((5 + R * 0.8) * 0.58), m = krone + Math.round((3 + R * 0.7) * 0.32);
    for (let i = 0; i < m; i++) {
      const o = i < krone, e = at(Math.floor(r() * n), o ? rows - (i % 3) : Math.floor(rows * (0.3 + 0.5 * r())));
      strauch(k, e[0], e[1] - (o ? 0.2 : 0.7), e[2], Math.max(3.1, (o ? 0.34 : 0.22) * R + 1 + r() * 1.2), i + Math.round(x), r() < 0.2 ? 'fern' : 'broad', 1);
    }
    if (R > 7) farCoconut(k, x + dx + 1, meer + H * 0.94, z + dz, 6 + r() * 2, Math.round(x) + q);
  }
}

// --- Gelände -----------------------------------------------------------------------------------------------------------------------------------------

/** Rückenhöhe des Tempelhügels zu jedem z: unten der Park, oben der Hügel, dahinter steigt der Wald weiter. */
const ruecken = (z: number): number => (z > TEMPELHANG.z1 ? 3 : z > TEMPELHANG.z0 ? tempelHoehe(z) : HUEGEL + 3 * weich(-110, -113, z) + 9 * weich(-122, -175, z));
/** Land außerhalb der Fahrflächen. Im Westen fällt der Hügel ins Meer, im Osten in das Reistal. */
export const land = (x: number, z: number): number => {
  const w = 1.1 * Math.sin(x * 0.09 + z * 0.05) + 0.8 * Math.sin(z * 0.13 - x * 0.04);
  if (z > 132) {
    // Südküste: läuft flach ins Wasser und biegt in der Ferne nach Osten weg
    const hoch = -0.06 + 9 * weich(206, 320, z) * weich(-20, 60, x) + 30 * weich(210, 330, x) + 3 * w * weich(230, 300, z) * weich(10, 90, x), c = -22 + 1.6 * Math.sin(z * 0.11) + 190 * weich(300, 440, z) ** 2;
    return hoch - (hoch + 2.6) * weich(c + 7 + 40 * weich(300, 430, z), c - 5, x);
  }
  const ost = 26 * weich(262, 330, x) + 16 * weich(-110, -190, z);
  if (z > -6) return x < 156 ? -0.06 : Math.max(-0.06, ost);
  const r = ruecken(z), kueste = weich(-30, -20, x) * 2.2 - 2.4;
  if (x <= 44) return x < -14 && z > -16 ? -2 : kueste + r * weich(-26, 40, x) * (z > -14 ? 0.96 : 1) + w * weich(43, 34, x) * weich(-24, -4, x) + (x > 40 ? 0.06 : 0) - (z > -9 ? 0.5 * weich(40, 0, x) : 0);
  if (x >= 116) return Math.max(ost, r * (1 - 0.94 * weich(118, 152, x)) + w * weich(118, 128, x) * 0.8 - 0.14);
  return z < -110 ? r - 0.14 : -3;
};
function gelaende(k: Kit, xs: readonly number[], zs: readonly number[], mat: 'grass' | 'hillGreen' | 'cobble' | 'dirt' = 'grass', tint: Tint = WALD): void {
  tuch(k, mat, xs.length - 1, zs.length - 1, (i, j) => [xs[i]!, land(xs[i]!, zs[j]!), zs[j]!], () => [0, 1, 0], (i, j) => scale(tint, 0.86 + 0.16 * Math.sin(i * 1.7 + j * 2.3)), { uv: 5, shadow: false });
}

const PAGODEN: readonly (readonly [number, number, number, number, number])[] = [
  // x, z, Umkreis, Stufen, Ecken: West- und Ostflanke des Hügels, alle verschieden groß
  [31, -22, 1.5, 3, 6], [34, -60, 1.6, 5, 6], [30, -92, 2, 6, 8], [2, -100, 1.7, 4, 6], [124, -52, 1.6, 4, 8], [136, -132, 2, 6, 8], [50, -138, 2.2, 7, 8], [108, -146, 1.8, 5, 6],
];
function huegelwald(k: Kit): void {
  gelaende(k, reihe(-30, 44, 5.3), reihe(-186, -6, 6)); gelaende(k, reihe(116, 262, 7), reihe(-186, -6, 6)); gelaende(k, reihe(44, 116, 6), reihe(-186, -110.02, 6.3));
  gelaende(k, reihe(262, 420, 14), reihe(-186, 300, 14)); gelaende(k, reihe(156, 262, 9), reihe(-6, 132, 9)); gelaende(k, reihe(-30, 420, 25), reihe(-430, -186, 27));
  const r = rng(411), nahP = (x: number, z: number): boolean => PAGODEN.some(([a, b, R]) => Math.hypot(x - a, z - b) < R * 2.6 + 1.5);
  const sockel: readonly Rechteck[] = TERRASSEN.map((t) => t.rect), frei = (x: number, z: number, m: number): boolean => sockel.every((q) => x < q.x0 - m || x > q.x1 + m || z < q.z0 - m || z > q.z1 + m);
  const baum = (x: number, z: number, i: number, nah: boolean, kante: boolean): void => {
    const y = land(x, z) - 0.15, q = r();
    if (nahP(x, z) || !frei(x, z, 4)) return;
    if (q < 0.16) { if (nah && i % 3 === 0) coconut(k, x, y, z, kante ? 7 : 8 + r() * 5, i, undefined, 0.18); else farCoconut(k, x, y, z, 9 + r() * 6, i); }
    else if (q < 0.3 && nah) bambus(k, x, y, z, 4, kante ? 7 : 9 + r() * 4, i);
    else strauch(k, x, y - 0.2, z, nah ? (kante ? 1.3 : 2) + r() * 2.6 : 2.75 + r() * 2.2, i, q < 0.42 ? 'bougain' : q < 0.55 ? 'fern' : 'broad', nah && kante ? undefined : 1);
  };
  for (let i = 0; i < 170; i++) { const x = -18 + r() * 60, z = -9 - r() * 170; if (land(x, z) > 0.6) baum(x, z, i, z > -110, x > 36); }
  for (let i = 0; i < 130; i++) { const x = 118 + r() * 140, z = -9 - r() * 170; baum(x, z, i + 300, z > -100 && x < 200, x < 124); }
  for (let i = 0; i < 54; i++) { const x = 44 + r() * 72, z = -128 - r() * 55; if (Math.abs(x - 80) > 18 || z < -136) baum(x, z, i + 600, z > -140, false); }
  for (let i = 0; i < 28; i++) { const x = 258 + r() * 110, z = -150 + r() * 400; strauch(k, x, land(x, z) - 1, z, 4 + r() * 5, i, 'broad', 1); }
  // Dichter grüner Saum an der Mauer zum Park und an den Kanten des Hangs
  for (const [x0, x1] of [[2, 43], [118, 154]] as const) for (let x = x0; x < x1; x += 2.1 + r()) strauch(k, x, land(x, -7.6), -7.4 - r() * 1.6, 1.1 + r(), Math.round(x * 9), r() < 0.24 ? 'bougain' : r() < 0.4 ? 'fern' : 'broad', 1);
  for (const [x, z, b, s, n] of PAGODEN) { const y = land(x, z) + 0.7; k.tube('limestone', [[x, y - 5, z], [x, y + 0.05, z]], b * 1.36, 8, '#a59b86', { cap: false }); pagode(k, x, y, z, b, s, { ecken: n, seed: Math.round(x + 40), dreh: x * 7, fern: true, wand: (['#e3b04c', '#e8c27a', '#d98f4a', '#efe0bd'] as const)[Math.abs(Math.round(x)) % 4]! }); }
  // Niedrige Hallen auf Steinsockeln zwischen den Türmen, mit Bambus dahinter
  for (const [x, z, w, b] of [[27, -46, 60, 8], [124, -26, -70, 7], [22, -74, 75, 9]] as const) {
    const y = Math.max(land(x - 3, z), land(x + 3, z), land(x, z + 3)) + 0.5, f = at(x, y, z, w); k.box('limestone', f, -b / 2 - 1.2, b / 2 + 1.2, -5, 0, -4, 4, '#b5a684', ''); hanghalle(k, f, b, 4.8, 3.2);
    for (const e of [-1, 1]) { const p = f.p(e * (b / 2 + 2.4), 0, -3.4); bambus(k, p[0], land(p[0], p[2]) - 0.2, p[2], 5, 9 + e, Math.round(x + e)); const q = f.p(e * (b / 2 + 0.4), 0, 3.4); steinlaterne(k, q[0], y, q[2], 0.9); }
  }
  // Weg aus Steinlaternen zu den Pagoden
  for (const [x, z] of [[36, -14], [33, -30], [27, -36], [24, -54], [36, -52], [38, -72], [26, -80], [120, -14], [121, -36], [121, -62]] as const) steinlaterne(k, x, land(x, z) - 0.05, z, 1.15);
  for (const [x, y, z, w, h, s] of [[20, 12, -40, 40, 8, 0.2], [30, 26, -84, 40, 8, 0.24], [135, 14, -60, 50, 9, 0.24], [150, 8, -10, 50, 8, 0.2], [80, 42, -150, 80, 10, 0.3], [210, 6, 30, 60, 8, 0.24]] as const) dunst(k, x, y, z, w, h, s);
  // Rückwand aus grünen Bergen, dazwischen Karsttürme auf dem Land. Nie negativ: hills() hält dann bei -4 m an und endet als Platte.
  hills(k, 80, 40, 330, 640, (w) => (74 + 24 * Math.sin(w * 3 + 0.7) + 12 * Math.sin(w * 7)) * weich(4.5, 5.0, w) * weich(7.84, 7.3, w), 47, 'hillGreen', 262, 449);
  for (const [x, z, s] of [[190, -170, 22], [104, -215, 26], [28, -205, 21], [250, -110, 26], [305, -10, 26], [296, 110, 24]] as const) karst(k, x, z, s, Math.min(land(x - s, z), land(x + s, z), land(x, z - s), land(x, z + s)) - 2, x + z);
}

// --- Tempelhügel --------------------------------------------------------------------------------------------------------------------------------------

function tempelhuegel(k: Kit, built: BuiltLevel): void {
  const Y = HUEGEL, r = rng(52);
  // Treppe: helle Stufenkanten auf dem Hang, links und rechts Wiese
  const S = (x: number, z: number, h = 0.012): P3 => [x, tempelHoehe(z) + h, z];
  for (let z = -6.6; z > -69.6; z -= 0.62) k.quad('limestone', [S(71.4, z), S(88.6, z), S(88.6, z - 0.4), S(71.4, z - 0.4)], scale('#d2c5a4', 0.86 + r() * 0.2), [0, z], { shadow: false });
  for (const x of [71.1, 88.9]) k.quad('granit', [S(x - 0.25, -6.2, 0.018), S(x + 0.25, -6.2, 0.018), S(x + 0.25, -69.8, 0.018), S(x - 0.25, -69.8, 0.018)], '#b5a684', [0, 0], { shadow: false });
  const wiese = (x0: number, x1: number): void => { const n = 26, m = Math.max(2, Math.round((x1 - x0) / 2.4)); tuch(k, 'grass', m, n, (i, j) => { const z = -6.4 - (63.2 * j) / n; return [x0 + ((x1 - x0) * i) / m + (i === 0 || i === m ? 0.35 * Math.sin(j * 2.1 + x0) : 0), tempelHoehe(z) + 0.022, z]; }, () => [0, 1, 0], (i, j) => scale('#d6d8b4', 0.86 + 0.14 * Math.sin(i * 2 + j * 1.3)), { uv: 4, shadow: false }); };
  wiese(44.2, 52.4); wiese(63.8, 68); wiese(92, 95.4); wiese(110, 115.8);
  for (let i = 0; i < 520; i++) { const b = ([[44.4, 52.2], [64, 67.8], [92.2, 95.2], [110.2, 115.6]] as const)[i % 4]!, x = b[0] + r() * (b[1] - b[0]), z = -7 - r() * 62; tuft(k, x, tempelHoehe(z) - 0.02, z, 0.18 + r() * 0.24, i, r() < 0.25 ? 'grass' : 'grassGreen'); }
  for (let z = -12; z > -68; z -= 9) for (const x of [45.4, 114.6]) steinlaterne(k, x, tempelHoehe(z) - 0.05, z, 1.05);
  for (let z = -16.5; z > -68; z -= 9) for (const [x, i] of [[45.6, 1], [114.4, 2]] as const) k.requisit(() => strauch(k, x, tempelHoehe(z) - 0.1, z, 0.9, i + Math.round(z), i === 1 ? 'bougain' : 'broad'));

  // Laternengirlanden links und rechts der Treppe, damit der Weg nachts von weitem leuchtet
  for (const x of [66, 93.6]) { let vor: P3 | null = null; for (let z = -9; z > -70; z -= 10) { const y = tempelHoehe(z), p: P3 = [x, y + 4.6, z]; k.tube('lack', [[x, y - 0.3, z], p], [0.09, 0.07], 6, ROT); if (vor) laternenleine(k, vor, p, 0.5, Math.round(x - z), { alle: 1.9, r: 0.34, farben: ['#ff5a3c', '#ffb43a', '#ffd86a'], kraft: 2.4, fern: true }); vor = p; } }

  // Die große Pagode auf ihrem festen Sockel
  pagode(k, 56, Y, -88, 2.15, 7, { ecken: 8, dreh: 22.5, seed: 9 });
  // Haupttempel hinter der Rampe, daneben zwei kleine Hallen, davor hängen große Räucherspiralen
  tempelhalle(k, at(80, Y + 3, -122, 0), 21, 9, { h: 4.6, rise: 4.2, seed: 3, zwei: true });
  for (const [x, w] of [[55, 14], [105, -14]] as const) tempelhalle(k, at(x, Y + 3, -120, w), 10, 6.4, { h: 3.4, rise: 2.8, seed: Math.round(x) });
  for (let i = 0; i < 7; i++) raeucherspirale(k, [71 + i * 3, Y + 8.3, -116.6], 0.62, 1.7);
  // Weihrauchkessel aus Bronze, Bonsaigarten am Rand, Koiteich
  const wege: Field = laneField([strecke(80, -72, 80, -104, 8), strecke(48, -104, 112, -104, 3.4), strecke(66, -78, 72, -78, 4.6), { pts: [[106.6, -85], [104, -93], [98, -98.5], [90, -99.4], [83.4, -96]], half: 2 }, { pts: [[101, -66], [106, -76], [106.6, -85]], half: 2 }, strecke(56, -88, 56, -88.1, 9.6), strecke(44, -71, 116, -71, 1.6), strecke(114.5, -108, 114.5, -72, 2.4)]);
  const R: readonly [number, number, number, number] = [44.4, -104.6, 115.6, -70.4], gruen: Field = (x, z) => Math.min(wege(x, z), inRect(R)(x, z) - 0.2) + wob(x, z, 0.3);
  carpet(k, 'grass', R, Y + 0.02, gruen, { res: 1.1, tint: '#dfe0bc' }); streu(k, R, Y, gruen, 90, 17, { min: 0.6, tall: 0.18, s: 0.8, flowers: 0.35 });
  carpet(k, 'granit', [72, -104, 88, -71], Y + 0.012, (x, z) => 0.3 - Math.abs(Math.abs(x - 80) - 7 + (Math.abs(z + 87) < 1 ? 0.2 : 0)), { res: 0.7, tint: '#c9b68c', saum: false });
  for (const [x, z, i, s] of [[93, -80, 1, 1.5], [96.6, -77, 2, 1.2], [99.4, -86, 3, 1.7], [92.6, -90.6, 4, 1.4], [70, -92, 5, 1.6], [69, -86, 0, 1.3], [46.6, -74, 7, 1.4], [111, -100, 8, 1.4]] as const) if (wege(x, z) > 0.3) bonsai(k, x, Y, z, s, i);
  const T = { x: 97, z: -83.6 }; carpet(k, 'wasser', [T.x - 5, T.z - 5, T.x + 5, T.z + 5], Y + 0.03, (x, z) => 2.5 - Math.hypot(x - T.x, (z - T.z) * 1.2) + 0.3 * Math.sin(x * 2), { res: 0.6, tint: '#4f7a62', saum: false });
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; ball(k, [T.x + Math.cos(a) * 2.75, Y + 0.02, T.z + Math.sin(a) * 2.35], 0.24 + r() * 0.12, scale('#a59b86', 0.8 + r() * 0.4), 'limestone', 6, 0.5); }
  for (const [x, z] of [[70.6, -99], [91.4, -76], [69.8, -74], [112, -74], [111.6, -92]] as const) if (wege(x, z) > 0.2) steinlaterne(k, x, Y, z, 1.4);
  for (const [x, z, h] of [[94.4, -95, 4], [47.4, -101, 3.8]] as const) if (wege(x, z) > 0.8) frangipani(k, x, Y, z, h, x);
  // Laternen über dem Vorplatz: Masten stehen außerhalb der Bahn
  const M: P3[] = [[68.6, Y + 7, -73], [91.4, Y + 7, -73], [68.6, Y + 7, -101], [91.6, Y + 7, -101.6]];
  for (const p of M) { k.tube('lack', [[p[0], Y - 0.1, p[2]], p], [0.12, 0.09], 6, ROT); ball(k, [p[0], p[1] + 0.08, p[2]], 0.15, GOLD, 'lack', 6); }
  laternenleine(k, M[0]!, M[2]!, 0.55, 71, { alle: 2.2, r: 0.4, farben: [ROT, '#ffb43a', '#ff5a3c'], kraft: 1.8 }); laternenleine(k, M[1]!, M[3]!, 0.12, 72, { alle: 2.2, r: 0.34, farben: [ROT, '#ffb43a', '#ff5a3c'], kraft: 1.8 }); laternenleine(k, M[2]!, M[3]!, 1.2, 73, { alle: 2.2, r: 0.4, farben: ['#ffb43a', '#ff5a3c'], kraft: 1.8 });
  tempeltor(k, at(80, Y + 3, -111.6, 0), 3.6, 4.6);

  // Drachen: der goldene an der Treppe trägt den Fahrer hinauf, zwei steinerne säumen die Stufen, der rote Festdrache fliegt zur Stadt
  const auf = punkte(built, 'V-TREPPE'), knick = auf.findIndex((p, i) => i > auf.length / 2 && p[0] < 99), E = auf[knick]!;
  drachenleib(k, [...duenn(auf.slice(0, knick + 1)), [E[0] - 2.4, E[1] + 1.4, E[2] + 1.2], [E[0] - 3.4, E[1] + 3.6, E[2] + 3.8], [E[0] - 3, E[1] + 5.6, E[2] + 6.8], [E[0] - 2.2, E[1] + 6.6, E[2] + 9.6]], 0.42, { tief: 0.44, haut: '#d9a03a', zacken: '#c9402f' });
  drachenkopf(k, at(E[0] - 2.1, E[1] + 6.4, E[2] + 10.2, 345), 1.6, '#d9a03a', '#c9402f');
  for (const id of ['V-TDRACHE1', 'V-TDRACHE2']) { const p = punkte(built, id); drachenleib(k, duenn(p), 0.34, { tief: 0.34, haut: '#a89c82', zacken: '#8a8068', boden: (_x, z) => tempelHoehe(z) }); const e = p[p.length - 1]!; k.requisit(() => drachenkopf(k, at(e[0], tempelHoehe(e[2] + 2.6) + 0.55, e[2] + 2.6, 0), 0.8, '#a89c82', '#8a8068', false)); }
  const fest = punkte(built, 'V-DRACHENLEINE'), leib = fest.filter((p) => p[2] > -58 && p[2] < 127); drachenleib(k, duenn(leib), 0.5, { tief: 0.52, haut: '#c9382c', zacken: GOLD });
  const h = leib[leib.length - 1]!; drachenleib(k, [h, [h[0] - 2, h[1] - 0.2, h[2] + 3.4], [h[0] - 5.4, h[1] + 1.4, h[2] + 6], [h[0] - 9, h[1] + 3.6, h[2] + 7], [h[0] - 12.6, h[1] + 6, h[2] + 6]], 0.5, { tief: 0.52, haut: '#c9382c', zacken: GOLD }); drachenkopf(k, at(h[0] - 13.6, h[1] + 6, h[2] + 4.8, 200), 2, '#c9382c', GOLD);
  // Rote Bänder flattern unter dem Festdrachen
  for (let i = 6; i < leib.length - 4; i += 5) { const p = leib[i]!, e = i % 2 ? 1 : -1; k.requisit(() => k.quad('cloth', [[p[0] + e * 0.4, p[1] - 0.9, p[2]], [p[0] + e * 0.7, p[1] - 2.4, p[2] + 0.2], [p[0] + e * 0.7, p[1] - 2.4, p[2] + 0.6], [p[0] + e * 0.4, p[1] - 0.9, p[2] + 0.5]], i % 3 ? '#e8b23a' : '#e0503a', [0, 0], { shadow: false })); }
}

// --- Reisterrassen ----------------------------------------------------------------------------------------------------------------------------------------

function reistal(k: Kit, built: BuiltLevel): void {
  const r = rng(88), saum = rng(881), WEG: readonly (readonly [string, readonly (readonly [number, number, number, number, number])[]])[] = [
    ['V-TERR1', [[128, -92, 162, -92, 4], [150, -100, 158, -78, 5], [130, -104, 160, -104, 3]]], ['V-TERR2', [[163, -66, 163, -36, 4.5], [174, -64, 174, -38, 4], [147, -44, 163, -44, 2]]],
    ['V-TERR3', [[173, -24, 173, 8, 4.5], [186, -22, 186, 6, 4]]], ['V-TERR4', [[176, 20, 176, 54, 4.5], [160, 36, 176, 36, 5]]],
  ];
  WEG.forEach(([id, w], i) => {
    const f = flaeche(built, id), R: readonly [number, number, number, number] = [f.x0 + 0.3, f.z0 + 0.3, f.x1 - 0.3, f.z1 - 0.3], wege = laneField(w.map(([a, b, c, d, h]) => strecke(a, b, c, d, h * 0.74))), ins = inRect(R);
    felsmantel(k, f, -0.6, f.y, 730 + i, { amp: 1.8, notch: 0.6, gruen: 3, nass: 1, cell: 2.5 }); felsgruen(k, f, f.y, 730 + i, 0.38, Math.min(9, f.y * 0.5));
    carpet(k, 'grass', R, f.y + 0.012, (x, z) => ins(x, z) + 0.2, { res: 2, tint: '#e6e2b0' });
    carpet(k, 'dirt', R, f.y + 0.02, (x, z) => Math.min(ins(x, z), -wege(x, z) - 1.8 + wob(x, z, 0.5)), { res: 1, tint: '#cbb084', edge: (a, b) => { if (ins(a[0], a[2]) > 0.3 && saum() < 0.6) tuft(k, (a[0] + b[0]) / 2, f.y, (a[2] + b[2]) / 2, 0.16 + saum() * 0.2, Math.floor(saum() * 900), 'grassGreen'); } });
    terrasse(k, R, f.y, (x, z) => Math.min(wege(x, z) - 0.8, ins(x, z) - 1.5), 40 + i, { ripe: i % 2 === 1, spacing: 1.02 });
    for (let j = 0; j < 4; j++) { const x = j % 2 ? f.x1 - 1.4 : f.x0 + 1.4, z = j < 2 ? f.z0 + 1.4 : f.z1 - 1.4; if (wege(x, z) > 1.6) bambus(k, x, f.y, z, 7, 7 + r() * 3, i * 9 + j); }
  });
  // Talboden: Felder in Streifen, am Osthang große Terrassen bis unter die Berge
  for (const [x0, z0, x1, z1, y] of [[160, 60, 176, 78, 0], [178, 60, 194, 78, 1], [160, 80, 176, 98, 1], [178, 80, 194, 98, 0], [160, 100, 176, 118, 0], [178, 100, 194, 118, 1], [196, -30, 210, -6, 1], [122, -58, 138, -44, 9]] as const) if (y < 9) riceField(k, x0, z0, x1, z1, 0.08, x0 + z0, { ripe: y === 1, spacing: 0.8 });
  riceTerraces(k, { origin: [200, 0, -70], along: [0, 1], up: [1, 0], length: 206, steps: 9, depth: 6.6, rise: 2.7, seed: 6 });
  for (let i = 0; i < 26; i++) { const x = 156.8 + r() * 2.4, z = 58 + i * 2.9; if (i % 3) strauch(k, x, 0, z, 1.3 + r(), i, 'broad', 1); else bambus(k, x + 0.4, 0, z, 7, 10 + r() * 4, i + 70); }
  for (const [x, z, y] of [[214, 20, 5.4], [224, 74, 10.8], [208, 110, 2.7], [232, -20, 13.5]] as const) { ziegeldach(k, at(x, y, z, 90), 7, 5, 2.7, 1.8, { over: 0.9, lift: 0.4, tint: '#9a7a5a', fern: true }); k.box('planks', at(x, y, z, 90), -3.5, 3.5, 0, 2.7, -2.5, 2.5, '#c79a6a', 'b'); k.box('teak', at(x, y, z, 90), -4.4, 4.4, -0.14, 0.02, -3.4, 3.4, '#8a5a38', ''); for (const a of [-4, 0, 4]) for (const b of [-3, 3]) k.tube('teak', [[x + b, y - 3, z + a], [x + b, y, z + a]], 0.13, 5, '#6b4730'); k.halo([x - 3.4, y + 1.5, z], 3, '#ffb868', k.nacht ? 0.8 : 0.2); k.lamp([x - 3.4, y + 1.4, z], '#ffb868', 2.6); k.quad('glow', [at(x, y, z, 270).p(-1, 0.8, 2.52), at(x, y, z, 270).p(1, 0.8, 2.52), at(x, y, z, 270).p(1, 2, 2.52), at(x, y, z, 270).p(-1, 2, 2.52)], scale('#ffb868', 0.7), [0, 0], { shadow: false }); }
}

// --- Dächer der südlichen Altstadt ---------------------------------------------------------------------------------------------------------------------

const ZEILE: readonly Tint[] = ['#e3b04c', '#6fa598', '#ecd9a8', '#d8795c', '#c98a3c', '#7f9fb4', '#e8bd62'];
function altstadtdaecher(k: Kit, built: BuiltLevel): void {
  const r = rng(29);
  DAECHER.forEach((d, i) => {
    const f = flaeche(built, d.id), n = Math.max(1, Math.round((f.y - 4.4) / 3.2)), H = (f.y - 4.4) / n;
    for (const [j, c] of (['north', 'south', 'east', 'west'] as const).entries()) {
      const g = wallFrame(c, f.x0, f.z0, f.x1, f.z1, 0), w = c === 'north' || c === 'south' ? f.x1 - f.x0 : f.z1 - f.z0;
      if (f.y < 5) altstadtfront(k, g, w, f.y - 0.04, 60 + j, { flach: true, laternen: 1, fern: c === 'south' });
      else {
        // Ein langer Block ist in Wahrheit eine Zeile schmaler Häuser, jedes in seiner Farbe
        const teile = Math.max(1, Math.round(w / 6.6)), b = w / teile;
        for (let t = 0; t < teile; t++) { const C = ZEILE[(i * 3 + j * 2 + t * 2) % ZEILE.length]!, h = g.at(t * b, 0, 0); altstadtfront(k, h, b, 4.4, 50 + i * 5 + j + t * 11, { flach: true, laternen: 1, fern: true, wand: C }); for (let e = 0; e < n; e++) obergeschoss(k, h.at(0, 4.4 + e * H, 0), b, H, i * 7 + e + t * 5 + (j > 1 ? 2 : 0), C); if (t) k.box('putz', g, t * b - 0.1, t * b + 0.1, 0, f.y - 0.34, 0.02, 0.14, '#cdb687', 'b'); }
      }
      // Dachkante: Ziegelüberstand mit Rundköpfen und Goldstrich
      k.quad('roofTile', [g.p(-0.6, f.y - 0.3, 0.75), g.p(w + 0.6, f.y - 0.3, 0.75), g.p(w, f.y + 0.01, 0), g.p(0, f.y + 0.01, 0)], ZIEGEL, [0, 0]); k.quad('teak', [g.p(-0.3, f.y - 0.22, 0), g.p(w + 0.3, f.y - 0.22, 0), g.p(w + 0.6, f.y - 0.36, 0.73), g.p(-0.6, f.y - 0.36, 0.73)], '#7a4a30', [0, 0], { shadow: false });
      for (let a = 0; a <= w; a += 0.55) k.tube('roofTile', [g.p(a, f.y - 0.04, 0.16), g.p(a, f.y - 0.27, 0.78)], 0.065, 4, scale(ZIEGEL, 0.86), { shadow: false, cap: false });
    }
    // Hinten auf dem Dach: Pavillon, Wäsche, Kübel. Vorn und in der Mitte bleibt die Bahn frei.
    const z = f.z1 - 2.2, x = i === 0 ? f.x1 - 5 : i === 1 ? f.x1 - 3.4 : f.x1 - 5;
    k.requisit(() => { for (const a of [-2, 2]) for (const b of [-1.6, 1.6]) k.tube('lack', [[x + a, f.y, z + b], [x + a, f.y + 2.7, z + b]], 0.09, 8, ROT); ziegeldach(k, at(x, f.y, z, 0), 4.2, 3.4, 2.7, 1.4, { over: 0.7, lift: 0.5 }); seidenlaterne(k, [x, f.y + 2.7, z], 0.1, 0.36, SEIDE[i]!, 'zwiebel', 2); });
    for (let a = f.x0 + 1.4; a < x - 4; a += 2.6 + r()) topf(k, a, f.y, f.z1 - 0.8, 0.3, Math.round(a), (['farn', 'bluete', 'busch'] as const)[Math.floor(r() * 3)]!);
    if (i !== 1) k.requisit(() => laundry(k, [f.x0 + 4, f.y + 2.4, f.z1 - 1.6], [f.x0 + 11, f.y + 2.4, f.z1 - 1.6], 3 + i));
  });
  // Stadt dahinter: eine Reihe Häuser mit Satteldächern, davor Laternen über die Gassen
  gelaende(k, reihe(-10, 210, 14), reihe(138, 206, 8.5), 'cobble', '#bda98a'); gelaende(k, [-30, -26, -22, -18, -14, -10], reihe(138, 206, 8.5), 'dirt', '#b39a70'); gelaende(k, [-30, -25, -20, -14, ...reihe(6, 420, 22)], reihe(206, 430, 18), 'hillGreen'); gelaende(k, reihe(196, 262, 11), reihe(132, 206, 9));
  let x = -10; for (let i = 0; x < 196; i++) {
    const w = 11 + r() * 7, h = 4.4 + 3.1 * Math.floor(r() * 3), z = 180 + r() * 4, d = 10; const g = new Frame([x + w, 0, z], NORTH);
    altstadtfront(k, g, w, 4.4, 80 + i, { laternen: 1, flach: true, fern: true }); for (let y = 4.4; y < h - 1; y += 3.1) obergeschoss(k, g.at(0, y, 0), w, 3.1, 90 + i + Math.round(y));
    k.box('putz', at(x + w / 2, 0, z + d / 2, 0), -w / 2, w / 2, 0, h, -d / 2 + 0.02, d / 2, (['#e3b04c', '#d99a45', '#c9705a', '#e6d3a0'] as const)[i % 4]!, 'b'); ziegeldach(k, at(x + w / 2, 0, z + d / 2, 0), w, d, h, 2.6, { over: 0.7, lift: 0.35, tint: scale(ZIEGEL, 0.8 + r() * 0.3), fern: true });
    if (i % 2) coconut(k, x - 1, 0, z - 2, 9 + r() * 4, i, undefined, 0.2); x += w + 1.2 + r() * 2;
  }
  for (const [a, b, y] of [[34, 46, 4.2], [78, 90, 8.4]] as const) for (const z of [142, 150, 160]) laternenleine(k, [a, y, z], [b, y + 0.4, z + 2], 0.7, a + z, { alle: 1.8, r: 0.34, kraft: 1.4, fern: true });
  for (const [x1, z1, h1] of [[152, 141, 9], [160, 146, 11], [40, 142, 0], [84, 145, 0], [130, 144, 9], [138, 160, 10]] as const) if (h1) coconut(k, x1, 0, z1, h1, x1);
  for (let i = 0; i < 30; i++) { const a = 126 + r() * 66, b = 140 + r() * 36; strauch(k, a, 0, b, 1.4 + r() * 2, i, r() < 0.2 ? 'bougain' : 'broad', 1); }
}

// --- Bucht --------------------------------------------------------------------------------------------------------------------------------------------------

const SCHILDHAUT: Tint = scale('#a4c86a', 1.7), kopfOrt = (): ReturnType<typeof at> => at(SCHILDKROETE.rect.x1 + 9, 0, (SCHILDKROETE.rect.z0 + SCHILDKROETE.rect.z1) / 2 - 1, 90);
/** Lider für das Dösen und Blinzeln. */
export function schildlider(k: Kit): void { const h = kopfOrt(); for (const e of [-1, 1]) ball(k, h.p(e * 1.8, 5.18, 3.52), 0.72, scale(SCHILDHAUT, 0.9), 'limestone', 14); }
export function schildkopf(k: Kit): void {
  const HAUT = SCHILDHAUT;
  // Kopf zur Stadt, Hals aus dem Wasser, freundliche Augen
  const h = kopfOrt();
  k.tube('limestone', [h.p(0, -2, -9), h.p(0, 0.2, -5), h.p(0, 2.6, -1.6), h.p(0, 3.6, 1)], [3, 2.6, 2.3, 2.4], 16, HAUT);
  tuch(k, 'limestone', 22, 12, (i, j) => { const w = (i / 22) * TAU, v = (j / 12) * Math.PI, R = Math.sin(v); return h.p(Math.cos(w) * R * 2.5, 4.1 + Math.sin(w) * R * 2.1, 2.4 - Math.cos(v) * 3.6); }, (i, j) => { const w = (i / 22) * TAU, v = (j / 12) * Math.PI, u = Math.cos(w) * Math.sin(v), q = -Math.cos(v); return [h.u[0] * u + h.n[0] * q, Math.sin(w) * Math.sin(v), h.u[2] * u + h.n[2] * q]; }, (i, j) => scale(HAUT, 0.92 + 0.1 * Math.sin(i * 3 + j * 5)), { uv: 1 });
  for (const e of [-1, 1]) { ball(k, h.p(e * 1.75, 5.15, 3.4), 0.62, '#f4efdf', 'lack', 14); ball(k, h.p(e * 1.98, 5.24, 3.86), 0.32, '#1c1a16', 'lack', 12); ball(k, h.p(e * 2.02, 5.4, 4.12), 0.1, '#ffffff', 'glow', 6); k.tube('limestone', [h.p(e * 1.1, 5.7, 3.5), h.p(e * 1.75, 5.95, 3.6), h.p(e * 2.35, 5.6, 3.4)], [0.12, 0.26, 0.12], 7, scale(HAUT, 0.8)); }
  k.tube('lack', Array.from({ length: 13 }, (_, i): P3 => { const w = -1.2 + (i / 12) * 2.4; return h.p(Math.sin(w) * 2.16, 3.5 + 0.35 * Math.abs(w), 2.7 + Math.cos(w) * 3.05); }), 0.075, 6, '#3f4d2c');
  // Das goldene Board quer im Maul
  const B = (t: number, d: number): P3 => h.p(t * 2.9, 3.62 + 0.5 * Math.max(0, Math.abs(t) - 0.72), 5.9 + d);
  tuch(k, 'lack', 16, 4, (i, j) => { const t = (i / 16) * 2 - 1, w = 0.72 * Math.sqrt(Math.max(0.05, 1 - Math.max(0, Math.abs(t) - 0.74) ** 2 * 13)); return B(t, (j / 2 - 1) * w); }, () => [0, 1, 0], '#f2c14a', { beide: '#d99a2a' });
  for (const t of [-0.55, 0.55]) for (const d of [-0.5, 0.5]) { const p = B(t, d); k.tube('lack', [[p[0], p[1] - 0.3, p[2] - 0.12], [p[0], p[1] - 0.3, p[2] + 0.12]], 0.22, 12, '#f7ead0'); }
  k.halo(h.p(0, 3.8, 6.2), 3, '#ffd36a', 0.5);
}

/** Die Riesenschildkröte: Der Panzer ist die Fahrfläche, darum herum wölbt sich der Rand ins Wasser. Im Maul hält sie ein goldenes Board. */
function schildkroete(k: Kit): void {
  const f = SCHILDKROETE.rect, y = 3, mx = (f.x0 + f.x1) / 2, mz = (f.z0 + f.z1) / 2, a = (f.x1 - f.x0) / 2, b = (f.z1 - f.z0) / 2, HAUT = SCHILDHAUT, r = rng(3);
  const P = (w: number, t: number): P3 => { const c = Math.cos(w), s = Math.sin(w), e = 1 / Math.max(Math.abs(c), Math.abs(s)), k0 = 1 - t, R = 1.32 + 0.02 * Math.cos(w * 13); return [mx + a * c * (e * k0 + R * t), y - 0.03 - 4.9 * (1 - Math.cos((t * Math.PI) / 2.1)), mz + b * s * (e * k0 + R * t)]; };
  tuch(k, 'limestone', 88, 7, (i, j) => P((i / 88) * TAU, (j / 7) ** 0.9), (i) => [Math.cos((i / 88) * TAU), 0.7, Math.sin((i / 88) * TAU)], (i, j) => scale(j === 6 ? '#e8cf86' : (i % 8 === 0 ? '#7f8a40' : '#b4b862'), 1.35 + 0.3 * r()), { uv: 1.4 });
  // Platten auf dem Panzer: Sechsecke in Olivtönen, dazwischen Fugen
  const s = 5.4; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    const x = mx + i * s * 1.5, z = mz + (j + (i & 1) * 0.5) * s * 1.732, V = Array.from({ length: 6 }, (_, q): P3 => { const w = (q / 6) * TAU; return [Math.min(f.x1 - 0.2, Math.max(f.x0 + 0.2, x + Math.cos(w) * s * 0.94)), y + 0.016, Math.min(f.z1 - 0.2, Math.max(f.z0 + 0.2, z + Math.sin(w) * s * 0.94))]; });
    if (x < f.x0 - 3 || x > f.x1 + 3 || z < f.z0 - 4 || z > f.z1 + 4) continue;
    k.poly('limestone', [...V].reverse(), [...V].reverse().map((p): [number, number] => [p[0], p[2]]), scale((['#8f9a4e', '#a89a50', '#7f8f4a'] as const)[(i + j * 2 + 40) % 3]!, 0.86 + r() * 0.24), { normal: [0, 1, 0], shadow: false });
  }
  // Flossen an den Ecken; den Kopf bewegt eigenheit/laternenbucht.ts
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) { const x = mx + sx * a * 1.12, z = mz + sz * b * 1.08; k.tube('limestone', [[x, -0.6, z], [x + sx * 4, 0, z + sz * 3], [x + sx * 9, -0.7, z + sz * 5.4], [x + sx * 11, -1.6, z + sz * 4.4]], [2.2, 2.4, 1.7, 0.5], 12, HAUT); }
  // Oben am Rand wächst ein kleiner Garten
  for (const [x, z, i] of [[-91, 67, 1], [-54, 67.4, 2], [-53.4, 102.6, 3]] as const) { k.requisit(() => coconut(k, x, y, z, 6.6, i * 7, undefined, 0.25)); strauch(k, x + 1.2, y, z + 0.8, 1.1, i, 'bougain'); steinlaterne(k, x - 0.4, y, z + (z > 90 ? -2.4 : 2.4), 1.1); }
  for (let i = 0; i < 26; i++) { const w = (i / 26) * TAU + r() * 0.2, p = P(w, 0.9 + r() * 0.1); boulder(k, p[0], -1.6, p[2], 0.8 + r() * 1.1, i, 'limestone'); }
}

/** Felsbogen über dem Höhlentau: ein dicker, unregelmäßiger Ring aus Kalkstein. yaw = Blickrichtung durch das Tor. */
function felsbogen(k: Kit, x: number, z: number, yaw: number, halb: number, hoch: number, R: number, seed: number): void {
  const f = at(x, 0, z, yaw), n = 44, m = 18, L = (t: number, w: number): number => 1 + 0.16 * Math.sin(t * 21 + w * 2 + seed) + 0.1 * Math.sin(t * 47 - w * 3) + 0.08 * Math.sin(w * 5 + t * 9);
  const M = (t: number): readonly [number, number] => { const a = Math.PI * (1.16 - 1.32 * t); return [Math.cos(a) * halb, Math.sin(a) * hoch]; };
  const P = (i: number, j: number): P3 => { const t = i / n, w = (j / m) * TAU, [a, h] = M(t), [a1, h1] = M(t + 0.01), l = Math.hypot(a1 - a, h1 - h), nx = (h1 - h) / l, ny = -(a1 - a) / l, q = R * L(t, w) * (1 + 0.5 * Math.abs(t * 2 - 1) ** 3); return f.p(a - nx * Math.cos(w) * q, h - ny * Math.cos(w) * q, Math.sin(w) * q * 1.25); };
  tuch(k, 'limestone', n, m, P, (i, j) => { const t = i / n, [a, h] = M(t), c = f.p(a, h, 0), p = P(i, j); return [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; }, (i, j) => scale('#d9d0b8', 0.74 + 0.2 * Math.sin(i * 1.3 + j * 2.1) * Math.sin(j) + (j > m / 2 ? 0.1 : 0)), { uv: 2 });
  const r = rng(seed); for (let i = 0; i < 34; i++) { const t = 0.12 + 0.76 * r(), p = P(Math.round(t * n), Math.round(m * (0.36 + 0.28 * r()))); strauch(k, p[0], p[1] - 0.4, p[2], 1.4 + r() * 1.6, i, r() < 0.25 ? 'fern' : 'broad', 1); }
  for (let i = 0; i < 16; i++) { const p = P(Math.round((0.3 + 0.4 * r()) * n), r() < 0.5 ? 0 : 1 + Math.floor(r() * 2)); k.tube('limestone', [[p[0], p[1] + 0.4, p[2]], [p[0], p[1] - 0.8 - r() * 1.4, p[2]]], [0.34, 0.03], 6, '#b8ae96'); }
}

function bucht(k: Kit, built: BuiltLevel): void {
  const r = rng(64), f = flaeche(built, KARST.id);
  schildkroete(k);
  felsmantel(k, f, -4, f.y, 760, { amp: 3, notch: 2.2, gruen: 1.8, vor: 1.2, pfeiler: 1.6 }); felsgruen(k, f, f.y, 760, 0.5, 8);
  const weg = laneField([strecke(-97, 18, -87, -8.4, 5), strecke(-87, -8.4, -66, -9, 4.4), strecke(-82, 10, -82, 10.1, 4.6), strecke(-107, -20, -107, 14, 4)]), ins = inRect([f.x0, f.z0, f.x1, f.z1]);
  carpet(k, 'paras', [f.x0, f.z0, f.x1, f.z1], f.y + 0.012, (x, z) => Math.min(ins(x, z), -weg(x, z) + wob(x, z, 0.5)), { res: 1.2 }); streu(k, [f.x0, f.z0, f.x1, f.z1], f.y, (x, z) => Math.min(weg(x, z), ins(x, z)), 90, 9, { min: 0.6, tall: 0.24, s: 0.9, flowers: 0.3 });
  k.requisit(() => pagode(k, -71.4, f.y, 12.6, 1.5, 4, { ecken: 6, seed: 4 })); for (const [x, z] of [[-70, 2], [-90, 15], [-98, -21]] as const) if (weg(x, z) > 0.6) steinlaterne(k, x, f.y, z, 1.3);
  lotusplatte(k, -82, f.y + 0.01, 10);
  felsbogen(k, -86, 39.6, 215, 11, 19, 4.4, 5);
  // Karsttürme: nahe klein und grün, draußen im Dunst groß
  for (const [x, z, s] of [[-140, 40, 11], [-150, 66, 15], [-136, 96, 9], [-196, 30, 24], [-150, -36, 14], [-172, -74, 22], [-118, -62, 9], [-126, 140, 12], [-160, 176, 20], [-226, -20, 28], [-246, 160, 25], [-64, 176, 9], [-104, -120, 20], [-58, -92, 9], [-210, -130, 26], [-320, 120, 36], [-290, -90, 32], [-130, 260, 20]] as const) karst(k, x, z, s, MEER_Y, Math.round(x * 3 + z));
  // Dschunken vor Anker neben dem Tau, das schwimmende Dorf in ihrer Mitte
  dschunke(k, at(-46, MEER_Y, -17, 60), 21, '#b5452f', 3); dschunke(k, at(-36, MEER_Y, 22, 25), 17, '#d08a34', 5); dschunke(k, at(-112, MEER_Y, 58, 150), 19, '#b5452f', 7);
  const D: readonly (readonly [number, number, number])[] = [[-52, 34, 20], [-44, 41, 200], [-53, 48, 100], [-35, 47, 250], [-27, 56, 60], [-30, 104, 80], [-38, 112, 330], [-28, 116, 160]];
  D.forEach(([x, z, w], i) => { schwimmhaus(k, x, MEER_Y, z, w, i + 1); if (i % 2) korbboot(k, x + 5, MEER_Y + 0.05, z + 2.4, 0.95); });
  for (const [a, b] of [[0, 1], [1, 2], [1, 3], [3, 4], [5, 6], [6, 7]] as const) { const p = D[a]!, q = D[b]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(l / 0.5); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.block('teak', p[0] + (q[0] - p[0]) * t, MEER_Y + 0.26, p[1] + (q[1] - p[1]) * t, 0.42, 0.08, 1.3, scale('#a87a50', 0.8 + r() * 0.4), (Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI); } laternenleine(k, [p[0], 3.4, p[1]], [q[0], 3.4, q[1]], 0.5, a * 7 + b, { alle: 1.8, r: 0.28, kraft: 1.2, fern: true }); }
  for (const [x, z, w, i] of [[-20.5, 24, 12, 1], [-19.6, 78, 355, 2], [-20.4, 100, 8, 4], [-21, 118, 340, 6]] as const) laternenboot(k, at(x, MEER_Y + 0.05, z, w), 5, i, 1.6);
  // Kai: Holzpfähle an der Kante, Felsen an beiden Enden
  for (let z = 1; z < 132; z += 3.1) k.tube('teak', [[-16.1, -2, z], [-16.1, 0.12, z]], 0.16, 8, scale('#7a5a40', 0.8 + r() * 0.4)); k.box('teak', at(-16, 0, 66, 90), -66, 66, -0.24, 0.02, -0.12, 0.12, '#8a6442', '');
  k.quad('dirt', [[-27, -0.95, 132], [-16, -0.95, 132], [-16, -0.95, 0], [-27, -0.95, 0]], '#6d6a4c', [0, 0], { shadow: false });
  for (const p of KAIENDE) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1]!, [bx, bz] = p[i]!, n = Math.round(Math.hypot(bx - ax, bz - az) / 2.2), aus = p === KAIENDE[0] ? -1 : 1; for (let j = 0; j <= n; j++) { const t = j / n; boulder(k, ax + (bx - ax) * t, -0.5, az + (bz - az) * t + aus, 1.9 + r() * 1.2, i * 20 + j, 'limestone'); } }
  for (let i = 0; i < 26; i++) { const z = -14 - i * 6 - r() * 4; boulder(k, -24 + r() * 7, -1.4, z, 2 + r() * 2.6, i, 'limestone'); }
  for (let i = 0; i < 12; i++) boulder(k, -21 - r() * 4, -1.4, 140 + i * 7, 2 + r() * 2, i + 40, 'limestone');
  const kr = rng(907); for (let i = 0; i < 16; i++) { const z = 150 + i * 9 + kr() * 5, x = -9 + kr() * 16; if (i % 2) farCoconut(k, x, land(x, z) - 0.2, z, 8 + kr() * 5, i); else strauch(k, x, land(x, z) - 0.3, z, 2.4 + kr() * 2, i, i % 4 ? 'broad' : 'bougain', 1); }
  for (const [x, y, z, w, h, s] of [[-120, 2, 20, 80, 8, 0.24], [-150, 4, 80, 90, 12, 0.3], [-160, 4, -50, 90, 12, 0.3], [-86, 1, 40, 26, 6, 0.3], [-220, 8, 40, 140, 20, 0.34], [-110, 2, 150, 90, 10, 0.26]] as const) dunst(k, x, y, z, w, h, s);
}

function leinen(k: Kit, built: BuiltLevel): void {
  leinenSchmuck(k, built, 'V-BAMBUS', { farben: ['#8fae5a', '#d9c05a', '#5f8a4a'], laternen: '#ffd9a0', alle: 14, tief: 0.8 });
  leinenSchmuck(k, built, 'V-HOEHLENTAU', { farben: ['#e8b23a', '#c9402f', '#3f8f78'], laternen: '#ffcf90', alle: 13 });
  leinenSchmuck(k, built, 'V-DSCHUNKENTAU', { farben: ['#c9402f', '#e8b23a'], ab: 2.4 });
  // Das Laternenseil trägt wirklich Laternen, dicht an dicht
  const p = punkte(built, 'V-LATERNENSEIL'); let weg = 0; for (let i = 4; i < p.length - 4; i++) { const a = p[i - 1]!, b = p[i]!; weg += Math.hypot(b[0] - a[0], b[2] - a[2]); if (weg < 1.9) continue; weg = 0; k.requisit(() => seidenlaterne(k, [b[0], b[1] - 0.1, b[2]], 0.25 + (i % 3) * 0.12, 0.42, SEIDE[(i * 3) % 8]!, (['rund', 'zwiebel', 'raute', 'teller', 'rolle'] as const)[i % 5]!, 1.8)); }
  for (const [x, y, z, h, w] of [[163, 21, -58, 3, 90], [20, 4.5, 154, 2.2, 0]] as const) k.requisit(() => seilbock(k, x, y, z, h, w));
  pennants(k, [44, 5.4, 137.6], [36, 4.6, 137.6], 0.3, SEIDE);
}

export function dressLaternenbuchtWeit(k: Kit, built: BuiltLevel): void { huegelwald(k); tempelhuegel(k, built); reistal(k, built); altstadtdaecher(k, built); bucht(k, built); leinen(k, built); }
