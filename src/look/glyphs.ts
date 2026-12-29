/**
 * src/look/glyphs.ts: eigenes Einlinien-Alphabet (Kasten 60 x 100, y nach unten). Alle Schilder, Wandschriften
 * und Graffiti werden damit gezeichnet, es ist keine fremde Schrift im Spiel. Stil entsteht durch Strichstärke,
 * Kappen, Neigung, Breite und mehrfaches Übermalen.
 */

const O = 'M30 0 C8 0 0 22 0 50 C0 78 8 100 30 100 C52 100 60 78 60 50 C60 22 52 0 30 0 Z';
const P = 'M0 100 V0 H32 C50 0 58 12 58 28 C58 44 50 56 32 56 H0';

/** Zeichen -> [Pfad, Breite]. */
const G: Readonly<Record<string, readonly [string, number]>> = {
  A: ['M0 100 L30 0 L60 100 M12 64 H48', 60], B: ['M0 48 V0 H30 C46 0 54 10 54 24 C54 38 46 48 30 48 H0 V100 H32 C50 100 58 90 58 74 C58 58 50 48 30 48', 58],
  C: ['M58 22 C54 6 42 0 30 0 C8 0 0 22 0 50 C0 78 8 100 30 100 C42 100 54 94 58 78', 58], D: ['M0 0 V100 H24 C50 100 60 80 60 50 C60 20 50 0 24 0 Z', 60],
  E: ['M54 0 H0 V100 H54 M0 48 H44', 54], F: ['M54 0 H0 V100 M0 48 H44', 52], G: ['M58 22 C54 6 42 0 30 0 C8 0 0 22 0 50 C0 78 8 100 30 100 C50 100 60 86 60 56 H34', 60],
  H: ['M0 0 V100 M58 0 V100 M0 48 H58', 58], I: ['M4 0 V100', 8], J: ['M42 0 V70 C42 92 34 100 21 100 C8 100 0 92 0 76', 42], K: ['M0 0 V100 M54 0 L2 56 M20 38 L58 100', 58],
  L: ['M0 0 V100 H50', 50], M: ['M0 100 V0 L35 62 L70 0 V100', 70], N: ['M0 100 V0 L58 100 V0', 58], O: [O, 60], P: [P, 58], Q: [`${O} M36 72 L62 104`, 62], R: [`${P} M28 56 L58 100`, 58],
  S: ['M56 18 C50 5 40 0 30 0 C12 0 2 10 2 26 C2 40 10 46 30 50 C50 54 58 62 58 76 C58 92 46 100 30 100 C16 100 6 94 0 80', 58], T: ['M0 0 H58 M29 0 V100', 58],
  U: ['M0 0 V66 C0 90 10 100 30 100 C50 100 60 90 60 66 V0', 60], V: ['M0 0 L30 100 L60 0', 60], W: ['M0 0 L20 100 L42 24 L64 100 L84 0', 84], X: ['M0 0 L58 100 M58 0 L0 100', 58],
  Y: ['M0 0 L30 52 L60 0 M30 52 V100', 60], Z: ['M0 0 H56 L0 100 H56', 56],
  0: [O, 60], 1: ['M0 20 L22 0 V100', 24], 2: ['M2 24 C4 6 18 0 30 0 C48 0 57 10 57 26 C57 46 30 66 0 100 H58', 58],
  3: ['M2 14 C10 2 20 0 28 0 C46 0 54 10 54 24 C54 40 44 47 26 47 C46 47 58 56 58 73 C58 90 46 100 28 100 C14 100 4 94 0 82', 58], 4: ['M44 100 V0 L0 68 H60', 60],
  5: ['M52 0 H8 L4 44 C12 38 20 36 30 36 C48 36 58 48 58 67 C58 88 46 100 28 100 C14 100 4 94 0 84', 58], 6: ['M50 8 C20 10 0 36 0 68 C0 90 12 100 30 100 C48 100 58 88 58 70 C58 52 48 42 30 42 C14 42 2 52 0 66', 58],
  7: ['M0 0 H56 L20 100', 56], 8: ['M30 47 C12 47 4 36 4 23 C4 8 14 0 30 0 C46 0 56 8 56 23 C56 36 48 47 30 47 C10 47 0 58 0 73 C0 90 12 100 30 100 C48 100 60 90 60 73 C60 58 50 47 30 47 Z', 60],
  9: ['M8 92 C38 90 58 64 58 32 C58 10 46 0 28 0 C10 0 0 12 0 30 C0 48 10 58 28 58 C44 58 56 48 58 34', 58],
  '.': ['M4 98 V100', 8], '-': ['M4 52 H34', 38], '!': ['M4 0 V68 M4 96 V100', 8], '$': ['M52 24 C46 12 38 10 28 10 C12 10 4 18 4 30 C4 42 12 46 28 50 C46 54 54 60 54 72 C54 86 44 92 28 92 C16 92 6 88 0 76 M28 0 V100', 54],
  ':': ['M4 34 V38 M4 80 V84', 8], '/': ['M0 100 L40 0', 40], '¿': ['M30 0 V4 M30 34 V50 C30 62 6 62 6 82 C6 94 16 100 28 100 C42 100 50 92 52 82', 54], '?': ['M2 18 C6 6 16 0 26 0 C42 0 50 8 50 22 C50 40 26 40 26 62 V68 M26 96 V100', 50],
  '&': ['M60 100 L12 34 C4 22 10 0 28 0 C46 0 48 22 34 32 C16 44 0 54 0 74 C0 92 12 100 26 100 C44 100 54 84 56 60', 60], '\'': ['M4 0 V18', 8], '+': ['M22 28 V76 M0 52 H44', 44],
};

export interface TextStyle {
  /** Buchstabenhöhe in Pixeln. */
  readonly size: number;
  /** Strichstärke als Anteil der Höhe. */
  readonly weight: number;
  readonly fill: string;
  /** Kontur unter dem Strich: Farbe und zusätzliche Breite (Anteil der Höhe). */
  readonly outline?: readonly [string, number];
  readonly slant?: number;
  /** Breitenfaktor (1 = normal, 0.7 = schmal). */
  readonly stretch?: number;
  readonly spacing?: number;
  readonly round?: boolean;
  readonly shadow?: readonly [string, number, number];
  /** Wackeln je Buchstabe (0 bis 1), für handgemalte Schrift. */
  readonly wobble?: number;
  readonly align?: 'left' | 'center';
}

export function textWidth(text: string, s: TextStyle): number {
  const k = s.size / 100;
  const st = s.stretch ?? 1;
  const gap = ((s.spacing ?? 0.16) + s.weight) * s.size;
  let w = 0;
  for (const ch of text) w += ch === ' ' ? s.size * 0.34 * st : (G[ch]?.[1] ?? 40) * k * st + gap;
  return w - gap;
}

/** Zeichnet Text; (x, y) ist die Mitte (oder die linke Kante bei align left) auf halber Höhe. */
export function drawText(g: CanvasRenderingContext2D, text: string, x: number, y: number, s: TextStyle): void {
  const k = s.size / 100;
  const st = s.stretch ?? 1;
  const gap = ((s.spacing ?? 0.16) + s.weight) * s.size;
  const x0 = s.align === 'left' ? x : x - textWidth(text, s) / 2;
  const pass = (color: string, extra: number, dx: number, dy: number): void => {
    let cx = x0 + dx;
    let i = 0;
    g.strokeStyle = color;
    g.lineCap = s.round ? 'round' : 'butt';
    g.lineJoin = s.round ? 'round' : 'miter';
    g.miterLimit = 3;
    for (const ch of text) {
      i += 1;
      if (ch === ' ') {
        cx += s.size * 0.34 * st;
        continue;
      }
      const e = G[ch];
      if (!e) continue;
      const w = s.wobble ?? 0;
      const r = Math.sin(i * 12.9898 + text.length * 4.1) * w;
      const r2 = Math.sin(i * 78.233 + 1.7) * w;
      g.save();
      g.translate(cx, y + dy + r2 * s.size * 0.06);
      g.rotate(r * 0.09);
      g.transform(1, 0, -(s.slant ?? 0), 1, 0, 0);
      g.scale(1 + r2 * 0.05, 1 + r * 0.07);
      // Der Pfad wird skaliert, der Strich nicht: gleichmäßige Strichstärke auch bei schmaler Schrift.
      const p = new Path2D();
      p.addPath(new Path2D(e[0]), new DOMMatrix([k * st, 0, 0, k, 0, -s.size / 2]));
      g.lineWidth = (s.weight + extra * 2) * s.size;
      g.stroke(p);
      g.restore();
      cx += e[1] * k * st + gap;
    }
  };
  if (s.shadow) pass(s.shadow[0], s.outline?.[1] ?? 0, s.shadow[1] * s.size, s.shadow[2] * s.size);
  if (s.outline) pass(s.outline[0], s.outline[1], 0, 0);
  pass(s.fill, 0, 0, 0);
}
