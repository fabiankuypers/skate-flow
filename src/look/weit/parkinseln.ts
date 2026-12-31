/** src/look/weit/parkinseln.ts: was auf den festen Inseln steht (Maße in levels/parkinseln.ts): Beete, Stahlrollen, Brammen, Fässer, Parkstreifen, Liegen. */
import type { LevelId } from '../../core/types';
import type { BuiltLevel } from '../../levels/types';
import { PARKAUTOS, PARKINSELN, type ParkInsel } from '../../levels/parkinseln';
import type { FundusId } from '../fundus';
import { TON } from '../druck';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { lampion, scooter } from '../ortBau';
import { bambus, moosfels } from '../ortBauBali';
import { palm } from '../parts';
import { surfRack } from '../tropenBau';
import { AUTOFARBEN, auto } from './auto';
import { bistro } from './einrichtung';
import { liege, schirm } from './strand';
import { blechrolle, flanschrohr, kessel, schwungrad } from './werk';

const BUSCH: readonly FundusId[] = ['busch_d', 'busch_a', 'calathea_a', 'busch_c', 'busch_b', 'busch_b', 'anthurium_a'], TIEF: readonly FundusId[] = ['farn_b', 'calathea_c', 'anthurium_b', 'farn_a', 'bodendecker_a', 'bodendecker_b'];
const TUCH = ['#d84f3f', '#e8b23c', '#2f8f9d', '#f0ead8', '#d77fa1'] as const;

/** Erdstreifen mit zwei Reihen Grün; am Rand bleibt genug Holz oder Stein zum Grinden. */
function gruen(k: Kit, f: Frame, o: ParkInsel, r: () => number, dicht = 1): void {
  const a = o.l / 2 - 0.42, d = o.b / 2 - 0.42;
  k.box('dirt', f, -a, a, o.h, o.h + 0.03, -d, d, '#4a3a2b');
  for (let s = -a + 0.3; s < a; s += (0.5 + r() * 0.25) / dicht) {
    k.fundus(BUSCH[Math.floor(r() * BUSCH.length)]!, f.p(s, o.h, (r() - 0.5) * d), { dreh: r() * 360, mass: 0.55 + r() * 0.35 });
    k.fundus(TIEF[Math.floor(r() * TIEF.length)]!, f.p(s + 0.3, o.h, (r() < 0.5 ? -1 : 1) * d * 0.7), { dreh: r() * 360, mass: 0.5 + r() * 0.35 });
  }
}
/** Tulpen in Farbbändern am Beetrand, dicht gesetzt wie in einer Stadtgärtnerei: Stiel, zwei Blätter, Kelch mit hellem Rand. */
function tulpen(k: Kit, f: Frame, o: ParkInsel, r: () => number, farben: readonly string[]): void {
  const a = o.l / 2 - 0.5, d = o.b / 2 - 0.5;
  // Nachts strahlen kleine Bodenleuchten das Beet von innen an
  if (k.nacht) for (let s = -a + 0.4; s < a; s += 1.7) { k.tube('guss', [f.p(s, o.h, 0), f.p(s, o.h + 0.3, 0)], 0.03, 6, '#2c2a28'); k.tube('glow', [f.p(s, o.h + 0.28, 0), f.p(s, o.h + 0.36, 0)], 0.045, 8, [2.6, 1.8, 0.95]); k.halo(f.p(s, o.h + 0.34, 0), 0.8, '#ffbe6b', 0.3); k.lamp(f.p(s, o.h + 0.7, 0), '#ffbe6b', 85, 5); }
  for (const seite of [-1, 1]) for (let s = -a; s < a; s += 0.085 + r() * 0.05) {
    if (r() < 0.08) continue;
    const u = s + (r() - 0.5) * 0.05, v = seite * (d - r() * 0.2), h = 0.24 + r() * 0.12, n1 = (r() - 0.5) * 0.07, n2 = (r() - 0.5) * 0.07, w = r() * 6.3, c = Math.cos(w) * 0.05, q = Math.sin(w) * 0.05;
    const P = (t: number, x = 0, z = 0): P3 => f.p(u + n1 * t + x, o.h + 0.02 + h * t, v + n2 * t + z), ton = scale(farben[Math.min(farben.length - 1, Math.floor(((s + a) / (2 * a)) * farben.length))]!, 0.8 + r() * 0.4), g = 0.8 + r() * 0.4;
    k.tube('cloth', [P(0), P(1)], 0.0055, 3, [0.16 * g, 0.3 * g, 0.08 * g], { cap: false });
    for (const e of [1, -1]) k.poly('cloth', [P(0, -q * 0.3, c * 0.3), P(0, q * 0.3, -c * 0.3), P(0.72, e * c * 1.5, e * q * 1.5)], [[0, 0], [1, 0], [0.5, 1]], [0.17 * g, 0.33 * g, 0.12 * g], { normal: [0, 1, 0] });
    k.tube('cloth', [P(1), P(1.07), P(1.17), P(1.28)], [0.008, 0.03, 0.034, 0.021], 6, ton, { cap: true });
  }
}
/** Blumenfarben je Karte, entlang des Beets in dieser Reihenfolge. */
const BLUMEN: Partial<Record<LevelId, readonly string[]>> = { regenbogen: TON, northside: ['#d8405a', '#efe6d4', '#e8a92c', '#efe6d4'] };
/** Umlaufende Sitzfläche aus Holz, bündig mit der Kante. */
function sitz(k: Kit, f: Frame, o: ParkInsel, holz: string): void {
  const a = o.l / 2, d = o.b / 2;
  for (const s of [-1, 1]) {
    for (const [u, v] of [[0.02, 0.2], [0.22, 0.4]] as const) k.box('teak', f, -a + 0.02, a - 0.02, o.h - 0.03, o.h + 0.022, Math.min(s * (d - u), s * (d - v)), Math.max(s * (d - u), s * (d - v)), holz);
    k.box('teak', f, Math.min(s * a, s * (a - 0.4)), Math.max(s * a, s * (a - 0.4)), o.h - 0.03, o.h + 0.022, -d + 0.42, d - 0.42, holz);
  }
}
const INSELKARTEN: ReadonlySet<string> = new Set(['kohPhangan', 'sriThanu', 'laternenbucht', 'ubud', 'uluwatu']);
/** Bambuspfosten mit Querstange, daran zwei Lampions auf verschiedener Höhe. */
function lampionmast(k: Kit, x: number, z: number, h: number, quer: boolean): void {
  const P = (d: number, y: number): P3 => (quer ? [x + d, h + y, z] : [x, h + y, z + d]);
  k.tube('bambooPole', [P(0, 0), P(0.03, 1.8), P(0, 3.9)], [0.07, 0.06, 0.05], 8, '#b98f52'); k.tube('bambooPole', [P(-0.95, 3.52), P(0.95, 3.62)], 0.035, 7, '#c9a262');
  for (const y of [3.45, 3.62]) k.tube('bark', [P(-0.02, y), P(0.02, y + 0.09)], 0.075, 8, '#7a5a34');
  for (const [s, y] of [[-0.85, 2.95], [0.85, 2.7]] as const) { k.tube('wire', [P(s, 3.56), P(s, y + 0.3)], 0.008, 3, '#2a251e', { cap: false }); lampion(k, P(s, y), 0.3, k.nacht ? '#ffb868' : '#c98d54', k.nacht ? 1.5 : 0); if (k.nacht) { k.lamp(P(s * 1.5, 2.2), '#ffbc74', 90, 12); k.halo(P(s, y), 1.2, '#ffb868', 0.35); } }
}
/** Aufsteller vor dem Café: zwei schräge Tafeln im Holzrahmen, darauf Kreidestriche statt lesbarer Schrift und eine Tasse. */
function kreidetafel(k: Kit, f: Frame, i: number): void {
  const farbe = ['#e9e4d6', '#f0c86a', '#8fd0c2'] as const;
  for (const s of [1, -1]) {
    const P = (a: number, y: number, t: number): P3 => f.p(a * s, y, s * (0.26 - y * 0.2 + t)), feld = (a0: number, a1: number, y0: number, y1: number, t: number, ton: string, mat: 'lack' | 'teak' | 'paint'): void => k.quad(mat, [P(a0, y0, t), P(a1, y0, t), P(a1, y1, t), P(a0, y1, t)], ton);
    feld(-0.4, 0.4, 0, 1.3, 0, '#7a5334', 'teak'); feld(-0.34, 0.34, 0.16, 1.24, 0.006, '#1d2124', 'lack');
    for (let z = 0; z < 5; z++) { const w = 0.12 + 0.1 * Math.abs(Math.sin(z * 4.7 + i * 2.1)); feld(-0.23, -0.23 + w * 1.5, 0.58 - z * 0.085, 0.605 - z * 0.085, 0.012, farbe[0], 'paint'); feld(0.14, 0.23, 0.58 - z * 0.085, 0.605 - z * 0.085, 0.012, farbe[1], 'paint'); }
    feld(-0.2, 0.2, 0.94, 0.99, 0.012, farbe[1 + (i % 2)]!, 'paint'); feld(-0.1, 0.08, 0.72, 0.85, 0.012, farbe[0], 'paint'); feld(0.08, 0.13, 0.75, 0.82, 0.012, farbe[0], 'paint');
  }
}
/** Laterne mit zwei Armen für den Parkstreifen. */
function laterne(k: Kit, x: number, z: number, h: number, quer: boolean, y0 = 0): void {
  const P = (d: number, y: number): P3 => (quer ? [x + d, y0 + y, z] : [x, y0 + y, z + d]);
  k.tube('guss', [P(0, h), P(0, h + 0.5)], [0.16, 0.11], 10, '#2b2f36'); k.tube('guss', [P(0, h + 0.4), P(0, 6.3)], 0.065, 8, '#343a42');
  for (const s of [-1, 1]) {
    k.tube('guss', [P(0, 6), P(s * 0.5, 6.35), P(s * 1.7, 6.45)], 0.045, 7, '#343a42'); k.block('guss', ...P(s * 1.95, 6.38), quer ? 0.7 : 0.28, 0.1, quer ? 0.28 : 0.7, '#2b2f36');
    k.block(k.nacht ? 'glow' : 'paint', ...P(s * 1.95, 6.34), quer ? 0.56 : 0.2, 0.04, quer ? 0.2 : 0.56, k.nacht ? [4.6, 3.1, 1.7] : '#d9d5c8', 0, '');
    // Tagsüber ist die Laterne aus
    if (k.nacht) { k.halo(P(s * 1.95, 6.3), 1.9, '#ffc080', 0.5); k.lamp(P(s * 2.6, 4.2), '#ffc68c', 190, 15); }
  }
}

/** Litfaßsäule: gusseiserner Fuß, beklebter Schaft, Gesims und Kuppel mit Knauf. Die Plakate sind geklebt, überlappen und rollen sich an den Ecken. */
function saeule(k: Kit, f: Frame, o: ParkInsel, r: () => number, i: number): void {
  const [x, , z] = f.p(0, 0, 0), y = f.p(0, o.h, 0)[1], gruen = '#1f3a30', gold = '#a8833c', R = 0.64;
  const ring = (r0: number, r1: number, y0: number, y1: number, t: Tint, mat: 'guss' | 'lack' | 'messing' = 'guss'): void => k.tube(mat, [[x, y + y0, z], [x, y + y1, z]], [r0, r1], 24, t);
  ring(0.8, 0.8, 0, 0.12, gruen); ring(0.78, 0.7, 0.12, 0.42, gruen); ring(0.73, 0.73, 0.42, 0.48, gold, 'messing'); ring(R, R, 0.48, 2.62, '#c9bfa8', 'lack');
  ring(0.7, 0.74, 2.6, 2.68, gold, 'messing'); ring(0.74, 0.92, 2.68, 2.86, gruen); ring(0.95, 0.95, 2.86, 2.92, gruen); ring(0.8, 0.62, 2.92, 3.12, gruen); ring(0.62, 0.3, 3.12, 3.34, gruen); ring(0.3, 0.06, 3.34, 3.42, gruen); ring(0.06, 0.1, 3.42, 3.52, gold, 'messing'); ring(0.1, 0.02, 3.52, 3.62, gold, 'messing');
  for (let j = 0; j < 12; j++) { const a = (j / 12) * 6.2832; k.block('messing', x + Math.cos(a) * 0.93, y + 2.78, z + Math.sin(a) * 0.93, 0.07, 0.1, 0.07, gold, 0); }
  // Ein Blatt auf dem Schaft: a = Winkel der Mitte, w/h in Metern; gemalt wird in Anteilen des Blatts
  const blatt = (a: number, y0: number, w: number, h: number, d: number, art: number): void => {
    const P = (u: number, v: number, e: number): P3 => { const q = a - ((u - 0.5) * w) / R, s = R + d + e; return [x + Math.cos(q) * s, y + y0 + v * h, z + Math.sin(q) * s]; };
    const feld = (u0: number, v0: number, u1: number, v1: number, t: Tint, e: number): void => { const n = Math.max(1, Math.ceil((u1 - u0) * 7)); for (let j = 0; j < n; j++) { const p = u0 + ((u1 - u0) * j) / n, q = u0 + ((u1 - u0) * (j + 1)) / n; k.poly('lack', [P(p, v0, e), P(q, v0, e), P(q, v1, e), P(p, v1, e)], [[p * w, v0 * h], [q * w, v0 * h], [q * w, v1 * h], [p * w, v1 * h]], t, { shadow: false }); } };
    const kreis = (u: number, v: number, g: number, t: Tint, e: number, von = 0, bis = 6.2832): void => { const n = 14, q = (j: number): P3 => { const b = von + ((bis - von) * j) / n; return P(u + (Math.cos(b) * g) / w, v + (Math.sin(b) * g) / h, e); }; for (let j = 0; j < n; j++) k.poly('lack', [P(u, v, e), q(j), q(j + 1)], [[0, 0], [1, 0], [1, 1]], t, { shadow: false }); };
    const [grund, bild, licht] = ([['#7a1f2b', '#e0b565', '#f3e3c0'], ['#17324a', '#d9764a', '#f0dcb4'], ['#e6d6b0', '#8f2f3a', '#2b2622'], ['#2f5a4a', '#e9cf8a', '#f5ecd2'], ['#c98a3a', '#3a2030', '#f7ead0']] as const)[art % 5]!;
    feld(0, 0, 1, 1, licht, 0); feld(0.05, 0.04, 0.95, 0.96, grund, 0.002);
    if (art % 5 === 0) { kreis(0.5, 0.6, w * 0.3, bild, 0.004); kreis(0.5, 0.6, w * 0.2, grund, 0.006); feld(0.47, 0.42, 0.53, 0.8, licht, 0.008); }
    else if (art % 5 === 1) { kreis(0.5, 0.45, w * 0.34, bild, 0.004, 0, 3.1416); for (let j = 0; j < 4; j++) feld(0.1, 0.36 - j * 0.03, 0.9, 0.375 - j * 0.03, licht, 0.006); }
    else if (art % 5 === 2) { for (let j = 0; j < 5; j++) feld(0.14 + j * 0.15, 0.4, 0.24 + j * 0.15, 0.56 + 0.28 * Math.abs(Math.sin(j * 1.7 + i)), j % 2 ? licht : bild, 0.004); }
    else if (art % 5 === 3) { kreis(0.36, 0.52, w * 0.12, bild, 0.004); kreis(0.66, 0.58, w * 0.12, bild, 0.004); feld(0.44, 0.52, 0.48, 0.84, bild, 0.004); feld(0.74, 0.58, 0.78, 0.88, bild, 0.004); feld(0.44, 0.82, 0.78, 0.88, bild, 0.005); }
    else { kreis(0.5, 0.74, w * 0.13, bild, 0.004); feld(0.36, 0.4, 0.64, 0.66, bild, 0.004); feld(0.2, 0.56, 0.8, 0.6, bild, 0.005); }
    feld(0.14, 0.2, 0.86, 0.28, licht, 0.004); for (let j = 0; j < 2; j++) feld(0.24, 0.13 - j * 0.045, 0.76, 0.15 - j * 0.045, licht, 0.004);
  };
  for (let j = 0; j < 4; j++) { const a = j * 1.5708 + i * 0.9, gross = (j + i) % 3 !== 0; if (gross) blatt(a, 0.62 + r() * 0.08, 0.9, 1.75, 0.004 + j * 0.0015, j + i); else { blatt(a, 0.58, 0.82, 0.92, 0.004, j + i + 1); blatt(a + 0.05, 1.56, 0.86, 0.98, 0.006, j + i + 3); } }
  if (k.nacht) for (const s of [-1, 1]) { k.lamp(f.p(s * 1.4, o.h + 2.2, s * 1.2), '#ffd6a0', 60, 7); }
}

/** Alte Maschinen auf Fundament: Schwungrad mit Antrieb, Kessel, Schaltschränke, dazwischen Rohre. Bleibt innerhalb von 1,5 m Breite. */
function maschine(k: Kit, f: Frame, o: ParkInsel, r: () => number, i: number): void {
  const a = o.l / 2, d = o.b / 2, y = o.h, gruen = ['#40574c', '#4d5a62', '#6a4a2e'][i % 3]!, stahl = '#4b4a47', rost = '#74412a';
  for (const s of [-1, 1]) { k.box('guss', f, -a, a, y - 0.1, y + 0.014, s > 0 ? d - 0.1 : -d - 0.014, s > 0 ? d + 0.014 : -d + 0.1, '#4b4640'); for (let q = -a + 0.06; q < a - 0.2; q += 0.42) k.box('anstrich', f, q, Math.min(a, q + 0.21), 0.05, y - 0.12, s > 0 ? d : -d - 0.012, s > 0 ? d + 0.012 : -d, '#b8851c'); }
  for (let s = -a + 0.7, n = i; s < a - 1.6; n++) {
    if (n % 3 === 0) {
      // Schwungrad in zwei Lagerböcken, daneben der Motor mit Kühlrippen
      if (s + 3.4 > a) break;
      schwungrad(k, f, s + 1.25, y + 1.2, 0, 1.12, stahl, false, rost);
      for (const q of [-0.62, 0.62]) k.box('guss', f, s + 1, s + 1.5, y, y + 1.15, q - 0.12, q + 0.12, gruen);
      k.box('guss', f, s + 2.45, s + 3.3, y, y + 0.25, -0.5, 0.5, stahl); k.tube('guss', [f.p(s + 2.4, y + 0.72, 0), f.p(s + 3.3, y + 0.72, 0)], 0.46, 18, gruen);
      for (let q = 2.5; q < 3.25; q += 0.12) k.tube('guss', [f.p(s + q, y + 0.72, 0), f.p(s + q + 0.035, y + 0.72, 0)], 0.52, 18, scale(gruen, 0.8));
      s += 3.9;
    } else if (n % 3 === 1) {
      if (s + 1.7 > a) break;
      kessel(k, f, s + 0.8, 0, 0.66, 2.05, rost, stahl); flanschrohr(k, [f.p(s + 0.8, y + 0.5, 0), f.p(s + 2, y + 0.5, 0), f.p(s + 2, y + 1.5, 0)], 0.1, stahl, gruen);
      s += 2.35;
    } else {
      // Schaltschränke mit Türfugen, Griff und Warnschild
      for (let q = 0; q < 2 && s + 0.9 < a - 0.3; q++, s += 0.92) {
        k.box('lack', f, s, s + 0.88, y, y + 1.85, -0.35, 0.35, '#5b6469');
        for (const v of [-1, 1]) { const e = v * 0.35, e2 = v * 0.362; k.box('dark', f, s + 0.05, s + 0.83, y + 0.1, y + 0.115, Math.min(e, e2), Math.max(e, e2), '#22262a'); k.box('dark', f, s + 0.43, s + 0.445, y + 0.1, y + 1.76, Math.min(e, e2), Math.max(e, e2), '#22262a'); k.box('anstrich', f, s + 0.12, s + 0.32, y + 1.3, y + 1.5, Math.min(e, e2), Math.max(e, e2), '#c9951c'); k.box('chrom', f, s + 0.5, s + 0.53, y + 0.85, y + 1.05, Math.min(e, v * 0.4), Math.max(e, v * 0.4), '#9ba1a5'); }
        k.block('glow', ...f.p(s + 0.7, y + 1.62, 0.36), 0.05, 0.05, 0.02, r() < 0.5 ? [0.3, 2.2, 0.7] : [2.6, 0.35, 0.15]);
      }
      s += 0.5;
    }
  }
  for (const s of [-0.5, 0.5]) k.lamp(f.p(s * a, 3.4, 1.4), '#ffd9a6', 80, 9);
}
/** Transportkisten der Bühnentechnik: schwarze Platten, Alukanten, Kugelecken, darauf Monitore und Scheinwerfer. */
function kisten(k: Kit, f: Frame, o: ParkInsel, r: () => number, i: number): void {
  const a = o.l / 2, d = o.b / 2, alu = '#aeb4b8', kiste = (s: number, w: number, y: number, h: number, t: number, ton: string): void => {
    k.box('lack', f, s, s + w, y, y + h, -t, t, ton);
    for (const e of [0, w - 0.045]) for (const q of [-1, 1]) k.box('galv', f, s + e - 0.008, s + e + 0.053, y, y + h, q > 0 ? t - 0.045 : -t - 0.008, q > 0 ? t + 0.008 : -t + 0.045, alu);
    for (const v of [y, y + h - 0.045]) for (const q of [-1, 1]) k.box('galv', f, s, s + w, v - 0.004, v + 0.05, q > 0 ? t - 0.045 : -t - 0.008, q > 0 ? t + 0.008 : -t + 0.045, alu);
    for (const q of [-1, 1]) { k.box('dark', f, s + w * 0.36, s + w * 0.64, y + h * 0.42, y + h * 0.62, Math.min(q * t, q * (t + 0.006)), Math.max(q * t, q * (t + 0.006)), '#0c0d0f'); k.box('galv', f, s + w * 0.42, s + w * 0.58, y + h * 0.5, y + h * 0.54, Math.min(q * t, q * (t + 0.02)), Math.max(q * t, q * (t + 0.02)), alu); }
    // Deckelfuge mit zwei Schmetterlingsschlössern, Kugelecken, Streifen Klebeband mit Beschriftung
    for (const q of [-1, 1]) {
      const D = (u: number, v: number): [number, number] => [Math.min(q * (t + u), q * (t + v)), Math.max(q * (t + u), q * (t + v))];
      k.box('galv', f, s + 0.05, s + w - 0.05, y + h * 0.7, y + h * 0.7 + 0.022, ...D(0, 0.007), '#8d9398');
      for (const e of [0.2, 0.8]) { k.box('dark', f, s + w * e - 0.055, s + w * e + 0.055, y + h * 0.7 - 0.05, y + h * 0.7 + 0.06, ...D(0, 0.009), '#15171a'); k.box('chrom', f, s + w * e - 0.034, s + w * e + 0.034, y + h * 0.7 - 0.028, y + h * 0.7 + 0.038, ...D(0.009, 0.018), '#d5dadd'); }
      k.box('paint', f, s + w * 0.08, s + w * 0.3, y + h * 0.16, y + h * 0.16 + 0.055, ...D(0, 0.004), ['#d8b23a', '#d9d4c6', '#c4553a'][Math.floor(r() * 3)]!);
      for (let j = 0; j < 4; j++) k.box('dark', f, s + w * (0.095 + j * 0.048), s + w * (0.128 + j * 0.048), y + h * 0.16 + 0.014, y + h * 0.16 + 0.04, ...D(0.004, 0.006), '#1b1c1e');
      for (const e of [0.02, w - 0.02]) for (const v of [0.03, h - 0.03]) k.tube('chrom', [f.p(s + e, y + v - 0.036, q * (t - 0.015)), f.p(s + e, y + v - 0.02, q * (t - 0.015)), f.p(s + e, y + v + 0.02, q * (t - 0.015)), f.p(s + e, y + v + 0.036, q * (t - 0.015))], [0.02, 0.04, 0.04, 0.02], 5, '#c9ced2');
    }
  };
  k.box('riffel', f, -a + 0.01, a - 0.01, o.h, o.h + 0.012, -d + 0.01, d - 0.01, '#5a5e64');
  for (const s of [-1, 1]) k.box('glow', f, -a + 0.05, a - 0.05, o.h - 0.07, o.h - 0.045, s * (d + 0.01) - 0.01, s * (d + 0.01) + 0.01, i % 2 ? [0.4, 1.5, 2.2] : [2.2, 0.5, 1.6]);
  for (let s = -a + 0.65, n = 0; s < a - 1.5; n++) {
    const w = 0.95 + r() * 0.35, h = 0.55 + r() * 0.2;
    kiste(s, w, o.h + 0.012, h, 0.42, n % 3 === 1 ? '#2f4766' : '#2b2f36');
    if ((n + i) % 2 === 0) kiste(s + 0.08, w - 0.2, o.h + 0.012 + h, 0.42, 0.36, '#2b2f36');
    else {
      // Scheinwerfer im Bügel, strahlt schräg nach oben
      const P = (u: number, v: number, q: number): P3 => f.p(s + w / 2 + u, o.h + h + v, q), farbe = ([[2.6, 0.6, 1.9], [0.5, 1.8, 2.6], [2.6, 1.7, 0.5]] as const)[(n + i) % 3]!;
      k.tube('guss', [P(-0.2, 0.02, 0), P(-0.2, 0.3, 0)], 0.018, 5, '#222'); k.tube('guss', [P(0.2, 0.02, 0), P(0.2, 0.3, 0)], 0.018, 5, '#222');
      k.tube('guss', [P(0, 0.2, -0.16), P(0, 0.42, 0.14)], [0.13, 0.17], 14, '#191b1f'); k.tube('glow', [P(0, 0.42, 0.14), P(0, 0.428, 0.15)], 0.145, 14, farbe); k.halo(P(0, 0.46, 0.22), 0.9, [farbe[0] / 2.6, farbe[1] / 2.6, farbe[2] / 2.6], 0.5);
      if (k.nacht) for (const e of [-1, 1]) k.lamp(P(0, 1.1, e * 1.9), [farbe[0] / 2.6, farbe[1] / 2.6, farbe[2] / 2.6], 46, 10);
    }
    s += w + 0.12;
  }
}

/** Rollerparkplatz: Pflaster mit Stahlkante, die Roller schräg in Reihe, am Ende ein Ständer mit Brettern. */
function rollerreihe(k: Kit, f: Frame, o: ParkInsel, r: () => number, i: number): void {
  const a = o.l / 2, d = o.b / 2, dreh = (Math.atan2(f.n[0], f.n[2]) * 180) / Math.PI, lack: readonly Tint[] = ['#b8412f', '#2f7f86', '#e0b23c', '#e9e4d8', '#33373d', '#6f8f5a'];
  k.box('paver', f, -a + 0.01, a - 0.01, o.h, o.h + 0.012, -d + 0.01, d - 0.01, '#a89a86');
  for (const s of [-1, 1]) { k.box('galv', f, -a, a, o.h - 0.05, o.h + 0.02, s > 0 ? d - 0.06 : -d - 0.012, s > 0 ? d + 0.012 : -d + 0.06, '#8d9396'); k.tube('galv', [f.p(s * (a - 0.18), o.h, -0.55), f.p(s * (a - 0.18), o.h + 0.75, -0.55), f.p(s * (a - 0.18), o.h + 0.75, 0.55), f.p(s * (a - 0.18), o.h, 0.55)], 0.03, 8, '#d9a92c'); }
  let n = i;
  for (let s = -a + 0.75; s < a - 1.7; s += 0.82, n++) {
    k.box('anstrich', f, s - 0.43, s - 0.38, o.h + 0.012, o.h + 0.018, -d + 0.12, d - 0.12, '#e6e0d2');
    if (r() < 0.12) continue;
    const [x, , z] = f.p(s, 0, 0);
    scooter(k, x, o.h + 0.012, z, dreh + 14 + (r() - 0.5) * 10, lack[n % 6]!, r() < 0.25 ? '#efe8d8' : null);
  }
  surfRack(k, new Frame(f.p(a - 1.05, o.h + 0.01, 0), f.n), 2, i + 5);
}
/** Moosfelsen mit Farn und Bambus auf einem Sockel aus Lavastein. */
function felsgarten(k: Kit, f: Frame, o: ParkInsel, r: () => number, i: number): void {
  const a = o.l / 2, d = o.b / 2;
  for (const s of [-1, 1]) k.box('lavaStone', f, -a, a, o.h - 0.1, o.h + 0.03, s > 0 ? d - 0.24 : -d - 0.012, s > 0 ? d + 0.012 : -d + 0.24, '#8d8a80');
  gruen(k, f, o, r, 0.7);
  for (let s = -a + 0.8, n = 0; s < a - 0.5; s += 1.35 + r() * 0.4, n++) {
    const [x, , z] = f.p(s, 0, (r() - 0.5) * 0.2);
    if ((n + i) % 3 === 2) bambus(k, x, o.h, z, 7, 4.2 + r(), i * 11 + n); else moosfels(k, x, o.h - 0.12, z, 0.42 + r() * 0.2, i * 13 + n);
  }
  k.lamp(f.p(0, 1.9, 0.9), '#ffc78a', 60, 7);
}
/** Baustellenlager am Kanal: gestapelte Betonrohre auf Kanthölzern, daneben Leitkegel und eine Warnleuchte. */
function rohrlager(k: Kit, f: Frame, o: ParkInsel, r: () => number, i: number): void {
  const a = o.l / 2, d = o.b / 2, y = o.h, lang = o.l - 2.2, m = -0.4, beton = (): Tint => scale('#b3aca0', 0.86 + r() * 0.22);
  for (const s of [-1, 1]) for (let q = 0, n = Math.round(o.l / 1.25); q < n; q++) k.box('anstrich', f, -a + (q * o.l) / n + 0.01, -a + ((q + 1) * o.l) / n - 0.01, 0.02, y + 0.012, s > 0 ? d - 0.16 : -d - 0.012, s > 0 ? d + 0.012 : -d + 0.16, q % 2 ? '#c2482c' : '#ddd6c8');
  for (const q of [0.18, 0.82]) k.box('planks', f, m - lang / 2 + lang * q - 0.07, m - lang / 2 + lang * q + 0.07, y, y + 0.1, -0.66, 0.66, '#7d6345');
  const R = 0.32;
  const rohr = (dd: number, h: number): void => {
    const v = (r() - 0.5) * 0.12, s0 = m - lang / 2 + v, s1 = m + lang / 2 + v, ton = beton(), P = (s: number): P3 => f.p(s, y + h, dd);
    k.tube('concRaw', [P(s0), P(s1)], R, 18, ton, { cap: false });
    // Muffe am Ende, innen dunkel
    k.tube('concRaw', [P(s1 - 0.2), P(s1)], R + 0.045, 18, scale(ton, 0.94)); k.tube('dark', [P(s1), P(s1 + 0.004)], R - 0.055, 18, '#1a1917'); k.tube('concRaw', [P(s0 - 0.002), P(s0)], R, 18, ton); k.tube('dark', [P(s0 - 0.006), P(s0 - 0.002)], R - 0.055, 18, '#1a1917');
  };
  for (const q of [-0.33, 0.33]) rohr(q, 0.1 + R);
  rohr(0, 0.1 + R + 0.57);
  for (const [n, s] of [a - 0.95, a - 0.5].entries()) {
    const q = n ? 0.3 : -0.25;
    k.box('dark', f, s - 0.17, s + 0.17, y, y + 0.03, q - 0.17, q + 0.17, '#2b2a28');
    k.tube('anstrich', [f.p(s, y + 0.03, q), f.p(s, y + 0.62, q)], [0.13, 0.03], 14, '#d4552a'); k.tube('anstrich', [f.p(s, y + 0.3, q), f.p(s, y + 0.42, q)], [0.088, 0.068], 14, '#eee9dd');
  }
  const Y = (o.y ?? 0) + y, L = f.p(-a + 0.45, 0, i % 2 ? 0.3 : -0.3);
  k.box('anstrich', new Frame([L[0], Y, L[2]], f.n), -0.2, 0.2, 0, 0.5, -0.16, 0.16, '#c9951c'); k.tube('glow', [[L[0], Y + 0.5, L[2]], [L[0], Y + 0.68, L[2]]], 0.075, 12, [2.4, 1.3, 0.25]); k.halo([L[0], Y + 0.6, L[2]], 0.9, '#ffb04a', 0.35); k.lamp([L[0], Y + 1.1, L[2]], '#ffb45e', 40, 6);
}

/** Mitten der Bistrotische auf einem Cafédeck, längs gemessen. */
const cafeTische = (l: number): number[] => { const a = l / 2, t: number[] = []; for (let s = -a + 1.9; s < a - 1.4; s += 2.05) t.push(s); return t; };
/** Gäste auf den Cafédecks: gut jeder zweite Stuhl ist besetzt, meist Paare. Format wie MENGE_ORTE, Dekor 2 = sitzt auf dem Stuhl. */
export function cafeGaeste(karte: string): number[][] {
  const liste: number[][] = [];
  for (const [i, o] of (PARKINSELN[karte as LevelId] ?? []).entries()) if (o.art === 'cafe') {
    const f = new Frame([o.x, o.y ?? 0, o.z], o.quer ? [1, 0, 0] : [0, 0, 1]);
    cafeTische(o.l).forEach((s, n) => { const h = (i * 7 + n * 5) % 6; for (const e of [-1, 1]) if (h < 3 || (h < 5 && (e < 0) === (h === 3))) { const p = f.p(s + e * 0.72, o.h + 0.02, 0.07), t = f.p(s, 0, 0.07); liste.push([p[0], p[1], p[2], Math.atan2(t[0] - p[0], t[2] - p[2]), 2, 700 + i * 20 + n]); } });
  }
  return liste;
}

export function parkinseln(k: Kit, built: BuiltLevel): void {
  const karte = built.def.id;
  for (const [i, o] of (PARKINSELN[karte] ?? []).entries()) {
    const f = new Frame([o.x, o.y ?? 0, o.z], o.quer ? [1, 0, 0] : [0, 0, 1]), r = rng(i * 977 + 31), a = o.l / 2, d = o.b / 2;
    if (o.art === 'beet' || o.art === 'palme' || o.art === 'baum' || o.art === 'laterne') {
      sitz(k, f, o, '#8a6243'); gruen(k, f, o, r, o.art === 'beet' ? 1 : o.art === 'laterne' ? 0.3 : 0.8); if (BLUMEN[karte]) tulpen(k, f, o, r, BLUMEN[karte]);
      if (o.art === 'palme') palm(k, o.x, (o.y ?? 0) + o.h, o.z, 5.2, 'fan', i + 3);
      else if (o.art === 'laterne') { if (INSELKARTEN.has(karte) || (karte === 'canggu' && o.y)) lampionmast(k, o.x, o.z, (o.y ?? 0) + o.h, !!o.quer); else laterne(k, o.x, o.z, o.h, !!o.quer, o.y ?? 0); }
      else if (o.art === 'baum') k.fundus(i % 3 === 1 ? 'baum_c' : 'baum_d', [o.x, (o.y ?? 0) + o.h, o.z], { dreh: i * 67, mass: i % 3 === 1 ? 0.75 : 1.05 + r() * 0.2 });
      else for (const s of [-0.55, 0.5]) k.fundus(s < 0 ? 'busch_d' : 'pachira_d', f.p(s * a, o.h, 0), { dreh: r() * 360, mass: s < 0 ? 1.15 : 0.95 });
      // Nachts strahlt ein Bodenlicht das Laub von unten an; in der Druckerei ist immer Spätschicht
      if ((k.nacht || karte === 'regenbogen') && o.art !== 'laterne') for (const s of o.art === 'beet' ? [-1, 1] : [1]) k.lamp(f.p(s * 0.5 * a * (o.art === 'beet' ? 1 : 0), o.h + 0.5, s * (d + 0.5)), karte === 'regenbogen' ? '#ffaa52' : '#ffbe78', (o.art === 'beet' ? 95 : 60) * (karte === 'regenbogen' ? 1.8 : 1), 8);
      // Lichtband unter der Sitzkante
      for (const s of [-1, 1]) k.box('glow', f, -a + 0.1, a - 0.1, o.h - 0.075, o.h - 0.055, s * (d + 0.012) - 0.01, s * (d + 0.012) + 0.01, '#ffcf8a');
    } else if (o.art === 'parkstreifen') {
      // Bordstein in Gelb und Schwarz, Steine einzeln gesetzt
      for (const s of [-1, 1]) for (let q = 0, n = Math.round(o.l / 1.5); q < n; q++) k.box('anstrich', f, -a + (q * o.l) / n + 0.012, -a + ((q + 1) * o.l) / n - 0.012, 0.03, o.h + 0.012, s > 0 ? d - 0.2 : -d - 0.012, s > 0 ? d + 0.012 : -d + 0.2, q % 2 ? '#2a2c30' : '#c9951c');
      gruen(k, f, o, r, 0.8); if (BLUMEN[karte]) tulpen(k, f, o, r, BLUMEN[karte]);
      for (const s of [-0.62, 0, 0.62]) palm(k, ...f.p(s * a, o.h, 0), 6 + r() * 1.5, 'fan', i * 7 + Math.round(s * 10) + 9);
      for (const s of [-0.31, 0.31]) laterne(k, f.p(s * a, 0, 0)[0], f.p(s * a, 0, 0)[2], o.h, !!o.quer);
    } else if (o.art === 'rollen' || o.art === 'barren' || o.art === 'faesser') {
      // Stahlrahmen um die Lagerfläche, abgestoßene Warnfarbe
      for (const s of [-1, 1]) { k.box('guss', f, -a, a, o.h - 0.1, o.h + 0.014, s > 0 ? d - 0.1 : -d - 0.014, s > 0 ? d + 0.014 : -d + 0.1, '#4b4640'); k.box('anstrich', f, -a, a, o.h * 0.35, o.h * 0.35 + 0.1, s > 0 ? d : -d - 0.012, s > 0 ? d + 0.012 : -d, '#b8851c'); }
      for (const s of [-0.5, 0.5]) k.lamp(f.p(s * a, 3.2, 1.2), '#ffe0b4', 70, 9);
      if (o.art === 'rollen') for (let s = -a + 1.35, n = 0; s < a - 0.9; s += 1.75, n++) blechrolle(k, f, s, 0, 0.6 + ((n * 3) % 4) * 0.045, 1.15 + (n % 2) * 0.14, [[1.5, 1.56, 1.6], [1.5, 1.2, 0.92], [1.7, 1.66, 1.56], [1.25, 1.02, 0.84]][(n + i) % 4] as [number, number, number], o.h);
      else if (o.art === 'barren') for (let lage = 0; lage < 3; lage++) for (let s = -a + 0.7, n = 0; s < a - 2.2; s += 2.75, n++) {
        if (lage === 2 && (n + i) % 3 === 1) continue;
        const y = o.h + 0.08 + lage * 0.27, v = (r() - 0.5) * 0.12;
        for (const e of [0.35, 1.95]) k.box('planks', f, s + e, s + e + 0.12, y - 0.08, y, -0.52, 0.52, '#7a6044');
        for (const q of [-0.26, 0.26]) k.box('corrRust', f, s + v, s + 2.4 + v, y, y + 0.19, q - 0.23, q + 0.23, scale('#d8a586', 0.85 + r() * 0.5));
      } else for (let s = -a + 1.15, n = 0; s < a - 0.8; s += 1.42, n++) {
        k.box('planks', f, s - 0.6, s + 0.6, o.h, o.h + 0.13, -0.6, 0.6, '#8a6d4c');
        for (const [u, v] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]] as const) if (r() < 0.88) k.fundus((['barrel_03', 'fass_a', 'fass_b', 'barrel_03'] as const)[(n + i) % 4]!, f.p(s + u, o.h + 0.13, v), { dreh: r() * 360, mass: 0.92 });
      }
    } else if (o.art === 'saeule') saeule(k, f, o, r, i);
    else if (o.art === 'maschine') maschine(k, f, o, r, i);
    else if (o.art === 'cases') kisten(k, f, o, r, i);
    else if (o.art === 'roller') rollerreihe(k, f, o, r, i);
    else if (o.art === 'fels') felsgarten(k, f, o, r, i);
    else if (o.art === 'rohre') rohrlager(k, f, o, r, i);
    else if (o.art === 'cafe') {
      // Café vor den Läden: niedriges Holzpodest, Tische mit Stühlen, an den Enden Pflanzkübel, darüber warme Birnen
      for (let q = -d + 0.02; q < d - 0.1; q += 0.2) k.box('teakDeck', f, -a + 0.01, a - 0.01, o.h, o.h + 0.02, q, q + 0.185, r() < 0.5 ? '#8f6a49' : '#7d5b3e');
      for (const [n, s] of cafeTische(o.l).entries()) bistro('bar_chair_round_01', n % 2 === i % 2 ? null : (['#8f2f3a', '#2f5d58'] as const)[i % 2]!)(k, new Frame(f.p(s, o.h + 0.02, 0), f.n), r, 0);
      for (const s of [-1, 1]) { k.box('putz', f, s * (a - 0.5) - 0.32, s * (a - 0.5) + 0.32, o.h, o.h + 0.6, -0.75, 0.75, '#a49c8d'); for (const q of [-0.4, 0, 0.4]) k.fundus(BUSCH[Math.floor(r() * BUSCH.length)]!, f.p(s * (a - 0.5), o.h + 0.55, q), { dreh: r() * 360, mass: 0.8 + r() * 0.3 }); }
      for (const s of [-0.5, 0.5]) k.lamp(f.p(s * a, 2.7, 0.7), '#ffd09a', 120, 9);
      // Kundenstopper mit Kreideschrift, dem Platz zugewandt
      for (const s of o.l > 7 ? [-a + 1.12, a - 1.12] : [-a + 1.12]) kreidetafel(k, new Frame(f.p(s, o.h + 0.02, 0.55), f.n), i + (s > 0 ? 1 : 0));
    } else {
      // Sonnendeck: Dielen, Liegen in Reihe, zwischen je zweien ein Schirm
      for (let q = -d + 0.02; q < d - 0.1; q += 0.2) k.box('teakDeck', f, -a + 0.01, a - 0.01, o.h, o.h + 0.02, q, q + 0.185, r() < 0.5 ? '#b08a62' : '#9f7b55');
      for (let s = -a + 1.1, n = 0; s < a - 0.8; s += 1.75, n++) {
        const [x, , z] = f.p(s, 0, 0), y = (o.y ?? 0) + o.h + 0.02, g = o.quer ? 270 : 180, S = f.p(s + 0.88, 0, -0.55), t = TUCH[(n + i) % TUCH.length]!;
        liege(k, x, y, z, g, 28, '#e9e4d8', '#cfc6b4', n % 3 === 1 ? null : t);
        if (n % 2 === 0) schirm(k, S[0], y, S[2], 1.35, 2.3, TUCH[(n + i + 1) % 5]!, '#f4efe2', 0.05, 0);
      }
    }
  }
  if (karte === 'westside') for (const [i, a] of PARKAUTOS.entries()) {
    // Jedes dritte ist ein Taxi mit Leuchtschild auf dem Dach
    if (a.farbe % 3 === 0) { const f = new Frame([a.x, 0, a.z], [Math.sin((a.dreh * Math.PI) / 180), 0, Math.cos((a.dreh * Math.PI) / 180)]); k.box('lack', f, -0.34, 0.34, 1.41, 1.44, -0.52, -0.24, '#15171a'); k.box('glow', f, -0.3, 0.3, 1.44, 1.6, -0.47, -0.29, '#ffe9b8'); }
    auto(k, a.x, 0, a.z, a.dreh, a.farbe % 3 === 0 ? '#d79a12' : AUTOFARBEN[a.farbe % 8]!, i);
  }
}
