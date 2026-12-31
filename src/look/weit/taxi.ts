/** src/look/weit/taxi.ts: ein richtiges Taxi. Karosserie, Glasaufbau, Radläufe, Stoßfänger, Fugen; Nase nach +z, Radunterkante bei y = -0,76. */
import { Color } from 'three';
import type { Form } from './wahrzeichen/werkzeug';

const HIMMEL = new Color('#6f8494');
const GELB = '#e8a90c', GLAS = '#17232c', SCHWARZ = '#14161a', GUMMI = '#17181a', STAHL = '#a9aeb2', WEISS = '#fff0cf', FUGE = '#5f4506';

/** Stützstellen linear lesen. */
const lies = (T: readonly (readonly [number, number])[], z: number): number => {
  for (let i = 1; i < T.length; i++) if (z <= T[i]![0]) { const [a, b] = T[i - 1]!, [c, d] = T[i]!, t = Math.max(0, (z - a) / (c - a)); return b + (d - b) * t * t * (3 - 2 * t); }
  return T[T.length - 1]![1];
};
const OBEN = [[-2.5, 0.12], [-2.38, 0.3], [-1.5, 0.36], [1, 0.36], [1.9, 0.27], [2.36, 0.17], [2.5, 0.02]] as const, UNTEN = [[-2.5, -0.18], [-2.3, -0.36], [2.3, -0.38], [2.5, -0.22]] as const;
const BREIT = [[-2.5, 0.8], [-2.25, 0.93], [-1, 1], [1, 1], [2.2, 0.94], [2.5, 0.78]] as const;
/** Dachlinie des Glasaufbaus: Frontscheibe, Dach, Heckscheibe. */
const DACH = [[-1.62, 0.3], [-1.02, 0.9], [-0.8, 0.95], [0.12, 0.96], [0.34, 0.9], [1.12, 0.3]] as const;
/** Schnitte des Glasaufbaus längs (m) und rundherum (Grad). */
const QUER = [-1.62, -1.34, -1.06, -1.04, -0.96, -0.94, -0.42, -0.4, -0.32, -0.3, 0.19, 0.21, 0.41, 0.43, 0.78, 1.12] as const, HALB = [0, 20, 36, 37.6, 39.2, 52, 90, 135] as const;
const RUND = [...HALB, 180, ...[...HALB].reverse().map((g) => 360 - g)];
const eck = (x: number, e: number): number => Math.sign(x) * Math.pow(Math.abs(x), e);

/** fern: ohne Kleinteile und gröber gerundet, für Schwärme in der Ferne (ein Sechstel der Dreiecke). */
export function taxi(f: Form, fern: boolean | 'karo' = false): void {
  f.sparsam = true;
  const N = fern ? 12 : 24, R = fern ? 16 : 24;
  // Karosserie: Schnitte quer zur Fahrt, Flanken fast senkrecht, Schulter weich
  f.netz.gitter(N, R, (u, v, o) => {
    const z = -2.5 + 5 * u, a = v * Math.PI * 2, y0 = lies(UNTEN, z), y1 = lies(OBEN, z), m = (y0 + y1) / 2, c = eck(Math.sin(a), 0.26), s = eck(Math.cos(a), 0.4), zu = u < 0.001 || u > 0.999 ? 0 : 1;
    o.x = c * lies(BREIT, z) * (1 - 0.05 * Math.max(0, s)) * zu; o.y = m + s * ((y1 - y0) / 2) * zu; o.z = z;
    o.c.set(s < -0.8 && Math.abs(c) < 0.8 ? (Math.abs(z % 0.9) < 0.12 ? '#3b3d3e' : '#5a5a56') : GELB); o.a = 0; o.b = 0;
  }, true);
  // Glasaufbau, nach oben eingezogen; Säulen und Dach sind lackiert
  // Die Ecken sitzen paarweise dicht an den Farbgrenzen, sonst verläuft der Lack in die Scheiben
  f.netz.gitter(QUER.length - 1, RUND.length - 1, (u, v, o) => {
    const z = QUER[Math.round(u * (QUER.length - 1))]!, a = (RUND[Math.round(v * (RUND.length - 1))]! * Math.PI) / 180, y1 = lies(DACH, z), c = eck(Math.sin(a), 0.3), s = eck(Math.cos(a), 0.3), h = Math.max(0, s), hoch = (y1 - 0.3) / 0.66;
    o.x = c * (0.9 - 0.18 * h * hoch); o.y = 0.3 + (y1 - 0.3) * h; o.z = z;
    const oben = h > 0.93 && z < 0.2 && z > -0.95, saeule = Math.abs(c) > 0.86 && (Math.abs(z + 0.36) < 0.05 || z < -1.05 || z > 0.42 && h > 0.5);
    // In den Scheiben steht oben der helle Himmel, unten das dunkle Wageninnere
    if (oben || saeule) o.c.set(GELB); else o.c.set(GLAS).lerp(HIMMEL, Math.min(1, hoch * h) * (Math.abs(c) > 0.86 ? 0.45 : 0.8));
    o.a = 0; o.b = 0;
  }, true);
  // Unterboden: Achsen, Kardantunnel, Auspuff. Beim Domino sieht man genau darauf
  for (const z of [-1.52, 1.52]) f.kugel(0, -0.4, z, 0.8, 0.055, 0.07, '#77746d', 0, 4, 8, 0.4);
  f.kugel(0, -0.38, -0.1, 0.13, 0.07, 1.5, '#62605a', 0, 4, 8, 0.4).kugel(0.42, -0.42, -1.75, 0.2, 0.09, 0.42, '#a39a8c', 0, 5, 9, 0.5).kugel(0.42, -0.41, 0.1, 0.045, 0.045, 1.6, '#96785c', 0, 4, 7, 0.4);
  if (fern) {
    // Stehende Reihen sieht man auch aus 30 m noch genau: Schachbrett und dunkle Radnaben bleiben
    if (fern === 'karo') for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) f.kugel(s * 1.0, 0.05 + (i % 2) * 0.09, -0.98 + i * 0.21, 0.014, 0.045, 0.1, SCHWARZ, 0, 3, 4, 0.1);
      for (const z of [-1.52, 1.52]) for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; f.kugel(s * 1.085, -0.38 + Math.cos(a) * 0.115, z + Math.sin(a) * 0.115, 0.03, 0.028, 0.028, '#15171a', 0, 3, 5); }
    }
    f.quader(0, 1.08, -0.3, 0.34, 0.1, 0.13, WEISS, 0.9, 0.25);
    // Türfugen, Haubenfuge und Kennzeichen: Ohne sie ist der Wagen aus der Nähe ein gelber Klumpen
    for (const s of [-1, 1]) for (const z of [-1.18, -0.36, 0.86]) f.kugel(s * 1.0, 0.02, z, 0.007, 0.28, 0.011, FUGE, 0, 3, 4, 0.2);
    for (const [z, w] of [[1.2, 0.78], [-1.72, 0.74]] as const) f.kugel(0, lies(OBEN, z) - 0.002, z, w, 0.006, 0.012, FUGE, 0, 3, 4, 0.2);
    for (const s of [-1, 1]) f.quader(0, -0.22, s * 2.6, 0.2, 0.06, 0.02, '#d2d2cc', 0.05, 0.2);
    for (const s of [-1, 1]) {
      f.kugel(0, -0.26, s * 2.5, 0.92, 0.11, 0.1, '#2a2c30', 0, 5, 10, 0.3).kugel(s * 1.0, 0.09, 0, 0.012, 0.07, 1.05, SCHWARZ, 0, 4, 8, 0.2);
      f.kugel(s * 0.66, 0.02, 2.43, 0.15, 0.075, 0.07, WEISS, 1.0, 5, 9, 0.35).kugel(s * 0.71, 0.08, -2.46, 0.16, 0.07, 0.05, '#c0121c', 0.7, 5, 9, 0.3).kugel(s * 0.45, 0.08, -2.46, 0.07, 0.06, 0.045, '#d8d4cc', 0.15, 4, 6, 0.3);
      for (const z of [-1.52, 1.52]) f.lage(s * 0.985, -0.38, z, 0, Math.PI / 2).rohr([[0, 0, -s * 0.1, 0.385], [0, 0, s * 0.075, 0.385], [0, 0, s * 0.1, 0.34], [0, 0, s * 0.1, 0.03]], GUMMI, 0, { n: 3, m: 16 }).kugel(0, 0, s * 0.07, 0.235, 0.235, 0.045, '#868b8f', 0, 3, 16).kugel(0, 0, s * 0.108, 0.13, 0.13, 0.02, '#3c4043', 0, 2, 10).lage();
    }
    return;
  }
  f.quader(0, 0.945, -0.36, 0.69, 0.035, 0.56, GELB, 0, 0.35);
  // Dachschild
  f.quader(0, 1.02, -0.3, 0.44, 0.03, 0.2, SCHWARZ, 0, 0.25).quader(0, 1.13, -0.3, 0.38, 0.1, 0.13, WEISS, 1.3, 0.25);
  // Stoßfänger, Grill, Scheinwerfer
  for (const s of [-1, 1]) f.quader(0, -0.26, s * 2.5, 0.92, 0.11, 0.1, '#2a2c30', 0, 0.3).quader(0, -0.24, s * 2.6, 0.17, 0.055, 0.012, '#dcdcd6', 0.1, 0.2);
  // Zeichen auf den Kennzeichen, Fugen von Haube und Kofferraum, Wischer
  for (const s of [-1, 1]) for (const [x, w] of [[-0.12, 0.017], [-0.078, 0.013], [-0.036, 0.017], [0.03, 0.013], [0.072, 0.017], [0.114, 0.015]] as const) f.kugel(x, -0.24, s * 2.612, w, 0.027, 0.004, '#1c2a55', 0, 3, 4, 0.1);
  for (const [z, w] of [[1.2, 0.8], [-1.72, 0.76]] as const) f.kugel(0, lies(OBEN, z) - 0.002, z, w, 0.005, 0.008, FUGE, 0, 3, 6, 0.2);
  for (const x of [-0.3, 0.24]) f.kugel(x, 0.395, 1.0, 0.25, 0.008, 0.012, SCHWARZ, 0, 3, 5, 0.3);
  f.quader(0, 0, 2.47, 0.42, 0.1, 0.05, SCHWARZ, 0, 0.25);
  for (let i = 0; i < 4; i++) f.quader(0, -0.06 + i * 0.04, 2.515, 0.4, 0.007, 0.012, STAHL, 0, 0.3);
  // Bodenblech etwas höher als Achsen, Tunnel und Auspuff, sonst verschwinden sie darin. Längsträger, Querträger, Tank, Ölwanne, Hitzeblech
  f.quader(0, -0.345, 0, 0.88, 0.04, 2.2, '#4a4843', 0, 0.3);
  for (const s of [-1, 1]) f.quader(s * 0.62, -0.4, 0, 0.055, 0.035, 2.05, '#33322f', 0, 0.3).kugel(s * 0.52, -0.42, 1.2, 0.05, 0.045, 0.5, '#7b7467', 0, 4, 7, 0.5).kugel(s * 0.72, -0.4, -1.52, 0.09, 0.09, 0.16, '#8d8779', 0, 5, 9);
  for (const z of [-0.95, 0.85, 1.95]) f.quader(0, -0.395, z, 0.62, 0.03, 0.06, '#3a3833', 0, 0.3);
  f.quader(-0.3, -0.42, -1.95, 0.3, 0.06, 0.24, '#8a8474', 0, 0.5).quader(0, -0.43, 1.45, 0.24, 0.07, 0.3, '#6b655a', 0, 0.5).quader(0.32, -0.392, 0.3, 0.2, 0.012, 0.75, '#a19a8b', 0, 0.2);
  f.kugel(0, -0.42, -1.52, 0.17, 0.12, 0.15, '#6f6a60', 0, 6, 10);
  for (const s of [-1, 1]) {
    f.quader(s * 0.63, 0.01, 2.44, 0.18, 0.095, 0.07, WEISS, 1.5, 0.35).quader(s * 0.86, -0.02, 2.36, 0.05, 0.07, 0.08, '#ff9a2a', 0.5, 0.35);
    f.quader(s * 0.68, 0.08, -2.46, 0.2, 0.08, 0.05, '#d2121c', 0.9, 0.3).quader(s * 0.4, 0.08, -2.47, 0.06, 0.07, 0.04, '#e8e4dc', 0.2, 0.3);
    // Schachbrett, Türfugen, Griffe, Spiegel
    for (let i = 0; i < 14; i++) for (const r of [0, 1]) if ((i + r) % 2) f.kugel(s * 1.0, 0.055 + r * 0.075, -1.02 + i * 0.15, 0.008, 0.0375, 0.075, SCHWARZ, 0, 4, 8, 0.1);
    for (const z of [-1.18, -0.36, 0.86]) f.kugel(s * 1.0, 0, z, 0.006, 0.3, 0.008, FUGE, 0, 4, 6, 0.2);
    for (const z of [-0.98, -0.18]) f.kugel(s * 1.0, 0.24, z, 0.022, 0.018, 0.085, STAHL, 0, 5, 8, 0.4);
    f.kugel(s * 1.03, 0.42, 0.86, 0.1, 0.07, 0.05, GELB, 0, 7, 10, 0.5);
    f.kugel(s * 1.0, -0.29, 0, 0.02, 0.05, 1.05, SCHWARZ, 0, 5, 8, 0.3);
    // Radlauf, Reifen, Felge
    for (const z of [-1.52, 1.52]) {
      f.lage(s * 0.985, -0.38, z, 0, Math.PI / 2).rohr([[0, 0.02, -s * 0.1, 0.425], [0, 0.02, s * 0.03, 0.425], [0, 0.02, s * 0.031, 0.03]], '#0b0c0e', 0, { n: 2, m: 22 });
      f.reif(0, 0, s * 0.01, 0.275, 0.105, GUMMI, 0, 18, 7, 0.95).kugel(0, 0, s * 0.03, 0.2, 0.2, 0.07, STAHL, 0, 6, 16).kugel(0, 0, s * 0.09, 0.06, 0.06, 0.03, '#5d6266', 0, 5, 10);
      for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; f.kugel(Math.sin(a) * 0.125, Math.cos(a) * 0.125, s * 0.095, 0.03, 0.045, 0.012, '#15171a', 0, 4, 7); }
      f.lage();
    }
  }
}
