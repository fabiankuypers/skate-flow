/** src/look/weit/ubud.ts: Felsplateau über dem Wasserfall, Baumhäuser auf Urwaldriesen, Lianenseile, Riesenschaukeln. */
import { dickicht } from './dickicht';
import type { BuiltLevel } from '../../levels/types';
import { scale, wallFrame, type Kit, type P3 } from '../kit';
import { rng } from '../noise';
import { lampion, lightChain, thatchHip } from '../ortBau';
import { bambus, grasfranse, inRect, laneField, strauch, strecke, wiese } from '../ortBauBali';
import { tuft } from '../parts';
import { bananaPlant, coconut } from '../tropenFlora';
import { at } from '../tropenBau';
import { dunst } from '../wasser';
import { candi, meru } from './meru';
import { dachbild, felsgruen, felsmantel, flaeche, leinenSchmuck, schleudern, seilbock, type Rechteck } from './bau';

const RINDE = '#7d6a54';

/** Baumhaus: ein Urwaldriese trägt das Deck, Äste fächern sich darunter auf, Kronen stehen über den Ecken an der Rampenseite. */
function baumhaus(k: Kit, r: Rechteck & { readonly y0: number; readonly y: number }, grund: number, seed: number, hinten: 'w' | 'o' | 'n'): void {
  const q = rng(seed * 13), mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2, b = r.y0;
  const staemme: readonly (readonly [number, number])[] = [[mx - (r.x1 - r.x0) * 0.2, mz - (r.z1 - r.z0) * 0.18], [mx + (r.x1 - r.x0) * 0.2, mz + (r.z1 - r.z0) * 0.2]];
  for (const [i, [x, z]] of staemme.entries()) {
    k.tube('bark', [[x, grund - 1, z], [x + 0.4, grund + 2, z + 0.3], [x - 0.3, (grund + b) / 2, z - 0.4], [x, b - 1.4, z], [x, b, z]], [3, 1.9, 1.5, 1.6, 1.8], 14, RINDE);
    for (let j = 0; j < 7; j++) { const a = j * 0.9 + i, l = 2.2 + q() * 1.6; k.tube('bark', [[x + Math.cos(a) * 1.2, grund + 2.6 - q(), z + Math.sin(a) * 1.2], [x + Math.cos(a) * l * 0.8, grund + 0.7, z + Math.sin(a) * l * 0.8], [x + Math.cos(a) * l * 1.5, grund - 0.6, z + Math.sin(a) * l * 1.5]], [0.7, 0.4, 0.22], 7, RINDE); }
    for (let j = 0; j < 9; j++) { const a = (j / 9) * 6.283 + q() * 0.4, l = 6 + q() * 5; k.tube('bark', [[x, b - 5 + q() * 1.4, z], [x + Math.cos(a) * l * 0.5, b - 1.8, z + Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, b - 0.1, z + Math.sin(a) * l]], [0.6, 0.38, 0.22], 7, RINDE); }
    for (let j = 0; j < 10; j++) { const a = q() * 6.283, d = 3 + q() * 7, l = 3 + q() * 6; k.wire([x + Math.cos(a) * d, b, z + Math.sin(a) * d], [x + Math.cos(a) * d + 0.3, b - l, z + Math.sin(a) * d], 0, 0.035, '#5d6b34'); }
  }
  // Rand: Bambusbalken, Gras und Blätter unter der Kante, Lampions
  for (const c of ['north', 'south', 'east', 'west'] as const) {
    const w = c === 'north' || c === 'south' ? r.x1 - r.x0 : r.z1 - r.z0, f = wallFrame(c, r.x0, r.z0, r.x1, r.z1, b), H = r.y - b;
    k.tube('bambooPole', [f.p(-0.3, H - 0.28, 0.12), f.p(w + 0.3, H - 0.28, 0.12)], 0.13, 8, '#b98a48');
    grasfranse(k, f, 0, w, H - 0.4, 0.5, 0.9);
    for (let a = 1; a < w; a += 1.5 + q()) strauch(k, ...f.p(a, -0.3 - q() * 1.1, 0.5), 1.1 + q() * 1.2, Math.round(a * 7) + seed, 'broad');
    for (let a = 3; a < w; a += 7) lampion(k, f.p(a, -0.7, 0.5), 0.26, '#ffbf74', 0.8);
  }
  // Fachwerk: Streben von den Stämmen unter den Rand, gekreuzte Stäbe, darüber eine Palisade aus gespaltenem Bambus
  for (const c of ['north', 'south', 'east', 'west'] as const) {
    const w = c === 'north' || c === 'south' ? r.x1 - r.x0 : r.z1 - r.z0, f = wallFrame(c, r.x0, r.z0, r.x1, r.z1, b), H = r.y - b, n = Math.round(w / 3.2), s = w / n;
    for (let i = 0; i < n; i++) {
      const a = i * s;
      k.tube('bambooPole', [f.p(a, -0.1, -0.5), f.p(a + s, -2.5, -2.4)], 0.085, 6, '#7d5a32', { cap: false }); k.tube('bambooPole', [f.p(a + s, -0.1, -0.5), f.p(a, -2.5, -2.4)], 0.085, 6, '#8a6438', { cap: false });
    }
    k.tube('bambooPole', [f.p(1, -2.5, -2.4), f.p(w - 1, -2.5, -2.4)], 0.13, 7, '#6f4f2c');
    for (let a = 0.12; a < w; a += 0.24) k.tube('bambooPole', [f.p(a, 0.05, 0.03), f.p(a, H - 0.42, 0.03)], 0.11, 5, scale('#a87c42', 0.72 + 0.5 * q()), { cap: false });
    for (const y of [0.3, H - 0.62]) if (H > 1.1) k.tube('bambooPole', [f.p(0, y, 0.17), f.p(w, y, 0.17)], 0.05, 6, '#5c4328', { cap: false });
  }
  // Hütte und Kronen hinter der Rampe
  const back: P3 = hinten === 'w' ? [r.x0 - 0.4, r.y, mz] : hinten === 'o' ? [r.x1 + 0.4, r.y, mz] : [mx, r.y, r.z0 - 0.4], f = at(back[0], r.y, back[2], hinten === 'w' ? 90 : hinten === 'o' ? 270 : 0);
  thatchHip(k, f, -4, 4, -3.4, 1.6, 4.6, 3.2, 1);
  for (const a of [-3.7, 3.7]) for (const d of [-3.1, 0.4]) k.tube('bambooPole', [f.p(a, -1.5, d), f.p(a, 4.8, d)], 0.13, 7, '#cfa45c');
  // Zweites, kleineres Dach obenauf, Flechtwand mit erleuchtetem Ausschnitt, Lampions unter der Traufe
  thatchHip(k, f, -2.1, 2.1, -2, 0.2, 7.4, 2, 0.8);
  k.box('weave', f, -3.6, 3.6, 0, 3, -3.2, -3.1, '#b98f57'); for (const e of [-1, 1]) k.box('weave', f, e * 3.65 - 0.05, e * 3.65 + 0.05, 0, 1.5, -3.1, 0.3, '#a37a48');
  k.box('glow', f, -1.5, 1.5, 1, 2.3, -3.1, -3.08, scale('#ffb868', 0.7)); for (const a of [-0.5, 0.5]) k.box('teak', f, a - 0.04, a + 0.04, 1, 2.3, -3.08, -3.02, '#4d3822');
  for (const a of [-3, -1, 1, 3]) lampion(k, f.p(a, 3.6, 1.2), 0.3, '#ffc46b', 1.1);
  lightChain(k, f.p(-3.7, 4.3, 0.5), f.p(3.7, 4.3, 0.5), 0.5, { gap: 0.6, every: 5, power: 0.6, halo: 0.3 });
  for (const e of [-1, 1]) {
    const p = f.p(e * 11.5, 0, -1.8), h = 7 + q() * 2.5;
    k.tube('bark', [[p[0], grund, p[2]], [p[0], r.y, p[2]], [p[0] + q(), r.y + h, p[2] + q()]], [1.1, 0.7, 0.3], 9, RINDE);
    for (let j = 0; j < 34; j++) { const a = q() * 6.283, d = Math.sqrt(q()) * 4.6, u = q(); strauch(k, p[0] + Math.cos(a) * d, r.y + h - 1.6 + u * 3.4 - d * 0.3, p[2] + Math.sin(a) * d, 1.7 + q() * 1.3, j + seed * 40, 'broad'); }
  }
}

function plateau(k: Kit, built: BuiltLevel): void {
  const p = flaeche(built, 'U-WASSERFALL'), r = rng(818);
  felsmantel(k, p, -1, p.y, 710, { amp: 2, gruen: 3, nass: 1, mat: 'lavaStone' });
  for (const [i, id] of ['U-NASEW', 'U-NASEO'].entries()) { const f = flaeche(built, id); felsmantel(k, { ...f, z1: f.z1 + 6 }, -1, f.y, 712 + i, { amp: 1.7, gruen: 3.2, nass: 1.2, mat: 'lavaStone', vor: 0.4 }); }
  const wege = laneField([strecke(60, 146, 60, 194, 4.4), strecke(100, 146, 100, 194, 4.4), strecke(47, 184, 113, 184, 4), strecke(80, 161, 80, 196, 5.4), strecke(60, 196, 100, 196, 5), strecke(72, 178, 60, 178, 3), strecke(66, 178, 60, 184, 4)]), innen = inRect([p.x0, p.z0, p.x1, p.z1]);
  wiese(k, [p.x0, p.z0, p.x1, 198], p.y, (x, z) => Math.min(wege(x, z), innen(x, z) - 0.2), 77);
  for (const x0 of [54, 94]) wiese(k, [x0, 144, x0 + 12, 160], p.y, (x, z) => Math.min(wege(x, z), inRect([x0, 144, x0 + 12, 161])(x, z) - 0.1), 78 + x0);
  felsgruen(k, p, p.y, 5, 0.8, 9); for (const id of ['U-NASEW', 'U-NASEO']) felsgruen(k, flaeche(built, id), p.y, id.length + (id === 'U-NASEW' ? 1 : 2), 1.1, 10);
  dickicht(k, [p.x0, p.z0, p.x1, 206], p.y, (x, z) => Math.min(wege(x, z), innen(x, z)), 340, { abstand: 2.6, min: 0.9, dicht: 0.7, baum: 2.6 });
  // Quellbach auf dem Plateau, läuft flach zur Kante
  for (const x of [75.4, 82.7]) { k.quad('wasser', [[x, p.y + 0.015, 199], [x + 1.9, p.y + 0.015, 199], [x + 1.9, p.y + 0.015, 160], [x, p.y + 0.015, 160]], '#4d6a58', [0, 0], { shadow: false }); for (const e of [-0.12, 1.9]) k.quad('lavaStone', [[x + e, p.y + 0.018, 199], [x + e + 0.12, p.y + 0.018, 199], [x + e + 0.12, p.y + 0.018, 160], [x + e, p.y + 0.018, 160]], '#8c8272', [0, 0], { shadow: false }); }
  // Schienen, die im Becken stehen, haben dort einen gemauerten Sockel
  for (const f of [...k.fuss]) if (Math.abs(f[1] - p.y) < 0.1 && f[2] > 160 && f[2] < 199 && [75.4, 82.7].some((x) => f[0] > x - 0.15 && f[0] < x + 2.05)) { k.block('lavaStone', f[0], p.y - 0.1, f[2], 0.44, 0.2, 0.44, '#8c8272'); k.block('steel', f[0], p.y + 0.1, f[2], 0.17, 0.014, 0.17, '#5a5c5c'); }
  k.quad('paddy', [[77, p.y + 0.01, 160.2], [83, p.y + 0.01, 160.2], [82.8, 26.85, 154.3], [77.2, 26.85, 154.3]], [1.7, 1.7, 1.7], [0, 0], { shadow: false });
  for (let i = 0; i < 700; i++) {
    const x = p.x0 + 0.8 + r() * 66, z = p.z0 + 0.8 + r() * 42;
    if (wege(x, z) < 0.7 || z > 192) continue;
    if (r() < 0.8) tuft(k, x, p.y, z, 0.3 + r() * 0.5, i, 'grassGreen'); else strauch(k, x, p.y, z, 0.7 + r() * 0.8, i, r() < 0.5 ? 'fern' : 'broad');
  }
  for (let x = 47; x < 114; x += 7) { bambus(k, x + r() * 3, p.y, 206.5 + r() * 2, 9, 10 + r() * 3, x); coconut(k, x + 3, p.y, 208 + r() * 3, 10 + r() * 5, x * 3); bananaPlant(k, x + 1.5, p.y, 205.4, 3.4, x); }
  for (const x of [48, 112]) for (const z of [164, 174]) bambus(k, x, p.y, z, 8, 8, x + z);
  for (const [y, w, a] of [[2, 40, 0.7], [7, 30, 0.45], [16, 22, 0.25]] as const) dunst(k, 80, y, 147, w, 10, a);
}

/** Riesenschaukel: Bock aus vier langen Bambusstangen über dem Trampolin. */
function schaukel(k: Kit, x: number, z: number): void {
  const h = 15;
  for (const e of [-1, 1]) for (const d of [-1, 1]) k.tube('bambooPole', [[x + e * 4.4, 0, z + d * 3], [x + e * 3.6, h + 0.5, z]], [0.19, 0.12], 8, '#cfa45c');
  k.tube('bambooPole', [[x - 4.4, h, z], [x + 4.4, h, z]], 0.17, 8, '#b98a48');
}

export function dressUbudWeit(k: Kit, built: BuiltLevel): void {
  plateau(k, built);
  baumhaus(k, flaeche(built, 'U-BAUMN'), 4, 1, 'n');
  for (const [i, id] of ['U-BAUMW1', 'U-BAUMW2', 'U-BAUMW3'].entries()) baumhaus(k, flaeche(built, id), 4, 2 + i, 'w');
  for (const [i, id] of ['U-BAUMO1', 'U-BAUMO2', 'U-BAUMO3'].entries()) baumhaus(k, flaeche(built, id), 4, 5 + i, 'o');
  const B = (id: string, a: 'sonne' | 'teppich' | 'wellen', c: readonly [string, string, string], x0: number, z0: number, x1: number, z1: number): void => dachbild(k, flaeche(built, id), a, c, x0, z0, x1, z1);
  B('U-BAUMN', 'sonne', ['#e0b04a', '#a8543a', '#5f7a4a'], 64, -51, 96, -29); B('U-BAUMW1', 'wellen', ['#5f7a4a', '#d8c69a', '#a8543a'], -31, 95, -10, 122); B('U-BAUMW2', 'teppich', ['#8a3f34', '#d8b45c', '#4f6f5a'], -30, 54, -11, 79); B('U-BAUMW3', 'sonne', ['#a8543a', '#e0b04a', '#d8c69a'], -31, 9, -10, 36);
  B('U-BAUMO1', 'teppich', ['#4f6f5a', '#d8c69a', '#a8543a'], 171, 95, 190, 122); B('U-BAUMO2', 'sonne', ['#e0b04a', '#5f7a4a', '#a8543a'], 170, 55, 191, 80); B('U-BAUMO3', 'wellen', ['#a8543a', '#d8b45c', '#5f7a4a'], 170, 13, 191, 40);
  schaukel(k, 66, 93); schaukel(k, 70.5, 16.5);
  // Tempeltürme ragen aus dem Wald, im Süden steht das gespaltene Tor genau in der Talachse
  meru(k, 37, 11, 156, 9, 4.6); meru(k, 24, 9, 160, 5, 3.4); meru(k, 125, 11, 157, 7, 4.4); meru(k, 13, 6, -31, 11, 5); meru(k, 29, 5, -28, 5, 3.4); meru(k, -34, 8, 34, 7, 4.2); meru(k, 194, 8, 70, 7, 4.2);
  candi(k, 80, 1.5, -10, 1.25);
  const F = ['#e0b04a', '#f2ead8', '#5f8f4a', '#c9502f'];
  for (const id of ['U-TALSEIL', 'U-SEILW', 'U-SEILO', 'U-KRONEW', 'U-KRONEO']) leinenSchmuck(k, built, id, { farben: F, laternen: '#ffcf80', alle: 16 });
  seilbock(k, 80, 27.5, 162, 3.8, 0); seilbock(k, 49, 27.5, 184, 3.8, 90); seilbock(k, 111, 27.5, 184, 3.8, 90); seilbock(k, 80, 18, -27.4, 3.8, 0);
  leinenSchmuck(k, built, 'U-SCHLEUSE', { farben: ['#5f7a4a', '#e0b04a', '#f2ead8'], ab: 10 });
  schleudern(k, built, ['#e0b04a', '#f2ead8']);
}
