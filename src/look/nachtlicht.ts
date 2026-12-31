/**
 * src/look/nachtlicht.ts: Lichtinseln für die Nachtfassung jeder Karte. Der Mond allein ließ den Vordergrund schwarz. Wie in einer
 * Stadt stehen über allen Ebenen warme Natriumlichter, dazwischen ein paar kühle, jedes anders stark: helle und dunkle Stellen wechseln.
 * Alles geht in das einmal gebackene Lichtfeld (volume.ts), im Spiel kostet es nichts.
 */
import { TUNING } from '../core/tuning';
import type { Boden } from './kontakt';
import type { Kit } from './kit';
import type { LookTheme } from './theme';

const WARM: readonly (readonly [number, number, number])[] = [[1, 0.64, 0.34], [1, 0.7, 0.42], [1, 0.58, 0.28]];
const KUEHL = [0.62, 0.78, 1] as const;

/** Fester Zufallswert je Rasterfeld, damit dieselbe Karte immer gleich aussieht. */
const wurf = (i: number, j: number, k: number): number => {
  const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Wie weit der Boden der Ebene y in jede Richtung mindestens reicht: So weit hält er das Licht nach unten ab. */
function reicht(boden: Boden, x: number, y: number, z: number): number {
  for (let r = 1.5; r < 14; r += 1.5) for (let i = 0; i < 8; i++) if (!boden.lagen(x + r * Math.cos(i * 0.7854), z + r * Math.sin(i * 0.7854)).some((h) => Math.abs(h - y) < 0.6)) return r - 1.5;
  return 14;
}

export function nachtlicht(boden: Boden, breite: number, tiefe: number, kraft: number, zonen: NonNullable<LookTheme['nachtzonen']> = [], x0 = 0, z0 = 0): Kit['lamps'] {
  const A = TUNING.NACHT_LAMPEN_ABSTAND_M, H = TUNING.NACHT_LAMPEN_HOEHE_M, aus: Kit['lamps'][number][] = [];
  if (kraft <= 0) return aus;
  for (let i = Math.floor(x0 / A); i * A < breite; i++) for (let j = Math.floor(z0 / A); j * A < tiefe; j++) {
    const x = (i + 0.5 + (wurf(i, j, 1) - 0.5) * 0.6) * A, z = (j + 0.5 + (wurf(i, j, 2) - 0.5) * 0.6) * A, lagen = boden.lagen(x, z);
    lagen.forEach((y, n) => {
      // Unter niedrigen Decken und Vordächern hängt nichts
      if ((lagen[n + 1] ?? Infinity) - y < H + 0.6) return;
      const stark = kraft * (zonen.find((q) => x > q[0] && z > q[1] && x < q[2] && z < q[3])?.[4] ?? 1) * (0.18 + 1.6 * wurf(i, j, 3 + n) ** 1.6), c = wurf(i, j, 9 + n) < 0.2 ? KUEHL : WARM[Math.floor(wurf(i, j, 5 + n) * 3)]!;
      aus.push({ at: [x, y + H, z], color: [c[0] * stark, c[1] * stark, c[2] * stark], weit: 13, dach: n ? reicht(boden, x, y, z) : 0 });
    });
  }
  return aus;
}
