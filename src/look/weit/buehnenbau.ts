/** src/look/weit/buehnenbau.ts: Festivaltechnik aus Traversen. Lichttürme, Riesenrad, Leuchtwandrahmen. Nur Bild, keine Kollision. */
import { Frame, scale, type Kit, type P3, type Tint } from '../kit';
import { gittermast } from './bau';

const TAU = Math.PI * 2, ALU = '#aeb3ba', SCHWARZ = '#17181c';

/** Lichtturm: Gittermast, oben eine Traverse mit zwei Reihen Scheinwerfern, die auf die Fläche in Richtung (dx, dz) strahlen. */
export function lichtturm(k: Kit, x: number, z: number, y0: number, y1: number, dx: number, dz: number, licht: Tint, kraft = 60): void {
  const l = Math.hypot(dx, dz) || 1, u: P3 = [dx / l, 0, dz / l], s: P3 = [-u[2], 0, u[0]], P = (a: number, h: number, d: number): P3 => [x + s[0] * a + u[0] * d, y1 + h, z + s[2] * a + u[2] * d];
  k.requisit(() => {
    gittermast(k, x, z, y0, y1, 1.5, ALU);
    for (const h of [0.2, 1.7]) {
      for (const d of [0.2, 0.75]) k.tube('steel', [P(-4.2, h, d), P(4.2, h, d)], 0.07, 6, ALU);
      for (let i = 0; i <= 14; i++) k.tube('wire', [P(-4.2 + i * 0.6, h, i % 2 ? 0.2 : 0.75), P(-4.2 + Math.min(14, i + 1) * 0.6, h, i % 2 ? 0.75 : 0.2)], 0.035, 4, ALU, { cap: false });
      for (let i = 0; i < 7; i++) {
        const a = -3.6 + i * 1.2, von = P(a, h - 0.35, 0.9), vor: P3 = [von[0] + u[0] * 0.55, von[1] - 0.42, von[2] + u[2] * 0.55], ende: P3 = [von[0] + u[0] * 0.57, von[1] - 0.435, von[2] + u[2] * 0.57];
        k.tube('lack', [von, vor], [0.2, 0.34], 12, SCHWARZ);
        k.tube('glow', [vor, ende], 0.3, 12, scale(licht, 3.2), { shadow: false });
        k.halo([ende[0] + u[0] * 0.1, ende[1] - 0.08, ende[2] + u[2] * 0.1], 1.25, licht, 0.5);
      }
    }
    // Kabel hängen am Mast herunter, unten steht der Schaltkasten
    for (const a of [-0.3, 0.1, 0.35]) k.tube('wire', [P(a, 0, 0.9), P(a * 1.6, -3, 1), P(a, (y0 - y1) * 0.6, 0.85), P(a * 1.4, y0 - y1 + 1.4, 0.9)], 0.03, 5, SCHWARZ, { cap: false });
  });
  for (const w of [7, 16]) k.lamp([x + u[0] * w, Math.max(y0 + 3, y1 - 6 - w * 0.55), z + u[2] * w], licht, kraft, 24);
}

/** Boxenturm: Gittermast mit gebogener Lautsprecherzeile, Basskisten auf einem Podest und einer Stoffbahn. n zeigt zum Publikum, g ist der Maßstab. */
export function boxenturm(k: Kit, x: number, z: number, y0: number, y1: number, dx: number, dz: number, licht: Tint, g = 1): void {
  const l = Math.hypot(dx, dz) || 1, f = new Frame([x, 0, z], [dx / l, 0, dz / l]);
  k.requisit(() => {
    gittermast(k, x, z, y0, y1, 1.8 * g, ALU);
    // Ausleger mit Kettenzug, daran hängt die Zeile
    for (const e of [-0.6, 0.6]) k.tube('steel', [f.p(e * g, y1 - 0.3 * g, -1.2 * g), f.p(e * g, y1 - 0.3 * g, 2.6 * g)], 0.09 * g, 6, ALU);
    k.tube('guss', [f.p(0, y1 - 0.4 * g, 2 * g), f.p(0, y1 - 1.3 * g, 2 * g)], 0.05 * g, 6, SCHWARZ);
    let y = y1 - 1.4 * g, d = 2 * g;
    for (let i = 0; i < 12; i++) {
      // Jede Box kippt etwas weiter nach unten als die darüber
      const w = 0.015 + 0.0042 * i * i, h = 0.42 * g, c = Math.cos(w), s = Math.sin(w), P = (a: number, v: number, q: number): P3 => f.p(a * g, y - v * h * c + q * g * -s, d + q * g * c - v * h * s);
      const b = 0.98, t = 0.42;
      const E = (a: number, v: number, q: number): P3 => P(a, v * 0.94 + 0.03, q);
      k.quad('lack', [E(-b, 1, t), E(b, 1, t), E(b, 0, t), E(-b, 0, t)], SCHWARZ, [0, 0]);
      k.quad('lack', [E(b, 1, -t), E(-b, 1, -t), E(-b, 0, -t), E(b, 0, -t)], SCHWARZ, [0, 0]);
      k.quad('lack', [E(-b, 0, t), E(b, 0, t), E(b, 0, -t), E(-b, 0, -t)], '#24262c', [0, 0]);
      k.quad('lack', [E(-b, 1, -t), E(b, 1, -t), E(b, 1, t), E(-b, 1, t)], '#0c0d10', [0, 0]);
      k.quad('lack', [E(b, 1, t), E(b, 1, -t), E(b, 0, -t), E(b, 0, t)], SCHWARZ, [0, 0]);
      k.quad('lack', [E(-b, 1, -t), E(-b, 1, t), E(-b, 0, t), E(-b, 0, -t)], SCHWARZ, [0, 0]);
      // Lochblech links und rechts, in der Mitte das Horn
      for (const e of [-1, 1]) k.quad('riffel', [E(e < 0 ? -0.92 : 0.2, 0.92, t + 0.012), E(e < 0 ? -0.2 : 0.92, 0.92, t + 0.012), E(e < 0 ? -0.2 : 0.92, 0.08, t + 0.012), E(e < 0 ? -0.92 : 0.2, 0.08, t + 0.012)], '#3a3d45', [0, 0], { shadow: false });
      k.quad('dark', [E(-0.15, 0.9, t + 0.014), E(0.15, 0.9, t + 0.014), E(0.15, 0.1, t + 0.014), E(-0.15, 0.1, t + 0.014)], '#07080a', [0, 0], { shadow: false });
      for (const e of [-1, 1]) k.quad('galv', [E(e * 1.0 - 0.02, 0.8, t + 0.02), E(e * 1.0 + 0.02, 0.8, t + 0.02), E(e * 1.0 + 0.02, 0.2, t + 0.02), E(e * 1.0 - 0.02, 0.2, t + 0.02)], '#8d9198', [0, 0], { shadow: false });
      y -= h * c; d -= h * s;
    }
    // Stoffbahn am Mast und Leuchtband an der Kante
    k.quad('cloth', [f.p(-0.8 * g, y0 + 5 * g, 0.98 * g), f.p(0.8 * g, y0 + 5 * g, 0.98 * g), f.p(0.8 * g, y - 0.8 * g, 0.98 * g), f.p(-0.8 * g, y - 0.8 * g, 0.98 * g)], '#1b1c25', [0, 0]);
    for (const e of [-1, 1]) k.tube('glow', [f.p(e * 0.94 * g, y0 + 5 * g, 0.98 * g), f.p(e * 0.94 * g, y1 - 1.5 * g, 0.98 * g)], 0.045 * g, 5, scale(licht, 1.7), { shadow: false });
    k.halo(f.p(0, y1 + 0.3 * g, 0), 0.9 * g, '#ff5a3c', 0.8);
  });
}

/** Riesenrad mit Speichen aus Lichtröhren und Gondeln, steht quer zur Blickrichtung (dx, dz). */
export function riesenrad(k: Kit, x: number, y: number, z: number, r: number, dx: number, dz: number, farben: readonly Tint[]): void {
  const l = Math.hypot(dx, dz) || 1, s: P3 = [-dz / l, 0, dx / l], n: P3 = [dx / l, 0, dz / l], P = (w: number, q: number, d: number): P3 => [x + s[0] * Math.cos(w) * q + n[0] * d, y + r * 1.12 + Math.sin(w) * q, z + s[2] * Math.cos(w) * q + n[2] * d], N = 20;
  for (const d of [-1.6, 1.6]) {
    for (const [q, w] of [[r, 0.42], [r * 0.82, 0.28]] as const) k.tube('steel', Array.from({ length: 61 }, (_, i) => P((i / 60) * TAU, q, d)), w, 6, ALU, { shadow: false, cap: false });
    for (let i = 0; i < N; i++) {
      const w = (i / N) * TAU, f = farben[i % farben.length]!;
      k.tube('steel', [P(0, 0, d), P(w, r, d)], 0.16, 5, ALU, { shadow: false, cap: false });
      k.tube('glow', [P(w, r * 0.12, d * 1.15), P(w, r * 0.97, d * 1.15)], 0.13, 4, scale(f, 1.6), { shadow: false, cap: false });
      k.tube('wire', [P(w, r * 0.82, d), P(w + TAU / N, r, d)], 0.1, 4, ALU, { cap: false });
    }
    k.tube('glow', Array.from({ length: 61 }, (_, i) => P((i / 60) * TAU, r * 1.015, d * 1.1)), 0.2, 5, scale(farben[0]!, 1.7), { shadow: false, cap: false });
    for (const e of [-1, 1]) k.tube('steel', [P(0, 0, d * 2), [x + s[0] * e * r * 0.5 + n[0] * d * 2.6, y - 8, z + s[2] * e * r * 0.5 + n[2] * d * 2.6]], 0.8, 8, '#8f949c', { shadow: false });
  }
  for (let i = 0; i < N; i++) {
    const o = P(((i + 0.5) / N) * TAU, r, 0), f = farben[(i * 3) % farben.length]!;
    k.tube('lack', [[o[0], o[1] - 3.6, o[2]], [o[0], o[1] - 2.7, o[2]], [o[0], o[1] - 2.6, o[2]]], [1.1, 1.5, 1.45], 12, f, { shadow: false });
    k.tube('glow', [[o[0], o[1] - 2.6, o[2]], [o[0], o[1] - 1.4, o[2]]], 1.25, 12, [1.1, 0.8, 0.45], { shadow: false, cap: false });
    k.tube('lack', [[o[0], o[1] - 1.4, o[2]], [o[0], o[1] - 0.7, o[2]]], [1.55, 0.2], 12, f, { shadow: false });
  }
}

/** Festivalbühne vor einer Leuchtwand: Vorderkante bei z0, Mitte x, Breite b, Tiefe t, Oberkante y. Blick nach Norden (−z). */
export function showbuehne(k: Kit, x: number, y: number, z0: number, b: number, t: number, unten: number, farben: readonly Tint[]): void {
  const f = new Frame([x, y, z0], [0, 0, -1]), a = b / 2, r = (i: number): number => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
  const kiste = (s: number, v: number, d: number, w: number, h: number, q: number, ton: Tint): void => {
    k.box('lack', f, s, s + w, v, v + h, d - q, d, ton);
    for (const e of [0, w - 0.05]) k.box('galv', f, s + e - 0.008, s + e + 0.058, v, v + h, d - 0.05, d + 0.01, ALU);
    for (const e of [0.02, h - 0.05]) k.box('galv', f, s, s + w, v + e, v + e + 0.045, d - 0.05, d + 0.01, ALU);
    k.box('dark', f, s + w * 0.4, s + w * 0.6, v + h * 0.42, v + h * 0.58, d, d + 0.006, '#0a0b0d');
  };
  // Schürze aus schwarzem Molton, davor die Kante mit Leuchtband, darunter Gittermasten bis in die Wolken
  for (let i = 0; i < 29; i++) { const s = -a + (i * b) / 29; k.quad('cloth', [f.p(s, -0.35, 0.05 + 0.12 * (i % 2)), f.p(s + b / 29, -0.35, 0.05 + 0.12 * ((i + 1) % 2)), f.p(s + b / 29, -3.6, 0.05 + 0.2 * ((i + 1) % 2)), f.p(s, -3.6, 0.05 + 0.2 * (i % 2))], '#15161c', [0, 0]); }
  // Davor: Leuchtkacheln in einer Farbwelle zwischen Aluprofilen, jede dritte ein Basslautsprecher, unten eine Traverse mit Fußlichtern
  { const n = Math.round(b / 2.6), w = b / n;
    for (let i = 0; i < n; i++) {
      const s = -a + i * w, box = i % 3 === 1, c = farben[Math.floor((i / n) * farben.length * 2) % farben.length]!;
      k.box('lack', f, s + 0.06, s + w - 0.06, -3.3, -0.5, 0.3, 0.42, '#23262d', 'b');
      if (box) for (const v of [-2.55, -1.25]) { const m = f.p(s + w / 2, v, 0.42); k.tube('riffel', [m, f.p(s + w / 2, v, 0.45)], 0.55, 16, '#4a4e57', { shadow: false }); k.tube('dark', [m, f.p(s + w / 2, v, 0.47)], 0.22, 12, '#101216', { shadow: false }); }
      else for (let j = 0; j < 5; j++) k.box('glow', f, s + 0.2, s + w - 0.2, -3.15 + j * 0.54, -2.77 + j * 0.54, 0.42, 0.44, scale(c, 0.5 + 1.7 * Math.max(0, Math.sin(i * 0.55 + j * 0.8)) ** 2), 'bu');
      k.box('galv', f, s - 0.05, s + 0.05, -3.5, -0.4, 0.3, 0.5, ALU, 'b');
    }
    for (const [v, d] of [[-3.55, 0.3], [-3.55, 0.75], [-3.95, 0.52]] as const) k.tube('steel', [f.p(-a, v, d), f.p(a, v, d)], 0.05, 6, ALU);
    for (let i = 0; i < n * 2; i++) k.tube('wire', [f.p(-a + (i * w) / 2, i % 2 ? -3.55 : -3.95, i % 2 ? 0.75 : 0.52), f.p(-a + ((i + 1) * w) / 2, i % 2 ? -3.95 : -3.55, i % 2 ? 0.52 : 0.75)], 0.03, 4, ALU, { cap: false });
    for (let i = 1; i < n; i += 2) k.halo(f.p(-a + i * w, -3.4, 0.95), 0.8, farben[i % farben.length]!, 0.5);
  }
  k.box('galv', f, -a, a, -0.34, 0.03, -0.12, 0.1, '#7d838b'); k.box('glow', f, -a + 0.3, a - 0.3, -0.22, -0.12, 0.1, 0.12, scale(farben[4]!, 1.8));
  for (let i = 0; i <= 6; i++) gittermast(k, x - a + 1.5 + (i * (b - 3)) / 6, z0 + t / 2, unten, y - 0.5, 1.6, ALU);
  // Bassboxen in Blöcken, je drei hoch: Gehäuse, gebogenes Lochblech, Griffmulden
  for (const m of [-44, -23, 23, 44]) for (let i = 0; i < 5; i++) for (let h = 0; h < 3; h++) {
    const s = m - 3.4 + i * 1.36, v = h * 0.94;
    k.box('lack', f, s, s + 1.32, v, v + 0.92, -1.9, -0.7, SCHWARZ);
    k.box('riffel', f, s + 0.06, s + 1.26, v + 0.06, v + 0.86, -0.7, -0.67, '#34373e');
    k.box('dark', f, s + 0.62, s + 0.7, v + 0.03, v + 0.89, -0.7, -0.655, '#090a0c');
  }
  // Bewegliche Scheinwerfer an der Kante, dazwischen Bodenmonitore
  for (let i = 0; i < 22; i++) {
    const s = -a + 3 + (i * (b - 6)) / 21, c = farben[i % farben.length]!, n = (r(i) - 0.5) * 0.5, P = (u: number, v: number, d: number): P3 => f.p(s + u, v, -0.35 + d);
    if (Math.abs(s) < 7) continue;
    k.box('lack', f, s - 0.2, s + 0.2, 0, 0.16, -0.55, -0.15, SCHWARZ);
    for (const e of [-0.21, 0.21]) k.tube('guss', [P(e, 0.14, 0), P(e, 0.52, 0)], 0.035, 5, '#24262b');
    k.tube('lack', [P(0, 0.36, -0.12), P(n * 0.5, 0.62, 0.02), P(n, 0.82, 0.12)], [0.13, 0.17, 0.18], 12, '#202227'); k.tube('glow', [P(n, 0.82, 0.12), P(n * 1.02, 0.83, 0.126)], 0.155, 12, scale(c, 3), { shadow: false });
    k.halo(P(n * 1.1, 0.9, 0.2), 1.5, c, 0.6);
    if (i % 3 === 0) k.lamp(P(0, 2.4, -2), c, 130, 17);
  }
  // Pult auf einem Podest mit leuchtender Front, dahinter Gestelle
  k.box('teak', f, -6, 6, 0, 1.1, -6.4, -2.6, '#3b3330'); k.box('dark', f, -6, 6, 0.06, 1.04, -2.6, -2.57, '#0b0c10');
  for (let i = 0; i < 12; i++) k.box('glow', f, -5.9 + i, -5.02 + i, 0.14, 0.96, -2.57, -2.55, scale(farben[Math.min(6, Math.floor(Math.abs(i - 5.5) * 1.2))]!, 1.25));
  k.box('lack', f, -2.4, 2.4, 1.1, 2.12, -4, -3.2, SCHWARZ); k.box('galv', f, -2.5, 2.5, 2.12, 2.17, -4.1, -3.1, '#5d636b');
  for (const s of [-1.6, -0.9, 0, 0.9, 1.6]) { k.box('dark', f, s - 0.3, s + 0.3, 2.17, 2.25, -3.85, -3.35, '#1c1e24'); k.box('glow', f, s - 0.22, s + 0.22, 2.26, 2.4, -3.8, -3.78, [0.35, 1.1, 1.6]); }
  // Transportkisten, Kabelbrücken und Kabelschlaufen
  for (const m of [-33.5, -13, 12.4, 34]) for (let i = 0; i < 4; i++) { const w = 0.95 + 0.5 * r(m + i), h = 0.7 + 0.35 * r(i * 3 + m), s = m - 2.4 + i * 1.5; kiste(s, 0, -3 - r(i + m * 2), w, h, 0.8, i % 3 ? '#1b1d21' : '#23344a'); if (r(i * 7 + m) > 0.45) kiste(s + 0.06, h, -3.05 - r(i + m * 2), w - 0.2, 0.5, 0.7, i % 2 ? '#1b1d21' : '#5a2430'); }
  for (let i = 0; i < 9; i++) { const s = -a + 6 + (i * (b - 12)) / 8, P: P3[] = Array.from({ length: 9 }, (_, j) => f.p(s + j * 1.15, 0.03, -2.3 - 0.5 * Math.sin(j * 1.1 + i) - 0.4 * r(i))); k.tube('gummi', P, 0.03, 5, '#101114'); }
  for (const s of [-28.5, -9, 8, 28]) k.lamp(f.p(s, 3.6, 1.4), '#ffd9b0', 110, 15);
}

/**
 * Aufbau hinter der Rampenkante: zwei Gerüsthäuser mit drei Ebenen, hängende Lautsprecherzeilen, Lichttraversen und ein erhöhtes Pult in der Mitte.
 * Alles liegt höher als die Lippe der Rampe davor, sonst sieht der Fahrer nur die Leuchtwand. frei = halbe Breite der Flugschneise.
 */
export const EBENEN = [5, 10.4] as const;
export function buehnenhaus(k: Kit, x: number, y: number, z: number, frei: number, breit: number, farben: readonly Tint[]): void {
  const f = new Frame([x, y, z], [0, 0, -1]), T = 3.6, F = 3;
  const traverse = (s0: number, s1: number, v: number, d: number): void => {
    const n = Math.round(Math.abs(s1 - s0) / 1.1);
    for (const [a, b] of [[0, 0], [0, 0.6], [0.6, 0], [0.6, 0.6]] as const) k.tube('steel', [f.p(s0, v + a, d + b), f.p(s1, v + a, d + b)], 0.05, 5, '#7f858d');
    for (let i = 0; i < n; i++) { const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n, u = i % 2; k.tube('wire', [f.p(a, v + 0.6 * u, d + 0.6), f.p(b, v + 0.6 * (1 - u), d + 0.6)], 0.03, 4, '#7f858d', { cap: false }); k.tube('wire', [f.p(a, v, d + 0.6 * u), f.p(b, v, d + 0.6 * (1 - u))], 0.03, 4, '#7f858d', { cap: false }); }
  };
  const strahler = (s: number, v: number, d: number, c: Tint, neig: number): void => {
    k.box('lack', f, s - 0.2, s + 0.2, v - 0.22, v, d - 0.14, d + 0.14, SCHWARZ);
    const P = (t: number): P3 => f.p(s + neig * t, v - 0.42 - 0.5 * t, d + 0.45 * t);
    k.tube('lack', [P(0), P(0.5), P(1)], [0.16, 0.22, 0.24], 10, '#202227'); k.tube('glow', [P(1), P(1.03)], 0.2, 10, scale(c, 3), { shadow: false }); k.halo(P(1.2), 1.7, c, 0.55);
  };
  for (const e of [-1, 1]) {
    const S = (a: number): number => e * (frei + a), felder = Math.round(breit / F);
    // Ständer, Riegel und Diagonalen
    for (let i = 0; i <= felder; i++) for (const d of [0, -T]) k.tube('galv', [f.p(S(i * F), -0.2, d), f.p(S(i * F), 15.4, d)], 0.06, 6, ALU);
    for (let i = 0; i < felder; i++) for (const [n, v] of [0, ...EBENEN].entries()) if ((i + n) % 2 === 0) k.tube('galv', [f.p(S(i * F), v, -T), f.p(S((i + 1) * F), v + 4.8, -T)], 0.035, 5, ALU, { cap: false });
    for (const [n, v] of EBENEN.entries()) {
      const a = Math.min(S(0), S(breit)), b = Math.max(S(0), S(breit)), c = farben[(n * 3 + (e > 0 ? 1 : 4)) % farben.length]!;
      for (let i = 0; i < felder; i++) { const p = Math.min(S(i * F), S((i + 1) * F)); k.box('planks', f, p, p + F - 0.03, v - 0.12, v, -T, 0.1, i % 2 ? '#4a4038' : '#554a40', ''); }
      k.box('galv', f, a, b, v - 0.36, v - 0.12, -0.02, 0.12, ALU); k.box('glow', f, a + 0.1, b - 0.1, v - 0.29, v - 0.2, 0.12, 0.14, scale(c, 1.9), 'bu');
      for (const h of [0.55, 1.08]) k.tube('galv', [f.p(a, v + h, 0.02), f.p(b, v + h, 0.02)], 0.03, 5, ALU);
      // Brüstung: bespannte Felder, dazwischen offen
      for (let i = 0; i < felder; i++) if ((i * 7 + n * 3 + (e > 0 ? 1 : 0)) % 5 < 3) { const p = Math.min(S(i * F), S((i + 1) * F)); k.box('cloth', f, p + 0.08, p + F - 0.08, v + 0.06, v + 1.02, 0.0, 0.03, (i + n) % 3 ? '#1a1b22' : scale(farben[(i + n * 2) % farben.length]!, 0.55)); }
      k.lamp(f.p(S(breit * 0.3), v + 3.4, -1.2), c, 70, 14); k.lamp(f.p(S(breit * 0.75), v + 3.4, -1.2), '#ffd2a0', 75, 14);
    }
    // Ebene 1: Verstärkerwände und Kisten, Ebene 2: Bassreihe
    for (let i = 0; i < 6; i++) { const p = S(1.6 + i * 2.15), h = 1.1 + 0.55 * (i % 3); k.box('lack', f, p - 0.72, p + 0.72, EBENEN[0], EBENEN[0] + h * 1.35, -2.9, -2.1, SCHWARZ); k.box('riffel', f, p - 0.64, p + 0.64, EBENEN[0] + 0.1, EBENEN[0] + h * 1.35 - 0.24, -2.1, -2.07, '#3b3e46'); k.box('glow', f, p + 0.3, p + 0.56, EBENEN[0] + h * 1.35 - 0.16, EBENEN[0] + h * 1.35 - 0.1, -2.1, -2.06, '#ff5a3c'); }
    for (let i = 0; i < 8; i++) { const p = S(1.2 + i * 1.7), v = EBENEN[1]; k.box('lack', f, p - 0.78, p + 0.78, v, v + 1.7, -1.7, -0.5, SCHWARZ); for (const q of [0.45, 1.25]) { k.tube('riffel', [f.p(p, v + q, -0.5), f.p(p, v + q, -0.47)], 0.36, 14, '#4a4e57', { shadow: false }); k.tube('dark', [f.p(p, v + q, -0.5), f.p(p, v + q, -0.45)], 0.14, 10, '#0d0e12', { shadow: false }); } }
    // Dachtraverse mit Scheinwerfern, dunkle Plane darüber
    // Die vordere läuft über das Haus hinaus und trägt dort die Lautsprecherzeile
    traverse(S(-3.6), S(breit + 0.5), 15.2, 0); traverse(S(-0.5), S(breit + 0.5), 15.2, -T);
    for (let i = 0; i <= felder; i++) strahler(S(i * F * 0.96 + 0.4), 15.15, 0.35, farben[(i * 2 + (e > 0 ? 0 : 3)) % farben.length]!, 0.4 * Math.sin(i * 2.3 + e));
    k.quad('cloth', e > 0 ? [f.p(S(-0.8), 16.1, 1), f.p(S(breit + 0.8), 16.1, 1), f.p(S(breit + 0.8), 17.3, -T - 1), f.p(S(-0.8), 17.3, -T - 1)] : [f.p(S(breit + 0.8), 16.1, 1), f.p(S(-0.8), 16.1, 1), f.p(S(-0.8), 17.3, -T - 1), f.p(S(breit + 0.8), 17.3, -T - 1)], '#15161c');
    // Treppe an der Außenseite
    for (const [n, v] of [0, EBENEN[0]].entries()) { const h = n ? EBENEN[1] - EBENEN[0] : EBENEN[0], N = 14; for (let i = 0; i < N; i++) { const u = n ? N - 1 - i : i, p = S(breit + 0.4 + u * 0.3); k.box('riffel', f, Math.min(p, p + e * 0.3), Math.max(p, p + e * 0.3), v + ((i + 1) * h) / N - 0.05, v + ((i + 1) * h) / N, -1.6, -0.5, '#8b9098', ''); } for (const d of [-0.5, -1.6]) k.tube('galv', [f.p(S(breit + 0.4 + (n ? N * 0.3 : 0)), v + 1, d), f.p(S(breit + 0.4 + (n ? 0 : N * 0.3)), v + h + 1, d)], 0.03, 5, ALU); }
    // Hängende Lautsprecherzeile, nach unten gekrümmt
    let v = 14.5, d = 0.75; const m = S(-1.95);
    k.box('galv', f, m - 1.2, m + 1.2, 14.55, 14.67, 0.2, 0.42, '#30333a');
    for (const s of [-0.9, 0.9]) k.tube('guss', [f.p(m + s, 15.2, 0.3), f.p(m + s, 14.6, 0.3)], 0.035, 5, SCHWARZ);
    for (let i = 0; i < 11; i++) { const w = 0.02 + 0.0052 * i * i, h = 0.66, P = (a: number, q: number, t: number): P3 => f.p(m + a, v - q * h * Math.cos(w) - t * Math.sin(w), d + t * Math.cos(w) - q * h * Math.sin(w));
      k.quad('lack', [P(-1.35, 0.95, 0.5), P(1.35, 0.95, 0.5), P(1.35, 0.03, 0.5), P(-1.35, 0.03, 0.5)], SCHWARZ);
      for (const [a, b] of [[-1.28, -0.3], [0.3, 1.28]] as const) k.quad('riffel', [P(a, 0.9, 0.52), P(b, 0.9, 0.52), P(b, 0.08, 0.52), P(a, 0.08, 0.52)], '#4b4f59', [0, 0], { shadow: false });
      k.quad('dark', [P(-0.22, 0.9, 0.52), P(0.22, 0.9, 0.52), P(0.22, 0.08, 0.52), P(-0.22, 0.08, 0.52)], '#07080a', [0, 0], { shadow: false });
      k.quad('lack', [P(1.35, 0.95, 0.5), P(1.35, 0.95, -0.4), P(1.35, 0.03, -0.4), P(1.35, 0.03, 0.5)], '#23252b'); k.quad('lack', [P(-1.35, 0.95, -0.4), P(-1.35, 0.95, 0.5), P(-1.35, 0.03, 0.5), P(-1.35, 0.03, -0.4)], '#23252b'); k.quad('lack', [P(-1.35, 1, -0.4), P(1.35, 1, -0.4), P(1.35, 1, 0.5), P(-1.35, 1, 0.5)], '#121317');
      v -= h * Math.cos(w); d -= h * Math.sin(w); }
  }
  // Mitte: gestuftes Podest mit Leuchtfront, oben das Pult
  for (const [i, [b, h0, h1, t]] of ([[8.4, 0, 2.6, 4.4], [6.6, 2.6, 4.6, 3.6], [4.6, 4.6, 6.1, 2.8]] as const).entries()) {
    k.box('lack', f, -b, b, h0, h1, -T, t - 3.2, '#1d1f26', 'b');
    const n = Math.round(b / 0.7); for (let j = 0; j < n; j++) { const s = -b + 0.12 + (j * (2 * b - 0.12)) / n, w = (2 * b - 0.12) / n - 0.12; k.box('glow', f, s, s + w, h0 + 0.25, h1 - 0.25, t - 3.2, t - 3.17, scale(farben[Math.min(6, Math.floor(Math.abs(j - n / 2 + 0.5) * 1.1) + i)]!, 0.55 + 0.7 * Math.abs(Math.sin(j * 1.7 + i))), 'bu'); }
    k.box('galv', f, -b, b, h1 - 0.1, h1 + 0.02, t - 3.24, t - 3.08, ALU);
  }
  k.box('lack', f, -2.2, 2.2, 6.1, 7.1, -2.2, -1.3, SCHWARZ); for (const s of [-1.4, -0.5, 0.5, 1.4]) { k.box('dark', f, s - 0.36, s + 0.36, 7.1, 7.2, -2.1, -1.5, '#1c1e24'); k.box('glow', f, s - 0.28, s + 0.28, 7.2, 7.34, -2.05, -2.03, [0.35, 1.1, 1.6]); }
  k.lamp(f.p(0, 9, 1), '#ffe0b8', 160, 15);
}

/** Leute auf den Ebenen des Bühnenhauses und am Pult. Format wie MENGE_ORTE. */
export const hausLeute = (x: number, y: number, z: number, frei: number): number[][] => [
  ...[-1, 1].flatMap((e) => EBENEN.flatMap((h, n) => (n ? [2.2, 3, 7.4, 8.1, 12.6] : [2.4, 5.6, 6.3, 9.8, 12.4, 13.2]).map((a, i) => [x - e * (frei + a), y + h, z + (n ? 0.32 : 0.7 + 0.3 * (i % 2)), Math.PI + 0.7 * Math.sin(i * 4.7 + e), 1, 930 + (e > 0 ? 20 : 0) + n * 10 + Math.floor(i / 2)]))),
  [x - 0.6, y + 6.12, z + 2.75, Math.PI, 1, 990], [x + 0.7, y + 6.12, z + 2.8, Math.PI, 1, 990],
];

/** Wer auf der Bühne steht: Pult, Technik und ein paar, die tanzen. Format wie MENGE_ORTE. */
export const buehnenLeute = (x: number, y: number, z0: number): number[][] =>
  ([[-0.8, 5, 1.1], [0.9, 5.1, 1.1], [-15.6, 4.4, 0], [-10.4, 3.6, 0], [10, 3.5, 0], [16.8, 4.2, 0], [18, 4.6, 0], [-36.8, 4.4, 0], [-30, 3.4, 0], [30.6, 3.6, 0], [38, 4.4, 0]] as const).map(([a, d, h], i) => [x - a, y + h, z0 + d, Math.PI + 0.5 * Math.sin(i * 5.1), h ? 1 : 0, 900 + Math.floor(i / 2)]);
