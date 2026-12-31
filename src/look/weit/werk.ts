/**
 * src/look/weit/werk.ts: Bausteine für alte Werkshallen: Sprossenfenster, Schwungrad, Kolbenmaschine, Druckkessel, Blechrollen, Leiter.
 * Alles steht in einem Rahmen (a = entlang der Wand, y = hoch, d = in den Raum). Maße in Metern.
 */
import { scale, type Frame, type Kit, type P3, type Tint } from '../kit';
import type { LookId } from '../surfaces';
import { istNacht } from '../theme';
import { drehkoerper } from './zierde';

const TAU = Math.PI * 2;
const zufall = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };

/** Stahlfenster mit einzelnen Scheiben: jede ist etwas anders verschmutzt, ein paar sind blind oder fehlen. bogen = Stichhöhe oben. */
export function werksfenster(k: Kit, f: Frame, a0: number, a1: number, y0: number, y1: number, d: number, nx: number, ny: number, bogen: number, licht: number, seed: number, eisen: Tint = '#25292c'): void {
  const nacht = istNacht();
  const w = (a1 - a0) / nx, h = (y1 - y0) / ny, oben = (a: number): number => { const u = ((a - a0) / (a1 - a0)) * 2 - 1; return bogen * (1 - u * u); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = a0 + i * w, y = y0 + j * h, z = zufall(seed * 31 + i * 7 + j * 13), dach = j === ny - 1, l = dach ? oben(a) : 0, r = dach ? oben(a + w) : 0;
    const blind = z > 0.972, rand = (i === 0 || i === nx - 1 ? 0.8 : 1) * (j === 0 ? 0.62 : j === 1 ? 0.84 : dach ? 0.76 : 1), alt = zufall(seed * 17 + i * 5 + j * 3);
    // Verrußtes Drahtglas: unten und am Rand am schmutzigsten, dazwischen ein paar neu eingesetzte, klarere Scheiben
    // Nachts steht draußen der Mond: tiefblaue Scheiben, unten ein Widerschein der Öfen, ein paar mit Licht dahinter
    const t = nacht ? (z > 0.93 ? scale('#ffb15c', 0.34) : scale(j < 2 && alt > 0.35 ? '#4a2c1c' : '#16223a', (0.55 + 0.7 * z) * (j < 2 ? 0.5 : 0.62) * rand)) : blind ? scale('#3c4448', 0.5) : scale(alt > 0.86 ? '#e2ebee' : alt > 0.4 ? '#e6dfcb' : '#cdbf9f', licht * rand * (0.5 + 0.55 * z));
    k.poly('glow', [f.p(a, y, d), f.p(a + w, y, d), f.p(a + w, y + h + r, d), f.p(a, y + h + l, d)], [[0, 0], [1, 0], [1, 1], [0, 1]], t, { shadow: false });
  }
  for (let i = 0; i <= nx; i++) { const a = a0 + i * w, b = i % 2 === 0 ? 0.05 : 0.028; k.box('guss', f, a - b, a + b, y0, y1 + oben(a), d, d + 0.09, eisen, 'b'); }
  for (let j = 0; j <= ny; j++) k.box('guss', f, a0, a1, y0 + j * h - 0.03, y0 + j * h + 0.03, d, d + (j % 2 ? 0.07 : 0.1), eisen, 'b');
  if (bogen > 0) k.tube('guss', Array.from({ length: 9 }, (_, i): P3 => { const a = a0 + ((a1 - a0) * i) / 8; return f.p(a, y1 + oben(a), d + 0.05); }), 0.07, 5, eisen, { cap: false });
  k.box('concRaw', f, a0 - 0.15, a1 + 0.15, y0 - 0.22, y0, d - 0.05, d + 0.24, '#9a958b');
}

/** Schwungrad, Achse zeigt in den Raum (quer = Achse entlang der Wand). */
export function schwungrad(k: Kit, f: Frame, a: number, y: number, d: number, r: number, farbe: Tint, quer = false, kranz: Tint = farbe): void {
  const P = (w: number, q: number, t: number): P3 => quer ? f.p(a + t, y + Math.sin(w) * q, d + Math.cos(w) * q) : f.p(a + Math.cos(w) * q, y + Math.sin(w) * q, d + t), n = 40;
  for (const [q, b, c] of [[r, 0.24, kranz], [r * 0.9, 0.2, farbe]] as const) {
    for (let i = 0; i < n; i++) {
      const u = (i / n) * TAU, v = ((i + 1) / n) * TAU, o = q, u2 = q - 0.16;
      for (const s of [-1, 1]) { const p: P3[] = [P(u, u2, s * b), P(v, u2, s * b), P(v, o, s * b), P(u, o, s * b)]; k.quad('guss', (s > 0) !== quer ? [p[0]!, p[1]!, p[2]!, p[3]!].reverse() as unknown as [P3, P3, P3, P3] : p as unknown as [P3, P3, P3, P3], c); }
      for (const [R, s] of [[o, 1], [u2, -1]] as const) { const p: P3[] = [P(u, R, -b), P(v, R, -b), P(v, R, b), P(u, R, b)]; k.quad('guss', (s > 0) !== quer ? p as unknown as [P3, P3, P3, P3] : p.reverse() as unknown as [P3, P3, P3, P3], c); }
    }
  }
  for (let i = 0; i < 6; i++) { const w = (i / 6) * TAU + 0.3; k.tube('guss', [P(w, 0.2, 0), P(w, r * 0.5, 0), P(w, r - 0.12, 0)], [0.17, 0.11, 0.14], 7, farbe, { cap: false }); }
  k.tube('guss', [P(0, 0, -0.4), P(0, 0, 0.4)], 0.34, 14, farbe);
  k.tube('chrom', [P(0, 0, -0.75), P(0, 0, 0.75)], 0.11, 10, '#8d9296');
}

/** Rohr mit Flanschen an beiden Enden und alle paar Meter. */
export function flanschrohr(k: Kit, pts: readonly P3[], r: number, farbe: Tint, flansch: Tint, mat: LookId = 'guss'): void {
  k.tube(mat, pts, r, 12, farbe, { cap: false });
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / 4));
    for (let j = 0; j <= n; j++) {
      const t = Math.min(0.97, Math.max(0.03, j / n)), q = (u: number): P3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
      k.tube(mat, [q(t - 0.045 / l), q(t + 0.045 / l)], r * 1.42, 12, flansch);
    }
  }
}

/** Stehender Druckkessel mit Nietreihen, Mannloch und Sicherheitsventil. */
export function kessel(k: Kit, f: Frame, a: number, d: number, r: number, h: number, farbe: Tint, band: Tint): void {
  const [x, y, z] = f.p(a, 0, d);
  drehkoerper(k, 'guss', x, z, [[r * 1.08, y], [r * 1.08, y + 0.18], [r, y + 0.2], [r, y + h - r * 0.55], [r * 0.93, y + h - r * 0.3], [r * 0.68, y + h - r * 0.09], [r * 0.3, y + h], [0.01, y + h + 0.02]], farbe, 24);
  for (const t of [0.28, 0.52, 0.76]) {
    drehkoerper(k, 'guss', x, z, [[r, y + h * t - 0.09], [r + 0.04, y + h * t - 0.08], [r + 0.04, y + h * t + 0.08], [r, y + h * t + 0.09]], band, 24, false);
    for (let i = 0; i < 20; i++) { const w = (i / 20) * TAU; k.block('guss', x + Math.sin(w) * (r + 0.05), y + h * t - 0.025, z + Math.cos(w) * (r + 0.05), 0.05, 0.05, 0.05, scale(band, 1.3), (w * 180) / Math.PI); }
  }
  drehkoerper(k, 'messing', x, z, [[0.09, y + h], [0.09, y + h + 0.35], [0.17, y + h + 0.4], [0.17, y + h + 0.5], [0.05, y + h + 0.55]], '#9a7a3a', 10);
  k.tube('guss', [f.p(a, h * 0.4, d + r - 0.05), f.p(a, h * 0.4, d + r + 0.12)], 0.34, 16, band);
  k.tube('chrom', [f.p(a + 0.3, h * 0.64, d + r * 0.95), f.p(a + 0.3, h * 0.64, d + r + 0.1)], 0.13, 14, '#c9cdd0');
  k.tube('paint', [f.p(a + 0.3, h * 0.64, d + r + 0.1), f.p(a + 0.3, h * 0.64, d + r + 0.108)], 0.11, 14, '#e8e4d8');
}

/** Liegende Kolbenmaschine mit zwei Säulenventilen, Schwungrad, Geländer und Rohrabgang. Platz: a0..a0+9 mal 3,4 m. */
export function kolbenmaschine(k: Kit, f: Frame, a0: number, d: number, gruen: Tint, rost: Tint, stahl: Tint): void {
  k.box('concRaw', f, a0, a0 + 9, 0, 0.42, d - 1.5, d + 1.35, '#8c877d');
  k.box('guss', f, a0 + 0.3, a0 + 8.4, 0.42, 0.95, d - 0.9, d + 0.9, stahl);
  k.box('guss', f, a0 + 0.5, a0 + 3.4, 0.95, 1.7, d - 0.75, d + 0.75, gruen);
  // Zylinder mit Bandagen und Schraubkranz
  k.tube('guss', [f.p(a0 + 0.6, 2.1, d), f.p(a0 + 0.75, 2.1, d), f.p(a0 + 3.6, 2.1, d), f.p(a0 + 3.75, 2.1, d)], [0.86, 0.95, 0.95, 0.86], 22, rost);
  for (const t of [0.7, 1.5, 2.6, 3.6]) k.tube('guss', [f.p(a0 + t - 0.06, 2.1, d), f.p(a0 + t + 0.06, 2.1, d)], 1.05, 22, stahl);
  for (let i = 0; i < 12; i++) { const w = (i / 12) * TAU; k.tube('guss', [f.p(a0 + 0.46, 2.1 + Math.sin(w) * 0.72, d + Math.cos(w) * 0.72), f.p(a0 + 0.62, 2.1 + Math.sin(w) * 0.72, d + Math.cos(w) * 0.72)], 0.055, 6, '#777a7a'); }
  k.tube('chrom', [f.p(a0 + 3.7, 2.1, d), f.p(a0 + 5.5, 2.1, d)], 0.13, 12, '#a5a9ab');
  k.box('guss', f, a0 + 4.6, a0 + 6.2, 0.95, 2.4, d - 0.5, d + 0.5, gruen);
  k.box('guss', f, a0 + 5.1, a0 + 5.7, 1.75, 2.45, d - 0.56, d + 0.6, stahl);
  for (const t of [1.35, 2.95]) {
    const [x, , z] = f.p(a0 + t, 0, d);
    drehkoerper(k, 'guss', x, z, [[0.44, 2.9], [0.44, 3.05], [0.3, 3.1], [0.26, 4.2], [0.36, 4.28], [0.36, 4.42], [0.16, 4.5], [0.13, 5.1], [0.2, 5.15], [0.01, 5.25]], t < 2 ? gruen : stahl, 16);
    k.tube('guss', [f.p(a0 + t, 4.75, d - 0.45), f.p(a0 + t, 4.75, d + 0.6), f.p(a0 + t + 0.2, 3.2, d + 0.95), f.p(a0 + t + 0.2, 1.2, d + 0.95)], 0.045, 6, '#2c3033');
  }
  k.tube('guss', [f.p(a0 + 1.35, 4.05, d), f.p(a0 + 2.95, 4.05, d)], 0.16, 10, rost);
  schwungrad(k, f, a0 + 7.3, 2.15, d + 0.1, 2.1, stahl, false, rost);
  // Bedienbühne mit Geländer
  for (const y of [1.0, 1.5]) k.tube('lack', [f.p(a0 + 0.1, y, d + 1.3), f.p(a0 + 8.9, y, d + 1.3)], 0.024, 6, '#c79a2e', { cap: false });
  for (let i = 0; i <= 6; i++) k.tube('lack', [f.p(a0 + 0.1 + i * 1.4667, 0.42, d + 1.3), f.p(a0 + 0.1 + i * 1.4667, 1.5, d + 1.3)], 0.026, 6, '#c79a2e', { cap: false });
}

/** Aufgewickeltes Blech, liegt auf Keilen. Achse entlang a. */
export function blechrolle(k: Kit, f: Frame, a: number, d: number, r: number, breit: number, farbe: Tint, y = 0): void {
  const n = 28, P = (w: number, q: number, t: number): P3 => f.p(a + t, y + r + 0.08 + Math.sin(w) * q, d + Math.cos(w) * q);
  k.tube('galv', [P(0, 0, -breit / 2), P(0, 0, breit / 2)], r, n, farbe, { cap: false });
  for (const s of [-1, 1]) for (let l = 0; l < 7; l++) for (let i = 0; i < n; i++) {
    const u = (i / n) * TAU, v = ((i + 1) / n) * TAU, r0 = r * (0.42 + l * 0.0829), r1 = r * (0.42 + (l + 1) * 0.0829), t = s * (breit / 2 + (l % 2 ? 0.012 : 0)), q: [P3, P3, P3, P3] = [P(u, r0, t), P(v, r0, t), P(v, r1, t), P(u, r1, t)];
    k.quad('galv', s > 0 ? q : [q[3], q[2], q[1], q[0]], scale(farbe, l % 2 ? 0.62 : 0.95), [0, 0], { shadow: false });
  }
  for (const s of [-1, 1]) k.box('planks', f, a - breit / 2, a + breit / 2, y, y + 0.22, d + s * r * 0.5 - 0.12, d + s * r * 0.5 + 0.12, '#7d6248');
}

/** Steigleiter an der Wand mit Rückenschutz. */
export function steigleiter(k: Kit, f: Frame, a: number, y0: number, y1: number, d: number, farbe: Tint): void {
  for (const s of [-0.24, 0.24]) k.tube('guss', [f.p(a + s, y0, d), f.p(a + s, y1, d)], 0.03, 6, farbe, { cap: false });
  for (let y = y0 + 0.3; y < y1; y += 0.32) k.tube('guss', [f.p(a - 0.24, y, d), f.p(a + 0.24, y, d)], 0.017, 5, farbe, { cap: false });
  for (let y = y0 + 2.4; y < y1; y += 0.9) k.tube('guss', Array.from({ length: 9 }, (_, i): P3 => { const w = (i / 8) * Math.PI; return f.p(a - Math.cos(w) * 0.36, y, d + Math.sin(w) * 0.72); }), 0.018, 5, farbe, { cap: false });
}

/** Knotenblech mit Nieten im Fachwerk, quer zur x-Achse. */
export function knoten(k: Kit, x: number, y: number, z: number, g: number, farbe: Tint): void {
  k.block('guss', x, y - g / 2, z, 0.1, g, g * 1.3, farbe, 0, '');
  for (const s of [-1, 1]) for (const [u, v] of [[-0.45, -0.3], [-0.45, 0.3], [0.45, -0.3], [0.45, 0.3], [0, 0]] as const) k.block('guss', x + s * 0.07, y + v * g - 0.03, z + u * g, 0.05, 0.07, 0.07, scale(farbe, 1.5));
}
