/** src/look/weit/uluwatu.ts: die Klippe (Geometrie in src/levels/weit/uluwatu.ts): Steilwand, Hochplateau, hängende Warungs, Felsnadeln, Riesenwelle. */
import { dickicht } from './dickicht';
import type { BuiltLevel } from '../../levels/types';
import { TOR } from '../../levels/weit/uluwatu';
import { type Kit, type P3 } from '../kit';
import { rng } from '../noise';
import { baliRamp } from '../ortKunstBali';
import { bale, foodCart, lightChain, ropeCoil, scooter, stains } from '../ortBau';
import { agave, brettstapel, inRect, jukung, laneField, steilwand, strauch, strecke, surfer, wegleuchten, wiese } from '../ortBauBali';
import { tuft } from '../parts';
import { hills } from '../town';
import { at, bungalow, daybed, parasol, table } from '../tropenBau';
import { bougainvillea, boulder, coconut, farCoconut, frangipani, greenBelt, jungleWall } from '../tropenFlora';
import { dunst } from '../wasser';
import { felsentor, felsgruen, felsgruppe, felsmantel, flaeche, haengeLokal, leinenSchmuck, schleudern, seilbock, wellenruecken, wellenschulter } from './bau';

const O = 42, MEER = -0.95;
/** Freie Fahrwege auf dem Plateau: [x0, z0, x1, z1]. */
const FREI: readonly (readonly [number, number, number, number])[] = [
  [-24, -51.5, 124, -40.5], [-24, -34.5, 60, -22.5], [36, -73.5, 114, -66], [13, -63, 35, -50], [126.5, -74, 137, -34], [-22, -77, -11, -57], [72, -66, 98, -40], [79, -40, 88, -14], [50, -40, 59, -14], [106, -44, 138, -2],
];
const frei = (x: number, z: number, d = 0): boolean => FREI.every(([a, b, c, e]) => x < a - d || x > c + d || z < b - d || z > e + d);

const mx0 = (f: { readonly x0: number; readonly x1: number }): number => (f.x0 + f.x1) / 2 + 2;

function plateau(k: Kit): void {
  const r = rng(4242);
  wiese(k, [-24, -78, 138, -14], O, (x, z) => { let m = Math.min(x + 23.4, 137.4 - x, z + 77.4, -14.6 - z); for (const [a, b, c, e] of FREI) m = Math.min(m, Math.max(a - x, x - c, b - z, z - e)); return m; }, 88, { tint: '#b9bd74', res: 1.6 });
  wegleuchten(k, [-24, -78, 138, -14], O, (x, z) => FREI.reduce((m, [a, b, c, e]) => Math.min(m, Math.max(a - x, x - c, b - z, z - e)), 9), { abstand: 14 });
  dickicht(k, [-24, -78, 138, -14], O, (x, z) => FREI.reduce((m, [a, b, c, e]) => Math.min(m, Math.max(a - x, x - c, b - z, z - e)), 9), 91, { abstand: 3.1, min: 1.1, dicht: 0.6, baum: 3.4, ton: [1.02, 0.98, 0.72] });
  // Erde und Gras neben den Wegen
  for (let i = 0; i < 1500; i++) {
    const x = -23 + r() * 160, z = -77 + r() * 62;
    if (!frei(x, z, 0.4)) continue;
    tuft(k, x, O, z, 0.3 + r() * 0.45, Math.floor(r() * 900), r() < 0.65 ? 'grass' : 'grassGreen');
  }
  for (let i = 0; i < 210; i++) {
    const x = -23 + r() * 160, z = -77 + r() * 62, q = r();
    if (!frei(x, z, 1.3)) continue;
    if (q < 0.1) agave(k, x, O, z, 0.7 + r() * 0.5, i); else if (q < 0.42) strauch(k, x, O, z, 1 + r() * 1.1, i, 'broad'); else if (q < 0.6) boulder(k, x, O - 0.05, z, 0.3 + r() * 0.6, i, 'limestone'); else strauch(k, x, O, z, 0.8 + r() * 0.8, i, q > 0.85 ? 'bougain' : 'broad');
  }
  for (const [x, z, h] of [[66, -36, 11], [70, -20, 10], [42, -19, 11.5], [96, -36, 12], [100, -20, 10], [28, -20, 10.5], [-8, -37.5, 10], [104, -61, 12], [64, -61, 11], [40, -58, 10]] as const) if (frei(x, z, 0.9)) coconut(k, x, O, z, h, x + z, undefined, 0.17);
  for (const [x, z] of [[62, -30], [92, -30], [-4, -37], [44, -62], [66, -56]] as const) if (frei(x, z, 1)) frangipani(k, x, O, z, 3.3, x);
  // Aussichtslokal an der Kante: Liegen und Schirme schauen aufs Meer
  for (const [x, w] of [[63, 180], [66.4, 176], [69.8, 184], [90.6, 180], [94, 176], [97.4, 182]] as const) daybed(k, x, O, -17.2, w - 180, '#efe7d6');
  for (const [x, i] of [[64.7, 1], [68.2, 2], [92.2, 3], [95.8, 4]] as const) parasol(k, x, O, -18.6, 1.6, i % 2 ? 'thatch' : ['#efe6d2', '#d9743f'], i);
  bale(k, at(99.6, O, -28, 180), 5, 4, '#3f8f94');
  bale(k, at(65, O, -28.6, 180), 5, 4, '#d9743f');
  foodCart(k, at(93, O, -36, 180), '#2f8f94', 3, ['#e0b04a', '#efe6d2']);
  brettstapel(k, 69.6, O, -36.6, 90, 6, 6);
  for (const [x, z, c, w] of [[61.4, -36.6, '#e0b04a', 200], [62.8, -36, '#3f8f94', 186], [103.4, -36.6, '#d9743f', 170]] as const) scooter(k, x, O, z, w, c, '#f0e8d6');
  for (const [x, z] of [[91, -22], [96, -22.6], [64, -23]] as const) table(k, x, O, z, x * 9, x);
  stains(k, -10, -50, 110, -42, O + 0.004, 14, 77, ['crack', 'skid', 'damp']);
  // Westrampe am Startplatz: Wandbild, dahinter Büsche, damit die Zuschauer nicht frei vor dem Himmel stehen
  baliRamp(k, { facing: 'east', foot: -19, r: 3, y: O }, -66.5, 11, 'alun');
  for (let i = 0; i < 9; i++) strauch(k, -25.2 - (i % 3) * 0.35, O + 2.7, -75.4 + i * 2.05, 1.1 + (i % 4) * 0.22, 80 + i, 'broad');
  // Aussichtsturm: Lichterkette rund um das Dach
  const c: P3[] = [[14.4, 50.2, -61.6], [33.6, 50.2, -61.6], [33.6, 50.2, -77.6], [14.4, 50.2, -77.6]];
  for (const p of c) k.tube('bambooPole', [[p[0], 46.8, p[2]], [p[0], 50.4, p[2]]], 0.06, 7, '#cfae6e');
  for (let i = 1; i < 4; i++) lightChain(k, c[i]!, c[(i + 1) % 4]!, 0.5, { gap: 0.7, every: 7, power: 0.5, halo: 0.24 });
}

function steilkueste(k: Kit): void {
  // Die große Wand hinter dem Park, sie bricht unten auf die alten Terrassen
  steilwand(k, [[124.6, -13.2], [90, -13], [55, -13.3], [20, -13], [-10, -13.2], [-21, -14.4]], 8, O - 0.14, 301, { amp: 1.5, pfeiler: 1.3, cell: 1.8, gruen: 1.1 });
  steilwand(k, [[330, -56], [262, -32], [205, -18], [160, -6], [138.4, -1.6], [124.2, -1.5]], 5, O - 0.14, 302, { amp: 4.2, pfeiler: 2.5, cell: 2.6, gruen: 2.4, oben: (x) => O - 0.14 + 3.4 * Math.min(1, (x - 124) / 14) * Math.max(0, 0.25 + 0.5 * Math.sin(x * 0.13) + 0.3 * Math.sin(x * 0.41 + 1) + 0.2 * Math.sin(x * 1.1)) });
  steilwand(k, [[123.8, -1.7], [123.7, -14]], 8, 37 - 0.3, 303, { amp: 0.6, cell: 1.4 });
  // Westseite fällt direkt ins Meer, danach zieht die Küste nach Nordwesten
  // Beginnt ein Stück vor der Südwand, damit die Ecke geschlossen ist.
  steilwand(k, [[-14.4, -14.9], [-20.6, -14.6], [-24.4, -17], [-26.6, -30], [-26.4, -52], [-27, -76], [-38, -94], [-70, -116], [-120, -138], [-190, -178], [-300, -250]].map(([x, z]): [number, number] => [x! - 2.6, z! + 1]), -2, O - 0.14, 304, { amp: 2.6, pfeiler: 4, cell: 2.2, notch: 3, nass: 0.8, gruen: 1.1 });
  k.quad('coralGround', [[-4.6, 9 - 0.05, 0.2], [126, 9 - 0.05, 0.2], [126, 9.6, -14], [-26, 9.6, -14]], '#ffffff', [0, 0]);
  const r = rng(91);
  for (let i = 0; i < 46; i++) { const x = -3 + r() * 126, z = -12.4 + r() * 11; if (r() < 0.5) boulder(k, x, 9, Math.min(z, -2.6), 0.5 + r() * 1.3, i, 'limestone'); else strauch(k, x, 9.2, z, 0.9 + r() * 1.2, i, 'broad'); }
  felsgruen(k, { x0: -24, x1: 124, z0: -13.4, z1: -13.2 }, O, 61, 0.55, 14);
  // Hochland
  const wiese = (p: [P3, P3, P3, P3]): void => k.quad('grass', p, '#e6d49a');
  wiese([[-27, O - 0.02, -78], [152, O - 0.02, -78], [152, O - 0.02, -84], [-27, O - 0.02, -84]]);
  wiese([[-27, O - 0.02, -84], [138, O - 0.02, -84], [180, O + 3, -190], [-120, O + 1, -190]]);
  wiese([[138, O - 0.02, -2], [160, O - 0.03, -6.6], [160, O - 0.03, -78], [138, O - 0.02, -78]]);
  wiese([[160, O - 0.1, -6.6], [205, O - 0.2, -18.6], [230, O + 2, -78], [160, O - 0.1, -78]]);
  wiese([[205, O - 0.2, -18.6], [330, O, -56.6], [420, O + 6, -190], [230, O + 2, -78]]);
  wiese([[230, O + 2, -78], [420, O + 6, -190], [180, O + 3, -190], [138, O - 0.1, -78]]);
  wiese([[-120, O + 1, -190], [420, O + 6, -190], [500, O + 16, -420], [-300, O + 8, -420]]);
  greenBelt(k, [136, -84], [-24, -84], O - 0.2, 7, 402, 0.06);
  dickicht(k, [140, -40, 200, -10], O - 0.1, (x, z) => Math.min(3.6, -9 - (x - 140) * 0.3 - z), 611, { abstand: 3.4, min: 0, dicht: 0.85, baum: 2.2, mass: 2.3, ton: [1.04, 1, 0.78] });
  dickicht(k, [-26, -19, 124, -14.6], O - 0.1, (x) => 2.4 + 1.2 * Math.sin(x * 0.19), 612, { abstand: 2.6, min: 0, dicht: 0.95, baum: 2.9, mass: 2.4, ton: [1.04, 1, 0.78] });
  greenBelt(k, [152, -10], [152, -80], O - 0.2, 7, 403, 0.06);
  for (let i = 0; i < 34; i++) farCoconut(k, -40 + r() * 230, O, -92 - r() * 60, 10 + r() * 7, i + 700);
  for (let i = 0; i < 12; i++) farCoconut(k, 150 + r() * 110, O - 0.3, -24 - r() * 50, 9 + r() * 6, i + 760);
  for (const [x, z, s] of [[12, -92, 1], [48, -96, 2], [86, -92, 3], [118, -97, 4]] as const) bungalow(k, at(x, O, z, 0), { seed: s, roof: s % 2 ? 'thatch' : 'roofTile' });
  bougainvillea(k, [40, O, -80.6], [52, O, -80.6], 1.6, 5);
  jungleWall(k, [[260, -150], [-110, -150]], O + 1, 10, 404, 0.8);
  hills(k, 60, -60, 330, 640, (w) => (66 + 16 * Math.sin(w * 2 + 0.7) + 9 * Math.sin(w * 5)) * (1.06 * Math.sin(1.5708 * Math.min(1, Math.max(0, (w - 4.98) / 0.6))) * Math.min(1, Math.max(0, (7.41 - w) / 0.62)) ** 1.4 - 0.06), 44, 'hillGreen', 285, 425);
}

function meerseite(k: Kit, built: BuiltLevel): void {
  felsentor(k, TOR.x, TOR.z, TOR.halb, TOR.hoch, -12, 15, 9);
  for (const [i, id] of ['U-SAEULE1', 'U-SAEULE2', 'U-SAEULE3'].entries()) { const f = flaeche(built, id); felsgruppe(k, f, -9, f.y, 510 + i, { amp: 1.7, gruen: 1.9, pfeiler: 2.4, vor: 0.8 }); }
  for (const [i, id] of ['U-NADELW', 'U-NADELS'].entries()) {
    const f = flaeche(built, id), r = rng(60 + i), mz = (f.z0 + f.z1) / 2;
    felsgruppe(k, f, -9, f.y, 520 + i, { amp: 2.1, notch: 3, gruen: 1.8, vor: 0.8, pfeiler: 3.6, ecken: true });
    const innen = laneField([strecke(mx0(f), f.z0 + 5, mx0(f), f.z1 - 5, 7), strecke(f.x0 + 6, mz, f.x1 - 3, mz, 6.5)]), rand = inRect([f.x0, f.z0, f.x1, f.z1]);
    wiese(k, [f.x0, f.z0, f.x1, f.z1], f.y, (x, z) => Math.min(innen(x, z), rand(x, z) - 0.3, x - f.x0 - 5.4, i ? f.z1 - 5.4 - z : 9), 95 + i, { tint: '#d9cf8e' });
    for (let j = 0; j < 110; j++) {
      const x = f.x0 + 0.8 + r() * (f.x1 - f.x0 - 1.6), z = f.z0 + 0.8 + r() * (f.z1 - f.z0 - 1.6);
      // Mitte und Rampenseite bleiben frei, nur die Ecken sind bewachsen
      if (Math.abs(x - (f.x0 + f.x1) / 2) < 14.5 || Math.abs(z - mz) < 14.5) continue;
      if (r() < 0.8) tuft(k, x, f.y, z, 0.3 + r() * 0.4, j, 'grassGreen'); else strauch(k, x, f.y, z, 0.7 + r() * 0.5, j, 'broad');
    }
    for (const [x, z] of [[f.x1 - 2.2, f.z0 + 2.4], [f.x1 - 2.4, f.z1 - 2.4]] as const) coconut(k, x, f.y, z, 9 + i, x + z, undefined, 0.2);
  }
  // Klippen ohne Weg darauf, draußen im Dunst
  for (const [x, z, a, h, s] of [[-196, 30, 15, 30, 1], [-150, 128, 12, 18, 2], [-214, 88, 22, 38, 3], [-34, 226, 7, 9, 4], [196, 232, 12, 16, 5]] as const) {
    felsmantel(k, { x0: x - a, x1: x + a, z0: z - a * 0.8, z1: z + a * 0.8 }, -9, h, 540 + s, { amp: 3.4, notch: 3, gruen: 3, zacken: 6.5, pfeiler: 5 });
    k.quad('grass', [[x - a, h - 0.3, z + a * 0.8], [x + a, h - 0.3, z + a * 0.8], [x + a, h - 0.3, z - a * 0.8], [x - a, h - 0.3, z - a * 0.8]], '#cfc78e');
    for (let j = 0; j < 5; j++) farCoconut(k, x + Math.sin(j * 2.4) * a * 0.6, h - 0.3, z + Math.cos(j * 2.4) * a * 0.5, 8 + (j % 3) * 2, j + s * 10);
  }
}

function welle(k: Kit): void {
  wellenruecken(k, -40, 150, 209.5, 6.5, 26, MEER);
  wellenschulter(k, 150, 1, 198, 204.5, 235.5, 6.5, MEER);
  wellenschulter(k, -40, -1, 198, 204.5, 235.5, 6.5, MEER);
  // Riff bei Ebbe: Kalksteinplatten, Steine an den Rändern, Boote
  const r = rng(616);
  // Die Sandkante im Osten liegt unter einer geschlossenen Reihe Blöcke
  for (let z = 138; z < 200; z += 1.7 + r() * 0.9) boulder(k, 150.2 + r() * 0.9, -1, z, 1.3 + r() * 1.2, Math.round(z * 7), 'limestone');
  for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1; boulder(k, e > 0 ? 150.6 + r() * 5 : -41 - r() * 5, -0.9, 150 + r() * 46, 0.7 + r() * 1.8, i, 'limestone'); }
  for (let i = 0; i < 16; i++) boulder(k, -40.6 - r() * 4, -0.9, 134 + r() * 60, 0.8 + r() * 1.6, i + 40, 'limestone');
  jukung(k, at(-32, 0, 172, 70), '#efe6d2', '#c9502f', 3, 7, ['#3f8f94', '#efe6d2']);
  jukung(k, at(142, 0, 172, 20), '#d9a03c', '#2f5f8a', 4);
  ropeCoil(k, 138, 0, 170, 0.34);
  for (const [x, c] of [[12, '#c9502f'], [30, '#2b2a28'], [118, '#e0b04a']] as const) surfer(k, x, MEER, 246, x, c);
}

export function dressUluwatuWeit(k: Kit, built: BuiltLevel): void {
  plateau(k);
  steilkueste(k);
  meerseite(k, built);
  welle(k);
  for (const [i, id] of ['U-WARUNG1', 'U-WARUNG2', 'U-WARUNG3', 'U-WARUNG4'].entries()) haengeLokal(k, flaeche(built, id), i + 11, i % 2 ? '#e3cfa8' : '#e9dcc0', ['#3f8f94', '#d9743f', '#e0b04a', '#b5583a'][i]!);
  const F = ['#d9743f', '#f2ead8', '#2f8f94', '#e0b04a'];
  leinenSchmuck(k, built, 'U-KLIPPENSEIL', { farben: F });
  leinenSchmuck(k, built, 'U-WELLENSEIL', { farben: F, ab: 6 });
  leinenSchmuck(k, built, 'U-NADELSEIL', { farben: F });
  leinenSchmuck(k, built, 'U-STRANDSEIL', { farben: F, ab: 6.5 });
  leinenSchmuck(k, built, 'U-KORB', { farben: ['#c9a064', '#f2ead8'] }); leinenSchmuck(k, built, 'U-BESTELLUNG', { farben: ['#c9502f', '#f2ead8', '#2f8f94'], ab: 11.5 });
  // Wo das Meer den Fahrer zurückwirft: brodelnde Ringe und Dampfsäulen in der Fluglinie der Klippe
  for (const [x, z, g] of [[-46, -46, 1.5], [-68, -50, 1.1], [-34, -64, 1], [-47, -28.5, 0.8], [-24.5 - 6, -34, 0.7]] as const) {
    for (let i = 0; i < 9; i++) dunst(k, x, MEER + (1 + i * 1.9) * g, z, (2.6 + i * 0.75) * g, 5.4 * g, 1.1 - i * 0.1);
    for (const [r, n, q] of [[1.2, 5, 3], [3.4, 12, 2.2], [5.4, 18, 1.7]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r; k.halo([x + Math.cos(a) * r * g, MEER + q * g * 0.56, z + Math.sin(a) * r * g], q * g, k.nacht ? '#9fc4e6' : '#eafcff', (0.55 - r * 0.05) * (k.nacht ? 0.16 : 1)); }
  }
  schleudern(k, built, ['#f2ead8', '#2f8f94']);
  seilbock(k, -23, O, -46, 3.4, 90); seilbock(k, 83.5, O, -15.2, 3.4, 0);
}
