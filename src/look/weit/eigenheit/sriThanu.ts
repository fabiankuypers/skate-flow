/**
 * Sri Thanu: Windstille. Solange der Fahrer einen ruhigen Manual hält, verliert das Dorf vor ihm sein Gewicht. Hängematten steigen
 * samt Schläfer von ihren Haken, der Tee schwebt über dem Tisch, der Yogalehrer hebt natürlich als Erster ab. Je ruhiger die Nadel und
 * je länger der Manual, desto höher. Auf Schienen gelingt es halb. Am Ende sinkt alles sanft zurück, und die letzte Kokosnuss fällt dem
 * Schläfer in den Schoß. Nach einem Sturz fällt alles auf einmal herunter.
 */
import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { BuiltLevel } from '../../../levels/types';
import type { Buehne } from '../leben';
import { eigenheit, klang, RUMMEL, TAU, Vielfach, weich, wuerfel, type Form } from './basis';

/** Auftrieb des ganzen Dorfs, 0 bis 1; die Yogagruppe am Steg liest mit (look/weit/sriThanuLeben.ts). */
export const AUFTRIEB = { h: 0 };

const HAUT = '#c68d63', HEMD = '#1f8f94', HOSE = '#e8b23a', STROH = '#e6c67c', DUNKEL = '#2a1c14', WEISS = '#fff8e6', HOLZ = '#9a6a42';
/** Haken a und b (x, z), Höhe der Haken, Farbe des Tuchs. Die Pfosten stehen fest in themes/sriThanuDress.ts. */
const MATTEN: readonly (readonly [number, number, number, number, number, string])[] = [
  [1.4, 24, 5.4, 26.6, 1.75, '#e0824c'], [11.4, 46, 14.4, 49.6, 1.75, '#c9557a'], [-3, 104, 1, 106.6, 1.75, '#3fa6aa'],
  [62.4, 97.4, 66.2, 100, 1.8, '#f0bf4a'], [61.6, 101.6, 66, 103.4, 1.8, '#e0824c'], [85.2, 98.4, 89.4, 101, 1.8, '#c9557a'], [90.8, 100.4, 94.8, 98, 1.8, '#3fa6aa'],
];
type Art = 'meister' | 'tisch' | 'roller' | 'hund' | 'nuss';
/** Neben der Promenade: z, Abstand von der Mitte (minus = Strand), was dort steht. Sonst freie Orte: x, Höhe, z. */
const WEG: readonly (readonly [number, number, Art])[] = [
  [17.4, -6.4, 'nuss'], [26, 5.4, 'roller'], [35, -6.2, 'hund'], [43.6, 5.6, 'tisch'], [57, 5.8, 'nuss'], [61, -6.4, 'meister'], [69.8, -6.2, 'tisch'], [87.4, -6.4, 'roller'], [96, 5.8, 'hund'], [104.8, -6.3, 'nuss'], [112.6, 5.8, 'tisch'],
];
const FREI: readonly (readonly [number, number, number, Art])[] = [
  [52.6, 0, 53, 'meister'], [145.6, 3, 93, 'meister'], [70.8, 0, 33.6, 'roller'], [61.6, 0, 62.4, 'hund'], [79.6, 0, 49.6, 'nuss'], [68.4, 0, 88.4, 'tisch'], [81.4, 0, 103.4, 'nuss'], [70.2, 0, 103.6, 'hund'],
  [142.6, 3, 26, 'hund'], [142.4, 3, 39.6, 'nuss'], [142.8, 3, 98.8, 'roller'], [11.4, 0, 30.6, 'nuss'], [8, 0, 43, 'tisch'], [108.4, 0, 52, 'nuss'], [108.6, 0, 76, 'tisch'],
];

interface Ding { x: number; y: number; z: number; yaw: number; hub: number; h: number; v: number; an: boolean; warte: number; ph: number; boden: boolean }

export function eigenheitSriThanu(b: Buehne, built: BuiltLevel): void {
  eigenheit(b, built, (w) => {
    const teil = (n: number, bau: (f: Form) => void, rauh = 0.7, art: 'glatt' | 'stein' | 'tuch' = 'glatt'): Vielfach => { const v = new Vielfach(w.g, n, bau, rauh, art); v.netz.castShadow = true; return v; };
    const mitte = (z: number): number => 31 + 5 * Math.sin(((z - 59.85) * TAU) / 57);
    const orte = [...WEG.map(([z, s, a]) => [mitte(z) + s, 0, z, a] as const), ...FREI], von = (a: Art): (readonly [number, number, number, Art])[] => orte.filter((o) => o[3] === a);
    const ding = (x: number, y: number, z: number, yaw: number, hub: number, i: number): Ding => ({ x, y, z, yaw, hub, h: 0, v: 0, an: false, warte: 0, ph: wuerfel(i, 7) * TAU, boden: true });
    const stell = (a: Art, hub: number): Ding[] => von(a).map(([x, y, z], i) => ding(x, w.boden(x, y + 1.2, z, 3) ?? y, z, wuerfel(i, a.length) * TAU, hub, i + a.length * 9));

    const NM = MATTEN.length;
    const matte = teil(NM, (f) => {
      f.netz.gitter(18, 16, (u, v, o) => {
        // Geschlossenes Tuch: oben hin, unten zurück; die Ränder stehen hoch
        const q = v < 0.5 ? v * 4 - 1 : 3 - v * 4, t = 0.16 + 0.68 * u, breit = 0.72 * Math.sin(Math.PI * (0.1 + 0.8 * u)) ** 0.6;
        o.x = (t - 0.5) * 4.75; o.y = -2.5 * t * (1 - t) + q * q * 0.36 + (v < 0.5 ? 0.018 : -0.018); o.z = q * breit;
        o.c.set(Math.floor(u * 12) % 3 === 1 ? '#fff3d8' : '#ffffff').multiplyScalar(Math.floor(u * 12) % 3 === 1 ? 1 : 0.86); o.a = 0.1; o.b = 0;
      }, true);
      for (const e of [-1, 1]) for (let j = -3; j <= 3; j++) f.rohr([[e * 2.375, 0, 0, 0.012], [e * 1.6, -0.3 + (j / 3) ** 2 * 0.3, j * 0.13, 0.01]], '#fff3d8', 0.1, { n: 2, m: 5 });
    });
    const beine = teil(NM, (f) => {
      for (const s of [-1, 1]) f.rohr([[0.02, 0.05, s * 0.12, 0.15], [0.42, 0.3, s * 0.2, 0.12], [0.8, 0.06, s * 0.17, 0.09], [1.02, 0.1, s * 0.17, 0.07]], (u) => (u < 0.5 ? HOSE : HAUT), 0.06, { m: 10 }).kugel(1.08, 0.2, s * 0.19, 0.06, 0.15, 0.075, HAUT, 0.06, 8, 10);
    });
    const oben = teil(NM, (f) => {
      // Der Bauch hebt sich, das Gesicht schaut nach oben
      f.kugel(-0.34, 0.1, 0, 0.42, 0.29, 0.33, (u, v) => (Math.sin(v * 31) * Math.sin(u * 17) > 0.55 ? '#ffd35c' : HEMD), 0.08).kugel(-0.9, 0.17, 0, 0.2, 0.19, 0.18, HAUT, 0.06).kugel(-0.99, 0.12, 0, 0.17, 0.19, 0.19, DUNKEL, 0.02).kugel(-0.87, 0.37, 0, 0.055, 0.07, 0.055, '#e09a78', 0.1, 8, 10);
      for (const s of [-1, 1]) f.kugel(-0.95, 0.34, s * 0.075, 0.05, 0.04, 0.05, WEISS, 0.3, 8, 10).kugel(-0.95, 0.375, s * 0.075, 0.02, 0.012, 0.02, '#14100c', 0, 6, 8).rohr([[-0.6, 0.12, s * 0.3, 0.075], [-0.42, 0.16, s * 0.5, 0.065], [-0.2, 0.3, s * 0.36, 0.055], [-0.12, 0.36, s * 0.2, 0.06]], (u) => (u < 0.35 ? HEMD : HAUT), 0.06, { m: 8 });
      f.rohr([[-0.79, 0.34, -0.09, 0.02], [-0.78, 0.375, 0, 0.032], [-0.79, 0.34, 0.09, 0.02]], DUNKEL, 0, { m: 6 });
    });
    const hut = teil(NM, (f) => f.kugel(0, 0, 0, 0.36, 0.025, 0.36, STROH, 0.12, 8, 24).kugel(0, 0.08, 0, 0.18, 0.13, 0.18, (u) => (u > 0.42 && u < 0.6 ? '#d9743f' : STROH), 0.12, 12, 18));

    const D = { matte: MATTEN.map(([ax, az, bx, bz, y], i) => ding((ax + bx) / 2, y, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), 1.75, i)), meister: stell('meister', 2.5), tisch: stell('tisch', 1.25), roller: stell('roller', 1.9), hund: stell('hund', 1.6), nuss: [] as Ding[] };
    // Kokosnüsse liegen zu fünft beisammen und steigen verschieden hoch
    for (const [i, o] of stell('nuss', 1).entries()) for (let j = 0; j < 5; j++) { const a = j * 1.26 + i, r = j ? 0.52 : 0; D.nuss.push({ ...o, x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r, y: o.y + 0.17, hub: 1.1 + 2.1 * wuerfel(i * 5 + j, 2), ph: wuerfel(i * 5 + j) * TAU, yaw: j * 2 }); }
    const alle: Ding[] = [...D.matte, ...D.meister, ...D.tisch, ...D.roller, ...D.hund, ...D.nuss];

    const nuss = teil(NM + D.nuss.length, (f) => { f.kugel(0, 0, 0, 0.17, 0.19, 0.17, (u, v) => (Math.floor(v * 24) % 2 ? '#7a4a28' : '#8d5932'), 0.06, 8, 14); for (let i = 0; i < 3; i++) f.kugel(Math.cos(i * 2.1) * 0.06, 0.165, Math.sin(i * 2.1) * 0.06, 0.026, 0.02, 0.026, DUNKEL, 0, 3, 5); });
    const meister = teil(D.meister.length, (f) => {
      // Schlanker Mann im Leinenhemd, Schneidersitz, Hände auf den Knien. Etwas größer als ein Mensch, damit man ihn schweben sieht.
      const LEINEN = '#e8dfcc', PLUDER = '#b9654a', HAAR = '#d8d3c8';
      f.lage(0, 0, 0, 0, 0, 0, 1.45);
      for (const s of [-1, 1]) {
        f.rohr([[s * 0.09, 0.12, 0, 0.1], [s * 0.3, 0.13, 0.12, 0.085], [s * 0.38, 0.1, 0.24, 0.07], [s * 0.2, 0.07, 0.34, 0.062], [-s * 0.02, 0.07, 0.33, 0.05]], PLUDER, 0, { n: 26, m: 16 }).kugel(-s * 0.09, 0.06, 0.33, 0.085, 0.035, 0.045, HAUT, 0, 8, 12);
        f.rohr([[s * 0.17, 0.62, -0.01, 0.062], [s * 0.25, 0.48, 0.01, 0.054], [s * 0.3, 0.36, 0.06, 0.058]], LEINEN, 0, { n: 14, m: 14 }).rohr([[s * 0.295, 0.38, 0.05, 0.036], [s * 0.33, 0.26, 0.15, 0.031], [s * 0.34, 0.2, 0.25, 0.025]], HAUT, 0, { n: 12, m: 12 }).kugel(s * 0.345, 0.2, 0.29, 0.036, 0.018, 0.05, HAUT, 0, 8, 12);
        f.kugel(s * 0.036, 0.885, 0.098, 0.017, 0.005, 0.007, DUNKEL, 0, 6, 10).kugel(s * 0.103, 0.87, 0, 0.012, 0.03, 0.02, HAUT, 0, 6, 8);
      }
      f.rohr([[0, 0.08, -0.01, 0.17, 0.13], [0, 0.26, 0, 0.145, 0.105], [0, 0.44, 0.01, 0.17, 0.115], [0, 0.6, 0, 0.19, 0.1], [0, 0.69, -0.005, 0.09, 0.075]], LEINEN, 0, { n: 30, m: 26, bezug: [1, 0, 0] });
      f.rohr([[0, 0.66, 0, 0.055], [0, 0.78, 0.01, 0.05]], HAUT, 0, { n: 5, m: 12 }).kugel(0, 0.88, 0.01, 0.093, 0.125, 0.108, HAUT).kugel(0, 0.86, 0.115, 0.016, 0.03, 0.02, HAUT, 0, 8, 10);
      f.kugel(0, 0.79, 0.07, 0.066, 0.085, 0.052, HAAR).kugel(0, 0.7, 0.09, 0.04, 0.09, 0.03, HAAR).kugel(0, 0.93, -0.025, 0.1, 0.095, 0.1, HAAR).kugel(0, 1.045, -0.03, 0.042, 0.042, 0.042, HAAR, 0, 10, 14);
      // Holzkette
      for (let i = 0; i < 17; i++) { const a = (i / 16 - 0.5) * 2.8; f.kugel(Math.sin(a) * 0.1, 0.56 - Math.cos(a) * 0.12, 0.085 + Math.cos(a) * 0.035, 0.0125, 0.0125, 0.0125, '#6b3f26', 0, 5, 7); }
      f.lage();
    }, 0.85, 'tuch');
    const kissen = teil(D.meister.length * 6, (f) => f.quader(0, 0.09, 0, 0.3, 0.1, 0.3, WEISS, 0.02, 0.5), 0.9, 'tuch');
    const tisch = teil(D.tisch.length, (f) => { f.rohr([[0, 0.4, 0, 0.62], [0, 0.46, 0, 0.62]], HOLZ, 0.06, { n: 2, m: 24 }); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * 1.571; f.rohr([[Math.cos(a) * 0.42, 0.4, Math.sin(a) * 0.42, 0.05], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0.035]], '#7d5232', 0.05, { n: 2, m: 8 }); } });
    const kanne = teil(D.tisch.length, (f) => f.kugel(0, 0.17, 0, 0.2, 0.17, 0.2, '#2f9fa4', 0.14).kugel(0, 0.35, 0, 0.045, 0.04, 0.045, HOSE, 0.2, 8, 10).kugel(0, 0.31, 0, 0.1, 0.03, 0.1, '#23777b', 0.12, 8, 14).rohr([[0.16, 0.13, 0, 0.05], [0.28, 0.2, 0, 0.035], [0.33, 0.33, 0, 0.026]], '#2f9fa4', 0.14, { m: 8 }).rohr([[-0.17, 0.26, 0, 0.022], [-0.32, 0.25, 0, 0.022], [-0.31, 0.1, 0, 0.022], [-0.18, 0.08, 0, 0.022]], '#23777b', 0.12, { m: 7 }), 0.3);
    const tasse = teil(D.tisch.length * 3, (f) => f.rohr([[0, 0, 0, 0.06], [0, 0.1, 0, 0.09]], '#ffe2b0', 0.16, { n: 3, m: 12 }).kugel(0, 0.115, 0, 0.075, 0.02, 0.075, '#b5651d', 0.25, 6, 12), 0.3);
    const roller = teil(D.roller.length, (f) => {
      const ROSA = '#a63a4e', GRAU = '#8d9396', GUMMI = '#17181a', O = { m: 26, bezug: [1, 0, 0] as const };
      for (const z of [-0.62, 0.66]) { f.lage(0, 0.25, z, 0, Math.PI / 2, 0).reif(0, 0, 0, 0.195, 0.052, GUMMI, 0, 36, 14).reif(0, 0, 0, 0.13, 0.016, GRAU, 0, 30, 8).kugel(0, 0, 0, 0.045, 0.045, 0.06, GRAU, 0, 10, 14); for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5; f.rohr([[0, 0, 0, 0.014], [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0, 0.012]], GRAU, 0, { n: 2, m: 8 }); } f.lage(); }
      // Trittbrett, Heck mit Backen, Beinschild aus dünnem Blech mit umlaufender Zierleiste
      f.rohr([[0, 0.24, 0.34, 0.17, 0.025], [0, 0.235, 0.1, 0.19, 0.03], [0, 0.25, -0.18, 0.17, 0.03]], '#3a3c3f', 0, O);
      f.rohr([[0, 0.3, -0.16, 0.13, 0.05], [0, 0.5, -0.3, 0.165, 0.15], [0, 0.53, -0.6, 0.18, 0.15], [0, 0.5, -0.86, 0.12, 0.09], [0, 0.47, -0.98, 0.05, 0.03]], ROSA, 0, { ...O, n: 36 });
      f.rohr([[0, 0.24, 0.36, 0.15, 0.016], [0, 0.5, 0.45, 0.2, 0.018], [0, 0.78, 0.44, 0.19, 0.018], [0, 0.95, 0.4, 0.1, 0.03]], ROSA, 0, { ...O, n: 30 });
      for (const s of [-1, 1]) f.rohr([[s * 0.15, 0.26, 0.37, 0.007], [s * 0.202, 0.5, 0.46, 0.007], [s * 0.192, 0.78, 0.45, 0.007], [s * 0.1, 0.95, 0.41, 0.007]], GRAU, 0, { n: 26, m: 8 }).kugel(s * 0.165, 0.5, -0.88, 0.022, 0.03, 0.03, '#c8641e', 0, 8, 10);
      f.rohr([[0, 0.25, 0.66, 0.026], [0, 0.62, 0.52, 0.03], [0, 1.0, 0.4, 0.028]], GRAU, 0, { n: 8, m: 12 }).rohr([[0, 0.35, 0.86, 0.045, 0.01], [0, 0.465, 0.72, 0.062, 0.012], [0, 0.44, 0.54, 0.055, 0.012]], ROSA, 0, { ...O, n: 20 });
      f.kugel(0, 1.0, 0.45, 0.085, 0.075, 0.075, ROSA, 0, 16, 22).kugel(0, 1.0, 0.51, 0.06, 0.055, 0.03, '#e9e6dc', 0.1, 12, 18).lage(0, 1.0, 0.515).reif(0, 0, 0, 0.062, 0.007, GRAU, 0, 28, 8).lage();
      for (const s of [-1, 1]) f.rohr([[0, 1.03, 0.4, 0.014], [s * 0.18, 1.07, 0.36, 0.013], [s * 0.24, 1.07, 0.33, 0.013]], GRAU, 0, { n: 10, m: 10 }).rohr([[s * 0.23, 1.07, 0.335, 0.019], [s * 0.34, 1.065, 0.28, 0.019]], GUMMI, 0, { n: 4, m: 12 }).rohr([[s * 0.2, 1.06, 0.38, 0.005], [s * 0.33, 1.05, 0.33, 0.004]], GRAU, 0, { n: 3, m: 6 })
        .rohr([[s * 0.17, 1.08, 0.36, 0.006], [s * 0.23, 1.26, 0.37, 0.006]], GRAU, 0, { n: 3, m: 6 }).kugel(s * 0.235, 1.31, 0.37, 0.055, 0.04, 0.012, GUMMI, 0, 10, 16);
      f.rohr([[0, 0.7, -0.18, 0.1, 0.03], [0, 0.735, -0.4, 0.13, 0.04], [0, 0.735, -0.66, 0.135, 0.04], [0, 0.72, -0.84, 0.1, 0.03]], '#4a2f1f', 0, { ...O, n: 26 }).rohr([[0.14, 0.24, -0.3, 0.03], [0.17, 0.22, -0.7, 0.045], [0.17, 0.24, -0.98, 0.04]], '#6a6d70', 0, { n: 12, m: 14 });
      f.quader(0, 0.4, -0.985, 0.09, 0.055, 0.006, '#e8e6de').kugel(0, 0.53, -0.955, 0.05, 0.03, 0.025, '#8e1c1a', 0.1, 8, 12);
      // Obstkiste auf dem Gepäckträger
      f.quader(0, 0.97, -0.86, 0.22, 0.13, 0.18, HOLZ, 0.08); for (let i = 0; i < 6; i++) f.kugel(-0.13 + (i % 3) * 0.13, 1.13, -0.94 + Math.floor(i / 3) * 0.15, 0.08, 0.08, 0.08, i % 2 ? '#ff9a2e' : '#ffd23e', 0.2, 8, 12);
    }, 0.35);
    const hund = teil(D.hund.length, (f) => {
      // Schläft auf dem Rücken, alle viere in der Luft
      const F = '#d9a25e', H = '#fff0d8';
      f.rohr([[0, 0.24, -0.4, 0.2], [0, 0.26, 0, 0.23], [0, 0.23, 0.36, 0.17], [0, 0.18, 0.52, 0.12]], (u, v) => (Math.abs(v - 0.5) > 0.32 ? F : H), 0.08, { m: 16 }).kugel(0, 0.2, 0.72, 0.17, 0.16, 0.2, F, 0.08).kugel(0, 0.25, 0.93, 0.09, 0.08, 0.13, H, 0.1, 10, 12).kugel(0, 0.24, 1.06, 0.045, 0.04, 0.035, DUNKEL, 0, 8, 10).kugel(0.05, 0.34, 0.93, 0.035, 0.02, 0.08, '#ff7f9a', 0.2, 8, 10);
      for (const s of [-1, 1]) f.kugel(s * 0.2, 0.1, 0.7, 0.13, 0.03, 0.09, '#b9803f', 0.06, 8, 10).rohr([[s * 0.13, 0.36, 0.28, 0.065], [s * 0.17, 0.6, 0.32, 0.05], [s * 0.15, 0.68, 0.44, 0.055]], F, 0.08, { m: 8 }).rohr([[s * 0.13, 0.36, -0.3, 0.08], [s * 0.2, 0.58, -0.34, 0.055], [s * 0.18, 0.68, -0.22, 0.055]], F, 0.08, { m: 8 });
      f.rohr([[0, 0.2, -0.55, 0.05], [0.1, 0.12, -0.8, 0.045], [0.28, 0.14, -0.92, 0.03]], F, 0.08, { m: 8 });
    });
    const NB = 90, bluete = teil(NB, (f) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.lage(0, 0, 0, 0, a, 0).kugel(0, 0.012, 0.085, 0.052, 0.016, 0.08, (u, v) => (Math.cos(v * TAU) < -0.45 ? '#ffc93c' : '#fff6ea'), 0.3, 3, 7); } f.lage(); });
    bluete.netz.castShadow = false;

    MATTEN.forEach((m, i) => matte.farbe(i, new Color(m[5])));
    for (let i = 0; i < D.meister.length * 6; i++) kissen.farbe(i, new Color(['#b98a34', '#a3553a', '#8f4358', '#2f6a6d', '#cfc2a4', '#5f4468'][i % 6]!));
    for (let i = 0; i < D.roller.length; i++) roller.farbe(i, new Color(['#ffffff', '#b9f2ee', '#fff0a8'][i % 3]!));

    const lap = MATTEN.map(() => ({ h: 0, v: 0, warte: -1, schreck: 9, hutH: 0, hutV: 0 })), B = Array.from({ length: NB }, () => ({ p: new Vector3(0, -99, 0), v: 0, s: 0, ph: 0 }));
    const p = new Vector3(), q = new Quaternion(), e = new Euler(), M = new Matrix4(), T = new Matrix4(), ein = new Vector3(1, 1, 1);
    const lege = (v: Vielfach, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1): void => v.setze(i, p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s);
    /** Kind im Gestell der Hängematte: Drehung um deren Querachse. */
    const inMatte = (v: Vielfach, i: number, x: number, y: number, z: number, rz = 0, ry = 0): void => { v.netz.setMatrixAt(i, T.multiplyMatrices(M, T.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, rz)), ein))); };

    let traeg = 0, seitS = 0, nB = 0, takt = 0, sturz = false;
    w.beiTat((a) => { if (a.art === 'sturz') sturz = true; });
    w.jeBild((t) => {
      const dt = w.dt, F = RUMMEL.fahrt, manual = F.manualS > 0.2, schiene = F.schiene !== null && !manual, an = manual || schiene;
      const ruhe = 1 - 0.6 * Math.min(1, Math.abs(F.nadel)), soll = an ? (schiene ? 0.5 : 1) * ruhe : 0;
      seitS = an ? seitS + dt : 0;
      traeg += (soll - traeg) * (1 - Math.exp(-dt * (an ? 4.5 : 5)));
      AUFTRIEB.h = traeg * weich(0.2, 2.6, seitS);
      if (an) { takt -= dt; if (takt <= 0) { const n = Math.min(7, Math.floor(seitS / 0.75)); klang('sriHebt', { x: RUMMEL.x + RUMMEL.dx * 5, y: RUMMEL.y, z: RUMMEL.z + RUMMEL.dz * 5 }, schiene ? 0.55 : 0.9, n); takt = 0.75; } } else takt = 0.05;
      const hoch = traeg * (0.6 + 0.4 * weich(0.4, 3, seitS));

      let dumpf = 0;
      for (const d of alle) {
        const dx = d.x - RUMMEL.x, dz = d.z - RUMMEL.z, l = Math.hypot(dx, dz), vor = (dx * RUMMEL.dx + dz * RUMMEL.dz) / (l || 1);
        if (an) { if (!d.an && l < 46 && (vor > 0.25 || l < 7) && seitS * 36 > l - 8 && Math.abs(d.y - RUMMEL.y) < 9) { d.an = true; d.boden = false; } else if (d.an && l > 62) { d.an = false; d.warte = 0; } } else if (d.an) { d.an = false; d.warte = sturz ? 0 : 0.05 + 0.35 * wuerfel(Math.floor(d.ph * 100)); }
        if (d.an) { const z = d.hub * hoch * (0.94 + 0.06 * Math.sin(t * 1.3 + d.ph)); d.v += ((z - d.h) * 20 - d.v * 6.5) * dt; d.h = Math.max(0, d.h + d.v * dt); }
        else if (!d.boden) {
          d.warte -= dt;
          if (d.warte <= 0) {
            // Sanftes Absetzen: bremst kurz vor dem Boden. Nach einem Sturz freier Fall.
            if (sturz) d.v -= 13 * dt; else { const z = -0.5 - 1.9 * d.h; d.v += (z - d.v) * (1 - Math.exp(-dt * 7)); }
            d.h += d.v * dt;
            if (d.h <= 0) { d.h = 0; if (sturz && d.v < -2.2) d.v *= -0.32; else { d.v = 0; d.boden = true; } if (l < 34 && dumpf < 2) { dumpf++; klang(sturz ? 'sriKracht' : 'sriSetzt', d, sturz ? 0.8 : 0.5, Math.floor(d.ph * 3)); } }
          }
        }
      }
      if (!an && alle.every((d) => d.boden)) sturz = false;

      for (const [i, d] of D.matte.entries()) {
        const s = lap[i]!, k = Math.min(1, d.h / 1.2), L = MATTEN[i]!, lang = Math.hypot(L[2] - L[0], L[3] - L[1]) / 4.75, wieg = Math.sin(t * 0.9 + d.ph);
        // Die Nuss steigt am höchsten und kommt zuletzt.
        if (d.an) { s.warte = 0.5; s.h += ((1.05 * k + 0.08 * Math.sin(t * 1.7 + d.ph) * k) - s.h) * (1 - Math.exp(-dt * 4)); s.v = 0; }
        else if (s.h > 0) {
          if (d.boden) s.warte -= dt;
          if (s.warte <= 0 && d.boden) { s.v -= 9.8 * dt; s.h += s.v * dt; if (s.h <= 0) { s.h = 0; s.v = 0; if (Math.hypot(d.x - RUMMEL.x, d.z - RUMMEL.z) < 60) { klang('sriPlopp', d, 1); klang('sriHuch', d, 0.9, i % 4); } s.schreck = 0; s.hutV = 4.6; } }
        }
        s.schreck += dt;
        if (s.hutH > 0 || s.hutV > 0) { s.hutV -= 9.8 * dt; s.hutH = Math.max(0, s.hutH + s.hutV * dt); if (s.hutH === 0) s.hutV = 0; }
        const auf = weich(0, 0.12, s.schreck) * (1 - weich(1.5, 2.3, s.schreck));
        M.compose(p.set(d.x, d.y + d.h, d.z), q.setFromEuler(e.set(0.1 * wieg * (0.4 + k), d.yaw + 0.16 * k * Math.sin(t * 0.5 + d.ph), 0.05 * k * Math.sin(t * 0.8 + d.ph), 'YXZ')), ein.set(1, 1, 1));
        matte.netz.setMatrixAt(i, T.multiplyMatrices(M, T.makeScale(lang, 1, 1)));
        const y = -0.5 + 0.42 * k, atem = 0.015 * Math.sin(t * 1.6 + d.ph);
        inMatte(beine, i, 0.05, y, 0);
        inMatte(oben, i, 0.05, y + atem, 0, -1.2 * auf);
        const c = Math.cos(1.2 * auf), si = Math.sin(1.2 * auf), hx = -0.9, hy = 0.42;
        inMatte(hut, i, 0.05 + hx * c + hy * si, y + atem - hx * si + hy * c + s.hutH * 0.8 + 0.18 * k, 0, 0.12 - 1.2 * auf, t * 0.6 * k + s.hutH * 5);
        nuss.netz.setMatrixAt(i, T.multiplyMatrices(M, T.compose(p.set(0.12, y + 0.36 + s.h, 0), q.setFromEuler(e.set(s.h * 1.1, s.h * 2.1, 0)), ein)));
      }
      D.nuss.forEach((d, i) => lege(nuss, NM + i, d.x, d.y + d.h, d.z, d.h * 1.3 + 0.2, d.yaw + d.h * 0.9, d.h * 0.7));
      D.meister.forEach((d, i) => {
        const k = Math.min(1, d.h / 1.5);
        lege(meister, i, d.x, d.y + d.h + 0.02, d.z, 0, Math.atan2(RUMMEL.x - d.x, RUMMEL.z - d.z), 0.04 * k * Math.sin(t + d.ph));
        for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + d.h * 0.7, r = 1.5 - 0.25 * k; lege(kissen, i * 6 + j, d.x + Math.sin(a) * r, d.y + d.h * (0.55 + 0.12 * (j % 3)) + 0.01, d.z + Math.cos(a) * r, 0.25 * k * Math.sin(t + j), a + j, 0.25 * k * Math.cos(t * 0.8 + j)); }
      });
      D.tisch.forEach((d, i) => {
        const k = Math.min(1, d.h);
        lege(tisch, i, d.x, d.y + d.h, d.z, 0.08 * k * Math.sin(t * 0.9 + d.ph), d.yaw, 0.08 * k * Math.cos(t * 0.7 + d.ph));
        lege(kanne, i, d.x, d.y + d.h * 1.75 + 0.47, d.z, 0, d.yaw + d.h * 0.8, -0.35 * k);
        for (let j = 0; j < 3; j++) { const a = j * 2.09 + d.h * 0.5; lege(tasse, i * 3 + j, d.x + Math.cos(a) * 0.42, d.y + d.h * (1.35 + 0.2 * j) + 0.47, d.z + Math.sin(a) * 0.42, 0.3 * k * Math.sin(t + j * 2), 0, 0.3 * k * Math.cos(t * 1.1 + j)); }
      });
      D.roller.forEach((d, i) => lege(roller, i, d.x, d.y + d.h, d.z, -0.16 * Math.min(1, d.h) + 0.05 * Math.sin(t * 0.8) * Math.min(1, d.h), d.yaw + d.h * 0.22, 0.12 * Math.min(1, d.h) * Math.sin(t * 0.6 + d.ph)));
      D.hund.forEach((d, i) => lege(hund, i, d.x, d.y + d.h, d.z, 0.12 * Math.min(1, d.h) * Math.sin(t + d.ph), d.yaw + d.h * 0.6, 0.2 * Math.min(1, d.h) * Math.sin(t * 0.7 + d.ph) + 0.04 * Math.sin(t * 9) * weich(0.5, 1, Math.sin(t * 0.7 + d.ph))));

      // Frangipani löst sich ringsum vom Boden und steht in der Luft
      for (const [i, o] of B.entries()) {
        const hinter = (o.p.x - RUMMEL.x) * RUMMEL.dx + (o.p.z - RUMMEL.z) * RUMMEL.dz < -4;
        if (an && nB < i + 1 && (o.s <= 0.01 || hinter)) {
          const vor = 7 + 24 * wuerfel(i + Math.floor(t * 7), 1), seit = (wuerfel(i + Math.floor(t * 5), 4) - 0.5) * (6 + vor * 0.8), x = RUMMEL.x + RUMMEL.dx * vor - RUMMEL.dz * seit, z = RUMMEL.z + RUMMEL.dz * vor + RUMMEL.dx * seit, y = w.boden(x, RUMMEL.y + 1.6, z, 6);
          nB = i + 1;
          if (y !== null) { o.p.set(x, y + 0.05, z); o.s = 0.011; o.v = 0; o.ph = wuerfel(i, 9) * TAU; }
        }
        if (o.s <= 0) { bluete.weg(i); continue; }
        o.v += ((an ? 0.5 * traeg * Math.exp(-0.2 * seitS) + 0.08 * Math.sin(t + o.ph) : -0.8) - o.v) * (1 - Math.exp(-dt * 3));
        o.p.y += o.v * dt;
        o.s = an ? Math.min(1, o.s + dt * 2.2) : o.s - dt * 0.55;
        lege(bluete, i, o.p.x + 0.12 * Math.sin(t * 0.9 + o.ph), o.p.y, o.p.z, 0.6 * Math.sin(t * 0.7 + o.ph), t * 0.6 + o.ph, 0.5 * Math.cos(t * 0.6 + o.ph), 1.05 * Math.max(0, Math.min(1, o.s)) * weich(2.2, 5, Math.hypot(o.p.x - RUMMEL.x, o.p.z - RUMMEL.z)));
      }
      if (nB >= NB || !an) nB = 0;
      for (const v of [matte, beine, oben, hut, nuss, meister, kissen, tisch, kanne, tasse, roller, hund, bluete]) v.fertig();
    });
  });
}
