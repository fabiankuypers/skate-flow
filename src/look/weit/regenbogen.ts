/**
 * src/look/weit/regenbogen.ts: die Regenbogendruckerei über den Wolken. Papierstapel ragen aus dem Wolkenmeer, dazwischen laufen die frischen
 * Bahnen über Walzen, aus den Dosen tropft Farbe, und am Horizont wachsen Buntstifte. Geometrie der Fahrflächen: src/levels/weit/regenbogen.ts.
 */
import { turm as hochhaus } from './stadt';
import { tribuenen } from './tribuene';
import type { Vec3 } from '../../core/types';
import { runden } from '../../levels/lib/runden';
import type { RinnePrim } from '../../levels/types';
import type { BuiltLevel } from '../../levels/types';
import { BUEHNE, AUFWICKLER, PLAKAT, REGENBOGEN_L, SPUR, WOLKEN, regenbogenAn } from '../../levels/weit/regenbogen';
import { R_KURVEN } from '../../levels/regenbogen';
import { DOSEN, KARTON, TINTE, TON } from '../druck';
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import type { LookId } from '../surfaces';
import { flaeche, gittermast, schleudern } from './bau';
import { boxenturm, lichtturm, riesenrad, showbuehne, buehnenhaus } from './buehnenbau';
import { dressNacht, RIESE } from './regenbogenNacht';
import { ranken } from './wandzeug';
import { kuebel } from './zierde';
import { palm } from '../parts';

const TAU = Math.PI * 2;
const MATT: Tint = [1, 1, 0], GLATT: Tint = [1, 1, 1];
/** Violett innen im Norden, Rot außen: dieselbe Reihenfolge wie FARBEN in levels/weit/regenbogen.ts. */
const SCHIENEN = [...TON].reverse();

/** Zylinder zwischen zwei Punkten, bunte Ringe an den Enden. */
export function walze(k: Kit, a: P3, b: P3, r: number, farbe: Tint, mat: LookId = 'paint'): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], e = Math.min(0.12, 0.5 / l);
  const stahl: Tint = mat === 'paint' ? '#4a4d57' : KARTON;
  k.tube(mat === 'paint' ? 'guss' : mat, [a, b], r, 28, stahl, { shadow: false });
  // Verschraubte Flansche alle paar Meter
  for (let i = 1, n = Math.floor(l / 3.2); i < n; i++) k.tube('guss', [q(i / n - 0.05 / l), q(i / n + 0.05 / l)], r * 1.08, 24, '#2f3138', { shadow: false });
  k.tube('lack', [q(e * 0.4), q(e)], r * 1.05, 28, farbe, { shadow: false }); k.tube('lack', [q(1 - e), q(1 - e * 0.4)], r * 1.05, 28, farbe, { shadow: false });
  k.tube('steel', [q(-0.6 / l), q(1 + 0.6 / l)], r * 0.22, 10, '#565a70', { shadow: false });
}

/** Loser Papierstapel vom Dach hinunter bis in die Wolken: versetzte Pakete, jedes ein wenig verdreht. */
function turm(k: Kit, x0: number, z0: number, x1: number, z1: number, oben: number, seed: number): void {
  const r = rng(seed), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let y = oben; y > WOLKEN - 8; ) {
    const h = 3.5 + r() * 5, w = (x1 - x0) * (0.86 + r() * 0.1), d = (z1 - z0) * (0.86 + r() * 0.1);
    k.block('schnitt', cx + (r() - 0.5) * 2, y - h, cz + (r() - 0.5) * 2, w, h, d, GLATT, (r() - 0.5) * 7, '');
    y -= h;
  }
}

/** Blasse Fahrspur im Druck: 5 m breit, weich auslaufend. Dieselben Farben darunter, nur matter. */
function spur(k: Kit, pts: readonly (readonly [number, number])[], y = 0.012, breit = 5): void {
  const n = pts.length, q = [-0.5, -0.36, 0.36, 0.5];
  const P = (i: number, j: number): P3 => {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [pts[i]![0] - ((b[1] - a[1]) / l) * q[j]! * breit, y, pts[i]![1] + ((b[0] - a[0]) / l) * q[j]! * breit];
  };
  const T = (i: number, j: number): Tint => (j === 0 || j === 3 || i === 0 || i === n - 1 ? GLATT : MATT);
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 3; j++) k.poly('druck', [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)], [[0, 0], [1, 0], [1, 1], [0, 1]], GLATT, { normal: [0, 1, 0], shadow: false, tints: [T(i, j + 1), T(i + 1, j + 1), T(i + 1, j), T(i, j)] });
}
const dicht = (p: readonly (readonly [number, number])[], schritt = 3): [number, number][] => {
  const o: [number, number][] = [];
  for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i]!, p[i + 1]!], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / schritt)); for (let j = 0; j < n; j++) o.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); }
  return [...o, [p[p.length - 1]![0], p[p.length - 1]![1]]];
};
const auf = (r: { readonly points: readonly Vec3[] }): [number, number][] => r.points.filter((_, i) => i % 2 === 0 || i === r.points.length - 1).map((p) => [p.x, p.z]);

/** Passkreuz: Ring und Kreuz, mit denen Drucker die Farben übereinanderlegen. */
function passkreuz(k: Kit, x: number, z: number, r: number, y = 0.02): void {
  const n = 40, w = r * 0.045;
  for (let i = 0; i < n; i++) {
    const P = (j: number, q: number): P3 => [x + Math.cos((j / n) * TAU) * q, y, z + Math.sin((j / n) * TAU) * q];
    k.poly('paint', [P(i + 1, r * 0.62 - w), P(i + 1, r * 0.62 + w), P(i, r * 0.62 + w), P(i, r * 0.62 - w)], [[0, 0], [1, 0], [1, 1], [0, 1]], TINTE, { normal: [0, 1, 0], shadow: false });
  }
  for (const [a, b] of [[r, w * 0.8], [w * 0.8, r]] as const) k.quad('paint', [[x - a, y + 0.001, z + b], [x + a, y + 0.001, z + b], [x + a, y + 0.001, z - b], [x - a, y + 0.001, z - b]], TINTE, [0, 0], { shadow: false });
}

/** Alles rund um die beiden laufenden Bahnen: Walzen darunter, Portale an den Mündungen stehen in regenbogenLeben.ts. */
function rinnenBau(k: Kit, p: RinnePrim, nr: number): void {
  const m = p.mitte;
  for (let i = 6; i < m.length - 6; i += 7) {
    const a = m[i - 1]!, b = m[i + 1]!, l = Math.hypot(b.x - a.x, b.z - a.z), n = [-(b.z - a.z) / l, (b.x - a.x) / l] as const, w = p.breite / 2 + 0.6, y = m[i]!.y - 1.05;
    walze(k, [m[i]!.x - n[0] * w, y, m[i]!.z - n[1] * w], [m[i]!.x + n[0] * w, y, m[i]!.z + n[1] * w], 0.62, TON[(i + nr * 3) % 7]!);
    // Nachts streuen die Bühnenfarben in die Bahn hinein, sonst verschwindet der Fahrer in den Kurven
    if (k.nacht) for (const e of [-1, 1]) k.lamp([m[i]!.x + e * n[0] * w * 0.45, m[i]!.y + 4.2, m[i]!.z + e * n[1] * w * 0.45], e > 0 ? '#ffc48a' : '#8fb4ff', 40, 15);
  }
}

/** Sieben leuchtende Bänder unter den sieben Schienen, dazu farbige Rohre. */
function regenbogen(k: Kit): void {
  const N = 72, b = SPUR / 2 - 0.02;
  SCHIENEN.forEach((f, i) => {
    const q = (i - 3) * SPUR;
    k.tube('paint', Array.from({ length: N + 1 }, (_, j): P3 => { const [x, z, y] = regenbogenAn((REGENBOGEN_L * j) / N, q); return [x, y - 0.03, z]; }), 0.085, 8, f, { shadow: false });
    for (let j = 3; j < N - 3; j++) {
      const S = (jj: number, d: number, h: number): P3 => { const [x, z] = regenbogenAn((REGENBOGEN_L * jj) / N, q + d); return [x, regenbogenAn((REGENBOGEN_L * jj) / N, q)[2] - h, z]; };
      // Lackiertes Blech zwischen zwei Leuchtkanten, alle drei Felder ein Querspant
      const L = b - 0.07;
      k.quad('lack', [S(j, L, 0.62), S(j + 1, L, 0.62), S(j + 1, -L, 0.62), S(j, -L, 0.62)], scale(f, 1.35), [0, j * 0.9], { shadow: false });
      for (const e of [-1, 1]) { const [p, q2] = e > 0 ? [b, L] : [-L, -b]; k.quad('glow', [S(j, p, 0.6), S(j + 1, p, 0.6), S(j + 1, q2, 0.6), S(j, q2, 0.6)], scale(f, 1.5), [0, 0], { shadow: false }); }
      if (j % 3 === 0) { const [A, B, C, D] = [S(j, L, 0.59), S(j + 1, L, 0.59), S(j + 1, -L, 0.59), S(j, -L, 0.59)], m = (P: P3, Q: P3, t: number): P3 => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, P[2] + (Q[2] - P[2]) * t]; k.quad('steel', [A, m(A, B, 0.07), m(D, C, 0.07), D], '#5d6068', [0, 0], { shadow: false }); }
      k.quad('glow', [S(j, -b, 0.8), S(j + 1, -b, 0.8), S(j + 1, b, 0.8), S(j, b, 0.8)], scale(f, 0.5), [0, 0], { shadow: false });
      if (i === 0 || i === 6) { const e = i ? b : -b, v = [S(j, e, 0.8), S(j + 1, e, 0.8), S(j + 1, e, 0.62), S(j, e, 0.62)] as [P3, P3, P3, P3]; k.quad('glow', i ? [v[1], v[0], v[3], v[2]] : v, scale(f, 0.55), [0, 0], { shadow: false }); }
    }
  });
}

/** Papierband unter einer Leine. zahn = gezackte Kante wie an einer Abreißrolle. */
function band(k: Kit, pts: readonly Vec3[], breit: number, tief: number, farbe: (i: number) => Tint, mat: LookId, zahn = false): void {
  for (let i = 2; i + 3 < pts.length; i++) {
    const S = (j: number, d: number, h = 0): P3 => { const a = pts[Math.max(0, j - 1)]!, b = pts[Math.min(pts.length - 1, j + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, p = pts[j]!; return [p.x - ((b.z - a.z) / l) * d, p.y - tief - h, p.z + ((b.x - a.x) / l) * d]; };
    const b = breit / 2, f = farbe(i);
    k.quad(mat, [S(i, b), S(i + 1, b), S(i + 1, -b), S(i, -b)], f, [0, 0], { shadow: false });
    k.quad(mat, [S(i, -b, 0.05), S(i + 1, -b, 0.05), S(i + 1, b, 0.05), S(i, b, 0.05)], scale(f, 0.8), [0, 0], { shadow: false });
    if (zahn) for (const e of [1, -1]) { const a = S(i, e * b), c = S(i + 1, e * b), m1 = S(i, e * (b + 0.7)), m2 = S(i + 1, e * (b + 0.7)), m: P3 = [(m1[0] + m2[0]) / 2, (m1[1] + m2[1]) / 2, (m1[2] + m2[2]) / 2]; k.poly('paint', e > 0 ? [m, c, a] : [a, c, m], [[0, 0], [1, 0], [1, 1]], f, { normal: [0, 1, 0], shadow: false }); k.poly('paint', e > 0 ? [a, c, m] : [m, c, a], [[0, 0], [1, 0], [1, 1]], scale(f, 0.8), { normal: [0, -1, 0], shadow: false }); }
  }
}

/** Buntstift, steckt in den Wolken und zeigt nach oben. */
function buntstift(k: Kit, x: number, z: number, h: number, r: number, farbe: Tint, kipp: readonly [number, number]): void {
  const P = (t: number): P3 => [x + kipp[0] * h * t, WOLKEN - 12 + h * t, z + kipp[1] * h * t], s = (4.4 * r) / h;
  k.tube('paint', [P(0), P(1 - s)], r, 6, farbe, { shadow: false, cap: false });
  k.tube('paint', [P(1 - s), P(1 - s * 0.3)], [r * 0.99, r * 0.3], 12, '#a9805c', { shadow: false, cap: false });
  k.tube('paint', [P(1 - s * 0.3), P(1)], [r * 0.3, 0.02], 10, farbe, { shadow: false, cap: false });
}

/** Wolkenmeer: ein großes, sanft gewelltes Netz, weiter draußen höher. Es steht still. */
function wolkenmeer(k: Kit): void {
  const cx = 90, cz = 80, R = [0, 14, 28, 42, 58, 76, 96, 118, 142, 170, 202, 240, 290, 350, 430, 540, 700, 950, 1400], n = 72;
  const hoch = (x: number, z: number): number => {
    const d = Math.hypot(x - cx, z - cz), a = Math.sin(x * 0.061 + 1.3 * Math.sin(z * 0.034)) + Math.sin(z * 0.053 + 1.7 * Math.sin(x * 0.029)), b = Math.sin(x * 0.13 + z * 0.09) * Math.cos(z * 0.11 - x * 0.05);
    const fern = Math.min(1, Math.max(0, (d - 190) / 260));
    return WOLKEN + (0.85 * a + 0.6 * b) * (1 + 1.2 * fern) + 5 * fern * Math.sin(Math.atan2(z - cz, x - cx) * 9 + d * 0.02) * (1 - Math.min(1, Math.max(0, (d - 560) / 500)));
  };
  const P = (i: number, j: number): P3 => { const a = ((j % n) / n) * TAU + (i % 2) * 0.04, x = cx + Math.cos(a) * R[i]!, z = cz + Math.sin(a) * R[i]!; return [x, hoch(x, z), z]; };
  const N = (p: P3): P3 => { const e = 2, dx = (hoch(p[0] + e, p[2]) - hoch(p[0] - e, p[2])) / (2 * e), dz = (hoch(p[0], p[2] + e) - hoch(p[0], p[2] - e)) / (2 * e), l = Math.hypot(dx, 1, dz); return [-dx / l, 1 / l, -dz / l]; };
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) {
    const q = i === 0 ? [P(0, 0), P(1, j + 1), P(1, j)] : [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)];
    k.poly('wolke', q, q.map(() => [0, 0] as const), GLATT, { normal: [0, 1, 0], normals: q.map(N), shadow: false });
  }
}

/** Bauschige Wolke aus Kugeln, flach auf dem Meer. */
function bausch(k: Kit, x: number, y: number, z: number, r: number, seed: number): void {
  const q = rng(seed), gross = 5 + Math.floor(q() * 4), n = gross + 9;
  for (let i = 0; i < n; i++) {
    const klein = i >= gross, a = (i / (klein ? 9 : gross)) * TAU + q(), d = i ? r * (klein ? 0.25 + 0.95 * q() : 0.5 + 0.5 * q()) : 0, s = r * (klein ? 0.14 + 0.16 * q() : i ? 0.38 + 0.3 * q() : 0.72), p: P3 = [x + Math.cos(a) * d, y + (klein ? r * Math.max(0.1, 0.72 - 0.6 * (d / r)) * (0.6 + 0.5 * q()) : s * 0.15), z + Math.sin(a) * d * 0.7], N = klein ? 6 : 9;
    k.tube('wolke', Array.from({ length: N }, (_, j): P3 => [p[0], p[1] - s * 0.8 * Math.cos((j / (N - 1)) * Math.PI), p[2]]), Array.from({ length: N }, (_, j) => Math.max(0.02, s * Math.sin((j / (N - 1)) * Math.PI))), klein ? 9 : 14, GLATT, { cap: false, shadow: false });
  }
}

/** Seitenwand einer Abfahrt: Stahlträger, Gurte und Knotenbleche halten die Papierlagen zusammen, unten Schmutzfang und Kabel. t läuft über die Länge. */
function flanke(k: Kit, p: (t: number, d: number) => P3, laenge: number, oben: (t: number) => number, unten: (t: number) => number): void {
  const n = Math.max(2, Math.round(laenge / 3.4)), h = (t: number, y: number, d: number): P3 => { const q = p(t, d); return [q[0], y, q[2]]; };
  for (let i = 0; i <= n; i++) {
    const t = 0.02 + (0.96 * i) / n, a = unten(t), b = oben(t) - 0.22; if (b - a < 0.5) continue;
    k.tube('steel', [h(t, a, 0.1), h(t, b, 0.1)], 0.1, 8, '#343a44'); k.tube('steel', [h(t, a, 0.1), h(t, a + 0.12, 0.1)], 0.22, 8, '#4b525e');
    k.tube('steel', [h(t, b - 0.3, 0.12), h(t, b, 0.12)], 0.17, 8, '#4b525e');
    const u = 0.02 + (0.96 * (i + 1)) / n; if (i < n && i % 2 === 0) k.tube('steel', [h(t, a + 0.2, 0.08), h(u, Math.max(a + 0.3, oben(u) - 0.5), 0.08)], 0.035, 6, '#5a616c');
  }
  for (const [e, r2, c] of [[0.3, 0.1, '#343a44'], [0.62, 0.03, '#0f1116']] as const) k.tube('steel', [0.01, 0.5, 0.99].map((t) => h(t, Math.max(unten(t) + 0.1, oben(t) - e), 0.1)), r2, 8, c);
  k.tube('steel', [0.01, 0.99].map((t) => h(t, unten(t) + 0.35, 0.1)), 0.07, 8, '#343a44');
}
/** Farbdosen: gebördelter Rand oben und unten, Eckfalz, Sicken, Tragegriffe und ein Fachwerk darunter, das sie trägt. */
function dosenBau(k: Kit, x: number, z: number, y: number, a: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }): void {
  const u = y - 10, rand = (e: number, h: number): P3[] => [[a.x0 - e, h, a.z0 - e], [a.x1 + e, h, a.z0 - e], [a.x1 + e, h, a.z1 + e], [a.x0 - e, h, a.z1 + e], [a.x0 - e, h, a.z0 - e]];
  for (const [e, h, q] of [[0.04, y - 0.3, 0.2], [0.02, y - 4.75, 0.07], [0.02, y - 8.45, 0.07], [0.04, u + 0.16, 0.22]] as const) { const p = rand(e, h); for (let i = 0; i < 4; i++) k.tube('steel', [p[i]!, p[i + 1]!], q, 8, '#9298a0'); }
  for (const p of rand(0.02, 0).slice(0, 4)) k.tube('steel', [[p[0], u, p[2]], [p[0], y - 0.3, p[2]]], 0.12, 8, '#9298a0');
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const w = a.x0 + ((a.x1 - a.x0) * i) / 5, v = s < 0 ? a.z0 : a.z1; k.tube('steel', [[w, u, v], [x + (w - x) * 0.25, u - 7, z + (v - z) * 0.25]], 0.14, 7, '#3b424c'); }
  for (let i = 0; i < 4; i++) { const w = a.x0 + ((a.x1 - a.x0) * (i + 0.5)) / 4; k.tube('steel', [[w, u - 0.1, a.z0], [w, u - 0.1, a.z1]], 0.16, 7, '#3b424c'); }
}
/** Parkschienen als heller Handlauf mit dunkler Unterseite: So heben sie sich von jeder Farbe ab. */
function handlaeufe(k: Kit, built: BuiltLevel): void {
  for (const r of built.rails) {
    if (r.kind !== 'rail' || r.zug !== undefined || r.strom !== undefined) continue;
    const p = runden(r.points, r.closed).map((q): P3 => [q.x, q.y, q.z]), tief = (h: number): P3[] => p.map(([x, y, z]) => [x, y - h, z]);
    k.tube('coping', tief(0.05), 0.052, 10, '#ffffff', { shadow: false }); k.tube('paint', tief(0.095), 0.056, 10, TINTE, { shadow: false });
  }
}

export function dressRegenbogen(k: Kit, built: BuiltLevel): void {
  handlaeufe(k, built);
  // Der Tisch ist ein Stapel, sein oberstes Blatt rollt sich an den Rändern hoch.
  k.block('schnitt', 80, -4, 72, 159.6, 3.96, 143.6, GLATT, 0, 'ut');
  turm(k, 10, 10, 150, 134, -4, 5);
  passkreuz(k, 80, 72, 9);
  for (const [x, z] of [[33, 22], [127, 22], [33, 122], [128, 122]] as const) passkreuz(k, x, z, 2.2);
  // Farbkontrollstreifen: die bunten Kästchen, die auf jedem Druckbogen am Rand stehen.
  for (let i = 0; i < 21; i++) { const x = 53 + i * 2.1; k.quad('paint', [[x, 0.016, 2.7], [x + 1.9, 0.016, 2.7], [x + 1.9, 0.016, 0.8], [x, 0.016, 0.8]], i % 8 === 7 ? TINTE : TON[i % 7]!, [0, 0], { shadow: false }); }
  // Fahrspuren: Doppelrolle hin und zurück, um den Farbtopf, blaue Kurve und Rückweg über die Ostfalte.
  const K = R_KURVEN;
  spur(k, dicht([[79.6, 36], ...auf(K.einzug), [79.7, 72], ...auf(K.sued), [81.4, 108]]));
  spur(k, dicht([[86.6, 108], ...auf(K.klammer1), [83.9, 72], ...auf(K.klammer2), [81.6, 36]]), 0.017);
  spur(k, dicht([[17, 67], ...auf(K.deckel), [73, 66], ...auf(K.magenta), ...auf(K.rot).slice(1), [17, 80]]), 0.022);
  spur(k, dicht([[144, 55], [115, 55.2]]), 0.014);
  spur(k, dicht([[107, 55.3], ...auf(K.auslauf), [87.9, 72], ...auf(K.blau), [144, 74]]), 0.015);
}

export function dressRegenbogenWeit(k: Kit, built: BuiltLevel): void {
  const r = rng(71), rail = (id: string): readonly Vec3[] => built.rails.find((e) => e.id === id)!.points;
  wolkenmeer(k);
  // Die Stadt unter den Wolken: Nur ihre höchsten Türme ragen heraus, mit Licht in den Fenstern und roten Lampen an der Spitze
  { const q = rng(907);
    for (let i = 0; i < 46; i++) {
      const w = (i / 46) * Math.PI * 2 + q() * 0.09, d = 270 + 260 * q(), x = 78 + Math.cos(w) * d * 0.94, z = 80 + Math.sin(w) * d * 1.06, h = 26 + 95 * q() ** 1.7 * (0.55 + 0.45 * Math.sin(w * 3 + 1));
      hochhaus(k, x, z, WOLKEN - 10, 20 + q() * 16, 20 + q() * 14, Math.max(24, h + 18), i % 3 ? 'glas' : 'loggia', ['#7f93a8', '#5f7480', '#a9a0b4', '#4d5a78'][i % 4]!, 300 + i, i % 4 === 0 ? TON[i % 7]! : null);
    } }
  const w = flaeche(built, 'R-STAPELW'), s = flaeche(built, 'R-STAPELS'), o = flaeche(built, 'R-STAPELO'), f = flaeche(built, 'R-FANG'), a = flaeche(built, 'R-START');
  // Der hohe Stapel steht nur im Westen: Unter dem Osten läuft die frische Bahn hindurch.
  turm(k, a.x0 + 1, a.z0 + 1, a.x0 + 30, a.z1 - 22, a.y0, 11);
  for (const [i, e] of [w, s, o, f].entries()) turm(k, e.x0 + 1, e.z0 + 1, e.x1 - 1, e.z1 - 1, e.y0, 20 + i);
  // Hängende Gärten: Von den Kanten der Papierstapel fallen Efeu und Blüten in Vorhängen herab
  for (const [i, e] of [w, s, o, f, a].entries()) for (const [j, [x, z, n, lang]] of ([[e.x0, e.z1, [0, 0, 1], e.x1 - e.x0], [e.x1, e.z0, [0, 0, -1], e.x1 - e.x0], [e.x1, e.z1, [1, 0, 0], e.z1 - e.z0], [e.x0, e.z0, [-1, 0, 0], e.z1 - e.z0]] as const).entries()) {
    const q = rng(i * 41 + j * 7 + 3), wand = { f: new Frame([x, e.y0, z], n), lang, hoch: e.y - e.y0, oben: () => e.y - e.y0 };
    for (let t = 1 + q() * 4; t < lang - 3; ) { const l = 4 + q() * 8; ranken(k, wand, t, Math.min(lang - 0.6, t + l), [['efeu', 'efeu', 'efeu', 'bougain'], 1, [0.9, 1, 0.7]], q, 2.3); t += l + 1 + q() * 5; }
  }
  built.def.primitives.filter((p): p is RinnePrim => p.kind === 'rinne').forEach((p, i) => rinnenBau(k, p, i));
  regenbogen(k);
  band(k, rail('R-EINZUGSBAND'), 1.7, 0.55, (i) => TON[Math.floor(i / 4) % 7]!, 'paint');
  band(k, rail('R-ABRISS'), 0.9, 0.5, (i) => (Math.floor(i / 6) % 2 ? KARTON : TON[Math.floor(i / 12) % 7]!), 'paint', true);
  // Leuchtpunkte entlang des Aufwicklers, damit man die Schiene im Papier findet
  AUFWICKLER.points.forEach((p, i) => { if (i % 5 === 2) k.halo([p.x, p.y + 0.05, p.z], 0.55, TON[Math.floor(i / 5) % 7]!, 0.9); });
  schleudern(k, built, ['#ff2450', '#fff3d9']);
  DOSEN.forEach(([x, z, y], i) => dosenBau(k, x, z, y, flaeche(built, `R-DOSE${i + 1}`)));
  for (const p of built.def.primitives) if (p.kind === 'bank' && ['R-ABW', 'R-ABO', 'R-AUFS'].includes(p.id)) {
    const q = p.rect, laengs = p.downhill === 'east' || p.downhill === 'west', um = p.downhill === 'east' || p.downhill === 'south';
    for (const s2 of [-1, 1]) flanke(k, (t, d) => laengs ? [q.x0 + (q.x1 - q.x0) * t, 0, s2 < 0 ? q.z0 - d : q.z1 + d] : [s2 < 0 ? q.x0 - d : q.x1 + d, 0, q.z0 + (q.z1 - q.z0) * t], laengs ? q.x1 - q.x0 : q.z1 - q.z0, (t) => p.yLow + (p.yHigh - p.yLow) * (um ? 1 - t : t), () => 0);
  }
  // Aus jeder Dose fließt unten die Farbe in die Wolken.
  DOSEN.forEach(([x, z, y, t], i) => {
    const y0 = y - 10, N = 14, seite = i % 2 ? 1 : -1;
    k.tube('paint', Array.from({ length: N }, (_, j): P3 => [x + seite * 0.7 * Math.sin(j * 0.9), y0 + 0.4 + ((WOLKEN - 5 - y0) * j) / (N - 1), z + 0.5 * Math.cos(j * 0.7)]), Array.from({ length: N }, (_, j) => 3.4 - 2 * Math.min(1, j / 4) + (j > N - 4 ? (j - N + 4) * 1.5 : 0)), 14, TON[t]!, { shadow: false });
  });
  // Plakat: zwei Pfosten und eine Stange tragen das große Blatt, das Blatt selbst druckt regenbogenLeben.ts.
  const { x0, x1, y0, y1, z } = PLAKAT;
  for (const x of [x0 - 5, x1 + 5]) { gittermast(k, x, z, WOLKEN - 6, y1 + 5, 3, '#9aa0a8'); for (let i = 0; i < 17; i++) k.tube('glow', [[x - 1.7, WOLKEN + 2 + i * 6.4, z - 1.72], [x + 1.7, WOLKEN + 2 + i * 6.4, z - 1.72]], 0.16, 6, scale(TON[i % 7]!, 1.6), { shadow: false }); }
  // Rahmen und Rückseite der Leuchtwand: Traversen oben und unten, dahinter Streben
  for (const y of [y0 - 1.2, y1 + 1.2]) for (const d of [-0.5, 1.2]) k.tube('steel', [[x0 - 4, y, z + d], [x1 + 4, y, z + d]], 0.22, 6, '#9aa0a8', { shadow: false });
  for (let i = 0; i < 48; i++) { const a = x0 - 3 + (i * (x1 - x0 + 6)) / 48, b = x0 - 3 + ((i + 1) * (x1 - x0 + 6)) / 48; for (const y of [y0 - 1.2, y1 + 1.2]) k.tube('wire', [[a, y, z + (i % 2 ? -0.5 : 1.2)], [b, y, z + (i % 2 ? 1.2 : -0.5)]], 0.1, 4, '#9aa0a8', { cap: false }); }
  // Schein der Wand auf Südstapel und Tisch
  for (let i = 0; i < 9; i++) k.lamp([x0 + 6 + i * ((x1 - x0 - 12) / 8), 22 + 8 * Math.abs(i - 4) * 0.5, z - 9], TON[(i * 2 + 5) % 7]!, 620, 74);
  for (let i = 0; i < 6; i++) k.lamp([x0 + 12 + i * ((x1 - x0 - 24) / 5), 16, z - 34], ['#ff2e88', '#00e5ff', '#ffb800'][i % 3]!, 520, 32);
  showbuehne(k, BUEHNE.x, BUEHNE.y, BUEHNE.z0, BUEHNE.b, BUEHNE.t, WOLKEN - 6, TON);
  buehnenhaus(k, BUEHNE.x, BUEHNE.y, BUEHNE.z0 + 3.4, 17, 27, TON);
  // Große Kübel mit Palmen und Farn zwischen den Boxentürmen, von unten warm angestrahlt
  for (const e of [-1, 1]) for (const [i, u] of [30, 33.4, 36.8, 50, 53.4].entries()) {
    const x = BUEHNE.x + e * u, z = BUEHNE.z0 + 1.35;
    kuebel(k, x, BUEHNE.y, z, 1.5, i % 2 ? 'baum' : 'blatt', i * 11 + e + 40, TON[(i * 2 + (e > 0 ? 1 : 4)) % 7]!, 'lack');
    if (i % 2 === 0) palm(k, x, BUEHNE.y + 1, z, 4.2 + 0.7 * (i % 3), 'fan', i * 5 + e + 9);
    k.lamp([x, BUEHNE.y + 1.6, z - 1.1], '#ffb060', 120, 8);
  }
  // Schein der Portale (Bild in regenbogenLeben.ts): Bewegliche Stücke haben kein gebackenes Licht, deshalb hier
  for (const [x, y, z] of [[78, 44, -74.6], [204, 8, 63.4], [65.6, 0, -1.4]] as const) for (const e of [-1, 1]) for (const [i, v] of [[0, 4], [2, -4], [4, 4], [6, -4]] as const) k.lamp([x + e * 4.6, y + 1.2 + i, z + v], TON[(i + (e > 0 ? 3 : 0)) % 7]!, 420, 28);
  // Leuchtleisten an den Kanten von Start- und Südstapel: Ihr Schein färbt das Papier davor und die Fahrer.
  const leiste = (r: typeof a, seite: -1 | 1, t: number, kraft: number): void => {
    const x = seite < 0 ? r.x0 - 0.3 : r.x1 + 0.3, n = Math.round((r.z1 - r.z0) / 10);
    k.tube('steel', [[x, r.y0 - 0.5, r.z0 + 1], [x, r.y0 - 0.5, r.z1 - 1]], 0.16, 6, '#2a2e36', { shadow: false });
    k.tube('glow', [[x + seite * 0.12, r.y0 - 0.3, r.z0 + 1], [x + seite * 0.12, r.y0 - 0.3, r.z1 - 1]], 0.09, 6, scale(TON[t]!, 2), { shadow: false });
    for (let i = 0; i < n; i++) k.lamp([x - seite * 5, r.y0 + 3.4, r.z0 + 5 + i * 10], TON[(t + (i % 2) * seite + 7) % 7]!, kraft, 40);
  };
  leiste(a, -1, 2, 330); leiste(a, 1, 4, 330); leiste(s, -1, 5, 420); leiste(s, 1, 1, 420);
  // Die Gerüste neben dem Startplatz werfen Rosa und Hellblau auf das dunkle Holz
  for (const [x, z, t, q] of [[57, -99, '#ff8ac4', 95], [84, -99, '#74c8ff', 95], [70, -112, '#ffd2a0', 35]] as const) k.lamp([x, 51, z], t, q, 26);
  // Lichttürme an den vier Ecken des Tischs
  for (const [x, z1, dx, dz, f] of [[-9, -8, 1, 1, '#ffd9a8'], [169, -8, -1, 1, '#ff9ad0'], [-9, 152, 1, -1, '#8fd4ff'], [169, 152, -1, -1, '#ffd9a8']] as const) lichtturm(k, x, z1, WOLKEN - 4, 23, dx, dz, f, 95);
  // Lautsprecherzeilen: groß neben der Leuchtwand, kleiner im Rücken des Startplatzes
  boxenturm(k, -9, 203, WOLKEN - 6, 74, 0.18, -1, TON[5], 3.4); boxenturm(k, 169, 203, WOLKEN - 6, 74, -0.18, -1, TON[1], 3.4);
  boxenturm(k, 33, -104, WOLKEN - 6, 59, 1, 0.1, TON[4], 1.25); boxenturm(k, 33, -130, WOLKEN - 6, 59, 1, 0.1, TON[6], 1.25);
  riesenrad(k, -120, WOLKEN + 2, 330, 44, -200, 270, TON); riesenrad(k, 300, WOLKEN + 2, 250, 34, 210, 180, [TON[4], TON[6], TON[2]]);
  walze(k, [x0 - 8, y1 + 3.4, z], [x1 + 8, y1 + 3.4, z], 1.5, TON[0]);
  for (let i = 0; i < 7; i++) { const x = x0 + 10 + (i * (x1 - x0 - 20)) / 6; k.block('paint', x, y1 - 1.4, z, 2.6, 4.2, 1.3, TON[i]!, 0, ''); }
  // Buntstifte am Horizont, dazwischen aufgetürmte Wolken
  // Nur noch halb so viele: Zwischen ihnen leuchtet die Stadt.
  dressNacht(k);
  tribuenen(k, WOLKEN - 6);
  for (let i = 0; i < 17; i++) { const q = (i / 17) * TAU + r() * 0.1, d = 330 + r() * 180, h = 60 + r() * 95; if (Math.abs(q - Math.PI / 2) > 0.36 && Math.abs(q - Math.PI) > 0.3) buntstift(k, 90 + Math.cos(q) * d, 80 + Math.sin(q) * d, h, 5 + r() * 5, TON[i % 7]!, [(r() - 0.5) * 0.35, (r() - 0.5) * 0.35]); }
  for (let i = 0; i < 46; i++) { const q = r() * TAU, d = 215 + r() * 420; const x = 90 + Math.cos(q) * d, z = 80 + Math.sin(q) * d, g = 13 + r() * 26; if (Math.hypot(x - RIESE.x, z - RIESE.z) > 90) bausch(k, x, WOLKEN - 2, z, g, 300 + i); }
  for (const [x, z, g] of [[-22, 30, 9], [-26, 146, 8], [176, 140, 10], [130, 172, 8], [28, 196, 9], [20, -20, 8], [186, 20, 9], [246, 100, 10], [130, 270, 9], [30, 268, 9], [-96, 96, 10]] as const) bausch(k, x, WOLKEN - 1.5, z, g, 500 + x);
  // Große Papierrollen auf den Stapeln, weit weg von allen Fahrwegen
  for (const [x, y, z, i] of [[-72, 12, 64, 0], [-72, 12, 121, 4], [220, 8, 70, 5], [108, 12, 246, 6], [56, 12, 282, 1]] as const) k.requisit(() => { k.tube('blatt', [[x, y, z], [x, y + 4.6, z]], 1.7, 20, GLATT); k.tube('paint', [[x, y + 1.2, z], [x, y + 2, z]], 1.74, 20, TON[i]!, { cap: false }); k.tube('paint', [[x, y + 4.6, z], [x, y + 4.64, z]], 0.5, 14, TINTE); });
}
