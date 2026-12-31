/** Leuchtschriften aus Neonröhren: Linienbuchstaben im Kasten 1 x 1,5, als Dachreklame auf einem Stahlgerüst oder senkrecht am Haus. */
import { Frame, type Kit, type Tint } from '../kit';

type Zug = readonly (readonly [number, number])[];
const Z: Readonly<Record<string, readonly Zug[]>> = {
  A: [[[0, 0], [0.5, 1.5], [1, 0]], [[0.2, 0.55], [0.8, 0.55]]],
  B: [[[0, 0], [0, 1.5], [0.7, 1.5], [0.9, 1.15], [0.7, 0.8], [0, 0.8]], [[0.7, 0.8], [1, 0.4], [0.75, 0], [0, 0]]],
  C: [[[1, 1.3], [0.75, 1.5], [0.25, 1.5], [0, 1.15], [0, 0.35], [0.25, 0], [0.75, 0], [1, 0.2]]],
  D: [[[0, 0], [0, 1.5], [0.6, 1.5], [1, 1.05], [1, 0.45], [0.6, 0], [0, 0]]],
  E: [[[1, 1.5], [0, 1.5], [0, 0], [1, 0]], [[0, 0.78], [0.8, 0.78]]],
  H: [[[0, 0], [0, 1.5]], [[1, 0], [1, 1.5]], [[0, 0.75], [1, 0.75]]],
  I: [[[0.5, 0], [0.5, 1.5]]],
  L: [[[0, 1.5], [0, 0], [0.95, 0]]],
  N: [[[0, 0], [0, 1.5], [1, 0], [1, 1.5]]],
  O: [[[0.25, 0], [0, 0.35], [0, 1.15], [0.25, 1.5], [0.75, 1.5], [1, 1.15], [1, 0.35], [0.75, 0], [0.25, 0]]],
  R: [[[0, 0], [0, 1.5], [0.75, 1.5], [0.95, 1.12], [0.75, 0.75], [0, 0.75]], [[0.5, 0.75], [1, 0]]],
  S: [[[1, 1.3], [0.75, 1.5], [0.25, 1.5], [0, 1.15], [0.25, 0.8], [0.75, 0.7], [1, 0.35], [0.75, 0], [0.25, 0], [0, 0.2]]],
  T: [[[0, 1.5], [1, 1.5]], [[0.5, 1.5], [0.5, 0]]],
  U: [[[0, 1.5], [0, 0.35], [0.25, 0], [0.75, 0], [1, 0.35], [1, 1.5]]],
  W: [[[0, 1.5], [0.25, 0], [0.5, 0.9], [0.75, 0], [1, 1.5]]],
};

function buchstabe(k: Kit, f: Frame, a: number, y: number, d: number, h: number, c: string, tint: Tint): void {
  const m = h / 1.5;
  for (const z of Z[c] ?? []) k.tube('glow', z.map(([u, v]) => f.p(a + u * m, y + v * m, d)), h * 0.05, 5, tint, { shadow: false });
}

/** Dachreklame: a = Mitte, y = Dachkante, d = Abstand der Buchstaben nach vorn. */
export function dachschrift(k: Kit, f: Frame, a: number, y: number, d: number, h: number, wort: string, tint: Tint): void {
  const s = (h / 1.5) * 1.36, w = wort.length * s, a0 = a - w / 2 + s * 0.13, u = y + 1.5;
  for (const [i, c] of [...wort].entries()) buchstabe(k, f, a0 + i * s, u, d, h, c, tint);
  for (const v of [0.12, h * 0.5, h - 0.12]) k.tube('guss', [f.p(a - w / 2 - 0.3, u + v, d - 0.22), f.p(a + w / 2 + 0.3, u + v, d - 0.22)], 0.055, 4, '#2c2f35', { shadow: false });
  for (let i = 0; i <= wort.length; i++) {
    const b = a - w / 2 + i * s;
    k.tube('guss', [f.p(b, y - 0.1, d - 0.26), f.p(b, u + h + 0.1, d - 0.26)], 0.06, 4, '#2c2f35', { shadow: false });
    k.tube('guss', [f.p(b, y - 0.1, d - 2.4), f.p(b, u + h * 0.7, d - 0.3)], 0.05, 4, '#2c2f35', { shadow: false });
  }
}

/** Senkrechtes Schild flach an der Fassade: dunkler Kasten, Röhrenrahmen, Buchstaben untereinander. y = Unterkante. */
export function hausschrift(k: Kit, f: Frame, a: number, y: number, d: number, h: number, wort: string, tint: Tint, rand: Tint): void {
  const s = h * 1.28, H = wort.length * s + h * 0.35, b = h * 0.56;
  k.box('guss', f, a - b, a + b, y, y + H, d - 0.35, d, '#15181f', 'b');
  for (const [i, c] of [...wort].entries()) buchstabe(k, f, a - h / 3, y + H - (i + 1) * s, d + 0.1, h, c, tint);
  const r = b - 0.1;
  k.tube('glow', [f.p(a - r, y + 0.1, d + 0.06), f.p(a + r, y + 0.1, d + 0.06), f.p(a + r, y + H - 0.1, d + 0.06), f.p(a - r, y + H - 0.1, d + 0.06), f.p(a - r, y + 0.1, d + 0.06)], 0.07, 4, rand, { shadow: false });
}
