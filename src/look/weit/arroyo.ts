/** src/look/weit/arroyo.ts: Häuser unter dem Dachring, Baukran, Hochspannung, Lichterseil, Filmkulissen und die Buchstaben am Berg. */
import type { BuiltLevel } from '../../levels/types';
import { EAST, Frame, NORTH, SOUTH, WEST, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { berg, lightChain, stains } from '../ortBau';
import { billboard, palm, pylon, streetLight, waterTank } from '../parts';
import { ausleger, dachbild, dachflecken, dachhaus, flaeche, gittermast, leinenSchmuck, schleudern, seilbock, type Dachhaus } from './bau';

const HAEUSER: readonly (readonly [string, Dachhaus])[] = [
  ['A-HOTEL', { tint: '#e2b48c', seed: 1, front: 'so', trim: '#2b6264', awn: '#8d3b32', sims: '#f0dcc0' }], ['A-KINO', { tint: '#c9614e', seed: 2, front: 'swo', trim: '#f0e2c4', awn: '#e0b04a', sims: '#f2e2c2' }],
  ['A-PARKHAUS', { tint: '#cfc4ae', seed: 3, front: 'sw', trim: '#5b5046' }], ['A-HOCHHAUS', { tint: '#a9b4b4', seed: 4, front: 'sw', trim: '#33484c', fern: 'facD', breite: 3.4 }],
  ['A-BLOCK1', { tint: '#dcc39a', seed: 5, front: 'wn', trim: '#2f6f74' }], ['A-BLOCK2', { tint: '#b9786a', seed: 6, front: 'wn', wall: 'brickPaint', trim: '#efe0c4', awn: '#2f6f74' }],
  ['A-STUDIO1', { tint: '#e6dcc4', seed: 7, front: 'nw', trim: '#3f6f8a' }], ['A-STUDIO2', { tint: '#8fb0aa', seed: 8, front: 'nwo', trim: '#f0e6d0', awn: '#c9502f' }],
  ['A-STUDIO3', { tint: '#e0a878', seed: 9, front: 'nwo', trim: '#2b6264', awn: '#efe0c4' }], ['A-LAGERSW', { tint: '#d3bd98', seed: 10, front: 'no', trim: '#6b3a30' }],
  ['A-WERK1', { tint: '#a9765c', seed: 11, front: 'on', wall: 'brickPaint', trim: '#3a4a4c' }], ['A-WERK2', { tint: '#c8b48e', seed: 12, front: 'os', trim: '#7a3b30' }],
];

/** Buchstaben am Berg: Linienzüge in einem Kasten 1 x 1,5. */
const SCHRIFT: Readonly<Record<string, readonly (readonly (readonly [number, number])[])[]>> = {
  A: [[[0, 0], [0.5, 1.5], [1, 0]], [[0.2, 0.55], [0.8, 0.55]]], R: [[[0, 0], [0, 1.5], [0.75, 1.5], [0.95, 1.12], [0.75, 0.75], [0, 0.75]], [[0.5, 0.75], [1, 0]]],
  O: [[[0.25, 0], [0, 0.35], [0, 1.15], [0.25, 1.5], [0.75, 1.5], [1, 1.15], [1, 0.35], [0.75, 0], [0.25, 0]]], Y: [[[0, 1.5], [0.5, 0.75], [1, 1.5]], [[0.5, 0.75], [0.5, 0]]],
};
function schriftzug(k: Kit, f: Frame, wort: string, h: number, tint: Tint): void {
  const w = h / 1.5;
  [...wort].forEach((c, i) => {
    const a = (i - wort.length / 2) * w * 1.42, auf = (i % 2 ? 1.2 : 0) + (i === 3 ? 0.8 : 0);
    for (const z of SCHRIFT[c]!) for (let j = 0; j + 1 < z.length; j++) k.tube('paint', [f.p(a + z[j]![0] * w, auf + z[j]![1] * w, 0), f.p(a + z[j + 1]![0] * w, auf + z[j + 1]![1] * w, 0)], h * 0.085, 4, tint);
    // Traggerüst wie an den Buchstaben am Hang: Pfosten bis hinunter in den Berg, Querriegel und Streben
    for (const e of [0.15, 0.85]) { k.tube('wire', [f.p(a + e * w, -h * 2.1, -1.4), f.p(a + e * w, auf + h * 0.8, -0.7)], 0.24, 4, '#5d574c', { cap: false }); k.tube('wire', [f.p(a + e * w, -h * 0.9, -h * 0.5), f.p(a + e * w, auf + h * 0.55, -0.7)], 0.16, 4, '#5d574c', { cap: false }); }
    for (const v of [-0.12, 0.3, 0.72]) k.tube('wire', [f.p(a - 0.15 * w, auf + v * h, -0.7), f.p(a + 1.15 * w, auf + v * h, -0.7)], 0.16, 4, '#5d574c', { cap: false });
    k.tube('wire', [f.p(a + 0.15 * w, -h * 0.75, -1), f.p(a + 0.85 * w, auf - 0.12 * h, -0.8)], 0.13, 4, '#5d574c', { cap: false });
  });
}

/** Riesiger Donut auf zwei Masten: der Sprung zum Parkhaus geht mitten hindurch. */
function donut(k: Kit, x: number, y: number, z: number): void {
  const R = 5.4, r = 1.5, n = 36, m = 12, q = rng(12);
  const P = (i: number, j: number, s = 1): P3 => { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI * 2, d = R + Math.cos(b) * r * s; return [x + Math.sin(b) * r * s, y + Math.sin(a) * d, z + Math.cos(a) * d]; };
  const N = (i: number, j: number): P3 => { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI * 2; return [Math.sin(b), Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const c = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)] as const, guss = j >= 7 && j < 11;
    k.poly('paint', c, [[0, 0], [1, 0], [1, 1], [0, 1]], guss ? '#e884a6' : '#d79a58', { normals: [N(i, j), N(i, j + 1), N(i + 1, j + 1), N(i + 1, j)] });
  }
  for (let i = 0; i < 150; i++) {
    const a = q() * n, b = 7.2 + q() * 3.6, p = P(a, b, 1.03), t = q() * 6.28;
    k.tube('paint', [p, [p[0], p[1] + Math.cos(t) * 0.42, p[2] + Math.sin(t) * 0.42]], 0.075, 5, ['#f2ead8', '#5fc4c0', '#ffd23f', '#e8502f'][i % 4]!);
  }
  for (const e of [-1, 1]) k.tube('steel', [[x, 0, z + e * 4.6], [x, y - 3.4, z + e * 4.2]], 0.24, 9, '#7a7468');
}

export function dressArroyoWeit(k: Kit, built: BuiltLevel): void {
  for (const [id, s] of HAEUSER) { const f = flaeche(built, id); dachhaus(k, f, s); dachflecken(k, f, s.seed, ['#4a443c', '#a39d90', '#2f2a26', '#7f8a7c', '#8a6a58']); stains(k, f.x0 + 3, f.z0 + 6, f.x1 - 3, f.z1 - 6, f.y + 0.008, 12, s.seed, ['crack', 'skid', 'puddle']); }
  const B = (id: string, ...a: [Parameters<typeof dachbild>[2], Parameters<typeof dachbild>[3], number?, number?, number?, number?]): void => dachbild(k, flaeche(built, id), ...a);
  B('A-HOTEL', 'wellen', ['#e8a05c', '#d9624a', '#2f7f86'], -34, -36, 28, -14); B('A-KINO', 'sonne', ['#f0c04a', '#d9624a', '#f0dcb4'], 42, -30, 70, -13.6); B('A-PARKHAUS', 'parken', ['#efe6d0', '#e0a02c', '#efe6d0'], 93, -36, 126, -14); B('A-HOCHHAUS', 'heli', ['#e0b04a', '#f2ead8', '#7f4238'], 144, -40, 169, -14);
  B('A-BLOCK1', 'feld', ['#3f7f7a', '#f0e8d4', '#c9624a'], 163, 6, 187, 41); B('A-BLOCK2', 'streifen', ['#d9624a', '#e8a05c', '#f0d08a'], 163, 60, 186, 94); B('A-STUDIO1', 'schach', ['#d8cdb4', '#c4b69a', '#d8cdb4'], 131, 119, 168, 135); B('A-STUDIO2', 'feld', ['#b5624a', '#f0e8d4', '#3f7f7a'], 80, 113, 114, 134);
  B('A-STUDIO3', 'sonne', ['#e8a05c', '#3f8f94', '#f0dcb4'], 32, 112, 58, 134); B('A-LAGERSW', 'wellen', ['#3f8f94', '#f0dcb4', '#d9624a'], -32, 120, 11, 134); B('A-WERK1', 'heli', ['#f0dcb4', '#f2ead8', '#3f7f7a'], -38, 68, -10, 95); B('A-WERK2', 'streifen', ['#3f7f7a', '#e0b04a', '#c9624a'], -39, 16, -20, 48);
  const t = flaeche(built, 'A-KINOTURM');
  dachhaus(k, flaeche(built, 'A-TURMSOCKEL'), { tint: '#c9614e', seed: 41, front: '', fern: 'facC' });
  dachhaus(k, { ...t, y0: 16 }, { tint: '#c9614e', seed: 40, front: '', fern: 'facC', sims: '#f2e2c2' });
  // Straßen zwischen Park und Dachring
  const str = (x0: number, z0: number, x1: number, z1: number): void => k.quad('asphalt', [[x0, -0.03, z1], [x1, -0.03, z1], [x1, -0.03, z0], [x0, -0.03, z0]], '#ffffff', [x0, z0], { shadow: false });
  str(-60, -11.5, 200, -0.4); str(-60, 100.4, 200, 109.6); str(150.4, -11.5, 159.6, 109.6); str(-60, 53.4, -13, 63.6);
  for (let x = -30; x < 150; x += 24) { streetLight(k, x, 0, -10.6, 8, 0); streetLight(k, x + 12, 0, 109, 8, 180); }
  const r = rng(77);
  for (let x = -20; x < 150; x += 17) { palm(k, x + r() * 3, 0, -2.4, 11.5 + r() * 3, 'fan', x + 900); palm(k, x + 6 + r() * 3, 0, 102.6, 11 + r() * 3, 'fan', x + 1200); }
  for (let z = 8; z < 100; z += 18) palm(k, 153, 0, z + r() * 3, 14 + r() * 4, 'fan', z + 1500);
  // Werbetafeln hinter den Rampen
  billboard(k, new Frame([-4, 16, -44.4], SOUTH), 13, 2.6, 'board2'); billboard(k, new Frame([22, 16, -44.4], SOUTH), 9, 2.6, 'hotel'); billboard(k, new Frame([116, 14, -44.4], SOUTH), 13, 2.6, 'board1');
  billboard(k, new Frame([194.4, 19, 76], WEST), 13, 2.6, 'board3'); billboard(k, new Frame([-46.4, 10, 72], EAST), 9, 2.6, 'board1'); billboard(k, new Frame([98, 15, 142.4], NORTH), 13, 2.6, 'board2'); billboard(k, new Frame([-12, 12.5, 142.4], NORTH), 13, 2.6, 'board3');
  billboard(k, new Frame([59, 20.8, -56.4], SOUTH), 11, 2.6, 'foto');
  for (const [x, y, z] of [[-35.6, 16, -41.6], [126, 14, -13.6], [191.6, 24, 4.6], [131, 15, 139.4], [30, 12.5, 139.6], [-43.4, 10, 49.6]] as const) waterTank(k, x, y, z, 1.3, 2.4, 2.2);
  // Baukran: Mast in der Straße, A-Bock mit Seilen zum Ausleger, Gegengewicht auf dem Hochhaus
  const G = '#e0a02c', a: P3 = [146, 30.55, -18], b: P3 = [56.2, 30.55, 59.3], X = (q: number): P3 => [a[0] + (b[0] - a[0]) * q, 30.4, a[2] + (b[2] - a[2]) * q];
  ausleger(k, [X(0.075)[0], a[1], X(0.075)[2]], b, 2, 1.8, G);
  const m = X(0.17);
  gittermast(k, m[0], m[2], 0, 28.3, 2.4, G);
  const kopf: P3 = [m[0], 45, m[2]];
  for (const e of [-1, 1]) k.tube('steel', [[m[0] + e * 1.7, 28.6, m[2] + e * 1.95], kopf], 0.16, 6, G);
  // Die Seile laufen links und rechts am Ausleger vorbei, die Fahrspur dazwischen bleibt frei.
  k.tube('steel', [[kopf[0] - 0.85, 44.6, kopf[2] - 0.99], [kopf[0] + 0.85, 44.6, kopf[2] + 0.99]], 0.12, 6, G);
  for (const q of [0.42, 0.68, 0.95]) for (const e of [-0.8, 0.8]) k.wire([kopf[0] + e, 44.6, kopf[2] + e * 1.16], [X(q)[0] + e, 28.9, X(q)[2] + e * 1.16], 0.3, 0.035, '#4a4843');
  k.wire(X(0.94), [X(0.94)[0], 14, X(0.94)[2]], 0, 0.03, '#4a4843');
  k.block('steel', X(0.94)[0], 12.8, X(0.94)[2], 5, 0.4, 1, '#b5502f', 40);
  // Die zweite Phase ersetzt eines der beiden dünnen Begleitseile.
  for (const [x, z, h, y] of [[155, 29.6, 43.5, 90], [-38, 57.4, 38.8, 70], [-64, 69.6, 33, 45], [-86, 85.4, 28, 0]] as const) pylon(k, x, z, h, 5, y);
  const s = built.rails.find((e) => e.id === 'A-STROM')!;
  for (let i = 4; i + 5 < s.points.length; i += 4) {
    const p = s.points[i]!, q = s.points[Math.min(i + 4, s.points.length - 2)]!, l = Math.hypot(q.x - p.x, q.z - p.z) || 1, nx = -(q.z - p.z) / l, nz = (q.x - p.x) / l;
    k.requisit(() => k.wire([p.x + nx * 1.7, p.y - 0.2, p.z + nz * 1.7], [q.x + nx * 1.7, q.y - 0.2, q.z + nz * 1.7], 0.12, 0.028, '#3a3834'));
  }
  k.tube('steel', [[178, 24, 23.6], [178, 26.4, 23.4]], 0.12, 7, '#7a7468');
  leinenSchmuck(k, built, 'A-WAESCHE', { farben: ['#c9502f', '#f2ead8', '#2f8f94', '#e0b04a'], laternen: '#ffcf80', alle: 9 });
  leinenSchmuck(k, built, 'A-LASTSEIL', { farben: ['#e0a02c', '#2b2a28'] }); leinenSchmuck(k, built, 'A-WERKSEIL', { farben: ['#e0a02c', '#f2ead8'] });
  seilbock(k, 72, 16, -13.4, 3.6, 0); seilbock(k, 95.6, 15, 111.4, 3.6, 0);
  // Auf dem Kameraseil hängen Rollen mit kurzen, schwarzen Kameragehäusen.
  const kamera = built.rails.find((e) => e.id === 'A-SEILKAMERA')!;
  for (const i of [25, 77, 116]) {
    const { x, y, z } = kamera.points[i]!;
    k.block('steel', x, y - 0.22, z, 0.24, 0.17, 0.64, G);
    k.tube('steel', [[x, y - 0.2, z], [x, y - 0.68, z]], 0.045, 6, '#2b2a28');
    k.block('steel', x, y - 0.93, z, 0.45, 0.32, 0.57, '#302d31');
    k.tube('steel', [[x, y - 0.77, z + 0.25], [x, y - 0.77, z + 0.43]], 0.13, 8, '#49545e');
  }
  // Gelbe Rollen auf dunklen Sockeln markieren die Seilführung.
  for (const id of ['A-SEILKAMERA', 'A-STUDIOSEIL', 'A-SCHWENK', 'A-DACHRAND', 'A-PHASE']) {
    const r = built.rails.find((e) => e.id === id)!;
    for (const i of [0, r.points.length - 1]) {
      const { x, y, z } = r.points[i]!;
      k.block('steel', x, y - 0.56, z, 0.42, 0.33, 0.42, '#354351');
      k.block('paint', x, y - 0.23, z, 0.48, 0.14, 0.48, G);
    }
  }
  donut(k, 83.5, 18.6, -25);
  // Filmset auf den Studiodächern: gemalter Himmel, Scheinwerfer
  for (const [x, y, w] of [[150, 15, 30], [45, 12.5, 24]] as const) {
    const f = new Frame([x, y, 142.5], NORTH);
    k.quad('paint', [f.p(-w / 2, 0.4, 0), f.p(w / 2, 0.4, 0), f.p(w / 2, 5, 0), f.p(-w / 2, 5, 0)], '#f0b68a'); k.quad('paint', [f.p(-w / 2, 5, 0), f.p(w / 2, 5, 0), f.p(w / 2, 11, 0), f.p(-w / 2, 11, 0)], '#5fa3c4');
    // Gemalte Haufenwolken: flache Bäuche, runde Kuppen, unten ein grauer Pinselstrich
    const oval = (a: number, y: number, rx: number, ry: number, d: number, farbe: Tint): void => { const n = 14, P = (j: number): P3 => { const q = (j / n) * 6.2832, sy = Math.sin(q); return f.p(a + Math.cos(q) * rx, y + sy * ry * (sy < 0 ? 0.3 : 1), d); }; for (let j = 0; j < n; j += 2) k.quad('paint', [f.p(a, y, d), P(j), P(j + 1), P(j + 2)], farbe, [0, 0], { shadow: false }); };
    for (let i = 0; i < 4; i++) {
      const a = -w * 0.37 + i * w * 0.25, y = 7.1 + ((i * 2) % 3) * 0.95, s = 0.75 + ((i * 5) % 4) * 0.16;
      oval(a, y - 0.12, 2.3 * s, 0.6 * s, 0.03, '#a9c0cb');
      for (const [da, ry, rx] of [[-1.25, 0.75, 1.05], [0.05, 1.3, 1.15], [1.2, 0.9, 1.1]] as const) oval(a + da * s, y, rx * s, ry * s, 0.05, da > 1 ? '#e6e4da' : '#f4efe2');
    }
    for (let i = 0; i <= 6; i++) k.tube('steel', [f.p(-w / 2 + (i * w) / 6, 0, -0.2), f.p(-w / 2 + (i * w) / 6, 11, -0.2)], 0.09, 5, '#5b564c');
    for (const e of [-1, 1]) { k.tube('steel', [f.p(e * (w / 2 + 1.2), 0, 1), f.p(e * (w / 2 + 1.2), 7.4, 1)], 0.09, 6, '#3d3a34'); k.block('steel', ...f.p(e * (w / 2 + 1.2), 7.2, 1.2), 1.3, 1.1, 0.8, '#2b2a28', 200); k.halo(f.p(e * (w / 2 + 1.2), 7.7, 1.9), 2.2, '#ffe2b0', 0.8); }
  }
  for (const [i, z] of [[0, -32], [1, -24], [2, -16]] as const) lightChain(k, [30.2, 15.7, z], [38.8, 15.7, z + 2], 0.6, { gap: 0.6, every: 5, power: 0.5, halo: 0.25, tints: [['#ffd23f', '#ff8d5c', '#9fe0dc'][i]!] });
  berg(k, 268, -172, 120, 74, 3, 1.35, -2, '#b9a184');
  schriftzug(k, new Frame([236, 44, -112], [-0.82, 0, 0.57]), 'ARROYO', 15, '#f6f1e6');
  schleudern(k, built, ['#e8502f', '#f2ead8']);
}
