/** Walzwerk mit offenem Mittelschiff, genieteten Dachbindern und vier Glühöfen. */
import { EAST, Frame, NORTH, SOUTH, WEST, type Kit, type P3 } from '../kit';
import { panel } from '../ortBau';
import { istNacht, type LookTheme } from '../theme';
import { himmelOrtDress, himmelOrtLeben } from '../weit/himmelBau';
import type { Buehne } from '../weit/leben';
import { schild } from './northside';

const blei = '#203642',
  gruen = '#397779',
  rost = '#b44622',
  safran = '#ffad25',
  glas = '#89cdcb',
  glut = '#ff6723';
const seiten = [
  [new Frame([0, 0, 0], SOUTH), 152],
  [new Frame([152, 0, 120], NORTH), 152],
  [new Frame([152, 0, 0], WEST), 120],
  [new Frame([0, 0, 120], EAST), 120],
] as const;
function dress(k: Kit) {
  for (const [seite, [f, len]] of seiten.entries()) {
    const w = len / (len === 152 ? 12 : 10);
    for (let i = 0; i < len / w; i++) {
      const a = w * i,
        b = a + w,
        m = a + w / 2;
      const tor = seite === 3 && (i === 4 || i === 5),
        ofen = (seite === 2 && (i === 3 || i === 6)) || (seite === 1 && (i === 2 || i === 9));
      if (!tor) {
        k.box('brick', f, a, b, -1, 8, -2, -1.7, '#ad7561', 'blru');
        k.box('shutter', f, a + 1, b - 1, 0, 6.6, -1.65, -1.52, gruen);
      }
      k.box('corr', f, a, b, 8, 22, -2, -1.7, gruen, 'blru');
      if (!(seite === 3 && i === 5)) {
        k.box('steel', f, a - 0.32, a + 0.32, 0, 22, -1.7, -0.42, blei);
        k.box('steel', f, a - 0.54, a + 0.54, 0, 22, -0.45, -0.27, gruen);
        for (const y of [2, 6, 9, 14, 19]) k.box('steel', f, a - 0.59, a + 0.59, y, y + 0.2, -0.28, -0.21, rost);
      }
      k.box('glow', f, a + 0.7, b - 0.7, 14, 18.3, -1.68, -1.65, i % 4 === 0 ? '#ffbf6a' : i % 3 === 0 ? '#31575a' : '#639b9f', 'blrtu');
      for (let j = 1; j < 6; j++) k.box('steel', f, a + (j * w) / 6 - 0.065, a + (j * w) / 6 + 0.065, 14, 18.4, -1.65, -1.5, blei);
      k.box('steel', f, a, b, 16, 16.18, -1.64, -1.46, blei);
      for (const y of [8.6, 12.4, 19.5]) k.tube('steel', [f.p(a, y, 0), f.p(b, y, 0)], 0.31, 8, y === 12.4 ? rost : blei, { cap: false });
      k.box('steel', f, a, b, 8.85, 9.25, -1.7, 1.9, blei);
      for (const y of [9.78, 10.36]) k.tube('steel', [f.p(a, y, 1.89), f.p(b, y, 1.89)], 0.052, 5, safran, { cap: false });
      for (let j = 0; j < 4; j++) k.tube('steel', [f.p(a + (j * w) / 4, 9.2, 1.89), f.p(a + (j * w) / 4, 10.4, 1.89)], 0.063, 5, safran);
      k.box('glow', f, m - 2.2, m + 2.2, 8.48, 8.68, 0.3, 0.65, glas);
      k.halo(f.p(m, 8.5, 0.7), 2.6, glas, 0.28);
      k.lamp(f.p(m, 7.8, 1), ofen ? glut : glas, ofen ? 85 : 32);
      if (ofen) {
        k.box('steel', f, a + 0.9, b - 0.9, 0, 8, -1.5, -0.4, rost);
        k.box('dark', f, a + 1.4, b - 1.4, 3.8, 7.3, -0.4, -0.23, blei);
        for (let j = -3; j <= 3; j++) k.box('glow', f, m + j * 1.14 - 0.51, m + j * 1.14 + 0.51, 4.16, 7, -0.24, -0.19, j % 2 ? '#ffaf36' : glut);
        k.halo(f.p(m, 5.5, 0.6), 8, glut, 1);
        k.lamp(f.p(m, 5.6, 3), glut, 160);
        for (const j of [-1, 1]) {
          const x = m + j * 4.77;
          k.tube('steel', [f.p(x, 0, 0), f.p(x, 7, 0), f.p(x, 8, -1), f.p(x, 8, -5), f.p(x, 31, -5)], 0.63, 10, rost);
          for (const y of [2, 4, 6, 26, 28, 30])
            k.tube('steel', [f.p(x, y, y > 20 ? -5 : 0), f.p(x, y + 0.27, y > 20 ? -5 : 0)], 0.72, 10, y > 20 ? safran : blei);
        }
      } else if (!tor) {
        for (let n = 0; n < 3; n++) k.box('paint', f, m - 2 + n * 1.35, m - 1.4 + n * 1.35, 5.75, 6.02, -1.52, -1.48, safran);
        k.box('steel', f, a + 1, b - 1, 6.73, 7.42, -1.6, -0.64, blei);
      }
    }
  }
  // Dach über den Seitenschiffen, mittig freie Sicht durch die Fachwerkträger.
  for (const s of [-1, 1]) {
    const z = s === 1 ? 120 : 0,
      innen = z - 21 * s;
    k.block('corr', 76, 21.6, z - 2 * s, 154, 0.25, 5, gruen, 0, '');
    for (let x = 6; x < 152; x += 12) {
      k.block('steel', x, 18, z - 10 * s, 0.17, 3.8, 0.17, blei);
      k.block('glow', x, 17.92, z - 10 * s, 4, 0.2, 0.6, '#ffe7ac', 0, '');
      k.lamp([x, 13, z - 10 * s], '#fff4c2', 165);
      k.halo([x, 17.7, z - 10 * s], 3.2, '#ffb749', 0.37);
    }
    k.block('steel', 76, 20.9, innen, 154, 0.72, 0.44, rost, 0, '');
    for (let x = 0; x <= 152; x += 19) {
      k.tube(
        'steel',
        [
          [x, 14, z],
          [x, 21, innen],
        ],
        0.32,
        5,
        blei,
      );
      k.tube(
        'steel',
        [
          [x, 21, innen],
          [x, 26, 60],
        ],
        0.32,
        5,
        gruen,
      );
      k.tube(
        'steel',
        [
          [x, 20, innen],
          [x, 21.5, 60],
        ],
        0.27,
        5,
        blei,
      );
      const v: P3[] = [];
      for (let j = 0; j <= 10; j++) v.push([x, j % 2 ? 21 + 0.5 * j : 20 + 0.15 * j, innen - 3.9 * s * j]);
      k.tube('steel', v, 0.13, 5, rost);
      k.block('glow', x, 20.45, innen, 5, 0.25, 0.24, '#c4f6fb', 0, '');
      k.lamp([x, 16, innen], glas, 78);
    }
  }
  for (const x of [83, 97]) {
    k.block('steel', x, 15, 60, 0.55, 1.5, 112, safran, 0, '');
    for (const y of [14.82, 16.42]) k.block('steel', x, y, 60, 1, 0.21, 112, blei, 0, '');
    for (const z of [8, 28, 48, 68, 88, 108])
      k.tube(
        'steel',
        [
          [x, 16.55, z],
          [x, 21, z],
        ],
        0.115,
        6,
        blei,
      );
  }
  for (const x of [24, 48, 72, 96, 120, 136]) for (const z of [12, 35, 60, 83, 106]) k.lamp([x, 6, z], z === 60 ? '#ffdfae' : glas, 59);
  if (istNacht()) {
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
    panel(k, 'dark', x0, z0, x1, z1, 0.008, '#171f26', { rim: safran, rimMat: 'paint', rimW: 0.22 });
    for (let x = x0 + 1.2; x < x1 - 0.6; x += 2.0) k.block('glow', x, 0.014, (z0 + z1) / 2, 0.34, 0.01, z1 - z0 - 1.2, glut);
    for (let z = z0 + 1.5; z < z1 - 0.6; z += 2.2) k.block('steel', (x0 + x1) / 2, 0.017, z, x1 - x0 - 0.8, 0.01, 0.22, blei);
  }
  // Hängende Stahlketten und gelbe Warnleuchten unter den Dachbindern
  for (const x of [38, 76, 114]) for (const z of [22, 98]) {
    k.tube('steel', [[x, 20.8, z], [x, 12.2, z]], 0.09, 6, blei);
    k.block('steel', x, 11.4, z, 1.3, 0.9, 1.3, rost);
    k.block('glow', x, 11.2, z, 0.7, 0.35, 0.7, safran);
    k.halo([x, 11.3, z], 2.4, safran, 0.42);
  }
  // Schwere Stahlrollen und Trägerpakete sauber hinter den Seitenwänden
  for (const [x, z] of [[156, 20], [156, 100], [40, -6], [112, -6], [40, 126], [112, 126]] as const) {
    k.tube('steel', [[x - 3, 2.2, z], [x + 3, 2.2, z]], 2.1, 14, rost);
    k.tube('steel', [[x - 3.1, 2.2, z], [x + 3.1, 2.2, z]], 0.9, 10, blei);
  }
  himmelOrtDress(k, 'stahlwerk');
  // Straße vor dem Westtor mit einer Sitzbank und Anfahrschutz.
  k.block('asphalt', -21, -0.18, 60, 42, 0.18, 60, '#786859');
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
  k.lamp([-2, 3, 68], '#ffc785', 95);
  k.block('brick', -13, 0, 81, 27, 6, 2, '#7c5546');
  for (let i = 0; i < 17; i++) {
    const z = 10 + i * 6;
    k.block('brick', -33, 0, z, 10, 11 + (i % 3) * 3, 6, '#704439');
    for (let j = 0; j < 3; j++) k.block('glow', -27.9, 3 + j * 3, z, 0.1, 1.4, 3, i % 3 === j ? '#dc8851' : '#295461');
  }
}
function leben(b: Buehne) {
  for (const [text, x, y, z, yaw, w] of [
    ['NORTH 09', 76, 13.8, 1.9, 0, 18],
    ['SOUTH 09', 76, 12, 119, Math.PI, 23],
    ['STEEL WORKS', 151, 12, 60, -Math.PI / 2, 27],
    ['BLOCK 9', -2.3, 11.4, 60, -Math.PI / 2, 17],
  ] as const) {
    const s = schild([text], w, 3.1, { grund: blei, farbe: '#ffc65b', leuchtet: true, groesse: 0.64, px: 38 });
    s.position.set(x, y, z);
    s.rotation.y = yaw;
    b.group.add(s);
  }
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
  sun: { azimuthDeg: 230, elevationDeg: 44, color: '#ffe0a2', intensity: 3.85 },
  sky: { zenith: '#234057', mid: '#71949d', horizon: '#ffb56a', sunGlow: '#ff9252', ground: '#506261', clouds: 0.37, light: 1.04 },
  fogDensity: 0.005,
  bounce: 1.18,
  exposure: 1,
  surfaces: {
    concSlope: { antiTile: false, tint: '#cd9873', rough: 0.43 },
    sidewalk: { antiTile: false, macro: 0.03, tint: '#9fa9aa', joints: [2.5, 2.5, 0.018], rough: 0.38 },
  },
  level: {
    concrete: { wall: 'corrRust', surface: 'concFloor' },
    slopeConcrete: { wall: 'concSlope', surface: 'concSlope' },
    plazaTile: { wall: 'concWall', surface: 'sidewalk' },
  },
  fallback: 'concWall',
  cuts: () => [],
  dress,
  leben,
  heights: [0, 34],
  schatten: [-16, -5, 166, 125, 34],
};
