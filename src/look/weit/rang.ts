/** src/look/weit/rang.ts: Rang eines alten Opernhauses. Gebauchte Stuckfront mit Samtfeldern, Pilastern und Goldleisten, darunter Konsolen und eine Kassettendecke. */
import { Frame, type Kit, type P3, type Tint } from '../kit';

const CREME: Tint = '#d9cbb0', GOLD: Tint = '#e3b765', SAMT: Tint = '#7c1826';
/** Schnitt der Front von oben nach unten: Tiefe vor der Achse, Höhe unter dem Boden. */
const SCHNITT = [[0.5, -0.03], [0.8, -0.05], [0.86, -0.12], [0.84, -0.26], [0.68, -0.34], [0.64, -0.44], [0.78, -0.6], [0.88, -0.82], [0.87, -1.06], [0.74, -1.32], [0.56, -1.46], [0.6, -1.54], [0.58, -1.68], [0.4, -1.74]] as const;
/** Konsole: oben am Balken, vorn eingerollt, nach hinten auslaufend. */
const KONSOLE = [[0.42, -1.74], [0.46, -1.88], [0.36, -2.0], [0.14, -2.02], [-0.1, -2.08], [-0.4, -2.2], [-0.7, -2.16], [-0.84, -1.98], [-0.86, -1.74]] as const;

/**
 * Ein Rang von lang Metern um [x, y, z], y ist der Boden. n zeigt in den Saal, tief ist die Tiefe des Rangs hinter der Front.
 */
export function rang(k: Kit, x: number, y: number, z: number, n: P3, lang: number, tief: number, warm: Tint): void {
  const f = new Frame([x, y, z], n), N = Math.round(lang / 2.95), b = lang / N, h = lang / 2, dir = (a: number, v: number, d: number): P3 => [f.u[0] * a + n[0] * d, v, f.u[2] * a + n[2] * d];
  const nrm = SCHNITT.map((_, i) => { const a = SCHNITT[Math.max(0, i - 1)]!, c = SCHNITT[Math.min(SCHNITT.length - 1, i + 1)]!, dd = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dd, dy) || 1; return dir(0, dd / l, -dy / l); });
  const zug = (von: number, bis: number, s0: number, s1: number, aus: number, mat: 'stucco' | 'cloth', c: Tint): void => {
    for (let i = von; i < bis; i++) {
      const [d0, y0] = SCHNITT[i]!, [d1, y1] = SCHNITT[i + 1]!;
      k.poly(mat, [f.p(s0, y1, d1 + aus), f.p(s1, y1, d1 + aus), f.p(s1, y0, d0 + aus), f.p(s0, y0, d0 + aus)], [[s0, y1], [s1, y1], [s1, y0], [s0, y0]], c, { normals: [nrm[i + 1]!, nrm[i + 1]!, nrm[i]!, nrm[i]!] });
    }
  };
  const last = SCHNITT.length - 1;
  for (let i = 0; i < N; i++) {
    const s0 = -h + i * b, s1 = s0 + b, m = (s0 + s1) / 2, w = b / 2 - 0.42;
    zug(0, last, s0, s1, 0, 'stucco', CREME);
    // Samtfeld im Goldrahmen, in der Mitte eine Rosette mit Glühlampe
    zug(5, 9, m - w, m + w, 0.018, 'cloth', SAMT);
    for (const j of [5, 9]) k.tube('steel', [f.p(m - w - 0.02, SCHNITT[j]![1], SCHNITT[j]![0] + 0.02), f.p(m + w + 0.02, SCHNITT[j]![1], SCHNITT[j]![0] + 0.02)], 0.03, 5, GOLD, { shadow: false });
    for (const e of [-1, 1]) k.tube('steel', SCHNITT.slice(5, 10).map(([d, v]) => f.p(m + e * w, v, d + 0.02)), 0.03, 5, GOLD, { shadow: false, cap: false });
    k.tube('steel', [f.p(m, -0.86, 0.86), f.p(m, -0.86, 0.915), f.p(m, -0.86, 0.93)], [0.28, 0.25, 0.14], 14, GOLD, { shadow: false });
    k.tube('glow', [f.p(m, -0.86, 0.92), f.p(m, -0.86, 1.0), f.p(m, -0.86, 1.06)], [0.11, 0.13, 0.04], 9, '#ffdba8', { shadow: false });
    // Girlanden links und rechts der Rosette
    for (const e of [-1, 1]) k.tube('steel', Array.from({ length: 7 }, (_, j): P3 => { const t = j / 6; return f.p(m + e * (0.3 + (w - 0.36) * t), -0.7 - 0.24 * Math.sin(t * Math.PI), 0.88 + 0.02 * Math.sin(t * Math.PI)); }), [0.012, 0.024, 0.034, 0.04, 0.034, 0.024, 0.012], 5, GOLD, { shadow: false, cap: false });
    if (i % 2) k.lamp(f.p(m, -0.9, 1.9), warm, 11);
    // Decke unter dem Rang: helle Felder zwischen Unterzügen, Goldleiste, Lampe in jedem dritten Feld
    for (let j = 0; j < 4; j++) { const d0 = 0.42 - (j * tief) / 4, d1 = 0.42 - ((j + 1) * tief) / 4; k.quad('stucco', [f.p(s0, -1.73, d1), f.p(s1, -1.73, d1), f.p(s1, -1.73, d0), f.p(s0, -1.73, d0)], '#cdbd9f', [s0, d1]); }
    // Kassetten: vertiefter dunkler Spiegel im Goldrahmen, in jedem Feld zwischen den Unterzügen
    for (let j = 0; j < 5; j++) {
      const v = 0.1 - (j * (tief - 1)) / 5 - 0.24, r = v - (tief - 1) / 5 + 0.48, a0 = s0 + 0.32, a1 = s1 - 0.32, flach = (q0: number, q1: number, e0: number, e1: number, y0: number, mat: 'stucco' | 'steel', c: Tint): void => k.quad(mat, [f.p(q0, y0, e0), f.p(q1, y0, e0), f.p(q1, y0, e1), f.p(q0, y0, e1)], c, [q0, e0], { shadow: false });
      if (v - r < 0.4) continue;
      flach(a0, a1, r, v, -1.734, 'stucco', '#9a7f5c');
      for (const [q0, q1, e0, e1] of [[a0, a1, v - 0.06, v], [a0, a1, r, r + 0.06], [a0, a0 + 0.06, r, v], [a1 - 0.06, a1, r, v]] as const) flach(q0, q1, e0, e1, -1.74, 'steel', GOLD);
    }
    for (let j = 1; j < 5; j++) { const d = 0.1 - (j * (tief - 1)) / 5; k.box('stucco', f, s0, s1, -1.86, -1.72, d - 0.12, d + 0.12, CREME, 'tlr'); }
    if (i % 3 === 1) { const d = -tief * 0.42; k.tube('steel', [f.p(m, -1.73, d), f.p(m, -1.82, d)], [0.2, 0.14], 12, GOLD, { shadow: false }); k.tube('glow', [f.p(m, -1.82, d), f.p(m, -1.93, d), f.p(m, -1.98, d)], [0.13, 0.12, 0.02], 10, '#ffd9a4', { shadow: false }); k.lamp(f.p(m, -2.5, d), warm, 26, 11); }
  }
  // Goldleisten über die ganze Länge
  for (const [d, v, r] of [[0.87, -0.19, 0.035], [0.66, -0.4, 0.028], [0.61, -1.61, 0.04]] as const) for (let i = 0; i < N; i += 2) k.tube('steel', [f.p(-h + i * b, v, d), f.p(Math.min(h, -h + (i + 2) * b), v, d)], r, 5, GOLD, { shadow: false, cap: false });
  for (let i = 0; i <= N; i++) {
    const s = -h + i * b;
    // Pilaster vor der Bauchung, dahinter läuft der Unterzug in die Tiefe
    k.box('stucco', f, s - 0.17, s + 0.17, -1.5, -0.34, 0.6, 0.93, '#e2d6bd', 'b');
    k.box('steel', f, s - 0.21, s + 0.21, -0.42, -0.32, 0.6, 0.97, GOLD, 'b'); k.box('steel', f, s - 0.21, s + 0.21, -1.5, -1.42, 0.55, 0.97, GOLD, 'b');
    k.box('stucco', f, s - 0.15, s + 0.15, -1.92, -1.72, -tief + 1, -0.8, CREME, 'tb');
    const K = KONSOLE, seite = (e: number): void => { const q = K.map(([d, v]): P3 => f.p(s + e * 0.13, v, d)), u = K.map(([d, v]) => [d, v] as const); k.poly('stucco', e < 0 ? q : [...q].reverse(), e < 0 ? u : [...u].reverse(), CREME, { normal: dir(e, 0, 0) }); };
    seite(-1); seite(1);
    for (let j = 0; j + 1 < K.length; j++) { const [d0, v0] = K[j]!, [d1, v1] = K[j + 1]!; k.quad(j < 3 ? 'steel' : 'stucco', [f.p(s - 0.13, v1, d1), f.p(s + 0.13, v1, d1), f.p(s + 0.13, v0, d0), f.p(s - 0.13, v0, d0)], j < 3 ? GOLD : CREME, [0, 0], { shadow: j > 2 }); }
  }
  // Stirnseiten schließen
  for (const e of [-1, 1]) {
    k.box('stucco', f, e * h - 0.12, e * h + 0.12, -1.74, -0.04, -tief + 0.6, 0.6, CREME, '');
    // Außen gegliedert wie die Brüstung: Goldleisten, Pilaster, Samtfelder
    const L = (a: number, b: number): readonly [number, number] => (e > 0 ? [h + a, h + b] : [-h - b, -h - a]), m = Math.max(2, Math.round(tief / 2.9)), q = tief / m;
    for (const v of [-0.3, -1.66]) k.box('steel', f, ...L(0.1, 0.2), v - 0.04, v + 0.04, -tief + 0.6, 0.6, GOLD, 'b');
    for (let i = 0; i <= m; i++) { const d = Math.min(0.42, Math.max(-tief + 0.78, 0.6 - i * q)); k.box('stucco', f, ...L(0.1, 0.19), -1.62, -0.34, d - 0.17, d + 0.17, '#e2d6bd', 'b'); }
    for (let i = 0; i < m; i++) { const d0 = 0.6 - (i + 1) * q + 0.42, d1 = 0.6 - i * q - 0.42; k.box('steel', f, ...L(0.1, 0.15), -1.5, -0.46, d0, d1, GOLD, 'b'); k.box('cloth', f, ...L(0.1, 0.165), -1.44, -0.52, d0 + 0.06, d1 - 0.06, SAMT, 'b'); }
  }
}
