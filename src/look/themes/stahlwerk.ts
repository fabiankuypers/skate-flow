/** Walzwerk aus der Dampfzeit: weiß gestrichene Ziegelwände, zwei Fensterreihen, tiefe Maschinenbuchten, offenes Mittelschiff. */
import type { BuiltLevel } from '../../levels/types';
import { EAST, Frame, NORTH, scale, SOUTH, WEST, type Kit, type P3 } from '../kit';
import { panel } from '../ortBau';
import { istNacht, type LookTheme } from '../theme';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import type { Buehne } from '../weit/leben';
import { gruppe } from '../weit/ausstattung';
import { lichtbahnen, type Bahn } from '../weit/lichtbahnen';
import { stadt } from '../weit/stadt';
import { haengegruen } from '../weit/zierde';
import { strauch } from '../ortBauBali';
import { blechrolle, flanschrohr, kessel, knoten, kolbenmaschine, schwungrad, steigleiter, werksfenster } from '../weit/werk';
import { schild } from './northside';

/** Laub in der Halle: verstaubtes Oliv statt saftigem Grün. */
const STAUBGRUEN = [0.78, 0.8, 0.55] as const;

const blei = '#3d4449',
  gruen = '#8fb3a4',
  rost = '#a8623f',
  safran = '#d9992a',
  glut = '#ff6723',
  stahl = '#747d82',
  tag = '#eef4ff';
const seiten = [
  [new Frame([0, 0, 0], SOUTH), 152],
  [new Frame([152, 0, 120], NORTH), 152],
  [new Frame([152, 0, 0], WEST), 120],
  [new Frame([0, 0, 120], EAST), 120],
] as const;
/** Einrichtung einer Bucht. Rückwand bei d = -T, Stützenreihe bei d = -0,4. */
const T = 5.6;
function bucht(k: Kit, f: Frame, a: number, b: number, art: number, n: number): void {
  const m = (a + b) / 2, w = b - a, dreh = (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI;
  const stell = (id: Parameters<Kit['fundus']>[0], q: number, d: number, o: { r?: number; m?: number; h?: number; farbe?: string } = {}): void => { k.fundus(id, f.p(q, o.h ?? 0, d), { dreh: dreh + (o.r ?? 0), mass: o.m ?? 1.15, farbe: o.farbe ?? '#ffffff' }); };
  if (art === 0) kolbenmaschine(k, f, m - 4.6, -3, n % 2 ? gruen : '#a5aeab', rost, stahl);
  else if (art === 1) {
    // Werkstatt
    stell('steel_frame_shelves_03', a + 2.4, -5); stell('steel_frame_shelves_03', a + 5, -5);
    stell('drill_press_01', a + 7.4, -4.6, { m: 2 }); stell('old_drill_press', a + 8.9, -4.6, { m: 1.8, r: 14 });
    k.box('planks', f, a + 1.4, a + 4.6, 0.86, 0.98, -3, -1.9, '#8c6b48');
    for (const q of [a + 1.6, a + 4.4]) for (const d of [-2.9, -2]) k.box('guss', f, q - 0.05, q + 0.05, 0, 0.86, d - 0.05, d + 0.05, blei);
    stell('metal_tool_chest', a + 2.2, -2.5, { h: 0.98, m: 1 }); stell('tool_cart', a + 6.3, -2.2, { r: 25 }); stell('hand_truck', b - 1.4, -4.4, { r: -20 });
    stell('fass_a', b - 2.4, -4.9); stell('wooden_crate_01', a + 3.9, -1.2, { r: 12, m: 1.5 });
  } else if (art === 2) {
    // Rohrschaltung mit Kesseln
    kessel(k, f, a + 2.3, -3.6, 1.15, 5.6, '#a9b6b0', stahl); kessel(k, f, a + 5.4, -3.8, 1.15, 6.4, rost, blei);
    flanschrohr(k, [f.p(a + 2.3, 5.9, -3.6), f.p(a + 2.3, 7.3, -3.6), f.p(a + 8.2, 7.3, -3.6), f.p(a + 8.2, 0, -3.6)], 0.2, stahl, blei);
    flanschrohr(k, [f.p(a + 5.4, 2, -2.6), f.p(a + 5.4, 2, -1.9), f.p(b - 1.6, 2, -1.9), f.p(b - 1.6, 8.6, -1.9)], 0.16, rost, blei);
    for (const [q, y] of [[a + 8.2, 1.5], [b - 1.6, 3.2]] as const) { const d = q < b - 2 ? -3.3 : -1.65; k.tube('guss', [f.p(q, y, d - 0.3), f.p(q, y, d + 0.25)], 0.05, 6, blei); k.tube('lack', Array.from({ length: 17 }, (_, i): P3 => f.p(q + Math.cos((i * Math.PI) / 8) * 0.3, y + Math.sin((i * Math.PI) / 8) * 0.3, d + 0.25)), 0.028, 6, '#a3231c', { cap: false }); for (const u of [0, 1.05, 2.1]) k.tube('lack', [f.p(q - Math.cos(u) * 0.3, y - Math.sin(u) * 0.3, d + 0.25), f.p(q + Math.cos(u) * 0.3, y + Math.sin(u) * 0.3, d + 0.25)], 0.018, 5, '#a3231c'); }
    stell('old_military_compressor', a + 7.2, 2.6, { m: 1.2 }); stell('propane_tank', b - 0.9, -3.4, { m: 2 }); stell('propane_tank', b - 1.35, -3.7, { m: 2, r: 50 });
  } else if (art === 3) {
    // Lager: Blechrollen, Fässer, Kisten
    blechrolle(k, f, a + 2.2, -3.4, 1.5, 2.2, '#9ba1a4'); blechrolle(k, f, a + 5.3, -3.4, 1.5, 2.1, '#8d7460'); blechrolle(k, f, a + 3.75, -3.4, 1.4, 2, '#a2a7a8', 2.62);
    for (const [q, d, r] of [[b - 1.2, -4.8, 0], [b - 2.05, -4.9, 70], [b - 1.5, -4, 140], [b - 3, -4.6, 200], [b - 1.1, -3.1, 20]] as const) stell(r % 40 ? 'fass_b' : 'fass_a', q, d, { r });
    stell('wooden_crate_01', b - 3.7, -2, { r: 20, m: 2 }); stell('industrial_storage_cart', a + 7.4, -4.4, { r: 4 }); stell('cement_bag', b - 2.4, -2.1, { r: 60 });
  } else if (art === 4) {
    // Walzgerüst mit liegenden Walzen und Antriebsrad
    k.box('concRaw', f, m - 4.4, m + 4.4, 0, 0.4, -4.9, -1.5, '#8c877d');
    for (const q of [m - 2.6, m + 1.2]) { k.box('guss', f, q - 0.35, q + 0.35, 0.4, 5.6, -4.4, -3.7, gruen); k.box('guss', f, q - 0.35, q + 0.35, 0.4, 5.6, -2.5, -1.8, gruen); k.box('guss', f, q - 0.42, q + 0.42, 4.7, 5.7, -4.5, -1.7, stahl); k.box('guss', f, q - 0.42, q + 0.42, 0.4, 1.1, -4.5, -1.7, stahl); drehkoerper2(k, f, q, 5.7, -3.1); }
    for (const [y, r] of [[1.75, 0.55], [2.86, 0.52], [3.95, 0.55]] as const) k.tube('chrom', [f.p(m - 3.4, y, -3.1), f.p(m - 3, y, -3.1), f.p(m - 2.9, y, -3.1), f.p(m + 1.5, y, -3.1), f.p(m + 1.6, y, -3.1), f.p(m + 2.2, y, -3.1)], [0.2, 0.2, r, r, 0.2, 0.2], 20, '#8b9094');
    schwungrad(k, f, m + 3.4, 2.5, -3.1, 1.9, stahl, true, rost);
    stell('tool_cart', a + 1.1, -2, { r: 80 }); stell('barrel_03', b - 0.9, -4.6);
  } else {
    // Rolltor mit Staplerplatz, Gitterboxen
    k.box('shutter', f, a + 1.2, b - 1.2, 0, 5.4, -T + 0.02, -T + 0.12, '#6b7672');
    k.box('guss', f, a + 1, b - 1, 5.4, 6.1, -T + 0.05, -T + 0.7, blei);
    for (const q of [a + 1.6, b - 1.6]) { k.tube('lack', [f.p(q, 0, -4.4), f.p(q, 1.1, -4.4)], 0.11, 12, safran); for (const y of [0.3, 0.7]) k.tube('lack', [f.p(q, y, -4.4), f.p(q, y + 0.16, -4.4)], 0.113, 12, '#1d2022', { cap: false }); }
    stell('concrete_road_barrier_02', m - 2.6, -2.2, { r: 5, m: 1 }); stell('portable_generator', m + 2.6, -4, { r: -15, m: 1.4 }); stell('barrel_stove', a + 1.9, -2.6, { r: 40 }); stell('wooden_crate_02', b - 2.2, -3.2, { r: 33, m: 1.3 });
    blechrolle(k, f, m - 0.9, -3.7, 0.95, 1.6, '#9ba1a4'); blechrolle(k, f, m + 1, -3.75, 0.85, 1.5, '#8d8378'); stell('old_tyre', m + 0.6, -4.6, { r: 20 });
  }
  // Leuchte der Bucht: Wanne unter der Galerie, ihr Licht liegt im gebackenen Bild
  for (const q of [m - w * 0.22, m + w * 0.22]) {
    k.box('guss', f, q - 0.75, q + 0.75, 8.35, 8.5, -3.1, -2.8, '#8d9294');
    k.box('glow', f, q - 0.68, q + 0.68, 8.3, 8.35, -3.02, -2.88, scale('#e8f2ff', 1.5));
  }
  k.lamp(f.p(m, 6.2, -1.2), '#f4ead8', 96);
}
/** Leitungen und Schaltschränke an der Buchtrückwand: Rohrbündel neben den Stützen, dazwischen Kabelwannen, Schieber und Schränke. */
function wandtechnik(k: Kit, f: Frame, a: number, b: number, n: number): void {
  const m = (a + b) / 2, d = -T + 0.42, q = (j: number): number => { const v = Math.sin(n * 91.7 + j * 47.3) * 43758.5; return v - Math.floor(v); };
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
    const x = (s < 0 ? a + 0.55 : b - 0.55) - s * j * 0.52, r = 0.1 + 0.13 * q(j + s), c = [stahl, rost, '#5c3a2a', '#7f8a86', '#3e4448'][Math.floor(q(j * 3 + s) * 5)]!, knick = 6.4 + q(j + 9) * 1.4;
    k.tube('guss', q(j + s * 5) < 0.4 ? [f.p(x, 0, d), f.p(x, knick, d), f.p(x - s * (1.4 + j), knick + 0.5, d), f.p(x - s * (1.4 + j), 8.5, d)] : [f.p(x, 0, d), f.p(x, 8.5, d)], r, 10, c, { cap: false });
    for (const y of [0.35, 2.3 + q(j + 2) * 1.2, 5.2]) k.tube('guss', [f.p(x, y, d), f.p(x, y + 0.09, d)], r + 0.07, 12, blei);
    if (q(j + s * 2 + 4) < 0.45) k.tube('lack', Array.from({ length: 13 }, (_, i): P3 => f.p(x + Math.cos((i * Math.PI) / 6) * 0.24, 1.35 + Math.sin((i * Math.PI) / 6) * 0.24, d + r + 0.2)), 0.024, 5, '#a3231c', { cap: false });
  }
  // Schaltschränke in der Mitte, darüber Kabelwanne und Fallleitungen
  for (let j = 0; j < 3; j++) {
    const x = m - 1.35 + j * 0.92, h = 1.7 + 0.5 * q(j + 20), t = ['#6f7d78', '#58645f', '#8a8c80'][Math.floor(q(j + 30) * 3)]!;
    k.box('lack', f, x, x + 0.86, 0.12, 0.12 + h, -T + 0.06, -T + 0.52, t, 'b');
    k.box('guss', f, x + 0.4, x + 0.43, 0.2, h, -T + 0.52, -T + 0.53, '#23282a', 'b');
    k.box('glow', f, x + 0.16, x + 0.22, h - 0.2, h - 0.14, -T + 0.52, -T + 0.54, scale(q(j + 40) < 0.6 ? '#7dff8a' : '#ff5a3a', 1.6));
    k.tube('gummi', [f.p(x + 0.3, 0.1 + h, -T + 0.25), f.p(x + 0.32, 7.6, -T + 0.2)], 0.04, 5, '#26282a', { cap: false });
  }
  k.box('galv', f, a + 0.3, b - 0.3, 7.6, 7.78, -T + 0.06, -T + 0.5, '#7c8183', 'b');
  // Lüftungskanal unter der Galerie mit Muffen und Auslässen
  k.tube('galv', [f.p(a, 7.55, -1.5), f.p(b, 7.55, -1.5)], 0.42, 14, '#878d8f', { cap: false });
  for (const x of [a + 1.2, m, b - 1.2]) { k.tube('galv', [f.p(x - 0.05, 7.55, -1.5), f.p(x + 0.05, 7.55, -1.5)], 0.47, 14, '#5f6668'); k.tube('guss', [f.p(x, 7.8, -1.5), f.p(x, 8.6, -1.5)], 0.03, 4, blei, { cap: false }); }
  k.tube('galv', [f.p(m + 1.6, 7.3, -1.5), f.p(m + 1.6, 6.5, -1.45), f.p(m + 1.6, 6.3, -1.3)], [0.2, 0.2, 0.34], 12, '#7a8082', { cap: false });
}
/** Stellspindel auf dem Walzgerüst. */
function drehkoerper2(k: Kit, f: Frame, a: number, y: number, d: number): void {
  k.tube('guss', [f.p(a, y, d), f.p(a, y + 0.3, d), f.p(a, y + 0.32, d), f.p(a, y + 1.4, d)], [0.4, 0.4, 0.14, 0.14], 14, stahl);
  k.tube('lack', Array.from({ length: 17 }, (_, i): P3 => f.p(a + Math.cos((i * Math.PI) / 8) * 0.42, y + 1.35, d + Math.sin((i * Math.PI) / 8) * 0.42)), 0.035, 6, '#a3231c', { cap: false });
}
/** Anfahrschutz am Stützenfuß: Warnblech, Rammbügel mit Schrammen, dazu Steigleitung, Löscher oder Schaltkasten. Bleibt hinter d = 0. */
function pfeilerschutz(k: Kit, f: Frame, a: number, n: number): void {
  k.box('lack', f, a - 0.36, a + 0.36, 0.12, 0.88, -0.36, -0.345, safran);
  for (let i = 0; i < 4; i++) { const q = a - 0.36 + i * 0.18; k.quad('lack', [f.p(q, 0.12, -0.34), f.p(q + 0.09, 0.12, -0.34), f.p(Math.min(a + 0.36, q + 0.27), 0.88, -0.34), f.p(q + 0.18, 0.88, -0.34)], '#17181a', [0, 0], { shadow: false }); }
  k.tube('lack', [f.p(a - 0.56, 0, -0.14), f.p(a - 0.56, 0.6, -0.14), f.p(a - 0.48, 0.68, -0.14), f.p(a + 0.48, 0.68, -0.14), f.p(a + 0.56, 0.6, -0.14), f.p(a + 0.56, 0, -0.14)], 0.055, 8, safran, { cap: false });
  for (const [q, l] of [[-0.3, 0.13], [0.05, 0.08], [0.32, 0.1]] as const) k.tube(n % 2 ? 'guss' : 'lack', [f.p(a + q - l, 0.68, -0.14), f.p(a + q + l, 0.68, -0.14)], 0.057, 8, n % 2 ? '#6d5a4a' : '#17181a', { cap: false });
  for (const s of [-1, 1]) k.box('guss', f, a + s * 0.56 - 0.12, a + s * 0.56 + 0.12, 0, 0.025, -0.24, -0.03, blei);
  k.tube('lack', [f.p(a - 0.44, 0.1, -0.52), f.p(a - 0.44, 8.5, -0.52)], 0.055, 7, n % 2 ? '#8a2a20' : '#6f7d78', { cap: false });
  for (const y of [1.4, 3.6, 5.8]) k.box('guss', f, a - 0.52, a - 0.3, y, y + 0.06, -0.6, -0.44, blei);
  if (n % 3 === 0) {
    // Löscher am Haken, darüber das rote Schild
    k.tube('lack', [f.p(a + 0.1, 1.02, -0.27), f.p(a + 0.1, 1.06, -0.27), f.p(a + 0.1, 1.46, -0.27), f.p(a + 0.1, 1.54, -0.27)], [0.07, 0.085, 0.085, 0.035], 12, '#b3241b');
    k.box('gummi', f, a + 0.04, a + 0.16, 1.54, 1.62, -0.3, -0.24, '#17181a'); k.tube('gummi', [f.p(a + 0.13, 1.58, -0.25), f.p(a + 0.23, 1.44, -0.24), f.p(a + 0.2, 1.14, -0.24)], 0.014, 5, '#17181a', { cap: false });
    k.box('lack', f, a - 0.2, a + 0.2, 2.62, 3.02, -0.38, -0.35, '#b3241b'); k.box('lack', f, a - 0.05, a + 0.05, 2.7, 2.9, -0.35, -0.345, '#ece6d8');
  } else if (n % 3 === 1) {
    k.box('lack', f, a - 0.22, a + 0.22, 1.2, 1.8, -0.385, -0.22, '#6f7d78', 'b'); k.box('glow', f, a + 0.1, a + 0.14, 1.66, 1.7, -0.22, -0.215, scale('#7dff8a', 1.4)); k.box('lack', f, a - 0.14, a + 0.02, 1.36, 1.54, -0.22, -0.214, safran);
    k.tube('gummi', [f.p(a, 1.8, -0.3), f.p(a, 5.4, -0.3)], 0.022, 5, '#1b1c1e', { cap: false });
  } else k.fundus('fass_a', f.p(a + 0.95, 0, -0.75), { dreh: n * 50, mass: 1.1 });
}
function dress(k: Kit, built: BuiltLevel) {
  for (const [seite, [f, len]] of seiten.entries()) {
    const w = len / (len === 152 ? 12 : 10);
    for (let i = 0; i < len / w - 0.01; i++) {
      const a = w * i, b = a + w, m = a + w / 2, n = seite * 13 + i, z = (n * 0.618) % 1;
      const tor = seite === 3 && (i === 4 || i === 5),
        ofen = (seite === 2 && (i === 3 || i === 6)) || (seite === 1 && (i === 2 || i === 9));
      const putz = z < 0.4 ? '#8a5a48' : z < 0.7 ? '#a19a8c' : '#8f8d86';
      if (!tor) {
        // Rückwand, Boden und Trennpfeiler der Bucht
        k.box('ziegel', f, a, b, 0, 9, -T - 0.3, -T, scale(putz, 0.8), 'blru');
        k.box('tileWall', f, a, b, 0, 2.1, -T, -T + 0.05, '#b8b5aa', 'blru');
        k.quad('halle', [f.p(a, -0.004, -T), f.p(b, -0.004, -T), f.p(b, -0.004, 0.05), f.p(a, -0.004, 0.05)].reverse() as unknown as [P3, P3, P3, P3], '#6a6965', [0, 0], { shadow: false });
        if (ofen) {
          k.box('ziegel', f, a + 0.9, b - 0.9, 0, 8, -2.6, -0.5, '#6e4a3c');
          for (const q of [a + 0.9, b - 0.9]) k.box('guss', f, q - 0.25, q + 0.25, 0, 8.1, -0.75, -0.35, blei);
          for (const y of [1.6, 3.5, 7.4]) k.box('guss', f, a + 0.7, b - 0.7, y, y + 0.36, -0.6, -0.34, blei);
          k.box('dark', f, a + 1.7, b - 1.7, 3.86, 7.3, -0.5, -0.42, '#1a1410');
          for (let j = -3; j <= 3; j++) k.box('glow', f, m + j * 1.1 - 0.42, m + j * 1.1 + 0.42, 4.2, 6.9 - Math.abs(j) * 0.16, -0.42, -0.38, scale(j % 2 ? '#ff9a3a' : '#ff7a2a', 1.7));
          for (let j = -3; j < 3; j++) k.box('guss', f, m + j * 1.1 + 0.44, m + j * 1.1 + 0.66, 3.9, 7.3, -0.4, -0.24, '#3a2c26');
          k.halo(f.p(m, 5.5, 0.8), 6, glut, 0.5);
          k.lamp(f.p(m, 4.6, 4), glut, 520, 21);
          for (const j of [-1, 1]) {
            const x = m + j * 4.77;
            flanschrohr(k, [f.p(x, 0.2, 0.05), f.p(x, 7, 0.05), f.p(x, 8, -1), f.p(x, 8, -4.6), f.p(x, 31, -4.6)], 0.5, rost, blei);
          }
        } else {
          wandtechnik(k, f, a, b, n);
          bucht(k, f, a, b, [0, 3, 2, 4, 1, 0, 5, 2, 3, 4, 0, 1][(i + seite * 5) % 12]!, n);
          if (n % 5 !== 2 && n % 5 !== 4) for (const s of [-1, 1]) werksfenster(k, f, m + s * 3 - 1.35, m + s * 3 + 1.35, 3.1, 7, -T + 0.02, 4, 5, 0.35, 1.45, n * 2 + s);
          k.lamp(f.p(m, 5, -4.2), tag, 26);
        }
      }
      // Obere Wand: gestrichener Ziegel, darüber Ruß, drei hohe Fenster
      k.box('ziegel', f, a, b, 8.6, 13, -2, -1.7, putz, 'blru');
      k.box('ziegel', f, a, b, 13, 22, -2, -1.7, scale(putz, 0.62), 'blru');
      for (let j = -1; j <= 1; j++) werksfenster(k, f, m + j * 3.7 - 1.5, m + j * 3.7 + 1.5, 12.2, 18.2, -1.66, 4, 6, 0.55, 1.75, n * 5 + j);
      k.lamp(f.p(m, 14.5, 1), tag, 104);
      // Streulicht der Oberlichter vor Rampe und Bucht, sonst versinkt der Rand der Halle im Schwarz
      k.lamp(f.p(m, 7, 6.5), istNacht() ? '#ffcf96' : tag, istNacht() ? 70 : 170, 14);
      if (!(seite === 3 && i === 5)) {
        // Genietete Doppel-T-Stütze mit Fuß und Kragarm für die Kranbahn
        k.box('guss', f, a - 0.05, a + 0.05, 0, 22, -1.7, -0.45, blei);
        for (const d of [-1.7, -0.47]) k.box('guss', f, a - 0.34, a + 0.34, 0, 22, d, d + 0.07, blei);
        k.box('guss', f, a - 0.5, a + 0.5, 0, 0.12, -1.75, -0.3, blei);
        for (const y of [0.9, 8.4, 9.4, 11.4, 19.6]) { k.box('guss', f, a - 0.42, a + 0.42, y, y + 0.34, -0.46, -0.36, stahl); for (const q of [-0.3, 0, 0.3]) k.box('guss', f, a + q - 0.035, a + q + 0.035, y + 0.13, y + 0.2, -0.36, -0.32, '#6d7376'); }
        k.box('lack', f, a - 0.35, a + 0.35, 0.9, 2.5, -0.4, -0.385, n % 3 ? '#8f2f22' : safran);
        if (seite > 1) pfeilerschutz(k, f, a, n);
      }
      // Galerie: Gitterrost, Randträger, Geländer
      k.box('riffel', f, a, b, 8.86, 8.98, -T, 1.9, '#6e7376');
      k.box('guss', f, a, b, 8.55, 9.05, 1.72, 1.86, blei);
      for (let q = a + w / 6; q < b; q += w / 3) k.box('guss', f, q - 0.07, q + 0.07, 8.5, 8.86, -1.6, 1.72, blei);
      for (const y of [9.5, 10.05]) k.tube('lack', [f.p(a, y, 1.82), f.p(b, y, 1.82)], 0.036, 6, safran, { cap: false });
      for (let j = 0; j < 6; j++) k.tube('lack', [f.p(a + (j * w) / 6, 8.98, 1.82), f.p(a + (j * w) / 6, 10.05, 1.82)], 0.034, 6, safran, { cap: false });
      // Die Natur holt sich die Halle zurück: Grün quillt unter der Galerie hervor und steht am Fuß der Stützen
      if (n % 3 === 1 && !tor && !ofen) haengegruen(k, f.p(a + 1.2, 7.55, 2.14), f.p(b - 1.2, 7.55, 2.14), [f.n[0], f.n[2]], 2.6 + (n % 4) * 0.5, n + 300, '#4a3a30', 0.9, STAUBGRUEN);
      if (n % 2 === 0 && seite < 2) for (const [q, s, d] of [[-0.75, 0.75, -0.1], [0.7, 0.55, 0.05], [1.25, 0.4, -0.3]] as const) { const p = f.p(a + q, 0, d); if (!k.belegt.some((o) => Math.hypot(o[0] - p[0], o[2] - p[2]) < o[3] + s * 0.5)) strauch(k, p[0], 0, p[2], s, n * 3 + Math.round(q * 4)); }
      // Rohrstrang und Kabeltrasse
      k.tube('guss', [f.p(a, 10.9, -1.25), f.p(b, 10.9, -1.25)], 0.26, 12, n % 4 ? stahl : rost, { cap: false });
      k.tube('galv', [f.p(a, 11.5, -1.35), f.p(b, 11.5, -1.35)], 0.15, 10, '#9a9d9b', { cap: false });
      k.tube('guss', [f.p(m - 0.06, 10.9, -1.25), f.p(m + 0.06, 10.9, -1.25)], 0.37, 12, blei);
      for (const y of [20.1, 20.35, 20.6]) k.tube('gummi', [f.p(a, y, -1.55), f.p(b, y, -1.55)], 0.045, 5, '#26282a', { cap: false });
      if (i % 4 === 2 && !tor && !ofen) steigleiter(k, f, b - 0.9, 9, 21, -1.45, '#5a5f62');
      if (i % 3 === 1 && !tor) { k.fundus('luftrohr_ventfan', f.p(a + 1, 10, -1.6), { dreh: (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI, mass: 2 }); k.fundus('fass_a', f.p(b - 1.2, 8.98, -0.9), { dreh: n * 40, mass: 1.1 }); k.fundus('wooden_crate_01', f.p(b - 2.4, 8.98, -0.9), { dreh: n * 25, mass: 1.6 }); }
    }
  }
  // Dach über den Seitenschiffen mit Oberlichtbändern, mittig freie Sicht durch die Fachwerkträger.
  for (const s of [-1, 1]) {
    const z = s === 1 ? 120 : 0, innen = z - 21 * s, D = (q: number): number => 21.95 + q * 0.105;
    for (let i = 0; i < 24; i++) {
      const x0 = -2 + i * 6.5, x1 = x0 + 6.5;
      for (const [q0, q1, hell] of [[-6.5, 7, 0], [7, 11, 1], [11, 21.4, 0]] as const) {
        const p: [P3, P3, P3, P3] = [[x0, D(q0), z - s * q0], [x1, D(q0), z - s * q0], [x1, D(q1), z - s * q1], [x0, D(q1), z - s * q1]], q = (s < 0 ? p : [p[3], p[2], p[1], p[0]]) as [P3, P3, P3, P3];
        if (hell && i % 5 !== 3) k.quad('glow', q, scale(tag, 1.25 + 0.4 * ((i * 0.37) % 1)), [0, 0], { shadow: false });
        else k.quad('corr', q, i % 7 === 3 ? '#6b4433' : '#4a4d4c');
        k.quad('corr', q.map((v): P3 => [v[0], v[1] + 0.09, v[2]]).reverse() as unknown as [P3, P3, P3, P3], '#6d6a63');
      }
      for (const q of [7, 9, 11]) k.block('guss', x0 + 3.25, D(q) - 0.2, z - s * q, 6.5, 0.2, 0.1, blei, 0, '');
      for (const q of [1, 4, 14, 17.5, 21]) k.block('guss', x0 + 3.25, D(q) - 0.34, z - s * q, 6.5, 0.3, 0.13, blei, 0, '');
    }
    for (let x = 6; x < 152; x += 12) {
      k.fundus('hanging_industrial_lamp', [x, 15.9, z - 10 * s], { mass: 2.2, immer: true });
      k.tube('gummi', [[x, 15.9, z - 10 * s], [x, 22.8, z - 10 * s]], 0.03, 5, '#1c1e20');
      k.block('glow', x, 13.06, z - 10 * s, 0.5, 0.05, 0.5, scale('#fff0d0', 2.2), 0, '');
      k.lamp([x, 11.5, z - 10 * s], '#ffe9c4', 95);
      k.halo([x, 13, z - 10 * s], 1.6, '#ffdc9a', 0.3);
    }
    k.block('guss', 76, 20.9, innen, 154, 0.72, 0.12, blei, 0, '');
    for (const y of [20.86, 21.6]) k.block('guss', 76, y, innen, 154, 0.08, 0.44, blei, 0, '');
    for (let x = 0; x <= 152; x += 19) {
      const U: P3 = [x, 14, z], I: P3 = [x, 21, innen], F: P3 = [x, 26, 60];
      k.tube('guss', [U, I], 0.24, 6, blei);
      k.tube('guss', [I, F], 0.24, 6, blei);
      k.tube('guss', [[x, 20, innen], [x, 21.5, 60]], 0.2, 6, blei);
      const v: P3[] = [];
      for (let j = 0; j <= 10; j++) v.push([x, j % 2 ? 21 + 0.5 * j : 20 + 0.15 * j, innen - 3.9 * s * j]);
      k.tube('guss', v, 0.095, 6, stahl);
      for (const p of v) knoten(k, p[0], p[1], p[2], 0.7, blei);
      knoten(k, x, 20.6, innen, 1.3, blei);
      // Fachwerk des Seitenschiffs
      const h: P3[] = [];
      for (let j = 0; j <= 6; j++) h.push([x, j % 2 ? D(j * 3.5) - 0.3 : 14 + 7 * (j / 6), z - s * j * 3.5]);
      k.tube('guss', h, 0.09, 6, stahl);
      k.tube('guss', [[x, D(0) - 0.35, z], [x, D(21) - 0.35, innen]], 0.17, 6, blei);
      for (const p of h) knoten(k, p[0], p[1], p[2], 0.6, blei);
    }
  }
  // Kranbrücken: genietete Kastenträger mit Laufkatze
  for (const x of [83, 97]) {
    k.block('lack', x, 15, 60, 0.5, 1.5, 112, '#b98a2c', 0, '');
    for (const y of [14.82, 16.42]) k.block('guss', x, y, 60, 0.9, 0.16, 112, blei, 0, '');
    for (let z = 6; z < 116; z += 2.2) k.block('guss', x, 15, z, 0.62, 1.42, 0.07, '#8a6a2a', 0, '');
    for (const z of [8, 28, 48, 68, 88, 108]) k.tube('guss', [[x, 16.55, z], [x, 21, z]], 0.1, 6, blei);
    // Schleppkabel in Schlaufen unter dem Träger, Warnfelder an den Enden, Traglastschild und Kettenzüge mit Haken
    const s = x === 83 ? -1 : 1, v = x + s * 0.3;
    for (let z = 10; z < 108; z += 4.6) if (Math.abs(z - 24) > 4 && Math.abs(z - 92) > 4) { k.tube('gummi', Array.from({ length: 7 }, (_, i): P3 => [v + s * 0.16, 14.8 - 1.15 * Math.sin((i / 6) * Math.PI) ** 0.8, z + (i / 6) * 4.6]), 0.045, 5, '#1b1c1e', { cap: false }); k.block('guss', v + s * 0.12, 14.72, z, 0.12, 0.2, 0.2, '#565b5e', 0, ''); }
    for (const z of [9, 60, 111]) for (let i = -4; i <= 4; i++) k.quad('lack', ([[v, 15.1, z + i * 0.8 - 0.2], [v, 15.1, z + i * 0.8 + 0.2], [v, 16.3, z + i * 0.8 + 0.75], [v, 16.3, z + i * 0.8 + 0.35]] as P3[]).reverse() as unknown as [P3, P3, P3, P3], '#17181a', [0, 0], { shadow: false });
    for (const [z, h] of [[17, 5.2], [38, 2.4], [79, 5.6], [101, 6.8]] as const) {
      k.block('lack', v, 14.1, z, 0.7, 0.7, 1.1, z % 2 ? '#a3231c' : '#2f5f73', 0, ''); k.block('guss', v, 13.95, z, 0.8, 0.16, 0.7, blei, 0, '');
      for (const q of [-0.16, 0.16]) k.tube('guss', [[v, 14, z + q], [v, 14 - h, z + q * 0.6]], 0.035, 5, '#55595c', { cap: false });
      k.block('lack', v, 13.6 - h, z, 0.34, 0.5, 0.42, safran, 0, '');
      k.tube('guss', Array.from({ length: 9 }, (_, i): P3 => { const u = -0.4 + (i / 8) * 4.2; return [v, 13.3 - h + Math.cos(u) * 0.26, z + Math.sin(u) * 0.26]; }), 0.05, 6, blei);
      // Steuerbirne am Kabel
      k.tube('gummi', [[v, 14.1, z + 0.5], [v + 0.1, 11.5, z + 0.75], [v, 9.6, z + 0.6]], 0.025, 4, '#1b1c1e', { cap: false }); k.block('lack', v, 9.1, z + 0.6, 0.12, 0.5, 0.16, safran, 0, '');
    }
  }
  // Efeu hängt von den kühlen Enden der Kranbahn und Längsträger, nie über der Glut
  for (const [x, a, b, t] of [[83, 26, 35, 3.4], [83, 84, 97, 3.2], [97, 28, 36, 3.6], [97, 86, 96, 3]] as const) haengegruen(k, [x + (x === 83 ? -0.62 : 0.62), 14.35, a], [x + (x === 83 ? -0.62 : 0.62), 14.35, b], [x === 83 ? -1 : 1, 0], t, x + a, '#5c4426', 1.15, STAUBGRUEN);
  for (const [s, a, b, t] of [[-1, 21, 36, 3.8], [-1, 116, 131, 3.6], [1, 9, 24, 3.6], [1, 40, 52, 3], [1, 108, 120, 3.8]] as const) { const z = s === 1 ? 98.6 : 21.4; haengegruen(k, [a, 20.45, z], [b, 20.45, z], [0, -s], t, a + 7, '#3a3f42', 1.2, STAUBGRUEN); }
  for (const [z, n] of [[24, 3.2], [92, 4.4]] as const) {
    k.block('lack', 90, 16.6, z, 15.4, 1.3, 1.7, '#a87d2a', 0, '');
    k.block('guss', 90, 16.4, z, 15.8, 0.22, 2, blei, 0, '');
    k.block('guss', 87.4, 17.9, z, 2, 1.1, 1.3, gruen, 0, '');
    k.tube('guss', [[89.4, 18.5, z - 0.7], [92.6, 18.5, z - 0.7]], 0.5, 18, stahl);
    for (const q of [-0.35, 0.35]) k.tube('guss', [[91 + q, 18, z], [91 + q, 16 - n, z]], 0.03, 5, '#1f2224', { cap: false });
    k.block('lack', 91, 15.2 - n, z, 1.1, 0.9, 0.5, safran, 0, '');
    k.tube('guss', Array.from({ length: 11 }, (_, i): P3 => { const u = -0.5 + (i / 10) * 4.4; return [91 + Math.sin(u) * 0.42, 14.5 - n - Math.cos(u - 3.14) * -0.42, z]; }), 0.09, 8, blei);
  }
  for (const x of [24, 48, 72, 96, 120, 136]) for (const z of [12, 35, 60, 83, 106]) k.lamp([x, 6, z], z === 60 ? '#e8eef8' : '#ffe6c4', z === 60 ? 26 : 16);
  // Werkstattecke am Westfenster: Fensterlicht auf Boden und Regalen, nachts eine Arbeitslampe
  for (const z of [94, 100]) k.lamp([-3.2, 3.4, z], istNacht() ? '#ffcf96' : '#dfe6f0', istNacht() ? 90 : 130, 11);
  if (istNacht()) {
    // Widerschein der Schmelze an Kranträgern und Kabelschlaufen
    for (const x of [83, 97]) for (const z of [22, 46, 74, 98]) k.lamp([x + (x === 83 ? -2 : 2), 11.8, z], '#ff7b29', 70, 11);
    // Die Einfahrt liegt unter der Galerie. Seitlich versetzte Lampen beleuchten
    // Hemd und Brett von hinten und zeichnen die beiden ersten Rohrbögen nach.
    for (const x of [7, 14, 21]) {
      k.lamp([x, 4.5, 57], '#ffe0ad', 65);
      k.lamp([x, 4.5, 63], '#a6e2fc', 48);
    }
    k.lamp([31, 4.8, 30], '#ffe4ba', 68);
    k.lamp([129, 4.8, 93], '#ffe4ba', 68);
  }
  // Markierungen schließen mit der befahrbaren Geometrie ab.
  for (const [x, a, z, h, l] of [
    [62, 90, 6, 8, 32],
    [52, 100, 25, 3, 12],
    [52, 100, 103, 3, 12],
    [34, 46, 44, 1.15, 4],
    [34, 46, 70, 1.15, 4],
    [104, 116, 17, 1.15, 4],
    [52, 64, 80, 1.15, 4],
  ] as const) {
    for (const u of [z + 0.56, z + (h < 2 ? 4.44 : 7.44)]) {
      for (const [x0, y0, x1, y1] of [
        [x - l, 0, x, h],
        [x, h, a, h],
        [a, h, a + l, 0],
      ] as const)
        k.quad(
          'paint',
          [
            [x0, y0 + 0.018, u + 0.12],
            [x1, y1 + 0.018, u + 0.12],
            [x1, y1 + 0.018, u - 0.12],
            [x0, y0 + 0.018, u - 0.12],
          ],
          safran,
        );
    }
  }
  for (const z of [49, 71]) {
    panel(k, 'steel', 84, z - 4, 96, z + 4, 0, blei);
    for (const d of [-1, 1]) for (let x = 84; x < 96; x += 0.8) k.block('paint', x, 0.014, z + d * 4.15, 0.42, 0.012, 0.39, safran, 25);
  }
  for (const z of [56, 64]) panel(k, 'paint', 55, z - 0.09, 121, z + 0.09, 0, '#e3d8b3');
  // Eingelassene glühende Schlackenroste, Warnstreifen und Industrie-Markierungen im Hallenboden
  for (const [x0, z0, x1, z1] of [[18, 22, 34, 34], [18, 86, 34, 98], [116, 22, 132, 34], [116, 86, 132, 98]] as const) {
    panel(k, 'guss', x0, z0, x1, z1, 0.008, '#2a2523', { rim: safran, rimMat: 'paint', rimW: 0.16 });
    for (let x = x0 + 1.2; x < x1 - 0.6; x += 2.0) for (const [b, h, c] of [[0.34, 0.012, '#7a1d08'], [0.2, 0.0145, '#d8480f'], [0.07, 0.017, '#ff9a45']] as const) k.block('glow', x, h, (z0 + z1) / 2, b, 0.002, z1 - z0 - 1.2, scale(c, 0.8));
    for (let z = z0 + 1.5; z < z1 - 0.6; z += 2.2) { k.block('riffel', (x0 + x1) / 2, 0.02, z, x1 - x0 - 0.8, 0.01, 1.1, '#6d7274'); for (const d of [0.66, 0.88, 1.1, 1.32, 1.54]) if (z + d < z1 - 0.5) k.block('guss', (x0 + x1) / 2, 0.02, z + d, x1 - x0 - 0.8, 0.012, 0.075, '#5b5f61'); }
  }
  // Hängende Stahlketten und gelbe Warnleuchten unter den Dachbindern
  for (const x of [38, 76, 114]) for (const z of [22, 98]) {
    k.tube('steel', [[x, 20.8, z], [x, 12.2, z]], 0.09, 6, blei);
    k.block('steel', x, 11.4, z, 1.3, 0.9, 1.3, rost);
  }
  // Werkszeug und Material in den Ecken und unter den Wandrampen, wo keine Linie läuft
  for (const [f, a, d, art, n] of [
    [seiten[0][0], 3.6, 1.4, 'lager', 1], [seiten[0][0], 148, 1.4, 'werkstatt', 2], [seiten[1][0], 3.6, 1.4, 'baustelle', 3], [seiten[1][0], 148, 1.4, 'lager', 4],
  ] as const) gruppe(k, art, f, a, d, n);
  himmelOrtDress(k, 'stahlwerk', built.rails);
  // Straße vor dem Westtor mit einer Sitzbank und Anfahrschutz.
  k.block('asphalt', -21, -0.18, 60, 42, 0.18, 60, '#55534f');
  for (const z of [48, 72]) {
    k.block('steel', -0.75, 0, z, 1, 9, 1, rost);
    for (let i = 0; i < 9; i++) k.block('paint', -0.75, i * 0.5, z, 1.04, 0.24, 1.04, safran);
    k.lamp([-2, 3.8, z], safran, 24);
  }
  for (const z of [66.4, 69.6]) {
    k.block('steel', -3, 0, z, 0.71, 0.47, 0.12, blei);
    k.block('steel', -3.31, 0.45, z, 0.1, 0.76, 0.12, blei);
  }
  for (let i = 0; i < 5; i++) {
    k.block('planks', -3.3 + i * 0.15, 0.46, 68, 0.133, 0.085, 3.8, '#b97542');
    k.block('planks', -3.25, 0.57 + i * 0.136, 68, 0.09, 0.116, 3.8, '#b97542');
  }
  k.lamp([-1, 4.5, 64], '#ffcf9a', 260, 18);
  for (const z of [44, 76]) k.block('ziegel', -13, 0, z + (z > 60 ? 5 : -5), 27, 6, 2, '#a5a096');
  stadt(k, { frei: [-46, -16, 222, 136], y: -0.2, seed: 71, strasse: 12, farben: ['#8a5a48', '#9a8f80', '#7b7f80', '#a59a88'], stock: [2, 5], arten: ['altbau', 'beton'], dach: ['flach'], tuerme: [0, 0, 1, 0, 0], boden: '#57565a', laterne: '#ffd9a0' });
}
function leben(b: Buehne) {
  for (const [text, x, y, z, yaw, w] of [
    ['NORTH 09', 66.5, 10.9, 2.05, 0, 11],
    ['SOUTH 09', 66.5, 10.9, 117.95, Math.PI, 11],
    ['STEEL WORKS', 149.9, 10.9, 60, -Math.PI / 2, 14],
    ['BLOCK 9', -2.3, 11.4, 60, -Math.PI / 2, 17],
  ] as const) {
    const s = schild([text], w, w > 14 ? 3.1 : 1.7, { grund: blei, farbe: '#ffc65b', leuchtet: true, groesse: 0.64, px: 38 });
    s.position.set(x, y, z);
    s.rotation.y = yaw;
    b.group.add(s);
  }
  // Sonne fällt durch die Oberlichtbänder beider Seitenschiffe und durch das offene Mittelschiff
  const bahnen: Bahn[] = [];
  for (let i = 0; i < 24; i++) if (i % 5 !== 3 && i % 2 === 0) for (const z of [9, 111]) bahnen.push([1.2 + i * 6.5, 22.8, z, 5.4]);
  for (let i = 0; i < 6; i++) bahnen.push([18 + i * 24, 24.5, 46 + (i % 2) * 24, 9]);
  lichtbahnen(b, bahnen, [0.19, 0.165, 0.126]);
  const p = b.punkte(320, 0.14);
  const ort = new Float32Array(320), drift = new Float32Array(320);
  for (let i = 0; i < 320; i++) {
    ort[i] = (i % 2 === 0 ? 42 : 78) + Math.sin(i * 53) * 3;
    drift[i] = Math.cos(i * 17);
    p.col[3*i] = 2;
    p.col[3*i+2] = 0.04;
  }
  b.jeBild((t) => {
    for (let i = 0; i < 320; i++) {
      const u = (t * 0.61 + i * 0.173) % 1,
        j = 3 * i;
      p.pos[j] = 151.8 - 4 * u;
      p.pos[j + 1] = 4.6 + u * 5 - 3 * u * u;
      p.pos[j + 2] = ort[i]! + u * drift[i]!;
      p.col[j + 1] = 0.31 + 0.52 * u;
    }
    p.fertig();
  });
  himmelOrtLeben(b, 'stahlwerk');
}
export const STAHLWERK_THEME: LookTheme = {
  id: 'stahlwerk',
  msaaRetina: true,
  eckenTag: 1.15, nachthimmel: 1.053, nachtdunst: 1.05,
  sun: { azimuthDeg: 222, elevationDeg: 47, color: '#fff0d8', intensity: 4.9 },
  nachtlicht: 1.5,
  sky: { foto: 'grau', hell: 0.8, zenith: '#7f93a8', mid: '#a9b8c4', horizon: '#ccd4d8', sunGlow: '#fff2dc', ground: '#3a3c3e', clouds: 0.4, light: 0.551 },
  fogDensity: 0.0025, bodenDunst: 0,
  bounce: 0.94,
  lampen: 1.5,
  exposure: 1.02,
  bild: { tag: 1.2, kontrast: 1.1, satt: 0.98, glanz: 0.12, fuss: 1.17, schatten: '#d4e2fc', licht: '#fff6ea' },
  surfaces: {
    // Staubiger Boden, dazwischen blank gelaufene Bahnen und alte Ölflecken mit Regenbogenrand
    halle: { tint: '#75736d', rough: 0.62, nass: 0.4, farbe: /* glsl */ `
  {
    a *= vColor.rgb;
    float s = smoothstep( 0.42, 0.62, mB.r * 0.6 + mC.g * 0.4 ), l = mC.b * 0.55 + mB.g * 0.45 + ( texture2D( lookNoise, pl / 0.37 ).a - 0.5 ) * 0.09;
    // Altes Öl zieht weich in den Beton ein; nur an wenigen Stellen steht es noch dunkel und glänzend
    float hof = smoothstep( 0.52, 0.74, l ), o = smoothstep( 0.63, 0.76, l ) * smoothstep( 0.46, 0.62, mA.g );
    a *= mix( vec3( 0.92, 0.93, 0.95 ), vec3( 1.3, 1.25, 1.15 ), s );
    rough = mix( rough * 0.8, 0.9, s );
    a *= mix( vec3( 1.0 ), vec3( 0.66, 0.64, 0.61 ), hof );
    a = mix( a, vec3( 0.05, 0.046, 0.042 ), 0.62 * o );
    a += o * ( 1.0 - o ) * 0.07 * ( 0.5 + 0.5 * cos( vec3( 0.0, 2.1, 4.2 ) + l * 160.0 ) );
    rough = mix( rough, 0.3, o );
  }` },
    guss: { env: 1.45 },
    riffel: { tint: '#a3a19c', metal: 0.62, rough: 0.52 },
    concSlope: { tint: '#a39e95', rough: 0.6 },
    // Rampenseiten: lackierte Blechfelder zwischen Stahlträgern, oben und unten ein Riegel mit Nieten, der Lack blättert vom Rost
    corrRust: { tint: '#5a5a5c', metal: 0.16, rough: 0.5, streaks: 0.9, sockel: [0, 0.7, 0.45, '#3a2418'], farbe: /* glsl */ `
  {
    vec2 u = vLookUv; float px = length( fwidth( u ) ), nah = 1.0 - smoothstep( 0.05, 0.2, px );
    float feld = floor( u.x / 3.0 ), x = abs( fract( u.x / 3.0 ) - 0.5 ) * 3.0, t = 1.5 - x, h = lkHash( vec2( feld, 5.0 ) );
    vec3 lack = h < 0.4 ? vec3( 0.16, 0.225, 0.245 ) : h < 0.7 ? vec3( 0.26, 0.25, 0.22 ) : h < 0.88 ? vec3( 0.3, 0.125, 0.08 ) : vec3( 0.14, 0.195, 0.14 );
    vec4 f1 = texture2D( lookNoise, u / vec2( 1.3, 1.9 ) ), f2 = texture2D( lookNoise, u / 0.31 );
    float ab = smoothstep( 0.53, 0.68, 0.55 * f1.g + 0.3 * f2.a + 0.25 * mB.r ), ton = dot( a, vec3( 0.333 ) ) / 0.1;
    a = lack * clamp( 0.45 + 0.6 * ton, 0.3, 1.5 ) * ( 0.8 + 0.4 * f1.b );
    vec3 rost = mix( vec3( 0.13, 0.055, 0.025 ), vec3( 0.28, 0.125, 0.05 ), f2.g );
    // Unter jedem Träger und an jeder Niete läuft Rost herunter
    float lauf = smoothstep( 0.6, 0.85, texture2D( lookNoise, vec2( u.x / 0.7, u.y / 7.0 ) ).r );
    a = mix( a, rost, max( ab * 0.72, lauf * 0.45 ) );
    rough = mix( rough, 0.86, max( ab, lauf * 0.6 ) );
    // Träger: breiter Flansch mit Schattenfuge daneben
    float steg = 1.0 - smoothstep( 0.13, 0.13 + px, t ), schatten = 1.0 - smoothstep( 0.13, 0.42, t );
    a *= 1.0 - 0.6 * schatten * ( 1.0 - steg );
    vec3 stahl = mix( vec3( 0.075, 0.078, 0.085 ), rost, 0.7 * smoothstep( 0.55, 0.7, 0.5 * f2.g + 0.5 * f1.r ) );
    a = mix( a, stahl * ( 0.8 + 0.5 * f2.b ), steg );
    nxy = mix( nxy, ( vec2( f2.r, f2.g ) - 0.5 ) * 0.12, steg );
    nxy.x += nah * 0.7 * steg * smoothstep( 0.1, 0.13, t ) * ( fract( u.x / 3.0 ) < 0.5 ? 1.0 : -1.0 );
    vec2 n = vec2( t - 0.075, ( fract( u.y / 0.3 ) - 0.5 ) * 0.3 ); float d = length( n );
    float niete = steg * nah * ( 1.0 - smoothstep( 0.017, 0.022, d ) );
    a *= 1.0 + 0.5 * niete; a *= 1.0 - 0.45 * steg * nah * ( 1.0 - smoothstep( 0.0, 0.008, abs( d - 0.026 ) ) );
    nxy += niete * n * vec2( fract( u.x / 3.0 ) < 0.5 ? 1.0 : -1.0, 1.0 ) * 30.0;
    a *= mix( vec3( 1.0 ), vColor.rgb, 0.5 );
  }` },
    ziegel: { streaks: 1.35, macro: 0.4, sockel: [0, 3.2, 0.74, '#2a2724'] },
    lack: { set: 'conc_worn', contrast: 0.5, rough: 0.5, roughVar: 0.7, normal: 0.4, streaks: 1.3, macro: 0.3 },
  },
  level: {
    concrete: { wall: 'corrRust', surface: 'riffel' },
    slopeConcrete: { wall: 'corrRust', surface: 'concSlope' },
    plazaTile: { wall: 'concWall', surface: 'halle' },
  },
  stoffe: (mat, tint, oben) => (mat === 'steel' ? (tint === safran ? 'lack' : 'guss') : mat === 'paint' ? (oben ? 'strich' : 'lack') : mat),
  fallback: 'concWall',
  cuts: () => [],
  dress,
  leben,
  heights: [0, 34],
  schatten: [-16, -5, 166, 125, 34],
};
