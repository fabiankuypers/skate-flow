/** src/look/weit/meru.ts: Balinesische Tempeltürme mit gestapelten Palmfaserdächern und ein gespaltenes Tor. Nur Bild, steht im Wald außerhalb der Karte. */
import { scale, type Kit, type P3, type Tint } from '../kit';

const FASER: Tint = '#5b4c3e', ZIEGEL: Tint = '#a3563c', STEIN: Tint = '#9b968a', GOLD: Tint = '#d8a94a';

/** Ein Dach: steile Flächen aus dunkler Palmfaser, dicke Traufkante, dunkle Unterseite. h ist die halbe Breite unten, o die halbe Breite oben. */
function stufendach(k: Kit, x: number, y: number, z: number, h: number, o: number, hoch: number): void {
  const ring = (r: number, v: number): P3[] => [[x - r, v, z + r], [x + r, v, z + r], [x + r, v, z - r], [x - r, v, z - r]];
  const K = ring(h, y), D = ring(h * 0.985, y + 0.34), T = ring(o, y + 0.34 + hoch), l = Math.hypot(h - o, hoch);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    k.poly('thatch', [D[i]!, D[j]!, T[j]!, T[i]!], [[0, 0], [h * 2, 0], [h + o, l], [h - o, l]], FASER);
    k.poly('thatch', [K[i]!, K[j]!, D[j]!, D[i]!], [[0, 0], [h * 2, 0], [h * 2, 0.34], [0, 0.34]], scale(FASER, 1.25));
  }
  k.poly('teak', [K[3]!, K[2]!, K[1]!, K[0]!], [[0, 0], [h * 2, 0], [h * 2, h * 2], [0, h * 2]], '#3a2c1f');
}

/** Tempelturm mit n Dächern auf einem gestuften Ziegelsockel. b ist die halbe Breite des untersten Dachs. */
export function meru(k: Kit, x: number, y: number, z: number, n: number, b: number): void {
  let v = y;
  // Sockel: Ziegel, dazwischen vorstehende Bänder aus hellem Tuffstein
  for (const [q, h, f, m] of [[0.98, 0.7, STEIN, 'lavaStone'], [0.84, 1.5, ZIEGEL, 'ziegel'], [0.92, 0.26, STEIN, 'lavaStone'], [0.72, 1.1, ZIEGEL, 'ziegel'], [0.8, 0.22, STEIN, 'lavaStone']] as const) { k.block(m, x, v, z, b * q * 2, h, b * q * 2, f, 0, 'u'); v += h; }
  for (let i = 0; i < n; i++) {
    const t = i / n, h = b * (1 - t * 0.72), w = h * (i ? 0.46 : 0.58), g = i ? 0.55 + 0.25 * (1 - t) : 2.3, s = h * (i === n - 1 ? 0.62 : 0.4) + 0.3;
    // Schrein: dunkles Holz, an der Vorderseite goldene Türen, Pfosten an den Ecken
    k.block('teak', x, v, z, w * 2, g + 0.1, w * 2, i ? '#6b4128' : '#7c4a2c', 0, 'bu');
    if (!i) for (const e of [-1, 1]) for (const d of [-1, 1]) { k.block('teak', x + e * h * 0.86, v, z + d * h * 0.86, 0.22, g, 0.22, '#8f5a34', 0, 'bu'); k.block('lack', x + e * w * 0.42, v + 0.2, z + d * (w + 0.03), w * 0.7, 1.7, 0.08, GOLD, 0, 'bu'); }
    else k.block('lack', x, v + 0.12, z, w * 2.06, 0.16, w * 2.06, GOLD, 0, 'bu');
    // Öllampen im Schrein und unter jeder dritten Traufe
    if (i % 3 === 0 && i < n - 1) { k.halo([x, v + g * 0.6, z + (w + 0.4)], h * 0.8, '#ffb052', i ? 0.45 : 0.8); k.halo([x, v + g * 0.6, z - (w + 0.4)], h * 0.8, '#ffb052', i ? 0.45 : 0.8); for (const e of [-1, 1]) k.block('glow', x, v + g * 0.35, z + e * (w + 0.09), w * 0.5, g * 0.4, 0.04, scale('#ff9a3c', k.nacht ? 2.2 : 0.8), 0, 'bu'); }
    if (!i) for (const e of [-1, 1]) k.lamp([x + e * b, v + 1, z + e * b * 1.2], '#ffac58', 90, 14);
    v += g;
    stufendach(k, x, v, z, h, i === n - 1 ? 0.12 : w * 0.72, s);
    v += s + 0.34;
  }
  k.tube('lack', [[x, v - 0.2, z], [x, v + 0.25, z], [x, v + 0.5, z], [x, v + 1.5, z]], [0.22, 0.34, 0.16, 0.02], 7, GOLD);
}

/**
 * Gespaltenes Tor: zwei gestufte Hälften mit glatten Innenflächen, dazwischen freier Durchgang. Blick entlang z.
 * Jede Stufe hat Fuß, Ziegelfeld mit Steinspiegel und auskragendes Gesims, nach oben schmaler und flacher.
 */
export function candi(k: Kit, x: number, y: number, z: number, g: number): void {
  const BASALT: Tint = '#6b645a', BACK: Tint = '#7d5342', MOOS: Tint = '#4f5a3c';
  for (const e of [-1, 1]) {
    const innen = x + e * 1.1 * g, B = (mat: 'lavaStone' | 'ziegel', v: number, h: number, w: number, d: number, c: Tint): void => k.block(mat, innen + (e * w) / 2, v, z, w, h, d, c, 0, 'u');
    let v = y;
    B('lavaStone', v, 0.55 * g, 4.2 * g, 3.1 * g, MOOS); v += 0.55 * g;
    for (let i = 0; i < 7; i++) {
      const q = i / 7, w = (3.7 - 3.1 * q ** 0.86) * g, d = (2.7 - 1.7 * q) * g, h = (i === 0 ? 2.3 : 1.25 - 0.45 * q) * g;
      B('lavaStone', v, 0.16 * g, w + 0.22 * g, d + 0.22 * g, BASALT);
      B('ziegel', v + 0.16 * g, h, w, d, BACK);
      // Steinspiegel auf beiden Schauseiten, an der Außenkante ein Eckpfeiler
      for (const s of [-1, 1]) k.block('lavaStone', innen + e * w * 0.48, v + (0.16 + 0.18) * g, z + s * (d / 2 + 0.03 * g), w * 0.46, h - 0.36 * g, 0.12 * g, scale(BASALT, 1.25), 0, 'ub');
      B('lavaStone', v + 0.16 * g + h, 0.11 * g, w + 0.18 * g, d + 0.18 * g, BASALT); B('lavaStone', v + 0.27 * g + h, 0.13 * g, w + 0.42 * g, d + 0.42 * g, scale(BASALT, 1.15));
      v += 0.4 * g + h;
      // Hochgezogene Ohren an der Außenkante des Gesimses
      const o = innen + e * (w + 0.2 * g), a = 0.62 * g * (1 - q * 0.5);
      for (const s of [-1, 1]) k.block('lavaStone', o - e * 0.12 * g, v, z + s * d * 0.44, 0.24 * g, a, 0.3 * g, scale(BASALT, 1.1), 0, 'u');
    }
    k.tube('lavaStone', [[innen + e * 0.3 * g, v, z], [innen + e * 0.3 * g, v + 0.5 * g, z], [innen + e * 0.26 * g, v + 1.3 * g, z]], [0.28 * g, 0.2 * g, 0.03 * g], 6, BASALT);
    // Wächterfiguren mit kariertem Tuch vor dem Tor
    for (const s of [-1, 1]) { const a = innen + e * 1.5 * g, c = z + s * 2.3 * g; k.block('lavaStone', a, y, c, 1.1 * g, 0.7 * g, 1.1 * g, BASALT, 0, 'u'); k.tube('lavaStone', [[a, y + 0.7 * g, c], [a, y + 1.2 * g, c], [a, y + 1.7 * g, c], [a, y + 1.95 * g, c], [a, y + 2.35 * g, c]], [0.42 * g, 0.38 * g, 0.4 * g, 0.24 * g, 0.12 * g], 8, scale(BASALT, 1.2)); k.tube('cloth', [[a, y + 0.75 * g, c], [a, y + 1.25 * g, c]], [0.46 * g, 0.42 * g], 8, '#d9d4c6', { cap: false }); }
  }
}
