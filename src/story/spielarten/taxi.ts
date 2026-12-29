import { TUNING as T } from '../../core/tuning';
import type { Lage } from './west';
import { kurve, weil, type Takt, type Ergebnis } from './baukasten';
import { ende } from './wege';

export const slalom = [
  [53, 3],
  [83, -3],
  [106, 1],
  [157, -2],
  [187, 3],
  [211, -3],
  [258, 1],
  [283, -2],
  [309, 2],
] as const;
export function taxiSpur(s: number) {
  let alt = 0;
  for (const [x, q] of slalom) {
    if (s < x + 4) return kurve(alt, q, (s - x + 20) / 20);
    alt = q;
  }
  return kurve(alt, 0, (s - 313) / 14);
}
export function abschleppen(l: Lage, t: Takt): Ergebnis {
  const k = t.bild.skater,
    ab = l.auto - l.s;
  if (!l.halt && l.griff && ab < 4.2 && ab > 1.8 && Math.abs(l.q) < T.CAB_FANG * t.fang) {
    l.halt = 1;
    l.treffer = t.zeit;
  }
  const tor = slalom[l.halt - 1];
  // Ein kurzes Loslassen verzeiht der Haken. Nach dem Neustart bleibt etwas mehr Zeit zum Zugreifen.
  l.los = l.griff ? 0 : l.los + t.dt;
  if (l.halt && tor) {
    if (l.los > T.CAB_LOS * t.fang) return weil('Du hast V losgelassen! Halte V durchgehend.');
    if (ab > 8.5) return weil('Du bist zu weit ausgeschert! Bleib dicht hinter dem Taxi.');
    if (l.s >= tor[0]) {
      const [, q] = tor;
      if (Math.abs(l.q - q) > T.CAB_TOR * t.fang) {
        // Riskante Abkürzung direkt über die Pylonen. Mit dem Flip
        // gibt der Fahrer Gas, der Haken zieht das Brett mit.
        if (!l.flip || k.state !== 'Air' || l.h < 1.38 / t.fang)
          return weil(l.q > q ? 'Tor verpasst! Lenk weiter nach rechts.' : 'Tor verpasst! Lenk weiter nach links.');
        l.boost = 1.6;
      }
      l.halt++;
      l.treffer = t.zeit;
    }
  }
  if (l.halt === slalom.length + 1 && k.surface?.surfaceId === 'taxi') {
    l.treffer = t.zeit;
    return 'ziel';
  }
  if (!l.halt && (ab > 30 || l.s > 49)) return weil('Das Taxi ist weg! Fahr hinten heran und halte V.');
  if ((ab < 1.55 && k.state !== 'Air' && !l.griff) || ab < -3 || l.s > ende.taxi + 8)
    return weil('Dach verpasst! Lass am Ende die Leertaste los.');
  const absprung = l.halt === slalom.length + 1 && l.s >= 326;
  l.boost = Math.max(0, l.boost - t.dt);
  l.auto += t.dt * (!l.halt ? 8 : absprung ? (k.state === 'Air' ? 5 : 10) : T.CAB_TEMPO + (l.boost ? 2.5 : 0));
  return 'weiter';
}

// Mitte, seitlicher Versatz, halbe Länge, Typ. Die Kurve fährt über einen
// durchgehenden Busbahnhof, die letzten vier Dächer werden immer kürzer.
export const daecher = [
  [4, 0, 7, 'start'],
  [20, 2.4, 5.9, 'taxi'],
  [39, -1.2, 9.3, 'bus'],
  [58, -2.8, 5.8, 'lift'],
  [74, 1.3, 6, 'roll'],
  [90, 2.6, 6, 'taxi'],
  [123, 0, 28, 'kurve'],
  [157, -2, 6, 'lift'],
  [176, 1.7, 9, 'bus'],
  [195, 2.5, 6.1, 'roll'],
  [211, -1.6, 5.9, 'taxi'],
  [226, -2.8, 5.6, 'lift'],
  [241, 1.4, 5.4, 'ziel'],
] as const;
export function dach(i: number, t: number) {
  const [x, q, lang, typ] = daecher[i];
  const s = x + (typ === 'roll' ? Math.sin(t * 1.7 + i) * 1.25 : 0);
  const h = 1.5 + (typ === 'lift' ? 0.46 + 0.38 * Math.sin(t * 2 + i) : 0);
  return { s, q, h, typ, lang: lang + 0.95, breit: typ === 'kurve' ? 6 : typ === 'bus' ? 3.25 : 2.95 };
}
export function dachfahrt(l: Lage, t: Takt): Ergebnis {
  const k = t.bild.skater;
  if (k.state === 'Air') return 'weiter';
  const n = Number((k.grind?.railId ?? k.surface?.surfaceId)?.match(/^dach(\d+)$/)?.[1]);
  if (!Number.isInteger(n)) {
    if (!k.surface && Math.abs(l.s - dach(l.halt, t.zeit).s) < 0.25) return 'weiter';
    return weil('Du hast den Boden berührt! Spring am Rand des Dachs ab.');
  }
  if (n > l.halt + 1 || n < l.halt) return weil('Falsches Dach! Spring zum Dach mit dem Pfeil.');
  if (n === l.halt + 1) {
    l.halt = n;
    l.treffer = t.zeit;
  }
  return n === daecher.length - 1 ? 'ziel' : 'weiter';
}
