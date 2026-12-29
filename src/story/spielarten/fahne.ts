import { kurve, weil, type Takt, type Ergebnis } from './baukasten';
import type { Lage } from './west';
import { ende } from './wege';
export const stufen = [30, 68, 103, 158, 195, 231, 275, 309];
export function rampe(i: number, s: number) {
  const x = stufen[i],
    seite = i % 2 ? 1 : -1;
  return { s: x, q: seite * kurve(7.5, 2.95, (s - x + 32) / 16), lift: i === 2 || i === 5 || i === 7 };
}
export function anstieg(l: Lage, t: Takt): Ergebnis {
  if (l.halt < stufen.length) {
    const a = rampe(l.halt, l.s);
    if (l.s >= a.s + 1) {
      const lift = a.lift && l.h > 1.1 && Math.abs(l.q + a.q) < 2.2 * t.fang;
      if (!lift && (!l.rampe || l.h < 1.12 || Math.abs(l.q - a.q) > 2.38 * t.fang)) return weil('Haube verpasst! Lenk mitten auf die grüne Motorhaube.');
      l.halt++;
      l.treffer = t.zeit;
      l.rampe = false;
      l.schub = lift ? 0 : 1.55;
    }
  }
  if (l.s >= ende.fahne) {
    if (l.h < 0.6 / t.fang || Math.abs(l.q) > 3.2 * t.fang) return weil('Fahne verpasst! Spring am letzten Pfeil ab.');
    return 'ziel';
  }
  return 'weiter';
}
