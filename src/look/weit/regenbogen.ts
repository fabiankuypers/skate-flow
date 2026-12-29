/**
 * src/look/weit/regenbogen.ts: die Regenbogendruckerei über den Wolken. Papierstapel ragen aus dem Wolkenmeer, dazwischen laufen die frischen
 * Bahnen über Walzen, aus den Dosen tropft Farbe, und am Horizont wachsen Buntstifte. Geometrie der Fahrflächen: src/levels/weit/regenbogen.ts.
 */
import type { Vec3 } from '../../core/types';
import type { RinnePrim } from '../../levels/types';
import type { BuiltLevel } from '../../levels/types';
import { AUFWICKLER, PLAKAT, REGENBOGEN_L, SPUR, WOLKEN, regenbogenAn } from '../../levels/weit/regenbogen';
import { R_KURVEN } from '../../levels/regenbogen';
import { DOSEN, KARTON, TINTE, TON } from '../druck';
import { scale, type Kit, type P3, type Tint } from '../kit';
import { rng } from '../noise';
import type { LookId } from '../surfaces';
import { flaeche, schleudern } from './bau';
import { dressNacht, RIESE } from './regenbogenNacht';

const TAU = Math.PI * 2;
const MATT: Tint = [1, 1, 0], GLATT: Tint = [1, 1, 1];
/** Violett innen im Norden, Rot außen: dieselbe Reihenfolge wie FARBEN in levels/weit/regenbogen.ts. */
const SCHIENEN = [...TON].reverse();

/** Zylinder zwischen zwei Punkten, bunte Ringe an den Enden. */
export function walze(k: Kit, a: P3, b: P3, r: number, farbe: Tint, mat: LookId = 'paint'): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], e = Math.min(0.12, 0.5 / l);
  k.tube(mat, [a, b], r, 18, KARTON, { shadow: false });
  k.tube('paint', [q(e * 0.4), q(e)], r * 1.04, 18, farbe, { shadow: false }); k.tube('paint', [q(1 - e), q(1 - e * 0.4)], r * 1.04, 18, farbe, { shadow: false });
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
      k.quad('glow', [S(j, b, 0.62), S(j + 1, b, 0.62), S(j + 1, -b, 0.62), S(j, -b, 0.62)], scale(f, 0.62), [0, 0], { shadow: false });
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
  const q = rng(seed), n = 5 + Math.floor(q() * 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + q(), d = i ? r * (0.5 + 0.5 * q()) : 0, s = r * (i ? 0.38 + 0.3 * q() : 0.72), p: P3 = [x + Math.cos(a) * d, y + s * 0.15, z + Math.sin(a) * d * 0.7], N = 9;
    k.tube('wolke', Array.from({ length: N }, (_, j): P3 => [p[0], p[1] - s * 0.8 * Math.cos((j / (N - 1)) * Math.PI), p[2]]), Array.from({ length: N }, (_, j) => Math.max(0.02, s * Math.sin((j / (N - 1)) * Math.PI))), 14, GLATT, { cap: false, shadow: false });
  }
}

/** Parkschienen als heller Handlauf mit dunkler Unterseite: So heben sie sich von jeder Farbe ab. */
function handlaeufe(k: Kit, built: BuiltLevel): void {
  for (const r of built.rails) {
    if (r.kind !== 'rail' || r.zug !== undefined || r.strom !== undefined) continue;
    const p = r.points.map((q): P3 => [q.x, q.y, q.z]), tief = (h: number): P3[] => p.map(([x, y, z]) => [x, y - h, z]);
    k.tube('paint', tief(0.05), 0.052, 10, '#ffffff', { shadow: false }); k.tube('paint', tief(0.095), 0.056, 10, TINTE, { shadow: false });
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
  spur(k, dicht([[86.6, 108], ...auf(K.klammer1), [83.9, 72], ...auf(K.klammer2), [81.6, 36]]), 0.013);
  spur(k, dicht([[17, 67], ...auf(K.deckel), [73, 66], ...auf(K.magenta), ...auf(K.rot).slice(1), [17, 80]]), 0.014);
  spur(k, dicht([[144, 55], [115, 55.2]]), 0.014);
  spur(k, dicht([[107, 55.3], ...auf(K.auslauf), [87.9, 72], ...auf(K.blau), [144, 74]]), 0.015);
}

export function dressRegenbogenWeit(k: Kit, built: BuiltLevel): void {
  const r = rng(71), rail = (id: string): readonly Vec3[] => built.rails.find((e) => e.id === id)!.points;
  wolkenmeer(k);
  const w = flaeche(built, 'R-STAPELW'), s = flaeche(built, 'R-STAPELS'), o = flaeche(built, 'R-STAPELO'), f = flaeche(built, 'R-FANG'), a = flaeche(built, 'R-START');
  // Der hohe Stapel steht nur im Westen: Unter dem Osten läuft die frische Bahn hindurch.
  turm(k, a.x0 + 1, a.z0 + 1, a.x0 + 30, a.z1 - 22, a.y0, 11);
  for (const [i, e] of [w, s, o, f].entries()) turm(k, e.x0 + 1, e.z0 + 1, e.x1 - 1, e.z1 - 1, e.y0, 20 + i);
  built.def.primitives.filter((p): p is RinnePrim => p.kind === 'rinne').forEach((p, i) => rinnenBau(k, p, i));
  regenbogen(k);
  band(k, rail('R-EINZUGSBAND'), 1.7, 0.55, (i) => TON[Math.floor(i / 4) % 7]!, 'paint');
  band(k, rail('R-ABRISS'), 0.9, 0.5, (i) => (Math.floor(i / 6) % 2 ? KARTON : TON[Math.floor(i / 12) % 7]!), 'paint', true);
  // Leuchtpunkte entlang des Aufwicklers, damit man die Schiene im Papier findet
  AUFWICKLER.points.forEach((p, i) => { if (i % 5 === 2) k.halo([p.x, p.y + 0.05, p.z], 0.55, TON[Math.floor(i / 5) % 7]!, 0.9); });
  schleudern(k, built, ['#ff2450', '#fff3d9']);
  // Aus jeder Dose fließt unten die Farbe in die Wolken.
  DOSEN.forEach(([x, z, y, t], i) => {
    const y0 = y - 10, N = 14, seite = i % 2 ? 1 : -1;
    k.tube('paint', Array.from({ length: N }, (_, j): P3 => [x + seite * 0.7 * Math.sin(j * 0.9), y0 + 0.4 + ((WOLKEN - 5 - y0) * j) / (N - 1), z + 0.5 * Math.cos(j * 0.7)]), Array.from({ length: N }, (_, j) => 3.4 - 2 * Math.min(1, j / 4) + (j > N - 4 ? (j - N + 4) * 1.5 : 0)), 14, TON[t]!, { shadow: false });
  });
  // Plakat: zwei Pfosten und eine Stange tragen das große Blatt, das Blatt selbst druckt regenbogenLeben.ts.
  const { x0, x1, y1, z } = PLAKAT;
  for (const [x, e] of [[x0 - 5, 0], [x1 + 5, 3]] as const) for (let i = 0; i < 18; i++) k.tube('paint', [[x, WOLKEN - 6 + i * 7, z], [x, WOLKEN + 1 + i * 7, z]], 1.1, 12, (i + e) % 2 ? KARTON : TON[(i + e) % 7]!, { cap: i === 17, shadow: false });
  walze(k, [x0 - 8, y1 + 3.4, z], [x1 + 8, y1 + 3.4, z], 1.5, TON[0]);
  for (let i = 0; i < 7; i++) { const x = x0 + 10 + (i * (x1 - x0 - 20)) / 6; k.block('paint', x, y1 - 1.4, z, 2.6, 4.2, 1.3, TON[i]!, 0, ''); }
  // Buntstifte am Horizont, dazwischen aufgetürmte Wolken
  // Nur noch halb so viele: Zwischen ihnen leuchtet die Stadt.
  dressNacht(k);
  for (let i = 0; i < 17; i++) { const q = (i / 17) * TAU + r() * 0.1, d = 330 + r() * 180, h = 60 + r() * 95; if (Math.abs(q - Math.PI / 2) > 0.36 && Math.abs(q - Math.PI) > 0.3) buntstift(k, 90 + Math.cos(q) * d, 80 + Math.sin(q) * d, h, 5 + r() * 5, TON[i % 7]!, [(r() - 0.5) * 0.35, (r() - 0.5) * 0.35]); }
  for (let i = 0; i < 46; i++) { const q = r() * TAU, d = 215 + r() * 420; const x = 90 + Math.cos(q) * d, z = 80 + Math.sin(q) * d, g = 13 + r() * 26; if (Math.hypot(x - RIESE.x, z - RIESE.z) > 90) bausch(k, x, WOLKEN - 2, z, g, 300 + i); }
  for (const [x, z, g] of [[-22, 30, 9], [-26, 146, 8], [176, 140, 10], [130, 172, 8], [28, 196, 9], [20, -20, 8], [186, 20, 9], [246, 100, 10], [130, 270, 9], [30, 268, 9], [-96, 96, 10]] as const) bausch(k, x, WOLKEN - 1.5, z, g, 500 + x);
  // Große Papierrollen auf den Stapeln, weit weg von allen Fahrwegen
  for (const [x, y, z, i] of [[-72, 12, 64, 0], [-72, 12, 121, 4], [220, 8, 70, 5], [108, 12, 246, 6], [56, 12, 282, 1]] as const) k.requisit(() => { k.tube('blatt', [[x, y, z], [x, y + 4.6, z]], 1.7, 20, GLATT); k.tube('paint', [[x, y + 1.2, z], [x, y + 2, z]], 1.74, 20, TON[i]!, { cap: false }); k.tube('paint', [[x, y + 4.6, z], [x, y + 4.64, z]], 0.5, 14, TINTE); });
}
