/** src/look/gastro.ts: Ausstattung für Bars und Kioske. Alles steht auf einer Platte in Höhe y; a läuft längs der Front, d zeigt zum Gast. */
import { scale, type Frame, type Kit, type Tint } from './kit';

const STAHL = '#c6cacc', SCHWARZ = '#1b1c1f', WEISS = '#f1ece0', HOLZ = '#7a5232';
const GLAS = ['#3f6a34', '#6e2a1a', '#d9d2bd', '#2f6278', '#c99a2e', '#1f3a2a', '#a8431f'] as const;
const OHNE = { shadow: false } as const;

/** Siebträger: Gehäuse, Tassen auf dem Wärmer, zwei Brühgruppen, Dampfrohre, Tropfblech. 72 cm breit. */
export function siebtraeger(k: Kit, f: Frame, a: number, y: number, d: number, farbe: Tint): void {
  k.box('lack', f, a, a + 0.72, y + 0.05, y + 0.46, d - 0.44, d - 0.12, farbe); k.box('steel', f, a - 0.01, a + 0.73, y + 0.46, y + 0.49, d - 0.46, d - 0.05, STAHL);
  k.box('steel', f, a + 0.02, a + 0.7, y + 0.02, y + 0.07, d - 0.14, d + 0.1, STAHL); k.box('dark', f, a + 0.05, a + 0.67, y + 0.07, y + 0.075, d - 0.12, d + 0.08, SCHWARZ);
  k.box('steel', f, a, a + 0.72, y + 0.32, y + 0.45, d - 0.12, d - 0.02, STAHL); k.box('glow', f, a + 0.32, a + 0.4, y + 0.37, y + 0.4, d - 0.02, d - 0.016, [0.5, 1.6, 0.9]);
  for (const s of [0.2, 0.52]) {
    k.tube('steel', [f.p(a + s, y + 0.33, d - 0.04), f.p(a + s, y + 0.24, d - 0.04)], 0.045, 10, STAHL); k.tube('lack', [f.p(a + s, y + 0.25, d), f.p(a + s, y + 0.235, d + 0.17)], 0.017, 6, SCHWARZ);
    k.tube('paint', [f.p(a + s, y + 0.08, d - 0.04), f.p(a + s, y + 0.15, d - 0.04)], [0.028, 0.038], 9, WEISS, OHNE);
  }
  for (const s of [0.06, 0.66]) k.tube('steel', [f.p(a + s, y + 0.36, d), f.p(a + s, y + 0.3, d + 0.07), f.p(a + s, y + 0.12, d + 0.08)], 0.009, 5, STAHL, OHNE);
  for (let i = 0; i < 6; i++) k.tube('paint', [f.p(a + 0.08 + i * 0.112, y + 0.49, d - 0.2 - (i % 2) * 0.1), f.p(a + 0.08 + i * 0.112, y + 0.55, d - 0.2 - (i % 2) * 0.1)], [0.028, 0.038], 8, WEISS, OHNE);
}

/** Mühle mit Bohnentrichter. */
export function muehle(k: Kit, f: Frame, a: number, y: number, d: number, farbe: Tint = SCHWARZ): void {
  k.box('lack', f, a - 0.08, a + 0.08, y, y + 0.32, d - 0.2, d - 0.02, farbe); k.box('lack', f, a - 0.05, a + 0.05, y + 0.2, y + 0.28, d - 0.02, d + 0.06, farbe);
  k.tube('paint', [f.p(a, y + 0.32, d - 0.11), f.p(a, y + 0.46, d - 0.11)], [0.045, 0.085], 10, '#3a2214', OHNE); k.tube('steel', [f.p(a, y + 0.46, d - 0.11), f.p(a, y + 0.48, d - 0.11)], 0.088, 10, '#8b8f92', OHNE);
}

/** Zapfsäule mit drei Hähnen über einem Tropfblech. */
export function zapfsaeule(k: Kit, f: Frame, a: number, y: number, d: number): void {
  k.box('steel', f, a - 0.3, a + 0.3, y, y + 0.03, d - 0.1, d + 0.16, '#9ea3a6');
  for (const s of [-0.2, 0.2]) k.tube('messing', [f.p(a + s, y, d - 0.04), f.p(a + s, y + 0.38, d - 0.04)], 0.032, 10, '#e2c27a');
  k.tube('messing', [f.p(a - 0.3, y + 0.4, d - 0.04), f.p(a + 0.3, y + 0.4, d - 0.04)], 0.05, 10, '#e2c27a');
  for (const [s, c] of [[-0.2, '#b23a2c'], [0, '#efe7d2'], [0.2, '#2f6b4c']] as const) { k.tube('steel', [f.p(a + s, y + 0.4, d), f.p(a + s, y + 0.38, d + 0.08), f.p(a + s, y + 0.3, d + 0.09)], 0.013, 6, STAHL, OHNE); k.tube('lack', [f.p(a + s, y + 0.44, d + 0.02), f.p(a + s, y + 0.6, d + 0.03)], [0.016, 0.026], 7, c, OHNE); }
}

/** Gläser in zwei Reihen, umgedreht auf einem Tuch. */
export function glaeser(k: Kit, f: Frame, a: number, y: number, d: number, n: number, tuch: Tint = '#e9e1cd'): void {
  k.box('cloth', f, a - 0.06, a + n * 0.05 + 0.04, y, y + 0.012, d - 0.12, d + 0.1, tuch);
  for (let i = 0; i < n; i++) { const p = [a + i * 0.05, d + (i % 2 ? 0.045 : -0.05)] as const; k.tube('glass', [f.p(p[0], y + 0.012, p[1]), f.p(p[0], y + 0.12, p[1])], [0.036, 0.029], 8, '#dfe9ea', OHNE); }
}

/** Bildschirmkasse, vom Gast aus von hinten. */
export function kasse(k: Kit, f: Frame, a: number, y: number, d: number): void {
  k.box('lack', f, a - 0.13, a + 0.13, y, y + 0.06, d - 0.16, d + 0.1, SCHWARZ); k.tube('steel', [f.p(a, y + 0.05, d - 0.03), f.p(a, y + 0.16, d - 0.02)], 0.016, 6, '#83888c');
  k.box('lack', f, a - 0.17, a + 0.17, y + 0.14, y + 0.36, d - 0.03, d, '#2a2c30'); k.box('glow', f, a - 0.06, a + 0.06, y + 0.21, y + 0.25, d, d + 0.004, [0.35, 0.9, 1.1]);
}

/** Flaschen in unregelmäßigen Gruppen von drei bis sieben, jede Gruppe eine Sorte, dazwischen Gläserstapel, Krüge und Lücken. */
export function flaschenbord(k: Kit, f: Frame, a0: number, a1: number, y: number, d: number, r: () => number): void {
  for (let a = a0; a < a1 - 0.1;) {
    const w = r(), c = GLAS[Math.floor(r() * GLAS.length)]!, n = 3 + Math.floor(r() * 5), h = 0.2 + 0.1 * r(), dick = 0.034 + 0.014 * r();
    if (w < 0.62) for (let i = 0; i < n && a < a1 - 0.08; i++) {
      const q = d + (r() - 0.5) * 0.07, hell = 0.8 + 0.4 * r();
      k.tube('paint', [f.p(a, y, q), f.p(a, y + h * 0.62, q), f.p(a, y + h * 0.78, q), f.p(a, y + h * 1.05, q)], [dick, dick, dick * 0.36, dick * 0.34], 7, scale(c, hell), OHNE);
      k.tube('paint', [f.p(a, y + h * 0.18, q), f.p(a, y + h * 0.5, q)], dick * 1.04, 7, i % 2 ? '#e8dcc0' : '#d9c79a', { shadow: false, cap: false });
      a += dick * 2 + 0.012 + 0.012 * r();
    }
    else if (w < 0.8) { for (let i = 0; i < 3; i++) for (let h2 = 0; h2 < 1 + Math.floor(r() * 3); h2++) k.tube('glass', [f.p(a + i * 0.085, y + h2 * 0.075, d), f.p(a + i * 0.085, y + 0.07 + h2 * 0.075, d)], [0.03, 0.036], 8, '#dfe9ea', OHNE); a += 0.28; }
    else if (w < 0.9) { k.tube('strich', [f.p(a + 0.07, y, d), f.p(a + 0.07, y + 0.1, d), f.p(a + 0.07, y + 0.2, d)], [0.055, 0.075, 0.05], 10, r() < 0.5 ? '#c96f4a' : '#e9e1cd', OHNE); a += 0.19; }
    else { k.box('teak', f, a, a + 0.2, y, y + 0.17, d - 0.07, d + 0.07, '#8a6238'); a += 0.24; }
    a += 0.03 + 0.12 * r();
  }
}

/** Getränkekühlschrank mit beleuchteten Fächern, Glastür und Griff. w × h, 28 cm tief. */
export function kuehlschrank(k: Kit, f: Frame, a: number, y: number, d: number, w: number, h: number, farbe: Tint): void {
  k.box('lack', f, a, a + w, y, y + h, d - 0.28, d - 0.24, farbe); k.box('lack', f, a, a + w, y + h - 0.2, y + h, d - 0.28, d, farbe); k.box('lack', f, a, a + w, y, y + 0.08, d - 0.28, d, farbe);
  for (const s of [0, w - 0.04]) k.box('lack', f, a + s, a + s + 0.04, y, y + h, d - 0.28, d, farbe);
  k.box('glow', f, a + 0.04, a + w - 0.04, y + 0.08, y + h - 0.2, d - 0.24, d - 0.235, k.nacht ? [0.3, 0.36, 0.4] : [0.55, 0.62, 0.66]);
  const n = Math.max(2, Math.round((h - 0.3) / 0.3)), je = (h - 0.3) / n;
  for (let i = 0; i < n; i++) {
    const v = y + 0.09 + i * je; k.box('steel', f, a + 0.04, a + w - 0.04, v, v + 0.012, d - 0.23, d - 0.03, '#b9bec1');
    for (let s = a + 0.09, m = i * 3; s < a + w - 0.06; s += 0.078, m++) k.tube('paint', [f.p(s, v + 0.012, d - 0.1), f.p(s, v + je * 0.56, d - 0.1), f.p(s, v + je * 0.78, d - 0.1)], [0.03, 0.03, 0.011], 7, (['#c8372c', '#e9a21f', '#2f8f5a', '#3a7fb0', '#efe8d8'] as const)[Math.floor(m / 4) % 5]!, OHNE);
  }
  k.box('steel', f, a + w - 0.075, a + w - 0.055, y + h * 0.3, y + h * 0.62, d, d + 0.03, STAHL); k.box('paint', f, a + 0.08, a + w - 0.08, y + h - 0.16, y + h - 0.05, d, d + 0.004, WEISS);
}

/** Korb oder Kiste mit Früchten. */
export function obst(k: Kit, f: Frame, a: number, y: number, d: number, farben: readonly Tint[]): void {
  k.tube('teak', [f.p(a, y, d), f.p(a, y + 0.1, d)], [0.13, 0.19], 14, HOLZ);
  for (let i = 0; i < 9; i++) { const w = i * 2.4, r = i < 6 ? 0.11 : 0.045, p = f.p(a + Math.cos(w) * r, y + (i < 6 ? 0.1 : 0.16), d + Math.sin(w) * r); k.tube('paint', [[p[0], p[1] - 0.045, p[2]], [p[0], p[1], p[2]], [p[0], p[1] + 0.045, p[2]]], [0.02, 0.055, 0.02], 8, farben[i % farben.length]!, OHNE); }
}

/** Wer hinter welcher Theke steht: [x, y, z, Blick, auf Dekor, Gruppe], Format wie MENGE_ORTE. */
export const PERSONAL: Readonly<Record<string, readonly (readonly number[])[]>> = {
  galleria: [[90.6, 0, 100.5, Math.PI, 1, 2100], [93.6, 0, 100.55, Math.PI + 0.3, 1, 2100], [-0.5, 0, 77.4, Math.PI / 2, 1, 2101],
    // Gäste: zwei vor der Theke, die anderen an den Tischen der drei Cafés
    [2.3, 0, 76.7, -1.5, 0, 2102], [2.1, 0, 78.2, -1.9, 0, 2102], [3.2, 0.18, 67.9, 1.1, 0, 2103], [4.8, 0.18, 68.6, -1.2, 0, 2103], [3.2, 0.18, 70.2, 2, 0, 2103], [4.8, 0.18, 82.6, -0.9, 0, 2104], [3.2, 0.18, 83.3, 1.3, 0, 2104], [4.7, 0.18, 85.7, -2, 0, 2104], [124.8, 0.18, 68.7, -1.3, 0, 2105], [123.2, 0.18, 70.3, 1.6, 0, 2105]],
};
