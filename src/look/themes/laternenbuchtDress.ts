/**
 * src/look/themes/laternenbuchtDress.ts: was in der Laternenbucht unten steht. Westen = Kai und Altstadt, Mitte = Kanal mit der gedeckten
 * Holzbrücke, Osten = Lotusteich im Bogen des Drachen, Reisstufen, Nudelsuppe und Kegelhut, Süden = Bahngleise zwischen den Häusern.
 * FREI folgt den Runden aus tests/flow/routes/laternenbucht.ts; Festes hält Abstand dazu.
 */
import type { BuiltLevel, RailDef } from '../../levels/types';
import { BRUECKE, DACHLINIE, HAEUSER, KANAL, kanalX, STUFE1, STUFE2, TEELINIE, TRAUFE, V_KURVEN } from '../../levels/laternenbucht';
import { scale, wallFrame, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { ball, foodCart, nightStall, pennants, rampWear, ropeCoil, scooter, stains, type Quarter } from '../ortBau';
import { bambus, carpet, ente, inRect, korb, laneField, strauch, strecke, streu, terrasse, topf, wegleuchten, wob, type Field, type Lane } from '../ortBauBali';
import { tuch } from '../ortBauThanu';
import {
  altstadtfront, bonsai, drachenleib, GELB, GOLD, HOLZ, JADE, kegelhut, korbboot, lacksaeule, laternenboot, laternenleine, lotus, ROT, SEIDE, seidenlaterne, steinlaterne, tempeltor, ZIEGEL, ziegeldach,
} from '../ortBauViet';
import { tuft } from '../parts';
import { leadTo } from '../rails';
import type { CutRect } from '../theme';
import { at, stool, table } from '../tropenBau';
import { bananaPlant, bougainvillea, coconut, frangipani } from '../tropenFlora';
import { dunst, meer } from '../wasser';
import { dickicht } from '../weit/dickicht';

export const LATERNEN_CUTS: readonly CutRect[] = [];
export const MEER_Y = -0.92;
const TAU = Math.PI * 2;

// --- Fahrlinien ------------------------------------------------------------------------------------------------------------------------------
const spur = (r: RailDef, half = 3): Lane => ({ pts: r.points.map((p) => [p.x, p.z] as const), half });
const V = V_KURVEN;
/** Die drei Runden samt Sprüngen und Schwüngen, dazu Anläufe vor Rampen und Schleudern. */
const FREI: readonly Lane[] = [
  ...[V.kai, V.ufer, V.uferbogen, V.markt, V.nordkehre, V.platzbogen, V.gasse, V.torbogen, V.nord, V.drache, V.suppe].map((r) => spur(r)),
  strecke(52, 49, 52, 76, 3.4), strecke(14, 92, 14, 50, 3.2), strecke(44, 58, 44, 92, 5), strecke(46, 40, 46, 60, 3.4), strecke(46, 90, 60, 90, 3.6), strecke(29, 34.2, 36, 34.2, 3.2), strecke(46, 26, 46, 42, 3.2), strecke(56, 18, 66, 18, 3.4),
  strecke(92, 18, 120, 18, 4.4), { pts: [[118, 18], [125, 19.6], [128, 27], [128, 64]], half: 4.4 }, strecke(84, 90, 96, 90, 3.6), strecke(54, 66, 92, 66, 6.6), strecke(50, 9, 146, 9, 3.6), strecke(50, 122.6, 146, 122.6, 3.6),
  strecke(140, 18, 140, 48, 4.4), strecke(145, 52, 145, 83, 4), strecke(116, 90, 146, 90, 5), strecke(124, 106, 124, 106.1, 11.4), strecke(102, 113, 102, 113.1, 4.6), strecke(100, 113, 90, 104, 3.4), strecke(30, 58, 30, 72, 5), strecke(20, 65, 44, 65, 4),
  strecke(98.4, 14, 98.4, 26, 3), strecke(95, 50, 95, 64, 3), strecke(8, 26, 12, 48, 3), strecke(8, 98, 8, 122, 3), strecke(4, 72, 8, 92, 3), strecke(112, 36, 112, 84, 3),
];
const F: Field = laneField(FREI);
/** Abstand zum Kanalufer, zu Häusern, Stufen, Suppe. Negativ = darin. */
const kanal: Field = (x, z) => (z < KANAL.z0 - 6 || z > KANAL.z1 + 6 ? 9 : Math.abs(x - kanalX(Math.min(KANAL.z1, Math.max(KANAL.z0, z)))) - KANAL.breite / 2 - 0.35);
const klotz = (r: readonly [number, number, number, number]): Field => { const i = inRect(r); return (x, z) => -i(x, z); };
const BAU: readonly Field[] = [...HAEUSER.map((h) => klotz([h.x0, h.z0, h.x1, h.z1])), klotz([55, 60, 90, 72]), klotz([112, 31, 149, 93]), klotz([136, 24, 144, 31]), klotz([148.6, 46, 156, 88])];
const bau: Field = (x, z) => Math.min(...BAU.map((f) => f(x, z)));
export const TEICH = { x: 97.6, z: 79.4, r: 5.6 } as const;
const teich: Field = (x, z) => TEICH.r - Math.hypot(x - TEICH.x, (z - TEICH.z) * 1.12) + 0.5 * Math.sin(Math.atan2(z - TEICH.z, x - TEICH.x) * 3 + 1);
const Q = (facing: Quarter['facing'], foot: number, y = 0): Quarter => ({ facing, foot, r: 3, y });

// --- Boden ----------------------------------------------------------------------------------------------------------------------------------------

/** Die Altstadt ist gepflastert, östlich des Kanals wachsen Gärten zwischen den Fahrwegen. */
const stadt: Field = (x, z) => kanalX(Math.min(106, Math.max(28, z))) - KANAL.breite / 2 - 0.4 - x + 0.03 * (Math.max(0, 28 - z) ** 2 + Math.max(0, z - 106) ** 2);
const garten: Field = (x, z) => Math.min(F(x, z) - 0.4, x - kanalX(Math.min(106, Math.max(28, z))) - KANAL.breite / 2 - 0.9, bau(x, z) - 0.25, kanal(x, z), -teich(x, z) - 0.9, 155.6 - x, z - 7.3, 124.7 - z) + wob(x, z, 0.3);

function boden(k: Kit): void {
  carpet(k, 'cobble', [0, 0, 82, 132], 0.006, (x, z) => Math.min(stadt(x, z), bau(x, z), z < 7 || z > 125 ? 43.6 - x : 9), { res: 1.5, tint: '#ecd6a8' });
  // Der Laternenplatz: zwei helle Steinringe und eine Rosette im Pflaster, dazu ein Streifen entlang des Kais
  const ring = (cx: number, cz: number, r: number, b: number): Field => (x, z) => Math.min(b - Math.abs(Math.hypot(x - cx, z - cz) - r), bau(x, z) - 0.3, stadt(x, z) - 0.4);
  for (const [r, b, c] of [[8.6, 0.3, '#e6d3a6'], [6.4, 1.1, '#d9785c'], [4.2, 0.3, '#e6d3a6'], [0, 1.6, '#d9a441']] as const) carpet(k, 'cobble', [38, 56, 58, 76], 0.012, ring(47.6, 66, r, b), { res: 0.55, tint: c, saum: false });
  for (let i = 0; i < 12; i++) { const w = (i / 12) * TAU, P = (r: number, d: number): P3 => [47.6 + Math.cos(w + d) * r, 0.014, 66 + Math.sin(w + d) * r]; k.poly('cobble', [P(1.8, 0), P(2.9, -0.17), P(3.9, 0), P(2.9, 0.17)], [[0, 0], [1, 0], [1, 1], [0, 1]], i % 2 ? '#b8604a' : '#d9b46a', { normal: [0, 1, 0], shadow: false }); }
  // Helle Steinbänder folgen dem Schwung des Kanals quer durch die Altstadt und fassen das Pflaster an beiden Enden ein
  for (const [d, b, von, bis] of [[0.3, 0.3, 7, 27], [0.3, 0.3, 107, 125], [8, 0.5, 7, 125], [19.6, 0.5, 7, 125], [37, 0.5, 7, 125]] as const) {
    const X = (z: number): number => stadt(0, z) - d, n = Math.round((bis - von) / 2.2), h = (bis - von) / n;
    for (let i = 0; i < n; i++) { const z = von + i * h, z1 = z + h, a = X(z), c = X(z1); if (Math.min(bau(a, z), bau(c, z1)) < 0.4 || Math.hypot(a - 47.6, z + h / 2 - 66) < 10.2 || Math.min(a, c) < 2) continue; k.quad(d < 1 ? 'granit' : 'cobble', [[c - b, 0.013, z1], [c + b, 0.013, z1], [a + b, 0.013, z], [a - b, 0.013, z]], scale(d < 1 ? '#e2cf9f' : '#b86a4c', 0.9 + 0.14 * Math.sin(i * 2.3 + d)), [0, z], { shadow: false }); }
  }
  carpet(k, 'teakDeck', [0, 0, 4, 132], 0.012, (x) => 1.5 - x, { res: 1.5, tint: '#d9b48a', saum: false });
  carpet(k, 'dirt', [66, 7, 156, 125], 0.009, (x, z) => garten(x, z) + 0.6, { res: 1.2, tint: '#a98f6a' });
  const q = rng(8);
  carpet(k, 'grass', [66, 7, 156, 125], 0.024, garten, { res: 1.2, edge: (a, b) => { if (q() < 0.5) tuft(k, (a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2, 0.2 + q() * 0.2, Math.floor(q() * 900), 'grassGreen'); } });
  streu(k, [76, 8, 155, 124], 0, (x, z) => Math.min(garten(x, z), Math.hypot(x - 100, z - 71.6) - 0.9), 170, 7, { min: 0.9, tall: 0.18, s: 0.8, flowers: 0.22 });
  dickicht(k, [76, 8, 155, 124], 0, (x, z) => Math.min(garten(x, z), Math.hypot(x - 100, z - 71.6) + 0.2), 334, { abstand: 2.6, min: 2, dicht: 0.6, baum: 4.4 });
  for (let i = 0, t = 0; i < 46 && t < 1500; t++) { const x = 76 + q() * 78, z = 9 + q() * 114; if (garten(x, z) < 2.4 || Math.hypot(x - 100.3, z - 71.6) < 2) continue; i++; strauch(k, x, -0.1, z, 1 + q(), i, q() < 0.2 ? 'bougain' : q() < 0.4 ? 'fern' : 'broad'); }
  stains(k, 4, 10, 56, 122, 0.014, 12, 21, ['damp', 'skid']);
  wegleuchten(k, [78, 10, 150, 122], 0, garten, { abstand: 13, kraft: 1 });
}

// --- Kanal ----------------------------------------------------------------------------------------------------------------------------------------

function kanalbau(k: Kit): void {
  const n = 48, Z = (i: number): number => { const t = i / n; return KANAL.z0 + 2 + (KANAL.z1 - KANAL.z0 - 4) * (t + 0.09 * Math.sin(TAU * t) * -1); }, rund = (z: number): number => { const q = Math.min(1, Math.min(z - KANAL.z0 - 2, KANAL.z1 - 2 - z) / 5); return Math.sqrt(Math.max(0, 1 - (1 - q) ** 2)); }, y = -KANAL.tief + 0.13, r = rng(31);
  tuch(k, 'wasser', 2, n, (i, j) => { const z = Z(j); return [kanalX(z) + (i - 1) * 1.62 * rund(z), y, z]; }, () => [0, 1, 0], '#5f7f62', { uv: 0.4, shadow: false });
  // Ufermauer: helle Kante, Moos und Farne in den Fugen, kleine Steintreppen und Anleger auf der Stadtseite
  for (const e of [-1, 1]) for (let j = 0; j < 78; j++) {
    const z = KANAL.z0 + j, z1 = z + 1.02, a = kanalX(z) + e * 3.06, b = kanalX(z1) + e * 3.06, t = 0.8 + r() * 0.3;
    if (z > 58.6 && z < 73) continue;
    k.quad('limestone', e > 0 ? [[b, 0.016, z1], [b + 0.6, 0.016, z1], [a + 0.6, 0.016, z], [a, 0.016, z]] : [[b - 0.6, 0.016, z1], [b, 0.016, z1], [a, 0.016, z], [a - 0.6, 0.016, z]], scale('#b8ab8e', t), [0, z], { shadow: false });
  }
  for (const [z, i] of [[34, 1], [42.5, 2], [51, 3], [100, 4]] as const) for (const e of [-1, 1]) if (r() < 0.8) { const x = kanalX(z) + e * 4.5; topf(k, x, 0, z, 0.26, i, i % 2 ? 'bluete' : 'farn'); }
  // Boote mit Laternen, festgemacht am Rand außerhalb der Fahrbahn
  for (const [z, e, i] of [[31.4, 1, 2], [103.2, -1, 5]] as const) {
    // Zum Ausbessern an Land: auf zwei Holzböcken, mit einem Tau am Ufer fest
    const f = at(kanalX(z) + e * 5.6, 0.42, z, 12 * e); laternenboot(k, f, 4.2, i, 1.2);
    for (const t of [-1.1, 1.1]) for (const s of [-1, 1]) k.tube('teak', [f.p(s * 0.62, -0.42, t), f.p(-s * 0.16, 0.02, t)], 0.055, 5, '#8a5a38');
    k.tube('cloth', [f.p(0, 0.2, 2.05), f.p(-e * 0.9, -0.36, 2.1), f.p(-e * 2, -0.38, 1.7)], 0.028, 4, '#cdb27a', { shadow: false });
  }
}

/** Die alte Holzbrücke mit Ziegeldach: rote Säulen, Laternen im Gebälk, Dach hoch über den Fahrern. */
function bruecke(k: Kit): void {
  const H = 6.5, y = BRUECKE;
  for (let x = 62.4; x <= 81.7; x += 4.8) for (const z of [60.35, 71.65]) {
    lacksaeule(k, x, y - 0.05, z, H - y, 0.17);
    for (const e of [-1, 1]) if ((e < 0 && x > 63) || (e > 0 && x < 81)) k.tube('teak', [[x, H - 1.1, z], [x + e * 0.9, H - 0.12, z]], 0.07, 6, HOLZ);
    k.tube('teak', [[x, H - 1.2, z], [x, H - 0.12, z + (z < 66 ? 1.3 : -1.3)]], 0.07, 6, HOLZ);
  }
  // Unter der Brücke hängen kleine Laternen an beiden Kanalwänden: Die Durchfahrt ist sonst auch am Tag ein schwarzes Loch
  for (const z of [61.6, 66, 70.4]) { const x = kanalX(z); for (const s of [-1, 1]) seidenlaterne(k, [x + s * 3.05, y - 0.37, z], 0.05, 0.15, s < 0 ? '#ffb45e' : '#ff8a5a', 'rund', 0, { fern: true }); k.lamp([x, 0.35, z], '#ffbe80', k.nacht ? 60 : 95, 9); }
  for (const z of [60.35, 71.65]) {
    k.box('teak', at(72, 0, z, 0), -10, 10, H - 0.16, H + 0.14, -0.13, 0.13, HOLZ, ''); k.box('lack', at(72, 0, z, 0), -9.9, 9.9, H - 0.42, H - 0.3, -0.05, 0.05, ROT, '');
    // Geländer aus gedrechselten Stäben zwischen den Säulen
    for (let x = 62.9; x < 81.4; x += 0.4) k.tube('teak', [[x, y, z], [x, y + 0.72, z]], 0.028, 5, '#7a4a30', { shadow: false });
    k.box('teak', at(72, 0, z, 0), -9.6, 9.6, y + 0.7, y + 0.8, -0.07, 0.07, '#8a5a38', '');
  }
  for (let x = 62.4; x <= 81.7; x += 4.8) k.box('teak', at(x, 0, 66, 90), -5.7, 5.7, H - 0.16, H + 0.1, -0.11, 0.11, HOLZ, '');
  ziegeldach(k, at(72, 0, 66, 0), 19.6, 11.6, H + 0.1, 2.5, { over: 1.5, lift: 0.9, drachen: true });
  for (let i = 0; i < 4; i++) for (const z of [62.6, 66, 69.4]) seidenlaterne(k, [64.8 + i * 4.8, H - 0.14, z], 0.12, z === 66 ? 0.42 : 0.3, SEIDE[(i * 3 + Math.round(z)) % 8]!, z === 66 ? 'zwiebel' : 'rund', 2.2);
  // Laternen außen unter der Traufe spiegeln sich im Kanal
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) seidenlaterne(k, [63.6 + i * 2.1, H - 0.05, 66 + e * 6.9], 0.08 + (i % 3) * 0.12, 0.22, SEIDE[(i + (e > 0 ? 3 : 0)) % 8]!, (['rund', 'raute', 'teller', 'zwiebel'] as const)[i % 4]!, i % 2 ? 1.4 : 0);
  // Rampen: Bohlen mit Trittleisten am Rand
  for (const [x0, x1] of [[55.3, 61.8], [82.2, 89.6]] as const) for (const z of [60.12, 71.88]) k.tube('teak', [[x0, x0 < 60 ? 0.12 : BRUECKE + 0.1, z], [x1, x0 < 60 ? BRUECKE + 0.1 : 0.12, z]], 0.09, 7, '#8a5a38');
}

// --- Altstadt -------------------------------------------------------------------------------------------------------------------------------------

const S5 = ['west', 'south', 'north', 'east'] as const;
const PUTZ: readonly Tint[] = [GELB, '#d8795c', '#ecd9a8', '#6fa598', '#e8bd62', '#c98a3c', '#7f9fb4'];
/** Jedes Haus verkauft etwas anderes, damit man es im Vorbeifahren wiedererkennt: Stoffe, Laternen, Hüte, Körbe. */
function blickfang(k: Kit, f: ReturnType<typeof wallFrame>, l: number, i: number, tee: boolean): void {
  if (tee) return;
  if (i === 0) for (let n = 0; n < 6; n++) { const a = l * 0.12 + n * l * 0.15, C = (['#2f4f8a', '#f2ead6', '#c9402f', '#2f7f74', '#e8b23a', '#7a3f7f'] as const)[n]!; k.quad('cloth', [f.p(a, 2.3, 0.72), f.p(a + 0.95, 2.3, 0.72), f.p(a + 0.95, TRAUFE - 0.2, 0.62), f.p(a, TRAUFE - 0.2, 0.62)], C, [0, 0], { shadow: false }); k.tube('bambooPole', [f.p(a - 0.12, TRAUFE - 0.2, 0.62), f.p(a + 1.07, TRAUFE - 0.2, 0.62)], 0.03, 4, '#cfae6e', { shadow: false }); }
  if (i === 1) for (let n = 0; n < 7; n++) seidenlaterne(k, f.p(l * 0.1 + n * l * 0.13, TRAUFE - 0.15, 0.75), 0.08 + (n % 2) * 0.3, 0.5, SEIDE[(n * 3) % 8]!, (['rund', 'zwiebel', 'raute'] as const)[n % 3]!, n % 2 ? 1.6 : 0);
  if (i === 2) for (let n = 0; n < 9; n++) { const p = f.p(l * 0.08 + n * l * 0.105, 3.75 - (n % 2) * 0.45, 0.16), R = 0.42, m = f.n; k.poly('bambooPole', Array.from({ length: 12 }, (_, q): P3 => { const w = (q / 12) * TAU; return [p[0] + f.u[0] * Math.cos(w) * R, p[1] + Math.sin(w) * R, p[2] + f.u[2] * Math.cos(w) * R]; }), Array.from({ length: 12 }, (_, q): [number, number] => [Math.cos((q / 12) * TAU), Math.sin((q / 12) * TAU)]), n % 3 ? '#e2cc96' : '#cfa85c', { normal: [m[0], 0.2, m[2]], shadow: false }); k.tube('bambooPole', [p, [p[0] + m[0] * 0.26, p[1], p[2] + m[2] * 0.26]], [R * 0.72, 0.02], 10, '#d8bb7c', { shadow: false }); }
  if (i === 3) for (let n = 0; n < 5; n++) { const p = f.p(l * 0.14 + n * l * 0.18, 0, 0.42); if (F(p[0], p[2]) > 0.3) for (let q = 0; q < 1 + (n % 2); q++) korb(k, p[0], q * 0.42, p[2], 0.36 - q * 0.05, 0.42, q % 2 ? '#b98a4c' : '#d8b06a', n * 3 + q); }
}
function haeuser(k: Kit): void {
  HAEUSER.forEach((h, i) => {
    const tee = h.id === 'V-TEEHAUS', m = (h.x0 + h.x1) / 2, w = h.x1 - h.x0, d = h.z1 - h.z0;
    for (const [j, c] of S5.entries()) {
      const f = wallFrame(c, h.x0, h.z0, h.x1, h.z1, 0), l = c === 'west' || c === 'east' ? d : w;
      // Jede Front besteht aus drei schmalen Läden in eigenen Farben, wie in einer gewachsenen Altstadt
      const laeden = tee ? [l] : i % 2 === j % 2 ? [l * 0.4, l * 0.27, l * 0.33] : [l * 0.3, l * 0.42, l * 0.28]; let ab = 0;
      for (const [n, b] of laeden.entries()) { altstadtfront(k, f.at(ab, 0, 0), b, TRAUFE - 0.02, i * 12 + j * 3 + n + 1, { flach: true, laternen: c === 'east' || c === 'west' ? 2 : 1, wand: tee ? '#b8503c' : PUTZ[(i * 2 + j + n * 2) % PUTZ.length]! }); if (n) k.box('putz', f, ab - 0.09, ab + 0.09, 0, TRAUFE - 0.05, 0.02, 0.13, '#cdb687', 'b'); ab += b; }
      if (c === 'east' || c === 'west') blickfang(k, f, l, i, tee);
      // Giebel: gelber Putz bis unter den First, rundes Fenster
      if (c === 'south' || c === 'north') {
        k.poly('putz', [f.p(0, TRAUFE - 0.03, 0.03), f.p(w, TRAUFE - 0.03, 0.03), f.p(w / 2, 6.76, 0.03)], [[0, 0], [w, 0], [w / 2, 2.2]], tee ? '#b8503c' : PUTZ[(i * 2 + 1) % PUTZ.length]!);
        const g = f.p(w / 2, 5.5, 0.05); k.tube('lack', [g, [g[0], g[1], g[2] + f.n[2] * 0.05]], 0.5, 18, tee ? GOLD : ROT); k.tube('glow', [[g[0], g[1], g[2] + f.n[2] * 0.05], [g[0], g[1], g[2] + f.n[2] * 0.08]], 0.4, 18, scale('#ffb85c', 0.75), { shadow: false });
        for (const e of [-1, 1]) k.tube('teak', [f.p(w / 2 + e * (w / 2 + 0.3), TRAUFE - 0.14, 0.24), f.p(w / 2, 6.72, 0.24)], 0.09, 6, HOLZ);
      } else {
        // Dachüberstand mit runden Ziegelköpfen
        k.quad('roofTile', [f.p(-0.2, TRAUFE - 0.12, 0.62), f.p(l + 0.2, TRAUFE - 0.12, 0.62), f.p(l + 0.2, TRAUFE + 0.03, 0), f.p(-0.2, TRAUFE + 0.03, 0)], ZIEGEL, [0, 0]);
        k.quad('teak', [f.p(-0.2, TRAUFE - 0.06, 0), f.p(l + 0.2, TRAUFE - 0.06, 0), f.p(l + 0.2, TRAUFE - 0.18, 0.6), f.p(-0.2, TRAUFE - 0.18, 0.6)], '#7a4a30', [0, 0], { shadow: false });
        for (let a = 0; a <= l; a += 0.4) k.tube('roofTile', [f.p(a, TRAUFE - 0.02, 0.16), f.p(a, TRAUFE - 0.1, 0.66)], 0.055, 5, scale(ZIEGEL, 0.86), { shadow: false });
      }
    }
    // Rundziegel in Reihen auf beiden Dachflächen, flach genug zum Rollen
    for (const e of [-1, 1]) for (let z = h.z0 + 0.4; z < h.z1; z += 1.0) k.tube('roofTile', [[m + e * 0.3, 6.78, z], [m + e * (w / 2), TRAUFE + 0.02, z]], 0.045, 4, scale(ZIEGEL, 0.8 + 0.12 * Math.sin(z * 5)), { shadow: false, cap: false });
    // Bougainvillea klettert an einer Ecke, Töpfe stehen vor der Wand
    for (const [c, a, b] of [['east', 0.3, 2.6], ['west', d - 3, d - 0.4]] as const) { const f = wallFrame(c, h.x0, h.z0, h.x1, h.z1, 0); bougainvillea(k, f.p(a, 2.4, 0.3), f.p(b, 2.4, 0.3), 1.8, i * 7 + a); }
    const q = rng(i * 17 + 3);
    for (const c of S5) { const f = wallFrame(c, h.x0, h.z0, h.x1, h.z1, 0), l = c === 'west' || c === 'east' ? d : w; for (let a = 0.7; a < l; a += 4.1) { const p = f.p(a, 0, 0.5); if (F(p[0], p[2]) > 0.2) topf(k, p[0], 0, p[2], 0.2 + q() * 0.12, Math.round(a * 5) + i, (['farn', 'busch', 'bluete'] as const)[Math.floor(q() * 3)]!); } }
  });
}

/** Masten für die Laternenleinen, alle neben den Fahrwegen. */
const MAST: Readonly<Record<string, readonly [number, number]>> = { n1: [57.6, 24], n2: [57.4, 33], n3: [58, 43], n4: [58.2, 53], s1: [59.4, 79], s2: [57, 97], s3: [55, 108], w1: [3.4, 30], w2: [3.2, 46], w3: [2.6, 62], w4: [2.6, 96], w5: [2.8, 112], p1: [38.6, 62], m1: [41, 112], o1: [87, 26], o2: [88, 52] };
const HM = 6.5;
function laternen(k: Kit): void {
  for (const [x, z] of Object.values(MAST)) { k.tube('teak', [[x, -0.1, z], [x, HM, z]], [0.1, 0.07], 8, HOLZ); ball(k, [x, HM + 0.08, z], 0.12, GOLD, 'lack', 6); k.block('limestone', x, 0, z, 0.42, 0.3, 0.42, '#a69b84', 0); }
  const M = (n: string): P3 => { const m = MAST[n]!; return [m[0], HM - 0.05, m[1]]; }, H = (x: number, z: number): P3 => [x, 5.9, z];
  const L: readonly (readonly [P3, P3, number])[] = [
    // Straße am Kanal: im Zickzack zwischen Häusern und Masten
    [H(38, 7), M('n1'), 0.7], [H(38, 25), M('n1'), 0.6], [H(38, 25), M('n2'), 0.6], [H(38, 39), M('n2'), 0.6], [H(38, 39), M('n3'), 0.6], [H(38, 53), M('n3'), 0.6], [H(38, 53), M('n4'), 0.6],
    // Laternenplatz: ein Stern über der Mitte
    [M('n4'), M('p1'), 0.7], [H(38, 77), M('p1'), 0.3], [H(38, 77), M('s1'), 0.7], [M('p1'), M('s1'), 0.8], [M('p1'), [61, 6.5, 60.4], 0.7], [M('p1'), [61, 6.5, 71.6], 0.7],
    [H(38, 91), M('s1'), 0.7], [H(38, 91), M('s2'), 0.6], [M('m1'), M('s2'), 0.6], [M('m1'), M('s3'), 0.5], [H(38, 113), M('s3'), 0.6],
    // Kai: Leinen von den Hausecken zu den Masten am Wasser
    [H(22, 25), M('w1'), 0.7], [H(22, 39), M('w1'), 0.7], [H(22, 39), M('w2'), 0.7], [H(22, 53), M('w2'), 0.7], [H(22, 53), M('w3'), 0.7], [H(22, 77), M('w3'), 0.8], [H(22, 91), M('w4'), 0.7], [H(22, 113), M('w4'), 0.7], [H(22, 113), M('w5'), 0.6],
    // Teehaus
    [H(90, 31), M('o1'), 0.3], [H(90, 47), M('o2'), 0.3],
  ];
  L.forEach(([a, b, s], i) => laternenleine(k, a, b, s, i + 1, { alle: 1.95, r: 0.34, kraft: 1.6 }));
}

/** Goldene Drachenschuppen im Boden zeigen den Weg: vom Fuß der Treppe zurück zum goldenen Drachen und vom Drachengeländer zum Kanalsprung. */
function schuppenspur(k: Kit): void {
  const W: readonly (readonly (readonly [number, number])[])[] = [[[80, 7.4], [82.4, 10.4], [86, 13], [90.4, 15.6], [95, 17.6], [98, 18.1]], [[91, 90], [87, 90.4], [83, 90.6], [76, 90.4]], [[72, 90], [66, 90], [60, 90.4], [56.4, 91.2], [53.8, 92.4]]];
  for (const w of W) for (let i = 0; i + 1 < w.length; i++) {
    const [ax, az] = w[i]!, [bx, bz] = w[i + 1]!, l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.7)), d = [(bx - ax) / l, (bz - az) / l] as const;
    for (let j = 0; j < n; j++) for (const [s, c, h] of [[1, '#a3342a', 0.028], [0.74, '#ffcf5a', 0.031]] as const) {
      const t = (j + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, P = (v: number, q: number): P3 => [x + (d[0] * v - d[1] * q) * s, h, z + (d[1] * v + d[0] * q) * s];
      if (Math.min(kanal(x, z), Math.abs(x - 51.9) - 0.3) < 0.8) continue;
      k.poly('lack', [P(0.62, 0), P(0.1, -0.52), P(-0.5, -0.46), P(-0.24, 0), P(-0.5, 0.46), P(0.1, 0.52)], [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0], [1, 1]], c, { normal: [0, 1, 0], shadow: false });
    }
  }
}

/** Grüne Inseln im Pflaster: dort, wo zwischen Fahrlinien, Häusern und Kanal am meisten Platz ist. Steinrand, Farn, Blüten und eine Baumkrone. */
function pflanzinseln(k: Kit): void {
  const frei: Field = (x, z) => Math.min(F(x, z) - 0.3, bau(x, z) - 1.3, kanal(x, z) - 1.2, Math.hypot(x - 47.6, z - 66) - 9.4, Math.hypot(x - 30, z - 65) - 5, x - 1.9, z - 9.5, 122.5 - z, stadt(x, z)), O: [number, number, number][] = [], q = rng(44);
  for (let i = 0; i < 11; i++) {
    let b: [number, number, number] = [0, 0, 0];
    for (let x = 2; x < 64; x += 0.8) for (let z = 10; z < 122; z += 0.8) { const d = Math.min(2.7, frei(x, z), ...O.map((o) => (Math.hypot(o[0] - x, o[1] - z) - 11) * 0.6)); if (d > b[2] + 0.01) b = [x, z, d]; }
    if (b[2] < 0.75) break; O.push(b);
  }
  O.forEach(([x, z, r], i) => {
    const R = (w: number): number => r * (0.93 + 0.07 * Math.sin(w * 3 + i * 2)), n = 22, V = (j: number, s: number, y: number): P3 => { const w = (j / n) * TAU; return [x + Math.cos(w) * R(w) * s, y, z + Math.sin(w) * R(w) * s]; };
    k.poly('grass', Array.from({ length: n }, (_, j) => V(n - j, 0.92, 0.1)), Array.from({ length: n }, (_, j): [number, number] => { const v = V(n - j, 0.92, 0); return [v[0], v[2]]; }), '#cfd6a4', { normal: [0, 1, 0], shadow: false });
    k.tube('limestone', Array.from({ length: n + 1 }, (_, j) => V(j, 0.97, 0.06)), 0.13, 5, '#b0a488', { cap: false, shadow: false });
    if (r > 1.1) frangipani(k, x, 0.05, z, 4.2 + q() * 1.1, i * 5 + 2);
    for (let j = 0; j < Math.round(3 + r * 2.4); j++) { const w = j * 2.4 + i, d = r * (0.42 + 0.34 * q()); strauch(k, x + Math.cos(w) * d, 0.04, z + Math.sin(w) * d, 0.55 + q() * 0.5, i * 9 + j, (['bougain', 'fern', 'broad', 'fern'] as const)[j % 4]!, 1); }
    for (let j = 0; j < 12; j++) { const w = q() * TAU, d = r * 0.84 * Math.sqrt(q()); tuft(k, x + Math.cos(w) * d, 0.08, z + Math.sin(w) * d, 0.2 + q() * 0.2, i * 31 + j, 'grassGreen'); }
  });
}

/** Garküchen, Hocker, Roller, Körbe: alles dicht an den Hauswänden. */
function strasse(k: Kit): void {
  const q = rng(77), ok = (x: number, z: number, r: number): boolean => F(x, z) > r - 0.2 && bau(x, z) > r * 0.6;
  for (const [x, z, y, i, g] of [[30, 56.2, 180, 1, 'suppe'], [30, 74, 0, 2, 'lampen'], [33.6, 28.2, 180, 3, 'obst'], [26, 94.2, 180, 4, 'grill'], [27, 110, 0, 5, 'obst']] as const) if (ok(x, z, 1)) nightStall(k, at(x, 0, z, y), { w: 2.8, d: 1.7, seed: i, tarp: [i % 2 ? ROT : '#2f6f6a', '#f0dfb8'], goods: g });
  for (const [x, z, y, c] of [[20.4, 43, 95, '#b5452f'], [20.3, 44.4, 88, '#3f7f7a'], [20.4, 83, 92, '#d9a441'], [39.6, 83, 268, '#4a6a8a'], [39.7, 84.5, 275, '#c9707a'], [39.6, 17, 266, '#6a8a4a']] as const) if (ok(x, z, 0.5)) scooter(k, x, 0, z, y, c);
  for (const [x, z] of [[33, 57], [27.6, 57.4], [27, 73], [33.6, 73], [24, 28], [36, 94.4], [41.4, 47]] as const) if (ok(x, z, 0.9)) { table(k, x, 0, z, q() * 90, Math.round(x)); for (let i = 0; i < 4; i++) { const a = i * 1.57 + q(); stool(k, x + Math.cos(a) * 0.8, 0, z + Math.sin(a) * 0.8, ['#c9402f', '#2f6ea0', '#d9a441'][i % 3]!, q() * 90); } }
  if (ok(41.6, 109, 1.1)) foodCart(k, at(41.6, 0, 109, 200), '#c9402f', 3, ['#e3b04c', '#f2e6cc']);
  for (let i = 0, t = 0; i < 16 && t < 900; t++) { const h = HAEUSER[Math.floor(q() * 4)]!, c = S5[Math.floor(q() * 4)]!, f = wallFrame(c, h.x0, h.z0, h.x1, h.z1, 0), p = f.p(q() * (c === 'west' || c === 'east' ? h.z1 - h.z0 : 16), 0, 0.62 + q() * 0.4); if (!ok(p[0], p[2], 0.5)) continue; i++; korb(k, p[0], 0, p[2], 0.24 + q() * 0.14, 0.24 + q() * 0.2, '#d2ad6a', i); }
  // Kai: Poller, Taue, Korbboote zum Trocknen, Netze
  for (let z = 6; z < 130; z += 9.4) { k.tube('guss', [[-15.2, 0, z], [-15.2, 0.4, z], [-15.2, 0.5, z]], [0.17, 0.13, 0.22], 10, '#4a4640'); if (q() < 0.6) ropeCoil(k, -13.9, 0, z + 1.4, 0.36); }
  for (const [x, z, r] of [[-12.4, 18, 1.1], [-10, 20.2, 0.95], [-12.6, 41, 1.05], [-12, 108, 1.1], [-9.8, 110.4, 0.95], [-12.4, 121, 1]] as const) korbboot(k, x, 0.12, z, r, scale('#c39a5e', 0.85 + q() * 0.3), { paddel: q() * 180 });
  for (const [x, z, h] of [[-13, 28.6, 9], [-12.6, 56, 10], [-13, 98, 9.5], [1, 5, 9], [1.2, 126, 9.5], [-8, 6, 10], [-9, 127, 9]] as const) coconut(k, x, 0, z, h, Math.round(z), 200);
  // Bäume in der Stadt, wo niemand fährt
  for (const [x, z, h] of [[57.6, 12, 4], [59, 48, 3.6], [58.6, 84.4, 3.6], [4, 38, 3.4], [3.4, 78, 0], [55, 115, 4]] as const) if (h && F(x, z) > 1) { frangipani(k, x, 0, z, h, Math.round(x + z)); }
}

// --- Osten: Teich, Reis, Suppe, Hut -----------------------------------------------------------------------------------------------------------------

function teichgarten(k: Kit): void {
  carpet(k, 'wasser', [TEICH.x - 8, TEICH.z - 8, TEICH.x + 8, TEICH.z + 8], 0.03, teich, { res: 0.7, tint: '#4f7a62', saum: false });
  const n = 40, R = (w: number): number => { let r = 3; while (teich(TEICH.x + Math.cos(w) * r, TEICH.z + Math.sin(w) * r) > 0) r += 0.1; return r; }, q = rng(6);
  for (let i = 0; i < n; i++) { const w = (i / n) * TAU, r = R(w) + 0.16; ball(k, [TEICH.x + Math.cos(w) * r, 0.03, TEICH.z + Math.sin(w) * r], 0.26 + q() * 0.16, scale('#a59b86', 0.8 + q() * 0.4), 'limestone', 5, 0.5); }
  lotus(k, 95.4, 0.04, 78, 2, 3, 4); lotus(k, 100, 0.04, 81.4, 1.9, 5, 4); lotus(k, 98.6, 0.04, 77, 1.2, 7, 2);
  for (const [x, z, s] of [[92, 85, 0.95], [103.2, 77.6, 0.9]] as const) if (F(x, z) > 0.5) steinlaterne(k, x, 0, z, s);
  for (const [x, z, i] of [[93.6, 73.6, 1], [101.2, 85.4, 2], [91, 76, 4]] as const) if (F(x, z) > 0.4) bonsai(k, x, 0, z, 1.1, i);
  for (let i = 0; i < 4; i++) ente(k, 96.4 + i * 1.1, 0.04, 82.6 - i * 0.7, 40 + i * 25);
}

function reis(k: Kit): void {
  // Reis nur neben den Fahrwegen, sonst feuchte Erde und Gras
  for (const [r, y, s, ripe] of [[[112.4, 31.4, 148.6, 47.6], STUFE1, 1, false], [[112.4, 48.4, 148.6, 85.6], STUFE2, 2, true]] as const) {
    const f: Field = (x, z) => Math.min(F(x, z) + 0.4, y === STUFE1 ? Math.max(Math.abs(x - 140) - 4.6, z - 99) : 99);
    carpet(k, 'dirt', r, y + 0.008, (x, z) => inRect(r)(x, z) + 0.3, { res: 2, tint: '#a98f6a' });
    carpet(k, 'grass', r, y + 0.02, (x, z) => 0.7 - Math.abs(f(x, z) - 0.3) + wob(x, z, 0.3), { res: 1.2 });
    terrasse(k, r, y, (x, z) => f(x, z) - 0.8, s, { ripe, spacing: 0.72 });
  }
  // Trockenmauern an den Stufen bekommen Farne, dazwischen laufen dünne Wasserstrahlen
  const q = rng(12);
  for (const [x0, x1, z, y] of [[112, 135, 30.8, STUFE1], [145, 149, 30.8, STUFE1], [112, 135, 47.8, STUFE2], [145, 149, 47.8, STUFE2]] as const) for (let x = x0 + 0.6; x < x1; x += 1 + q()) if (Math.abs(x - 128) > 4.6) tuft(k, x, y - 0.25 - q() * 0.5, z - 0.05, 0.3 + q() * 0.3, Math.round(x * 9), 'grassGreen');
  // Bambushain hinter den Stufen
  for (let z = 30; z < 48; z += 3.2) bambus(k, 153 + q() * 1.6, 0, z, 6, 11 + q() * 3, Math.round(z * 3)); for (const [x, z] of [[153, 92], [153.4, 96], [153, 116], [153.4, 120], [110, 27], [108.6, 95.6], [109, 118.6]] as const) if (F(x, z) > 1.4) bambus(k, x, 0, z, 6, 10 + q() * 3, Math.round(x + z));
}

const SUPPE = { x: 124, z: 106 } as const;
/** Die riesige Nudelsuppe: Porzellanschüssel mit blauem Rand, Nudeln, Kräuter, Zitronenscheiben. Alles liegt flach auf dem Boden der Schüssel. */
function suppe(k: Kit): void {
  const n = 64, P = (w: number, d: number, y: number): P3 => { const r = 8.6 - d, c = Math.cos(w), s = Math.sin(w), h = (v: number): number => 0.4 * Math.max(-1, Math.min(1, v * 6)); return [SUPPE.x + h(c) + c * r, y, SUPPE.z + h(s) + s * r]; };
  const m = 10, rand = (j: number): readonly [number, number] => { if (j === 0) return [0.012, -0.01]; if (j === 1) return [0.012, -0.2]; const a = ((j - 1) / (m - 1)) * (Math.PI / 2); return [2.2 * (1 - Math.cos(a)) + 0.012 * Math.cos(a), -0.2 - 2.2 * Math.sin(a) + 0.012 * Math.sin(a)]; };
  const blau: Tint = '#2f58a0', weiss: Tint = '#f1ede2';
  tuch(k, 'lack', n, m, (i, j) => P((i / n) * TAU, ...rand(j)), (i) => { const w = (i / n) * TAU; return [-Math.cos(w), 0.4, -Math.sin(w)]; }, (i, j) => (j === 1 || j === 3 ? blau : j === 4 ? '#8fa8cc' : weiss), { shadow: false });
  // Rand obenauf, blau und gold
  for (const [a, b, c, y] of [[-1.5, -0.9, blau, 0.014], [-0.9, -0.12, weiss, 0.018]] as const) for (let i = 0; i < n; i++) { const w = (i / n) * TAU, v = ((i + 1) / n) * TAU; k.poly('lack', [P(w, b, y), P(v, b, y), P(v, a, y), P(w, a, y)].reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]], c, { normal: [0, 1, 0], shadow: false }); }
  // Brühe
  const B = -2.4 + 0.014; for (let i = 0; i < n; i++) { const w = (i / n) * TAU, v = ((i + 1) / n) * TAU; k.poly('lack', [[SUPPE.x, B, SUPPE.z], P(v, 1.8, B + 0.02), P(w, 1.8, B + 0.02)], [[0.5, 0.5], [1, 0], [0, 0]], '#c27a2c', { normal: [0, 1, 0], shadow: false }); }
  const q = rng(41);
  // Nudeln: lange, helle Bänder in weichen Schlingen
  for (let i = 0; i < 46; i++) { const a = q() * TAU, d = Math.sqrt(q()) * 4.6, cx = SUPPE.x + Math.cos(a) * d, cz = SUPPE.z + Math.sin(a) * d, e = q() * TAU, l = 1.4 + q() * 1.8, u = q() * 6; k.tube('lack', Array.from({ length: 14 }, (_, j): P3 => { const t = j / 13 - 0.5, s = 0.45 * Math.sin(t * 9 + u); return [cx + Math.cos(e) * t * l * 1.6 - Math.sin(e) * s, B + 0.05, cz + Math.sin(e) * t * l * 1.6 + Math.cos(e) * s]; }), 0.055, 5, scale('#f4e3b4', 0.86 + q() * 0.18), { shadow: false }); }
  // Drei Nudeln hängen über den Rand: So sieht man schon von außen, was das ist
  for (const w of [3.5, 3.72, 3.95, 5.1, 5.3]) k.tube('lack', [P(w, 2.4, -2.3), P(w + 0.02, 0.9, -1.55), P(w + 0.03, 0.12, -0.35), P(w + 0.03, -0.1, 0.09), P(w + 0.05, -0.7, 0.08), P(w + 0.12, -1.7, 0.06), P(w + 0.2, -2.3, 0.06)], 0.06, 6, '#f4e3b4', { shadow: false });
  // Frühlingszwiebeln, Chili, Zitrone, Kräuterblätter
  for (let i = 0; i < 30; i++) { const a = q() * TAU, d = Math.sqrt(q()) * 5.6, x = SUPPE.x + Math.cos(a) * d, z = SUPPE.z + Math.sin(a) * d; if (i % 3) k.tube('lack', Array.from({ length: 9 }, (_, j): P3 => [x + Math.cos((j / 8) * TAU) * 0.17, B + 0.07, z + Math.sin((j / 8) * TAU) * 0.17]), 0.045, 4, i % 2 ? '#6fae3c' : '#a8d070', { cap: false, shadow: false }); else k.tube('lack', [[x, B + 0.05, z], [x, B + 0.09, z]], 0.13, 8, '#d8301f', { shadow: false }); }
  for (const [a, d] of [[0.7, 3.4], [2.9, 4.2], [4.6, 2.6]] as const) { const c: P3 = [SUPPE.x + Math.cos(a) * d, B + 0.06, SUPPE.z + Math.sin(a) * d]; k.tube('lack', [c, [c[0], c[1] + 0.05, c[2]]], 0.72, 22, '#7fae34', { shadow: false }); k.tube('lack', [c, [c[0], c[1] + 0.06, c[2]]], 0.63, 22, '#e9efb4', { shadow: false }); for (let i = 0; i < 8; i++) { const w = (i / 8) * TAU; k.tube('lack', [[c[0] + Math.cos(w) * 0.12, c[1] + 0.07, c[2] + Math.sin(w) * 0.12], [c[0] + Math.cos(w) * 0.56, c[1] + 0.07, c[2] + Math.sin(w) * 0.56]], [0.012, 0.045], 4, '#c6d86a', { shadow: false }); } }
  for (const [y, w, s] of [[-0.6, 9, 0.5], [2.4, 7, 0.42], [5.6, 6, 0.28], [9, 5, 0.16]] as const) dunst(k, SUPPE.x, y, SUPPE.z, w, 4.4, s);
}

/** Der Kegelhut liegt wie ein Trampolin im Gras: Rand aus Bambus, daneben zwei kleinere Hüte. */
function hut(k: Kit): void {
  const x = 102, z = 113, n = 26;
  tuch(k, 'weave', n, 5, (i, j) => { const w = (i / n) * TAU, r = 2.6 * (1 - j / 5); return [x + Math.cos(w) * r, 0.05 + 0.1 * (j / 5), z + Math.sin(w) * r]; }, () => [0, 1, 0], (_i, j) => scale('#e6cf96', j % 2 ? 0.92 : 1.06), { shadow: false });
  k.tube('bambooPole', Array.from({ length: 33 }, (_, i): P3 => [x + Math.cos((i / 32) * TAU) * 2.62, 0.1, z + Math.sin((i / 32) * TAU) * 2.62]), 0.09, 7, '#cfa45c', { cap: false });
  for (const [r, c] of [[1.9, ROT], [1.1, GOLD]] as const) k.tube('cloth', Array.from({ length: 33 }, (_, i): P3 => [x + Math.cos((i / 32) * TAU) * r, 0.13, z + Math.sin((i / 32) * TAU) * r]), 0.05, 5, c, { cap: false, shadow: false });
  for (const [a, b, r] of [[96.4, 116.8, 0.9], [106.8, 117.6, 0.7]] as const) if (F(a, b) > 0.8) kegelhut(k, [a, 0.52 * r, b], r, 0.56 * r, '#e2cc96', [0.2, 0.1]);
}

/** Startplatz der Riesenlaterne auf dem Stadtplatz: Lotus aus rotem Stein mit Goldring. Die Laterne selbst schwebt (weit/eigenheit). */
export function lotusplatte(k: Kit, x: number, y: number, z: number): void {
  for (const [n, r0, r1, c, h] of [[16, 1.1, 3, '#b8443a', 0.014], [12, 0.6, 2.2, '#e08a6a', 0.02]] as const) for (let i = 0; i < n; i++) { const w = (i / n) * TAU, d = Math.PI / n, V = (a: number, r: number): P3 => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]; k.poly('lack', [V(w + d * 0.7, r0), V(w + d, (r0 + r1) / 2), V(w, r1), V(w - d, (r0 + r1) / 2), V(w - d * 0.7, r0)], [[0, 0], [1, 0.5], [0.5, 1], [0, 0.5], [1, 0]], i % 2 ? c : scale(c, 0.86), { normal: [0, 1, 0], shadow: false }); }
  k.tube('lack', Array.from({ length: 41 }, (_, i): P3 => [x + Math.cos((i / 40) * TAU) * 3.2, y + 0.02, z + Math.sin((i / 40) * TAU) * 3.2]), 0.05, 5, GOLD, { cap: false, shadow: false });
}

// --- Rampen, Schienen, Rand ------------------------------------------------------------------------------------------------------------------------

function schienen(k: Kit, built: BuiltLevel): void {
  const pts = (id: string): P3[] => built.rails.find((e) => e.id === id)!.points.map((p): P3 => [p.x, p.y, p.z]);
  // Der Steindrache um den Lotusteich, der Wasserpuppen-Drache im Kanal
  drachenleib(k, pts('V-DRACHE'), 0.3, { tief: 0.3, haut: JADE, zacken: GOLD, boden: () => 0, kopf: true });
  drachenleib(k, pts('V-PUPPE').filter((_, i) => i % 2 === 0), 0.34, { tief: 0.08, haut: '#c8402c', zacken: '#f0b83c', kopf: false });
  // Essstäbchen aus rotem Lack, das dicke Ende steht über
  for (const id of ['V-STAB1', 'V-STAB2']) { const p = pts(id), a = p[0]!, b = p[p.length - 1]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]), e = [(b[0] - a[0]) / l, (b[2] - a[2]) / l] as const; const L = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.13, a[2] + (b[2] - a[2]) * t]; k.tube('lack', [L(-0.03), L(0.35), L(0.7), L(0.99)], [0.07, 0.09, 0.115, 0.14], 10, '#8f2a20'); k.tube('lack', [L(0.86), L(0.93)], 0.145, 10, GOLD); k.block('limestone', L(0.96)[0], 0, L(0.96)[2], 0.7, L(0.96)[1] - 0.13, 0.5, '#e8e2d2', (Math.atan2(e[0], e[1]) * 180) / Math.PI); }
  // Löffelstiel: Porzellan, das unter der Schiene zur Schale ausläuft
  const l = pts('V-LOEFFEL'); k.tube('lack', l.map((p): P3 => [p[0], p[1] - 0.16, p[2]]), 0.14, 9, '#f1ede2'); k.tube('lack', l.slice(3, -3).map((p): P3 => [p[0], p[1] - 0.16, p[2]]), 0.146, 9, '#2f58a0', { shadow: false });
  // Dachlinie und Teehausfirst: Zwischen den Häusern hängen daran Laternen
  for (const [r, s] of [[DACHLINIE, 3], [TEELINIE, 5]] as const) { let weg = 0; for (let i = 1; i < r.points.length; i++) { const a = r.points[i - 1]!, b = r.points[i]!; weg += Math.hypot(b.x - a.x, b.z - a.z); if (weg < 2.6) continue; weg = 0; if (b.y < 3.4 || bau(b.x, b.z) < 1) continue; const c = b; k.requisit(() => seidenlaterne(k, [c.x, c.y - 0.12, c.z], 0.2, 0.27, SEIDE[(i + s) % 8]!, (['rund', 'zwiebel', 'raute', 'teller'] as const)[i % 4]!, 1.4)); } }
}

function rand(k: Kit): void {
  ([[Q('south', 7), 44, 150], [Q('north', 125), 44, 150], [{ facing: 'west', foot: 149, r: 3, y: STUFE2 }, 49, 85]] as const).forEach(([q, a, b], i) => rampWear(k, q, a + 0.4, b - 0.4, i + 71, 0));
  // Tor am Fuß der Tempeltreppe
  tempeltor(k, at(80, 3, -3, 0), 4.5, 5.2);
  for (const x of [48, 58, 66.5, 93.5, 102, 114, 126, 138, 149]) steinlaterne(k, x, 3, -1.4, 1.1);
  for (const [x, i] of [[53, 1], [62, 2], [98, 3], [108, 4], [120, 5], [132, 6]] as const) bonsai(k, x, 3, -2, 1.5, i);
  // Südkante: Wimpel und Laternenmasten, dahinter laufen die Gleise
  for (let x = 46; x < 146; x += 12.5) { k.tube('teak', [[x, 3, 131.3], [x, 8.2, 131.3]], 0.08, 7, HOLZ); if (x > 47) laternenleine(k, [x - 12.5, 8.1, 131.3], [x, 8.1, 131.3], 0.7, Math.round(x), { alle: 2, r: 0.32, kraft: 1.2, fern: true }); }
}

/** Zwei Gleise in einer engen Gasse zwischen Park und Dächern: Der Zug selbst fährt in weit/laternenbuchtLeben.ts. */
export const GLEIS_Z = 135;
function gleise(k: Kit): void {
  const r = rng(15);
  k.quad('dirt', [[-16, 0.02, 138], [170, 0.02, 138], [170, 0.02, 132], [-16, 0.02, 132]], '#8f8470', [0, 0], { shadow: false });
  for (let x = -15; x < 168; x += 0.72) k.block('teak', x, 0.02, GLEIS_Z, 0.24, 0.12, 2.3, scale('#6b5644', 0.8 + r() * 0.4), 0);
  for (const e of [-0.72, 0.72]) k.box('steel', at(76, 0, GLEIS_Z + e, 0), -91, 92, 0.12, 0.26, -0.035, 0.035, '#a89a8a', 'b');
  // Zwei Bahnschuppen mit Ziegeldach: Darin verschwindet der Zug
  for (const [x0, x1] of [[-5, 3], [158, 166]] as const) {
    const m = (x0 + x1) / 2; for (const z of [132.4, 137.6]) k.block('putz', m, 0, z, x1 - x0, 4.2, 0.3, GELB, 0);
    for (const x of [x0 + 0.1, x1 - 0.1]) { k.block('putz', x, 3.5, GLEIS_Z, 0.24, 1.1, 5.4, scale(GELB, 0.92), 0); k.quad('dunkelglas', x < m === x0 < 0 ? [[m, 0.3, 132.5], [m, 0.3, 137.5], [m, 3.6, 137.5], [m, 3.6, 132.5]] : [[m, 0.3, 137.5], [m, 0.3, 132.5], [m, 3.6, 132.5], [m, 3.6, 137.5]], '#0c0a08', [0, 0], { shadow: false }); }
    ziegeldach(k, at(m, 0, GLEIS_Z, 90), 5.8, x1 - x0 + 0.6, 4.5, 1.5, { drachen: false });
  }
  // Töpfe stehen vor den Häusern, nicht an der Parkmauer: Dort fährt die Kamera
  for (let x = 16; x < 146; x += 5 + r() * 3) { topf(k, x, 0.02, 137.5, 0.26 + r() * 0.1, Math.round(x), r() < 0.5 ? 'farn' : 'bluete'); }
}

function meerbau(k: Kit): void {
  const l = (v: readonly (readonly [number, number, number])[]): number[] => v.flatMap(([a, b, s]) => Array.from({ length: Math.round((b - a) / s) }, (_, i) => a + i * s));
  meer(k, [...l([[-1300, -500, 200], [-500, -220, 70], [-220, -120, 20], [-120, -44, 9.5], [-44, -26, 2]]), -26], [...l([[-1300, -400, 180], [-400, -120, 28], [-120, 220, 6], [220, 420, 25], [420, 1500, 180]]), 1500], MEER_Y, (x, z) => Math.min(60, (-25 - x) * 0.9 + 0.02 * Math.max(0, Math.abs(z - 66) - 90)), 0.022);
}

export function dressLaternenbucht(k: Kit, built: BuiltLevel): void {
  boden(k); kanalbau(k); bruecke(k); haeuser(k); laternen(k); schuppenspur(k); pflanzinseln(k); strasse(k); teichgarten(k); reis(k); suppe(k); hut(k); lotusplatte(k, 30, 0.02, 65); schienen(k, built); rand(k); gleise(k); meerbau(k);
  bananaPlant(k, 88.6, 0, 40, 3, 4); pennants(k, [62, 9.2, 60], [55.6, 6.5, 53], 0.3, SEIDE);
  for (const id of ['V-PLATZB', 'V-UFERG', 'V-MARKTG', 'V-KAI', 'V-GASSE', 'V-NORD']) leadTo(k, built, id, { mat: 'granit', tint: '#efdcb4', width: [2.2, 1.2], line: '#f7ead0', lengthM: 5 });
}
