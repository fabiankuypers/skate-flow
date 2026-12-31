/**
 * src/look/themes/sriThanuDress.ts: was in Sri Thanu unten im Dorf steht. Westen = Strand und Meer, davor die hölzerne Promenade in
 * S-Kurven, in der Mitte der Dorfplatz mit Mandala, im Norden Café und Dampfkuppel, in der Mitte rechts das leere Eisbecken, im Osten
 * die Terrassen, im Süden der Garten mit den Hängematten. SRI_SPUREN folgt tests/flow/routes/sriThanu.ts; Festes hält Abstand dazu.
 */
import { dickicht } from '../weit/dickicht';
import type { BuiltLevel, RailDef } from '../../levels/types';
import { promenade, S_KURVEN } from '../../levels/sriThanu';
import { EAST, Frame, NORTH, SOUTH, WEST, type Kit, type P3 } from '../kit';
import { rng } from '../noise';
import { ball, buoy, lightChain, longtail, pennants, pilings, rampWear, ropeCoil, stains, type Quarter } from '../ortBau';
import { carpet, grasfranse, korb, laneField, strauch, streu, strecke, topf, wob, type Field, type Lane } from '../ortBauBali';
import {
  batik, dampfkuppel, eisfass, gongscheibe, gongtor, haengematte, kissenkreis, klangschale, makramee, mandala, papierlaterne, saftbar, shala, stamm, steinmann, zensand,
} from '../ortBauThanu';
import { placeSign } from '../ortKunst';
import { tuft } from '../parts';
import { leadTo } from '../rails';
import { at, daybed, longboat, parasol, stoneWall } from '../tropenBau';
import { bananaPlant, beach, bougainvillea, boulder, coconut, frangipani } from '../tropenFlora';
import { dunst, meer } from '../wasser';

export const MEER_Y = -0.92;
const BUNT = ['#e8b23a', '#d9743f', '#b0486a', '#2f8f94', '#f2e6cc', '#7a4a8a'] as const;

// --- Fahrlinien ------------------------------------------------------------------------------------------------------------------------------
const spur = (r: RailDef, half: number): Lane => ({ pts: r.points.map((p) => [p.x, p.z] as const), half });
const S = S_KURVEN;
/** Die drei Runden mit ihren Sprüngen, halbe Breite 3 m. */
export const SRI_SPUREN: readonly Lane[] = [
  spur(S.promenade, 3), spur(S.cafe, 3), spur(S.kehre, 3), spur(S.platz, 3), spur(S.smoothie, 3), spur(S.matten, 3), spur(S.schatten, 3), spur(S.shala, 3), spur(S.becken, 3),
  { pts: [[37.6, 5], [38.6, 14], [42.5, 23.5]], half: 3.4 }, { pts: [[61.4, 46], [66.4, 57], [67.1, 66], [67, 72]], half: 3.4 }, { pts: [[38.6, 73], [34, 64]], half: 3.4 }, strecke(35.5, 18, 36, 3, 4),
  { pts: [[129, 58], [114, 55.8], [105, 51.8]], half: 3.4 }, { pts: [[68.6, 58], [68.5, 72], [76, 74.6], [87, 74.6]], half: 3.4 }, { pts: [[109.4, 69.8], [120, 64.6], [131.5, 61]], half: 3.4 },
  { pts: [[74, 21], [73.3, 31]], half: 3.4 }, { pts: [[73.1, 43], [73.4, 60], [73, 79]], half: 3.4 }, { pts: [[73.6, 90], [76.6, 116]], half: 3.4 }, { pts: [[77, 116], [77, 98]], half: 3.4 }, { pts: [[77.6, 84], [75.9, 71]], half: 3.2 }, { pts: [[76.2, 53], [76.4, 38], [75.6, 21]], half: 3.4 },
];
/** Mehr Platz als nur die Runden: Anlauf vor Rampen, Schleudern, Quergassen. */
const FREI: readonly Lane[] = [
  ...SRI_SPUREN, strecke(4, 9, 49, 9, 3), strecke(4, 119, 49, 119, 3), strecke(55, 27, 87, 27, 4), strecke(57, 108, 91, 108, 4), strecke(119, 20, 119, 100, 7.4), strecke(90, 60, 90, 60.1, 12.4), strecke(6.5, 75.5, 6.5, 75.6, 5.5), strecke(12, 75.5, 40, 75.5, 2),
  strecke(96, 11, 96, 11.1, 5), strecke(104, 111, 104, 111.1, 5), strecke(17, 17, 17, 60, 2.4), strecke(17.6, 78, 17.4, 112, 2.6), strecke(138, 6, 138, 18, 5), strecke(138, 102, 138, 116, 5), strecke(96, 28, 100, 40, 3), strecke(97, 82, 99, 97, 3),
  strecke(46, 9, 90, 24, 0.1), strecke(62, 46, 78, 46, 2.5), strecke(-36, 64, -4, 64, 5), strecke(-4, 64, 28, 64, 2.4),
];
const F: Field = laneField(FREI);
const Q = (facing: Quarter['facing'], foot: number, y = 0): Quarter => ({ facing, foot, r: 3, y });

// --- Boden ----------------------------------------------------------------------------------------------------------------------------------------

/** Uferlinie: x des Wasserrands je z; im Norden und Süden springen bewaldete Landzungen vor. */
const weich = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const uferX = (z: number): number => -25 + 2.2 * Math.sin(z * 0.06) + 1.1 * Math.sin(z * 0.17 + 1) - 86 * weich(-70, -190, z) - 104 * weich(176, 320, z);

/** Holzbohlen quer zur Promenade, jede ein wenig anders getönt, mit hellem Randbalken. */
function bohlenweg(k: Kit): void {
  const q = rng(12), W0 = -4.3, W1 = 3.6, n = 240, zAt = (i: number): number => 7.2 + (113.6 * i) / n;
  const P = (z: number, a: number, h: number): P3 => { const e = 0.05, dx = (promenade(z + e) - promenade(z - e)) / (2 * e), l = Math.hypot(1, dx); return [promenade(z) + a / l, h, z - (a * dx) / l]; };
  for (let i = 0; i < n; i++) {
    const z0 = zAt(i), z1 = zAt(i + 1) - 0.022, t = 0.8 + q() * 0.34;
    k.poly('teakDeck', [P(z1, W0, 0.014), P(z1, W1, 0.014), P(z0, W1, 0.014), P(z0, W0, 0.014)], [[0, i * 0.47], [7.9, i * 0.47], [7.9, i * 0.47 + 0.45], [0, i * 0.47 + 0.45]], [t, t * 0.97, t * 0.93], { normal: [0, 1, 0], shadow: false });
    for (const a of [W0, W1 - 0.24]) if (i % 2 === 0) k.poly('teak', [P(zAt(i + 2), a, 0.017), P(zAt(i + 2), a + 0.24, 0.017), P(z0, a + 0.24, 0.017), P(z0, a, 0.017)], [[0, 0], [0.24, 0], [0.24, 0.9], [0, 0.9]], '#e2c79a', { normal: [0, 1, 0], shadow: false });
  }
}

/** Wo etwas steht, wächst nichts: Shalas, Saftbar, Kissenkreise, Dampfkuppel, Hängematten. */
const STEHT: readonly (readonly [number, number, number])[] = [[90, 36.7, 6.6], [87, 36.7, 5.6], [93, 36.7, 5.6], [52, 108.4, 6.6], [49, 108.4, 5.6], [55, 108.4, 5.6], [89.4, 92.2, 6.2], [86.6, 92.2, 5.2], [92.2, 92.2, 5.2], [53.4, 78, 4], [47, 47.6, 2.4], [52.6, 53, 2.4], [46, 58, 2.4], [53.6, 61.6, 2.4], [101.4, 6.4, 3.6], [64.3, 98.7, 2.6], [63.8, 102.5, 2.6], [87.3, 99.7, 2.8], [92.8, 99.2, 2.6], [56.6, 81, 1.2]];
const belegt: Field = (x, z) => Math.min(...STEHT.map(([a, b, r]) => Math.hypot(x - a, z - b) - r)) + 1.2;

function boden(k: Kit): void {
  const west: Field = (x, z) => promenade(Math.min(121, Math.max(7, z))) - 4.1 - x;
  carpet(k, 'sand', [-16, 0, 32, 128], 0.007, (x, z) => Math.min(west(x, z), z - 7.1, 120.9 - z), { res: 1.4, saum: false });
  carpet(k, 'sand', [-16, 0, 3, 7.2], 0.007, () => 1, { res: 3.2 }); carpet(k, 'sand', [-16, 120.8, 3, 128], 0.007, () => 1, { res: 3.2 });
  bohlenweg(k);
  // Gärten: Gras mit weichem Rand überall dort, wo niemand fährt
  const garten: Field = (x, z) => Math.min(F(x, z) - 0.5, x - promenade(Math.min(121, Math.max(7, z))) - 4.6, 107.6 - x, z - 7.2, 120.6 - z) + wob(x, z, 0.35);
  carpet(k, 'sand', [24, 7, 108, 121], 0.008, (x, z) => garten(x, z) + 0.75, { res: 1.1, tint: '#fff2dc' });
  carpet(k, 'grass', [24, 7, 108, 121], 0.024, garten, { res: 1.1, edge: (a, b) => { const h = Math.sin(a[0] * 12.9 + a[2] * 78.2) * 43758.5; if (h - Math.floor(h) < 0.5) tuft(k, (a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2, 0.22, Math.floor(a[0] * 7 + a[2]), 'grassGreen'); } });
  const pflanzen: Field = (x, z) => Math.min(garten(x, z), belegt(x, z));
  streu(k, [38, 8, 107, 120], 0, pflanzen, 220, 7, { min: 1, tall: 0.16, s: 0.78, flowers: 0.26 });
  dickicht(k, [30, 8, 107, 120], 0, pflanzen, 360, { abstand: 2.5, min: 2.1, dicht: 0.6, baum: 4.2 });
  // Dichte grüne Inseln in der Mitte der Gärten, Tontöpfe mit Bromelien am Wegrand
  const q = rng(19);
  for (let i = 0, t = 0; i < 74 && t < 1600; t++) { const x = 38 + q() * 68, z = 9 + q() * 110, v = pflanzen(x, z); if (v < 2.6) continue; i++; strauch(k, x, -0.1, z, 1 + q() * 1.1, i, q() < 0.18 ? 'bougain' : q() < 0.4 ? 'fern' : 'broad'); }
  for (let i = 0, t = 0; i < 26 && t < 1600; t++) { const x = 38 + q() * 68, z = 9 + q() * 110, v = pflanzen(x, z); if (v < 0.7 || v > 1.3) continue; i++; topf(k, x, 0, z, 0.26 + q() * 0.12, i, (['farn', 'busch', 'bluete'] as const)[i % 3]!); }
  // Ein Mandala auf dem Platz, ein kleineres vor der Halfpipe
  mandala(k, 66, 0, 55.5, 7.4, ['#b0486a', '#e8b23a', '#2f8f94', '#d9743f'], 14);
  mandala(k, 119.4, 0, 60.4, 5.4, ['#2f8f94', '#d9743f', '#e8b23a', '#7a4a8a'], 12);
  stains(k, 58, 28, 80, 104, 0.004, 9, 21, ['skid', 'damp']);
}

// --- Strand ---------------------------------------------------------------------------------------------------------------------------------------

function strand(k: Kit): void {
  const r = rng(404);
  for (const [x, z, h, w] of [[4, 17, 11, 200], [10.4, 63, 12.5, 185], [2, 46, 10, 170], [9.6, 100, 12, 190], [3, 111, 10.5, 200], [-6, 27, 9, 180], [-7, 92, 10, 185], [24.4, 33.5, 11, 190], [25, 90.4, 12, 175], [-10, 121, 9, 190], [-9, 8, 10, 170]] as const) if (F(x, z) > 0.5) coconut(k, x, 0, z, h, x * 3 + z, w, 0.34);
  // Pfosten der Hängematten; Tuch und Schläfer schweben (look/weit/eigenheit/sriThanu.ts)
  for (const [ax, az, bx, bz] of [[1.4, 24, 5.4, 26.6], [-3, 104, 1, 106.6], [11.4, 46, 14.4, 49.6]] as const) {
    for (const [x, z] of [[ax, az], [bx, bz]] as const) k.tube('palmTrunk', [[x, -0.1, z], [x + 0.06, 2.5, z]], [0.13, 0.1], 9, '#a08a6c');
  }
  // Der große Gong: liegt als Sprungteller im Sand, dahinter hängt sein Bruder im Tor
  const gx = 6.5, gz = 75.5;
  k.tube('teak', Array.from({ length: 33 }, (_, i): P3 => [gx + Math.cos((i / 32) * 6.2832) * 2.62, 0.02, gz + Math.sin((i / 32) * 6.2832) * 2.62]), 0.11, 7, '#8a5a38', { cap: false });
  gongscheibe(k, 2.5, (q, a, h) => [gx + Math.cos(a) * q, 0.03 + h * 0.3, gz + Math.sin(a) * q], [0, 1, 0], false);
  gongtor(k, at(-1.4, 0, gz, 90), 2.3);
  for (let i = 0; i < 9; i++) k.halo([gx + i * 1.5, 1.5 + i * 1.5, gz], 1.2 - i * 0.07, i % 2 ? '#ffd9a0' : '#e8b23a', 0.6 - i * 0.045);
  for (const [x, z, s] of [[-2.6, 72, 0.5], [-2.4, 79, 0.62]] as const) steinmann(k, x, 0, z, s, x + z);
  // Sitzkreise mit Klangschalen, Batik im Wind, geharkte Kreise
  kissenkreis(k, 6.4, 0, 35, 7, 1.7, BUNT); kissenkreis(k, 5, 0, 92.6, 8, 1.9, BUNT);
  for (const [x, z, R] of [[-7.4, 44, 0.34], [-6.6, 45.2, 0.26], [-7.6, 46, 0.2]] as const) klangschale(k, x, 0, z, R, '#7a4a8a');
  zensand(k, -9, 0, 52.4, 3.1, { stein: 0.62, seed: 3 }); zensand(k, 22.6, 0, 79.4, 2.6, { stein: 0.55, seed: 5 }); zensand(k, 6.4, 0, 114.6, 2.4, { stein: 0.5, seed: 8 });
  for (const [ax, az, bx, bz, c] of [[-10, 18.6, -7, 22.4, ['#2f8f94', '#f2e6cc', '#5fb6a8']], [-9.4, 84, -6.8, 88, ['#d9743f', '#e8b23a', '#f2e6cc']], [-8.6, 110, -6, 114, ['#7a4a8a', '#e09ab0', '#f2e6cc']]] as const) {
    for (const [x, z] of [[ax, az], [bx, bz]] as const) k.tube('bambooPole', [[x, -0.1, z], [x, 2.9, z]], 0.055, 7, '#cfae6e');
    batik(k, [ax, 2.8, az], [bx, 2.8, bz], 2.1, c as unknown as [string, string, string], 0.34);
  }
  // Langboot unter der Bootsschiene, Schwemmholz unter dem Treibholz: beide tragen die Grindlinie
  longtail(k, at(16.5, 0.06, 92.4, 0), { len: 11.5, tint: '#9a6a42', band: '#2f8f94', canopy: null, motor: false });
  const holz: P3[] = Array.from({ length: 17 }, (_, i): P3 => { const t = i / 16; return [14 + 3 * Math.sin(t * 1.75) + t * 0.1, 0.24, 23.4 + 29 * t]; });
  stamm(k, holz, 0.3, '#cbb999');
  for (const [i, e] of [[4, -1], [9, 1], [13, -1]] as const) { const p = holz[i]!; k.tube('bark', [[p[0], 0.3, p[2]], [p[0] + e * 1.1, 0.36, p[2] + 0.8], [p[0] + e * 1.7, 0.3, p[2] + 1.7]], [0.13, 0.08, 0.03], 7, '#bfae90'); }
  longtail(k, at(-14.6, -0.18, 31, 262), { len: 10.4, tint: '#8c5f3c', band: '#d9743f', canopy: '#f2e6cc' }); longtail(k, at(-15, -0.2, 101, 280), { len: 9.6, tint: '#a5764c', band: '#e8b23a', canopy: null });
  for (const [x, z] of [[-10, 34], [-11.4, 97.6]] as const) { ropeCoil(k, x, 0, z, 0.32); korb(k, x + 1.1, 0, z + 0.4, 0.34, 0.4, '#e8d9b8', x); }
  for (const [x, z, c, i] of [[-4.4, 57, '#d9743f', 1], [-3.6, 11, '#2f8f94', 2], [10.8, 106.2, '#e8b23a', 3], [22.8, 20.4, '#b0486a', 4]] as const) { parasol(k, x, 0, z, 1.7, i % 2 ? 'thatch' : ['#f2ead8', c], i); daybed(k, x - 0.9, 0, z + 0.9, 90, '#f2ead8'); daybed(k, x + 0.9, 0, z - 0.7, 96, c); }
  for (let i = 0; i < 70; i++) { const x = -15 + r() * 42, z = 1 + r() * 126; if (F(x, z) < 0.6 || promenade(z) - 5 < x) continue; if (r() < 0.55) tuft(k, x, 0, z, 0.24 + r() * 0.3, i, 'grass'); else ball(k, [x, 0.02, z], 0.05 + r() * 0.06, ['#f2e6d8', '#e8b9a0', '#d9cbb4'][i % 3]!, 'paint', 6, 0.5); }
  for (const [x, z, s] of [[-13, 41, 0.9], [-12, 42.4, 0.5], [-13.6, 90, 0.8], [11.6, 13, 0.7], [-12.6, 118, 1.1], [-11.2, 119.4, 0.6]] as const) boulder(k, x, -0.12, z, s, x * 3 + z, 'limestone');
  // Laternenpfähle säumen die Promenade zum Strand hin
  let vor: P3 | null = null;
  for (let z = 13; z <= 118; z += 8.75) {
    const x = promenade(z) - 5.1;
    if (Math.abs(z - 75.5) < 4) { vor = null; continue; }
    k.tube('bambooPole', [[x, -0.1, z], [x + 0.05, 3.3, z]], [0.065, 0.05], 7, '#cfae6e');
    const p: P3 = [x + 0.05, 3.25, z];
    if (vor) { pennants(k, vor, p, 0.42, BUNT); const m: P3 = [(vor[0] + p[0]) / 2, (vor[1] + p[1]) / 2 - 0.42, (vor[2] + p[2]) / 2]; papierlaterne(k, m, 0.06, 0.2, '#ffe2b0', 0.6); }
    papierlaterne(k, [x - 0.02, 3.2, z + 0.24], 0.08, 0.22, '#ffcf90', 0.7);
    vor = p;
  }
}

// --- Dorf -------------------------------------------------------------------------------------------------------------------------------------------

/** Café unter der Dachterrasse: offene Rückseite nach Norden, Palmtraufe rundum, auf dem Dach Kissen und Lichter am Rand. */
function cafe(k: Kit): void {
  const H = 2.9, N = new Frame([88, 0, 3], NORTH), W = new Frame([54, 0, 3], WEST), O = new Frame([88, 0, 18], EAST), C = ['#e8b23a', '#d9743f', '#f2e6cc', '#2f8f94'];
  for (const [f, w] of [[N, 34], [W, 15], [O, 15]] as const) {
    for (let a = 0; a <= w + 0.01; a += w / Math.round(w / 3)) k.tube('teak', [f.p(a, 0, 0.14), f.p(a, H, 0.14)], 0.13, 9, '#a87a4e');
    const n = Math.round(w / 3), s = w / n;
    for (let i = 0; i < n; i++) {
      const g = f.at(i * s, 0, 0.02), t = i % 4;
      if (t === 1) { k.box('dark', g, 0.2, s - 0.2, 0.9, 2.4, 0, 0.03, '#3a2618', 'b'); k.box('glow', g, 0.24, s - 0.24, 0.95, 2.34, 0.03, 0.035, '#7a4a20', 'bltru'); k.box('teak', g, 0.1, s - 0.1, 0.78, 0.92, 0, 0.5, '#a8764a', 'b'); for (let j = 0; j < 5; j++) ball(k, g.p(0.5 + j * 0.45, 1.02, 0.34), 0.09, BUNT[(i + j) % 5]!); }
      else if (t === 3) batik(k, g.p(0.25, 2.55, 0.12), g.p(s - 0.25, 2.55, 0.12), 2.1, [C[i % 4]!, '#f2e6cc', C[(i + 1) % 4]!], 0.08);
      else { k.box('weave', g, 0.1, s - 0.1, 0.1, 2.5, 0, 0.05, '#d9b880', 'b'); if (t === 2) makramee(k, g.p(0.6, 2.3, 0.14), g.p(s - 0.6, 2.3, 0.14), 1.5); }
    }
    grasfranse(k, f, -0.2, w + 0.2, H - 0.02, 0.9, 0.42);
  }
  placeSign(k, 'phangan', O, 7.5, 1.7, 2.6, 'kafae', { d: 0.24 });
  // Dachterrasse: niedrige Mauer aus Kissen am Nordrand, Lichter
  for (let x = 57; x < 87; x += 4.4) kissenkreis(k, x, 3, 4.9, 4, 0.9, BUNT, Math.round(x) % 2 === 0);
  const P: P3[] = [54.4, 65.6, 76.6, 87.6].map((x) => [x, 5.7, 3.4]);
  for (const p of P) k.tube('bambooPole', [[p[0], 3, p[2]], [p[0], 5.8, p[2]]], 0.05, 7, '#cfae6e');
  for (let i = 0; i < 3; i++) lightChain(k, P[i]!, P[i + 1]!, 0.5, { gap: 0.6, every: 6, power: 0.5, halo: 0.2 });
  // Dampfsauna aus Lehm neben der Schleuder, aus der der Dampf schießt
  dampfkuppel(k, 101.4, 0, 6.4, 2.5, 312);
  const x = 96, z = 11;
  for (const [h, w, s] of [[1.4, 2.2, 1], [4, 2.8, 0.85], [7, 3.6, 0.65], [10.4, 5, 0.42]] as const) dunst(k, x, h, z, w, 4.4, s);
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.2832; ball(k, [x + Math.cos(a) * 2.3, 0.02, z + Math.sin(a) * 2.3], 0.2, i % 2 ? '#c9b89a' : '#b39f80', 'limestone', 7, 0.4); }
  for (let i = 0; i < 9; i++) k.halo([x + i * 1.4, 1.5 + i * 1.5, z + i * 0.25], 1.2 - i * 0.07, i % 2 ? '#fff0d8' : '#ffd9a0', 0.55 - i * 0.045);
  eisfass(k, 92.2, 0, 5.2, 0.62, 3); eisfass(k, 93.8, 0, 4.4, 0.62, 4); topf(k, 90.4, 0, 5, 0.32, 2, 'banane');
}

function dorf(k: Kit): void {
  // Garten mit Bodenkissen zwischen Café und Promenade
  for (const [x, z, n] of [[47, 47.6, 7], [46, 58, 8], [53.6, 61.6, 6]] as const) if (F(x, z) > 2) { kissenkreis(k, x, 0, z, n, 1.55, BUNT); }
  const M: P3[] = [[43.8, 3.4, 44.6], [56.6, 3.4, 50.4], [57.2, 3.4, 64.4], [43.4, 3.4, 62]];
  for (const p of M) k.tube('bambooPole', [[p[0], -0.1, p[2]], [p[0], 3.5, p[2]]], 0.06, 7, '#cfae6e');
  for (let i = 0; i < 4; i++) { lightChain(k, M[i]!, M[(i + 1) % 4]!, 0.55, { gap: 0.62, every: 6, power: 0.5, halo: 0.2 }); }
  for (const [i, j] of [[0, 2], [1, 3]] as const) { pennants(k, M[i]!, M[j]!, 0.5, BUNT); papierlaterne(k, [50.2, 2.9, 55.4], 0.1 + i * 0.5, 0.34, '#ffe2b0', 0.8); }
  makramee(k, [43.4, 2.5, 47.6], [43.4, 2.5, 51], 1.9);
  for (const z of [47.6, 51]) k.tube('bambooPole', [[43.4, -0.1, z], [43.4, 2.6, z]], 0.05, 7, '#cfae6e');
  // Saftbar im Bogen der Kehre
  saftbar(k, 53.4, 0, 78, 3);
  placeSign(k, 'phangan', at(56.6, 0, 81, 60), 0, 1.0, 1.7, 'nam', { d: 0, thick: 0.08 });
  for (const e of [-0.6, 0.6]) k.tube('teak', [at(56.6, 0, 81, 60).p(e, 0, -0.04), at(56.6, 0, 81, 60).p(e, 1.7, -0.04)], 0.05, 7, '#8a6442');
  // Offene Yoga-Shala im Nordosten, kleine Teerunde im Südwesten, Klangraum südlich des Beckens
  shala(k, at(90, 0, 40.4, 0), 9.6, 7.4, { seed: 3 });
  shala(k, at(52, 0, 104.6, 180), 9.6, 7.6, { seed: 5, innen: 'kissen', stoff: ['#2f8f94', '#b0486a', '#f2e6cc'] });
  shala(k, at(89.4, 0, 88.6, 180), 8.4, 7.2, { seed: 8, innen: 'kissen', stoff: ['#7a4a8a', '#e8b23a', '#f2e6cc'], rise: 3 });
  // Am Eisbecken: Fässer, Handtuchleiter, Schilfwand
  for (const [x, z, i] of [[100.6, 62.8, 1], [101.2, 64.6, 2], [80.4, 69.4, 5]] as const) if (F(x, z) > 0.4) eisfass(k, x, 0, z, 0.6, i);
  // Pfosten für den Hängemattengarten im Süden
  for (const [ax, az, bx, bz] of [[62.4, 97.4, 66.2, 100], [61.6, 101.6, 66, 103.4], [85.2, 98.4, 89.4, 101], [90.8, 100.4, 94.8, 98]] as const) {
    for (const [x, z] of [[ax, az], [bx, bz]] as const) k.tube('palmTrunk', [[x, -0.1, z], [x, 2.6, z]], [0.14, 0.1], 9, '#a08a6c');
  }
  // Das Netz, das in die Luft wirft: geknüpftes Tuch im Holzring
  const x = 104, z = 111, n = 24;
  k.tube('teak', Array.from({ length: n + 1 }, (_, i): P3 => [x + Math.cos((i / n) * 6.2832) * 2.1, 0.06, z + Math.sin((i / n) * 6.2832) * 2.1]), 0.1, 7, '#8a5a38', { cap: false });
  for (let i = 0; i < n; i++) { const a = -(i / n) * 6.2832, b = -((i + 1) / n) * 6.2832; for (let j = 0; j < 5; j++) { const V = (w: number, r: number): P3 => [x + Math.cos(w) * r * 2.02, 0.03 + r * 0.04, z + Math.sin(w) * r * 2.02], r0 = j / 5, r1 = (j + 1) / 5; k.poly('cloth', [V(a, r0), V(a, r1), V(b, r1), V(b, r0)], [[0, 0], [1, 0], [1, 1], [0, 1]], BUNT[(j + Math.floor(i / 4)) % 5]!, { normal: [0, 1, 0], shadow: false }); } }
  for (let i = 0; i < 9; i++) k.halo([x + i * 0.9, 1.4 + i * 1.3, z + i * 0.8], 1.1 - i * 0.07, i % 2 ? '#e09ab0' : '#ffd9a0', 0.55 - i * 0.045);
  // Bäume
  for (const [a, b, h] of [[44.4, 40.6, 3.4], [58, 69.6, 3.2], [96.6, 47.8, 0], [82, 41.6, 3.2], [98.4, 74, 0], [84.4, 81, 3.4], [66, 85, 0], [60.4, 93.6, 3.4], [43.6, 97.6, 3.4], [95.8, 84, 3.2], [59.4, 34, 3.2], [45, 14.6, 3.2]] as const) if (h && F(a, b) > 1.3 && belegt(a, b) > 1.6) frangipani(k, a, 0, b, h, a);
  for (const [a, b, h] of [[48.6, 40.8, 11], [42.6, 54.4, 10], [58.6, 57.2, 9.5], [48.6, 72.4, 12], [45.6, 79.4, 10.5], [84, 32, 11.5], [96.4, 31, 10], [62.4, 94.6, 11], [45, 107, 12], [58.8, 99, 10], [84.4, 92.4, 11], [94.6, 92, 12], [94.6, 104, 10], [104.4, 72, 0], [50, 12.6, 11], [106, 104.4, 11], [40.4, 42, 12.5], [47.4, 66.4, 11.4], [56.8, 45, 0], [40, 104, 11.4], [51, 95.4, 10], [47.6, 116, 10.6], [88, 104.6, 9.6], [82.6, 97, 0], [80.4, 38, 10], [99.6, 86, 11.4], [58, 83, 0], [51, 27.6, 0], [57.4, 28, 0], [48.4, 20.6, 10]] as const) if (h && F(a, b) > 1 && belegt(a, b) > 1.4) coconut(k, a, 0, b, h, a + b, undefined, 0.2);
  for (const [a, b] of [[41.4, 66.6], [58.4, 74], [83.4, 84.6], [47.4, 112], [92.6, 81.4], [99, 48.4]] as const) if (F(a, b) > 1.2 && belegt(a, b) > 1.4) bananaPlant(k, a, 0, b, 2.6, a);
  for (const [a, b, s] of [[41, 60.8, 0.9], [57.8, 48.6, 0.5], [62.4, 78.6, 0], [80.6, 50.6, 0.7], [99.4, 69.2, 0.6], [57, 112.4, 0.8], [44.6, 36, 0.8]] as const) if (s && F(a, b) > s + 0.3) boulder(k, a, -0.1, b, s, a, 'limestone');
}

// --- Terrassen und Rampen -------------------------------------------------------------------------------------------------------------------

function terrassen(k: Kit): void {
  const y = 3;
  // Kleine Shala: das Palmdach selbst ist die Rampe, an den Giebeln sieht man hinein
  for (const [z, n] of [[52, NORTH], [72, SOUTH]] as const) {
    const f = new Frame([141, y, z], n);
    k.poly('dark', [f.p(-3.6, 0, 0.03), f.p(3.6, 0, 0.03), f.p(0, 1.66, 0.03)], [[0, 0], [1, 0], [0.5, 1]], '#3a2618');
    for (const e of [-1, 1]) { k.tube('teak', [f.p(e * 5, 0, 0.1), f.p(0, 2.24, 0.1)], 0.12, 8, '#a87a4e'); k.tube('teak', [f.p(e * 1.9, 0, 0.1), f.p(e * 1.9, 1.34, 0.1)], 0.07, 7, '#93683f'); }
    ball(k, f.p(0, 1.1, 0.2), 0.2, '#ffcf90', 'glow', 9);
  }
  for (const e of [-1, 1]) k.quad('thatch', e < 0 ? [[135.96, y + 0.012, 52], [135.96, y + 0.012, 72], [141, y + 2.212, 72], [141, y + 2.212, 52]] : [[146.04, y + 0.012, 72], [146.04, y + 0.012, 52], [141, y + 2.212, 52], [141, y + 2.212, 72]], '#b0935f', [0, 0], { shadow: false });
  k.tube('thatch', Array.from({ length: 11 }, (_, i): P3 => [141, 5.28, 52 + 2 * i]), 0.24, 8, '#927b58');
  for (const [z, w] of [[44, 90], [80, 90], [31, 84]] as const) kissenkreis(k, 145.6, y, z, 6, 1.35, BUNT, w === 90);
  for (const [z, i] of [[37.6, 1], [86.6, 2]] as const) { parasol(k, 147, y, z, 1.8, 'thatch', i); daybed(k, 146.2, y, z + 1.4, 270, '#f2ead8'); daybed(k, 146.2, y, z - 1.4, 270, BUNT[i]!); }
  for (const z of [22.4, 98]) { topf(k, 148.4, y, z, 0.4, z, 'banane'); topf(k, 147, y, z + 0.8, 0.28, z + 1, 'bluete'); }
  for (const z of [48.4, 75.6]) klangschale(k, 143.6, y, z, 0.42, '#b0486a');
  bougainvillea(k, [149.6, y, 18.6], [149.6, y, 29], 1.1, 3); bougainvillea(k, [149.6, y, 91], [149.6, y, 101.6], 1.1, 4);
}

function rampen(k: Kit): void {
  const R: readonly (readonly [Quarter, number, number])[] = [[Q('south', 7), 3, 50], [Q('north', 121), 3, 50], [Q('south', 24), 54, 88], [Q('north', 112), 56, 92], [Q('west', 127), 18, 102], [Q('east', 112), 20, 45], [Q('east', 112), 79, 100], [Q('west', 144), 0.5, 18], [Q('west', 144), 102, 127.5]];
  R.forEach(([q, a, b], i) => rampWear(k, q, a + 0.4, b - 0.4, i + 61, 0));
  // Rückseiten der Podeste: Trockenmauer mit Ranken, damit nirgends ein nackter Kasten steht
  for (const [x0, x1, z] of [[3, 50, 0.32], [3, 50, 127.68]] as const) stoneWall(k, [x0, z], [x1, z], 3, 0.42, 'paras', 0.36);
  for (const [x, z] of [[4.4, 1.2], [26, 1.2], [48.6, 1.2], [4.4, 126.8], [27, 126.8], [48.6, 126.8]] as const) topf(k, x, 3, z, 0.34, x + z, 'bluete');
  for (const [f, w] of [[new Frame([50.02, 0, 7], EAST), 7], [new Frame([50.02, 0, 128], EAST), 7], [new Frame([2.98, 0, 0], WEST), 7], [new Frame([2.98, 0, 121], WEST), 7]] as const) bougainvillea(k, f.p(0.3, 0, 0.3), f.p(w - 0.6, 0, 0.3), 2.2, w + f.o[0]);
  // Dach über dem Hängemattendeck: schmale Laube am Südrand
  const S0 = new Frame([56, 3, 125.8], SOUTH);
  for (let a = 1; a < 36; a += 4.25) k.tube('bambooPole', [S0.p(a, 0, -0.4), S0.p(a, 2.7, -0.4)], 0.06, 7, '#cfae6e');
  for (let a = 1; a < 34; a += 4.25) haengematte(k, S0.p(a, 1.7, -0.4), S0.p(a + 4.25, 1.7, -0.4), 0.55, BUNT[Math.round(a) % 5]!, '#f2e6cc');
  lightChain(k, S0.p(1, 2.65, -0.4), S0.p(35, 2.65, -0.4), 0.2, { gap: 0.7, every: 8, power: 0.45, halo: 0.2 });
  // Beckenrand: Holzkranz
  const e = (x: number, z: number): number => 4.5 - Math.hypot(Math.max(0, Math.abs(x - 90) - 3.5), Math.max(0, Math.abs(z - 60.25) - 2.25));
  carpet(k, 'teakDeck', [79, 50.5, 101, 70], 0.013, (x, z) => Math.min(e(x, z) + 2.3, -e(x, z) - 0.2), { res: 0.45, tint: '#f0dcb8' });
}

// --- Meer und Ufer -------------------------------------------------------------------------------------------------------------------------------

function kueste(k: Kit): void {
  const l = (v: readonly (readonly [number, number, number])[]): number[] => v.flatMap(([a, b, s]) => Array.from({ length: Math.round((b - a) / s) }, (_, i) => a + i * s));
  const ufer = (x: number, z: number): number => (uferX(z) - x) * 0.9;
  meer(k, [...l([[-1300, -500, 200], [-500, -220, 70], [-220, -120, 20], [-120, -44, 9.5], [-44, 2, 2]]), 2], [...l([[-1300, -400, 180], [-400, -120, 28], [-120, 220, 5], [220, 420, 25], [420, 1500, 180]]), 1500], MEER_Y, ufer, 0.022);
  const zs = Array.from({ length: 74 }, (_, i) => -150 + i * 5.6);
  beach(k, zs.map((z): [number, number] => [z > -6 && z < 134 ? -15.9 : uferX(z) + 9.2, z]), zs.map((z): [number, number] => [uferX(z), z]), 0.004, MEER_Y - 0.03);
  // Steg: Pfähle, Laternen, Kissen am Ende
  pilings(k, -42, 58, -16, 70, 0, -4, 3);
  for (const [x, z] of [[-41.4, 58.6], [-41.4, 69.4], [-31, 58.4], [-36.6, 69.6], [-26, 69.6], [-20, 58.4], [-20, 69.6]] as const) { k.tube('teak', [[x, -0.4, z], [x, 2.6, z]], 0.09, 8, '#8a6442'); papierlaterne(k, [x, 2.6, z + 0.26], 0.05, 0.24, '#ffcf90', 0.8); k.tube('teak', [[x, 2.55, z], [x, 2.55, z + 0.3]], 0.03, 6, '#8a6442'); }
  // Im Süden bleibt eine Lücke, dort kommt das Bojentau an
  for (const [a, za, b, zb] of [[-41.4, 58.6, -31, 58.4], [-31, 58.4, -20, 58.4], [-41.4, 69.4, -36.6, 69.6], [-26, 69.6, -20, 69.6]] as const) pennants(k, [a, 2.6, za], [b, 2.6, zb], 0.4, BUNT);
  // Festgemachte Boote neben dem Steg, Hängekörbe an seinen Pfosten
  for (const [i, [x, z, w]] of ([[-27.5, 55.6, 84], [-36.6, 73, 97], [-24.6, 73.4, 82]] as const).entries()) longboat(k, at(x, MEER_Y + 0.05, z, w), { len: 7 + (i % 2) * 1.6, tint: ['#8c5f3c', '#a8743f', '#e8e2d0'][i]!, band: ['#c9502f', '#2f8f94', '#d9743f'][i]!, canopy: null });
  for (const [x, z, e] of [[-31, 58.4, 1], [-41.4, 69.4, -1], [-26, 69.6, -1], [-20, 58.4, 1], [-20, 69.6, -1]] as const) k.fundus('farn_b', [x, 1.75, z - e * 0.24], { dreh: x * 31, mass: 1.15, farbe: [1.25, 1.4, 1.1] });
  kissenkreis(k, -38.4, 0, 60.8, 6, 1.2, BUNT);
  daybed(k, -36, 0, 68.6, 270, '#f2ead8'); klangschale(k, -40.4, 0, 67.6, 0.36, '#2f8f94');
  // Zen-Felsen im flachen Wasser, Steintürme obenauf
  for (const [x, z, s] of [[-31, 22, 2.4], [-35.4, 26, 1.5], [-29, 17, 1.1], [-46, 40, 2.8], [-50, 45, 1.6], [-33, 104, 2.6], [-38, 109, 1.7], [-30, 112, 1], [-58, 66, 1.9], [-28, 45, 0.9], [-29, 84, 1.2], [-60, 4, 3.4], [-66, 9, 2], [-34, 138, 2.6], [-32, -14, 2.4]] as const) { boulder(k, x, -1.1, z, s, Math.round(x * 3 + z), 'limestone'); if (s > 2.2) steinmann(k, x, -1.1 + s * 0.68, z, s * 0.3, z); }
  for (const [x, z] of [[-27, 52], [-44, 76], [-52, 90]] as const) buoy(k, x, MEER_Y + 0.1, z, 0.3, '#d9743f');
}

export function dressSriThanu(k: Kit, built: BuiltLevel): void {
  boden(k);
  strand(k);
  cafe(k);
  dorf(k);
  terrassen(k);
  rampen(k);
  kueste(k);
  for (const id of ['S-CAFEG', 'S-PLATZG', 'S-SMOOTHIE', 'S-MATTENG', 'S-SHALAG', 'S-BECKENG']) leadTo(k, built, id, { mat: 'teakDeck', tint: '#f0dcb8', width: [2.4, 1.3], line: '#f7ead0', lengthM: 5 });
}
