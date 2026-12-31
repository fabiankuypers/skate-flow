/**
 * src/look/weit/sriThanu.ts: Berg, Palmdach-Shalas und Zen-Felsen (Geometrie in src/levels/weit/sriThanu.ts). Die Shalas stehen auf
 * bewachsenen Felssockeln in einem Tal voller Palmen und Dunst; hinter dem Aussichtspunkt steigt der Berg mit bunten Bungalows weiter.
 */
import type { BuiltLevel } from '../../levels/types';
import { BERG, ENERGIE, FELSENDE, HANG, hangHoehe } from '../../levels/weit/sriThanu';
import { EAST, Frame, NORTH, SOUTH, WEST, scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { ball, lightChain, pennants } from '../ortBau';
import { carpet, grasfranse, inRect, laneField, steilwand, strauch, strecke, topf, wob } from '../ortBauBali';
import { batik, kissenkreis, palmdach, pavillon, klangschale, makramee, mandala, papierlaterne, shala, steinmann, tuch, zensand } from '../ortBauThanu';
import { tuft } from '../parts';
import { MEER_Y, uferX } from '../themes/sriThanuDress';
import { hills } from '../town';
import { at, bungalow, daybed, parasol } from '../tropenBau';
import { bananaPlant, boulder, coconut, farCoconut, frangipani, jungleWall } from '../tropenFlora';
import { dunst } from '../wasser';
import { felsgruen, felsmantel, flaeche, karstturm, leinenSchmuck, seilbock, type Rechteck } from './bau';

const BUNT = ['#e8b23a', '#d9743f', '#b0486a', '#2f8f94', '#f2e6cc', '#7a4a8a'] as const;
const weich = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Höhe des Geländes außerhalb der Fahrflächen: flaches Tal, im Osten der große Berg. */
const hoehe = (x: number, z: number): number => {
  const w = 1.6 * Math.sin(x * 0.05 + z * 0.03) + 1.1 * Math.sin(z * 0.09 - x * 0.02);
  const grat = 1 - 0.86 * weich(60, 230, Math.abs(z - 60 - 14 * Math.sin(x * 0.02))) + 0.13 * Math.sin(z * 0.047 + x * 0.013) + 0.07 * Math.sin(z * 0.113 - x * 0.03);
  const ost = (35 * weich(243, 292, x) + 0.42 * Math.max(0, x - 262) * (1 - 0.6 * weich(360, 446, x))) * Math.max(0.12, grat) + w * weich(246, 300, x) * 1.6;
  const rand = 9 * weich(36, 150, Math.abs(z - 60) - 78) * weich(20, 160, x);
  return Math.max(0, ost) + rand - 0.1;
};

/** Bewaldete Landzungen im Nordwesten und Südwesten: steigen vom Strand weich an und schließen im Osten an das Tal an. */
const landzunge = (x: number, z: number): number => {
  const u = x - uferX(z), m = weich(-60, -14, x), tal = hoehe(-14, z) + 10 * (weich(-150, -300, z) + weich(278, 420, z)), an = weich(-150, -205, z) + weich(200, 255, z);
  if (u < 6) return -3;
  return ((16 * weich(0, 70, u) + 1.4 * Math.sin(x * 0.07 + z * 0.05) * weich(6, 30, u) + 0.6) * (1 - m) + Math.max(0, tal) * m) * an - 0.04;
};

/** Gelände als Gitter mit weichen Normalen. */
function gelaende(k: Kit, xs: readonly number[], zs: readonly number[], h: (x: number, z: number) => number, mat: 'grass' | 'hillGreen', tint: Tint): void {
  tuch(k, mat, xs.length - 1, zs.length - 1, (i, j) => [xs[i]!, h(xs[i]!, zs[j]!), zs[j]!], () => [0, 1, 0], (i, j) => scale(tint, 0.86 + 0.16 * Math.sin(i * 1.7 + j * 2.3)), { uv: 5, shadow: false });
}
const reihe = (a: number, b: number, s: number): number[] => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s);

function tal(k: Kit): void {
  const r = rng(909), wald = '#b2b79c';
  gelaende(k, reihe(-14, 262, 12), reihe(-150, -0.02, 15), hoehe, 'grass', wald);
  gelaende(k, reihe(-14, 262, 12), reihe(128.02, 278, 15), hoehe, 'grass', wald);
  gelaende(k, reihe(150, 206, 14), reihe(-0.02, 18, 9), () => -0.06, 'grass', wald); gelaende(k, reihe(150, 206, 14), reihe(102, 128.02, 13), () => -0.06, 'grass', wald);
  gelaende(k, reihe(206, 246, 10), reihe(-0.02, 18, 9), () => -0.06, 'grass', wald); gelaende(k, reihe(206, 246, 10), reihe(102, 128.02, 13), () => -0.06, 'grass', wald);
  gelaende(k, reihe(246, 446, 10), reihe(-150, 278, 12), (x, z) => (x < 247 && z > 16 && z < 104 ? BERG - 0.1 : z > 14 && z < 106 && x < 276 ? Math.max(hoehe(x, z), BERG - 0.1 + (x - 246) * 0.12) : hoehe(x, z)), 'grass', wald);
  // Sand unter der Naht zwischen Strand und Tal, sonst klaffen dort Löcher
  for (const [a, b, u, v] of [[-40, 0, -21, -21], [0, 6, -21, -16], [121, 128, -16, -21], [128, 170, -21, -21]] as const) k.quad('sand', [[v, -0.3, b], [-1, -0.1, b], [-1, -0.1, a], [u, -0.3, a]], '#ffffff', [0, a], { shadow: false });
  // Strandstreifen vor dem Tal
  for (const [a, b] of [[-150, -0.02], [128.02, 200]] as const) for (let z = a; z < b - 1; z += 6) { const e = Math.min(b, z + 6), X = (q: number): number => uferX(q) + 9.4; k.quad('sand', [[X(e), -0.02, e], [Math.max(X(e) + 4, -2 + 3 * Math.sin(e * 0.2)), -0.02, e], [Math.max(X(z) + 4, -2 + 3 * Math.sin(z * 0.2)), -0.02, z], [X(z), -0.02, z]], '#ffffff', [0, z], { shadow: false }); }
  // Palmenhain: dicht am Rand des Dorfs, dazwischen Bananen und Büsche; die Dächer und Leinen darüber bleiben frei
  const sockel: readonly Rechteck[] = [...N, ...SUED], frei = (x: number, z: number, m: number): boolean => sockel.every((q) => x < q.x0 - m || x > q.x1 + m || z < q.z0 - m || z > q.z1 + m);
  for (let i = 0; i < 540; i++) {
    const nord = i % 2 === 0, x = -8 + r() * 250, z = nord ? -2.6 - r() ** 1.4 * 80 : 130.6 + r() ** 1.4 * 84, g = hoehe(x, z), q = r();
    if (x < uferX(z) + 12 || !frei(x, z, 4.6) || (Math.abs(x - 85) < 20 && (nord ? z > -9 : z < 134))) continue;
    // Nah an den Dächern bleiben die Kronen unter der Kante
    const hoch = !frei(x, z, 12) || (x > 100 && (nord ? z > -40 : z < 164)) ? 7.5 : 10 + r() * 7;
    const nah = Math.abs(z - 64) < 86;
    if (q < 0.4) { if (nah) coconut(k, x, g, z, hoch, i, undefined, 0.16); else farCoconut(k, x, g, z, hoch + 2, i); }
    else if (q < 0.56 && nah) bananaPlant(k, x, g, z, 2.4 + r() * 1.4, i); else strauch(k, x, g, z, 1.6 + r() * 2.6, i, q < 0.62 ? 'bougain' : q < 0.76 ? 'fern' : 'broad', nah ? undefined : 1);
  }
  for (const [x0, x1, z] of [[2, 52, -2], [104, 148, -1.6], [2, 54, 129.8], [96, 148, 129.6]] as const) for (let x = x0; x < x1; x += 1.5 + r()) strauch(k, x, 0, z < 0 ? z - r() * 2.4 : z + r() * 2.4, 0.9 + r() * 0.9, Math.round(x * 9), r() < 0.2 ? 'bougain' : r() < 0.4 ? 'fern' : 'broad');
  jungleWall(k, [[258, -84], [120, -92], [16, -90]], 4, 11, 61, 0.7); jungleWall(k, [[16, 214], [120, 218], [258, 212]], 4, 11, 62, 0.7);
  for (const [x, y, z, w, h, s] of [[130, 5, -4, 60, 8, 0.2], [200, 7, 10, 70, 10, 0.24], [190, 7, 112, 70, 10, 0.22], [120, 5, 168, 60, 8, 0.2], [60, 4, -52, 70, 8, 0.18]] as const) dunst(k, x, y, z, w, h, s);
  // Landzungen: runde Felsen und Palmen dort, wo die Bucht endet
  for (const [cx, cz, s] of [[-54, -132, 1], [-84, -170, 2], [-30, -104, 3], [-58, 236, 4], [-92, 274, 5], [-34, 206, 6]] as const) for (let i = 0; i < 7; i++) boulder(k, cx + (r() - 0.5) * 34, MEER_Y - 0.4, cz + (r() - 0.5) * 22, 2 + r() * 4.6, s * 10 + i, 'limestone');
  gelaende(k, reihe(-150, -14, 17), reihe(-420, -150, 27), landzunge, 'grass', wald); gelaende(k, reihe(-150, -14, 17), reihe(200, 470, 27), landzunge, 'grass', wald);
  gelaende(k, reihe(-14, 262, 23), reihe(-420, -150, 27), (x, z) => hoehe(x, z) + 10 * weich(-150, -300, z), 'grass', wald); gelaende(k, reihe(-14, 262, 23), reihe(278, 470, 24), (x, z) => hoehe(x, z) + 10 * weich(278, 420, z), 'grass', wald);
  // Dichter Bewuchs auf den Landzungen
  for (let i = 0; i < 200; i++) { const nord = i % 2 === 0, z = nord ? -112 - r() * 150 : 206 + r() * 150, x = uferX(z) + 9 + r() ** 1.3 * 150; strauch(k, x, (x < -14 ? landzunge(x, z) : hoehe(x, z)) - 1.4, z, 4.6 + r() * 4.8, i + 900, r() < 0.12 ? 'bougain' : 'broad'); }
  for (let i = 0; i < 122; i++) { const nord = i % 2 === 0, z = nord ? -100 - r() * 180 : 210 + r() * 180, x = uferX(z) + 12 + r() * 230; farCoconut(k, x, (x < -14 ? landzunge(x, z) : hoehe(x, z)) - 0.5, z, 9 + r() * 7, i + 500); }
  // Inseln draußen im Dunst
  for (const [x, z, g] of [[-196, -44, 13], [-222, -74, 9], [-186, -78, 7], [-250, 152, 15], [-226, 184, 10], [-262, 108, 8]] as const) karstturm(k, x, z, g, MEER_Y, Math.round(x - z));
  hills(k, 100, 60, 330, 660, (w) => (82 + 22 * Math.sin(w * 2 + 0.7) + 11 * Math.sin(w * 5)) * (1.05 * weich(5.02, 5.75, w) * weich(7.55, 6.85, w) - 0.05), 47, 'hillGreen', 288, 432);
  // Flache Höhen hinter den Landzungen: verdecken im Norden und Süden den harten Rand des fernen Meeres
  hills(k, 60, 60, 360, 700, (w) => (34 + 7 * Math.sin(w * 5 + 1)) * (1.05 * weich(8.41, 7.75, w) - 0.05), 48, 'hillGreen', 425, 482); hills(k, 60, 60, 360, 700, (w) => (34 + 7 * Math.sin(w * 5)) * (1.05 * weich(4.15, 4.8, w) - 0.05), 49, 'hillGreen', 238, 295);
}

const DACH = (x0: number, z0: number): Rechteck => ({ x0, z0, x1: x0 + 34, z1: z0 + 28 });
const N: readonly Rechteck[] = [{ x0: 206, z0: -20, x1: 240, z1: 7 }, DACH(160, -24), DACH(114, -36), DACH(68, -36)], SUED: readonly Rechteck[] = [DACH(206, 113), DACH(160, 116), DACH(114, 130), DACH(68, 133)];

/** Offene Halle unter einem befahrbaren Palmdach: Stämme, Flechtwände, Batik und warmes Licht, rundum eine tiefe geschwungene Traufe. */
function halle(k: Kit, r: Rechteck & { readonly y0: number; readonly y: number }, seed: number, frei: readonly (readonly [string, number, number])[]): void {
  const H = r.y - r.y0 - 0.04, q = rng(seed * 37 + 1), V = 0.12;
  const seiten = [['s', new Frame([r.x0 - V, r.y0, r.z1 + V], SOUTH), r.x1 - r.x0 + 2 * V], ['n', new Frame([r.x1 + V, r.y0, r.z0 - V], NORTH), r.x1 - r.x0 + 2 * V], ['w', new Frame([r.x0 - V, r.y0, r.z0 - V], WEST), r.z1 - r.z0 + 2 * V], ['o', new Frame([r.x1 + V, r.y0, r.z1 + V], EAST), r.z1 - r.z0 + 2 * V]] as const;
  for (const [, f, w] of seiten) {
    const n = Math.round(w / 3.4), s = w / n;
    for (let i = 0; i <= n; i++) k.tube('teak', [f.p(i * s, -0.3, 0.12), f.p(i * s, H * 0.5, 0.18), f.p(i * s, H - 0.32, 0.1)], [0.2, 0.16, 0.14], 8, '#a87a4e');
    for (let i = 0; i < n; i++) {
      const g = f.at(i * s + 0.2, 0, 0.02), b = s - 0.4, t = Math.floor(q() * 5);
      if (t === 0 || (t > 2 && (i + seed) % 3 === 0)) {
        // Offener Raum: hinten dunkel, eine Rattanlampe, davor ein halb zurückgezogener Vorhang
        k.quad('dunkelglas', [g.p(0, 0.1, 0.01), g.p(b, 0.1, 0.01), g.p(b, 2.7, 0.01), g.p(0, 2.7, 0.01)], '#2a1a0f', [0, 0], { shadow: false });
        for (const j of [0.33, 0.67]) k.box('teak', g, b * j - 0.04, b * j + 0.04, 0.1, 2.7, 0.01, 0.07, '#4a3220', 'b');
        k.box('teak', g, 0, b, 2.62, 2.76, 0.01, 0.12, '#6b4a30', 'b');
        k.tube('weave', [g.p(b * 0.5, 2.3, 0.42), g.p(b * 0.5, 2.16, 0.42), g.p(b * 0.5, 1.9, 0.42)], [0.06, 0.2, 0.26], 12, '#c79a5c');
        k.tube('glow', [g.p(b * 0.5, 1.97, 0.42), g.p(b * 0.5, 1.9, 0.42)], 0.17, 10, '#ffbc62', { shadow: false });
        k.halo(g.p(b * 0.5, 1.95, 0.5), 1.1, '#ffbc62', 0.35); k.lamp(g.p(b * 0.5, 1.7, 0.7), '#ffbc62', 26, 7);
        for (let j = 0; j < 5; j++) k.box('cloth', g, 0.02 + j * 0.13, 0.13 + j * 0.13, 0.25, 2.62, 0.06 + (j % 2) * 0.05, 0.1 + (j % 2) * 0.05, i % 2 ? '#efe4cc' : '#c9a27a', 'b');
      }
      else if (t < 2) { k.quad('glow', [g.p(0, 0.35, 0.01), g.p(b, 0.35, 0.01), g.p(b, 2.6, 0.01), g.p(0, 2.6, 0.01)], scale('#ffb868', 0.42), [0, 0], { shadow: false }); for (let j = 1; j < 5; j++) k.box('teak', g, (b * j) / 5 - 0.025, (b * j) / 5 + 0.025, 0.35, 2.6, 0.01, 0.06, '#7a5538', 'b'); k.box('teak', g, 0, b, 1.42, 1.48, 0.01, 0.07, '#7a5538', 'b'); }
      else if (t === 2) batik(k, g.p(0.1, 2.75, 0.16), g.p(b - 0.1, 2.75, 0.16), 2.3, [BUNT[Math.floor(q() * 4)]!, '#f2e6cc', BUNT[Math.floor(q() * 4)]!], 0.1, 3.2);
      else { k.box('weave', g, 0, b, 0.2, 2.7, 0, 0.05, '#dcbb84', 'b'); if (t === 4) makramee(k, g.p(0.4, 2.5, 0.16), g.p(b - 0.4, 2.5, 0.16), 1.6, '#f0e6cf', 0.3); }
    }
    // Umlaufende Veranda mit Geländer aus Seil
    k.box('teakDeck', f, -1.2, w + 1.2, -0.26, -0.02, -0.1, 1.5, '#ffffff', '');
    for (let a = 0; a <= w; a += w / Math.round(w / 2.6)) k.tube('teak', [f.p(a, -0.1, 1.4), f.p(a, 0.85, 1.4)], 0.05, 6, '#8a6442');
    for (const h of [0.45, 0.8]) k.tube('wire', [f.p(-1, h, 1.4), f.p(w + 1, h, 1.4)], 0.022, 5, '#e6d9bd', { cap: false });
    grasfranse(k, f, -0.9, w + 0.9, H - 0.05, 1.5, 0.72); grasfranse(k, f, -0.5, w + 0.5, H - 0.34, 1.0, 0.7);
    for (let a = 1.7; a < w; a += 6.8) papierlaterne(k, f.p(a, H - 1.1, 1.2), 0.1, 0.26, a % 2 > 1 ? '#ffd9a0' : '#fff0d0', 0.7);
  }
  // Sonnendeck auf dem Palmdach: gewebte Matte und Mandala zeigen den Weg, am ruhigen Rand sitzt man
  const y = r.y, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2, rand = inRect([r.x0, r.z0, r.x1, r.z1]);
  carpet(k, 'thatch', [r.x0, r.z0, r.x1, r.z1], y + 0.008, (x, z) => 2.6 - rand(x, z) + wob(x * 2, z * 2, 0.1), { res: 1.2, tint: '#b0935f' });
  mandala(k, mx, y, mz, 6.4, [BUNT[seed % 4]!, BUNT[(seed + 1) % 4]!, '#f2e6cc', BUNT[(seed + 2) % 4]!], 12 + (seed % 3) * 2);
  for (const [ecke, dx, dz] of frei) {
    const x = ecke.includes('o') ? r.x1 - dx : r.x0 + dx, z = ecke.includes('s') ? r.z1 - dz : r.z0 + dz;
    k.requisit(() => {
      kissenkreis(k, x, y + 0.11, z, 6, 1.2, BUNT);
      pavillon(k, x, y, z);
      const sx = ecke.includes('o') ? 1 : -1, sz = ecke.includes('s') ? 1 : -1;
      for (let i = 0; i < 7; i++) { const t = i / 6; k.fundus((['pachira_a', 'busch_a', 'farn_a', 'calathea_a', 'busch_c'] as const)[(i + seed) % 5]!, [x + sx * (i < 4 ? 2.9 : 2.7 - (i - 3) * 1.9), y, z + sz * (i < 4 ? -2.4 + t * 9 : 2.7)], { dreh: i * 77, mass: 1 + ((i * 7 + seed) % 5) * 0.16 }); }
      k.fundus('wicker_basket_01', [x - sx * 2.6, y, z + sz * 1.4], { dreh: 40, mass: 1.5 }); k.fundus('antique_ceramic_vase_01', [x - sx * 2.5, y, z + sz * 2.5], { dreh: 10, mass: 1.5 });
    });
  }
}

/** Firstwulst: das Palmdach wölbt sich zur Firstschiene hoch. */
function first(k: Kit, built: BuiltLevel, id: string, unten: number): void {
  const s = built.rails.find((e) => e.id === id)!;
  k.tube('thatch', s.points.map((p): P3 => [p.x, Math.max(unten - 0.3, p.y - 0.45), p.z]), 0.27, 9, '#a08656');
}

/** Felssockel unter einer Halle: Fels mit Ranken, am Fuß runde Blöcke und dichtes Grün. */
function sockel(k: Kit, r: Rechteck, y0: number, y1: number, seed: number, vor: number): void {
  const q = rng(seed * 13 + 1), mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2, lx = (r.x1 - r.x0) / 2, lz = (r.z1 - r.z0) / 2;
  felsmantel(k, r, y0, y1, seed, { amp: 2, notch: 1.2, gruen: 1.7, nass: -5, vor });
  felsgruen(k, r, y1, seed, 0.34, Math.min(9, (y1 - y0) * 0.4));
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * 6.2832, c = Math.cos(a), s = Math.sin(a), e = 1 / Math.max(Math.abs(c), Math.abs(s)), x = mx + c * e * lx + Math.sign(c) * (2.6 + q() * 2), z = mz + s * e * lz + Math.sign(s) * (2.6 + q() * 2);
    // Zum Dorf hin endet der Fuß an der Parkgrenze
    if (z > -2.6 && z < 130.6) continue;
    if (i % 3 === 0) boulder(k, x, y0 + 0.4, z, 1.8 + q() * 2.2, seed + i, 'limestone'); else strauch(k, x, y0 + 0.7, z, 2 + q() * 2.2, seed * 3 + i, q() < 0.15 ? 'bougain' : 'broad');
  }
}

function shalas(k: Kit, built: BuiltLevel): void {
  const E: readonly (readonly [string, readonly (readonly [string, number, number])[]])[] = [
    ['S-SHALAN1', [['no', 3.6, 3.4]]], ['S-SHALAN2', [['no', 3.6, 3.4], ['nw', 5, 3.4]]], ['S-SHALAN3', [['so', 3.6, 3.4]]], ['S-SHALAN4', [['no', 3.6, 3.4], ['nw', 5, 3.4]]],
    ['S-SHALAS1', [['so', 3.6, 3.4]]], ['S-SHALAS2', [['so', 3.6, 3.4], ['sw', 5, 3.4]]], ['S-SHALAS3', [['so', 3.6, 3.4], ['sw', 5, 3.4]]], ['S-SHALAS4', [['so', 3.6, 3.4], ['sw', 5, 3.4]]],
  ];
  E.forEach(([id, ecken], i) => {
    const f = flaeche(built, id), nord = i < 4, anbau = id !== 'S-SHALAN2', innen = { x0: f.x0 + 1.4, x1: f.x1 - 1.4, z0: f.z0 + (nord && anbau ? -9 : 1.4), z1: f.z1 + (!nord && anbau ? 9 : -1.4) };
    // Anbau mit hohem geschwungenem Palmdach auf der Bergseite
    if (anbau) {
      const g = new Frame([(f.x0 + f.x1) / 2, f.y0, nord ? f.z0 - 2 : f.z1 + 2], nord ? SOUTH : NORTH);
      for (let a = -9; a <= 9.1; a += 4.5) for (const d of [0, -7.4]) k.tube('teak', [g.p(a, -0.3, d), g.p(a, 1.6, d - 0.1), g.p(a, 3.6, d + (d ? 0.3 : -0.3))], [0.19, 0.15, 0.13], 9, '#a87a4e');
      k.box('teakDeck', g, -10.4, 10.4, -0.26, -0.02, -8.6, 0.8, '#ffffff', '');
      palmdach(k, g, 19, 7.4, 3.3, 4.3, 1.4);
      const m = g.p(-4.5, 0, -3.7), q = g.p(4.5, 0, -3.7);
      kissenkreis(k, m[0], m[1], m[2], 8, 1.8, BUNT); kissenkreis(k, q[0], q[1], q[2], 8, 1.8, BUNT);
      for (const a of [-6.7, 0, 6.7]) papierlaterne(k, g.p(a, 3.5, -3.7), 0.3, 0.34, '#ffd9a0', 0.9);
    }
    sockel(k, innen, -1, f.y0 - 0.2, 700 + i, 0.5);
    halle(k, f, i + 1, ecken);
  });
  for (const [id, y] of [['S-FIRSTN1', 31], ['S-FIRSTN2', 25], ['S-FIRSTN4', 12.5], ['S-FIRSTS1', 31], ['S-FIRSTS2', 24.5], ['S-FIRSTS3', 17.5], ['S-FIRSTS4', 11]] as const) first(k, built, id, y);
}

function aussicht(k: Kit): void {
  const O = BERG, r = rng(38), wege = laneField([strecke(218, 60, 240, 60, 5.4), strecke(227.4, 22, 227.4, 98, 4), strecke(238.6, 24, 238.6, 97, 3), strecke(218, 24, 218, 97, 1.6)]);
  carpet(k, 'sand', [218, 18, 246, 102], O + 0.008, (x, z) => -wege(x, z) + 0.5 + wob(x, z, 0.3), { res: 1.1, tint: '#fff2dc' });
  carpet(k, 'teakDeck', [218, 18, 246, 102], O + 0.014, (x, z) => 5 - Math.abs(z - 60) - Math.max(0, x - 236) * 9, { res: 1, tint: '#f2deb8' });
  mandala(k, 224.4, O, 60, 4.6, ['#b0486a', '#e8b23a', '#2f8f94', '#d9743f'], 12);
  // Inseln zwischen den Wegen: Schale, Kissen, Palmen, Liegen mit Blick aufs Meer
  for (const [x, z, h] of [[221.4, 25, 10], [221.6, 97.6, 11], [233.4, 49.6, 9.5], [233.4, 83, 10]] as const) if (h) coconut(k, x, O, z, h, x + z, 180, 0.26);
  kissenkreis(k, 221.6, O, 46.6, 7, 1.3, BUNT); kissenkreis(k, 221.6, O, 74.6, 7, 1.3, BUNT); kissenkreis(k, 233, O, 44, 6, 1.2, BUNT);
  zensand(k, 221.6, O, 34.4, 1.7, { stein: 0.5, seed: 4 });
  for (const [z, c] of [[84.4, '#f2ead8'], [87, '#e8b23a'], [89.6, '#f2ead8']] as const) daybed(k, 221.8, O, z, 270, c);
  parasol(k, 222.4, O, 85.7, 1.5, 'thatch', 3); parasol(k, 222.4, O, 88.4, 1.5, ['#f2ead8', '#d9743f'], 4);
  for (const [x, z, R] of [[233, 70.6, 0.44], [233.8, 71.6, 0.3], [232.6, 72, 0.22]] as const) klangschale(k, x, O, z, R, '#7a4a8a');
  for (const [x, z] of [[221.6, 40.4], [233.2, 31.6], [221.4, 80.6]] as const) frangipani(k, x, O, z, 3.4, x);
  for (let i = 0; i < 330; i++) { const x = 218.8 + r() * 26, z = 18.8 + r() * 82.4; if (wege(x, z) > 0.7) tuft(k, x, O, z, 0.2 + r() * 0.3, i, r() < 0.3 ? 'grass' : 'grassGreen'); }
  for (let i = 0; i < 24; i++) { const x = 220.6 + r() * 14, z = 21 + r() * 78; if (wege(x, z) > 1.5) strauch(k, x, O, z, 0.5 + r() * 0.5, i, r() < 0.5 ? 'bougain' : 'fern'); }
  // Tücher und Wimpel hinter dem Start, darunter die Ruhebank
  const M: P3[] = [40, 50, 70, 80].map((z) => [246.6, O + 7.4, z]);
  for (const p of M) k.tube('bambooPole', [[p[0], O - 0.2, p[2]], p], [0.1, 0.06], 8, '#cfae6e');
  for (const [a, b] of [[0, 1], [2, 3]] as const) { pennants(k, M[a]!, M[b]!, 0.5, BUNT); batik(k, [246.6, O + 6.6, M[a]![2] + 0.6], [246.6, O + 6.6, M[b]![2] - 0.6], 2.8, a ? ['#2f8f94', '#f2e6cc', '#5fb6a8'] : ['#d9743f', '#e8b23a', '#f2e6cc'], 0.5); }
  pennants(k, M[1]!, M[2]!, 1.2, BUNT);
  for (const p of M) papierlaterne(k, [p[0] - 0.3, p[1] - 0.1, p[2]], 0.2, 0.3, '#ffd9a0', 0.8);
  // Tor aus Bambus am Beginn der Wimpelleine: weit genug, dass der Blick aufs Meer frei bleibt
  for (const e of [-1, 1]) for (const d of [0, 0.34]) k.tube('bambooPole', [[230.4 + d, O - 0.1, 60 + e * 5.2], [230.4 + d, O + 4.2, 60 + e * 5], [230.4 + d, O + 6.6, 60 + e * 3.6]], 0.08, 8, '#cfae6e');
  for (const [a, h] of [[3.6, 6.6], [2.6, 7.3]] as const) { k.tube('bambooPole', [[230.57, O + h - 0.2, 60 - a], [230.57, O + h + 0.2, 60], [230.57, O + h - 0.2, 60 + a]], 0.06, 7, '#d9b878'); }
  pennants(k, [230.57, O + 6.4, 56.4], [230.57, O + 6.4, 63.6], 0.5, BUNT);
  for (const e of [-1, 1]) papierlaterne(k, [230.57, O + 5.3, 60 + e * 4.4], 0.1, 0.3, '#ffd9a0', 0.8);
  seilbock(k, 228, O, 43.2, 3.4, 0);
  // Rand der Holzbahn: Kübel mit dichtem Grün, Laternen, Matten; die Mitte bleibt frei
  const q = rng(77);
  for (const e of [-1, 1]) for (let x = 219.4; x < 238; x += 2.3 + q() * 1.1) {
    const z = 60 + e * (6 + q() * 0.7);
    k.fundus((['pachira_a', 'busch_a', 'calathea_a', 'farn_a', 'busch_c', 'anthurium_a'] as const)[Math.floor(q() * 6)]!, [x, O, z], { dreh: q() * 360, mass: 1.1 + q() * 0.9 });
    k.fundus((['busch_b', 'farn_b', 'bodendecker_a', 'busch_d'] as const)[Math.floor(q() * 4)]!, [x + 0.7, O, z + e * (0.8 + q() * 0.9)], { dreh: q() * 360, mass: 1 + q() });
  }
  for (const e of [-1, 1]) for (const x of [220.2, 226.6, 236.4]) { const z = 60 + e * 5.7; k.block('teak', x, O, z, 0.28, 0.62, 0.28, '#7a5c40', x * 7); k.block('glow', x, O + 0.64, z, 0.2, 0.26, 0.2, '#ffc680', x * 7); if (k.nacht) k.lamp([x, O + 1.9, z - e * 0.4], '#ffb060', 58, 12); k.block('teak', x, O + 0.9, z, 0.34, 0.06, 0.34, '#5f4630', x * 7); k.halo([x, O + 0.78, z], 1.1, '#ffbf78', 0.3); }
  k.fundus('carved_wooden_elephant', [220.6, O, 66.2], { dreh: 200, mass: 2.4 }); k.fundus('antique_ceramic_vase_01', [220.4, O, 53.6], { dreh: 20, mass: 1.7 });
  k.fundus('wicker_basket_01', [234.6, O, 66.6], { dreh: 30, mass: 1.6 }); k.fundus('wooden_picnic_table', [233.4, O, 53], { dreh: 12, mass: 0.9 });
}

/** Masten der Energieleitung: Bambus mit weißen Isolatoren, am Einstieg zwei Kupferspulen als Tor. */
function energieleitung(k: Kit): void {
  const p = ENERGIE.points, boden = (x: number): number => (x < 127 ? 0 : x < 150 ? HANG.unten : x < HANG.x1 ? hangHoehe(x) : BERG);
  let weg = 0, naechste = 3;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!;
    weg += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    // Halfpipe, Rampe und ihre Kante bleiben frei.
    if ((weg < naechste && i !== p.length - 3) || b.x < 132) continue;
    naechste = weg + 13;
    const l = Math.hypot(b.x - a.x, b.z - a.z), q = [(b.z - a.z) / l, -(b.x - a.x) / l] as const, y = boden(b.x), h = b.y - 0.38;
    if (h - y > 1.4) for (const e of [-1, 1]) k.tube('bambooPole', [[b.x + q[0] * e * 0.75, y - 0.15, b.z + q[1] * e * 0.75], [b.x + q[0] * e * 0.1, h - 0.3, b.z + q[1] * e * 0.1]], [0.1, 0.07], 8, '#cfae6e');
    else k.tube('bambooPole', [[b.x, y - 0.1, b.z], [b.x, h - 0.2, b.z]], 0.06, 8, '#cfae6e');
    // Stahldorn mit zwei Porzellanglocken trägt die Leitung
    k.tube('galv', [[b.x, h - 0.42, b.z], [b.x, b.y - 0.05, b.z]], 0.028, 8, '#8e9498');
    if (h - y > 1.4) for (const u of [h - 0.12, h + 0.08]) k.tube('lack', [[b.x, u - 0.05, b.z], [b.x, u, b.z], [b.x, u + 0.035, b.z], [b.x, u + 0.09, b.z]], [0.085, 0.09, 0.05, 0.035], 18, '#7a4a2c');
  }
  for (const [i, R] of [[127, 1.5], [146, 1.5]] as const) {
    const o = p.reduce((a, b) => (Math.abs(b.x - i) < Math.abs(a.x - i) ? b : a));
    for (let j = 0; j < 4; j++) k.tube('paint', Array.from({ length: 33 }, (_, n): P3 => { const w = (n / 32) * 6.2832; return [o.x + (j - 1.5) * 0.12, o.y + 0.95 + Math.sin(w) * R, o.z + Math.cos(w) * R]; }).filter((e) => e[1] > 0), 0.035, 7, '#c9743a');
  }
}

function hang(k: Kit): void {
  const r = rng(56);
  // Bergflanken links und rechts der Wiese: Fels bis hinunter ins Tal
  const oben = (x: number): number => (x < HANG.x1 ? hangHoehe(x) : BERG) - 0.16;
  steilwand(k, [[262, 101], [246, 102.3], [218, 102.3], [178, 102.3], [150.2, 102.3]], -1, BERG, 341, { amp: 0.9, cell: 2.8, notch: 0.8, gruen: 1.3, oben });
  // Zwischen den Wänden und dem Osthang klafft sonst ein Keil bis zum Himmel
  steilwand(k, [[246.2, 116], [246.2, 101.4]], -1, BERG, 343, { amp: 0.5, cell: 2.8, notch: 0, gruen: 1.6, oben: (_x, z) => Math.min(BERG, (BERG * (114.6 - z)) / 12 + 0.8) });
  steilwand(k, [[246.2, 18.6], [246.2, 4]], -1, BERG, 344, { amp: 0.5, cell: 2.8, notch: 0, gruen: 1.6, oben: (_x, z) => Math.min(BERG, (BERG * (z - 5.4)) / 12 + 0.8) });
  steilwand(k, [[150.2, 17.7], [178, 17.7], [218, 17.7], [246, 17.7], [262, 19]], -1, BERG, 342, { amp: 0.9, cell: 2.8, notch: 0.8, gruen: 1.3, oben });
  felsgruen(k, { x0: 220, x1: 245, z0: 18, z1: 102 }, BERG - 0.6, 71, 0.16, 12);
  // Das große Blumen-Mandala liegt quer über der Wiese und ist noch vom Meer aus zu sehen
  mandala(k, 186, 0, 60, 25, ['#efe5cf', '#cf6f8b', '#dcb551', '#d5824f'], 16, (x) => hangHoehe(x) + 0.02);
  // Wiese: Blumen, Halme, am Rand Büsche; die Mitte bleibt zum Fahren offen
  for (let i = 0; i < 1500; i++) { const x = 151 + r() * 66, z = 18.8 + r() * 82.4, y = hangHoehe(x), a = Math.sin(x * 0.21) + Math.sin(z * 0.17 + x * 0.05); if (a < 0.1 && r() < 0.7) continue; tuft(k, x, y - 0.03, z, 0.16 + r() * 0.2, i, r() < 0.2 ? 'grass' : 'grassGreen'); if (r() < 0.5) ball(k, [x + 0.2, y + 0.16, z], 0.06, BUNT[i % 4]!, 'paint', 5); }
  for (let x = 152; x < 217; x += 2.2) for (const z of [18.9, 101.2]) if (r() < 0.7) strauch(k, x, hangHoehe(x) - 0.15, z, 0.7 + r() * 0.7, Math.round(x * 5 + z), r() < 0.45 ? 'bougain' : 'broad');
  for (const [x, z] of [[163, 20.4], [192, 20.2], [160, 99.6], [186, 99.8]] as const) coconut(k, x, hangHoehe(x) - 0.2, z, 8.6, x, 180, 0.3);
}

/** Bunte Bungalows am Berg, dazwischen Terrassen mit Shalas und Lichterketten. */
function bungalows(k: Kit): void {
  const r = rng(63), D = ['thatch', 'roofTile', 'thatch', 'corr'] as const, C = ['#e8b23a', '#5fa8a0', '#e0805a', '#d98aa4', '#efe0c4', '#8fb7c8'];
  const g = (x: number, z: number): number => (z > 14 && z < 106 && x < 276 ? Math.max(hoehe(x, z), BERG - 0.1 + (x - 246) * 0.12) : hoehe(x, z));
  [[258, 34], [259, 86], [270, 14], [272, 58], [271, 104], [284, 34], [286, 82], [280, -16], [282, 132], [300, 58], [300, 8], [302, 108], [296, -50], [298, 164], [318, 34], [318, 88]].forEach(([x, z], i) => {
    const y = g(x!, z!);
    bungalow(k, at(x!, y + 0.7, z!, 262 + (r() - 0.5) * 34), { seed: i + 1, roof: D[i % 4]!, tint: C[i % 6]!, raise: 1.5 });
    if (i % 3 === 0) topf(k, x! - 4, g(x! - 4, z! + 2), z! + 2, 0.36, i, 'bluete');
  });
  shala(k, at(256, g(256, 60) + 0.1, 66.4, 270), 11, 7, { seed: 21, h: 3.4 });
  const L: P3[] = [[254, g(254, 34) + 4.6, 34], [256, g(256, 47) + 4.4, 47], [256, g(256, 78) + 4.4, 78], [254, g(254, 88) + 4.6, 88]];
  for (const p of L) k.tube('bambooPole', [[p[0], p[1] - 5, p[2]], p], 0.06, 7, '#cfae6e');
  for (const [a, b] of [[0, 1], [2, 3]] as const) lightChain(k, L[a]!, L[b]!, 0.8, { gap: 0.8, every: 6, power: 0.6, halo: 0.3 });
  for (let i = 0; i < 660; i++) {
    const x = 249 + r() ** 1.25 * 170, z = -140 + r() * 400, y = g(x, z);
    if (x < 264 && z > 20 && z < 100) continue;
    if (r() < 0.2) farCoconut(k, x, y - 0.4, z, 8 + r() * 6, i + 40); else strauch(k, x, y - 1.2, z, 3.6 + r() * 4.4 + (x - 249) * 0.026, i, r() < 0.1 ? 'bougain' : 'broad');
  }
}

function felsen(k: Kit, built: BuiltLevel): void {
  for (const [i, id] of ['S-FELS1', 'S-FELS2'].entries()) {
    const f = flaeche(built, id), r = rng(90 + i), mx = (f.x0 + f.x1) / 2, mz = (f.z0 + f.z1) / 2, rand = inRect([f.x0, f.z0, f.x1, f.z1]);
    felsmantel(k, f, -3.4, f.y, 720 + i, { amp: 2.2, notch: 1.6, gruen: 0.7, vor: 0.7, ...(i ? { ecke: 2.4 } : {}) }); // am zweiten Fels führt eine Leine dicht an der Ecke vorbei
    felsgruen(k, f, f.y, 720 + i, 0.6, 2.4);
    for (let j = 0; j < 26; j++) { const a = (j / 26) * 6.2832 + r() * 0.3, q = 1.1 + r() * 0.2, s = 2 + r() * 3.6; boulder(k, mx + Math.cos(a) * ((f.x1 - f.x0) / 2) * q * 1.1, -1.4, mz + Math.sin(a) * ((f.z1 - f.z0) / 2) * q * 1.1, s, j + i * 20, 'limestone'); }
    // Runde Blöcke verdecken den Rücken der Rampe
    for (let j = 0; j < 7; j++) { const t = j / 6, s = 3.6 + r() * 1.6; if (i) boulder(k, f.x0 + 6 + (f.x1 - f.x0 - 8) * t, f.y - 0.6, f.z1 + 2.8, s, j + 71, 'limestone'); else boulder(k, f.x0 - 2.8, f.y - 0.6, f.z0 + 1 + (f.z1 - f.z0 - 2) * t, s, j + 61, 'limestone'); }
    // Geharkter Garten auf dem Fels, Ecken bewachsen
    zensand(k, mx + 4, f.y, mz - (i ? 5 : 0), i ? 6.4 : 8.6, { seed: 6 + i });
    carpet(k, 'grass', [f.x0, f.z0, f.x1, f.z1], f.y + 0.01, (x, z) => { const c = Math.hypot(Math.max(0, Math.abs(x - mx) - (f.x1 - f.x0) / 2 + 6.5), Math.max(0, Math.abs(z - mz) - (f.z1 - f.z0) / 2 + 6.5)); return Math.min(c - 4.4 + wob(x, z, 0.4), rand(x, z) - 0.25); }, { res: 0.9 });
    const X = i ? [[f.x1 - 2.4, f.z0 + 2.4], [f.x0 + 2.4, f.z0 + 2.4]] : [[f.x1 - 2.4, f.z0 + 2.6], [f.x1 - 2.6, f.z1 - 2.6]];
    X.forEach(([x, z], j) => { k.requisit(() => coconut(k, x!, f.y, z!, 7.6 + j, x! + z!, undefined, 0.24)); k.requisit(() => steinmann(k, x! - 2.6, f.y, z! + (j ? -2 : 2), 0.7, j + i * 3)); });
    k.requisit(() => kissenkreis(k, X[0]![0]! - 4.6, f.y, X[0]![1]! + 1.4, 6, 1.3, BUNT));
  }
  // Zen-Felsen ohne Weg, weiter draußen im Dunst
  for (const [x, z, s] of [[-150, 96, 9], [-160, 102, 6], [-141, 104, 4], [-172, -8, 10], [-162, -16, 6], [-118, -46, 7], [-110, -40, 4], [-104, 160, 8], [-113, 168, 5], [-230, 60, 13], [-218, 72, 7], [-72, -40, 4.4], [-60, 152, 4]] as const) {
    if (s < 5) boulder(k, x, -2.4, z, s, Math.round(x + z * 3), 'limestone'); else karstturm(k, x, z, s, MEER_Y, Math.round(x + z * 3));
  }
}

/** Felsen an beiden Enden des Strands: hier ist die Karte zu Ende (S-FELSN und S-FELSS). */
function felsende(k: Kit): void {
  const r = rng(515);
  for (const p of FELSENDE) for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1]!, [bx, bz] = p[i]!, n = Math.round(Math.hypot(bx - ax, bz - az) / 2.3), aus = p === FELSENDE[0] ? -0.9 : 0.9;
    for (let j = 0; j <= n; j++) { const t = j / n, x = ax + (bx - ax) * t; boulder(k, x, (x < -16 ? (x + 16) * 0.08 : 0) - 0.5, az + (bz - az) * t + aus, 1.9 + r() * 1.1, i * 20 + j, 'limestone'); }
  }
}

export function dressSriThanuWeit(k: Kit, built: BuiltLevel): void {
  felsende(k);
  tal(k);
  hang(k);
  energieleitung(k);
  aussicht(k);
  bungalows(k);
  shalas(k, built);
  felsen(k, built);
  leinenSchmuck(k, built, 'S-WIMPEL', { farben: BUNT, ab: 7.4 });
  leinenSchmuck(k, built, 'S-BAMBUS', { farben: ['#f2e6cc', '#e8b23a'], laternen: '#ffd9a0', alle: 12, tief: 0.7 });
  leinenSchmuck(k, built, 'S-BOJE', { farben: ['#d9743f', '#f2e6cc'], ab: 1.6 });
  leinenSchmuck(k, built, 'S-LIANE', { farben: ['#7f9a4a', '#a8b860'], ab: 21 });
  const l = built.rails.find((e) => e.id === 'S-LIANE')!, r = rng(5);
  for (let i = 6; i < l.points.length - 6; i += 3) { const p = l.points[i]!; k.requisit(() => { for (let j = 0; j < 2; j++) k.leaf([p.x, p.y - 0.12, p.z], [(r() - 0.5) * 0.5, -0.9 - r() * 0.8, (r() - 0.5) * 0.5], [0.5, 0, 0.3], 'fern', [0.7, 0.75, 0.6], [0, 1, 0], 0.1); }); }
  for (const [ax, z] of [[-99.2, 45], [-52, 108.5]] as const) seilbock(k, ax, ax < -80 ? 6.5 : 4, z, 1.9, ax < -80 ? 0 : 90);
}
