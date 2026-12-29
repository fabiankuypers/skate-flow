/** src/look/weit/kohPhangan.ts: Karstfelsen im Meer, der Mondballon, die Nachtfähre, Ladenhäuser mit Dächern, Hafenkran, Himmelslaternen. */
import type { BuiltLevel } from '../../levels/types';
import { MOND } from '../../levels/weit/kohPhangan';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, type Kit, type P3 } from '../kit';
import { rng } from '../noise';
import { lampion, lightChain, tyre } from '../ortBau';
import { inRect, laneField, strauch, strecke, wiese } from '../ortBauBali';
import { placeSign } from '../ortKunst';
import { tuft, waterTank } from '../parts';
import { coconut, farCoconut } from '../tropenFlora';
import { dunst } from '../wasser';
import { ausleger, dachbild, dachflecken, dachhaus, felsgruppe, flaeche, gittermast, leinenSchmuck, schleudern, seilbock, type Dachhaus } from './bau';

const MEER = -2.1;

function felsen(k: Kit, built: BuiltLevel): void {
  for (const [i, id] of ['K-FELS1', 'K-FELS2', 'K-FELS3', 'K-SAEULE1', 'K-SAEULE2'].entries()) {
    const f = flaeche(built, id), r = rng(80 + i), gross = i < 3, mx = (f.x0 + f.x1) / 2, mz = (f.z0 + f.z1) / 2;
    felsgruppe(k, f, MEER - 1, f.y, 620 + i, { amp: gross ? 2.6 : 1.5, notch: 3.4, gruen: 2.6, vor: 0.7 });
    if (!gross) continue;
    const rampe = i === 2 ? 'n' : 'w', innen = laneField([strecke(mx + (rampe === 'w' ? 2 : 0), f.z0 + 6, mx + (rampe === 'w' ? 2 : 0), f.z1 - 6, 7), strecke(f.x0 + 8, mz, f.x1 - 4, mz, 6), strecke(mx, mz, f.x1, f.z1 - 8, 4)]), rand = inRect([f.x0, f.z0, f.x1, f.z1]);
    wiese(k, [f.x0, f.z0, f.x1, f.z1], f.y, (x, z) => Math.min(innen(x, z), rand(x, z) - 0.3, rampe === 'w' ? x - f.x0 - 5.2 : z - f.z0 - 5.2), 90 + i, { tint: '#e2ecae' });
    for (let j = 0; j < 130; j++) {
      const x = f.x0 + 0.7 + r() * (f.x1 - f.x0 - 1.4), z = f.z0 + 0.7 + r() * (f.z1 - f.z0 - 1.4);
      if (Math.abs(x - mx) < (f.x1 - f.x0) / 2 - 4 || Math.abs(z - mz) < (f.z1 - f.z0) / 2 - 4) continue;
      if (r() < 0.75) tuft(k, x, f.y, z, 0.3 + r() * 0.4, j, 'grassGreen'); else strauch(k, x, f.y, z, 0.7 + r() * 0.6, j, 'broad');
    }
    for (const [x, z] of [[f.x1 - 2, f.z0 + 2.2], [f.x0 + 1.6, f.z1 - 1.8]] as const) coconut(k, x, f.y, z, 9 + i, x + z, undefined, 0.2);
    // Kleine Bar aus Lichterketten an der Rampenseite
    const c: P3[] = [[f.x0 + 1, f.y + 3.4, f.z0 + 1], [f.x1 - 1, f.y + 3.4, f.z0 + 1]];
    for (const p of c) k.tube('bambooPole', [[p[0], f.y, p[2]], p], 0.06, 6, '#cfae6e');
    lightChain(k, c[0]!, c[1]!, 0.9, { gap: 0.8, every: 7, power: 0.5, halo: 0.3 });
  }
  for (const [x, z, a, h, s] of [[-206, 20, 18, 44, 1], [-186, -92, 14, 30, 2], [-196, 150, 20, 36, 3], [-92, 150, 8, 14, 4], [-60, -86, 9, 20, 5]] as const) {
    felsgruppe(k, { x0: x - a, x1: x + a, z0: z - a * 0.8, z1: z + a * 0.8 }, MEER - 1, h, 640 + s, { amp: 3, notch: 3.4, gruen: 3 });
    k.quad('grass', [[x - a, h - 0.3, z + a * 0.8], [x + a, h - 0.3, z + a * 0.8], [x + a, h - 0.3, z - a * 0.8], [x - a, h - 0.3, z - a * 0.8]], '#7d8f55');
    for (let j = 0; j < 7; j++) farCoconut(k, x + Math.sin(j * 2.4) * a * 0.6, h - 0.3, z + Math.cos(j * 2.4) * a * 0.5, 8 + (j % 3) * 2, j + s * 10);
  }
}

/** Der Vollmond: ein leuchtender Ballon mit Kratern, mit Tauen an den Felsen festgemacht. */
function mond(k: Kit): void {
  const { x, y, z, r } = MOND, n = 30, m = 44, q = rng(5), kr = Array.from({ length: 26 }, () => { const a = q() * 6.283, h = q() * 1.7 - 0.85, c = Math.sqrt(1 - h * h); return [Math.cos(a) * c, h, Math.sin(a) * c, 0.12 + q() * 0.32] as const; });
  const D = (i: number, j: number): P3 => { const b = (i / n) * Math.PI, a = (j / m) * Math.PI * 2; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; };
  const hell = (d: P3): number => { let v = 1; for (const [a, b, c, w] of kr) { const e = Math.hypot(d[0] - a, d[1] - b, d[2] - c); if (e < w) v -= 0.3 * (1 - e / w) ** 0.5; } return Math.max(0.42, v + 0.05 * Math.sin(d[0] * 7 + d[1] * 5) * Math.sin(d[2] * 6)); };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const d = [D(i, j), D(i, j + 1), D(i + 1, j + 1), D(i + 1, j)] as const;
    k.poly('glow', d.map((e): P3 => [x + e[0] * r, y + e[1] * r, z + e[2] * r]), [[0, 0], [1, 0], [1, 1], [0, 1]], '#ffffff', { normals: d, tints: d.map((e) => scale('#ffe6b0', 0.92 * hell(e))), shadow: false });
  }
  k.halo([x, y, z], r * 2.3, '#ffe9b8', 0.5);
  for (const [a, b, c] of [[-113, 32, 3.4], [-128, 32, 3.4], [-116, 24, 60.6], [-134, 24, 60.6]] as const) k.wire([x + (a - x) * 0.32, y + (b - y) * 0.7, z + (c - z) * 0.22], [a, b, c], 1.1, 0.05, '#c9b78e');
  k.lamp([x, y - r - 2, z], '#ffe9b8', 6);
}

function faehre(k: Kit, built: BuiltLevel): void {
  const d = flaeche(built, 'K-DECK'), WEISS = '#eee9dc', BLAU = '#1f5f86', ROT = '#b5402f', V = 0.3;
  // Rumpf: rotes Unterwasserschiff, blaues Band, weiße Bordwand; vorn läuft er spitz zu
  const umriss: [number, number][] = [[d.x0 - V, d.z1 + V], [d.x0 - V, d.z0 + 4], [d.x0 + 2, d.z0 - 5], [d.x0 + 8, d.z0 - 13], [(d.x0 + d.x1) / 2, d.z0 - 18], [d.x1 - 8, d.z0 - 13], [d.x1 - 2, d.z0 - 5], [d.x1 + V, d.z0 + 4], [d.x1 + V, d.z1 + V], [d.x0 - V, d.z1 + V]];
  for (let i = 0; i + 1 < umriss.length; i++) {
    const [ax, az] = umriss[i]!, [bx, bz] = umriss[i + 1]!, mitte = (d.x0 + d.x1) / 2, e = (v: number, q: number, l: number): number => (v < q ? v + l : v > q ? v - l : v);
    for (const [y0, y1, t, l0, l1] of [[-3, -1.2, ROT, 0, 0], [-1.2, 2.2, BLAU, 0, 0], [2.2, 5.92, WEISS, 0, 0]] as const) k.quad('steel', [[e(bx, mitte, l0), y0, bz], [e(ax, mitte, l0), y0, az], [ax === mitte ? ax : e(ax, mitte, l1), y1, az], [e(bx, mitte, l1), y1, bz]], t);
  }
  k.poly('steel', umriss.slice(1, 8).map(([x, z]): P3 => [x, 5.85, z]).reverse(), umriss.slice(1, 8).map(([x, z]): [number, number] => [x, z]).reverse(), '#8f9a94', { normal: [0, 1, 0] });
  for (let z = d.z0 + 8; z < d.z1; z += 9) { tyre(k, [d.x1 + 0.55, 0.6, z], EAST, 0.6); for (const [x, f] of [[d.x1 + V, EAST], [d.x0 - V, WEST]] as const) { const q = new Frame([x, 3.4, z], f); k.box('steel', q, -1.1, 1.1, 0, 1, -0.02, 0.05, '#c9c4b4', 'b'); k.box('dark', q, -0.95, 0.95, 0.14, 0.86, 0, 0.07, '#2a3438', 'b'); } }
  // Aufbauten mit Fensterbändern
  for (const [id, n] of [['K-SALON', 2], ['K-BRUECKE', 1]] as const) {
    const s = flaeche(built, id), H = s.y - s.y0 - 0.08;
    for (const [f, w] of [[new Frame([s.x0 - V, s.y0, s.z1 + V], SOUTH), s.x1 - s.x0 + 2 * V], [new Frame([s.x1 + V, s.y0, s.z0 - V], NORTH), s.x1 - s.x0 + 2 * V], [new Frame([s.x1 + V, s.y0, s.z1 + V], EAST), s.z1 - s.z0 + 2 * V], [new Frame([s.x0 - V, s.y0, s.z0 - V], WEST), s.z1 - s.z0 + 2 * V]] as const) {
      const g = f.n === SOUTH ? 1 : 0;
      if (g) continue; // Südseite trägt die Rampe
      k.box('steel', f, 0, w, 0, H, -0.2, 0, WEISS, 'btu');
      for (let l = 0; l < n; l++) for (let a = 0.8; a + 1.5 < w; a += 2.1) { const y = 0.9 + l * 2.1 + (n === 1 ? 1.4 : 0); k.box('glow', f, a, a + 1.5, y, y + 1.05, 0.002, 0.03, scale('#ffcf86', 0.75), 'bltru'); }
      k.box('steel', f, 0, w, H - 0.32, H - 0.03, 0, 0.12, BLAU, 'b');
    }
  }
  // Schornsteine, Mast und Lichter über die Toppen, außerhalb der Fahrwege
  for (const x of [d.x0 + 1.2, d.x1 - 1.2]) { k.tube('steel', [[x, 6, 100], [x, 14, 101]], 0.95, 14, ROT); k.tube('steel', [[x, 12.4, 100.8], [x, 13.5, 100.94]], 0.99, 14, WEISS, { cap: false }); dunst(k, x, 16, 102, 5, 5, 0.25); }
  const m: P3 = [-29, 27, 43], bug: P3 = [-29, 8.4, d.z0 - 16], heck: P3 = [-29, 12, 113];
  k.tube('steel', [[m[0], 16, m[2]], m], [0.2, 0.1], 7, WEISS); k.tube('steel', [[-29, 5.9, bug[2]], bug], 0.1, 6, WEISS); k.tube('steel', [[-29, 5.9, 111.6], heck], 0.1, 6, WEISS);
  const BUNT = ['#ff6a5c', '#ffd23f', '#5fd4c0', '#ff9ec4', '#8fc8ff'];
  for (const [a, b] of [[m, bug], [m, heck]] as const) for (const e of [-1, 1]) lightChain(k, a, [b[0] + e * 6, b[1], b[2]], 1.2, { gap: 1.2, every: 6, power: 0.7, halo: 0.5, tints: BUNT });
  for (let z = d.z0 + 2; z < d.z1; z += 6) for (const x of [d.x0 + 0.1, d.x1 - 0.1]) if (x < -30 || z < 48 || z > 62) lampion(k, [x, 5.2, z], 0.24, BUNT[Math.round(z) % 5]!, 0.6);
}

const HAEUSER: readonly (readonly [string, Dachhaus])[] = [
  ['K-HAUS1', { tint: '#e0a890', seed: 21, front: 'ws', trim: '#2f7f86', awn: '#e8862e' }], ['K-HAUS2', { tint: '#9fc2b8', seed: 22, front: 'nws', trim: '#8a5f3c', awn: '#c8382e' }], ['K-HAUS3', { tint: '#ece0c8', seed: 23, front: 'nws', trim: '#3a6f9a', awn: '#2f8f94' }],
  ['K-HAUSN1', { tint: '#d9b86a', seed: 24, front: 'swo', trim: '#2f7f86', awn: '#c8382e' }], ['K-HAUSN2', { tint: '#c9b7d0', seed: 25, front: 'swo', trim: '#8a5f3c', awn: '#efe0c4' }], ['K-HAUSS1', { tint: '#b9cfa8', seed: 26, front: 'nwo', trim: '#a04030', awn: '#e0b04a' }], ['K-HAUSS2', { tint: '#e6cfa0', seed: 27, front: 'nwo', trim: '#2f7f86', awn: '#e06a8a' }],
];

export function dressKohPhanganWeit(k: Kit, built: BuiltLevel): void {
  felsen(k, built);
  mond(k);
  faehre(k, built);
  for (const [id, s] of HAEUSER) { const f = flaeche(built, id); dachhaus(k, f, { ...s, fern: 'facA' }); dachflecken(k, f, s.seed, ['#8a7f6c', '#c9bfa8', '#6f8f8a', '#a8604a']); }
  const B = (id: string, ...a: [Parameters<typeof dachbild>[2], Parameters<typeof dachbild>[3], number, number, number, number]): void => dachbild(k, flaeche(built, id), ...a);
  B('K-HAUS1', 'teppich', ['#a83a3a', '#e8c060', '#2f7f86'], 180, -30, 198, 34); B('K-HAUS2', 'sonne', ['#ffd23f', '#e8502f', '#f0dcb4'], 178, 50, 199, 82); B('K-HAUS3', 'wellen', ['#2f7f86', '#f0dcb4', '#3a6f9a'], 178, 100, 199, 164);
  B('K-HAUSN1', 'feld', ['#2f7f86', '#f0e8d4', '#c9502f'], 134, -33, 163, -13); B('K-HAUSN2', 'sonne', ['#e06a8a', '#ffd23f', '#2f7f86'], 88, -33, 114, -13); B('K-HAUSS1', 'teppich', ['#2f5f7a', '#f0dcb4', '#e8862e'], 132, 144, 163, 164); B('K-HAUSS2', 'schach', ['#c9502f', '#e8c060', '#2f7f86'], 86, 144, 113, 164);
  B('K-DECK', 'streifen', ['#1f5f86', '#eee9dc', '#b5402f'], -39, 16.4, -19, 36); B('K-SALON', 'teppich', ['#1f5f86', '#eee9dc', '#e8862e'], -36, 65, -22, 86);
  const tafel = (f: Frame, w: number, n: string): void => { for (const e of [-0.4, 0.4]) k.tube('steel', [f.p(w * e, 0, -0.1), f.p(w * e, 3.4, -0.1)], 0.1, 6, '#5b564c'); placeSign(k, 'phangan', f, 0, 2.4, w, n, { d: 0, thick: 0.16 }); for (let i = 0; i <= 6; i++) k.halo(f.p(-w / 2 + (i * w) / 6, 2.2, 0.4), 0.7, '#ffcf80', 0.8); };
  tafel(new Frame([206.4, 13, -6], WEST), 9, 'talat'); tafel(new Frame([206.4, 13, 66], WEST), 9, 'kafae'); tafel(new Frame([148, 13, -40.4], SOUTH), 9, 'tharuea'); tafel(new Frame([100, 13, -40.4], SOUTH), 8, 'ahan'); tafel(new Frame([148, 10, 172.4], NORTH), 9, 'nuat'); tafel(new Frame([98, 10, 172.4], NORTH), 8, 'phonlamai');
  for (const [x, y, z] of [[203.4, 13, 35.6], [203.4, 13, 48.4], [203.6, 10.5, 98.4], [86.4, 13, -38.4], [164, 10, 169.6]] as const) waterTank(k, x, y, z, 1.2, 1.8, 1.6);
  // Hafenkran: Portal in der Straße, Ausleger bis über den Kai
  const T = '#d9742c', a: P3 = [186, 13.55, 76], b: P3 = [62, 13.55, 98], X = (q: number, y: number): P3 => [a[0] + (b[0] - a[0]) * q, y, a[2] + (b[2] - a[2]) * q], m = X(0.13, 0);
  ausleger(k, X(0.105, 13.55), b, 1.9, 1.8, T);
  for (const e of [-1, 1]) gittermast(k, m[0], m[2] + e * 3.6, 0, 15, 1.4, T);
  const kopf: P3 = [m[0], 33, m[2]];
  k.tube('steel', [[m[0], 32.6, m[2] - 1.2], [m[0], 32.6, m[2] + 1.2]], 0.12, 6, T);
  for (const e of [-1, 1]) { k.tube('steel', [[m[0], 15, m[2] + e * 3.6], kopf], 0.17, 6, T); for (const q of [0.4, 0.7, 0.97]) k.wire([kopf[0], 32.6, kopf[2] + e * 1.1], [X(q, 0)[0], 12, X(q, 0)[2] + e * 1.1], 0.4, 0.035, '#4a4843'); k.wire(kopf, [184, 13.2, 78 + e * 5], 0.2, 0.035, '#4a4843'); }
  const BUNT = ['#e8502f', '#ffd23f', '#2f8f94', '#e06a8a'];
  leinenSchmuck(k, built, 'K-LATERNEN', { farben: BUNT, laternen: '#ff9a4c', alle: 6, tief: 0.8 }); leinenSchmuck(k, built, 'K-MARKTSEIL', { farben: BUNT, laternen: '#ffcf70', alle: 8, ab: 7.4 });
  leinenSchmuck(k, built, 'K-RANDSO', { farben: BUNT }); leinenSchmuck(k, built, 'K-RANDNO', { farben: BUNT });
  leinenSchmuck(k, built, 'K-FAEHRSEIL', { farben: BUNT }); leinenSchmuck(k, built, 'K-MONDSEIL', { farben: ['#fff0cc', '#8fc8ff'], laternen: '#fff0cc', alle: 14, tief: 0.7 });
  seilbock(k, -113, 32, 1.4, 3.6, 0); seilbock(k, -15, 22, -26, 3.6, 90);
  leinenSchmuck(k, built, 'K-POST', { farben: BUNT, laternen: '#ff9a4c', alle: 9, ab: 7 });
  schleudern(k, built, ['#e8502f', '#ffd23f']);
}
