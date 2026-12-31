/** src/look/weit/laeden.ts: Jeder Laden der Galleria bekommt eine eigene Rückwand, eigene Ware im Fenster und eine eigene Front. */
import type { FundusId } from '../fundus';
import { scale, type Frame, type Kit, type P3, type Tint } from '../kit';
import type { LookId } from '../surfaces';

type Art = (k: Kit, f: Frame, w: number, i: number) => void;
/** Wand, Werbeblende, Leuchtstreifen, Markise (zwei Farben oder keine), Rückwand mit Ware. */
export interface Laden { readonly wand: string; readonly blende: string; readonly neon: string; readonly markise?: readonly [string, string]; readonly ware: Art }

const H = -4.7;
/** Felder auf der Rückwand: q ist eine feste Zufallszahl je Feld. */
const raster = (w: number, x0: number, y0: number, dx: number, dy: number, y1: number, tu: (x: number, y: number, q: number) => void): void => {
  for (let y = y0, n = 0; y < y1; y += dy) for (let x = x0; x < w - x0 - dx * 0.6; x += dx, n++) tu(x, y, (n * 7919 + ((n * n) % 31) * 13) % 97);
};
const aus = (l: readonly string[], q: number): string => l[q % l.length]!;
const boeden = (k: Kit, f: Frame, w: number, y0: number, dy: number, mat: LookId, farbe: string, licht: string): void => {
  for (let y = y0; y < 3.7; y += dy) { k.box(mat, f, 0.6, w - 0.6, y - 0.05, y, H, H + 0.42, farbe); k.box('glow', f, 0.65, w - 0.65, y - 0.075, y - 0.05, H + 0.34, H + 0.38, licht, 'blrt'); }
};
/** Stufenpodest hinter der Scheibe, darauf die Ware des Hauses. */
const podest = (k: Kit, f: Frame, w: number, farbe: string, dinge: readonly (readonly [FundusId, number, number, number?])[], i: number): void => {
  const g = (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI;
  for (const [a, b] of [[0.7, w * 0.36], [w * 0.64, w - 0.7]] as const) { k.box('lack', f, a, b, 0, 0.5, -1.7, -0.72, farbe, 'bu'); k.box('glow', f, a, b, 0.02, 0.05, -0.71, -0.7, '#ffe2b4', 'blrtu'); }
  for (const [id, a, m, h = 0.5] of dinge) k.fundus(id, f.p(w * a, h, -1.2), { dreh: g + ((i * 37 + a * 90) % 50) - 25, mass: m });
};
const theke = (k: Kit, f: Frame, a: number, b: number, front: LookId, farbe: string, platte: string): void => {
  k.box(front, f, a, b, 0, 1.02, -3.4, -2.7, farbe, 'u'); k.box('marmor', f, a - 0.06, b + 0.06, 1.02, 1.08, -3.46, -2.62, platte);
};
const BUNT = ['#c43d2e', '#e2a531', '#2f6f8f', '#efe2c6', '#3d7a58', '#8a3f6b', '#25242a', '#d97a3a'];

/** Gedeckte Druckfarben der Plattenhüllen. */
const HUELLE = ['#8f3a2c', '#c59a4a', '#2c5563', '#d8c9a6', '#3d5f49', '#6a3a55', '#1f2228', '#b9683c', '#7f93a0', '#a88d78', '#4c3b2e', '#c9b7bd', '#59604a', '#2a3350'];

/** Platten: Hüllen im Raster, davor schräge Wühlkisten. */
const platten: Art = (k, f, w, i) => {
  // Jede Hülle ein eigener Entwurf: Verlauf, Halbkreis, Streifen, Porträt oder nur Schrift. Lücken und schiefe Hüllen gehören dazu
  raster(w, 0.8, 1.35, 0.41, 0.44, 3.6, (x, y, q0) => {
    const q = q0 + i * 5; if (q % 9 === 4) return;
    const D = H + 0.05, a = aus(HUELLE, q), b = aus(HUELLE, q * 3 + 4), c = aus(HUELLE, q * 7 + 9), e = ((q % 5) - 2) * 0.004, y0 = y + (q % 3) * 0.004, P = (u: number, v: number, d: number): P3 => f.p(x + u * 0.33 - v * e * 4, y0 + v * 0.33 + u * e * 4, d);
    const feld = (u0: number, v0: number, u1: number, v1: number, t: Tint, t2: Tint = t, d = 0.006): void => k.poly('cloth', [P(u0, v0, D + d), P(u1, v0, D + d), P(u1, v1, D + d), P(u0, v1, D + d)], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], '#ffffff', { tints: [t, t, t2, t2], shadow: false });
    k.box('lack', f, x + 0.004, x + 0.326, y0 + 0.004, y0 + 0.326, H, H + 0.04, '#d9d0bd', 'bf');
    feld(0, 0, 1, 1, a, q % 2 ? scale(a, 0.45) : a, 0);
    const art = q % 6;
    if (art === 0) { for (let n = 0; n < 7; n++) { const w0 = (n / 7) * Math.PI, w1 = ((n + 1) / 7) * Math.PI; k.poly('cloth', [P(0.5, 0.2, D + 0.006), P(0.5 + 0.36 * Math.cos(w0), 0.2 + 0.36 * Math.sin(w0), D + 0.006), P(0.5 + 0.36 * Math.cos(w1), 0.2 + 0.36 * Math.sin(w1), D + 0.006)], [[0, 0], [1, 0], [1, 1]], b, { shadow: false }); } feld(0, 0, 1, 0.2, scale(c, 0.7)); }
    else if (art === 1) for (let n = 0; n < 4; n++) feld(0.12 + n * 0.2, 0.14, 0.24 + n * 0.2, 0.5 + ((q + n * 3) % 5) * 0.08, n % 2 ? b : c);
    else if (art === 2) { feld(0.3, 0, 0.7, 0.42, scale(b, 0.5), scale(b, 0.8)); feld(0.38, 0.42, 0.62, 0.74, '#b98a68', '#8a5f45'); feld(0.34, 0.68, 0.66, 0.82, '#2a1c16'); }
    else if (art === 3) { feld(0, 0, 1, 0.38, b, scale(b, 0.6)); feld(0, 0.38, 1, 0.46, c); }
    else if (art === 4) feld(0.14, 0.14, 0.86, 0.86, scale(b, 0.55), c);
    if (q % 4) { feld(0.08, 0.88, 0.45 + (q % 5) * 0.08, 0.94, '#efe6d2', '#efe6d2', 0.009); if (q % 3) feld(0.08, 0.05, 0.3 + (q % 4) * 0.07, 0.085, '#e8dcc2', '#e8dcc2', 0.009); }
  });
  for (const [a, b] of [[0.9, w * 0.35], [w * 0.65, w - 0.9]] as const) {
    k.box('dielen', f, a, b, 0, 0.85, -3, -2.2, '#6d4a2e', 'u');
    for (let x = a + 0.05, n = i; x < b - 0.1; n++, x += 0.09) k.box('cloth', f, x, x + 0.05, 0.85, 1.06 + (n % 4) * 0.02, -2.9, -2.35, aus(BUNT, n * 5 + (n % 3)), 'bu');
  }
};
/** Kleider an Stangen in zwei Höhen, Spiegel in der Mitte. */
const kleider: Art = (k, f, w, i) => {
  const T = i % 2 ? ['#d8c6a8', '#7c2f3c', '#26303c', '#b98a4e', '#efe6d6', '#54695a'] : ['#e7b7a8', '#c25a5a', '#f1e4d2', '#8d9c8a', '#33363d', '#d9b25e'];
  for (const [y, l] of [[2.0, 0.85], [3.5, 1.05]] as const) for (const [a, b] of [[0.7, w * 0.4], [w * 0.6, w - 0.7]] as const) {
    k.tube('steel', [f.p(a, y, H + 0.42), f.p(b, y, H + 0.42)], 0.018, 6, '#d8b16a');
    for (let x = a + 0.08, n = i * 3; x < b - 0.06; x += 0.075 + (n % 5) * 0.012, n++) k.box('cloth', f, x, x + 0.045, y - l + (n % 7) * 0.05, y - 0.05, H + 0.17, H + 0.66, aus(T, n + (n >> 2)), 'b');
  }
  k.box('steel', f, w * 0.44, w * 0.56, 0.3, 3.4, H, H + 0.05, '#d8b16a'); k.box('dunkelglas', f, w * 0.45, w * 0.55, 0.4, 3.3, H + 0.05, H + 0.06, '#8f9aa0', 'blrtu');
};
/** Spielautomaten Schulter an Schulter mit leuchtenden Schirmen. */
const automaten: Art = (k, f, w) => {
  const S = ['#4fd2ff', '#ff5fa8', '#ffd447', '#74f28d', '#b98bff', '#ff8a4a'];
  for (const [d, x0, y0] of [[H + 0.1, 0.7, 0], [-2.7, 1.1, 0]] as const) for (let x = x0, n = 0; x < w - 1.4; x += 0.92, n++) {
    if (d > -3 && x > w * 0.3 && x < w * 0.64) continue;
    const c = aus(['#1d2430', '#5a1f33', '#20414a', '#3a2a52'], n);
    k.box('lack', f, x, x + 0.72, y0, 0.95, d, d + 0.75, c, 'u'); k.box('lack', f, x, x + 0.72, 0.95, 2.05, d, d + 0.5, c, 'u');
// Schirm: dunkles Spielbild mit Boden, Himmel, Figuren und Punktestand statt einer Leuchtfläche
    const c1 = S[(n * 5 + (d > -3 ? 2 : 0)) % 6]!, c2 = S[(n * 5 + 3) % 6]!, z = d + 0.51, art = (n + (d > -3 ? 1 : 0)) % 3;
    k.box('glow', f, x + 0.09, x + 0.63, 1.12, 1.6, d + 0.5, z, '#0d1226', 'blrtu');
    k.box('glow', f, x + 0.12, x + 0.28, 1.55, 1.575, z, z + 0.004, '#8f9488', 'blrtu'); k.box('glow', f, x + 0.44, x + 0.6, 1.55, 1.575, z, z + 0.004, c2, 'blrtu');
    if (art === 0) { for (let i = 0; i < 4; i++) k.box('glow', f, x + 0.12 + i * 0.09, x + 0.2 + i * 0.13, 1.14 + i * 0.045, 1.165 + i * 0.045, z, z + 0.004, scale(c1, 0.75), 'blrtu'); k.box('glow', f, x + 0.33, x + 0.38, 1.36, 1.45, z, z + 0.004, '#c9b48c', 'blrtu'); }
    else if (art === 1) { k.box('glow', f, x + 0.09, x + 0.63, 1.12, 1.25, z, z + 0.004, scale(c1, 0.42), 'blrtu'); for (const e of [0.18, 0.36, 0.5]) k.box('glow', f, x + e, x + e + 0.045, 1.25, 1.31 + (e * 7 % 1) * 0.1, z, z + 0.004, scale(c2, 0.8), 'blrtu'); }
    else for (let i = 0; i < 9; i++) k.box('glow', f, x + 0.14 + (i % 3) * 0.17, x + 0.21 + (i % 3) * 0.17, 1.2 + Math.floor(i / 3) * 0.1, 1.255 + Math.floor(i / 3) * 0.1, z, z + 0.004, scale(i % 2 ? c1 : c2, 0.7), 'blrtu');
    k.box('glow', f, x + 0.04, x + 0.68, 1.76, 1.98, d + 0.5, d + 0.52, scale(c2, 0.55), 'blrtu'); k.box('glow', f, x + 0.12, x + 0.6, 1.83, 1.91, d + 0.52, d + 0.524, '#f1ead6', 'blrtu');
    k.box('lack', f, x + 0.04, x + 0.68, 0.93, 0.98, d + 0.5, d + 0.8, '#101216'); for (const e of [0.2, 0.42, 0.52]) k.box('lack', f, x + e, x + e + 0.05, 0.98, 1.02, d + 0.6, d + 0.65, S[(n + 1) % 6]!, 'u');
  }
  k.box('glow', f, 0.6, w - 0.6, 3.1, 3.16, H, H + 0.04, '#ff4f9a', 'blrtu'); k.box('glow', f, 0.6, w - 0.6, 3.35, 3.39, H, H + 0.04, '#46c8ff', 'blrtu');
};
/** Theke mit Tafeln darüber: Eis, Kaffee, Limo. */
const theken = (fliese: string, theken: string, ware: readonly string[], tafel: string): Art => (k, f, w) => {
  k.box('tileWall', f, 0.5, w - 0.5, 0, 2.3, H, H + 0.04, fliese, 'blrtu');
  theke(k, f, w * 0.12, w * 0.88, 'tileWall', theken, '#e9e2d4');
  for (const e of [0.2, 0.42, 0.64]) {
    k.box('lack', f, w * e, w * e + w * 0.17, 2.5, 3.6, H, H + 0.06, '#1f1c1a'); k.box('glow', f, w * e + 0.06, w * e + w * 0.17 - 0.06, 2.56, 3.54, H + 0.06, H + 0.065, tafel, 'blrtu');
    for (let n = 0; n < 5; n++) k.box('lack', f, w * e + 0.16, w * e + 0.5 + ((n * 7) % 5) * 0.12, 3.32 - n * 0.16, 3.37 - n * 0.16, H + 0.066, H + 0.07, n ? '#4a3a30' : '#b03a3a', 'blrtu');
  }
  // Schütten unter Glas, Becher, hängende Leuchten
  for (let x = w * 0.16, n = 0; x < w * 0.6; x += 0.34, n++) { k.box('strich', f, x, x + 0.28, 1.08, 1.2 + (n % 3) * 0.025, -3.3, -2.85, aus(ware, n), 'bu'); }
  k.box('steel', f, w * 0.15, w * 0.62, 1.42, 1.45, -3.35, -2.75, '#cfd4d6');
  for (let n = 0; n < 6; n++) { const x = w * 0.68 + n * 0.16; k.tube('strich', [f.p(x, 1.08, -3), f.p(x, 1.26 + (n % 3) * 0.05, -3)], [0.04, 0.055], 8, aus(ware, n + 2)); }
  for (const e of [0.25, 0.5, 0.75]) { k.tube('guss', [f.p(w * e, 4.15, -2.9), f.p(w * e, 2.95, -2.9)], 0.01, 4, '#1c1c1c', { cap: false }); k.tube('lack', [f.p(w * e, 2.95, -2.9), f.p(w * e, 2.75, -2.9)], [0.05, 0.19], 14, aus(ware, 1), { cap: false }); k.tube('glow', [f.p(w * e, 2.8, -2.9), f.p(w * e, 2.74, -2.9)], 0.07, 8, '#ffe0a4'); }
  for (let x = w * 0.2; x < w * 0.8; x += 0.95) { k.tube('steel', [f.p(x, 0, -2.1), f.p(x, 0.72, -2.1)], 0.028, 8, '#c9ccce'); k.tube('cloth', [f.p(x, 0.72, -2.1), f.p(x, 0.82, -2.1)], 0.19, 14, theken); }
};
/** Kühlschränke: dunkler Innenraum mit Lichtleisten an der Tür, runde Flaschen auf Drahtböden, Rahmen und Griff. */
const kuehlung: Art = (k, f, w, i) => {
  for (let x = 0.7, n = 0; x < w - 1.4; x += 1.12, n++) {
    const D = H + 0.55;
    k.box('lack', f, x, x + 1.06, 0, 0.32, H, D, '#b9bdbc', 'bu'); k.box('lack', f, x, x + 1.06, 2.62, 3.1, H, D, '#b9bdbc', 'b'); k.box('lack', f, x + 0.05, x + 1.01, 0.32, 2.62, H, H + 0.03, '#56626a', 'blrtu');
    for (const e of [0, 1.01]) k.box('lack', f, x + e, x + e + 0.05, 0.32, 2.62, H, D, '#8f9695', 'btu');
    k.box('glow', f, x + 0.04, x + 1.02, 2.72, 3, D, D + 0.02, scale(aus(['#e2453b', '#2f8fd0', '#f0a92e', '#48a560'], n + i), 0.55), 'blrtu');
    for (const e of [0.055, 0.985]) k.box('glow', f, x + e, x + e + 0.02, 0.36, 2.58, D - 0.09, D - 0.07, '#dfeef2', 'b');
    for (let y = 0.42; y < 2.4; y += 0.44) {
      k.box('steel', f, x + 0.05, x + 1.01, y - 0.025, y, H + 0.05, D - 0.1, '#8d969a', 'b');
      for (let u = 0; u < 7; u++) { const h = 0.24 + ((u + n) % 3) * 0.03, c = scale(aus(BUNT, n * 2 + Math.floor(y * 5) + (u >> 2)), 0.72), p = (q: number): P3 => f.p(x + 0.15 + u * 0.127, y + q * h, D - 0.17); k.tube('lack', [p(0), p(0.6), p(0.8), p(1)], [0.043, 0.043, 0.017, 0.017], 7, c, { shadow: false }); }
    }
    for (const [a, b, c, d] of [[0.02, 0.07, 0.3, 2.64], [0.99, 1.04, 0.3, 2.64], [0.07, 0.99, 0.3, 0.35], [0.07, 0.99, 2.59, 2.64]] as const) k.box('lack', f, x + a, x + b, c, d, D, D + 0.03, '#24292c', 'b');
    k.box('steel', f, x + 0.93, x + 0.96, 0.95, 1.85, D + 0.03, D + 0.07, '#aeb5b9'); if (n % 2) k.lamp(f.p(x, 1.5, D + 0.5), '#dcebf2', 7, 3.2);
  }
};
/** Schmuck: Glasschränke mit Lichtkante, runde Spiegel, Samtbüsten. */
const schmuck: Art = (k, f, w, i) => {
  for (const e of [0.12, 0.38, 0.64]) {
    const a = w * e, b = a + w * 0.23;
    k.box('dielen', f, a, b, 0.7, 3.5, H, H + 0.36, '#3a2418'); k.box('glow', f, a + 0.07, b - 0.07, 0.8, 3.4, H + 0.36, H + 0.365, '#e8cf9c', 'blrtu');
    for (let y = 0.9; y < 3.2; y += 0.56) { k.box('steel', f, a + 0.05, b - 0.05, y - 0.03, y, H + 0.365, H + 0.42, '#d8b16a'); for (let x = a + 0.16, n = i; x < b - 0.2; x += 0.24, n++) { if (n % 3) k.tube('cloth', [f.p(x, y, H + 0.4), f.p(x, y + 0.12 + (n % 4) * 0.04, H + 0.4)], [0.06, 0.03], 8, '#20242c'); else k.box('steel', f, x - 0.05, x + 0.05, y, y + 0.1 + (n % 4) * 0.05, H + 0.37, H + 0.42, '#e3bd72'); } }
  }
  for (const [a, b] of [[w * 0.14, w * 0.42], [w * 0.58, w * 0.86]] as const) { k.box('dielen', f, a, b, 0, 0.8, -3.1, -2.4, '#3a2418', 'u'); k.box('glow', f, a + 0.04, b - 0.04, 0.82, 1.02, -3.06, -2.44, '#ffe6b8', 'u'); k.box('steel', f, a, b, 1.02, 1.05, -3.1, -2.4, '#d8b16a'); }
};
/** Radios und Fernseher: Schirme in Holzkästen, einige flimmern bunt. */
const geraete: Art = (k, f, w, i) => {
  boeden(k, f, w, 0.75, 0.98, 'dielen', '#5d4029', '#ffcf94');
  raster(w, 0.8, 0.78, 0.86, 0.98, 3.4, (x, y, q) => {
    const b = 0.5 + (q % 4) * 0.07, h = 0.42 + (q % 3) * 0.11;
    k.box(q % 2 ? 'dielen' : 'lack', f, x, x + b, y, y + h, H + 0.04, H + 0.4, aus(['#7a5030', '#d9d2c2', '#2a2a2d', '#a83f2f'], q), 'bu');
    if (q % 3) k.box('glow', f, x + 0.05, x + b * 0.72, y + 0.06, y + h - 0.06, H + 0.4, H + 0.405, aus(['#7fc4e8', '#e8e0c8', '#e87fa6', '#9fe0a8', '#5a78d8'], q + i), 'blrtu'); else k.box('guss', f, x + 0.05, x + b * 0.6, y + 0.07, y + h - 0.07, H + 0.4, H + 0.41, '#1b1b1d', 'blrtu');
    for (const e of [0.12, 0.26]) k.box('steel', f, x + b * 0.82, x + b * 0.82 + 0.05, y + e, y + e + 0.05, H + 0.4, H + 0.43, '#d8c89c');
  });
};
/** Schräge Böden mit Broten und Kuchen. */
const brot: Art = (k, f, w) => {
  boeden(k, f, w, 1.3, 0.62, 'dielen', '#7a5232', '#ffd9a0');
  raster(w, 0.8, 1.38, 0.36, 0.62, 3.4, (x, y, q) => { if (q % 8) k.tube('putz', [f.p(x, y + 0.05, H + 0.2), f.p(x + 0.09, y + 0.07, H + 0.22), f.p(x + 0.2, y + 0.07, H + 0.22), f.p(x + 0.29, y + 0.05, H + 0.2)], [0.03, 0.085 + (q % 3) * 0.015, 0.085 + (q % 3) * 0.015, 0.03], 8, aus(['#b9793a', '#8a4f24', '#d3a05c', '#6d3d1f'], q)); });
  theke(k, f, w * 0.14, w * 0.86, 'dielen', '#6d4527', '#e6dcc8');
  for (let x = w * 0.18, n = 0; x < w * 0.8; x += 0.36, n++) k.tube('strich', [f.p(x, 1.08, -3), f.p(x, 1.17 + (n % 2) * 0.05, -3)], [0.13, 0.12], 12, aus(['#f1dcc0', '#7b4526', '#d98a8f', '#e9c15c'], n));
};
/** Bretter und Shirts wie im Laden am Pier. */
const bretter: Art = (k, f, w, i) => {
  k.box('dielen', f, 0.5, w - 0.5, 0, 4.1, H, H + 0.05, '#a98256', 'blrtu');
  for (let x = 1, n = i; x < w - 0.8; x += 0.62, n++) {
    const h = 2.5 + (n % 4) * 0.25, c = aus(BUNT, n * 3 + 1);
    k.tube('strich', [0, 0.12, 0.35, 0.65, 0.9, 1].map((t) => f.p(x, 0.12 + t * h, H + 0.62 - t * 0.42)), [0.03, 0.15, 0.22, 0.23, 0.13, 0.02], 10, c);
    k.box('strich', f, x - 0.21, x + 0.21, 0.12 + h * 0.42, 0.12 + h * 0.5, H + 0.6, H + 0.63, aus(BUNT, n + 4), 'blrtu');
  }
};
/** Viele kleine Fächer: Socken, Kassetten. */
const faecher = (dx: number, dy: number, farben: readonly string[], holz: string): Art => (k, f, w, i) => {
  k.box('dielen', f, 0.6, w - 0.6, 0.5, 3.75, H, H + 0.04, holz, 'blrtu');
  raster(w, 0.7, 0.6, dx, dy, 3.6, (x, y, q) => { if (q % 11) k.box(dx > 0.3 ? 'cloth' : 'lack', f, x, x + dx * 0.78, y, y + dy * (0.62 + (q % 4) * 0.06), H + 0.04, H + 0.2 + (q % 3) * 0.03, scale(aus(farben, Math.floor(x / 1.05) * 3 + Math.floor(y / dy / 2) * 5 + i), 0.62 + ((q * 7) % 5) * 0.07), 'bu'); });
  for (let y = 0.6 - 0.03; y < 3.6; y += dy) k.box('dielen', f, 0.65, w - 0.65, y - 0.02, y, H, H + 0.3, holz);
};
/** Tanzladen: Spiegelkugeln und Neonröhren auf dunkler Wand. */
const disko: Art = (k, f, w, i) => {
  const N = i % 2 ? ['#ff4f9a', '#46c8ff', '#ffd447'] : ['#8f6bff', '#ff7a4a', '#4ff0c0'];
  for (let n = 0; n < 5; n++) { const r = 0.45 + n * 0.28; k.tube('glow', Array.from({ length: 25 }, (_, j) => f.p(w / 2 + r * 1.5 * Math.cos((j * Math.PI) / 24), 0.9 + r * 1.5 * Math.sin((j * Math.PI) / 24), H + 0.06)), 0.028, 5, N[n % 3]!); }
  for (const e of [0.2, 0.5, 0.8]) { const y = 3.2 - (e === 0.5 ? 0.3 : 0); k.tube('steel', [f.p(w * e, 4.2, -2.4), f.p(w * e, y + 0.3, -2.4)], 0.01, 4, '#c9ccce', { cap: false }); k.tube('chrom', [-1, -0.87, -0.5, 0, 0.5, 0.87, 1].map((t) => f.p(w * e, y + t * 0.3, -2.4)), [0.02, 0.15, 0.26, 0.3, 0.26, 0.15, 0.02], 14, '#eef2f5'); }
  theke(k, f, w * 0.16, w * 0.84, 'lack', '#22202c', '#3a3644'); k.box('glow', f, w * 0.17, w * 0.83, 0.1, 0.15, -2.69, -2.68, N[0]!, 'blrtu');
};
const kisten: readonly (readonly [FundusId, number, number, number?])[] = [['wooden_crate_01', 0.18, 0.9], ['wicker_basket_01', 0.3, 1.2], ['potted_plant_02', 0.72, 1.1], ['wooden_crate_02', 0.86, 0.9]];
const mit = (ware: Art, farbe: string, dinge: typeof kisten): Art => (k, f, w, i) => { ware(k, f, w, i); podest(k, f, w, farbe, dinge, i); };

export const LAEDEN: Readonly<Record<string, Laden>> = {
  VINYL: { wand: '#4a2f2a', blende: '#1f2f3f', neon: '#ffb25e', ware: mit(platten, '#5d3a26', [['boombox', 0.2, 1.6], ['mid_century_lounge_chair', 0.8, 0.95]]) },
  'CLUB 9': { wand: '#1c1a26', blende: '#1d1826', neon: '#b04fff', ware: mit(disko, '#1c1a24', [['Ottoman_01', 0.18, 0.75], ['Ottoman_01', 0.32, 0.75], ['Ottoman_01', 0.8, 0.75]]) },
  PALMS: { wand: '#3f5a48', blende: '#23463a', neon: '#a6f0b4', markise: ['#2f6b50', '#efe6d2'], ware: mit(faecher(0.52, 0.8, ['#b9693a', '#d9d2c0', '#5c7d58', '#8f5a3a'], '#5d4029'), '#6d4a2e', [['calathea_a', 0.14, 2], ['pachira_a', 0.3, 1.5], ['anthurium_a', 0.7, 1.8], ['calathea_c', 0.86, 2]]) },
  GOLD: { wand: '#20302c', blende: '#1c1c1c', neon: '#ffd27a', ware: mit(schmuck, '#20302c', [['brass_vase_01', 0.2, 1.1], ['marble_bust_01', 0.8, 1]]) },
  LUNA: { wand: '#d7c3b2', blende: '#33303a', neon: '#ffc9b0', markise: ['#d9a79a', '#f4eadc'], ware: mit(kleider, '#e7ddcf', [['Ottoman_01', 0.2, 0.9], ['ornate_mirror_01', 0.84, 1.1, 1.3]]) },
  ARCADE: { wand: '#1a1c2c', blende: '#5a2430', neon: '#46c8ff', ware: automaten },
  SUNDAE: { wand: '#efc4c0', blende: '#c9546a', neon: '#ff9fb8', markise: ['#d9546c', '#fbeee0'], ware: theken('#f2d5cd', '#6fb0a6', ['#f3a9b4', '#fbf0d8', '#7a4a34', '#a9d8b8', '#f2cf6a'], '#fff0d8') },
  PIER: { wand: '#b89a72', blende: '#22384a', neon: '#8fd8ff', ware: mit(bretter, '#a98256', [['lifebuoy', 0.22, 1, 0.9], ['wicker_basket_01', 0.34, 1.2], ['wine_barrel_01', 0.82, 0.8]]) },
  STUDIO: { wand: '#d9d6cf', blende: '#26282b', neon: '#fff2dc', ware: mit(geraete, '#e4e0d8', [['modern_arm_chair_01', 0.22, 0.9], ['flood_lights', 0.82, 0.55]]) },
  SOCKS: { wand: '#e0cfa8', blende: '#3d6a5e', neon: '#ffe08a', markise: ['#e0a53a', '#f7eeda'], ware: mit(faecher(0.34, 0.4, BUNT, '#d9c29a'), '#d9c29a', kisten) },
  GEMS: { wand: '#2b2438', blende: '#3a2a4c', neon: '#d9a8ff', ware: mit(schmuck, '#2b2438', [['antique_ceramic_vase_01', 0.2, 1.6], ['ornate_mirror_01', 0.82, 1, 1.3]]) },
  RADIO: { wand: '#6b4a35', blende: '#7a3324', neon: '#ffb25e', ware: mit(geraete, '#5d4029', [['television_02', 0.2, 1.2], ['boombox', 0.33, 1.4], ['ClassicConsole_01', 0.8, 0.8]]) },
  PLAZA: { wand: '#a5563c', blende: '#4a3222', neon: '#ffcf94', markise: ['#8f3b2c', '#f0e2c8'], ware: theken('#d9b48a', '#8f3b2c', ['#c9542f', '#e6b64a', '#6d8f4a', '#f0e2c8'], '#ffe9c4') },
  DISCO: { wand: '#231a2c', blende: '#5a1f4a', neon: '#ff4f9a', ware: mit(disko, '#231a2c', [['Ottoman_01', 0.2, 0.8], ['Ottoman_01', 0.8, 1]]) },
  TAPES: { wand: '#39434a', blende: '#2c4a5a', neon: '#7fe0ff', ware: mit(faecher(0.13, 0.27, BUNT, '#33302e'), '#33302e', [['boombox', 0.2, 1.4], ['television_02', 0.82, 1.1]]) },
  SODA: { wand: '#bcd0cc', blende: '#243a35', neon: '#9ff0e0', markise: ['#2f8f94', '#f4efe2'], ware: kuehlung },
  BAKERY: { wand: '#d8b98e', blende: '#6b3a24', neon: '#ffc98a', markise: ['#a8482f', '#f6ead2'], ware: brot },
  COFFEE: { wand: '#5a4030', blende: '#243a35', neon: '#ffc98a', ware: theken('#3f5a50', '#4a2f20', ['#3b2418', '#c98f55', '#efe2c6', '#7a4a2c'], '#f6dfb4') },
};

/** Alles hinter und vor der Scheibe eines Ladens: Ware, Markise, Ausleger. */
export function ladenEigen(k: Kit, f: Frame, w: number, i: number, l: Laden): void {
  l.ware(k, f, w, i);
  const a = 1, b = w - 1;
  if (l.markise) for (let n = 0, m = Math.round((b - a) / 0.55), s = (b - a) / m; n < m; n++) {
    const x = a + n * s, c = l.markise[n % 2]!;
    k.quad('cloth', [f.p(x, 3.5, 1.05), f.p(x + s, 3.5, 1.05), f.p(x + s, 4.3, 0), f.p(x, 4.3, 0)], c); k.quad('cloth', [f.p(x, 4.27, 0), f.p(x + s, 4.27, 0), f.p(x + s, 3.47, 1.05), f.p(x, 3.47, 1.05)], c);
    k.quad('cloth', [f.p(x + s / 2, 3.22, 1.06), f.p(x + s, 3.3, 1.06), f.p(x + s, 3.5, 1.05), f.p(x, 3.5, 1.05)], c); k.quad('cloth', [f.p(x, 3.3, 1.06), f.p(x + s / 2, 3.22, 1.06), f.p(x + s / 2, 3.5, 1.055), f.p(x, 3.5, 1.055)], c);
  } else k.box('glow', f, 0.7, w - 0.7, 4.24, 4.29, -0.36, -0.32, l.neon, 'blrtu');
  // Runder Ausleger an der Säule, von der Seite lesbar
  if (i % 2) { k.box('guss', f, w - 1.04, w - 1, 3.86, 3.9, 0, 1.15, '#22201f'); for (const e of [-0.045, 0.045]) k.poly('lack', Array.from({ length: 20 }, (_, n) => f.p(w - 1.02 + e, 3.36 + 0.4 * Math.sin(((e > 0 ? -n : n) * Math.PI) / 10), 0.7 + 0.4 * Math.cos((n * Math.PI) / 10))), Array.from({ length: 20 }, () => [0, 0] as const), l.blende); k.tube('glow', Array.from({ length: 25 }, (_, n) => f.p(w - 1.02, 3.36 + 0.41 * Math.sin((n * Math.PI) / 12), 0.7 + 0.41 * Math.cos((n * Math.PI) / 12))), 0.022, 5, l.neon); }
}
