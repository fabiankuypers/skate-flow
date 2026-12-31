/** Offene Ladenpassage unter den Messingbögen eines alten Lichtspielhauses. */
import { glaeser, kasse, muehle, obst, siebtraeger } from '../gastro';
import { lichtbahnen, type Bahn } from '../weit/lichtbahnen';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawText } from '../glyphs';
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Texture } from 'three';
import { EAST, Frame, NORTH, SOUTH, WEST, type Kit, type P3 } from '../kit';
import { panel } from '../ortBau';
import { palm } from '../parts';
import type { LookTheme } from '../theme';
import { kuebel } from '../weit/zierde';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import type { Buehne } from '../weit/leben';
import { schild } from './northside';
import { stadt } from '../weit/stadt';
import { LAEDEN, ladenEigen, type Laden } from '../weit/laeden';
import { istGold } from '../weit/stoffe';
import { holeBild } from '../../render/holen';

const gold = '#d9a95a',
  rosa = '#d92a63',
  blau = '#23282d',
  sahne = '#e4d8c3',
  jade = '#4c6a60',
  bronze = '#5b3b2a',
  basalt = '#5c564e';
const zeilen = [
  [new Frame([0, 0, 0], SOUTH), 16, 8, 0],
  [new Frame([128, 0, 100], NORTH), 16, 8, Math.PI],
  [new Frame([0, 0, 100], EAST), 10, 10, Math.PI / 2],
  [new Frame([128, 0, 0], WEST), 10, 10, -Math.PI / 2],
] as const;
const laeden = [
  'VINYL',
  'CLUB 9',
  'PALMS',
  'GOLD',
  'LUNA',
  'ARCADE',
  'SUNDAE',
  'PIER',
  'STUDIO',
  'SOCKS',
  'GEMS',
  'RADIO',
  'PLAZA',
  'DISCO',
  'TAPES',
  'SODA',
];
const NAMEN = [...laeden, 'BAKERY', 'COFFEE'];
/** Welcher Laden steht im Feld i der Zeile f? Bäckerei und Café haben feste Plätze. */
const ladenNr = (f: Frame, w: number, i: number, n: number): number => {
  const [x, , z] = f.p(w * (i + 0.5), 0, 0.21);
  return x === 92 && z > 98 ? 16 : x < 1 && z === 75 ? 17 : (i + 2 * n) % 16;
};
function laden(k: Kit, f: Frame, w: number, i: number, l: Laden) {
  const c = l.blende, art = i, wand = l.wand;
  for (const a of [1.6, w - 1.6]) k.lamp(f.p(a, 3.4, -2), '#ffe2c2', 40);
  k.lamp(f.p(w / 2, 8.8, 1.6), '#ffc592', 13);
  // Warme Lichtzunge aus dem Laden auf den Randboden
  k.lamp(f.p(w / 2, 2.6, 2.4), '#ffc78c', 62, 12);
  // Laden: fünf Meter tief, mit Dielen, Rückwand, Lichtdecke und echter Ware
  k.box('putz', f, 0, w, 0, 4.35, -4.95, -4.7, wand, 'blrtu');
  k.quad(art % 2 ? 'marmor' : 'parkett', [f.p(0, 0.015, 0), f.p(w, 0.015, 0), f.p(w, 0.015, -4.7), f.p(0, 0.015, -4.7)], art % 2 ? '#b9ae9d' : '#8a6040', [i, 0], { shadow: false });
  k.quad('putz', [f.p(0, 4.2, -4.7), f.p(w, 4.2, -4.7), f.p(w, 4.2, 0), f.p(0, 4.2, 0)], '#d9d4ca', [0, 0], { shadow: false });
  for (const a of [0.25, 0.5, 0.75]) k.box('glow', f, w * a - 0.55, w * a + 0.55, 4.14, 4.17, -3, -2.7, '#ffe6c2', 'btulr');
  k.box('glow', f, 0.5, w - 0.5, 3.7, 3.75, -4.68, -4.62, '#ffd9a6', 'blru');
  ladenEigen(k, f, w, i, l);
  // Front: schlanker schwarzer Stahl, Sockel, offene Tür in der Mitte
  const tuer = [w * 0.38, w * 0.62] as const;
  for (const [a, b] of [[0.55, tuer[0]], [tuer[1], w - 0.55]] as const) {
    k.box('granit', f, a, b, 0, 0.42, -0.62, -0.42, '#33302e');
    for (const x of [a, (a + b) / 2, b]) k.box('guss', f, x - 0.035, x + 0.035, 0.42, 4.2, -0.56, -0.46, blau);
    for (const y of [0.42, 3.1]) k.box('guss', f, a, b, y, y + 0.07, -0.56, -0.46, blau);
    // Schräge Glanzstreifen verraten die Scheibe
    k.box('steel', f, a, b, 1.02, 1.06, -0.45, -0.41, gold);
  }
  k.box('guss', f, 0.4, w - 0.4, 4.1, 4.36, -0.6, -0.4, blau);
  // Werbeblende mit Messingleisten, Marmorgesims und Pflanzkasten am Umgang
  k.box('paint', f, 0.55, w - 0.55, 4.36, 5.5, -0.71, 0.07, c, 'blr');
  for (const y of [4.34, 5.5]) k.box('steel', f, 0.5, w - 0.5, y, y + 0.06, -0.1, 0.13, gold, 'blru');
  k.box('planks', f, 0, w, 5.56, 6.45, -5, 2.4, '#7a4c2b');
  k.box('stucco', f, 0, w, 6.3, 6.5, 2.2, 2.56, sahne);
  k.box('glow', f, 0, w, 5.6, 5.65, 2.4, 2.43, i % 2 ? '#ff7aa0' : '#ffd9a0', 'blrt');
  k.box('steel', f, 0, w, 7.42, 7.48, 2.16, 2.26, gold);
  for (let j = 0; j < w; j += 0.5) k.box('steel', f, j, j + 0.022, 6.45, 7.44, 2.2, 2.222, blau, 'b');
  if (i % 2 === 0) {
    k.box('granit', f, 1.2, w - 1.2, 5.8, 6.42, 2.44, 2.96, '#3a3835');
    for (let a = 1.7, n = 0; a < w - 1.2; a += 0.95, n++) k.fundus((['bodendecker_a', 'busch_d', 'bodendecker_b', 'busch_b'] as const)[(n + i) % 4]!, f.p(a, 6.28, 2.7), { dreh: n * 77 + i * 40, mass: n % 2 ? 0.62 : 0.85 });
  }
  // Oben Bogenfenster mit echten Räumen dahinter
  k.box('glass', f, 0.5, w - 0.5, 6.5, 11.9, -0.7, -0.62, '#ffffff', 'blrtu');
  for (let n = 0; n <= 4; n++) { const x = 0.5 + ((w - 1) * n) / 4; k.box('guss', f, x - 0.045, x + 0.045, 6.5, 11.9, -0.62, -0.5, blau); }
  for (const y of [6.5, 8.9, 10.2]) k.box('guss', f, 0.5, w - 0.5, y, y + 0.08, -0.62, -0.5, blau);
  // Zwickel über dem Bogen: Stein, damit das Fenster wirklich rund endet
  const R = w / 2 - 0.45, B = (t: number): P3 => f.p(w / 2 - R * Math.cos(t), 8.6 + 3 * Math.sin(t), -0.3);
  for (let n = 0; n < 16; n++) {
    const a = (n * Math.PI) / 16, b = ((n + 1) * Math.PI) / 16, A = B(a), C = B(b), xa = w / 2 - R * Math.cos(a), xb = w / 2 - R * Math.cos(b);
    k.poly('stucco', [A, C, f.p(xb, 12.3, -0.3), f.p(xa, 12.3, -0.3)], [[xa, A[1]], [xb, C[1]], [xb, 12.3], [xa, 12.3]], '#8d6a4a', { shadow: false });
  }
  for (const [a, b] of [[0, 0.5], [w - 0.5, w]] as const) k.box('stucco', f, a, b, 6.45, 12.3, -0.8, -0.28, '#8d6a4a', 'b');
  k.box('planks', f, 0, w, 12.25, 14.4, -5, 0.1, '#6b4227');
  for (const [y, d, h] of [[12.2, 0.3, 0.22], [13.9, 0.42, 0.18], [14.25, 0.6, 0.24]] as const) k.box('stucco', f, 0, w, y, y + h, 0, d, sahne);
  // Pfeiler: Granitsockel, Marmorschaft, Messingringe
  k.tube('granit', [f.p(0, 0, -0.24), f.p(0, 0.3, -0.24), f.p(0, 0.34, -0.24), f.p(0, 1.3, -0.24)], [0.74, 0.74, 0.62, 0.62], 20, '#2f2c2b');
  k.tube('stucco', [f.p(0, 0.5, -0.24), f.p(0, 13.4, -0.24), f.p(0, 14.5, -0.24)], [0.54, 0.46, 0.8], 20, sahne, { cap: false });
  for (const y of [1.28, 4.2, 5.4, 6.5, 13.2]) k.tube('steel', [f.p(0, y, -0.24), f.p(0, y + 0.12, -0.24)], y < 2 ? 0.65 : 0.58, 20, gold, { cap: false });
  const arc = Array.from({ length: 25 }, (_, j) => f.p(w / 2 - R * Math.cos((j * Math.PI) / 24), 8.6 + 3 * Math.sin((j * Math.PI) / 24), -0.24));
  k.tube('stucco', arc, 0.2, 10, sahne);
  // Große Kübel neben jedem Pfeiler, dicht an der Ladenfront
  for (const [n, a] of [1.28, w - 1.28].entries()) {
    const [x, , z] = f.p(a, 0, 0.72);
    kuebel(k, x, 0, z, 1.12 + 0.16 * ((i * 3 + n) % 3), (i + n) % 3 === 0 ? 'baum' : 'blatt', i * 7 + n * 31 + Math.round(x), (['#c9bfae', '#3a3835', '#8f4a34'] as const)[(i + n) % 3]!, (i + n) % 3 === 1 ? 'granit' : 'putz');
  }
  k.tube('steel', arc.map(([x, y, z]): P3 => [x + f.n[0] * 0.14, y - 0.18, z + f.n[2] * 0.14]), 0.035, 6, gold);
}
function dress(k: Kit) {
  k.block('steel', 64, 0, 74, 10, 0.064, 0.28, bronze);
  for (const z of [73.9, 74.1]) k.block('steel', 64, 0.064, z, 10, 0.018, 0.045, gold);
  for (const [f, n, w] of zeilen) for (let i = 0; i < n; i++) laden(k, f.at(i * w, 0), w, i, LAEDEN[NAMEN[ladenNr(f, w, i, n)]!]!);
  // Luftige Dachbinder. Der Mittelhof bleibt zum Himmel offen.
  for (const x of [0, 16, 32, 48, 64, 80, 96, 112, 128]) {
    const bogen = (y: number) => Array.from({ length: 33 }, (_, i): P3 => [x, y + 13 * Math.sin((i * Math.PI) / 32), (100 * i) / 32]);
    const a = bogen(14.5),
      b = bogen(15.85);
    for (const p of [a, b]) k.tube('paint', p, 0.22, 7, blau);
    k.tube('glow', bogen(14.22), 0.065, 5, '#ffae72');
    k.tube(
      'galv',
      a.map((p, j) => (j % 2 ? p : b[j]!)),
      0.09,
      6,
      gold,
    );
    for (const z of [22, 50, 78]) {
      if (x === 64 && z === 50) continue; // hier hängt der Riesendonut (weit/wahrzeichen/galleria.ts)
      const y = 14 + 13 * Math.sin((z * Math.PI) / 100);
      k.tube(
        'wire',
        [
          [x, y, z],
          [x, y - 6, z],
        ],
        0.043,
        4,
        blau,
      );
      for (const r of [0.65, 1.3, 2.1]) k.tube('steel', Array.from({ length: 41 }, (_, i): P3 => [x + r * Math.cos((i * Math.PI) / 20), y - 5.93 + r * 0.7, z + r * Math.sin((i * Math.PI) / 20)]), 0.075, 8, gold);
      for (const r of [0.65, 1.3, 2.1])
        k.tube(
          'glow',
          Array.from({ length: 33 }, (_, i): P3 => [x + r * Math.cos((i * Math.PI) / 16), y - 6 + r * 0.7, z + r * Math.sin((i * Math.PI) / 16)]),
          0.03,
          6,
          '#ffe0a8',
        );
    }
  }
  for (const z of [0, 7, 14, 86, 93, 100]) {
    const h = 14.75 + 13 * Math.sin((z * Math.PI) / 100);
    k.block('paint', 64, h, z, 128, 0.29, 0.35, blau, 0, '');
    if (z === 0 || z === 100) k.block('paint', 64, h - 0.45, z, 128, 0.4, 3.8, blau, 0, '');
  }
  for (const x of [-9, 137]) for (let z = 6; z < 100; z += 11) palm(k, x, 0, z, 18 + (z % 6), 'feather', z + 50);
  for (const x of [1.5, 126.5]) for (const z of [33, 47, 62]) palm(k, x, 4, z, 9, 'fan', z + 40);
  for (const x of [13, 38, 64, 90, 115])
    for (const z of [22, 49, 76]) {
      k.lamp([x, 4, z], z === 49 ? '#cfe8ff' : '#ffe6c4', 54);
    }
  // Unter den Galerien fiel der Boden ins Schwarze: weiches Ladenlicht
  for (const x of [14, 113]) for (const z of [26, 38, 74]) k.lamp([x, 5.6, z], '#ffe3bd', k.nacht ? 120 : 150, 15);
  for (const x of [40, 51, 64, 78, 89]) {
    k.lamp([x, 12, 12], '#fff0dc', 35);
    k.lamp([x, 3, 88], '#ffd2a6', 26);
  }
  for (const z of [43, 57])
    for (const x of [57, 71]) {
      k.lamp([x, 1.3, z], '#70ecff', 11);
      k.halo([x, 0.62, z], 1.9, '#52d5ef', 0.62);
    }
  // Marmoreinlagen und warme Metallfugen folgen den Fahrwegen.
  for (const [x, z, a, b, c] of [
    [0, 18, 128, 26, basalt],
    [0, 73, 128, 80, basalt],
    [0, 90, 128, 100, jade],
    [0, 26, 18, 73, basalt],
    [110, 26, 128, 73, basalt],
    [18, 26, 32, 73, '#8f6a55'],
    [96, 26, 110, 73, '#8f6a55'],
    [32, 26, 96, 34, '#b7a58c'],
    [32, 64, 96, 73, '#b7a58c'],
    [34, 35, 42, 63, jade],
    [86, 35, 94, 63, jade],
    [44, 36, 84, 62, '#a8957c'],
    [54, 40, 74, 60, basalt],
  ] as const)
    panel(k, 'tileWall', x, z, a, b, 0, c, { rim: gold, rimMat: 'steel', rimW: 0.14, lift: x === 54 ? 0.022 : 0.009 });
  for (const x of [19, 31, 44, 84, 97, 109])
    for (const z of [28, 64]) {
      for (let i = 0; i < 5; i++) { k.block('marmor', x, 0.016, z + 1.6 * i, 0.86, 0.012, 0.86, '#3d332d', 45, 'u'); k.block('marmor', x, 0.02, z + 1.6 * i, 0.66, 0.012, 0.66, i % 2 ? '#a8563f' : '#d9c7a4', 45, 'u'); }
    }
  for (const z of [21.3, 25.2, 73.5, 77.3, 92.5, 96]) for (const x of [29, 99]) k.block('strich', x, 0.021, z, 50, 0.012, 0.11, gold);
  // Bodenbänder aus dunklem Marmor mit Rauten, bündig eingelegt
  for (const z of [80.2, 91.6]) k.block('marmor', 64, 0.004, z, 68, 0.012, 0.7, '#4a403a', 0, 'u');
  for (let x = 34; x <= 94; x += 6) { const s = x % 12 === 10 ? 2.5 : 1.5; for (const [e, c, h] of [[s, '#4a403a', 0.014], [s * 0.72, '#c9a877', 0.016], [s * 0.5, '#7a3f34', 0.018]] as const) k.quad('granit', [[x - e, h, 86], [x, h, 86 + e], [x + e, h, 86], [x, h, 86 - e]], c, [0, 0], { shadow: false }); }
  for (const x of [36, 92]) k.block('glow', x, 4.015, 16, 0.18, 0.02, 3.9, '#ffcc42');
  for (const x of [24, 80]) panel(k, 'tileWall', x, 81, x + 24, 89, 1, jade, { rim: gold, rimW: 0.16 });
  for (const x of [21, 99]) panel(k, 'tileWall', x, 44, x + 8, 54, 1.45, blau, { rim: sahne, rimW: 0.2 });
  for (const z of [8.25, 17.74]) {
    k.block('paint', 64, 3.6, z, 80, 0.34, 0.5, rosa);
    k.block('glow', 64, 3.73, z, 80, 0.08, 0.6, '#ffadc1');
  }
  k.block('paint', 64, 5.5, 5.3, 28, 13.4, 0.44, blau, 0, '');
  for (const y of [5.7, 18.55]) k.block('glow', 64, y, 5.6, 28, 0.19, 0.21, rosa);
  for (const x of [50.3, 77.7]) k.block('glow', x, 5.7, 5.6, 0.21, 13, 0.22, rosa);
  for (const y of [12.6, 13.85]) k.block('galv', 65, y, 5.83, 0.12, 0.1, 0.44, gold, 0, '');
  for (const x of [51, 77])
    k.tube(
      'paint',
      [
        [x, 0, 5.1],
        [x, 15, 5.1],
      ],
      0.26,
      9,
      blau,
    );
  // Der flache Brunnen ist komplett überfahrbar.
  panel(k, 'tileWall', 56, 42, 72, 58, 0.45, '#2f6f78', { rim: sahne, rimW: 0.42 });
  // Ein Fingerbreit Wasser steht in der Schale
  for (let x = 56; x < 72; x += 4) for (let z = 42; z < 58; z += 4) k.quad('wasser', [[x, 0.468, z + 4], [x + 4, 0.468, z + 4], [x + 4, 0.468, z], [x, 0.468, z]], '#5f8d90', [x, -z], { shadow: false });
  // Außenfenster der Bäckerei, Kiosk mit Markise und zwei Kaffeebechern.
  for (const [x, z, w, yaw] of [
    [92, 100, 10, Math.PI],
    [0, 76, 8, Math.PI / 2],
  ] as const) {
    const f = new Frame([x, 0, z], yaw === Math.PI ? NORTH : EAST);
    k.lamp(f.p(0, 2.35, 1.7), '#ffcd87', 22);
    k.box('glow', f, -w / 2, w / 2, 3.2, 3.26, 1.9, 2, '#ffb274');
    k.box('glow', f, -w / 2, w / 2, 0.94, 1, 1.05, 1.13, '#ff883e');
    for (let i = 0; i < 8; i++) {
      const a = i * 0.35 - 2.2;
      k.tube('paint', [f.p(a, 1.19, 0.25), f.p(a, 1.19 + 0.12 + (i % 3) * 0.04, 0.25)], [0.12, 0.095], 9, i % 2 ? gold : rosa);
    }
    for (const a of [-w / 2, w / 2]) k.tube('galv', [f.p(a, 0, 1), f.p(a, 3.3, 1)], 0.07, 8, gold);
    k.box('tileWall', f, -w / 2, w / 2, 0, 1.05, -1, 1.05, jade);
    k.box('planks', f, -w / 2, w / 2, 1.05, 1.19, -1, 1.2, bronze);
    for (let i = 0; i < 18; i++) k.box('paint', f, -w / 2 + (i * w) / 18, -w / 2 + ((i + 1) * w) / 18, 3.3, 3.7, -0.3, 2.6, i % 2 ? rosa : sahne, '');
    for (const a of [-0.7, 0.7]) k.tube('paint', [f.p(a, 1.19, 0.78), f.p(a, 1.44, 0.78)], [0.067, 0.09], 12, sahne);
    // Arbeitsplatz hinter der Theke: Maschine, zwei Mühlen, Kasse, Tassen
    siebtraeger(k, f, 1.1, 1.19, 0.35, jade); muehle(k, f, 2.05, 1.19, 0.3); muehle(k, f, 2.3, 1.19, 0.3, '#8d2f3a'); kasse(k, f, 0.35, 1.19, 0.6); glaeser(k, f, 2.65, 1.19, 0.4, 10); obst(k, f, -w / 2 + 0.5, 1.19, 0.7, ['#e2622a', '#e9a21f', '#8fae3a']);
  }
  // Art-Deco-Terrazzo-Sterne um den Brunnen und dekorative Hängebanner unter der Glaskuppel
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8, r0 = 11.4, r1 = i % 2 ? 15.2 : 13.4;
    k.quad('paint', [[64 + Math.cos(a - 0.1) * r0, 0.025, 50 + Math.sin(a - 0.1) * r0], [64 + Math.cos(a) * r1, 0.025, 50 + Math.sin(a) * r1], [64 + Math.cos(a + 0.1) * r0, 0.025, 50 + Math.sin(a + 0.1) * r0], [64 + Math.cos(a) * (r0 - 0.6), 0.025, 50 + Math.sin(a) * (r0 - 0.6)]], i % 2 ? gold : sahne, [0, 0], { shadow: false });
  }
  for (const x of [16, 48, 80, 112]) for (const z of [26, 74]) {
    const y = 14.5 + 13 * Math.sin((z * Math.PI) / 100);
    k.block('cloth', x, y - 5.4, z, 2.2, 4.6, 0.12, (x + z) % 32 === 0 ? rosa : jade);
    k.block('paint', x, y - 5.5, z, 2.4, 0.22, 0.16, gold);
    k.block('glow', x, y - 0.85, z, 2.4, 0.14, 0.16, '#ffd782');
  }
  // Palmenkübel in den geschützten Ecken der Ladenzeilen
  for (const [x, z] of [[4, 16], [124, 16], [4, 84], [124, 84]] as const) {
    k.tube('granit', [[x, 0, z], [x, 1.05, z]], [0.85, 1.05], 20, '#3a3835');
    for (let n = 0; n < 5; n++) k.fundus(n % 2 ? 'busch_d' : 'calathea_a', [x + Math.sin(n * 1.26) * 0.6, 1.0, z + Math.cos(n * 1.26) * 0.6], { dreh: n * 80, mass: n % 2 ? 0.7 : 1.7 });
    k.tube('paint', [[x, 1.05, z], [x, 1.18, z]], [1.08, 1.08], 12, gold);
    palm(k, x, 1.1, z, 4.4, 'fan', x + z);
  }
  himmelOrtDress(k, 'galleria');
}
function leben(b: Buehne) {
  // Sonne fällt durch die Felder des Glasdachs: weiche Schächte im Dunst der Halle
  lichtbahnen(b, Array.from({ length: 16 }, (_, i): Bahn => [10 + i * 7.6, 25, 22 + ((i * 37) % 60), 3.4 + (i % 3) * 1.3]), [0.44, 0.38, 0.27]);
  function schrift(text: string, x: number, y: number, z: number, yaw: number, w: number, h: number, c: string) {
    const s = schild([text], w, h, { grund: null, farbe: c, leuchtet: true, groesse: 0.78, px: Math.min(96, Math.round(1024 / w)) });
    s.position.set(x, y, z);
    s.rotation.y = yaw;
    b.group.add(s);
  }
  // Eine gemeinsame Textur und ein Zeichenaufruf für alle 52 Ladenfronten.
  const atlas = document.createElement('canvas');
  atlas.width = 1536;
  atlas.height = 9 * 112;
  const ctx = atlas.getContext('2d')!;
  NAMEN.forEach((name, i) => drawText(ctx, name, (i % 2 + 0.5) * 768, (Math.floor(i / 2) + 0.5) * 112, {
    size: 73, weight: 0.15, fill: '#ffedbc',
  }));
  const teile: PlaneGeometry[] = [];
  for (const [f, n, w, yaw] of zeilen)
    for (let i = 0; i < n; i++) {
      const [x, y, z] = f.p(w * (i + 0.5), 4.97, 0.21);
      const index = ladenNr(f, w, i, n);
      const flaeche = new PlaneGeometry(8, 0.98).rotateY(yaw).translate(x, y, z);
      const uv = flaeche.getAttribute('uv');
      for (let j = 0; j < uv.count; j++)
        uv.setXY(j, (index % 2 + uv.getX(j)) / 2, 1 - (Math.floor(index / 2) * 112 + 9 + (1 - uv.getY(j)) * 94) / atlas.height);
      teile.push(flaeche);
    }
  const map = new CanvasTexture(atlas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const ladenfront = new Mesh(mergeGeometries(teile), new MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
  ladenfront.renderOrder = 2;
  b.group.add(ladenfront);
  for (const teil of teile) teil.dispose();
  const karte = new Texture();
  karte.colorSpace = SRGBColorSpace;
  void holeBild(import.meta.env.BASE_URL + 'turnier/val.webp').then((b) => { karte.image = b; karte.needsUpdate = true; }, () => undefined);
  const plakat = new Mesh(new PlaneGeometry(12, 12), new MeshBasicMaterial({ map: karte, toneMapped: false, transparent: true }));
  plakat.position.set(67, 12.2, 5.65);
  b.group.add(plakat);
  schrift('PRIME', 55.7, 13.6, 5.7, 0, 9.3, 2.35, '#ff73a3');
  schrift('VAL', 55.7, 10.8, 5.7, 0, 7.5, 2.5, sahne);
  for (const [x, z, yaw] of [
    [64, 98, Math.PI],
    [25, 2, 0],
    [103, 2, 0],
  ] as const)
    schrift('GALLERIA', x, 12.95, z, yaw, 23, 2.7, '#ffdeb4');
  // Je Düse nur ein Winkel und eine Wellenhöhe, unabhängig von der Zahl der Tropfen.
  const p = b.punkte(560, 0.21);
  const duesen = Array.from({length:14},(_,j) => ({x:Math.cos(Math.PI*j/7), z:Math.sin(Math.PI*j/7)}));
  for (let i=0;i<560;i++) {
    p.col[3*i]=.27; p.col[3*i+1]=.87; p.col[3*i+2]=1;
  }
  b.jeBild((t) => {
    for(let j=0;j<14;j++){
      const {x,z}=duesen[j]!, hoehe=4*(3.5+1.2*Math.sin(j+t));
      for(let k=0;k<40;k++){
        const i=3*(j+14*k), u=(t*.92+k/40)%1, r=5.6-4.5*u;
        p.pos[i]=64+r*x; p.pos[i+1]=.5+hoehe*u*(1-u); p.pos[i+2]=50+r*z;
      }
    }
    p.fertig();
  });
  himmelOrtLeben(b, 'galleria');
}

export const GALLERIA_THEME: LookTheme = {
  id: 'galleria',
  msaaRetina: true,
  sun: { azimuthDeg: 230, elevationDeg: 41, color: '#fff0da', intensity: 5 },
  sky: { foto: 'schaf', hell: 0.8, zenith: '#4f7fb8', mid: '#a9c4dc', horizon: '#dfe6ea', sunGlow: '#fff0d2', ground: '#7d756a', clouds: 0.12, light: 0.72 },
  fogDensity: 0.0024, nachtdunst: 1.1, bodenDunst: 0, eckenTag: 1.26,
  bounce: 1.05,
  lampen: 1,
  nachtlicht: 1.15,
  exposure: 1,
  bild: { tag: 1.2, kontrast: 1.07, satt: 1, glanz: 0.06, schatten: '#eef3ff', licht: '#fffaf0' },
  fenster: [0.5, 1.1],
  surfaces: {
    marmorWand: { tint: '#cdc2b0' },
    granit: { rough: 0.3 },
    marmor: { tint: '#cbbfab', rough: 0.32, roughVar: 0.6, joints: [1.2, 1.2, 0.006], cells: 0.27, macro: 0.24, wear: 0.7 },
    concSlope: { antiTile: false, tint: '#9d9384', joints: [1.5, 0.75, 0.011], cells: 0.34, rough: 0.5, sockel: [0, 0.32, 0.9, '#2c2e32'] },
    concWall: { tint: '#b3aca0' },
  },
  level: {
    concrete: { wall: 'marmorWand', surface: 'marmor' },
    slopeConcrete: { wall: 'concSlope', surface: 'concSlope' },
    plazaTile: { wall: 'marmorWand', surface: 'marmor' },
  },
  stoffe: (mat, tint, oben) => mat === 'tileWall' ? (oben ? 'marmor' : 'marmorWand') : mat === 'steel' || mat === 'galv' ? (istGold(tint) ? 'messing' : 'guss') : mat === 'paint' ? (istGold(tint) ? 'messing' : 'lack')
    : mat === 'stucco' ? 'marmorWand' : mat === 'cloth' ? (oben ? 'teppich' : 'samt') : mat === 'planks' ? 'dielen' : mat,
  fallback: 'marmorWand',
  cuts: () => [],
  dress,
  weit: (k) => stadt(k, {
    frei: [-18, -18, 146, 118], y: 0, seed: 23, strasse: 14, farben: ['#d9d2c4', '#c4b49c', '#b9a08a', '#e2ddd2', '#a9a49b'], stock: [6, 10], arten: ['loggia', 'beton', 'glas', 'altbau'], dach: ['flach'],
    tuerme: [44, 46, 128, 50, 330], turmfarben: ['#9fb4bf', '#c9c2b5', '#7f98a6', '#d8d3c8'], laterne: '#ffd9a6',
  }),
  leben,
  heights: [0, 34],
  schatten: [-18, -20, 146, 119, 38],
};
