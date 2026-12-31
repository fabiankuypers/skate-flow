/**
 * src/look/weit/regenbogenNacht.ts: das Nachtfest rund um die Regenbogendruckerei. Einmal im Jahr zieht eine Stadt aus Lichtern auf das
 * Staubmeer: ein Riese aus Bleistiften, genau in der Achse vom Start durch das Loch im Plakat, ein Tempel aus geschnittenem Papier,
 * Kuppeln und Zelte in Bögen, Laternenmasten um den Tisch und Kunstfahrzeuge, die draußen ihre Runden drehen.
 * Beim Großereignis fängt der Riese Feuer. Flammen und Lichter schwellen langsam, nichts davon blinkt (tools/blitz-probe.mjs).
 * Alles ist eigen: kein Name, kein Zeichen und keine Figur eines echten Festivals. Nur Bild, keine Kollision.
 */
import { PLAKAT, WOLKEN } from '../../levels/weit/regenbogen';
import { KARTON, PAPIER, TINTE, TON } from '../druck';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import { koffer } from './einrichtung';
import type { Buehne } from './leben';
import { RUMMEL } from './rummel';
import { mod, TAU, weich, Wolke } from './spektakel/arroyo';

const HOLZ = '#7d5a3c', HOLZ2 = '#54392a', GLUT = '#ffb46a', KUPFER = '#c9793f';
/** Der Riese steht hinter dem Plakat: Vom Start aus rahmt ihn der Regenbogenring. */
export const RIESE = { x: PLAKAT.x, z: 400, fuss: 19 } as const;
const TEMPEL = { x: -265, z: 40 } as const;
const ton = (i: number): Tint => TON[mod(i, 7)]!;

/** Leuchtröhre mit Lichthof. */
function roehre(k: Kit, p: readonly P3[], r: number, farbe: Tint, hell = 1.5): void { k.tube('glow', p, r, 6, scale(farbe, hell), { shadow: false }); }

/** Bleistift zwischen zwei Punkten, Spitze bei b, an einer Kante läuft eine Leuchtröhre mit. */
function stift(k: Kit, a: P3, b: P3, r: number, farbe: Tint, licht: Tint, seite: P3): void {
  const q = (t: number, o = 0): P3 => [a[0] + (b[0] - a[0]) * t + seite[0] * o, a[1] + (b[1] - a[1]) * t + seite[1] * o, a[2] + (b[2] - a[2]) * t + seite[2] * o];
  k.tube('paint', [q(0), q(0.86)], r, 6, farbe, { shadow: false });
  k.tube('paint', [q(0.86), q(0.96)], [r * 0.98, r * 0.34], 10, '#a9805c', { shadow: false, cap: false });
  k.tube('paint', [q(0.96), q(1)], [r * 0.34, 0.05], 8, farbe, { shadow: false, cap: false });
  for (const o of [r + 0.35, -r - 0.35]) roehre(k, [q(0.02, o), q(0.86, o)], 0.42, licht);
}

/** Der Riese: Beine, Rippen und erhobene Arme aus Bleistiften, der Kopf ist ein Passkreuz. Darunter eine Stufenpyramide aus Papier. */
function riese(k: Kit): void {
  const { x, z, fuss } = RIESE, P = (a: number, y: number, d = 0): P3 => [x + a, y, z + d];
  for (let i = 0, y = WOLKEN - 3; y < fuss - 0.1; i++) {
    const h = 5.7, w = 58 - i * 7.5;
    k.block('schnitt', x, y, z, w, h, w, [1, 1, 1], i % 2 ? 2 : -2, '');
    for (const e of [-1, 1]) { roehre(k, [[x - w / 2, y + h + 0.2, z + e * w / 2], [x + w / 2, y + h + 0.2, z + e * w / 2]], 0.3, ton(6 - i)); roehre(k, [[x + e * w / 2, y + h + 0.2, z - w / 2], [x + e * w / 2, y + h + 0.2, z + w / 2]], 0.3, ton(6 - i)); }
    y += h;
  }
  const V: P3 = [1, 0, 0];
  for (const e of [-1, 1]) {
    stift(k, P(e * 9, fuss), P(e * 2.4, fuss + 31), 1.7, ton(e > 0 ? 0 : 5), GLUT, V);
    // Arme: Ellbogen auf Schulterhöhe, die Hände sind Bleistiftspitzen
    k.tube('paint', [P(e * 5, fuss + 47), P(e * 12, fuss + 48)], 1.5, 8, KARTON, { shadow: false });
    stift(k, P(e * 12, fuss + 46), P(e * 17, fuss + 72), 1.5, ton(e > 0 ? 1 : 6), GLUT, V);
  }
  // Rumpf: Rippen aus gebogenem Holz, dahinter glüht es
  for (let i = 0; i < 9; i++) {
    const y = fuss + 29 + i * 2.3, w = 3.4 + 3.4 * (i / 8) ** 0.8, n = 16;
    k.tube('paint', Array.from({ length: n + 1 }, (_, j): P3 => { const a = (j / n) * TAU; return P(Math.cos(a) * w, y + 0.5 * Math.sin(a * 2), Math.sin(a) * w * 0.55); }), 0.42, 6, i % 2 ? HOLZ : KUPFER, { shadow: false, cap: false });
    k.halo(P(0, y), 5.5, GLUT, 0.32);
  }
  for (const e of [-1, 1]) roehre(k, [P(e * 3.7, fuss + 28, -2.4), P(e * 5.2, fuss + 38, -3.6), P(e * 7.2, fuss + 47.5, -4.1)], 0.42, ton(2));
  roehre(k, [P(-7.4, fuss + 48.4, -3.6), P(7.4, fuss + 48.4, -3.6)], 0.42, ton(2));
  k.tube('paint', [P(0, fuss + 47), P(0, fuss + 53)], 1.1, 8, HOLZ, { shadow: false });
  // Kopf: Passkreuz, das Zeichen, mit dem Drucker Farben ausrichten
  const K = fuss + 59, R = 5.4, n = 28;
  for (const [r, f, d] of [[R, ton(2), 0], [R * 0.62, ton(4), -0.3]] as const) roehre(k, Array.from({ length: n + 1 }, (_, j): P3 => P(Math.cos((j / n) * TAU) * r, K + Math.sin((j / n) * TAU) * r, d)), 0.52, f, 1.8);
  roehre(k, [P(-R * 1.4, K), P(R * 1.4, K)], 0.42, PAPIER, 1.3); roehre(k, [P(0, K - R * 1.3), P(0, K + R * 1.4)], 0.42, PAPIER, 1.3);
  k.halo(P(0, K), 17, ton(2), 0.5);
}

/** Tempel aus geschnittenem Papier: vier Geschosse, jedes ein Gitter vor warmem Licht, oben eine schlanke Spitze. */
function tempel(k: Kit): void {
  const { x, z } = TEMPEL;
  let y = WOLKEN - 2;
  k.block('schnitt', x, y, z, 92, 5, 92, [1, 1, 1], 0, ''); y += 5;
  for (let g = 0; g < 4; g++) {
    const w = 60 - g * 14, h = 17 - g * 1.6;
    k.block('glow', x, y, z, w - 3, h, w - 3, scale(GLUT, 0.42 + 0.1 * g), 0, '');
    for (const [ax, az] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const Q = (a: number, b: number, d = 0): P3 => [x + ax * (w / 2 + d) + az * a, y + b, z + az * (w / 2 + d) - ax * a], n = 12 - g * 2;
      // Spitzbögen nebeneinander, darüber Rauten: Das Muster ist Holz, das Licht dahinter bleibt sichtbar
      for (let i = 0; i < n; i++) {
        const a = -w / 2 + ((i + 0.5) * w) / n, s = w / n / 2;
        k.tube('paint', [Q(a - s, 0), Q(a - s, h * 0.45), Q(a - s * 0.45, h * 0.62), Q(a, h * 0.7), Q(a + s * 0.45, h * 0.62), Q(a + s, h * 0.45), Q(a + s, 0)], 0.42, 5, HOLZ2, { shadow: false, cap: false });
        for (const e of [-1, 1]) k.tube('paint', [Q(a - e * s, h * 0.66), Q(a + e * s, h)], 0.3, 5, HOLZ, { shadow: false, cap: false });
        k.tube('paint', [Q(a, 0), Q(a, h * 0.62)], 0.22, 5, HOLZ2, { shadow: false, cap: false });
      }
      // Geschwungenes Dach je Seite
      k.quad('paint', [Q(-w / 2 - 5, h + 0.4, 5), Q(w / 2 + 5, h + 0.4, 5), Q(w / 2 - 6, h + 4.6, -6), Q(-w / 2 + 6, h + 4.6, -6)], HOLZ2, [0, 0], { shadow: false });
      k.quad('paint', [Q(-w / 2 + 6, h + 4.4, -6), Q(w / 2 - 6, h + 4.4, -6), Q(w / 2 + 5, h + 0.2, 5), Q(-w / 2 - 5, h + 0.2, 5)], scale(HOLZ2, 0.6), [0, 0], { shadow: false });
      roehre(k, [Q(-w / 2 - 5, h + 0.5, 5.2), Q(w / 2 + 5, h + 0.5, 5.2)], 0.24, g % 2 ? ton(0) : GLUT, 1.2);
    }
    k.halo([x, y + h / 2, z], w * 0.75, GLUT, 0.35);
    y += h + 3.4;
  }
  k.tube('paint', [[x, y - 2, z], [x, y + 9, z], [x, y + 26, z]], [6, 2.2, 0.1], 8, HOLZ, { shadow: false });
  k.halo([x, y + 25, z], 9, GLUT, 1);
}

/** Kuppel aus Dreiecken, innen beleuchtet. */
function kuppel(k: Kit, x: number, z: number, r: number, farbe: Tint): void {
  const S = 3, N = 10, y = WOLKEN - 1, P = (i: number, j: number): P3 => { const h = (i / S) * (Math.PI / 2), a = ((j + (i % 2) / 2) / N) * TAU; return [x + Math.cos(a) * Math.cos(h) * r, y + Math.sin(h) * r, z + Math.sin(a) * Math.cos(h) * r]; };
  for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) {
    if (i < S - 1) k.wire(P(i, j), P(i, j + 1), 0, 0.2, KARTON);
    k.tube('glow', [P(i, j), P(i + 1, j)], 0.2, 4, scale(farbe, 0.9), { shadow: false, cap: false });
    k.tube('glow', [P(i, j + (i % 2 ? 1 : 0)), P(i + 1, j + (i % 2 ? 0 : -1))], 0.2, 4, scale(farbe, 0.9), { shadow: false, cap: false });
  }
  k.halo([x, y + r * 0.3, z], r * 1.9, farbe, 1.1);
}

/** Spitzzelt, von innen beleuchtet: unten warm und hell, zur Spitze hin dunkel. */
function zelt(k: Kit, x: number, z: number, r: number, farbe: Tint): void {
  const y = WOLKEN - 1.5, n = 9, f = [0.95, 0.6, 0.1], R = [r, r * 0.9, 0.1], H = [0, r * 0.62, r * 1.7];
  for (let i = 0; i < 2; i++) for (let j = 0; j < n; j++) {
    const P = (q: number, w: number): P3 => [x + Math.cos((w / n) * TAU) * R[q]!, y + H[q]!, z + Math.sin((w / n) * TAU) * R[q]!], T = (q: number): Tint => scale(farbe, f[q]! * (j % 2 ? 0.75 : 1));
    k.quad('glow', [P(i, j + 1), P(i, j), P(i + 1, j), P(i + 1, j + 1)], '#ffffff', [0, 0], { shadow: false, tints: [T(i), T(i), T(i + 1), T(i + 1)] });
  }
  k.halo([x, y + r * 0.4, z], r * 2.6, farbe, 0.5);
}

/** Lichterstadt: Straßen in Bögen um die Druckerei, offen dort, wo Riese und Tempel stehen. */
function stadt(k: Kit): void {
  const r = rng(1986), frei = (x: number, z: number, m: number): boolean => Math.hypot(x - RIESE.x, z - RIESE.z) > m && Math.hypot(x - TEMPEL.x, z - TEMPEL.z) > m;
  for (const [ring, R] of [318, 352, 392, 438, 492].entries()) {
    const n = Math.round((TAU * R) / 8.5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, x = 90 + Math.cos(a) * R, z = 60 + Math.sin(a) * R;
      // Zwölf Querstraßen bleiben dunkel
      if (Math.abs(mod((a / TAU) * 12, 1) - 0.5) > 0.46 || !frei(x, z, 78)) continue;
      const f = r() < 0.62 ? GLUT : ton(Math.floor(r() * 7)), y = WOLKEN + 2 + r() * 3.5;
      k.halo([x, y, z], 3.4 + r() * 4.2, f, 1.1 + r() * 0.8);
      if (r() < 0.26) zelt(k, x + (r() - 0.5) * 8, z + (r() - 0.5) * 8, 2.6 + r() * 4.2, r() < 0.45 ? GLUT : ton(Math.floor(r() * 7)));
    }
    for (let i = 0; i < 5; i++) { const a = ((i + 0.3 + ring * 0.23) / 5) * TAU, x = 90 + Math.cos(a) * (R + 14), z = 60 + Math.sin(a) * (R + 14); if (frei(x, z, 90)) kuppel(k, x, z, 12 + r() * 11, ton(i * 3 + ring)); }
  }
}

/** Laternenmast aus Holz: spitzer Turm mit Ausleger, daran zwei Laternen. Ihr Schein wird in den Boden eingerechnet. */
function mast(k: Kit, x: number, y: number, z: number, h: number, dx: number, dz: number, farbe: Tint): void {
  k.requisit(() => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.tube('paint', [[x + a * 0.75, y, z + b * 0.75], [x, y + h, z]], 0.12, 5, HOLZ, { shadow: false });
    for (let i = 1; i < 5; i++) { const q = 0.75 * (1 - i / 5.6), yy = y + (h * i) / 5.6; k.block('paint', x, yy, z, q * 2.1, 0.12, q * 2.1, HOLZ2, 0, ''); }
    k.tube('paint', [[x - dz * 1.7, y + h * 0.8, z + dx * 1.7], [x + dz * 1.7, y + h * 0.8, z - dx * 1.7]], 0.09, 5, HOLZ, { shadow: false });
    for (const e of [-1, 1]) { const p: P3 = [x + e * dz * 1.6, y + h * 0.8 - 0.75, z - e * dx * 1.6]; k.tube('glow', [[p[0], p[1] - 0.42, p[2]], [p[0], p[1] + 0.42, p[2]]], [0.3, 0.38], 8, scale(GLUT, 1.5), { shadow: false }); k.halo(p, 1.9, GLUT, 0.8); }
    k.tube('glow', [[x, y + h, z], [x, y + h + 0.9, z]], [0.16, 0.02], 6, scale(farbe, 1.8), { shadow: false });
  });
  k.lamp([x + dx * 4, y + 4.5, z + dz * 4], GLUT, 46, 15);
}

/** Lichterkette zwischen zwei Masten. */
function kette(k: Kit, a: P3, b: P3, seed: number): void {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.6)), q = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 2.2 * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  k.requisit(() => { k.tube('paint', Array.from({ length: 13 }, (_, i) => q(i / 12)), 0.03, 4, TINTE, { shadow: false, cap: false }); for (let i = 1; i < n; i++) { const p = q(i / n), f = ton(i + seed); k.tube('glow', [[p[0], p[1] - 0.26, p[2]], [p[0], p[1] - 0.04, p[2]]], [0.13, 0.07], 6, scale(f, 1.7), { shadow: false }); if (i % 2) k.halo([p[0], p[1] - 0.15, p[2]], 0.75, f, 0.55); } });
}

/** Mast an Mast rund um den Tisch und auf den Stapeln. */
function laternen(k: Kit): void {
  const H = 9.5, seite = (n: number, P: (t: number) => readonly [number, number], dx: number, dz: number, luecke: (t: number) => boolean): void => {
    let vor: P3 | null = null;
    for (let i = 0; i <= n; i++) {
      const [x, z] = P(i / n);
      if (luecke(i / n)) { vor = null; continue; }
      mast(k, x, -1, z, H + 1, dx, dz, ton(i * 2));
      const o: P3 = [x, H * 0.92, z];
      if (vor) kette(k, vor, o, i * 3);
      vor = o;
    }
  };
  // Offen bleiben die Mündung der frischen Bahn, die Abfahrten und der Weg zum Plakat.
  seite(7, (t) => [4 + 152 * t, -5], 0, 1, (t) => t > 0.32 && t < 0.5 || t > 0.8);
  seite(7, (t) => [4 + 152 * t, 149], 0, -1, (t) => t > 0.36 && t < 0.62);
  seite(6, (t) => [-5, 6 + 132 * t], 1, 0, (t) => t > 0.4 && t < 0.6);
  seite(6, (t) => [165, 6 + 132 * t], -1, 0, (t) => t > 0.4 && t < 0.65);
  for (const [x, y, z, dx, dz] of [[41, 44, -79, 1, -1], [109, 44, -79, -1, -1], [41, 44, -103, 1, 0], [109, 44, -103, -1, 0], [-74, 12, 67, 1, 1], [-43, 12, 61, -1, 1], [59, 12, 181, 1, -1], [101, 12, 181, -1, -1], [191, 8, 125, 1, -1], [222, 8, 74, -1, 1], [57, 12, 243, 1, 1], [107, 12, 283, -1, -1]] as const) mast(k, x, y, z, 7.5, dx, dz, ton(x + 80));
  // Ketten quer über dem Startplatz, darunter warmes Licht in Pfützen auf dem Holz
  for (const [i, z] of [-103, -79].entries()) {
    kette(k, [41, 50.9, z], [75, 52.6, z + 1.5], i * 3); kette(k, [75, 52.6, z + 1.5], [109, 50.9, z], i * 3 + 2);
    for (const x of [50, 63, 77, 90, 101]) k.lamp([x, 48.6, z + 0.8], x === 77 ? '#ffc27a' : GLUT, 30, 13);
  }
  // Technik an den Stirnseiten der Pflanzkästen: Transportkisten, schräge Monitorbox, warmes Licht von unten in die Blätter
  const wuerfel = rng(541);
  for (const [x, z, s] of [[45, -94.9, 1], [51, -108.9, 1], [51, -117.1, -1], [88, -101.9, 1], [88, -110.1, -1], [104, -93.9, 1]] as const) {
    const f = new Frame([x, 44, z + s * 0.35], [0, 0, s]);
    koffer(k, f, wuerfel, 0);
    k.quad('riffel', [f.p(-0.95, 0.02, 0.86), f.p(-0.2, 0.02, 0.86), f.p(-0.2, 0.42, 0.52), f.p(-0.95, 0.42, 0.52)], '#30333a'); k.box('lack', f, -0.95, -0.2, 0, 0.42, 0.4, 0.52, '#15171b', 'b');
    k.tube('guss', [f.p(0.62, 0, 0.55), f.p(0.62, 0.16, 0.55)], 0.11, 9, '#1b1d21'); k.tube('glow', [f.p(0.62, 0.16, 0.55), f.p(0.62, 0.18, 0.54)], 0.09, 9, '#ffb469', { shadow: false });
    k.lamp([x, 45.4, z - s * 0.6], '#ff9c4a', 9, 7);
  }
  kette(k, [41, 50.9, -103], [41, 50.9, -79], 5); kette(k, [109, 50.9, -103], [109, 50.9, -79], 1);
}

export function dressNacht(k: Kit): void {
  riese(k);
  tempel(k);
  stadt(k);
  laternen(k);
}

// --- Kunstfahrzeuge ------------------------------------------------------------------------------------------------------------

/** Papierschiff: gefaltet wie aus Kinderhand, mit Masten, Lichterketten und Segeln. Bug nach +z. */
function schiff(k: Kit): void {
  const L = 34, B = 9, H = 13, f = (p: readonly P3[], c: Tint): void => { k.poly('paint', p, p.map(() => [0, 0] as const), c, { shadow: false }); k.poly('paint', [...p].reverse(), p.map(() => [0, 0] as const), scale(c, 0.7), { shadow: false }); };
  for (const e of [-1, 1]) {
    f([[0, 0, -L * 0.6], [0, 0, L * 0.6], [e * B, H, L * 0.35], [e * B, H, -L * 0.35]], e > 0 ? '#8a7fb8' : '#6f64a0'); f([[0, 0, L * 0.6], [0, H * 1.45, L], [e * B, H, L * 0.35]], '#a79bd0'); f([[0, 0, -L * 0.6], [e * B, H, -L * 0.35], [0, H * 1.45, -L]], '#5b5290');
    roehre(k, [[0, H * 1.45, -L], [e * B, H, -L * 0.35], [e * B, H, L * 0.35], [0, H * 1.45, L]], 0.36, ton(e > 0 ? 0 : 4)); roehre(k, [[e * 0.4, 0.4, -L * 0.6], [e * 0.4, 0.4, L * 0.6]], 0.3, ton(6));
    for (let i = 0; i < 9; i++) k.halo([e * B * 1.02, H * 0.72, -L * 0.3 + (i * L * 0.6) / 8], 1.7, GLUT, 0.8);
  }
  for (const [z, h, c] of [[-13, 44, 3], [4, 54, 1], [19, 38, 5]] as const) {
    k.tube('paint', [[0, 4, z], [0, h, z]], 0.6, 7, HOLZ, { shadow: false });
    for (const [a, b, w] of [[0.36, 0.64, 13], [0.68, 0.9, 9.5]] as const) { const n = 5; for (let i = 0; i < n; i++) { const P = (j: number, q: number): P3 => [q * w * (1 - 0.18 * (j / n)), h * (a + ((b - a) * j) / n), z + 1 + 3.4 * Math.sin((j / n) * Math.PI)]; f([P(i, -1), P(i, 1), P(i + 1, 1), P(i + 1, -1)], scale(ton(c + i), 0.72)); } roehre(k, [[-w, h * a, z + 1], [w, h * a, z + 1]], 0.24, ton(c), 1.2); }
    for (const e of [-1, 1]) for (let i = 1; i < 9; i++) { const q = i / 9; k.halo([0, h * (1 - q) + H * 1.3 * q - 3 * Math.sin(q * Math.PI), z + e * q * (L * 0.8 - e * z * 0.8)], 1.05, ton(i + c), 0.85); }
    k.halo([0, h + 1, z], 3.6, ton(c), 1);
  }
}

/** Schnecke, deren Haus eine aufgewickelte Papierrolle ist. */
function schnecke(k: Kit): void {
  const n = 96, UM = 3.2, P = (t: number, x: number, d = 0): P3 => { const a = t * TAU * UM, r = 2 + 13 * t + d; return [x, 18 + Math.sin(a) * r, -4 - Math.cos(a) * r]; };
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, w = 5.4 - 1.8 * a, c = scale(ton(Math.floor(a * 14)), 0.75); k.quad('paint', [P(a, -w), P(b, -w), P(b, w), P(a, w)], c, [0, 0], { shadow: false }); k.quad('paint', [P(a, w), P(b, w), P(b, -w), P(a, -w)], scale(c, 0.6), [0, 0], { shadow: false }); }
  for (const e of [-1, 1]) roehre(k, Array.from({ length: n + 1 }, (_, i) => P(i / n, e * (5.5 - (1.8 * i) / n))), 0.3, ton(e > 0 ? 2 : 4));
  k.tube('paint', [[0, 2.4, -26], [0, 3, -12], [0, 3.2, 8], [0, 5, 18], [0, 12, 23], [0, 17, 25]], [0.4, 3.4, 4.4, 4, 3, 2.6], 12, '#8d5f7a', { shadow: false });
  for (const e of [-1, 1]) { k.tube('paint', [[e * 1.3, 18, 25], [e * 3, 24, 27], [e * 4.4, 28, 27]], [0.7, 0.5, 0.4], 7, '#8d5f7a', { shadow: false }); k.tube('glow', [[e * 4.4, 27.4, 27], [e * 4.4, 29.6, 27]], [1.1, 0.8], 10, scale(GLUT, 1.5), { shadow: false }); k.halo([e * 4.4, 28.5, 27], 4, GLUT, 1); }
}

/** Fisch aus Schuppenpapier auf Rädern, vorn eine Laterne an der Angel. */
function laternenfisch(k: Kit): void {
  const R = [[-20, 1.4], [-14, 5], [-4, 9.6], [6, 11], [14, 9.4], [20, 5.4], [22, 3]] as const, Y = 14;
  k.tube('paint', R.map(([z]): P3 => [0, Y, z]), R.map(([, r]) => r), 16, '#1c5a70', { shadow: false });
  for (const [z, r] of R.slice(1, 6)) roehre(k, Array.from({ length: 21 }, (_, j): P3 => [Math.cos((j / 20) * TAU) * (r + 0.2), Y + Math.sin((j / 20) * TAU) * (r + 0.2), z]), 0.3, ton(z + 20), 1.2);
  for (const e of [-1, 1]) { k.quad('paint', [[0, Y, -19], [0, Y + e * 12, -30], [0, Y + e * 5, -26], [0, Y, -23]], ton(1), [0, 0], { shadow: false }); k.quad('paint', [[0, Y, -23], [0, Y + e * 5, -26], [0, Y + e * 12, -30], [0, Y, -19]], ton(1), [0, 0], { shadow: false }); k.tube('glow', [[e * 6.6, Y + 3.4, 15.4], [e * 8, Y + 3.6, 16.4]], [2, 1.5], 12, scale(PAPIER, 1.1), { shadow: false }); k.tube('paint', [[e * 7.9, Y + 3.6, 16.3], [e * 8.4, Y + 3.6, 16.8]], 0.9, 10, TINTE, { shadow: false }); }
  k.tube('paint', [[0, Y + 10, 6], [0, Y + 21, 14], [0, Y + 19, 27], [0, Y + 13, 30]], 0.4, 6, KUPFER, { shadow: false });
  k.tube('glow', [[0, Y + 9.4, 30], [0, Y + 13, 30]], [1.6, 2], 10, scale(GLUT, 1.7), { shadow: false }); k.halo([0, Y + 11, 30], 9, GLUT, 1);
}

/** Alles Bewegte: Fahrzeuge ziehen ihre Kreise, Staubteufel wandern, und beim Großereignis brennt der Riese. */
export function lebenNacht(b: Buehne): void {
  // Ein gemeinsames Oval: im Süden zwischen Abreißkante und Riese hindurch, im Westen vor dem Tempel.
  const wagen = [[schiff, 262, 0.2, 1.15], [schnecke, 246, 2, 1.1], [laternenfisch, 268, 3.5, 1.2], [schnecke, 254, 4.9, 0.8]] as const;
  const g = wagen.map(([bau, , , s]) => { const q = b.stueck(bau); q.scale.setScalar(s); return q; });
  b.jeBild((t) => wagen.forEach(([, r, p], i) => { const a = p + t * 0.021, q = g[i]!; q.position.set(90 + Math.cos(a) * r, WOLKEN - 1.5 + 0.7 * Math.sin(t * 0.7 + i), 45 + Math.sin(a) * 290); q.rotation.set(0.02 * Math.sin(t * 0.6 + i), Math.atan2(-Math.sin(a), Math.cos(a)), 0.025 * Math.sin(t * 0.8 + i * 2)); }));

  // Staubteufel: zwei schlanke Wirbel weit draußen
  const N = 90, staub = new Wolke(b, b.group, N * 2, false), r = rng(77), S = Array.from({ length: N * 2 }, () => ({ h: r(), w: r() * TAU, d: 0.7 + r() * 0.6 }));
  b.jeBild((t) => {
    S.forEach((s, i) => { const nr = i < N ? 0 : 1, a = (nr ? 2.9 : 0.9) + t * 0.013, x = 90 + Math.cos(a) * 340, z = 60 + Math.sin(a) * 340, h = mod(s.h + t * 0.035, 1), w = s.w + t * (1.3 - 0.6 * h), rad = (3 + 15 * h * h) * s.d; staub.setze(i, x + Math.cos(w) * rad + 6 * Math.sin(h * 4 + t * 0.3), WOLKEN + h * 82, z + Math.sin(w) * rad, 9 + 16 * h, 0.34, 0.24, 0.3, 0.2 * weich(0, 0.12, h) * (1 - weich(0.6, 1, h))); });
    staub.fertig();
  });

  // Feuer: Ballen steigen auf und werden dabei kleiner und dunkler. Jeder schwillt sanft an und ab, das Ganze leuchtet gleichmäßig.
  const F = 210, G = 70, feuer = new Wolke(b, b.group, F + G, true), q = rng(41), B = Array.from({ length: F + G }, (_, i) => ({ x: (q() + q() - 1) * (i < F ? 11 : 16), y: q(), z: (q() - 0.5) * 8, p: q(), v: i < F ? 0.26 + q() * 0.2 : 0.1 + q() * 0.08, s: 0.7 + q() * 0.7 }));
  b.jeBild((t) => {
    const an = RUMMEL.probe ? 1 : RUMMEL.wahn * weich(1, 7, RUMMEL.seit), { x, z, fuss } = RIESE;
    B.forEach((f, i) => {
      const u = mod(f.p + t * f.v, 1), glut = i >= F, hell = an * weich(0, 0.2, u) * (1 - weich(0.45, 1, u));
      if (an < 0.004) { feuer.weg(i); return; }
      if (glut) feuer.setze(i, x + f.x + 14 * Math.sin(u * 5 + f.p * 9) * u, fuss + 30 + u * 120, z + f.z, 2.6 * f.s, 1.5, 0.62, 0.18, hell);
      else feuer.setze(i, x + f.x * (1 - 0.55 * u) + 2.2 * Math.sin(t * 1.4 + f.p * 20), fuss + f.y * 48 + u * 34, z + f.z - 3, (21 - 12 * u) * f.s, 1.05 - 0.35 * u, 0.42 * (1 - 0.72 * u), 0.08 + 0.12 * u, hell * 0.42);
    });
    feuer.fertig();
  });
}
