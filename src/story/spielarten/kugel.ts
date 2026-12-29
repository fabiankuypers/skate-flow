import { TUNING as T } from '../../core/tuning';
import { DECK, TAL } from '../../levels/spirale';
import { verfolger, weil, type Takt, type Ergebnis } from './baukasten';
import type { Lage } from './west';

/** Acht gleiche Schranken, dazwischen je eine Etage Anlauf. */
export const SCHRANKEN = 8;
export const schranke = (i: number) => i * DECK + 30;
/** Eine gerissene Schranke kostet Vorsprung. Erst die Kugel beendet den Lauf. */
export function flucht(l: Lage, t: Takt): Ergebnis {
  const v = T.CAB_KUGEL * (0.88 + (0.34 * l.s) / TAL);
  l.ball = verfolger(l.s, l.ball, v / t.fang, t.dt, 8 * t.fang + l.vorsprung);
  if (l.ball >= l.s - 1.6) return weil('Die Kugel hat dich erwischt! Spring über jede Schranke.');
  if (l.halt < SCHRANKEN && l.s >= schranke(l.halt)) {
    const k = t.bild.skater;
    const aussen = k.state === 'Grind' && l.q > 6;
    if (aussen || l.innen) l.vorsprung += T.CAB_INNEN;
    else if (k.state !== 'Air' || l.h < 0.45 / t.fang) {
      l.stolper = t.zeit;
      l.gerissen++;
      l.ball += T.CAB_STOLPER / t.fang;
    }
    l.halt++;
    if (l.stolper !== t.zeit) l.treffer = t.zeit;
  }
  return l.s >= TAL - 4 ? 'ziel' : 'weiter';
}
