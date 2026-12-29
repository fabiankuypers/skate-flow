import { TUNING as T } from '../../core/tuning';
import type { Lage } from './west';
import { weil, type Takt, type Ergebnis } from './baukasten';
// Die Wagen pendeln durch die Haltebuchten. Der Arm des Fahrers reicht zur Spurmitte.
export const bestellung = [
  [25, -5, 'brot'],
  [62, 2.4, 'brot'],
  [98, -5, 'brot'],
  [135, 5, 'brot'],
  [178, 4.8, 'brot'],
  [222, -5, 'brot'],
  [261, 5, 'brot'],
  [305, -4, 'dach'],
] as const;
export function kunde(i: number, t: number) {
  const [x, q, art] = bestellung[i],
    richtung = i % 2 ? -1 : 1;
  return { s: x + richtung * 6 * Math.sin(t * 0.86 + i * 2.35), q, art, richtung };
}
export function liefern(l: Lage, t: Takt): Ergebnis {
  const a = kunde(l.halt, t.zeit),
    d = l.s - a.s,
    k = t.bild.skater;
  if (d > 5 * t.fang) return weil('Fahrer verpasst! Spring neben der ausgestreckten Hand ab.');
  const trick = k.state === 'Grind' || k.state === 'Wallride';
  const wurf = trick || (k.state === 'Air' && l.h > 0.45 / t.fang && l.pop > a.s - 16);
  if (Math.abs(d) < (trick ? 7 : 4.7) * t.fang && Math.abs(l.q - a.q) < (trick ? 6 : T.CAB_WURF + 1) * t.fang && wurf) {
    l.wurf = { ...k.pos };
    l.treffer = t.zeit;
    l.halt++;
    if (l.halt === 8) return 'ziel';
  }
  return 'weiter';
}
