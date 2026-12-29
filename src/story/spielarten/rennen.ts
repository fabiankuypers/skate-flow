import { TUNING as T } from '../../core/tuning';
import { TAL, DECK } from '../../levels/spirale';
import { weil, type Takt, type Ergebnis } from './baukasten';
import type { Lage } from './west';
export function ferro(l: Lage, i: number) {
  const t = l.rundenzeit,
    seite = i ? 1 : -1;
  const s =
    (i ? 34 : 22) +
    (t * (T.CAB_RENNEN + (i ? 0.23 : 0)) + 0.95 * Math.sin(1.7 * t + i) + 1.2 * Math.sin(t * 0.61) + Math.max(0, t - T.CAB_SPRINT_AB) * T.CAB_SPRINT) / l.fang;
  const q = seite * (2.45 * Math.cos(0.58 * t + 0.5 * i) + 0.85) + 0.68 * Math.sin(t * 1.6 + i);
  return { s, q };
}
export const huerden = [0.66, 1.55, 2.52, 3.37, 4.44, 5.55, 6.45, 7.53].map((x) => x * DECK);
export function rennen(l: Lage, t: Takt): Ergebnis {
  l.rundenzeit += t.dt;
  l.sog = false;
  l.rempler = 0;
  for (let i = 0; i < 2; i++) {
    const f = ferro(l, i),
      d = f.s - l.s,
      breite = l.q - f.q;
    if (f.s >= TAL - 4) return weil('Ein Zwilling war schneller! Spring über die Schranken.');
    if (d > 1 && d < 9 && Math.abs(breite) < 2.1) l.sog = true;
    if (Math.abs(d) < 1.2 && Math.abs(breite) < 0.78 && !l.griff) l.rempler = breite >= 0 ? 1 : -1;
    if (!l.muetzen[i] && l.griff && d < 0.3 && d > -1.2 && Math.abs(breite) < T.CAB_MUETZE * t.fang) {
      l.muetzen[i] = t.zeit;
      l.halt++;
      l.treffer = t.zeit;
    }
  }
  if (huerden.some((s) => l.vor < s && l.s >= s)) {
    if (!l.innen && t.bild.skater.state !== 'Grind' && l.h < 0.5 / t.fang) l.stolper = t.zeit;
    else l.treffer = t.zeit;
  }
  if (l.s < TAL - 4) return 'weiter';
  if (!l.runde) return 'wechsel';
  return l.muetzen.every(Boolean) ? 'ziel' : weil('Dir fehlt eine Mütze! Halte V dicht neben den Brüdern.');
}
